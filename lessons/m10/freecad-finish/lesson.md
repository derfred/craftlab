---
id: m10.freecad-finish
title: Import a FreeCAD part and finish it
module: m10
level: L3
minutes: 30
skills: [FreeCAD import, renaming imported parameters, editing an imported feature, finishing with SolidCraft features]
requires: [m10.step-finish, m4.fix-fragile-design]
runs_in: [web, desktop]
start: file:start.FCStd
variants: [by-hand, assistant]
---

## Goal

Open a bracket made in FreeCAD, turn its anonymous dimensions into named parameters, make the
existing bore follow them, and finish the part with two counterbored mounting holes. This is the
module's exercise: an import you keep editing, not a dead solid.

## Coming from another CAD tool

A FreeCAD file is not a STEP file. Its sketches, pads, pockets and fillets come in as SolidCraft
sketches and features, and each sketch dimension becomes a parameter named `d1`, `d2`, … in the
order the file holds them. The pad height is a feature value, not a sketch dimension, so it comes
in as a number. Renaming a parameter carries the new name into every expression and dimension that
used it. When a FreeCAD feature can't be rebuilt, its solid comes in as an Import with its sketches
beside it, and a warning says which; this file has none of those.

## Spec

`start.FCStd` is a 40 × 20 × 10 mm block (a sketch padded 10 mm) with a Ø6 mm hole pocketed
through it at (20, 10) and its four vertical edges filleted 2 mm. Finish it:

1. Rename the imported parameters: `d1` → `length`, `d2` → `width`, `d4` → `bore_d`.
2. Make the bore stay centred: its position dimensions `d5` and `d6` become `length / 2` and
   `width / 2`.
3. Add `height` (10 mm) and make the Pad's distance `height`.
4. Add `inset` (6 mm) and two counterbored holes on the centre line, `inset` from each end:
   Ø3.4 mm through, counterbore Ø6.5 mm × 3.3 mm deep. The second hole mirrors the first about
   the plane at `length / 2`.

| Parameter | Value | Drives |
|---|---|---|
| `length` | 40 mm | the block's length (was `d1`) |
| `width` | 20 mm | the block's width (was `d2`) |
| `height` | 10 mm | the Pad's distance |
| `bore_d` | 6 mm | the imported bore (was `d4`) |
| `inset` | 6 mm | the mounting holes' distance from the ends |

The check keeps the imported features (no Import feature may appear: the history must stay
FreeCAD's, rebuilt), then changes `length` to 60 mm and `height` to 14 mm on a copy.

(Spec drawing not drawn yet: top view with the bore and the two counterbores dimensioned from the
ends, a section along the centre line.)

## Hints

### Concept

Rename before you build on a parameter: expressions you write with `d1` keep working after a
rename, but `length` is what the check and the next person read. Look at **Used by** in the
Parameters dialog to find which `d` drives what.

### Command

Change Parameters (rename in the Name column, type `length / 2` in `d5`'s value). Double-click Pad
in the History to change its distance. Hole with the Counterbore type, then Mirror with a plane at
`length / 2`.

### Show me

[Watch the parameters being renamed](script:hint-rename) · [Watch the Pad taking `height`](script:hint-pad)

## With the Assistant

```prompt
This design was imported from FreeCAD. Rename its parameters d1 to length, d2 to width and d4 to
bore_d. Make the bore's position dimensions d5 and d6 equal length / 2 and width / 2. Add height =
10 mm and set the Pad's distance to height. Add inset = 6 mm and two counterbored holes on the
centre line, inset from each end (3.4 mm through, counterbore 6.5 mm × 3.3 mm deep), the second a
mirror of the first about the plane at length / 2. Don't rebuild the imported features.
```

What to look for: agents often leave `d5` at 20 mm (the bore then stays put when `length` changes)
or mirror about a plane typed as `20`. Run the check: the `length` change test catches both.

## Stretch

Add `bore_d` as a counterbore of its own on the bottom face, Ø10 × 2 mm, and check that it follows
`length`.

## Format notes

- **The fixture.** A FreeCAD file can't be produced here: FreeCAD isn't installed and conda-forge
  (where it comes from) is not reachable. `start.FCStd` is SolidCraft's own test fixture
  `crates/io/src/native_cad/fixtures/bracket.FCStd` (SolidCraft contributors, MIT OR Apache-2.0,
  "original test part … no third-party geometry" per SolidCraft's ATTRIBUTION.md), copied unchanged,
  with its generator `fixtures/make_start_fcstd.py`. Proposal for the real fixture: craftlab writes
  its own generator script (original geometry, craftlab's licence), runs it in CI with FreeCAD
  from conda-forge (`pixi exec -s freecad freecadcmd make_start_fcstd.py`), pins the FreeCAD
  version in the script's header, and commits the `.FCStd` with an attribution line, as SolidCraft
  does. A file saved by a real FreeCAD is the point; a hand-written zip would test nothing. Until
  then this copy needs the MIT/Apache notice in craftlab's attribution file.
- Parameter names `d1`… depend on the order the importer reads constraints. If an import changes
  that order, the spec's renames break; the nightly run catches it (`params` fails on the
  reference). A check that renames survive would key on what each `d` drives (`parameters.users`),
  not its number: proposed `parameters: {required: […], drives: {length: Profile}}`.
- `feature_count: {type: BaseFeature, equals: 0}`: provisional kind, as in `m10.step-finish`.
- `start: file:start.FCStd` as in `m10.step-finish`. In the web app a `.FCStd` opens through the
  same reader (cadmpeg); this needs confirming on the wasm build.
