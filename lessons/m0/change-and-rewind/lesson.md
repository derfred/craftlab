---
id: m0.change-and-rewind
title: Change a parameter, rewind the History
module: m0
level: L1
minutes: 15
skills: [Change Parameters, the rollback marker, stepping through the History]
requires: [m0.first-look]
runs_in: [web, desktop]
start: sample:Sample Plate
variants: [by-hand]
---

## Goal

Change the Sample Plate's `width`, then roll the History back and step through it to see how the
part is built, one feature at a time. You leave the marker part-way back, and the check reads
where it is.

## Coming from another CAD tool

The rollback marker works as you expect: features after it are kept, not deleted, and a new
feature goes in at the marker. Two things to notice. A sketch is a step of its own, so the
Sample Plate's four features are nine steps. And the step buttons move the marker one step at a
time, so stepping is the quickest way to read someone else's design.

## Spec

Start from the Sample Plate as it opens. Leave it like this:

| What | Value |
|---|---|
| `width` | 100 mm (was 80 mm) |
| Rollback marker | after step 5, the **Holes** cut: the Boss and Bore steps (6 to 9) rolled back |

The plate is then 100 × 50 × 8 mm with two holes and no boss. Nothing is deleted: rolling the
marker to the end brings the boss back.

## Steps

1. Open the Sample Plate (start page, or **Open the start file** above).
2. **MANAGE › Parameters**. Change `width` from 80 mm to 100 mm and click OK. The plate grows to
   the right; the holes and the boss stay where they were, because their positions are plain
   numbers. (M2 is about making them follow.)
3. Look at the History: nine steps. Hold the pointer over each to see its name.
4. Click **Step back** (the arrow left of Play under the History) once. The Bore cut is rolled
   back: the boss is solid. Click it again: the Bore sketch goes grey.
5. Two more clicks: the boss is gone. The marker now sits after step 5, the Holes cut.
6. Click **Step forward** up to the end and back again, watching what each step adds. Finish with
   the marker after the Holes cut, as in the Spec.
7. Run the check.

## Hints

### Concept

The marker is a position, not an edit: rolling it back keeps every step after it. The check reads
the marker and the parameter, and the volume confirms both.

### Command

Parameters is in the MANAGE tab. The step buttons are under the History, around Play; you can
also drag the round pin, or click a step's number.

### Show me

[Watch the change and the rewind](script:demo) · [Watch the marker being stepped](script:hint-marker)

## Format notes

- The checks need two kinds the m2 example doesn't use: parameter **values** (`parameters:
  {values: {width: 100 mm}}`) and the **marker position** (`timeline: {marker: 5}` with the
  rolled-back steps by name). Both are in `document.inspect` (`marker`, `params`, `timeline[].
  rolled_back`) and in eval's `timeline[].rolled_back`.
- "Step through the History" leaves no trace in the design once the marker is back, so the check
  makes the learner end part-way and grades that position, plus a `self_check` item.
- The sample has a sketch and a feature both named `Holes` (and `Boss`, `Bore`), so
  `timeline:<name>` targets in script.yaml are ambiguous here. The script avoids them by using the
  step buttons; the vocabulary needs `timeline: {name, index}` or `timeline: {step: 5}`.
