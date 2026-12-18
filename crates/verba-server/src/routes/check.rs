//! The check endpoint and its SSE streaming pipeline.

use std::collections::HashSet;
use std::convert::Infallible;
use std::sync::Arc;

use async_stream::stream;
use axum::extract::State;
use axum::http::StatusCode;
use axum::response::sse::{Event, KeepAlive, Sse};
use axum::Json;
use futures::Stream;
use serde::{Deserialize, Serialize};

use verba_schema::{
    diff_to_hunks, ByteRange, CheckRequest, ClientDone, ClientError, ClientEvent, ClientStarted,
    Highlights, Hunk, HunkExplanation, Issue, Language, OffsetMap, ParagraphError, Utf16Range,
};

use crate::ai::prompt::PROMPT_VERSION;
use crate::ai::rewrite::{
    contrast_quote_ranges, keep_french_typography, normalize_quote_style, normalize_rewrite,
    split_paragraphs, validate_rewrite,
};
use crate::ai::{
    AiProvider, DetailedExplanation, ExplainContext, ExplainDetailContext, RewriteContext,
};
use crate::cache::cache_key;
use crate::state::AppState;

fn sse(event: ClientEvent) -> Event {
    Event::default().data(event.to_line())
}

#[derive(Debug, Deserialize)]
pub(crate) struct ExplainDetailRequest {
    paragraph: String,
    original: String,
    replacement: String,
    mode: verba_schema::Mode,
    /// The text's writing language.
    language: Language,
    /// The app's UI language for the explanation.
    ui_language: Language,
    #[serde(default)]
    utf16_start: Option<usize>,
    #[serde(default)]
    utf16_end: Option<usize>,
}

#[derive(Debug, Serialize)]
pub(crate) struct ApiError {
    error: String,
}

type DetailError = (StatusCode, Json<ApiError>);

fn detail_error(status: StatusCode, message: &str) -> DetailError {
    (
        status,
        Json(ApiError {
            error: message.to_string(),
        }),
    )
}

/// On-demand, deeper explanation of one correction. Called only when the user
/// asks for more detail in the correction popover.
pub(crate) async fn explain_detail(
    State(state): State<Arc<AppState>>,
    Json(req): Json<ExplainDetailRequest>,
) -> Result<Json<DetailedExplanation>, DetailError> {
    if req.paragraph.trim().is_empty() || req.original.trim().is_empty() {
        return Err(detail_error(
            StatusCode::BAD_REQUEST,
            "invalid explanation request",
        ));
    }
    let Some(provider) = state.provider() else {
        return Err(detail_error(
            StatusCode::SERVICE_UNAVAILABLE,
            "No AI provider is configured. Add an API key in Settings.",
        ));
    };
    let context_range = match (req.utf16_start, req.utf16_end) {
        (Some(start), Some(end)) if start <= end => {
            OffsetMap::new(&req.paragraph).utf16_to_bytes(Utf16Range { start, end })
        }
        _ => None,
    };
    let ctx = ExplainDetailContext {
        paragraph: req.paragraph,
        original: req.original,
        replacement: req.replacement,
        context_range,
        mode: req.mode,
        language: req.language,
        ui_language: req.ui_language,
    };
    provider
        .explain_detail(&ctx)
        .await
        .map(Json)
        .map_err(|_| {
            eprintln!("verba: detailed explanation failed");
            detail_error(StatusCode::BAD_GATEWAY, "detailed explanation failed")
        })
}

/// Rewrite one paragraph, retrying once with a stricter reminder if the output
/// fails validation.
async fn rewrite_with_retry(
    provider: &dyn AiProvider,
    ctx: &RewriteContext,
) -> Result<String, String> {
    let mut last_reason = String::from("rewrite failed");
    for attempt in 0..2 {
        let mut attempt_ctx = ctx.clone();
        attempt_ctx.retry_hint = if attempt == 0 {
            None
        } else {
            Some(last_reason.clone())
        };
        match provider.rewrite(&attempt_ctx).await {
            Ok(rewrite) => {
                let rewrite = normalize_rewrite(&ctx.text, &rewrite);
                // Restore the author's quote characters before validation. A
                // count mismatch is unsafe to normalize and retries instead.
                let rewrite = match normalize_quote_style(&ctx.text, &rewrite) {
                    Ok(rewrite) => rewrite,
                    Err(reason) => {
                        eprintln!(
                            "verba: quote normalization rejected on attempt {}",
                            attempt + 1
                        );
                        last_reason = reason;
                        continue;
                    }
                };
                match validate_rewrite(&ctx.text, &rewrite, ctx.mode, &ctx.options) {
                    Ok(()) => return Ok(rewrite),
                    Err(reason) => {
                        eprintln!("verba: rewrite rejected on attempt {}", attempt + 1);
                        last_reason = reason;
                    }
                }
            }
            Err(err) => return Err(err),
        }
    }
    Err(last_reason)
}

/// Drop only hunks that change an author's explicit `"wrong" instead of
/// "correct"` example. `protected` holds paragraph-local byte ranges, so call
/// before the paragraph base offset is added to hunk ranges.
fn drop_protected_example_hunks(mut hunks: Vec<Hunk>, protected: &[ByteRange]) -> Vec<Hunk> {
    hunks.retain(|hunk| !protected.iter().any(|range| hunk.bytes.overlaps(range)));
    hunks
}

/// Keep only explanations that belong to the current hunk set, dropping
/// duplicates. The first explanation for an ID wins.
fn valid_explanations(
    known_ids: &HashSet<String>,
    explanations: Vec<HunkExplanation>,
) -> Vec<HunkExplanation> {
    let mut seen = HashSet::new();
    let mut kept = Vec::new();
    for explanation in explanations {
        if known_ids.contains(&explanation.id) && seen.insert(explanation.id.clone()) {
            kept.push(explanation);
        }
    }
    kept
}

/// Hunks that still have no valid explanation, preserving their original order.
fn missing_hunks(hunks: &[Hunk], explained_ids: &HashSet<String>) -> Vec<Hunk> {
    hunks
        .iter()
        .filter(|hunk| !explained_ids.contains(&hunk.id))
        .cloned()
        .collect()
}

/// Append explanations whose ID is not already present in `base`.
fn merge_explanations(
    base: &mut Vec<HunkExplanation>,
    extra: impl IntoIterator<Item = HunkExplanation>,
) {
    let mut seen: HashSet<String> = base.iter().map(|e| e.id.clone()).collect();
    for explanation in extra {
        if seen.insert(explanation.id.clone()) {
            base.push(explanation);
        }
    }
}

/// Small explanation batches keep reasoning models inside their completion
/// budget so later hunks are not silently truncated.
const EXPLANATION_BATCH_SIZE: usize = 20;

/// Request explanations in bounded batches. Each batch is tried at most twice:
/// a failed, empty, or partial response retries only the hunks still missing.
/// Logs contain only counts and attempt numbers, never user text.
async fn collect_explanations(
    provider: &dyn AiProvider,
    paragraph: &str,
    hunks: &[Hunk],
    language: Language,
) -> Vec<HunkExplanation> {
    let mut collected = Vec::new();
    for chunk in hunks.chunks(EXPLANATION_BATCH_SIZE) {
        let known_ids: HashSet<String> = chunk.iter().map(|h| h.id.clone()).collect();
        let mut batch: Vec<HunkExplanation> = Vec::new();
        let mut missing = chunk.to_vec();
        for attempt in 0..2 {
            if missing.is_empty() {
                break;
            }
            let requested = missing.len();
            match provider
                .explain_hunks(&ExplainContext {
                    paragraph: paragraph.to_string(),
                    hunks: missing.clone(),
                    language,
                })
                .await
            {
                Ok(raw) => {
                    let valid = valid_explanations(&known_ids, raw);
                    merge_explanations(&mut batch, valid);
                    let explained_ids: HashSet<String> =
                        batch.iter().map(|e| e.id.clone()).collect();
                    missing = missing_hunks(chunk, &explained_ids);
                }
                Err(_) => {
                    eprintln!(
                        "verba: explanation request failed on attempt {} for {} hunk(s)",
                        attempt + 1,
                        requested
                    );
                }
            }
        }
        if batch.len() < chunk.len() {
            eprintln!(
                "verba: explanation coverage incomplete ({}/{} hunk(s))",
                batch.len(),
                chunk.len()
            );
        }
        collected.extend(batch);
    }
    collected
}

pub(crate) async fn check(
    State(state): State<Arc<AppState>>,
    Json(req): Json<CheckRequest>,
) -> Sse<impl Stream<Item = Result<Event, Infallible>>> {
    let request_id = state.next_request_id();
    let provider = state.provider();
    let ai = provider.is_some();
    let language = req.language;
    // Explanations are written in the app's UI language, independent from the
    // text's writing language.
    let ui_language = req.ui_language;
    let mode = req.mode;
    let options = req.options;
    let text = req.text.clone();

    let stream = stream! {
        yield Ok(sse(ClientEvent::Started(ClientStarted {
            request_id: request_id.clone(),
            mode,
            language,
            ai,
        })));

        let Some(provider) = provider else {
            yield Ok(sse(ClientEvent::Error(ClientError {
                message: "No AI provider is configured. Add an API key in Settings.".into(),
            })));
            yield Ok(sse(ClientEvent::Done(ClientDone {
                request_id: request_id.clone(),
            })));
            return;
        };

        // Clear any highlights left over from the previous check.
        yield Ok(sse(ClientEvent::Highlights(Highlights {
            request_id: request_id.clone(),
            issues: Vec::new(),
        })));

        let paragraphs = split_paragraphs(&text);
        let map = OffsetMap::new(&text);
        let mut all_hunks: Vec<Hunk> = Vec::new();
        let mut issues: Vec<Issue> = Vec::new();

        for (index, para) in paragraphs.iter().enumerate() {
            let ctx = RewriteContext {
                text: para.text.clone(),
                mode,
                options,
                language,
                retry_hint: None,
            };

            let key = cache_key(
                &para.text,
                mode,
                &options,
                language,
                &state.model(),
                PROMPT_VERSION,
            );
            let rewrite = if let Some(cached) = state.cache.get(key) {
                cached
            } else {
                match rewrite_with_retry(&*provider, &ctx).await {
                    Ok(rewrite) => {
                        state.cache.put(key, rewrite.clone());
                        rewrite
                    }
                    Err(reason) => {
                        eprintln!("verba: paragraph {index} failed");
                        yield Ok(sse(ClientEvent::ParagraphError(ParagraphError {
                            request_id: request_id.clone(),
                            paragraph: index,
                            message: format!("Couldn't check this paragraph reliably. ({reason})"),
                        })));
                        continue;
                    }
                }
            };

            // French typography is the author's choice, not a correction rule.
            let rewrite = if language == Language::French {
                keep_french_typography(&para.text, &rewrite)
            } else {
                rewrite
            };

            let result = diff_to_hunks(&para.text, &rewrite, mode, &format!("p{index}"));
            if !result.dropped.is_empty() {
                eprintln!(
                    "verba: paragraph {index}: dropped {} hunk(s)",
                    result.dropped.len()
                );
            }

            // A changed explicit example is dropped as hunks, not as a whole
            // paragraph. Filter with paragraph-local ranges before applying the
            // paragraph base offset, so every other correction is still shown.
            let protected = contrast_quote_ranges(&para.text);
            let mut hunks = drop_protected_example_hunks(result.hunks, &protected);
            for hunk in &mut hunks {
                hunk.bytes.start += para.start;
                hunk.bytes.end += para.start;
            }

            all_hunks.extend(hunks.clone());
            for hunk in hunks {
                let utf16 = map
                    .bytes_to_utf16(hunk.bytes)
                    .unwrap_or(verba_schema::Utf16Range { start: 0, end: 0 });
                issues.push(Issue {
                    id: hunk.id,
                    bytes: hunk.bytes,
                    utf16,
                    kind: hunk.kind,
                    original: hunk.original,
                    replacement: hunk.replacement,
                    explanation: None,
                });
            }

            yield Ok(sse(ClientEvent::Highlights(Highlights {
                request_id: request_id.clone(),
                issues: issues.clone(),
            })));
        }

        // Explanations, after every highlight is in place, requested in bounded
        // batches with one retry for missing/failed hunks per batch.
        if !all_hunks.is_empty() {
            let explanations =
                collect_explanations(&*provider, &text, &all_hunks, ui_language).await;
            for explanation in explanations {
                yield Ok(sse(ClientEvent::Explanation(explanation)));
            }
        }

        yield Ok(sse(ClientEvent::Done(ClientDone {
            request_id: request_id.clone(),
        })));
    };

    Sse::new(stream).keep_alive(KeepAlive::default())
}

#[cfg(test)]
mod tests {
    use super::*;
    use verba_schema::{ExplanationKind, IssueKind, Mode};

    fn hunk(id: &str) -> Hunk {
        Hunk {
            id: id.into(),
            bytes: ByteRange::new(0, 1),
            original: "a".into(),
            replacement: "b".into(),
            kind: IssueKind::Grammar,
        }
    }

    fn hunk_at(id: &str, start: usize, end: usize) -> Hunk {
        Hunk {
            bytes: ByteRange::new(start, end),
            ..hunk(id)
        }
    }

    fn explanation(id: &str, text: &str) -> HunkExplanation {
        HunkExplanation {
            id: id.into(),
            kind: Some(ExplanationKind::Grammar),
            explanation: text.into(),
        }
    }

    fn ids(explanations: &[HunkExplanation]) -> Vec<&str> {
        explanations.iter().map(|e| e.id.as_str()).collect()
    }

    fn hunk_ids(hunks: &[Hunk]) -> Vec<&str> {
        hunks.iter().map(|h| h.id.as_str()).collect()
    }

    struct MockExplainProvider {
        results: std::sync::Mutex<std::collections::VecDeque<Result<Vec<HunkExplanation>, String>>>,
        calls: std::sync::Mutex<Vec<Vec<String>>>,
    }

    impl MockExplainProvider {
        fn new(results: Vec<Result<Vec<HunkExplanation>, String>>) -> Self {
            Self {
                results: std::sync::Mutex::new(results.into()),
                calls: std::sync::Mutex::new(Vec::new()),
            }
        }

        fn calls(&self) -> Vec<Vec<String>> {
            self.calls.lock().unwrap().clone()
        }
    }

    #[async_trait::async_trait]
    impl AiProvider for MockExplainProvider {
        async fn rewrite(&self, _ctx: &RewriteContext) -> Result<String, String> {
            Err("unused".into())
        }

        async fn explain_hunks(
            &self,
            ctx: &ExplainContext,
        ) -> Result<Vec<HunkExplanation>, String> {
            self.calls
                .lock()
                .unwrap()
                .push(ctx.hunks.iter().map(|h| h.id.clone()).collect());
            self.results
                .lock()
                .unwrap()
                .pop_front()
                .unwrap_or_else(|| Err("no queued result".into()))
        }

        async fn explain_detail(
            &self,
            _ctx: &ExplainDetailContext,
        ) -> Result<DetailedExplanation, String> {
            Err("unused".into())
        }
    }

    fn explanations_for(hunks: &[Hunk], label: &str) -> Vec<HunkExplanation> {
        hunks.iter().map(|h| explanation(&h.id, label)).collect()
    }

    fn calls_as_str(calls: &[Vec<String>]) -> Vec<Vec<&str>> {
        calls
            .iter()
            .map(|call| call.iter().map(String::as_str).collect())
            .collect()
    }

    #[test]
    fn valid_explanations_drops_unknown_and_duplicate_ids() {
        let known: HashSet<String> = ["h1", "h2"].iter().map(|id| id.to_string()).collect();
        let kept = valid_explanations(
            &known,
            vec![
                explanation("h2", "second"),
                explanation("nope", "unknown"),
                explanation("h1", "first"),
                explanation("h2", "duplicate"),
            ],
        );

        assert_eq!(ids(&kept), vec!["h2", "h1"]);
        assert_eq!(kept[0].explanation, "second");
    }

    #[test]
    fn missing_hunks_returns_unexplained_ids_in_order() {
        let hunks = vec![hunk("h1"), hunk("h2"), hunk("h3")];
        let explained: HashSet<String> = ["h2"].iter().map(|id| id.to_string()).collect();

        let missing = missing_hunks(&hunks, &explained);

        assert_eq!(hunk_ids(&missing), vec!["h1", "h3"]);
    }

    #[test]
    fn missing_hunks_is_empty_when_all_are_explained() {
        let hunks = vec![hunk("h1"), hunk("h2")];
        let explained: HashSet<String> = ["h1", "h2"].iter().map(|id| id.to_string()).collect();

        assert!(missing_hunks(&hunks, &explained).is_empty());
    }

    #[test]
    fn merge_explanations_keeps_first_for_duplicate_ids() {
        let mut base = vec![explanation("h1", "first"), explanation("h2", "second")];
        merge_explanations(
            &mut base,
            vec![explanation("h2", "retry duplicate"), explanation("h3", "third")],
        );

        assert_eq!(ids(&base), vec!["h1", "h2", "h3"]);
        assert_eq!(base[1].explanation, "second");
        assert_eq!(base[2].explanation, "third");
    }

    #[tokio::test]
    async fn explanation_batches_are_capped_and_preserve_all_results() {
        let hunks: Vec<Hunk> = (0..45).map(|i| hunk(&format!("h{i}"))).collect();
        let provider = MockExplainProvider::new(vec![
            Ok(explanations_for(&hunks[0..20], "first")),
            Ok(explanations_for(&hunks[20..40], "second")),
            Ok(explanations_for(&hunks[40..45], "third")),
        ]);

        let out = collect_explanations(&provider, "paragraph", &hunks, Language::English).await;

        assert_eq!(out.len(), 45);
        assert_eq!(ids(&out)[0], "h0");
        assert_eq!(ids(&out)[44], "h44");
        assert_eq!(
            calls_as_str(&provider.calls()),
            vec![
                hunks[0..20]
                    .iter()
                    .map(|h| h.id.as_str())
                    .collect::<Vec<_>>(),
                hunks[20..40]
                    .iter()
                    .map(|h| h.id.as_str())
                    .collect::<Vec<_>>(),
                hunks[40..45]
                    .iter()
                    .map(|h| h.id.as_str())
                    .collect::<Vec<_>>(),
            ]
        );
    }

    #[tokio::test]
    async fn failed_explanation_batch_is_retried_once() {
        let hunks = vec![hunk("h1"), hunk("h2")];
        let provider = MockExplainProvider::new(vec![
            Err("temporary failure".into()),
            Ok(explanations_for(&hunks, "ok")),
        ]);

        let out = collect_explanations(&provider, "paragraph", &hunks, Language::French).await;

        assert_eq!(ids(&out), vec!["h1", "h2"]);
        assert_eq!(
            calls_as_str(&provider.calls()),
            vec![vec!["h1", "h2"], vec!["h1", "h2"]]
        );
    }

    #[tokio::test]
    async fn partial_or_empty_batch_retries_only_missing_hunks() {
        let hunks = vec![hunk("h1"), hunk("h2"), hunk("h3")];
        let provider = MockExplainProvider::new(vec![
            Ok(vec![explanation("h1", "first"), explanation("unknown", "noise")]),
            Ok(vec![explanation("h2", "second"), explanation("h3", "third")]),
        ]);

        let out = collect_explanations(&provider, "paragraph", &hunks, Language::English).await;

        assert_eq!(ids(&out), vec!["h1", "h2", "h3"]);
        assert_eq!(
            calls_as_str(&provider.calls()),
            vec![vec!["h1", "h2", "h3"], vec!["h2", "h3"]]
        );

        let empty = MockExplainProvider::new(vec![
            Ok(vec![]),
            Ok(explanations_for(&hunks, "second try")),
        ]);
        let out = collect_explanations(&empty, "paragraph", &hunks, Language::French).await;
        assert_eq!(ids(&out), vec!["h1", "h2", "h3"]);
        assert_eq!(empty.calls().len(), 2);
    }

    #[tokio::test]
    async fn complete_batch_is_not_retried_and_exhausted_retry_keeps_partial() {
        let hunks = vec![hunk("h1"), hunk("h2")];
        let complete = MockExplainProvider::new(vec![Ok(explanations_for(&hunks, "ok"))]);
        let out =
            collect_explanations(&complete, "paragraph", &hunks, Language::English).await;
        assert_eq!(out.len(), 2);
        assert_eq!(complete.calls().len(), 1);

        let partial = MockExplainProvider::new(vec![
            Ok(vec![explanation("h1", "valid")]),
            Err("still failing".into()),
        ]);
        let out =
            collect_explanations(&partial, "paragraph", &hunks, Language::French).await;
        assert_eq!(ids(&out), vec!["h1"]);
        assert_eq!(partial.calls().len(), 2);
    }

    #[test]
    fn drop_protected_example_hunks_removes_only_overlapping_hunks() {
        // The protected example covers bytes 4..11; an adjacent hunk at 11..14
        // must survive because half-open ranges touch without overlapping.
        let hunks = vec![
            hunk_at("inside", 5, 10),
            hunk_at("adjacent", 11, 14),
            hunk_at("outside", 20, 25),
        ];
        let protected = vec![ByteRange::new(4, 11)];

        let kept = drop_protected_example_hunks(hunks, &protected);

        assert_eq!(hunk_ids(&kept), vec!["adjacent", "outside"]);
    }

    #[test]
    fn contrast_example_hunks_are_dropped_but_other_corrections_are_kept() {
        let original = "Use \"I have 25 years\" instead of \"I am 25\". He do not know.";
        let rewrite = "Use \"I have 25 years old\" instead of \"I am 25\". He does not know.";
        let protected = contrast_quote_ranges(original);
        assert_eq!(protected.len(), 2);

        let result = diff_to_hunks(original, rewrite, Mode::Correct, "p0");
        assert!(result.hunks.len() >= 2);
        let kept = drop_protected_example_hunks(result.hunks, &protected);

        // The protected example change is gone; the outside correction remains.
        assert_eq!(kept.len(), 1);
        assert!(kept
            .iter()
            .all(|h| !protected.iter().any(|range| h.bytes.overlaps(range))));
    }

    #[test]
    fn ordinary_quoted_speech_can_still_produce_a_changed_hunk() {
        let original = "He said \"I am agree with you\" yesterday";
        let rewrite = "He said \"I agree with you\" yesterday";
        assert!(contrast_quote_ranges(original).is_empty());

        let result = diff_to_hunks(original, rewrite, Mode::Correct, "p0");
        let kept = drop_protected_example_hunks(result.hunks, &[]);
        assert!(!kept.is_empty());
    }
}
