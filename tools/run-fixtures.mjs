#!/usr/bin/env node
// The nightly runner's core: builds every lesson's fixtures (reference, wrong/, right/, the
// stretch's and the variants') headless with solidcraft-cli, runs the lesson's checks on each
// with checker/checker.mjs, and compares with what check.yaml's `fixtures` say must pass and
// fail. A mismatch is a bug in the lesson, the checker or SolidCraft.
//
//   node tools/run-fixtures.mjs [lesson-id or folder …] [--mvp] [--json out.json] [--verbose]
//
// Needs solidcraft-cli (SOLIDCRAFT_CLI or on PATH).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCheck, kindOf } from '../checker/checker.mjs';
import { HeadlessSolidCraft } from './lib/headless.mjs';
import { allLessons, loadLesson, loadYaml, lessonDir, resolveChecks, LESSONS } from './lib/lessons.mjs';

const CLI = process.env.SOLIDCRAFT_CLI ?? 'solidcraft-cli';
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const opt = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);
const verbose = flag('--verbose');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'run-fixtures-'));
if (!process.env.XDG_RUNTIME_DIR) process.env.XDG_RUNTIME_DIR = work;
process.on('exit', () => fs.rmSync(work, { recursive: true, force: true }));

// ── building designs ───────────────────────────────────────────────────────────────────────
const built = new Map();
let n = 0;
function run(script, inFile, allowErrors) {
  // A design in a built start folder is saved beside it: its links are relative to that folder.
  const out = path.join(inFile && folderStarts.has(inFile) ? path.dirname(inFile) : work, `d${n++}.sc`);
  const a = ['run', script, '--save', out, '--quiet', '--script-relative'];
  if (inFile) a.push('--in', inFile);
  // A fixture whose mistake is a failing feature (`builds_with_errors: true`) is saved as it is.
  if (allowErrors) a.push('--allow-errors');
  execFileSync(CLI, a, { stdio: ['ignore', 'pipe', 'pipe'], timeout: 600_000, encoding: 'utf8' });
  return out;
}
/** The lesson's start as an .sc or another file `--in` takes, or null. */
function startOf(lesson) {
  const s = lesson.fm.start;
  const st = typeof s === 'object' && s ? s['by-hand'] ?? Object.values(s)[0] : s;
  if (!st || st === 'blank') return null;
  if (st === 'start.json') return build(path.join(lesson.dir, 'start.json'), null);
  if (String(st).startsWith('file:')) return path.join(lesson.dir, st.slice(5));
  if (String(st).startsWith('folder:')) return buildFolder(path.join(lesson.dir, st.slice(7), 'build.yaml'));
  if (path.basename(String(st)) === 'build.yaml') return buildFolder(path.join(lesson.dir, st));
  if (String(st).endsWith('.json') && fs.existsSync(path.join(lesson.dir, st))) return build(path.join(lesson.dir, st), null);
  return { unsupported: `start ${st}` };
}
/** A start made of several files (build.yaml: `{build, save}` and `{move, to}` steps, run in
 *  order in one folder, and `open`, the design the learner opens): built once, in a copy of its
 *  folder so the scripts' relative paths name the files built beside them. */
const folderStarts = new Set();
function buildFolder(yamlFile) {
  if (built.has(yamlFile)) return built.get(yamlFile);
  const dir = path.join(work, `start-${n++}`);
  let result;
  try {
    fs.cpSync(path.dirname(yamlFile), dir, { recursive: true });
    const spec = loadYaml(yamlFile);
    for (const step of spec.steps ?? []) {
      if (step.build) {
        const out = path.join(dir, step.save);
        execFileSync(CLI, ['run', path.join(dir, step.build), '--save', out, '--quiet', '--script-relative'], { stdio: ['ignore', 'pipe', 'pipe'], timeout: 600_000, encoding: 'utf8' });
      } else if (step.move) {
        fs.mkdirSync(path.dirname(path.join(dir, step.to)), { recursive: true });
        fs.renameSync(path.join(dir, step.move), path.join(dir, step.to));
      } else throw new Error(`unknown build step ${JSON.stringify(step)}`);
    }
    result = path.join(dir, spec.open);
    folderStarts.add(result);
  } catch (e) { result = { error: `start ${path.basename(path.dirname(yamlFile))}: ${String(e.stderr || e.message).trim().split('\n').slice(-2).join(' ').slice(0, 300)}` }; }
  built.set(yamlFile, result);
  return result;
}
/** A fixture in wrong/ or fixtures/ names the lesson's files as the reference does (`scan.xyz`):
 *  relative `path`/`file` values are resolved against the script's folder, the lesson's, then
 *  assets/. Returns the script to run (a resolved copy when anything changed). */
function withAssetPaths(file, lesson) {
  if (!lesson) return file;
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  let changed = false;
  const start = startOf(lesson.startFrom ?? lesson);
  const dirs = [path.dirname(file), lesson.dir, path.join(lesson.dir, 'assets'), ...(folderStarts.has(start) ? [path.dirname(start)] : [])];
  const fix = (x, key) => {
    if (Array.isArray(x)) return x.map((v) => fix(v, key));
    if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, fix(v, k)]));
    if (typeof x === 'string' && /path|file/i.test(key ?? '') && !path.isAbsolute(x)) {
      let hit = dirs.map((d) => path.join(d, x)).find((f) => fs.existsSync(f));
      // A design asset kept as its command script (assets/fan40.json for fan40.sc) is built first.
      const src = !hit && x.endsWith('.sc') && dirs.map((d) => path.join(d, x.replace(/\.sc$/, '.json'))).find((f) => fs.existsSync(f));
      if (src) {
        const b = build(src, null);
        if (typeof b === 'string') { const named = path.join(work, `asset-${n++}`, path.basename(x)); fs.mkdirSync(path.dirname(named)); fs.copyFileSync(b, named); hit = named; }
      }
      // Absolute either way: the copy doesn't sit beside the original.
      if (hit) { if (hit !== path.join(path.dirname(file), x)) changed = true; return hit; }
    }
    return x;
  };
  const out = fix(doc);
  if (!changed) return file;
  const copy = path.join(work, `script-${n++}.json`);
  fs.writeFileSync(copy, JSON.stringify(out));
  return copy;
}
/** Whether a fixture begins with every command of the lesson's start script (it repeats the
 *  start instead of saying only what it adds). */
function repeatsStart(text, lesson) {
  const s = lesson.fm.start;
  const st = typeof s === 'object' && s ? s['by-hand'] ?? Object.values(s)[0] : s;
  if (!st || !String(st).endsWith('.json') || !fs.existsSync(path.join(lesson.dir, st))) return false;
  try {
    const canon = (c) => JSON.stringify(sortDeep(c));
    const mine = JSON.parse(text).commands ?? [];
    const theirs = JSON.parse(fs.readFileSync(path.join(lesson.dir, st), 'utf8')).commands ?? [];
    return theirs.length > 0 && theirs.length <= mine.length && theirs.every((c, i) => canon(c) === canon(mine[i]));
  } catch { return false; }
}
const sortDeep = (x) => (Array.isArray(x) ? x.map(sortDeep) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sortDeep(x[k])])) : x);
/** Builds a command script, on the lesson's start when it needs it. Cached. */
function build(file, lesson, { allowErrors = false } = {}) {
  const key = file + (allowErrors ? ' (with errors)' : '');
  if (built.has(key)) return built.get(key);
  let result;
  const text = fs.readFileSync(file, 'utf8');
  if (text.includes('"$view"')) result = { unsupported: 'uses $view (drawing scripts need the runner\'s substitution)' };
  else {
    let start = lesson ? startOf(lesson) : null;
    // A script that builds its start itself runs on a blank design: one that inserts the start
    // file (file:angle.stl), or one that begins with the start script's commands.
    if (typeof start === 'string' && String(lesson.fm.start).startsWith('file:') && text.includes(`"${path.basename(start)}"`)) start = null;
    if (typeof start === 'string' && repeatsStart(text, lesson)) start = null;
    const tries = [];
    if (start && !start.unsupported && !start.error) tries.push(start, null); else tries.push(null);
    // From a scratch copy of the lesson folder: scripts save and export with relative paths
    // (file.save L-bracket.sc), and must never write into lessons/.
    let target = file;
    let where = lesson;
    if (lesson && file.startsWith(lesson.dir + path.sep)) {
      const mirror = path.join(work, `lesson-${n++}`);
      fs.cpSync(lesson.dir, mirror, { recursive: true });
      target = path.join(mirror, path.relative(lesson.dir, file));
      where = { ...lesson, dir: mirror, startFrom: lesson };
    }
    const script = withAssetPaths(target, where);
    for (const inFile of tries) {
      try { result = run(script, inFile, allowErrors); break; } catch (e) { result = { error: String(e.stderr || e.message).trim().split('\n').slice(-2).join(' ').slice(0, 300) }; }
    }
  }
  built.set(key, result);
  return result;
}

// ── the environment the checker gets ────────────────────────────────────────────────────────
function envFor(design, lesson) {
  const sessions = [];
  const open = async (file) => {
    const s = new HeadlessSolidCraft({ cli: CLI, design: file, allow: [LESSONS, work] });
    sessions.push(s);
    await s.ready;
    return { exec: (c, p) => s.execute(c, p), close: async () => s.close() };
  };
  const live = new HeadlessSolidCraft({ cli: CLI, design, allow: [LESSONS, work] });
  sessions.push(live);
  return {
    exec: (c, p) => live.execute(c, p),
    copy: () => open(design),
    open,
    design: async (what) => {
      if (what === 'reference') return asDesign(build(path.join(lesson.dir, 'reference.json'), lesson));
      if (what === 'start') { const s = startOf(lesson); return s && !s.unsupported && !s.error ? s : null; }
      if (String(what).startsWith('lesson:')) {
        const other = loadLesson(lessonDir(what.slice(7)));
        return asDesign(build(path.join(other.dir, 'reference.json'), other));
      }
      if (String(what).startsWith('artifact:')) return null;
      const f = path.join(lesson.dir, what);
      if (f.endsWith('.json')) return asDesign(build(f, lesson));
      return fs.existsSync(f) ? f : null;
    },
    close: () => sessions.forEach((s) => s.close()),
  };
}
// A fresh copy each time: a design can't be inserted into itself, and the fixture may be the reference.
let copies = 0;
const asDesign = (b) => {
  if (typeof b !== 'string') return null;
  const p = path.join(work, `other${copies++}.sc`);
  fs.copyFileSync(b, p);
  return p;
};

// ── what the fixtures must do ───────────────────────────────────────────────────────────────
function judge(spec, result, allIds) {
  const by = new Map(result.items.map((i) => [i.id, i]));
  const mismatches = [];
  const unverified = [];
  const want = (ids, status) => {
    const list = ids === 'all' ? allIds : ids ?? [];
    for (const id of list) {
      const it = by.get(id);
      if (!it) { mismatches.push(`${id}: no such check`); continue; }
      if (it.status === 'skip' || it.status === 'self') { if (ids !== 'all' || it.status === 'skip') unverified.push(`${id} (${it.detail})`); continue; }
      if (it.status !== status) mismatches.push(`${id} should ${status} but ${it.status === 'error' ? 'errored' : it.status + 'ed'}: ${it.detail}`);
    }
  };
  want(spec.passes, 'pass');
  want(spec.fails, 'fail');
  return { mismatches, unverified };
}

async function checkFixture(lesson, file, spec, checks) {
  const allIds = checks.filter((c) => kindOf(c) !== 'self_check').map((c) => String(c.id));
  const src = path.join(lesson.dir, file);
  if (file.endsWith('/') || !fs.existsSync(src) || !file.endsWith('.json')) return { file, status: 'skipped', why: 'not a command script (hand-in)' };
  if (spec.as && !(Array.isArray(spec.as) ? spec.as : [spec.as]).includes('open_design')) return { file, status: 'skipped', why: `graded as ${spec.as}` };
  const design = build(src, lesson, { allowErrors: spec.builds_with_errors === true });
  if (typeof design !== 'string') return { file, status: 'skipped', why: design.unsupported ?? `doesn't build: ${design.error}` , buildError: !!design.error };
  const env = envFor(design, lesson);
  try {
    const result = await runCheck(checks, env);
    const { mismatches, unverified } = judge(spec, result, allIds);
    return { file, status: mismatches.length ? 'mismatch' : 'ok', mismatches, unverified, items: result.items };
  } finally { env.close(); }
}

async function runLesson(lesson) {
  const out = { id: lesson.id, fixtures: [] };
  const c = lesson.check;
  let fixtures = c.fixtures;
  if (!fixtures && c.checks_from) return { ...out, note: 'checks_from without fixtures: tested in its source lesson' };
  const groups = [[fixtures ?? {}, lesson.checks]];
  if (c.stretch?.checks && c.stretch.fixtures) groups.push([c.stretch.fixtures, c.stretch.checks]);
  for (const [, v] of Object.entries(c.variants ?? {})) {
    if (!v?.fixtures) continue;
    const vchecks = (v.checks ?? []).map((x) => (typeof x === 'string' ? lesson.checks.find((i) => i.id === x) : x)).filter(Boolean);
    groups.push([v.fixtures, vchecks]);
  }
  for (const [fx, checks] of groups) {
    for (const [file, spec] of Object.entries(fx)) {
      const t = Date.now();
      let r;
      try { r = await checkFixture(lesson, file, spec ?? {}, checks); } catch (e) { r = { file, status: 'error', why: String(e.message).slice(0, 300) }; }
      r.ms = Date.now() - t;
      out.fixtures.push(r);
      const tag = { ok: 'ok      ', mismatch: 'MISMATCH', skipped: 'skipped ', error: 'ERROR   ' }[r.status];
      console.log(`${tag} ${lesson.id} ${file}${r.why ? ` (${r.why})` : ''}${r.unverified?.length ? ` [${r.unverified.length} unverified]` : ''} ${(r.ms / 1000).toFixed(1)}s`);
      for (const m of r.mismatches ?? []) console.log(`           ${m}`);
      if (verbose) for (const u of r.unverified ?? []) console.log(`           unverified ${u}`);
    }
  }
  return out;
}

// ── main ───────────────────────────────────────────────────────────────────────────────────
const ids = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1] === '--json'));
let lessons = allLessons();
if (ids.length) lessons = lessons.filter((l) => ids.some((x) => x === l.id || path.resolve(x) === l.dir));
if (flag('--mvp')) {
  const mvp = loadYaml(path.join(LESSONS, 'curriculum.yaml')).mvp ?? [];
  lessons = lessons.filter((l) => mvp.includes(l.id));
}
const results = [];
for (const l of lessons) results.push(await runLesson(loadLesson(l.dir)));
const all = results.flatMap((r) => r.fixtures);
const count = (s) => all.filter((f) => f.status === s).length;
const unv = all.reduce((s, f) => s + (f.unverified?.length ?? 0), 0);
console.log(`\n${lessons.length} lessons, ${all.length} fixtures: ${count('ok')} ok, ${count('mismatch')} mismatched, ${count('skipped')} skipped, ${count('error')} errors; ${unv} expectations not verifiable yet`);
if (opt('--json')) fs.writeFileSync(opt('--json'), JSON.stringify(results, null, 1));
process.exit(count('mismatch') || count('error') ? 1 : 0);
