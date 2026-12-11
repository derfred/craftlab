---
id: m10.mesh-to-solid
title: From a printed part's mesh to an editable solid
module: m10
level: L3
minutes: 20
skills: [mesh import, Convert Mesh, mesh versus exact bodies, adding features to a converted body]
requires: [m10.step-finish]
runs_in: [web, desktop]
start: file:angle.stl
variants: [by-hand, assistant]
---

## Goal

Bring in an STL of a printed angle bracket, convert it into an exact solid with real planes and a
real cylinder, and add a mounting hole that follows two parameters. The lesson is the difference
between a mesh you can only look at and a body you can model on.

## Coming from another CAD tool

A mesh body (STL, 3MF, OBJ) renders, measures and exports, but solid features need exact
geometry: you can't put a hole in triangles. Convert Mesh rebuilds a closed mesh as a solid. For a
part that is a straight extrusion, like this one, it recovers exact planes and cylinders, not 7000
flat facets, so the result measures like the original model. Other closed meshes become a faceted
solid, which features accept but which stays faceted.

## Spec

`angle.stl` is a printed L-shaped bracket, 50 × 30 mm in outline and 20 mm deep, with a Ø6 mm hole
in its upright. Its flange is 8 mm thick, along X on the XZ plane.

1. Insert the mesh (Insert Mesh, units mm) and convert it with Convert Mesh.
2. Add `hole_d` (5 mm) and `hole_x` (31 mm), and a through hole of `hole_d` down through the
   flange's top face, at x = `hole_x`, halfway across the 20 mm depth (z = 10 mm).

| Parameter | Value | Drives |
|---|---|---|
| `hole_d` | 5 mm | the new hole's diameter |
| `hole_x` | 31 mm | its distance from the bracket's back face (x = 0) |

The check wants no mesh faces left (every face exact) and changes `hole_x` to 40 mm and `hole_d`
to 6 mm on a copy.

(Spec drawing not drawn yet: the L profile with the upright hole, and a top view of the flange
with the new hole dimensioned from x = 0.)

## Hints

### Concept

Convert first, then model: a mesh body takes no features. Convert Mesh works in the component the
mesh came into, so activate that component before you convert.

### Command

Insert Mesh (Insert tab), activate the `angle` component in the Browser, Convert Mesh (with the
mesh body selected), then Hole on the flange's top face.

### Show me

[Watch the mesh being converted](script:hint-convert)

## With the Assistant

```prompt
Insert angle.stl as a mesh and convert it into a solid with Convert Mesh. Then add the parameters
hole_d = 5 mm and hole_x = 31 mm and drill a through hole of hole_d down through the flange's top
face (y = 8) at x = hole_x, z = 10. Measure before and after converting and tell me the face counts.
```

What to look for: the agent should report thousands of mesh faces before and 9 exact faces after.
If it adds the hole by cutting a cylinder through the mesh instead, the cut fails or the check's
"no mesh faces" item does.

## Stretch

Insert the same STL again with Insert Mesh and compare the converted body against it with Compare
Bodies: how far apart are they at most?

## Format notes

- `start: file:angle.stl` (provisional, as in `m10.step-finish`). `fixtures/angle-source.json` made
  `angle.stl` (`solidcraft-cli run fixtures/angle-source.json --out angle.stl`, 0.59.0, standard
  quality). The mesh body is named after the file (`angle`); `file.insert_mesh`'s `name` names the
  component only.
- `body.rename` on the converted body reported success but the saved design rebuilt it as `angle`
  again (0.59.0), so the spec keeps the file's name rather than asking for a rename.
- The checks use `face_types` with `mesh: 0` to say "no mesh faces"; eval reports a mesh body's
  faces as `{"mesh": N}`.
- Check kind `cylinders` (provisional, see `m10.step-finish`): `at` lists points on the axis; the
  coordinate along the axis is ignored.
