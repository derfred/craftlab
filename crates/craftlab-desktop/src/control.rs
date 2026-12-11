//! The desktop backend: SolidCraft's control channel (docs/control-protocol.md upstream).
//!
//! The app listens on 127.0.0.1 (default port 27878, written to `control/current.port`) and
//! writes a per-launch token to `control/<port>.token` in the user's data folder. Requests are
//! one JSON line each, `{"id", "method", "params"}`, the first on a connection carrying
//! `"token"`; replies are `{"id", "ok", "result"|"error"}`. Lines without an `id` are events.

use std::io::{BufRead, BufReader, Write};
use std::net::{SocketAddr, TcpStream};
use std::path::PathBuf;
use std::time::Duration;

use serde_json::{json, Value};

use crate::backend::{Backend, BackendError, Result};

struct Conn {
    reader: BufReader<TcpStream>,
    writer: TcpStream,
    token: String,
    authed: bool,
}

pub struct Desktop {
    fixed_port: Option<u16>,
    conn: Option<Conn>,
    next_id: u64,
}

/// The folder the app keeps its port and token files in.
fn control_dir() -> std::result::Result<PathBuf, String> {
    if let Ok(dir) = std::env::var("SOLIDCRAFT_CONTROL_DIR") {
        return Ok(PathBuf::from(dir));
    }
    let home = || {
        std::env::var("HOME")
            .map(PathBuf::from)
            .map_err(|_| "HOME is not set".to_string())
    };
    if cfg!(target_os = "windows") {
        let local =
            std::env::var("LOCALAPPDATA").map_err(|_| "LOCALAPPDATA is not set".to_string())?;
        Ok(PathBuf::from(local).join("SolidCraft").join("control"))
    } else if cfg!(target_os = "macos") {
        Ok(home()?.join("Library/Application Support/SolidCraft/control"))
    } else {
        let data = match std::env::var("XDG_DATA_HOME") {
            Ok(d) if !d.is_empty() => PathBuf::from(d),
            _ => home()?.join(".local/share"),
        };
        Ok(data.join("solidcraft").join("control"))
    }
}

impl Desktop {
    pub fn new(fixed_port: Option<u16>) -> Self {
        Desktop {
            fixed_port,
            conn: None,
            next_id: 1,
        }
    }

    fn connect(&self) -> std::result::Result<Conn, String> {
        let dir = control_dir()?;
        let port = match self.fixed_port {
            Some(p) => p,
            None => std::fs::read_to_string(dir.join("current.port"))
                .map_err(|_| "SolidCraft isn't running, or its control channel is off (Preferences › Assistant › Agents through MCP)".to_string())?
                .trim()
                .parse()
                .map_err(|_| "SolidCraft's port file is unreadable".to_string())?,
        };
        let token = match std::env::var("SOLIDCRAFT_CONTROL_TOKEN") {
            Ok(t) if !t.is_empty() => t,
            _ => std::fs::read_to_string(dir.join(format!("{port}.token")))
                .map_err(|_| format!("no token file for port {port} in {}", dir.display()))?
                .trim()
                .to_string(),
        };
        let addr = SocketAddr::from(([127, 0, 0, 1], port));
        let stream = TcpStream::connect_timeout(&addr, Duration::from_secs(2))
            .map_err(|e| format!("can't reach SolidCraft on port {port}: {e}"))?;
        // assistant.wait may take up to two minutes; nothing else comes close.
        let _ = stream.set_read_timeout(Some(Duration::from_secs(150)));
        let reader = BufReader::new(stream.try_clone().map_err(|e| e.to_string())?);
        Ok(Conn {
            reader,
            writer: stream,
            token,
            authed: false,
        })
    }

    /// One request. `retry`: whether it may be sent again on a fresh connection when the old
    /// one turns out to be dead (never for requests that must not run twice, like assistant.send).
    pub fn request(&mut self, method: &str, params: Value, retry: bool) -> Result<Value> {
        let attempts = if retry { 2 } else { 1 };
        let mut last = String::new();
        for _ in 0..attempts {
            if self.conn.is_none() {
                self.conn = Some(self.connect().map_err(BackendError::Unreachable)?);
            }
            let id = self.next_id;
            self.next_id += 1;
            let Some(conn) = self.conn.as_mut() else {
                continue;
            };
            match exchange(conn, id, method, &params) {
                Ok(reply) => {
                    if reply.get("ok").and_then(Value::as_bool) == Some(true) {
                        conn.authed = true;
                        return Ok(reply.get("result").cloned().unwrap_or(Value::Null));
                    }
                    let error = reply
                        .get("error")
                        .and_then(Value::as_str)
                        .unwrap_or("request failed")
                        .to_string();
                    if error.starts_with("unauthorized") {
                        // The app closes the connection; a restarted app has a new token.
                        self.conn = None;
                    } else {
                        conn.authed = true;
                    }
                    return Err(BackendError::Refused(error));
                }
                Err(e) => {
                    self.conn = None;
                    last = e;
                }
            }
        }
        Err(BackendError::Unreachable(format!(
            "lost the connection to SolidCraft: {last}"
        )))
    }
}

fn exchange(
    conn: &mut Conn,
    id: u64,
    method: &str,
    params: &Value,
) -> std::result::Result<Value, String> {
    let mut req = json!({ "id": id, "method": method, "params": params });
    if !conn.authed {
        req["token"] = Value::String(conn.token.clone());
    }
    let mut line = req.to_string();
    line.push('\n');
    conn.writer
        .write_all(line.as_bytes())
        .map_err(|e| e.to_string())?;
    conn.writer.flush().map_err(|e| e.to_string())?;
    loop {
        let mut buf = String::new();
        let n = conn.reader.read_line(&mut buf).map_err(|e| e.to_string())?;
        if n == 0 {
            return Err("connection closed".to_string());
        }
        let Ok(reply) = serde_json::from_str::<Value>(&buf) else {
            continue;
        };
        if reply.get("id").and_then(Value::as_u64) == Some(id) {
            return Ok(reply);
        }
        // An event line, or a reply to something else: not ours.
    }
}

impl Backend for Desktop {
    fn execute(&mut self, command: &str, params: Value) -> Result<Value> {
        self.request(
            "engine.execute",
            json!({ "command": command, "params": params }),
            true,
        )
    }

    fn revision(&mut self) -> Result<Value> {
        self.request("document.revision", json!({}), true)
    }

    fn assistant(&mut self, method: &str, params: Value) -> Result<Value> {
        // assistant.send must never be sent twice for one prompt.
        let retry = method != "assistant.send";
        self.request(method, params, retry)
    }

    fn control(&mut self, method: &str, params: Value) -> Result<Value> {
        // document.import replaces the active design: never twice for one request.
        let retry = method != "document.import" && method != "ui.home";
        self.request(method, params, retry)
    }

    fn start_design(&mut self, name: &str) -> Result<Value> {
        self.request(
            "engine.execute",
            json!({ "command": "file.new", "params": { "name": name, "new_tab": true } }),
            false,
        )
    }
}
