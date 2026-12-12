//! Client-facing events.
//!
//! The server runs the rewrite/diff pipeline and sends the browser resolved
//! highlights only. The browser never anchors, never merges and never sees a
//! raw model response.

use serde::{Deserialize, Serialize};

use crate::hunk::HunkExplanation;
use crate::issue::Issue;
use crate::mode::{Language, Mode};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "event", rename_all = "snake_case")]
pub enum ClientEvent {
    Started(ClientStarted),
    /// The full set of current highlights. Sent once at the start (empty), then
    /// again after each paragraph's rewrite. The browser replaces its set.
    Highlights(Highlights),
    /// An explanation that attaches to a previously emitted highlight.
    Explanation(HunkExplanation),
    /// A paragraph whose rewrite could not be completed reliably.
    ParagraphError(ParagraphError),
    Done(ClientDone),
    Error(ClientError),
}

impl ClientEvent {
    pub fn to_line(&self) -> String {
        serde_json::to_string(self).expect("ClientEvent is always serialisable")
    }

    pub fn from_line(line: &str) -> Result<ClientEvent, serde_json::Error> {
        serde_json::from_str(line.trim())
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ClientStarted {
    pub request_id: String,
    pub mode: Mode,
    pub language: Language,
    /// Whether an AI provider is configured; the UI shows a hint when false.
    pub ai: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Highlights {
    pub request_id: String,
    pub issues: Vec<Issue>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ParagraphError {
    pub request_id: String,
    pub paragraph: usize,
    pub message: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ClientDone {
    pub request_id: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ClientError {
    pub message: String,
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::kind::IssueKind;
    use crate::offset::{ByteRange, Utf16Range};

    #[test]
    fn highlights_round_trip_on_the_wire() {
        let ev = ClientEvent::Highlights(Highlights {
            request_id: "r1".into(),
            issues: vec![Issue {
                id: "e1".into(),
                bytes: ByteRange::new(11, 15),
                utf16: Utf16Range { start: 11, end: 15 },
                kind: IssueKind::Grammar,
                original: "goed".into(),
                replacement: "went".into(),
                explanation: None,
            }],
        });
        let line = ev.to_line();
        assert!(line.contains("\"event\":\"highlights\""));
        assert_eq!(ClientEvent::from_line(&line).unwrap(), ev);
    }
}
