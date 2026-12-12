import { describe, expect, it } from "vitest";
import { COURSES } from "@/lib/courses";
import { GOAL_IDS, GOALS, isGoal, recommendedCourseId } from "@/lib/goals";

describe("goals", () => {
  it("offers four goals, each with a label and a reassurance", () => {
    expect(GOAL_IDS).toHaveLength(4);
    for (const id of GOAL_IDS) {
      expect(GOALS[id].label.length).toBeGreaterThan(8);
      expect(GOALS[id].reassure.length).toBeGreaterThan(40);
    }
  });
  it("recommends a course that exists for every goal, and a default otherwise", () => {
    const ids = COURSES.map((c) => c.id);
    for (const id of GOAL_IDS) expect(ids).toContain(recommendedCourseId(id));
    expect(recommendedCourseId("ai-work")).toBe("orientation");
    expect(ids).toContain(recommendedCourseId(undefined));
    expect(ids).toContain(recommendedCourseId("made-up"));
  });
  it("recognises only its own goal ids", () => {
    expect(isGoal("sharp")).toBe(true);
    for (const bad of ["", "toString", 3, null, undefined]) expect(isGoal(bad)).toBe(false);
  });
  it("promises nothing about results, work or income in the reassurance copy", () => {
    const text = GOAL_IDS.map((id) => GOALS[id].reassure).join(" ").toLowerCase();
    for (const banned of ["guarantee", "you will get hired", "earn", "high score", "genius"]) expect(text).not.toContain(banned);
  });
});
