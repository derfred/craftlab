---
id: cap.import-modernise
title: "Capstone: import a dead part and make it parametric"
module: cap
level: L4
minutes: 120
skills: [STEP import, measuring an import, rebuilding with design intent, Compare Bodies, change tests, agent review]
requires: [m10.step-finish, m4.fix-fragile-design, a4.planted-defects]
runs_in: [web, desktop]
start: file:start.step
variants: [by-hand, assistant, reviewer]
---

## Goal

A bearing cap arrives as a STEP file: one solid, no history. Rebuild it as a parametric part that
is identical to the import today and changes correctly tomorrow, then remove the import. The change
tests prove it; Compare Bodies proves "identical".

## Coming from another CAD tool

The import can't be edited, but it can be measured: Measure on its faces, the round faces' axes
and radii, its volume. Rebuild next to it, compare the two bodies (Compare Bodies reports the
largest deviation and where), and only then delete the Import. A FreeCAD file would come in with
its features rebuilt already (M10); a STEP file never does, so this is the general case.

## Spec

`start.step` holds one body: a round flange with a hub, a central bore and a ring of bolt holes.
Measure it; the spec doesn't give its sizes.

Requirements:

1. One body named `Cap`, built from these parameters, which must drive it:

   | Parameter | Drives |
   |---|---|
   | `flange_d`, `flange_t` | the flange's diameter and thickness |
   | `hub_d`, `hub_h` | the hub's diameter and height above the flange |
   | `bore_d` | the bore, through the whole part |
   | `pcd` | the bolt-hole circle's diameter |
   | `bolts` | the number of bolt holes (unit ""), evenly spaced |

2. `Cap` is identical to the imported body within 0.01 mm (the checker imports `start.step` into a
   copy of your design and runs Compare Bodies).
3. No Import feature left in the design.
4. **Change tests** on those parameters: `bore_d` + 3 mm; `bolts` 4 → 6; `hub_h` + 4 mm. Each must
   rebuild and match the volume the checker computes from your own parameter values.

Milestones:

| Milestone | Checks |
|---|---|
| 1. Identical | 1, 2 |
| 2. Modern | 3, and the three change tests |
| 3. Review | the agent's review, below |

## Hints

### Concept

Measure the import before you model anything: the flange's and hub's diameters from their round
faces, the heights from the planar faces' z, the bolt circle from two opposite holes' axes. Put each
number into a parameter right away; then the rebuild is the parameters' job.

### Command

Open the STEP file; Measure; activate the design's top level (its radio in the browser: the opened
file leaves its component `start:1` active, and features made inside it are deleted with the
Import); Cylinder (join and cut) or sketch and Extrude; one bolt hole and a Circular Pattern with
count `bolts`; Compare Bodies (Inspect › Check, with both bodies selected in the browser); delete
the Import from the History when the comparison says identical.

### Show me

[Watch the import being measured](script:hint-measure) · [Watch Compare Bodies on the rebuild](script:hint-compare)

## With the Assistant

```prompt
The open design is an imported STEP part, one body. Measure it (body_topology with cylinders,
measure) and tell me its flange diameter and thickness, hub diameter and height, bore diameter,
bolt-circle diameter, bolt-hole diameter and bolt count. Then rebuild it as a new body named Cap from
the parameters flange_d, flange_t, hub_d, hub_h, bore_d, pcd and bolts (unit ""), the bolt holes as
one hole and a circular pattern of bolts. Compare Cap with the imported body using inspect.compare
and report the verdict. Don't delete anything.
```

Delete the Import yourself once the comparison is identical. What to look for: an agent may
"rebuild" by renaming the imported body and adding parameters that drive nothing; the change tests
fail at once. Or it rebuilds with numbers: identical, and every change test fails.

## Agent as reviewer

```prompt
Review the Cap body without changing it. Set bolts to 6 on a copy only (check_parameters or
inspect.parameter_variants) and write review_volume_6 = Cap's volume with six bolt holes, in mm³
(unit ""). Select every parameter that drives nothing in the design (parameters.users).
```

## Format notes

- `start: file:start.step` as in `m10.step-finish`; `fixtures/start-source.json` made it.
- The identity check needs the checker to insert the original file into a copy of the learner's
  design (`file.insert_step`, then `inspect.compare {a: Cap, b: <imported body>}` → `identical`).
  That writes to a copy, never to the learner's design: `compare: {with: start.step}`.
- The change tests' targets depend on the learner's measured values only through the parameters,
  which the spec pins by requirement 2 (identical to the import). So the targets are fixed numbers:
  a learner whose `Cap` is identical has `flange_d` = 70 etc. Relative changes (`bore_d: +3 mm`)
  are the format's change syntax.
- Every fixture runs on the start (`start.step` imported). The reference and
  `wrong/static-rebuild.json` delete the Import first, then rebuild, which gives the final state
  (verified on 0.59.0: one body Cap, 37,169.82 mm³, 36,622.43 at `bolts` = 6). Deleting it last
  instead takes the rebuild with it: features placed on the imported body depend on it.
