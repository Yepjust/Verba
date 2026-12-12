import { describe, expect, it } from "vitest";
import { formatTime, parseTime, parseYouTubeId } from "./media";

describe("parseTime", () => {
  it("converts mm:ss to seconds", () => {
    expect(parseTime("01:02")).toBe(62);
  });

  it("returns 0 for empty or invalid input", () => {
    expect(parseTime("")).toBe(0);
    expect(parseTime("abc")).toBe(0);
    expect(parseTime("01:xx")).toBe(0);
  });
});

describe("formatTime", () => {
  it("formats seconds as mm:ss", () => {
    expect(formatTime(62)).toBe("01:02");
  });
});

describe("parseYouTubeId", () => {
  it("extracts an id from a watch URL", () => {
    expect(parseYouTubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe(
      "dQw4w9WgXcQ",
    );
  });

  it("extracts an id from a youtu.be URL", () => {
    expect(parseYouTubeId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
  });

  it("extracts an id from an embed URL", () => {
    expect(parseYouTubeId("https://www.youtube.com/embed/dQw4w9WgXcQ")).toBe(
      "dQw4w9WgXcQ",
    );
  });

  it("extracts an id from a shorts URL with a query", () => {
    expect(
      parseYouTubeId("https://www.youtube.com/shorts/dQw4w9WgXcQ?feature=share"),
    ).toBe("dQw4w9WgXcQ");
  });

  it("accepts a bare 11-character id", () => {
    expect(parseYouTubeId("dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
  });

  it("returns null for invalid input", () => {
    expect(parseYouTubeId("not a video")).toBeNull();
    expect(parseYouTubeId("")).toBeNull();
  });
});
