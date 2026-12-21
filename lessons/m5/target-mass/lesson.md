---
id: m5.target-mass
title: Hit a target mass in aluminium
module: m5
level: L2
minutes: 20
skills: [Physical Material, mass properties, Parameter Sweep, solving for a parameter]
requires: [m2.parametric-plate]
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant]
---

## Goal

Make a mounting plate weigh 100 g in aluminium by changing only the depth of its lightening
pocket. You learn to assign a material, read mass properties, and find a parameter value that
meets a target, by sweep or by arithmetic.

## Coming from another CAD tool

Mass comes from the body's material. A new body is in *Default* (1.29 g/cm³), so read no mass
before **Physical Material** (Manage) has set the real one. **Properties** (Inspect, Measure) with
the body selected gives its material, density, volume, mass and centre of mass. **Parameter Sweep** (Inspect) rebuilds a copy
at a range of values and reports what fails at each; it doesn't report mass per value, so you
still read the mass after changing the parameter.

## Spec

The start file is a plate 100 × 60 × 8 mm with four 4 mm corner holes and a rectangular pocket in
its top, leaving a 10 mm rim. Make the part **100 g ± 0.5 g in Aluminum** (2.7 g/cm³).

- Assign the material *Aluminum* to the body `Mount`.
- Change only `pocket_depth`. `length`, `width`, `thickness` and `rim` keep their values.

| Parameter | Value | Change it? |
|---|---|---|
| `length` | 100 mm | no |
| `width` | 60 mm | no |
| `thickness` | 8 mm | no |
| `rim` | 10 mm | no |
| `pocket_depth` | 2 mm | yes: find the value |

## Hints

### Concept

Mass is density × volume, and the pocket removes `80 × 40 × pocket_depth` mm³. Work out the
volume you need (100 g ÷ 2.7 g/cm³), subtract it from the volume with no pocket, and divide by the
pocket's area. Or try values and read the mass each time: two tries bracket it, a third lands it.

### Command

**Physical Material** (Manage): pick the body, choose Aluminum. **Properties** (Inspect) with the
body selected for the mass. **Change Parameters** for `pocket_depth`.

### Show me

[Watch the material being assigned and the mass read](script:hint-material)

## With the Assistant

```prompt
Make this part 100 g in aluminium (Aluminum, 2.7 g/cm³), within 0.5 g, by changing only
pocket_depth. Assign the material, compute the depth from the volume, set it, and show me the
measured mass.
```

Check that it assigned the material before reading the mass (agents often compute with the default
density shown in the measurement), and that the other four parameters are unchanged.

## Stretch

Make the mass a rule: add `target_mass` (100) and `density` (2.7) as unitless parameters and give
`pocket_depth` an expression, so the part stays at 100 g when `length` changes to 120 mm. The
expression has the same parts as the arithmetic in the Concept hint.

## Format notes

- **Check kinds `material` and `mass`** (provisional): from eval's per-body `material` and
  `mass_g`.
- **`parameters.values`** (provisional extension of `parameters`): parameters that must keep their
  start values, so the target can't be met by changing something else.
- **Stretch with a derived expression** was verified: with
  `pocket_depth = (length*width*thickness - 4*pi*(2 mm)^2*thickness - target_mass/density*1000 mm^3)
  / ((length - 2*rim)*(width - 2*rim))` the mass is 100.0000 g at `length` 100 and 140 mm.
