"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// The price and renewal terms block. Wording, position and size of the terms
// are fixed by PRD requirements M1-M3; no countdowns or urgency elements belong here.
// The timeline shows the same terms as dates, so the renewal is seen before it is agreed.
export function Paywall(props: {
  attemptId: string;
  heading: string;
  terms: string;
  renewsOn: string;
  remindOn: string;
  dueToday: string;
  renewalPrice: string;
  consentLabel: string;
}) {
  const router = useRouter();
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

  return (
    <section className="panel" aria-label="Start your trial">
      <span className="label">How your trial works</span>
      <ol className="timeline" data-testid="timeline">
        <li data-now="true">
          <span className="label">Today</span>
          <p>Pay {props.dueToday}. Your score, report, certificate and courses unlock straight away.</p>
        </li>
        <li>
          <span className="label">{props.remindOn} · day 5</span>
          <p>We email you a reminder that your trial is ending.</p>
        </li>
        <li>
          <span className="label">{props.renewsOn} · day 7</span>
          <p>Your plan renews at {props.renewalPrice} every 4 weeks. Cancel any time before then and you pay nothing more.</p>
        </li>
      </ol>
      <div className="lines summary">
        <span>Due today <strong>{props.dueToday}</strong></span>
        <span>From {props.renewsOn} <strong>{props.renewalPrice} every 4 weeks</strong></span>
      </div>
      <h2>{props.heading}</h2>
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
      <p className="caption">Cancel in two taps from Account. We email you a reminder on day 5.</p>
    </section>
  );
}
