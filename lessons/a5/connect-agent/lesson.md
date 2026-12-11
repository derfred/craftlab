---
id: a5.connect-agent
title: Connect a terminal agent to SolidCraft
module: a5
level: L2
minutes: 20
skills: [mcp setup, bridged connection, agent skills, compact replies]
requires: [a1.connect, m4.fix-fragile-design]
runs_in: [desktop]
start: blank
variants: [by-hand]
---

## Goal

Connect a coding agent in your terminal to SolidCraft, once headless and once bridged to the open
app, give it SolidCraft's skills, and prove the bridge works by having it put one named cube into
the design you are looking at.

## Coming from another CAD tool

An MCP client starts `solidcraft-cli mcp` as a subprocess. With no flags the server looks for a
running app that lets agents connect and drives it (bridged); with none it starts a design session
of its own with no window (headless). The same tools work in both modes. Only bridged mode sees
your selection, can take a screenshot of the window, and changes what you see.

## Steps

1. Install a terminal agent if you have none (this lesson's examples use Claude Code; Codex,
   Cursor and OpenCode work the same way).
2. Register the server with it: `solidcraft-cli mcp setup --client claude-code`. Add `--live` to
   also register `solidcraft-live`, a server that always bridges to the running app.
   `--dry-run` shows what it would write first. In the app, **Help › Connect AI assistants…** does
   the same with a button per assistant.
3. In SolidCraft, **Preferences › Assistant › Agents through MCP › Let AI agents connect**. The
   app now listens on 127.0.0.1 only, with a token made fresh each launch.
4. Give the agent the skills. Either copy the `skills/` folders from SolidCraft's repository into
   `~/.claude/skills/`, or rely on the server's `skill_reference` tool, which serves the same
   guides from the copy built into SolidCraft. `solidcraft-cli skill` lists them.
5. Start the agent and ask it to read the server's instructions: their last line says `Backend:
   connected to the SolidCraft app` or `Backend: headless`. Quit the app and ask again.
6. With the app running and the lesson's design open, send the prompt below. Watch the cube appear.
7. Turn on **Preferences › AI › Agents through MCP › Compact output**, start a new agent session,
   and ask for `inspect_design`. Compare the reply's size with the one before.

```prompt
Using the solidcraft tools, read the skill solidcraft-modeling first. Then, in the design that is
open in the app, add a 20 mm cube named Hello with one corner at the origin. Measure it and tell me
its volume. Don't start a new design.
```

## Spec

The open design ends with one body, `Hello`: a 20 mm cube with a corner at the origin.

## Hints

### Concept

`setup` writes a config entry; it doesn't start anything. The client starts the server when the
agent first needs it, and the server decides headless or bridged at that moment, so turn on "Let AI
agents connect" before you start the agent.

### Command

`solidcraft-cli mcp setup --dry-run --client claude-code --live`, then without `--dry-run`. If the
agent's tools answer `no SolidCraft app is listening`, start the app (or turn the setting on) and
ask again: the next call connects.

### Show me

[Watch the setup and the first bridged call](script:demo)

## Format notes

- A setup lesson: most of it is self-assessed. The one graded item is an outcome in the open design
  (the default source), which the checker reads through the host's bridge to the desktop app, as
  for any desktop lesson. The self-assessed steps are `self_check` items.
- The script needs a terminal beside the app (`terminal:` actions, provisional, as in
  `m10.designs-in-git`) and a real agent, so the demo is `deterministic: false`.
- The curriculum names `uvx solidcraft mcp`; the lesson uses `solidcraft-cli mcp`, which every
  package puts on PATH. `uvx solidcraft mcp` is the same program from PyPI and is mentioned for
  machines without the app.
