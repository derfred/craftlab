// Which shell this page runs in, from /api/platform, which both shells answer:
//   {kind: "web", app: {url, version}, assistant: false, storage: "browser"}      craftlab-web
//   {kind: "desktop", assistant: true, storage: "file"}                           craftlab-desktop

let cached;

export function platform() {
  cached ??= fetch("/api/platform").then(async (r) => {
    if (!r.ok) throw new Error(`/api/platform: HTTP ${r.status}`);
    return r.json();
  });
  return cached;
}

export async function lessons() {
  const r = await fetch("/api/lessons");
  if (!r.ok) throw new Error(`/api/lessons: HTTP ${r.status}`);
  return r.json();
}

/** Why a lesson can't run here, or null if it can. */
export function blocker(lesson, plat) {
  const needs = lesson.needs ?? [];
  if (plat.kind !== "desktop" && (needs.includes("assistant") || needs.includes("desktop"))) {
    return needs.includes("assistant")
      ? "Needs the Assistant, which is in the SolidCraft desktop app: use craftlab desktop."
      : "Needs the SolidCraft desktop app: use craftlab desktop.";
  }
  return null;
}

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
