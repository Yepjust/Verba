//! API-key storage behind an interface.
//!
//! The key is always accessed through the [`KeyStore`] interface: it is never
//! sent to the browser and never logged. The current web build keeps the key in
//! memory and persists it inside the local settings JSON on disk. A desktop
//! shell would supply a keychain-backed implementation (Windows Credential
//! Manager, macOS Keychain, libsecret) with the same trait, without touching
//! the routes; that hardening is planned.

use std::sync::Mutex;

pub trait KeyStore: Send + Sync {
    fn get(&self) -> Option<String>;
    fn set(&self, key: Option<String>);
}

/// In-memory store. The key lives only for the process lifetime.
#[derive(Default)]
pub struct MemoryKeyStore {
    key: Mutex<Option<String>>,
}

impl MemoryKeyStore {
    pub fn new(initial: Option<String>) -> Self {
        Self {
            key: Mutex::new(initial.filter(|k| !k.trim().is_empty())),
        }
    }
}

impl KeyStore for MemoryKeyStore {
    fn get(&self) -> Option<String> {
        self.key.lock().ok().and_then(|slot| slot.clone())
    }

    fn set(&self, key: Option<String>) {
        if let Ok(mut slot) = self.key.lock() {
            *slot = key.filter(|k| !k.trim().is_empty());
        }
    }
}
