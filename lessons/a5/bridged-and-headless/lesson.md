---
id: a5.bridged-and-headless
title: One task, bridged and headless
module: a5
level: L3
minutes: 35
skills: [bridged MCP session, headless MCP session, command scripts from an agent, lean replies]
requires: [a5.connect-agent, a3.spec-to-part]
runs_in: [desktop]
start: blank
variants: [assistant]
hand_in:
  kind: file
  accept: [pillow-block.json]
  runs_learner_code: true     # the checker runs the script
---

## Goal

Have a terminal agent build a pillow block in the SolidCraft window you are watching, then have it
build the same part headless, with no window, as a command script anyone can re-run. Both results
must pass the same checks, change tests included, and be the same part.

## Coming from another CAD tool

Bridged, the agent works in your open design: you see each step, can stop it, and can select
things for it. Headless, it works in a design session of its own: nothing to watch, nothing it can
break, and the result is a file. The headless habit that matters is ending with a **command
script** (`{"commands": [...]}`) that `solidcraft-cli run` rebuilds, because a script is what goes
into a repository, a CI job or a bug report.

## Spec

A pillow block, centred on the origin in X and Y, standing on Z = 0:

- a base `length` × `width` × `base_t`;
- a boss of Ø`boss_d` running the full `width` along Y, its axis at height `axis_h`, joined to the
  base;
- a through bore of Ø`bore_d` on the same axis;
- two Ø6.6 mm bolt holes through the base at x = ±`bolt_pitch` / 2, y = 0.

| Parameter | Value |
|---|---|
| `length` | 60 mm |
| `width` | 30 mm |
| `base_t` | 10 mm |
| `axis_h` | 20 mm |
| `boss_d` | 28 mm |
| `bore_d` | 16 mm |
| `bolt_pitch` | 46 mm |

**Part 1, bridged.** With the app open on a new design, the agent builds the part into it. Save it
as `pillow-block.sc`.

**Part 2, headless.** Start the agent again with the server forced headless (`solidcraft-cli mcp
--headless`, or the agent's own shell running `solidcraft-cli run`). It builds the same part and
writes the command script that rebuilds it to `pillow-block.json`. Hand in that file.

The check grades the open design, then runs `pillow-block.json` on its own machine, headless, and
grades that result the same way, change tests included. The two parts must match: no point of
one more than 0.01 mm from the other.

(Spec drawing not drawn yet: front view with the boss, bore and `axis_h`; top view with the bolt
holes at `bolt_pitch`.)

## With the Assistant

Part 1, in a terminal agent connected to the running app:

```prompt
Read the solidcraft-modeling skill. In the design open in the app, build a pillow block from these
named parameters: length 60, width 30, base_t 10, axis_h 20, boss_d 28, bore_d 16, bolt_pitch 46
(all mm). Base length × width × base_t centred on the origin on Z = 0; a Ø boss_d boss along Y,
the full width, axis at height axis_h, joined; a through bore Ø bore_d on that axis; two Ø6.6 bolt
holes through the base at x = ±bolt_pitch/2, y = 0, as one hole and a mirror. Every size and
position must come from a parameter. Measure after each stage, with summary measures only. Then
check that setting axis_h to 22 mm still rebuilds.
```

Part 2, a new session with `solidcraft-cli mcp --headless`:

```prompt
Headless this time. Build the same pillow block as a command script, pillow-block.json, that
`solidcraft-cli run pillow-block.json` rebuilds from nothing. Run it, check its volume against
your own number, and run it again with --param length=80mm on the saved design to show the change
test works.
```

What to look for: in Part 1, ask for summary measures (`measure {"summary": true}`) and
`"verbose": false` on batches; the agent then reads a fraction of the output. In Part 2, the trap
is a script that writes picks as coordinates (a fillet at `[30, 15, 5]`): `--param` replays every
step, so the pick misses its edge at another size. This part has no picks for that reason.

## Agent as reviewer

Not graded here. Try it: give the headless agent your bridged `pillow-block.sc` with
`solidcraft-cli mcp --headless --in pillow-block.sc` and ask which positions are numbers.

## Hand in

`pillow-block.json`, the command script from Part 2. Keep `pillow-block.sc` open in the app for
Part 1.

## Format notes

- Two sources in one check: the open design (the bridged result, through the host; the default)
  and `on: {artifact: pillow-block.json, build: run}` (the checker runs the handed-in script
  headless and saves it, then grades the saved design, change tests included). The check set is
  named once and applied to both. `on` is quoted in check.yaml: bare, YAML 1.1 reads it as `true`.
- `same-part` is `compare: {with: artifact:pillow-block.json}`: the checker inserts one result
  into a copy of the other (`component.insert_design` with `document`) and runs
  `inspect.compare`, which reports `identical` within 0.01 mm. The draft's looser volume, bbox
  and face-type comparison is dropped.
- `wrong/headless-differs.json` is graded as the hand-in with reference.json as the open design;
  the fixture names it with `with_open_design` (the opposite of `with_artifact`).
- Why a script and not a headless `.sc`: a `.sc` saved by the bridged app and one saved headless
  can't be told apart, so a handed-in `.sc` doesn't prove the second run happened. A script that
  rebuilds on the checker does, and it is the useful habit.
- "Lean replies" is taught but not graded: reply sizes aren't visible to the checker.
- `variants: [assistant]` only: the lesson is the agent workflow; there's no by-hand version.
