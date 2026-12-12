//! Deterministic dictation scoring endpoint.

use axum::Json;

use verba_schema::{score_attempt, Attempt, DictationScoreRequest};

pub(crate) async fn dictation_score(Json(req): Json<DictationScoreRequest>) -> Json<Attempt> {
    Json(score_attempt(
        &req.target,
        &req.typed,
        req.strictness,
        req.max_score,
    ))
}
