//! Health and model discovery endpoints.

use std::sync::Arc;

use axum::extract::State;
use axum::Json;
use serde_json::{json, Value};

use verba_schema::ModelsResponse;

use crate::ai::openai::OpenAiProvider;
use crate::state::AppState;

pub(crate) async fn health(State(state): State<Arc<AppState>>) -> Json<Value> {
    let base = state.base_url();
    let enabled = state.ai_enabled();
    Json(json!({
        "ok": true,
        "backend": if enabled { "openai" } else { "none" },
        "provider": if enabled { provider_label(&base) } else { "none".to_string() },
        "base_url": base,
        "ai": enabled,
    }))
}

/// A friendly name for an OpenAI-compatible endpoint, derived from its host.
pub(crate) fn provider_label(base: &str) -> String {
    let host = base
        .split("://")
        .last()
        .unwrap_or(base)
        .split('/')
        .next()
        .unwrap_or(base)
        .to_lowercase();
    if host.contains("openai.com") {
        "openai".into()
    } else if host.contains("groq") {
        "groq".into()
    } else if host.contains("deepseek") {
        "deepseek".into()
    } else if host.contains("openrouter") {
        "openrouter".into()
    } else if host.contains("together") {
        "together".into()
    } else if host.contains("mistral") {
        "mistral".into()
    } else if host.contains("x.ai") {
        "xai".into()
    } else if host.contains("fireworks") {
        "fireworks".into()
    } else if host.contains("perplexity") {
        "perplexity".into()
    } else if host.contains("cerebras") {
        "cerebras".into()
    } else if host.contains("localhost") || host.contains("127.0.0.1") {
        "local".into()
    } else {
        host
    }
}

pub(crate) async fn models(State(state): State<Arc<AppState>>) -> Json<ModelsResponse> {
    if state.ai_enabled() {
        let provider = OpenAiProvider::new(
            state.base_url(),
            state.api_key().unwrap_or_default(),
            state.model(),
        );
        return match provider.list_models().await {
            Ok(models) if !models.is_empty() => Json(ModelsResponse {
                models,
                default: Some(state.model()),
                error: None,
            }),
            Ok(_) => Json(ModelsResponse {
                models: Vec::new(),
                default: None,
                error: Some("the endpoint returned no models".into()),
            }),
            Err(message) => Json(ModelsResponse {
                models: Vec::new(),
                default: None,
                error: Some(message),
            }),
        };
    }

    // No provider configured: no models to list.
    Json(ModelsResponse {
        models: Vec::new(),
        default: Some(state.model()),
        error: None,
    })
}
