---
id: m2.config-rules
title: Rules that keep a family honest
module: m2
level: L2
minutes: 25
skills: [configuration rules, conditions, allowed values and ranges, previewing a row]
requires: [m2.bolt-family]
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant]
---

## Goal

Add rules to the bolt family so that a new row can only use sizes you stock, and so that the
head width follows the diameter instead of being typed in every row. The check tries to add
rows that break the rules and expects them to be refused.

## Coming from another CAD tool

If you have used a design table with formulas or a rules engine, this is the same idea in a
smaller form. Rules run in order when a row is activated or previewed: a condition (`d = 8 mm`),
and an effect (drive a parameter, restrict it to a range, or to a list of values). Two things
to know. Rules don't run on an ordinary parameter edit, only on a configuration's edit, preview
or activation (except rules that switch suppressions). And a driven cell keeps what was typed
in it: the rule wins when the row is applied, and Preview Row shows which rule did it.

## Spec

Open the start file: the bolt family from m2.bolt-family, four rows, M6x20 active. Add rules so
that:

| Rule | Condition | Effect |
|---|---|---|
| Diameters we stock | always | `d` may only be 5, 6 or 8 mm |
| Lengths we stock | always | `L` stays between 10 and 40 mm |
| M5 head | `d` = 5 mm | `s` = 8 mm |
| M6 head | `d` = 6 mm | `s` = 10 mm |
| M8 head | `d` = 8 mm | `s` = 13 mm |

The rule names are yours to choose; the check grades what the rules do. The four rows must
still build with the masses of m2.bolt-family.

The check adds rows to a copy of your design:

1. `d` = 7 mm: must be refused.
2. M6 with `L` = 60 mm: must be refused.
3. M8x30 with `s` typed as 10 mm: accepted, and the rule makes the head 13 mm, so it weighs
   17.927 g.

## Hints

### Concept

Restrictions (allowed values, a range) refuse a row that breaks them. A drive sets a parameter
when its condition holds. Use Preview Row on a row to see which rules matched and what they
set, without changing the design.

### Command

Configurations (MANAGE tab), then **Add or edit rule** under the table. Choose the condition
(Always, or Parameter with a comparison), then the effect.

### Show me

[Watch a restriction rule being added](script:hint-restrict) ·
[Watch a drive rule and Preview Row](script:hint-drive)

## With the Assistant

Rules are tedious to click in and easy to describe, which makes them good agent work.

```prompt
Add configuration rules to this bolt family: d may only be 5, 6 or 8 mm; L must stay between
10 and 40 mm; when d is 5 mm, drive s to 8 mm; when 6 mm, 10 mm; when 8 mm, 13 mm. Don't change
the rows. Then preview each row and tell me which rules matched.
```

Run the check. Then read the agent's preview report against the table: every row should match
both restrictions and exactly one head rule.

## Stretch

Drive `k` from `d` the same way (3.5, 4 and 5.3 mm). Then type wrong head sizes into every row
on purpose: the masses must not change.

## Format notes

- Check kind `config_probe`: on a copy, add a row with these cells (`config.row`), activate it
  and check `expect`. "Refused" has no field of its own: the probe expects the copy to keep
  M6x20's values, which it does only if the row can't be added or activated. It changes the copy, as a change test
  does; the learner's design is untouched. It could be read-only if `config.preview` accepted
  cells for a row that isn't saved (`config.preview {values: {...}}`); proposed upstream.
- `config: {row}` (m2.bolt-family) must apply rules: `inspect.parameter_variants` sets parameters
  directly and runs no rules, so the checker takes the effective values from `config.preview`'s
  `parameters` (verified: a row with `s` = 10 mm and `d` = 8 mm previews as `s` = 13 mm) and
  measures those.
- Rules are graded by outcome (the probes). Which rule types the learner used is advice only
  (`when: {config: {table: {rules_include_not: […]}}}`), since a single `drive_parameter` with `if(eq(d, 8 mm), 13 mm, …)`
  is just as right.
