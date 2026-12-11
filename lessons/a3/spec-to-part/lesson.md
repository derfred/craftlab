---
id: a3.spec-to-part
title: The agent builds the bracket, and it has to survive the change test
module: a3
level: L2
minutes: 45
skills: [giving an agent a dimensioned spec, Custom instructions, Plan mode, reading a failed change test]
requires: [a3.custom-instructions, m3.l-bracket]
spec_from: m3.l-bracket
runs_in: [desktop]
start: blank
variants: [assistant]
---

## Goal

Get the Assistant to build the L-bracket from its spec so that it passes the change test. Your
first attempt will probably fail. Finding out why, and fixing the instructions rather than the
model, is the lesson.

## Coming from another CAD tool

There is no equivalent in a traditional tool, but the failure is familiar: a model that looks
right and breaks when a dimension changes, because it was built from numbers instead of
relations. Agents do this by default. They are asked for a shape, and a shape is what they
build. The fix is the one you would give a new colleague: say up front how the design must
behave, and review the plan before the work starts.

## Spec

The bracket of m3.l-bracket (`spec_from` renders that lesson's Spec here: the side view, the
parameter table and the hole positions). In short: an L of `thickness` plate, base `base` along
+Y, upright `height` up +Z, outside corner on the origin, `width` along X centred on X = 0;
concentric bend fillets `bend_r` and `bend_r + thickness`; a `rib` × `rib` gusset at X = 0; four
Ø`hole_d` holes at X = ±(`width`/2 − `inset`), Y = `base` − `inset` in the base and
Z = `height` − `inset` in the upright; the base's free corners chamfered 8 mm; aluminium.

| Parameter | Value |
|---|---|
| `width` | 60 mm |
| `base` | 50 mm |
| `height` | 40 mm |
| `thickness` | 5 mm |
| `bend_r` | 5 mm |
| `hole_d` | 6.6 mm |
| `inset` | 12 mm |
| `rib` | 25 mm |

The check is m3.l-bracket's (shape, holes, mass, parameters, and the change tests `width` → 80 mm
and `thickness` → 6 mm), plus two of its own: a comparison with the reference, and `height`
→ 60 mm, where the upright's holes must stay `inset` below the top.

## Steps

1. **First attempt, as most people write it.** In a new chat, with Custom instructions empty,
   send the prompt below. Run the check and note which items fail.
2. **Read the failure.** Open the History and the Parameters. Are there parameters at all? Is
   a hole's position a number or an expression? The check's message names the change test
   that failed and where the shapes differ.
3. **Fix the instructions, not the model.** Put your Custom instructions from
   a3.custom-instructions back (or write them now). Start a **New chat** so they apply.
4. **Plan first.** Switch the agent to **Plan** in the panel's header and send the same prompt.
   Nothing in the design changes while it plans. Read the plan: does it list the eight
   parameters, and does every position in it say which parameters it follows? If not, ask for
   a better plan before you approve.
5. Approve, let it build, run the check.

```prompt
Build this aluminium L-bracket. Side profile on the YZ plane: an L of thickness plate, outside
corner at the origin, base base long along +Y, upright height tall along +Z; extruded width
along X, centred on X = 0. Inside bend fillet bend_r, outside bend fillet bend_r + thickness.
A gusset (rib) thickness thick at X = 0, from rib up the inside of the upright to rib along the
inside of the base. Four hole_d through holes at X = ±(width/2 − inset): in the base at
Y = base − inset, in the upright at Z = height − inset. Chamfer the base's two free corners
8 mm. width = 60 mm, base = 50 mm, height = 40 mm, thickness = 5 mm, bend_r = 5 mm,
hole_d = 6.6 mm, inset = 12 mm, rib = 25 mm.
```

## Hints

### Concept

The prompt names the parameters, but nothing in it says the design must follow them. An agent
that computes X = 18 and types it has done what it was asked. Tell it, once and for every chat,
that positions are expressions of parameters.

### Command

Preferences › Assistant › Custom instructions. The Plan choice in the Assistant panel's header.

### Show me

[Watch the plan being reviewed before approval](script:hint-plan)

## With the Assistant

The whole lesson is the Assistant variant. What to look for in its result:

- Eight user parameters with the spec's names, each used (Parameters › Used by).
- Hole positions as expressions of `width`, `inset`, `base` and `height`, and a mirror (or a
  pattern with an expression spacing), not four holes typed at ±18.
- The outside bend rounded with `bend_r + thickness`, so the wall stays even when `thickness`
  changes.

## Stretch

Ask the agent for m3.l-bracket's stretch: two more gussets at X = ±(`width`/2 − 6 mm) that follow
`width`. The volumes then change, so only `params` and the hole checks still apply.

## Format notes

- **Spec and checks from M3.** `spec_from: m3.l-bracket` renders M3's Spec; this page repeats
  only a summary and the parameter table, since the prompt needs them. check.yaml uses
  `checks_from: {lesson: m3.l-bracket, only: […]}` for the nine identical items and keeps two A3
  items locally. M3's own fixtures (e.g. `wrong/holes-typed.json`) are tested in M3. reference.json is a copy of M3's (a `reference_from` key would remove the
  copy; the nightly run should assert they are identical).
- **Why `taller` is local.** M3 changes `width` and `thickness` only. An agent that types the
  upright holes' Z as 28 passes all of M3's checks (`wrong/upright-hole-pinned.json`, verified);
  the `height` change test catches it. M3 now has its own `taller` (by hole centres); this one
  compares the whole shape with the reference, so it stays local and M3's is left out of `only`.
- `variants: [assistant]` only, with the task in `## Steps`. The format assumes a by-hand body
  with an optional Assistant section; in the agent track the Assistant task is the lesson.
  Proposal: `mode: agent` in front matter, which makes `## Steps` and the prompt the main body
  and drops the requirement for `## With the Assistant`.
- Steps 1–2 (a first attempt that should fail) are not graded. A progress record that keeps
  each check run would let the page show "first attempt: failed wider, taller; second: passed",
  which is the point of the lesson. Proposal: `history: true` on the check, so every run is kept
  rather than only the latest.
- The script's Assistant scenes depend on an agent being configured on the recording machine;
  `deterministic: false` per the vocabulary.
