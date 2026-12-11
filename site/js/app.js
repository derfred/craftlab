// How the page reaches SolidCraft. One interface, two ways:
//   webApp       the SolidCraft web app (wasm) in a same-origin frame: frame.contentWindow.solidcraft
//   desktopApp   the SolidCraft desktop app, through craftlab-desktop's /api/* (its control channel)
//
// Both: status(), revision(), exec(command, params) for read-only commands, named actions
// (startDesign, openSample, openAsset) and scratch copies for the checker (copy, design, open).
// Lessons get this through ctx.app and ctx.actions; they can't run commands that change the
// design, so a page can never damage the learner's work (design decision 10: read-only plus named
// actions). The read-only commands are the shell's list, from /api/platform: one list, which the
// desktop shell enforces again on its side.

let readOnly = new Set(["document.revision"]);

/** Takes the shell's list of read-only commands (platform.read_only). */
export function setReadOnly(list) {
  if (Array.isArray(list)) readOnly = new Set(list);
}

function refuse(command) {
  return new Error(`Not allowed from a lesson: ${command} (read-only commands only).`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Waits until a frame's app answers; rejects after `ms`. */
async function answering(getApi, ms = Infinity) {
  const until = Date.now() + ms;
  for (;;) {
    try {
      const s = getApi();
      await s.request("document.revision");
      return s;
    } catch (e) {
      if (Date.now() > until) throw e;
    }
    await sleep(300);
  }
}

/** A hidden frame of the web app, for work the learner mustn't see: the checker's scratch copy
 *  and opening a built-in sample (the embed has no start page). */
function hiddenFrame(url) {
  const frame = document.createElement("iframe");
  frame.src = url;
  frame.title = "SolidCraft (scratch copy)";
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  // Off screen but laid out: the app does its work between frames, which a display:none frame
  // never draws.
  Object.assign(frame.style, { position: "fixed", left: "-10000px", top: "0", width: "800px", height: "600px", border: "0" });
  document.body.append(frame);
  const api = () => {
    const s = frame.contentWindow?.solidcraft;
    if (!s) throw new Error("SolidCraft is still starting.");
    return s;
  };
  return { frame, api, ready: (ms) => answering(api, ms), remove: () => frame.remove() };
}

/** The checker's copies on the web: hidden frames of the app, each holding one design at a time.
 *  A copy is a design put into a free frame (document.import); copies can nest (a change test
 *  that compares with the reference holds two), so there are as many frames as copies open at
 *  once, up to MAX_FRAMES. Another design the checker compares with is saved into a frame's
 *  virtual file system (/upload/craftlab/) before a copy there needs it. */
const MAX_FRAMES = 3;
function webCopies(appUrl) {
  const frames = []; // {helper, busy, placed: Set<path>}
  const placed = new Map(); // /upload path → design text
  const waiting = [];
  let n = 0;
  const free = async () => {
    for (;;) {
      let f = frames.find((x) => !x.busy);
      if (!f && frames.length < MAX_FRAMES) {
        f = { helper: hiddenFrame(appUrl), busy: false, placed: new Set() };
        frames.push(f);
      }
      if (f) { f.busy = true; return f; }
      await new Promise((r) => waiting.push(r));
    }
  };
  const release = (f) => { f.busy = false; waiting.shift()?.(); };
  return {
    /** A copy of `text`. */
    async open(text, name) {
      const f = await free();
      try {
        const s = await f.helper.ready(180_000);
        for (const [path, t] of placed) {
          if (f.placed.has(path)) continue;
          await s.request("document.import", { text: t, name: "Placed" });
          await s.execute("file.save_as", { path });
          f.placed.add(path);
        }
        await s.request("document.import", { text, name: name ?? "Copy" });
        let closed = false;
        return {
          exec: (command, params = {}) => s.execute(command, params),
          async close() { if (!closed) { closed = true; release(f); } },
        };
      } catch (e) {
        release(f);
        throw e;
      }
    },
    /** A path a copy can insert the design from (saved into each frame before its next copy). */
    place(text) {
      const path = `/upload/craftlab/design-${++n}.sc`;
      placed.set(path, text);
      return path;
    },
    textOf: (path) => placed.get(path),
    stop() { for (const f of frames) f.helper.remove(); frames.length = 0; },
  };
}

/** The Sample Plate as the web app builds it (`?sample`), as design text. Other samples have no
 *  such door in the web app. */
let sampleText = null;
async function webSample(appUrl, index) {
  if (index !== 0) throw new Error("Only the Sample Plate opens on the web.");
  if (sampleText) return sampleText;
  const h = hiddenFrame(`${appUrl}${appUrl.includes("?") ? "&" : "?"}sample`);
  try {
    const s = await h.ready(180_000);
    for (let i = 0; i < 100; i++) {
      const doc = await s.request("document.export");
      if (JSON.parse(doc.text).features?.length) return (sampleText = doc.text);
      await sleep(300);
    }
    throw new Error("The sample didn't open.");
  } finally { h.remove(); }
}

/** The web app in a frame. `getFrame` returns the <iframe> (or null): the frame may be in
 *  another window, when the instructions are popped out. */
export function webApp(getFrame, { appUrl = "/app/?embed=editor" } = {}) {
  const api = () => {
    const s = getFrame()?.contentWindow?.solidcraft;
    if (!s) throw new Error("SolidCraft is still starting.");
    return s;
  };
  const copies = webCopies(appUrl);
  addEventListener("pagehide", () => copies.stop());
  const app = {
    kind: "web",
    async status() {
      try {
        return { connected: true, document: await api().request("document.revision") };
      } catch (e) {
        return { connected: false, error: e.message };
      }
    },
    revision: () => api().request("document.revision"),
    async exec(command, params = {}) {
      if (!readOnly.has(command)) throw refuse(command);
      return api().execute(command, params);
    },
    /** Resolves once the app answers, or rejects after `ms` (default: wait as long as it takes;
     *  the app is a large download). */
    ready: (ms = Infinity) => answering(api, ms),
    // Keeping designs: in embed mode the app keeps nothing, the page does (docs/shell.md).
    exportDesign: () => api().request("document.export"),
    markSaved: (revision) => api().request("document.saved", { revision }),
    importDesign: (text, name) => api().request("document.import", { text, name }),
    async startDesign(name) { return api().execute("file.new", { name }); },
    /** The built-in sample's design text (the web app opens only the Sample Plate this way). */
    sampleText: (index) => webSample(appUrl, index),
    async openSample(index, name) {
      const text = await webSample(appUrl, index);
      await app.importDesign(text, name);
      return text;
    },
    // The checker's copies.
    copyAvailable: true,
    /** A copy of the learner's design as it is now. */
    async copy() {
      const doc = await app.exportDesign();
      return copies.open(doc.text, doc.name);
    },
    /** Makes a design the checker compares with available to a copy: its path there. */
    placeDesign: async (text) => copies.place(text),
    /** A copy of a design placed before. */
    async openPlaced(path) {
      const text = copies.textOf(path);
      if (!text) throw new Error(`no design ${path} here`);
      return copies.open(text);
    },
  };
  return app;
}

async function readJson(r) {
  const body = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
  if (!r.ok) throw Object.assign(new Error(body.error ?? `HTTP ${r.status}`), { status: r.status });
  return body;
}

const post = (url, body) => fetch(url, {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}),
}).then(readJson);

/** A copy on the desktop: a headless solidcraft-cli session the desktop shell runs. */
async function desktopCopy(design) {
  const { id } = await post("/api/copy/open", design ? { design } : {});
  let closed = false;
  return {
    async exec(command, params = {}) {
      const body = await post("/api/copy/exec", { id, command, params });
      if (!body.ok) throw new Error(body.error);
      return body.result;
    },
    async close() {
      if (closed) return;
      closed = true;
      await post("/api/copy/close", { id }).catch(() => {});
    },
  };
}

/** The desktop app, through craftlab-desktop. */
export const desktopApp = {
  kind: "desktop",
  async status() {
    try { return await readJson(await fetch("/api/status")); } catch (e) {
      return { connected: false, error: e.message };
    }
  },
  async revision() { return readJson(await fetch("/api/revision")); },
  async exec(command, params = {}) {
    if (!readOnly.has(command)) throw refuse(command);
    const body = await post("/api/execute", { command, params });
    if (!body.ok) throw new Error(body.error);
    return body.result;
  },
  async ready() { return this.revision(); },
  /** A new design for the lesson's variant, made from its start (desktop shell: starts in
   *  lesson.json). `reset` puts a start folder's files back as the lesson hands them out. */
  startDesign: (lesson, variant, reset) => post("/api/actions/start-design", { lesson, variant, reset: !!reset }),
  openSample: (index) => post("/api/actions/open-sample", { index }),
  openAsset: (lesson, asset) => post("/api/actions/open-asset", { lesson, asset }),
  assistant: {
    send: (prompt) => post("/api/assistant/send", { prompt }),
    read: async (since) => readJson(await fetch(`/api/assistant/read${since != null ? `?since=${since}` : ""}`)),
  },
  setOnTop: (on) => post("/api/window", { on_top: !!on }),
  // The checker's copies; copyAvailable is set from platform.copy (solidcraft-cli found).
  copyAvailable: false,
  copy: () => desktopCopy(null),
  /** The path of a lesson design (`reference`, `start`, …) a copy can read, or null. */
  async lessonDesign(lesson, what, variant) {
    return (await post("/api/copy/design", { lesson, what, variant })).path;
  },
  openPlaced: (path) => desktopCopy(path),
};
