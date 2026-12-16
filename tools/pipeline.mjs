#!/usr/bin/env node
// The content pipeline: takes one SolidCraft release and turns the lessons into a content bundle
// with its media, in one work folder, and (with --publish) puts it in the content bucket.
//
//   node tools/pipeline.mjs [--solidcraft latest|X.Y.Z] [--work DIR] [--version V]
//                           [--only a,b] [--skip a,b] [--mvp] [--publish] [--report] [ids…]
//
// Stages, in order (--only / --skip pick some; each reads what the earlier ones left in DIR):
//
//   fetch      download the release's desktop app and CLI (Linux x86_64) from GitHub, check them
//              against its SHA256SUMS.txt, unpack into $CRAFTLAB_CACHE/solidcraft/<version>/
//   app        tools/app-check.mjs: the desktop app starts on Xvfb and answers (a screenshot in
//              DIR/app.png), so a missing library fails here and not hours later
//   inventory  tools/handle-inventory.mjs → DIR/handles/solidcraft-<version>.json (~10 min)
//   lint       tools/lint-lessons.rb with that inventory → DIR/lint.log
//   fixtures   tools/run-fixtures.mjs → DIR/fixtures.json
//   backtest   the fixture results against the last published version's (tools/lib/backtest.mjs):
//              every fixture and check must pass or fail as before → DIR/backtest.md, .json
//   record     tools/play-script.mjs --record → DIR/media/<lesson>/…, DIR/record.json
//   build      tools/build-lessons.mjs --media DIR/media → DIR/content/
//   publish    only with --publish: DIR/content/ → <bucket>/<version>/…, then <bucket>/latest.json;
//              the fixture results and lesson hashes, the next run's baseline, → results/<version>/
//
// With --report the run's summary, logs, results and failure screenshots also go to the bucket,
// as <bucket>/reports/<UTC start>-solidcraft-<version>/ (whether the run passed or not).
//
// Every run ends with DIR/summary.json and DIR/summary.md: what each stage did, which scenes
// recorded and which didn't (with the step that failed), the fixture results. The exit status is
// 1 when a stage that gates publishing failed (lint errors, fixture mismatches or errors, a
// build problem); scenes that don't record are reported, not fatal: their lesson ships without
// that video.
//
// --solidcraft     the release to work with; default latest (GitHub's "latest", no nightlies)
// --work DIR       default build/pipeline/<solidcraft version>
// --version V      the content version to build and publish; default <UTC date>.1, or the next
//                  free .<n> for that date when publishing. A published version is never
//                  overwritten.
// --baseline V     the published version to back test against: latest (default), a version, or none
// --mvp            fixtures and recording only for the lessons curriculum.yaml marks mvp
// ids…             only these lessons (all stages but fetch and inventory)
//
// Needs Node, Ruby, Xvfb, ImageMagick (`import`), ffmpeg (a full build writes MP4; Playwright's
// writes WebM), curl, tar, and the desktop app's shared libraries (SOLIDCRAFT_LD_LIBRARY_PATH if
// they aren't installed). --publish and --report read the bucket's credentials from $CRAFTLAB_S3_DIR, one file
// per value: access-key-id, secret-access-key, endpoint, region, bucket.
import { execFileSync, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bucketFrom, requireBucket } from './lib/s3.mjs';
import { compare, lessonHashes, markdown as backtestMarkdown } from './lib/backtest.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = 'tangency-labs/solidcraft';
const STAGES = ['fetch', 'app', 'inventory', 'lint', 'fixtures', 'backtest', 'record', 'build', 'publish'];
const VALUED = ['--solidcraft', '--work', '--version', '--only', '--skip', '--baseline'];

const args = process.argv.slice(2);
const opt = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);
const ids = args.filter((a, i) => !a.startsWith('--') && !VALUED.includes(args[i - 1]));
const MVP = args.includes('--mvp') ? ['--mvp'] : [];
const PUBLISH = args.includes('--publish');
const REPORT = args.includes('--report');
const list = (s) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : null);
const only = list(opt('--only'));
const skip = list(opt('--skip')) ?? [];
for (const s of [...(only ?? []), ...skip]) if (!STAGES.includes(s)) die(`unknown stage ${s} (${STAGES.join(', ')})`);
const wanted = (s) => (s === 'publish' ? PUBLISH : true) && (!only || only.includes(s)) && !skip.includes(s);

function die(msg) { console.error(msg); process.exit(2); }
const log = (msg) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${msg}`);

// ── the release ─────────────────────────────────────────────────────────────────────────────
async function gh(url) {
  const headers = { 'User-Agent': 'craftlab-pipeline', Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const r = await fetch(url, { headers });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
}

async function resolveVersion(v) {
  if (v && v !== 'latest') return v.replace(/^v/, '');
  const rel = await gh(`https://api.github.com/repos/${REPO}/releases/latest`);
  return rel.tag_name.replace(/^v/, '');
}

const SC_VERSION = await resolveVersion(opt('--solidcraft'));
if (!/^\d+\.\d+\.\d+$/.test(SC_VERSION)) die(`--solidcraft: ${SC_VERSION} isn't a release version (X.Y.Z)`);
const CACHE = path.resolve(process.env.CRAFTLAB_CACHE ?? path.join(os.homedir(), '.cache', 'craftlab'));
const SC_DIR = path.join(CACHE, 'solidcraft', SC_VERSION);
const WORK = path.resolve(opt('--work') ?? path.join(ROOT, 'build', 'pipeline', SC_VERSION));
fs.mkdirSync(WORK, { recursive: true });

const desktopDir = path.join(SC_DIR, `solidcraft-${SC_VERSION}-linux-x86_64`);
const cliDir = path.join(SC_DIR, `solidcraft-cli-${SC_VERSION}-linux-x86_64`);
const findBin = (dir, name) => {
  if (!fs.existsSync(dir)) return null;
  for (const f of fs.readdirSync(dir, { recursive: true })) {
    const p = path.join(dir, f);
    if (path.basename(f) === name && fs.statSync(p).isFile()) return p;
  }
  return null;
};

async function download(url, file) {
  const r = await fetch(url, { headers: { 'User-Agent': 'craftlab-pipeline' } });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  const tmp = `${file}.part`;
  const out = fs.createWriteStream(tmp);
  for await (const chunk of r.body) if (!out.write(chunk)) await new Promise((res) => out.once('drain', res));
  await new Promise((res, rej) => out.end((e) => (e ? rej(e) : res())));
  fs.renameSync(tmp, file);
}

const sha256 = (file) => new Promise((res, rej) => {
  const h = crypto.createHash('sha256');
  fs.createReadStream(file).on('data', (d) => h.update(d)).on('end', () => res(h.digest('hex'))).on('error', rej);
});

async function fetchRelease() {
  const base = `https://github.com/${REPO}/releases/download/v${SC_VERSION}`;
  fs.mkdirSync(SC_DIR, { recursive: true });
  const sumsFile = path.join(SC_DIR, 'SHA256SUMS.txt');
  if (!fs.existsSync(sumsFile)) await download(`${base}/SHA256SUMS.txt`, sumsFile);
  const sums = Object.fromEntries(fs.readFileSync(sumsFile, 'utf8').trim().split('\n')
    .map((l) => l.trim().split(/\s+/)).map(([h, f]) => [f.replace(/^\*/, ''), h]));
  const got = [];
  for (const [asset, dir] of [[`solidcraft-${SC_VERSION}-linux-x86_64.tar.gz`, desktopDir], [`solidcraft-cli-${SC_VERSION}-linux-x86_64.tar.gz`, cliDir]]) {
    if (fs.existsSync(dir)) { got.push(`${asset} (cached)`); continue; }
    const file = path.join(SC_DIR, asset);
    if (!fs.existsSync(file)) { log(`downloading ${asset}`); await download(`${base}/${asset}`, file); }
    if (!sums[asset]) throw new Error(`${asset} isn't in the release's SHA256SUMS.txt`);
    if (await sha256(file) !== sums[asset]) { fs.rmSync(file); throw new Error(`${asset}: checksum mismatch (deleted, run again)`); }
    // Unpack into a temporary folder named after the asset, so a failed unpack leaves no folder.
    const tmp = `${dir}.unpack`;
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.mkdirSync(tmp);
    execFileSync('tar', ['xzf', file, '-C', tmp]);
    const inner = fs.readdirSync(tmp);
    fs.renameSync(inner.length === 1 ? path.join(tmp, inner[0]) : tmp, dir);
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(file);
    got.push(asset);
  }
  return { ok: true, note: got.join(', ') };
}

// ── running the tools ───────────────────────────────────────────────────────────────────────
function toolEnv() {
  const app = findBin(desktopDir, 'solidcraft');
  // The CLI ships in its own archive; older desktop archives carry one too.
  const cli = findBin(cliDir, 'solidcraft-cli') ?? findBin(desktopDir, 'solidcraft-cli');
  if (!app || !cli) die(`no SolidCraft ${SC_VERSION} in ${SC_DIR}: run the fetch stage first`);
  return {
    ...process.env,
    SOLIDCRAFT_APP: app,
    SOLIDCRAFT_CLI: cli,
    SOLIDCRAFT_UPDATE_CHECK: '0',
    CRAFTLAB_HANDLES: path.join(WORK, 'handles'),
  };
}

/** Runs a tool from the repository, its output both on the console and in DIR/<logName>. */
function run(cmd, cmdArgs, logName) {
  log(`${cmd} ${cmdArgs.join(' ')}`);
  const logFile = path.join(WORK, logName);
  const fd = fs.openSync(logFile, 'w');
  // Through tee so a long stage shows progress; the status is the tool's (pipefail).
  const quoted = [cmd, ...cmdArgs].map((a) => `'${String(a).replace(/'/g, `'\\''`)}'`).join(' ');
  const r = spawnSync('bash', ['-o', 'pipefail', '-c', `${quoted} 2>&1 | tee /dev/fd/3`], {
    cwd: ROOT, env: toolEnv(), stdio: ['ignore', 'inherit', 'inherit', fd],
  });
  fs.closeSync(fd);
  return { status: r.status, log: logName, tail: fs.readFileSync(logFile, 'utf8').trim().split('\n').slice(-3).join('\n') };
}

const readJson = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);
const tally = (rows, key = 'status') => rows.reduce((m, r) => ({ ...m, [r[key]]: (m[r[key]] ?? 0) + 1 }), {});

function inventory() {
  const out = path.join(WORK, 'handles', `solidcraft-${SC_VERSION}.json`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const r = run('node', ['tools/handle-inventory.mjs', '--out', out], 'inventory.log');
  return { ok: r.status === 0 && fs.existsSync(out), gates: true, note: r.status === 0 ? out : r.tail };
}

function appCheck() {
  const r = run('node', ['tools/app-check.mjs', path.join(WORK, 'app.png')], 'app.log');
  return { ok: r.status === 0, gates: true, note: r.tail.split('\n')[0] };
}

function lint() {
  const r = run('ruby', ['tools/lint-lessons.rb'], 'lint.log');
  // The last line counts lessons, errors and warnings; the warnings are in lint.log.
  return { ok: r.status === 0, gates: true, note: r.tail.split('\n').pop() };
}

function fixtures() {
  const out = path.join(WORK, 'fixtures.json');
  const r = run('node', ['tools/run-fixtures.mjs', ...MVP, '--json', out, ...ids], 'fixtures.log');
  const rows = (readJson(out) ?? []).flatMap((l) => l.fixtures ?? [l]);
  return { ok: r.status === 0, gates: true, counts: tally(rows), note: r.status === 0 ? null : r.tail };
}

/** A JSON file in the bucket: through its API with credentials, else its public address; null if absent. */
async function remoteJson(key) {
  const bucket = bucketFrom();
  if (bucket) {
    const tmp = path.join(WORK, `.remote-${process.pid}.json`);
    if (!bucket.get(key, tmp)) return null;
    try { return JSON.parse(fs.readFileSync(tmp, 'utf8')); } finally { fs.rmSync(tmp, { force: true }); }
  }
  const base = (process.env.CRAFTLAB_FILES_URL ?? 'https://craftlab.s3.derfred.com').replace(/\/$/, '');
  const r = await fetch(`${base}/${key}`, { headers: { 'User-Agent': 'craftlab-pipeline' } });
  if (r.status === 404 || r.status === 403) return null;
  if (!r.ok) throw new Error(`${base}/${key}: HTTP ${r.status}`);
  return r.json();
}

async function backtest() {
  const want = opt('--baseline') ?? 'latest';
  if (want === 'none') return { ok: true, gates: false, note: 'no back test (--baseline none)' };
  const cur = readJson(path.join(WORK, 'fixtures.json'));
  if (!cur) return { ok: false, gates: true, note: 'no fixture results: run the fixtures stage first' };
  const version = want === 'latest' ? (await remoteJson('latest.json'))?.version : want;
  if (!version) return { ok: true, gates: false, note: 'nothing published yet: no baseline' };
  const base = await remoteJson(`results/${version}/fixtures.json`);
  if (!base) return { ok: true, gates: false, note: `no results stored for ${version}: no baseline` };
  const r = compare(base, cur, (await remoteJson(`results/${version}/lessons.json`)) ?? {}, lessonHashes(path.join(ROOT, 'lessons')));
  r.baseline = version;
  fs.writeFileSync(path.join(WORK, 'backtest.json'), JSON.stringify(r, null, 1) + '\n');
  fs.writeFileSync(path.join(WORK, 'backtest.md'), backtestMarkdown(r, `Back test: SolidCraft ${SC_VERSION} against content ${version}`));
  return {
    ok: r.ok, gates: true, baseline: version,
    counts: { same: r.same, changed: r.changed.length, edited: r.edited.length, drift: r.drift.length, new: r.added.length, gone: r.removed.length },
    note: `against ${version}: see backtest.md`,
  };
}

function record() {
  const media = path.join(WORK, 'media');
  const out = path.join(WORK, 'record.json');
  fs.mkdirSync(media, { recursive: true });
  const r = run('node', ['tools/play-script.mjs', ...MVP, '--record', media, '--json', out, '--shots', path.join(WORK, 'shots'), ...ids], 'record.log');
  const rows = readJson(out) ?? [];
  // A scene that fails leaves no media; that is reported, the stage itself only fails when the
  // player couldn't run (no results at all).
  return {
    ok: rows.length > 0,
    gates: false,
    counts: tally(rows),
    scenes: rows.map((x) => ({ lesson: x.lesson, scene: x.scene, status: x.status, where: x.where ?? null, error: x.error ?? null, s: x.s })),
    note: rows.length ? null : r.tail,
  };
}

let VERSION = opt('--version');
function build() {
  const out = path.join(WORK, 'content');
  if (!ids.length) fs.rmSync(out, { recursive: true, force: true });
  const media = path.join(WORK, 'media');
  const r = run('node', ['tools/build-lessons.mjs', '--out', out, '--version', VERSION, ...(fs.existsSync(media) ? ['--media', media] : []), ...ids], 'build.log');
  const manifest = readJson(path.join(out, 'content.json'));
  const problems = (manifest?.lessons ?? []).filter((l) => l.problems?.length).length;
  const bytes = fs.existsSync(out) ? Number(execFileSync('du', ['-sb', out], { encoding: 'utf8' }).split(/\s/)[0]) : 0;
  return { ok: r.status === 0 && !!manifest && !problems, gates: true, lessons: manifest?.lessons?.length ?? 0, problems, bytes, note: r.status === 0 ? null : r.tail };
}

// ── the bucket ──────────────────────────────────────────────────────────────────────────────
const s3 = () => requireBucket('--publish and --report');

const TYPES = { '.log': 'text/plain; charset=utf-8', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm', '.vtt': 'text/vtt', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.step': 'model/step', '.stp': 'model/step', '.dxf': 'image/vnd.dxf', '.sc': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8' };

function publish() {
  const bucket = s3();
  const content = path.join(WORK, 'content');
  if (!fs.existsSync(path.join(content, 'content.json'))) die('nothing to publish: run the build stage first');
  if (bucket.exists(`${VERSION}/content.json`)) die(`${VERSION} is already published; a published version never changes (pass another --version)`);
  const files = fs.readdirSync(content, { recursive: true }).filter((f) => fs.statSync(path.join(content, f)).isFile()).sort();
  // content.json last within the version: a version folder without it is an unfinished upload.
  files.sort((a, b) => (a === 'content.json') - (b === 'content.json'));
  log(`uploading ${files.length} files to ${bucket.bucket}/${VERSION}/`);
  for (const f of files) bucket.put(`${VERSION}/${f}`, path.join(content, f), TYPES[path.extname(f).toLowerCase()] ?? 'application/octet-stream', 'public, max-age=31536000, immutable');
  const latest = path.join(WORK, 'latest.json');
  fs.writeFileSync(latest, JSON.stringify({ version: VERSION }) + '\n');
  bucket.put('latest.json', latest, 'application/json', 'no-cache');
  // The next run's baseline: kept beside the version, which never changes.
  fs.writeFileSync(path.join(WORK, 'lessons.json'), JSON.stringify(lessonHashes(path.join(ROOT, 'lessons')), null, 1) + '\n');
  for (const f of ['fixtures.json', 'lessons.json', 'backtest.json']) {
    if (fs.existsSync(path.join(WORK, f))) bucket.put(`results/${VERSION}/${f}`, path.join(WORK, f), 'application/json', 'no-cache');
  }
  return { ok: true, gates: true, note: `${files.length} files → ${bucket.bucket}/${VERSION}/, latest.json → ${VERSION}` };
}

/** <UTC date>.<n>: .1, or when publishing the first .<n> not yet in the bucket. */
function defaultVersion() {
  const date = new Date().toISOString().slice(0, 10);
  if (!PUBLISH) return `${date}.1`;
  const bucket = s3();
  let n = 1;
  while (bucket.exists(`${date}.${n}/content.json`)) n++;
  return `${date}.${n}`;
}

// ── the run ─────────────────────────────────────────────────────────────────────────────────
VERSION ??= defaultVersion();
const started = new Date();
const commit = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).stdout?.trim() || null;
const summary = { solidcraft: SC_VERSION, version: VERSION, craftlab: commit, work: WORK, started: started.toISOString(), stages: {} };
if (REPORT) s3(); // fail on missing credentials now, not after hours of recording
const STAGE_FNS = { fetch: fetchRelease, app: appCheck, inventory, lint, fixtures, backtest, record, build, publish };
let gated = false;
for (const name of STAGES) {
  if (!wanted(name)) continue;
  if (name === 'publish' && gated) { summary.stages.publish = { ok: false, gates: true, note: 'not published: an earlier stage failed' }; break; }
  const t = Date.now();
  log(`── ${name}`);
  let res;
  try {
    res = await STAGE_FNS[name]();
  } catch (e) {
    res = { ok: false, gates: true, note: e.message };
  }
  res.s = Math.round((Date.now() - t) / 1000);
  summary.stages[name] = res;
  log(`── ${name}: ${res.ok ? 'ok' : 'FAILED'} (${res.s} s)${res.note ? ` – ${res.note.split('\n')[0]}` : ''}`);
  if (!res.ok && res.gates !== false) {
    gated = true;
    // Without the release or the inventory nothing later can run.
    if (['fetch', 'app', 'inventory'].includes(name)) break;
  }
}
summary.finished = new Date().toISOString();
summary.ok = !gated;
fs.writeFileSync(path.join(WORK, 'summary.json'), JSON.stringify(summary, null, 1) + '\n');
fs.writeFileSync(path.join(WORK, 'summary.md'), markdown(summary));
log(`summary: ${path.join(WORK, 'summary.md')}`);
if (REPORT) {
  try {
    const bucket = s3();
    const prefix = `reports/${summary.started.replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')}-solidcraft-${SC_VERSION}`;
    const files = fs.readdirSync(WORK, { recursive: true })
      .filter((f) => /^((summary|backtest)\.(md|json)|[a-z]+\.log|(record|fixtures)\.json|app\.png|shots\/.+)$/.test(f) && fs.statSync(path.join(WORK, f)).isFile());
    for (const f of files) bucket.put(`${prefix}/${f}`, path.join(WORK, f), TYPES[path.extname(f)] ?? 'text/plain; charset=utf-8', 'no-cache');
    log(`report: ${files.length} files → ${bucket.bucket}/${prefix}/`);
  } catch (e) {
    console.error(`report upload failed: ${e.message}`);
  }
}
process.exit(gated ? 1 : 0);

function markdown(s) {
  const min = (x) => `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`;
  const counts = (c) => Object.entries(c ?? {}).map(([k, v]) => `${v} ${k}`).join(', ');
  const L = [`# Content pipeline: SolidCraft ${s.solidcraft} → ${s.version}`, '',
    `${s.ok ? 'Passed' : '**Failed**'}. Started ${s.started}, finished ${s.finished}. craftlab ${s.craftlab?.slice(0, 12) ?? '(unknown commit)'}.`, '',
    '| Stage | Result | Time | |', '|---|---|---|---|'];
  for (const [n, r] of Object.entries(s.stages)) {
    const what = r.counts ? counts(r.counts) : n === 'build' ? `${r.lessons} lessons, ${r.problems} with problems, ${(r.bytes / 1e6).toFixed(1)} MB` : (r.note ?? '').split('\n')[0];
    L.push(`| ${n} | ${r.ok ? 'ok' : '**failed**'} | ${min(r.s)} | ${what.replace(/\|/g, '\\|')} |`);
  }
  const rec = s.stages.record?.scenes ?? [];
  const bad = rec.filter((x) => x.status !== 'ok');
  if (rec.length) {
    L.push('', `## Recording: ${rec.length - bad.length} of ${rec.length} scenes`, '');
    if (bad.length) {
      L.push('| Lesson | Scene | Status | Where | Error |', '|---|---|---|---|---|');
      for (const x of bad) L.push(`| ${x.lesson} | ${x.scene} | ${x.status} | ${(x.where ?? '').replace(/\|/g, '\\|')} | ${(x.error ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')} |`);
    }
  }
  return L.join('\n') + '\n';
}
