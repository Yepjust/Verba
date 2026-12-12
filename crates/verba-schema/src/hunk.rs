//! A "hunk" is one correction produced by diffing the model's rewrite against
//! the original text. Offsets come from the diff, never from the model.

use serde::{Deserialize, Serialize};

use crate::kind::{ExplanationKind, IssueKind};
use crate::offset::ByteRange;

/// One replacement the model made, with its exact range in the original.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Hunk {
    pub id: String,
    pub bytes: ByteRange,
    pub original: String,
    pub replacement: String,
    /// Provisional kind, refined later by the explanation call.
    pub kind: IssueKind,
}

/// One explanation returned by the explanation call.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct HunkExplanation {
    pub id: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub kind: Option<ExplanationKind>,
    pub explanation: String,
}
