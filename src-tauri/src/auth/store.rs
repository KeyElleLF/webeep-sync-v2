//! Token persistence in the OS credential store (Windows Credential Manager, macOS Keychain,
//! Linux Secret Service). The token never touches disk in plain text and is never logged.
//!
//! When the credential store cannot be used (no Secret Service daemon on Linux, Keychain access
//! denied on macOS) the token is kept in memory for this session only: the user stays signed in
//! until the app closes and signs in again at the next start. It is never written to a file.
//! A transient failure of the Windows Credential Manager (`PlatformFailure`) takes the same path:
//! a session-only login with the notice on screen is better than an app that cannot sign in.

use std::sync::{LazyLock, Mutex, MutexGuard, PoisonError};

use keyring::Entry;
use thiserror::Error;
use tracing::warn;

use super::token::WsToken;

const KEYRING_SERVICE: &str = "it.webeepsync.app";
const KEYRING_ACCOUNT: &str = "webeep-ws-token";

#[derive(Debug, Error)]
pub enum StoreError {
    #[error("impossibile accedere al portachiavi di sistema: {0}")]
    Keyring(String),
    #[error("impossibile togliere il token salvato dal portachiavi di sistema: {0}")]
    NotRemoved(String),
}

impl From<keyring::Error> for StoreError {
    fn from(err: keyring::Error) -> Self {
        Self::Keyring(err.to_string())
    }
}

/// A place that can hold one secret: the system credential store, or a fake in tests.
trait Backend {
    fn get(&self) -> keyring::Result<String>;
    fn set(&self, secret: &str) -> keyring::Result<()>;
    fn delete(&self) -> keyring::Result<()>;
}

/// The credential store of the operating system.
struct SystemKeyring;

impl Backend for SystemKeyring {
    fn get(&self) -> keyring::Result<String> {
        Entry::new(KEYRING_SERVICE, KEYRING_ACCOUNT)?.get_password()
    }

    fn set(&self, secret: &str) -> keyring::Result<()> {
        Entry::new(KEYRING_SERVICE, KEYRING_ACCOUNT)?.set_password(secret)
    }

    fn delete(&self) -> keyring::Result<()> {
        Entry::new(KEYRING_SERVICE, KEYRING_ACCOUNT)?.delete_credential()
    }
}

/// The store itself is missing or refuses access: worth a session-only fallback. Other errors
/// (a malformed entry, a value too long) are real failures and reach the user.
fn unavailable(err: &keyring::Error) -> bool {
    matches!(
        err,
        keyring::Error::NoDefaultStore
            | keyring::Error::NoStorageAccess(_)
            | keyring::Error::PlatformFailure(_)
    )
}

/// The backend plus the session-only token used when the backend is unavailable.
struct Vault<B> {
    backend: B,
    session: Mutex<Option<WsToken>>,
}

impl<B: Backend> Vault<B> {
    const fn new(backend: B) -> Self {
        Self {
            backend,
            session: Mutex::new(None),
        }
    }

    fn session(&self) -> MutexGuard<'_, Option<WsToken>> {
        self.session.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn save(&self, token: &WsToken) -> Result<(), StoreError> {
        match self.backend.set(token.expose()) {
            Ok(()) => {
                *self.session() = None;
                Ok(())
            }
            Err(err) if unavailable(&err) => {
                warn!(
                    "system keychain unavailable, the token is kept for this session only: {err}"
                );
                *self.session() = Some(token.clone());
                Ok(())
            }
            Err(err) => Err(err.into()),
        }
    }

    /// Returns `Ok(None)` when no token has been saved yet, or the store cannot be read.
    fn load(&self) -> Result<Option<WsToken>, StoreError> {
        if let Some(token) = self.session().clone() {
            return Ok(Some(token));
        }
        match self.backend.get() {
            Ok(value) => Ok(Some(WsToken::new(value))),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(err) if unavailable(&err) => {
                warn!("system keychain unavailable, no saved token: {err}");
                Ok(None)
            }
            Err(err) => Err(err.into()),
        }
    }

    /// Deletes the token wherever it is. Succeeds if there was nothing to delete.
    ///
    /// With the keychain unavailable this succeeds only if the token was session-only: otherwise
    /// a token saved at an earlier start may still be in the keychain, and the user must know.
    fn clear(&self) -> Result<(), StoreError> {
        let had_session = self.session().take().is_some();
        match self.backend.delete() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(err) if unavailable(&err) && had_session => Ok(()),
            Err(err) if unavailable(&err) => Err(StoreError::NotRemoved(err.to_string())),
            Err(err) => Err(err.into()),
        }
    }

    fn session_only(&self) -> bool {
        self.session().is_some()
    }
}

static VAULT: LazyLock<Vault<SystemKeyring>> = LazyLock::new(|| Vault::new(SystemKeyring));

pub fn save(token: &WsToken) -> Result<(), StoreError> {
    VAULT.save(token)
}

/// Returns `Ok(None)` when no token has been saved yet.
pub fn load() -> Result<Option<WsToken>, StoreError> {
    VAULT.load()
}

/// Deletes the saved token. Succeeds if there was nothing to delete.
pub fn clear() -> Result<(), StoreError> {
    VAULT.clear()
}

/// Whether the token lives only in memory: the user will have to sign in at the next start.
pub fn session_only() -> bool {
    VAULT.session_only()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[derive(Clone, Copy, PartialEq)]
    enum Mode {
        Working,
        /// No credential store at all (Linux without a Secret Service daemon).
        Missing,
        /// Access refused (e.g. the user denied the macOS Keychain prompt).
        Refused,
        /// A real failure that must reach the user.
        Broken,
    }

    struct Fake {
        mode: Mutex<Mode>,
        stored: Mutex<Option<String>>,
    }

    impl Fake {
        fn new(mode: Mode) -> Self {
            Self {
                mode: Mutex::new(mode),
                stored: Mutex::new(None),
            }
        }

        fn failure(&self) -> Option<keyring::Error> {
            match *self.mode.lock().unwrap() {
                Mode::Working => None,
                Mode::Missing => Some(keyring::Error::NoDefaultStore),
                Mode::Refused => Some(keyring::Error::NoStorageAccess("denied".into())),
                Mode::Broken => Some(keyring::Error::TooLong("password".to_owned(), 1)),
            }
        }
    }

    impl Backend for Fake {
        fn get(&self) -> keyring::Result<String> {
            if let Some(err) = self.failure() {
                return Err(err);
            }
            self.stored
                .lock()
                .unwrap()
                .clone()
                .ok_or(keyring::Error::NoEntry)
        }

        fn set(&self, secret: &str) -> keyring::Result<()> {
            if let Some(err) = self.failure() {
                return Err(err);
            }
            *self.stored.lock().unwrap() = Some(secret.to_owned());
            Ok(())
        }

        fn delete(&self) -> keyring::Result<()> {
            if let Some(err) = self.failure() {
                return Err(err);
            }
            self.stored
                .lock()
                .unwrap()
                .take()
                .map(|_| ())
                .ok_or(keyring::Error::NoEntry)
        }
    }

    fn token() -> WsToken {
        WsToken::new("0123456789abcdef0123456789abcdef")
    }

    #[test]
    fn token_goes_to_the_keyring_when_it_works() {
        let vault = Vault::new(Fake::new(Mode::Working));
        vault.save(&token()).unwrap();

        assert!(!vault.session_only());
        assert_eq!(vault.load().unwrap(), Some(token()));
        assert_eq!(
            vault.backend.stored.lock().unwrap().as_deref(),
            Some(token().expose())
        );
    }

    #[test]
    fn nothing_saved_means_logged_out() {
        let vault = Vault::new(Fake::new(Mode::Working));
        assert_eq!(vault.load().unwrap(), None);
    }

    #[test]
    fn missing_or_refused_keyring_keeps_the_token_for_the_session_only() {
        for mode in [Mode::Missing, Mode::Refused] {
            let vault = Vault::new(Fake::new(mode));
            vault.save(&token()).unwrap();

            assert!(vault.session_only());
            assert_eq!(vault.load().unwrap(), Some(token()));
            assert_eq!(*vault.backend.stored.lock().unwrap(), None);
        }
    }

    #[test]
    fn unreadable_keyring_at_startup_means_logged_out() {
        for mode in [Mode::Missing, Mode::Refused] {
            let vault = Vault::new(Fake::new(mode));
            assert_eq!(vault.load().unwrap(), None);
            assert!(!vault.session_only());
        }
    }

    #[test]
    fn other_keyring_errors_are_reported() {
        let vault = Vault::new(Fake::new(Mode::Broken));
        assert!(vault.save(&token()).is_err());
        assert!(!vault.session_only());
        assert!(vault.load().is_err());
        assert!(vault.clear().is_err());
    }

    #[test]
    fn logout_forgets_the_session_token() {
        for mode in [Mode::Missing, Mode::Refused] {
            let vault = Vault::new(Fake::new(mode));
            vault.save(&token()).unwrap();

            vault.clear().unwrap();

            assert!(!vault.session_only());
            assert_eq!(vault.load().unwrap(), None);
        }
    }

    #[test]
    fn logout_with_an_unreachable_keychain_and_no_session_token_is_reported() {
        let vault = Vault::new(Fake::new(Mode::Working));
        vault.save(&token()).unwrap();
        *vault.backend.mode.lock().unwrap() = Mode::Refused;

        let err = vault.clear().unwrap_err();

        assert!(matches!(err, StoreError::NotRemoved(_)));
        assert_eq!(
            vault.backend.stored.lock().unwrap().as_deref(),
            Some(token().expose())
        );
    }

    #[test]
    fn logout_clears_the_keyring() {
        let vault = Vault::new(Fake::new(Mode::Working));
        vault.save(&token()).unwrap();
        vault.clear().unwrap();
        assert_eq!(vault.load().unwrap(), None);
        vault.clear().unwrap();
    }

    #[test]
    fn a_working_keyring_replaces_the_session_token() {
        let vault = Vault::new(Fake::new(Mode::Missing));
        vault.save(&token()).unwrap();
        *vault.backend.mode.lock().unwrap() = Mode::Working;

        vault
            .save(&WsToken::new("fedcba9876543210fedcba9876543210"))
            .unwrap();

        assert!(!vault.session_only());
        assert_eq!(
            vault.load().unwrap(),
            Some(WsToken::new("fedcba9876543210fedcba9876543210"))
        );
    }
}
