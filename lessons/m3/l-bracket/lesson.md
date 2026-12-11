---
id: m3.l-bracket
title: An L-bracket with a gusset
module: m3
level: L2
minutes: 35
skills: [extrude from a profile sketch, concentric bend fillets, rib, hole positions as expressions, mirror, chamfer]
requires: [m2.parametric-plate]
runs_in: [web, desktop]
start: blank
variants: [by-hand, reviewer]
---

## Goal

Model a bent-plate angle bracket with a stiffening gusset and four mounting holes, driven by eight
named parameters. It practises the everyday solid features, and holes that stay where the spec
puts them when the bracket gets wider.

## Coming from another CAD tool

Draw the L as one closed profile and extrude it, as you would elsewhere. Two things to know here:
the **Rib** feature takes an *open* line and grows it to the faces around it (a **Web** does the
same for a lattice of open lines), and **Mirror** copies features, not just bodies, so the
mirrored holes follow their originals when you edit them.

## Spec

The drawing is described here; a `spec.svg` is still to be drawn (see Format notes).

- **Side view (looking along X):** an L. The base runs 50 mm along +Y, the upright 40 mm up +Z,
  both 5 mm thick, outside corner at the origin. Inside bend radius 5 mm; outside bend radius
  10 mm, concentric with it.
- **Width:** 60 mm along X, centred on the origin (x = −30 … +30).
- **Gusset:** one 5 mm thick triangular rib in the middle (x = 0), its sloping edge running from
  25 mm up the inside of the upright to 25 mm along the inside of the base, both measured from
  the inside corner.
- **Holes:** four Ø6.6 mm through holes (M6 clearance), at x = ±18 mm (12 mm in from each
  side). In the base at y = 38 mm (12 mm from its free end); in the upright at z = 28 mm
  (12 mm below its top).
- **Corners:** the two free corners of the base chamfered 8 mm × 8 mm.
- **Material:** aluminium.

| Parameter | Value | Drives |
|---|---|---|
| `width` | 60 mm | the bracket's width; the holes stay 12 mm from the sides |
| `base` | 50 mm | the base's length |
| `height` | 40 mm | the upright's height |
| `thickness` | 5 mm | the plate and the gusset; the outside bend radius is `bend_r + thickness` |
| `bend_r` | 5 mm | the inside bend radius |
| `hole_d` | 6.6 mm | all four holes |
| `inset` | 12 mm | the holes' distance from the sides, the base's end and the upright's top |
| `rib` | 25 mm | the gusset's two legs |

The check also rebuilds a copy with `width` = 80 mm and with `thickness` = 6 mm.

## Hints

### Concept

One profile sketch on the side plane (YZ), extruded symmetrically by `width`, gives the plate.
Round the inside of the bend first, then the outside with `bend_r + thickness`, so the bend has
one even thickness. The gusset is a single sloping line in the same side plane, turned into a
Rib. Make one base hole and one upright hole with expressions for their positions, then mirror
both about the YZ plane.

### Command

Sketch, Extrude (Symmetric), Fillet twice, Sketch + Rib, Hole twice, Mirror (Object Type:
Features), Chamfer, Physical Material.

### Show me

[Watch the profile and the bend](script:hint-profile) ·
[Watch the gusset as a Rib](script:hint-rib) ·
[Watch the holes placed with expressions and mirrored](script:hint-holes)

## Agent as reviewer

Here you are the one who made the mistakes. Open the start file: a bracket that looks right but
has its four holes typed as numbers and made one by one. Ask the Assistant to audit it:

```prompt
Audit this bracket against its parameters. Change width to 80 mm in a check, not in the design,
and tell me which features don't follow. Fix what you find so every hole is driven by width,
base, height and inset, and keep the four holes as one original pair plus a mirror.
```

The check grades the result: the change test on `width` must pass. If the agent reports the
problem but types new numbers, the check fails again; tell it so.

## Stretch

Add a second and third gusset at x = ±(`width`/2 − 6 mm), each made by mirroring or patterning
the first so they follow `width`.

## Format notes

- **No spec.svg yet.** A two-view drawing (side, top) is needed; M9 will make a real drawing of
  this part, which could become the spec image.
- **New check kinds:** `holes` (from `inspect.holes`: count, diameter, through, centres) and
  `mass` with `material`. The hole positions are what the `width` change test is really about:
  the volume is the same whether or not the holes follow.
- **Reviewer variant starts from a wrong fixture.** The format has one `start` per lesson. Used a
  provisional `variants.reviewer.start: wrong/holes-typed.json` in check.yaml and the same file
  as the start of the reviewer section. Proposal: `start` may be a map per variant.
- **Shared part.** A3 (`a3.spec-to-part`) and M9 reuse this spec and its parameter names. There
  is no way to say "this spec is shared"; proposal: `spec_of: m3.l-bracket` in their front matter
  so a change here shows up as a lint warning there.
