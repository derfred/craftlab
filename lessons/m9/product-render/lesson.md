---
id: m9.product-render
title: A catalogue picture of the bracket
module: m9
level: L2
minutes: 25
skills: [appearances, render setups, camera, render export]
requires: [m3.l-bracket]
spec_from: m3.l-bracket
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant]
hand_in:
  kind: file
  accept: ["*.png"]
  runs_learner_code: false
---

## Goal

Make a picture of the bracket good enough for a product page: its own colour and finish, a
camera that shows the holes, the bend and the gusset, a fixed size, saved as a named render setup so the
same shot can be made again after the design changes.

## Coming from another CAD tool

The material (aluminium here) gives the body a default look; an **appearance** overrides only
the look, never the mass. A **render setup** is a named, saved shot: camera, size, mode and
lighting live in the design, so Render from that setup gives the same framing next week. The
quick **preview** mode renders in seconds in the browser; the physically based modes (CPU path
tracing, GPU) are desktop jobs and come with HDR environments, a ground plane and backdrops.

## Spec

Start from the bracket in aluminium.

- Give the body a non-metallic appearance of your choice (an anodised or powder-coated colour),
  not the default aluminium grey.
- Save a render setup named `Catalogue`, 800 × 600 pixels, with a three-quarter view from the
  inside of the L, so the four holes, the gusset and the inside of the bend are visible.
- Render it and save the PNG.

## Hints

### Concept

Fix the shot before you fiddle with the look: framing decides whether the picture says
"bracket". Then the colour. Metallic finishes need an environment to reflect; in preview mode
a fully metallic body looks black, which is why the spec asks for a non-metallic coat.

### Command

Right-click the body › Appearance. In the Render workspace, Output sets the size (Custom… for
800 × 600) and Shots + saves the view and size as `Catalogue`; Render Image makes it, Export PNG…
saves it.

### Show me

[Watch the setup being saved](script:hint-setup)

## Agent variant

```prompt
Give the body Bracket a satin, non-metallic dark blue appearance. Then save a render setup named
Catalogue, 800 by 600 pixels in preview mode, with the camera on a three-quarter view from the
inside of the L so the four holes, the gusset and the inside of the bend show. Render it and
tell me the file name. Do not change the geometry.
```

Look at the picture yourself: the checks below confirm a setup and a look exist, not that the
picture is good.

## Self-check

The graded part is small on purpose. What makes a render good (framing, light, a finish that
reads) is judged by you, against the questions under **Self-assessment** in the checklist.

## Stretch

On the desktop: switch the setup to a CPU path-traced job, apply an HDR studio environment and a
ground plane with a soft shadow, and give the body a brushed metallic finish instead.

## Format notes

- `self_check: true` items: ticked by the learner, never graded.
- The `render_setup` and `appearance` check kinds are provisional; both read through read-only
  commands (`render.settings.get` with no name lists the saved setups; `appearance.list` with a
  `body` gives the body's resolved look).
- The PNG is an `artifact` with `as: png`. A render carries no stamp tying it to the design, so
  the check only compares its pixel size with the setup's; the checker can re-render headless
  (`solidcraft-cli render design.sc --setup Catalogue --out x.png` works for preview mode) to
  prove the setup renders at all.
- SolidCraft 0.59.0: in a script, `render.library.environment.apply` refuses with "choose a typed
  CPU or GPU job before applying an HDR", and `render.stage.ground` with "ground requires an
  explicit CPU raytrace or GPU path setup", so the Stretch has no reference here. In headless
  preview, faces turned away from the default light render near-black; the reference picture was
  looked at and accepted as a preview, not a catalogue shot.
