//! A final issue shown by the browser: a hunk with document offsets.

use serde::{Deserialize, Serialize};

use crate::kind::IssueKind;
use crate::offset::{ByteRange, Utf16Range};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Issue {
    pub id: String,
    pub bytes: ByteRange,
    pub utf16: Utf16Range,
    pub kind: IssueKind,
    pub original: String,
    pub replacement: String,
    /// Rule hits used to carry their message here; with AI-only corrections
    /// this is filled in as the explanation arrives.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub explanation: Option<String>,
}
