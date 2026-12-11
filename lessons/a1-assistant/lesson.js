// A stub lesson for the AI track: it needs the Assistant, so it opens only in craftlab desktop.
// It hands its prompt to the Assistant in the SolidCraft desktop app and shows the replies.
import { el, markdown, doneButton } from "../_shared/render.js";

export async function mount(root, ctx) {
  const meta = await fetch(ctx.asset("lesson.json")).then((r) => r.json());
  root.append(markdown(`## ${meta.title}

A stub lesson for the AI track. Open a sample design in SolidCraft, then send the prompt below
to the Assistant. Its approvals stay in SolidCraft's window.`));

  root.append(el("pre", {}, el("code", {}, meta.prompt)));
  const out = el("div", { class: "callout", "aria-live": "polite" }, "No reply yet.");
  let since = null;
  let timer = null;
  const poll = async () => {
    try {
      const r = await ctx.assistant.read(since);
      since = r.next ?? since;
      for (const item of r.items ?? []) {
        out.append(el("p", {}, typeof item.text === "string" ? item.text : JSON.stringify(item)));
      }
      if (r.running) timer = setTimeout(poll, 1500);
    } catch (e) {
      out.append(el("p", { class: "error" }, e.message));
    }
  };
  const send = el("button", {
    type: "button", class: "primary",
    async onclick() {
      send.disabled = true;
      out.replaceChildren();
      try {
        await ctx.assistant.send(meta.prompt);
        poll();
      } catch (e) {
        out.append(el("p", { class: "error" }, e.message));
      } finally {
        send.disabled = false;
      }
    },
  }, "Send to the Assistant");
  root.append(el("p", {}, send), out, el("p", {}, doneButton(ctx)));
  return () => clearTimeout(timer);
}
