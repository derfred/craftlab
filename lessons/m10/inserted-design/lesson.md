---
id: m10.inserted-design
title: A fan mount around a linked fan
module: m10
level: L3
minutes: 25
skills: [Insert Design, linked components, placing an occurrence with an expression, interference]
requires: [m10.step-finish, m5.interference]
runs_in: [web, desktop]
start: blank
assets: [assets/fan40.sc]
variants: [by-hand, assistant]
---

## Goal

Insert a 40 mm fan, which is a SolidCraft design of its own, as a linked part, and build the plate
it mounts on: screw holes that line up with the fan's, an airflow opening, and a fan that stays
seated on the plate when the plate gets thicker.

## Coming from another CAD tool

Insert Design places another design file as a component that stays linked to the file: edit and
save the fan, and Update Links brings the change in. The link brings the fan's bodies, not its
history, so you can't edit them here. A placement typed as numbers is fixed; a move whose
translation is an expression (`plate_t`) is kept with the occurrence and follows the parameter, so
the fan rides on the plate's top face. The first part placed in a design is grounded; unground it
before you move it.

## Spec

`fan40.sc` (in the lesson's files) is a 40 × 40 × 10 mm fan frame with a hub, standing on Z = 0,
centred on the origin, with four Ø3.4 mm holes on a 32 mm square.

1. Build a square plate `plate_size` × `plate_size` × `plate_t`, centred on the origin, on Z = 0.
2. Cut a Ø38 mm airflow opening through its centre and four Ø3.4 mm through holes on a
   `hole_pitch` square, centred.
3. Insert `fan40.sc` as a linked design and place it on the plate's top face, so its bottom is at
   z = `plate_t`.

| Parameter | Value | Drives |
|---|---|---|
| `plate_size` | 50 mm | the plate's sides |
| `plate_t` | 4 mm | the plate's thickness, and the fan's height above the origin |
| `hole_pitch` | 32 mm | the screw-hole square (the fan's own pitch) |

The check wants the screw holes coaxial with the fan's, no interference, and the link kept. It then
changes `plate_t` to 6 mm and `plate_size` to 60 mm on a copy: the fan must still sit on the plate,
not in it.

## Hints

### Concept

Two different things move here. The plate follows its parameters as always. The fan follows only
if its placement is an expression: a move typed as `4` leaves it behind when the plate grows, and
the two bodies overlap.

### Command

Box and Hole for the plate (a Rectangular Pattern for the four screw holes). Insert Design
(Assemble tab, Insert) for the fan. In the Browser, right-click the fan's occurrence: Placement ›
Unground, then Move/Copy with Z Distance = `plate_t`.

### Show me

[Watch the fan being inserted and placed by an expression](script:hint-place)

## With the Assistant

```prompt
Build a fan mount. Parameters: plate_size = 50 mm, plate_t = 4 mm, hole_pitch = 32 mm. A square
plate plate_size × plate_size × plate_t centred on the origin on Z = 0, a Ø38 mm opening through
its centre and four Ø3.4 mm through holes on a hole_pitch square. Insert fan40.sc as a linked design
and move it up by plate_t, as an expression, so it follows the plate. Check for interference after
setting plate_t to 6 mm, then set it back.
```

What to look for: agents usually pass `translate: [0, 0, 4]` to the insert. Ask them to read the
`occurrence.move` documentation: only its expressions are kept. If the agent's own interference
check at 6 mm finds 859 mm³, it placed the fan by number.

## Stretch

Open `fan40.sc`, change its `hole_pitch` to 36 mm and save it. Back here, Update Links, then make
the plate's `hole_pitch` match. Which check would have caught the mismatch?

## Format notes

- `assets:` (front matter): files the lesson ships besides the start, copied next
  to the learner's design and to the checker's copy. `assets/fan40.json` is the command script
  that builds `fan40.sc` at build time (`solidcraft-cli run assets/fan40.json --save fan40.sc`).
  The reference inserts it by the relative path `fan40.sc`, so the checker must run in that folder.
- Check kinds `links` (`component.links`: count, file name, `found`), `interference`
  (`inspect.interference`: `count`) and `coaxial` (round faces of one body sharing axes with
  another's, from `model.faces`).
- `component.insert_design` refuses expressions in `translate` ("must be [x, y, z] in mm"); its
  `matrix` takes length expressions, but on 0.59.0 an insert placed by `matrix: [… "plate_t"]` did
  not move when `plate_t` changed. `occurrence.move` with `translate: [0, 0, "plate_t"]` does, after
  `occurrence.ground {grounded: false}`. The spec teaches the second.
- `component.set_link_parameters` evaluates its expressions in the linked design, so a host
  parameter can't drive the fan (`hole_pitch → hole_pitch` is refused as a circular reference).
  That is why `hole_pitch` exists twice and the stretch is about keeping them in step.
