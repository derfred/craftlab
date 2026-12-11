// Where progress (and, on the web, designs) are kept.
//   web       progress in localStorage; designs in IndexedDB, as the embedded app keeps nothing
//   desktop   progress in a file in the learner's data folder (GET/PUT /api/progress); designs
//             are the desktop app's own files, so there are none to keep here
//
// Progress: {lessons: {<id>: {status: "started" | "done", updated: ISO time, ...lesson's own}}}

const PROGRESS_KEY = "craftlab.progress.v1";
const valid = (v) => v && typeof v.lessons === "object" && !Array.isArray(v.lessons);

function emptyProgress() { return { lessons: {} }; }

function webProgress() {
  return {
    async load() {
      let raw;
      try { raw = localStorage.getItem(PROGRESS_KEY); } catch { return emptyProgress(); /* storage off */ }
      if (raw == null) return emptyProgress();
      let v = null;
      try { v = JSON.parse(raw); } catch { /* damaged */ }
      if (valid(v)) return v;
      // Damaged: keep a copy before anything writes over it.
      try { localStorage.setItem(`${PROGRESS_KEY}.broken-${Date.now()}`, raw); } catch { /* full */ }
      console.warn("craftlab: saved progress was damaged; a copy is kept in localStorage");
      return emptyProgress();
    },
    async save(p) {
      try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)); } catch { /* private window: not kept */ }
    },
  };
}

function fileProgress() {
  return {
    async load() {
      // A failure is an error, never an empty record: saving that would replace the file.
      const r = await fetch("/api/progress");
      const v = await r.json().catch(() => null);
      if (!r.ok) throw new Error(`couldn't read progress: ${v?.error ?? `HTTP ${r.status}`}`);
      if (!valid(v)) throw new Error("couldn't read progress: not a progress record");
      return v;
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
    /** For display: an empty record if progress can't be read. */
    progress: () => progress.load().catch((e) => { console.warn("craftlab:", e); return emptyProgress(); }),
    async lesson(id) { return (await progress.load()).lessons[id] ?? null; },
    updateLesson(id, patch) {
      const next = queue.then(async () => {
        const p = await progress.load();
        p.lessons[id] = { ...(p.lessons[id] ?? {}), ...patch, updated: new Date().toISOString() };
        await progress.save(p);
        return p.lessons[id];
      });
      // The caller sees this update's failure; the next update still runs.
      queue = next.catch(() => {});
      return next;
    },
    designs,
  };
}
