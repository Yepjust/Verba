//! `verba-schema` is the single source of truth for Verba's data types: the
//! client event stream, issue taxonomy, mode policies, offset handling, and the
//! deterministic dictation scoring.
//!
//! Per the working agreement, change types here first, then update the tests
//! and build on them.

pub mod client;
pub mod contract;
pub mod dictation;
pub mod diff;
pub mod hunk;
pub mod issue;
pub mod kind;
pub mod mode;
pub mod offset;

pub use client::{
    ClientDone, ClientError, ClientEvent, ClientStarted, Highlights, ParagraphError,
};
pub use contract::{CheckRequest, DictationScoreRequest, ModelsResponse};
pub use dictation::{
    score_attempt, tokenize, Attempt, Exercise, Mismatch, MismatchKind, Strictness, Word,
};
pub use diff::{diff_to_hunks, DiffResult};
pub use hunk::{Hunk, HunkExplanation};
pub use issue::Issue;
pub use kind::{ExplanationKind, IssueKind, Underline};
pub use mode::{
    CorrectStrictness, Language, Mode, ModeOptions, ModePolicy, Register, Shorten, Strength,
};
pub use offset::{ByteRange, CharRange, OffsetMap, Utf16Range};
