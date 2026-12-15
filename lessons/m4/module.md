---
id: m4
title: References and timeline skill
level: L2–L3
lessons:
  - construction-geometry
  - reorder-and-folders
  - dependents
  - copy-paste
  - linked-parts
  - fix-fragile-design
---

## What this module teaches

A design that rebuilds correctly after a change depends on what each feature is attached to and
on the order features run in. This module is about those two things: construction planes, axes and
points that follow parameters; moving features in the timeline and grouping them into folders;
seeing what depends on a feature before you delete or change it; copying features and deciding
what the copies follow; keeping linked parts up to date and repairing links whose files moved.
It ends with the module's main exercise: a starter design that breaks when a parameter changes,
which you repair until it passes the change test.

## Coming from another CAD tool

The timeline is a history like the one you know: features run in order, a later feature can use
what an earlier one made, and you can drag features to reorder them. Three things to expect:

- **Picks are resolved once and then followed.** A face or edge you pick is stored by what made
  it, not by a coordinate. When the geometry changes so much that the thing is gone, the feature
  fails with "no longer exists as it was picked; reselect it". Positions typed as numbers are
  not picks: they stay where they are, and a hole whose point leaves its face only warns.
- **Reordering is checked.** Moving a feature is refused when a feature that worked would fail;
  the dependents are listed on the feature's menu (**Feature Dependents**) before you delete or
  move anything.
- **Copies are independent.** Paste makes new features with their own dimensions. Expressions
  come along as expressions, plain numbers as plain numbers. A pattern or mirror stays tied to
  its source; a pasted copy does not.

## Lessons

| Lesson | Level | Graded on |
|---|---|---|
| Construction geometry that follows the part | L2 | shape, centre of mass, change test |
| Put the timeline in order | L2 | shape, folders, change test |
| Remove a feature without breaking the rest | L2 | shape, clean rebuild, change tests |
| Copy a feature and decide what it follows | L2 | shape, centre of mass, change tests |
| Update and repair linked parts (desktop) | L3 | link state, linked bodies |
| Fix the fragile design | L3 | shape, clean rebuild, three change tests |

**MVP of this module:** *Fix the fragile design* (the curriculum's exercise) and *Put the timeline
in order*. The other four can follow.
