---
id: a9
title: Giving back
level: L2
after: [m0]
lessons:
  - planted-bug-report
  - plugin-check
---

When something goes wrong in SolidCraft, the most useful thing a user can hand the maintainers is
a report that reproduces in a fresh design, in as few steps as possible, with the exact message.
The `solidcraft-reporting` skill teaches an agent to build exactly that. This module practises it
on a failure we plant, then looks at the other way to give back: plugins, which are experimental.

## Coming from another CAD tool

Most CAD vendors take bug reports as a description and a model file. Here the currency is a
**command script**: a few lines of JSON that `solidcraft-cli run` turns into the failure on anyone's
machine, pasted into the report so nothing private needs attaching. Your design stays yours.

## Lessons

| Lesson | Topic | MVP |
|---|---|---|
| `a9.planted-bug-report` | The graded exercise: reproduce, minimise and report a planted failure | no |
| `a9.plugin-check` | Plugin basics: check a package before you install it (experimental) | no |

A9 is not in the suggested MVP. Neither lesson files anything upstream: reports go to craftlab's
own practice tracker (or nowhere), so the course never sends practice reports to the SolidCraft
maintainers.
