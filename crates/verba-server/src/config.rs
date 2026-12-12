//! Process configuration, read from the environment.

use std::path::PathBuf;

#[derive(Debug, Clone)]
pub struct Config {
    pub openai_base: String,
    pub default_model: String,
    pub initial_key: Option<String>,
    pub web_dir: PathBuf,
    pub bind: String,
    pub store: PathBuf,
}

impl Config {
    pub fn from_env() -> Self {
        Self {
            openai_base: std::env::var("OPENAI_BASE_URL")
                .unwrap_or_else(|_| "https://api.openai.com/v1".into()),
            default_model: std::env::var("VERBA_MODEL").unwrap_or_else(|_| "gpt-4o-mini".into()),
            initial_key: std::env::var("OPENAI_API_KEY").ok(),
            web_dir: std::env::var("VERBA_WEB_DIR")
                .map(PathBuf::from)
                .unwrap_or_else(|_| PathBuf::from("web/dist")),
            bind: std::env::var("VERBA_BIND").unwrap_or_else(|_| "127.0.0.1:8477".into()),
            store: std::env::var("VERBA_STORE")
                .map(PathBuf::from)
                .unwrap_or_else(|_| PathBuf::from("config.local.json")),
        }
    }
}
