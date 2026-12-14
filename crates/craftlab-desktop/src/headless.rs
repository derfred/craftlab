//! Scratch copies of a design for the checker: `solidcraft-cli mcp --headless --in <design>`,
//! one process per copy, spoken to over stdio (MCP's JSON-RPC, one message per line).
//!
//! The checker changes a copy (rebuilds it at other parameter values, inserts the reference into
//! it to compare), never the learner's design: the copy is the design as `document.export` gave
//! it, written to a file of its own, and nothing of it goes back to the desktop app.

use std::collections::BTreeMap;
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::time::Duration;

use serde_json::{json, Value};

use crate::backend::{BackendError, Result};

/// The most copies open at once; opening another closes the oldest. The checker closes each
/// copy when it is done with it, so more than one or two means a page went away mid-check.
const MAX_OPEN: usize = 4;

/// How long one reply from solidcraft-cli may take (a rebuild of a big design takes seconds).
/// Past it the copy is given up: a check must never hang the page, or CI (it did, for 6 h).
pub const REPLY_TIMEOUT: Duration = Duration::from_secs(60);

/// One headless session on one design file.
pub struct Headless {
    child: Child,
    stdin: ChildStdin,
    /// stdout's lines, read on a thread of their own so a silent CLI can be timed out.
    lines: Receiver<std::io::Result<String>>,
    next_id: u64,
    timeout: Duration,
}

impl Headless {
    pub fn start(cli: &Path, design: &Path, allow: &[&Path]) -> Result<Self> {
        Self::start_with(cli, design, allow, REPLY_TIMEOUT)
    }

    pub fn start_with(
        cli: &Path,
        design: &Path,
        allow: &[&Path],
        timeout: Duration,
    ) -> Result<Self> {
        let mut cmd = Command::new(cli);
        cmd.arg("mcp").arg("--headless");
        for dir in allow {
            cmd.arg("--allow-path").arg(dir);
        }
        cmd.arg("--in").arg(design);
        cmd.stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null());
        hide_console(&mut cmd);
        let mut child = cmd.spawn().map_err(|e| {
            BackendError::Unreachable(format!("can't start {}: {e}", cli.display()))
        })?;
        let (Some(stdin), Some(stdout)) = (child.stdin.take(), child.stdout.take()) else {
            let _ = child.kill();
            return Err(BackendError::Unreachable(
                "solidcraft-cli has no pipes".into(),
            ));
        };
        let (tx, lines) = mpsc::channel();
        std::thread::spawn(move || {
            for line in BufReader::new(stdout).lines() {
                if tx.send(line).is_err() {
                    break;
                }
            }
        });
        let mut h = Headless {
            child,
            stdin,
            lines,
            next_id: 1,
            timeout,
        };
        h.rpc(
            "initialize",
            json!({
                "protocolVersion": "2025-06-18",
                "capabilities": {},
                "clientInfo": { "name": "craftlab", "version": craftlab_core::VERSION },
            }),
        )?;
        h.send(&json!({ "jsonrpc": "2.0", "method": "notifications/initialized" }))?;
        Ok(h)
    }

    fn send(&mut self, msg: &Value) -> Result<()> {
        let mut line = msg.to_string();
        line.push('\n');
        self.stdin
            .write_all(line.as_bytes())
            .and_then(|()| self.stdin.flush())
            .map_err(|e| BackendError::Unreachable(format!("solidcraft-cli went away: {e}")))
    }

    fn rpc(&mut self, method: &str, params: Value) -> Result<Value> {
        let id = self.next_id;
        self.next_id += 1;
        self.send(&json!({ "jsonrpc": "2.0", "id": id, "method": method, "params": params }))?;
        let deadline = std::time::Instant::now() + self.timeout;
        loop {
            let left = deadline.saturating_duration_since(std::time::Instant::now());
            let line = match self.lines.recv_timeout(left) {
                Ok(Ok(line)) => line,
                Ok(Err(e)) => {
                    return Err(BackendError::Unreachable(format!("solidcraft-cli: {e}")))
                }
                Err(RecvTimeoutError::Disconnected) => {
                    return Err(BackendError::Unreachable("solidcraft-cli exited".into()))
                }
                Err(RecvTimeoutError::Timeout) => {
                    let _ = self.child.kill();
                    return Err(BackendError::Unreachable(format!(
                        "solidcraft-cli didn't answer {method} within {}s",
                        self.timeout.as_secs()
                    )));
                }
            };
            let Ok(msg) = serde_json::from_str::<Value>(&line) else {
                continue;
            };
            if msg.get("id").and_then(Value::as_u64) != Some(id) {
                continue; // a notification, or a log line
            }
            if let Some(e) = msg.get("error") {
                let text = e.get("message").and_then(Value::as_str).unwrap_or("error");
                return Err(BackendError::Refused(text.to_string()));
            }
            return Ok(msg.get("result").cloned().unwrap_or(Value::Null));
        }
    }

    /// Runs one engine command on the copy: its result, or the engine's refusal.
    pub fn execute(&mut self, command: &str, params: Value) -> Result<Value> {
        let res = self.rpc(
            "tools/call",
            json!({ "name": "call_command", "arguments": { "id": command, "params": params } }),
        )?;
        let text: String = res
            .get("content")
            .and_then(Value::as_array)
            .map(|items| {
                items
                    .iter()
                    .filter(|c| c.get("type").and_then(Value::as_str) == Some("text"))
                    .filter_map(|c| c.get("text").and_then(Value::as_str))
                    .collect::<Vec<_>>()
                    .join("\n")
            })
            .unwrap_or_default();
        if res.get("isError").and_then(Value::as_bool) == Some(true) {
            return Err(BackendError::Refused(if text.is_empty() {
                "command failed".into()
            } else {
                text
            }));
        }
        Ok(serde_json::from_str(&text).unwrap_or(Value::String(text)))
    }
}

impl Drop for Headless {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

#[cfg(windows)]
fn hide_console(cmd: &mut Command) {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    cmd.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(not(windows))]
fn hide_console(_cmd: &mut Command) {}

/// The open copies, and where their files go.
pub struct Copies {
    /// `solidcraft-cli`, if it was found: without it there are no copies, and the checks that
    /// need one say so.
    pub cli: Option<PathBuf>,
    /// A folder of this process's own for the copies' files, removed at exit.
    pub dir: PathBuf,
    next: u64,
    open: BTreeMap<u64, Headless>,
}

impl Copies {
    pub fn new(cli: Option<PathBuf>, dir: PathBuf) -> Self {
        Copies {
            cli,
            dir,
            next: 1,
            open: BTreeMap::new(),
        }
    }

    /// A file of our own for a copy's design.
    pub fn file(&mut self, ext: &str) -> std::io::Result<PathBuf> {
        std::fs::create_dir_all(&self.dir)?;
        self.next += 1;
        Ok(self.dir.join(format!("design-{}.{ext}", self.next)))
    }

    /// Starts a copy on `design`; returns its id.
    pub fn open(&mut self, design: &Path, allow: &[&Path]) -> Result<u64> {
        let Some(cli) = self.cli.clone() else {
            return Err(BackendError::Unreachable(
                "no solidcraft-cli: install it (pip install solidcraft) or set SOLIDCRAFT_CLI"
                    .into(),
            ));
        };
        let mut dirs = vec![self.dir.as_path()];
        dirs.extend_from_slice(allow);
        let h = Headless::start(&cli, design, &dirs)?;
        while self.open.len() >= MAX_OPEN {
            self.open.pop_first();
        }
        self.next += 1;
        let id = self.next;
        self.open.insert(id, h);
        Ok(id)
    }

    pub fn execute(&mut self, id: u64, command: &str, params: Value) -> Option<Result<Value>> {
        let h = self.open.get_mut(&id)?;
        let r = h.execute(command, params);
        if matches!(r, Err(BackendError::Unreachable(_))) {
            self.open.remove(&id);
        }
        Some(r)
    }

    pub fn close(&mut self, id: u64) -> bool {
        self.open.remove(&id).is_some()
    }
}

impl Drop for Copies {
    fn drop(&mut self) {
        self.open.clear();
        let _ = std::fs::remove_dir_all(&self.dir);
    }
}

/// `solidcraft-cli`: `$SOLIDCRAFT_CLI`, else the first on `PATH`.
pub fn find_cli() -> Option<PathBuf> {
    if let Some(p) = std::env::var_os("SOLIDCRAFT_CLI").filter(|p| !p.is_empty()) {
        return Some(PathBuf::from(p));
    }
    let name = if cfg!(windows) {
        "solidcraft-cli.exe"
    } else {
        "solidcraft-cli"
    };
    std::env::split_paths(&std::env::var_os("PATH")?)
        .map(|d| d.join(name))
        .find(|p| p.is_file())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A CLI that starts and never answers: the copy fails in time instead of hanging.
    #[cfg(unix)]
    #[test]
    fn a_silent_cli_times_out() {
        let dir = std::env::temp_dir().join(format!("craftlab-silent-{}", std::process::id()));
        let _ = std::fs::create_dir_all(&dir);
        let cli = dir.join("silent-cli");
        let _ = std::fs::write(&cli, "#!/bin/sh\nexec sleep 30\n");
        {
            use std::os::unix::fs::PermissionsExt;
            let _ = std::fs::set_permissions(&cli, std::fs::Permissions::from_mode(0o755));
        }
        let started = std::time::Instant::now();
        let r = Headless::start_with(&cli, &dir.join("d.json"), &[], Duration::from_millis(300));
        assert!(matches!(r, Err(BackendError::Unreachable(_))));
        assert!(started.elapsed() < Duration::from_secs(10));
        let _ = std::fs::remove_dir_all(&dir);
    }

    /// Against the real CLI when there is one (CI installs it); skipped otherwise.
    #[test]
    fn a_copy_runs_commands_and_refuses_bad_ones() {
        let Some(cli) = find_cli() else {
            eprintln!("no solidcraft-cli: skipped");
            return;
        };
        let dir = std::env::temp_dir().join(format!("craftlab-headless-{}", std::process::id()));
        let mut copies = Copies::new(Some(cli), dir.clone());
        let file = copies.file("json");
        assert!(file.is_ok(), "{file:?}");
        let file = file.unwrap_or_default();
        // An empty design, as document.export would give one.
        let _ = std::fs::write(
            &file,
            r#"{"format":"solidcraft/84","name":"t","units":"mm","params":[],"features":[]}"#,
        );
        let id = copies.open(&file, &[]);
        assert!(
            id.is_ok(),
            "{:?}",
            id.as_ref().err().map(ToString::to_string)
        );
        let id = id.unwrap_or(0);
        let made = copies.execute(
            id,
            "solid.box",
            json!({ "length": 30, "width": 20, "height": 10 }),
        );
        assert!(matches!(made, Some(Ok(_))), "{made:?}");
        let m = match copies.execute(id, "inspect.measure", json!({})) {
            Some(Ok(m)) => m,
            other => json!({ "unexpected": format!("{other:?}") }),
        };
        let v = m["total"]["volume_mm3"].as_f64().unwrap_or(0.0);
        assert!((v - 6000.0).abs() < 1e-6, "{m}");
        assert!(matches!(
            copies.execute(id, "no.such_command", json!({})),
            Some(Err(BackendError::Refused(_)))
        ));
        assert!(copies.close(id));
        assert!(copies.execute(id, "inspect.measure", json!({})).is_none());
        drop(copies);
        assert!(!dir.exists());
    }
}
