"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PayForm } from "@/components/PayForm";

// Two steps, in the order their trial signup uses: first what you get, then how the
// trial works (today, reminder, renewal) with the terms, consent and the pay button.
// Wording of the terms and consent is fixed by PRD requirements M1-M3 and sits next to
// the button that charges. No countdowns or urgency elements belong here.
export function Paywall(props: {
  attemptId: string;
  heading: string;
  terms: string;
  renewsOn: string;
  remindOn: string;
  dueToday: string;
  renewalPrice: string;
  consentLabel: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [step, setStep] = useState<"offer" | "trial" | "pay">("offer");
  const [session, setSession] = useState<{ clientSecret: string; publishableKey: string } | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ attemptId: props.attemptId, consent }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message);
      if (body.clientSecret) {
        // Live payments: consent is recorded, now collect the card on our own payment step.
        setSession({ clientSecret: body.clientSecret, publishableKey: body.publishableKey });
        setStep("pay");
        setBusy(false);
        window.scrollTo(0, 0);
        return;
      }
      router.push(`/welcome/${props.attemptId}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Payment did not go through. Try again.");
      setBusy(false);
    }
  }

  if (step === "offer") {
    return (
      <>
        {props.children}
        {/* The action stays on screen the whole time, with the full terms under it. */}
        <div className="foot">
          <button className="btn btn-primary" onClick={() => { setStep("trial"); window.scrollTo(0, 0); }}>Unlock my score</button>
          <p className="caption center-text">{props.terms}</p>
        </div>
      </>
    );
  }

  if (step === "pay" && session) {
    return (
      <PayForm
        clientSecret={session.clientSecret}
        publishableKey={session.publishableKey}
        dueToday={props.dueToday}
        renewalPrice={props.renewalPrice}
        renewsOn={props.renewsOn}
        terms={props.terms}
        onBack={() => setStep("trial")}
      />
    );
  }

  // One job per region: what happens and when (the card), the terms in full, then the
  // decision (consent and pay) held in the bottom bar so it never scrolls out of reach.
  return (
    <>
      <section className="stack enter" aria-label="Start your trial">
        <button className="back" onClick={() => setStep("offer")} aria-label="Back">
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <div className="remind">
          <img className="ring-once" src="/art/quo-bell.webp" alt="" width={104} height={104} />
          <h1>We will remind you <mark>2 days</mark> before your trial ends</h1>
        </div>
        <ol className="timeline panel" data-testid="timeline">
          <li className="beat" data-now="true" style={{ "--y": "6px" } as React.CSSProperties}>
            <span className="node" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 11V8a5 5 0 0 1 9.6-2M6 11h12v9H6z" /></svg></span>
            <span className="label">Today</span>
            <p className="muted">Pay {props.dueToday}. Your score, report, certificate and courses unlock straight away.</p>
          </li>
          <li className="beat" style={{ "--d": "50ms", "--y": "6px" } as React.CSSProperties}>
            <span className="node" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15zM10 21h4" /></svg></span>
            <span className="label">{props.remindOn} · day 5</span>
            <p className="muted">We email you a reminder that your trial is ending.</p>
          </li>
          <li className="beat" style={{ "--d": "90ms", "--y": "6px" } as React.CSSProperties}>
            <span className="node" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 7h18v11H3zM3 11h18" /></svg></span>
            <span className="label">{props.renewsOn} · day 7</span>
            <p className="muted">Your plan renews at {props.renewalPrice} every 4 weeks. Cancel any time before then and you pay nothing more.</p>
          </li>
        </ol>
        <p data-testid="terms">
          <strong>{props.terms}</strong> Your plan renews on {props.renewsOn}.
        </p>
        <p className="caption">Cancel in two taps from Account. We email you a reminder on day 5.</p>
      </section>
      <div className="foot">
        <label className="consent">
          <input id="renewal-consent" type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
          <span>{props.consentLabel}</span>
        </label>
        <button className="btn btn-primary" disabled={!consent || busy} onClick={pay}>
          Start 7-day trial
        </button>
        {error && <p className="error center-text" role="alert">{error}</p>}
      </div>
    </>
  );
}
