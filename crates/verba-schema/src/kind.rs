//! Issue taxonomy and the finer kind returned by the explanation call.

use serde::{Deserialize, Serialize};

/// The kind of a highlight. Every kind maps to a configurable colour **and**
/// underline style (the UI must never rely on colour alone).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum IssueKind {
    Spelling,
    Grammar,
    Punctuation,
    WordChoice,
    Style,
}

impl IssueKind {
    /// Human readable label used in popovers and the issues panel.
    pub fn label(self) -> &'static str {
        match self {
            IssueKind::Spelling => "Spelling",
            IssueKind::Grammar => "Grammar",
            IssueKind::Punctuation => "Punctuation",
            IssueKind::WordChoice => "Word choice",
            IssueKind::Style => "Style",
        }
    }

    /// The underline style used by default for this kind. Rendering must
    /// combine this with a colour so that meaning is never carried by colour
    /// alone.
    pub fn default_underline(self) -> Underline {
        match self {
            IssueKind::Spelling => Underline::Dotted,
            IssueKind::Grammar => Underline::Wavy,
            IssueKind::Punctuation => Underline::Dashed,
            IssueKind::WordChoice => Underline::Dotted,
            IssueKind::Style => Underline::Solid,
        }
    }
}

/// The finer kind returned by the explanation call. It is shown as a sub-label
/// only; it never changes the painted [`IssueKind`] or its colour.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ExplanationKind {
    Grammar,
    Spelling,
    Punctuation,
    Capitalization,
    Preposition,
    WordChoice,
    MissingWord,
    ExtraWord,
    Style,
    Tone,
    Clarity,
    Concision,
}

impl ExplanationKind {
    pub fn label(self) -> &'static str {
        match self {
            ExplanationKind::Grammar => "Grammar",
            ExplanationKind::Spelling => "Spelling",
            ExplanationKind::Punctuation => "Punctuation",
            ExplanationKind::Capitalization => "Capitalisation",
            ExplanationKind::Preposition => "Preposition",
            ExplanationKind::WordChoice => "Word choice",
            ExplanationKind::MissingWord => "Missing word",
            ExplanationKind::ExtraWord => "Extra word",
            ExplanationKind::Style => "Style",
            ExplanationKind::Tone => "Tone",
            ExplanationKind::Clarity => "Clarity",
            ExplanationKind::Concision => "Concision",
        }
    }
}

/// How a highlight is underlined. Paired with a colour this satisfies the
/// "never colour alone" principle.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Underline {
    Solid,
    Wavy,
    Dotted,
    Dashed,
}
