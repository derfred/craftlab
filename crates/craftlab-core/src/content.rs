//! The site and the lessons: built into the binary, or read from a folder.

use std::borrow::Cow;
use std::path::{Component, Path, PathBuf};

use include_dir::{include_dir, Dir};

static SITE: Dir<'static> = include_dir!("$CARGO_MANIFEST_DIR/../../site");
// The lessons as `node tools/build-lessons.mjs` builds them (build.rs says so when they're missing).
static LESSONS: Dir<'static> = include_dir!("$CARGO_MANIFEST_DIR/../../build/lessons");

/// One tree of files.
#[derive(Clone, Debug)]
pub enum Source {
    Embedded(&'static Dir<'static>),
    Disk(PathBuf),
}

/// What a shell serves: its site at `/`, the lessons at `/lessons/`.
#[derive(Clone, Debug)]
pub struct Content {
    pub site: Source,
    pub lessons: Source,
}

impl Content {
    /// The copies built into the binary.
    pub fn embedded() -> Self {
        Content {
            site: Source::Embedded(&SITE),
            lessons: Source::Embedded(&LESSONS),
        }
    }

    /// The built-in copies, with either replaced by a folder: a checkout's `site/` while working
    /// on the shell, or a lessons folder mounted into the container.
    pub fn with_dirs(site: Option<PathBuf>, lessons: Option<PathBuf>) -> Self {
        let base = Content::embedded();
        Content {
            site: site.map(Source::Disk).unwrap_or(base.site),
            lessons: lessons.map(Source::Disk).unwrap_or(base.lessons),
        }
    }
}

/// A relative path made only of plain names: no `..`, no root, no drive, no backslashes.
pub fn safe(rel: &str) -> Option<&Path> {
    if rel.is_empty() || rel.contains('\\') || rel.contains('\0') {
        return None;
    }
    let p = Path::new(rel);
    p.components()
        .all(|c| matches!(c, Component::Normal(_)))
        .then_some(p)
}

/// Where a file's bytes are: in the binary, or a file on disk and its length.
pub enum Located {
    Embedded(&'static [u8]),
    File(PathBuf, u64),
}

impl Source {
    /// Where the file at `rel` is, without reading it; None if there is none or the path isn't
    /// [`safe`].
    pub fn locate(&self, rel: &str) -> Option<Located> {
        let path = safe(rel)?;
        match self {
            Source::Embedded(dir) => dir.get_file(path).map(|f| Located::Embedded(f.contents())),
            Source::Disk(root) => {
                let full = root.join(path);
                let meta = std::fs::metadata(&full).ok()?;
                meta.is_file().then_some(Located::File(full, meta.len()))
            }
        }
    }

    /// The file at `rel`, or None if there is none or the path isn't [`safe`].
    pub fn get(&self, rel: &str) -> Option<Cow<'static, [u8]>> {
        let path = safe(rel)?;
        match self {
            Source::Embedded(dir) => dir.get_file(path).map(|f| Cow::Borrowed(f.contents())),
            Source::Disk(root) => {
                let full = root.join(path);
                full.is_file()
                    .then(|| std::fs::read(full).ok().map(Cow::Owned))
                    .flatten()
            }
        }
    }

    /// The names of the folders at the top of the tree, sorted.
    pub fn top_dirs(&self) -> Vec<String> {
        let mut names: Vec<String> = match self {
            Source::Embedded(dir) => dir
                .dirs()
                .filter_map(|d| d.path().file_name()?.to_str().map(str::to_string))
                .collect(),
            Source::Disk(root) => std::fs::read_dir(root)
                .map(|rd| {
                    rd.filter_map(Result::ok)
                        .filter(|e| e.path().is_dir())
                        .filter_map(|e| e.file_name().to_str().map(str::to_string))
                        .collect()
                })
                .unwrap_or_default(),
        };
        names.sort();
        names
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn safe_paths() {
        assert!(safe("index.html").is_some());
        assert!(safe("js/app.js").is_some());
        assert!(safe("").is_none());
        assert!(safe("../etc/passwd").is_none());
        assert!(safe("/etc/passwd").is_none());
        assert!(safe("a/../../b").is_none());
        assert!(safe("a\\b").is_none());
        assert!(safe("./a").is_none());
    }

    #[test]
    fn embedded_site_has_its_pages() {
        let c = Content::embedded();
        assert!(c.site.get("index.html").is_some());
        assert!(c.site.get("lesson.html").is_some());
        assert!(c.site.get("nope.html").is_none());
    }
}
