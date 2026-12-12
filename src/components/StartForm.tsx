"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Says, TopBar } from "@/components/Lesson";

const BANDS = [
  { value: "18-24", label: "18 to 24" },
  { value: "25-34", label: "25 to 34" },
  { value: "35-44", label: "35 to 44" },
  { value: "45+", label: "45 or older" },
  { value: "under-18", label: "Under 18" },
];

// Onboarding step 1 of 3. The age question doubles as the 18+ check: choosing
// "Under 18" stops here and no test is created.
export function StartForm() {
  const router = useRouter();
  const [band, setBand] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function start() {
    if (!band) return;
    if (band === "under-18") {
      setMessage("KnowYourIQ is for people aged 18 or older.");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/attempts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ageBand: band }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message);
      router.push(`/test/${body.id}`);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Could not start the test. Try again.");
      setBusy(false);
    }
  }

  return (
    <>
      <TopBar value={0.25} label="Getting started" />
      <div className="lesson-body">
        <Says>How old are you?</Says>
        <div className="opts" role="radiogroup" aria-label="How old are you?">
          {BANDS.map((item) => (
            <button key={item.value} className="opt" role="radio" aria-checked={band === item.value} disabled={busy} onClick={() => { setBand(item.value); setMessage(null); }}>
              {item.label}
            </button>
          ))}
        </div>
        {message && <p className="error" role="status">{message}</p>}
      </div>
      <div className="foot">
        <button className="btn btn-primary" disabled={!band || busy} onClick={start}>Continue</button>
      </div>
    </>
  );
}
