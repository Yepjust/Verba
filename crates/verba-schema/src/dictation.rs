//! Dictation comparison and scoring.
//!
//! Scoring is deterministic: the AI never touches it. The algorithm
//! normalises word spelling, aligns typed words to target words with graded
//! costs, classifies each mismatch and applies the strictness weights.

use serde::{Deserialize, Serialize};
use unicode_normalization::char::is_combining_mark;
use unicode_normalization::UnicodeNormalization;

use crate::offset::{CharRange, OffsetMap, Utf16Range};

/// How strictly mismatches are weighted.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Strictness {
    Strict,
    Lenient,
}

/// The category of a single difference between typed and target text.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MismatchKind {
    Missing,
    Extra,
    WrongWord,
    Accent,
    Case,
    Punctuation,
}

/// One difference, with enough context to render it inline. Spans are UTF-16
/// (what the browser uses) into the typed and target texts.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Mismatch {
    pub kind: MismatchKind,
    pub target_word: Option<String>,
    pub typed_word: Option<String>,
    pub target_index: Option<usize>,
    pub typed_index: Option<usize>,
    /// Span of the target word, when there is one.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub target_span: Option<Utf16Range>,
    /// Span of the typed word, when there is one.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub typed_span: Option<Utf16Range>,
    /// Where a missing word belongs in the typed text (insertion point).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub typed_anchor: Option<usize>,
}

/// The result of one submission. Every attempt is stored; the latest is
/// official and the first is kept aside.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Attempt {
    pub score: f64,
    pub weighted_errors: f64,
    pub target_words: usize,
    pub mismatches: Vec<Mismatch>,
    pub strictness: Strictness,
    pub max_score: f64,
}

/// A dictation exercise and its attempts.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Exercise {
    pub attempts: Vec<Attempt>,
}

impl Exercise {
    /// The official score is the one of the latest attempt.
    pub fn official(&self) -> Option<&Attempt> {
        self.attempts.last()
    }

    /// The first attempt's score is shown beside the official one.
    pub fn first(&self) -> Option<&Attempt> {
        self.attempts.first()
    }
}

/// Normalise a whole text for comparison: Unicode NFC, straight apostrophes,
/// non-breaking hyphens as ordinary hyphens, and non-breaking spaces as
/// ordinary spaces.
pub fn normalize_text(s: &str) -> String {
    s.nfc()
        .map(|c| match c {
            '\u{2018}' | '\u{2019}' | '\u{02BC}' | '\u{00B4}' | '\u{2032}' | '`' => '\'',
            '\u{201C}' | '\u{201D}' | '\u{201E}' | '\u{2033}' => '"',
            '\u{2011}' => '-',
            '\u{00A0}' | '\u{202F}' | '\u{2007}' | '\u{2009}' | '\u{200A}' => ' ',
            other => other,
        })
        .collect()
}

/// Remove combining accent marks (operates on already-normalised text).
pub fn strip_accents(s: &str) -> String {
    s.nfd().filter(|c| !is_combining_mark(*c)).collect()
}

fn is_apostrophe(c: char) -> bool {
    matches!(c, '\'' | '\u{2018}' | '\u{2019}' | '\u{02BC}' | '\u{00B4}')
}

fn is_hyphen(c: char) -> bool {
    matches!(c, '-' | '\u{2010}' | '\u{2011}')
}

/// A word together with the punctuation that travels with it.
#[derive(Debug, Clone, PartialEq)]
pub struct Word {
    pub raw: String,
    pub norm: String,
    pub before: String,
    pub after: String,
    /// Span of the raw word (its letters) in the original text.
    pub span: CharRange,
}

/// Split text into words. A word is a run of letters and digits; apostrophes
/// and hyphens are kept only when they sit between two letters, so `l'été` and
/// `peut-être` are one word each. Combining marks stay attached to their
/// letter. Punctuation between words is attached to the preceding word; a
/// leading cluster attaches to the first word.
pub fn tokenize(text: &str) -> Vec<Word> {
    let chars: Vec<char> = text.chars().collect();

    let mut spans: Vec<(usize, usize)> = Vec::new();
    let mut i = 0usize;
    while i < chars.len() {
        if chars[i].is_alphanumeric() {
            let start = i;
            i += 1;
            while i < chars.len() {
                let c = chars[i];
                if c.is_alphanumeric() || is_combining_mark(c) {
                    i += 1;
                } else if (is_apostrophe(c) || is_hyphen(c))
                    && i + 1 < chars.len()
                    && chars[i - 1].is_alphabetic()
                    && chars[i + 1].is_alphabetic()
                {
                    i += 1;
                } else {
                    break;
                }
            }
            spans.push((start, i));
        } else {
            i += 1;
        }
    }

    let punct_of = |slice: &[char]| -> String {
        let s: String = slice.iter().filter(|c| !c.is_whitespace()).collect();
        normalize_text(&s)
    };

    let mut words = Vec::with_capacity(spans.len());
    for (k, &(s, e)) in spans.iter().enumerate() {
        let raw: String = chars[s..e].iter().collect();
        let before = if k == 0 {
            punct_of(&chars[0..s])
        } else {
            String::new()
        };
        let after_end = if k + 1 < spans.len() {
            spans[k + 1].0
        } else {
            chars.len()
        };
        let after = punct_of(&chars[e..after_end]);
        words.push(Word {
            norm: normalize_text(&raw),
            raw,
            before,
            after,
            span: CharRange { start: s, end: e },
        });
    }
    words
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum SubKind {
    Match,
    Accent,
    Case,
    Wrong,
}

fn classify(a: &str, b: &str) -> SubKind {
    if a == b {
        return SubKind::Match;
    }
    let sa = strip_accents(a);
    let sb = strip_accents(b);
    // Same letters once accents are removed: the only difference is accents.
    if sa == sb {
        return SubKind::Accent;
    }
    let la = a.to_lowercase();
    let lb = b.to_lowercase();
    // Accents identical but case differs.
    if la == lb {
        return SubKind::Case;
    }
    // Both accents and case differ: report the heavier slip (accent).
    if strip_accents(&la) == strip_accents(&lb) {
        return SubKind::Accent;
    }
    SubKind::Wrong
}

fn sub_cost(kind: SubKind) -> f64 {
    match kind {
        SubKind::Match => 0.0,
        SubKind::Case => 0.25,
        SubKind::Accent => 0.5,
        SubKind::Wrong => 1.0,
    }
}

enum Op {
    Pair { ti: usize, ui: usize, kind: SubKind },
    Del { ti: usize },
    Ins { ui: usize },
}

fn align(t: &[Word], u: &[Word]) -> Vec<Op> {
    let n = t.len();
    let m = u.len();
    let mut dp = vec![vec![0.0f64; m + 1]; n + 1];
    #[derive(Clone, Copy)]
    enum From {
        Diag,
        Up,
        Left,
    }
    let mut from = vec![vec![From::Diag; m + 1]; n + 1];

    for i in 1..=n {
        dp[i][0] = i as f64;
        from[i][0] = From::Up;
    }
    for j in 1..=m {
        dp[0][j] = j as f64;
        from[0][j] = From::Left;
    }

    for i in 1..=n {
        for j in 1..=m {
            let diag = dp[i - 1][j - 1] + sub_cost(classify(&t[i - 1].norm, &u[j - 1].norm));
            let up = dp[i - 1][j] + 1.0; // missing target word
            let left = dp[i][j - 1] + 1.0; // extra typed word
            // Prefer the diagonal on ties, so substitutions win over indel pairs.
            let mut best = diag;
            let mut f = From::Diag;
            if up < best {
                best = up;
                f = From::Up;
            }
            if left < best {
                best = left;
                f = From::Left;
            }
            dp[i][j] = best;
            from[i][j] = f;
        }
    }

    let mut ops = Vec::new();
    let (mut i, mut j) = (n, m);
    while i > 0 || j > 0 {
        match from[i][j] {
            From::Diag => {
                ops.push(Op::Pair {
                    ti: i - 1,
                    ui: j - 1,
                    kind: classify(&t[i - 1].norm, &u[j - 1].norm),
                });
                i -= 1;
                j -= 1;
            }
            From::Up => {
                ops.push(Op::Del { ti: i - 1 });
                i -= 1;
            }
            From::Left => {
                ops.push(Op::Ins { ui: j - 1 });
                j -= 1;
            }
        }
    }
    ops.reverse();
    ops
}

fn weight(kind: MismatchKind, strictness: Strictness) -> f64 {
    match strictness {
        Strictness::Strict => 1.0,
        Strictness::Lenient => match kind {
            MismatchKind::Accent => 0.5,
            MismatchKind::Punctuation => 0.5,
            MismatchKind::Case => 0.0,
            _ => 1.0,
        },
    }
}

fn round2(x: f64) -> f64 {
    (x * 100.0).round() / 100.0
}

/// Compare `typed` against `target` and produce a scored attempt.
pub fn score_attempt(
    target: &str,
    typed: &str,
    strictness: Strictness,
    max_score: f64,
) -> Attempt {
    let t = tokenize(target);
    let u = tokenize(typed);
    let ops = align(&t, &u);
    let tmap = OffsetMap::new(target);
    let umap = OffsetMap::new(typed);

    // Character offset reached in the typed text, used to place missing words.
    let mut typed_cursor = 0usize;

    let mut mismatches: Vec<Mismatch> = Vec::new();
    for op in ops {
        match op {
            Op::Del { ti } => mismatches.push(Mismatch {
                kind: MismatchKind::Missing,
                target_word: Some(t[ti].raw.clone()),
                typed_word: None,
                target_index: Some(ti),
                typed_index: None,
                target_span: tmap.chars_to_utf16(t[ti].span),
                typed_span: None,
                typed_anchor: umap.char_to_utf16(typed_cursor),
            }),
            Op::Ins { ui } => {
                mismatches.push(Mismatch {
                    kind: MismatchKind::Extra,
                    target_word: None,
                    typed_word: Some(u[ui].raw.clone()),
                    target_index: None,
                    typed_index: Some(ui),
                    target_span: None,
                    typed_span: umap.chars_to_utf16(u[ui].span),
                    typed_anchor: None,
                });
                typed_cursor = u[ui].span.end;
            }
            Op::Pair { ti, ui, kind } => {
                let (mkind, recognised) = match kind {
                    SubKind::Match => (None, true),
                    SubKind::Accent => (Some(MismatchKind::Accent), true),
                    SubKind::Case => (Some(MismatchKind::Case), true),
                    SubKind::Wrong => (Some(MismatchKind::WrongWord), false),
                };
                if let Some(k) = mkind {
                    mismatches.push(Mismatch {
                        kind: k,
                        target_word: Some(t[ti].raw.clone()),
                        typed_word: Some(u[ui].raw.clone()),
                        target_index: Some(ti),
                        typed_index: Some(ui),
                        target_span: tmap.chars_to_utf16(t[ti].span),
                        typed_span: umap.chars_to_utf16(u[ui].span),
                        typed_anchor: None,
                    });
                }
                // Punctuation is only compared when the word was recognised.
                if recognised && (t[ti].before != u[ui].before || t[ti].after != u[ui].after) {
                    mismatches.push(Mismatch {
                        kind: MismatchKind::Punctuation,
                        target_word: Some(t[ti].raw.clone()),
                        typed_word: Some(u[ui].raw.clone()),
                        target_index: Some(ti),
                        typed_index: Some(ui),
                        target_span: tmap.chars_to_utf16(t[ti].span),
                        typed_span: umap.chars_to_utf16(u[ui].span),
                        typed_anchor: None,
                    });
                }
                typed_cursor = u[ui].span.end;
            }
        }
    }

    let target_words = t.len();
    let weighted_errors: f64 = mismatches
        .iter()
        .map(|m| weight(m.kind, strictness))
        .sum();

    let score = if target_words == 0 {
        max_score
    } else {
        let raw = max_score * (1.0 - weighted_errors / target_words as f64);
        round2(raw.max(0.0))
    };

    Attempt {
        score,
        weighted_errors,
        target_words,
        mismatches,
        strictness,
        max_score,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalises_apostrophes_hyphens_and_spaces() {
        assert_eq!(normalize_text("l\u{2019}\u{00E9}t\u{00E9}"), "l'été");
        assert_eq!(normalize_text("peut\u{2011}\u{00EA}tre"), "peut-être");
        assert_eq!(normalize_text("fois\u{00A0};"), "fois ;");
    }

    #[test]
    fn tokenizer_keeps_internal_apostrophes_and_hyphens() {
        let w = tokenize("l'été, peut-être!");
        let raws: Vec<&str> = w.iter().map(|x| x.raw.as_str()).collect();
        assert_eq!(raws, ["l'été", "peut-être"]);
        assert_eq!(w[0].after, ",");
        assert_eq!(w[1].after, "!");
    }

    #[test]
    fn french_non_breaking_space_never_mismatches() {
        // Target has the French narrow no-break space before "!", typed does not.
        let a = score_attempt("Bravo\u{202F}!", "Bravo!", Strictness::Strict, 100.0);
        assert!(a.mismatches.is_empty());
        assert_eq!(a.score, 100.0);
    }

    #[test]
    fn decomposed_accents_never_mismatch() {
        // "etait" typed as e + combining acute for e: still equal after NFC.
        let a = score_attempt("était", "e\u{0301}tait", Strictness::Strict, 100.0);
        assert!(a.mismatches.is_empty());
        assert_eq!(a.score, 100.0);
    }

    #[test]
    fn thousand_words_two_hundred_wrong_scores_eighty() {
        let target: String = (0..1000)
            .map(|i| if i % 5 == 0 { "alpha" } else { "word" })
            .collect::<Vec<_>>()
            .join(" ");
        let typed: String = (0..1000)
            .map(|i| if i % 5 == 0 { "omega" } else { "word" })
            .collect::<Vec<_>>()
            .join(" ");
        let a = score_attempt(&target, &typed, Strictness::Strict, 100.0);
        assert_eq!(a.target_words, 1000);
        assert_eq!(a.weighted_errors, 200.0);
        assert_eq!(a.score, 80.0);
    }

    #[test]
    fn french_sample_strict_and_lenient() {
        let target = "Il était une fois, dans une forêt.";
        let typed = "Il etait une fois dans une foret";
        let strict = score_attempt(target, typed, Strictness::Strict, 100.0);
        let lenient = score_attempt(target, typed, Strictness::Lenient, 100.0);

        assert_eq!(strict.target_words, 7);
        assert_eq!(strict.weighted_errors, 4.0);
        assert_eq!(strict.score, 42.86);

        assert_eq!(lenient.weighted_errors, 2.0);
        assert_eq!(lenient.score, 71.43);
    }

    #[test]
    fn latest_attempt_is_official_and_first_is_kept() {
        let mut ex = Exercise::default();
        ex.attempts
            .push(score_attempt("a b c", "a x c", Strictness::Strict, 100.0));
        ex.attempts
            .push(score_attempt("a b c", "a b c", Strictness::Strict, 100.0));
        assert_eq!(ex.first().unwrap().score, 66.67);
        assert_eq!(ex.official().unwrap().score, 100.0);
    }

    #[test]
    fn mismatches_carry_utf16_spans() {
        let a = score_attempt("one two three", "one three", Strictness::Strict, 100.0);
        let missing = a
            .mismatches
            .iter()
            .find(|m| m.kind == MismatchKind::Missing)
            .unwrap();
        assert_eq!(missing.target_span, Some(Utf16Range { start: 4, end: 7 }));
        assert_eq!(missing.typed_anchor, Some(3));

        let b = score_attempt("le café", "le cafe", Strictness::Strict, 100.0);
        let accent = b
            .mismatches
            .iter()
            .find(|m| m.kind == MismatchKind::Accent)
            .unwrap();
        assert_eq!(accent.typed_span, Some(Utf16Range { start: 3, end: 7 }));
    }

    #[test]
    fn missing_and_extra_are_reported() {
        let missing = score_attempt("one two three", "one three", Strictness::Strict, 100.0);
        assert!(missing.mismatches.iter().any(|m| m.kind == MismatchKind::Missing
            && m.target_word.as_deref() == Some("two")));

        let extra = score_attempt("one three", "one two three", Strictness::Strict, 100.0);
        assert!(extra.mismatches.iter().any(|m| m.kind == MismatchKind::Extra
            && m.typed_word.as_deref() == Some("two")));
    }
}
