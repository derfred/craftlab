# The shell

The shell carries the lessons: it lists them, loads them, connects them to
SolidCraft and keeps the learner's progress. It knows nothing about what a lesson teaches: it
renders every lesson with the same page (`site/engine/lesson-page.js`) and checks it with the same
checker (`site/engine/checker.mjs`), from the lesson's data. Lessons are content, fetched from the
cluster at run time, never built in (docs/contract.md).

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
| Explanations, hints | Scripted, part of the lesson files | `lesson.md` and `script.yaml` (docs/lesson-format.md), rendered by `site/engine/lesson-page.js` |
| Progress | Browser storage on the web, a local file on the desktop | `site/js/storage.js`, `crates/craftlab-desktop/src/progress.rs` |
| What the page may change | Read-only plus named actions | `craftlab_core::commands::READ_ONLY`, served as `read_only` by `/api/platform`; the actions *start design*, *open sample*, *open asset*; anything else only on a scratch copy |

## Pieces

```
crates/craftlab-core      shared: the built-in site, content from a URL or folder, the lesson
                          catalog, file replies, the read-only command list
crates/craftlab-web       the web shell (axum), for a container
crates/craftlab-desktop   the desktop shell: a library (API, control channel, copies, progress)
                          and the window (tao + wry, feature `gui`), binary `craftlab`
site/                     the shell's pages, the same in both shells
site/engine/              the lesson page every lesson is rendered with, and the checker
tests/content/            the content bundle the tests run on
Dockerfile                craftlab-web + SolidCraft's web build in one image, no lessons
deploy/jsonnet/           the Kubernetes objects (Deployment, Service) as a jsonnet library, per release
```

Both shells answer the same two calls, which is how the page knows where it runs:

- `GET /api/platform`: `{kind: "web"|"desktop", version, assistant, storage, read_only, copy, app?, downloads?}`
  (`read_only`: the commands a page may run on the learner's design; `copy`: whether the checker
  can have a scratch copy here)
- `GET /api/lessons`: `{content: {version, solidcraft, built, from}, lessons: [...], problems: [...]}`

## The web shell

`craftlab-web` serves, on one origin:

| Path | What |
|---|---|
| `/` | the site (built in; `--site-dir` to serve a checkout's `site/` while working on it) |
| `/engine/` | the lesson page and the checker (part of the site) |
| `/lessons/` | the lessons: from `--content-url` / `CRAFTLAB_CONTENT_URL`, cached in `--cache-dir` / `CRAFTLAB_CACHE_DIR`; or a bundle in `--lessons-dir` / `CRAFTLAB_LESSONS_DIR` |
| `/app/` | SolidCraft's web build, from `--app-dir` / `CRAFTLAB_APP_DIR` (`/srv/solidcraft` in the image) |
| `/healthz` | `ok`, for probes |

One origin is the point: the lesson page frames `/app/?embed=editor` and drives it through
`frame.contentWindow.solidcraft` (SolidCraft's `docs/browser-api.md`), which only a same-origin
page can reach. In embed mode the app keeps nothing, so the page keeps the lesson's design in
IndexedDB: it puts it back with `document.import` when the lesson opens and saves it with
`document.export` / `document.saved` whenever the revision changes, one design per lesson and
variant. Progress is in `localStorage`. Nothing is kept on the server.

The checker's scratch copies are further frames of the app, hidden off screen: a copy is the
learner's design put into one with `document.import`, and a design to compare with is saved into
that frame's virtual file system (`/upload/craftlab/…`, `file.save_as`) so
`component.insert_design` can rebuild it at the learner's values. A change test that compares
holds two copies at once, so there are up to three such frames. The embed has no start page, so
a lesson that starts from the Sample Plate gets it from another hidden frame (`?embed=editor&sample`);
the web app opens no other sample that way.

The wasm is 230 MB (80 MB gzipped). The image gzips it once at build time and the server sends
the `.gz` copy to browsers that accept it; Trunk's content-hashed files are cached for a year,
`index.html`, `sw.js` and `build.json` never.

```sh
# Run it from a checkout, with SolidCraft's web build unzipped somewhere:
cargo run -p craftlab-web -- --listen 127.0.0.1:8080 --app-dir /path/to/solidcraft-web-0.60.2 \
  --site-dir site --lessons-dir tests/content

# Or the image, with the lessons published on the cluster:
docker build -t craftlab-web .            # SOLIDCRAFT_VERSION=0.60.2 by default
docker run --rm -p 8080:8080 -e CRAFTLAB_CONTENT_URL=https://craftlab.s3.derfred.com craftlab-web
```

Saving to browser storage needs HTTPS (or localhost), so put it behind a TLS route. CI pushes
`ghcr.io/derfred/craftlab-web` from `main` as `latest` and `main-<short sha>`. After each push from `main` it deletes all but the 10 newest `main-*` images, and
untagged ones; `latest` and versions are kept. Pull requests only build the image and smoke-test it.

### Releasing and deploying

A release is `vX.Y.Z`: the *Release* workflow ("Run workflow" with a bump, also from GitHub
Mobile) or `scripts/release.sh` bumps `deploy/jsonnet/VERSION`, tags the commit, runs the tests
and publishes the images `ghcr.io/derfred/craftlab-web:X.Y.Z` and
`ghcr.io/derfred/craftlab-pipeline:X.Y.Z` and a GitHub release. The library in `deploy/jsonnet/`
at that tag renders the Deployment and Service for image X.Y.Z, and the content pipeline's CronJob
when enabled (docs/pipeline.md); it holds no route, namespace or secret. The bugzoo cluster vendors it at the tag and deploys it at
`https://craftlab.derfred.com` (bugzoo-infrastructure, docs/apps.md): a release there arrives as
a PR "craftlab: deploy vX.Y.Z", and merging it deploys. The lessons are not part of a release:
the content pipeline publishes them to the bucket (docs/contract.md, docs/pipeline.md).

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
| `POST /api/actions/start-design {lesson, variant?, reset?}` | the variant's start in a new tab: empty, a built design (`document.import`), the built-in sample (`ui.home`; its design is kept in `<data folder>/craftlab/starts/` for checks that compare with the start), or a start folder put in `<data folder>/craftlab/lessons/<id>/` (kept unless `reset`) and its design opened |
| `POST /api/actions/open-sample {index}` | a built-in sample, from the start page |
| `POST /api/actions/open-asset {lesson, asset}` | a file the lesson hands out, put in `<data folder>/craftlab/lessons/<id>/`; designs and files SolidCraft opens as one open in a new tab |
| `POST /api/copy/open {design?}` | a scratch copy for the checker: `solidcraft-cli mcp --headless` on the learner's design as `document.export` gives it, or on a design path `copy/design` handed out; `{id}` |
| `POST /api/copy/exec {id, command, params}` | any command, on the copy only; replies as `/api/execute` |
| `POST /api/copy/close {id}` | ends the copy |
| `POST /api/copy/design {lesson, what, variant?}` | `{path}` of a design a copy may read: `reference`, `start`, `lesson:<id>` or a lesson file (check.json's `designs`), or null |
| `POST /api/assistant/send {prompt}`, `GET /api/assistant/read?since=N` | the Assistant |
| `GET`/`PUT /api/progress` | the progress file (`<data folder>/craftlab/progress.json`); a damaged file is moved aside (`progress.json.broken-<time>`), never written over |
| `POST /api/window {on_top}` | keep the window above SolidCraft |

SolidCraft's control channel must be on (Preferences › Assistant › Agents through MCP › Let AI
agents connect). `CRAFTLAB_DATA_DIR` moves the data folder. The lessons come from
`https://craftlab.s3.derfred.com` (`CRAFTLAB_CONTENT_URL` overrides it) and are cached in
`<data folder>/craftlab/content/`; `--site-dir` and `--lessons-dir` work as in the web shell, and
`--devtools` allows the web inspector.

The checker's scratch copies need `solidcraft-cli` (`pip install solidcraft`): `--solidcraft-cli`,
`$SOLIDCRAFT_CLI` or the one on `PATH`. Without it the checks that need a copy (change tests that
look at positions, comparisons with the reference) say *not checked here*, never *wrong*.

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

## The lessons

The shell carries no lessons. It loads a content bundle from a URL or a folder and reads only
what it needs to list and load a lesson; the bundle's layout, where it is published, the
`lesson.json` fields and the lesson page's `ctx` are the contract in
[docs/contract.md](contract.md).

## Tests

```sh
cargo test --workspace          # catalog and content (folder, URL with cache, offline, none),
                                # file serving, the allow-list against the checker, that the engine
                                # names no lesson, both shells' routes (desktop against a stand-in)
cargo test -p craftlab-desktop --no-default-features   # the desktop shell without WebKitGTK
cargo clippy --workspace --all-targets -- -D warnings
```

The tests run on the bundle in `tests/content/`. The desktop shell is tested against a stand-in
for the SolidCraft app; the scratch-copy test also runs against a real `solidcraft-cli` when one
is on `PATH` (not in CI), and a reply it doesn't get within 60 s fails the copy instead of
hanging.

Earlier, before engine and content were split (11 December 2026), the web shell was tried end to
end in headless Chromium against SolidCraft 0.60.2: the app starts in the frame, a lesson's
reference built in the frame passes all its checks, including the change tests that compare
with the reference in hidden copies, a wrong solution fails only the check its fixture names,
starts from the Sample Plate work, and `script:` links play the recorded scenes. That run is to
be repeated by the end-to-end suite (work package P2) against the split engine.
