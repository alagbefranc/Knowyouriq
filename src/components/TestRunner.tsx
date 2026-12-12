"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Glyph } from "@/components/Glyph";
import { Says, TopBar } from "@/components/Lesson";
import { GOAL_IDS, GOALS, isGoal, type GoalId } from "@/lib/goals";
import { SKILL_LABELS, SKILLS, type PublicQuestion } from "@/lib/questions";

async function post(url: string, body?: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message ?? "Request failed");
  return data;
}

const GOAL_ICONS: Record<GoalId, string> = { "ai-work": "wrench", compare: "star", sharp: "fire", curious: "key" };

export function TestRunner(props: { attemptId: string; questions: PublicQuestion[]; answeredIds: string[]; goal: string | null }) {
  const { attemptId, questions } = props;
  const router = useRouter();
  // Resume at the first unanswered question after a refresh.
  const [index, setIndex] = useState(() => {
    const done = new Set(props.answeredIds);
    const first = questions.findIndex((item) => !done.has(item.id));
    return first === -1 ? questions.length : first;
  });
  // Before question 1: one question about why they are here, then a short reassurance.
  // Skipped on return visits once the goal is saved or any question is answered.
  const [intro, setIntro] = useState<"goal" | "reassure" | null>(props.goal || props.answeredIds.length > 0 ? null : "goal");
  const [goal, setGoalChoice] = useState<GoalId | null>(isGoal(props.goal) ? props.goal : null);
  const [savingGoal, setSavingGoal] = useState(false);
  // Scoring shows each section being marked before the result opens.
  const [marked, setMarked] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [sectionDone, setSectionDone] = useState<string | null>(null);
  // Id of the memory question whose set has been hidden. Derived this way so the
  // set shows on the very first render of the question, with no flash of the options.
  const [recalled, setRecalled] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shownAt = useRef(0);
  const finishing = useRef(false);

  const question = questions[index];

  // The memory set hides when its time runs out, or sooner if the player says they are ready.
  const memorizing = Boolean(question?.memorize) && recalled !== question?.id;
  function endMemorizing() {
    if (question) setRecalled(question.id);
    shownAt.current = performance.now();
  }

  useEffect(() => {
    if (!question || sectionDone || intro) return;
    setSelected(null);
    shownAt.current = performance.now();
    if (!question.memorize || recalled === question.id) return;
    const timer = setTimeout(endMemorizing, question.memorize.ms);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question, sectionDone, recalled, intro]);

  const scoring = index >= questions.length && !sectionDone;
  useEffect(() => {
    if (!scoring || finishing.current) return;
    finishing.current = true;
    // One section is marked every 600ms; the result opens when scoring has finished and all five are shown.
    const ticker = setInterval(() => setMarked((n) => Math.min(SKILLS.length, n + 1)), 600);
    const shown = new Promise((resolve) => setTimeout(resolve, 600 * SKILLS.length + 400));
    Promise.all([post(`/api/attempts/${attemptId}/complete`), shown])
      .then(() => router.push(`/result/${attemptId}`))
      .catch((cause: Error) => {
        finishing.current = false;
        setError(cause.message);
      });
    return () => clearInterval(ticker);
  }, [scoring, attemptId, router]);

  async function saveGoal() {
    if (!goal) return;
    setSavingGoal(true);
    setError(null);
    try {
      await post(`/api/attempts/${attemptId}/goal`, { goal });
      setIntro("reassure");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save. Try again.");
    } finally {
      setSavingGoal(false);
    }
  }

  // Their lesson flow: tap a card to select it (it can still be changed), then confirm in the bottom bar.
  const [saving, setSaving] = useState(false);
  async function submit() {
    if (!question || selected === null || saving) return;
    setSaving(true);
    setError(null);
    try {
      await post(`/api/attempts/${attemptId}/answers`, {
        questionId: question.id,
        choice: selected,
        ms: performance.now() - shownAt.current,
      });
      const next = questions[index + 1];
      if (!next || next.skill !== question.skill) setSectionDone(SKILL_LABELS[question.skill]);
      setIndex(index + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your answer. Try again.");
    } finally {
      setSaving(false);
    }
  }

  if (intro === "goal") {
    return (
      <>
        <TopBar value={0.5} label="Getting started" />
        <div className="lesson-body">
          <Says>What brings you here?</Says>
          <div className="opts" role="radiogroup" aria-label="What brings you here?">
            {GOAL_IDS.map((id) => (
              <button key={id} className="opt" role="radio" aria-checked={goal === id} data-testid="goal" onClick={() => setGoalChoice(id)}>
                <img className="ico" src={`/art/sprites/${GOAL_ICONS[id]}.webp`} alt="" width={34} height={34} />
                <span>{GOALS[id].label}</span>
              </button>
            ))}
          </div>
          {error && <p className="error" role="alert">{error}</p>}
        </div>
        <div className="foot">
          <button className="btn btn-primary" disabled={!goal || savingGoal} onClick={saveGoal}>Continue</button>
        </div>
      </>
    );
  }

  if (intro === "reassure" && goal) {
    return (
      <>
        <TopBar value={0.75} label="Getting started" />
        <div className="lesson-body middle center">
          <img className="quo beat" style={{ "--s": 0.92 } as React.CSSProperties} src="/art/quo-celebrate.webp" alt="" width={190} height={190} />
          <h1 className="beat" style={{ "--d": "50ms", "--y": "8px" } as React.CSSProperties}>You are in the right place</h1>
          <p className="muted beat" style={{ "--d": "90ms", "--y": "4px" } as React.CSSProperties} data-testid="reassure">{GOALS[goal].reassure}</p>
        </div>
        <div className="foot">
          <button className="btn btn-primary" onClick={() => setIntro(null)}>Start the test</button>
        </div>
      </>
    );
  }

  if (sectionDone) {
    const last = index >= questions.length;
    const finished = questions[index - 1]!.skill;
    return (
      <>
        <TopBar value={index / questions.length} label="Questions answered" />
        {/* Seen five times a test: the artwork leads, the words follow in shrinking gaps, done in about 300ms. */}
        <div className="lesson-body middle center" key={`done-${index}`}>
          <div className="world world-tall beat" style={{ "--s": 0.97, width: "100%" } as React.CSSProperties}>
            <img src={`/art/worlds/${finished}.webp`} alt="" width={960} height={640} />
          </div>
          <h1 className="beat" style={{ "--d": "50ms", "--y": "8px" } as React.CSSProperties}>
            Section complete: <mark>{sectionDone}</mark>
          </h1>
          <div className="stats beat" style={{ "--d": "90ms", "--y": "4px" } as React.CSSProperties}>
            <div className="stat"><span>Sections</span><strong>{index / 5} of 5</strong></div>
            <div className="stat" data-c="blue"><span>To go</span><strong>{last ? "All done" : `${questions.length - index} questions`}</strong></div>
          </div>
        </div>
        <div className="foot">
          <button className="btn btn-primary" onClick={() => setSectionDone(null)}>
            {last ? "See my result" : "Continue"}
          </button>
        </div>
      </>
    );
  }

  if (!question) {
    return (
      <>
        <span />
        <div className="lesson-body middle center">
          <div className="ring" aria-hidden="true" />
          <h1>Scoring your answers</h1>
          <ul className="marking" aria-live="polite">
            {SKILLS.map((skill, i) => (
              <li key={skill} data-done={i < marked}>
                <i aria-hidden="true" />
                <span>{SKILL_LABELS[skill]}</span>
                <span className="caption">{i < marked ? "Scored" : i === marked ? "Scoring" : ""}</span>
              </li>
            ))}
          </ul>
          {error && <p className="error" role="alert">{error}</p>}
        </div>
        <span />
      </>
    );
  }

  const pictures = question.options.every((option) => /^(img|n|w):/.test(option));
  const strip = (tokens: string[]) => {
    const size = tokens.length > 7 ? "xs" : tokens.length > 4 ? "sm" : tokens.length === 1 ? "xl" : "md";
    return tokens.map((token, i) => <Glyph key={i} token={token} size={size} />);
  };

  return (
    <>
      <TopBar
        value={index / questions.length}
        label="Questions answered"
        count={<span className="count" data-testid="position">{index + 1} of {questions.length}</span>}
      />
      <div className="lesson-body enter" key={`${question.id}-${memorizing ? "show" : "ask"}`}>
        <span className="tag" data-skill={question.skill}>{SKILL_LABELS[question.skill]}</span>
        {memorizing && question.memorize ? (
          <>
            <p className="prompt">Remember these</p>
            <div className="tray" data-testid="memorize">{strip(question.memorize.items)}</div>
            <div className="countdown" style={{ "--ms": `${question.memorize.ms}ms` } as React.CSSProperties} />
            <p className="caption center-text">You have {Math.round(question.memorize.ms / 1000)} seconds. Take your time.</p>
          </>
        ) : (
          <>
            <p className="prompt" data-testid="prompt">{question.prompt}</p>
            {question.sequence && <div className="tray">{strip(question.sequence)}</div>}
            <div className={`opts${pictures ? " opts-grid" : ""}`}>
              {question.options.map((option, choice) => (
                <button
                  key={option}
                  className="opt"
                  data-testid="option"
                  aria-pressed={selected === choice}
                  disabled={saving}
                  onClick={() => setSelected(choice)}
                >
                  <Glyph token={option} size="lg" />
                  <span className="chip">{choice + 1}</span>
                </button>
              ))}
            </div>
          </>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
      <div className="foot">
        {memorizing ? (
          <button className="btn btn-primary" data-testid="ready" onClick={endMemorizing}>I have got it</button>
        ) : (
          <button className="btn btn-primary" data-testid="submit" disabled={selected === null || saving} onClick={submit}>Continue</button>
        )}
      </div>
    </>
  );
}
