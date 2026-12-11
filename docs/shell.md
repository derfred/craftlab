# The shell

The shell carries the lessons: it lists them, loads them, connects them to
SolidCraft and keeps the learner's progress. It knows nothing about what a lesson teaches or
how it is checked: the lessons bring their own page renderer and checker
(`lessons/_shared/`, `checker/`), and the shell gives them a way to read the learner's design
and a scratch copy to change.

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
| Explanations, hints | Scripted, part of the lesson files | `lesson.md` and `script.yaml` (docs/lesson-format.md), rendered by `lessons/_shared/lesson-page.js` |
| Progress | Browser storage on the web, a local file on the desktop | `site/js/storage.js`, `crates/craftlab-desktop/src/progress.rs` |
| What the page may change | Read-only plus named actions | `craftlab_core::commands::READ_ONLY`, served as `read_only` by `/api/platform`; the actions *start design*, *open sample*, *open asset*; anything else only on a scratch copy |

## Pieces

```
crates/craftlab-core      shared: the built-in site and lessons, the lesson catalog, file replies,
                          the read-only command list
crates/craftlab-web       the web shell (axum), for a container
crates/craftlab-desktop   the desktop shell (tao + wry), binary `craftlab`
site/                     the shell's pages, the same in both shells
lessons/                  the lesson sources (docs/lesson-format.md); _shared/ holds the page
                          renderer the built lessons share
tools/build-lessons.mjs   builds lessons/ into build/lessons/, which the shells carry
checker/                  the checker, shipped as build/lessons/_shared/checker.mjs
Dockerfile                craftlab-web + SolidCraft's web build in one image
deploy/k8s/               a Deployment, Service and Ingress to start from
```

Both shells answer the same two calls, which is how the page knows where it runs:

- `GET /api/platform`: `{kind: "web"|"desktop", version, assistant, storage, read_only, copy, app?, downloads?}`
  (`read_only`: the commands a page may run on the learner's design; `copy`: whether the checker
  can have a scratch copy here)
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
agents connect). `CRAFTLAB_DATA_DIR` moves the data folder; `--site-dir` and `--lessons-dir`
work as in the web shell, and `--devtools` allows the web inspector.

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

## The lesson contract

The lessons are written as `lessons/<module>/<slug>/` (docs/lesson-format.md) and built into
one folder per lesson id by `node tools/build-lessons.mjs` (Ruby and `solidcraft-cli` needed;
`--media DIR` takes the recorder's videos, `--no-designs` skips the CLI):

```
build/lessons/
  _shared/                 lesson-page.js (the renderer), render.js, checker.mjs
  m3.l-bracket/
    lesson.json            what the shell lists, and what the page renders from
    lesson.js              export { mount } from "../_shared/lesson-page.js"
    lesson.md              the page, without its Format notes (and lesson.<lang>.md)
    check.json             check.yaml resolved, without fixtures and derivations
    designs/*.json         starts and the designs checks compare with, as document.import takes them
    files/<folder>/        start folders (desktop)
    media/                 videos, captions, posters, stills
```

The shells embed `build/lessons/` (craftlab-core's build script says so when it is missing) or
serve one with `--lessons-dir`. Only what a page needs is in it: command scripts, wrong and right
solutions and fixtures stay in the repository. A design a check compares with is shipped, since
the comparison is built in the learner's browser, so a determined learner can read the
reference.

Folders starting with `_` or `.` are shared files, not lessons. The shell reads these fields of
`lesson.json`; the rest is the page's:

| Field | |
|---|---|
| `id` | the folder's name: `m3.l-bracket`, `cap.robot-gripper` |
| `title`, `module` (`M0`…, `A1`…), `module_title`, `level` (`L1`…), `track` (`core`/`ai`/`capstones`), `order`, `summary`, `minutes` | for the catalog; `order` comes from curriculum.yaml and module.md |
| `entry` | the module that renders the lesson (`lesson.js`) |
| `needs` | `["desktop"]` when `runs_in` lacks `web`: listed but not opened in the web shell |
| `start` | the first variant's start design, if it is one |

and the page's: `variants`, `runs_in`, `starts` (per variant: `{kind: blank}`,
`{kind: design, design|sc, file?}`, `{kind: sample, sample, index}`, `{kind: folder, folder,
files, open?}`), `actions`, `assets`, `spec_from`, `hand_in`, `media` (per scene: `video`,
`captions`, `poster`, `stills`, `intro`, `steps`), `pages`, `skills`, `requires`, `problems`
(what the build couldn't make).

The entry module exports `mount(root, ctx)` and may return a function to clean up. `ctx`:

| | |
|---|---|
| `lesson`, `info`, `base`, `asset(path)` | the catalog entry, the whole `lesson.json`, and URLs of the lesson's files |
| `platform` | `{kind: "web"\|"desktop", assistant}` |
| `variant`, `variants`, `setVariant(v)` | the variant shown (`?variant=`), those that can run here (the Assistant's need the desktop), and a switch (reloads) |
| `app.exec(command, params)` | a read-only engine command on the learner's design |
| `app.revision()`, `app.status()`, `app.onChange(cb)` | the design's revision; `onChange` returns an unsubscribe function |
| `actions.startDesign()` | the variant's start: a new tab (desktop); the framed design replaced, after asking (web) |
| `actions.openSample(index)`, `actions.openAsset(path)` | a built-in sample; a file the lesson hands out (opened on the desktop, downloaded on the web) |
| `assistant` | `{send(prompt), read(since)}` on the desktop, `null` on the web |
| `progress.get()`, `.set(patch)`, `.complete()` | this lesson's record |
| `check.spec()` | check.json |
| `check.run({stretch?})` | the variant's checks (or the stretch's): `{status: "pass"\|"fail"\|"incomplete"\|"error"\|"unavailable", message, items, advice, milestones}`; recorded in progress under `checks.<variant>`; a pass marks the lesson done |
| `check.tick(id, on)`, `check.ticks()` | the learner's ticks of `self_check` items, per variant |

The checker gets the read-only commands on the learner's design, a scratch copy where the shell
can make one, and the designs to compare with (`site/js/checker.js`). It reads
`document.revision` before and after a run and reports a change.

## Tests

```sh
node tools/build-lessons.mjs    # first: the shells embed build/lessons/
cargo test --workspace          # catalog, file serving, the allow-list against the shipped checker,
                                # both shells' routes (desktop against a stand-in), and a scratch
                                # copy with the real solidcraft-cli when there is one
cargo clippy --workspace --all-targets -- -D warnings
```

The web shell was also tried end to end in headless Chromium against SolidCraft 0.60.2: the app
starts in the frame, a box made in it is measured by the lesson, saved to IndexedDB, put back
after a reload, and the popped-out instructions drive the app in the main window. With the built
lessons (11 December 2026): m1.slotted-plate's reference, built in the frame, passes all nine
checks, including the change tests that compare with the reference in hidden copies (about 34 s
with software rendering); its `slot-grows-one-way` solution fails only the check its fixture
names, with the lesson's advice; m0.change-and-rewind opens on the Sample Plate; m0.first-look's
*Open the Sample Plate* action works; `script:` links play the recorded scenes. The desktop
shell's new routes are tested against a stand-in and a real `solidcraft-cli`, not yet against
the desktop app.
