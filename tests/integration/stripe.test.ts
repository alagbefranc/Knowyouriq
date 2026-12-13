// The Stripe path through the service layer, with a fake gateway standing in for Stripe:
// open a session -> nothing granted -> session completes -> access -> events -> cancel.
import { beforeEach, describe, expect, it } from "vitest";
import { addDays } from "@/lib/billing";
import { AppError } from "@/lib/errors";
import { mapStatus, type Gateway, type GatewaySubscription } from "@/lib/payments";
import { QUESTIONS } from "@/lib/questions";
import { cancelPlan, checkout, completeAttempt, confirmCheckout, getPlan, getReport, handlePaymentEvent, startAttempt, submitAnswer, type Deps } from "@/lib/service";
import { MemoryStore } from "@/lib/store";

const T0 = new Date("2026-12-13T10:00:00Z");

class FakeStripe implements Gateway {
  publishableKey = "pk_test_fake";
  sessions = new Map<string, { attemptId: string; complete: boolean; subscriptionId: string | null }>();
  subs = new Map<string, GatewaySubscription>();
  calls: string[] = [];
  async createSession({ attemptId }: { attemptId: string; origin: string }) {
    const id = `cs_${this.sessions.size + 1}`;
    this.sessions.set(id, { attemptId, complete: false, subscriptionId: null });
    return { clientSecret: `${id}_secret` };
  }
  /** What Stripe does when the customer pays. */
  pay(sessionId: string) {
    const session = this.sessions.get(sessionId)!;
    const sub: GatewaySubscription = { id: `sub_${sessionId}`, customerId: `cus_${sessionId}`, status: "trialing", currentPeriodEnd: addDays(T0, 7), cancelAtPeriodEnd: false };
    this.subs.set(sub.id, sub);
    session.complete = true;
    session.subscriptionId = sub.id;
    return sub;
  }
  async getSession(id: string) {
    const session = this.sessions.get(id);
    if (!session) return { id, attemptId: null, complete: false, subscriptionId: null };
    return { id, ...session };
  }
  async getSubscription(id: string) {
    return { ...this.subs.get(id)! };
  }
  async cancelAtPeriodEnd(id: string) {
    this.calls.push(`cancelAtPeriodEnd ${id}`);
    this.subs.get(id)!.cancelAtPeriodEnd = true;
  }
  async cancelNow(id: string) {
    this.calls.push(`cancelNow ${id}`);
    this.subs.get(id)!.status = "ended";
  }
  async readEvent(): Promise<never> {
    throw new Error("not used");
  }
}

let stripe: FakeStripe;
let deps: Deps;
const at = (days: number): Deps => ({ ...deps, now: addDays(T0, days) });

async function codeOf(fn: () => Promise<unknown>): Promise<string> {
  try {
    await fn();
  } catch (error) {
    if (error instanceof AppError) return error.code;
    throw error;
  }
  return "no_error";
}

async function finishedAttempt(): Promise<string> {
  const { id } = await startAttempt({ ageConfirmed: true }, deps);
  for (const q of QUESTIONS) await submitAnswer({ attemptId: id, questionId: q.id, choice: q.answer, ms: 9000 }, deps);
  await completeAttempt(id, deps);
  return id;
}

async function paidAttempt(): Promise<{ id: string; sub: GatewaySubscription }> {
  const id = await finishedAttempt();
  await checkout({ attemptId: id, consent: true, origin: "https://example.test" }, deps);
  const sub = stripe.pay("cs_1");
  await confirmCheckout("cs_1", deps);
  return { id, sub };
}

beforeEach(() => {
  stripe = new FakeStripe();
  deps = { store: new MemoryStore(), now: T0, gateway: stripe };
});

describe("checkout with Stripe", () => {
  it("opens a payment session and grants nothing until Stripe says it is complete", async () => {
    const id = await finishedAttempt();
    const result = await checkout({ attemptId: id, consent: true, origin: "https://example.test" }, deps);
    expect(result).toEqual({ mode: "stripe", clientSecret: "cs_1_secret", publishableKey: "pk_test_fake" });
    expect(await codeOf(() => getReport(id, deps))).toBe("subscription_required");
    // Knowing the session id is not enough: an unpaid session unlocks nothing.
    expect(await codeOf(() => confirmCheckout("cs_1", deps))).toBe("payment_incomplete");
    expect(await codeOf(() => getReport(id, deps))).toBe("subscription_required");
  });

  it("still requires consent before any session is opened", async () => {
    const id = await finishedAttempt();
    expect(await codeOf(() => checkout({ attemptId: id, consent: false }, deps))).toBe("consent_required");
    expect(stripe.sessions.size).toBe(0);
  });

  it("unlocks the report once the session is paid, and keeps the consent that was given", async () => {
    const { id } = await paidAttempt();
    const { plan } = await getReport(id, deps);
    expect(plan.status).toBe("trialing");
    expect(plan.nextCharge).toEqual({ at: addDays(T0, 7), amountCents: 3999 });
    const stored = await deps.store!.getAttempt(id);
    expect(stored?.subscription?.consent.terms).toContain("$39.99 every 4 weeks");
    expect(stored?.subscription?.stripeSubscriptionId).toBe("sub_cs_1");
  });

  it("confirming twice (return page and webhook) changes nothing", async () => {
    const { id } = await paidAttempt();
    await handlePaymentEvent({ id: "evt_1", type: "checkout.session.completed", sessionId: "cs_1" }, deps);
    expect((await getPlan(id, deps)).status).toBe("trialing");
  });

  it("refuses a second checkout while the plan is live", async () => {
    const { id } = await paidAttempt();
    expect(await codeOf(() => checkout({ attemptId: id, consent: true }, deps))).toBe("already_subscribed");
  });
});

describe("Stripe events", () => {
  it("a renewal moves the period forward", async () => {
    const { id, sub } = await paidAttempt();
    Object.assign(stripe.subs.get(sub.id)!, { status: "active", currentPeriodEnd: addDays(T0, 35) });
    expect(await handlePaymentEvent({ id: "evt_2", type: "invoice.paid", customerId: sub.customerId }, at(7))).toEqual({ handled: true });
    const plan = await getPlan(id, at(8));
    expect(plan.status).toBe("active");
    expect(plan.accessUntil).toEqual(addDays(T0, 35));
  });

  it("a subscription ended by Stripe closes the report", async () => {
    const { id, sub } = await paidAttempt();
    stripe.subs.get(sub.id)!.status = "ended";
    await handlePaymentEvent({ id: "evt_3", type: "customer.subscription.deleted", subscriptionId: sub.id }, at(9));
    expect(await codeOf(() => getReport(id, at(9)))).toBe("subscription_ended");
  });

  it("a dispute cancels the plan at once so nothing more is billed", async () => {
    const { id, sub } = await paidAttempt();
    await handlePaymentEvent({ id: "evt_4", type: "charge.dispute.created", customerId: sub.customerId }, at(3));
    expect(stripe.calls).toEqual([`cancelNow ${sub.id}`]);
    expect(await codeOf(() => getReport(id, at(3)))).toBe("subscription_ended");
  });

  it("ignores events for customers it does not know", async () => {
    await paidAttempt();
    expect(await handlePaymentEvent({ id: "evt_5", type: "invoice.paid", customerId: "cus_other" }, deps)).toEqual({ handled: false });
  });

  it("asks Stripe when the stored period has run out and no event arrived", async () => {
    const { id, sub } = await paidAttempt();
    Object.assign(stripe.subs.get(sub.id)!, { status: "active", currentPeriodEnd: addDays(T0, 35) });
    expect((await getPlan(id, at(8))).status).toBe("active");
  });
});

describe("cancelling a Stripe plan", () => {
  it("tells Stripe to stop at the period end and keeps access until then", async () => {
    const { id, sub } = await paidAttempt();
    const plan = await cancelPlan(id, at(2));
    expect(stripe.calls).toEqual([`cancelAtPeriodEnd ${sub.id}`]);
    expect(plan.cancelled).toBe(true);
    expect(plan.nextCharge).toBeNull();
    expect((await getReport(id, at(6))).plan.status).toBe("trialing");
  });

  it("cancelling twice calls Stripe once", async () => {
    const { id } = await paidAttempt();
    await cancelPlan(id, at(2));
    await cancelPlan(id, at(3));
    expect(stripe.calls).toHaveLength(1);
  });
});

describe("status mapping", () => {
  it("keeps access through payment retries and ends it for terminal states", () => {
    expect(mapStatus("trialing")).toBe("trialing");
    expect(mapStatus("active")).toBe("active");
    expect(mapStatus("past_due")).toBe("active");
    for (const s of ["canceled", "unpaid", "incomplete", "incomplete_expired", "paused"]) expect(mapStatus(s)).toBe("ended");
  });
});
