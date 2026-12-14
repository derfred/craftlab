// The lesson workspace. The shell loads the lesson's own module (lesson.json's `entry`; for the
// built lessons, the shared renderer lesson-page/lesson-page.js) and hands it a context; the
// lesson renders its page, hints, demo and check into the panel. Contract: docs/shell.md.
//
// A lesson has variants (by hand, with the Assistant, the Assistant as reviewer), chosen with
// ?variant=; each has its own start and, on the web, its own kept design.
//
//   web       the instructions beside the SolidCraft web app, framed from /app/. They can pop
//             out into a window of their own (?popout=1), which drives the app in this window.
//   desktop   the instructions fill this window; SolidCraft is the desktop app's own window.

import { platform, lessons, blocker, el } from "./platform.js";
import { webApp, desktopApp, setReadOnly } from "./app.js";
import { storage } from "./storage.js";
import { createCheck } from "./checker.js";

const params = new URLSearchParams(location.search);
const id = params.get("id") ?? "";
const popout = params.has("popout");
const wantedVariant = params.get("variant");
const POLL_MS = 2000;

const $ = (sel) => document.querySelector(sel);
const root = $("#lesson-root");

function fail(message) {
  root.replaceChildren(el("p", { class: "error" }, message), el("p", {}, el("a", { href: "./" }, "All lessons")));
}

/** The variants that can run here: the Assistant's need the desktop app. */
export function runnableVariants(info, plat) {
  const all = info.variants?.length ? info.variants : ["by-hand"];
  return all.filter((v) => v === "by-hand" || (plat.kind === "desktop" && plat.assistant));
}

/** Where the web page keeps a variant's design: the first variant under the lesson's id (as
 *  before variants existed), the others beside it. */
const designKey = (lesson, info, variant) => (variant === (info.variants?.[0] ?? "by-hand") ? lesson.id : `${lesson.id}#${variant}`);

async function main() {
  const plat = await platform();
  setReadOnly(plat.read_only);
  desktopApp.copyAvailable = !!plat.copy;
  const catalog = await lessons();
  const lesson = catalog.lessons.find((l) => l.id === id);
  if (!lesson) return fail(`There is no lesson "${id}".`);
  document.title = `${lesson.title} · craftlab`;
  $("#lesson-title").textContent = lesson.title;
  const why = blocker(lesson, plat);
  if (why) return fail(why);

  const base = new URL(`/lessons/${encodeURIComponent(lesson.id)}/`, location.href).href;
  // The whole lesson.json: the catalog carries only what the shell lists.
  const info = await fetch(new URL("lesson.json", base)).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  const variants = runnableVariants(info, plat);
  if (!variants.length) return fail("This lesson needs the Assistant, which is in the SolidCraft desktop app: use craftlab desktop.");
  const variant = variants.includes(wantedVariant) ? wantedVariant : variants[0];
  const start = info.starts?.[variant] ?? { kind: "blank" };

  const store = storage(plat);
  const app = plat.kind === "desktop" ? desktopApp : setUpWebApp(plat, lesson, store, { info, variant, start, base });
  const watcher = watchApp(app, plat);

  if (plat.kind === "desktop") desktopTools(lesson, variant);

  if (!popout) {
    const status = (await store.lesson(lesson.id).catch(() => null))?.status ?? "started";
    store.updateLesson(lesson.id, { status }).catch((e) => console.warn("craftlab:", e));
  }

  /** The start design's text, for checks that compare with it (`unchanged`). */
  const startText = async (v) => {
    const s = info.starts?.[v];
    if (s?.kind === "sample" && app.sampleText) return app.sampleText(s.index).catch(() => null);
    return null;
  };
  const check = createCheck({ lesson, base, app, platform: plat, startText });
  const ctx = {
    lesson,
    info,
    base,
    asset: (path) => new URL(path, base).href,
    platform: { kind: plat.kind, assistant: !!plat.assistant },
    variant,
    variants,
    /** Shows another variant (the page reloads with it). */
    setVariant(v) {
      const u = new URL(location.href);
      u.searchParams.set("variant", v);
      location.href = u.href;
    },
    app: {
      exec: (command, p) => app.exec(command, p),
      revision: () => app.revision(),
      status: () => app.status(),
      onChange: (cb) => watcher.listen(cb),
    },
    actions: {
      /** A design for this variant from its start: on the desktop a new tab; on the web the
       *  framed design is replaced (after asking), as "Start over" does. */
      async startDesign() {
        if (plat.kind === "desktop") return app.startDesign(lesson.id, variant);
        return webStartOver(store, designKey(lesson, info, variant));
      },
      async openSample(index) {
        if (plat.kind === "desktop") return app.openSample(index);
        return app.openSample(index, lesson.title);
      },
      /** A file the lesson hands out: put on disk and opened (desktop), downloaded (web). */
      async openAsset(path) {
        if (plat.kind === "desktop") return app.openAsset(lesson.id, path);
        const a = el("a", { href: new URL(path, base).href, download: path.split("/").pop() });
        document.body.append(a);
        a.click();
        a.remove();
        return { downloaded: true };
      },
    },
    assistant: plat.kind === "desktop" && plat.assistant ? desktopApp.assistant : null,
    progress: {
      get: () => store.lesson(lesson.id),
      set: (patch) => store.updateLesson(lesson.id, patch),
      complete: () => store.updateLesson(lesson.id, { status: "done" }),
    },
    check: {
      available: check.available,
      spec: () => check.spec(),
      /** Runs the variant's checks (or the stretch's) and records the result. */
      async run({ stretch = false } = {}) {
        const rec = (await store.lesson(lesson.id).catch(() => null)) ?? {};
        const key = stretch ? `${variant}:stretch` : variant;
        const result = await check.run({ variant, stretch, ticks: rec.ticks?.[variant] ?? {} });
        const checks = { ...(rec.checks ?? {}) };
        checks[key] = {
          status: result.status,
          at: new Date().toISOString(),
          passed: (result.items ?? []).filter((i) => i.status === "pass").map((i) => i.id),
          ...(result.milestones ? { milestones: result.milestones.filter((m) => m.passed).map((m) => m.name) } : {}),
        };
        const patch = { checks };
        if (result.status === "pass" && !stretch) patch.status = "done";
        await store.updateLesson(lesson.id, patch).catch((e) => console.warn("craftlab:", e));
        return result;
      },
      /** Self-check items: the learner ticks them; they count as passed when ticked. */
      async tick(itemId, on) {
        const rec = (await store.lesson(lesson.id).catch(() => null)) ?? {};
        const ticks = { ...(rec.ticks ?? {}) };
        ticks[variant] = { ...(ticks[variant] ?? {}), [itemId]: !!on };
        await store.updateLesson(lesson.id, { ticks });
      },
      async ticks() {
        return (await store.lesson(lesson.id).catch(() => null))?.ticks?.[variant] ?? {};
      },
    },
  };

  // The engine renders every lesson (site/engine/lesson-page.js) unless the lesson brings a page
  // module of its own (`entry`, relative to its folder): content stays data.
  const entryUrl = lesson.entry ? new URL(lesson.entry, base).href : new URL("/engine/lesson-page.js", location.href).href;
  const entryName = lesson.entry ?? "the lesson page";
  let mod;
  try {
    mod = await import(entryUrl);
  } catch (e) {
    return fail(`The lesson's script (${entryName}) didn't load: ${e.message}`);
  }
  if (typeof mod.mount !== "function") return fail(`${entryName} has no mount(root, ctx) function.`);
  root.replaceChildren();
  const cleanup = await mod.mount(root, ctx);
  addEventListener("pagehide", () => { if (typeof cleanup === "function") cleanup(); watcher.stop(); });
}

/** Throws the kept design away and reloads: the variant's start is put back. */
let keeperOfPage = null;
async function webStartOver(store, key, ask = true) {
  if (ask && !confirm("Throw away your design for this lesson and start again?")) return { started: false };
  // Stop saving first: a save still under way would put the design back.
  await keeperOfPage?.stop();
  await store.designs.remove(key);
  location.reload();
  return { started: true };
}

/** Frames the web app (or, in a popped-out window, finds the frame in the main window) and
 *  keeps the lesson's design in the browser. */
function setUpWebApp(plat, lesson, store, page) {
  if (popout) {
    document.body.classList.add("popout");
    // Tell the main window at once: its own check runs on a timer, slowed while it's in the background.
    addEventListener("pagehide", () => {
      try { window.opener?.postMessage({ craftlab: "popout-closed", id: lesson.id }, location.origin); } catch { /* opener gone */ }
    });
    return webApp(() => {
      try { return window.opener?.document.getElementById("app-frame") ?? null; } catch { return null; }
    }, { appUrl: plat.app.url });
  }
  const split = $("#split");
  const pane = $("#app-pane");
  split.classList.add("with-app");
  pane.hidden = false;
  const frame = el("iframe", { id: "app-frame", title: "SolidCraft", src: plat.app.url, allow: "fullscreen; clipboard-read; clipboard-write" });
  pane.append(frame);
  const app = webApp(() => frame, { appUrl: plat.app.url });
  const key = designKey(lesson, page.info, page.variant);
  keeperOfPage = keepDesign(app, lesson, store, { ...page, key });
  webTools(lesson, store, key);
  return app;
}

/** Shown in the header when the learner's design isn't being kept. */
function designWarning(message, detail) {
  let w = $("#design-warning");
  if (!w) {
    w = el("span", { id: "design-warning", class: "pill bad" });
    $("#tools").prepend(w);
  }
  w.textContent = message;
  w.title = detail ?? "";
}

/** In embed mode the app keeps nothing: put the lesson's design back when it starts (the saved
 *  one, else the variant's start: a built design or the Sample Plate), and save it whenever it
 *  changes. Returns {stop}, which ends the loop and waits for a save in progress. */
function keepDesign(app, lesson, store, { key, start, base }) {
  let stopped = false;
  let saving = Promise.resolve();
  const run = async () => {
    await app.ready();
    if (stopped) return;
    const kept = await store.designs.load(key);
    let text = kept?.text;
    if (!text && start.kind === "design") {
      if (!start.design) designWarning("Lesson design missing", start.problem ?? "this start isn't built for the web");
      else {
        const r = await fetch(new URL(start.design, base));
        if (r.ok) text = await r.text();
        else designWarning("Lesson design missing", `${start.design}: HTTP ${r.status}`);
      }
    } else if (!text && start.kind === "sample") {
      text = await app.sampleText(start.index).catch((e) => { designWarning("Sample not opened", e.message); return null; });
    }
    // The revision that is already kept: the one just put back. Otherwise none, so the first
    // look saves whatever the learner did while the design was being loaded.
    let last;
    if (text) {
      try {
        await app.importDesign(text, kept?.name ?? lesson.title);
        if (kept?.text) last = (await app.revision())?.revision;
      } catch (e) {
        designWarning("Design not restored", e.message);
      }
    }
    while (!stopped) {
      await new Promise((r) => setTimeout(r, POLL_MS));
      if (stopped) break;
      let rev;
      try { rev = (await app.revision())?.revision; } catch { continue; }
      if (rev === last) continue;
      saving = (async () => {
        const doc = await app.exportDesign();
        if (stopped) return;
        await store.designs.save(key, { text: doc.text, name: doc.name, revision: doc.revision, saved: new Date().toISOString() });
        await app.markSaved(doc.revision);
        last = doc.revision;
        $("#design-warning")?.remove();
      })().catch((e) => designWarning("Design not saved", e.message));
      await saving;
    }
  };
  run().catch((e) => designWarning("Design not being kept", e.message));
  return {
    async stop() { stopped = true; await saving; },
  };
}

function webTools(lesson, store, key) {
  const tools = $("#tools");
  const split = $("#split");
  let win = null;
  let timer = null;
  const bringBack = () => {
    clearInterval(timer);
    if (win && !win.closed) win.close();
    win = null;
    split.classList.remove("popped-out");
    $("#popped").hidden = true;
    popBtn.disabled = false;
  };
  const popBtn = el("button", {
    type: "button", title: "Show the instructions in a window of their own",
    onclick() {
      win = window.open(`lesson.html?id=${encodeURIComponent(lesson.id)}&popout=1`, `craftlab-${lesson.id}`, "popup,width=520,height=860");
      if (!win) { alert("The browser blocked the window. Allow pop-ups for this site and try again."); return; }
      split.classList.add("popped-out");
      $("#popped").hidden = false;
      popBtn.disabled = true;
      timer = setInterval(() => { if (win?.closed) bringBack(); }, 500);
    },
  }, "Pop out instructions");
  $("#bring-back").addEventListener("click", bringBack);
  addEventListener("message", (e) => {
    if (e.origin !== location.origin || e.data?.craftlab !== "popout-closed" || e.data.id !== lesson.id) return;
    // pagehide also fires when the popped-out window reloads: bring back only if it's gone.
    setTimeout(() => { if (win?.closed) bringBack(); }, 200);
  });
  addEventListener("pagehide", () => { if (win && !win.closed) win.close(); });

  const reset = el("button", {
    type: "button", title: "Throw away this lesson's design and start again",
    onclick: () => webStartOver(store, key),
  }, "Start over");
  tools.append(popBtn, reset);
}

function desktopTools(lesson, variant) {
  const tools = $("#tools");
  if (popout) return;
  const start = el("button", {
    type: "button", title: "Open this lesson's start in a new tab in SolidCraft",
    async onclick() {
      start.disabled = true;
      try { await desktopApp.startDesign(lesson.id, variant); } catch (e) { alert(e.message); } finally { start.disabled = false; }
    },
  }, "Open the start in SolidCraft");
  let onTop = false;
  const top = el("button", {
    type: "button", "aria-pressed": "false", title: "Keep this window above SolidCraft",
    async onclick() {
      onTop = !onTop;
      top.setAttribute("aria-pressed", String(onTop));
      top.textContent = onTop ? "On top ✓" : "Keep on top";
      await desktopApp.setOnTop(onTop).catch(() => {});
    },
  }, "Keep on top");
  tools.append(start, top);
}

/** Polls the open design's revision: the status pill, and onChange for lessons. */
function watchApp(app, plat) {
  const pill = $("#app-state");
  const listeners = new Set();
  let last;
  let lastRev;
  let stopped = false;
  const tick = async () => {
    if (stopped) return;
    try {
      const rev = await app.revision();
      pill.className = "pill ok";
      pill.textContent = plat.kind === "desktop" ? "SolidCraft connected" : "SolidCraft ready";
      const key = `${rev?.document_id}:${rev?.revision}`;
      if (key !== last) {
        last = key;
        lastRev = rev;
        for (const cb of listeners) { try { cb(rev); } catch (e) { console.error(e); } }
      }
    } catch (e) {
      pill.className = plat.kind === "desktop" ? "pill bad" : "pill";
      pill.textContent = plat.kind === "desktop" ? "SolidCraft not reachable" : "SolidCraft starting…";
      pill.title = e.message;
    }
    setTimeout(tick, POLL_MS);
  };
  tick();
  return {
    /** cb(rev) on every change, and at once with the current revision if it is known: a lesson
     *  mounted after the app connected still sees the design as it is. */
    listen(cb) {
      listeners.add(cb);
      if (last !== undefined) queueMicrotask(() => { if (listeners.has(cb)) { try { cb(lastRev); } catch (e) { console.error(e); } } });
      return () => listeners.delete(cb);
    },
    stop() { stopped = true; },
  };
}

main().catch((e) => fail(`Something went wrong: ${e.message}`));
