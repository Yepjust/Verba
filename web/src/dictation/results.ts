import type { Attempt } from "../types";
import { buildMarkedHtml, buildTargetHtml, type MarkLabels } from "./marks";

export interface ResultsStrings {
  of: string;
  wordsWrong: string;
  attempt: string;
  latestNote: string;
  latest: string;
  first: string;
  yourDictation: string;
  targetText: string;
}

export function resultsHtml(input: {
  attempt: Attempt;
  attemptCount: number;
  firstScore: number;
  typed: string;
  target: string;
  labels: MarkLabels;
  strings: ResultsStrings;
}): string {
  const { attempt, attemptCount, firstScore, typed, target, labels, strings } = input;
  const kinds = new Set(attempt.mismatches.map((m) => m.kind));
  const typedHtml = buildMarkedHtml(typed, attempt.mismatches, labels);
  const targetHtml = buildTargetHtml(target, attempt.mismatches);

  return (
    `<div class="sc">${attempt.score}<small> / ${attempt.max_score}</small></div>` +
    `<div class="hint">${attempt.mismatches.length} ${strings.of} ${attempt.target_words} ${strings.wordsWrong} · ` +
    `${strings.attempt} ${attemptCount} ${strings.latestNote}</div>` +
    `<div class="hint">${strings.first} ${firstScore} · ${strings.latest} ${attempt.score}</div>` +
    `<div class="chips">${[...kinds].map((k) => `<span class="chip">${labels.kind(k)}</span>`).join("")}</div>` +
    `<div class="ch">${strings.yourDictation}</div><div class="rt">${typedHtml}</div>` +
    `<div class="ch">${strings.targetText}</div><div class="rt">${targetHtml}</div>`
  );
}
