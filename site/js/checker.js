// The checker's place in the shell. The checker itself ships with the lessons
// (/lessons/_shared/checker.mjs, from checker/checker.mjs), and each lesson's check.json says what
// it grades (tools/build-lessons.mjs). The shell gives it what it needs to look at the design:
//
//   exec        read-only commands on the learner's design (the shell's list)
//   copy        a scratch copy it may change: a hidden frame of the web app, or a headless
//               solidcraft-cli session the desktop shell runs
//   design      another design to compare with (reference, start, lesson:<id>, a lesson file),
//               made available to the copy
//   open        a copy of such a design
//
// and reports what came back:
//   {status: "pass" | "fail" | "incomplete" | "error" | "unavailable", message, items, advice,
//    milestones, changed}
// `incomplete`: nothing failed, but some items couldn't be checked here (they say why) or are
// still to be ticked. Only a pass marks the lesson done.

let checkerModule;
const loadChecker = () => (checkerModule ??= import(new URL("/lessons/_shared/checker.mjs", location.href).href));

async function json(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
}

/** The items a check run grades: the variant's own list, the stretch's, or the main one. */
export function itemsFor(spec, { variant, stretch } = {}) {
  if (stretch) return spec.stretch?.graded ? spec.stretch.checks ?? [] : [];
  const v = spec.variants?.[variant];
  return v?.checks?.length ? v.checks : spec.checks ?? [];
}

/** Advice whose condition holds. Only `fails` and `passes` are evaluated here; the other
 *  conditions are patterns the checker doesn't read yet (docs/checker-requirements.md). */
export function adviceFor(list, items) {
  const status = new Map(items.map((i) => [i.id, i.status]));
  const all = (ids, s) => [ids].flat().every((id) => status.get(String(id)) === s);
  return (list ?? []).filter((a) => {
    const w = a.when ?? {};
    const keys = Object.keys(w);
    if (!keys.length || keys.some((k) => k !== "fails" && k !== "passes")) return false;
    return (w.fails === undefined || all(w.fails, "fail")) && (w.passes === undefined || all(w.passes, "pass"));
  }).map((a) => ({ id: a.id, say: a.say }));
}

/** @param ctx {lesson, base, app, platform, variant: () => string, startText: (variant) => text|null} */
export function createCheck(ctx) {
  const { lesson, base, app } = ctx;
  let spec;
  const specOf = async () => (spec ??= await json(new URL("check.json", base).href));

  /** The checker's env for one run. */
  async function envFor(variant) {
    const s = await specOf();
    const info = await json(new URL("lesson.json", base).href);
    const env = { exec: (c, p) => app.exec(c, p) };
    if (!app.copyAvailable) return env;
    env.copy = () => app.copy();
    if (app.kind === "desktop") {
      env.design = (what) => app.lessonDesign(lesson.id, what, variant);
      env.open = (path) => app.openPlaced(path);
      return env;
    }
    // Web: the design's text, put into the copy frame's file system.
    const placed = new Map();
    const textOf = async (what) => {
      if (what === "start") {
        const start = info.starts?.[variant];
        if (start?.kind === "design" && start.design) return (await fetch(new URL(start.design, base))).text();
        if (start?.kind === "sample") return ctx.startText(variant);
        return null;
      }
      const d = s.designs?.[what];
      if (!d?.design) return null;
      const r = await fetch(new URL(d.design, base));
      return r.ok ? r.text() : null;
    };
    env.design = async (what) => {
      if (!placed.has(what)) {
        const text = await textOf(what);
        placed.set(what, text ? await app.placeDesign(text, what) : null);
      }
      return placed.get(what);
    };
    env.open = (path) => app.openPlaced(path);
    return env;
  }

  return {
    available: true,
    async spec() { return specOf(); },
    /** Runs the checks. `ticks`: {id: true} for the self-check items the learner ticked. */
    async run({ variant, stretch = false, ticks = {} } = {}) {
      let s;
      let checker;
      try {
        [s, checker] = await Promise.all([specOf(), loadChecker()]);
      } catch (e) {
        return { status: "unavailable", message: `The check didn't load: ${e.message}`, items: [] };
      }
      const items = itemsFor(s, { variant, stretch });
      if (!items.length) return { status: "unavailable", message: "This part isn't graded.", items: [] };
      let before;
      try { before = await app.revision(); } catch (e) {
        return { status: "error", message: `Can't reach SolidCraft: ${e.message}`, items: [] };
      }
      const env = await envFor(variant);
      const result = await checker.runCheck(items, env);
      // The checker must leave the design as it found it (docs/checker-requirements.md).
      let changed = false;
      try {
        const after = await app.revision();
        changed = after?.document_id === before?.document_id && after?.revision !== before?.revision;
      } catch { /* the app went away: reported by the items */ }
      for (const it of result.items) {
        if (it.status === "self") it.status = ticks[it.id] ? "pass" : "todo";
      }
      const count = (st) => result.items.filter((i) => i.status === st).length;
      const advice = adviceFor([...(s.advice ?? []), ...(s.variants?.[variant]?.advice ?? [])], result.items);
      const milestones = s.milestones && !stretch
        ? Object.entries(s.milestones).map(([name, ids]) => ({ name, passed: ids.every((id) => result.items.find((i) => i.id === String(id))?.status === "pass") }))
        : null;
      let status;
      let message;
      if (count("fail")) {
        status = "fail";
        message = `${count("fail")} of ${result.items.length} not right yet.`;
      } else if (count("error")) {
        status = "error";
        message = `${count("error")} couldn't be checked: try again.`;
      } else if (count("skip") || count("todo")) {
        status = "incomplete";
        const parts = [];
        if (count("pass")) parts.push(`${count("pass")} right`);
        if (count("skip")) parts.push(`${count("skip")} can't be checked here`);
        if (count("todo")) parts.push(`${count("todo")} for you to tick`);
        message = `Nothing wrong so far: ${parts.join(", ")}.`;
      } else {
        status = "pass";
        message = stretch ? "The stretch is done." : "All done: every check passes.";
      }
      if (changed) {
        status = "error";
        // The checker only reads: unless the learner edited meanwhile, this is a checker bug.
        message = "The design changed while it was being checked. Check again; if you didn't edit it, please report this.";
      }
      return { status, message, items: result.items, advice, milestones, changed };
    },
  };
}
