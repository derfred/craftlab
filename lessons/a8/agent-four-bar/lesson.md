---
id: a8.agent-four-bar
title: The Assistant builds the four-bar linkage
module: a8
level: L3
minutes: 30
skills: [prompting for mechanisms, the solidcraft-mechanisms skill, checking an agent's drive]
requires: [m8.four-bar-linkage, a3.spec-to-part]
runs_in: [desktop]
start: blank
variants: [assistant]
---

## Goal

Get the Assistant to build the four-bar linkage from `m8.four-bar-linkage`, with its motion
study and kept trace, and have its traced coupler path match the reference curve. You learn
what to put in a mechanism prompt, and what to check before believing the agent.

## Coming from another CAD tool

The agent works from world coordinates. That suits mechanisms well, as long as your prompt gives
the pivots as points and says which pair each joint joins. What agents get wrong is the order of
work: they make all four pins in one batch (so the closing pin's conflict is hard to see), skip
Flip, or drive the mechanism to show it working and leave it at that pose.

## Spec

The same linkage, names and study as `m8.four-bar-linkage` (open that lesson's spec). The check
also requires the design to be saved with the crank back at 0, the pose it was modelled in.

## With the Assistant

Start with a blank design and send:

```prompt
Build a crank-rocker four-bar linkage, using the solidcraft-mechanisms skill.
Pivots in the modelled pose: A (0, 0), D (80, 0), B (24, 18), C (80, 60).
Links, each a slot 5 mm thick with 5 mm holes at its pivots, in its own component:
Frame A–D (width 12, z 0–5, grounded), Crank A–B (width 10, z 5–10),
Rocker D–C (width 10, z 10–15), Coupler B–C (width 10, z 15–20).
Revolute pins about Z: Crank pin (A, Frame–Crank), Rocker pin (D, Frame–Rocker),
Crank-coupler pin (B, Crank–Coupler), Rocker-coupler pin (C, Rocker–Coupler).
Make the pin that closes the loop on its own and show me joint.list afterwards.
Add a motion study Crank turn: Crank pin 0 to 360 degrees over 36 steps.
Keep the trace of the coupler point (40, 55, 20) over that study as the sketch Coupler path.
Leave the crank at 0 when you are done.
```

Then, before you run the check:

1. Read the agent's joint list. Is there a conflict? One degree of freedom per moving link?
2. Ask it for the coupler point's position at 90 degrees of crank (from `motion.trace`, which
   does not move the design) and compare it with your own estimate from the spec drawing.
3. Run the check. If `path` fails while `loop-closes` passes, tell the agent which pivot to
   check against the spec, rather than fixing it yourself.

## Hints

### Concept

Give the agent numbers, names and order. The skill already tells it to check its own work; the
prompt above asks for the evidence (the joint list) so you see it too.

### Command

Assistant panel (desktop), permissions as set in A1. `Attach view` helps when you ask about a
pose.

### Show me

[Watch a run of the prompt](script:demo)

## Format notes

- `checks_from: m8.four-bar-linkage` in check.yaml reuses that lesson's checks by id, so the two
  stay in step; this key is new. Fixtures still live here, since they are proved against these
  checks plus the extra one.
- `variants: [assistant]` alone: the page has no by-hand section. The format says `by-hand` is
  the default; an assistant-only lesson needs that default to be overridable, as here.
- No `## Spec` drawing of its own; the Spec section points at another lesson. A `spec_from:`
  front-matter key would let the renderer include it.
- The demo scene is an Assistant run, so it is `deterministic: false`.
