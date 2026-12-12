//! Turn the model's rewrite into hunks by diffing at token level.
//!
//! A token is a maximal run of word characters (see `is_word_char`) or a
//! maximal run of non-word characters. Diffing whole tokens guarantees that
//! every hunk begins and ends on a token boundary, so a suggestion can never
//! quote or paint a fragment of a word. Insertion-only changes are anchored to
//! an adjacent whole original token, so no hunk has an empty original range.
//! Punctuation-only changes are expanded to include an adjacent whole word
//! token, so the change is visible and explainable rather than quoting an
//! invisible fragment.
//! Offsets come from the diff, never from the model; token indices are mapped
//! back to char indices using explicit boundary maps, not string searching.

use similar::{capture_diff_slices, Algorithm, DiffOp};

use crate::hunk::Hunk;
use crate::kind::IssueKind;
use crate::mode::Mode;
use crate::offset::OffsetMap;

/// The result of diffing one paragraph: the surviving hunks, and a log of every
/// dropped hunk (for diagnostics; see the build guide's "log every dropped
/// hunk").
#[derive(Debug, Clone, PartialEq)]
pub struct DiffResult {
    pub hunks: Vec<Hunk>,
    pub dropped: Vec<String>,
}

struct Raw {
    old_start: usize,
    old_end: usize,
    new_start: usize,
    new_end: usize,
    original: String,
    replacement: String,
}

/// Token boundaries for one side of the diff.
struct TokenMap {
    /// Char index where each token starts; the final entry is the char count.
    starts: Vec<usize>,
    /// Token index for each char of the source text.
    char_to_token: Vec<usize>,
}

impl TokenMap {
    /// Split `chars` into maximal word / non-word runs, returning the boundary
    /// map and the text of each token (used as the diff key).
    fn new(chars: &[char]) -> (Self, Vec<String>) {
        let mut starts = Vec::new();
        let mut texts = Vec::new();
        let mut char_to_token = vec![0usize; chars.len()];

        let mut i = 0;
        while i < chars.len() {
            let word = is_word_char(chars[i]);
            let start = i;
            while i < chars.len() && is_word_char(chars[i]) == word {
                char_to_token[i] = texts.len();
                i += 1;
            }
            starts.push(start);
            texts.push(chars_to_string(&chars[start..i]));
        }
        starts.push(chars.len());

        (
            Self {
                starts,
                char_to_token,
            },
            texts,
        )
    }

    /// Char index at the start of `token`, or the end of the text when `token`
    /// equals the token count.
    fn boundary(&self, token: usize) -> usize {
        self.starts[token]
    }

    /// Whether a char index sits between two tokens (the text start and end
    /// count as boundaries). A `false` result means the index falls inside a
    /// word or inside a run of punctuation/whitespace.
    fn is_token_boundary(&self, char_index: usize) -> bool {
        if char_index == 0 || char_index == self.char_to_token.len() {
            return true;
        }
        if char_index > self.char_to_token.len() {
            return false;
        }
        self.char_to_token[char_index - 1] != self.char_to_token[char_index]
    }

    fn token_count(&self) -> usize {
        self.starts.len().saturating_sub(1)
    }

    fn token_span(&self, token: usize) -> (usize, usize) {
        (self.starts[token], self.starts[token + 1])
    }

    fn token_is_word(&self, chars: &[char], token: usize) -> bool {
        let (start, end) = self.token_span(token);
        start < end && is_word_char(chars[start])
    }

    fn token_is_whitespace(&self, chars: &[char], token: usize) -> bool {
        let (start, end) = self.token_span(token);
        start < end && chars[start..end].iter().all(|c| c.is_whitespace())
    }
}

/// Diff `original` against the model's `rewrite` at token level and produce
/// hunks with exact byte ranges into `original`.
pub fn diff_to_hunks(
    original: &str,
    rewrite: &str,
    mode: Mode,
    id_prefix: &str,
) -> DiffResult {
    let a: Vec<char> = original.chars().collect();
    let b: Vec<char> = rewrite.chars().collect();
    let map = OffsetMap::new(original);

    let (a_tokens, a_text) = TokenMap::new(&a);
    let (b_tokens, b_text) = TokenMap::new(&b);

    let ops = capture_diff_slices(Algorithm::Myers, &a_text, &b_text);

    let mut raws: Vec<Raw> = Vec::new();
    let mut dropped = Vec::new();
    for op in ops {
        match op {
            DiffOp::Equal { .. } => {}
            DiffOp::Delete {
                old_index,
                old_len,
                new_index,
            } => {
                let old_start = a_tokens.boundary(old_index);
                let old_end = a_tokens.boundary(old_index + old_len);
                let new_at = b_tokens.boundary(new_index);
                raws.push(Raw {
                    old_start,
                    old_end,
                    new_start: new_at,
                    new_end: new_at,
                    original: chars_to_string(&a[old_start..old_end]),
                    replacement: String::new(),
                });
            }
            DiffOp::Insert {
                old_index,
                new_index,
                new_len,
            } => {
                if let Some(raw) =
                    anchor_insertion(&a, &b, &a_tokens, &b_tokens, old_index, new_index, new_len)
                {
                    raws.push(raw);
                } else {
                    let new_start = b_tokens.boundary(new_index);
                    let new_end = b_tokens.boundary(new_index + new_len);
                    dropped.push(format!(
                        "insertion without original anchor: {:?}",
                        chars_to_string(&b[new_start..new_end])
                    ));
                }
            }
            DiffOp::Replace {
                old_index,
                old_len,
                new_index,
                new_len,
            } => {
                let old_start = a_tokens.boundary(old_index);
                let old_end = a_tokens.boundary(old_index + old_len);
                let new_start = b_tokens.boundary(new_index);
                let new_end = b_tokens.boundary(new_index + new_len);
                raws.push(Raw {
                    old_start,
                    old_end,
                    new_start,
                    new_end,
                    original: chars_to_string(&a[old_start..old_end]),
                    replacement: chars_to_string(&b[new_start..new_end]),
                });
            }
        }
    }

    // A punctuation-only edit (for example a space that became ", ") would
    // otherwise quote an invisible fragment. Attach it to an adjacent word in
    // both texts so the highlight and the explanation point at something
    // visible. Expansion happens before merging, so overlapping ranges merge
    // through the normal loop below.
    for raw in &mut raws {
        expand_punctuation_context(raw, &a, &b, &a_tokens, &b_tokens, &a_text, &b_text);
    }

    raws.sort_by_key(|r| (r.old_start, r.old_end));

    // Merge hunks that overlap, touch, or are separated only by whitespace or a
    // very short unchanged word.
    let mut merged: Vec<Raw> = Vec::new();
    for raw in raws {
        if let Some(prev) = merged.last_mut() {
            if raw.old_start <= prev.old_end || small_gap(&a[prev.old_end..raw.old_start]) {
                prev.old_end = prev.old_end.max(raw.old_end);
                prev.new_start = prev.new_start.min(raw.new_start);
                prev.new_end = prev.new_end.max(raw.new_end);
                prev.original = chars_to_string(&a[prev.old_start..prev.old_end]);
                prev.replacement = chars_to_string(&b[prev.new_start..prev.new_end]);
                continue;
            }
        }
        merged.push(raw);
    }

    let mut hunks = Vec::new();
    let mut n = 0usize;

    for raw in merged {
        // An insertion that could not be anchored, or any other empty range,
        // must never become a hunk: zero-width ranges have no visible highlight
        // and do not overlap protected spans.
        if raw.original.is_empty() || raw.old_start >= raw.old_end {
            dropped.push(format!(
                "empty original range: {:?} -> {:?}",
                &raw.original, &raw.replacement
            ));
            continue;
        }

        // Defense in depth: never emit a range that begins or ends inside a
        // word/token, even if a future change to the raw construction slips.
        if !a_tokens.is_token_boundary(raw.old_start) || !a_tokens.is_token_boundary(raw.old_end) {
            dropped.push(format!(
                "misaligned word/token boundary: {:?}",
                raw.original
            ));
            continue;
        }

        // Noise: whitespace-only or typographic-quote-only changes.
        if collapse(&raw.original) == collapse(&raw.replacement) {
            dropped.push(format!(
                "noise (whitespace/quotes only): {:?} -> {:?}",
                &raw.original, &raw.replacement
            ));
            continue;
        }

        // Mode policy.
        if !mode.policy().allows(&raw.original, &raw.replacement) {
            dropped.push(format!(
                "policy: {:?} -> {:?}",
                &raw.original, &raw.replacement
            ));
            continue;
        }

        let (Some(start), Some(end)) = (
            map.char_to_byte(raw.old_start),
            map.char_to_byte(raw.old_end),
        ) else {
            dropped.push(format!("unmapped offsets: {:?}", raw.original));
            continue;
        };

        let kind = provisional_kind(&raw.original, &raw.replacement, mode);

        n += 1;
        hunks.push(Hunk {
            id: format!("{id_prefix}-h{n}"),
            bytes: crate::offset::ByteRange::new(start, end),
            original: raw.original,
            replacement: raw.replacement,
            kind,
        });
    }

    DiffResult { hunks, dropped }
}

/// Attach a punctuation-only raw to an adjacent whole word, using the same word
/// on both sides so the original and replacement stay aligned.
///
/// Preference order:
/// 1. the word before the raw (extend the start leftwards);
/// 2. the word after the raw (extend the end rightwards).
///
/// A raw that already contains a letter or digit, or that has no matching word
/// on both sides, is left unchanged.
fn expand_punctuation_context(
    raw: &mut Raw,
    a: &[char],
    b: &[char],
    a_tokens: &TokenMap,
    b_tokens: &TokenMap,
    a_text: &[String],
    b_text: &[String],
) {
    if raw.original.chars().any(char::is_alphanumeric)
        || raw.replacement.chars().any(char::is_alphanumeric)
    {
        return;
    }

    if raw.old_start > 0 && raw.new_start > 0 {
        let a_idx = a_tokens.char_to_token[raw.old_start - 1];
        let b_idx = b_tokens.char_to_token[raw.new_start - 1];
        if a_tokens.token_is_word(a, a_idx)
            && b_tokens.token_is_word(b, b_idx)
            && a_text[a_idx] == b_text[b_idx]
        {
            raw.old_start = a_tokens.boundary(a_idx);
            raw.new_start = b_tokens.boundary(b_idx);
            raw.original = chars_to_string(&a[raw.old_start..raw.old_end]);
            raw.replacement = chars_to_string(&b[raw.new_start..raw.new_end]);
            return;
        }
    }

    if raw.old_end < a_tokens.char_to_token.len() && raw.new_end < b_tokens.char_to_token.len() {
        let a_idx = a_tokens.char_to_token[raw.old_end];
        let b_idx = b_tokens.char_to_token[raw.new_end];
        if a_tokens.token_is_word(a, a_idx)
            && b_tokens.token_is_word(b, b_idx)
            && a_text[a_idx] == b_text[b_idx]
        {
            raw.old_end = a_tokens.boundary(a_idx + 1);
            raw.new_end = b_tokens.boundary(b_idx + 1);
            raw.original = chars_to_string(&a[raw.old_start..raw.old_end]);
            raw.replacement = chars_to_string(&b[raw.new_start..raw.new_end]);
        }
    }
}

/// Anchor an insertion-only diff op to at least one whole token on the
/// original side. Zero-width original ranges are never emitted.
///
/// Preference order:
/// 1. the next word token, skipping only whitespace separator tokens;
/// 2. the nearest preceding word token, skipping only whitespace (this keeps
///    insertions before a closing quote/punctuation inside that phrase);
/// 3. the adjacent non-whitespace token on either side.
///
/// Returns `None` when the original has no token that can carry the
/// insertion, or when the aligned token index cannot be mapped safely.
fn anchor_insertion(
    a: &[char],
    b: &[char],
    a_tokens: &TokenMap,
    b_tokens: &TokenMap,
    old_index: usize,
    new_index: usize,
    new_len: usize,
) -> Option<Raw> {
    let old_count = a_tokens.token_count();
    let new_count = b_tokens.token_count();
    if old_count == 0 {
        return None;
    }

    let old_at = a_tokens.boundary(old_index);
    let new_at = b_tokens.boundary(new_index);
    let inserted_new_end = b_tokens.boundary(new_index + new_len);

    let mut right = old_index;
    while right < old_count && a_tokens.token_is_whitespace(a, right) {
        right += 1;
    }
    if right < old_count && a_tokens.token_is_word(a, right) {
        let mapped = new_index + new_len + (right - old_index);
        if mapped < new_count {
            let old_end = a_tokens.boundary(right + 1);
            let new_end = b_tokens.boundary(mapped + 1);
            return Some(Raw {
                old_start: old_at,
                old_end,
                new_start: new_at,
                new_end,
                original: chars_to_string(&a[old_at..old_end]),
                replacement: chars_to_string(&b[new_at..new_end]),
            });
        }
    }

    let mut left = old_index;
    while left > 0 && a_tokens.token_is_whitespace(a, left - 1) {
        left -= 1;
    }
    if left > 0 && a_tokens.token_is_word(a, left - 1) {
        if let Some(mapped) = (new_index + (left - 1)).checked_sub(old_index) {
            if mapped < new_count {
                let old_start = a_tokens.boundary(left - 1);
                let new_start = b_tokens.boundary(mapped);
                return Some(Raw {
                    old_start,
                    old_end: old_at,
                    new_start,
                    new_end: inserted_new_end,
                    original: chars_to_string(&a[old_start..old_at]),
                    replacement: chars_to_string(&b[new_start..inserted_new_end]),
                });
            }
        }
    }

    // No word token is adjacent: anchor to the closest non-whitespace token.
    if right < old_count {
        let mapped = new_index + new_len + (right - old_index);
        if mapped < new_count {
            let old_end = a_tokens.boundary(right + 1);
            let new_end = b_tokens.boundary(mapped + 1);
            return Some(Raw {
                old_start: old_at,
                old_end,
                new_start: new_at,
                new_end,
                original: chars_to_string(&a[old_at..old_end]),
                replacement: chars_to_string(&b[new_at..new_end]),
            });
        }
    }
    if left > 0 {
        if let Some(mapped) = (new_index + (left - 1)).checked_sub(old_index) {
            if mapped < new_count {
                let old_start = a_tokens.boundary(left - 1);
                let new_start = b_tokens.boundary(mapped);
                return Some(Raw {
                    old_start,
                    old_end: old_at,
                    new_start,
                    new_end: inserted_new_end,
                    original: chars_to_string(&a[old_start..old_at]),
                    replacement: chars_to_string(&b[new_start..inserted_new_end]),
                });
            }
        }
    }

    None
}

fn chars_to_string(chars: &[char]) -> String {
    chars.iter().collect()
}

fn is_word_char(c: char) -> bool {
    c.is_alphanumeric()
        || c == '\''
        || c == '-'
        || c == '\u{2019}'
        || c == '\u{02BC}'
        || c == '\u{00B4}'
}

/// A gap counts as mergeable when it is empty, whitespace-only, or a single
/// very short unchanged word (<= 2 letters).
fn small_gap(gap: &[char]) -> bool {
    if gap.is_empty() {
        return true;
    }
    if gap.iter().all(|c| c.is_whitespace()) {
        return true;
    }
    let trimmed: Vec<char> = gap
        .iter()
        .copied()
        .filter(|c| !c.is_whitespace())
        .collect();
    trimmed.len() <= 2 && trimmed.iter().all(|c| c.is_alphabetic())
}

/// Collapse a string by removing whitespace and straightening typographic
/// quotes/apostrophes/hyphens. Used to detect "noise" changes.
fn collapse(s: &str) -> String {
    s.chars().filter(|c| !c.is_whitespace()).map(straighten).collect()
}

fn straighten(c: char) -> char {
    match c {
        '\u{2018}' | '\u{2019}' | '\u{02BC}' | '\u{00B4}' | '\u{2032}' | '`' => '\'',
        '\u{201C}' | '\u{201D}' | '\u{201E}' | '\u{2033}' => '"',
        '\u{2011}' => '-',
        other => other,
    }
}

fn letters_digits_lower(s: &str) -> String {
    s.chars()
        .filter(|c| c.is_alphanumeric())
        .flat_map(|c| c.to_lowercase())
        .collect()
}

/// Provisional kind. It is fixed once painted; the explanation call may add a
/// finer sub-label but never changes this value.
fn provisional_kind(original: &str, replacement: &str, mode: Mode) -> IssueKind {
    if original.to_lowercase() == replacement.to_lowercase() {
        return IssueKind::Spelling;
    }
    if letters_digits_lower(original) == letters_digits_lower(replacement) {
        return IssueKind::Punctuation;
    }
    mode_default_kind(mode)
}

fn mode_default_kind(mode: Mode) -> IssueKind {
    match mode {
        Mode::Correct => IssueKind::Grammar,
        Mode::Better => IssueKind::WordChoice,
        Mode::Polished => IssueKind::Style,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::offset::ByteRange;

    /// Assert that a hunk quotes the original exactly and starts/ends on a
    /// whole-token boundary (never inside a word).
    fn assert_word_aligned(original: &str, hunk: &Hunk) {
        assert!(
            !hunk.bytes.is_empty(),
            "hunk {:?} has an empty original range",
            hunk.original
        );
        assert!(
            !hunk.original.is_empty(),
            "hunk {:?} quotes no original text",
            hunk.replacement
        );
        assert_eq!(
            hunk.original,
            &original[hunk.bytes.start..hunk.bytes.end],
            "hunk text must match its byte range"
        );

        let chars: Vec<char> = original.chars().collect();
        let (tokens, _) = TokenMap::new(&chars);
        let start = original[..hunk.bytes.start].chars().count();
        let end = original[..hunk.bytes.end].chars().count();

        assert!(
            tokens.is_token_boundary(start),
            "hunk {:?} starts inside a token at char {start}",
            hunk.original
        );
        assert!(
            tokens.is_token_boundary(end),
            "hunk {:?} ends inside a token at char {end}",
            hunk.original
        );

        let before = chars.get(start.wrapping_sub(1)).copied();
        let first = chars.get(start).copied();
        let last = chars.get(end.wrapping_sub(1)).copied();
        let after = chars.get(end).copied();
        if let (Some(prev), Some(first)) = (before, first) {
            assert!(
                !(is_word_char(prev) && is_word_char(first)),
                "hunk {:?} begins mid-word after {prev:?}",
                hunk.original
            );
        }
        if let (Some(last), Some(next)) = (last, after) {
            assert!(
                !(is_word_char(last) && is_word_char(next)),
                "hunk {:?} ends mid-word before {next:?}",
                hunk.original
            );
        }
    }

    /// Accept every hunk (from the end, so offsets stay valid) and return the
    /// reconstructed text. It must equal the model's rewrite.
    fn apply_hunks(original: &str, hunks: &[Hunk]) -> String {
        let mut out = original.to_string();
        let mut sorted: Vec<&Hunk> = hunks.iter().collect();
        sorted.sort_by_key(|h| h.bytes.start);
        for hunk in sorted.iter().rev() {
            out.replace_range(hunk.bytes.start..hunk.bytes.end, &hunk.replacement);
        }
        out
    }

    #[test]
    fn single_word_fix_is_one_hunk_with_byte_offsets() {
        let original = "Yesterday I goed to the market.";
        let rewrite = "Yesterday I went to the market.";
        let r = diff_to_hunks(original, rewrite, Mode::Correct, "p0");
        assert_eq!(r.hunks.len(), 1);
        let h = &r.hunks[0];
        assert_eq!(h.original, "goed");
        assert_eq!(h.replacement, "went");
        assert_eq!(&original[h.bytes.start..h.bytes.end], "goed");
    }

    #[test]
    fn verbatim_rewrite_yields_zero_hunks() {
        let r = diff_to_hunks("hello world", "hello world", Mode::Correct, "p0");
        assert!(r.hunks.is_empty());
    }

    #[test]
    fn whitespace_only_change_is_noise() {
        let r = diff_to_hunks("a  b", "a b", Mode::Correct, "p0");
        assert!(r.hunks.is_empty());
        assert!(!r.dropped.is_empty());
    }

    #[test]
    fn curly_quote_change_is_noise() {
        let r = diff_to_hunks("don\u{2019}t", "don't", Mode::Correct, "p0");
        assert!(r.hunks.is_empty());
    }

    #[test]
    fn case_only_change_is_spelling() {
        let r = diff_to_hunks("hello world", "Hello world", Mode::Correct, "p0");
        assert_eq!(r.hunks.len(), 1);
        assert_eq!(r.hunks[0].kind, IssueKind::Spelling);
    }

    #[test]
    fn punctuation_only_change_is_punctuation() {
        let r = diff_to_hunks("hello, world", "hello world", Mode::Correct, "p0");
        assert_eq!(r.hunks.len(), 1);
        assert_eq!(r.hunks[0].kind, IssueKind::Punctuation);
    }

    #[test]
    fn punctuation_only_change_stays_word_aligned() {
        let original = "We visited Paris, France.";
        let rewrite = "We visited Paris France.";
        let r = diff_to_hunks(original, rewrite, Mode::Correct, "p0");
        assert_eq!(r.hunks.len(), 1);
        let h = &r.hunks[0];
        assert_eq!(h.kind, IssueKind::Punctuation);
        assert_word_aligned(original, h);
    }

    #[test]
    fn punctuation_change_expands_to_the_preceding_word() {
        let original = "Le soir on a dîné.";
        let rewrite = "Le soir, on a dîné.";
        let r = diff_to_hunks(original, rewrite, Mode::Better, "p0");

        assert_eq!(r.hunks.len(), 1);
        let h = &r.hunks[0];
        assert_eq!(h.original, "soir ");
        assert_eq!(h.replacement, "soir, ");
        assert_eq!(h.kind, IssueKind::Punctuation);
        assert_word_aligned(original, h);
        assert_eq!(apply_hunks(original, &r.hunks), rewrite);
    }

    #[test]
    fn punctuation_change_at_the_start_uses_the_following_word() {
        let original = " hello";
        let rewrite = ",hello";
        let r = diff_to_hunks(original, rewrite, Mode::Better, "p0");

        assert_eq!(r.hunks.len(), 1);
        let h = &r.hunks[0];
        assert_eq!(h.original, " hello");
        assert_eq!(h.replacement, ",hello");
        assert_eq!(h.kind, IssueKind::Punctuation);
        assert_word_aligned(original, h);
        assert_eq!(apply_hunks(original, &r.hunks), rewrite);
    }

    #[test]
    fn punctuation_deletion_expands_to_the_preceding_word() {
        let original = "Le soir, on a dîné.";
        let rewrite = "Le soir on a dîné.";
        let r = diff_to_hunks(original, rewrite, Mode::Better, "p0");

        let h = r
            .hunks
            .iter()
            .find(|h| h.original.contains("soir"))
            .expect("expected a hunk around soir");
        assert!(
            h.original.contains(','),
            "the deleted comma must be quoted, got {h:?}"
        );
        assert!(
            !h.replacement.contains(','),
            "the replacement must drop the comma, got {h:?}"
        );
        assert_eq!(h.kind, IssueKind::Punctuation);
        assert_word_aligned(original, h);
        assert_eq!(apply_hunks(original, &r.hunks), rewrite);
    }

    #[test]
    fn expansion_does_not_absorb_a_changed_word() {
        let original = "Les soirs on a dîné.";
        let rewrite = "Le soir, on a dîné.";
        let r = diff_to_hunks(original, rewrite, Mode::Better, "p0");

        assert!(!r.hunks.is_empty());
        for h in &r.hunks {
            assert_word_aligned(original, h);
        }
        assert_eq!(apply_hunks(original, &r.hunks), rewrite);
    }

    #[test]
    fn multi_byte_word_is_expanded() {
        let original = "Le café est prêt.";
        let rewrite = "Le café, est prêt.";
        let r = diff_to_hunks(original, rewrite, Mode::Better, "p0");

        assert_eq!(r.hunks.len(), 1);
        let h = &r.hunks[0];
        assert_eq!(h.original, "café ");
        assert_eq!(h.replacement, "café, ");
        assert_word_aligned(original, h);
        assert_eq!(apply_hunks(original, &r.hunks), rewrite);
    }

    #[test]
    fn adjacent_punctuation_changes_merge_safely() {
        let original = "Le soir on a diné, puis";
        let rewrite = "Le soir, on a dîné, puis";
        let r = diff_to_hunks(original, rewrite, Mode::Better, "p0");

        assert!(!r.hunks.is_empty());
        for h in &r.hunks {
            assert_word_aligned(original, h);
        }
        assert_eq!(apply_hunks(original, &r.hunks), rewrite);
    }

    #[test]
    fn correction_mode_drops_a_whole_clause_rewrite() {
        let original =
            "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty";
        let rewrite =
            "a b c d e f g h i j k l m n o p q r s t u v w x y z";
        let r = diff_to_hunks(original, rewrite, Mode::Correct, "p0");
        assert!(r.hunks.is_empty());
        assert!(r.dropped.iter().any(|d| d.starts_with("policy")));
    }

    #[test]
    fn offsets_survive_accents_and_emoji() {
        let original = "le café 👍 est bon";
        let rewrite = "le lait 👍 est bon";
        let r = diff_to_hunks(original, rewrite, Mode::Correct, "p0");
        assert_eq!(r.hunks.len(), 1);
        let h = &r.hunks[0];
        assert_eq!(h.original, "café");
        assert_eq!(&original[h.bytes.start..h.bytes.end], "café");
    }

    #[test]
    fn clause_substitution_keeps_hunks_on_word_boundaries() {
        // The observed failure: a clause rewrite plus "intended" elsewhere used
        // to let a character diff pair "deceiv" with text from "intended".
        let original = "We were very deceived because we had reserved a camping and we could not install the tent. The owner intended to warn us.";
        let rewrite = "We were very disappointed because we had reserved a camping and we could not install the tent. The owner had intended to warn us, but we missed the sign.";
        let r = diff_to_hunks(original, rewrite, Mode::Correct, "p0");

        assert!(!r.hunks.is_empty());
        for h in &r.hunks {
            assert_word_aligned(original, h);
        }
        assert!(r
            .hunks
            .iter()
            .any(|h| h.original == "deceived" && h.replacement == "disappointed"));

        // No hunk may quote a fraction of either word.
        for h in &r.hunks {
            assert!(
                !h.original.starts_with("deceiv") || h.original == "deceived",
                "partial 'deceived' fragment: {:?}",
                h.original
            );
            assert!(
                !h.original.ends_with("ceived") || h.original == "deceived",
                "partial 'deceived' fragment: {:?}",
                h.original
            );
            assert!(
                !h.original.starts_with("intend") || h.original == "intended",
                "partial 'intended' fragment: {:?}",
                h.original
            );
        }
    }

    #[test]
    fn direct_word_substitution_covers_the_whole_word() {
        let original = "We were very deceived by the offer.";
        let rewrite = "We were very disappointed by the offer.";
        let r = diff_to_hunks(original, rewrite, Mode::Correct, "p0");

        assert_eq!(r.hunks.len(), 1);
        let h = &r.hunks[0];
        assert_eq!(h.original, "deceived");
        assert_eq!(h.replacement, "disappointed");
        assert_eq!(&original[h.bytes.start..h.bytes.end], "deceived");
        assert_word_aligned(original, h);
    }

    #[test]
    fn missing_word_insertion_is_one_non_empty_whole_token_hunk() {
        let original = "I saw dog.";
        let rewrite = "I saw a dog.";
        let r = diff_to_hunks(original, rewrite, Mode::Correct, "p0");

        assert_eq!(r.hunks.len(), 1);
        let h = &r.hunks[0];
        assert!(!h.bytes.is_empty());
        assert_eq!(h.original, "dog");
        assert_eq!(h.replacement, "a dog");
        assert_word_aligned(original, h);
        assert_eq!(apply_hunks(original, &r.hunks), rewrite);
    }

    #[test]
    fn insertion_at_start_of_text_anchors_right() {
        let original = "dog.";
        let rewrite = "A dog.";
        let r = diff_to_hunks(original, rewrite, Mode::Correct, "p0");

        assert_eq!(r.hunks.len(), 1);
        let h = &r.hunks[0];
        assert!(!h.bytes.is_empty());
        assert_eq!(h.original, "dog");
        assert_eq!(h.replacement, "A dog");
        assert_word_aligned(original, h);
        assert_eq!(apply_hunks(original, &r.hunks), rewrite);
    }

    #[test]
    fn insertion_at_end_of_text_anchors_left() {
        let original = "I saw dog";
        let rewrite = "I saw dog today";
        let r = diff_to_hunks(original, rewrite, Mode::Correct, "p0");

        assert_eq!(r.hunks.len(), 1);
        let h = &r.hunks[0];
        assert!(!h.bytes.is_empty());
        assert_eq!(h.original, "dog");
        assert_eq!(h.replacement, "dog today");
        assert_word_aligned(original, h);
        assert_eq!(apply_hunks(original, &r.hunks), rewrite);
    }

    #[test]
    fn insertion_before_closing_quote_stays_inside_the_protected_phrase() {
        let original = "Use \"I have 25 years\" instead of \"I am 25\".";
        let rewrite = "Use \"I have 25 years old\" instead of \"I am 25\".";
        let r = diff_to_hunks(original, rewrite, Mode::Correct, "p0");

        let protected_text = "\"I have 25 years\"";
        let protected_start = original.find(protected_text).expect("protected phrase");
        let protected = ByteRange::new(protected_start, protected_start + protected_text.len());

        assert_eq!(r.hunks.len(), 1);
        let h = &r.hunks[0];
        assert!(!h.bytes.is_empty());
        assert_eq!(h.original, "years");
        assert_eq!(h.replacement, "years old");
        assert_word_aligned(original, h);
        assert!(
            h.bytes.overlaps(&protected),
            "hunk {:?} at {:?} must overlap the protected phrase to be filtered",
            h.original,
            h.bytes
        );
        assert_eq!(apply_hunks(original, &r.hunks), rewrite);
    }

    #[test]
    fn typographic_apostrophes_stay_inside_word_tokens() {
        for word in [
            "don\u{2019}t",
            "l\u{2019}\u{00E9}t\u{00E9}",
            "l\u{02BC}\u{00E9}t\u{00E9}",
            "l\u{00B4}\u{00E9}t\u{00E9}",
        ] {
            let chars: Vec<char> = word.chars().collect();
            let (_, texts) = TokenMap::new(&chars);
            assert_eq!(texts, vec![word.to_string()], "{word:?} split into {texts:?}");
        }

        let original = "I don\u{2019}t know";
        let rewrite = "I do not know";
        let r = diff_to_hunks(original, rewrite, Mode::Correct, "p0");

        assert_eq!(r.hunks.len(), 1);
        let h = &r.hunks[0];
        assert_eq!(h.original, "don\u{2019}t");
        assert_eq!(h.replacement, "do not");
        assert_word_aligned(original, h);
        assert_eq!(apply_hunks(original, &r.hunks), rewrite);
    }

    #[test]
    fn insertion_cases_never_produce_zero_length_hunks() {
        let cases = [
            ("I saw dog.", "I saw a dog."),
            ("dog.", "A dog."),
            ("I saw dog", "I saw dog today"),
            (
                "Use \"I have 25 years\" instead of \"I am 25\".",
                "Use \"I have 25 years old\" instead of \"I am 25\".",
            ),
        ];

        for (original, rewrite) in cases {
            let r = diff_to_hunks(original, rewrite, Mode::Correct, "p0");
            for h in &r.hunks {
                assert!(
                    !h.bytes.is_empty(),
                    "zero-length hunk {:?} for {original:?} -> {rewrite:?}",
                    h.original
                );
                assert!(!h.original.is_empty());
            }
        }
    }

    #[test]
    fn insertion_without_original_tokens_is_dropped_safely() {
        let r = diff_to_hunks("", "Hello", Mode::Correct, "p0");
        assert!(r.hunks.is_empty(), "no hunk for an empty original");
        assert!(
            r.dropped
                .iter()
                .any(|d| d.contains("insertion without original anchor")),
            "expected a logged drop, got {:?}",
            r.dropped
        );

        // A whitespace-only original still has one token, so it may yield a
        // normal replacement hunk, but never a zero-width one.
        for h in diff_to_hunks("   ", "Hello", Mode::Correct, "p0").hunks {
            assert!(!h.bytes.is_empty());
            assert!(!h.original.is_empty());
        }
    }
}
