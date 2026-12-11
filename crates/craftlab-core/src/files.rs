//! Answering a GET for one file, the same way in both shells.

use std::borrow::Cow;
use std::io::{Read, Seek, SeekFrom};
use std::path::Path;

use crate::content::{Located, Source};

/// A reply, independent of the HTTP library: the web server and the desktop shell's protocol
/// handler each turn it into their own response type.
#[derive(Debug)]
pub struct Reply {
    pub status: u16,
    pub headers: Vec<(&'static str, String)>,
    pub body: Cow<'static, [u8]>,
}

impl Reply {
    pub fn json(status: u16, body: &serde_json::Value) -> Self {
        Reply {
            status,
            headers: vec![
                ("Content-Type", "application/json".to_string()),
                ("Cache-Control", "no-store".to_string()),
            ],
            body: Cow::Owned(body.to_string().into_bytes()),
        }
    }

    pub fn error(status: u16, message: &str) -> Self {
        Reply::json(status, &serde_json::json!({ "error": message }))
    }
}

/// The file at `rel` in `source` (`index.html` for an empty path or one ending in `/`), with
/// one byte range when `range` (the Range header) asks for it: Safari plays a video only from a
/// server that answers ranges.
pub fn get(source: &Source, rel: &str, range: Option<&str>) -> Reply {
    let rel = if rel.is_empty() || rel.ends_with('/') {
        Cow::Owned(format!("{rel}index.html"))
    } else {
        Cow::Borrowed(rel)
    };
    let Some(found) = source.locate(&rel) else {
        return Reply::error(404, "not found");
    };
    let total = match &found {
        Located::Embedded(b) => b.len(),
        Located::File(_, len) => usize::try_from(*len).unwrap_or(usize::MAX),
    };
    let mut headers = vec![
        ("Content-Type", content_type(&rel).to_string()),
        ("Accept-Ranges", "bytes".to_string()),
        // Small, and changed by every new build or lesson edit: always ask again.
        ("Cache-Control", "no-cache".to_string()),
        ("X-Content-Type-Options", "nosniff".to_string()),
    ];
    let (status, start, end) = match range.map(|r| byte_range(r, total)) {
        None => (200, 0, total),
        Some(Some((start, last))) => {
            headers.push(("Content-Range", format!("bytes {start}-{last}/{total}")));
            (206, start, last + 1)
        }
        Some(None) => {
            headers.push(("Content-Range", format!("bytes */{total}")));
            return Reply {
                status: 416,
                headers,
                body: Cow::Borrowed(&[]),
            };
        }
    };
    // Only the bytes asked for: a range of a long video is read without the rest of it.
    let body = match found {
        Located::Embedded(b) => Cow::Borrowed(b.get(start..end).unwrap_or_default()),
        Located::File(path, _) => match read_part(&path, start, end - start) {
            Ok(b) => Cow::Owned(b),
            Err(_) => return Reply::error(500, "can't read the file"),
        },
    };
    Reply {
        status,
        headers,
        body,
    }
}

fn read_part(path: &Path, start: usize, len: usize) -> std::io::Result<Vec<u8>> {
    let mut f = std::fs::File::open(path)?;
    f.seek(SeekFrom::Start(start as u64))?;
    let mut buf = Vec::with_capacity(len);
    f.take(len as u64).read_to_end(&mut buf)?;
    Ok(buf)
}

/// A URL path with its `%XX` escapes decoded; None if an escape is malformed or the result
/// isn't UTF-8. Paths reach the shells still encoded: `demo%20video.mp4`.
pub fn decode_path(raw: &str) -> Option<String> {
    let bytes = raw.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while let Some(&b) = bytes.get(i) {
        if b == b'%' {
            let hex = std::str::from_utf8(bytes.get(i + 1..i + 3)?).ok()?;
            out.push(u8::from_str_radix(hex, 16).ok()?);
            i += 3;
        } else {
            out.push(b);
            i += 1;
        }
    }
    String::from_utf8(out).ok()
}

/// One range of `bytes=START-END`, `bytes=START-` or `bytes=-SUFFIX`, clamped to the file;
/// None when it can't be served (several ranges, other units, or past the end).
pub fn byte_range(spec: &str, total: usize) -> Option<(usize, usize)> {
    let spec = spec.trim().strip_prefix("bytes=")?;
    if spec.contains(',') || total == 0 {
        return None;
    }
    let (a, b) = spec.split_once('-')?;
    let (a, b) = (a.trim(), b.trim());
    let last = total - 1;
    if a.is_empty() {
        let n: usize = b.parse().ok()?;
        if n == 0 {
            return None;
        }
        return Some((total.saturating_sub(n), last));
    }
    let start: usize = a.parse().ok()?;
    let end = if b.is_empty() {
        last
    } else {
        b.parse::<usize>().ok()?.min(last)
    };
    (start <= end).then_some((start, end))
}

pub fn content_type(path: &str) -> &'static str {
    match path.rsplit('.').next().unwrap_or("") {
        "html" => "text/html; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" => "application/json",
        "md" => "text/markdown; charset=utf-8",
        "yaml" | "yml" => "text/yaml; charset=utf-8",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "ico" => "image/x-icon",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "mp4" => "video/mp4",
        "webm" => "video/webm",
        "vtt" => "text/vtt; charset=utf-8",
        "wasm" => "application/wasm",
        "woff2" => "font/woff2",
        "ttf" => "font/ttf",
        _ => "application/octet-stream",
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::content::Content;

    #[test]
    fn byte_ranges() {
        assert_eq!(byte_range("bytes=0-1", 10), Some((0, 1)));
        assert_eq!(byte_range("bytes=5-", 10), Some((5, 9)));
        assert_eq!(byte_range("bytes=-3", 10), Some((7, 9)));
        assert_eq!(byte_range("bytes=8-100", 10), Some((8, 9)));
        assert_eq!(byte_range("bytes=10-", 10), None);
        assert_eq!(byte_range("bytes=0-1,4-5", 10), None);
        assert_eq!(byte_range("items=0-1", 10), None);
        assert_eq!(byte_range("bytes=-0", 10), None);
        assert_eq!(byte_range("bytes=0-0", 0), None);
    }

    #[test]
    fn serves_index_and_ranges() {
        let c = Content::embedded();
        let r = get(&c.site, "", None);
        assert_eq!(r.status, 200);
        assert!(r
            .headers
            .iter()
            .any(|(k, v)| *k == "Content-Type" && v.starts_with("text/html")));
        let r = get(&c.site, "index.html", Some("bytes=0-4"));
        assert_eq!(r.status, 206);
        assert_eq!(r.body.len(), 5);
        assert_eq!(get(&c.site, "../Cargo.toml", None).status, 404);
    }

    #[test]
    fn reads_only_the_range_from_disk() {
        let dir = std::env::temp_dir().join(format!("craftlab-files-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap_or_default();
        std::fs::write(dir.join("demo video.mp4"), b"0123456789").unwrap_or_default();
        let src = Source::Disk(dir.clone());
        let r = get(&src, "demo video.mp4", Some("bytes=2-4"));
        assert_eq!(r.status, 206);
        assert_eq!(&*r.body, b"234");
        let r = get(&src, "demo video.mp4", None);
        assert_eq!(&*r.body, b"0123456789");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn decodes_paths() {
        assert_eq!(decode_path("a%20b.mp4").as_deref(), Some("a b.mp4"));
        assert_eq!(decode_path("%C3%BC.png").as_deref(), Some("\u{fc}.png"));
        assert_eq!(decode_path("plain/x.js").as_deref(), Some("plain/x.js"));
        assert_eq!(decode_path("bad%2"), None);
        assert_eq!(decode_path("bad%zz"), None);
        assert_eq!(decode_path("%FF"), None);
    }
}
