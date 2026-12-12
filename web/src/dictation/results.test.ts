import { describe, expect, it } from "vitest";
import type { Attempt } from "../types";
import type { MarkLabels } from "./marks";
import { resultsHtml, type ResultsStrings } from "./results";

const labels: MarkLabels = {
  kind: (kind) => `kind:${kind}`,
  missing: "Missing word",
};

const strings: ResultsStrings = {
  of: "of",
  wordsWrong: "words wrong",
  attempt: "Attempt",
  latestNote: "(latest is official)",
  latest: "Latest (official)",
  first: "First",
  yourDictation: "Your dictation",
  targetText: "Target text",
};

function makeAttempt(overrides: Partial<Attempt> = {}): Attempt {
  return {
    score: 90,
    weighted_errors: 1,
    target_words: 10,
    mismatches: [],
    strictness: "strict",
    max_score: 100,
    ...overrides,
  };
}

describe("resultsHtml", () => {
  it("renders the score block, chips and sections", () => {
    const html = resultsHtml({
      attempt: makeAttempt({
        mismatches: [{ kind: "wrong_word", typed_span: { start: 0, end: 4 } }],
      }),
      attemptCount: 2,
      firstScore: 80,
      typed: "helo world",
      target: "hello world",
      labels,
      strings,
    });
    expect(html).toContain('<div class="sc">90<small> / 100</small></div>');
    expect(html).toContain('<span class="chip">kind:wrong_word</span>');
    expect(html).toContain('<div class="ch">Your dictation</div>');
    expect(html).toContain('<div class="ch">Target text</div>');
  });

  it("passes masked typed markup through", () => {
    const html = resultsHtml({
      attempt: makeAttempt({
        mismatches: [{ kind: "wrong_word", typed_span: { start: 0, end: 4 } }],
      }),
      attemptCount: 1,
      firstScore: 90,
      typed: "helo world",
      target: "hello world",
      labels,
      strings,
    });
    expect(html).toContain(
      '<div class="rt"><span class="mk wrong" title="kind:wrong_word">helo</span> world</div>',
    );
  });

  it("passes masked target markup through", () => {
    const html = resultsHtml({
      attempt: makeAttempt({
        mismatches: [{ kind: "missing", target_span: { start: 6, end: 11 } }],
      }),
      attemptCount: 1,
      firstScore: 90,
      typed: "hello",
      target: "hello there",
      labels,
      strings,
    });
    expect(html).toContain('hello <span class="mk miss">there</span>');
  });

  it("escapes HTML-sensitive text", () => {
    const html = resultsHtml({
      attempt: makeAttempt(),
      attemptCount: 1,
      firstScore: 100,
      typed: "<script>alert(1)</script>",
      target: "<b>bold</b>",
      labels,
      strings,
    });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("&lt;b&gt;bold&lt;/b&gt;");
  });

  it("shows the attempt count and first/latest scores", () => {
    const html = resultsHtml({
      attempt: makeAttempt({ score: 70 }),
      attemptCount: 3,
      firstScore: 85,
      typed: "",
      target: "",
      labels,
      strings,
    });
    expect(html).toContain("Attempt 3");
    expect(html).toContain("First 85 · Latest (official) 70");
  });
});
