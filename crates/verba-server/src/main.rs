//! Verba backend entry point: axum + SSE.

mod ai;
mod cache;
mod config;
mod keystore;
mod routes;
mod state;
mod store;

use std::sync::Arc;

use config::Config;
use state::AppState;

#[tokio::main]
async fn main() {
    let config = Config::from_env();
    let bind = config.bind.clone();
    let web_dir = config.web_dir.clone();

    let state = Arc::new(AppState::new(config));

    let app = routes::router(state.clone());

    let listener = match tokio::net::TcpListener::bind(&bind).await {
        Ok(listener) => listener,
        Err(e) => {
            eprintln!("verba-server: cannot bind {bind}: {e}");
            std::process::exit(1);
        }
    };

    // Support `VERBA_BIND=127.0.0.1:0`: the OS picks a free port. The desktop
    // shell reads the real address from this line.
    let local = listener
        .local_addr()
        .map(|a| a.to_string())
        .unwrap_or_else(|_| bind.clone());

    eprintln!(
        "verba-server: listening on http://{local} (ai={}, web={})",
        if state.ai_enabled() { "on" } else { "off" },
        web_dir.display()
    );

    tokio::select! {
        result = axum::serve(listener, app) => {
            if let Err(e) = result {
                eprintln!("verba-server: server error: {e}");
            }
        }
        _ = tokio::signal::ctrl_c() => {
            eprintln!("verba-server: shutting down");
        }
    }
}
