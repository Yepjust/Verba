//! Shared application state.

use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::RwLock;

use crate::ai::openai::OpenAiProvider;
use crate::ai::AiProvider;
use crate::cache::RewriteCache;
use crate::config::Config;
use crate::keystore::{KeyStore, MemoryKeyStore};
use crate::store::{LocalStore, StoredSettings};

/// User-editable settings. The AI API key itself lives in the [`KeyStore`],
/// never here, and is never serialised back to the browser or logged.
/// `base_url` points at any OpenAI-compatible endpoint (OpenAI, Groq,
/// DeepSeek, …).
#[derive(Debug, Clone, Default)]
pub struct Settings {
    pub model: Option<String>,
    pub base_url: Option<String>,
}

pub struct AppState {
    pub config: Config,
    pub settings: RwLock<Settings>,
    pub keystore: Box<dyn KeyStore>,
    pub cache: RewriteCache,
    pub counter: AtomicU64,
    pub store: LocalStore,
}

impl AppState {
    pub fn new(config: Config) -> Self {
        let store = LocalStore::new(config.store.clone());
        let stored: StoredSettings = store.load();
        let settings = Settings {
            model: stored
                .model
                .clone()
                .or_else(|| Some(config.default_model.clone())),
            base_url: stored.base_url.clone(),
        };
        let initial_key = config
            .initial_key
            .clone()
            .or_else(|| stored.api_key.clone());
        let keystore: Box<dyn KeyStore> = Box::new(MemoryKeyStore::new(initial_key));
        Self {
            config,
            settings: RwLock::new(settings),
            keystore,
            cache: RewriteCache::new(),
            counter: AtomicU64::new(1),
            store,
        }
    }

    /// Persist the current API key, model and base URL to the local store so
    /// they survive restarts.
    pub fn persist(&self) {
        let api_key = self.api_key();
        let (model, base_url) = self
            .settings
            .read()
            .map(|s| (s.model.clone(), s.base_url.clone()))
            .unwrap_or((None, None));
        self.store.save(&StoredSettings {
            api_key,
            model,
            base_url,
        });
    }

    pub fn next_request_id(&self) -> String {
        format!("r{}", self.counter.fetch_add(1, Ordering::SeqCst))
    }

    pub fn model(&self) -> String {
        self.settings
            .read()
            .ok()
            .and_then(|s| s.model.clone())
            .unwrap_or_else(|| self.config.default_model.clone())
    }

    /// The effective OpenAI-compatible base URL: the user's setting, or the
    /// configured default.
    pub fn base_url(&self) -> String {
        self.settings
            .read()
            .ok()
            .and_then(|s| s.base_url.clone())
            .unwrap_or_else(|| self.config.openai_base.clone())
    }

    /// Whether the user pointed at a non-default (custom or local) endpoint.
    fn custom_base(&self) -> bool {
        self.settings
            .read()
            .ok()
            .and_then(|s| s.base_url.clone())
            .map(|b| b.trim_end_matches('/') != self.config.openai_base.trim_end_matches('/'))
            .unwrap_or(false)
    }

    /// Corrections run when a key is set, or when the user configured a custom
    /// endpoint (local models such as Ollama often need no key).
    pub fn ai_enabled(&self) -> bool {
        self.api_key().is_some() || self.custom_base()
    }

    pub fn api_key(&self) -> Option<String> {
        self.keystore.get()
    }

    pub fn set_api_key(&self, key: Option<String>) {
        self.keystore.set(key);
    }

    /// Build the provider for the current configuration.
    ///
    /// Any OpenAI-compatible endpoint works: a key, or a custom/local base URL,
    /// switches the app to the live model without restarting.
    pub fn provider(&self) -> Option<Box<dyn AiProvider>> {
        if self.ai_enabled() {
            return Some(Box::new(OpenAiProvider::new(
                self.base_url(),
                self.api_key().unwrap_or_default(),
                self.model(),
            )));
        }
        None
    }
}
