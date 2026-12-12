//! Modes, the languages Verba supports, and each mode's edit policy.

use serde::{Deserialize, Serialize};

/// A Corrector mode. The three modes are cumulative: `better` includes
/// `correct`, and `polished` includes `better`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Mode {
    Correct,
    Better,
    Polished,
}

impl Mode {
    pub const ALL: [Mode; 3] = [Mode::Correct, Mode::Better, Mode::Polished];

    pub fn label(self) -> &'static str {
        match self {
            Mode::Correct => "Correct my grammar",
            Mode::Better => "Better writing",
            Mode::Polished => "Polished writing",
        }
    }

    /// A short label for the status-bar / toolbar pill.
    pub fn short_label(self) -> &'static str {
        match self {
            Mode::Correct => "Correct",
            Mode::Better => "Better",
            Mode::Polished => "Polished",
        }
    }

    /// The single access letter used while the Mode dropdown is open. It must
    /// appear in both the English and French labels.
    pub fn access_letter(self) -> char {
        match self {
            Mode::Correct => 'C',
            Mode::Better => 'B',
            Mode::Polished => 'P',
        }
    }

    pub fn policy(self) -> ModePolicy {
        // NOTE: these numbers are deliberately centralised starting points.
        match self {
            Mode::Correct => ModePolicy {
                max_span_words: 8,
                max_growth_ratio: 1.5,
                max_growth_slack: 8,
            },
            Mode::Better => ModePolicy {
                max_span_words: 40,
                max_growth_ratio: 2.5,
                max_growth_slack: 40,
            },
            Mode::Polished => ModePolicy {
                max_span_words: 80,
                max_growth_ratio: 2.5,
                max_growth_slack: 80,
            },
        }
    }
}

/// What a mode allows an edit to do.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct ModePolicy {
    /// Longest span (in words) an edit's quoted original may cover.
    pub max_span_words: usize,
    /// The replacement may be at most `quote_chars * ratio + slack` characters.
    pub max_growth_ratio: f64,
    pub max_growth_slack: usize,
}

impl ModePolicy {
    /// Largest replacement length (in characters) allowed for a quote of
    /// `quote_chars` characters.
    pub fn max_replacement_chars(&self, quote_chars: usize) -> usize {
        (quote_chars as f64 * self.max_growth_ratio).ceil() as usize + self.max_growth_slack
    }

    /// Returns `true` if an edit covering `quote` may be replaced by
    /// `replacement` under this policy.
    pub fn allows(&self, quote: &str, replacement: &str) -> bool {
        let words = quote.split_whitespace().count();
        if words > self.max_span_words {
            return false;
        }
        let replacement_chars = replacement.chars().count();
        let max = self.max_replacement_chars(quote.chars().count());
        replacement_chars <= max
    }
}

/// Correct-mode depth.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum CorrectStrictness {
    Minimal,
    Thorough,
}

impl Default for CorrectStrictness {
    fn default() -> Self {
        CorrectStrictness::Minimal
    }
}

/// Better-mode rewrite strength.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Strength {
    Light,
    Medium,
    Strong,
}

impl Default for Strength {
    fn default() -> Self {
        Strength::Medium
    }
}

/// Polished-mode shortening amount.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Shorten {
    Off,
    Light,
    Strong,
}

impl Default for Shorten {
    fn default() -> Self {
        Shorten::Off
    }
}

/// Polished-mode register.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Register {
    Match,
    Neutral,
    Formal,
    Casual,
    Confident,
}

impl Default for Register {
    fn default() -> Self {
        Register::Match
    }
}

/// Options accompanying a mode in a check request. Only the fields relevant to
/// the selected mode affect the prompt; the others keep their defaults.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
pub struct ModeOptions {
    #[serde(default)]
    pub correct_strictness: CorrectStrictness,
    #[serde(default)]
    pub better_strength: Strength,
    #[serde(default)]
    pub polished_shorten: Shorten,
    #[serde(default)]
    pub polished_register: Register,
}

impl ModeOptions {
    /// Instructions for the rewrite prompt. Each mode only emits its own.
    pub fn prompt_lines(self, mode: Mode) -> Vec<String> {
        match mode {
            Mode::Correct => vec![match self.correct_strictness {
                CorrectStrictness::Minimal => {
                    "Strictness: minimal. Fix only clear, unambiguous errors.".to_string()
                }
                CorrectStrictness::Thorough => {
                    "Strictness: thorough. Also catch subtle agreement, tense, punctuation and capitalisation errors."
                        .to_string()
                }
            }],
            Mode::Better => vec![match self.better_strength {
                Strength::Light => {
                    "Strength: light. Change only clearly unnatural phrasing.".to_string()
                }
                Strength::Medium => {
                    "Strength: medium. Rephrase awkward or unnatural phrasing, but leave good sentences alone."
                        .to_string()
                }
                Strength::Strong => {
                    "Strength: strong. Rephrase for natural flow wherever it helps, while preserving the author's voice."
                        .to_string()
                }
            }],
            Mode::Polished => vec![
                match self.polished_shorten {
                    Shorten::Off => {
                        "Shortening: off. Do not shorten the text; improve wording and naturalness only."
                            .to_string()
                    }
                    Shorten::Light => {
                        "Shortening: light. Remove obvious redundancy, but keep most of the original structure."
                            .to_string()
                    }
                    Shorten::Strong => {
                        "Shortening: strong. Tighten the text aggressively without losing information."
                            .to_string()
                    }
                },
                match self.polished_register {
                    Register::Match => {
                        "Register: match the text. Keep the author's current level of formality and tone."
                            .to_string()
                    }
                    Register::Neutral => {
                        "Register: neutral. Use a neutral level of formality.".to_string()
                    }
                    Register::Formal => {
                        "Register: formal. Raise the register without becoming stiff.".to_string()
                    }
                    Register::Casual => {
                        "Register: casual. Make the tone relaxed and conversational.".to_string()
                    }
                    Register::Confident => {
                        "Register: confident. Make the tone direct and assured.".to_string()
                    }
                },
            ],
        }
    }
}

/// The two languages Verba handles.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Language {
    English,
    French,
}

impl Language {
    pub fn label(self) -> &'static str {
        match self {
            Language::English => "English",
            Language::French => "Français",
        }
    }

    /// BCP-47 tag.
    pub fn tag(self) -> &'static str {
        match self {
            Language::English => "en",
            Language::French => "fr",
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn modes_are_cumulative_and_correct_is_tight() {
        assert_eq!(Mode::ALL.len(), 3);
        assert!(Mode::Correct.policy().allows("one two three", "one two three four"));
        assert!(!Mode::Correct.policy().allows(
            "one two three four five six seven eight nine",
            "nine"
        ));
        assert!(Mode::Polished
            .policy()
            .allows(&"word ".repeat(50), &"other ".repeat(80)));
    }

    #[test]
    fn options_are_mode_specific() {
        let options = ModeOptions::default();
        assert!(options.prompt_lines(Mode::Correct)[0].contains("minimal"));
        assert!(options.prompt_lines(Mode::Better)[0].contains("medium"));
        assert!(options.prompt_lines(Mode::Polished)[0].contains("off"));
        assert!(options.prompt_lines(Mode::Polished)[1].contains("match the text"));
        assert_eq!(options.prompt_lines(Mode::Polished).len(), 2);
    }
}
