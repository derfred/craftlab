---
id: a6
title: Automation
level: L3
after: [m2, a5]
lessons:
  - scripts-and-sweeps
  - variant-family
---

The design as a program: exported from the History as a command script, rebuilt with
`solidcraft-cli` at any parameter values, checked across a range with sweeps and variants, and
kept in git with a check that CI runs. The graded exercise is a family of twelve variants made
by an agent, with a CI job that checks every variant's mass.

These lessons grade files you hand in (a folder, a git repository), not the design open in the
app: the checker runs `solidcraft-cli` on them, and runs your own check program, then breaks
your repository on purpose to see whether your check notices.

## Coming from another CAD tool

If you have used a macro recorder or a CAD API, the difference is that nothing is recorded: the
History exports as a list of commands that is itself the design's source, and its parameters
are the script's inputs. A design table becomes a CSV, and "check the masses before release"
becomes a program.

## Lessons

| Lesson | Teaches | MVP |
|---|---|---|
| scripts-and-sweeps | Export Command Script, `run`/`eval` with `--param`, sweeps and what they miss | no |
| variant-family | an agent-built family in git, a mass check, CI that must catch a planted error | no |

Neither lesson runs in the web app: both need a terminal with `solidcraft-cli` (or the Python
package's `solidcraft` command). The Python API is only partly built, so the lessons use the
CLI; a learner may use the API in `check-variants` if it does what they need.
