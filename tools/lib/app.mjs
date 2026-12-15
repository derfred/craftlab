// The SolidCraft desktop app on a private X display, driven over its control channel
// (newline-delimited JSON on loopback, a token on every request). Used by the handle inventory
// and the script player.
//
// Needs Xvfb and the desktop binary: SOLIDCRAFT_APP or `solidcraft` on PATH. Extra shared
// libraries (Linux: libxkbcommon-x11, libxcb-xkb) through SOLIDCRAFT_LD_LIBRARY_PATH.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Control {
  constructor(port, token) { Object.assign(this, { port, token, nextId: 1, pending: new Map(), buf: '' }); }
  connect() {
    return new Promise((resolve, reject) => {
      this.sock = net.createConnection({ host: '127.0.0.1', port: this.port }, resolve);
      this.sock.once('error', reject);
      this.sock.setEncoding('utf8');
      this.sock.on('close', () => { for (const w of this.pending.values()) w.reject(new Error('control channel closed')); this.pending.clear(); });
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
      const t = setTimeout(() => { this.pending.delete(id); reject(new Error(`${method}: no reply after ${timeoutMs} ms`)); }, timeoutMs);
      this.pending.set(id, { resolve: (v) => { clearTimeout(t); resolve(v); }, reject: (e) => { clearTimeout(t); reject(e); } });
      this.sock.write(JSON.stringify({ id, method, params, token: this.token }) + '\n');
    });
  }
  execute(command, params = {}, timeoutMs) { return this.request('engine.execute', { command, params }, timeoutMs); }
  close() { this.sock?.destroy(); }
}

/**
 * Starts Xvfb once; `launch()` (re)starts the app on it and resolves to a connected Control.
 * @returns {{launch: () => Promise<Control>, display: number, work: string, shutdown: () => void, log: () => string}}
 */
export async function desktop({ width = 1600, height = 1000 } = {}) {
  const APP = process.env.SOLIDCRAFT_APP ?? 'solidcraft';
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'solidcraft-desktop-'));
  const kids = [];
  const shutdown = () => {
    for (const k of kids.reverse()) if (k.exitCode === null) k.kill('SIGKILL');
    fs.rmSync(work, { recursive: true, force: true });
  };
  process.on('exit', shutdown);
  const display = 60 + Math.floor(Math.random() * 30);
  kids.push(spawn('Xvfb', [`:${display}`, '-screen', '0', `${width}x${height}x24`, '-nolisten', 'tcp'], { stdio: 'ignore' }));
  await sleep(800);
  fs.mkdirSync(path.join(work, 'home'));
  fs.mkdirSync(path.join(work, 'run'), { mode: 0o700 });
  const token = crypto.randomBytes(24).toString('hex');
  const env = { ...process.env, DISPLAY: `:${display}`, HOME: path.join(work, 'home'), XDG_RUNTIME_DIR: path.join(work, 'run'),
    SOLIDCRAFT_CONTROL_TOKEN: token, SOLIDCRAFT_NO_TELEMETRY: '1', DO_NOT_TRACK: '1',
    // No update checks: no "Update to …" chip in recordings, no network at launch.
    SOLIDCRAFT_UPDATE_CHECK: '0' };
  if (process.env.SOLIDCRAFT_LD_LIBRARY_PATH) env.LD_LIBRARY_PATH = process.env.SOLIDCRAFT_LD_LIBRARY_PATH;
  const logFile = path.join(work, 'app.log');
  let proc = null;
  let app = null;
  async function launch() {
    if (proc && proc.exitCode === null) { proc.kill('SIGKILL'); await sleep(400); }
    app?.close();
    // A restart in the same home would offer to recover the designs the last session left open
    // ("Recover unsaved design?") and report its crash: start each session clean.
    for (const d of ['recovery', 'crashes']) fs.rmSync(path.join(env.HOME, '.local', 'share', 'solidcraft', d), { recursive: true, force: true });
    const port = 28_000 + Math.floor(Math.random() * 1500);
    const log = fs.openSync(logFile, 'w');
    proc = spawn(APP, ['--control', String(port)], { env, stdio: ['ignore', log, log] });
    kids.push(proc);
    for (let i = 0; i < 120; i++) {
      const up = await new Promise((r) => { const s = net.createConnection({ host: '127.0.0.1', port }, () => { s.end(); r(true); }); s.on('error', () => r(false)); });
      if (up) break;
      if (proc.exitCode !== null) throw new Error(`the app exited:\n${fs.readFileSync(logFile, 'utf8').slice(-1500)}`);
      await sleep(500);
    }
    app = new Control(port, token);
    await app.connect();
    await sleep(2000);
    await app.request('ui.prefs', { show_donate_button: false, show_discord_button: false }).catch(() => {});
    return app;
  }
  return { launch, display, work, shutdown, env, log: () => (fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '') };
}
