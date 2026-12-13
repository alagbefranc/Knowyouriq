"use client";

import { useEffect, useRef, useState } from "react";

// Our own payment page. Stripe supplies only the card fields (in its own secure frame,
// styled to match); the layout, summary, email field and button are ours.
// Built on Checkout Sessions with ui_mode "elements": https://docs.stripe.com/payments/quickstart-checkout-sessions
const STRIPE_JS = "https://js.stripe.com/endive/stripe.js";

type Result<T = unknown> = ({ type: "success" } & T) | { type: "error"; error: { message: string } };
interface Session { canConfirm: boolean; total: { total: { amount: string } } }
interface Actions {
  getSession(): Session;
  updateEmail(email: string): Promise<Result>;
  confirm(options?: { email?: string; expressCheckoutConfirmEvent?: unknown }): Promise<Result>;
}
interface Checkout {
  loadActions(): Promise<Result<{ actions: Actions }>>;
  on(event: "change", handler: (session: Session) => void): void;
  createPaymentElement(options?: Record<string, unknown>): { mount(target: HTMLElement): void; destroy(): void };
  createExpressCheckoutElement(options?: Record<string, unknown>): {
    mount(target: HTMLElement): void;
    destroy(): void;
    on(event: "ready", handler: (event: { availablePaymentMethods?: Record<string, boolean> }) => void): void;
    on(event: "confirm", handler: (event: unknown) => void): void;
  };
}
type StripeFactory = (key: string) => { initCheckoutElementsSdk(options: Record<string, unknown>): Checkout };

let loading: Promise<StripeFactory> | null = null;
function loadStripe(): Promise<StripeFactory> {
  loading ??= new Promise((resolve, reject) => {
    const existing = (window as unknown as { Stripe?: StripeFactory }).Stripe;
    if (existing) return resolve(existing);
    const script = document.createElement("script");
    script.src = STRIPE_JS;
    script.onload = () => resolve((window as unknown as { Stripe: StripeFactory }).Stripe);
    script.onerror = () => { loading = null; reject(new Error("Could not load the payment form. Check your connection and try again.")); };
    document.head.appendChild(script);
  });
  return loading;
}

// Matches the trial screens: ink surface, white type, green focus.
const APPEARANCE = {
  theme: "night",
  variables: {
    colorPrimary: "#58cc02", colorBackground: "#161e1c", colorText: "#ffffff", colorTextSecondary: "#b9c2bf", colorTextPlaceholder: "#7d8985",
    colorDanger: "#ff9c9c", fontFamily: "Nunito, system-ui, sans-serif", fontSizeBase: "16px", borderRadius: "14px", spacingUnit: "4px",
  },
  rules: {
    ".Input": { border: "2px solid #2f3b38", boxShadow: "none", padding: "13px 14px" },
    ".Input:focus": { border: "2px solid #58cc02", boxShadow: "none" },
    ".Label": { fontWeight: "700", marginBottom: "6px" },
    ".Tab": { border: "2px solid #2f3b38", boxShadow: "none" },
    ".Tab--selected": { border: "2px solid #58cc02", boxShadow: "none" },
  },
};
const FONTS = [{ cssSrc: "https://fonts.googleapis.com/css2?family=Nunito:wght@500;700;800&display=swap" }];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function PayForm(props: {
  clientSecret: string;
  publishableKey: string;
  dueToday: string;
  renewalPrice: string;
  renewsOn: string;
  terms: string;
  onBack(): void;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const expressRef = useRef<HTMLDivElement>(null);
  const [wallets, setWallets] = useState(false);
  const actionsRef = useRef<Actions | null>(null);
  const [ready, setReady] = useState(false);
  const [total, setTotal] = useState(props.dueToday);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let element: { destroy(): void } | null = null;
    let express: { destroy(): void } | null = null;
    (async () => {
      try {
        const Stripe = await loadStripe();
        const checkout = Stripe(props.publishableKey).initCheckoutElementsSdk({
          clientSecret: props.clientSecret,
          elementsOptions: { appearance: APPEARANCE, fonts: FONTS },
        });
        checkout.on("change", (session) => { setTotal(session.total.total.amount); });
        const loaded = await checkout.loadActions();
        if (cancelled) return;
        if (loaded.type === "error") throw new Error(loaded.error.message);
        actionsRef.current = loaded.actions;
        // The amount shown and charged is the one Stripe holds for this session.
        setTotal(loaded.actions.getSession().total.total.amount);
        // One-tap wallets. The row only appears when this device has Apple Pay or Google Pay set up.
        // Wallets are an extra: if they fail to load, the card form must still work.
        try {
          const wallet = checkout.createExpressCheckoutElement({
            buttonHeight: 52,
            paymentMethods: { applePay: "always", googlePay: "always" },
          });
          express = wallet;
          wallet.on("ready", (event) => {
            const available = event.availablePaymentMethods ?? {};
            setWallets(Boolean(available.applePay || available.googlePay));
          });
          wallet.on("confirm", async (event) => {
            setBusy(true);
            setError(null);
            const result = await loaded.actions.confirm({ expressCheckoutConfirmEvent: event });
            if (result.type === "error") { setError(result.error.message); setBusy(false); }
          });
          if (expressRef.current) wallet.mount(expressRef.current);
        } catch (cause) {
          console.warn("wallet buttons unavailable", cause);
        }
        const payment = checkout.createPaymentElement({ layout: "tabs" });
        element = payment;
        if (mountRef.current) payment.mount(mountRef.current);
        setReady(true);
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Could not load the payment form. Try again.");
      }
    })();
    return () => { cancelled = true; element?.destroy(); express?.destroy(); };
  }, [props.clientSecret, props.publishableKey]);

  const emailOk = EMAIL.test(email.trim());

  async function pay() {
    const actions = actionsRef.current;
    if (!actions || busy) return;
    // The button is never greyed out waiting for input: tapping it says what is missing.
    if (!emailOk) {
      setError("Enter your email address to continue.");
      document.getElementById("pay-email")?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    const saved = await actions.updateEmail(email.trim());
    if (saved.type === "error") {
      setError(saved.error.message);
      setBusy(false);
      return;
    }
    // On success Stripe sends the browser to our return address, which unlocks the report.
    const result = await actions.confirm();
    if (result.type === "error") {
      setError(result.error.message);
      setBusy(false);
    }
  }

  return (
    <>
      <section className="stack enter" aria-label="Payment">
        <button className="back" onClick={props.onBack} aria-label="Back" disabled={busy}>
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <h1>One step from <mark>your score</mark></h1>
        <div className="panel order">
          <div className="lines">
            <span>7 days of full access <strong>{props.dueToday}</strong></span>
            <span className="muted">Then every 4 weeks, from {props.renewsOn} <strong>{props.renewalPrice}</strong></span>
          </div>
          <div className="row due"><span>Due today</span><strong data-testid="due-today">{total}</strong></div>
        </div>
        <div className="wallets" data-on={wallets} data-testid="wallets">
          <div ref={expressRef} />
          <p className="or"><span>or pay by card</span></p>
        </div>
        <label className="stack" style={{ gap: 6 }} htmlFor="pay-email">
          <strong>Email</strong>
          <input id="pay-email" className="field" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} />
          <span className="caption">For your receipt and your trial reminder.</span>
        </label>
        <div className="pay-el" data-ready={ready}>
          <div ref={mountRef} />
        </div>
        <p className="caption" data-testid="pay-terms"><strong>{props.terms}</strong> Cancel in two taps from Account.</p>
      </section>
      <div className="foot">
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-primary" disabled={!ready || busy} onClick={pay}>
          {busy ? "Processing" : ready ? `Pay ${total} and see my score` : "Loading secure payment"}
        </button>
        <p className="caption center-text secure">
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          Card details go straight to Stripe. We never see or store them.
        </p>
      </div>
    </>
  );
}
