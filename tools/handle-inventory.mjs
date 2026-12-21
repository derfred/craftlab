#!/usr/bin/env node
// Dumps the SolidCraft desktop app's UI handles: every ribbon tab's buttons, the panels the
// scripts use, and the dialog of every command the scripts open (or a given list). Scripts and
// the linter check their targets against the result, so a renamed handle is caught without
// recording anything.
//
//   node tools/handle-inventory.mjs [--out build/handles/solidcraft-<version>.json]
//                                   [--commands a,b,c [--merge]] [--lessons lessons]
//
// --merge updates only the listed commands in an existing inventory; --surfaces redoes only
// the ribbon and panels.
//
// Needs Xvfb and the desktop binary (SOLIDCRAFT_APP or `solidcraft` on PATH); extra shared
// libraries through SOLIDCRAFT_LD_LIBRARY_PATH, as tools/record-demo.mjs.
import { spawn, execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { freeDisplay } from './lib/app.mjs';

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : dflt;
};
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const LESSONS = path.resolve(opt('lessons', path.join(ROOT, 'lessons')));
const APP = process.env.SOLIDCRAFT_APP ?? 'solidcraft';
const WIDTH = 1600;
const HEIGHT = 1000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── control channel ──────────────────────────────────────────────────────────────────────
class Control {
  constructor(port, token) { Object.assign(this, { port, token, nextId: 1, pending: new Map(), buf: '' }); }
  connect() {
    return new Promise((resolve, reject) => {
      this.sock = net.createConnection({ host: '127.0.0.1', port: this.port }, resolve);
      this.sock.once('error', reject);
      this.sock.setEncoding('utf8');
      this.sock.on('data', (chunk) => {
        this.buf += chunk;
        let nl;
        while ((nl = this.buf.indexOf('\n')) >= 0) {
          const line = this.buf.slice(0, nl);
          this.buf = this.buf.slice(nl + 1);
          let msg;
          try { msg = JSON.parse(line); } catch { continue; }
          const w = this.pending.get(msg.id);
          if (!w) continue;
          this.pending.delete(msg.id);
          msg.ok ? w.resolve(msg.result) : w.reject(new Error(typeof msg.error === 'string' ? msg.error : JSON.stringify(msg.error)));
        }
      });
    });
  }
  request(method, params = {}, timeoutMs = 60_000) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => { this.pending.delete(id); reject(new Error(`${method}: timeout`)); }, timeoutMs);
      this.pending.set(id, { resolve: (v) => { clearTimeout(t); resolve(v); }, reject: (e) => { clearTimeout(t); reject(e); } });
      this.sock.write(JSON.stringify({ id, method, params, token: this.token }) + '\n');
    });
  }
  execute(command, params = {}) { return this.request('engine.execute', { command, params }); }
}

// ── what to inventory ────────────────────────────────────────────────────────────────────
function scriptCommands() {
  // `open: <command>` / `open: {command}` in every script.yaml; a light text scan keeps this
  // free of a YAML dependency.
  const out = new Set();
  for (const mod of fs.readdirSync(LESSONS)) {
    const md = path.join(LESSONS, mod);
    if (!fs.statSync(md).isDirectory()) continue;
    for (const l of fs.readdirSync(md)) {
      const f = path.join(md, l, 'script.yaml');
      if (!fs.existsSync(f)) continue;
      const text = fs.readFileSync(f, 'utf8');
      for (const m of text.matchAll(/\bopen:\s*(?:\{\s*command:\s*)?["']?([a-z_][a-z0-9_.]*)/g)) out.add(m[1]);
    }
  }
  return [...out].sort();
}

// Which design a command's dialog needs. Tried in this order; the first that opens a dialog wins.
function stagesFor(cmd) {
  if (/^sketch\./.test(cmd) && !['sketch.create', 'sketch.insert_dxf', 'sketch.inspect'].includes(cmd)) return ['sketch', 'body'];
  if (/^(joint|motion|contact|explode|occurrence|gear|pulley|shaft_spline)\./.test(cmd)) return ['assembly', 'body'];
  if (/^drawing\./.test(cmd) && cmd !== 'drawing.create') return ['drawing', 'body'];
  return ['body', 'blank'];
}

const STAGES = {
  blank: [],
  body: [
    ['parameters.add', { name: 'width', expression: '40 mm' }],
    ['solid.box', { length: 'width', width: 30, height: 10, body_name: 'Block' }],
  ],
  sketch: [
    ['sketch.create', { plane: 'XY', name: 'Sk' }],
    ['sketch.rectangle.two_point', { sketch: 'Sk', p0: [0, 0], p1: [40, 30] }],
  ],
  assembly: [
    ['component.create', { name: 'A', activate: true }],
    ['solid.box', { length: 20, width: 20, height: 10 }],
    ['component.activate', { component: 'root' }],
    ['component.create', { name: 'B', activate: true }],
    ['solid.box', { length: 20, width: 20, height: 10, corner: [30, 0, 0] }],
    ['component.activate', { component: 'root' }],
    ['occurrence.ground', { occurrence: 'A:1', grounded: true }],
    ['joint.create', { type: 'revolute', name: 'Hinge', flip: true,
      a: { occurrence: 'A:1', point: [25, 10, 5], z: [1, 0, 0] },
      b: { occurrence: 'B:1', point: [25, 10, 5], z: [1, 0, 0] } }],
  ],
  drawing: [
    ['solid.box', { length: 40, width: 30, height: 10, body_name: 'Block' }],
    ['drawing.create', { name: 'Drawing1', standard_views: true }],
  ],
};

// ── run ──────────────────────────────────────────────────────────────────────────────────
async function main() {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'handle-inventory-'));
  const kids = [];
  const cleanup = () => { for (const k of kids.reverse()) if (k.exitCode === null) k.kill('SIGTERM'); fs.rmSync(work, { recursive: true, force: true }); };
  process.on('exit', cleanup);
  process.on('SIGINT', () => process.exit(130));

  const display = freeDisplay();
  kids.push(spawn('Xvfb', [`:${display}`, '-screen', '0', `${WIDTH}x${HEIGHT}x24`, '-nolisten', 'tcp'], { stdio: 'ignore' }));
  await sleep(800);
  fs.mkdirSync(path.join(work, 'home'));
  fs.mkdirSync(path.join(work, 'run'), { mode: 0o700 });
  const token = crypto.randomBytes(24).toString('hex');
  const env = { ...process.env, DISPLAY: `:${display}`, HOME: path.join(work, 'home'), XDG_RUNTIME_DIR: path.join(work, 'run'),
    SOLIDCRAFT_CONTROL_TOKEN: token, SOLIDCRAFT_NO_TELEMETRY: '1', DO_NOT_TRACK: '1' };
  if (process.env.SOLIDCRAFT_LD_LIBRARY_PATH) env.LD_LIBRARY_PATH = process.env.SOLIDCRAFT_LD_LIBRARY_PATH;
  // The app; relaunched when a command leaves it in a state Escape can't undo.
  let app = null;
  let proc = null;
  let launches = 0;
  async function launch() {
    if (proc && proc.exitCode === null) { proc.kill('SIGKILL'); await sleep(500); }
    app?.sock?.destroy();
    // As tools/lib/app.mjs: a restart in the same home would offer to recover the last session's
    // designs ("Recover unsaved design?"), and that prompt would be taken for the next dialog.
    for (const d of ['recovery', 'crashes']) fs.rmSync(path.join(env.HOME, '.local', 'share', 'solidcraft', d), { recursive: true, force: true });
    const port = 28_000 + Math.floor(Math.random() * 900);
    const log = fs.openSync(path.join(work, 'app.log'), 'w');
    proc = spawn(APP, ['--control', String(port)], { env, stdio: ['ignore', log, log] });
    kids.push(proc);
    launches++;
    for (let i = 0; i < 120; i++) {
      const up = await new Promise((r) => { const s = net.createConnection({ host: '127.0.0.1', port }, () => { s.end(); r(true); }); s.on('error', () => r(false)); });
      if (up) break;
      if (proc.exitCode !== null) throw new Error(`the app exited:\n${fs.readFileSync(path.join(work, 'app.log'), 'utf8').slice(-1500)}`);
      await sleep(500);
    }
    app = new Control(port, token);
    await app.connect();
    await sleep(2000);
    await app.request('ui.prefs', { show_donate_button: false, show_discord_button: false }).catch(() => {});
  }
  await launch();

  const handles = async (prefix = '') => (await app.request('ui.handles', { prefix })).map((h) => h.name);
  const where = async (name) => (await app.request('ui.handles', { prefix: name })).find((h) => h.name === name);
  const click = async (name) => {
    const h = await where(name);
    if (!h) return false;
    await app.request('ui.click', { x: h.x, y: h.y });
    await sleep(250);
    return true;
  };
  const settle = async () => {
    let last = '';
    for (let i = 0; i < 20; i++) {
      await sleep(150);
      const h = await app.request('ui.handles', { prefix: 'toolbar:' });
      await app.request('ui.move', { x: 5 + (i % 2), y: HEIGHT - 5 }).catch(() => {});
      const sig = h.map((x) => `${x.name}@${Math.round(x.x)},${Math.round(x.y)}`).join();
      if (sig && sig === last) return;
      last = sig;
    }
  };
  const escape = async () => { await app.request('ui.key', { key: 'Escape' }).catch(() => {}); await sleep(150); };

  let version = 'unknown';
  try { version = execFileSync(APP, ['--version'], { env, encoding: 'utf8', timeout: 20_000 }).trim().split(/\s+/).pop(); } catch {}
  if (version === 'unknown') {
    const v = (await handles('titlebar:version')).length ? (await app.request('ui.home', {}).catch(() => null))?.version : null;
    if (v) version = v;
  }

  const outFile = () => path.resolve(opt('out', path.join(ROOT, 'build', 'handles', `solidcraft-${version}.json`)));
  const merge = (args.includes('--merge') || args.includes('--surfaces')) && fs.existsSync(outFile()) ? JSON.parse(fs.readFileSync(outFile(), 'utf8')) : null;
  const inv = merge ?? { solidcraft: version, generated_by: 'tools/handle-inventory.mjs', window: [WIDTH, HEIGHT],
    surfaces: {}, ribbon: {}, commands: {} };

  if (!merge || args.includes('--surfaces')) { inv.ribbon = {}; await surfaces(inv); }
  if (!args.includes('--surfaces')) await dialogs(inv);
  const out = outFile();
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(inv, null, 1) + '\n');
  console.log(`wrote ${path.relative(process.cwd(), out)}: ${Object.keys(inv.commands).length} commands, ${Object.keys(inv.ribbon).length} ribbon tabs, ${launches} app launches`);
  process.exit(0);

  async function surfaces(inv) {
  // Static surfaces: everything drawn on a fresh design.
  inv.surfaces.start = (await handles()).sort();

  // The ribbon: each tab's buttons, and the commands in each panel's menu (a panel shows a few
  // as buttons; clicking the panel lists them all). A command's visible path is the tab, then
  // its button, or the panel and the menu row `menu:<command>`.
  const ribbon = async (mode) => {
    const tabs = (await handles()).filter((n) => /^tab:[A-Z][A-Z ]*$/.test(n));
    for (const tab of tabs) {
      if (!(await click(tab))) continue;
      // The tab's buttons are drawn a frame or few after the click, later on a busy machine:
      // read them once they hold still, or a tab gets the last one's buttons.
      await settle();
      const names = await handles();
      const buttons = names.filter((n) => n.startsWith('toolbar:')).map((n) => n.slice(8));
      const panels = {};
      for (const p of names.filter((n) => n.startsWith(`panel:${tab.slice(4)}:`))) {
        const before = new Set(await handles());
        if (!(await click(p))) continue;
        await sleep(300);
        panels[p.slice(`panel:${tab.slice(4)}:`.length)] = (await handles())
          .filter((n) => !before.has(n) && /^menu:[a-z_][a-z0-9_]*\.[a-z0-9_.]+$/.test(n)).map((n) => n.slice(5));
        await escape();
      }
      inv.ribbon[(mode ? `${mode} ` : '') + tab.slice(4)] = { buttons, panels };
    }
  };
  await ribbon('');
  await click('tab:MODEL');
  // In a sketch the ribbon has its own tabs.
  await app.execute('sketch.create', { plane: 'XY', name: 'Sk' }).catch(() => {});
  await app.request('ui.editFeature', { feature: 'Sk' }).catch(() => {});
  await sleep(500);
  await ribbon('in-sketch');
  await escape();
  await launch();

  // Panels the scripts use.
  const panel = async (name, open) => {
    const before = new Set(await handles());
    await open();
    await sleep(500);
    inv.surfaces[name] = (await handles()).filter((n) => !before.has(n)).sort();
  };
  await panel('assistant', () => click('titlebar:assistant'));
  await click('titlebar:assistant');
  await panel('preferences', () => click('titlebar:preferences'));
  await escape();
  }

  async function dialogs(inv) {
  // Clean: the model ribbon is there and no dialog is open.
  const clean = async () => {
    try {
      const n = await handles();
      return n.includes('tab:MODEL') && !n.some((h) => h.startsWith('dialog:'));
    } catch { return false; }
  };
  const listed = opt('commands');
  const commands = listed ? listed.split(',') : [...new Set([...scriptCommands(),
    ...Object.values(inv.ribbon).flatMap((t) => t.buttons)])].sort();
  for (const cmd of commands) {
    let attempts = [];
    let fresh = false;
    for (let round = 0; round < 2; round++) {
    attempts = [];
    for (const stage of stagesFor(cmd)) {
      await app.request('ui.documents', { action: 'new' });
      await sleep(150);
      let setupError = null;
      for (const [c, p] of STAGES[stage]) {
        try { await app.execute(c, p); } catch (e) { setupError = `${c}: ${e.message}`; break; }
      }
      if (stage === 'sketch' && !setupError) await app.request('ui.editFeature', { feature: 'Sk' }).catch((e) => { setupError = e.message; });
      await sleep(200);
      const before = new Set(await handles());
      let reply = null;
      let error = setupError;
      if (!error) {
        try { reply = await app.request('ui.start', { command: cmd }, 30_000); } catch (e) { error = e.message; }
      }
      // Windows and dialogs take a few frames to draw their handles.
      let after = await handles();
      for (let i = 0; i < 8 && (reply?.dialog || reply?.windows?.length) && !after.some((n) => n.startsWith('dialog:')); i++) {
        await sleep(250);
        after = await handles();
      }
      await sleep(300);
      after = await handles();
      const dialog = after.filter((n) => n.startsWith('dialog:')).sort();
      const appeared = after.filter((n) => !before.has(n) && !n.startsWith('dialog:')).sort();
      const r = { stage, title: reply?.dialog?.title ?? null, inputs: (reply?.dialog?.inputs ?? []).map((i) => i.label),
        windows: reply?.windows ?? [], dialog, appeared, error: error ? String(error).slice(0, 300) : undefined };
      attempts.push(r);
      await escape(); await escape();
      await app.request('ui.documents', { action: 'close', force: true }).catch(() => {});
      if (!(await clean())) { await launch(); fresh = true; }
      if (r.dialog.length || r.appeared.length) break;
    }
    // Nothing: say so only after a fresh app agrees.
    if (attempts.some((a) => a.dialog.length || a.appeared.length) || fresh) break;
    await launch();
    fresh = true;
    }
    const best = attempts.find((a) => a.dialog.length || a.appeared.length) ?? attempts[attempts.length - 1];
    inv.commands[cmd] = { ...best, tried: attempts.length > 1 ? attempts.map((a) => a.stage) : undefined };
    process.stderr.write(`${cmd}: ${best.title ?? (best.dialog.length ? 'dialog' : best.appeared.length ? `${best.appeared.length} new handles` : best.error ?? 'nothing')}\n`);
  }
  }
}

main().catch((e) => { console.error(e.stack || e.message); process.exit(1); });
