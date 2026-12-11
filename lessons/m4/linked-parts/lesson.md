---
id: m4.linked-parts
title: Update and repair linked parts
module: m4
level: L3
minutes: 15
skills: [linked components, Update Links, Relink Source, reading a link's state]
requires: [m4.dependents]
runs_in: [desktop]
start: folder:start
variants: [by-hand, assistant]
---

## Goal

Bring a mount design up to date with a bracket that changed after the mount was saved, and repair
the link to a clip whose file was moved. You learn to read a link's state and fix each kind of
stale or broken link.

## Coming from another CAD tool

A design inserted with **Insert Design** is a linked component: the mount keeps a copy of the
part's bodies and the path to its file. When that file changes, nothing moves until you run
**Update Links**. When the file is gone, the component keeps the last bodies it read; **Relink Source** points it at the
file's new place, keeping its position and joints. Paths are stored relative to the design.

## Spec

The start is a folder with three designs: `mount.sc` (open it), `bracket.sc` and `parts/clip.sc`.

- `mount.sc` links the bracket and the clip. It was saved when the bracket was 60 mm long.
- `bracket.sc` has since been changed to 90 mm.
- The clip used to be `clip.sc` next to the mount; someone moved it to `parts/clip.sc`.

Make the mount show the current bracket (90 × 20 × 5 mm) and link the clip at its new place.
Save `mount.sc`.

| Component | Body | Volume after the fix |
|---|---|---|
| Bracket | Bracket | 9,000 mm³ |
| Clip | Clip | 1,600 mm³ |
| (the mount's own) | Base | 48,000 mm³ |

## Hints

### Concept

There are two different problems: a link that is stale (the file changed) and a link that is
broken (the file isn't there). Updating reads the file again; relinking changes which file.

### Command

**Update Links** (on the Bracket component's menu, or for all links at once). **Relink Source**
on the Clip component's menu, then choose `parts/clip.sc`.

### Show me

[Watch both links being fixed](script:hint-links)

## With the Assistant

```prompt
List this design's links (component.links) and tell me which are out of date and which are
missing. Update the out-of-date ones, and relink the clip to parts/clip.sc. List the links again
afterwards.
```

Look for `changed: false` and `found: true` on every link in its last listing.

## Format notes

- **Multi-file start**: `start: folder:start` (settled in v1: a folder with a `build.yaml`). The start is a folder built from
  several command scripts in order, with a file move at the end, because a broken link needs a
  file that is not where the design expects it. The build steps are `{build, save}` and
  `{move, to}`; `open` names the design "open the start file" opens. Desktop only: the web app has
  no folder to put linked files in.
- **reference.json and wrong/*.json run on the start** (`solidcraft-cli run reference.json --in
  mount.sc`, in the built folder), not from a blank design: a link repair can't be written as a
  build from nothing. Proposal: a lesson-level key `fixtures_run: on_start` (or the same rule for
  every lesson with a start: fixtures apply to the start unless they begin with their own
  `parameters.add`).
- **Check kind `links`** (provisional): reads `component.links` (read-only); `all_found` and
  `none_changed`.
- **Check kind `body_volumes`** (provisional): the volume of named bodies, for designs with several.
- **Script vocabulary**: Relink Source opens the system's file dialog, which the recorder can't
  click. Provisional action `file_dialog: {pick: parts/clip.sc}`, filled in by the recorder through
  whatever the platform's dialog automation offers; a scripted path field in SolidCraft's own
  dialog would be better.
- **Unverified UI**: where the link state shows in the browser (a mark on the component row?) was
  not checked against the app; the demo's first step only hovers the rows.
- **Saving** is part of the task (the checker grades the saved `mount.sc`). Nothing to check that
  the save happened beyond the graded state itself.
