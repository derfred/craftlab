---
id: a4
title: Agent as reviewer
level: L3
after: m5
lessons:
  - planted-defects
  - parameter-ranges
---

## What this module teaches

Using the Assistant to audit a design rather than build one: under-constrained sketches, fragile
references, interference, parameters that break the design inside their own stated range. This
is the job of SolidCraft's `solidcraft-checking` skill. The agent's answer is not graded as prose.
It records its findings in the design in a fixed form, the **review convention** below, which a
checker can read. Later lessons (A9, the capstones' agent review, and the *Agent as reviewer*
variant of modelling lessons) use the same convention.

## The review convention (v1)

A review leaves the design's geometry, parameters and timeline exactly as they were and adds two
things per finding:

1. **A named selection** called `finding <n>: <kind>`, holding the defective things:
   - `<n>` is 1, 2, 3, … in the order the reviewer found them;
   - `<kind>` is one of: `under-constrained-sketch`, `fragile-reference`, `not-parametric`,
     `broken-feature`, `interference`, `clearance`, `parameter-range`, `machinability`, `draft`,
     `thin-wall`, `other`;
   - its items are 1 to 4 timeline features (a sketch is a feature), bodies, components, faces or
     edges: the place to fix, not every place affected.
2. **A note** (Inspect › Add Note) whose text starts with `finding <n>:`: one line on what is
   wrong and how it shows, one line on the fix. Anchor it at the place, so it is seen in the view.

The checker reads only `named_selection.list`, `note.list`, `document.inspect` and
`inspect.measure`, all read-only. A planted defect counts as found when a finding has one of the
kinds the lesson accepts for it and at least one of its items is one of the defect's key items.
Each finding counts for at most one planted defect (the checker pairs them so that as many
defects as possible are found).
Findings that match no planted defect are allowed up to a limit the lesson sets, so a careful
reviewer is not punished for one doubtful extra, but a list of everything is.

Two clarifications for lessons that use the convention outside a pure review:

- A lesson may ask the reviewer to repair the design as well (A8's fix-the-linkage). The findings
  are recorded first and kept; "unchanged" then holds only where the lesson checks it, and the
  repair is graded by the lesson's other checks.
- A joint can't be held in a named selection (it isn't a selectable item). A finding about a
  joint holds the components (occurrences) it joins, and its note names the joint.

## Coming from another CAD tool

Design-review tools elsewhere keep comments in a separate review file or a cloud service.
SolidCraft has that too (Review mode's markups, kept in a set beside the design). For graded work
this course uses named selections and notes instead, because they live inside the design file
that is handed in, and both have fixed, listable fields.

## Lessons

| Lesson | Level | Graded on |
|---|---|---|
| Three planted defects | L3 | findings in the review convention; design unchanged |
| Ranges the design really takes | L3 | stated parameter ranges, swept |

**MVP of this module:** *Three planted defects* (the curriculum's exercise).
