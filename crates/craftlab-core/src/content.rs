//! The site and the lessons.
//!
//! The site (`site/`: the shell's pages, the lesson renderer and the checker under `engine/`) is
//! the engine: it is built into the binary. The lessons are content: never built in, they come
//! as a versioned bundle (docs/contract.md) from
//! - a URL ([`Remote`]): the content the pipeline published to the cluster. Both shells use this
//!   in production; files are fetched on first use and kept in a cache folder by version;
//! - a folder ([`Source::Disk`]): a bundle on disk, for authors and tests;
//! - nothing ([`Source::Empty`]): the shell runs and says it has no lessons.

use std::borrow::Cow;
use std::io::Read;
use std::path::{Component, Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use include_dir::{include_dir, Dir};
use serde::{Deserialize, Serialize};

static SITE: Dir<'static> = include_dir!("$CARGO_MANIFEST_DIR/../../site");

/// The bundle format this shell reads (`content.json`'s `format`).
pub const FORMAT: u32 = 1;

/// The largest file the shell fetches from a content URL (lesson videos are a few MB).
const MAX_FILE: u64 = 512 * 1024 * 1024;

/// One tree of files.
#[derive(Clone, Debug)]
pub enum Source {
    Embedded(&'static Dir<'static>),
    Disk(PathBuf),
    Remote(Arc<Remote>),
    Empty,
}

/// What a shell serves: its site at `/`, the lessons at `/lessons/`.
#[derive(Clone, Debug)]
pub struct Content {
    pub site: Source,
    pub lessons: Source,
}

/// Where the lessons come from, as the shells' options say it.
#[derive(Clone, Debug, PartialEq)]
pub enum LessonsFrom {
    /// A content URL (`CRAFTLAB_CONTENT_URL`), with the folder its files are cached in.
    Url {
        base: String,
        cache: PathBuf,
    },
    /// A bundle in a folder (`--lessons-dir`).
    Dir(PathBuf),
    None,
}

impl Content {
    /// The built-in site and no lessons.
    pub fn embedded() -> Self {
        Content {
            site: Source::Embedded(&SITE),
            lessons: Source::Empty,
        }
    }

    /// The built-in site, or a checkout's `site/` while working on it; the lessons from where
    /// `lessons` says.
    pub fn new(site: Option<PathBuf>, lessons: LessonsFrom) -> Self {
        Content {
            site: site.map(Source::Disk).unwrap_or(Source::Embedded(&SITE)),
            lessons: match lessons {
                LessonsFrom::Url { base, cache } => {
                    Source::Remote(Arc::new(Remote::new(&base, cache)))
                }
                LessonsFrom::Dir(d) => Source::Disk(d),
                LessonsFrom::None => Source::Empty,
            },
        }
    }
}

/// A bundle's `content.json`.
#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
pub struct Manifest {
    pub format: u32,
    /// The content version, such as `2026-12-20.1`: a folder name under the content URL.
    pub version: String,
    /// The SolidCraft release the bundle was built and checked with.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub solidcraft: Option<String>,
    /// When it was built (ISO 8601).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub built: Option<String>,
    /// The lesson ids, each a folder of the bundle.
    pub lessons: Vec<String>,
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
    /// [`safe`]. For a [`Remote`] this fetches the file into the cache first, so it blocks.
    pub fn locate(&self, rel: &str) -> Option<Located> {
        let path = safe(rel)?;
        match self {
            Source::Embedded(dir) => dir.get_file(path).map(|f| Located::Embedded(f.contents())),
            Source::Disk(root) => {
                let full = root.join(path);
                let meta = std::fs::metadata(&full).ok()?;
                meta.is_file().then_some(Located::File(full, meta.len()))
            }
            Source::Remote(r) => r.locate(rel),
            Source::Empty => None,
        }
    }

    /// The file at `rel`, or None if there is none or the path isn't [`safe`].
    pub fn get(&self, rel: &str) -> Option<Cow<'static, [u8]>> {
        match self.locate(rel)? {
            Located::Embedded(b) => Some(Cow::Borrowed(b)),
            Located::File(p, _) => std::fs::read(p).ok().map(Cow::Owned),
        }
    }

    /// The bundle's `content.json`; None if there is none (or it can't be read).
    pub fn manifest(&self) -> Result<Manifest, String> {
        if matches!(self, Source::Empty) {
            return Err("no content: set CRAFTLAB_CONTENT_URL, or --lessons-dir".into());
        }
        let bytes = self
            .get("content.json")
            .ok_or_else(|| "the content has no content.json".to_string())?;
        let m: Manifest =
            serde_json::from_slice(&bytes).map_err(|e| format!("content.json: {e}"))?;
        if m.format != FORMAT {
            return Err(format!(
                "content.json is format {}; this shell reads format {FORMAT}",
                m.format
            ));
        }
        Ok(m)
    }

    /// Where the content comes from, for `/api/lessons`: `url`, `folder` or `none`.
    pub fn kind(&self) -> &'static str {
        match self {
            Source::Embedded(_) => "built-in",
            Source::Disk(_) => "folder",
            Source::Remote(_) => "url",
            Source::Empty => "none",
        }
    }
}

/// Content published under a URL:
///
/// ```text
/// <base>/latest.json                 {"version": "2026-12-20.1"}: the version to serve
/// <base>/<version>/content.json      the bundle's manifest
/// <base>/<version>/<lesson id>/…     its files
/// ```
///
/// A version's files never change, so each is fetched once and kept in `<cache>/<version>/`.
/// `latest.json` is asked again at most every [`Remote::REFRESH`]; when it can't be reached, the
/// last version seen (kept in `<cache>/latest.json`) is served from the cache.
#[derive(Debug)]
pub struct Remote {
    base: String,
    cache: PathBuf,
    agent: ureq::Agent,
    current: Mutex<Option<(String, Instant)>>,
}

impl Remote {
    pub const REFRESH: Duration = Duration::from_secs(300);

    pub fn new(base: &str, cache: PathBuf) -> Self {
        let config = ureq::Agent::config_builder()
            .timeout_connect(Some(Duration::from_secs(10)))
            .timeout_global(Some(Duration::from_secs(300)))
            .http_status_as_error(false)
            .user_agent(format!("craftlab/{}", crate::VERSION))
            .build();
        Remote {
            base: base.trim_end_matches('/').to_string(),
            cache,
            agent: config.into(),
            current: Mutex::new(None),
        }
    }

    pub fn base(&self) -> &str {
        &self.base
    }

    /// The version to serve: from `latest.json`, asked at most every [`Self::REFRESH`].
    pub fn version(&self) -> Option<String> {
        let mut cur = self.current.lock().ok()?;
        if let Some((v, at)) = cur.as_ref() {
            if at.elapsed() < Self::REFRESH {
                return Some(v.clone());
            }
        }
        let seen = self.cache.join("latest.json");
        let fresh = self
            .fetch_bytes("latest.json", 64 * 1024)
            .ok()
            .flatten()
            .and_then(|b| version_of(&b));
        let v = match fresh {
            Some(v) => {
                let _ = std::fs::create_dir_all(&self.cache);
                let _ = write_atomic(
                    &seen,
                    &serde_json::json!({ "version": v }).to_string().into_bytes(),
                );
                v
            }
            // Offline, or the cluster is down: the last version we saw, if any.
            None => match cur.as_ref() {
                Some((v, _)) => v.clone(),
                None => std::fs::read(&seen).ok().and_then(|b| version_of(&b))?,
            },
        };
        *cur = Some((v.clone(), Instant::now()));
        Some(v)
    }

    fn locate(&self, rel: &str) -> Option<Located> {
        safe(rel)?;
        let version = self.version()?;
        let local = self.cache.join(&version).join(rel);
        if let Ok(meta) = std::fs::metadata(&local) {
            if meta.is_file() {
                return Some(Located::File(local, meta.len()));
            }
        }
        let bytes = self
            .fetch_bytes(&format!("{version}/{rel}"), MAX_FILE)
            .ok()??;
        if let Some(parent) = local.parent() {
            std::fs::create_dir_all(parent).ok()?;
        }
        write_atomic(&local, &bytes).ok()?;
        Some(Located::File(local, bytes.len() as u64))
    }

    /// GET `<base>/<rel>`: Ok(None) for a 404 (or 403, what S3 answers for a missing key
    /// without list rights), Err for anything else that isn't the file.
    fn fetch_bytes(&self, rel: &str, limit: u64) -> Result<Option<Vec<u8>>, String> {
        let url = format!("{}/{}", self.base, encode_path(rel));
        let resp = self
            .agent
            .get(&url)
            .call()
            .map_err(|e| format!("{url}: {e}"))?;
        match resp.status().as_u16() {
            200 => {}
            403 | 404 => return Ok(None),
            s => return Err(format!("{url}: HTTP {s}")),
        }
        let mut buf = Vec::new();
        resp.into_body()
            .into_reader()
            .take(limit + 1)
            .read_to_end(&mut buf)
            .map_err(|e| format!("{url}: {e}"))?;
        if buf.len() as u64 > limit {
            return Err(format!("{url}: larger than {limit} bytes"));
        }
        Ok(Some(buf))
    }
}

/// `{"version": "…"}`, with a version that is one plain folder name.
fn version_of(bytes: &[u8]) -> Option<String> {
    let v: serde_json::Value = serde_json::from_slice(bytes).ok()?;
    let v = v.get("version")?.as_str()?;
    (safe(v)?.components().count() == 1).then(|| v.to_string())
}

/// Writes through a temporary file and a rename, so a reader never sees half a file.
fn write_atomic(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    static NEXT: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    let n = NEXT.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    let tmp = path.with_extension(format!("part-{}-{n}", std::process::id()));
    std::fs::write(&tmp, bytes)?;
    std::fs::rename(&tmp, path).inspect_err(|_| {
        let _ = std::fs::remove_file(&tmp);
    })
}

/// A relative path with each segment percent-encoded (`a b/ü.png` → `a%20b/%C3%BC.png`).
pub fn encode_path(rel: &str) -> String {
    let mut out = String::with_capacity(rel.len());
    for b in rel.bytes() {
        if b.is_ascii_alphanumeric() || b"-._~/".contains(&b) {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{b:02X}"));
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{BufRead, BufReader, Write};
    use std::net::TcpListener;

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
    fn embedded_site_has_its_pages_and_the_engine() {
        let c = Content::embedded();
        assert!(c.site.get("index.html").is_some());
        assert!(c.site.get("lesson.html").is_some());
        assert!(c.site.get("engine/lesson-page.js").is_some());
        assert!(c.site.get("engine/checker.mjs").is_some());
        assert!(c.site.get("nope.html").is_none());
    }

    #[test]
    fn no_lessons_are_built_in() {
        let c = Content::embedded();
        assert!(matches!(c.lessons, Source::Empty));
        assert!(c.lessons.manifest().is_err());
    }

    #[test]
    fn encodes_paths() {
        assert_eq!(encode_path("a b/\u{fc}.png"), "a%20b/%C3%BC.png");
        assert_eq!(
            encode_path("m1.gasket/lesson.json"),
            "m1.gasket/lesson.json"
        );
    }

    /// A tiny HTTP server for the tests: answers from `files`, counts requests, 404 otherwise.
    fn serve(files: Vec<(&'static str, Vec<u8>)>) -> (String, Arc<Mutex<Vec<String>>>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap_or_else(|_| std::process::abort());
        let addr = listener
            .local_addr()
            .map(|a| a.to_string())
            .unwrap_or_default();
        let log = Arc::new(Mutex::new(Vec::new()));
        let seen = Arc::clone(&log);
        std::thread::spawn(move || {
            for stream in listener.incoming().flatten() {
                let mut reader = BufReader::new(&stream);
                let mut first = String::new();
                if reader.read_line(&mut first).is_err() {
                    continue;
                }
                loop {
                    let mut l = String::new();
                    if reader.read_line(&mut l).map(|n| n == 0).unwrap_or(true) || l == "\r\n" {
                        break;
                    }
                }
                let path = first.split(' ').nth(1).unwrap_or("").to_string();
                if let Ok(mut s) = seen.lock() {
                    s.push(path.clone());
                }
                let found = files.iter().find(|(p, _)| *p == path);
                let mut out = &stream;
                let _ = match found {
                    Some((_, body)) => out
                        .write_all(format!("HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n", body.len()).as_bytes())
                        .and_then(|()| out.write_all(body)),
                    None => out.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"),
                };
            }
        });
        (format!("http://{addr}/content/"), log)
    }

    #[test]
    fn remote_fetches_a_version_once_and_caches_it() {
        let (base, log) = serve(vec![
            ("/content/latest.json", br#"{"version":"v7"}"#.to_vec()),
            (
                "/content/v7/content.json",
                br#"{"format":1,"version":"v7","solidcraft":"0.60.2","lessons":["x.one"]}"#
                    .to_vec(),
            ),
            ("/content/v7/x.one/demo%20clip.webm", b"0123456789".to_vec()),
        ]);
        let cache = std::env::temp_dir().join(format!("craftlab-remote-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&cache);
        let src = Source::Remote(Arc::new(Remote::new(&base, cache.clone())));
        let m = src.manifest();
        assert_eq!(
            m.as_ref().map(|m| m.lessons.clone()).ok(),
            Some(vec!["x.one".to_string()])
        );
        assert_eq!(
            src.get("x.one/demo clip.webm").as_deref(),
            Some(&b"0123456789"[..])
        );
        assert_eq!(
            src.get("x.one/demo clip.webm").as_deref(),
            Some(&b"0123456789"[..])
        );
        assert!(src.get("x.one/missing.json").is_none());
        assert!(src.get("../escape").is_none());
        let asked = log.lock().map(|l| l.clone()).unwrap_or_default();
        let clip = asked
            .iter()
            .filter(|p| p.ends_with("demo%20clip.webm"))
            .count();
        assert_eq!(clip, 1, "{asked:?}");
        assert_eq!(
            asked.iter().filter(|p| p.ends_with("latest.json")).count(),
            1,
            "{asked:?}"
        );
        assert!(cache.join("v7/x.one/demo clip.webm").is_file());

        // Offline: a new process (a new Remote) on the same cache serves the version it saw.
        let offline = Source::Remote(Arc::new(Remote::new(
            "http://127.0.0.1:9/content",
            cache.clone(),
        )));
        assert_eq!(
            offline.get("x.one/demo clip.webm").as_deref(),
            Some(&b"0123456789"[..])
        );
        assert!(offline.get("x.one/never-fetched.json").is_none());
        let _ = std::fs::remove_dir_all(&cache);
    }

    #[test]
    fn remote_without_a_version_has_nothing() {
        let (base, _) = serve(vec![(
            "/content/latest.json",
            br#"{"version":"../x"}"#.to_vec(),
        )]);
        let cache =
            std::env::temp_dir().join(format!("craftlab-remote-bad-{}", std::process::id()));
        let src = Source::Remote(Arc::new(Remote::new(&base, cache.clone())));
        assert!(src.get("content.json").is_none());
        assert!(src.manifest().is_err());
        let _ = std::fs::remove_dir_all(&cache);
    }
}
