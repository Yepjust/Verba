import { describe, expect, it } from "vitest";
import { createExercise } from "./exercise";

describe("createExercise", () => {
  it("applies the documented defaults", () => {
    expect(createExercise("Exercise 1", 7, 30)).toEqual({
      name: "Exercise 1",
      target: "",
      confirmed: false,
      typed: "",
      strictness: "strict",
      maxScore: 100,
      attempts: [],
      auto: false,
      listenSeconds: 7,
      typeSeconds: 30,
      sourceKind: "youtube",
      sourceValue: "",
      sourceName: "",
      sourceUrl: "",
      sourceIsVideo: false,
      start: "00:00",
      end: "00:00",
    });
  });

  it("uses the passed name and seconds", () => {
    const exercise = createExercise("Custom", 12, 45);
    expect(exercise.name).toBe("Custom");
    expect(exercise.listenSeconds).toBe(12);
    expect(exercise.typeSeconds).toBe(45);
  });

  it("builds independent instances", () => {
    const a = createExercise("A", 7, 30);
    const b = createExercise("B", 7, 30);
    expect(a.attempts).not.toBe(b.attempts);
  });
});
