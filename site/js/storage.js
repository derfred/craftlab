// Where progress (and, on the web, designs) are kept.
//   web       progress in localStorage; designs in IndexedDB, as the embedded app keeps nothing
//   desktop   progress in a file in the learner's data folder (GET/PUT /api/progress); designs
//             are the desktop app's own files, so there are none to keep here
//
// Progress: {lessons: {<id>: {status: "started" | "done", updated: ISO time, ...lesson's own}}}

const PROGRESS_KEY = "craftlab.progress.v1";

function emptyProgress() { return { lessons: {} }; }

function webProgress() {
  return {
    async load() {
      try {
        const v = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "null");
        return v && typeof v.lessons === "object" ? v : emptyProgress();
      } catch { return emptyProgress(); }
    },
    async save(p) {
      try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)); } catch { /* private window: not kept */ }
    },
  };
}

function fileProgress() {
  return {
    async load() {
      const r = await fetch("/api/progress");
      if (!r.ok) return emptyProgress();
      const v = await r.json().catch(() => null);
      return v && typeof v.lessons === "object" ? v : emptyProgress();
    },
    async save(p) {
      const r = await fetch("/api/progress", {
        method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(p),
      });
      if (!r.ok) throw new Error(`couldn't save progress: HTTP ${r.status}`);
    },
  };
}

// IndexedDB, one record per lesson: {text, name, revision, saved}.
function idb() {
  let db;
  const open = () => db ??= new Promise((resolve, reject) => {
    const req = indexedDB.open("craftlab", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("designs");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const tx = async (mode, fn) => {
    const d = await open();
    return new Promise((resolve, reject) => {
      const t = d.transaction("designs", mode);
      const req = fn(t.objectStore("designs"));
      t.oncomplete = () => resolve(req?.result);
      t.onerror = () => reject(t.error);
    });
  };
  return {
    load: (id) => tx("readonly", (s) => s.get(id)).catch(() => null),
    save: (id, rec) => tx("readwrite", (s) => s.put(rec, id)),
    remove: (id) => tx("readwrite", (s) => s.delete(id)),
  };
}

export function storage(plat) {
  const progress = plat.storage === "file" ? fileProgress() : webProgress();
  const designs = plat.kind === "web" ? idb() : null;
  // Serialise writes so two quick updates don't lose each other.
  let queue = Promise.resolve();
  return {
    progress: () => progress.load(),
    async lesson(id) { return (await progress.load()).lessons[id] ?? null; },
    updateLesson(id, patch) {
      queue = queue.then(async () => {
        const p = await progress.load();
        p.lessons[id] = { ...(p.lessons[id] ?? {}), ...patch, updated: new Date().toISOString() };
        await progress.save(p);
        return p.lessons[id];
      });
      return queue;
    },
    designs,
  };
}
