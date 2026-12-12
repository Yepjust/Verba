//! AI settings read/update endpoints.

use std::sync::Arc;

use axum::extract::State;
use axum::Json;
use serde::{Deserialize, Serialize};

use crate::state::AppState;

use super::meta::provider_label;

#[derive(Debug, Serialize)]
pub(crate) struct SettingsView {
    configured: bool,
    model: String,
    backend: &'static str,
    provider: String,
    base_url: String,
}

#[derive(Debug, Deserialize)]
pub(crate) struct SettingsUpdate {
    #[serde(default)]
    api_key: Option<String>,
    #[serde(default)]
    model: Option<String>,
    #[serde(default)]
    base_url: Option<String>,
}

fn settings_view(state: &AppState) -> SettingsView {
    let enabled = state.ai_enabled();
    let base_url = state.base_url();
    SettingsView {
        configured: state.api_key().is_some(),
        model: state.model(),
        backend: if enabled { "openai" } else { "none" },
        provider: if enabled {
            provider_label(&base_url)
        } else {
            "none".to_string()
        },
        base_url,
    }
}

pub(crate) async fn get_settings(State(state): State<Arc<AppState>>) -> Json<SettingsView> {
    Json(settings_view(&state))
}

pub(crate) async fn put_settings(
    State(state): State<Arc<AppState>>,
    Json(update): Json<SettingsUpdate>,
) -> Json<SettingsView> {
    if let Some(key) = update.api_key {
        let trimmed = key.trim();
        state.set_api_key(if trimmed.is_empty() {
            None
        } else {
            Some(trimmed.to_string())
        });
    }
    if let Some(model) = update.model {
        let trimmed = model.trim();
        if !trimmed.is_empty() {
            if let Ok(mut settings) = state.settings.write() {
                settings.model = Some(trimmed.to_string());
            }
        }
    }
    if let Some(base) = update.base_url {
        let trimmed = base.trim();
        if let Ok(mut settings) = state.settings.write() {
            settings.base_url = if trimmed.is_empty() {
                None
            } else {
                Some(trimmed.to_string())
            };
        }
    }
    state.persist();
    Json(settings_view(&state))
}
