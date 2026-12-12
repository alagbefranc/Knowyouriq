// Why someone is taking the test. Asked once before the first question, then
// used to word the reassurance screen and to pick the course recommended first.

export const GOALS = {
  "ai-work": {
    label: "Get ready for AI training work",
    reassure: "Good plan. Screenings for AI training work lean on the same reasoning these puzzles use. Your report comes with courses built for that work.",
    course: "orientation",
  },
  compare: {
    label: "See how I compare",
    reassure: "You will get an estimate, its likely range, and where you sit among other test takers.",
    course: "errors",
  },
  sharp: {
    label: "Keep my mind sharp",
    reassure: "Nice. Five kinds of reasoning, one short session. Take your time; there are no trick questions.",
    course: "errors",
  },
  curious: {
    label: "I am just curious",
    reassure: "Curiosity is reason enough. It takes about 10 minutes and you can stop and come back.",
    course: "rubrics",
  },
} as const;

export type GoalId = keyof typeof GOALS;
export const GOAL_IDS = Object.keys(GOALS) as GoalId[];
export const isGoal = (value: unknown): value is GoalId => typeof value === "string" && Object.hasOwn(GOALS, value);

/** The course to suggest first: by stated goal, with a sensible default. */
export function recommendedCourseId(goal: string | undefined): string {
  return isGoal(goal) ? GOALS[goal].course : "errors";
}
