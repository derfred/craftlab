---
id: a4.parameter-ranges
title: Ranges the design really takes
module: a4
level: L3
minutes: 20
skills: [Parameter Sweep through the Assistant, honest parameter ranges, parameter comments]
requires: [a4.planted-defects]
runs_in: [desktop]
start: start.json
variants: [assistant]
---

## Goal

Have the Assistant find, for each parameter of a sensor plate, the range of values it rebuilds
cleanly at, and write that range into the parameter's comment in a form a checker can test. You
learn to turn a sweep into a claim, and that the checker will try your claim.

## Coming from another CAD tool

SolidCraft enforces no range on a parameter during a change; the comment is where the range lives,
and the Parameters table shows it next to the value. An honest range is one the design survives at
both ends and everywhere between. A useful one isn't timid: it covers what the part could
reasonably be asked to do.

## Spec

The start file is the repaired sensor plate from m4.fix-fragile-design, with its comments removed:
`length` (80 mm), `width` (50 mm) and `thickness` (6 mm). For each, the comment must contain

```text
range: <low> to <high> mm
```

(other words may come before or after it). The checker reads the comments and, for each
parameter, rebuilds copies at the low end, the high end and five values between, and passes the
parameter when:

- **honest:** every one of those rebuilds is clean, with no feature failing or warning and no
  sketch failing or flipping (what `inspect.parameter_sweep` reports);
- **useful:** the range contains the current value, its high end is at least twice the current
  value, and its low end is no higher than `length` 60 mm, `width` 30 mm, `thickness` 5 mm.

Nothing else in the design may change.

## Hints

### Concept

Sweep wide first (`length` from 20 to 300 mm), find where it starts failing, then sweep finely
just above that. Low ends fail here; high ends don't, within any sensible size. Pick a low end a
little above the first failure, and give a reason in the comment ("the pocket is 20 mm wide").

### Command

`inspect.parameter_sweep` with `from`, `to` and `steps`; `parameters.comment` to write the comment.

### Show me

[Watch a sweep find the low end of width](script:hint-sweep)

## With the Assistant

```prompt
For each of this design's parameters (length, width, thickness), find the range it rebuilds
cleanly at: sweep it with inspect.parameter_sweep, wide first and then finely near where it starts
to fail or warn, and treat any failure, warning or sketch problem as unclean. Then write each
parameter's comment as "<what it is>; range: <low> to <high> mm (<what limits it>)", with the low
end a little inside the clean region and a high end at least twice today's value. Don't change
anything else. Show me the sweeps you based each range on.
```

What to look for: each range should come with the sweep that supports it. A range copied from
"common sense" (`length` 40 to 300) fails the check at 40 mm: the holes reach the pocket at 50 mm.

## Format notes

- **Check kind `stated_ranges`** (provisional): parse each comment with
  `range: *(-?[\d.]+) *to *(-?[\d.]+) *(mm|deg)?`, run `inspect.parameter_sweep` (read-only: it
  rebuilds copies) at 7 evenly spaced values, and grade honest and useful as in the Spec.
- **A parameter range field** would serve this lesson, the change tests of every modelling lesson
  and the A4 reviewer: proposal for the format, `range: [low, high]` per parameter in the Spec
  table, mirrored in check.yaml as `ranges:` so a nightly run can sweep each lesson's reference
  across its own ranges.
- **True limits** (measured on reference start, 0.59.0, `inspect.parameter_sweep`): `length` fails
  or warns at 50 mm and below (the holes' points fall into the pocket), clean from 60 to 300;
  `width` fails at 20 mm and below (the pocket breaks out, the rim round loses its edge), clean
  from 30 to 200; `thickness` fails at 3 mm and below (zero-depth pocket), clean from 4 to 40.
  Between 50 and 58 mm of `length` the rebuild is clean but each hole breaks into the pocket's
  wall; the reference's comment starts the range at 60 for that reason, which a sweep can't see.
