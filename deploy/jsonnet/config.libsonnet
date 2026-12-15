// Defaults for craftlab-web's Kubernetes objects. A deployment overrides what it
// needs and passes the result to objects():
//
//   local craftlab = import 'github.com/derfred/craftlab/deploy/jsonnet/main.libsonnet';
//   craftlab.objects(craftlab.config { contentUrl: 'https://…' })
{
  name: 'craftlab-web',
  namespace: 'craftlab',

  // The release this library belongs to. `scripts/release.sh` (or the Release
  // workflow) bumps VERSION and publishes the image under the same tag, so a
  // library pinned at tag vX.Y.Z always deploys image X.Y.Z.
  version: std.stripChars(importstr 'VERSION', ' \n'),
  image: 'ghcr.io/derfred/craftlab-web:' + self.version,

  // Where the content pipeline publishes the lessons (docs/contract.md):
  // <contentUrl>/latest.json and <contentUrl>/<version>/. Required.
  contentUrl: null,

  // Linked from the catalog: where learners get craftlab desktop. null: no link.
  downloadsUrl: 'https://github.com/derfred/craftlab/releases/latest',

  // Plain settings as env vars, e.g. { RUST_LOG: 'debug' }. They win over the
  // ones above.
  env: {},

  // The lessons fetched from contentUrl, by version: an emptyDir, refilled
  // from the content URL after a restart.
  cacheSize: '2Gi',

  // The library renders no route: exposing the Service (HTTPS, which the
  // page's browser storage needs) is the deployment's job.

  // The content pipeline (tools/pipeline.mjs, docs/pipeline.md) as a CronJob in the same
  // namespace: it takes a SolidCraft release, checks and records the lessons and writes a report
  // to the bucket; with publish it also publishes the bundle when the run passes.
  pipeline: {
    enabled: false,
    image: 'ghcr.io/derfred/craftlab-pipeline:' + $.version,
    // Which craftlab the job clones: lessons and tools come from this ref, not from the image.
    ref: 'main',
    // SolidCraft publishes a release a day, around 01:00–05:00 UTC.
    schedule: '30 7 * * *',
    solidcraft: 'latest',
    // Publish the bundle when every gate passes. Off until the back test (P3) compares a run
    // with the published version; until then a run only writes its report.
    publish: false,
    // Fixtures and recording for the MVP lessons only.
    mvp: false,
    // The Secret with the bucket's credentials (files access-key-id, secret-access-key,
    // endpoint, region, bucket), as Garage's operator writes them. Required when enabled.
    s3Secret: null,
    // The release download (~370 MB unpacked to ~1 GB), the work folder and the media.
    workSize: '20Gi',
    // A full run (inventory, every fixture, ~200 scenes) takes hours: stop it after 8.
    deadlineSeconds: 8 * 3600,
    // Xvfb and the app's software renderer are CPU-bound; recording runs in real time.
    resources: {
      requests: { cpu: '2', memory: '3Gi' },
      limits: { cpu: '4', memory: '6Gi' },
    },
  },

  resources: {
    // The SolidCraft web app (wasm, ~80 MB gzipped) is served from the image,
    // the lessons from the cache: little CPU, memory for the file buffers.
    requests: { cpu: '20m', memory: '64Mi' },
    limits: { cpu: '1', memory: '512Mi' },
  },
}
