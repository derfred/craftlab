---
id: m10
title: Interop
level: L3
lessons:
  - step-finish
  - freecad-finish
  - mesh-to-solid
  - scan-fit
  - inserted-design
  - designs-in-git
---

Designs rarely start in SolidCraft. This module brings in parts from elsewhere and keeps working on
them: a neutral exchange file (STEP, IGES), another tool's native file (FreeCAD, Rhino), a printed
part's mesh, a 3D scan as a point cloud, another SolidCraft design placed as a linked part, and the
design itself kept in a git repository.

## Coming from another CAD tool

Importing works as you know it: a STEP or IGES body arrives as one **Import** feature at the top of
the history, with no sketches or dimensions, and everything after it is yours and fully parametric.
Three things differ. A FreeCAD file's sketches and features are rebuilt as SolidCraft features, so
its dimensions come in as parameters you can rename and drive (when a feature cannot be rebuilt, its
solid comes in as an Import instead, with a warning). A mesh can be converted into an exact solid
with planes and cylinders, not only a faceted one. And an inserted design stays linked to its file:
when the file changes, the link updates.

## Lessons

| Lesson | Topic | MVP |
|---|---|---|
| `m10.step-finish` | STEP import (and IGES, Rhino): finish a dumb solid with parametric features | yes |
| `m10.freecad-finish` | The module's exercise: import a FreeCAD file and finish it | yes |
| `m10.mesh-to-solid` | Meshes: convert an STL to an exact solid and keep working | no |
| `m10.scan-fit` | Scans and point clouds: align a scan, model to it, grade by deviation | no |
| `m10.inserted-design` | Inserted designs: a linked part placed by parameters | no |
| `m10.designs-in-git` | Keeping designs in git: textconv and readable diffs | no |

M10 is not in the suggested MVP (M0–M3, A1–A3). If the module is built early, `step-finish` and
`freecad-finish` are the two to build first: together they cover the exercise the curriculum lists.
`designs-in-git` stays at the basics (textconv, one readable diff); the automation side, regression
checks in CI, is A6's.
