#!/usr/bin/env node
// Plays lessons' instruction scripts (script.yaml) in the SolidCraft desktop app: by default a
// dry run, with --record the recorder. Every target must resolve, every pick must land, every
// `expect` must hold, and each scene's `end` must pass the lesson's own check. It stops a scene
// at its first failure and says which step and action.
//
//   node tools/play-script.mjs [lesson-id …] [--mvp] [--scene <name>] [--json out.json]
//                              [--shots <dir>]   (a screenshot of every failure)
//                              [--step-shots]    (with --shots: a screenshot after every step too)
//                              [--pace <ms>]     (pause after each action; default 400, as recorded)
//                              [--record <dir>]  (records each scene that passes: <dir>/<lesson>/<scene>.mp4
//                                                 or .webm, .vtt, -poster.jpg, .json, stills/)
//
// Needs the desktop app (see tools/lib/app.mjs) and solidcraft-cli for the checker's copies.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCheck } from '../site/engine/checker.mjs';
import { desktop, sleep } from './lib/app.mjs';
import { findFfmpeg, ScreenRecorder, vtt } from './lib/recorder.mjs';
import { HeadlessSolidCraft } from './lib/headless.mjs';
import { designBuilder } from './lib/designs.mjs';
import { allLessons, loadLesson, loadYaml, LESSONS } from './lib/lessons.mjs';

const args = process.argv.slice(2);
const opt = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);
const CLI = process.env.SOLIDCRAFT_CLI ?? 'solidcraft-cli';
// The handle inventory (tools/handle-inventory.mjs): which ribbon tab and panel hold a command.
// It isn't kept in the repository; make it for the release the scripts are played against.
const INV = (() => {
  const dir = path.resolve(process.env.CRAFTLAB_HANDLES ?? path.join(LESSONS, '..', 'build', 'handles'));
  const f = fs.existsSync(dir) && fs.readdirSync(dir).filter((x) => /^solidcraft-[\d.]+\.json$/.test(x)).sort().pop();
  if (!f) {
    console.error(`no handle inventory in ${dir}: run node tools/handle-inventory.mjs first`);
    process.exit(2);
  }
  return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
})();
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'play-script-'));
process.on('exit', () => fs.rmSync(work, { recursive: true, force: true }));
const designs = designBuilder({ cli: CLI, work });

class Unsupported extends Error {}
class StepFailed extends Error {}
const unsupported = (m) => { throw new Unsupported(m); };
const failed = (m) => { throw new StepFailed(m); };

// ── one app session ────────────────────────────────────────────────────────────────────────
let app;
const handles = async (prefix = '') => app.request('ui.handles', { prefix });
let SCREEN = { width: 1280, height: 800 };
async function handle(name, ms = 3000) {
  const until = Date.now() + ms;
  let scrolls = 0;
  for (;;) {
    const h = (await handles(name)).find((x) => x.name === name);
    // Below the window's edge (a long dialog or Preferences page): scroll it into view with the
    // wheel over it, as a learner would.
    if (h && (h.y > SCREEN.height - 24 || h.y < 0) && scrolls < 10) {
      const y = Math.min(Math.max(h.y, 60), SCREEN.height - 60);
      await app.request('ui.scroll', { x: h.x, y, delta: h.y < 0 ? 200 : -Math.min(400, h.y - SCREEN.height / 2) });
      scrolls++;
      await sleep(250);
      continue;
    }
    // A dialog row below the card's body, behind the pinned OK/Cancel footer or past the card's
    // edge: a click there misses the row (it can land outside the dialog). Wheel it into the body.
    if (h && name.startsWith('dialog:') && !/^dialog:(ok|cancel|apply|close|title|card)$/.test(name) && scrolls < 10) {
      const foot = (await handles('dialog:')).filter((x) => /^dialog:(ok|cancel)$/.test(x.name));
      const bottom = foot.length ? Math.min(...foot.map((x) => x.y)) - 22 : null;
      if (bottom !== null && h.y > bottom) {
        const card = (await handles('dialog:card')).find((x) => x.name === 'dialog:card') ?? (await handles('dialog:title')).find((x) => x.name === 'dialog:title');
        if (card) {
          await app.request('ui.scroll', { x: card.x, y: card.y, delta: -Math.min(200, h.y - bottom + 40) });
          scrolls++;
          await sleep(250);
          continue;
        }
      }
    }
    if (h) {
      // After a scroll the card glides on for a few frames: take the position once it holds.
      if (scrolls) {
        let last = h;
        for (let i = 0; i < 10; i++) {
          await sleep(120);
          const now = (await handles(name)).find((x) => x.name === name);
          if (!now) break;
          if (Math.abs(now.x - last.x) < 1 && Math.abs(now.y - last.y) < 1) return { x: now.x, y: now.y };
          last = now;
        }
        return { x: last.x, y: last.y };
      }
      return { x: h.x, y: h.y };
    }
    // A dialog field scrolled out of the dialog's body isn't drawn: wheel over the dialog, down
    // then back up, as a learner would look for it.
    if (name.startsWith('dialog:') && scrolls < 10) {
      // Over the card; the title where a dialog has no card handle.
      const spots = ['dialog:card', 'dialog:title'];
      let card = null;
      for (const n of spots) { card = (await handles(n)).find((x) => x.name === n); if (card) break; }
      if (card) {
        await app.request('ui.scroll', { x: card.x, y: card.y, delta: scrolls < 5 ? -120 : 120 });
        scrolls++;
        await sleep(200);
        continue;
      }
    }
    if (Date.now() > until) failed(`no handle ${name} on screen${await similar(name)}`);
    await sleep(150);
  }
}
/** On-screen handles like the one that's missing: same family, or sharing a word. */
async function similar(name) {
  const all = [...new Set((await handles()).map((h) => h.name))];
  const fam = name.split(':')[0];
  const words = name.toLowerCase().split(/[:._ ]+/).filter((w) => w.length > 2 && w !== fam);
  const hits = all.filter((n) => words.some((w) => n.toLowerCase().includes(w)));
  const same = all.filter((n) => n.startsWith(`${fam}:`) && !hits.includes(n));
  const all2 = [...hits, ...same];
  const list = [...all2.filter((n) => n.startsWith('dialog:')), ...all2.filter((n) => !n.startsWith('dialog:'))].slice(0, 60);
  return list.length ? ` (on screen: ${list.join(', ')})` : '';
}
const click = async (at, extra = {}) => { await app.request('ui.click', { ...at, ...extra }); await sleep(220); };
const exec = (c, p) => app.execute(c, p);
// The recorder's pace: a learner-speed pause after each action, and typing one character at a time.
const PACE = Number(opt('--pace') ?? 400);
async function typeText(text) {
  // A field that just appeared (a new table row, Rename) takes the keyboard a frame or two late.
  await sleep(150);
  for (const ch of text) { await app.request('ui.text', { text: ch }); await sleep(25); }
  await sleep(100);
}

// ── targets ────────────────────────────────────────────────────────────────────────────────
const AXES = { X: 0, Y: 1, Z: 2 };
function normalOf(spec) {
  if (Array.isArray(spec)) return spec;
  const m = String(spec).match(/^([+-])?([XYZ])$/i);
  if (!m) return null;
  const v = [0, 0, 0];
  v[AXES[m[2].toUpperCase()]] = m[1] === '-' ? -1 : 1;
  return v;
}
async function facePoint(spec, at) {
  const bodies = spec.body ? [spec.body] : (await exec('inspect.measure', {})).bodies.map((b) => b.name);
  let faces = [];
  for (const b of bodies) faces.push(...((await exec('model.faces', { body: b })).faces ?? []).map((f) => ({ ...f, body: b })));
  if (spec.type) faces = faces.filter((f) => f.surface_type === spec.type);
  const n = spec.normal && normalOf(spec.normal);
  if (n) faces = faces.filter((f) => f.plane_normal && f.plane_normal.every((x, i) => Math.abs(x - n[i]) < 1e-3));
  if (spec.index !== undefined) faces = faces.filter((f) => f.index === spec.index);
  const pt = at ?? spec.at;
  if (pt) {
    const d = (f) => Math.hypot(...f.point.map((x, i) => x - pt[i]));
    faces.sort((a, b) => d(a) - d(b));
  } else if (spec.largest || faces.length > 1) faces.sort((a, b) => b.area - a.area);
  if (!faces.length) failed(`no face ${JSON.stringify(spec)}`);
  return { world: pt ?? faces[0].point, expect: { body: faces[0].body, type: 'face' } };
}
async function edgePoint(spec) {
  const bodies = spec.body ? [spec.body] : (await exec('inspect.measure', {})).bodies.map((b) => b.name);
  let edges = [];
  for (const b of bodies) edges.push(...((await exec('model.edges', { body: b })).edges ?? []).map((e) => ({ ...e, body: b })));
  if (!edges.length) failed(`no edges on ${spec.body ?? 'the design'}`);
  if (spec.at) {
    // The nearest edge, and the nearest point on it (edges are sampled by start, mid, end).
    const dist = (p) => Math.hypot(...p.map((x, i) => x - spec.at[i]));
    edges.sort((a, b) => Math.min(dist(a.mid), dist(a.start), dist(a.end)) - Math.min(dist(b.mid), dist(b.start), dist(b.end)));
    return { world: spec.at, expect: { body: edges[0].body, type: 'edge' } };
  }
  return { world: edges[0].mid, expect: { body: edges[0].body, type: 'edge' } };
}
/** Screen point of a target, and what should be under it. */
async function resolve(t) {
  if (typeof t === 'string') {
    if (/^[a-z_-]+:/.test(t)) return { at: await handle(t) };
    // A bare name: a History item or a browser row.
    for (const n of [`timeline:${t}`, `row:${t}`]) if ((await handles(n)).some((h) => h.name === n)) return { at: await handle(n) };
    failed(`no History item or browser row ${t}`);
  }
  if (t.target !== undefined) return resolve(t.target);
  const at = async (p) => {
    const r = await app.request('ui.at', p);
    const [x, y] = Array.isArray(r) ? r : [r.x, r.y];
    if (!Number.isFinite(x)) failed(`${JSON.stringify(p)} is not on screen`);
    return { x, y };
  };
  if (t.world) return { at: await at({ world: t.world }) };
  if (t.sketch) return { at: await at({ sketch: t.sketch }) };
  if (t.plane) return { at: await at({ plane: t.plane }), expect: { type: 'plane', name: t.plane } };
  if (t.axis) return { at: await at({ axis: t.axis }) };
  if (t.dimension) return { at: await at({ dimension: t.dimension }) };
  if (t.face) { const f = await facePoint(t.face, t.at); return { at: await at({ world: f.world }), expect: f.expect }; }
  if (t.edge) { const e = await edgePoint(t.edge); return { at: await at({ world: e.world }), expect: e.expect }; }
  if (t.body) { const f = await facePoint({ body: t.body, largest: true }); return { at: await at({ world: f.world }), expect: f.expect }; }
  if (t.timeline !== undefined) {
    if (typeof t.timeline === 'object' && t.timeline.step !== undefined) {
      const items = (await handles('timeline:')).filter((h) => !/^timeline:(rollback|joints|components)$/.test(h.name)).sort((a, b) => a.x - b.x);
      const h = items[t.timeline.step - 1];
      if (!h) failed(`the History has no step ${t.timeline.step}`);
      return { at: { x: h.x, y: h.y } };
    }
    return { at: await handle(`timeline:${t.timeline}`) };
  }
  if (t.timeline_gap) {
    // No handle of its own: halfway between the item and the next one.
    const items = (await handles('timeline:')).filter((h) => !/^timeline:(rollback|joints|components)$/.test(h.name)).sort((a, b) => a.x - b.x);
    const i = items.findIndex((h) => h.name === `timeline:${t.timeline_gap.after}`);
    if (i < 0) failed(`no History item ${t.timeline_gap.after}`);
    const a = items[i];
    const b = items[i + 1] ?? { x: a.x + 40, y: a.y };
    return { at: { x: (a.x + b.x) / 2, y: a.y } };
  }
  if (t.menu) return { at: await handle(`menu:${t.menu}`) };
  if (t.paper) unsupported('paper points (drawing sheets) need ui.at support for sheets');
  failed(`unknown target ${JSON.stringify(t)}`);
}
/** What covers a model or sketch point, if anything: the open dialog's card (its box from its
 *  handles: centre, title, close and footer buttons) or the view cube. A click there lands on it. */
async function coveredAt(at) {
  const hs = await handles();
  const get = (n) => hs.find((h) => h.name === n);
  const card = get('dialog:card');
  const title = get('dialog:title');
  if (card && title) {
    const right = Math.max(...hs.filter((h) => /^dialog:(close|ok|cancel|apply)$/.test(h.name)).map((h) => h.x), card.x) + 20;
    const left = 2 * card.x - right;
    const bottom = Math.max(...hs.filter((h) => /^dialog:(ok|cancel|apply)$/.test(h.name)).map((h) => h.y), card.y) + 22;
    if (at.x > left && at.x < right && at.y > title.y - 22 && at.y < bottom) return `the ${(await app.request('ui.inspect')).dialog?.title ?? 'open'} dialog`;
  }
  // The status toast at the bottom of the view: a click on it opens the Messages window.
  const chip = get('status:chip');
  if (chip && Math.abs(at.x - chip.x) < 185 && Math.abs(at.y - chip.y) < 30) return 'the status message';
  const cube = hs.filter((h) => /^axis_view:-?[xyz]$/.test(h.name));
  if (cube.length) {
    const xs = cube.map((h) => h.x);
    const ys = cube.map((h) => h.y);
    if (at.x > Math.min(...xs) - 15 && at.x < Math.max(...xs) + 15 && at.y > Math.min(...ys) - 15 && at.y < Math.max(...ys) + 15) return 'the view cube';
  }
  return null;
}
/** What still covers the point once a status message has had time to fade (they do, after a few seconds). */
async function uncovered(at) {
  let c = await coveredAt(at);
  for (let i = 0; i < 30 && c === 'the status message'; i++) { await sleep(250); c = await coveredAt(at); }
  return c;
}
const mods = (w = []) => Object.fromEntries((Array.isArray(w) ? w : [w]).map((m) => [String(m).toLowerCase(), true]));

const isModelTarget = (v) => {
  const t = v && typeof v === 'object' ? v.target ?? v : null;
  return !!t && typeof t === 'object' && ['world', 'sketch', 'face', 'edge', 'body', 'plane', 'axis'].some((k) => k in t);
};
async function hoverCheck(expect) {
  if (!expect) return;
  // The pick under the cursor settles a few frames after the move.
  // A pick input that snaps (a joint's Position: Edge midpoint, a face's centre) reports the snap
  // point as a vertex of the same body: that is a landing on the edge or face too.
  const sameKind = (t) => t === expect.type || (t === 'vertex' && (expect.type === 'edge' || expect.type === 'face'));
  const good = (h) => h && sameKind(h.type) && (expect.body === undefined || h.body === expect.body) && (expect.name === undefined || h.name === expect.name);
  let h;
  for (let i = 0; i < 12; i++) {
    await sleep(150);
    h = (await app.request('ui.inspect')).hover;
    if (good(h)) return;
  }
  const want = expect.type === 'plane' ? `plane ${expect.name}` : `a ${expect.type} of ${expect.body}`;
  const got = h ? `${h.type} ${h.body ?? h.name ?? ''}`.trim() : 'nothing (covered by a dialog or panel, or off screen?)';
  failed(`the cursor is over ${got}, not ${want}`);
}

// ── opening commands the visible way ───────────────────────────────────────────────────────
function ribbonPath(cmd) {
  const tabs = Object.entries(INV.ribbon);
  for (const [tab, e] of tabs) if (e.buttons.includes(cmd)) return { tab: tab.replace(/^in-sketch /, ''), button: cmd };
  for (const [tab, e] of tabs) for (const [panel, cmds] of Object.entries(e.panels)) if (cmds.includes(cmd)) return { tab: tab.replace(/^in-sketch /, ''), panel, menu: cmd };
  return null;
}
let lastOpened = null;
async function open(a) {
  const cmd = typeof a === 'object' ? a.command : a;
  lastOpened = cmd;
  if (typeof a === 'object' && a.jump) { await app.request('ui.start', { command: cmd }); return; }
  if (typeof a === 'object' && a.via === 'search') unsupported('open via search: not played yet');
  // App-level commands live on the title bar, not the ribbon.
  const bar = { 'ui.agent_chat': 'titlebar:assistant', 'ui.assistant': 'titlebar:assistant', 'ui.preferences': 'titlebar:preferences',
    'ui.prefs': 'titlebar:preferences', 'ui.home': 'appbar:home', 'ui.help': 'appbar:help' }[cmd];
  if (bar) { await click(await handle(bar)); await sleep(300); return; }
  const here = (await handles(`toolbar:${cmd}`)).find((h) => h.name === `toolbar:${cmd}`);
  if (here) return clickOpening(cmd, here);
  // Where the inventory saw it; then the family flyouts; then every tab and panel on screen (an
  // inventory taken on a busy machine can miss a tab's buttons, and a contextual tab isn't in it).
  const p = ribbonPath(cmd);
  if (p && await openAt(cmd, p.tab, p.button ? null : p.panel)) return;
  if (await openFromFamily(cmd, false)) return;
  if (await openAnywhere(cmd)) return;
  failed(`${cmd} is on no ribbon tab, panel or family flyout here: use {command: ${cmd}, via: search} or jump`);
}
/** A handle's position once it holds still (a list or card still scrolling moves it). */
async function steady(name, h) {
  let last = h;
  for (let i = 0; i < 12; i++) {
    await sleep(120);
    const now = (await handles(name)).find((x) => x.name === name);
    if (!now) return last;
    if (Math.abs(now.x - last.x) < 1 && Math.abs(now.y - last.y) < 1) return now;
    last = now;
  }
  return last;
}
/** Clicks a ribbon tab and waits until its buttons are drawn and still: a click straight after the
 *  switch lands where the old tab's layout had a button (Create Sketch for Measure). */
async function clickTab(t) {
  await click(t);
  let last = '';
  for (let i = 0; i < 12; i++) {
    const sig = (await handles('toolbar:')).map((h) => `${h.name}@${Math.round(h.x)},${Math.round(h.y)}`).join();
    if (sig && sig === last) return;
    last = sig;
    await sleep(120);
  }
}
const findRow = async (cmd) => (await handles()).find((h) => h.name === `menu:${cmd}` || h.name === `dropdown:${cmd}`);
/** Opens `cmd` from a tab's button, or from a panel's menu; false when it isn't there. */
async function openAt(cmd, tab, panel) {
  const t = (await handles(`tab:${tab}`)).find((h) => h.name === `tab:${tab}`);
  if (!t) return false;
  await clickTab(t);
  if (!panel) {
    for (let i = 0; i < 8; i++) {
      const b = (await handles(`toolbar:${cmd}`)).find((h) => h.name === `toolbar:${cmd}`);
      if (b) { await clickOpening(cmd, b); return true; }
      await sleep(150);
    }
    return false;
  }
  const ph = (await handles(`panel:${tab}:${panel}`)).find((h) => h.name === `panel:${tab}:${panel}`);
  if (!ph) return false;
  let row;
  // The panel's menu is drawn a frame or two after the click; a click while the app is busy is
  // dropped, so a menu that never shows gets one more click.
  for (let attempt = 0; attempt < 2 && !row; attempt++) {
    if (attempt && (await handles()).some((h) => /^(menu|dropdown):/.test(h.name))) break;
    await click(ph);
    for (let i = 0; i < 10 && !row; i++) {
      row = await findRow(cmd);
      if (!row) await sleep(150);
    }
  }
  if (!row) { await app.request('ui.key', { key: 'Escape' }); await sleep(150); return false; }
  await clickMenuRow(row.name);
  return true;
}
/** Every tab's buttons, then every panel's menu. */
async function openAnywhere(cmd) {
  const inSketch = (await handles('tab:SKETCH')).some((h) => h.name === 'tab:SKETCH');
  const tabs = (await handles('tab:')).map((h) => h.name.slice(4)).filter((t) => /^[A-Z][A-Z &]*$/.test(t));
  // In a sketch only the sketch's own tab: an Escape elsewhere could cancel the sketch tool.
  const order = inSketch && cmd.startsWith('sketch.') ? ['SKETCH'] : tabs;
  for (const tab of order) if (await openAt(cmd, tab, null)) return true;
  for (const tab of order) {
    const t = (await handles(`tab:${tab}`)).find((h) => h.name === `tab:${tab}`);
    if (!t) continue;
    await clickTab(t);
    for (const pn of (await handles(`panel:${tab}:`)).map((h) => h.name.slice(`panel:${tab}:`.length))) {
      if (await openAt(cmd, tab, pn)) return true;
    }
  }
  return false;
}
/** Clicks a command's ribbon button. A command that opens a dialog (the inventory says which)
 *  must show it: a click that lands while the app is still busy after the last step (a rebuild
 *  after OK) is dropped, so without a dialog after 2 s it clicks once more. */
async function clickOpening(cmd, button) {
  await click(button);
  const inv = INV.commands?.[cmd];
  if (!inv?.dialog?.length && !inv?.windows?.length) return;
  for (let i = 0; i < 10; i++) {
    await sleep(200);
    if ((await handles('dialog:')).length) return;
  }
  await click(await handle(`toolbar:${cmd}`));
}
/** A long panel menu scrolls: wheel it until the row sits between its scroll arrows, then click. */
async function clickMenuRow(name) {
  for (let i = 0; i < 12; i++) {
    const hs = await handles();
    const row = hs.find((h) => h.name === name);
    if (!row) failed(`the menu lost ${name}`);
    const up = hs.find((h) => h.name === 'menu:scroll_up');
    const down = hs.find((h) => h.name === 'menu:scroll_down');
    const lo = up ? up.y + 18 : 0;
    const hi = down ? down.y - 18 : SCREEN.height - 10;
    if (row.y >= lo && row.y <= hi) {
      const still = await steady(name, row);
      if (still.y >= lo && still.y <= hi) return click(still);
      continue;
    }
    const mid = (lo + hi) / 2;
    await app.request('ui.scroll', { x: row.x, y: mid, delta: row.y > hi ? -Math.min(300, row.y - mid) : Math.min(300, mid - row.y) });
    await sleep(250);
  }
  failed(`could not scroll the menu to ${name}`);
}
/** Variants (Center Rectangle, 3-point circle …) live in a family flyout inside a panel: hover
 *  the family (`create_family:Rectangle`), then click `dropdown:<cmd>`. The inventory lists the
 *  panels but not the flyouts, so search the panels of tabs that hold a sibling command. */
async function openFromFamily(cmd, must = true) {
  const stem = cmd.split('.').slice(0, 2).join('.');
  const tabs = new Set();
  for (const [tab, e] of Object.entries(INV.ribbon)) {
    const all = [...e.buttons, ...Object.values(e.panels).flat()];
    if (all.some((c) => c === stem || c.startsWith(`${stem}.`) || c.startsWith(`${cmd.split('.')[0]}.`))) tabs.add(tab.replace(/^in-sketch /, ''));
  }
  const find = async () => (await handles()).find((h) => h.name === `dropdown:${cmd}` || h.name === `menu:${cmd}`);
  // In a sketch, sketch commands are on the SKETCH tab: don't wander the others (an Escape there
  // would cancel the active sketch tool).
  let order = [...tabs];
  if (cmd.startsWith('sketch.') && (await handles('tab:SKETCH')).some((h) => h.name === 'tab:SKETCH')) order = ['SKETCH'];
  const menuOpen = async () => (await handles()).some((h) => /^(menu|dropdown|create_family):/.test(h.name));
  for (const tab of order) {
    const t = (await handles(`tab:${tab}`)).find((h) => h.name === `tab:${tab}`);
    if (!t) continue;
    await clickTab(t);
    // A family arrow on the ribbon itself (`family:Rectangle`): click it, nudge the pointer so the
    // flyout draws its rows, then look for the command.
    const word = cmd.split('.')[1] ?? '';
    const ribbonFams = (await handles('family:')).filter((h) => h.name.toLowerCase().includes(word.toLowerCase()));
    for (const fam of ribbonFams) {
      await click(fam);
      await app.request('ui.move', { x: fam.x + 2, y: fam.y + 2 });
      let row;
      for (let i = 0; i < 10 && !row; i++) { await sleep(150); row = await find(); }
      if (row) { await clickMenuRow(row.name); return true; }
      await app.request('ui.key', { key: 'Escape' });
      await sleep(150);
    }
    for (const panel of (await handles(`panel:${tab}:`)).map((h) => h.name)) {
      const at = await handle(panel);
      await click(at);
      await sleep(250);
      let row = await find();
      if (!row) {
        // The family named in the command first (create_family:Rectangle for sketch.rectangle.center).
        const fams = (await handles()).filter((h) => /^create_family:|^[a-z]+_family:/.test(h.name))
          .sort((a, b) => Number(b.name.toLowerCase().includes(word)) - Number(a.name.toLowerCase().includes(word)));
        for (const [fi, fam] of fams.entries()) {
          await app.request('ui.move', { x: fam.x, y: fam.y });
          // The flyout opens after a hover delay; the likeliest family gets longer.
          for (let i = 0; i < (fi === 0 ? 16 : 8) && !row; i++) { await sleep(150); row = await find(); }
          // Some open on a click, and draw their rows once the pointer moves.
          if (!row) {
            await click(fam);
            await app.request('ui.move', { x: fam.x + 2, y: fam.y + 2 });
            for (let i = 0; i < 8 && !row; i++) { await sleep(150); row = await find(); }
          }
          if (row) break;
        }
      }
      if (row) { await clickMenuRow(row.name); return true; }
      // Close the panel's menu again: its button toggles it.
      if (await menuOpen()) { await click(at); await sleep(150); }
    }
  }
  if (must) failed(`${cmd} is on no ribbon tab, panel or family flyout here: use {command: ${cmd}, via: search} or jump`);
  return false;
}

// ── dialog fields ──────────────────────────────────────────────────────────────────────────
const fieldHandle = (f) => (/^[a-z_-]+:/.test(f) && !f.startsWith('ui.') ? f : `dialog:${f}`);
async function fill(map) {
  for (const [f, text] of Object.entries(map)) {
    await click(await handle(fieldHandle(f)));
    await app.request('ui.key', { key: 'A', ctrl: true });
    await typeText(String(text));
    // A dialog that recomputes as it's typed in (Insert Gear) takes the text a frame late: a Tab
    // straight after it moves on first and the value lands in the next field.
    await sleep(200);
    await app.request('ui.key', { key: 'Tab' });
    await sleep(150);
  }
}
async function choose(map) {
  for (const [f, option] of Object.entries(map)) {
    const field = fieldHandle(f);
    const direct = `${field}:${option}`;
    // An option drawn as a button in the dialog (Operation: Join). Handles are as of the last
    // frame: nudge the pointer so a row left over from the last drop-down is gone first.
    const fh = (await handles(field)).find((h) => h.name === field);
    if (fh) await app.request('ui.move', { x: fh.x, y: fh.y });
    await sleep(150);
    if ((await handles(direct)).some((h) => h.name === direct)) { await click(await handle(direct)); continue; }
    await click(await handle(field));
    let all;
    const find = () => all.find((h) => h.name === `menu:${option}` || h.name.endsWith(`:${option}`) && /^(menu|combo|dialog|popup|option)/.test(h.name));
    let opt;
    // The list is drawn a frame or a few after the click, later on a busy machine.
    for (let i = 0; i < 10 && !opt; i++) { await sleep(150); all = await handles(); opt = find(); }
    // Outside the visible part of a long drop-down (it keeps its scroll from the last time it
    // opened): wheel its list up to the top, then down, until the option shows.
    for (const delta of [200, -200]) {
      for (let i = 0, last = ''; !opt && i < 20; i++) {
        const rows = all.filter((h) => h.name.startsWith(`${field}:`));
        if (!rows.length) break;
        const sig = rows.map((h) => `${h.name}@${h.y}`).join();
        if (sig === last) break;
        last = sig;
        const ys = rows.map((h) => h.y);
        await app.request('ui.scroll', { x: rows[0].x, y: delta < 0 ? Math.max(...ys) - 40 : Math.min(...ys) + 40, delta });
        await sleep(250);
        all = await handles();
        opt = find();
      }
    }
    if (!opt) failed(`${f} offers no option ${option}`);
    // A long drop-down scrolls: wheel it until the option is near the top of the list.
    const opts = all.filter((h) => h.name.startsWith(`${opt.name.slice(0, opt.name.lastIndexOf(':'))}:`) && h.x === opt.x);
    const top = Math.min(...opts.map((h) => h.y));
    for (let i = 0; i < 8 && (opt.y > top + 220 || opt.y < top); i++) {
      await app.request('ui.scroll', { x: opt.x, y: top + 60, delta: opt.y > top + 220 ? -Math.min(400, opt.y - top - 100) : Math.min(400, top + 100 - opt.y) });
      await sleep(250);
      opt = (await handles(opt.name)).find((h) => h.name === opt.name) ?? opt;
    }
    await click(await steady(opt.name, opt));
  }
}
async function check(map) {
  for (const [f, want] of Object.entries(map)) {
    const names = [`dialog:checkbox:${f}`, fieldHandle(f)];
    let h;
    for (const n of names) if (!h && (await handles(n)).some((x) => x.name === n)) h = await handle(n);
    if (!h) failed(`no check box ${f}`);
    if (want) await click(h); // TODO: read the box's state; assumes it starts off
  }
}

// ── the lesson's checks inside the app ──────────────────────────────────────────────────────
async function checkEnv(lesson) {
  // Lessons that check links grade the design in its own file: a package cuts the links.
  const linked = lesson.checks.some((c) => c.links);
  const sessions = [];
  const openFile = async (file) => {
    const s = new HeadlessSolidCraft({ cli: CLI, design: file, allow: [LESSONS, work] });
    sessions.push(s);
    await s.ready;
    return { exec: (c, p) => s.execute(c, p), close: async () => s.close() };
  };
  // As the fixture runner builds them: on the lesson's start when the script needs it, with its
  // files resolved (repair-import's reference adds to the imported start, and fails on a blank).
  const build = (file) => {
    const r = designs.build(file, lesson);
    if (typeof r !== 'string') throw new Error(`building ${path.basename(file)}: ${r.error ?? r.unsupported}`);
    return r;
  };
  return {
    exec,
    copy: async () => {
      // The checker's scratch copy: the open design, in a file a headless session opens.
      // file.package writes a copy and leaves the open design alone: its tab keeps its name and
      // no "Saved" notice shows in the video (file.save_as did both; file.export's JSON loses
      // features the checks need).
      if (!linked) {
        const copy = path.join(work, `check-${Date.now()}.sc`);
        await exec('file.package', { path: copy });
        return openFile(copy);
      }
      // The links are relative to the design's folder: save it where it is (as a learner does),
      // or, untitled, under a scratch name (the tab then shows that name).
      const active = (await exec('document.list')).documents.find((d) => d.active);
      if (active?.path) { await exec('file.save', {}); return openFile(active.path); }
      const saved = path.join(work, `live-${Date.now()}.sc`);
      await exec('file.save_as', { path: saved });
      return openFile(saved);
    },
    open: openFile,
    design: async (what) => {
      if (what === 'reference') return build(path.join(lesson.dir, 'reference.json'));
      if (what === 'start' && fs.existsSync(path.join(lesson.dir, 'start.json'))) return build(path.join(lesson.dir, 'start.json'));
      return null;
    },
    close: () => sessions.forEach((s) => s.close()),
  };
}

async function expectAll(spec, lesson) {
  for (const [k, v] of Object.entries(spec)) {
    if (k === 'tol') continue; // goes with the kind beside it: {mass: 15.954, tol: 0.1%}
    if (k === 'dialog') {
      const d = (await app.request('ui.inspect')).dialog;
      if (!d || String(d.title).toLowerCase() !== String(v).toLowerCase()) failed(`the open dialog is ${d?.title ?? 'none'}, expected ${v}`);
    } else if (k === 'error') {
      const st = await app.request('ui.messages').catch(() => null);
      if (!JSON.stringify(st ?? '').includes(v.contains ?? v)) failed(`no error message containing ${v.contains ?? v}`);
    } else {
      const checks = k === 'check'
        ? lesson.checks.filter((c) => v === 'pass' || (v.pass ?? []).includes(c.id) || (v.fail ?? []).includes(c.id))
        : k === 'params' ? [{ id: 'params', label: 'parameters', parameters: { values: v } }]
        : [{ id: k, label: k, [k]: v, ...(spec.tol !== undefined ? { tol: spec.tol } : {}) }];
      const env = await checkEnv(lesson);
      try {
        const r = await runCheck(checks, env);
        const wantFail = new Set(k === 'check' && typeof v === 'object' ? v.fail ?? [] : []);
        const bad = r.items.filter((i) => (wantFail.has(i.id) ? i.status !== 'fail' : i.status === 'fail' || i.status === 'error'));
        if (bad.length) failed(bad.map((i) => `${i.id}: ${i.status} ${i.detail}`).join('; '));
        const skipped = r.items.filter((i) => i.status === 'skip');
        if (skipped.length) notes.push(`not checked: ${skipped.map((i) => i.id).join(', ')}`);
      } finally { env.close(); }
    }
  }
}
let notes = [];

// ── actions ────────────────────────────────────────────────────────────────────────────────
async function perform(a, lesson, scene) {
  const [name, v] = typeof a === 'string' ? [a, undefined] : Object.entries(a)[0];
  const extra = typeof a === 'object' ? a : {};
  switch (name) {
    case 'open': return open(v);
    case 'edit': await app.request('ui.editFeature', { feature: v }); return sleep(300);
    case 'click': {
      const t = await resolve(v);
      const cover = isModelTarget(v) && await uncovered(t.at);
      if (cover) failed(`${cover} covers ${JSON.stringify(v.target ?? v)}: select it before opening the command, or change the view`);
      const o = typeof v === 'object' ? v : extra;
      if (t.expect) { await app.request('ui.move', t.at); await hoverCheck(t.expect); } else if (isModelTarget(v)) { await app.request('ui.move', t.at); await sleep(200); }
      return click(t.at, { ...(o.double ? { double: true } : {}), ...(o.button ? { button: o.button } : {}), ...mods(o.with) });
    }
    case 'pick': {
      const o = v;
      if (o.input) await click(await handle(`dialog:${o.input}`));
      const t = await resolve(o.target ?? o);
      const cover = isModelTarget(o.target ?? o) && await uncovered(t.at);
      if (cover) failed(`${cover} covers ${JSON.stringify(o.target ?? o)}: change the view, or select it before opening the command`);
      if (t.expect) { await app.request('ui.move', t.at); await hoverCheck(t.expect); } else { await app.request('ui.move', t.at); await sleep(200); }
      return click(t.at, mods(o.with));
    }
    case 'hover': { const t = await resolve(v); return app.request('ui.move', t.at); }
    case 'drag': {
      const from = (await resolve(v.from)).at;
      const to = (await resolve(v.to)).at;
      return app.request('ui.drag', { x0: from.x, y0: from.y, x1: to.x, y1: to.y, ...(v.button ? { button: v.button } : {}) });
    }
    case 'scroll': { const t = await resolve(v.at); return app.request('ui.scroll', { ...t.at, delta: v.delta ?? -100 }); }
    case 'menu': {
      const t = await resolve(v.at);
      await click(t.at, { button: 'right' });
      let item;
      for (let i = 0; i < 12 && !item; i++) {
        await sleep(150);
        item = (await handles('menu:')).find((h) => h.name === `menu:${v.pick}` || h.name.endsWith(`:${v.pick}`));
      }
      if (!item) failed(`the context menu has no ${v.pick}`);
      return click(item);
    }
    case 'type': return typeText(String(v));
    case 'key': await app.request('ui.key', { key: String(v), ...mods(extra.with) }); return sleep(150);
    case 'shortcut': {
      const parts = String(v).split('+');
      const key = parts.pop();
      await app.request('ui.key', { key: key.length === 1 ? key.toUpperCase() : key, ...mods(parts) });
      return sleep(300);
    }
    case 'fill': return fill(v);
    case 'choose': return choose(v);
    case 'check': return check(v);
    case 'ok': {
      const before = (await app.request('ui.inspect')).dialog?.title;
      await click(await handle('dialog:ok'));
      // OK that leaves the same dialog open did nothing (a disabled Done, a missing pick).
      // A heavy feature (Shell) computes for many seconds after OK: wait while the app is busy.
      for (let i = 0, until = Date.now() + 120_000; i < 15 || Date.now() < until; i++) {
        await sleep(200);
        const d = (await app.request('ui.inspect')).dialog;
        if (!d || d.title !== before || !(await handles('dialog:ok')).length) return;
        const busy = ((await app.request('ui.operations').catch(() => ({}))).operations ?? []).length;
        if (i >= 15 && !busy) break;
      }
      failed(`OK left the ${before} dialog open (nothing picked, or a field the dialog refuses?)`);
    }
    case 'cancel': await click(await handle('dialog:cancel')); return sleep(200);
    case 'file_dialog': {
      // Stand-in: the recorder types the path into the file dialog; the dry run opens it directly.
      const p = v.asset || v.path ? lessonFile(lesson, v.asset ?? v.path) : null;
      if (v.save_as) {
        const to = path.join(work, v.save_as);
        fs.mkdirSync(path.dirname(to), { recursive: true });
        await exec('file.save_as', { path: to });
        return;
      }
      if (!p || !fs.existsSync(p)) failed(`no file ${v.asset ?? v.path}`);
      // The picker File › Open… shows opens the file; Insert's pickers add it to the design.
      const insert = v.insert ?? !/^file\.(open|recent)/.test(lastOpened ?? '');
      await app.request('ui.file', { path: p, insert });
      return waitIdle(60_000);
    }
    case 'view': await app.request('ui.view', { view: String(v), animate: false }); return sleep(200);
    case 'camera': {
      const r = await app.request('ui.camera', Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'zoom' && k !== 'over_ms')));
      if (v.zoom && typeof r?.distance === 'number') await app.request('ui.camera', { distance: r.distance * v.zoom });
      return;
    }
    case 'orbit': {
      const c = await app.request('ui.camera');
      return app.request('ui.camera', { yaw: c.yaw + ((v.yaw ?? 0) * Math.PI) / 180, pitch: c.pitch + ((v.pitch ?? 0) * Math.PI) / 180 });
    }
    case 'zoom': { const c = await app.request('ui.camera'); return app.request('ui.camera', { distance: c.distance / Number(v) }); }
    case 'section': notes.push('section views are not played yet'); return;
    case 'callout': case 'focus': await resolve(v.target); return;
    case 'pause': return sleep(Number(v) || 0);
    case 'show_check': return;
    // Built off screen on a fresh design: the reference replays from its first command.
    case 'cut_to': return startScene({ reference_until: v.reference_until }, lesson, scene);
    case 'wait': {
      // wait: idle | {for: idle} | {handle: x} | {for: {handle: x}} | {ms: n}
      const o = typeof v === 'object' ? (typeof v.for === 'object' ? { ...v, ...v.for } : v) : {};
      const w = typeof v === 'object' ? (typeof v.for === 'string' ? v.for : o.handle ? 'handle' : o.ms ? 'ms' : undefined) : v;
      const ms = o.timeout_ms || 20_000;
      if (w === 'dialog') { await handle('dialog:title', ms); return; }
      if (w === 'idle') return waitIdle(ms);
      if (w === 'handle') { await handle(o.handle, ms); return; }
      if (w === 'ms') return sleep(o.ms);
      if (w === 'done') unsupported('waiting for the Assistant needs the replay agent');
      return sleep(500);
    }
    case 'expect': return expectAll(v, lesson);
    case 'assistant':
      if (v?.connect) unsupported('connecting an agent needs a live agent or the replay agent (agent: replay), which does not exist yet');
      unsupported('Assistant scenes need the replay agent (agent: replay), which does not exist yet');
    // eslint-disable-next-line no-fallthrough
    case 'terminal': unsupported('terminal steps are not played');
    // eslint-disable-next-line no-fallthrough
    case 'file': unsupported(`file: ${JSON.stringify(v)}`);
    // eslint-disable-next-line no-fallthrough
    default: failed(`unknown action ${name}`);
  }
}
async function waitIdle(ms) {
  const until = Date.now() + ms;
  for (;;) {
    const o = await app.request('ui.operations').catch(() => ({ operations: [] }));
    const i = await app.request('ui.inspect').catch(() => ({}));
    if (!(o.operations ?? []).length && !i.file_busy) return;
    if (Date.now() > until) failed(`still busy after ${ms} ms`);
    await sleep(300);
  }
}

// ── scenes ─────────────────────────────────────────────────────────────────────────────────
function commandsOf(file) {
  const d = JSON.parse(fs.readFileSync(file, 'utf8'));
  return d.commands ?? [];
}
/** A file the lesson hands out, by the name its scripts use: in its folder or assets/, or a design
 *  kept as its command script (assets/fan40.json for fan40.sc), built once. As tools/lib/designs.mjs. */
const builtAssets = new Map();
function lessonFile(lesson, name) {
  const dirs = [lesson.dir, path.join(lesson.dir, 'assets')];
  const hit = dirs.map((d) => path.join(d, name)).find((f) => fs.existsSync(f));
  if (hit) return hit;
  const src = name.endsWith('.sc') && dirs.map((d) => path.join(d, name.replace(/\.sc$/, '.json'))).find((f) => fs.existsSync(f));
  if (!src) return null;
  if (!builtAssets.has(src)) {
    const out = path.join(work, `asset-${builtAssets.size}`, path.basename(name));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    execFileSync(CLI, ['run', src, '--save', out, '--quiet', '--script-relative'], { stdio: 'ignore', timeout: 600_000 });
    builtAssets.set(src, out);
  }
  return builtAssets.get(src);
}
async function runCommands(cmds, lesson) {
  const views = {};
  // A file a script names (file.insert_step's path) is relative to the script, as the CLI's
  // --script-relative reads it; the app resolves paths against its own working folder.
  const file = (k, v) => (typeof v === 'string' && /path|file/i.test(k) && !path.isAbsolute(v) ? lessonFile(lesson, v) ?? v : v);
  const sub = (x) => (Array.isArray(x) ? x.map(sub) : x && typeof x === 'object' ? (x.$view ? views[x.$view] : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, file(k, sub(v))]))) : x);
  for (const c of cmds) {
    const r = await exec(c.command, sub(c.params ?? {}));
    if (c.command.startsWith('drawing.view') && r && typeof r === 'object' && (r.label || r.name)) views[r.label ?? r.name] = r.id ?? r.view;
  }
}
async function freshDesign() {
  // A clean stage: no dialog, no Assistant panel (it narrows the viewport), no menus.
  for (let i = 0; i < 3; i++) await app.request('ui.key', { key: 'Escape' }).catch(() => {});
  await app.request('ui.agent_chat', { open: false }).catch(() => {});
  await app.request('ui.messages', { open: false }).catch(() => {});
  await app.request('ui.documents', { action: 'new' });
  await sleep(200);
  const docs = (await app.request('ui.documents', {}).catch(() => null));
  // Close every other design, so the new one is the only one.
  for (let i = 0; i < 5; i++) {
    const d = await app.request('ui.documents', {});
    const list = d.documents ?? d.list ?? [];
    if (list.length <= 1) break;
    if ((d.active ?? list.length - 1) === 0) break; // never close the new one
    await app.request('ui.documents', { action: 'close', index: 0, force: true });
    await sleep(150);
  }
  return docs;
}
/** Opens a built-in sample by its name, off screen (the start page's tiles are by index). */
async function openSample(name) {
  for (let i = 0; i < 40; i++) {
    try { await app.request('ui.home', { sample: i }); } catch (e) {
      if (/must be an index/.test(e.message)) break;
      throw e;
    }
    await waitIdle(60_000);
    // A sample loads in the background: wait until the active design is a named one (on a busy
    // machine that takes several seconds), then see whether it is the one.
    for (let t = 0; t < 150; t++) {
      const d = await app.request('ui.documents', {});
      const got = d.documents?.[d.active ?? 0]?.name;
      if (got === name) return;
      if (got && got !== 'Untitled' && !(await app.request('ui.inspect').catch(() => ({}))).file_busy && t > 10) break;
      await sleep(200);
    }
  }
  failed(`no sample named ${name}`);
}
async function startScene(start, lesson, scene, keep = false) {
  if (start && typeof start === 'object' && start.after) return; // continues the named scene
  if (!keep) await freshDesign();
  const fmStart = (() => { const s = lesson.fm.start; return typeof s === 'object' && s ? s['by-hand'] ?? Object.values(s)[0] : s; })();
  const startJson = path.join(lesson.dir, 'start.json');
  const runStart = async () => { if (fmStart === 'start.json' && fs.existsSync(startJson)) await runCommands(commandsOf(startJson), lesson); };
  const ref = () => commandsOf(path.join(lesson.dir, 'reference.json'));
  const reference = async (until) => {
    let cmds = ref();
    if (until) {
      // A mark, or (read, but the linter asks for a mark) the first n commands.
      const i = typeof until === 'number' ? until - 1 : cmds.findIndex((c) => c.mark === until);
      if (i < 0 || i >= cmds.length) failed(`reference.json has no mark ${until}`);
      cmds = cmds.slice(0, i + 1);
    }
    // A reference that repeats the start (most do) runs on a blank design.
    const selfContained = cmds.some((c) => c.command === 'parameters.add') || !fs.existsSync(startJson);
    if (!selfContained) await runStart();
    try { await runCommands(cmds, lesson); } catch (e) {
      if (selfContained && fs.existsSync(startJson)) { await freshDesign(); await runStart(); await runCommands(cmds, lesson); } else throw e;
    }
  };
  if (start === 'blank' || start === undefined || start === 'none') return;
  if (start === 'start') {
    if (fmStart === 'start.json') return runStart();
    if (String(fmStart).startsWith('file:')) { await app.request('ui.file', { path: lessonFile(lesson, fmStart.slice(5)) ?? path.join(lesson.dir, fmStart.slice(5)) }); return waitIdle(60_000); }
    if (String(fmStart).startsWith('sample:')) return openSample(fmStart.slice(7));
    unsupported(`start ${fmStart}`);
  }
  if (start === 'reference') return reference();
  if (start.reference_until) return reference(start.reference_until);
  if (start.script) return runCommands(commandsOf(path.join(lesson.dir, start.script)), lesson);
  if (start.file) { await app.request('ui.file', { path: lessonFile(lesson, start.file) ?? path.join(lesson.dir, start.file) }); await waitIdle(60_000); if (start.then) await runCommands(typeof start.then === 'string' ? commandsOf(path.join(lesson.dir, start.then)) : start.then, lesson); return; }
  unsupported(`scene start ${JSON.stringify(start)}`);
}

async function playScene(lesson, name, sc, rec) {
  notes = [];
  lastOpened = null;
  const t0 = Date.now();
  const res = { scene: name, status: 'ok', steps: (sc.steps ?? []).length };
  const cues = [];
  const out = rec && path.join(rec.dir, lesson.id);
  try {
    await startScene(sc.start, lesson, name);
    await sleep(300);
    if (!sc.start?.after) {
      // The start is built off screen: frame it as the learner would see it opened.
      await app.request('ui.view', { view: 'iso', animate: false }).catch(() => {});
      await app.request('ui.view', { view: 'fit', animate: false }).catch(() => {});
      await sleep(200);
    }
    if (rec) {
      // The start is built off screen; the video begins here, on the intro caption.
      fs.mkdirSync(path.join(out, 'stills'), { recursive: true });
      await sleep(500);
      await rec.screen.start(path.join(out, name));
      if (sc.intro) { await sleep(INTRO_MS); cues.push({ from: 0, to: rec.screen.now(), text: sc.intro }); }
    }
    for (const [si, st] of (sc.steps ?? []).entries()) {
      const from = rec?.screen.now();
      for (const [ai, a] of (st.do ?? []).entries()) {
        try { await perform(a, lesson, name); await sleep(PACE); } catch (e) {
          e.where = `step ${st.id ?? si + 1}, action ${ai + 1} (${JSON.stringify(a).slice(0, 120)})`;
          throw e;
        }
      }
      if (args.includes('--step-shots') && opt('--shots')) {
        fs.mkdirSync(opt('--shots'), { recursive: true });
        await app.request('ui.screenshot', { path: path.resolve(opt('--shots'), `${lesson.id}-${name}-${String(si + 1).padStart(2, '0')}-${st.id ?? ''}.png`) }).catch(() => {});
      }
      if (rec) {
        await sleep(st.hold_ms ?? 1500);
        cues.push({ from, to: rec.screen.now(), text: st.caption });
        if (st.still) await rec.screen.still(path.join(out, 'stills', `${name}-${st.id ?? si + 1}.png`));
      }
    }
    if (rec) {
      await rec.screen.still(path.join(out, `${name}-poster.jpg`));
      res.video = await rec.screen.stop();
      fs.writeFileSync(path.join(out, `${name}.vtt`), vtt(cues));
    }
    if (sc.end?.expect) {
      try { await expectAll(sc.end.expect, lesson); } catch (e) { e.where = 'end'; throw e; }
    }
    if (rec) {
      fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify({
        lesson: lesson.id, scene: name, solidcraft: INV.solidcraft, recorded: new Date().toISOString(),
        seconds: cues.at(-1)?.to, end_check: sc.end?.expect ?? null, end_check_passed: true, notes,
      }, null, 1));
    }
  } catch (e) {
    if (rec) {
      // A scene that doesn't pass leaves no media behind.
      await rec.screen.abort();
      for (const f of [res.video, path.join(out, `${name}.vtt`), path.join(out, `${name}-poster.jpg`)]) if (f) fs.rmSync(f, { force: true });
      delete res.video;
    }
    res.status = e instanceof Unsupported ? 'unsupported' : e instanceof StepFailed ? 'failed' : 'error';
    res.where = e.where;
    res.error = String(e.message).slice(0, 2000);
    if (opt('--shots') && res.status !== 'unsupported') {
      fs.mkdirSync(opt('--shots'), { recursive: true });
      const file = path.resolve(opt('--shots'), `${lesson.id}-${name}.png`);
      await app.request('ui.screenshot', { path: file }).catch(() => {});
      res.screenshot = file;
    }
    // Leave no dialog open for the next scene.
    for (let i = 0; i < 3; i++) await app.request('ui.key', { key: 'Escape' }).catch(() => {});
  }
  res.notes = notes;
  res.s = (Date.now() - t0) / 1000;
  return res;
}

// ── main ───────────────────────────────────────────────────────────────────────────────────
const ids = args.filter((a, i) => !a.startsWith('--') && !['--json', '--scene', '--shots', '--pace', '--record'].includes(args[i - 1]));
let lessons = allLessons();
if (ids.length) lessons = lessons.filter((l) => ids.includes(l.id));
if (args.includes('--mvp')) {
  const mvp = loadYaml(path.join(LESSONS, 'curriculum.yaml')).mvp ?? [];
  lessons = lessons.filter((l) => mvp.includes(l.id));
}
const record = opt('--record') && path.resolve(opt('--record'));
const ffmpeg = record && findFfmpeg();
if (record && !ffmpeg) { console.error('--record needs ffmpeg (FFMPEG, on PATH, or Playwright\'s)'); process.exit(2); }
const INTRO_MS = 3500;
let d = null;
let size = '';
const results = [];
for (const l of lessons) {
  const lesson = loadLesson(l.dir);
  const script = loadYaml(path.join(l.dir, 'script.yaml'));
  // The script's screen size, for the dry run too: a layout that hides a target fails in both.
  const want = { width: script.app?.width ?? 1280, height: script.app?.height ?? 800 };
  SCREEN = want;
  if (`${want.width}x${want.height}` !== size) {
    d?.shutdown();
    d = await desktop(want);
    app = await d.launch();
    size = `${want.width}x${want.height}`;
  } else {
    // A fresh app for every lesson: a drop-down's scroll, the sketch camera and other session
    // state carry over from one design to the next and made scenes pass or fail by run order.
    app = await d.launch();
  }
  const rec = record && { dir: record, screen: new ScreenRecorder({ display: d.display, ffmpeg }) };
  // The stage as the script sets it: theme, setup preferences, and when recording the cursor.
  const stage = async () => {
    if (script.app?.theme) await app.request('ui.prefs', { theme: script.app.theme }).catch((e) => notes.push(`theme: ${e.message}`));
    for (const s of script.setup ?? []) if (s.prefs) await app.request('ui.prefs', s.prefs).catch(() => {});
    if (rec) await app.request('ui.agent_cursor', { show: true, speed: script.app?.cursor_speed ?? 1, follow_camera: false }).catch((e) => notes.push(`no agent cursor: ${e.message}`));
  };
  await stage();
  let played = 0;
  for (const [name, sc] of Object.entries(script.scenes ?? {})) {
    if (opt('--scene') && opt('--scene') !== name) continue;
    // A fresh app for every scene too, unless it continues the last one: a section left open, a
    // dialog's scroll or the workspace carry over and made a scene pass alone and fail after another.
    if (played++ && !sc.start?.after) { app = await d.launch(); await stage(); }
    let r;
    try { r = await playScene(lesson, name, sc, rec); } catch (e) { r = { scene: name, status: 'error', error: String(e.message) }; }
    if (r.status === 'error' && /control channel closed|no reply after/.test(r.error ?? '')) {
      app = await d.launch();
      await stage();
    }
    r.lesson = lesson.id;
    results.push(r);
    const tag = { ok: 'ok         ', failed: 'FAILED     ', unsupported: 'unsupported', error: 'ERROR      ' }[r.status];
    console.log(`${tag} ${lesson.id} ${name} (${r.steps ?? '?'} steps, ${r.s?.toFixed(1)}s)${r.video ? ` → ${r.video}` : ''}${r.where ? ` at ${r.where}` : ''}${r.error ? `\n            ${r.error}` : ''}${r.notes?.length ? `\n            ${r.notes.join('; ')}` : ''}`);
  }
}
const c = (s) => results.filter((r) => r.status === s).length;
console.log(`\n${results.length} scenes: ${c('ok')} ok, ${c('failed')} failed, ${c('unsupported')} unsupported, ${c('error')} errors`);
if (opt('--json')) fs.writeFileSync(opt('--json'), JSON.stringify(results, null, 1));
d?.shutdown();
process.exit(results.every((r) => r.status === 'ok' || r.status === 'unsupported') ? 0 : 1);
