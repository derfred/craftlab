---
id: m7
title: Specialised parts
level: L3
lessons:
  - sheet-chassis
  - sheet-cover
  - plastic-case
  - finger-joint-box
  - welded-frame
  - drive-shaft
---

Parts made for a particular process. Sheet metal comes first: flanges, hems, path flanges, beads,
perforations and hardware, checked by the flat pattern and its DXF. Then moulded plastic, with
rules, bosses, lip and groove, and snap fits, checked by whether the two parts fit. Then flat
parts for a laser cutter, joined with finger joints, and welded tube frames. Last come the
standard drive elements: a shaft spline and a timing pulley. Each lesson ends with something
that can be made: a DXF, a case that shuts, or a frame whose welds survive a change.

## Coming from another CAD tool

The features will be familiar. Three habits are worth learning here. First, read the numbers the
process cares about rather than the picture. The flat pattern gives the flat size and each bend's
allowance and direction. Interference gives the overlap in mm³. Weld Status says whether each weld
is built. Second, rules live apart from features. A sheet rule (thickness, K-factor, radius) or a
plastic rule (wall, draft) is set once and assigned, and the features read it. A wrong K-factor
leaves the folded part unchanged and shows only in the flat. Third, decide what each parameter
moves. Welds, and picks generally, follow the faces they were picked on only as long as those
faces stay where they were. So a cross member placed from one side survives a change of length
where one placed at the middle does not.

## Lessons

| Lesson | Covers | MVP |
|---|---|---|
| sheet-chassis | sheet rule, base and edge flange, perforate, hardware, flat pattern, DXF hand-in (exercise) | yes |
| sheet-cover | hem, path flange, bead, bend table, flat size by hand | no |
| plastic-case | plastic rule, shell, lip and groove, bosses, snap fits, interference (exercise) | yes |
| finger-joint-box | plates as bodies, finger joint, convert to sheet, one DXF per plate (exercise) | yes |
| welded-frame | frame member, mitre corners, steel mass, fillet welds, weld status | no |
| drive-shaft | stepped shaft, involute shaft spline, library pulley placed by a parameter | no |

Tab and slot and dogbone appear only as stretch tasks or notes. Dogbone suits router-cut parts,
not laser-cut ones. Gears, jog and gussets are stretch tasks too.
