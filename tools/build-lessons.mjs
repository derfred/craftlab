#!/usr/bin/env node
// Builds the lessons into a content bundle (docs/contract.md, docs/lesson-format.md):
//
//   lessons/m3/l-bracket/…   →   build/content/m3.l-bracket/
//     lesson.json      what the shell lists (id, title, module, order, needs, …) and what the page
//                      renders from (variants, starts, actions, media, …)
//     lesson.md        the page, without its Format notes; translations as lesson.<lang>.md
//     check.json       check.yaml resolved (checks_from, check_sets, variant lists), without the
//                      fixtures and the derivations
//     designs/*.json   designs built from command scripts and foreign files: the starts, and the
//                      designs checks compare with (as plain JSON, what document.import takes)
//     files/…          start folders, for the desktop shell to put on disk
//     media/…          the recorder's videos, captions, posters and stills
//     spec.svg, assets and any other file the page links to
//   build/content/content.json   the manifest: format, version, SolidCraft version, lessons
//
// The bundle holds no code: the engine (site/engine/) renders and checks every lesson.
// Only what a page needs is copied: command scripts, wrong/ and right/ solutions, check.yaml
// and fixtures stay in the repository. A design a check compares with (usually the reference)
// is shipped, because the checker builds the comparison in the learner's browser.
//
//   node tools/build-lessons.mjs [--out build/content] [--version V] [--media DIR] [--no-designs] [ids…]
//
// --version V      the content version written to content.json (one folder name, no "/");
//                  default dev-<UTC date and time>
// --media DIR      the recorder's output (DIR/<lesson id>/…); default $CRAFTLAB_MEDIA, else each
//                  lesson's own media/ folder
// --no-designs     skip solidcraft-cli: lessons whose start or checks need a built design say so
//                  in lesson.json (`problems`) instead. For working on the page without the CLI.
// ids…             build only these lessons into an existing bundle; content.json then lists
//                  every lesson folder in it
//
// Needs Ruby (YAML, as the linter) and the solidcraft-cli binary (SOLIDCRAFT_CLI or on PATH; not
// the Python package's `solidcraft` wrapper, which runs whatever SOLIDCRAFT_CLI names).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { allLessons, frontMatter, loadLesson, loadYaml, lessonDir, resolveChecks, LESSONS, ROOT } from './lib/lessons.mjs';
import { designBuilder, startValue } from './lib/designs.mjs';

const args = process.argv.slice(2);
const opt = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);
const OUT = path.resolve(opt('--out') ?? path.join(ROOT, 'build', 'content'));
const BUILT = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
const VERSION = opt('--version') ?? `dev-${BUILT.replace(/[-:]/g, '').replace('T', '-').replace('Z', '')}`;
const MEDIA = opt('--media') ?? process.env.CRAFTLAB_MEDIA;
const NO_DESIGNS = args.includes('--no-designs');
const CLI = process.env.SOLIDCRAFT_CLI ?? 'solidcraft-cli';
const only = args.filter((a, i) => !a.startsWith('--') && !['--out', '--media', '--version'].includes(args[i - 1]));

// solidcraft-cli wants a short XDG_RUNTIME_DIR (a socket path must fit in 108 bytes).
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'build-lessons-'));
if (!process.env.XDG_RUNTIME_DIR || process.env.XDG_RUNTIME_DIR.length > 60) process.env.XDG_RUNTIME_DIR = work;
process.on('exit', () => fs.rmSync(work, { recursive: true, force: true }));
const builder = designBuilder({ cli: CLI, work });

/** The SolidCraft release the designs are built with: `solidcraft-cli --version`'s last word.
 *  Asked first, with a short timeout: a CLI that doesn't answer (such as the Python wrapper
 *  named in SOLIDCRAFT_CLI, which then runs itself forever) stops the build here instead of
 *  failing every design after the 10-minute timeout of each call. */
function solidcraftVersion() {
  if (NO_DESIGNS) return null;
  try {
    return execFileSync(CLI, ['--version'], { encoding: 'utf8', timeout: 120_000, stdio: ['ignore', 'pipe', 'pipe'] }).trim().split(/\s+/).pop();
  } catch (e) {
    console.error(`${CLI} --version: ${e.code === 'ETIMEDOUT' ? 'no answer in 2 minutes' : String(e.stderr || e.message).trim()}`);
    console.error('Set SOLIDCRAFT_CLI to the solidcraft-cli binary (`solidcraft install-cli` puts it on PATH), or pass --no-designs.');
    process.exit(2);
  }
}
const SOLIDCRAFT = solidcraftVersion();

/** The sample names SolidCraft's start page lists, in its order (`ui.home`'s `sample` index). */
export const SAMPLES = ['Sample Plate', 'Sheet Metal Bracket', 'Hinge Assembly', 'Plastic Enclosure', 'Bolted Flange', 'Vent Plate'];
const VARIANTS = ['by-hand', 'assistant', 'reviewer'];
const ACTIONS = { 'open-sample': 'sample', 'open-asset': 'asset', 'send-prompt': 'prompt', 'open-start': 'variant' };

const errors = [];
const fail = (id, msg) => { errors.push(`${id}: ${msg}`); };

// ── the curriculum: tracks, modules, order ──────────────────────────────────────────────────
const curriculum = loadYaml(path.join(LESSONS, 'curriculum.yaml'));
const modules = new Map();
curriculum.tracks.forEach((track, t) => {
  track.modules.forEach((m, i) => {
    const file = path.join(LESSONS, m, 'module.md');
    const fm = fs.existsSync(file) ? frontMatter(file) : {};
    modules.set(m, { track: track.id, trackTitle: track.title, title: fm.title ?? m, lessons: (fm.lessons ?? []).map(String), order: t * 10000 + i * 100 });
  });
});
const mvp = new Set(curriculum.mvp ?? []);

// ── the page ────────────────────────────────────────────────────────────────────────────────
/** The page as published: front matter kept, `## Format notes` (and what follows it up to the
 *  next level-2 heading) dropped. */
function publishedMarkdown(text) {
  const lines = text.split('\n');
  const out = [];
  let skipping = false;
  let inFence = false;
  for (const line of lines) {
    if (/^```/.test(line)) inFence = !inFence;
    if (!inFence && /^## /.test(line)) skipping = /\{#format-notes\}|^## Format notes\s*$/.test(line);
    if (!skipping) out.push(line);
  }
  return out.join('\n').replace(/\n+$/, '\n');
}

/** The first paragraph of `## Goal`, as plain text, for the catalog. */
function summaryOf(text) {
  const m = text.match(/^## Goal[^\n]*\n+([\s\S]*?)(?:\n\n|\n## )/m);
  if (!m) return null;
  return m[1].replace(/\s+/g, ' ').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
}

/** Local files the page links to or shows (images, downloads), relative to the lesson. */
function linkedFiles(text) {
  const out = new Set();
  for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    const href = m[1];
    if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#') || href.startsWith('/')) continue;
    out.add(href.split('#')[0]);
  }
  return [...out];
}

// ── designs ─────────────────────────────────────────────────────────────────────────────────
function cli(argv, cwd) {
  return execFileSync(CLI, argv, { cwd, stdio: ['ignore', 'pipe', 'pipe'], timeout: 600_000, encoding: 'utf8' });
}
/** A design (.sc) or a foreign file as a plain JSON design at `dest`. */
function asJsonDesign(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (/\.(sc|solidcraft)$/i.test(src)) cli(['run', '--in', src, '--save', dest, '--quiet']);
  else cli(['run', path.basename(src), '--save', dest, '--quiet'], path.dirname(src));
}
const errorOf = (b) => (typeof b === 'string' ? null : b?.error ?? b?.unsupported ?? 'not built');
const slug = (s) => s.replace(/\.json$/, '').replace(/[^a-zA-Z0-9.-]+/g, '-').replace(/^-|-$/g, '');

/** Every `compare: {with}` and `unchanged: {from}` value in a list of check items. */
function designsNamed(items, out = new Set()) {
  const walk = (x, key) => {
    if (Array.isArray(x)) return x.forEach((v) => walk(v));
    if (!x || typeof x !== 'object') return;
    if (key === 'compare' && typeof x.with === 'string') out.add(x.with);
    if (key === 'compare' && x.with === undefined) out.add('reference');
    if (key === 'unchanged') out.add(typeof x.from === 'string' ? x.from : 'start');
    for (const [k, v] of Object.entries(x)) walk(v, k);
  };
  walk(items);
  return out;
}

// ── one lesson ──────────────────────────────────────────────────────────────────────────────
function buildLesson(entry) {
  const lesson = loadLesson(entry.dir);
  const { fm, check, id } = lesson;
  const dest = path.join(OUT, id);
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  const problems = [];
  const copy = (rel, to = rel) => {
    const src = path.join(entry.dir, rel);
    if (!fs.existsSync(src)) return false;
    fs.mkdirSync(path.dirname(path.join(dest, to)), { recursive: true });
    fs.cpSync(src, path.join(dest, to), { recursive: true });
    return true;
  };
  const designs = {};
  /** Builds `what` (a command script, a foreign file or an .sc) once, as designs/<name>.json. */
  const designFrom = (name, produce, file = slug(name)) => {
    if (designs[name]) return designs[name];
    const rel = `designs/${file}.json`;
    if (NO_DESIGNS) return (designs[name] = { problem: 'designs not built (--no-designs)' });
    try {
      const b = produce();
      const why = errorOf(b);
      if (why) return (designs[name] = { problem: why });
      try {
        asJsonDesign(b, path.join(dest, rel));
        designs[name] = { design: rel };
      } catch (e) {
        // Some designs (point clouds) only an .sc can carry: the desktop opens that; the web
        // app, which takes designs as JSON text, can't.
        if (!/can't carry/.test(String(e.stderr))) throw e;
        const sc = rel.replace(/\.json$/, '.sc');
        cli(['run', '--in', path.resolve(b), '--save', path.join(dest, sc), '--quiet'], path.dirname(b));
        designs[name] = { sc };
      }
      // A foreign file is also shipped as it is: the desktop's headless copy inserts it directly.
      if (!/\.(sc|solidcraft)$/i.test(b)) {
        const raw = `designs/${path.basename(b)}`;
        fs.copyFileSync(b, path.join(dest, raw));
        designs[name].file = raw;
      }
    } catch (e) {
      designs[name] = { problem: String(e.stderr || e.message).trim().split('\n').slice(-1)[0].slice(0, 300) };
    }
    return designs[name];
  };

  // Starts, per variant.
  const variants = (fm.variants ?? []).map(String);
  const starts = {};
  for (const v of variants) {
    const value = String(startValue(fm, v) ?? 'blank');
    let s;
    if (value === 'blank') s = { kind: 'blank' };
    else if (value.startsWith('sample:')) {
      const name = value.slice(7);
      s = { kind: 'sample', sample: name, index: SAMPLES.indexOf(name) };
      if (s.index < 0) fail(id, `start ${value}: no such sample`);
    } else if (value.startsWith('folder:')) {
      const rel = value.slice(7);
      const yaml = path.join(entry.dir, rel, 'build.yaml');
      const to = `files/${path.basename(rel)}`;
      s = { kind: 'folder', folder: to };
      if (fs.existsSync(yaml)) {
        const opened = NO_DESIGNS ? { unsupported: 'designs not built (--no-designs)' } : builder.startOf(lesson, value);
        const why = errorOf(opened);
        if (why) s.problem = why;
        else {
          // The built folder holds the scripts it was built from too: ship only the designs.
          const built = path.dirname(opened);
          for (const f of fs.readdirSync(built, { recursive: true })) {
            const full = path.join(built, f);
            if (fs.statSync(full).isFile() && /\.(sc|solidcraft)$/i.test(f)) {
              fs.mkdirSync(path.dirname(path.join(dest, to, f)), { recursive: true });
              fs.copyFileSync(full, path.join(dest, to, f));
            }
          }
          s.open = path.relative(built, opened).split(path.sep).join('/');
        }
      } else copy(rel, to);
      s.files = fs.existsSync(path.join(dest, to))
        ? fs.readdirSync(path.join(dest, to), { recursive: true }).filter((f) => fs.statSync(path.join(dest, to, f)).isFile()).map((f) => f.split(path.sep).join('/')).sort()
        : [];
    } else {
      // A command script, or file:<path> (a foreign file or design opened as the start).
      const rel = value.startsWith('file:') ? value.slice(5) : value;
      // Variants with the same start share its file.
      const d = designFrom(`start:${rel}`, () => builder.startOf(lesson, value), path.basename(rel).replace(/\.[^.]+$/, '') === 'start' ? 'start' : `start-${slug(rel.replace(/\.[^.]+$/, ''))}`);
      s = { kind: 'design', from: rel, ...d };
    }
    if (s.problem) problems.push(`start (${v}): ${s.problem}`);
    starts[v] = s;
  }
  // Checks, resolved.
  const resolveList = (list) => (list ?? []).map((x) => (typeof x === 'string' ? lesson.checks.find((i) => String(i.id) === x) : x)).filter(Boolean);
  const strip = (items) => items.map((it) => {
    const { derive, sanity, ...rest } = it;
    void derive; void sanity;
    return rest;
  });
  let stretch = null;
  if (check.stretch) {
    stretch = { graded: check.stretch.graded !== false, timeout_s: check.stretch.timeout_s ?? null, checks: strip(resolveChecks({ checks: check.stretch.checks ?? [], check_sets: check.check_sets }, entry.dir)) };
  }
  const variantChecks = {};
  for (const [v, spec] of Object.entries(check.variants ?? {})) {
    variantChecks[v] = { checks: strip(resolveList(spec?.checks)), advice: spec?.advice ?? [] };
  }
  let advice = check.advice ?? [];
  if (!check.advice && check.checks_from) {
    const from = typeof check.checks_from === 'object' ? check.checks_from.lesson : check.checks_from;
    advice = loadLesson(lessonDir(from)).check.advice ?? [];
    const ids = new Set(lesson.checks.map((c) => String(c.id)));
    advice = advice.filter((a) => [a.when?.fails, a.when?.passes].flat().filter(Boolean).every((x) => ids.has(String(x))));
  }
  const checkJson = {
    units: check.units ?? 'mm',
    checks: strip(lesson.checks),
    advice,
    milestones: check.milestones ?? null,
    variants: variantChecks,
    stretch,
  };

  // Designs the checks compare with.
  const allItems = [checkJson.checks, ...Object.values(variantChecks).map((v) => v.checks), stretch?.checks ?? []];
  for (const what of designsNamed(allItems)) {
    if (what === 'start' || what.startsWith('artifact:')) continue;
    if (what === 'reference') designFrom('reference', () => builder.build(path.join(entry.dir, 'reference.json'), lesson));
    else if (what.startsWith('lesson:')) {
      const other = loadLesson(lessonDir(what.slice(7)));
      designFrom(what, () => builder.build(path.join(other.dir, 'reference.json'), other));
    } else if (what.endsWith('.json')) designFrom(what, () => builder.build(path.join(entry.dir, what), lesson));
    else if (fs.existsSync(path.join(entry.dir, what))) designFrom(what, () => path.join(entry.dir, what));
    else continue;
    if (designs[what]?.problem) problems.push(`design ${what}: ${designs[what].problem}`);
  }
  checkJson.designs = Object.fromEntries(Object.entries(designs).filter(([k]) => !k.startsWith('start:')));
  fs.writeFileSync(path.join(dest, 'check.json'), JSON.stringify(checkJson));

  // The page and what it links to.
  const pages = {};
  for (const f of fs.readdirSync(entry.dir)) {
    const m = f.match(/^lesson(?:\.([a-z]{2}(?:-[A-Z]{2})?))?\.md$/);
    if (!m) continue;
    const text = fs.readFileSync(path.join(entry.dir, f), 'utf8');
    fs.writeFileSync(path.join(dest, f), publishedMarkdown(text));
    pages[m[1] ?? 'en'] = f;
    for (const rel of linkedFiles(publishedMarkdown(text))) {
      if (!copy(rel)) problems.push(`${f} links to ${rel}, which isn't in the lesson`);
    }
  }
  const text = fs.readFileSync(path.join(entry.dir, 'lesson.md'), 'utf8');
  copy('spec.svg');
  const assets = [];
  for (const a of fm.assets ?? []) {
    const rel = String(a);
    if (copy(rel)) assets.push(rel);
    else if (rel.endsWith('.sc') && fs.existsSync(path.join(entry.dir, rel.replace(/\.sc$/, '.json')))) {
      // A design handed out, kept as its command script: built here.
      if (NO_DESIGNS) { problems.push(`asset ${rel}: designs not built (--no-designs)`); continue; }
      const b = builder.build(path.join(entry.dir, rel.replace(/\.sc$/, '.json')), null);
      if (errorOf(b)) { problems.push(`asset ${rel}: ${errorOf(b)}`); continue; }
      fs.mkdirSync(path.dirname(path.join(dest, rel)), { recursive: true });
      fs.copyFileSync(b, path.join(dest, rel));
      assets.push(rel);
    } else fail(id, `asset ${rel} isn't in the lesson`);
  }

  // Media: the recorder's output.
  const mediaSrc = MEDIA ? path.join(MEDIA, id) : path.join(entry.dir, 'media');
  const scenes = {};
  if (fs.existsSync(mediaSrc)) {
    fs.cpSync(mediaSrc, path.join(dest, 'media'), { recursive: true });
    for (const f of fs.readdirSync(mediaSrc)) {
      const m = f.match(/^(.+)\.(mp4|webm)$/);
      if (!m) continue;
      const [, scene] = m;
      const has = (x) => fs.existsSync(path.join(mediaSrc, x));
      const stills = has('stills') ? fs.readdirSync(path.join(mediaSrc, 'stills')).filter((s) => s.startsWith(`${scene}-`)).sort().map((s) => `media/stills/${s}`) : [];
      scenes[scene] = {
        video: `media/${f}`,
        captions: has(`${scene}.vtt`) ? `media/${scene}.vtt` : null,
        poster: has(`${scene}-poster.jpg`) ? `media/${scene}-poster.jpg` : null,
        stills,
      };
    }
  }
  // Scene intros and step captions, for the scenes the page links to.
  const script = fs.existsSync(path.join(entry.dir, 'script.yaml')) ? loadYaml(path.join(entry.dir, 'script.yaml')) : {};
  for (const [name, scene] of Object.entries(script.scenes ?? {})) {
    scenes[name] = { ...(scenes[name] ?? { video: null }), intro: scene.intro ?? null, steps: (scene.steps ?? []).map((s) => ({ id: s.id, caption: s.caption ?? null })) };
  }

  // Actions.
  const actions = [];
  for (const a of fm.actions ?? []) {
    const arg = ACTIONS[a.id];
    if (!arg) { fail(id, `action ${a.id}: not one of ${Object.keys(ACTIONS).join(', ')}`); continue; }
    const out = { id: a.id, label: a.label, runs_in: a.runs_in ?? null, [arg]: a[arg] ?? null };
    if (a.id === 'open-sample') {
      out.index = SAMPLES.indexOf(a.sample);
      if (out.index < 0) fail(id, `action open-sample: no sample ${a.sample}`);
    }
    actions.push(out);
  }

  const mod = modules.get(entry.module);
  if (!mod) fail(id, `module ${entry.module} isn't in curriculum.yaml`);
  const position = mod ? mod.lessons.indexOf(entry.slug) : -1;
  if (mod && position < 0) fail(id, `${entry.slug} isn't in ${entry.module}/module.md's lessons`);
  const runsIn = (fm.runs_in ?? []).map(String);
  const byHand = starts['by-hand'] ?? starts[variants[0]];
  const json = {
    // What the shell reads.
    id,
    title: fm.title,
    module: entry.module === 'capstones' ? 'Capstones' : entry.module.toUpperCase(),
    module_title: mod?.title ?? null,
    level: fm.level ?? null,
    track: mod?.track ?? 'core',
    order: (mod?.order ?? 900000) + Math.max(position, 0),
    summary: summaryOf(text),
    minutes: fm.minutes ?? null,
    needs: runsIn.includes('web') ? [] : ['desktop'],
    start: byHand?.kind === 'design' && byHand.design ? byHand.design : undefined,
    // What the page renders from.
    format: 1,
    mvp: mvp.has(id),
    skills: fm.skills ?? [],
    requires: fm.requires ?? [],
    runs_in: runsIn,
    variants,
    starts,
    spec_from: fm.spec_from ?? null,
    actions,
    assets,
    hand_in: fm.hand_in ?? null,
    pages,
    media: scenes,
    problems,
  };
  fs.writeFileSync(path.join(dest, 'lesson.json'), JSON.stringify(json, null, 1));
  for (const v of variants) if (!VARIANTS.includes(v)) fail(id, `variant ${v}`);
  return json;
}

// ── main ───────────────────────────────────────────────────────────────────────────────────
let lessons = allLessons();
if (only.length) lessons = lessons.filter((l) => only.includes(l.id));
if (!only.length) fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(VERSION)) {
  console.error(`--version ${VERSION}: one folder name (letters, digits, . _ -)`);
  process.exit(2);
}

let withProblems = 0;
for (const l of lessons) {
  const t = Date.now();
  const json = buildLesson(l);
  if (json.problems.length) withProblems++;
  console.log(`${json.problems.length ? 'problems' : 'ok      '} ${l.id} ${((Date.now() - t) / 1000).toFixed(1)}s`);
  for (const p of json.problems) console.log(`         ${p}`);
}
// The manifest: every lesson folder in the bundle, in curriculum order.
const inBundle = fs.readdirSync(OUT).filter((d) => fs.existsSync(path.join(OUT, d, 'lesson.json')))
  .map((d) => JSON.parse(fs.readFileSync(path.join(OUT, d, 'lesson.json'), 'utf8')))
  .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
const manifest = { format: 1, version: VERSION, solidcraft: SOLIDCRAFT, built: BUILT, lessons: inBundle.map((l) => l.id) };
fs.writeFileSync(path.join(OUT, 'content.json'), JSON.stringify(manifest, null, 1));
console.log(`\n${lessons.length} lessons built into ${path.relative(process.cwd(), OUT) || OUT}; ${withProblems} with problems, ${errors.length} errors`);
for (const e of errors) console.log(`error ${e}`);
process.exit(errors.length ? 1 : 0);
