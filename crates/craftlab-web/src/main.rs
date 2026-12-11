//! craftlab-web: the web shell, made to run in a container.
//!
//! It serves three things on one origin:
//! - `/`          the shell's site (built in, or `--site-dir`);
//! - `/lessons/`  the lessons (built in, or `--lessons-dir`, for a mounted folder);
//! - `/app/`      SolidCraft's web app, the static wasm build from its release zip (`--app-dir`).
//!
//! One origin matters: the lesson page frames `/app/?embed=editor` and drives it through
//! `frame.contentWindow.solidcraft`, the app's browser API, which a page only reaches from the
//! same origin. Nothing is kept on the server: progress and designs stay in the learner's browser.

mod app;

use std::net::SocketAddr;
use std::path::PathBuf;
use std::process::ExitCode;

const USAGE: &str = "usage: craftlab-web [--listen ADDR] [--app-dir DIR] [--lessons-dir DIR] [--site-dir DIR]

  --listen ADDR       where to listen (default $CRAFTLAB_LISTEN, else 0.0.0.0:8080)
  --app-dir DIR       SolidCraft's web build, served at /app/ (default $CRAFTLAB_APP_DIR,
                      else /srv/solidcraft)
  --lessons-dir DIR   lessons from this folder instead of the built-in ones ($CRAFTLAB_LESSONS_DIR)
  --site-dir DIR      the shell's site from this folder instead of the built-in one ($CRAFTLAB_SITE_DIR)

  $CRAFTLAB_DOWNLOADS_URL  where craftlab desktop can be downloaded, linked from the catalog";

fn env_path(name: &str) -> Option<PathBuf> {
    std::env::var_os(name)
        .filter(|v| !v.is_empty())
        .map(PathBuf::from)
}

fn parse_args() -> Result<app::Config, String> {
    let mut listen = std::env::var("CRAFTLAB_LISTEN").unwrap_or_else(|_| "0.0.0.0:8080".into());
    let mut config = app::Config {
        listen: SocketAddr::from(([0, 0, 0, 0], 8080)),
        app_dir: env_path("CRAFTLAB_APP_DIR").unwrap_or_else(|| PathBuf::from("/srv/solidcraft")),
        lessons_dir: env_path("CRAFTLAB_LESSONS_DIR"),
        site_dir: env_path("CRAFTLAB_SITE_DIR"),
        downloads: std::env::var("CRAFTLAB_DOWNLOADS_URL")
            .ok()
            .filter(|v| !v.is_empty()),
    };
    let mut it = std::env::args().skip(1);
    while let Some(a) = it.next() {
        let mut value = |name: &str| {
            it.next()
                .ok_or_else(|| format!("{name} needs a value\n\n{USAGE}"))
        };
        match a.as_str() {
            "--listen" => listen = value("--listen")?,
            "--app-dir" => config.app_dir = PathBuf::from(value("--app-dir")?),
            "--lessons-dir" => config.lessons_dir = Some(PathBuf::from(value("--lessons-dir")?)),
            "--site-dir" => config.site_dir = Some(PathBuf::from(value("--site-dir")?)),
            "-h" | "--help" => return Err(USAGE.to_string()),
            other => return Err(format!("unknown argument {other}\n\n{USAGE}")),
        }
    }
    config.listen = listen
        .parse()
        .map_err(|_| format!("--listen takes an address like 0.0.0.0:8080, not {listen}"))?;
    Ok(config)
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let term = async {
        match tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
            Ok(mut s) => {
                s.recv().await;
            }
            Err(_) => std::future::pending::<()>().await,
        }
    };
    #[cfg(not(unix))]
    let term = std::future::pending::<()>();
    tokio::select! {
        () = ctrl_c => {},
        () = term => {},
    }
}

#[tokio::main]
async fn main() -> ExitCode {
    let config = match parse_args() {
        Ok(c) => c,
        Err(e) => {
            eprintln!("{e}");
            return ExitCode::FAILURE;
        }
    };
    let state = app::State::new(&config);
    match &state.app_version {
        Some(v) => eprintln!(
            "craftlab-web: SolidCraft web app {v} from {}",
            config.app_dir.display()
        ),
        None => eprintln!(
            "craftlab-web: no SolidCraft web app in {} (no build.json); /app/ will be missing",
            config.app_dir.display()
        ),
    }
    let catalog = craftlab_core::lessons::catalog(&state.content.lessons);
    eprintln!("craftlab-web: {} lessons", catalog.lessons.len());
    for p in &catalog.problems {
        eprintln!("craftlab-web: lesson problem: {p}");
    }
    let listener = match tokio::net::TcpListener::bind(config.listen).await {
        Ok(l) => l,
        Err(e) => {
            eprintln!("craftlab-web: can't listen on {}: {e}", config.listen);
            return ExitCode::FAILURE;
        }
    };
    eprintln!("craftlab-web: listening on http://{}", config.listen);
    let router = app::router(state, &config);
    match axum::serve(listener, router)
        .with_graceful_shutdown(shutdown_signal())
        .await
    {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("craftlab-web: {e}");
            ExitCode::FAILURE
        }
    }
}
