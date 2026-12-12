import { describe, expect, it } from "vitest";
import type { Mismatch } from "../types";
import { buildMarkedHtml, buildTargetHtml, type MarkLabels } from "./marks";

const labels: MarkLabels = {
  kind: (kind) => `label:${kind}`,
  missing: "Missing word",
};

describe("buildMarkedHtml", () => {
  it("renders a wrong-word span with its class and title", () => {
    const mismatches: Mismatch[] = [
      { kind: "wrong_word", typed_span: { start: 0, end: 4 } },
    ];
    expect(buildMarkedHtml("helo world", mismatches, labels)).toBe(
      '<span class="mk wrong" title="label:wrong_word">helo</span> world',
    );
  });

  it("escapes HTML-sensitive characters", () => {
    const mismatches: Mismatch[] = [
      { kind: "wrong_word", typed_span: { start: 0, end: 1 } },
    ];
    expect(buildMarkedHtml("< b & c", mismatches, labels)).toBe(
      '<span class="mk wrong" title="label:wrong_word">&lt;</span> b &amp; c',
    );
  });

  it("renders the missing-word marker with the missing label", () => {
    const mismatches: Mismatch[] = [
      { kind: "missing", typed_anchor: 0 },
    ];
    expect(buildMarkedHtml("", mismatches, labels)).toBe(
      '<span class="mk miss" title="Missing word">＋</span>',
    );
  });
});

describe("buildTargetHtml", () => {
  it("marks target spans of missing words", () => {
    const mismatches: Mismatch[] = [
      { kind: "missing", target_span: { start: 4, end: 9 } },
    ];
    expect(buildTargetHtml("one three", mismatches)).toBe(
      'one <span class="mk miss">three</span>',
    );
  });

  it("escapes target text", () => {
    const mismatches: Mismatch[] = [
      { kind: "missing", target_span: { start: 0, end: 1 } },
    ];
    expect(buildTargetHtml("<x>", mismatches)).toBe(
      '<span class="mk miss">&lt;</span>x&gt;',
    );
  });

  it("clamps and de-overlaps target spans", () => {
    const mismatches: Mismatch[] = [
      { kind: "missing", target_span: { start: 1, end: 3 } },
      { kind: "missing", target_span: { start: 2, end: 99 } },
    ];
    expect(buildTargetHtml("abcdef", mismatches)).toBe(
      'a<span class="mk miss">bc</span><span class="mk miss">def</span>',
    );
  });
});
