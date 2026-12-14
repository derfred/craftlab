#!/usr/bin/env node
// The nightly runner's core: builds every lesson's fixtures (reference, wrong/, right/, the
// stretch's and the variants') headless with solidcraft-cli, runs the lesson's checks on each
// with site/engine/checker.mjs, and compares with what check.yaml's `fixtures` say must pass and
// fail. A mismatch is a bug in the lesson, the checker or SolidCraft.
//
//   node tools/run-fixtures.mjs [lesson-id or folder …] [--mvp] [--json out.json] [--verbose]
//
// Needs solidcraft-cli (SOLIDCRAFT_CLI or on PATH).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCheck, kindOf } from '../site/engine/checker.mjs';
import { designBuilder } from './lib/designs.mjs';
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

const { build, startOf } = designBuilder({ cli: CLI, work });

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
  const cur = path.join(LESSONS, 'curriculum.yaml');
  const mvp = (fs.existsSync(cur) && loadYaml(cur)?.mvp) || [];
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
