---
id: a5
title: External MCP
level: L2
after: [m4]
lessons:
  - connect-agent
  - bridged-and-headless
---

SolidCraft's own Assistant is one way to work with an agent. This module is the other: a coding
agent in your terminal (Claude Code, Codex, Cursor, OpenCode and the like) driving SolidCraft
through its MCP server, `solidcraft-cli mcp`. You connect it, watch it model in the open app
(bridged), then run the same task with no window at all (headless), which is how agents build
parts in scripts and CI.

## Coming from another CAD tool

If you have scripted another CAD tool through its macro language or API, the MCP server plays the
same role, with two differences. The caller is an agent that reads the tools' descriptions rather
than a program you write. And every tool runs the same engine commands as the ribbon, so what the
agent builds has an ordinary, editable history.

## Topics and where they are

| Topic | Lesson |
|---|---|
| `solidcraft-cli mcp setup`, `--live`, Let AI agents connect | `a5.connect-agent` |
| Installing the skills; `skill_reference` | `a5.connect-agent` |
| Asking for only the replies you need (compact output, `verbose: false`, summary measures) | `a5.connect-agent`, `a5.bridged-and-headless` |
| Bridged versus headless | `a5.bridged-and-headless` (graded) |

Both lessons are desktop only: the terminal agent bridges to the desktop app, and the web app has
no control channel. A5 is not in the suggested MVP; `a5.bridged-and-headless` is the module's
graded exercise and the one to build first.
