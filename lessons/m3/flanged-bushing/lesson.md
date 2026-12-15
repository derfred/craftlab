---
id: m3.flanged-bushing
title: A flanged bushing with a thread and a bolt circle
module: m3
level: L2
minutes: 30
skills: [revolve a half-section, circular pattern with a count parameter, cosmetic thread, thread from the free end]
requires: [m3.heat-sink]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Model a brass flanged bushing: one revolved section, a bolt circle whose count is a parameter,
and an M24 × 1.5 thread on the shank. You learn when a thread is cosmetic and when it is cut, and
how to keep a thread anchored to the end it starts from.

## Coming from another CAD tool

Threads behave as in most tools: by default a **cosmetic** thread, which stores the size, pitch,
class and length on the face and shows it, but leaves the solid as it was, so mass and volume
stay those of the plain cylinder. Tick **Modelled** and the groove is really cut. A thread starts
at the face's *free* end (the end with no material beyond it) unless you say otherwise, so it
stays at the tip when the shank gets longer.

## Spec

The drawing is described here (no spec.svg yet).

- **Section (revolved about Z):** a flange Ø50 mm × 6 mm standing on z = 0; on top of it a shank
  Ø24 mm × 30 mm (z = 6 … 36); a Ø16 mm bore straight through.
- **Bolt circle:** 4 × Ø5.5 mm through holes in the flange on a Ø38 mm pitch circle, the first
  one on +X.
- **Thread:** M24 × 1.5 (ISO metric fine), external, cosmetic, 20 mm long from the shank's top end.
- **Material:** brass.

| Parameter | Value | Drives |
|---|---|---|
| `flange_d` | 50 mm | the flange's diameter |
| `flange_t` | 6 mm | the flange's thickness, and the depth of the bolt holes |
| `shank_d` | 24 mm | the shank's diameter (the thread's major diameter) |
| `shank_l` | 30 mm | the shank's length above the flange |
| `bore_d` | 16 mm | the bore |
| `pcd` | 38 mm | the bolt circle's diameter |
| `bolts` | 4 (no unit) | the number of bolt holes |
| `thread_l` | 20 mm | the thread's length from the top |

The check also rebuilds a copy with `bolts` = 6 and one with `shank_l` = 40 mm (the thread must
still be 20 mm long and end at the new top).

## Hints

### Concept

Sketch half the section on a plane through the Z axis (the closed outline of flange, shank and
bore wall) and revolve it about Z: one feature gives all three diameters. One bolt hole on the
pitch circle, then a circular pattern about Z with Quantity `bolts`. The thread goes on the shank
face last.

### Command

Sketch on the XZ plane, Revolve (Axis: Z), Hole (position `pcd/2` from the axis), Circular
Pattern (Object Type: Features, Axis: Z, Quantity: `bolts`), Thread (Designation M24x1.5,
Length `thread_l`, Modelled off), Physical Material.

### Show me

[Watch the section revolved](script:hint-revolve) ·
[Watch the thread placed from the free end](script:hint-thread)

## With the Assistant

```prompt
Build a brass flanged bushing: flange Ø50 × 6 mm on z = 0, shank Ø24 × 30 mm above it, Ø16 bore
through. Four Ø5.5 holes on a Ø38 pitch circle, the first on +X, as a circular pattern whose
count is the parameter bolts. A cosmetic M24x1.5 thread, 20 mm long, from the shank's top end.
Parameters: flange_d, flange_t, shank_d, shank_l, bore_d, pcd, bolts, thread_l.
```

What to look for: agents like to model threads. If the volume comes out about 670 mm³ low and the
shank shows a helix, ask for a cosmetic thread. If the thread runs the whole shank, the agent
left out the length.

## Stretch

Make the thread modelled instead. The stretch set expects the cut thread's volume and checks that
List Threads still reports M24x1.5 over the top 20 mm.

## Format notes

- **New check kind `threads`** (from `model.threads`, read-only): designation, internal or
  external, and the threaded span along the axis. `model.threads` reports cosmetic and modelled
  threads alike (both appear, with the same fields, on 0.59.0), so it cannot tell them apart; the
  volume and `face_types` can (a modelled thread adds two `other` faces and removes about
  670 mm³ here). The span is given as `start`/`end` from `axis_point`, which is the free end, so
  "20 mm from the top" is `start: -20, end: 0` whatever `shank_l` is.
- **`holes` counts the bore.** `inspect.holes` lists the Ø16 bore as a through hole, so the check
  filters by diameter (`diameter: 5.5`).
- **Advice keyed on a number.** `when: {volume_near: …}` is a provisional condition (a known wrong
  value) so advice can name the likely mistake.
