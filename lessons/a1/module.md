---
id: a1
title: The Assistant
level: L1
after: [m0]
lessons: [connect, explain-and-undo]
---

The Assistant is SolidCraft's agent chat: a side panel in the **desktop app** where an agent you
choose reads and changes the open design through SolidCraft's own tools. This module sets it up
and teaches the two habits everything later relies on: knowing what the agent may do without
asking, and taking its changes back cleanly. Both lessons need the desktop app; on the web they
show their text and the prompts with Copy, and can't be checked.

## Coming from another CAD tool

If you have used an AI add-in elsewhere, three things are different here:

- **You bring the agent.** A coding agent you already use (through its ACP adapter), a model
  behind an OpenAI- or Anthropic-compatible endpoint, or a local model (A7). SolidCraft sells no
  model and needs no key of its own. An external MCP client in your terminal is the third way (A5).
- **One message, one undo step.** Everything the agent changes while answering one message undoes
  together, and the chat offers **Undo these changes** for it.
- **Permissions are SolidCraft's, per agent:** Ask every time, Auto-allow model edits (the
  default), or Allow everything. Saving, exporting and opening files ask unless you chose the last.

## Lessons

| Lesson | MVP | What it covers |
|---|---|---|
| `a1.connect` | yes | the three workflows, connecting an agent, permissions, a first read-only question |
| `a1.explain-and-undo` | yes | the graded exercise: the agent explains a sample, changes it, and you undo it cleanly; Attach view |
