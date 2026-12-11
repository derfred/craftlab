---
id: m4.reorder-and-folders
title: Put the timeline in order
module: m4
level: L2
minutes: 20
skills: [reordering features, why order changes the shape, feature folders]
requires: [m3.bottle]
runs_in: [web, desktop]
start: start.json
variants: [by-hand, assistant]
---

## Goal

Fix a tray whose features ran in the wrong order, by moving them in the timeline instead of
rebuilding them, then group the timeline into folders. You learn which orders matter (round
before shell, join before cut) and how to read a design's history at a glance.

## Coming from another CAD tool

Drag a feature along the timeline to move it; the drop is refused, with the reason, when a
feature that worked would fail there. **New Feature Folder** on a feature's menu groups features
that sit next to each other in the history; a folder closes to one tile. Folders change nothing in
the shape. The browser's groups are a different thing: they only change how bodies are listed.

## Spec

The start file is an open tray 80 × 50 × 30 mm with 2 mm walls, rounded vertical corners
(`corner_r` = 6 mm) and a screw boss in the middle of the floor. Two things are wrong, both from
the order of the features:

- The corners were rounded **after** the shell, so only the outside is round; inside, the
  corners are sharp and the wall there is thicker than 2 mm. The spec wants a 2 mm wall all
  round: inside radius `corner_r − wall`.
- The screw hole was cut **before** the boss was added, so the boss fills it. The spec wants a
  3 mm hole through the boss and the floor.

Then tidy the timeline into two folders:

| Folder | Holds |
|---|---|
| `Tray` | Block, Corners, Shell |
| `Mounting` | Boss, ScrewHole |

| Parameter | Value | Drives |
|---|---|---|
| `length`, `width`, `height` | 80, 50, 30 mm | the tray's outside |
| `wall` | 2 mm | wall and floor thickness |
| `corner_r` | 6 mm | outside corner radius |

The check also changes `corner_r` to 10 mm: with the round before the shell that rebuilds; with
the shell first it can't (the round would break through the wall).

Fix it by moving features. Deleting and rebuilding them would pass the shape checks, but it isn't
the skill this lesson is about.

## Hints

### Concept

A shell offsets every face it keeps, so it copies whatever rounds already exist to the inside.
A join adds material wherever its tool is, holes included, so a cut that must stay open comes
after every join it passes through.

### Command

Drag **Corners** in the timeline to just after **Block**. Drag **Boss** to before **ScrewHole**.
Select Block, Corners and Shell, right-click, **New Feature Folder**, and name it. The same for
Boss and ScrewHole.

### Show me

[Watch the round move before the shell](script:hint-reorder) ·
[Watch a folder being made](script:hint-folder)

## With the Assistant

```prompt
In this tray the outside corner rounds come after the shell and the screw hole comes before the
boss. Fix both by reordering the existing features (timeline.reorder), not by rebuilding them.
Then put Block, Corners and Shell in a folder named Tray, and Boss and ScrewHole in a folder named
Mounting. Show me the timeline afterwards.
```

Look at whether it reordered or deleted and re-made the features: the timeline's feature ids
tell you (re-made features get new, higher ids).

## Format notes

- **Check kind `timeline`** (provisional): reads `document.inspect` (`timeline` and
  `timeline_folders`). `folders` maps a folder name to the features it must hold, by name, with
  the start file's ids as a fallback when the learner renamed a feature. The order itself is only
  advice: the volume already shows whether it is right.
- **`advice.when: {feature_ids_above: 5}`** (provisional): features re-made rather than moved get
  ids above the start file's highest id.
