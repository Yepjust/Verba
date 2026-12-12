# Desktop readiness (M6)

Verba is a web app first, deliberately structured so a desktop wrapper can
reuse the **same** frontend and backend. This document records the readiness
work and the shape of that wrapper. The Tauri scaffold below is the first shell implementation, built by CI only.

## What already works

- **No browser-only assumptions in the API layer.** The frontend calls a single
  helper (`web/src/api.ts`) whose base is `window.VERBA_API_BASE` when set, and
  same-origin otherwise. A wrapper injects the base before the app boots.
- **Embedded-friendly backend.** `VERBA_BIND=127.0.0.1:0` makes the OS pick a
  free port; the server prints the real address on stderr
  (`verba-server: listening on http://127.0.0.1:<port>`). The wrapper parses
  that line to learn the port.
- **Bundled assets.** `VERBA_WEB_DIR` points at the frontend build; the server
  serves it (including a SPA fallback to `index.html`).
- **Key storage behind a trait.** `crates/verba-server/src/keystore.rs` defines
  `KeyStore` with an in-memory implementation. The key never reaches the
  browser and is never logged.

## Shell choice

**Recommended: Tauri.** It is Rust-based, so the wrapper can host `verba-server`
in-process (or as a sidecar), reuse the schema crate directly, and use
the OS keychain and updater. wry/tao is a lighter fallback if Tauri is too heavy.

## Integration options

1. **Sidecar** (simplest to start): ship `verba-server.exe`, launch it with
   `VERBA_BIND=127.0.0.1:0`, read the printed port, set `window.VERBA_API_BASE`,
   load `index.html`.
2. **In-process**: depend on the crates, build the axum `Router` in a Tauri
   async runtime, and hand the frontend the fixed port. Preferred long term; no
   process boundary.

## API key

Implement `KeyStore` with the platform keychain:

- Windows: Credential Manager (`windows::Win32::Security::Credentials`).
- macOS: Keychain Services.
- Linux: libsecret.

Register it in `AppState::new` in place of `MemoryKeyStore`. Nothing else
changes: routes already call `api_key()` / `set_api_key()`.

## Packaging checklist

- [ ] Decide sidecar vs in-process backend; wire the port.
- [ ] Set `window.VERBA_API_BASE` (only if not same-origin).
- [ ] Swap `MemoryKeyStore` for a keychain `KeyStore`.
- [ ] Confirm no user text is written to disk; no key in logs.
## Packaged shell (Tauri scaffold)

`src-tauri/` is a standalone Tauri v2 crate (`verba-desktop`), excluded from the
root Cargo workspace. It does not change `crates/` or `web/src/`.

`.github/workflows/build-desktop.yml` builds it on `windows-latest`, triggered
manually or by a `v*` tag:

1. `npm ci` + `npm run build` in `web/` (the Tauri `beforeBuildCommand` rebuilds
   the frontend as well).
2. The local GNU toolchain pins (`.cargo/config.toml`, `rust-toolchain.toml`)
   are removed on the runner and `stable-x86_64-pc-windows-msvc` is used.
3. `cargo build --release -p verba-server`.
4. The server is staged as the sidecar
   `src-tauri/binaries/verba-server-x86_64-pc-windows-msvc.exe`.
5. `npx @tauri-apps/cli@^2 build` produces an MSI and an NSIS `.exe`.

Both installers are uploaded as the `verba-windows` workflow artifact.

## Sidecar and environment protocol

The shell starts the sidecar hidden (`CREATE_NO_WINDOW`), with stdin/stdout
nulled and stderr piped, and passes:

| Variable | Value |
| --- | --- |
| `VERBA_BIND` | `127.0.0.1:0` (OS picks a free port) |
| `VERBA_WEB_DIR` | `<resource_dir>/web` when it contains `index.html`, else `<repo>/web/dist` in development |
| `VERBA_STORE` | `<app_data_dir>/config.local.json` |

The server prints `verba-server: listening on http://<addr>` on stderr; the shell
takes the `http://` token, opens the window on that URL and keeps draining
stderr. Startup is bounded to 15 seconds; on failure the child is killed and a
native error dialog is shown. The child is killed and reaped on application
exit. Installed builds look for `verba-server.exe` next to the application
executable; development builds fall back to `src-tauri/binaries/…` and then to
`target/release/verba-server.exe`.

The bundled frontend is copied into the resource directory as `web/`.

## Store location

On Windows the app data directory is `%APPDATA%\com.noble.verba`, so the desktop
build keeps its configuration at:

```
%APPDATA%\com.noble.verba\config.local.json
```

That file holds configuration only (no user text; the API key stays in the
process/key store, never on disk or in logs).

## Installing the build

- The installers are **unsigned**, so SmartScreen warns ("Windows protected your
  PC") until the binary earns reputation or the build is code-signed. Choose
  "More info" → "Run anyway" for local testing.
- **WebView2** is required. Windows 10/11 normally ship it via Edge; if it is
  missing, install the Evergreen WebView2 Runtime from Microsoft.

## Building locally (MSVC required)

Tauri needs the MSVC toolchain, so the GNU-only development machine cannot build
the shell. On a machine with Visual Studio Build Tools (C++ workload):

```powershell
npm --prefix web ci
npm --prefix web run build
cargo build --release -p verba-server
New-Item -ItemType Directory -Force src-tauri\binaries | Out-Null
Copy-Item target\release\verba-server.exe src-tauri\binaries\verba-server-x86_64-pc-windows-msvc.exe
npx --yes @tauri-apps/cli@^2 build   # from the repository root
```

Icons live in `src-tauri/icons/` and are regenerated from
`art/verba-icon.png` with `npx --yes @tauri-apps/cli@^2 icon art/verba-icon.png`.
