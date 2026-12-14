//! What the page in the window can ask for, over the `craftlab://` protocol (docs/shell.md).
//!
//! Nothing listens on the network: the protocol exists only inside this program's web view,
//! and the window won't navigate anywhere else (main.rs). So, unlike the prototype's local web
//! server, there is no session secret to guard: the control channel's token stays in this
//! process, and the page can only run the read-only commands ([`commands::READ_ONLY`]) on the
//! learner's design, the named actions below, and anything on a scratch copy (headless.rs),
//! which never reaches the desktop app.

use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard};

use craftlab_core::commands;
use craftlab_core::content::{safe, Content};
use craftlab_core::files::{self, Reply};
use craftlab_core::lessons;
use serde_json::{json, Value};

use crate::backend::{Backend, BackendError};
use crate::headless::Copies;
use crate::progress::{self, Progress};

const MAX_BODY: usize = 1 << 20;
const MAX_PROMPT: usize = 100_000;

pub enum WindowCommand {
    OnTop(bool),
}

pub struct Api {
    pub content: Content,
    pub backend: Mutex<Box<dyn Backend>>,
    pub progress: Mutex<Progress>,
    /// Scratch copies for the checker.
    pub copies: Mutex<Copies>,
    /// The learner's data folder (`<data>/craftlab`): lesson files put on disk go in `lessons/`,
    /// snapshots of sample starts in `starts/`.
    pub data: PathBuf,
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

/// A lesson the page named: its catalog entry and the whole of its `lesson.json`.
struct LessonInfo {
    id: String,
    title: String,
    json: Value,
}

/// How long a sample may take to open before its snapshot is taken anyway.
const SAMPLE_WAIT: std::time::Duration = std::time::Duration::from_secs(15);

impl Api {
    fn lesson(&self, body: &Value) -> Result<LessonInfo, Reply> {
        let id = body.get("lesson").and_then(Value::as_str).unwrap_or("");
        let catalog = lessons::catalog(&self.content.lessons);
        let Some(l) = catalog.lessons.iter().find(|l| l.id == id) else {
            return Err(Reply::error(404, "no such lesson"));
        };
        let json = self
            .content
            .lessons
            .get(&format!("{id}/lesson.json"))
            .and_then(|b| serde_json::from_slice(&b).ok())
            .unwrap_or_else(|| json!({}));
        Ok(LessonInfo {
            id: l.id.clone(),
            title: l.title.clone(),
            json,
        })
    }

    /// Where a lesson's files go when they are put on disk for the learner.
    fn lesson_files(&self, id: &str) -> PathBuf {
        self.data.join("lessons").join(id)
    }

    /// Writes the lesson's file `rel` to `dest`; an existing file is kept unless `overwrite`.
    fn extract(&self, id: &str, rel: &str, dest: &Path, overwrite: bool) -> Result<(), Reply> {
        if safe(rel).is_none() {
            return Err(Reply::error(400, "bad path"));
        }
        if dest.exists() && !overwrite {
            return Ok(());
        }
        let bytes = self
            .content
            .lessons
            .get(&format!("{id}/{rel}"))
            .ok_or_else(|| Reply::error(404, &format!("the lesson has no {rel}")))?;
        if let Some(dir) = dest.parent() {
            std::fs::create_dir_all(dir).map_err(|e| Reply::error(500, &e.to_string()))?;
        }
        std::fs::write(dest, bytes).map_err(|e| Reply::error(500, &e.to_string()))
    }

    /// The variant's start, as lesson.json's `starts` describes it.
    fn start_of(lesson: &LessonInfo, variant: Option<&str>) -> (String, Value) {
        let variant = variant
            .map(str::to_string)
            .or_else(|| lesson.json["variants"][0].as_str().map(str::to_string))
            .unwrap_or_else(|| "by-hand".into());
        let start = lesson.json["starts"][&variant].clone();
        (variant, start)
    }

    fn snapshot_path(&self, id: &str, variant: &str) -> PathBuf {
        self.data
            .join("starts")
            .join(id)
            .join(format!("{variant}.json"))
    }

    /// "Open the start" for a lesson: a new design in a tab of its own, made from the variant's
    /// start (empty, a built design, a built-in sample, or a folder of files put on disk).
    fn start_design(
        &self,
        lesson: &LessonInfo,
        variant: Option<&str>,
        reset: bool,
    ) -> Result<Reply, Reply> {
        let (variant, start) = Self::start_of(lesson, variant);
        let kind = start["kind"].as_str().unwrap_or("blank");
        let mut backend = lock(&self.backend);
        let reply = match kind {
            "design" => {
                if let Some(design) = start["design"].as_str() {
                    let text = self
                        .content
                        .lessons
                        .get(&format!("{}/{design}", lesson.id))
                        .ok_or_else(|| Reply::error(404, &format!("the lesson has no {design}")))?;
                    backend.start_design(&lesson.title).map_err(backend_error)?;
                    let r = backend
                        .control(
                            "document.import",
                            json!({ "text": String::from_utf8_lossy(&text), "name": lesson.title }),
                        )
                        .map_err(backend_error)?;
                    json!({ "started": true, "kind": kind, "result": r })
                } else if let Some(sc) = start["sc"].as_str() {
                    // A design only an .sc can carry: put on disk, and opened from there.
                    let name = Path::new(sc)
                        .file_name()
                        .and_then(|n| n.to_str())
                        .unwrap_or("start.sc");
                    let dest = self.lesson_files(&lesson.id).join(name);
                    self.extract(&lesson.id, sc, &dest, reset)?;
                    let r = backend
                        .execute("doc.open", json!({ "path": dest, "new_tab": true }))
                        .map_err(backend_error)?;
                    json!({ "started": true, "kind": kind, "path": dest, "result": r })
                } else {
                    return Err(Reply::error(404, "this start wasn't built"));
                }
            }
            "sample" => {
                let index = start["index"].as_u64().unwrap_or(0);
                backend.start_design(&lesson.title).map_err(backend_error)?;
                backend
                    .control("ui.home", json!({ "sample": index }))
                    .map_err(backend_error)?;
                // Kept for the checks that compare with the start (`unchanged`): the sample as
                // this release of SolidCraft builds it.
                let snapshot = self.snapshot_path(&lesson.id, &variant);
                let kept = Self::export_when_built(backend.as_mut()).and_then(|text| {
                    std::fs::create_dir_all(snapshot.parent().unwrap_or(Path::new(".")))
                        .and_then(|()| std::fs::write(&snapshot, text))
                        .map_err(|e| e.to_string())
                });
                json!({ "started": true, "kind": kind, "snapshot": kept.is_ok(), "error": kept.err() })
            }
            "folder" => {
                let folder = start["folder"].as_str().unwrap_or("files");
                let name = Path::new(folder)
                    .file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or("start");
                let dest = self.lesson_files(&lesson.id).join(name);
                for f in start["files"]
                    .as_array()
                    .into_iter()
                    .flatten()
                    .filter_map(Value::as_str)
                {
                    self.extract(&lesson.id, &format!("{folder}/{f}"), &dest.join(f), reset)?;
                }
                let mut reply = json!({ "started": true, "kind": kind, "folder": dest });
                if let Some(open) = start["open"].as_str() {
                    let r = backend
                        .execute(
                            "doc.open",
                            json!({ "path": dest.join(open), "new_tab": true }),
                        )
                        .map_err(backend_error)?;
                    reply["result"] = r;
                }
                reply
            }
            _ => {
                let r = backend.start_design(&lesson.title).map_err(backend_error)?;
                json!({ "started": true, "kind": "blank", "result": r })
            }
        };
        Ok(Reply::json(200, &reply))
    }

    /// The open design's text once it has features (a sample builds after `ui.home` answers).
    fn export_when_built(backend: &mut dyn Backend) -> Result<String, String> {
        let until = std::time::Instant::now() + SAMPLE_WAIT;
        loop {
            let doc = backend
                .control("document.export", json!({}))
                .map_err(|e| e.to_string())?;
            let text = doc
                .get("text")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let built = serde_json::from_str::<Value>(&text)
                .ok()
                .and_then(|d| d["features"].as_array().map(|f| !f.is_empty()))
                .unwrap_or(false);
            if built || std::time::Instant::now() > until {
                return Ok(text);
            }
            std::thread::sleep(std::time::Duration::from_millis(300));
        }
    }

    /// A design file for the checker's copy: `reference`, `start`, `lesson:<id>`, a lesson file.
    /// None when there is none here (a sample start that wasn't opened from the lesson page).
    fn design_for_copy(
        &self,
        lesson: &LessonInfo,
        what: &str,
        variant: Option<&str>,
    ) -> Result<Option<PathBuf>, Reply> {
        let entry = if what == "start" {
            let (variant, start) = Self::start_of(lesson, variant);
            if start["kind"] == "sample" {
                let snapshot = self.snapshot_path(&lesson.id, &variant);
                return Ok(snapshot.is_file().then_some(snapshot));
            }
            start
        } else {
            let check: Value = self
                .content
                .lessons
                .get(&format!("{}/check.json", lesson.id))
                .and_then(|b| serde_json::from_slice(&b).ok())
                .unwrap_or_else(|| json!({}));
            check["designs"][what].clone()
        };
        // A foreign file as it is (the checker inserts it as such), else the built design.
        let Some(rel) = ["file", "design", "sc"]
            .iter()
            .find_map(|k| entry[*k].as_str())
        else {
            return Ok(None);
        };
        let dir = lock(&self.copies).dir.join("lessons").join(&lesson.id);
        let dest = dir.join(rel);
        self.extract(&lesson.id, rel, &dest, true)?;
        Ok(Some(dest))
    }

    /// A design path the page gave back for a copy: only one this program handed out.
    fn copy_path(&self, path: &str) -> Result<PathBuf, Reply> {
        let p = PathBuf::from(path);
        let ours = [lock(&self.copies).dir.clone(), self.data.join("starts")];
        let inside = p
            .components()
            .all(|c| !matches!(c, std::path::Component::ParentDir))
            && ours.iter().any(|d| p.starts_with(d));
        if !inside || !p.is_file() {
            return Err(Reply::error(403, "not a design this program handed out"));
        }
        Ok(p)
    }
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
                    "read_only": commands::READ_ONLY,
                    "copy": lock(&self.copies).cli.is_some(),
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
                if !commands::allowed(command) {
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
                let lesson = self.lesson(&body)?;
                let variant = body.get("variant").and_then(Value::as_str);
                self.start_design(&lesson, variant, body.get("reset") == Some(&json!(true)))?
            }
            ("POST", "actions/open-sample") => {
                let body = body_json(req.body)?;
                let Some(index) = body.get("index").and_then(Value::as_u64) else {
                    return Err(Reply::error(400, "send {\"index\": n}"));
                };
                match lock(&self.backend).control("ui.home", json!({ "sample": index })) {
                    Ok(v) => Reply::json(200, &json!({ "opened": true, "result": v })),
                    Err(e) => backend_error(e),
                }
            }
            ("POST", "actions/open-asset") => {
                let body = body_json(req.body)?;
                let lesson = self.lesson(&body)?;
                let asset = body.get("asset").and_then(Value::as_str).unwrap_or("");
                let listed = lesson.json["assets"]
                    .as_array()
                    .is_some_and(|a| a.iter().any(|x| x.as_str() == Some(asset)));
                if !listed {
                    return Err(Reply::error(404, "the lesson hands out no such file"));
                }
                let dest = self.lesson_files(&lesson.id).join(asset);
                self.extract(&lesson.id, asset, &dest, true)?;
                // A design, or a file SolidCraft opens as one, opens in a tab of its own.
                let opens = Path::new(asset)
                    .extension()
                    .and_then(|e| e.to_str())
                    .is_some_and(|e| {
                        ["sc", "solidcraft", "step", "stp", "stl", "3mf", "obj"]
                            .contains(&e.to_ascii_lowercase().as_str())
                    });
                let mut reply = json!({ "path": dest });
                if opens {
                    let r = lock(&self.backend)
                        .execute("doc.open", json!({ "path": dest, "new_tab": true }));
                    reply["opened"] = json!(r.is_ok());
                    if let Err(e) = r {
                        reply["error"] = json!(e.to_string());
                    }
                }
                Reply::json(200, &reply)
            }
            ("POST", "copy/open") => {
                let body = body_json(req.body)?;
                let file = match body.get("design") {
                    // Another design: the lesson's (reference, start, …) or one put on disk.
                    Some(Value::String(path)) => self.copy_path(path)?,
                    // The learner's design, as it is now.
                    _ => {
                        let doc = lock(&self.backend)
                            .control("document.export", json!({}))
                            .map_err(backend_error)?;
                        let text = doc.get("text").and_then(Value::as_str).unwrap_or("");
                        let path = lock(&self.copies)
                            .file("json")
                            .map_err(|e| Reply::error(500, &e.to_string()))?;
                        std::fs::write(&path, text)
                            .map_err(|e| Reply::error(500, &e.to_string()))?;
                        path
                    }
                };
                let mut copies = lock(&self.copies);
                let lessons_dir = self.data.join("lessons");
                match copies.open(&file, &[lessons_dir.as_path()]) {
                    Ok(id) => Reply::json(200, &json!({ "id": id })),
                    Err(e) => backend_error(e),
                }
            }
            ("POST", "copy/exec") => {
                let body = body_json(req.body)?;
                let id = body.get("id").and_then(Value::as_u64).unwrap_or(0);
                let command = body.get("command").and_then(Value::as_str).unwrap_or("");
                let params = body
                    .get("params")
                    .cloned()
                    .filter(Value::is_object)
                    .unwrap_or_else(|| json!({}));
                match lock(&self.copies).execute(id, command, params) {
                    None => Reply::error(404, "no such copy"),
                    Some(Ok(result)) => Reply::json(200, &json!({ "ok": true, "result": result })),
                    Some(Err(BackendError::Refused(e))) => {
                        Reply::json(200, &json!({ "ok": false, "error": e }))
                    }
                    Some(Err(e)) => backend_error(e),
                }
            }
            ("POST", "copy/close") => {
                let body = body_json(req.body)?;
                let id = body.get("id").and_then(Value::as_u64).unwrap_or(0);
                Reply::json(200, &json!({ "closed": lock(&self.copies).close(id) }))
            }
            ("POST", "copy/design") => {
                let body = body_json(req.body)?;
                let lesson = self.lesson(&body)?;
                let what = body
                    .get("what")
                    .and_then(Value::as_str)
                    .unwrap_or("reference");
                let variant = body.get("variant").and_then(Value::as_str);
                match self.design_for_copy(&lesson, what, variant)? {
                    Some(path) => Reply::json(200, &json!({ "path": path })),
                    None => Reply::json(200, &json!({ "path": null })),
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
    use craftlab_core::content::LessonsFrom;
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
            } else if command == "doc.open" {
                Ok(json!({}))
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
        fn control(&mut self, method: &str, params: Value) -> BResult<Value> {
            let shown = match params.get("text").and_then(Value::as_str) {
                Some("") => "an empty text".to_string(),
                Some(_) => "a design".to_string(),
                None => params.to_string(),
            };
            lock(&self.log).push(format!("{method} {shown}"));
            Ok(json!({ "text": r#"{"features":[{"id":1}]}"# }))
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
            content: Content::new(
                None,
                LessonsFrom::Dir(Path::new(env!("CARGO_MANIFEST_DIR")).join("../../tests/content")),
            ),
            backend: Mutex::new(Box::new(Fake {
                log: Arc::clone(&log),
            })),
            progress: Mutex::new(Progress::new(&dir)),
            copies: Mutex::new(Copies::new(None, dir.join("copies"))),
            data: dir.clone(),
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
            r#"{"lesson":"m0.first-look"}"#,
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
        let p = r#"{"lessons":{"m0.first-look":{"status":"done"}}}"#;
        assert_eq!(call(&api, "PUT", "/api/progress", p).0, 200);
        assert_eq!(
            call(&api, "GET", "/api/progress", "").1["lessons"]["m0.first-look"]["status"],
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
                "start First look",
                r#"assistant.send {"prompt":"hi"}"#,
                r#"assistant.read {"limit":100,"since":7}"#,
                "execute inspect.parameter_variants",
            ]
        );
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn starts_assets_and_copies() {
        let (api, log, _, dir) = api();
        let (s, v) = call(&api, "GET", "/api/platform", "");
        assert_eq!(s, 200);
        assert!(v["read_only"]
            .as_array()
            .is_some_and(|a| a.iter().any(|c| c == "inspect.holes")));
        assert_eq!(v["copy"], false);

        // A built design: a new tab, then the design put into it.
        let (s, v) = call(
            &api,
            "POST",
            "/api/actions/start-design",
            r#"{"lesson":"m3.l-bracket","variant":"reviewer"}"#,
        );
        assert_eq!((s, v["kind"].as_str()), (200, Some("design")), "{v}");
        // A sample: opened from the start page, and kept for the checks that compare with it.
        let (s, v) = call(
            &api,
            "POST",
            "/api/actions/start-design",
            r#"{"lesson":"m0.change-and-rewind"}"#,
        );
        assert_eq!((s, v["snapshot"].as_bool()), (200, Some(true)), "{v}");
        let (s, v) = call(
            &api,
            "POST",
            "/api/copy/design",
            r#"{"lesson":"m0.change-and-rewind","what":"start"}"#,
        );
        let snap = v["path"].as_str().unwrap_or("").to_string();
        assert_eq!(s, 200);
        assert!(snap.ends_with("by-hand.json"), "{v}");
        // A folder: put on disk, and its design opened from there.
        let (s, v) = call(
            &api,
            "POST",
            "/api/actions/start-design",
            r#"{"lesson":"m4.linked-parts"}"#,
        );
        assert_eq!((s, v["kind"].as_str()), (200, Some("folder")), "{v}");
        let folder = dir.join("lessons/m4.linked-parts/start");
        assert!(folder.join("mount.sc").is_file());
        assert!(folder.join("parts/clip.sc").is_file());
        // A file the lesson hands out.
        let (s, v) = call(
            &api,
            "POST",
            "/api/actions/open-asset",
            r#"{"lesson":"m1.dxf-trace","asset":"bracket.dxf"}"#,
        );
        assert_eq!(s, 200, "{v}");
        assert!(dir.join("lessons/m1.dxf-trace/bracket.dxf").is_file());
        let (s, _) = call(
            &api,
            "POST",
            "/api/actions/open-asset",
            r#"{"lesson":"m1.dxf-trace","asset":"reference.json"}"#,
        );
        assert_eq!(s, 404);
        let (s, _) = call(&api, "POST", "/api/actions/open-sample", r#"{"index":2}"#);
        assert_eq!(s, 200);

        // The reference a check compares with, put where a copy can read it.
        let (s, v) = call(
            &api,
            "POST",
            "/api/copy/design",
            r#"{"lesson":"m1.slotted-plate","what":"reference"}"#,
        );
        assert_eq!(s, 200);
        let reference = v["path"].as_str().unwrap_or("").to_string();
        assert!(std::path::Path::new(&reference).is_file(), "{v}");
        // Without solidcraft-cli there are no copies, and that is "can't check", not a failure.
        let body = json!({ "design": reference }).to_string();
        assert_eq!(call(&api, "POST", "/api/copy/open", &body).0, 502);
        let body = json!({ "design": "/etc/passwd" }).to_string();
        assert_eq!(call(&api, "POST", "/api/copy/open", &body).0, 403);
        let body = json!({ "design": format!("{}/../../x", dir.display()) }).to_string();
        assert_eq!(call(&api, "POST", "/api/copy/open", &body).0, 403);
        assert_eq!(
            call(
                &api,
                "POST",
                "/api/copy/exec",
                r#"{"id":9,"command":"solid.box"}"#
            )
            .0,
            404
        );
        assert_eq!(
            *lock(&log),
            [
                "start An L-bracket with a gusset",
                "document.import a design",
                "start Change a parameter, rewind the History",
                r#"ui.home {"sample":0}"#,
                "document.export {}",
                "execute doc.open",
                r#"ui.home {"sample":2}"#,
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
            path: "/lessons/m0.first-look/lesson.json",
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
