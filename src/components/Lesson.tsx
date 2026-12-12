/** Pieces of the lesson shell shared by onboarding and the test: progress on top, mascot speech bubble. */
export function TopBar(props: { value: number; label?: string; count?: React.ReactNode; closeHref?: string }) {
  const pct = Math.max(4, Math.min(100, Math.round(props.value * 100)));
  return (
    <div className="lesson-top">
      <a className="x" href={props.closeHref ?? "/"} aria-label="Close">×</a>
      <div className="bar" role="progressbar" aria-label={props.label ?? "Progress"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <i style={{ transform: `translateX(-${100 - pct}%)` }} />
      </div>
      {props.count}
    </div>
  );
}

export function Says(props: { children: React.ReactNode; pose?: "thinking" | "celebrate" | "detective" }) {
  return (
    <div className="says">
      <img src={`/art/quo-${props.pose ?? "thinking"}.webp`} alt="" width={92} height={92} />
      <h1 className="bubble">{props.children}</h1>
    </div>
  );
}
