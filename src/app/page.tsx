import { BellCurve } from "@/components/BellCurve";
import { Certificate } from "@/components/Certificate";
import { formatMoney, PLAN, termsLine } from "@/lib/billing";
import { COURSE_DISCLAIMER, COURSE_MINUTES, COURSES, LESSON_COUNT } from "@/lib/courses";
import { QUESTION_COUNT, SKILL_LABELS, SKILLS } from "@/lib/questions";

// Everything in the "sample" sections is an illustration with made-up values, and is labelled as one.
const SAMPLE = { estimate: 120, low: 114, high: 126, percentile: 91, skills: [5, 4, 3, 4, 5] };

export default function Landing() {
  return (
    <main>
      {/* First-run hero: the artwork leads, headline and copy follow. The start question stays still so it can be tapped at once. */}
      <div className="cluster first-run" aria-hidden="true">
        <img className="quo beat" style={{ "--s": 0.94 } as React.CSSProperties} src="/art/quo-celebrate.webp" alt="" width={230} height={230} fetchPriority="high" />
        <img className="toy beat" style={{ left: "4%", top: 24, "--d": "120ms", "--y": "8px" } as React.CSSProperties} src="/art/sprites/gem.webp" alt="" width={62} height={62} />
        <img className="toy beat" style={{ right: "5%", top: 10, "--d": "160ms", "--y": "8px" } as React.CSSProperties} src="/art/sprites/star.webp" alt="" width={62} height={62} />
        <img className="toy beat" style={{ left: "8%", top: 150, "--d": "200ms", "--y": "8px" } as React.CSSProperties} src="/art/sprites/key.webp" alt="" width={62} height={62} />
        <img className="toy beat" style={{ right: "7%", top: 146, "--d": "240ms", "--y": "8px" } as React.CSSProperties} src="/art/sprites/cube.webp" alt="" width={62} height={62} />
      </div>
      <div className="stack center first-run">
        <h1 className="beat" style={{ "--d": "90ms", "--y": "10px" } as React.CSSProperties}>
          How sharp are you <mark>today?</mark>
        </h1>
        <p className="muted beat" style={{ "--d": "150ms", "--y": "6px" } as React.CSSProperties}>
          {QUESTION_COUNT} picture puzzles across five skills. About 10 minutes.
        </p>
      </div>
      <div className="stack" id="start">
        <a className="btn btn-primary" href="/start">Get started</a>
      </div>
      <p className="caption center-text">
        Free to take. Your score and report need a paid plan, {formatMoney(PLAN.trialPriceCents)} to start. <a href="#plan">See the plan</a>
      </p>

      <div className="strip" aria-label="The five skills">
        {SKILLS.map((skill) => (
          <span key={skill}><img src={`/art/worlds/${skill}.webp`} alt="" width={30} height={30} loading="lazy" />{SKILL_LABELS[skill]}</span>
        ))}
      </div>

      <section className="stack">
        <h2>Three steps to your score</h2>
        <ol className="steps">
          <li><span className="tile tile-sm">1</span><div><strong>Play the test</strong><p className="muted">{QUESTION_COUNT} puzzles in five sections: patterns, numbers, spatial, verbal and memory.</p></div></li>
          <li><span className="tile tile-sm">2</span><div><strong>Unlock your score</strong><p className="muted">Your estimate, its likely range, and how you compare with other test takers.</p></div></li>
          <li><span className="tile tile-sm">3</span><div><strong>See your strengths</strong><p className="muted">A result for each skill, your cognitive style, and a certificate with your name.</p></div></li>
        </ol>
      </section>

      <section className="panel" aria-label="Sample report">
        <span className="label">Sample report</span>
        <span className="score">{SAMPLE.estimate}</span>
        <p>
          Likely range {SAMPLE.low} to {SAMPLE.high}. <strong>Higher than {SAMPLE.percentile}% of test takers.</strong>
        </p>
        <BellCurve estimate={SAMPLE.estimate} low={SAMPLE.low} high={SAMPLE.high} percentile={SAMPLE.percentile} />
        <div className="lines">
          {SKILLS.map((skill, row) => (
            <div key={skill}>
              <span className="row" style={{ justifyContent: "flex-start" }}>
                <img className="thumb" src={`/art/worlds/${skill}.webp`} alt="" width={44} height={44} loading="lazy" />
                {SKILL_LABELS[skill]}
              </span>
              <span className="pips" role="img" aria-label={`${SAMPLE.skills[row]} of 5`}>
                {[0, 1, 2, 3, 4].map((k) => <i key={k} data-on={k < SAMPLE.skills[row]!} />)}
              </span>
            </div>
          ))}
        </div>
        <div className="row" style={{ justifyContent: "flex-start" }}>
          <img className="medal" src="/art/profiles/strategist.webp" alt="" width={104} height={104} loading="lazy" />
          <div>
            <span className="label">Cognitive style · for fun</span>
            <h2>Strategist</h2>
          </div>
        </div>
        <p className="caption">An example with made-up values, to show what your report looks like.</p>
      </section>

      <section className="stack" aria-label="Sample certificate">
        <h2>A certificate with your name</h2>
        <Certificate sample name="Alex Morgan" estimate={SAMPLE.estimate} date="1 June 2026" id="4829 1375" />
      </section>

      <section className="stack" aria-label="Courses">
        <h2>Courses for AI training work</h2>
        <p className="muted">
          Companies that build AI pay people to rate, rank and correct AI answers. These {COURSES.length} courses ({LESSON_COUNT} lessons, about {COURSE_MINUTES} minutes) teach the skills their screenings test.
        </p>
        {COURSES.map((course) => (
          <div className="course" key={course.id}>
            <div className="world"><img src={`/art/courses/${course.cover}.webp`} alt="" width={960} height={640} loading="lazy" /></div>
            <div className="stack" style={{ padding: "4px 4px 0", gap: 6 }}>
              <strong>{course.title}</strong>
              <p className="muted">{course.summary}</p>
              <span className="caption">{course.lessons.length} lessons</span>
            </div>
          </div>
        ))}
        <p className="caption">{COURSE_DISCLAIMER}</p>
      </section>

      <section className="panel" id="plan" data-testid="pricing-notice">
        <span className="label">The plan</span>
        <h2>{formatMoney(PLAN.trialPriceCents)} for {PLAN.trialDays} days</h2>
        <ul className="includes">
          <li>Your score estimate and its likely range</li>
          <li>How you compare with other test takers</li>
          <li>Your result in each of the five skills</li>
          <li>Your cognitive style</li>
          <li>A certificate with your name</li>
          <li>{COURSES.length} courses ({LESSON_COUNT} lessons) on getting AI training work</li>
        </ul>
        <p>
          Taking the test is free. Seeing your score and report needs a paid plan: <strong>{termsLine()}</strong>
        </p>
        <a className="btn btn-primary" href="/start">Start the free test</a>
      </section>
      <p className="caption">
        Your result is an estimate of reasoning ability from an online test, for education and entertainment. It is not a clinical assessment.
      </p>
    </main>
  );
}
