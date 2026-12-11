# The shell

The shell carries the lessons: it lists them, loads them, connects them to
SolidCraft and keeps the learner's progress. It knows nothing about what a lesson teaches or
how it is checked: lessons bring their own rendering, and the checker is a stub for now.

It follows the decisions taken on the [design space](https://claude.ai/artifact/QrV6KSka69JGNbSkPczi64)
(10 December 2026):

| Decision | Taken | Here |
|---|---|---|
| Where the learner models | Both: a website with the wasm app as the demo, a desktop binary for serious learners | `craftlab-web`, `craftlab-desktop` |
| The Assistant | Desktop only | Lessons with `"needs": ["assistant"]` open only in the desktop shell |
| How checks reach the design | Browser API of the embedded app + a local bridge to the desktop app | `site/js/app.js`: `webApp`, `desktopApp` |
| The host program | Rust | Both shells |
| The desktop shell | Embeds an HTML viewer rather than being a web server | wry (the system web view), a private `craftlab://` protocol |
| Instructions in a separate window | Open question | Desktop: the craftlab window *is* separate from SolidCraft's, with *Keep on top*. Web: *Pop out instructions* |
| Explanations, hints | Scripted, part of the lesson files | Each lesson's `entry` module renders them; `lessons/_shared/render.js` |
| Progress | Browser storage on the web, a local file on the desktop | `site/js/storage.js`, `crates/craftlab-desktop/src/progress.rs` |
| What the page may change | Read-only plus named actions | `READ_ONLY` in `app.js` and `api.rs`; the action *start design* |

## Pieces

```
crates/craftlab-core      shared: the built-in site and lessons, the lesson catalog, file replies
crates/craftlab-web       the web shell (axum), for a container
crates/craftlab-desktop   the desktop shell (tao + wry), binary `craftlab`
site/                     the shell's pages, the same in both shells
lessons/                  the lessons (stubs for now); _shared/ holds code they share
Dockerfile                craftlab-web + SolidCraft's web build in one image
deploy/k8s/               a Deployment, Service and Ingress to start from
```

Both shells answer the same two calls, which is how the page knows where it runs:

- `GET /api/platform`: `{kind: "web"|"desktop", version, assistant, storage, app?, downloads?}`
- `GET /api/lessons`: `{lessons: [...], problems: [...]}`

## The web shell

`craftlab-web` serves, on one origin:

| Path | What |
|---|---|
| `/` | the site (built in; `--site-dir` to serve a checkout's `site/` while working on it) |
| `/lessons/` | the lessons (built in; `--lessons-dir` or `CRAFTLAB_LESSONS_DIR` for a mounted folder) |
| `/app/` | SolidCraft's web build, from `--app-dir` / `CRAFTLAB_APP_DIR` (`/srv/solidcraft` in the image) |
| `/healthz` | `ok`, for probes |

One origin is the point: the lesson page frames `/app/?embed=editor` and drives it through
`frame.contentWindow.solidcraft` (SolidCraft's `docs/browser-api.md`), which only a same-origin
page can reach. In embed mode the app keeps nothing, so the page keeps the lesson's design in
IndexedDB: it puts it back with `document.import` when the lesson opens and saves it with
`document.export` / `document.saved` whenever the revision changes. Progress is in
`localStorage`. Nothing is kept on the server.

The wasm is 230 MB (80 MB gzipped). The image gzips it once at build time and the server sends
the `.gz` copy to browsers that accept it; Trunk's content-hashed files are cached for a year,
`index.html`, `sw.js` and `build.json` never.

```sh
# Run it from a checkout, with SolidCraft's web build unzipped somewhere:
cargo run -p craftlab-web -- --listen 127.0.0.1:8080 --app-dir /path/to/solidcraft-web-0.60.2 \
  --site-dir site --lessons-dir lessons

# Or the image:
docker build -t craftlab-web .            # SOLIDCRAFT_VERSION=0.60.2 by default
docker run --rm -p 8080:8080 craftlab-web
```

Saving to browser storage needs HTTPS (or localhost), so put it behind a TLS ingress
(`deploy/k8s/craftlab-web.yaml` uses the cluster's Tailscale ingress). CI pushes
`ghcr.io/derfred/craftlab-web` from `main` as `latest` and `main-<short sha>`, and a `v1.2.3` tag
as `1.2.3`. After each push from `main` it deletes all but the 10 newest `main-*` images, and
untagged ones; `latest` and versions are kept. Pull requests only build the image and smoke-test it.

## The desktop shell

`craftlab` opens a window with the system's web view (WebView2 on Windows, WKWebView on macOS,
WebKitGTK on Linux) showing the same site. The page is served from inside the program over a
private protocol (`craftlab://localhost/`, `http://craftlab.localhost/` on Windows): nothing
listens on the network, so there is no session secret to guard, and the SolidCraft control
token never leaves the process. Links to other sites open in the learner's browser.

The page reaches SolidCraft through the program, which speaks the desktop app's control channel
(the prototype's `control.rs`, unchanged):

| Route | Reply |
|---|---|
| `GET /api/status` | `{connected, document?, assistant, error?}` |
| `GET /api/revision` | `{document_id, revision}` of the open design |
| `POST /api/execute {command, params}` | `{ok, result\|error}`: `ok:false` is the engine refusing; 502 if SolidCraft can't be reached; 403 for anything but the read-only commands |
| `POST /api/actions/start-design {lesson}` | a new design named after the lesson, in a new tab |
| `POST /api/assistant/send {prompt}`, `GET /api/assistant/read?since=N` | the Assistant |
| `GET`/`PUT /api/progress` | the progress file (`<data folder>/craftlab/progress.json`); a damaged file is moved aside (`progress.json.broken-<time>`), never written over |
| `POST /api/window {on_top}` | keep the window above SolidCraft |

SolidCraft's control channel must be on (Preferences › Assistant › Agents through MCP › Let AI
agents connect). `CRAFTLAB_DATA_DIR` moves the data folder; `--site-dir` and `--lessons-dir`
work as in the web shell, and `--devtools` allows the web inspector.

On Linux it needs WebKitGTK 4.1, 2.40 or later (request bodies over the private protocol).

### Signing

The binaries CI builds are unsigned. macOS wants a Developer ID signature and notarisation
(`codesign`, `xcrun notarytool`). Windows SmartScreen warns about any unsigned download, and
about a newly signed one until the certificate has built a reputation. The options: an OV or EV
certificate from a CA, nowadays always on a hardware token or a cloud HSM; Microsoft's own
Azure Trusted Signing (a monthly subscription, with identity checks and eligibility rules worth
reading first); or, for open-source projects, the SignPath Foundation, which SolidCraft itself
is setting up. Signing is then one step in the Windows job (`signtool` or the provider's
action) before upload.

## The lesson contract (first cut)

A lesson is a folder `lessons/<id>/` with a `lesson.json`; folders starting with `_` or `.` are
shared files, not lessons. The shell reads only these fields; everything else in the file is the
lesson's own:

| Field | |
|---|---|
| `id` | the folder's name |
| `title`, `module` (`M0`…, `A1`…), `level` (`L1`…), `track` (`core`/`ai`), `order`, `summary` | for the catalog |
| `entry` | the module that renders the lesson (default `lesson.js`) |
| `needs` | `["assistant"]` or `["desktop"]`: listed but not opened in the web shell |
| `start` | optional: a design (as `document.export` writes it) put into the web app on first open |

The entry module exports `mount(root, ctx)` and may return a function to clean up. `ctx`:

| | |
|---|---|
| `lesson`, `base`, `asset(path)` | the `lesson.json` fields above, and URLs of the lesson's files |
| `platform` | `{kind: "web"\|"desktop", assistant}` |
| `app.exec(command, params)` | a read-only engine command on the learner's design |
| `app.revision()`, `app.status()`, `app.onChange(cb)` | the design's revision; `onChange` returns an unsubscribe function |
| `actions.startDesign()` | a new design for this lesson |
| `assistant` | `{send(prompt), read(since)}` on the desktop, `null` on the web |
| `progress.get()`, `.set(patch)`, `.complete()` | this lesson's record |
| `check.run()` | the checker: `{status: "pass"\|"fail"\|"unavailable", message}`; a pass marks the lesson done. A stub for now |

The format grows with the lessons: build lessons, then settle the format and the checker's scope.

## Tests

```sh
cargo test --workspace          # catalog, file serving, both shells' routes (desktop against a stand-in)
cargo clippy --workspace --all-targets -- -D warnings
```

The web shell was also tried end to end in headless Chromium against SolidCraft 0.60.2: the app
starts in the frame, a box made in it is measured by the lesson, saved to IndexedDB, put back
after a reload, and the popped-out instructions drive the app in the main window.
