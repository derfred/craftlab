---
id: m3
title: Solid features
level: L2
lessons:
  - l-bracket
  - heat-sink
  - flanged-bushing
  - bottle
  - compression-spring
  - knurled-knob
  - wall-hook
---

## What this module teaches

The features that turn sketches into parts: extrude, revolve, hole, thread, fillet, chamfer,
shell, patterns, mirror, rib, emboss, coil, pipe, loft and combine. Each lesson is one part you
would really make, built so that a named parameter still drives it: every lesson has a change
test, and in four of them the change test is the hard part.

| Lesson | Features it practises |
|---|---|
| `l-bracket` | extrude from a sketch, fillet (concentric bend radii), rib, hole, mirror, chamfer |
| `heat-sink` | box, extrude join, rectangular pattern with a counted parameter |
| `flanged-bushing` | revolve, hole, circular pattern, thread (cosmetic) |
| `bottle` | revolve, fillet before shell, shell, text and emboss on a cylinder |
| `compression-spring` | coil, cut extrudes to grind the ends |
| `knurled-knob` | cylinder, chamfer, cut extrude, circular pattern, blind hole |
| `wall-hook` | loft, pipe along a path, combine, hole and mirror |

Topics covered only lightly: split body (graded in the Stretch of `bottle`), draft (an
alternative named in the `wall-hook` hints), web (named in the `l-bracket` hints next to rib),
sweep (`wall-hook`'s pipe is a sweep of a circle). Not covered yet: press pull and pattern on
path. See Format notes.

**MVP:** the six lessons the curriculum lists: `l-bracket`, `heat-sink`, `flanged-bushing`,
`bottle`, `compression-spring` and `knurled-knob`. `wall-hook` comes after the MVP.
`m3.l-bracket` is also the part for A3 (the Assistant builds it from the spec) and the subject
of the M9 drawing, so its spec and parameter names are fixed.

## Coming from another CAD tool

The features are the ones you know, in a history you can roll back and edit. Four habits
differ, and the lessons lean on them:

- **Every field takes an expression.** A fillet radius can be `bend_r + thickness`, a pattern
  spacing `(width - fin_t) / (fins - 1)`, a hole position `width/2 - inset`. That is how a
  pattern count or a hole position follows a parameter; there is no separate "link" step.
- **Counts are parameters too.** A parameter without a unit (`fins = 8`) can drive a pattern's
  quantity. The change tests in this module change counts as often as lengths.
- **Threads are cosmetic unless you ask.** A Thread feature records the size and class on the
  face and draws it, but leaves the solid as it is. Ticking **Modelled** cuts the real groove.
  Drawings and the hole table read both.
- **Picks follow their faces.** An edge or face you clicked is remembered by what it is, so a
  fillet stays on its edge when a parameter moves it. A position you typed as a number does not
  move; a position typed as an expression does.

## Format notes

- `module.md` has no field for "topics covered elsewhere" or for marking MVP lessons; the table
  and the MVP line above are prose. Proposal: `mvp: [slugs]` in the front matter, and
  `covers: {topic: lesson id}` so the site can show the module's topic list with links.
- Press pull and pattern on path have no lesson. Candidates: a bead-row or cable-chain part for
  pattern on path; press pull fits M4 (it edits a face without a parameter, which is exactly
  what the change test punishes) or an A2 edit.
