// Building designs from a lesson's command scripts, foreign files and start folders with
// solidcraft-cli: the nightly runner's fixtures and the lesson build's starts and references.
//
//   const b = designBuilder({ cli, work })
//   b.build(script, lesson)      an .sc built from a command script (on the lesson's start when it
//                                needs one), or {error} / {unsupported}
//   b.startOf(lesson, value?)    the lesson's start (front matter `start`, or the value given) as an
//                                .sc or a foreign file, null for blank, or {error} / {unsupported}
//   b.isFolderStart(file)        whether an .sc is the `open` design of a built start folder
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { loadYaml } from './lessons.mjs';

/** The start a variant uses: front matter `start` is one value or a map per variant. */
export function startValue(fm, variant) {
  const s = fm.start;
  if (s && typeof s === 'object') return s[variant ?? 'by-hand'] ?? s['by-hand'] ?? Object.values(s)[0];
  return s;
}

export function designBuilder({ cli = process.env.SOLIDCRAFT_CLI ?? 'solidcraft-cli', work }) {
  const CLI = cli;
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
  function startOf(lesson, value = startValue(lesson.fm)) {
    const st = value;
    if (!st || st === 'blank') return null;
    if (st === 'start.json') return build(path.join(lesson.dir, 'start.json'), null);
    if (String(st).startsWith('file:')) return path.join(lesson.dir, st.slice(5));
    if (String(st).startsWith('folder:')) {
      const y = path.join(lesson.dir, st.slice(7), 'build.yaml');
      return fs.existsSync(y) ? buildFolder(y) : { unsupported: `start ${st} is a folder of files, not a design` };
    }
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
    const st = startValue(lesson.fm);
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

  return { build, startOf, buildFolder, isFolderStart: (f) => folderStarts.has(f) };
}
