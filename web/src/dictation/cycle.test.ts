import { describe, expect, it } from "vitest";
import {
  chunkBoundary,
  cycleRangeEnd,
  isAtSegmentEnd,
  resolveChunkStart,
  typingOutcome,
  typingRatio,
  typingRemainingMs,
} from "./cycle";

describe("cycleRangeEnd", () => {
  it("uses the duration when no end is set", () => {
    expect(cycleRangeEnd(120, 0, 0)).toBe(120);
    expect(cycleRangeEnd(120, 10, 10)).toBe(120);
  });

  it("clamps a set end to the duration", () => {
    expect(cycleRangeEnd(120, 60, 0)).toBe(60);
    expect(cycleRangeEnd(120, 200, 10)).toBe(120);
  });
});

describe("isAtSegmentEnd", () => {
  it("honours the epsilon", () => {
    expect(isAtSegmentEnd(59.96, 60)).toBe(true);
    expect(isAtSegmentEnd(59.9, 60)).toBe(false);
  });

  it("is false for a zero range end", () => {
    expect(isAtSegmentEnd(0, 0)).toBe(false);
  });
});

describe("chunkBoundary", () => {
  it("caps the listen chunk at the range end", () => {
    expect(chunkBoundary(10, 7, 30)).toBe(17);
    expect(chunkBoundary(28, 7, 30)).toBe(30);
  });
});

describe("resolveChunkStart", () => {
  it("adopts a backward jump once the anchor guard has passed", () => {
    expect(resolveChunkStart(20, 5, 1000, 1001)).toBe(5);
  });

  it("keeps the current chunk start during the guard", () => {
    expect(resolveChunkStart(20, 5, 1000, 999)).toBe(20);
  });

  it("ignores forward movement", () => {
    expect(resolveChunkStart(20, 25, 0, 1001)).toBe(20);
  });
});

describe("typingRemainingMs", () => {
  it("never goes negative", () => {
    expect(typingRemainingMs(5000, 3000)).toBe(2000);
    expect(typingRemainingMs(5000, 6000)).toBe(0);
  });
});

describe("typingRatio", () => {
  it("clamps between zero and one", () => {
    expect(typingRatio(500, 1000)).toBe(0.5);
    expect(typingRatio(-100, 1000)).toBe(0);
    expect(typingRatio(2000, 1000)).toBe(1);
  });

  it("returns zero for a non-positive total", () => {
    expect(typingRatio(500, 0)).toBe(0);
  });
});

describe("typingOutcome", () => {
  it("wraps at the end when looping", () => {
    expect(
      typingOutcome({ current: 60, rangeEnd: 60, rangeStart: 5, loop: true }),
    ).toEqual({ atEnd: true, wrap: true, start: 5 });
  });

  it("finishes at the end without looping", () => {
    expect(
      typingOutcome({ current: 60, rangeEnd: 60, rangeStart: 5, loop: false }),
    ).toEqual({ atEnd: true, wrap: false, start: 5 });
  });

  it("resumes mid-segment", () => {
    expect(
      typingOutcome({ current: 30, rangeEnd: 60, rangeStart: 5, loop: true }),
    ).toEqual({ atEnd: false, wrap: false, start: 5 });
  });
});
