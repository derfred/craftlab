---
id: m2
title: Parametric thinking
level: L1–L2
lessons:
  - parametric-plate
  - named-features
  - three-change-tests
  - bolt-family
  - config-rules
---

Designs that change correctly. This module teaches user parameters and expressions, naming
values, features and bodies, and configurations: a table of variants and the rules that keep
it consistent. From here on every modelling lesson has a change test, and this module is where
it stops being a surprise.

## Coming from another CAD tool

The model is the one you know: a history of features driven by dimensions, which you can turn
into named parameters. What changes is how much rests on it. Any value field takes an
expression and can name a value as you type it (`width = 60`); the checker grades a design by
changing its parameters, so a part that only looks right fails; and configurations live in the
design as a table with rules, not in a spreadsheet beside it.

The most common habit to unlearn: placing a feature by typing where it is now (`30`) instead of
why it is there (`width / 2`). Both build the same part today; only one survives a change.

## Lessons

| Lesson | Teaches | MVP |
|---|---|---|
| parametric-plate | user parameters, expressions in dialog fields, the change test | yes |
| named-features | naming a value as you type it, renaming features and bodies | yes |
| three-change-tests | derived values, count parameters, planning for three changes | yes |
| bolt-family | the configuration table, graded row by row | yes |
| config-rules | rules: allowed values, ranges, driven parameters | no |

The Assistant variants of this module are desktop only; every by-hand lesson runs in the web app.
