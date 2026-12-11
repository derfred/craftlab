---
id: m6.repair-import
title: Repairing an imported surface model
module: m6
level: L3
minutes: 30
skills: [reading an open import, untrim, rebuilding a lost face exactly, stitch, automatic repair and its limits]
requires: [m6.walls-and-caps]
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant]
---

## Goal

A STEP file from a supplier opens as an open body: one round is missing and a stray hole that
should not be there was cut through the top and bottom. Repair it into the closed solid it was
meant to be, and learn when the automatic repair helps and when it makes things worse.

## Coming from another CAD tool

Imported data opens as a base feature with no history, as elsewhere; Insert STEP warns `imported
as an open body (the shell is not closed)` and the Browser marks the body open. **Repair Part**
sews small gaps and offers patches for holes, but it patches every free loop, also ones you want
to keep open, and refuses loops it cannot fill within tolerance. Rebuilding a lost face from
the geometry you can read off its neighbours (a round of known radius, a plane) gives an exact
face instead of a fitted one.

## Spec

The intended part, read from the drawing that came with the file:

- a block 80 × 50 × 20 mm, bottom on Z = 0, centred on the origin;
- both long top edges (along X) rounded with R 6 mm;
- one through bore Ø 16 mm on the vertical axis through the origin;
- nothing else.

What the file holds instead: the round along the +Y edge is missing (a 6 mm gap between the top
face and the +Y side), and a Ø 10 mm hole at X = 25 has been trimmed out of the top and bottom
faces with no wall inside it.

Repair it into one closed solid named `Cover`, with the bore kept open. There are no parameters,
so there is no change test: the check compares your result with the intended part.

Drawing: the intended part in top and end view. (spec.svg not drawn yet.)

## Hints

### Concept

Three defects, three fixes. A hole trimmed into a face is undone with **Untrim** (only that
loop, not every loop of the face: the bore must stay). A missing round can be rebuilt exactly: it
is a quarter circle of R 6 extruded along the edge, or a Patch on the four edges around the gap.
Then **Stitch** closes the body.

### Command

Surface tab: **Untrim** (pick the face, then the hole's edge; In place on), **Surface Extrude**
of an arc sketched on the end plane (or **Patch** on the gap's four edges), **Stitch**.
**Continuity Analysis** on the round's two long edges should say G1.

### Show me

[Watch why automatic repair is not enough here](script:hint-auto) ·
[Watch the stray hole being untrimmed](script:hint-untrim)

## With the Assistant

```prompt
The body Cover was imported from STEP and is open. The intended part is an 80 × 50 × 20 mm block
with both long top edges rounded R 6 and one Ø 16 through bore on the Z axis. Find what is
missing or extra compared with that, repair it with surface features into one closed solid
named Cover, and keep the Ø 16 bore open. Do not use Repair Part's hole patching.
```

Check the result. An agent that runs Repair Part first will see it refuse and may then patch the
loops it reports, the bore's included; the face count and the comparison show it.

## Stretch

Rebuild the part with history: a parametric block, fillet and hole whose dimensions are named
parameters, and compare it with your repaired import using Compare Bodies. Not graded.

## Format notes

- `start: start.json` imports `start-model.step`, a file that ships with the lesson. It is made
  by `make-start.json` (`solidcraft-cli run make-start.json --out start-model.step`), which
  builds the intended part, cuts the stray hole and deletes two faces without healing. The format
  needs a place for such build-time assets. Provisional: `make-start.json` beside `start.json`,
  and `start.json` refers to the asset by a path relative to the lesson folder.
- `solidcraft-cli eval` has no `--script-relative`, so the reference and fixtures only build
  when run from the lesson folder (run takes the option; eval does not, on 0.59.0).
- No parameters, so no change test; the lesson leans on `compare` against the intended part.
- `continuity` takes `edges` here (points on the round's two long edges), since the box's own
  sharp edges are G0 by design.
