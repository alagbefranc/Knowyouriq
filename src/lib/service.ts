import {
  advanceSubscription,
  cancelSubscription,
  createSubscription,
  hasAccess,
  nextCharge,
  PLAN,
  validateCheckout,
  type Subscription,
} from "./billing";
import { findLesson } from "./courses";
import { AppError } from "./errors";
import { isGoal, recommendedCourseId } from "./goals";
import { profileFor } from "./profile";
import { getQuestion, QUESTIONS, toPublic, type PublicQuestion } from "./questions";
import { estimateFromRaw, scoreSections, strongestSkill, totalScore, weakestSkills } from "./scoring";
import { defaultGateway, type Gateway, type GatewayEvent, type GatewaySubscription } from "./payments";
import { defaultStore, type Attempt, type AttemptResult, type Store } from "./store";
import { consentLabel, termsLine } from "./billing";

export interface Deps {
  store?: Store;
  now?: Date;
  /** "mock" completes checkout without a payment processor. Anything else refuses. */
  paymentsMode?: string;
  /** The payment processor. Defaults to Stripe when its keys are configured. */
  gateway?: Gateway | null;
}

const gatewayOf = (deps: Deps) => (deps.gateway !== undefined ? deps.gateway : defaultGateway());

const storeOf = async (deps: Deps) => deps.store ?? (await defaultStore());
const nowOf = (deps: Deps) => deps.now ?? new Date();

async function requireAttempt(id: string, deps: Deps): Promise<Attempt> {
  const attempt = await (await storeOf(deps)).getAttempt(id);
  if (!attempt) throw new AppError(404, "attempt_not_found", "We could not find that test.");
  return attempt;
}

export const AGE_BANDS = ["18-24", "25-34", "35-44", "45+"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];
const isAdultBand = (value: unknown): value is AgeBand => AGE_BANDS.includes(value as AgeBand);

/** The test is for adults: it starts only from an adult age band (or an explicit confirmation). */
export async function startAttempt(input: { ageConfirmed?: unknown; ageBand?: unknown }, deps: Deps = {}): Promise<{ id: string }> {
  if (input.ageConfirmed !== true && !isAdultBand(input.ageBand)) {
    throw new AppError(400, "age_required", "KnowYourIQ is for people aged 18 or older.");
  }
  const attempt: Attempt = { id: crypto.randomUUID(), createdAt: nowOf(deps), answers: {}, ...(isAdultBand(input.ageBand) ? { ageBand: input.ageBand } : {}) };
  await (await storeOf(deps)).saveAttempt(attempt);
  return { id: attempt.id };
}

export interface AttemptView {
  id: string;
  questions: PublicQuestion[];
  answeredIds: string[];
  completed: boolean;
  goal: string | null;
}

/** What the browser may see of an attempt: questions without answer keys. */
export async function viewAttempt(id: string, deps: Deps = {}): Promise<AttemptView> {
  const attempt = await requireAttempt(id, deps);
  return {
    id: attempt.id,
    questions: QUESTIONS.map(toPublic),
    answeredIds: Object.keys(attempt.answers),
    completed: attempt.completedAt !== undefined,
    goal: attempt.goal ?? null,
  };
}

export async function submitAnswer(
  input: { attemptId: string; questionId: unknown; choice: unknown; ms?: unknown },
  deps: Deps = {},
): Promise<{ answered: number }> {
  const attempt = await requireAttempt(input.attemptId, deps);
  if (attempt.completedAt) throw new AppError(409, "attempt_completed", "This test is already finished.");
  const question = typeof input.questionId === "string" ? getQuestion(input.questionId) : undefined;
  if (!question) throw new AppError(400, "unknown_question", "Unknown question.");
  const choice = input.choice;
  if (typeof choice !== "number" || !Number.isInteger(choice) || choice < 0 || choice >= question.options.length) {
    throw new AppError(400, "invalid_choice", "Pick one of the options.");
  }
  // An answer locks on first tap; later submissions for the same question are ignored.
  if (!(question.id in attempt.answers)) {
    const ms = typeof input.ms === "number" && input.ms >= 0 ? Math.round(input.ms) : 0;
    attempt.answers[question.id] = { choice, ms };
    await (await storeOf(deps)).saveAttempt(attempt);
  }
  return { answered: Object.keys(attempt.answers).length };
}

/**
 * Scores the attempt. Unanswered questions count as wrong. Safe to call twice.
 * Nothing about the score is returned: every part of the result is paid.
 */
export async function completeAttempt(id: string, deps: Deps = {}): Promise<{ completed: true }> {
  const attempt = await requireAttempt(id, deps);
  if (!attempt.result) {
    const choices = Object.fromEntries(Object.entries(attempt.answers).map(([qid, a]) => [qid, a.choice]));
    const sections = scoreSections(choices);
    const times = Object.values(attempt.answers).map((a) => a.ms).filter((ms) => ms > 0);
    const averageMs = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;
    attempt.result = {
      ...estimateFromRaw(totalScore(sections)),
      sections,
      strongest: strongestSkill(sections),
      weakest: weakestSkills(sections),
      profile: profileFor(sections, averageMs),
    };
    attempt.completedAt = nowOf(deps);
    await (await storeOf(deps)).saveAttempt(attempt);
  }
  return { completed: true };
}

/** What the unpaid result screen may know: only how many questions were answered. */
export async function getLockedResult(id: string, deps: Deps = {}): Promise<{ answered: number }> {
  const attempt = await requireAttempt(id, deps);
  if (!attempt.result) throw new AppError(409, "attempt_incomplete", "Finish the test to see your result.");
  return { answered: Object.keys(attempt.answers).length };
}

export type CheckoutResult =
  | { mode: "mock"; renewsOn: Date }
  | { mode: "stripe"; clientSecret: string; publishableKey: string };

/**
 * Starts the trial. With Stripe configured this opens a payment session and grants nothing:
 * access is given only once Stripe reports the session complete (see confirmCheckout).
 */
export async function checkout(input: { attemptId: string; consent: unknown; origin?: string }, deps: Deps = {}): Promise<CheckoutResult> {
  const attempt = await requireAttempt(input.attemptId, deps);
  if (!attempt.result) throw new AppError(409, "attempt_incomplete", "Finish the test before starting a trial.");
  if (validateCheckout(input).length > 0) {
    throw new AppError(400, "consent_required", "Tick the box to agree to the renewal terms first.");
  }
  const now = nowOf(deps);
  if ((deps.paymentsMode ?? process.env.PAYMENTS_MODE) === "mock") {
    if (!hasAccess(attempt.subscription, now)) {
      attempt.subscription = createSubscription(now);
      await (await storeOf(deps)).saveAttempt(attempt);
    }
    return { mode: "mock", renewsOn: (attempt.subscription as Subscription).currentPeriodEnd };
  }
  const gateway = gatewayOf(deps);
  if (!gateway) {
    // No payment processor is configured. Refuse rather than grant access unpaid.
    throw new AppError(503, "payments_unavailable", "Payments are not available yet.");
  }
  if (attempt.subscription && hasAccess(attempt.subscription, now)) {
    throw new AppError(409, "already_subscribed", "You already have access. Open your report.");
  }
  // Proof of what was agreed to, kept from the moment the box was ticked.
  attempt.pendingConsent = { at: now, terms: termsLine(), label: consentLabel() };
  await (await storeOf(deps)).saveAttempt(attempt);
  const { clientSecret } = await gateway.createSession({ attemptId: attempt.id, origin: input.origin ?? "" });
  return { mode: "stripe", clientSecret, publishableKey: gateway.publishableKey };
}

function applyGatewayState(attempt: Attempt, remote: GatewaySubscription, now: Date): void {
  const previous = attempt.subscription;
  attempt.subscription = {
    status: remote.status,
    startedAt: previous?.startedAt ?? now,
    currentPeriodEnd: remote.currentPeriodEnd,
    cancelAtPeriodEnd: remote.cancelAtPeriodEnd,
    ...(remote.cancelAtPeriodEnd ? { cancelledAt: previous?.cancelledAt ?? now } : {}),
    charges: previous?.charges ?? [{ kind: "trial", amountCents: PLAN.trialPriceCents, at: now }],
    consent: previous?.consent ?? attempt.pendingConsent ?? { at: now, terms: termsLine(), label: consentLabel() },
    stripeSubscriptionId: remote.id,
    stripeCustomerId: remote.customerId,
  };
}

/** Grants access for a completed payment session. Safe to call more than once (return page and webhook both do). */
export async function confirmCheckout(sessionId: string, deps: Deps = {}): Promise<{ attemptId: string }> {
  const gateway = gatewayOf(deps);
  if (!gateway) throw new AppError(503, "payments_unavailable", "Payments are not available yet.");
  const session = await gateway.getSession(sessionId);
  if (!session.attemptId) throw new AppError(404, "attempt_not_found", "We could not find that test.");
  const attempt = await requireAttempt(session.attemptId, deps);
  if (!session.complete || !session.subscriptionId) {
    throw new AppError(402, "payment_incomplete", "Your payment did not complete. Try again.");
  }
  applyGatewayState(attempt, await gateway.getSubscription(session.subscriptionId), nowOf(deps));
  await (await storeOf(deps)).saveAttempt(attempt);
  return { attemptId: attempt.id };
}

/** Re-reads a Stripe-billed plan from Stripe, so the stored copy never depends on event order. */
async function syncFromGateway(attempt: Attempt, deps: Deps): Promise<void> {
  const gateway = gatewayOf(deps);
  const id = attempt.subscription?.stripeSubscriptionId;
  if (!gateway || !id) return;
  applyGatewayState(attempt, await gateway.getSubscription(id), nowOf(deps));
  await (await storeOf(deps)).saveAttempt(attempt);
}

// Events that mean the charge is contested: access ends and nothing more is billed.
const RISK_EVENTS = new Set(["charge.dispute.created", "radar.early_fraud_warning.created"]);

/** Applies a verified Stripe event. Unknown events and events for unknown customers are ignored. */
export async function handlePaymentEvent(event: GatewayEvent, deps: Deps = {}): Promise<{ handled: boolean }> {
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    if (!event.sessionId) return { handled: false };
    try {
      await confirmCheckout(event.sessionId, deps);
      return { handled: true };
    } catch (error) {
      if (error instanceof AppError && (error.status === 402 || error.status === 404)) return { handled: false };
      throw error;
    }
  }
  const store = await storeOf(deps);
  const attempt = event.subscriptionId
    ? await store.findByStripe("stripeSubscriptionId", event.subscriptionId)
    : event.customerId
      ? await store.findByStripe("stripeCustomerId", event.customerId)
      : undefined;
  if (!attempt?.subscription?.stripeSubscriptionId) return { handled: false };
  if (RISK_EVENTS.has(event.type)) {
    const gateway = gatewayOf(deps);
    if (gateway && attempt.subscription.status !== "ended") await gateway.cancelNow(attempt.subscription.stripeSubscriptionId);
  }
  await syncFromGateway(attempt, deps);
  return { handled: true };
}

export interface PlanView {
  status: Subscription["status"];
  cancelled: boolean;
  accessUntil: Date;
  nextCharge: { at: Date; amountCents: number } | null;
}

async function currentSubscription(attempt: Attempt, deps: Deps): Promise<Subscription> {
  if (!attempt.subscription) throw new AppError(402, "subscription_required", "Start a trial to see your full report.");
  if (attempt.subscription.stripeSubscriptionId) {
    // Stripe owns this plan's state. The stored copy is refreshed by events; if its period
    // has run out without one arriving, ask Stripe before deciding anything.
    if (attempt.subscription.status !== "ended" && nowOf(deps).getTime() >= attempt.subscription.currentPeriodEnd.getTime()) {
      await syncFromGateway(attempt, deps);
    }
    return attempt.subscription;
  }
  const sub = advanceSubscription(attempt.subscription, nowOf(deps));
  if (sub !== attempt.subscription) {
    attempt.subscription = sub;
    await (await storeOf(deps)).saveAttempt(attempt);
  }
  return sub;
}

function planOf(sub: Subscription): PlanView {
  return { status: sub.status, cancelled: sub.cancelAtPeriodEnd, accessUntil: sub.currentPeriodEnd, nextCharge: nextCharge(sub) };
}

export async function getPlan(id: string, deps: Deps = {}): Promise<PlanView> {
  return planOf(await currentSubscription(await requireAttempt(id, deps), deps));
}

/** The paid report. Checked on the server on every request. */
export async function getReport(id: string, deps: Deps = {}): Promise<{ result: AttemptResult; plan: PlanView }> {
  const attempt = await requireAttempt(id, deps);
  if (!attempt.result) throw new AppError(409, "attempt_incomplete", "Finish the test to see your result.");
  const sub = await currentSubscription(attempt, deps);
  if (sub.status === "ended") throw new AppError(402, "subscription_ended", "Your plan has ended.");
  return { result: attempt.result, plan: planOf(sub) };
}

export async function cancelPlan(id: string, deps: Deps = {}): Promise<PlanView> {
  const attempt = await requireAttempt(id, deps);
  const current = await currentSubscription(attempt, deps);
  if (current.stripeSubscriptionId) {
    const gateway = gatewayOf(deps);
    if (!gateway) throw new AppError(503, "payments_unavailable", "We could not reach the payment service. Try again.");
    if (current.status !== "ended" && !current.cancelAtPeriodEnd) await gateway.cancelAtPeriodEnd(current.stripeSubscriptionId);
    await syncFromGateway(attempt, deps);
    return planOf(attempt.subscription as Subscription);
  }
  const sub = cancelSubscription(current, nowOf(deps));
  attempt.subscription = sub;
  await (await storeOf(deps)).saveAttempt(attempt);
  return planOf(sub);
}

/** Records why the visitor is taking the test. Asked once, before the first question. */
export async function setGoal(input: { attemptId: string; goal: unknown }, deps: Deps = {}): Promise<{ goal: string }> {
  const attempt = await requireAttempt(input.attemptId, deps);
  if (!isGoal(input.goal)) throw new AppError(400, "unknown_goal", "Pick one of the options.");
  attempt.goal = input.goal;
  await (await storeOf(deps)).saveAttempt(attempt);
  return { goal: input.goal };
}

/** Opens the course library. Courses are part of the paid plan, checked on every request. */
export async function getLearning(id: string, deps: Deps = {}): Promise<{ done: string[]; recommended: string }> {
  const attempt = await requireAttempt(id, deps);
  const sub = await currentSubscription(attempt, deps);
  if (sub.status === "ended") throw new AppError(402, "subscription_ended", "Your plan has ended.");
  return { done: attempt.lessonsDone ?? [], recommended: recommendedCourseId(attempt.goal) };
}

export async function completeLesson(input: { attemptId: string; lessonId: unknown }, deps: Deps = {}): Promise<{ done: string[] }> {
  const { done } = await getLearning(input.attemptId, deps);
  if (typeof input.lessonId !== "string" || !findLesson(input.lessonId)) {
    throw new AppError(400, "unknown_lesson", "Unknown lesson.");
  }
  if (done.includes(input.lessonId)) return { done };
  const attempt = await requireAttempt(input.attemptId, deps);
  attempt.lessonsDone = [...done, input.lessonId];
  await (await storeOf(deps)).saveAttempt(attempt);
  return { done: attempt.lessonsDone };
}
