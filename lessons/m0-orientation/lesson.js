// A stub lesson: renders its instructions and hints, measures the learner's design live with a
// read-only command, and offers the (stubbed) check. It exercises every part of the context the
// shell hands a lesson.
import { el, markdownFile, hints, demo, checkPanel, doneButton } from "../_shared/render.js";

export async function mount(root, ctx) {
  const meta = await fetch(ctx.asset("lesson.json")).then((r) => r.json());
  root.append(await markdownFile(ctx, meta.instructions));

  const live = el("p", { class: "muted" }, "Waiting for SolidCraft…");
  root.append(el("section", { class: "callout" }, el("strong", {}, "Your design"), live));
  const measure = async () => {
    try {
      const m = await ctx.app.exec("inspect.measure", {});
      const bodies = (m.bodies ?? []).length;
      const v = m.total?.volume_mm3;
      live.textContent = bodies
        ? `${bodies} bod${bodies === 1 ? "y" : "ies"}, ${v != null ? `${Math.round(v).toLocaleString()} mm³` : "volume unknown"}`
        : "Empty: no bodies yet.";
    } catch (e) {
      live.textContent = e.message;
    }
  };
  const stop = ctx.app.onChange(measure);

  root.append(demo(ctx, meta.demo) ?? "", hints(meta.hints) ?? "", checkPanel(ctx), el("p", {}, doneButton(ctx)));
  return stop;
}
