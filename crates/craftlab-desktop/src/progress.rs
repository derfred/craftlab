//! The learner's progress, in a file in their data folder: `progress.json`, as the page sends
//! it (`{lessons: {<id>: {...}}}`). The web shell keeps the same object in the browser.

use std::path::{Path, PathBuf};

use serde_json::{json, Value};

pub const MAX_BYTES: usize = 1 << 20;

pub struct Progress {
    path: PathBuf,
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

    /// What was saved, or an empty record when there is nothing (or nothing readable).
    pub fn load(&self) -> Value {
        std::fs::read(&self.path)
            .ok()
            .and_then(|b| serde_json::from_slice::<Value>(&b).ok())
            .filter(valid)
            .unwrap_or_else(|| json!({ "lessons": {} }))
    }

    /// Replaces the record. Written to a temporary file first, so a crash never leaves half a file.
    pub fn save(&self, value: &Value) -> Result<(), String> {
        if !valid(value) {
            return Err("progress must be an object with a `lessons` object".to_string());
        }
        let text = serde_json::to_string_pretty(value).map_err(|e| e.to_string())?;
        if text.len() > MAX_BYTES {
            return Err("progress is too large".to_string());
        }
        if let Some(dir) = self.path.parent() {
            std::fs::create_dir_all(dir)
                .map_err(|e| format!("can't create {}: {e}", dir.display()))?;
        }
        let tmp = self.path.with_extension("json.tmp");
        std::fs::write(&tmp, text).map_err(|e| format!("can't write {}: {e}", tmp.display()))?;
        std::fs::rename(&tmp, &self.path)
            .map_err(|e| format!("can't replace {}: {e}", self.path.display()))
    }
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
        assert_eq!(p.load(), json!({ "lessons": {} }));
        let v = json!({ "lessons": { "m0-orientation": { "status": "done" } } });
        assert!(p.save(&v).is_ok());
        assert_eq!(p.load(), v);
        assert!(p.save(&json!({ "lessons": [] })).is_err());
        assert!(p.save(&json!([])).is_err());
        assert_eq!(p.load(), v);
        let _ = std::fs::write(p.path(), "{broken");
        assert_eq!(p.load(), json!({ "lessons": {} }));
        let _ = std::fs::remove_dir_all(&dir);
    }
}
