---
id: a8
title: Agents for mechanisms
level: L3–L4
after: m8
lessons:
  - agent-four-bar
  - fix-the-linkage
---

The Assistant can build and drive assemblies through the same commands you used in M8: joints,
motion links, studies, traces. It is guided by the `solidcraft-mechanisms` skill, which tells it
to work the mechanism out as world points first and to check every drive against a number it
computed. This module checks whether it did.

Both lessons are graded by outcome, with the M8 four-bar's checks: the loop closes, one degree of
freedom per link, and the traced coupler path matches the hand-computed curve. The second lesson
adds findings kept in the design in A4's review convention: which joints and grounding were wrong.

## Coming from another CAD tool

Other tools' assistants, where they exist, mostly answer questions about the mechanism. Here the
agent edits the design: every tool call is an undo step per message, and you approve them unless
you chose otherwise in A1. What transfers from your own experience is how to check a mechanism:
a drive that "succeeds" can have moved nothing, and a loop that closes on the wrong branch looks
fine until you trace it.

## MVP

`agent-four-bar`. `fix-the-linkage` is the reviewer variant and needs the first.

## Runs in

Desktop only: the in-app Assistant is not in the web app. A terminal agent through `solidcraft
mcp` (A5) works for both lessons too; the check is the same.
