//! In-memory rewrite cache, keyed by the full rewrite context.

use std::collections::HashMap;
use std::hash::{Hash, Hasher};
use std::sync::Mutex;

use verba_schema::{Language, Mode, ModeOptions};

pub struct RewriteCache {
    inner: Mutex<HashMap<u64, String>>,
}

impl RewriteCache {
    pub fn new() -> Self {
        Self {
            inner: Mutex::new(HashMap::new()),
        }
    }

    pub fn get(&self, key: u64) -> Option<String> {
        self.inner.lock().ok().and_then(|m| m.get(&key).cloned())
    }

    pub fn put(&self, key: u64, value: String) {
        if let Ok(mut map) = self.inner.lock() {
            map.insert(key, value);
        }
    }
}

impl Default for RewriteCache {
    fn default() -> Self {
        Self::new()
    }
}

/// A stable cache key: paragraph, mode, mode options, writing language, model
/// and prompt version. UI language is deliberately absent: it changes the
/// explanations, not the correction.
pub fn cache_key(
    text: &str,
    mode: Mode,
    options: &ModeOptions,
    language: Language,
    model: &str,
    prompt_version: u32,
) -> u64 {
    let mut hasher = std::collections::hash_map::DefaultHasher::new();
    text.hash(&mut hasher);
    format!("{mode:?}").hash(&mut hasher);
    serde_json::to_string(options)
        .unwrap_or_default()
        .hash(&mut hasher);
    format!("{language:?}").hash(&mut hasher);
    model.hash(&mut hasher);
    prompt_version.hash(&mut hasher);
    hasher.finish()
}
