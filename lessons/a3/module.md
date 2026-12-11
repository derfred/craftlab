---
id: a3
title: Spec to part
level: L2
after: [m2]
lessons:
  - custom-instructions
  - spec-to-part
---

Getting an agent to build a part from a dimensioned spec so that it survives a change, not only
so that it looks right. Agents build static shapes unless told otherwise: they compute a hole's
position and type the number. This module fixes that where it belongs, in Custom instructions
that apply to every chat, and with Plan mode, so you review how the agent will build before it
builds.

The graded exercise is the L-bracket of m3.l-bracket, built by the agent, which must pass the
change test. Most first attempts fail; that failure, read and fixed through the instructions
rather than by hand, is the lesson.

## Coming from another CAD tool

There is no counterpart in a traditional tool, but the idea is a modelling standard handed to a
new colleague: rules about how a design must behave, written once, followed by everyone. The
change test you met in M2 is how you find out whether the colleague, here the agent, followed
them.

## Lessons

| Lesson | Teaches | MVP |
|---|---|---|
| custom-instructions | Custom instructions, proven on the M2 plate | yes |
| spec-to-part | a spec as a prompt, Plan mode, the L-bracket and its change test | yes |

Desktop only: the in-app Assistant is not available in the web app. spec-to-part also expects
m3.l-bracket to have been done by hand first.
