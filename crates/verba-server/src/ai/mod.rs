//! AI providers, behind a trait so the backend and a future local model are
//! swappable. The Corrector uses a whole-text rewrite + diff.

pub mod openai;
pub mod prompt;
pub mod rewrite;

use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use verba_schema::{ByteRange, ExplanationKind, Hunk, HunkExplanation, Language, Mode, ModeOptions};

/// Everything the rewrite call needs for one paragraph.
#[derive(Debug, Clone)]
pub struct RewriteContext {
    pub text: String,
    pub mode: Mode,
    pub options: ModeOptions,
    /// The text's writing language. Corrections stay in this language.
    pub language: Language,
    /// Set on the contract-retry attempt so the prompt can be stricter.
    pub retry_hint: Option<String>,
}

/// Everything the explanation call needs. Explanations are written in the
/// app's UI language, independent from the text's writing language.
#[derive(Debug, Clone)]
pub struct ExplainContext {
    pub paragraph: String,
    pub hunks: Vec<Hunk>,
    pub language: Language,
}

/// Everything the on-demand detailed explanation needs for one correction.
#[derive(Debug, Clone)]
pub struct ExplainDetailContext {
    pub paragraph: String,
    pub original: String,
    pub replacement: String,
    /// Optional UTF-8 byte range of the correction inside `paragraph`.
    pub context_range: Option<ByteRange>,
    pub mode: Mode,
    /// The text's writing language.
    pub language: Language,
    /// The app's UI language; the detailed explanation is written in it.
    pub ui_language: Language,
}

/// A longer explanation returned only when the user asks for more detail.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct DetailedExplanation {
    pub rule: String,
    pub why: String,
}

/// A source of model output.
#[async_trait]
pub trait AiProvider: Send + Sync {
    /// Return the fully corrected text for one paragraph (temperature 0).
    async fn rewrite(&self, ctx: &RewriteContext) -> Result<String, String>;

    /// Return an explanation (and a finer kind) for each hunk.
    async fn explain_hunks(&self, ctx: &ExplainContext) -> Result<Vec<HunkExplanation>, String>;

    /// Return a fuller rule/context explanation for one correction.
    async fn explain_detail(&self, ctx: &ExplainDetailContext) -> Result<DetailedExplanation, String>;
}

/// Map a finer kind string from a model to an [`ExplanationKind`]. Unknown
/// values are ignored (the sub-label simply stays empty).
pub fn kind_from_str(s: &str) -> Option<ExplanationKind> {
    match s.trim().to_lowercase().replace(['-', ' '], "_").as_str() {
        "grammar" => Some(ExplanationKind::Grammar),
        "spelling" => Some(ExplanationKind::Spelling),
        "punctuation" => Some(ExplanationKind::Punctuation),
        "capitalization" | "capitalisation" => Some(ExplanationKind::Capitalization),
        "preposition" => Some(ExplanationKind::Preposition),
        "word_choice" | "wordchoice" => Some(ExplanationKind::WordChoice),
        "missing_word" => Some(ExplanationKind::MissingWord),
        "extra_word" => Some(ExplanationKind::ExtraWord),
        "style" => Some(ExplanationKind::Style),
        "tone" => Some(ExplanationKind::Tone),
        "clarity" => Some(ExplanationKind::Clarity),
        "concision" => Some(ExplanationKind::Concision),
        _ => None,
    }
}
