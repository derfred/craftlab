// The back test: a run's fixture results against those of the last published content version.
//
// Each fixture (a reference or wrong solution of a lesson) must end as it did: the same status
// (ok, mismatch, error, skipped) and every check the same pass or fail. Measured values (the
// numbers in a check's detail: a volume, a size, a count) may move a little with a new SolidCraft;
// a move over DRIFT is listed but doesn't fail the test: the check's own tolerance decides pass
// or fail. A lesson whose sources changed since the baseline (its hash in lessons.json differs)
// is listed apart: its differences are the edit's, not SolidCraft's.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const DRIFT = 0.005;

/** id → SHA-256 over the lesson folder's files (paths and bytes), media/ left out. */
export function lessonHashes(lessonsDir) {
  const out = {};
  for (const mod of fs.readdirSync(lessonsDir, { withFileTypes: true })) {
    if (!mod.isDirectory()) continue;
    for (const les of fs.readdirSync(path.join(lessonsDir, mod.name), { withFileTypes: true })) {
      const dir = path.join(lessonsDir, mod.name, les.name);
      const md = path.join(dir, 'lesson.md');
      if (!les.isDirectory() || !fs.existsSync(md)) continue;
      const id = /^id:\s*(\S+)/m.exec(fs.readFileSync(md, 'utf8'))?.[1];
      if (!id) continue;
      const h = crypto.createHash('sha256');
      const files = fs.readdirSync(dir, { recursive: true }).map(String)
        .filter((f) => !f.split(path.sep).includes('media') && fs.statSync(path.join(dir, f)).isFile()).sort();
      for (const f of files) h.update(`${f.split(path.sep).join('/')}\0`).update(fs.readFileSync(path.join(dir, f))).update('\0');
      out[id] = h.digest('hex');
    }
  }
  return out;
}

const numbers = (s) => (String(s ?? "").match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi) ?? []).map(Number);

/** Compares fixture results (run-fixtures --json) with a baseline's. */
export function compare(base, cur, baseHashes = {}, curHashes = {}) {
  const index = (rows) => new Map(rows.flatMap((l) => (l.fixtures ?? []).map((f) => [`${l.id} ${f.file}`, { lesson: l.id, ...f }])));
  const B = index(base), C = index(cur);
  const changed = [], drift = [], edited = [], added = [], removed = [];
  let same = 0;
  for (const [key, c] of C) {
    const b = B.get(key);
    if (!b) { added.push(key); continue; }
    const diffs = [];
    if (b.status !== c.status) diffs.push({ what: 'fixture', was: b.status, now: c.status });
    const bi = new Map((b.items ?? []).map((i) => [i.id, i]));
    for (const i of c.items ?? []) {
      const was = bi.get(i.id);
      if (!was) { diffs.push({ what: i.id, was: '(none)', now: i.status }); continue; }
      if (was.status !== i.status) diffs.push({ what: i.id, was: `${was.status} (${was.detail ?? ''})`, now: `${i.status} (${i.detail ?? ''})` });
      else {
        const [x, y] = [numbers(was.detail), numbers(i.detail)];
        const moved = x.length === y.length && x.some((v, k) => Math.abs(v - y[k]) > DRIFT * Math.max(Math.abs(v), 1e-9) && Math.abs(v - y[k]) > 1e-6);
        if (moved) drift.push({ fixture: key, check: i.id, was: was.detail, now: i.detail });
      }
    }
    if (!diffs.length) { same++; continue; }
    const row = { fixture: key, lesson: c.lesson, diffs };
    if (baseHashes[c.lesson] && curHashes[c.lesson] && baseHashes[c.lesson] !== curHashes[c.lesson]) edited.push(row);
    else changed.push(row);
  }
  // Only lessons this run covered: a run for some lessons (ids, --mvp) leaves the others out.
  const covered = new Set([...C.values()].map((c) => c.lesson));
  for (const [key, b] of B) if (!C.has(key) && covered.has(b.lesson)) removed.push(key);
  return { ok: changed.length === 0, same, changed, edited, drift, added, removed };
}

export function markdown(r, title) {
  const esc = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const L = [`# ${title}`, '', `${r.ok ? 'Passed' : '**Failed**'}: ${r.same} fixtures as before, ${r.changed.length} changed, ${r.edited.length} in edited lessons, ${r.drift.length} values moved more than ${DRIFT * 100}%, ${r.added.length} new, ${r.removed.length} gone.`];
  const table = (rows, head) => {
    if (!rows.length) return;
    L.push('', `## ${head}`, '', '| Fixture | Check | Was | Now |', '|---|---|---|---|');
    for (const x of rows) for (const d of x.diffs) L.push(`| ${esc(x.fixture)} | ${esc(d.what)} | ${esc(d.was)} | ${esc(d.now)} |`);
  };
  table(r.changed, 'Changed (fails the back test)');
  table(r.edited, 'In lessons edited since the baseline (not counted)');
  if (r.drift.length) {
    L.push('', `## Values that moved more than ${DRIFT * 100}% (pass or fail unchanged)`, '', '| Fixture | Check | Was | Now |', '|---|---|---|---|');
    for (const x of r.drift) L.push(`| ${esc(x.fixture)} | ${esc(x.check)} | ${esc(x.was)} | ${esc(x.now)} |`);
  }
  if (r.added.length) L.push('', `## New fixtures`, '', ...r.added.map((k) => `- ${k}`));
  if (r.removed.length) L.push('', `## Fixtures gone`, '', ...r.removed.map((k) => `- ${k}`));
  return L.join('\n') + '\n';
}
