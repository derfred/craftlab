//! What the page in the window can ask for, over the `craftlab://` protocol (docs/shell.md).
//!
//! Nothing listens on the network: the protocol exists only inside this program's web view,
//! and the window won't navigate anywhere else (main.rs). So, unlike the prototype's local web
//! server, there is no session secret to guard: the control channel's token stays in this
//! process, and the page can only run what [`READ_ONLY`] and the named actions allow.

use std::sync::{Mutex, MutexGuard};

use craftlab_core::content::Content;
use craftlab_core::files::{self, Reply};
use craftlab_core::lessons;
use serde_json::{json, Value};

use crate::backend::{Backend, BackendError};
use crate::progress::{self, Progress};

/// Read-only engine commands the page may run: what a check needs, nothing that edits.
pub const READ_ONLY: &[&str] = &[
    "inspect.measure",
    "parameters.list",
    "inspect.parameter_variants",
    "document.revision",
];
const MAX_BODY: usize = 1 << 20;
const MAX_PROMPT: usize = 100_000;

pub enum WindowCommand {
    OnTop(bool),
}

pub struct Api {
    pub content: Content,
    pub backend: Mutex<Box<dyn Backend>>,
    pub progress: Mutex<Progress>,
    /// Asks the window to do something; runs on the event loop's thread.
    pub window: Box<dyn Fn(WindowCommand) -> Result<(), String> + Send + Sync>,
}

pub struct Request<'a> {
    pub method: &'a str,
    pub path: &'a str,
    pub query: Option<&'a str>,
    pub range: Option<&'a str>,
    pub body: &'a [u8],
}

fn lock<T: ?Sized>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    match m.lock() {
        Ok(g) => g,
        Err(poisoned) => poisoned.into_inner(),
    }
}

fn query<'a>(q: Option<&'a str>, key: &str) -> Option<&'a str> {
    q?.split('&')
        .filter_map(|kv| kv.split_once('='))
        .find(|(k, _)| *k == key)
        .map(|(_, v)| v)
}

fn body_json(body: &[u8]) -> Result<Value, Reply> {
    if body.len() > MAX_BODY {
        return Err(Reply::error(413, "request too large"));
    }
    if body.iter().all(u8::is_ascii_whitespace) {
        return Ok(json!({}));
    }
    serde_json::from_slice(body).map_err(|e| Reply::error(400, &format!("bad JSON: {e}")))
}

fn backend_error(e: BackendError) -> Reply {
    Reply::error(502, &e.to_string())
}

impl Api {
    pub fn handle(&self, req: &Request) -> Reply {
        if let Some(api) = req.path.strip_prefix("/api/") {
            return match self.api(req, api) {
                Ok(r) | Err(r) => r,
            };
        }
        if req.method != "GET" && req.method != "HEAD" {
            return Reply::error(405, "method not allowed");
        }
        let (source, rel) = match req.path.strip_prefix("/lessons/") {
            Some(rest) => (&self.content.lessons, rest),
            None => (&self.content.site, req.path.trim_start_matches('/')),
        };
        files::get(source, rel, req.range)
    }

    fn api(&self, req: &Request, route: &str) -> Result<Reply, Reply> {
        Ok(match (req.method, route) {
            ("GET", "platform") => Reply::json(
                200,
                &json!({
                    "kind": "desktop",
                    "version": craftlab_core::VERSION,
                    "assistant": true,
                    "storage": "file",
                }),
            ),
            ("GET", "lessons") => Reply::json(200, &json!(lessons::catalog(&self.content.lessons))),
            ("GET", "status") => {
                let mut backend = lock(&self.backend);
                let status = match backend.revision() {
                    Ok(doc) => {
                        let assistant = backend.assistant("assistant.list", json!({})).is_ok();
                        json!({ "connected": true, "document": doc, "assistant": assistant })
                    }
                    Err(e) => {
                        json!({ "connected": false, "error": e.to_string(), "assistant": false })
                    }
                };
                Reply::json(200, &status)
            }
            ("GET", "revision") => match lock(&self.backend).revision() {
                Ok(v) => Reply::json(200, &v),
                Err(e) => backend_error(e),
            },
            ("POST", "execute") => {
                let body = body_json(req.body)?;
                let command = body.get("command").and_then(Value::as_str).unwrap_or("");
                if !READ_ONLY.contains(&command) {
                    return Ok(Reply::json(
                        403,
                        &json!({ "ok": false, "error": format!("command not allowed here: {command}") }),
                    ));
                }
                let params = body
                    .get("params")
                    .cloned()
                    .filter(Value::is_object)
                    .unwrap_or_else(|| json!({}));
                match lock(&self.backend).execute(command, params) {
                    Ok(result) => Reply::json(200, &json!({ "ok": true, "result": result })),
                    // The engine refused: an answer about the design, so 200. Not reaching the
                    // app at all is a 502, so a check can say "can't check" rather than "fail".
                    Err(BackendError::Refused(e)) => {
                        Reply::json(200, &json!({ "ok": false, "error": e }))
                    }
                    Err(e @ BackendError::Unreachable(_)) => backend_error(e),
                }
            }
            ("POST", "actions/start-design") => {
                let body = body_json(req.body)?;
                let id = body.get("lesson").and_then(Value::as_str).unwrap_or("");
                let catalog = lessons::catalog(&self.content.lessons);
                let Some(lesson) = catalog.lessons.iter().find(|l| l.id == id) else {
                    return Err(Reply::error(404, "no such lesson"));
                };
                match lock(&self.backend).start_design(&lesson.title) {
                    Ok(v) => Reply::json(200, &json!({ "started": true, "result": v })),
                    Err(e) => backend_error(e),
                }
            }
            ("POST", "assistant/send") => {
                let body = body_json(req.body)?;
                let prompt = body
                    .get("prompt")
                    .and_then(Value::as_str)
                    .unwrap_or("")
                    .trim();
                if prompt.is_empty() || prompt.chars().count() > MAX_PROMPT {
                    return Err(Reply::error(
                        400,
                        "the prompt must be 1 to 100000 characters",
                    ));
                }
                match lock(&self.backend).assistant("assistant.send", json!({ "prompt": prompt })) {
                    Ok(v) => Reply::json(200, &v),
                    Err(e) => backend_error(e),
                }
            }
            ("GET", "assistant/read") => {
                let mut params = json!({ "limit": 100 });
                if let Some(since) = query(req.query, "since").and_then(|s| s.parse::<u64>().ok()) {
                    params["since"] = json!(since);
                }
                match lock(&self.backend).assistant("assistant.read", params) {
                    Ok(v) => Reply::json(200, &v),
                    Err(e) => backend_error(e),
                }
            }
            ("GET", "progress") => match lock(&self.progress).load() {
                Ok(v) => Reply::json(200, &v),
                Err(e) => Reply::error(500, &e),
            },
            ("PUT", "progress") => {
                let body = body_json(req.body)?;
                match lock(&self.progress).save(&body) {
                    Ok(()) => Reply::json(200, &json!({ "saved": true })),
                    Err(progress::SaveError::Invalid(e)) => Reply::error(400, &e),
                    Err(progress::SaveError::Io(e)) => Reply::error(500, &e),
                }
            }
            ("POST", "window") => {
                let body = body_json(req.body)?;
                let Some(on_top) = body.get("on_top").and_then(Value::as_bool) else {
                    return Err(Reply::error(400, "send {\"on_top\": true|false}"));
                };
                match (self.window)(WindowCommand::OnTop(on_top)) {
                    Ok(()) => Reply::json(200, &json!({ "on_top": on_top })),
                    Err(e) => Reply::error(500, &e),
                }
            }
            _ => Reply::error(404, "no such route"),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::backend::Result as BResult;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::Arc;

    /// A stand-in for the desktop app: records what it was asked.
    struct Fake {
        log: Arc<Mutex<Vec<String>>>,
    }

    impl Backend for Fake {
        fn execute(&mut self, command: &str, _params: Value) -> BResult<Value> {
            lock(&self.log).push(format!("execute {command}"));
            if command == "inspect.measure" {
                Ok(json!({ "total": { "volume_mm3": 6000.0 } }))
            } else if command == "inspect.parameter_variants" {
                Err(BackendError::Unreachable("can't reach SolidCraft".into()))
            } else {
                Err(BackendError::Refused("engine said no".into()))
            }
        }
        fn revision(&mut self) -> BResult<Value> {
            Ok(json!({ "document_id": "d1", "revision": 3 }))
        }
        fn assistant(&mut self, method: &str, params: Value) -> BResult<Value> {
            lock(&self.log).push(format!("{method} {params}"));
            Ok(json!({ "items": [] }))
        }
        fn start_design(&mut self, name: &str) -> BResult<Value> {
            lock(&self.log).push(format!("start {name}"));
            Ok(json!({}))
        }
    }

    fn api() -> (
        Api,
        Arc<Mutex<Vec<String>>>,
        Arc<AtomicBool>,
        std::path::PathBuf,
    ) {
        let log = Arc::new(Mutex::new(Vec::new()));
        let on_top = Arc::new(AtomicBool::new(false));
        let flag = Arc::clone(&on_top);
        let dir = std::env::temp_dir().join(format!(
            "craftlab-api-{}-{:?}",
            std::process::id(),
            std::thread::current().id()
        ));
        let _ = std::fs::remove_dir_all(&dir);
        let api = Api {
            content: Content::embedded(),
            backend: Mutex::new(Box::new(Fake {
                log: Arc::clone(&log),
            })),
            progress: Mutex::new(Progress::new(&dir)),
            window: Box::new(move |WindowCommand::OnTop(on)| {
                flag.store(on, Ordering::SeqCst);
                Ok(())
            }),
        };
        (api, log, on_top, dir)
    }

    fn call(api: &Api, method: &str, path: &str, body: &str) -> (u16, Value) {
        let (path, query) = match path.split_once('?') {
            Some((p, q)) => (p, Some(q)),
            None => (path, None),
        };
        let r = api.handle(&Request {
            method,
            path,
            query,
            range: None,
            body: body.as_bytes(),
        });
        (
            r.status,
            serde_json::from_slice(&r.body).unwrap_or(Value::Null),
        )
    }

    #[test]
    fn routes() {
        let (api, log, on_top, dir) = api();
        let (s, v) = call(&api, "GET", "/api/platform", "");
        assert_eq!((s, v["kind"].as_str()), (200, Some("desktop")));

        let (s, v) = call(&api, "GET", "/api/status", "");
        assert_eq!((s, v["connected"].as_bool()), (200, Some(true)));

        let (s, v) = call(
            &api,
            "POST",
            "/api/execute",
            r#"{"command":"inspect.measure"}"#,
        );
        assert_eq!((s, v["ok"].as_bool()), (200, Some(true)));
        assert_eq!(v["result"]["total"]["volume_mm3"], 6000.0);

        let (s, v) = call(&api, "POST", "/api/execute", r#"{"command":"solid.box"}"#);
        assert_eq!((s, v["ok"].as_bool()), (403, Some(false)));

        let (s, v) = call(
            &api,
            "POST",
            "/api/execute",
            r#"{"command":"parameters.list"}"#,
        );
        assert_eq!((s, v["error"].as_str()), (200, Some("engine said no")));

        assert_eq!(call(&api, "POST", "/api/execute", "{oops").0, 400);

        let (s, _) = call(
            &api,
            "POST",
            "/api/actions/start-design",
            r#"{"lesson":"m0-orientation"}"#,
        );
        assert_eq!(s, 200);
        assert_eq!(
            call(
                &api,
                "POST",
                "/api/actions/start-design",
                r#"{"lesson":"nope"}"#
            )
            .0,
            404
        );

        assert_eq!(
            call(&api, "POST", "/api/assistant/send", r#"{"prompt":"  "}"#).0,
            400
        );
        assert_eq!(
            call(&api, "POST", "/api/assistant/send", r#"{"prompt":"hi"}"#).0,
            200
        );
        assert_eq!(call(&api, "GET", "/api/assistant/read?since=7", "").0, 200);

        // Not reaching the app is not an answer from the engine.
        assert_eq!(
            call(
                &api,
                "POST",
                "/api/execute",
                r#"{"command":"inspect.parameter_variants"}"#
            )
            .0,
            502
        );

        let (_, v) = call(&api, "GET", "/api/progress", "");
        assert_eq!(v, json!({ "lessons": {} }));
        let p = r#"{"lessons":{"m0-orientation":{"status":"done"}}}"#;
        assert_eq!(call(&api, "PUT", "/api/progress", p).0, 200);
        assert_eq!(
            call(&api, "GET", "/api/progress", "").1["lessons"]["m0-orientation"]["status"],
            "done"
        );
        assert_eq!(call(&api, "PUT", "/api/progress", "[]").0, 400);

        assert_eq!(
            call(&api, "POST", "/api/window", r#"{"on_top":true}"#).0,
            200
        );
        assert!(on_top.load(Ordering::SeqCst));

        assert_eq!(call(&api, "GET", "/api/nope", "").0, 404);
        assert_eq!(
            *lock(&log),
            [
                "assistant.list {}",
                "execute inspect.measure",
                "execute parameters.list",
                "start Find your way around",
                r#"assistant.send {"prompt":"hi"}"#,
                r#"assistant.read {"limit":100,"since":7}"#,
                "execute inspect.parameter_variants",
            ]
        );
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn files() {
        let (api, _, _, _) = api();
        let r = api.handle(&Request {
            method: "GET",
            path: "/",
            query: None,
            range: None,
            body: &[],
        });
        assert_eq!(r.status, 200);
        let r = api.handle(&Request {
            method: "GET",
            path: "/lessons/m0-orientation/lesson.json",
            query: None,
            range: None,
            body: &[],
        });
        assert_eq!(r.status, 200);
        let r = api.handle(&Request {
            method: "POST",
            path: "/index.html",
            query: None,
            range: None,
            body: &[],
        });
        assert_eq!(r.status, 405);
    }
}
