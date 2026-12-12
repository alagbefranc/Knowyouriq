import { notFound, redirect } from "next/navigation";
import { formatDate, formatMoney } from "@/lib/billing";
import { COURSES } from "@/lib/courses";
import { AppError } from "@/lib/errors";
import { getPlan, type PlanView } from "@/lib/service";

// Shown once, straight after payment: confirms what was bought, when it renews, and where to cancel.
export default async function WelcomePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let plan: PlanView;
  try {
    plan = await getPlan(id);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    if (error instanceof AppError && error.status === 402) redirect(`/result/${id}`);
    throw error;
  }
  if (plan.status === "ended") redirect(`/result/${id}`);
  return (
    <main className="super">
      <div className="stack center">
        <img className="quo beat" style={{ "--s": 0.9 } as React.CSSProperties} src="/art/quo-celebrate.webp" alt="" width={210} height={210} />
        <h1 className="beat" style={{ "--d": "60ms", "--y": "8px" } as React.CSSProperties}>
          You are <mark>in</mark>
        </h1>
        <p className="muted">Your trial has started. Go to Account any time to view or cancel your plan.</p>
      </div>
      <section className="panel">
        <span className="label">Unlocked</span>
        <ul className="includes">
          <li>Your score, range and how you compare</li>
          <li>Your five skills and cognitive style</li>
          <li>A certificate with your name</li>
          <li>{COURSES.length} courses on getting AI training work</li>
        </ul>
        {plan.nextCharge && (
          <p className="caption" data-testid="welcome-terms">
            Your plan renews on {formatDate(plan.nextCharge.at)} for {formatMoney(plan.nextCharge.amountCents)}. You can cancel in two taps from <a href={`/account/${id}`}>Account</a>.
          </p>
        )}
      </section>
      <a className="btn btn-primary" href={`/report/${id}`}>See my report</a>
    </main>
  );
}
