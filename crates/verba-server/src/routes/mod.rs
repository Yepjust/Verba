//! HTTP routes and the SSE streaming pipeline.

mod check;
mod dictation;
mod meta;
mod settings;
mod youtube;

use std::sync::Arc;

use axum::extract::Request;
use axum::http::header::CACHE_CONTROL;
use axum::http::{HeaderValue, StatusCode};
use axum::middleware::{self, Next};
use axum::response::Response;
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
        .route("/api/youtube/language", get(youtube::original_language))
        .route(
            "/api/settings",
            get(settings::get_settings).post(settings::put_settings),
        )
        .route("/api/check", post(check::check))
        .route("/api/explain", post(check::explain_detail))
        .route("/api/dictation/score", post(dictation::dictation_score))
        .fallback_service(ServeDir::new(web_dir).fallback(ServeFile::new(index)))
        .layer(middleware::from_fn(cache_control_headers))
        .with_state(state)
}

/// HTML (and SPA fallbacks) must revalidate on every reload so a new build is
/// picked up; Vite's content-hashed assets under `/assets/` can be cached
/// indefinitely. API responses are left alone.
async fn cache_control_headers(req: Request, next: Next) -> Response {
    let asset = req.uri().path().starts_with("/assets/");
    let api = req.uri().path().starts_with("/api/");
    let mut res = next.run(req).await;
    if !api && (res.status().is_success() || res.status() == StatusCode::NOT_MODIFIED) {
        res.headers_mut().insert(
            CACHE_CONTROL,
            HeaderValue::from_static(if asset {
                "public, max-age=31536000, immutable"
            } else {
                "no-cache"
            }),
        );
    }
    res
}
