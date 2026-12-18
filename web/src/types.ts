// Mirrors crates/verba-schema client types.

export type IssueKind =
  | "spelling"
  | "grammar"
  | "punctuation"
  | "word_choice"
  | "style";

/** The finer kind returned by the explanation call, shown as a sub-label only. */
export type ExplanationKind =
  | "grammar"
  | "spelling"
  | "punctuation"
  | "capitalization"
  | "preposition"
  | "word_choice"
  | "missing_word"
  | "extra_word"
  | "style"
  | "tone"
  | "clarity"
  | "concision";

export type Mode = "correct" | "better" | "polished";

export interface ModeOptions {
  correct_strictness: "minimal" | "thorough";
  better_strength: "light" | "medium" | "strong";
  polished_shorten: "off" | "light" | "strong";
  polished_register: "match" | "neutral" | "formal" | "casual" | "confident";
}

export type Language = "english" | "french";

export interface Utf16Range {
  start: number;
  end: number;
}

export interface Issue {
  id: string;
  utf16: Utf16Range;
  kind: IssueKind;
  original: string;
  replacement: string;
  explanation?: string;
  /** Finer kind from the explanation call; never changes `kind`. */
  detailKind?: ExplanationKind;
}

/** On-demand detailed explanation for a single correction. */
export interface DetailedExplanation {
  rule: string;
  why: string;
}

export interface ClientStarted {
  event: "started";
  request_id: string;
  mode: Mode;
  language: Language;
  ai: boolean;
}

export interface ClientHighlights {
  event: "highlights";
  request_id: string;
  issues: Issue[];
}

export interface ClientExplanation {
  event: "explanation";
  id: string;
  kind?: ExplanationKind;
  explanation: string;
}

export interface ClientParagraphError {
  event: "paragraph_error";
  request_id: string;
  paragraph: number;
  message: string;
}

export interface ClientDone {
  event: "done";
  request_id: string;
}

export interface ClientError {
  event: "error";
  message: string;
}

export type ClientEvent =
  | ClientStarted
  | ClientHighlights
  | ClientExplanation
  | ClientParagraphError
  | ClientDone
  | ClientError;

export interface ModelsResponse {
  models: string[];
  default?: string;
  error?: string;
}

export interface HealthResponse {
  ok: boolean;
  ai: boolean;
  backend: string;
  provider: string;
  base_url?: string;
}

export interface SettingsView {
  configured: boolean;
  model: string;
  backend: string;
  provider: string;
  base_url: string;
}

// ---- Dictation ------------------------------------------------------------

export type Strictness = "strict" | "lenient";

export type MismatchKind =
  | "missing"
  | "extra"
  | "wrong_word"
  | "accent"
  | "case"
  | "punctuation";

export interface Utf16Span {
  start: number;
  end: number;
}

export interface Mismatch {
  kind: MismatchKind;
  target_word?: string;
  typed_word?: string;
  target_index?: number;
  typed_index?: number;
  target_span?: Utf16Span;
  typed_span?: Utf16Span;
  typed_anchor?: number;
}

export interface Attempt {
  score: number;
  weighted_errors: number;
  target_words: number;
  mismatches: Mismatch[];
  strictness: Strictness;
  max_score: number;
}

