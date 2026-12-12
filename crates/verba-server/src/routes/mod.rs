//! HTTP routes and the SSE streaming pipeline.

mod check;
mod dictation;
mod meta;
mod settings;

use std::sync::Arc;

use axum::routing::{get, post};
use axum::Router;
use tower_http::services::{ServeDir, ServeFile};

use crate::state::AppState;

pub fn router(state: Arc<AppState>) -> Router {
    let web_dir = state.config.web_dir.clone();
    let index = web_dir.join("index.html");

    Router::new()
        .route("/api/health", get(meta::health))
        .route("/api/models", get(meta::models))
        .route(
            "/api/settings",
            get(settings::get_settings).post(settings::put_settings),
        )
        .route("/api/check", post(check::check))
        .route("/api/dictation/score", post(dictation::dictation_score))
        .fallback_service(ServeDir::new(web_dir).fallback(ServeFile::new(index)))
        .with_state(state)
}
