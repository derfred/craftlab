---
id: cap.product-family
title: "Capstone: a product family in git, checked by your own CI"
module: cap
level: L4
minutes: 240
skills: [configuration tables, agent-built designs, command scripts, acceptance checks, CI, designs in git]
requires: [m2.bolt-family, a3.spec-to-part, a5.bridged-and-headless, a6.variant-family]
runs_in: [desktop]
start: blank
variants: [assistant, reviewer]
hand_in:
  kind: git
  accept: [family.sc, "ci/accept*"]
  runs_learner_code: true     # the checker runs ci/accept
---

## Goal

Have an agent build a family of six shelf brackets as one design with a configuration table, keep it
in a git repository, and write the acceptance checks that CI runs on every push. Your checks are
graded too: the checker breaks family members on purpose and expects your CI to notice.

## Coming from another CAD tool

A configuration table holds one row per family member, each row a set of parameter values (and
suppressions). That is familiar. What this capstone adds is the software habit: the requirements
live in a script that builds every row headless and measures it, so a change that breaks the B150
bracket fails CI before anyone opens the design.

## Spec

A shelf bracket: an L of two plates `w` = 20 mm wide and `t` = 5 mm thick, a horizontal arm
`arm_l` long and an upright 60 mm high, both starting at the origin's corner (arm along +X,
upright along +Z). One Ø5 mm wall hole through the upright, 12 mm below its top, on the centre
line; Ø4 mm shelf holes through the arm on the centre line, the first 10 mm from the arm's end.

The family, as rows of one design's configuration table:

| Row | `arm_l` | Shelf holes |
|---|---|---|
| B060 | 60 mm | 2 |
| B080 | 80 mm | 2 |
| B100 | 100 mm | 2 |
| B120 | 120 mm | 3 |
| B150 | 150 mm | 3 |
| B200 | 200 mm | 4 |

Hand in a git repository holding:

- `family.sc`, the design with those six rows (other rows are allowed);
- `ci/accept` (any language; `ci/accept.py` is fine), which takes a design path, builds and
  measures every row with `solidcraft-cli`, exits 0 when every row meets the table and non-zero
  otherwise;
- a CI workflow (GitHub Actions or any other) that runs it on every push;
- at least three commits, the agent's work among them.

Milestones:

| Milestone | Checks |
|---|---|
| 1. The family | six rows, each rebuilding to the table |
| 2. Your checks pass | `ci/accept family.sc` exits 0; a CI file runs it |
| 3. Your checks catch breakage | the checker makes three broken copies of your design; `ci/accept` must fail each |
| 4. Review | the agent's review, below |

The broken copies (milestone 3) are made from *your* design: B150's arm changed to 140 mm, B200's
row deleted, B120 given two shelf holes. The checker doesn't tell you which; good acceptance checks
catch all three without knowing.

## With the Assistant

Most of this capstone is agent work. Start with the design:

```prompt
Use the solidcraft-modeling skill. Build a shelf bracket from parameters arm_l = 100 mm, t = 5 mm,
w = 20 mm, upright_h = 60 mm and arm_holes = 2 (unit ""): an arm arm_l × w × t and an upright t × w ×
upright_h joined at the origin corner, a Ø5 wall hole through the upright 12 mm below its top on the
centre line, and Ø4 shelf holes through the arm on the centre line, the first 10 mm from the arm's
end, arm_holes of them spaced evenly over arm_l − 30 mm. Then make a configuration table on arm_l
and arm_holes with rows B060, B080, B100, B120, B150 and B200 as in this table: [paste the table].
Activate each row and measure it. Save as family.sc.
```

Then the checks, in a terminal agent in the repository:

```prompt
Write ci/accept.py: given a design path, for each row of the family table (in the script), activate
it with solidcraft-cli eval and a one-step script {"commands":[{"command":"config.activate",...}]},
and check one body, the arm length and upright height from the bounding box, the number of
cylindrical faces (holes + 1), and the volume against a formula you derive. Exit 1 if any row fails.
Add a GitHub Actions workflow that runs it on push. Commit.
```

What to look for: a check that only asks "does each row rebuild?" passes your design and misses two
of the three broken copies. Ask the agent what each check would catch, then try a broken copy
yourself.

## Agent as reviewer

```prompt
Review family.sc without changing it. Activate each row on a copy (inspect.parameter_variants or
headless eval) and write review_max_volume = the largest member's volume in mm³ (unit ""), and
review_rows = the number of rows. Select nothing.
```

## Format notes

- Hand-in is a repository (`hand_in: {kind: git}` in the front matter, as in
  `m10.designs-in-git`).
- **Mutation testing** (`catches_mutants` inside an `artifact` item, whose keys are still loose): the checker applies each script in
  `mutants/` to a copy of the learner's `family.sc` (`solidcraft-cli run mutants/x.json --in
  family.sc --save mut.sc`) and runs the learner's `ci/accept` on it; a pass is a non-zero exit.
  This grades the learner's checks without the checker judging their code. The mutants are
  written against the spec's row names, which the spec fixes for this reason.
- Running learner code: `ci/accept` is the learner's own program, so the checker runs it sandboxed
  (no network, a time limit, only `solidcraft-cli` and an interpreter): `runs_learner_code:
  true` in `hand_in`.
- `handin-reference/` is the reference hand-in without `family.sc`, which is built from
  `reference.json`. `wrong/weak-accept/` replaces only `ci/accept.py`; `wrong/five-rows.json`
  replaces only the design. Fixtures say this with `as: family.sc` and `with_artifact:
  handin-reference/`; the overlay of `wrong/weak-accept/` on that pair has no fixture key, so it
  is a `note`.
- "Built mostly by an agent" can't be checked; it's a `self_check` item. The CI file is checked
  for existence and for naming `ci/accept`; it isn't run (the workflow installs the PyPI package
  `solidcraft`, whose command is `solidcraft`, hence `SOLIDCRAFT_CLI=solidcraft`; not verified).
- Overlaps A6 (`a6.variant-family`, another group): A6 teaches CI; this capstone grades it.
