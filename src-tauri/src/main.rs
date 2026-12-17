#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

//! Minimal Verba desktop shell: starts the bundled `verba-server` sidecar on a
//! loopback port, reads the address it prints on stderr, then opens a window on
//! that URL. The server process is killed on exit.

use std::io::{BufRead, BufReader};
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::mpsc;
use std::sync::Mutex;
use std::time::Duration;

use tauri::Manager;

/// `CREATE_NO_WINDOW`: keeps the sidecar console hidden.
const CREATE_NO_WINDOW: u32 = 0x0800_0000;
const STARTUP_TIMEOUT: Duration = Duration::from_secs(15);

struct ServerProcess(Mutex<Option<Child>>);

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            app.manage(ServerProcess(Mutex::new(None)));

            let url = match start_server(app.handle()) {
                Ok(url) => url,
                Err(message) => {
                    show_error(&format!(
                        "Verba could not start its local server.\n\n{message}"
                    ));
                    std::process::exit(1);
                }
            };

            // Mark the page as running in the desktop shell so browser-only
            // APIs such as window.open can defer external links to the shell.
            let mut window_url = url;
            window_url.set_query(Some("desktop=1"));
            tauri::WebviewWindowBuilder::new(app, "main", tauri::WebviewUrl::External(window_url))
                .title("Verba")
                .inner_size(1280.0, 800.0)
                .min_inner_size(900.0, 600.0)
                .center()
                .on_navigation(|target| {
                    // The transcript helper opens in the system browser rather
                    // than inside Verba's WebView2 window.
                    if matches!(
                        target.host_str(),
                        Some("youtubetotranscript.com" | "www.youtubetotranscript.com")
                    ) {
                        open_external(target.as_str());
                        false
                    } else {
                        true
                    }
                })
                .build()?;

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("failed to build the Verba desktop shell")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                stop_server(app);
            }
        });
}

/// Starts the sidecar and waits for the address it prints before serving.
fn start_server(app: &tauri::AppHandle) -> Result<tauri::Url, String> {
    let exe = find_server_exe().ok_or_else(|| {
        "verba-server.exe was not found next to the application or in the build output.".to_owned()
    })?;
    let web_dir = resolve_web_dir(app);
    let store = resolve_store(app)?;

    let mut child = Command::new(&exe)
        .env("VERBA_BIND", "127.0.0.1:0")
        .env("VERBA_WEB_DIR", &web_dir)
        .env("VERBA_STORE", &store)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .map_err(|e| format!("Could not launch {}: {e}", exe.display()))?;

    let stderr = child
        .stderr
        .take()
        .ok_or_else(|| "Could not capture the server output.".to_owned())?;

    let (tx, rx) = mpsc::channel::<Result<String, String>>();
    std::thread::spawn(move || {
        let mut sent = false;
        for line in BufReader::new(stderr).lines() {
            let Ok(line) = line else { break };
            if sent {
                // Keep draining so the sidecar never blocks on a full pipe.
                continue;
            }
            if let Some(rest) = line
                .split_once("verba-server: listening on ")
                .map(|(_, r)| r)
            {
                let url = rest
                    .split_whitespace()
                    .find(|token| token.starts_with("http://"));
                if let Some(url) = url {
                    sent = true;
                    let _ = tx.send(Ok(url.to_owned()));
                }
            }
        }
        if !sent {
            let _ = tx.send(Err(
                "The server stopped before reporting its address.".to_owned()
            ));
        }
    });

    {
        let state = app.state::<ServerProcess>();
        *state.0.lock().unwrap() = Some(child);
    }

    let result = rx
        .recv_timeout(STARTUP_TIMEOUT)
        .unwrap_or_else(|_| Err("Timed out waiting for the local server to start.".to_owned()));

    match result {
        Ok(raw) => match tauri::Url::parse(&raw) {
            Ok(url) => Ok(url),
            Err(e) => {
                stop_server(app);
                Err(format!(
                    "The server reported an invalid address ({raw}): {e}"
                ))
            }
        },
        Err(message) => {
            stop_server(app);
            Err(message)
        }
    }
}

/// Kills the sidecar, if it is still running.
fn stop_server(app: &tauri::AppHandle) {
    let state = app.state::<ServerProcess>();
    let child = state.0.lock().unwrap().take();
    if let Some(mut child) = child {
        let _ = child.kill();
        let _ = child.wait();
    }
}

/// Installed builds ship the sidecar beside the executable; development builds
/// fall back to the staged sidecar or the workspace release binary.
fn find_server_exe() -> Option<PathBuf> {
    let mut candidates = Vec::new();

    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push(dir.join("verba-server.exe"));
        }
    }

    let manifest = Path::new(env!("CARGO_MANIFEST_DIR"));
    candidates.push(manifest.join("binaries/verba-server-x86_64-pc-windows-msvc.exe"));
    candidates.push(manifest.join("../target/release/verba-server.exe"));

    candidates.into_iter().find(|path| path.is_file())
}

/// Prefers the bundled frontend copied into the resource directory, falling
/// back to the workspace build output during development.
fn resolve_web_dir(app: &tauri::AppHandle) -> PathBuf {
    if let Ok(resource_dir) = app.path().resource_dir() {
        let bundled = resource_dir.join("web");
        if bundled.join("index.html").is_file() {
            return bundled;
        }
    }

    Path::new(env!("CARGO_MANIFEST_DIR")).join("../web/dist")
}

/// Stores the local configuration under the app data directory.
fn resolve_store(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Could not resolve the application data directory: {e}"))?;
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("Could not create {}: {e}", dir.display()))?;
    Ok(dir.join("config.local.json"))
}

/// Opens an external URL in the user's default browser.
fn open_external(url: &str) {
    #[cfg(windows)]
    {
        use windows_sys::Win32::UI::Shell::ShellExecuteW;
        use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

        let operation: Vec<u16> = "open".encode_utf16().chain(std::iter::once(0)).collect();
        let target: Vec<u16> = url.encode_utf16().chain(std::iter::once(0)).collect();
        unsafe {
            ShellExecuteW(
                std::ptr::null_mut(),
                operation.as_ptr(),
                target.as_ptr(),
                std::ptr::null(),
                std::ptr::null(),
                SW_SHOWNORMAL,
            );
        }
    }
    #[cfg(not(windows))]
    {
        let _ = url;
    }
}

fn show_error(message: &str) {
    #[cfg(windows)]
    {
        use windows_sys::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_ICONERROR, MB_OK};

        let title: Vec<u16> = "Verba\0".encode_utf16().collect();
        let text: Vec<u16> = message.encode_utf16().chain(std::iter::once(0)).collect();
        unsafe {
            MessageBoxW(
                std::ptr::null_mut(),
                text.as_ptr(),
                title.as_ptr(),
                MB_OK | MB_ICONERROR,
            );
        }
    }

    #[cfg(not(windows))]
    eprintln!("Verba: {message}");
}
