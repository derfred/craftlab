// Records an X display to video: ImageMagick's `import` grabs frames as JPEG, a ticker feeds the
// newest one to ffmpeg at a constant frame rate (a slow grab repeats the last frame, so the video
// keeps wall-clock time), and ffmpeg encodes. The app draws its own cursor (ui.agent_cursor), so
// a plain grab shows it.
//
// ffmpeg: FFMPEG or `ffmpeg` on PATH, else Playwright's bundled build (which reads only MJPEG from
// a pipe and writes only VP9 WebM). A full build writes H.264 MP4, the format the lesson pages use.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function findFfmpeg() {
  const cands = [process.env.FFMPEG, 'ffmpeg'];
  const pw = path.join(os.homedir(), '.cache', 'ms-playwright');
  if (fs.existsSync(pw)) {
    for (const d of fs.readdirSync(pw, { recursive: true })) if (/ffmpeg-linux$|ffmpeg-mac$|ffmpeg-win64\.exe$/.test(d)) cands.push(path.join(pw, d));
  }
  for (const c of cands.filter(Boolean)) {
    try {
      const enc = execFileSync(c, ['-hide_banner', '-encoders'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      return { bin: c, mp4: /libx264/.test(enc) };
    } catch { /* next */ }
  }
  return null;
}

const grab = (display, type) => new Promise((resolve, reject) => {
  const p = spawn('import', ['-display', `:${display}`, '-window', 'root', '-quality', '85', `${type}:-`], { stdio: ['ignore', 'pipe', 'ignore'] });
  const chunks = [];
  p.stdout.on('data', (c) => chunks.push(c));
  p.on('error', reject);
  p.on('exit', (code) => (code === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error(`import exited ${code}`))));
});

export class ScreenRecorder {
  constructor({ display, ffmpeg, fps = 10 }) { Object.assign(this, { display, ffmpeg, fps }); }

  /** Starts recording to `<base>.mp4` or `<base>.webm`; returns the file name. */
  async start(base) {
    this.file = `${base}.${this.ffmpeg.mp4 ? 'mp4' : 'webm'}`;
    const codec = this.ffmpeg.mp4
      ? ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-crf', '23', '-movflags', '+faststart']
      : ['-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '36', '-deadline', 'realtime', '-cpu-used', '8', '-row-mt', '1'];
    this.proc = spawn(this.ffmpeg.bin, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg',
      '-framerate', String(this.fps), '-i', 'pipe:0', ...codec, this.file], { stdio: ['pipe', 'ignore', 'pipe'] });
    this.err = '';
    this.proc.stderr.on('data', (c) => { this.err += c; });
    // Settles once, whenever ffmpeg exits (early, on an error, or after stop()).
    this.exited = new Promise((r) => this.proc.on('exit', (code) => r(code)));
    this.proc.stdin.on('error', () => {});
    this.latest = await grab(this.display, 'jpg');
    this.on = true;
    this.t0 = Date.now();
    this.frames = 0;
    // Grabber: keeps `latest` fresh. Ticker: one frame per 1/fps of wall-clock time.
    this.grabbing = (async () => { while (this.on) { try { this.latest = await grab(this.display, 'jpg'); } catch { /* keep the last */ } } })();
    this.ticker = setInterval(() => {
      if (this.proc.exitCode !== null) return;
      const due = Math.floor(((Date.now() - this.t0) / 1000) * this.fps);
      while (this.frames < due) { this.proc.stdin.write(this.latest); this.frames++; }
    }, 1000 / this.fps / 2);
    return this.file;
  }
  /** Seconds since the recording started. */
  now() { return (Date.now() - this.t0) / 1000; }
  async stop() {
    clearInterval(this.ticker);
    this.on = false;
    await this.grabbing;
    this.proc.stdin.end();
    const code = await this.exited;
    if (code !== 0) throw new Error(`ffmpeg: ${this.err.trim().slice(-300)}`);
    return this.file;
  }
  async abort() { if (!this.on) return; clearInterval(this.ticker); this.on = false; await this.grabbing; this.proc.kill('SIGKILL'); fs.rmSync(this.file, { force: true }); }
  /** A still of the screen as it is now. */
  async still(file) { fs.writeFileSync(file, await grab(this.display, file.endsWith('.png') ? 'png' : 'jpg')); }
}

const stamp = (s) => {
  const ms = Math.round(s * 1000);
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${p(Math.floor(ms / 3_600_000))}:${p(Math.floor(ms / 60_000) % 60)}:${p(Math.floor(ms / 1000) % 60)}.${p(ms % 1000, 3)}`;
};
/** WebVTT from [{from, to, text}] in seconds. */
export function vtt(cues) {
  return `WEBVTT\n\n${cues.filter((c) => c.text).map((c, i) => `${i + 1}\n${stamp(c.from)} --> ${stamp(c.to)}\n${c.text}\n`).join('\n')}`;
}
