import { describe, expect, it } from "vitest";
import {
  chooseCaptionTrack,
  formatTime,
  normalizeCaptionTrack,
  parseTime,
  parseYouTubeId,
  youtubePlayerVars,
} from "./media";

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

describe("youtubePlayerVars", () => {
  it("asks for captions only when the setting is on", () => {
    expect(youtubePlayerVars(0, 0, false)).toMatchObject({
      controls: 0,
      cc_load_policy: 0,
    });
    expect(youtubePlayerVars(0, 0, true)).toMatchObject({
      controls: 0,
      cc_load_policy: 1,
    });
  });
});

describe("caption track selection", () => {
  it("normalizes API tracks and rejects empty selections", () => {
    expect(normalizeCaptionTrack({})).toBeNull();
    expect(
      normalizeCaptionTrack({
        languageCode: "en",
        kind: "",
        name: "English",
        extra: "ignored",
      }),
    ).toEqual({ languageCode: "en", kind: "", name: "English" });
  });

  it("uses auto-generated captions to avoid a translated manual track", () => {
    expect(
      chooseCaptionTrack([
        { languageCode: "en", kind: "asr", name: "English (auto)" },
        { languageCode: "fr", kind: "", name: "French" },
      ]),
    ).toEqual({ languageCode: "en", kind: "asr", name: "English (auto)" });
  });

  it("matches the manual track in the original language when known", () => {
    const tracks = [
      { languageCode: "de-DE", kind: "", name: "German" },
      { languageCode: "en", kind: "", name: "English" },
      { languageCode: "en", kind: "asr", name: "English (auto)" },
      { languageCode: "fr-FR", kind: "", name: "French" },
      { languageCode: "fr", kind: "asr", name: "French (auto)" },
    ];
    expect(chooseCaptionTrack(tracks, "en")).toEqual({
      languageCode: "en",
      kind: "",
      name: "English",
    });
    expect(chooseCaptionTrack(tracks, "fr")).toEqual({
      languageCode: "fr-FR",
      kind: "",
      name: "French",
    });
  });

  it("prefers a manual track that shares the auto-generated language", () => {
    expect(
      chooseCaptionTrack([
        { languageCode: "en", kind: "asr", name: "English (auto)" },
        { languageCode: "fr", kind: "asr", name: "French (auto)" },
        { languageCode: "fr-FR", kind: "", name: "French" },
      ]),
    ).toEqual({ languageCode: "fr-FR", kind: "", name: "French" });
  });

  it("falls back to an available auto-generated track", () => {
    expect(
      chooseCaptionTrack([
        { languageCode: "en", kind: "asr", name: "English (auto)" },
      ]),
    ).toEqual({ languageCode: "en", kind: "asr", name: "English (auto)" });
    expect(chooseCaptionTrack(null)).toBeNull();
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
