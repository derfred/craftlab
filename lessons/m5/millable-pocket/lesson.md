---
id: m5.millable-pocket
title: Make a pocket millable
module: m5
level: L2
minutes: 20
skills: [Check Machinability, inside corner radii and cutter sizes, Accessibility Analysis]
requires: [m3.l-bracket]
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant]
---

## Goal

Change a housing so it can be milled with the two cutters a shop has, 6 mm and 10 mm, from the top
in one setup. You learn to read Check Machinability's report and turn it into radii and widths.

## Coming from another CAD tool

**Check Machinability** (command search) checks bodies against a setup (the directions the cutter
comes from), the smallest inside radius you allow, and the shop's cutter diameters, and lists
each place that fails: sharp inside corners, radii no cutter in the list can make, gaps narrower
than the smallest cutter, undercuts, thin walls. It changes nothing. **Accessibility Analysis**
(Inspect) shades the faces a cutter coming from one direction can't reach, which is the quick look
before the report.

## Spec

The start file is a housing 80 × 60 × 20 mm with a 40 × 36 mm pocket, `pocket_depth` (12 mm) deep,
and a cable slot `slot_w` (3 mm) wide, 30 mm between its end centres, 8 mm deep. Make it millable
with 6 mm and 10 mm cutters from the top:

- Round the pocket's four vertical inside corners to R4 mm (a 6 mm cutter leaves R3; the extra
  1 mm lets it turn the corner without slowing).
- Widen the cable slot to 6.5 mm, keeping its length and position.

Check Machinability with setup +Z (3-axis), cutters 6 and 10 mm and a smallest inside radius of
3 mm must then report no errors and no warnings.

| Parameter | Value | Drives |
|---|---|---|
| `pocket_depth` | 12 mm | pocket depth |
| `slot_w` | 3 mm | cable slot width: change it |

The check also builds your design at `pocket_depth` = 15 mm.

## Hints

### Concept

A round cutter can't make a sharp inside corner: the corner's radius must be at least the
cutter's. And a slot narrower than the smallest cutter can't be cut at all. Read the report's
`kind` and `measured` for each issue and fix the geometry, not the report's limits.

### Command

**Check Machinability** (command search): machine 3-axis, tools 6 and 10 mm, minimum inside
radius 3 mm. **Fillet** on the four vertical edges inside the pocket. **Change Parameters** for
`slot_w`.

### Show me

[Watch the report before and after](script:hint-report)

## With the Assistant

```prompt
This housing is milled from the top (3-axis) with 6 mm and 10 mm end mills. Run
inspect.machinability with those tools and a 3 mm minimum inside radius, explain each issue, then
fix them: R4 on the pocket's inside corners, and the cable slot widened through slot_w to 6.5 mm.
Run the check again.
```

A good answer fixes the geometry. Watch for an agent that "fixes" the report by adding a 3 mm
cutter to the tool list.

## Format notes

- **Check kind `machinability`** (provisional): `inspect.machinability` with the parameters given
  (read-only, headless); `errors` and `warnings` from its `summary`.
- The corner radius isn't a required parameter: the check grades the radius through the report
  and the volume, however it was typed.
