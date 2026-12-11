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
  // Each send starts a new round of polling; an older round stops at its next turn.
  let round = 0;
  const WAIT_FOR_START_MS = 30000;
  const poll = async (mine, startedAt, heard) => {
    if (mine !== round) return;
    try {
      const r = await ctx.assistant.read(since);
      if (mine !== round) return;
      since = r.next ?? since;
      for (const item of r.items ?? []) {
        heard = true;
        out.append(el("p", {}, typeof item.text === "string" ? item.text : JSON.stringify(item)));
      }
      // Until it has said something, "not running" may mean "not started yet": keep asking.
      const waiting = !heard && Date.now() - startedAt < WAIT_FOR_START_MS;
      if (r.running || waiting) timer = setTimeout(() => poll(mine, startedAt, heard), 1500);
      else if (!heard) out.append(el("p", { class: "muted" }, "The Assistant didn't answer."));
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
        clearTimeout(timer);
        const mine = ++round;
        await ctx.assistant.send(meta.prompt);
        poll(mine, Date.now(), false);
      } catch (e) {
        out.append(el("p", { class: "error" }, e.message));
      } finally {
        send.disabled = false;
      }
    },
  }, "Send to the Assistant");
  root.append(el("p", {}, send), out, el("p", {}, doneButton(ctx)));
  return () => { round += 1; clearTimeout(timer); };
}
