#!/usr/bin/env node
// The files lessons hand out (a STEP or FreeCAD start, a mesh, a scan, a DXF to trace) live in
// the content bucket, not in git. Git keeps lessons/files.json: each file's path in lessons/,
// its SHA-256 and size. The bucket keeps the bytes as lesson-files/<sha256>, never changed or
// deleted, so every commit names exactly the files it was built with.
//
//   node tools/lesson-files.mjs [fetch]       put every file in place (the lint, fixtures, build
//                                             and recording read them from the lesson folders)
//   node tools/lesson-files.mjs add PATH…     upload new or changed files, record them in
//                                             files.json and keep them out of git
//   node tools/lesson-files.mjs status        exit 1 unless every file is in place and unchanged
//
// fetch reads through the bucket's API when $CRAFTLAB_S3_DIR is set (the cluster), otherwise
// from its public address, $CRAFTLAB_FILES_URL (default https://craftlab.s3.derfred.com). Files
// are cached in $CRAFTLAB_CACHE/lesson-files/ (default ~/.cache/craftlab). A file in place whose
// hash differs from files.json is left alone and reported: it's an edit not yet added.
// add needs $CRAFTLAB_S3_DIR with a key that may write.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bucketFrom, requireBucket } from './lib/s3.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LESSONS = path.join(ROOT, 'lessons');
const MANIFEST = path.join(LESSONS, 'files.json');
const IGNORE = path.join(LESSONS, '.gitignore');
const PUBLIC = (process.env.CRAFTLAB_FILES_URL ?? 'https://craftlab.s3.derfred.com').replace(/\/$/, '');
const CACHE = path.join(process.env.CRAFTLAB_CACHE ?? path.join(os.homedir(), '.cache', 'craftlab'), 'lesson-files');
const keyOf = (sha) => `lesson-files/${sha}`;

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const readManifest = () => (fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : {});

function writeManifest(m) {
  const sorted = Object.fromEntries(Object.keys(m).sort().map((k) => [k, m[k]]));
  fs.writeFileSync(MANIFEST, JSON.stringify(sorted, null, 1) + '\n');
  // lessons/.gitignore: exactly the files in files.json, so none is committed by accident.
  const head = '# Kept in the content bucket, listed in files.json: tools/lesson-files.mjs.\n';
  fs.writeFileSync(IGNORE, head + Object.keys(sorted).map((p) => `/${p}\n`).join(''));
}

/** Where a file's bytes are: the cache, filled from the bucket or its public address. */
async function cached(sha) {
  const file = path.join(CACHE, sha);
  if (fs.existsSync(file) && sha256(file) === sha) return file;
  fs.mkdirSync(CACHE, { recursive: true });
  const tmp = `${file}.part`;
  const bucket = bucketFrom();
  if (bucket) {
    if (!bucket.get(keyOf(sha), tmp)) throw new Error(`${keyOf(sha)} isn't in the bucket`);
  } else {
    const r = await fetch(`${PUBLIC}/${keyOf(sha)}`, { headers: { 'User-Agent': 'craftlab-lesson-files' } });
    if (!r.ok) throw new Error(`${PUBLIC}/${keyOf(sha)}: HTTP ${r.status}`);
    fs.writeFileSync(tmp, Buffer.from(await r.arrayBuffer()));
  }
  if (sha256(tmp) !== sha) { fs.rmSync(tmp); throw new Error(`${keyOf(sha)}: checksum mismatch`); }
  fs.renameSync(tmp, file);
  return file;
}

async function fetchAll() {
  const m = readManifest();
  let placed = 0, kept = 0;
  const changed = [];
  for (const [rel, { sha256: sha }] of Object.entries(m)) {
    const dest = path.join(LESSONS, rel);
    if (fs.existsSync(dest)) {
      if (sha256(dest) === sha) { kept++; continue; }
      changed.push(rel);
      continue;
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(await cached(sha), dest);
    placed++;
  }
  console.log(`lesson files: ${placed} fetched, ${kept} already in place${changed.length ? `, ${changed.length} changed locally` : ''}`);
  for (const rel of changed) console.log(`  changed, not added: lessons/${rel}`);
}

function add(paths) {
  if (!paths.length) { console.error('add: name the files'); process.exit(2); }
  const bucket = requireBucket('add');
  const m = readManifest();
  for (const p of paths) {
    const full = path.resolve(p);
    const rel = path.relative(LESSONS, full).split(path.sep).join('/');
    if (rel.startsWith('..') || !fs.statSync(full).isFile()) { console.error(`${p}: not a file in lessons/`); process.exit(2); }
    const sha = sha256(full);
    if (!bucket.exists(keyOf(sha))) bucket.put(keyOf(sha), full, 'application/octet-stream', 'public, max-age=31536000, immutable');
    const was = m[rel]?.sha256;
    m[rel] = { sha256: sha, bytes: fs.statSync(full).size };
    console.log(`${was === sha ? 'unchanged' : was ? 'updated' : 'added'}: lessons/${rel} → ${keyOf(sha)}`);
    // Stop tracking it if it was committed before (the file itself stays).
    try { execFileSync('git', ['rm', '--cached', '--quiet', full], { cwd: ROOT, stdio: 'ignore' }); } catch { /* not tracked */ }
  }
  writeManifest(m);
  console.log('commit lessons/files.json and lessons/.gitignore');
}

function status() {
  const bad = [];
  for (const [rel, { sha256: sha }] of Object.entries(readManifest())) {
    const dest = path.join(LESSONS, rel);
    if (!fs.existsSync(dest)) bad.push(`missing: lessons/${rel} (run tools/lesson-files.mjs fetch)`);
    else if (sha256(dest) !== sha) bad.push(`changed: lessons/${rel} (tools/lesson-files.mjs add it)`);
  }
  for (const b of bad) console.log(b);
  if (bad.length) process.exit(1);
  console.log('lesson files: all in place');
}

const [cmd = 'fetch', ...rest] = process.argv.slice(2);
if (cmd === 'fetch') await fetchAll();
else if (cmd === 'add') add(rest);
else if (cmd === 'status') status();
else { console.error(`unknown command ${cmd} (fetch, add, status)`); process.exit(2); }
