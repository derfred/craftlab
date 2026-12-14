// Rendering helpers shared by the lessons: the Markdown the lesson pages are written in, and the
// pieces the page renderer (lesson-page.js) builds from. Lessons own how they look: the shell
// only mounts their module (docs/shell.md).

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

/** Links the lesson format gives a meaning (docs/lesson-format.md): `script:<scene>` plays a
 *  scene, `check:<id>` names a check item, `action:<id>` runs a page action. They come out as
 *  `<a data-lesson-link="script" data-target="…">` for the page to wire up. */
const LESSON_LINKS = ["script", "check", "action"];

function inline(text, base) {
  // Code spans first, kept out of the other rules.
  const codes = [];
  let out = esc(text).replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  out = out
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, href) => {
      const scheme = href.match(/^([a-z][a-z0-9+.-]*):(.*)$/i);
      if (scheme && LESSON_LINKS.includes(scheme[1])) return `<a href="#" data-lesson-link="${scheme[1]}" data-target="${scheme[2]}">${t}</a>`;
      if (scheme && !/^https?$/i.test(scheme[1])) return t;
      const url = !scheme && base && !href.startsWith("#") ? new URL(href, base).href : href;
      return `<a href="${url}" target="_blank" rel="noopener">${t}</a>`;
    });
  return out.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`);
}

const cells = (line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));

/** The Markdown the lessons use: headings (with `{#anchor}`), paragraphs, nested lists, tables,
 *  block quotes, fenced code (a ` ```prompt ` fence becomes `<pre data-lang="prompt">`), images
 *  and links. HTML in the source is escaped. Relative links and images resolve against `base`. */
export function markdown(src, base) {
  const out = [];
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  let para = [];
  const lists = []; // open lists, innermost last: {tag, indent, items: [[lines]]}
  const flushPara = () => {
    if (para.length) out.push(`<p>${inline(para.join(" "), base)}</p>`);
    para = [];
  };
  const renderList = (l) => `<${l.tag}>${l.items.map((it) => `<li>${it.text.map((t) => (typeof t === "string" ? inline(t, base) : t)).join(" ")}</li>`).join("")}</${l.tag}>`;
  const closeLists = (toIndent = -1) => {
    while (lists.length && lists[lists.length - 1].indent > toIndent) {
      const l = lists.pop();
      const html = renderList(l);
      if (lists.length) lists[lists.length - 1].items.at(-1).text.push(html);
      else out.push(html);
    }
  };
  const flush = () => { flushPara(); closeLists(); };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let m;
    if ((m = line.match(/^(\s*)```\s*([\w-]*)\s*(?:\{#([\w-]+)\})?/))) {
      flushPara();
      const indent = m[1].length;
      const code = [];
      while (++i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i].slice(Math.min(indent, lines[i].search(/\S|$/))));
      const html = `<pre${m[2] ? ` data-lang="${esc(m[2])}"` : ""}${m[3] ? ` data-id="${esc(m[3])}"` : ""}><code>${esc(code.join("\n"))}</code></pre>`;
      if (lists.length && indent > 0) lists.at(-1).items.at(-1).text.push(html);
      else { closeLists(); out.push(html); }
    } else if ((m = line.match(/^(#{1,4})\s+(.*?)\s*(?:\{#([\w-]+)\})?\s*$/))) {
      flush();
      const level = Math.min(m[1].length + 1, 5);
      out.push(`<h${level}${m[3] ? ` id="${esc(m[3])}"` : ""}>${inline(m[2], base)}</h${level}>`);
    } else if ((m = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/))) {
      flush();
      const src = base ? new URL(m[2], base).href : m[2];
      out.push(`<p><img alt="${esc(m[1])}" src="${esc(src)}"></p>`);
    } else if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      flush();
      const head = cells(line);
      const rows = [];
      i++;
      while (i + 1 < lines.length && /^\s*\|/.test(lines[i + 1])) rows.push(cells(lines[++i]));
      out.push(`<div class="table"><table><thead><tr>${head.map((c) => `<th>${inline(c, base)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c, base)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
    } else if ((m = line.match(/^>\s?(.*)/))) {
      flush();
      const quote = [m[1]];
      while (i + 1 < lines.length && /^>/.test(lines[i + 1])) quote.push(lines[++i].replace(/^>\s?/, ""));
      out.push(`<blockquote>${markdown(quote.join("\n"), base).innerHTML}</blockquote>`);
    } else if ((m = line.match(/^(\s*)([-*]|\d+\.)\s+(.*)/))) {
      flushPara();
      const indent = m[1].length;
      const tag = /\d/.test(m[2]) ? "ol" : "ul";
      closeLists(indent);
      let l = lists.at(-1);
      if (l && l.indent === indent && l.tag !== tag) { closeLists(indent - 1); l = null; }
      if (!l || l.indent < indent) { l = { tag, indent, items: [] }; lists.push(l); }
      l.items.push({ text: [m[3]] });
    } else if (!line.trim()) {
      flushPara();
      // A blank line ends a list unless the next line goes on with it (indented, or another item).
      const next = lines.slice(i + 1).find((x) => x.trim());
      if (lists.length && !(next && (/^\s+\S/.test(next) || /^([-*]|\d+\.)\s/.test(next)))) closeLists();
    } else if (lists.length && /^\s{2,}\S/.test(line)) {
      lists.at(-1).items.at(-1).text.push(line.trim());
    } else {
      if (lists.length) closeLists();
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
