import Stripe from "stripe";
import { PLAN } from "./billing";

/** What the app needs from the payment processor. Tests pass a fake; production uses Stripe. */
export interface GatewaySubscription {
  id: string;
  customerId: string;
  status: "trialing" | "active" | "ended";
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
}

export interface GatewaySession {
  id: string;
  attemptId: string | null;
  complete: boolean;
  subscriptionId: string | null;
}

export interface GatewayEvent {
  id: string;
  type: string;
  sessionId?: string;
  subscriptionId?: string;
  customerId?: string;
}

export interface Gateway {
  publishableKey: string;
  createSession(input: { attemptId: string; origin: string }): Promise<{ clientSecret: string }>;
  getSession(sessionId: string): Promise<GatewaySession>;
  getSubscription(subscriptionId: string): Promise<GatewaySubscription>;
  cancelAtPeriodEnd(subscriptionId: string): Promise<void>;
  cancelNow(subscriptionId: string): Promise<void>;
  /** Verifies the signature and returns the parts of the event the app acts on. Throws if the signature is wrong. */
  readEvent(body: string, signature: string): Promise<GatewayEvent>;
}

const idOf = (value: string | { id: string } | null | undefined): string | null =>
  !value ? null : typeof value === "string" ? value : value.id;

/** Stripe keeps access through its payment retries (past_due); everything terminal is "ended". */
export function mapStatus(status: string): GatewaySubscription["status"] {
  if (status === "trialing") return "trialing";
  if (status === "active" || status === "past_due") return "active";
  return "ended";
}

function toSubscription(sub: Stripe.Subscription): GatewaySubscription {
  // The period end lives on the subscription item in current API versions; older ones had it on the subscription.
  const item = sub.items?.data?.[0] as unknown as { current_period_end?: number } | undefined;
  const legacy = (sub as unknown as { current_period_end?: number }).current_period_end;
  const seconds = (sub.status === "trialing" ? sub.trial_end : null) ?? item?.current_period_end ?? legacy ?? sub.trial_end ?? sub.created;
  return {
    id: sub.id,
    customerId: idOf(sub.customer) ?? "",
    status: mapStatus(sub.status),
    currentPeriodEnd: new Date(seconds * 1000),
    cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end || sub.cancel_at),
  };
}

export interface StripeConfig {
  secretKey: string;
  webhookSecret?: string;
  publishableKey: string;
  planPrice: string;
  trialPrice: string;
}

export function stripeGateway(config: StripeConfig): Gateway {
  // Fetch-based client so the same code runs on Cloudflare Workers and Node.
  const stripe = new Stripe(config.secretKey, { httpClient: Stripe.createFetchHttpClient() });
  return {
    publishableKey: config.publishableKey,

    async createSession({ attemptId, origin }) {
      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        ui_mode: "elements",
        // The plan renews every 4 weeks after the trial; the one-time line is what is charged today.
        line_items: [
          { price: config.planPrice, quantity: 1 },
          { price: config.trialPrice, quantity: 1 },
        ],
        subscription_data: { trial_period_days: PLAN.trialDays },
        // The account defaults to Managed Payments, which only works on Stripe's own pages.
        // Our own payment page needs it off, which makes us the seller of record (tax included).
        managed_payments: { enabled: false },
        client_reference_id: attemptId,
        return_url: `${origin}/api/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
        integration_identifier: "kyiq_trial_qhmzvtrw",
      } as Stripe.Checkout.SessionCreateParams);
      if (!session.client_secret) throw new Error("Stripe returned no client secret");
      return { clientSecret: session.client_secret };
    },

    async getSession(sessionId) {
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      return {
        id: session.id,
        attemptId: session.client_reference_id,
        complete: session.status === "complete",
        subscriptionId: idOf(session.subscription),
      };
    },

    async getSubscription(subscriptionId) {
      return toSubscription(await stripe.subscriptions.retrieve(subscriptionId));
    },

    async cancelAtPeriodEnd(subscriptionId) {
      await stripe.subscriptions.update(subscriptionId, { cancel_at_period_end: true });
    },

    async cancelNow(subscriptionId) {
      await stripe.subscriptions.cancel(subscriptionId);
    },

    async readEvent(body, signature) {
      if (!config.webhookSecret) throw new Error("Webhook secret is not configured");
      const event = await stripe.webhooks.constructEventAsync(body, signature, config.webhookSecret, undefined, Stripe.createSubtleCryptoProvider());
      const object = event.data.object as unknown as Record<string, unknown>;
      const out: GatewayEvent = { id: event.id, type: event.type };
      if (event.type.startsWith("checkout.session.")) out.sessionId = object.id as string;
      else if (event.type.startsWith("customer.subscription.")) out.subscriptionId = object.id as string;
      // Invoices, charges, disputes and fraud warnings are resolved through their customer, which belongs to one attempt.
      const customer = idOf(object.customer as string | { id: string } | null);
      if (customer) out.customerId = customer;
      if (!out.customerId && typeof object.charge === "string") {
        out.customerId = idOf((await stripe.charges.retrieve(object.charge)).customer) ?? undefined;
      }
      return out;
    },
  };
}

/** The configured gateway, or null when no payment processor is set up. Secrets come from the environment only. */
export function defaultGateway(): Gateway | null {
  const env = process.env;
  if (!env.STRIPE_SECRET_KEY || !env.STRIPE_PUBLISHABLE_KEY || !env.STRIPE_PRICE_PLAN || !env.STRIPE_PRICE_TRIAL) return null;
  return stripeGateway({
    secretKey: env.STRIPE_SECRET_KEY,
    webhookSecret: env.STRIPE_WEBHOOK_SECRET,
    publishableKey: env.STRIPE_PUBLISHABLE_KEY,
    planPrice: env.STRIPE_PRICE_PLAN,
    trialPrice: env.STRIPE_PRICE_TRIAL,
  });
}
