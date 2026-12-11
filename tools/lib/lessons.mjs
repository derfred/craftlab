// Reading lessons: YAML through Ruby's standard library (the linter's only dependency too),
// front matter, and check.yaml with `checks_from` and `check_sets` resolved.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
export const LESSONS = path.join(ROOT, 'lessons');

const RUBY = `require 'yaml'; require 'json'; require 'date'
puts JSON.generate(YAML.safe_load(ARGF.read, aliases: true, permitted_classes: [Date, Symbol]))`;

export function parseYaml(text) {
  const out = execFileSync('ruby', ['-E', 'UTF-8:UTF-8', '-e', RUBY], { input: text, encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 << 20 });
  return JSON.parse(out);
}
export const loadYaml = (file) => parseYaml(fs.readFileSync(file, 'utf8'));

export function frontMatter(file) {
  const m = fs.readFileSync(file, 'utf8').match(/^---\n([\s\S]*?)\n---\n/);
  return m ? parseYaml(m[1]) : {};
}

/** Every lesson folder, as {dir, id, module, slug}. */
export function allLessons() {
  const out = [];
  for (const mod of fs.readdirSync(LESSONS).sort()) {
    const md = path.join(LESSONS, mod);
    if (!fs.statSync(md).isDirectory() || mod === 'handles') continue;
    for (const slug of fs.readdirSync(md).sort()) {
      const dir = path.join(md, slug);
      if (fs.existsSync(path.join(dir, 'lesson.md'))) out.push({ dir, module: mod, slug, id: `${mod === 'capstones' ? 'cap' : mod}.${slug}` });
    }
  }
  return out;
}
export const lessonDir = (id) => allLessons().find((l) => l.id === id)?.dir;

/** A lesson: front matter, check.yaml, and the resolved main check list. */
export function loadLesson(dir) {
  const fm = frontMatter(path.join(dir, 'lesson.md'));
  const check = fs.existsSync(path.join(dir, 'check.yaml')) ? loadYaml(path.join(dir, 'check.yaml')) : {};
  return { dir, fm, id: fm.id, check, checks: resolveChecks(check, dir) };
}

export function resolveChecks(check, dir, seen = new Set()) {
  let items = [];
  if (check.checks_from) {
    const from = typeof check.checks_from === 'object' ? check.checks_from.lesson : check.checks_from;
    const only = typeof check.checks_from === 'object' ? check.checks_from.only : check.only;
    if (seen.has(from)) throw new Error(`checks_from cycle at ${from}`);
    seen.add(from);
    const pdir = lessonDir(from);
    if (!pdir) throw new Error(`checks_from: no lesson ${from}`);
    const parent = loadYaml(path.join(pdir, 'check.yaml'));
    items = resolveChecks(parent, pdir, seen).filter((i) => !only || only.includes(i.id));
  }
  const sets = check.check_sets ?? {};
  for (const item of check.checks ?? []) {
    if (item.apply) {
      // Only the open design is graded here; a set applied to a hand-in is an `artifact`.
      if (item.on && item.on !== 'open_design') continue;
      for (const i of sets[item.apply] ?? []) items.push({ ...i, id: `${item.prefix ?? ''}${i.id}` });
      continue;
    }
    const at = items.findIndex((i) => i.id === item.id);
    if (at >= 0) items[at] = item; else items.push(item);
  }
  return items;
}
