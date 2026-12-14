import { platform, lessons, blocker, el } from "./platform.js";
import { storage } from "./storage.js";

const STATUS = { done: "Done", started: "Started" };

async function main() {
  const plat = await platform();
  const store = storage(plat);
  const [catalog, progress] = await Promise.all([lessons(), store.progress()]);

  const pill = document.getElementById("platform");
  pill.hidden = false;
  pill.textContent = plat.kind === "desktop" ? "craftlab desktop" : "Web demo";

  const note = document.getElementById("edition-note");
  if (plat.kind === "web") {
    note.hidden = false;
    note.append(
      "This is the web demo: SolidCraft runs in your browser and your progress stays in it. ",
      "For the whole course, with the Assistant lessons, use craftlab desktop next to the SolidCraft desktop app.",
    );
    if (plat.downloads) {
      note.append(" ", el("a", { href: plat.downloads }, "Download craftlab desktop"), ".");
    }
  } else {
    note.hidden = false;
    note.textContent = "Lessons open here; you model in the SolidCraft desktop app beside this window.";
  }

  // Which content this is: the version the pipeline published, and the SolidCraft it was checked with.
  const c = catalog.content;
  const version = document.getElementById("content-version");
  if (c && version) {
    version.hidden = false;
    version.textContent = `Lessons ${c.version}${c.solidcraft ? `, checked with SolidCraft ${c.solidcraft}` : ""}`;
  }

  if (catalog.problems?.length) {
    const p = document.getElementById("problems");
    p.hidden = false;
    p.append(el("strong", {}, "Some lessons couldn't be read: "), catalog.problems.join("; "));
  }

  const byModule = new Map();
  for (const l of catalog.lessons) {
    if (!byModule.has(l.module)) byModule.set(l.module, []);
    byModule.get(l.module).push(l);
  }
  const root = document.getElementById("catalog");
  root.replaceChildren();
  if (!catalog.lessons.length) root.append(el("p", { class: "muted" }, "No lessons yet."));
  for (const [module, list] of byModule) {
    root.append(el("section", { class: "module" },
      el("h2", {}, list[0].module_title && list[0].module_title !== module ? `${module} · ${list[0].module_title}` : module),
      el("div", { class: "cards" }, list.map((l) => card(l, plat, progress.lessons[l.id]))),
    ));
  }
}

function card(lesson, plat, prog) {
  const why = blocker(lesson, plat);
  const meta = el("span", { class: "meta" },
    lesson.level && el("span", {}, lesson.level),
    lesson.track === "ai" && el("span", {}, "AI track"),
    lesson.minutes && el("span", {}, `${lesson.minutes} min`),
    prog?.status && el("span", { class: `status-${prog.status}` }, STATUS[prog.status] ?? prog.status),
  );
  const body = [
    el("span", { class: "name" }, lesson.title),
    lesson.summary && el("span", {}, lesson.summary),
    meta,
  ];
  if (why) return el("div", { class: "card locked", title: why }, body, el("span", { class: "meta" }, why));
  return el("a", { class: "card", href: `lesson.html?id=${encodeURIComponent(lesson.id)}` }, body);
}

main().catch((e) => {
  document.getElementById("catalog").replaceChildren(el("p", { class: "error" }, `Couldn't load the lessons: ${e.message}`));
});
