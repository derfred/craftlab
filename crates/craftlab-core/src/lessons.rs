//! The lesson catalog: every `lessons/<id>/lesson.json`.
//!
//! The shell knows only what it needs to list a lesson and load it. Everything a lesson shows
//! (its instructions, hints, demo, check) is the lesson's own business: its `entry` module
//! renders it. Folders whose names start with `_` or `.` hold shared files, not lessons.
//! The format is a first cut, to be grown with the lessons themselves (docs/shell.md).

use serde::{Deserialize, Serialize};

use crate::content::{safe, Source};

/// What the shell reads from `lesson.json`. Other fields are left to the lesson.
#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
pub struct Lesson {
    pub id: String,
    pub title: String,
    /// The curriculum module, such as `M0` or `A1`.
    pub module: String,
    /// `L1` to `L4`.
    #[serde(default)]
    pub level: Option<String>,
    /// `core` or `ai`.
    #[serde(default = "default_track")]
    pub track: String,
    /// Sort key within the catalog; lessons without one come after, by id.
    #[serde(default)]
    pub order: Option<u32>,
    #[serde(default)]
    pub summary: Option<String>,
    /// The module that renders the lesson, relative to its folder.
    #[serde(default = "default_entry")]
    pub entry: String,
    /// A design to start from (as `document.export` writes it), relative to the lesson's
    /// folder. The web shell loads it into the app the first time the lesson is opened.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub start: Option<String>,
    /// What the lesson can't run without: `assistant` (the desktop app's Assistant) or
    /// `desktop`. The web shell lists such lessons but doesn't open them.
    #[serde(default)]
    pub needs: Vec<String>,
}

fn default_track() -> String {
    "core".to_string()
}

fn default_entry() -> String {
    "lesson.js".to_string()
}

#[derive(Debug, Default, Serialize)]
pub struct Catalog {
    pub lessons: Vec<Lesson>,
    /// Lessons that couldn't be read, and why: shown to authors, never fatal.
    pub problems: Vec<String>,
}

pub fn catalog(source: &Source) -> Catalog {
    let mut out = Catalog::default();
    for dir in source.top_dirs() {
        if dir.starts_with('_') || dir.starts_with('.') {
            continue;
        }
        let Some(bytes) = source.get(&format!("{dir}/lesson.json")) else {
            out.problems.push(format!("{dir}: no lesson.json"));
            continue;
        };
        match serde_json::from_slice::<Lesson>(&bytes) {
            Ok(lesson) if lesson.id != dir => out.problems.push(format!(
                "{dir}: its id is {:?}, not the folder's name",
                lesson.id
            )),
            Ok(lesson) if safe(&lesson.entry).is_none() => out.problems.push(format!(
                "{dir}: entry {:?} isn't a path inside the lesson",
                lesson.entry
            )),
            Ok(Lesson {
                start: Some(ref start),
                ..
            }) if safe(start).is_none() => out.problems.push(format!(
                "{dir}: start {start:?} isn't a path inside the lesson"
            )),
            Ok(lesson) => out.lessons.push(lesson),
            Err(e) => out.problems.push(format!("{dir}/lesson.json: {e}")),
        }
    }
    out.lessons.sort_by(|a, b| {
        (a.order.is_none(), a.order, &a.id).cmp(&(b.order.is_none(), b.order, &b.id))
    });
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::content::Content;

    #[test]
    fn built_in_lessons_load_cleanly() {
        let c = catalog(&Content::embedded().lessons);
        assert!(c.problems.is_empty(), "{:?}", c.problems);
        assert!(!c.lessons.is_empty());
        for l in &c.lessons {
            assert!(
                Content::embedded()
                    .lessons
                    .get(&format!("{}/{}", l.id, l.entry))
                    .is_some(),
                "{} has no {}",
                l.id,
                l.entry
            );
        }
    }

    #[test]
    fn reports_bad_lessons() {
        let dir = std::env::temp_dir().join(format!("craftlab-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        for (name, json) in [
            (
                "b-good",
                r#"{"id":"b-good","title":"B","module":"M1","order":2}"#,
            ),
            (
                "a-good",
                r#"{"id":"a-good","title":"A","module":"M0","order":1}"#,
            ),
            ("wrong-id", r#"{"id":"other","title":"X","module":"M0"}"#),
            (
                "escape",
                r#"{"id":"escape","title":"X","module":"M0","entry":"../x.js"}"#,
            ),
            (
                "escape-start",
                r#"{"id":"escape-start","title":"X","module":"M0","start":"/etc/passwd"}"#,
            ),
            (
                "c-start",
                r#"{"id":"c-start","title":"C","module":"M1","order":3,"start":"start.json"}"#,
            ),
            ("broken", "{"),
            ("_shared", "{"),
        ] {
            let d = dir.join(name);
            std::fs::create_dir_all(&d).unwrap_or_default();
            std::fs::write(d.join("lesson.json"), json).unwrap_or_default();
        }
        let c = catalog(&Source::Disk(dir.clone()));
        let ids: Vec<&str> = c.lessons.iter().map(|l| l.id.as_str()).collect();
        assert_eq!(ids, ["a-good", "b-good", "c-start"]);
        assert_eq!(c.lessons[2].start.as_deref(), Some("start.json"));
        assert_eq!(c.problems.len(), 4, "{:?}", c.problems);
        let _ = std::fs::remove_dir_all(&dir);
    }
}
