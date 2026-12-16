# The content pipeline

The lessons in `lessons/` are instructions: text, checks, command scripts and the scripts the
recorder plays. The pipeline turns them, for one SolidCraft release, into the content bundle the
shells load (docs/contract.md): built designs, checks, videos, captions, posters and stills. It
runs on the cluster as a daily CronJob, and anywhere else by hand.

```
node tools/pipeline.mjs [--solidcraft latest|X.Y.Z] [--work DIR] [--version V]
                        [--only a,b] [--skip a,b] [--baseline latest|V|none]
                        [--mvp] [--publish] [--report] [ids…]
```

## Stages

| Stage | Does | Gates publishing |
|---|---|---|
| fetch | Downloads the release's desktop app and CLI (Linux x86_64) from GitHub, checks them against the release's `SHA256SUMS.txt`, unpacks them into `$CRAFTLAB_CACHE/solidcraft/<version>/` | yes |
| app | `tools/app-check.mjs`: the desktop app starts on Xvfb and answers on its control channel; a screenshot in `DIR/app.png` | yes |
| inventory | `tools/handle-inventory.mjs`: the ribbon, panels and dialogs of this release (about 10 minutes) | yes |
| lint | `tools/lint-lessons.rb` against that inventory: every `open:`, field and target in the scripts exists | yes |
| fixtures | `tools/run-fixtures.mjs`: every reference and wrong solution passes and fails what `check.yaml` says | yes |
| backtest | The fixture results against the last published version's: see "The back test" | yes |
| record | `tools/play-script.mjs --record`: plays every scene in the app and records it; a scene whose steps or end check fail leaves no media and is listed in the report | no |
| build | `tools/build-lessons.mjs --media`: the bundle in `DIR/content/` | yes |
| publish | Only with `--publish`, and only when every gate passed: `DIR/content/` to `<bucket>/<version>/`, `content.json` last, then `<bucket>/latest.json`; the fixture results and lesson hashes go to `results/<version>/`, the next run's baseline | – |

Every run writes `DIR/summary.md` and `DIR/summary.json`: the time and result of each stage, fixture
counts, and every scene that didn't record with the step and action where it stopped. With
`--report` they go to the bucket as `reports/<UTC start>-solidcraft-<version>/`, with the logs,
`record.json`, `fixtures.json`, the app's screenshot and a screenshot of each failed scene.

Content versions are `<UTC date>.<n>`; a published version never changes, so a second run on one
day publishes `.2`.

## The back test

A new SolidCraft release may change what a lesson's solutions build. Before a run publishes, it
compares its fixture results with those stored for the version it would replace
(`results/<version>/fixtures.json`; `--baseline V` names another version, `none` skips it):

- **Changed:** a fixture whose status (ok, mismatch, error, skipped) or any of whose checks'
  pass or fail differs from the baseline. One fails the back test, and nothing is published.
- **Edited lessons:** the same, in a lesson whose sources changed since the baseline (its hash in
  `results/<version>/lessons.json` differs). These are listed, not counted: the difference is the
  edit's.
- **Moved values:** a number in a check's result (a volume, a size, a count) more than 0.5% off
  the baseline's, with pass or fail unchanged. Listed, not counted: the check's own tolerance
  decides. A list that grows from release to release is worth a look before a check flips.
- **New and gone fixtures** are listed.

The result is `DIR/backtest.md` (the tables) and `backtest.json`; both go into the report and,
when the run publishes, `backtest.json` into `results/<version>/`.

Stills aren't compared yet: there are no published stills to compare with.

## Running it

By hand, on a machine with Node, Ruby, Xvfb, ImageMagick and ffmpeg:

```
node tools/pipeline.mjs --solidcraft 0.60.2 --mvp          # everything but publishing
node tools/pipeline.mjs --only fetch,app,fixtures,build m3.l-bracket
```

The desktop app needs `libxkbcommon-x11` and `libxcb-xkb` among others; where they aren't
installed, point `SOLIDCRAFT_LD_LIBRARY_PATH` at them. Debian's ffmpeg writes H.264 MP4; without it
the recorder falls back to Playwright's ffmpeg, which writes WebM. The lesson page plays both.

In the image (`pipeline/Dockerfile`), which has all of that and clones the repository at
`$CRAFTLAB_REF` (default `main`) before it runs:

```
docker build -t craftlab-pipeline pipeline
docker run --rm craftlab-pipeline --mvp
docker run --rm -v "$PWD:/src:ro" -e CRAFTLAB_REF= -e CRAFTLAB_CHECKOUT=/src craftlab-pipeline …
```

CI builds the image on every push and runs `fetch,app,fixtures,backtest,build` for three lessons in it (one with a STEP start), back testing them against the published version.
A release (`release.yml`) publishes it as `ghcr.io/derfred/craftlab-pipeline:X.Y.Z`, beside
craftlab-web.

## On the cluster

The deploy library renders the CronJob when a deployment sets `pipeline.enabled`
(`deploy/jsonnet/config.libsonnet` lists the settings):

```jsonnet
craftlab.objects(craftlab.config {
  contentUrl: 'https://craftlab.s3.derfred.com',
  pipeline+: { enabled: true, s3Secret: 'craftlab-s3' },
})
```

It runs daily at 07:30 UTC, after SolidCraft's daily release, on `latest`, with `--report`. A run
publishes only with `pipeline.publish: true`, and then only when lint, fixtures, the back test and
the build pass.

## Not yet

- **Stills in the back test**: an image diff against the published version's, once versions carry
  stills.
- **An issue on a red run**, naming the lesson, fixture or scene.
- **Republishing an earlier version** with one command (today: rewrite `latest.json`).
- **The Assistant scenes**: they need the stand-in agent (`agent: replay`), which doesn't exist
  yet, and end as *unsupported*.
