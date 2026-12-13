"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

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
  const [step, setStep] = useState<"offer" | "trial">("offer");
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

  return (
    <section className="stack enter" aria-label="Start your trial">
      <div className="stack center">
        <img className="quo" style={{ width: 150 }} src="/art/quo-thinking.webp" alt="" width={150} height={150} />
        <h1>We will remind you <mark>2 days</mark> before your trial ends</h1>
      </div>
      <div className="panel">
        <ol className="timeline" data-testid="timeline">
          <li data-now="true">
            <span className="label">Today</span>
            <p className="muted">Pay {props.dueToday}. Your score, report, certificate and courses unlock straight away.</p>
          </li>
          <li>
            <span className="label">{props.remindOn} · day 5</span>
            <p className="muted">We email you a reminder that your trial is ending.</p>
          </li>
          <li>
            <span className="label">{props.renewsOn} · day 7</span>
            <p className="muted">Your plan renews at {props.renewalPrice} every 4 weeks. Cancel any time before then and you pay nothing more.</p>
          </li>
        </ol>
        <div className="lines summary">
          <span>Due today <strong>{props.dueToday}</strong></span>
          <span>From {props.renewsOn} <strong>{props.renewalPrice} every 4 weeks</strong></span>
        </div>
      </div>
      <p data-testid="terms">
        <strong>{props.terms}</strong> Your plan renews on {props.renewsOn}.
      </p>
      <label className="check">
        <input id="renewal-consent" type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
        <span>{props.consentLabel}</span>
      </label>
      <button className="btn btn-primary" disabled={!consent || busy} onClick={pay}>
        Start 7-day trial
      </button>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="caption center-text">Cancel in two taps from Account. We email you a reminder on day 5.</p>
      <button className="link-btn" onClick={() => setStep("offer")}>Back</button>
    </section>
  );
}
