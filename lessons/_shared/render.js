// Rendering helpers shared by the lessons. Lessons own how they look: the shell only mounts
// their module (docs/harness.md). A first cut, to grow with the lesson format.

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (k === "class") node.className = v;
    else node.setAttribute(k, v === true ? "" : v);
  }
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}

const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function inline(text) {
  return esc(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, href) =>
      /^(https?:|\.{0,2}\/|#)/.test(href) || !href.includes(":") ? `<a href="${href}" target="_blank" rel="noopener">${t}</a>` : t);
}

/** A small Markdown subset: headings, paragraphs, lists, fenced code, images. HTML is escaped. */
export function markdown(src, base) {
  const out = [];
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  let para = [];
  let list = null;
  const flush = () => {
    if (para.length) out.push(`<p>${inline(para.join(" "))}</p>`);
    para = [];
    if (list) out.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join("")}</${list.tag}>`);
    list = null;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let m;
    if (line.startsWith("```")) {
      flush();
      const code = [];
      while (++i < lines.length && !lines[i].startsWith("```")) code.push(lines[i]);
      out.push(`<pre><code>${esc(code.join("\n"))}</code></pre>`);
    } else if ((m = line.match(/^(#{1,4})\s+(.*)/))) {
      flush();
      const level = Math.min(m[1].length + 1, 4);
      out.push(`<h${level}>${inline(m[2])}</h${level}>`);
    } else if ((m = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/))) {
      flush();
      const src = base ? new URL(m[2], base).href : m[2];
      out.push(`<p><img alt="${esc(m[1])}" src="${esc(src)}"></p>`);
    } else if ((m = line.match(/^\s*([-*]|\d+\.)\s+(.*)/))) {
      if (para.length) { const l = list; list = null; flush(); list = l; }
      const tag = /\d/.test(m[1]) ? "ol" : "ul";
      if (list && list.tag !== tag) flush();
      list ??= { tag, items: [] };
      list.items.push(m[2]);
    } else if (!line.trim()) {
      flush();
    } else if (list && /^\s{2,}/.test(line)) {
      list.items[list.items.length - 1] += ` ${line.trim()}`;
    } else {
      if (list) flush();
      para.push(line.trim());
    }
  }
  flush();
  const div = document.createElement("div");
  div.innerHTML = out.join("\n");
  return div;
}

/** Fetches a Markdown file of the lesson and renders it. */
export async function markdownFile(ctx, path) {
  const r = await fetch(ctx.asset(path));
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return markdown(await r.text(), ctx.base);
}

/** Hints, each collapsed: concept → command → demo (the curriculum's order). */
export function hints(list = []) {
  if (!list.length) return null;
  return el("section", {},
    el("h3", {}, "Hints"),
    list.map((h, i) => el("details", { class: "hint" }, el("summary", {}, h.title ?? `Hint ${i + 1}`), markdown(h.text ?? ""))),
  );
}

/** The scripted demo recording, if the lesson has one (demo.mp4 with captions in demo.vtt). */
export function demo(ctx, d) {
  if (!d?.video) return null;
  const video = el("video", { controls: true, preload: "metadata", playsinline: true, src: ctx.asset(d.video), poster: d.poster && ctx.asset(d.poster) });
  if (d.captions) video.append(el("track", { kind: "captions", srclang: "en", label: "English", src: ctx.asset(d.captions), default: true }));
  return el("section", {}, el("h3", {}, "Watch it done"), video);
}

/** The check: runs ctx.check and shows what came back. */
export function checkPanel(ctx) {
  const result = el("div", { class: "result", "aria-live": "polite" });
  const button = el("button", {
    type: "button", class: "primary",
    async onclick() {
      button.disabled = true;
      result.textContent = "Checking…";
      try {
        const r = await ctx.check.run();
        result.className = `result ${r.status === "pass" ? "pass" : r.status === "fail" ? "fail" : "muted"}`;
        result.textContent = r.message;
      } catch (e) {
        result.className = "result fail";
        result.textContent = e.message;
      } finally {
        button.disabled = false;
      }
    },
  }, "Check my design");
  return el("section", { class: "check" }, el("strong", {}, "Check"), el("div", {}, button), result);
}

/** For setup lessons graded by the learner: a button that marks the lesson done. */
export function doneButton(ctx) {
  const b = el("button", {
    type: "button",
    async onclick() { await ctx.progress.complete(); b.textContent = "Marked as done ✓"; b.disabled = true; },
  }, "I've done this");
  ctx.progress.get().then((p) => { if (p?.status === "done") { b.textContent = "Marked as done ✓"; b.disabled = true; } });
  return b;
}
