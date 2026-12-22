// The lesson checker, v1. Pure: everything it knows about the design comes through `env`,
// so the same module runs in the web app, the desktop host and the nightly runner.
//
//   const result = await runCheck(checks, env)
//
// `checks` is a list of check items as in check.yaml (after `checks_from` and `check_sets`
// are resolved: see loadLesson in tools/lib/lessons.mjs). `env`:
//
//   exec(command, params)   one engine command on the learner's design. Only the read-only
//                           commands in READ_ONLY are ever sent.
//   copy()                  optional: a scratch copy of the design the checker may change,
//                           resolving to {exec, close}. Without it, kinds that need one are
//                           `skip` ("not available here").
//   design(what)            optional: the path of another design as an .sc file, for
//                           `compare` (what: reference | start | <file> | lesson:<id>).
//
// Each item comes back as {id, label, status, detail}: status is pass, fail (the design is
// wrong), error (the checker couldn't tell: try again) or skip (not checked here, with why).
// self_check items come back as `self`. lessons/check-kinds.yaml lists the kinds; the ones
// this version doesn't grade yet come back as skip "not checked yet".

export const VERSION = 1;

// Commands sent to the learner's design. Everything else goes to the copy.
export const READ_ONLY = new Set([
  'inspect.measure', 'parameters.list', 'parameters.users', 'inspect.parameter_variants', 'document.inspect',
  'inspect.holes', 'model.threads', 'model.faces', 'model.edges', 'sketch.inspect',
  'config.table', 'config.preview', 'timeline.export_script', 'named_selection.list', 'note.list',
  'weld.status', 'component.list',
]);

const COPY_ONLY_EXPECT = new Set(['bbox', 'center_of_mass', 'holes', 'faces', 'face_types', 'compare',
  'threads', 'cylinders', 'body_names', 'body_volumes', 'area', 'closed', 'parameters', 'sketch', 'history']);
const VARIANT_EXPECT = new Set(['volume', 'mass', 'body_count', 'rebuild', 'tol']);

// ── values ──────────────────────────────────────────────────────────────────────────────────
const num = (v) => {
  if (typeof v === 'number') return v;
  if (typeof v !== 'string') return NaN;
  const m = v.trim().match(/^([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s*(mm|deg|°|g|mm2|mm3|%)?$/i);
  return m ? Number(m[1]) : NaN;
};
const fmt = (x) => (typeof x === 'number' ? (Math.abs(x) >= 100 ? x.toFixed(2) : Number(x.toPrecision(6)).toString()) : JSON.stringify(x));

/** Within tolerance: "0.1%" relative, a number absolute. */
function within(measured, expected, tol, dflt) {
  const t = tol ?? dflt;
  if (typeof t === 'string' && t.trim().endsWith('%')) return Math.abs(measured - expected) <= Math.abs(expected) * num(t.replace('%', '')) / 100 + 1e-9;
  return Math.abs(measured - expected) <= num(t) + 1e-9;
}
const tolFor = (item, kind, dflt) => {
  const t = item.tol;
  if (t && typeof t === 'object') return t[kind] ?? dflt;
  return t ?? dflt;
};

class Fail extends Error {}
class Skip extends Error {}
const fail = (msg) => { throw new Fail(msg); };
const skip = (msg) => { throw new Skip(msg); };

// ── one design's facts, read lazily ─────────────────────────────────────────────────────────
class Facts {
  /** @param env  optional: the checker's env, for the copy the weld beads are measured on */
  constructor(exec, env) { this.exec = exec; this.env = env; this.cache = new Map(); }
  async get(cmd, params = {}) {
    const key = cmd + JSON.stringify(params);
    if (!this.cache.has(key)) this.cache.set(key, this.exec(cmd, params));
    return this.cache.get(key);
  }
  measure() { return this.get('inspect.measure'); }
  inspect() { return this.get('document.inspect'); }
  params() { return this.get('parameters.list'); }

  /** Bodies a selector names (undefined: every closed body). */
  async bodies(sel, { closedOnly = true } = {}) {
    const all = (await this.measure()).bodies ?? [];
    if (sel === undefined || sel === null) return closedOnly ? all.filter((b) => b.closed) : all;
    if (typeof sel === 'string') {
      const b = all.filter((x) => x.name === sel);
      if (!b.length) fail(`no body named ${sel} (there are: ${all.map((x) => x.name).join(', ') || 'none'})`);
      return b;
    }
    if (sel.name) return this.bodies(sel.name);
    if (sel.closed === true) return all.filter((b) => b.closed);
    if (sel.surface === true) return all.filter((b) => !b.closed);
    if (sel.created_by && /^weld\./.test(sel.created_by)) return this.weldBeads();
    if (sel.created_by) {
      const doc = await this.inspect();
      const last = sel.created_by.split('.').pop().replace(/_/g, '').toLowerCase();
      const types = new Map((doc.timeline ?? []).map((t) => [t.id, String(t.type).toLowerCase().replace(/[^a-z]/g, '')]));
      const names = new Set((doc.bodies ?? []).filter((b) => (types.get(b.feature) ?? '').includes(last)).map((b) => b.name));
      // A library part (pulley.insert, gear.insert) is a component of ordinary features, named
      // after the part unless the learner renamed it: its bodies are that component's.
      if (!names.size && /\.insert$/.test(sel.created_by)) {
        const noun = sel.created_by.split('.')[0].replace(/_/g, '').toLowerCase();
        for (const c of (await this.get('component.list')).components ?? []) {
          if (c.parent !== null && c.parent !== undefined && String(c.name).toLowerCase().replace(/[^a-z]/g, '').includes(noun)) for (const n of c.bodies ?? []) names.add(n);
        }
      }
      return all.filter((b) => names.has(b.name) && (sel.surface ? !b.closed : true));
    }
    if (sel.occurrence) skip('occurrence selectors need the assembly kinds (not checked yet)');
    fail(`unknown body selector ${JSON.stringify(sel)}`);
  }

  /** The weld beads: bodies whose feature is a weld's id (welds have no timeline feature). */
  async weldBeads() {
    const welds = (await this.get('weld.status')).welds ?? [];
    const ids = new Set(welds.map((w) => w.id));
    const names = new Set(((await this.inspect()).bodies ?? []).filter((b) => ids.has(b.feature)).map((b) => b.name));
    const beads = ((await this.measure()).bodies ?? []).filter((b) => names.has(b.name));
    if (beads.length || !welds.some((w) => w.status === 'built')) return beads;
    // SolidCraft 0.59.0 lays the beads when the design is evaluated, not when it is opened
    // from a file: a copy evaluated again (a parameter set to its own expression) has them.
    const p = ((await this.params()).parameters ?? []).find((x) => x.source === 'user');
    if (!this.env?.copy || !p) skip('the weld beads are not built on a design opened from a file (SolidCraft 0.59.0), and there is no copy to rebuild them on');
    const copy = await this.env.copy();
    try {
      await copy.exec('parameters.change', { name: p.name, expression: p.expression });
      const again = await new Facts(copy.exec).weldBeads();
      if (!again.length) skip('the welds are built but no bead body was found');
      return again;
    } finally { await copy.close(); }
  }
}

// ── the kinds ───────────────────────────────────────────────────────────────────────────────
const K = {};

K.body_count = async (v, item, f) => {
  if (typeof v === 'object') {
    const all = await f.bodies(item.body, { closedOnly: false });
    for (const [k, n] of Object.entries(v)) {
      const got = all.filter((b) => (k === 'solid' ? b.closed : !b.closed)).length;
      if (got !== n) fail(`${got} ${k} bodies, expected ${n}`);
    }
    return `${all.length} bodies`;
  }
  const got = (await f.bodies(item.body)).length;
  if (got !== v) fail(`${got} solid bodies, expected ${v}`);
  return `${got} solid ${got === 1 ? 'body' : 'bodies'}`;
};

const sumOf = (field, label, unit) => async (v, item, f, kind) => {
  const target = typeof v === 'object' ? v.value : v;
  const sel = typeof v === 'object' && v.body !== undefined ? v.body : item.body;
  const tol = (typeof v === 'object' ? v.tol : undefined) ?? tolFor(item, kind, '0.1%');
  const bodies = await f.bodies(sel);
  if (sel && typeof sel === 'object' && sel.each) {
    // The target holds for each selected body.
    if (!bodies.length) fail('no bodies to measure');
    for (const b of bodies) if (!within(b[field] ?? 0, target, tol)) fail(`${b.name}: ${label} ${fmt(b[field] ?? 0)} ${unit}, expected ${fmt(target)} ± ${tol}`);
    return `${bodies.length} bodies, each ${label} ${fmt(bodies[0][field])} ${unit}`;
  }
  const got = bodies.reduce((s, b) => s + (b[field] ?? 0), 0);
  if (!within(got, target, tol)) fail(`${label} ${fmt(got)} ${unit}, expected ${fmt(target)} ± ${tol}`);
  return `${label} ${fmt(got)} ${unit}`;
};
K.volume = sumOf('volume_mm3', 'volume', 'mm³');
K.area = sumOf('area_mm2', 'area', 'mm²');
K.mass = async (v, item, f, kind) => {
  if (item.material !== undefined) await K.material(item.material, item, f);
  return sumOf('mass_g', 'mass', 'g')(v, item, f, kind);
};

K.material = async (v, item, f) => {
  if (typeof v === 'string') {
    const bodies = await f.bodies(item.body);
    const wrong = bodies.filter((b) => b.material !== v);
    if (wrong.length) fail(`${wrong.map((b) => `${b.name} is ${b.material}`).join(', ')}, expected ${v}`);
    return `${v}`;
  }
  for (const [name, mat] of Object.entries(v)) {
    const [b] = await f.bodies(name);
    if (b.material !== mat) fail(`${name} is ${b.material}, expected ${mat}`);
  }
  return 'materials as specified';
};

function unionBox(bodies) {
  if (!bodies.length) fail('no bodies to measure');
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const b of bodies) for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], b.bbox.min[i]); max[i] = Math.max(max[i], b.bbox.max[i]); }
  return { min, max };
}
const vec = (a) => `(${a.map((x) => (x === null || x === undefined ? '·' : fmt(x))).join(', ')})`;
function matchVec(got, want, tol, what) {
  for (let i = 0; i < want.length; i++) {
    if (want[i] === null || want[i] === undefined) continue;
    if (!within(got[i], num(want[i]), tol)) fail(`${what} ${vec(got)}, expected ${vec(want)} ± ${tol}`);
  }
}
K.bbox = async (v, item, f, kind) => {
  const sel = Array.isArray(v) ? item.body : v.body ?? item.body;
  const box = unionBox(await f.bodies(sel));
  const tol = tolFor(item, kind, 0.01);
  if (Array.isArray(v)) {
    const size = box.max.map((x, i) => x - box.min[i]);
    if (item.orientation === 'any') {
      const a = [...size].sort((x, y) => x - y);
      const b = v.map(num).sort((x, y) => x - y);
      matchVec(a, b, tol, 'sizes');
    } else matchVec(size, v, tol, 'size');
    return `size ${vec(size)}`;
  }
  if (v.min) matchVec(box.min, v.min, tol, 'box from');
  if (v.max) matchVec(box.max, v.max, tol, 'box to');
  return `box ${vec(box.min)} to ${vec(box.max)}`;
};
K.center_of_mass = async (v, item, f, kind) => {
  const bodies = await f.bodies(v.body ?? item.body);
  const vol = bodies.reduce((s, b) => s + b.volume_mm3, 0);
  const c = [0, 1, 2].map((i) => bodies.reduce((s, b) => s + b.center_of_mass[i] * b.volume_mm3, 0) / vol);
  matchVec(c, v.at, v.tol ?? tolFor(item, kind, 0.01), 'centre of mass');
  return `centre of mass ${vec(c)}`;
};
K.face_types = async (v, item, f) => {
  const counts = {};
  for (const b of await f.bodies(item.body)) for (const [t, n] of Object.entries(b.face_types ?? {})) counts[t] = (counts[t] ?? 0) + n;
  for (const [t, n] of Object.entries(v)) if ((counts[t] ?? 0) !== n) fail(`${counts[t] ?? 0} ${t} faces, expected ${n}`);
  return Object.entries(counts).map(([t, n]) => `${n} ${t}`).join(', ');
};
K.faces = async (v, item, f) => {
  const got = (await f.bodies(item.body)).reduce((s, b) => s + b.faces, 0);
  if (got !== v) fail(`${got} faces, expected ${v}`);
  return `${got} faces`;
};
K.closed = async (v, item, f) => {
  const bodies = v === true ? await f.bodies(undefined, { closedOnly: false }) : await f.bodies(v, { closedOnly: false });
  const open = bodies.filter((b) => !b.closed);
  if (open.length) fail(`${open.map((b) => b.name).join(', ')} is not a closed solid`);
  return 'closed';
};
K.body_names = async (v, item, f) => {
  const names = (await f.bodies(undefined, { closedOnly: false })).map((b) => b.name);
  const include = Array.isArray(v) ? v : v.include ?? [];
  const missing = include.filter((n) => !names.includes(n));
  if (missing.length) fail(`no body named ${missing.join(', ')} (there are: ${names.join(', ')})`);
  if (v.equals) {
    const a = [...names].sort().join('|');
    if (a !== [...v.equals].sort().join('|')) fail(`bodies ${names.join(', ')}, expected exactly ${v.equals.join(', ')}`);
  }
  if (v.component_not) skip('component_not needs the assembly kinds (not checked yet)');
  return names.join(', ');
};
K.body_volumes = async (v, item, f, kind) => {
  const tol = tolFor(item, kind, '0.1%');
  for (const [name, want] of Object.entries(v)) {
    const got = (await f.bodies(name)).reduce((s, b) => s + b.volume_mm3, 0);
    if (!within(got, num(want), tol)) fail(`${name} ${fmt(got)} mm³, expected ${fmt(num(want))} ± ${tol}`);
  }
  return 'volumes as specified';
};

K.rebuild = async (v, item, f) => {
  const tl = (await f.inspect()).timeline ?? [];
  const failed = tl.filter((t) => t.error && !t.suppressed);
  const warned = tl.filter((t) => t.warning && !t.suppressed);
  if (failed.length) fail(`${failed.map((t) => `${t.name}: ${t.error}`).join('; ')}`);
  if (v === 'clean' && warned.length) fail(`${warned.map((t) => `${t.name}: ${t.warning}`).join('; ')}`);
  return 'rebuilds cleanly';
};

K.parameters = async (v, item, f, kind) => {
  const list = (await f.params()).parameters ?? [];
  const user = new Map(list.filter((p) => p.source === 'user').map((p) => [p.name, p]));
  const out = [];
  for (const name of v.required ?? []) {
    // A renamed sketch dimension counts: its source stays "sketch".
    const p = user.get(name) ?? list.find((x) => x.name === name);
    if (!p) fail(`no parameter ${name}${user.size ? ` (there are: ${[...user.keys()].join(', ')})` : ''}`);
    if (v.must_drive && !(await drives(f, p, user))) fail(`${name} = ${p.expression} drives nothing: no feature or dimension uses it`);
  }
  if (v.required) out.push(`${v.required.length} parameters${v.must_drive ? ', all used' : ''}`);
  for (const [name, want] of Object.entries(v.values ?? {})) {
    const p = user.get(name) ?? list.find((x) => x.name === name);
    if (!p) fail(`no parameter ${name}`);
    if (!within(p.value, num(want), tolFor(item, kind, 1e-6))) fail(`${name} = ${p.expression}, expected ${want}`);
    out.push(`${name} = ${p.expression}`);
  }
  for (const [name, unit] of Object.entries(v.unit ?? {})) {
    const p = user.get(name) ?? list.find((x) => x.name === name);
    if (!p) fail(`no parameter ${name}`);
    if ((p.unit ?? '') !== unit) fail(`${name} has unit "${p.unit ?? ''}", expected "${unit}"`);
  }
  if (v.ranges) skip('stated ranges are swept by the analysis kinds (not checked yet)');
  return out.join('; ') || 'parameters as specified';
};

// SolidCraft's `used_by` misses expressions in some feature inputs (a cylinder's or a hole's
// position). `parameters.users` asks the document which features a parameter drives, through
// other parameters too; failing that, a parameter drives the model when a timeline step's
// parameters name it, directly or through another parameter that does. The command script isn't
// available for every design (#886): then the document's answer stands, and without one the
// checker can't tell (skip).
// The uses of a parameter (parameters.users) that shape the model; a configuration column, a
// BOM quantity or a part number don't.
const GEOMETRY_USERS = new Set(['feature', 'dimension', 'joint', 'rule', 'mirror', 'occurrence']);
async function drives(f, p, user, seen = new Set()) {
  if ((p.used_by ?? []).length) return true;
  if (seen.has(p.name)) return false;
  seen.add(p.name);
  let users = null;
  try { users = await f.get('parameters.users', { name: p.name }); } catch { /* an older SolidCraft */ }
  if (users) {
    if ((users.drives ?? []).length || (users.users ?? []).some((u) => GEOMETRY_USERS.has(u.type))) return true;
    for (const u of users.users ?? []) {
      const q = u.type === 'parameter' && user.get(u.name);
      if (q && (await drives(f, q, user, seen))) return true;
    }
  }
  let script;
  try { script = (await f.get('timeline.export_script')).script?.commands ?? []; } catch (e) {
    if (users) return false;
    skip(`can't tell whether ${p.name} drives the model: ${String(e?.message ?? e).slice(0, 200)}`);
  }
  const re = new RegExp(`(^|[^A-Za-z0-9_])${p.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z0-9_]|$)`);
  for (const c of script) {
    if (c.command === 'parameters.add') {
      const q = user.get(c.params?.name);
      if (q && q.name !== p.name && re.test(String(c.params?.expression ?? '')) && (await drives(f, q, user, seen))) return true;
      continue;
    }
    // Configuration tables and parameter commands name parameters without driving geometry.
    if (/^(config|parameters)\./.test(c.command)) continue;
    if (re.test(JSON.stringify(c.params ?? {}).replace(/"[a-z_]+":/g, ' '))) return true;
  }
  return false;
}

K.sketch = async (v, item, f) => {
  const sketches = (await f.inspect()).sketches ?? [];
  const chosen = v.name ? sketches.filter((s) => s.name === v.name) : sketches.filter((s) => s.profiles > 0);
  if (v.name && !chosen.length) fail(`no sketch named ${v.name}`);
  if (!chosen.length) fail('no sketch with a closed profile');
  const loose = chosen.filter((s) => s.dof > (v.dof ?? 0));
  if (loose.length) fail(`${loose.map((s) => `${s.name} has ${s.dof} degrees of freedom left`).join('; ')}`);
  return `${chosen.length} sketch${chosen.length > 1 ? 'es' : ''} fully constrained`;
};

K.sketch_profile = async (v, item, f, kind) => {
  const sketches = (await f.inspect()).sketches ?? [];
  const names = v.name ? [v.name] : sketches.filter((s) => s.profiles > 0).map((s) => s.name);
  const tol = v.tol ?? tolFor(item, kind, '0.1%');
  const seen = [];
  for (const name of names) {
    const s = await f.get('sketch.inspect', { sketch: name });
    for (const p of s.profiles ?? []) {
      const area = p.area ?? p.area_mm2;
      const h = p.holes ?? p.inner_loops ?? (p.loops ? p.loops.length - 1 : undefined);
      const holes = Array.isArray(h) ? h.length : h;
      seen.push(`${fmt(area)} mm² with ${holes} holes`);
      if (within(area, num(v.area), tol) && (v.holes === undefined || holes === v.holes)) return `profile ${fmt(area)} mm², ${holes} holes`;
    }
  }
  fail(`no profile of ${fmt(num(v.area))} mm²${v.holes !== undefined ? ` with ${v.holes} holes` : ''} (found: ${seen.join('; ') || 'none'})`);
};

K.holes = async (v, item, f, kind) => {
  let holes = (await f.get('inspect.holes')).holes ?? [];
  const tol = tolFor(item, kind, 0.01);
  if (v.diameter !== undefined) holes = holes.filter((h) => within(h.diameter, num(v.diameter), tol));
  if (v.through !== undefined) holes = holes.filter((h) => h.through === v.through);
  if (v.depth !== undefined) holes = holes.filter((h) => within(h.depth, num(v.depth), tol));
  const what = `${v.diameter !== undefined ? `Ø${v.diameter} ` : ''}${v.through ? 'through ' : ''}holes`;
  if (v.count !== undefined && holes.length !== v.count) fail(`${holes.length} ${what}, expected ${v.count}`);
  for (const c of v.centres ?? []) {
    const hit = holes.some((h) => c.every((x, i) => x === null || x === undefined || Math.abs(h.center[i] - num(x)) <= Math.max(num(tol), 0.01)));
    if (!hit) fail(`no ${what.trim().replace(/s$/, '')} at ${vec(c)} (found: ${holes.map((h) => vec(h.center)).join(', ') || 'none'})`);
  }
  return `${holes.length} ${what}`;
};

K.threads = async (v, item, f) => {
  let t = (await f.get('model.threads')).threads ?? [];
  if (v.designation) t = t.filter((x) => x.designation === v.designation);
  if (v.internal !== undefined) t = t.filter((x) => x.internal === v.internal);
  if (v.count !== undefined && t.length !== v.count) fail(`${t.length} ${v.designation ?? ''} threads, expected ${v.count}`);
  if (v.span_from_free_end !== undefined || v.axis_point !== undefined) {
    // The span is checked as the thread's length along its axis.
    for (const x of t) {
      const len = Math.abs(x.end - x.start);
      const want = Array.isArray(v.span_from_free_end) ? Math.abs(num(v.span_from_free_end[1]) - num(v.span_from_free_end[0])) : num(v.span_from_free_end);
      if (Number.isFinite(want) && !within(len, want, 0.01)) fail(`thread ${x.designation} is ${fmt(len)} mm long, expected ${fmt(want)}`);
    }
  }
  return `${t.length} thread${t.length === 1 ? '' : 's'}`;
};

K.cylinders = async (v, item, f) => {
  const faces = [];
  for (const b of await f.bodies(item.body)) faces.push(...((await f.get('model.faces', { body: b.name })).faces ?? []));
  const cyl = faces.filter((x) => x.surface_type === 'cylinder');
  const tol = num(tolFor(item, 'cylinders', 0.01));
  // Positions may be expressions of the design's own parameters ("length/2"): the reference's
  // positions follow the learner's values.
  const values = Object.fromEntries(((await f.params()).parameters ?? []).map((p) => [p.name, p.value]));
  const coord = (x) => {
    if (x === null || typeof x === 'number') return x;
    const s = String(x).replace(/[A-Za-z_][A-Za-z0-9_]*/g, (n) => (n in values ? `(${values[n]})` : n));
    if (!/^[\d\s.+\-*/()]+$/.test(s)) fail(`can't evaluate the position ${x}`);
    return Function(`return (${s})`)();
  };
  for (const want of v) {
    const r = want.diameter === undefined ? null : num(want.diameter) / 2;
    const at = want.at && want.at.map((p) => p && p.map(coord));
    const axis = { X: 0, Y: 1, Z: 2 }[String(want.axis ?? '').toUpperCase().replace(/^[+-]/, '')];
    const ok = (at ?? [null]).every((p) => cyl.some((c) => {
      const cr = c.radius ?? c.cylinder?.radius;
      if (cr === undefined || (r !== null && Math.abs(cr - r) > tol)) return false;
      const ax = c.axis ?? c.cylinder?.axis;
      if (axis !== undefined && ax && Math.abs(Math.abs(ax[axis]) - 1) > 1e-3) return false;
      if (!p) return true;
      const o = c.axis_point ?? c.cylinder?.origin ?? c.centroid;
      return p.every((x, i) => x === null || i === axis || Math.abs(o[i] - x) <= Math.max(tol, 0.01));
    }));
    if (!ok) fail(`no ${want.diameter === undefined ? '' : `Ø${want.diameter} `}cylinder${want.axis ? ` along ${want.axis}` : ''}${at ? ` at ${at.map(vec).join(', ')}` : ''}`);
  }
  return `${cyl.length} cylindrical faces`;
};

// A feature type as the timeline reports it (BossFeature) or as the command that makes it
// (plastic.boss): both name the same features.
const normType = (x) => String(x).split('.').pop().toLowerCase().replace(/[^a-z]/g, '').replace(/feature$/, '');
const typeIs = (t, want) => t.type === want || normType(t.type) === normType(want);

K.history = async (v, item, f) => {
  const doc = await f.inspect();
  const tl = doc.timeline ?? [];
  const names = tl.map((t) => t.name);
  const has = (x) => tl.some((t) => (typeof x === 'object' ? (x.id === undefined || t.id === x.id) && (x.name === undefined || t.name === x.name) : t.name === x || typeIs(t, x)));
  if (v.names) {
    const want = v.names;
    if (names.join('|') !== want.join('|')) fail(`the history is ${names.join(', ')}; expected ${want.join(', ')}`);
  }
  for (const n of v.names_include ?? []) if (!names.includes(n)) fail(`no feature named ${n} (the history: ${names.join(', ')})`);
  for (const x of v.present ?? []) if (!has(x)) fail(`no ${typeof x === 'object' ? JSON.stringify(x) : x} in the history`);
  for (const x of v.absent ?? []) if (has(x)) fail(`${typeof x === 'object' ? x.name ?? x.id : x} is still in the history`);
  if (v.count) {
    const got = tl.filter((t) => typeIs(t, v.count.type)).length;
    if (got !== v.count.equals) fail(`${got} ${v.count.type} features, expected ${v.count.equals}`);
  }
  if (v.rolled_back === 'none' && tl.some((t) => t.rolled_back)) fail(`the history is rolled back (marker at ${doc.marker} of ${tl.length})`);
  if (v.marker !== undefined) {
    const at = v.marker === 'end' ? tl.length : typeof v.marker === 'number' ? v.marker : tl.findIndex((t) => t.name === v.marker) + 1;
    const pos = tl.filter((t) => !t.rolled_back).length;
    if (pos !== at) fail(`the marker is after ${tl[pos - 1]?.name ?? 'nothing'}, expected after ${v.marker === 'end' ? 'the last feature' : v.marker}`);
  }
  if (v.redo !== undefined && doc.redo !== v.redo) fail(`${doc.redo} steps to redo, expected ${v.redo}`);
  if (v.folders || v.feature) skip(`history ${v.folders ? 'folders' : 'feature parameters'} are not checked yet`);
  return `${tl.length} features`;
};

K.unchanged = async (v, item, f, kind, env) => {
  if (!env.design) skip('needs the start design (not available here)');
  const file = await env.design(v.from ?? 'start');
  if (!file) skip(`no ${v.from ?? 'start'} design here`);
  const start = await env.open(file);
  try {
    const sf = new Facts(start.exec);
    const ignore = (v.ignore ?? []).map(String);
    const ignored = (name) => ignore.some((p) => p.startsWith('parameter:') && new RegExp(`^${p.slice(10).replace(/\*/g, '.*')}$`).test(name));
    const compare = v.compare ?? ['script', 'parameters', 'shape'];
    if (compare.includes('script')) {
      const clean = (s) => (s.script?.commands ?? []).filter((c) => !(c.command === 'parameters.add' && ignored(c.params?.name)))
        .map((c) => (ignore.includes('parameter_comments') && c.params ? { ...c, params: { ...c.params, comment: undefined } } : c));
      const a = JSON.stringify(clean(await f.get('timeline.export_script')));
      const b = JSON.stringify(clean(await sf.get('timeline.export_script')));
      if (a !== b) fail('the history differs from the start');
    }
    if (compare.includes('parameters')) {
      const ps = (x) => (x.parameters ?? []).filter((p) => p.source === 'user' && !ignored(p.name)).map((p) => `${p.name}=${p.expression}`).sort().join(', ');
      const a = ps(await f.params());
      const b = ps(await sf.params());
      if (a !== b) fail(`parameters ${a}; at the start ${b}`);
    }
    if (compare.includes('shape')) {
      const a = (await f.measure()).total;
      const b = (await sf.measure()).total;
      if (!within(a.volume_mm3, b.volume_mm3, '0.001%')) fail(`volume ${fmt(a.volume_mm3)} mm³; at the start ${fmt(b.volume_mm3)} mm³`);
    }
    return 'as it started';
  } finally { start.close(); }
};

K.answer = async (v, item, f, kind) => {
  if (v.param && v.value !== undefined) {
    const p = ((await f.params()).parameters ?? []).find((x) => x.name === v.param);
    if (!p) fail(`no parameter ${v.param}: write the answer as a user parameter of that name`);
    if (!within(p.value, num(v.value), v.tol ?? tolFor(item, kind, 1e-6))) fail(`${v.param} = ${p.expression}, expected ${v.value}${v.unit ? ` ${v.unit}` : ''}`);
    return `${v.param} = ${p.expression}`;
  }
  skip('review answers (findings, selections, measured answers) are not checked yet');
};

K.self_check = async () => 'self';

// ── kinds that rebuild the design at other values ───────────────────────────────────────────
function changedValues(change, params) {
  const out = {};
  for (const [name, raw] of Object.entries(change)) {
    const s = String(raw).trim();
    const rel = s.match(/^([+-])\s*(\d.*)$/);
    if (rel) {
      const p = params.find((x) => x.name === name);
      if (!p) fail(`no parameter ${name} to change`);
      const unit = s.replace(/^[+-]\s*[\d.]+\s*/, '') || p.unit || '';
      out[name] = `${p.value + (rel[1] === '-' ? -1 : 1) * num(rel[2])} ${unit}`.trim();
    } else out[name] = s;
  }
  return out;
}

async function evaluate(expect, item, facts, env) {
  // Several kinds at once (an `expect`); the first failure is the item's.
  const notes = [];
  for (const [kind, v] of Object.entries(expect)) {
    if (kind === 'tol' || kind === 'body') continue;
    if (!K[kind]) skip(`${kind} is not checked yet`);
    const sub = { ...item, body: expect.body ?? item.body, tol: expect.tol ?? item.tol };
    const val = v && typeof v === 'object' && !Array.isArray(v) && 'expect' in v ? (({ expect: _, ...rest }) => rest)(v) : v;
    notes.push(await K[kind](val, sub, facts, kind, env));
  }
  return notes.filter((n) => n && n !== 'self').join('; ');
}

K.change = async (v, item, f, kind, env) => {
  const params = (await f.params()).parameters ?? [];
  // Any parameter by name: a renamed sketch dimension keeps source "sketch".
  const missing = Object.keys(v).filter((n) => !params.some((p) => p.name === n));
  if (missing.length) fail(`no parameter ${missing.join(', ')} to change: the change test needs it`);
  const set = changedValues(v, params);
  const expect = item.expect ?? {};
  // The variants' metrics are the whole design's: a volume or mass of chosen bodies is measured
  // on a copy.
  const chosen = (x) => x && typeof x === 'object' && x.body !== undefined;
  const live = Object.keys(expect).every((k) => VARIANT_EXPECT.has(k)) && expect.body === undefined
    && !chosen(expect.volume) && !chosen(expect.mass);
  if (live) {
    const r = await f.exec('inspect.parameter_variants', { variants: [{ name: 'change', set }] });
    const res = r.results?.[0];
    if (!res) fail('the change test returned nothing');
    const d = res.diagnostics ?? {};
    const failed = [...(d.failed ?? []), ...(d.sketches_failed ?? [])];
    if (!res.ok || failed.length) fail(`at ${describe(set)} the design fails to rebuild${failed.length ? `: ${JSON.stringify(failed).slice(0, 200)}` : ''}`);
    if (expect.rebuild === 'clean' && ((d.warned ?? []).length || (d.sketches_flipped ?? []).length)) fail(`at ${describe(set)} the rebuild warns: ${JSON.stringify([...(d.warned ?? []), ...(d.sketches_flipped ?? [])]).slice(0, 200)}`);
    const m = res.metrics ?? {};
    const tol = (k, dflt) => tolFor({ tol: expect.tol ?? item.tol }, k, dflt);
    if (expect.volume !== undefined && !within(m.volume_mm3, num(expect.volume?.value ?? expect.volume), tol('volume', '0.1%'))) fail(`at ${describe(set)}: volume ${fmt(m.volume_mm3)} mm³, expected ${fmt(num(expect.volume?.value ?? expect.volume))}`);
    if (expect.mass !== undefined && !within(m.mass_g, num(expect.mass?.value ?? expect.mass), tol('mass', '0.1%'))) fail(`at ${describe(set)}: mass ${fmt(m.mass_g)} g, expected ${fmt(num(expect.mass?.value ?? expect.mass))}`);
    if (expect.body_count !== undefined && m.bodies !== expect.body_count) fail(`at ${describe(set)}: ${m.bodies} bodies, expected ${expect.body_count}`);
    return `at ${describe(set)}: volume ${fmt(m.volume_mm3)} mm³`;
  }
  if (!env.copy) skip('checking positions after a change needs a scratch copy (not available here)');
  const copy = await env.copy();
  try {
    for (const [name, expression] of Object.entries(set)) await copy.exec('parameters.change', { name, expression });
    const cf = new Facts(copy.exec);
    cf.changed = set;
    return `at ${describe(set)}: ${await evaluate(expect, item, cf, { ...env, changed: set })}`;
  } finally { await copy.close(); }
};
const describe = (set) => Object.entries(set).map(([k, x]) => `${k} = ${x}`).join(', ');

K.compare = async (v, item, f, kind, env) => {
  if (!env.copy || !env.design) skip('comparing needs a scratch copy (not available here)');
  const path = await env.design(v.with ?? 'reference');
  if (!path) skip(`no design for ${v.with ?? 'reference'}`);
  // The other design at this design's values (its parameters by name), or at `at`.
  const mine = new Map(((await f.params()).parameters ?? []).filter((p) => p.source === 'user').map((p) => [p.name, p.expression]));
  const copy = await env.copy();
  try {
    if (f.changed) for (const [name, expression] of Object.entries(f.changed)) await copy.exec('parameters.change', { name, expression });
    const parameters = { ...Object.fromEntries(mine), ...(f.changed ?? {}), ...(v.at ?? {}) };
    let ins;
    // A foreign file (start.step, a scan mesh) is imported as it is; a design is inserted at our values.
    const foreign = /\.(step|stp)$/i.test(path) ? 'file.insert_step' : /\.(stl|obj|3mf)$/i.test(path) ? 'file.insert_mesh' : null;
    if (foreign) ins = await copy.exec(foreign, { path });
    else try {
      ins = await copy.exec('component.insert_design', { path, name: 'Reference', parameters });
    } catch (e) {
      // Parameters the other design doesn't have are refused: insert with only the shared ones.
      ins = await copy.exec('component.insert_design', { path, name: 'Reference' });
    }
    const theirs = ins.created_bodies ?? [];
    const mineBodies = (await f.bodies(v.body ?? item.body)).map((b) => b.name);
    if (mineBodies.length !== 1 || theirs.length !== 1) {
      if (mineBodies.length !== theirs.length) fail(`${mineBodies.length} bodies here, ${theirs.length} in the ${v.with ?? 'reference'}`);
    }
    const maxDev = num(v.max_deviation ?? 0.01);
    const out = [];
    for (let i = 0; i < mineBodies.length; i++) {
      const a = mineBodies[i];
      const b = theirs.find((n) => n.replace(/ \(\d+\)$/, '') === a) ?? theirs[i];
      const r = await copy.exec('inspect.compare', { a, b, tolerance: Math.max(0.001, Math.min(10, maxDev)), color: false });
      const dev = r.deviation?.max_mm ?? Infinity;
      if (dev > maxDev) {
        const d = r.difference ?? {};
        fail(`${a} differs from the ${v.with ?? 'reference'} by up to ${fmt(dev)} mm (volume ${fmt(d.volume_mm3 ?? 0)} mm³ different${r.deviation?.a_to_b?.at ? `, near ${vec(r.deviation.a_to_b.at)}` : ''})`);
      }
      out.push(`${a} within ${fmt(dev)} mm`);
    }
    return out.join('; ');
  } finally { await copy.close(); }
};

K.config = async (v, item, f, kind, env) => {
  const table = await f.get('config.table');
  if (v.table) {
    const t = v.table;
    if (t.columns) {
      const missing = t.columns.filter((c) => !table.columns.includes(c));
      if (missing.length) fail(`the table has no column ${missing.join(', ')} (columns: ${table.columns.join(', ')})`);
    }
    for (const pat of t.columns_include ?? []) {
      const re = new RegExp(`^${pat.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
      if (!table.columns.some((c) => re.test(c))) fail(`no column like ${pat}`);
    }
    const names = (table.rows ?? []).map((r) => r.name);
    if (t.rows) {
      const missing = t.rows.filter((r) => !names.includes(r));
      if (missing.length) fail(`no row ${missing.join(', ')} (rows: ${names.join(', ')})`);
      if (t.order && names.filter((n) => t.rows.includes(n)).join('|') !== t.rows.join('|')) fail(`rows in the order ${names.join(', ')}, expected ${t.rows.join(', ')}`);
    }
    if (t.active && table.active !== t.active) fail(`the active row is ${table.active}, expected ${t.active}`);
    return `${table.columns.length} columns, ${names.length} rows`;
  }
  const rows = v.row ? [v.row] : v.rows === 'all' ? (table.rows ?? []).map((r) => r.name) : [];
  if (!rows.length) fail('the configuration table has no rows');
  const out = [];
  for (const row of rows) {
    if (!(table.rows ?? []).some((r) => r.name === row)) fail(`no row ${row}`);
    const prev = await f.get('config.preview', { row });
    if ((prev.errors ?? []).length) fail(`row ${row}: ${JSON.stringify(prev.errors).slice(0, 200)}`);
    const set = Object.fromEntries((prev.parameters ?? []).filter((p) => p.source === 'user').map((p) => [p.name, p.expression]));
    const expect = { ...(item.expect ?? {}), ...(v.expect_each?.[row] ?? {}) };
    if (v.tol !== undefined && expect.tol === undefined) expect.tol = v.tol;
    const r = await K.change(set, { ...item, expect }, f, 'change', env);
    out.push(`${row}: ${r.replace(/^at .*?: /, '')}`);
  }
  return out.join('; ');
};

// Welds: weld.status says where each stands (built, no_longer_fits, lost…), weld.export what it is
// (type, and each side's size: a fillet's throat `a`). Beads are display only since SolidCraft 0.6x:
// they are not bodies, so a weld's size is read from the weld, not measured.
K.welds = async (v, item, f) => {
  const status = (await f.get('weld.status')).welds ?? [];
  if (v.count !== undefined && status.length !== v.count) fail(`${status.length} welds, expected ${v.count}`);
  if (v.status !== undefined) {
    const off = status.filter((w) => w.status !== v.status);
    if (off.length) fail(off.map((w) => `${w.number} is ${w.status}${w.why ? ` (${w.why})` : ''}`).join('; '));
  }
  let welds = [];
  if (v.type !== undefined || v.size !== undefined) {
    // weld.export can write a file (given a path), so it isn't sent to the learner's design: it
    // runs on the checker's copy.
    if (!f.env?.copy) skip('weld types and sizes are read on a copy of the design, and there is none here');
    const copy = await f.env.copy();
    let ex;
    try { ex = await copy.exec('weld.export', { format: 'json' }); } finally { await copy.close(); }
    welds = (typeof ex.text === 'string' ? JSON.parse(ex.text) : ex).welds ?? [];
    if (!welds.length && status.length) skip('weld.export lists no welds');
  }
  if (v.type !== undefined) {
    const off = welds.filter((w) => w.weld_type !== v.type);
    if (off.length) fail(off.map((w) => `W${w.number} is a ${w.weld_type} weld`).join('; ') + `, expected ${v.type}`);
  }
  if (v.size !== undefined) {
    const want = parseFloat(String(v.size));
    const off = welds.filter((w) => !(w.sides ?? []).length || (w.sides ?? []).some((sd) => Math.abs(Number(sd.size?.a) - want) > 1e-6));
    if (off.length) fail(off.map((w) => `W${w.number} has a = ${(w.sides ?? []).map((sd) => sd.size?.a).join('/') || 'none'} mm`).join('; ') + `, expected ${want} mm`);
  }
  const parts = [`${status.length} welds`];
  if (v.status !== undefined) parts.push(`all ${v.status}`);
  if (v.type !== undefined) parts.push(`all ${v.type}`);
  if (v.size !== undefined) parts.push(`a = ${parseFloat(String(v.size))} mm`);
  return parts.join(', ');
};

// Kinds this version doesn't grade come back as skip.
for (const kind of ['coaxial', 'config_probe', 'clouds', 'interference', 'clearance', 'overlap', 'contains', 'draft',
  'continuity', 'machinability', 'thickness', 'cloud_deviation', 'links', 'components', 'grounded', 'joints', 'couplings',
  'gear_ratio', 'dof', 'joints_solved', 'joint_value', 'study', 'trace', 'plot', 'contact_sets', 'sweep', 'motion_clear',
  'exploded', 'flat_pattern', 'sheet_rule', 'dxf', 'plastic_rule', 'drawing_views', 'drawing_dimensions',
  'drawing_check', 'title_block', 'appearance', 'render_setup', 'print_faces', 'gdt', 'assistant', 'assistant_reply',
  'assistant_transcript', 'artifact']) {
  K[kind] = async () => skip(`${kind} is not checked yet`);
}

// ── running ────────────────────────────────────────────────────────────────────────────────
const MODIFIERS = new Set(['id', 'label', 'tol', 'derive', 'sanity', 'note', 'body', 'orientation', 'expect', 'timeout_s', 'budget_s']);
const COMPANIONS = { mass: ['material'] };

export function kindOf(item) {
  let kinds = Object.keys(item).filter((k) => !MODIFIERS.has(k));
  if (kinds.length > 1) kinds = kinds.filter((k) => !kinds.some((o) => (COMPANIONS[o] ?? []).includes(k)));
  return kinds[0];
}

/**
 * @param {object[]} checks  check items
 * @param {{exec: Function, copy?: Function, open?: Function, design?: Function}} env
 */
export async function runCheck(checks, env) {
  const exec = (cmd, params) => {
    if (!READ_ONLY.has(cmd)) throw new Error(`the checker may not run ${cmd} on the learner's design`);
    return env.exec(cmd, params);
  };
  const facts = new Facts(exec, env);
  const items = [];
  for (const item of checks) {
    const kind = kindOf(item);
    const out = { id: String(item.id), label: item.label, kind };
    try {
      if (!K[kind]) skip(`unknown kind ${kind}`);
      const detail = await K[kind](item[kind], item, facts, kind, env);
      if (detail === 'self') Object.assign(out, { status: 'self', detail: 'ticked by the learner' });
      else Object.assign(out, { status: 'pass', detail });
    } catch (e) {
      if (e instanceof Fail) Object.assign(out, { status: 'fail', detail: e.message });
      else if (e instanceof Skip) Object.assign(out, { status: 'skip', detail: e.message });
      else Object.assign(out, { status: 'error', detail: String(e?.message ?? e).slice(0, 400) });
    }
    items.push(out);
  }
  const graded = items.filter((i) => i.status === 'pass' || i.status === 'fail' || i.status === 'error');
  return { passed: graded.every((i) => i.status === 'pass'), items };
}
