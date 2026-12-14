# The engine–content contract (v1)

craftlab is two things that live in one repository and ship apart:

- **the engine** (the shell): `crates/`, `site/` with the lesson page and the checker under
  `site/engine/`. It is built into the binaries and the image. It knows how to list, load,
  render and check *a* lesson, and names none.
- **the content**: the lessons. In the repository only as instructions (`lessons/`: `lesson.md`,
  `check.yaml`, `script.yaml`, command scripts, fixtures; docs/lesson-format.md). Everything built
  from them (designs, videos, stills) is not in git and not in the engine: the content pipeline
  builds it into a **bundle** and publishes the bundle to the cluster, where both shells fetch it.

This document is what the two agree on. It has a version: content.json's `format`, now `1`. A
shell refuses a bundle of another format (and says so in `/api/lessons`' `problems`), so a change
that breaks either side raises the format.

## The bundle

```
content.json               the manifest
<lesson id>/               one folder per lesson, e.g. m3.l-bracket/
  lesson.json              what the shell lists, and what the page renders from
  lesson.md                the page, without its Format notes (and lesson.<lang>.md)
  check.json               check.yaml resolved, without fixtures and derivations
  designs/*.json           starts and the designs checks compare with, as document.import takes them
  files/<folder>/          start folders (desktop)
  media/                   videos, captions, posters, stills
```

`content.json`:

```json
{
  "format": 1,
  "version": "2026-12-20.1",
  "solidcraft": "0.60.2",
  "built": "2026-12-20T03:12:00Z",
  "lessons": ["m0.first-look", "m0.change-and-rewind", "…"]
}
```

| Field | |
|---|---|
| `format` | this contract's version; the shell reads `1` |
| `version` | the content version: one folder name (no `/`), unique per publish |
| `solidcraft` | the SolidCraft release the bundle was built and checked with; shown in the catalog |
| `built` | when (ISO 8601), optional |
| `lessons` | the lesson folders, each a plain name; folders not listed are not lessons |

Only what a page needs is in a bundle: command scripts, wrong and right solutions and fixtures
stay in the repository. A design a check compares with is shipped, since the comparison is built
in the learner's browser, so a determined learner can read the reference.

`tests/content/` is a bundle of six lessons the shells' tests run on.

## Where a bundle is published

Under a base URL (`CRAFTLAB_CONTENT_URL`; for craftlab desktop by default
`https://craftlab.s3.derfred.com`, the bucket `craftlab` on the bugzoo cluster's S3, which serves
it as a website, so the files come straight from the bucket):

```
<base>/latest.json            {"version": "2026-12-20.1"}: the version the shells serve
<base>/<version>/content.json
<base>/<version>/<lesson id>/…
```

A published version never changes; a new publish is a new version folder, then `latest.json`
pointing at it. Going back to an earlier version is rewriting `latest.json`. The shells:

- ask for `latest.json` at most every 5 minutes;
- fetch each file of a version once, on first use, and keep it in a cache folder by version
  (web: `CRAFTLAB_CACHE_DIR`; desktop: `<data folder>/craftlab/content/`);
- when the base URL can't be reached, serve the last version they saw from the cache (lessons
  opened before also open offline on the desktop).

For authors and tests both shells also take a bundle in a folder: `--lessons-dir DIR`.

## What the shell reads

The shell reads these fields of `lesson.json`; the rest is the lesson page's:

| Field | |
|---|---|
| `id` | the folder's name: `m3.l-bracket`, `cap.robot-gripper` |
| `title`, `module` (`M0`…, `A1`…), `module_title`, `level` (`L1`…), `track` (`core`/`ai`/`capstones`), `order`, `summary`, `minutes` | for the catalog; `order` comes from curriculum.yaml and module.md |
| `entry` | optional: a module of the lesson's own that renders it, relative to its folder. Without one (the normal case) the engine's page renders it: `/engine/lesson-page.js` |
| `needs` | `["desktop"]` when `runs_in` lacks `web`: listed but not opened in the web shell |
| `start` | the first variant's start design, if it is one |

and the page's: `variants`, `runs_in`, `starts` (per variant: `{kind: blank}`,
`{kind: design, design|sc, file?}`, `{kind: sample, sample, index}`, `{kind: folder, folder,
files, open?}`), `actions`, `assets`, `spec_from`, `hand_in`, `media` (per scene: `video`,
`captions`, `poster`, `stills`, `intro`, `steps`), `pages`, `skills`, `requires`, `problems`
(what the build couldn't make).

The lesson page (`site/engine/lesson-page.js`, or a lesson's own `entry`) exports `mount(root, ctx)` and may return a function to clean up. `ctx`:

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
