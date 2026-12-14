//! The lesson catalog: the lessons a content bundle's `content.json` lists, each from its
//! `<id>/lesson.json` (docs/contract.md).
//!
//! The shell knows only what it needs to list a lesson and load it; what a lesson shows (its
//! page, hints, demo, check) is rendered by the engine's lesson page (`site/engine/`), or by the
//! lesson's own `entry` module if it brings one. No lesson id appears in the engine.

use serde::{Deserialize, Serialize};

use crate::content::{safe, Manifest, Source};

/// What the shell reads from `lesson.json`. Other fields are left to the lesson.
#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
pub struct Lesson {
    pub id: String,
    pub title: String,
    /// The curriculum module, such as `M0` or `A1`.
    pub module: String,
    /// The module's title, such as `Solid features`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub module_title: Option<String>,
    /// `L1` to `L4`.
    #[serde(default)]
    pub level: Option<String>,
    /// The curriculum track: `core`, `ai` or `capstones`.
    #[serde(default = "default_track")]
    pub track: String,
    /// Sort key within the catalog; lessons without one come after, by id.
    #[serde(default)]
    pub order: Option<u32>,
    #[serde(default)]
    pub summary: Option<String>,
    /// About how long it takes, for someone who knows another CAD tool.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub minutes: Option<u32>,
    /// A module of the lesson's own that renders it, relative to its folder; without one the
    /// engine's lesson page does.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub entry: Option<String>,
    /// The design the main variant starts from (as `document.export` writes it), relative to
    /// the lesson's folder. `lesson.json`'s `starts` says the same per variant, and covers the
    /// other kinds of start (a sample, a folder of files), which the page and the desktop shell
    /// read from there.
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

#[derive(Debug, Default, Serialize)]
pub struct Catalog {
    /// Which content this is: its version and SolidCraft release, and where it came from.
    pub content: Option<ContentInfo>,
    pub lessons: Vec<Lesson>,
    /// Lessons that couldn't be read, and why: shown to authors, never fatal.
    pub problems: Vec<String>,
}

#[derive(Debug, Serialize)]
pub struct ContentInfo {
    pub version: String,
    pub solidcraft: Option<String>,
    pub built: Option<String>,
    /// `url`, `folder`.
    pub from: &'static str,
}

pub fn catalog(source: &Source) -> Catalog {
    let mut out = Catalog::default();
    let manifest: Manifest = match source.manifest() {
        Ok(m) => m,
        Err(e) => {
            out.problems.push(e);
            return out;
        }
    };
    out.content = Some(ContentInfo {
        version: manifest.version.clone(),
        solidcraft: manifest.solidcraft.clone(),
        built: manifest.built.clone(),
        from: source.kind(),
    });
    for dir in &manifest.lessons {
        if safe(dir).map(|p| p.components().count()) != Some(1) || dir.starts_with(['_', '.']) {
            out.problems
                .push(format!("{dir:?} isn't a lesson folder name"));
            continue;
        }
        let Some(bytes) = source.get(&format!("{dir}/lesson.json")) else {
            out.problems.push(format!("{dir}: no lesson.json"));
            continue;
        };
        match serde_json::from_slice::<Lesson>(&bytes) {
            Ok(lesson) if lesson.id != *dir => out.problems.push(format!(
                "{dir}: its id is {:?}, not the folder's name",
                lesson.id
            )),
            Ok(Lesson {
                entry: Some(ref entry),
                ..
            }) if safe(entry).is_none() => out.problems.push(format!(
                "{dir}: entry {entry:?} isn't a path inside the lesson"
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

    /// The bundle the shells' tests run on (tests/content/, docs/contract.md).
    pub fn fixture() -> std::path::PathBuf {
        std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../tests/content")
    }

    #[test]
    fn no_content_is_an_empty_catalog_that_says_why() {
        let c = catalog(&Content::embedded().lessons);
        assert!(c.lessons.is_empty());
        assert!(c.content.is_none());
        assert_eq!(c.problems.len(), 1, "{:?}", c.problems);
    }

    #[test]
    fn the_fixture_bundle_loads_cleanly() {
        let src = Source::Disk(fixture());
        let c = catalog(&src);
        assert!(c.problems.is_empty(), "{:?}", c.problems);
        assert_eq!(c.lessons.len(), 6);
        assert_eq!(c.content.as_ref().map(|i| i.from), Some("folder"));
        for l in &c.lessons {
            assert!(l.entry.is_none(), "{} brings its own page module", l.id);
            assert!(src.get(&format!("{}/lesson.md", l.id)).is_some());
        }
    }

    #[test]
    fn reports_bad_lessons() {
        let dir = std::env::temp_dir().join(format!("craftlab-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let lessons = [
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
        ];
        for (name, json) in lessons {
            let d = dir.join(name);
            std::fs::create_dir_all(&d).unwrap_or_default();
            std::fs::write(d.join("lesson.json"), json).unwrap_or_default();
        }
        let mut ids: Vec<&str> = lessons.iter().map(|(n, _)| *n).collect();
        ids.extend(["missing", "../up", "_shared"]);
        let manifest = serde_json::json!({ "format": 1, "version": "t", "lessons": ids });
        std::fs::write(dir.join("content.json"), manifest.to_string()).unwrap_or_default();
        let c = catalog(&Source::Disk(dir.clone()));
        let ids: Vec<&str> = c.lessons.iter().map(|l| l.id.as_str()).collect();
        assert_eq!(ids, ["a-good", "b-good", "c-start"]);
        assert_eq!(c.lessons[2].start.as_deref(), Some("start.json"));
        assert_eq!(c.problems.len(), 7, "{:?}", c.problems);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn refuses_another_format() {
        let dir = std::env::temp_dir().join(format!("craftlab-format-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap_or_default();
        std::fs::write(
            dir.join("content.json"),
            r#"{"format":2,"version":"t","lessons":[]}"#,
        )
        .unwrap_or_default();
        let c = catalog(&Source::Disk(dir.clone()));
        assert!(
            c.problems.iter().any(|p| p.contains("format 2")),
            "{:?}",
            c.problems
        );
        let _ = std::fs::remove_dir_all(&dir);
    }

    /// Lesson ids look like `m3.l-bracket`, `a1.connect`, `capstones.gearbox`.
    fn lesson_ids_in(text: &str) -> Vec<String> {
        text.split(|c: char| !(c.is_ascii_alphanumeric() || c == '.' || c == '-'))
            .flat_map(|word| {
                let parts: Vec<&str> = word.split('.').collect();
                parts
                    .windows(2)
                    .filter(|w| {
                        let (module, slug) = (w[0], w[1]);
                        let is_module = module == "capstones"
                            || (module.len() >= 2
                                && (module.starts_with('m') || module.starts_with('a'))
                                && module[1..].bytes().all(|c| c.is_ascii_digit()));
                        is_module
                            && slug.len() > 2
                            && slug.bytes().all(|c| c.is_ascii_lowercase() || c == b'-')
                            && !["js", "mjs", "json", "html", "css", "md"].contains(&slug)
                    })
                    .map(|w| format!("{}.{}", w[0], w[1]))
                    .collect::<Vec<_>>()
            })
            .collect()
    }

    /// Done when (d) of the engine/content split: the engine names no lesson. Test modules
    /// (after `#[cfg(test)]`) may, they run on the test bundle.
    #[test]
    fn the_engine_names_no_lesson() {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
        let mut files = Vec::new();
        let mut stack = vec![root.join("site"), root.join("crates")];
        while let Some(d) = stack.pop() {
            for e in std::fs::read_dir(&d).into_iter().flatten().flatten() {
                let p = e.path();
                if p.is_dir() {
                    stack.push(p);
                } else if ["rs", "js", "mjs", "html", "css"]
                    .iter()
                    .any(|x| p.extension().is_some_and(|e| e == *x))
                {
                    files.push(p);
                }
            }
        }
        assert!(files.len() > 20, "{files:?}");
        let mut found = Vec::new();
        for f in files {
            let text = std::fs::read_to_string(&f).unwrap_or_default();
            let engine = text.split("#[cfg(test)]").next().unwrap_or("");
            for id in lesson_ids_in(engine) {
                found.push(format!("{}: {id}", f.display()));
            }
        }
        assert!(found.is_empty(), "lesson ids in engine code: {found:#?}");
        assert_eq!(
            lesson_ids_in("see m3.l-bracket and a1.connect."),
            ["m3.l-bracket", "a1.connect"]
        );
        assert!(lesson_ids_in("file.json m3.js").len() <= 1);
    }
}
