---
id: m2.named-features
title: Names that say what things are
module: m2
level: L1
minutes: 20
skills: [naming a value as you type it, renaming features, renaming bodies]
requires: [m2.parametric-plate]
runs_in: [web, desktop]
start: blank
variants: [by-hand, assistant]
---

## Goal

Model a small shaft support and name everything a colleague (or an agent) has to find: the
parameters, the three features and the body. Names are how later lessons, the checker and the
Assistant point at parts of your design.

## Coming from another CAD tool

You probably name features already, and rename sketches when the tree gets long. Two things
differ here. A value can be named while you type it: `boss_h = 20` in any field adds the
parameter `boss_h` and uses it, in one undo step, without opening the Parameters dialog. And the
names matter beyond tidiness: rules, the change test and the Assistant all find features and
bodies by name, so `Hole1` is a name nobody can ask for.

## Spec

A rectangular base, 50 × 30 × 8 mm, with its corner on the origin. On its top face, centred, a
boss of 24 mm diameter and 20 mm height. A 12 mm bore goes through the boss and the base.

| Parameter | Value | Drives |
|---|---|---|
| `base_w` | 50 mm | the base along X; the boss stays centred |
| `base_d` | 30 mm | the base along Y; the boss stays centred |
| `base_t` | 8 mm | the base's thickness |
| `boss_d` | 24 mm | the boss's diameter |
| `boss_h` | 20 mm | the boss's height above the base |
| `bore_d` | 12 mm | the bore's diameter, through everything |

| Thing | Name |
|---|---|
| the body | `Support` |
| the base feature | `Base` |
| the boss feature | `Boss` |
| the bore feature | `Bore` |

Drawing: not drawn yet; a top view and a front view as in the plate lesson would do (base
outline, boss circle and bore circle concentric at the base's centre).

The check changes `boss_h` to 30 mm and `base_w` to 70 mm on a copy, and expects the boss and
bore to stay centred.

## Hints

### Concept

Type the name and the value together in the first field that needs it: `base_w = 50 mm` in the
Box's Length. From then on, type only the name. Rename a feature from the History bar, and the
body from the Browser.

### Command

Box (Create group) for the base, Cylinder for the boss (Join), Hole for the bore. Rename is on
the right-click menu of a History item and of a Browser row; F2 does the same.

### Show me

[Watch values being named as they are typed](script:hint-inline) ·
[Watch a feature and the body being renamed](script:hint-rename)

## With the Assistant

Ask the Assistant to rename a design built with default names. Build the support without
naming anything (or open it from the hint), then send:

```prompt
Rename the features of this design after what they make (Base, Boss, Bore) and the body to
Support. Don't change any geometry.
```

Run the check. Look at the History: did the agent rename the features, or rebuild them? A
rebuild shows up as new features at the end and an undo step per feature.

## Stretch

Add a parameter `bore_depth` and make the bore blind from the top, `bore_depth` deep. Keep the
name `Bore`.

## Format notes

- Check kinds `body_names` (bodies with these names exist) and `history: {names_include}`
  (timeline features with these names exist). Both read `document.inspect` / the timeline; read-only.
- `compare: {with: reference}`, used inside a change test's `expect`: build the reference at
  the same parameter values, insert it into the checker's copy and compare with
  `inspect.compare`. That is the only check here that sees a boss left at x = 25 when `base_w`
  changes; the volume doesn't move. It needs the spec to fix where the part sits.
- `solid.cylinder` refuses `diameter: "boss_d = 24 mm"` (`radius: expression: unexpected '='`):
  the inline definition works in Box and Hole fields but not in the cylinder's diameter, so
  reference.json adds `boss_d` with `parameters.add`. Worth an upstream report; if the dialog
  behaves the same, the Spec should tell learners to add `boss_d` in Parameters.
- `solidcraft-cli eval reference.json --param base_w=70mm` fails (`no parameter 'base_w', and the
  script sets none`): `--param` only knows parameters a script adds with `parameters.add`, not
  inline definitions. The nightly run must save the reference (`run --save`) and change the
  saved design instead.
- script.yaml: `start: {script: wrong/default-names.json}` (provisional) starts a scene from a
  fixture other than the reference, so the rename hint has default names to rename.
