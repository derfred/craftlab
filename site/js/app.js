// How the page reaches SolidCraft. One interface, two ways:
//   webApp       the SolidCraft web app (wasm) in a same-origin frame: frame.contentWindow.solidcraft
//   desktopApp   the SolidCraft desktop app, through craftlab-desktop's /api/* (its control channel)
//
// Both: status(), revision(), exec(command, params) for read-only commands, and named actions.
// Lessons get this through ctx.app; they can't run commands that change the design, so a page
// can never damage the learner's work (design decision 10: read-only plus named actions).

export const READ_ONLY = [
  "inspect.measure",
  "parameters.list",
  "inspect.parameter_variants",
  "document.revision",
];

function refuse(command) {
  return new Error(`Not allowed from a lesson: ${command} (read-only commands only).`);
}

/** The web app in a frame. `getFrame` returns the <iframe> (or null): the frame may be in
 *  another window, when the instructions are popped out. */
export function webApp(getFrame) {
  const api = () => {
    const s = getFrame()?.contentWindow?.solidcraft;
    if (!s) throw new Error("SolidCraft is still starting.");
    return s;
  };
  return {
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
      if (!READ_ONLY.includes(command)) throw refuse(command);
      return api().execute(command, params);
    },
    /** Resolves once the app answers, or rejects after `ms` (default: wait as long as it takes;
     *  the app is a large download). */
    async ready(ms = Infinity) {
      const until = Date.now() + ms;
      for (;;) {
        try { return await api().request("document.revision"); } catch (e) {
          if (Date.now() > until) throw e;
        }
        await new Promise((r) => setTimeout(r, 300));
      }
    },
    // Keeping designs: in embed mode the app keeps nothing, the page does (docs/shell.md).
    exportDesign: () => api().request("document.export"),
    markSaved: (revision) => api().request("document.saved", { revision }),
    importDesign: (text, name) => api().request("document.import", { text, name }),
    async startDesign(name) { return api().execute("file.new", { name }); },
  };
}

async function readJson(r) {
  const body = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
  if (!r.ok) throw Object.assign(new Error(body.error ?? `HTTP ${r.status}`), { status: r.status });
  return body;
}

const post = (url, body) => fetch(url, {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}),
}).then(readJson);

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
    if (!READ_ONLY.includes(command)) throw refuse(command);
    const body = await post("/api/execute", { command, params });
    if (!body.ok) throw new Error(body.error);
    return body.result;
  },
  async ready() { return this.revision(); },
  startDesign: (lesson) => post("/api/actions/start-design", { lesson }),
  assistant: {
    send: (prompt) => post("/api/assistant/send", { prompt }),
    read: async (since) => readJson(await fetch(`/api/assistant/read${since != null ? `?since=${since}` : ""}`)),
  },
  setOnTop: (on) => post("/api/window", { on_top: !!on }),
};
