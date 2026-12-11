---
id: m0.first-look
title: First look
module: m0
level: L1
minutes: 15
skills: [start page, samples, the window's areas, orbit pan and zoom, the Home view]
requires: []
runs_in: [web, desktop]
start: blank
variants: [by-hand]
actions:                  # provisional: named page actions a guided lesson offers
  - {id: open-sample, label: Open the sample, start: "sample:Sample Plate", runs_in: [web]}
---

## Goal

Open SolidCraft, open the Sample Plate from the start page, and get around it: orbit, pan, zoom
and back to Home. Every later lesson assumes you can do this without thinking.

## Coming from another CAD tool

The window has the usual parts in the usual places, with two surprises: the History is the bar
along the bottom, and right-drag orbits (middle-drag pans, the wheel zooms at the pointer). If
your hands want another tool's mapping, pick a preset under Preferences › Navigation › Mouse
mapping before you go on.

## Spec

The design open at the end is the built-in **Sample Plate**, unchanged: an 80 × 50 × 8 mm plate
with rounded corners, two 8 mm holes and a bored boss, built in nine History steps.

| Parameter | Value | Drives |
|---|---|---|
| `width` | 80 mm | the plate's length |
| `depth` | 50 mm | the plate's other side |
| `thickness` | 8 mm | the plate, and where the boss starts |

The check looks for that design, and asks you to tick the navigation items yourself.

## Steps

1. **Get the app.** On this site the app is already running beside this page. To work offline
   and to use the Assistant later (A1), download the desktop app from the SolidCraft releases
   page and install it; the lesson viewer then opens inside it.
2. **The start page.** It lists New (mm or inches), Open, Import, your recent designs, and the
   **Samples**. On the web, use **Open the sample** above instead; it puts the same design in
   the app.
3. **Open the Sample Plate.** Click its tile. It opens as an ordinary design you can change.
4. **The window.** Find the eight areas: title bar with the File menu and design tabs, the
   toolbar (MODEL, SURFACE, … tabs), the Browser on the left, the view, the axis view at its
   corner, the navigation bar under it, the History at the bottom, and command search at the top
   right. [Watch the tour](script:demo)
5. **Orbit** with a right-drag, **pan** with a middle-drag, **zoom** with the wheel. Zoom works at
   the pointer, so point at the boss before you turn the wheel.
6. **Home.** Click the house above the axis view: the view goes back to where it started.
7. **The Browser.** Open the Bodies folder: one body, `Plate`. Open Sketches: four sketches.
8. **Command search.** Click the search box at the top right and type `hole`. The matching
   commands are listed with their tab and panel. Press Esc.

Then run the check.

## Hints

### Concept

A sample is an ordinary design built from a script. Nothing you do to it can break the app; Undo
(Ctrl+Z) takes back any change, and reopening the sample starts again.

### Command

The start page is the house tab at the left of the title bar. The view's Home is the house above
the axis view; they are different houses.

### Show me

[Watch the sample being opened and the view turned](script:hint-navigate)

## Format notes

- `start: blank` here means the start page, not an empty design: the first step opens the
  sample. On the web the embed has no start page (`?embed=editor`), so step 2 needs a page action
  "Open the sample" that loads `sample:Sample Plate`. I used a provisional front-matter key
  `actions:` (id, label, what it opens, where it shows). `start:` alone can't say "start on the
  start page, offer this sample as a button".
- Navigation (orbit, pan, zoom, Home) changes no design state, so no read-only check sees it. I
  used a provisional `self_check` kind: items the learner ticks, stored with progress, never
  failing anything else.
- `drag` needs a `button:` option (right-drag orbits, middle-drag pans); see script.yaml.
- Step 1 differs between web and desktop. A `{web}`/`{desktop}` marker on a step (show only
  there) would avoid "on this site … on the desktop" prose.
- No spec.svg: the sample is described in words; the app's own thumbnail would do.
