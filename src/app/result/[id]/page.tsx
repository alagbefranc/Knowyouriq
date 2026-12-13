import { notFound, redirect } from "next/navigation";
import { LockedCurve } from "@/components/BellCurve";
import { Paywall } from "@/components/Paywall";
import { addDays, consentLabel, formatDate, formatMoney, PLAN, termsLine } from "@/lib/billing";
import { COURSES } from "@/lib/courses";
import { AppError } from "@/lib/errors";
import { QUESTION_COUNT, SKILL_LABELS, SKILLS } from "@/lib/questions";
import { getLockedResult, getPlan } from "@/lib/service";

// The whole result is paid. This screen shows nothing derived from the score:
// no band, no strongest skill, no hint of how the visitor did.
export default async function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let answered: number;
  try {
    answered = (await getLockedResult(id)).answered;
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    if (error instanceof AppError && error.code === "attempt_incomplete") redirect(`/test/${id}`);
    throw error;
  }
  let subscribed = false;
  try {
    subscribed = (await getPlan(id)).status !== "ended";
  } catch {
    subscribed = false;
  }
  if (subscribed) redirect(`/report/${id}`);

  return (
    <main className="super">
      <Paywall
        attemptId={id}
        heading={`${formatMoney(PLAN.trialPriceCents)} for ${PLAN.trialDays} days`}
        terms={termsLine()}
        renewsOn={formatDate(addDays(new Date(), PLAN.trialDays))}
        remindOn={formatDate(addDays(new Date(), PLAN.reminderDay))}
        dueToday={formatMoney(PLAN.trialPriceCents)}
        renewalPrice={formatMoney(PLAN.renewalPriceCents)}
        consentLabel={consentLabel()}
      >
        <div className="stack center">
          <span className="label">{answered} of {QUESTION_COUNT} answered · scored</span>
          <h1 className="beat" style={{ "--y": "8px" } as React.CSSProperties}>
            Your score is <mark>ready</mark>
          </h1>
        </div>

        {/* The locked report, laid out like the real one. Nothing here is derived from the score:
            the digits are a fixed blurred strip and the marker sweeps the whole curve. */}
        <section className="panel reveal beat" style={{ "--d": "60ms", "--y": "8px" } as React.CSSProperties} aria-label="Your locked result" data-testid="locked">
          <span className="label">Your IQ estimate</span>
          <div className="locked-score" role="img" aria-label="Your score, locked until you unlock your report">
            {[0, 1, 2].map((k) => (
              <span className="slot" key={k} aria-hidden="true"><i style={{ "--d": `${k * -700}ms` } as React.CSSProperties}>4 9 1 7 0 3 8 2 6 5</i></span>
            ))}
          </div>
          <LockedCurve />
          <p className="center-text"><strong>You are somewhere on this curve.</strong> Unlock to see exactly where.</p>
        </section>

        <section className="panel beat" style={{ "--d": "110ms", "--y": "6px" } as React.CSSProperties} aria-label="Your five skills, locked">
          <span className="label">Your five skills</span>
          <div className="lines">
            {SKILLS.map((skill) => (
              <div key={skill}>
                <span className="row" style={{ justifyContent: "flex-start" }}>
                  <img className="thumb" src={`/art/worlds/${skill}.webp`} alt="" width={44} height={44} loading="lazy" />
                  {SKILL_LABELS[skill]}
                </span>
                <span className="pips locked" role="img" aria-label="Locked">{[0, 1, 2, 3, 4].map((k) => <i key={k} />)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="stack beat" style={{ "--d": "150ms", "--y": "4px" } as React.CSSProperties} aria-label="Also in your report">
          <span className="label">Also unlocked</span>
          <ul className="includes">
            <li>Your likely range and how you compare</li>
            <li>Your strongest and weakest skills</li>
            <li>Your cognitive style</li>
            <li>A certificate with your name</li>
            <li>{COURSES.length} courses on getting AI training work</li>
          </ul>
        </section>
      </Paywall>
    </main>
  );
}
