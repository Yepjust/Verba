//! Rewrite validation and paragraph chunking.

use std::collections::BTreeMap;

use verba_schema::{ByteRange, Mode, ModeOptions};

/// One rewrite unit: its text and the byte offset of its start in the document.
#[derive(Debug, Clone)]
pub struct Paragraph {
    pub text: String,
    pub start: usize,
}

/// Split text at line boundaries. Each non-empty line is one rewrite unit, so
/// editing one line never re-checks the others. Fenced code blocks are skipped
/// entirely so code is never sent to the model as prose.
pub fn split_paragraphs(text: &str) -> Vec<Paragraph> {
    let mut out = Vec::new();
    let mut start = 0usize;
    let mut in_fence = false;
    for line in text.split('\n') {
        // CRLF input leaves a bare '\r' on blank lines; that is not a paragraph.
        let raw = line;
        let line = raw.strip_suffix('\r').unwrap_or(raw);
        let trimmed = line.trim_start();
        let fence = trimmed.starts_with("```") || trimmed.starts_with("~~~");
        if fence {
            in_fence = !in_fence;
        } else if !in_fence && !line.trim().is_empty() {
            out.push(Paragraph {
                text: line.to_string(),
                start,
            });
        }
        start += raw.len() + 1; // +1 for the newline
    }
    out
}

/// Normalize harmless line-break changes before validation. Paragraphs are
/// single lines by construction, so a newline in the model's answer is a
/// formatting artifact, not a paragraph break.
pub fn normalize_rewrite(original: &str, rewrite: &str) -> String {
    let mut out = rewrite.replace("\r\n", "\n").replace('\r', "\n");
    if !original.contains('\n') {
        out = out.replace('\n', " ");
    }
    out
}

/// Keep the author's apostrophe style and remove model-introduced non-breaking
/// spaces for French. Typographic preferences are not correctness rules here.
pub fn keep_french_typography(original: &str, rewrite: &str) -> String {
    let straight = original.chars().filter(|c| *c == '\'').count();
    let curly = original
        .chars()
        .filter(|c| *c == '\u{2018}' || *c == '\u{2019}')
        .count();
    let prefer_curly = curly > straight;
    let mut out = String::with_capacity(rewrite.len());
    for ch in rewrite.chars() {
        match ch {
            '\u{2018}' | '\u{2019}' | '\u{02BC}' | '\u{00B4}' if !prefer_curly => out.push('\''),
            '\'' if prefer_curly => out.push('\u{2019}'),
            '\u{00A0}' | '\u{202F}' | '\u{2009}' => out.push(' '),
            other => out.push(other),
        }
    }
    out
}

/// Reject a rewrite that is not reliable to apply. Returns a reason.
pub fn validate_rewrite(
    original: &str,
    rewrite: &str,
    mode: Mode,
    _options: &ModeOptions,
) -> Result<(), String> {
    if rewrite.trim().is_empty() {
        return Err("the model returned empty text".into());
    }

    if original.matches('\n').count() != rewrite.matches('\n').count() {
        return Err("the model changed the line breaks".into());
    }

    if original.trim().is_empty() {
        return Ok(());
    }

    // Only `polished` gets a paragraph-level length cap. `correct` and `better`
    // are already bounded per hunk by the mode policy; applying a paragraph
    // ratio here rejected short lines and headings outright.
    if mode == Mode::Polished {
        let original_chars = original.chars().count().max(1) as f64;
        let rewrite_chars = rewrite.chars().count() as f64;
        if rewrite_chars > original_chars * 1.20 + 5.0 {
            return Err("the polished text is more than 20% longer".into());
        }
    }

    let trimmed = rewrite.trim();
    let original_trimmed = original.trim();
    let original_quoted = (original_trimmed.starts_with('"')
        && original_trimmed.ends_with('"'))
        || (original_trimmed.starts_with('“') && original_trimmed.ends_with('”'));
    if !original_quoted
        && ((trimmed.starts_with('"') && trimmed.ends_with('"'))
            || (trimmed.starts_with('“') && trimmed.ends_with('”')))
    {
        return Err("the model wrapped the output in quotes".into());
    }

    let original_lower = original_trimmed.to_lowercase();
    let original_has_preamble = original_lower.contains("here is the corrected text")
        || original_lower.contains("here's the corrected text")
        || original_lower.starts_with("corrected text:");
    let lower = trimmed.to_lowercase();
    if !original_has_preamble
        && (lower.contains("here is the corrected text")
            || lower.contains("here's the corrected text")
            || lower.starts_with("corrected text:"))
    {
        return Err("the model added a preamble".into());
    }

    if inline_code(original) != inline_code(rewrite) {
        return Err("the model changed code".into());
    }
    if urls(original) != urls(rewrite) {
        return Err("the model changed a URL".into());
    }
    if number_digits(original) != number_digits(rewrite) {
        eprintln!("verba: number mismatch");
        return Err("the model changed a number; keep every number exactly as written (100 stays 100, never cent)".into());
    }

    if let Some(reason) = malformed_contraction_reason(original, rewrite) {
        return Err(reason);
    }

    if let Some(reason) = quotation_characters_reason(original, rewrite) {
        return Err(reason);
    }

    if let Some(reason) = bad_mapping_reason(original, rewrite) {
        return Err(reason);
    }

    Ok(())
}

fn inline_code(text: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut current = String::new();
    let mut in_code = false;
    for ch in text.chars() {
        if ch == '`' {
            if in_code {
                out.push(current.clone());
                current.clear();
            }
            in_code = !in_code;
        } else if in_code {
            current.push(ch);
        }
    }
    out
}

fn urls(text: &str) -> Vec<String> {
    text.split_whitespace()
        .map(|t| {
            t.trim_matches(|c: char| matches!(c, ',' | ';' | ':' | '!' | '?' | ')' | ']' | '}'))
        })
        .filter(|t| {
            t.starts_with("http://") || t.starts_with("https://") || t.starts_with("www.")
        })
        .map(str::to_string)
        .collect()
}

fn numbers(text: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut current = String::new();
    let flush = |out: &mut Vec<String>, current: &mut String| {
        let trimmed = current.trim_matches(|c: char| {
            c == '.' || c == ',' || c.is_whitespace()
        });
        if trimmed.chars().any(|c| c.is_ascii_digit()) {
            out.push(normalize_number(trimmed));
        }
        current.clear();
    };
    for ch in text.chars() {
        if ch.is_ascii_digit() || ch == '.' || ch == ',' || ch.is_whitespace() {
            current.push(ch);
        } else {
            flush(&mut out, &mut current);
        }
    }
    flush(&mut out, &mut current);
    out
}

fn number_digits(text: &str) -> String {
    numbers(text)
        .join("")
        .chars()
        .filter(|c| c.is_ascii_digit())
        .collect()
}

/// Remove thousands separators (including the spaces French uses) so
/// `1,000`, `1 000` and `1000` compare equal, while decimals stay distinct.
fn normalize_number(raw: &str) -> String {
    let chars: Vec<char> = raw.chars().filter(|c| !c.is_whitespace()).collect();
    let mut out = String::new();
    let mut i = 0usize;
    while i < chars.len() {
        let ch = chars[i];
        if ch == ',' || ch == '.' {
            let mut j = i + 1;
            while j < chars.len() && chars[j].is_ascii_digit() {
                j += 1;
            }
            let group = j - (i + 1);
            let followed_by_separator =
                j < chars.len() && (chars[j] == ',' || chars[j] == '.');
            if group == 3 && (j == chars.len() || followed_by_separator) {
                // Thousands separator.
            } else {
                out.push(ch);
            }
        } else if ch.is_ascii_digit() {
            out.push(ch);
        }
        i += 1;
    }
    out
}

/// Apostrophe spellings folded to ASCII `'` before comparing contractions.
/// Models emit straight, curly and modifier-letter apostrophes interchangeably.
const APOSTROPHE_VARIANTS: [char; 5] = ['\'', '\u{2018}', '\u{2019}', '\u{02BC}', '\u{00B4}'];

/// The complete set of correctly spelled English negative contractions. Kept
/// explicit so that any token containing `n't` but absent here is recognized as
/// a malformed contraction (for example `dn't`, `idn't` or a stray `n't`).
/// Possessives and other apostrophe words do not contain `n't` and are ignored.
/// Also includes the rare/dialectal forms (`amn't`, `hain't`, `mayn't`) and the
/// standard double contractions ending in `'ve`.
const VALID_NEGATIVE_CONTRACTIONS: [&str; 31] = [
    "ain't", "amn't", "aren't", "can't", "couldn't", "couldn't've", "daren't",
    "didn't", "doesn't", "don't", "hain't", "hadn't", "hasn't", "haven't", "isn't",
    "mayn't", "mightn't", "mightn't've", "mustn't", "mustn't've", "needn't",
    "needn't've", "oughtn't", "shan't", "shouldn't", "shouldn't've", "wasn't",
    "weren't", "won't", "wouldn't", "wouldn't've",
];

/// Lowercase and fold every apostrophe variant to ASCII `'` so the same word
/// compares equal regardless of apostrophe style.
fn normalize_contraction_text(text: &str) -> String {
    text.chars()
        .map(|c| {
            if APOSTROPHE_VARIANTS.contains(&c) {
                '\''
            } else {
                c.to_ascii_lowercase()
            }
        })
        .collect()
}

/// Split into comparison tokens: whitespace-delimited words with surrounding
/// punctuation and edge apostrophes/quotation marks stripped after normalization,
/// so `"didn't"`, `‘didn't’` and `didn't.` all become `didn't`. Internal
/// apostrophes are kept (`l'été` stays `l'été`). Hyphenated compounds are checked
/// component by component, so `don't-care` becomes `don't` + `care`.
fn contraction_tokens(text: &str) -> Vec<String> {
    let normalized = normalize_contraction_text(text);
    normalized
        .split_whitespace()
        .flat_map(|token| {
            token
                .split('-')
                .map(|part| {
                    part.trim_matches(|c: char| !c.is_alphanumeric())
                        .to_string()
                })
                .collect::<Vec<_>>()
        })
        .filter(|token| !token.is_empty())
        .collect()
}

/// Count malformed negative contractions by their normalized token form.
fn malformed_contraction_counts(text: &str) -> BTreeMap<String, usize> {
    let mut counts = BTreeMap::new();
    for token in contraction_tokens(text) {
        if token.contains("n't") && !VALID_NEGATIVE_CONTRACTIONS.contains(&token.as_str()) {
            *counts.entry(token).or_insert(0) += 1;
        }
    }
    counts
}

/// Describe a newly introduced malformed English negative contraction, if any.
/// A malformed form present the same number of times in the original is
/// tolerated, so preserving or cleaning up the author's text is not rejected.
fn malformed_contraction_reason(original: &str, rewrite: &str) -> Option<String> {
    let original_counts = malformed_contraction_counts(original);
    for (token, count) in malformed_contraction_counts(rewrite) {
        if count > original_counts.get(&token).copied().unwrap_or(0) {
            return Some(format!(
                "the model introduced a malformed English contraction ({token})"
            ));
        }
    }
    None
}

/// Opening delimiters of a double-quoted span: straight `"` and left curly `"`.
/// Closing delimiters: straight `"` and right curly `"`. Mixed pairs are
/// accepted so a rewrite that pairs a straight opener with a curly closer is
/// still parsed as a span.
const QUOTE_OPENERS: [char; 2] = ['"', '\u{201C}'];
const QUOTE_CLOSERS: [char; 2] = ['"', '\u{201D}'];

/// A balanced double-quoted span in the original text. Byte offsets let us read
/// the text between consecutive spans without slicing on character indices.
#[derive(Debug, Clone, PartialEq, Eq)]
struct QuotedSpan {
    open_start: usize,
    close_end: usize,
}

/// Parse balanced double-quoted spans. Returns `None` for malformed or
/// unbalanced quoting so contrast protection can be skipped conservatively.
fn double_quoted_spans(text: &str) -> Option<Vec<QuotedSpan>> {
    const LEFT_CURLY: char = '\u{201C}';
    const RIGHT_CURLY: char = '\u{201D}';

    let mut spans = Vec::new();
    let mut in_span = false;
    let mut open_start = 0usize;

    for (i, ch) in text.char_indices() {
        if !in_span {
            if QUOTE_OPENERS.contains(&ch) {
                in_span = true;
                open_start = i;
            } else if ch == RIGHT_CURLY {
                // A right curly quote outside a span cannot be paired.
                return None;
            }
        } else if QUOTE_CLOSERS.contains(&ch) {
            in_span = false;
            spans.push(QuotedSpan {
                open_start,
                close_end: i + ch.len_utf8(),
            });
        } else if ch == LEFT_CURLY {
            // A new opener inside a span means the spans cannot be paired.
            return None;
        }
    }

    if in_span {
        return None;
    }
    Some(spans)
}

/// Byte ranges (into `text`) of both quoted spans that form an explicit
/// `"wrong" instead of "correct"` contrast. Straight, curly and mixed quote
/// delimiters are supported and `instead of` is matched case-insensitively.
/// Returns no ranges when the quotes cannot be paired safely.
pub fn contrast_quote_ranges(text: &str) -> Vec<ByteRange> {
    let Some(spans) = double_quoted_spans(text) else {
        return Vec::new();
    };
    let mut ranges: Vec<ByteRange> = Vec::new();
    for pair in spans.windows(2) {
        let between = &text[pair[0].close_end..pair[1].open_start];
        if !between.to_lowercase().contains("instead of") {
            continue;
        }
        for span in pair {
            let range = ByteRange::new(span.open_start, span.close_end);
            if !ranges.contains(&range) {
                ranges.push(range);
            }
        }
    }
    ranges
}

/// Characters treated as double-quote delimiters: ASCII straight, curly, and
/// French guillemets. Single quotes and apostrophes (`'`, `’`, `‘`, …) are
/// deliberately ignored.
fn is_quote_char(c: char) -> bool {
    matches!(c, '"' | '\u{201C}' | '\u{201D}' | '\u{00AB}' | '\u{00BB}')
}

fn is_guillemet(c: char) -> bool {
    matches!(c, '\u{00AB}' | '\u{00BB}')
}

/// The ordered sequence of double-quote delimiter characters in a text.
/// Guillemets are included so a model's `«…»` conversion is normalized back to
/// the author's style instead of being mistaken for added or removed quotes.
/// Single quotes and apostrophes are deliberately ignored.
fn double_quote_sequence(text: &str) -> Vec<char> {
    text.chars().filter(|c| is_quote_char(*c)).collect()
}

/// Reject a rewrite whose ordered double-quote sequence differs from the
/// original. Any conversion, direction reversal, addition, removal or
/// reordering is rejected; preserving an author's mixed sequence exactly is
/// allowed. Comparing per-character counts would let compensating swaps pass.
fn quotation_characters_reason(original: &str, rewrite: &str) -> Option<String> {
    if double_quote_sequence(original) != double_quote_sequence(rewrite) {
        return Some("the model changed quotation characters".into());
    }
    None
}

/// Lowercase word tokens with apostrophe variants folded to ASCII. Only
/// alphanumeric characters and internal apostrophes form tokens, so punctuation
/// and non-ASCII letters are handled predictably.
fn word_tokens(text: &str) -> Vec<String> {
    let normalized: String = text
        .chars()
        .map(|c| {
            if APOSTROPHE_VARIANTS.contains(&c) {
                '\''
            } else {
                c
            }
        })
        .collect();
    normalized
        .split(|c: char| !(c.is_alphanumeric() || c == '\''))
        .map(|token| token.trim_matches('\''))
        .filter(|token| !token.is_empty())
        .map(|token| token.to_lowercase())
        .collect()
}

fn count_word(tokens: &[String], word: &str) -> usize {
    tokens.iter().filter(|token| token.as_str() == word).count()
}

/// Exact bad mappings observed in practice. Only these pairs are rejected:
/// replacing the source word with the listed target changes the meaning. Other
/// alternatives, deletions and unchanged sources are allowed.
const BAD_MAPPINGS: [(&str, &str, &str); 2] = [
    ("deceived", "intended", "\"disappointed\""),
    ("affaires", "affairs", "\"belongings\"/\"things\""),
];

/// Reject only the exact observed bad mappings. The source must actually
/// decrease and the target must increase relative to the original, so an
/// alternative already present elsewhere in the paragraph cannot mask the
/// replacement. The reason names the allowed alternatives for the retry.
fn bad_mapping_reason(original: &str, rewrite: &str) -> Option<String> {
    let original_tokens = word_tokens(original);
    let rewrite_tokens = word_tokens(rewrite);
    for (source, target, alternatives) in BAD_MAPPINGS {
        let original_source_count = count_word(&original_tokens, source);
        if original_source_count == 0 {
            continue;
        }
        let rewrite_source_count = count_word(&rewrite_tokens, source);
        if rewrite_source_count >= original_source_count {
            continue;
        }
        let original_target_count = count_word(&original_tokens, target);
        let rewrite_target_count = count_word(&rewrite_tokens, target);
        if rewrite_target_count <= original_target_count {
            continue;
        }
        return Some(format!(
            "the model replaced \"{source}\" with \"{target}\"; use {alternatives} or leave \"{source}\" unchanged"
        ));
    }
    None
}

/// Restore the author's exact ordered double-quote characters after a rewrite.
/// Straight quotes, curly quotes and French guillemets are all recognized as
/// quote delimiters; single quotes and apostrophes are never touched.
///
/// When the ordered quote sequences already match, the rewrite is returned
/// unchanged. When their lengths differ, quoting is unsafe to normalize and an
/// error is returned so the caller retries through the existing rejection path.
/// Otherwise every quote delimiter in the rewrite is replaced, in order, by the
/// author's corresponding quote character; all other content is preserved. If a
/// guillemet was converted to the author's straight/curly style, the adjacent
/// French no-break spacing is dropped with it so it cannot leak into the rewrite.
pub fn normalize_quote_style(original: &str, rewrite: &str) -> Result<String, String> {
    let author_quotes = double_quote_sequence(original);
    let model_quotes = double_quote_sequence(rewrite);
    if author_quotes == model_quotes {
        return Ok(rewrite.to_string());
    }
    if author_quotes.len() != model_quotes.len() {
        return Err("the model changed the number of quotation marks; keep every quotation mark exactly as typed (do not add, remove or convert any)".into());
    }
    let mut normalized = String::with_capacity(rewrite.len());
    let mut author = author_quotes.into_iter();
    let mut chars = rewrite.chars().peekable();
    while let Some(ch) = chars.next() {
        if is_quote_char(ch) {
            let target = author.next().expect("equal quote counts");
            if is_guillemet(ch) && !is_guillemet(target) {
                if ch == '\u{00AB}' {
                    if matches!(
                        chars.peek().copied(),
                        Some(' ' | '\u{00A0}' | '\u{202F}')
                    ) {
                        chars.next();
                    }
                } else {
                    while matches!(normalized.chars().last(), Some('\u{00A0}' | '\u{202F}')) {
                        normalized.pop();
                    }
                    if normalized.ends_with(' ') {
                        normalized.pop();
                    }
                }
            }
            normalized.push(target);
        } else {
            normalized.push(ch);
        }
    }
    Ok(normalized)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn options() -> ModeOptions {
        ModeOptions::default()
    }

    #[test]
    fn accepts_a_clean_rewrite() {
        assert!(
            validate_rewrite("I goed home", "I went home", Mode::Correct, &options()).is_ok()
        );
    }

    #[test]
    fn rejects_empty() {
        assert!(validate_rewrite("hi", "", Mode::Correct, &options()).is_err());
    }

    #[test]
    fn rejects_line_break_change() {
        assert!(validate_rewrite("a\nb", "a b", Mode::Correct, &options()).is_err());
    }

    #[test]
    fn rejects_preamble() {
        assert!(validate_rewrite(
            "hi",
            "Here is the corrected text: hi",
            Mode::Correct,
            &options()
        )
        .is_err());
    }

    #[test]
    fn rejects_wrapped_in_quotes() {
        assert!(validate_rewrite("hi", "\"hi\"", Mode::Correct, &options()).is_err());
    }

    #[test]
    fn polished_rejects_more_than_twenty_percent_longer() {
        let original = "The report is short.";
        let rewrite = "The report is short, and it also contains a great many additional words.";
        assert!(validate_rewrite(original, rewrite, Mode::Polished, &options()).is_err());
        assert!(
            validate_rewrite(original, "The report is short!", Mode::Polished, &options())
                .is_ok()
        );
    }

    #[test]
    fn short_lines_and_quoted_text_do_not_fail_validation() {
        assert!(validate_rewrite("Hi", "Hello", Mode::Correct, &options()).is_ok());
        assert!(validate_rewrite("Hi", "Hello there", Mode::Better, &options()).is_ok());
        assert!(validate_rewrite("\"Hello.\"", "\"Hello.\"", Mode::Correct, &options()).is_ok());
        // V-011: quote characters belong to the author; stripping them is rejected.
        assert!(validate_rewrite("\"Hello.\"", "Hello.", Mode::Correct, &options()).is_err());
    }

    #[test]
    fn rejects_changed_numbers_and_urls() {
        let original = "See https://example.com/2026 and 42 items.";
        assert!(validate_rewrite(original, "See https://example.com and 42 items.", Mode::Correct, &options()).is_err());
        assert!(validate_rewrite(original, "See https://example.com/2026 and 43 items.", Mode::Correct, &options()).is_err());
    }

    #[test]
    fn number_formatting_changes_are_not_rejections() {
        assert!(validate_rewrite(
            "It costs 1,000 dollars.",
            "It costs 1000 dollars.",
            Mode::Polished,
            &options()
        )
        .is_ok());
        assert!(validate_rewrite(
            "Il coûte 10 000 euros.",
            "Il coûte 10000 euros.",
            Mode::Correct,
            &options()
        )
        .is_ok());
        assert!(validate_rewrite(
            "It costs 1,000 dollars.",
            "It costs 2,000 dollars.",
            Mode::Correct,
            &options()
        )
        .is_err());
        assert!(validate_rewrite(
            "It costs 1,000 dollars and 42 cents.",
            "It costs 1,000.42 dollars.",
            Mode::Polished,
            &options()
        )
        .is_ok());
    }

    #[test]
    fn rejects_changed_inline_code() {
        assert!(
            validate_rewrite("Run `cargo test`", "Run `cargo build`", Mode::Correct, &options())
                .is_err()
        );
    }

    #[test]
    fn accepts_repairing_an_unpaired_backtick() {
        // A stray backtick is not inline code: repairing it must not be reported
        // as a code-formatting change.
        assert!(validate_rewrite(
            "J'ai un chien, s`apelle RR.",
            "J'ai un chien, s'appelle RR.",
            Mode::Correct,
            &options()
        )
        .is_ok());
    }

    #[test]
    fn rejects_removed_inline_code() {
        assert!(
            validate_rewrite("Run `cargo test` now.", "Run cargo test now.", Mode::Correct, &options())
                .is_err()
        );
    }

    #[test]
    fn rejects_added_inline_code() {
        assert!(
            validate_rewrite("Run cargo test now.", "Run `cargo test` now.", Mode::Correct, &options())
                .is_err()
        );
    }

    #[test]
    fn single_line_rewrite_newlines_become_spaces() {
        assert_eq!(
            normalize_rewrite("Bonjour tout le monde.", "Bonjour\ntout le monde.\n"),
            "Bonjour tout le monde. "
        );
        assert_eq!(
            normalize_rewrite("a\nb", "a\nb\n"),
            "a\nb\n"
        );
    }

    #[test]
    fn french_typography_follows_the_author() {
        assert_eq!(keep_french_typography("l'été", "l’été"), "l'été");
        assert_eq!(keep_french_typography("l’été", "l'été"), "l’été");
        assert_eq!(
            keep_french_typography("Oui\u{00A0}!", "Oui\u{202F}!"),
            "Oui !"
        );
    }

    #[test]
    fn french_learner_fixture_keeps_five_paragraphs() {
        let raw = include_str!("../../../../fixtures/french_learner.json");
        let value: serde_json::Value = serde_json::from_str(raw).unwrap();
        for key in ["original", "reference"] {
            let text = value.get(key).and_then(|v| v.as_str()).unwrap();
            let paragraphs = split_paragraphs(text);
            assert_eq!(paragraphs.len(), 5, "{key} paragraph count");
            assert!(paragraphs.iter().all(|p| !p.text.trim().is_empty()));
        }
    }

    #[test]
    fn crlf_blank_lines_are_not_paragraphs() {
        let ps = split_paragraphs("a\r\n\r\nb\r\n");
        assert_eq!(ps.len(), 2);
        assert_eq!(ps[0].text, "a");
        assert_eq!(ps[0].start, 0);
        assert_eq!(ps[1].text, "b");
        assert_eq!(ps[1].start, 5);
    }

    #[test]
    fn splits_lines_with_offsets_and_skips_fences() {
        let ps = split_paragraphs("hello\n```\ncode\n```\nworld");
        assert_eq!(ps.len(), 2);
        assert_eq!(ps[0].text, "hello");
        assert_eq!(ps[0].start, 0);
        assert_eq!(ps[1].text, "world");
        assert_eq!(ps[1].start, 19);
    }

    #[test]
    fn contraction_tokenizer_normalizes_and_strips_punctuation() {
        assert_eq!(
            contraction_tokens("\"didn't\" didn’t. (won't), l'été"),
            vec!["didn't", "didn't", "won't", "l'été"]
        );
        assert_eq!(contraction_tokens("did n't"), vec!["did", "n't"]);
        assert_eq!(
            contraction_tokens("‘Didn't didn't’ don't-care l'été"),
            vec!["didn't", "didn't", "don't", "care", "l'été"]
        );
    }

    #[test]
    fn single_quoted_dialogue_with_a_valid_contraction_is_accepted() {
        assert!(validate_rewrite(
            "Did I not tell you?",
            "‘Didn't I tell you?’",
            Mode::Correct,
            &options()
        )
        .is_ok());
    }

    #[test]
    fn edge_apostrophes_are_stripped_but_internal_apostrophes_are_kept() {
        assert_eq!(
            contraction_tokens("‘Didn't didn't’ didn’t l'été"),
            vec!["didn't", "didn't", "didn't", "l'été"]
        );
    }

    #[test]
    fn hyphenated_compounds_with_valid_contractions_are_accepted() {
        for rewrite in [
            "He is a don't-care person",
            "He didn't-like the answer",
            "It was a don't-care attitude",
        ] {
            assert!(
                malformed_contraction_counts(rewrite).is_empty(),
                "unexpected flag for {rewrite:?}"
            );
        }
        assert!(validate_rewrite(
            "He is a careless person",
            "He is a don't-care person",
            Mode::Correct,
            &options()
        )
        .is_ok());
    }

    #[test]
    fn double_contractions_are_accepted() {
        for form in [
            "wouldn't've",
            "shouldn't've",
            "couldn't've",
            "mightn't've",
            "mustn't've",
            "needn't've",
        ] {
            assert!(
                malformed_contraction_counts(form).is_empty(),
                "unexpected flag for {form:?}"
            );
        }
        assert!(validate_rewrite(
            "I would not have known",
            "I wouldn't've known",
            Mode::Correct,
            &options()
        )
        .is_ok());
    }

    #[test]
    fn rare_allowlisted_contractions_are_accepted() {
        for form in ["amn't", "hain't", "mayn't"] {
            assert!(
                malformed_contraction_counts(form).is_empty(),
                "unexpected flag for {form:?}"
            );
        }
    }

    #[test]
    fn detects_malformed_tokens_by_normalized_form() {
        let counts = malformed_contraction_counts("dn't, dn’t and idn't");
        assert_eq!(counts.get("dn't"), Some(&2));
        assert_eq!(counts.get("idn't"), Some(&1));
        assert!(malformed_contraction_counts("didn't and won't").is_empty());
    }

    #[test]
    fn accepts_properly_spelled_negative_contractions() {
        assert!(validate_rewrite(
            "I do not know",
            "I don't know",
            Mode::Correct,
            &options()
        )
        .is_ok());
        assert!(validate_rewrite(
            "I did not know",
            "I didn’t know",
            Mode::Correct,
            &options()
        )
        .is_ok());
    }

    #[test]
    fn quoted_and_punctuated_valid_contractions_are_accepted() {
        // Both sides keep the same double-quote characters (V-011); only the
        // contraction and wording change.
        assert!(validate_rewrite(
            "Then \"he does not know\" was clear",
            "Then \"he doesn't know\" was clear",
            Mode::Correct,
            &options()
        )
        .is_ok());
    }

    #[test]
    fn rejects_newly_introduced_malformed_contractions() {
        let original = "He had not the habit";
        for rewrite in [
            "He dn't have the habit",
            "He idn't have the habit",
            "He n't have the habit",
            "He did n't have the habit",
        ] {
            assert!(
                validate_rewrite(original, rewrite, Mode::Better, &options()).is_err(),
                "expected rejection for {rewrite:?}"
            );
        }
    }

    #[test]
    fn preserves_original_malformed_contraction_and_accepts_corrections() {
        assert!(validate_rewrite(
            "He dn't have the habit",
            "He dn't have the habitude",
            Mode::Correct,
            &options()
        )
        .is_ok());
        assert!(validate_rewrite(
            "He dn't have the habit",
            "He dn’t have the habit",
            Mode::Correct,
            &options()
        )
        .is_ok());
        assert!(validate_rewrite(
            "He dn't have the habit",
            "He didn't have the habit",
            Mode::Correct,
            &options()
        )
        .is_ok());
    }

    #[test]
    fn malformed_contraction_counts_are_compared() {
        // The same number of malformed tokens is tolerated; one more is new.
        assert!(validate_rewrite("dn't and dn't", "dn't and dn't", Mode::Correct, &options()).is_ok());
        assert!(
            validate_rewrite("dn't and dn't", "dn't and dn't and dn't", Mode::Correct, &options())
                .is_err()
        );
    }

    #[test]
    fn other_apostrophe_words_are_not_flagged() {
        assert!(validate_rewrite(
            "John hat",
            "John's hat and l'été and it's fine",
            Mode::Correct,
            &options()
        )
        .is_ok());
    }

    // --- V-011: quotation characters and explicit contrasts ---

    #[test]
    fn rejects_straight_to_curly_quote_conversion() {
        assert!(validate_rewrite(
            "He said \"hello\" loudly",
            "He said \u{201C}hello\u{201D} loudly",
            Mode::Correct,
            &options()
        )
        .is_err());
    }

    #[test]
    fn rejects_curly_to_straight_quote_conversion() {
        assert!(validate_rewrite(
            "He said \u{201C}hello\u{201D} loudly",
            "He said \"hello\" loudly",
            Mode::Correct,
            &options()
        )
        .is_err());
    }

    #[test]
    fn rejects_quote_addition_and_removal() {
        assert!(validate_rewrite(
            "He said hello loudly",
            "He said \"hello\" loudly",
            Mode::Correct,
            &options()
        )
        .is_err());
        assert!(validate_rewrite(
            "He said \"hello\" loudly",
            "He said hello loudly",
            Mode::Correct,
            &options()
        )
        .is_err());
    }

    #[test]
    fn rejects_compensating_mixed_style_quote_swap() {
        // Per-character counts are equal, but the ordered sequence changed.
        let original = "He said \"hello\" and \u{201C}bonjour\u{201D}.";
        let rewrite = "He said \u{201C}hello\u{201D} and \"bonjour\".";
        assert!(validate_rewrite(original, rewrite, Mode::Correct, &options()).is_err());
    }

    #[test]
    fn rejects_curly_quote_direction_reversal() {
        // One opener and one closer on each side, but their order is reversed.
        let original = "He said \u{201C}hello\u{201D} loudly";
        let rewrite = "He said \u{201D}hello\u{201C} loudly";
        assert!(validate_rewrite(original, rewrite, Mode::Correct, &options()).is_err());
    }

    #[test]
    fn accepts_unchanged_mixed_quote_sequence() {
        let original = "He said \"hello\" and \u{201C}bonjour\u{201D}.";
        assert!(validate_rewrite(original, original, Mode::Correct, &options()).is_ok());
        // A wording correction that leaves the ordered quote sequence untouched.
        assert!(validate_rewrite(
            "He said \"helo\" and \u{201C}bonjour\u{201D}.",
            "He said \"hello\" and \u{201C}bonjour\u{201D}.",
            Mode::Correct,
            &options()
        )
        .is_ok());
    }

    // --- quote-style normalization ---

    #[test]
    fn normalize_quote_style_restores_straight_quotes() {
        assert_eq!(
            normalize_quote_style(
                "He said \"hello\" loudly",
                "He said \u{201C}hello\u{201D} loudly"
            ),
            Ok("He said \"hello\" loudly".to_string())
        );
    }

    #[test]
    fn normalize_quote_style_restores_curly_quotes() {
        assert_eq!(
            normalize_quote_style(
                "He said \u{201C}hello\u{201D} loudly",
                "He said \"hello\" loudly"
            ),
            Ok("He said \u{201C}hello\u{201D} loudly".to_string())
        );
    }

    #[test]
    fn normalize_quote_style_restores_mixed_quote_order() {
        // Per-character counts are equal, but the ordered sequence drifted.
        let original = "He said \"hello\" and \u{201C}bonjour\u{201D}.";
        let rewrite = "He said \u{201C}hello\u{201D} and \"bonjour\".";
        assert_eq!(normalize_quote_style(original, rewrite), Ok(original.to_string()));
        // A curly direction reversal is also restored to the author's order.
        let original = "He said \u{201C}hello\u{201D} loudly";
        let rewrite = "He said \u{201D}hello\u{201C} loudly";
        assert_eq!(normalize_quote_style(original, rewrite), Ok(original.to_string()));
    }

    #[test]
    fn normalize_quote_style_leaves_other_content_and_single_quotes_untouched() {
        let original = "He said \"don't\" today";
        let rewrite = "He said \u{201C}don't was fine\u{201D} today";
        assert_eq!(
            normalize_quote_style(original, rewrite),
            Ok("He said \"don't was fine\" today".to_string())
        );
    }

    #[test]
    fn normalize_quote_style_is_noop_when_sequences_match() {
        let rewrite = "He said \"hello\" there";
        assert_eq!(
            normalize_quote_style("He said \"hello\" loudly", rewrite),
            Ok(rewrite.to_string())
        );
    }

    #[test]
    fn normalize_quote_style_rejects_added_or_removed_quotes() {
        assert!(
            normalize_quote_style("He said hello loudly", "He said \"hello\" loudly").is_err()
        );
        assert!(
            normalize_quote_style("He said \"hello\" loudly", "He said hello loudly").is_err()
        );
    }

    #[test]
    fn normalize_quote_style_restores_straight_quotes_from_guillemets() {
        assert_eq!(
            normalize_quote_style(
                "Il a dit \"bonjour\" hier.",
                "Il a dit \u{00AB} bonjour \u{00BB} hier."
            ),
            Ok("Il a dit \"bonjour\" hier.".to_string())
        );
        // French no-break spacing around guillemets drops with the conversion.
        assert_eq!(
            normalize_quote_style(
                "Il a dit \"bonjour\" hier.",
                "Il a dit \u{00AB}\u{00A0}bonjour\u{00A0}\u{00BB} hier."
            ),
            Ok("Il a dit \"bonjour\" hier.".to_string())
        );
    }

    #[test]
    fn normalize_quote_style_restores_curly_quotes_from_guillemets() {
        assert_eq!(
            normalize_quote_style(
                "Il a dit \u{201C}bonjour\u{201D} hier.",
                "Il a dit \u{00AB}bonjour\u{00BB} hier."
            ),
            Ok("Il a dit \u{201C}bonjour\u{201D} hier.".to_string())
        );
    }

    #[test]
    fn normalize_quote_style_restores_author_guillemets_around_straight_quotes() {
        assert_eq!(
            normalize_quote_style(
                "Il a dit \u{00AB}bonjour\u{00BB} hier.",
                "Il a dit \"bonjour\" hier."
            ),
            Ok("Il a dit \u{00AB}bonjour\u{00BB} hier.".to_string())
        );
    }

    #[test]
    fn normalize_quote_style_still_rejects_added_or_removed_guillemets() {
        assert!(
            normalize_quote_style("Il a dit bonjour hier.", "Il a dit \u{00AB}bonjour\u{00BB} hier.")
                .is_err()
        );
        assert!(
            normalize_quote_style("Il a dit \u{00AB}bonjour\u{00BB} hier.", "Il a dit bonjour hier.")
                .is_err()
        );
        assert!(
            normalize_quote_style("Il a dit \"bonjour\" hier.", "Il a dit \u{00AB}bonjour hier.")
                .is_err()
        );
    }

    // --- explicit "wrong" instead of "correct" contrast protection ---
    // A changed example no longer fails the whole paragraph. The ranges from
    // `contrast_quote_ranges` are used in routes.rs to drop only overlapping
    // hunks, keeping every other correction in the paragraph.

    #[test]
    fn accepts_unchanged_straight_quote_contrast() {
        let original = "Use \"I have 25 years\" instead of \"I am 25\".";
        assert!(validate_rewrite(original, original, Mode::Correct, &options()).is_ok());
        // Either changed side is no longer a paragraph-level rejection.
        assert!(validate_rewrite(
            original,
            "Use \"I have 25 years old\" instead of \"I am 25\".",
            Mode::Correct,
            &options()
        )
        .is_ok());
        assert!(validate_rewrite(
            original,
            "Use \"I have 25 years\" instead of \"I am 25 years\".",
            Mode::Correct,
            &options()
        )
        .is_ok());
        let ranges = contrast_quote_ranges(original);
        assert_eq!(ranges.len(), 2);
        assert_eq!(&original[ranges[0].start..ranges[0].end], "\"I have 25 years\"");
        assert_eq!(&original[ranges[1].start..ranges[1].end], "\"I am 25\"");
    }

    #[test]
    fn contrast_keyword_is_case_insensitive() {
        let original = "Say \"wrong\" Instead of \"correct\".";
        assert!(validate_rewrite(original, original, Mode::Correct, &options()).is_ok());
        assert!(validate_rewrite(
            original,
            "Say \"bad\" INSTEAD OF \"correct\".",
            Mode::Correct,
            &options()
        )
        .is_ok());
        assert_eq!(contrast_quote_ranges(original).len(), 2);
        assert_eq!(
            contrast_quote_ranges("Say \"wrong\" INSTEAD OF \"correct\".").len(),
            2
        );
    }

    #[test]
    fn accepts_ordinary_quoted_speech_correction() {
        let original = "He said \"I am agree with you\" yesterday";
        assert!(validate_rewrite(
            original,
            "He said \"I agree with you\" yesterday",
            Mode::Correct,
            &options()
        )
        .is_ok());
        // Ordinary reported speech is not an explicit contrast example.
        assert!(contrast_quote_ranges(original).is_empty());
    }

    #[test]
    fn accepts_unchanged_curly_quote_contrast() {
        let original = "Use \u{201C}wrong\u{201D} instead of \u{201C}correct\u{201D}.";
        assert!(validate_rewrite(original, original, Mode::Correct, &options()).is_ok());
        assert!(validate_rewrite(
            original,
            "Use \u{201C}bad\u{201D} instead of \u{201C}correct\u{201D}.",
            Mode::Correct,
            &options()
        )
        .is_ok());
        assert_eq!(contrast_quote_ranges(original).len(), 2);
    }

    #[test]
    fn accepts_mixed_quote_delimiters_in_contrast() {
        let original = "Use \"wrong\u{201D} instead of \u{201C}correct\".";
        assert!(validate_rewrite(original, original, Mode::Correct, &options()).is_ok());
        assert_eq!(contrast_quote_ranges(original).len(), 2);
    }

    #[test]
    fn unbalanced_quotes_skip_contrast_protection_but_count_still_applies() {
        let unbalanced = "Use \"wrong instead of \"correct\".";
        assert!(validate_rewrite(unbalanced, unbalanced, Mode::Correct, &options()).is_ok());
        assert!(contrast_quote_ranges(unbalanced).is_empty());
        assert!(validate_rewrite(
            unbalanced,
            "Use \"wrong instead of correct\".",
            Mode::Correct,
            &options()
        )
        .is_err());
    }

    #[test]
    fn apostrophes_are_not_quote_marks_and_are_preserved_in_protected_contents() {
        assert!(validate_rewrite(
            "John's l'été isn't here",
            "John’s l’été isn’t here",
            Mode::Correct,
            &options()
        )
        .is_ok());
        let original = "Use \"l'été\" instead of \"l’été\".";
        assert!(validate_rewrite(original, original, Mode::Correct, &options()).is_ok());
        let ranges = contrast_quote_ranges(original);
        assert_eq!(ranges.len(), 2);
        // The ranges cover only the quoted examples, not the inner apostrophes.
        assert_eq!(&original[ranges[0].start..ranges[0].end], "\"l'été\"");
        assert_eq!(&original[ranges[1].start..ranges[1].end], "\"l’été\"");
    }

    #[test]
    fn double_quoted_spans_parse_mixed_and_reject_unbalanced() {
        let spans = double_quoted_spans("\"a\" and \u{201C}b\u{201D}").unwrap();
        assert_eq!(spans.len(), 2);
        assert_eq!(spans[0].open_start, 0);
        assert_eq!(spans[0].close_end, 3);
        assert_eq!(spans[1].open_start, 8);
        assert_eq!(spans[1].close_end, 15);
        assert!(double_quoted_spans("\"unbalanced").is_none());
        assert!(double_quoted_spans("\u{201D}stray").is_none());
    }

    #[test]
    fn contrast_quote_ranges_dedupes_and_ignores_ordinary_quotes() {
        let text = "\"a\" instead of \"b\" instead of \"c\" and \"ordinary\"";
        let ranges = contrast_quote_ranges(text);
        assert_eq!(ranges.len(), 3);
        assert_eq!(&text[ranges[0].start..ranges[0].end], "\"a\"");
        assert_eq!(&text[ranges[1].start..ranges[1].end], "\"b\"");
        assert_eq!(&text[ranges[2].start..ranges[2].end], "\"c\"");
    }

    // --- V-014: exact bad-mapping guard and punctuation ---

    #[test]
    fn accepts_good_alternatives_for_deceived() {
        for rewrite in [
            "The result disappointed me.",
            "The result let me down.",
            "The result misled me.",
            "The result fooled me.",
            "The result tricked me.",
            "The result duped me.",
        ] {
            assert!(
                validate_rewrite("The result deceived me.", rewrite, Mode::Better, &options())
                    .is_ok(),
                "expected acceptance for {rewrite:?}"
            );
        }
    }

    #[test]
    fn rejects_deceived_replaced_by_intended_with_a_useful_reason() {
        let err = validate_rewrite(
            "The result deceived me.",
            "The result intended me.",
            Mode::Better,
            &options(),
        )
        .unwrap_err();
        assert_eq!(
            err,
            "the model replaced \"deceived\" with \"intended\"; use \"disappointed\" or leave \"deceived\" unchanged"
        );
    }

    #[test]
    fn blocks_deceived_to_intended_in_a_learner_sentence() {
        let err = validate_rewrite(
            "I was deceived by his answer.",
            "I was intended by his answer.",
            Mode::Correct,
            &options(),
        )
        .unwrap_err();
        assert!(err.contains("\"deceived\""));
        assert!(err.contains("\"intended\""));
        assert!(err.contains("\"disappointed\""));
    }

    #[test]
    fn rejects_affaires_replaced_by_affairs_with_a_useful_reason() {
        let err = validate_rewrite(
            "Mes affaires sont ici.",
            "My affairs are here.",
            Mode::Better,
            &options(),
        )
        .unwrap_err();
        assert_eq!(
            err,
            "the model replaced \"affaires\" with \"affairs\"; use \"belongings\"/\"things\" or leave \"affaires\" unchanged"
        );
    }

    #[test]
    fn accepts_affaires_unchanged_or_corrected_to_belongings() {
        for rewrite in [
            "Mes affaires sont ici.",
            "My belongings are here.",
            "My things are here.",
        ] {
            assert!(
                validate_rewrite("Mes affaires sont ici.", rewrite, Mode::Correct, &options())
                    .is_ok(),
                "expected acceptance for {rewrite:?}"
            );
        }
    }

    #[test]
    fn unchanged_or_unrelatedly_replaced_sources_are_accepted() {
        assert!(validate_rewrite(
            "The result deceived me.",
            "The result deceived me.",
            Mode::Correct,
            &options()
        )
        .is_ok());
        assert!(validate_rewrite(
            "The result deceived me.",
            "The result deceived me completely.",
            Mode::Correct,
            &options()
        )
        .is_ok());
        // Introducing `intended` while keeping `deceived` is not the observed mapping.
        assert!(validate_rewrite(
            "The result deceived me.",
            "The result deceived me; it was not intended.",
            Mode::Better,
            &options()
        )
        .is_ok());
    }

    #[test]
    fn unrelated_false_friends_and_valid_paraphrases_are_accepted() {
        assert!(validate_rewrite(
            "She was sympathetic.",
            "She was friendly.",
            Mode::Better,
            &options()
        )
        .is_ok());
        assert!(validate_rewrite(
            "He is actually here.",
            "He is currently here.",
            Mode::Better,
            &options()
        )
        .is_ok());
        assert!(validate_rewrite(
            "They eventually came.",
            "They finally came.",
            Mode::Better,
            &options()
        )
        .is_ok());
        // Deleting the source without introducing the bad target is allowed.
        assert!(validate_rewrite(
            "The result deceived me.",
            "The result was clear.",
            Mode::Better,
            &options()
        )
        .is_ok());
    }

    #[test]
    fn correct_accepts_a_comma_splice_fix() {
        let original = "We arrived late, the door was locked.";
        let rewrite = "We arrived late; the door was locked.";
        assert!(validate_rewrite(original, rewrite, Mode::Correct, &options()).is_ok());
    }

    #[test]
    fn correct_accepts_added_or_missing_commas() {
        assert!(validate_rewrite(
            "We arrived late the door was locked.",
            "We arrived late, the door was locked.",
            Mode::Correct,
            &options()
        )
        .is_ok());
        assert!(validate_rewrite(
            "We arrived late, the door was locked.",
            "We arrived late the door was locked.",
            Mode::Correct,
            &options()
        )
        .is_ok());
    }
}
