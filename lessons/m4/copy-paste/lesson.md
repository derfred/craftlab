---
id: m4.copy-paste
title: Copy a feature and decide what it follows
module: m4
level: L2
minutes: 15
skills: [Copy Features and Paste Features, what a pasted copy keeps, editing a pasted copy's dimensions]
requires: [m2.parametric-plate]
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant]
---

## Goal

Give a rail a second slot by copying the first one, and make the copy follow the rail's far end.
You learn what a pasted feature keeps from its original (expressions) and what it doesn't (its
link to the original).

## Coming from another CAD tool

**Copy** and **Paste** are on a feature's right-click menu in the History (and Ctrl+C, Ctrl+V with
features selected in the timeline). Paste puts independent copies at the timeline marker: a sketch
gets its own dimensions, named after their own parameters. A dimension that was an expression
(`slot_len`, `width / 2`) is still that expression in the copy; one that was a number stays that
number. A mirror or a pattern would stay tied to the original; a copy never does.

## Spec

The start file is a rail 120 × 30 × 8 mm with one through slot (`slot_len` × 6.5 mm) whose centre
is 20 mm from the left end, on the centre line. Add a second, identical slot whose centre is
20 mm from the **right** end, by copying the first.

| Parameter | Value | Drives |
|---|---|---|
| `length` | 120 mm | rail length; each slot stays 20 mm from its end |
| `width` | 30 mm | rail width; the slots stay on the centre line |
| `thickness` | 8 mm | rail thickness; the slots go through |
| `slot_len` | 20 mm | both slots' length |

The check builds your design at `length` = 160 mm and at `slot_len` = 30 mm.

## Hints

### Concept

A copy pasted with an offset sits at a fixed distance from the original, so it stays there when
the rail grows. Paste it in place instead and change the copy's position dimension to an
expression measured from the right end.

### Command

Select SlotSketch and Slot in the History, right-click, **Copy**, then **Paste**. Edit the
pasted sketch (SlotSketch (2)) and set its horizontal dimension to `length - 20 mm`.

### Show me

[Watch the copy being pasted and re-dimensioned](script:hint-paste)

## With the Assistant

```prompt
Copy the slot (SlotSketch and Slot) with timeline.copy and timeline.paste, and make the copy's
centre 20 mm from the right end of the rail, following length. Don't use a mirror or pattern.
Then show me that changing length to 160 mm keeps both slots 20 mm from their ends.
```

If it pastes with `translate: [80, 0, 0]`, the copy is right today and wrong at 160 mm.

## Stretch

Do the same with **Mirror** about a midplane of the rail and compare: which one follows
`slot_len` without help, and which one can you move on its own?

## Format notes

- **`center_of_mass`** again (see m4.fix-fragile-design). Both a pasted-and-edited copy and a
  mirror pass; the check grades the result, not the command.
