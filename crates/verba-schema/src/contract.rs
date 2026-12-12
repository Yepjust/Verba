//! The HTTP contract shared by the backend and the frontend.

use serde::{Deserialize, Serialize};

use crate::dictation::Strictness;
use crate::mode::{Language, Mode, ModeOptions};

/// `POST /api/check` request body. The server replies with an SSE stream of
/// [`crate::event::StreamEvent`] values.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CheckRequest {
    /// The paragraph to check.
    pub text: String,
    pub mode: Mode,
    /// The text's (writing) language: selects the rule engine and stays the
    /// language of the corrections.
    pub language: Language,
    /// The app's UI language: the language the AI explanations are written in.
    /// Independent from [`Self::language`].
    #[serde(default = "default_language")]
    pub ui_language: Language,
    /// Mode-specific options (defaults apply when omitted).
    #[serde(default)]
    pub options: ModeOptions,
    /// Opaque client token echoed back on `started`/`done` so the client can
    /// discard stale responses.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub anchor: Option<String>,
}

/// `GET /api/models` response: the model list comes from the user's provider.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ModelsResponse {
    pub models: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub default: Option<String>,
    /// Set when the provider could not be reached, so the UI can explain why.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

fn default_strictness() -> Strictness {
    Strictness::Strict
}

fn default_max_score() -> f64 {
    100.0
}

fn default_language() -> Language {
    Language::English
}

/// `POST /api/dictation/score` request. The response is a [`crate::dictation::Attempt`].
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct DictationScoreRequest {
    pub target: String,
    pub typed: String,
    #[serde(default = "default_strictness")]
    pub strictness: Strictness,
    #[serde(default = "default_max_score")]
    pub max_score: f64,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn check_request_round_trips() {
        let req = CheckRequest {
            text: "Hello".into(),
            mode: Mode::Correct,
            language: Language::English,
            ui_language: Language::French,
            options: ModeOptions::default(),
            anchor: Some("p0".into()),
        };
        let json = serde_json::to_string(&req).unwrap();
        assert_eq!(serde_json::from_str::<CheckRequest>(&json).unwrap(), req);
    }
}
