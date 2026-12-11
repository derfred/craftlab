// The lesson workspace. The shell loads the lesson's own module (lesson.json's `entry`) and
// hands it a context; the lesson renders its instructions, hints, demo and check into the
// panel. Contract: docs/harness.md.
//
//   web       the instructions beside the SolidCraft web app, framed from /app/. They can pop
//             out into a window of their own (?popout=1), which drives the app in this window.
//   desktop   the instructions fill this window; SolidCraft is the desktop app's own window.

import { platform, lessons, blocker, el } from "./platform.js";
import { webApp, desktopApp } from "./app.js";
import { storage } from "./storage.js";
import { createCheck } from "./checker.js";

const params = new URLSearchParams(location.search);
const id = params.get("id") ?? "";
const popout = params.has("popout");
const POLL_MS = 2000;

const $ = (sel) => document.querySelector(sel);
const root = $("#lesson-root");

function fail(message) {
  root.replaceChildren(el("p", { class: "error" }, message), el("p", {}, el("a", { href: "./" }, "All lessons")));
}

async function main() {
  const plat = await platform();
  const catalog = await lessons();
  const lesson = catalog.lessons.find((l) => l.id === id);
  if (!lesson) return fail(`There is no lesson "${id}".`);
  document.title = `${lesson.title} · craftlab`;
  $("#lesson-title").textContent = lesson.title;
  const why = blocker(lesson, plat);
  if (why) return fail(why);

  const store = storage(plat);
  const app = plat.kind === "desktop" ? desktopApp : setUpWebApp(plat, lesson, store);
  const watcher = watchApp(app, plat);

  if (plat.kind === "desktop") desktopTools(lesson);

  if (!popout) store.updateLesson(lesson.id, { status: (await store.lesson(lesson.id))?.status ?? "started" });

  const base = new URL(`/lessons/${encodeURIComponent(lesson.id)}/`, location.href).href;
  const check = createCheck(lesson, app);
  const ctx = {
    lesson,
    base,
    asset: (path) => new URL(path, base).href,
    platform: { kind: plat.kind, assistant: !!plat.assistant },
    app: {
      exec: (command, p) => app.exec(command, p),
      revision: () => app.revision(),
      status: () => app.status(),
      onChange: (cb) => watcher.listen(cb),
    },
    actions: {
      startDesign: () => app.startDesign(plat.kind === "desktop" ? lesson.id : lesson.title),
    },
    assistant: plat.kind === "desktop" && plat.assistant ? desktopApp.assistant : null,
    progress: {
      get: () => store.lesson(lesson.id),
      set: (patch) => store.updateLesson(lesson.id, patch),
      complete: () => store.updateLesson(lesson.id, { status: "done" }),
    },
    check: {
      available: check.available,
      async run() {
        const result = await check.run();
        if (result.status === "pass") await store.updateLesson(lesson.id, { status: "done" });
        return result;
      },
    },
  };

  let mod;
  try {
    mod = await import(new URL(lesson.entry, base).href);
  } catch (e) {
    return fail(`The lesson's script (${lesson.entry}) didn't load: ${e.message}`);
  }
  if (typeof mod.mount !== "function") return fail(`${lesson.entry} has no mount(root, ctx) function.`);
  root.replaceChildren();
  const cleanup = await mod.mount(root, ctx);
  addEventListener("pagehide", () => { if (typeof cleanup === "function") cleanup(); watcher.stop(); });
}

/** Frames the web app (or, in a popped-out window, finds the frame in the main window) and
 *  keeps the lesson's design in the browser. */
function setUpWebApp(plat, lesson, store) {
  if (popout) {
    document.body.classList.add("popout");
    // Tell the main window at once: its own check runs on a timer, slowed while it's in the background.
    addEventListener("pagehide", () => {
      try { window.opener?.postMessage({ craftlab: "popout-closed", id: lesson.id }, location.origin); } catch { /* opener gone */ }
    });
    return webApp(() => {
      try { return window.opener?.document.getElementById("app-frame") ?? null; } catch { return null; }
    });
  }
  const split = $("#split");
  const pane = $("#app-pane");
  split.classList.add("with-app");
  pane.hidden = false;
  const frame = el("iframe", { id: "app-frame", title: "SolidCraft", src: plat.app.url, allow: "fullscreen; clipboard-read; clipboard-write" });
  pane.append(frame);
  const app = webApp(() => frame);
  keepDesign(app, lesson, store).catch((e) => console.warn("craftlab: design keeping stopped:", e));
  webTools(lesson, store);
  return app;
}

/** In embed mode the app keeps nothing: put the lesson's design back when it starts (the saved
 *  one, else the lesson's start file), and save it whenever it changes. */
async function keepDesign(app, lesson, store) {
  await app.ready();
  const kept = await store.designs.load(lesson.id);
  let text = kept?.text;
  if (!text && lesson.start) {
    const r = await fetch(new URL(lesson.start, new URL(`/lessons/${encodeURIComponent(lesson.id)}/`, location.href)));
    if (r.ok) text = await r.text();
  }
  // The revision that is already kept: the one just put back. Otherwise none, so the first
  // look saves whatever the learner did while the design was being loaded.
  let last;
  if (text) {
    await app.importDesign(text, kept?.name ?? lesson.title);
    if (kept?.text) last = (await app.revision())?.revision;
  }
  for (;;) {
    await new Promise((r) => setTimeout(r, POLL_MS));
    let rev;
    try { rev = (await app.revision())?.revision; } catch { continue; }
    if (rev === last) continue;
    try {
      const doc = await app.exportDesign();
      await store.designs.save(lesson.id, { text: doc.text, name: doc.name, revision: doc.revision, saved: new Date().toISOString() });
      await app.markSaved(doc.revision);
      last = doc.revision;
    } catch (e) {
      console.warn("craftlab: couldn't keep the design:", e);
    }
  }
}

function webTools(lesson, store) {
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
    async onclick() {
      if (!confirm("Throw away your design for this lesson and start again?")) return;
      await store.designs.remove(lesson.id);
      location.reload();
    },
  }, "Start over");
  tools.append(popBtn, reset);
}

function desktopTools(lesson) {
  const tools = $("#tools");
  if (popout) return;
  const start = el("button", {
    type: "button", title: "Open a new design for this lesson in SolidCraft",
    async onclick() {
      start.disabled = true;
      try { await desktopApp.startDesign(lesson.id); } catch (e) { alert(e.message); } finally { start.disabled = false; }
    },
  }, "New design in SolidCraft");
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
    listen(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    stop() { stopped = true; },
  };
}

main().catch((e) => fail(`Something went wrong: ${e.message}`));
