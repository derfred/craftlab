//! The routes. Kept apart from main so the tests can call them without a socket.

use std::net::SocketAddr;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use axum::body::Body;
use axum::extract::{Request, State as Extract};
use axum::http::{header, HeaderMap, HeaderValue, StatusCode, Uri};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use craftlab_core::content::Content;
use craftlab_core::files::{self, Reply};
use craftlab_core::lessons;
use serde_json::{json, Value};
use tower::ServiceExt;
use tower_http::services::ServeDir;

pub struct Config {
    pub listen: SocketAddr,
    pub app_dir: PathBuf,
    pub lessons_dir: Option<PathBuf>,
    pub site_dir: Option<PathBuf>,
    /// Where craftlab desktop can be downloaded; the catalog links to it when set.
    pub downloads: Option<String>,
}

#[derive(Clone)]
pub struct State {
    pub content: Arc<Content>,
    /// SolidCraft's build version, from its `build.json`; None if the app isn't there.
    pub app_version: Option<String>,
    downloads: Option<String>,
    app_files: ServeDir,
}

impl State {
    pub fn new(config: &Config) -> Self {
        State {
            content: Arc::new(Content::with_dirs(
                config.site_dir.clone(),
                config.lessons_dir.clone(),
            )),
            app_version: app_version(&config.app_dir),
            downloads: config.downloads.clone(),
            // The image gzips the big files at build time (Dockerfile); `.gz` copies are sent
            // to browsers that accept them, the rest as they are.
            app_files: ServeDir::new(&config.app_dir)
                .precompressed_gzip()
                .append_index_html_on_directories(true),
        }
    }
}

fn app_version(dir: &Path) -> Option<String> {
    let bytes = std::fs::read(dir.join("build.json")).ok()?;
    let v: Value = serde_json::from_slice(&bytes).ok()?;
    v.get("version")?.as_str().map(str::to_string)
}

pub fn router(state: State, _config: &Config) -> Router {
    Router::new()
        .route("/healthz", get(|| async { "ok" }))
        .route("/api/platform", get(platform))
        .route("/api/lessons", get(lesson_catalog))
        .fallback(files_or_app)
        .with_state(state)
}

async fn platform(Extract(state): Extract<State>) -> Json<Value> {
    Json(json!({
        "kind": "web",
        "version": craftlab_core::VERSION,
        "app": { "url": "/app/?embed=editor", "version": state.app_version },
        // The Assistant lives in the desktop app only.
        "assistant": false,
        // Progress and designs are kept in the learner's browser.
        "storage": "browser",
        "downloads": state.downloads,
    }))
}

async fn lesson_catalog(Extract(state): Extract<State>) -> Response {
    let mut resp = Json(lessons::catalog(&state.content.lessons)).into_response();
    resp.headers_mut()
        .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-cache"));
    resp
}

fn reply(r: Reply) -> Response {
    let mut resp = Response::new(Body::from(r.body.into_owned()));
    *resp.status_mut() =
        StatusCode::from_u16(r.status).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
    for (k, v) in r.headers {
        if let Ok(v) = HeaderValue::from_str(&v) {
            resp.headers_mut().insert(k, v);
        }
    }
    resp
}

/// Trunk's content-hashed files (`name-0123456789abcdef_bg.wasm`) never change: keep them a year.
fn hashed(path: &str) -> bool {
    let name = path.rsplit('/').next().unwrap_or("");
    let stem = name
        .strip_suffix(".js")
        .or_else(|| name.strip_suffix(".css"))
        .or_else(|| name.strip_suffix("_bg.wasm"))
        .or_else(|| name.strip_suffix(".wasm"));
    stem.and_then(|s| s.rsplit_once('-')).is_some_and(|(_, h)| {
        (8..=16).contains(&h.len()) && h.bytes().all(|b| b.is_ascii_hexdigit())
    })
}

async fn files_or_app(
    Extract(state): Extract<State>,
    headers: HeaderMap,
    req: Request,
) -> Response {
    if req.method() != axum::http::Method::GET && req.method() != axum::http::Method::HEAD {
        return reply(Reply::error(405, "method not allowed"));
    }
    let uri = req.uri().clone();
    let path = uri.path();
    let mut resp = if path == "/app" {
        // The app's index.html loads its files relative to its own folder.
        let to = match uri.query() {
            Some(q) => format!("/app/?{q}"),
            None => "/app/".to_string(),
        };
        (StatusCode::MOVED_PERMANENTLY, [(header::LOCATION, to)]).into_response()
    } else if let Some(rest) = path.strip_prefix("/app/") {
        app(&state, rest, req).await
    } else {
        let range = headers.get(header::RANGE).and_then(|v| v.to_str().ok());
        let (source, rel) = match path.strip_prefix("/lessons/") {
            Some(rest) => (&state.content.lessons, rest),
            None => (&state.content.site, path.trim_start_matches('/')),
        };
        reply(files::get(source, rel, range))
    };
    let h = resp.headers_mut();
    h.insert(
        "X-Content-Type-Options",
        HeaderValue::from_static("nosniff"),
    );
    // The lesson page frames the app; nobody else frames either.
    h.insert("X-Frame-Options", HeaderValue::from_static("SAMEORIGIN"));
    resp
}

async fn app(state: &State, rest: &str, req: Request) -> Response {
    let cache = if hashed(rest) {
        "public, max-age=31536000, immutable"
    } else {
        // index.html, sw.js, build.json: the app's update check needs them fresh.
        "no-cache"
    };
    let (mut parts, body) = req.into_parts();
    let inner = match uri_with_path(&parts.uri, &format!("/{rest}")) {
        Some(u) => u,
        None => return reply(Reply::error(400, "bad path")),
    };
    parts.uri = inner;
    let req = Request::from_parts(parts, body);
    let mut resp = match state.app_files.clone().oneshot(req).await {
        Ok(r) => r.map(Body::new),
        Err(e) => match e {},
    };
    if resp.status().is_success() || resp.status() == StatusCode::NOT_MODIFIED {
        resp.headers_mut()
            .insert(header::CACHE_CONTROL, HeaderValue::from_static(cache));
    }
    resp
}

fn uri_with_path(uri: &Uri, path: &str) -> Option<Uri> {
    let pq = match uri.query() {
        Some(q) => format!("{path}?{q}"),
        None => path.to_string(),
    };
    pq.parse().ok()
}

#[cfg(test)]
mod tests {
    use super::*;
    use http_body_util::BodyExt;

    fn temp_app() -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "craftlab-web-test-{}-{}",
            std::process::id(),
            rand_suffix()
        ));
        let _ = std::fs::create_dir_all(&dir);
        let _ = std::fs::write(dir.join("index.html"), "<!doctype html><title>app</title>");
        let _ = std::fs::write(
            dir.join("build.json"),
            r#"{"version":"9.9.9-test","files":[]}"#,
        );
        let _ = std::fs::write(
            dir.join("solidcraft-web-a4a368954e509cc5_bg.wasm"),
            b"\0asm-raw",
        );
        let _ = std::fs::write(
            dir.join("solidcraft-web-a4a368954e509cc5_bg.wasm.gz"),
            b"gzipped",
        );
        dir
    }

    fn rand_suffix() -> u128 {
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0)
    }

    fn router_for(app_dir: PathBuf) -> Router {
        let config = Config {
            listen: SocketAddr::from(([127, 0, 0, 1], 0)),
            app_dir,
            lessons_dir: None,
            site_dir: None,
            downloads: None,
        };
        router(State::new(&config), &config)
    }

    async fn get(
        r: &Router,
        path: &str,
        headers: &[(&str, &str)],
    ) -> (StatusCode, HeaderMap, Vec<u8>) {
        let mut req = Request::builder().uri(path);
        for (k, v) in headers {
            req = req.header(*k, *v);
        }
        let resp = r
            .clone()
            .oneshot(req.body(Body::empty()).unwrap_or_default())
            .await
            .unwrap_or_else(|e| match e {});
        let status = resp.status();
        let headers = resp.headers().clone();
        let body = resp
            .into_body()
            .collect()
            .await
            .map(|b| b.to_bytes().to_vec())
            .unwrap_or_default();
        (status, headers, body)
    }

    #[tokio::test]
    async fn serves_site_lessons_and_api() {
        let r = router_for(temp_app());
        let (s, h, body) = get(&r, "/", &[]).await;
        assert_eq!(s, 200);
        assert!(h[header::CONTENT_TYPE]
            .to_str()
            .unwrap_or("")
            .starts_with("text/html"));
        assert!(String::from_utf8_lossy(&body).contains("craftlab"));

        let (s, _, body) = get(&r, "/api/platform", &[]).await;
        assert_eq!(s, 200);
        let v: Value = serde_json::from_slice(&body).unwrap_or_default();
        assert_eq!(v["kind"], "web");
        assert_eq!(v["app"]["version"], "9.9.9-test");

        let (s, _, body) = get(&r, "/api/lessons", &[]).await;
        assert_eq!(s, 200);
        let v: Value = serde_json::from_slice(&body).unwrap_or_default();
        let first = v["lessons"][0]["id"].as_str().unwrap_or("").to_string();
        assert!(!first.is_empty());
        let (s, h, _) = get(&r, &format!("/lessons/{first}/lesson.json"), &[]).await;
        assert_eq!(s, 200);
        assert_eq!(h[header::CONTENT_TYPE], "application/json");

        assert_eq!(get(&r, "/healthz", &[]).await.0, 200);
        assert_eq!(get(&r, "/nope.html", &[]).await.0, 404);
        assert_eq!(get(&r, "/lessons/../Cargo.toml", &[]).await.0, 404);
    }

    #[tokio::test]
    async fn serves_the_app() {
        let r = router_for(temp_app());
        let (s, h, _) = get(&r, "/app?embed=editor", &[]).await;
        assert_eq!(s, 301);
        assert_eq!(h[header::LOCATION], "/app/?embed=editor");

        let (s, h, body) = get(&r, "/app/?embed=editor", &[]).await;
        assert_eq!(s, 200);
        assert_eq!(h[header::CACHE_CONTROL], "no-cache");
        assert!(String::from_utf8_lossy(&body).contains("<title>app"));

        let wasm = "/app/solidcraft-web-a4a368954e509cc5_bg.wasm";
        let (s, h, body) = get(&r, wasm, &[]).await;
        assert_eq!(s, 200);
        assert_eq!(h[header::CONTENT_TYPE], "application/wasm");
        assert_eq!(
            h[header::CACHE_CONTROL],
            "public, max-age=31536000, immutable"
        );
        assert_eq!(body, b"\0asm-raw");

        let (s, h, body) = get(&r, wasm, &[("accept-encoding", "gzip")]).await;
        assert_eq!(s, 200);
        assert_eq!(h[header::CONTENT_ENCODING], "gzip");
        assert_eq!(body, b"gzipped");

        assert_eq!(get(&r, "/app/../../etc/passwd", &[]).await.0, 404);
    }

    #[test]
    fn hashed_names() {
        assert!(hashed("solidcraft-web-a4a368954e509cc5_bg.wasm"));
        assert!(hashed("solidcraft-web-a4a368954e509cc5.js"));
        assert!(hashed("loading-634fa0b5b7122e99.css"));
        assert!(!hashed("sw.js"));
        assert!(!hashed("compute-worker.js"));
        assert!(!hashed("index.html"));
    }
}
