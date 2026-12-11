//! The learner's progress, in a file in their data folder: `progress.json`, as the page sends
//! it (`{lessons: {<id>: {...}}}`). The web shell keeps the same object in the browser.
//!
//! A file that is there but can't be used is never written over: one that doesn't parse is
//! moved aside first (`progress.json.broken-<time>`), and one that can't be read at all makes
//! loading and saving fail until it can.

use std::path::{Path, PathBuf};

use serde_json::{json, Value};

pub const MAX_BYTES: usize = 1 << 20;

pub struct Progress {
    path: PathBuf,
}

#[derive(Debug)]
pub enum SaveError {
    /// What the page sent isn't a progress record.
    Invalid(String),
    /// The file couldn't be read or written.
    Io(String),
}

impl Progress {
    pub fn new(dir: &Path) -> Self {
        Progress {
            path: dir.join("progress.json"),
        }
    }

    #[cfg(test)]
    pub fn path(&self) -> &Path {
        &self.path
    }

    /// What was saved; an empty record when there is no file yet.
    pub fn load(&self) -> Result<Value, String> {
        let bytes = match std::fs::read(&self.path) {
            Ok(b) => b,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(empty()),
            Err(e) => return Err(format!("can't read {}: {e}", self.path.display())),
        };
        match serde_json::from_slice::<Value>(&bytes) {
            Ok(v) if valid(&v) => Ok(v),
            _ => {
                let secs = std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .map(|d| d.as_secs())
                    .unwrap_or(0);
                let aside = self.path.with_extension(format!("json.broken-{secs}"));
                std::fs::rename(&self.path, &aside).map_err(|e| {
                    format!(
                        "{} is damaged and can't be moved aside: {e}",
                        self.path.display()
                    )
                })?;
                eprintln!(
                    "craftlab: {} was damaged; kept it as {} and started afresh",
                    self.path.display(),
                    aside.display()
                );
                Ok(empty())
            }
        }
    }

    /// Replaces the record. Written to a temporary file first, so a crash never leaves half a
    /// file; refused while the current file can't be read.
    pub fn save(&self, value: &Value) -> Result<(), SaveError> {
        if !valid(value) {
            return Err(SaveError::Invalid(
                "progress must be an object with a `lessons` object".to_string(),
            ));
        }
        let text =
            serde_json::to_string_pretty(value).map_err(|e| SaveError::Invalid(e.to_string()))?;
        if text.len() > MAX_BYTES {
            return Err(SaveError::Invalid("progress is too large".to_string()));
        }
        self.load().map_err(SaveError::Io)?;
        if let Some(dir) = self.path.parent() {
            std::fs::create_dir_all(dir)
                .map_err(|e| SaveError::Io(format!("can't create {}: {e}", dir.display())))?;
        }
        let tmp = self.path.with_extension("json.tmp");
        std::fs::write(&tmp, text)
            .map_err(|e| SaveError::Io(format!("can't write {}: {e}", tmp.display())))?;
        std::fs::rename(&tmp, &self.path)
            .map_err(|e| SaveError::Io(format!("can't replace {}: {e}", self.path.display())))
    }
}

fn empty() -> Value {
    json!({ "lessons": {} })
}

fn valid(v: &Value) -> bool {
    v.get("lessons").is_some_and(Value::is_object)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trip_and_validation() {
        let dir = std::env::temp_dir().join(format!("craftlab-progress-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let p = Progress::new(&dir.join("nested"));
        assert_eq!(p.load().ok(), Some(empty()));
        let v = json!({ "lessons": { "m0-orientation": { "status": "done" } } });
        assert!(p.save(&v).is_ok());
        assert_eq!(p.load().ok(), Some(v.clone()));
        assert!(matches!(
            p.save(&json!({ "lessons": [] })),
            Err(SaveError::Invalid(_))
        ));
        assert!(p.save(&json!([])).is_err());
        assert_eq!(p.load().ok(), Some(v));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_damaged_file_is_kept_not_overwritten() {
        let dir = std::env::temp_dir().join(format!("craftlab-damaged-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let _ = std::fs::create_dir_all(&dir);
        let p = Progress::new(&dir);
        let _ = std::fs::write(p.path(), "{broken");
        assert_eq!(p.load().ok(), Some(empty()));
        let aside: Vec<String> = std::fs::read_dir(&dir)
            .map(|rd| {
                rd.filter_map(Result::ok)
                    .map(|e| e.file_name().to_string_lossy().into_owned())
                    .collect()
            })
            .unwrap_or_default();
        assert!(
            aside.iter().any(|n| n.starts_with("progress.json.broken-")),
            "{aside:?}"
        );
        let kept = aside
            .iter()
            .find(|n| n.starts_with("progress.json.broken-"))
            .map(|n| std::fs::read_to_string(dir.join(n)).unwrap_or_default());
        assert_eq!(kept.as_deref(), Some("{broken"));

        // A file that can't be read at all (here: a folder in its place) stops saving.
        let _ = std::fs::create_dir_all(p.path());
        assert!(p.load().is_err());
        assert!(matches!(
            p.save(&json!({ "lessons": {} })),
            Err(SaveError::Io(_))
        ));
        let _ = std::fs::remove_dir_all(&dir);
    }
}
