---
id: cap.enclosure
title: "Capstone: an enclosure around a parametric board"
module: cap
level: L4
minutes: 180
skills: [shell and standoffs, keep-out bodies, interference and clearance, change tests on given parameters, drawings, 3MF export, agent review]
requires: [m3.l-bracket, m5.interference, m7.plastic-case, m9.bracket-drawing, a4.planted-defects]
runs_in: [desktop]
start: start.json
variants: [by-hand, assistant, reviewer]
hand_in:
  kind: file
  accept: [case.3mf]
  runs_learner_code: false
---

## Goal

Design a case for a circuit board whose size isn't final. The case must fit the board now, still
fit when the board grows, leave the USB connector reachable, and come with a drawing and a print
file. Then have an agent review it and report what it measured.

## Coming from another CAD tool

The board arrives as a component driven by parameters, as an electronics team might hand it over.
Build the case against those parameters, not against the numbers you see: `board_l + 2*gap`, not
`82`. The `USB access` body is a keep-out: a volume the case must not occupy, so the cable fits.

## Spec

The start design holds the component `Board`, grounded: `PCB` (80 × 50 × 1.6 mm, centred on the
origin, bottom face on Z = 0, four Ø3.2 mm holes `hole_inset` from its edges), `USB` (a connector on
the +X edge), `Parts` (the tallest components, `parts_h` above the board) and `USB access` (the
keep-out in front of the connector). Don't edit the Board component.

Requirements. Sizes are yours; name your own parameters as you like.

1. One solid body named `Case`, outside the Board component.
2. No overlap between `Case` and any Board body, the keep-out included. Touching is allowed
   (a standoff under the board touches it).
3. `Case` surrounds the board: its box contains the boxes of `PCB`, `USB` and `Parts`, with at
   least 0.5 mm to spare at every side but the open top, and it reaches at least to the top of
   `Parts`.
4. Under each board hole, the case has a round standoff with a pilot hole, coaxial with the board
   hole (within 0.05 mm).
5. Walls at least 1.6 mm thick (the checker measures the thinnest wall section with Measure on
   sections; see Format notes).
6. The **change test**: `board_l` 80 → 100 mm and `board_w` 50 → 60 mm, together. Requirements
   2–4 must hold on the copy, and it must rebuild without errors.

Milestones:

| Milestone | Checks |
|---|---|
| 1. It fits | 1–5 on the design as it is |
| 2. It follows the board | 6 |
| 3. Output | a drawing of `Case` with at least three views; `case.3mf` handed in, the case laid on a print face |
| 4. Review | the agent's review, below |

## Hints

### Concept

Start from the board's own parameters: outer size `board_l + 2*gap + 2*wall`, standoffs at
`board_l/2 - hole_inset`, so one rectangular pattern covers all four. Shell an outer box for the
walls, and cut the USB opening with a box placed from `board_l` too. Check interference after every
stage; the keep-out tells you at once when the opening is in the wrong place.

### Command

Box and Shell (open top) for the tray, Cylinder join and Cylinder cut for one standoff, Rectangular
Pattern for four, Box cut for the opening; Interference (Inspect) against the Board. New Drawing
with standard views; Print Face, then Export 3MF with "lay on print faces".

### Show me

[Watch the standoffs follow the board](script:hint-standoffs) · [Watch the keep-out catch a missing opening](script:hint-keepout)

## With the Assistant

```prompt
The design holds a grounded component Board (PCB, USB, Parts, and a keep-out body "USB access")
driven by board_l, board_w, board_t, hole_inset and parts_h. Don't edit it. Build a one-piece open
tray named Case around it: parameters wall = 2 mm, gap = 1 mm, standoff_h = 5 mm, headroom = 3 mm;
outer size from board_l, board_w and those; Ø6 standoffs with Ø2.5 pilot holes under the four board
holes, as one standoff and a pattern; an opening in the +X wall so Case doesn't overlap "USB
access". Every size and position from parameters. Then run inspect.clearance with clearance 2 and
tell me every overlap, and repeat with board_l = 100 mm and board_w = 60 mm.
```

What to look for: the agent's own clearance run should show no overlaps both times. If the opening
is a box at a fixed x, the second run overlaps the keep-out.

## Agent as reviewer

When milestones 1 and 2 pass, ask an agent to review the case without changing its shape:

```prompt
Review the Case body against the Board component. Do not change any geometry. Measure, and write
your answers as parameters: review_usb_gap = the smallest distance between Case and the USB body,
in mm; review_case_volume = Case's volume in mm³, as a plain number (unit ""). Then select every
feature of Case whose sizes or positions are plain numbers rather than expressions, and nothing
else.
```

The checker measures the same two quantities and compares (0.05 mm, 0.5%), and checks the
selection against what it finds itself (a feature with a numeric size or position in its
definition). On a case built from parameters the right selection is empty.

## Stretch

Make it a two-part case: a lid with a lip and snap fits (M7), and add the lid to the interference
and change-test checks.

## Format notes

- `milestones:` (check.yaml): named groups of check ids, recorded separately in
  progress. One lesson id, several progress entries (`cap.enclosure#fits`).
- Requirement kinds: `overlap` (from `inspect.clearance {clearance}`: overlaps only; contact
  allowed), `contains` (box containment with margins per side and open sides), `coaxial`,
  `thickness` (not available as one read-only command: proposed as sections with
  `inspect.section` at the box's mid-planes and the thinnest material run; not verified),
  `drawing_views` (`drawing.list`, views per drawing), and `answer: {param, measure}` (a review
  parameter the agent wrote, compared with the checker's own measurement).
- `case.3mf` is the lesson's one hand-in (`hand_in` in the front matter); everything else is
  graded on the open design.
- `artifact: case.3mf` is graded by inserting it into an empty design (`file.insert_mesh`) and
  measuring: one body named `Case`, volume within 0.5% of the design's `Case`, lowest point at
  z = 0. Verified on 0.59.0 with the reference: 21825.15 mm³ against 21826.51.
- The `answer: {selection}` item needs a precise rule for "plain numbers": proposed, any numeric field in
  the feature's stored definition that is a length or position and isn't an expression, ignoring
  pick points (which are always numbers).
- The reference was verified for milestones 1, 2 and the 3MF; the drawing (`drawing.create
  {standard_views: true}`) was created and `solidcraft-cli check` ran on it, but no dimensions were
  added, so a "dimensioned drawing" requirement is not graded.
