---
id: a1.connect
title: Connect an agent and ask it something
module: a1
level: L1
minutes: 20
skills: [choosing an AI workflow, connecting an agent, Assistant permissions, a read-only question]
requires: [m0.first-look]
runs_in: [desktop]
start: sample:Sample Plate
variants: [assistant]
---

## Goal

Choose how you'll work with an agent, connect one to the Assistant, set what it may do without
asking, and check it can read the design: it answers a question about the Sample Plate without
changing it.

## Spec

At the end:

- the Assistant is connected (its header says **Ready**);
- you asked "What is the volume of the part?" about the Sample Plate, and the answer gives
  34,794 mm³ (34.79 cm³), as Measure does;
- the design is unchanged;
- you can say which permission setting is on and what it lets the agent do without asking.

## Steps

1. **Pick a workflow.** Preferences › Assistant shows three ways; read the table under "Choosing an AI
   workflow" in SolidCraft's Agent chat guide. In short:
   - a **coding agent** you already use (Claude Code, Codex, OpenCode, …) through its ACP adapter,
     signed in with your own account;
   - an **API or local model** behind an OpenAI- or Anthropic-compatible endpoint (local models are
     A7's subject);
   - an **external MCP client** in your terminal, outside this panel (A5).
   For this module use one of the first two.
2. **Connect it.** A coding agent: install its ACP adapter (Preferences › Assistant › Agents lists the
   install command, with Copy), then **Refresh**. An endpoint: **Add agent…**, pick the preset or
   enter the URL and model; a key goes into your system keychain. Press **Test** on its row.
3. **Permissions.** Under Preferences › Assistant › Permissions leave **Make edits** ("Edits freely, asks for the rest") for now:
   modelling commands run at once; saving, opening, exporting, importing, a new design, any
   command given a file name, and undoing past the start of your message still ask.
4. **Open the Sample Plate** (or **Open the start file** above) and open the Assistant with
   Ctrl+Shift+A (Cmd+Shift+A on a Mac) or the Assistant icon in the title bar.
5. **Ask.** Send the prompt below. Watch the tool cards: the agent measures the design. Nothing
   should change in the History.
6. Run the check.

```prompt
What is the volume of the part?
```

## Hints

### Concept

A question costs nothing and changes nothing: the agent reads the design through SolidCraft's
tools. If the History gains a step, the agent did more than you asked; Undo takes it back.

### Command

Preferences › Assistant (Agents, Permissions), the Assistant panel (Ctrl+Shift+A), **Connect** in its
header.

### Show me

[Watch an agent being added and asked](script:demo)

## With the Assistant

This lesson is the Assistant variant: the prompt is in step 5.

## Format notes

- `variants: [assistant]` only: there is no by-hand version of connecting an agent. The format
  says `by-hand` is the default; a lesson without it should be allowed.
- Two check kinds read the app, not the design: `assistant` (the chat's state from
  `ui.agent_chat` with no keys, which only reads: `state`, `currentAgent`, `agents`) and
  `assistant_reply` (the last agent reply in `assistant.read`, matched by a regular expression,
  as `solidcraft-cli bench-assistant` grades its task 9: no model judges it). Both need the
  desktop app's control channel through the Rust host; neither exists in the web app.
  `unchanged` compares the design with the start's exported script and shape.
- The permission setting isn't in `ui.agent_chat`'s reply as documented, so knowing it is a
  `self_check`.
- `start: sample:Sample Plate` here; reference.json is the sample's own script (what the design
  should still be).
