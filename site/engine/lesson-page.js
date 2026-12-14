// The page of every built lesson (docs/lesson-format.md): lesson.md rendered by its sections,
// the variant's own sections, its start and page actions, the recorded scenes behind `script:`
// links, the Assistant prompts, and the check. Served as /engine/lesson-page.js: the shell mounts it
// for every lesson that brings no `entry` module of its own.
import { el, markdown } from "./render.js";

// The fixed sections, by the anchor a translated page uses (`## Ziel {#goal}`).
const SECTIONS = {
  "Goal": "goal",
  "Coming from another CAD tool": "coming-from",
  "Spec": "spec",
  "Steps": "steps",
  "Hints": "hints",
  "With the Assistant": "with-the-assistant",
  "Agent as reviewer": "agent-as-reviewer",
  "Hand in": "hand-in",
  "Stretch": "stretch",
  "Format notes": "format-notes",
};
const VARIANT_LABEL = { "by-hand": "By hand", assistant: "With the Assistant", reviewer: "Assistant as reviewer" };
const ONLY_FOR = { "with-the-assistant": "assistant", "agent-as-reviewer": "reviewer" };
const STATUS = {
  pass: ["✓", "Right"], fail: ["✗", "Not yet"], error: ["!", "Couldn't check"], skip: ["–", "Not checked here"],
  todo: ["☐", "Tick it when done"], none: ["·", "Not checked yet"],
};

/** Splits a page into its level-2 sections: [{key, title, body}] in order (front matter dropped). */
export function sections(text) {
  const src = text.replace(/\r\n/g, "\n").replace(/^---\n[\s\S]*?\n---\n/, "");
  const out = [];
  let cur = { key: "intro", title: "", lines: [] };
  let fence = false;
  for (const line of src.split("\n")) {
    if (/^\s*```/.test(line)) fence = !fence;
    const m = !fence && line.match(/^##\s+(.*?)\s*(?:\{#([\w-]+)\})?\s*$/);
    if (m) {
      out.push(cur);
      cur = { key: m[2] ?? SECTIONS[m[1]] ?? m[1].toLowerCase().replace(/\W+/g, "-"), title: m[1], lines: [] };
    } else cur.lines.push(line);
  }
  out.push(cur);
  return out.filter((s) => s.key !== "format-notes" && (s.title || s.lines.some((l) => l.trim())))
    .map(({ lines, ...s }) => ({ ...s, body: lines.join("\n").trim() }));
}

/** The page in the learner's language, if the lesson has it. */
function pageFor(info) {
  const pages = info.pages ?? { en: "lesson.md" };
  for (const lang of navigator.languages ?? [navigator.language]) {
    const l = String(lang);
    if (pages[l]) return pages[l];
    if (pages[l.split("-")[0]]) return pages[l.split("-")[0]];
  }
  return pages.en ?? "lesson.md";
}

async function text(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.text();
}

export async function mount(root, ctx) {
  const info = ctx.info ?? (await fetch(ctx.asset("lesson.json")).then((r) => r.json()));
  const page = sections(await text(ctx.asset(pageFor(info))));
  const variant = ctx.variant ?? info.variants?.[0] ?? "by-hand";
  const cleanups = [];
  let spec = null;
  try { spec = await ctx.check.spec?.(); } catch { /* shown by the check panel */ }

  root.append(header(info, ctx));
  if (info.problems?.length) {
    root.append(el("p", { class: "note warn" }, "Parts of this lesson weren't built: ", info.problems.join("; ")));
  }
  root.append(startBar(info, ctx, variant));

  for (const s of page) {
    if (ONLY_FOR[s.key] && ONLY_FOR[s.key] !== variant) continue;
    if (s.key === "intro") continue;
    const body = el("div", {});
    if (s.key === "spec" && info.spec_from) {
      const from = info.spec_from;
      const fromBase = new URL(`../${encodeURIComponent(from)}/`, ctx.base).href;
      try {
        const other = sections(await text(new URL("lesson.md", fromBase).href)).find((x) => x.key === "spec");
        if (other) body.append(el("div", { class: "spec-from" }, markdown(other.body, fromBase)), el("p", { class: "muted" }, `The spec above is ${from}'s. What differs here:`));
      } catch (e) {
        body.append(el("p", { class: "error" }, `${from}'s spec didn't load: ${e.message}`));
      }
    }
    if (s.key === "hints") body.append(hints(s.body, ctx));
    else body.append(markdown(s.body, ctx.base));
    const section = el("section", { class: `lesson-section section-${s.key}`, id: s.key });
    if (s.key === "coming-from") {
      section.append(el("details", {}, el("summary", {}, el("strong", {}, s.title)), body));
    } else {
      section.append(el("h2", {}, s.title), body);
    }
    root.append(section);
    if (s.key === "goal") {
      const demo = info.media?.demo;
      if (demo?.video) root.append(el("details", { class: "demo" }, el("summary", {}, "Watch it done"), player(demo, ctx)));
    }
  }

  const panel = checkPanel(info, ctx, spec, variant);
  root.append(panel.node);
  wire(root, info, ctx, panel);
  if (ctx.app?.onChange) cleanups.push(ctx.app.onChange(() => panel.stale()));
  return () => cleanups.forEach((f) => f?.());
}

function header(info, ctx) {
  const meta = [
    info.module_title ? `${info.module} · ${info.module_title}` : info.module,
    info.level,
    info.minutes ? `about ${info.minutes} min` : null,
  ].filter(Boolean);
  const head = el("div", { class: "lesson-head" },
    el("p", { class: "muted lesson-meta" }, meta.join(" · ")),
    info.skills?.length ? el("p", { class: "chips" }, info.skills.map((s) => el("span", { class: "chip" }, s))) : null,
    info.requires?.length ? el("p", { class: "muted" }, "After ", info.requires.flatMap((r, i) => [i ? ", " : "", el("a", { href: `lesson.html?id=${encodeURIComponent(r)}` }, r)])) : null,
  );
  const all = info.variants ?? [];
  if (all.length > 1) {
    const tabs = el("div", { class: "variants", role: "tablist" });
    for (const v of all) {
      const can = ctx.variants?.includes(v);
      tabs.append(el("button", {
        type: "button", role: "tab", "aria-selected": String(v === ctx.variant), disabled: !can || v === ctx.variant,
        title: can ? "" : "Needs the Assistant, in the SolidCraft desktop app: use craftlab desktop.",
        onclick: () => ctx.setVariant?.(v),
      }, VARIANT_LABEL[v] ?? v));
    }
    head.append(tabs);
  }
  return head;
}

/** What the variant starts from, and the page actions that run here. */
function startBar(info, ctx, variant) {
  const bar = el("div", { class: "start-bar" });
  const start = info.starts?.[variant] ?? { kind: "blank" };
  const kind = ctx.platform.kind;
  const say = {
    blank: kind === "desktop" ? "You start from a new, empty design." : "You start from an empty design.",
    design: "You start from a design the lesson gives you.",
    sample: `You start from the built-in ${start.sample}.`,
    folder: "You start from a folder of files the lesson gives you.",
  }[start.kind] ?? "";
  bar.append(el("span", { class: "muted" }, say, kind === "web" && start.kind !== "blank" ? " It is open beside these instructions." : ""));
  if (kind === "desktop") {
    const label = start.kind === "folder" ? "Put the files on disk and open them" : start.kind === "blank" ? "New design in SolidCraft" : "Open it in SolidCraft";
    bar.append(actionButton(label, async () => {
      const r = await ctx.actions.startDesign();
      return r?.folder ? `The files are in ${r.folder}` : null;
    }));
  }
  for (const a of info.actions ?? []) {
    if (a.runs_in && !a.runs_in.includes(kind)) continue;
    bar.append(actionButton(a.label, () => runAction(a, info, ctx)));
  }
  for (const asset of info.assets ?? []) {
    bar.append(actionButton(kind === "desktop" ? `Open ${asset}` : `Download ${asset}`, async () => {
      const r = await ctx.actions.openAsset(asset);
      return r?.path ? `Saved to ${r.path}` : null;
    }));
  }
  return bar;
}

async function runAction(a, info, ctx) {
  if (a.id === "open-sample") await ctx.actions.openSample(a.index);
  else if (a.id === "open-asset") await ctx.actions.openAsset(a.asset);
  else if (a.id === "open-start") await ctx.actions.startDesign();
  else if (a.id === "send-prompt") {
    if (!ctx.assistant) throw new Error("The Assistant is in the SolidCraft desktop app.");
    const pre = document.querySelector(`pre[data-lang="prompt"][data-id="${CSS.escape(a.prompt)}"]`);
    if (!pre) throw new Error(`no prompt ${a.prompt}`);
    await ctx.assistant.send(pre.textContent);
  }
  return null;
}

function actionButton(label, fn) {
  const note = el("span", { class: "muted action-note", "aria-live": "polite" });
  const b = el("button", {
    type: "button",
    async onclick() {
      b.disabled = true;
      note.textContent = "";
      try { note.textContent = (await fn()) ?? ""; } catch (e) { note.textContent = e.message; note.className = "error action-note"; } finally { b.disabled = false; }
    },
  }, label);
  return el("span", { class: "action" }, b, note);
}

/** Hints, each collapsed: concept → command → show me (the curriculum's order). */
function hints(body, ctx) {
  const parts = [];
  let cur = null;
  let fence = false;
  for (const line of body.split("\n")) {
    if (/^\s*```/.test(line)) fence = !fence;
    const m = !fence && line.match(/^###\s+(.*?)\s*(?:\{#[\w-]+\})?\s*$/);
    if (m) { cur = { title: m[1], lines: [] }; parts.push(cur); } else if (cur) cur.lines.push(line);
    else if (line.trim()) { cur = { title: "Hint", lines: [line] }; parts.push(cur); }
  }
  return el("div", {}, parts.map((p) => el("details", { class: "hint" }, el("summary", {}, p.title), markdown(p.lines.join("\n"), ctx.base))));
}

/** A recorded scene: the video with its captions, or the steps in words where it isn't recorded. */
function player(scene, ctx) {
  if (!scene?.video) {
    return el("div", { class: "callout scene" },
      scene?.intro ? el("p", {}, scene.intro) : null,
      el("ol", {}, (scene?.steps ?? []).filter((s) => s.caption).map((s) => el("li", {}, s.caption))),
      el("p", { class: "muted" }, "This scene isn't recorded yet."));
  }
  const video = el("video", { controls: true, preload: "metadata", playsinline: true, src: ctx.asset(scene.video), poster: scene.poster && ctx.asset(scene.poster) });
  if (scene.captions) video.append(el("track", { kind: "captions", srclang: "en", label: "English", src: ctx.asset(scene.captions), default: true }));
  return el("div", { class: "scene" }, video);
}

/** Wires the lesson links and the prompts. */
function wire(root, info, ctx, panel) {
  for (const a of root.querySelectorAll("a[data-lesson-link]")) {
    const kind = a.dataset.lessonLink;
    const target = a.dataset.target;
    if (kind === "script") {
      let shown = null;
      a.addEventListener("click", (e) => {
        e.preventDefault();
        if (shown) { shown.remove(); shown = null; return; }
        shown = player(info.media?.[target], ctx);
        a.closest("p, li")?.after(shown) ?? a.after(shown);
        shown.querySelector("video")?.play().catch(() => {});
      });
    } else if (kind === "check") {
      const span = el("span", { class: "check-ref", "data-check": target }, a.textContent);
      a.replaceWith(span);
      panel.refs.push(span);
    } else if (kind === "action") {
      const act = (info.actions ?? []).find((x) => x.id === target);
      const runs = act && (!act.runs_in || act.runs_in.includes(ctx.platform.kind));
      if (!runs) { a.replaceWith(document.createTextNode(a.textContent)); continue; }
      a.replaceWith(actionButton(a.textContent, () => runAction(act, info, ctx)));
    }
  }
  let n = 0;
  for (const pre of root.querySelectorAll('pre[data-lang="prompt"]')) {
    pre.dataset.id ??= `prompt-${++n}`;
    const prompt = pre.textContent;
    const tools = el("div", { class: "prompt-tools" });
    if (ctx.assistant) {
      tools.append(actionButton("Send to the Assistant", async () => { await ctx.assistant.send(prompt); return "Sent."; }));
    }
    tools.append(actionButton("Copy", async () => { await navigator.clipboard.writeText(prompt); return "Copied."; }));
    const box = el("div", { class: "prompt" });
    pre.replaceWith(box);
    box.append(pre, tools);
  }
}

/** The check: what is graded, the result of each item, advice, milestones and the stretch. */
function checkPanel(info, ctx, spec, variant) {
  const refs = [];
  const node = el("section", { class: "check", id: "check" });
  if (!spec) {
    node.append(el("strong", {}, "Check"), el("p", { class: "muted" }, "This lesson can't be checked here."));
    return { node, refs, stale() {} };
  }
  const items = (spec.variants?.[variant]?.checks?.length ? spec.variants[variant].checks : spec.checks) ?? [];
  const selfIds = new Set(items.filter((i) => i.self_check !== undefined).map((i) => String(i.id)));
  const rows = new Map();
  const list = el("ul", { class: "check-items" });
  let ticks = {};
  const setRow = (id, status, detail) => {
    const r = rows.get(id);
    if (!r) return;
    const [icon, word] = STATUS[status] ?? STATUS.none;
    r.icon.textContent = icon;
    r.icon.title = word;
    r.row.className = `check-item status-${status}`;
    r.detail.textContent = detail ?? "";
    for (const span of refs.filter((s) => s.dataset.check === id)) span.className = `check-ref status-${status}`;
  };
  for (const it of items) {
    const id = String(it.id);
    const icon = el("span", { class: "icon", "aria-hidden": "true" });
    const detail = el("span", { class: "detail muted" });
    let label = el("span", { class: "label" }, it.label ?? id);
    if (selfIds.has(id)) {
      const box = el("input", {
        type: "checkbox",
        async onchange() {
          ticks[id] = box.checked;
          await ctx.check.tick?.(id, box.checked);
          setRow(id, box.checked ? "pass" : "todo", "");
        },
      });
      label = el("label", { class: "label" }, box, ` ${it.label ?? id}`);
      rows.set(id, { row: null, icon, detail, box });
    }
    const row = el("li", { class: "check-item" }, icon, el("span", {}, label, el("br"), detail));
    rows.set(id, { ...(rows.get(id) ?? {}), row, icon, detail });
    list.append(row);
    setRow(id, selfIds.has(id) ? "todo" : "none");
  }
  ctx.check.ticks?.().then((t) => {
    ticks = t ?? {};
    for (const id of selfIds) {
      const r = rows.get(id);
      if (r?.box) r.box.checked = !!ticks[id];
      setRow(id, ticks[id] ? "pass" : "todo");
    }
  }).catch(() => {});

  const result = el("p", { class: "result", "aria-live": "polite" });
  const advice = el("ul", { class: "advice" });
  const milestones = el("p", { class: "muted" });
  const show = (r) => {
    result.className = `result ${r.status === "pass" ? "pass" : r.status === "fail" ? "fail" : "muted"}`;
    result.textContent = r.message;
    for (const it of r.items ?? []) setRow(it.id, it.status, selfIds.has(it.id) ? "" : it.detail);
    advice.replaceChildren(...(r.advice ?? []).map((a) => el("li", {}, a.say)));
    milestones.textContent = r.milestones ? `Milestones: ${r.milestones.map((m) => `${m.passed ? "✓" : "·"} ${m.name}`).join("  ")}` : "";
  };
  const run = (stretch) => async () => {
    result.className = "result muted";
    result.textContent = "Checking…";
    try { show(await ctx.check.run({ stretch })); } catch (e) {
      result.className = "result fail";
      result.textContent = e.message;
    }
  };
  const button = actionButton("Check my design", run(false));
  button.querySelector("button").className = "primary";
  node.append(el("strong", {}, "Check"), list, el("div", {}, button), result, advice, milestones);
  if (info.hand_in) {
    node.append(el("p", { class: "muted" }, "Part of this lesson is graded from files you hand in; those checks run on the desktop or in CI, not on this page yet."));
  }
  if (spec.stretch?.graded && spec.stretch.checks?.length) {
    const sres = el("p", { class: "result muted" });
    const sb = actionButton("Check the stretch", async () => {
      const r = await ctx.check.run({ stretch: true });
      sres.textContent = `${r.message} ${(r.items ?? []).filter((i) => i.status !== "pass").map((i) => `${i.label}: ${i.detail}`).join("; ")}`;
      return null;
    });
    node.append(el("div", { class: "stretch-check" }, sb, sres));
  }
  ctx.progress.get().then((p) => {
    const last = p?.checks?.[variant];
    if (last?.status === "pass") { result.className = "result pass"; result.textContent = "Done: every check passed last time."; }
  }).catch(() => {});
  return {
    node,
    refs,
    /** The design changed since the last check: its results may be out of date. */
    stale() {
      if (result.textContent && !result.textContent.endsWith("(before your last change)") && result.textContent !== "Checking…") {
        result.textContent = `${result.textContent} (before your last change)`;
      }
    },
  };
}
