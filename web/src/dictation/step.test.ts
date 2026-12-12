import { describe, expect, it } from "vitest";
import { clampSeconds, stepSeconds } from "./step";

describe("clampSeconds", () => {
  it("clamps below the minimum", () => {
    expect(clampSeconds(1, 5, 30, 7)).toBe(5);
  });

  it("clamps above the maximum", () => {
    expect(clampSeconds(99, 5, 30, 7)).toBe(30);
  });

  it("falls back for non-finite values", () => {
    expect(clampSeconds(Number.NaN, 5, 30, 7)).toBe(7);
    expect(clampSeconds(Number.POSITIVE_INFINITY, 5, 30, 7)).toBe(7);
  });

  it("rounds in-range values", () => {
    expect(clampSeconds(7.4, 5, 30, 7)).toBe(7);
    expect(clampSeconds(7.6, 5, 30, 7)).toBe(8);
  });
});

describe("stepSeconds", () => {
  it("steps within the bounds", () => {
    expect(stepSeconds(10, 5, 5, 30)).toBe(15);
    expect(stepSeconds(10, -5, 5, 30)).toBe(5);
  });

  it("does not step past the bounds", () => {
    expect(stepSeconds(28, 5, 5, 30)).toBe(30);
    expect(stepSeconds(7, -5, 5, 30)).toBe(5);
  });
});
