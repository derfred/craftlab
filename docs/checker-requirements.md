# Checker requirements

What the checker must do so that every lesson in `lessons/` can be graded, derived from the 83
drafted lessons rather than designed up front. It covers the check kinds, how each reaches the
design, the guarantees a check must give the learner, the nightly runner that keeps lessons
honest, and what we should ask SolidCraft for. The recommended scope for the first version is at
the end.

## Where checks run

| Environment | How commands reach the design | Used for |
|---|---|---|
| **Web** | The embedded web app's `window.solidcraft` (same origin, `?embed=editor`) | The demo: M0–M3 and other lessons marked `runs_in: web` |
| **Desktop** | The craftlab host bridging the desktop app's control channel; the lesson viewer is HTML embedded in the host | Everything, including the Assistant and hand-ins |
| **Headless** | `solidcraft-cli` (`eval`, `run`, `mcp --headless`) on a file | The scratch copy (below), hand-ins, the nightly runner |

The checker itself stays one pure module that takes `exec(command, params)` (as the prototype's
`checker.js` does), plus, new in these requirements, `execCopy(command, params)` for the scratch
copy and `readArtifact(path)` for hand-ins. Each environment supplies what it can; a check kind
that needs something the environment lacks shows as *not available here* with the reason, never
as a failure.

## Four ways a check reaches its answer

Every check kind falls into one of these. Counting the highest one each lesson needs:

| Mechanism | What it means | Lessons whose hardest check needs it | Lessons in the MVP modules (26) |
|---|---|---|---|
| **live** | Read-only commands on the open design | 12 | 6 |
| **copy** | A scratch copy of the design that the checker may change: change tests that check *where* things are, comparison with the reference, configuration probes | 30 | 18 |
| **analysis** | Read-only, but slow or with side effects to manage: interference, continuity, mechanisms, sheet metal, drawings | 22 | 0 |
| **app** | Desktop app state outside the design: the Assistant's settings and transcript | 3 | 2 |
| **outside** | Handed-in files, repositories, learner programs | 15 | 0 |
| **headless only** | Something only `solidcraft-cli` can read (a drawing's GD&T via `textconv`) | 1 | 0 |

**The copy is needed from the first lesson.** The plate's width change test must check the
hole's position, not only the volume: a hole left at x = 30 gives exactly the target volume.
`inspect.parameter_variants`, the read-only change test, returns only body count, volume, mass and
rebuild diagnostics, so position needs a rebuilt copy. If SolidCraft added bounding box and centre
of mass to each variant's metrics, 7 of the 18 MVP lessons would drop back to *live*; adding hole
and face data too would drop 9. The other 9 compare with the reference or probe configurations,
which need the copy anyway.

### The scratch copy

- **Desktop:** the host exports the open design (`document.export`), writes it to a temp folder
  and runs a headless `solidcraft-cli mcp --headless --in` session on it (the prototype's headless
  backend, run alongside the desktop one). Reference designs are built from the lesson's command
  scripts at build time and shipped as `.sc` files beside it.
- **Web:** a second, hidden `?embed=editor` frame, loaded with `document.import` of the export.
  The reference `.sc` goes into the browser's virtual file system (`/upload/`). This costs a
  second copy of the app in memory; the copy is created on the first check that needs it and
  dropped when the page is left.
- The copy is re-made whenever `document.revision` of the learner's design changes. Writes to the
  copy (`parameters.change`, `component.insert_design`, `config.activate`) never reach the
  learner's design.

## Guarantees

1. **The learner's design and undo history are never changed.** The host enforces an allow-list
   of commands for the live design. It grows from the prototype's 4 to about 45, and every entry
   is reviewed. The checker reads `document.revision` before and after each check run, and a
   change is reported as a checker bug. The nightly runner asserts the same for every check kind.
   The drafts found commands that look like inspections but write: `joint.drive`,
   `joint.reach`, `motion.play`, `joint.sweep` with `apply`, `render.settings.set` and
   `config.activate`. They are allowed on the copy only.
2. **The view is not changed either.** `inspect.continuity` switches the zebra shading on, and
   `inspect.draft` switches on a view analysis (and returns no numbers). The checker restores
   the view state it found (`ui.inspect` before and after), or computes the answer another way:
   draft angles from `model.faces`.
3. **Fail means the design is wrong; error means the checker is.** A check that finds nothing at a
   place the spec names is a *fail*, for example `inspect.continuity`'s "no edge of the body is
   within 3.742 mm of (30, 12, 20)" when the blend radius is wrong. *Error* is kept for a lost
   connection, a timeout or a refused command, and says "try again", not "your design is wrong".
4. **A clean rebuild isn't proof.** SolidCraft only warns where a hole lands off its face ("removes
   no material") or a cut goes the wrong way. `rebuild: clean` means no failures *and* no warnings;
   `rebuild: no_failures` is the weaker form, used where warnings are expected.
5. **Costs are declared.** Each kind has a cost class: instant (measure, parameters), seconds
   (change tests, compare), or long (motion studies, a diamond knurl at about 55 s). Instant
   checks re-run live when the revision changes, as in the prototype. The others run when the
   learner presses Check, with a per-item `timeout_s` and a progress line.
6. **Units and tolerances are explicit.** Targets are numbers in the file's `units`, tolerances
   relative (`0.1%`) or absolute. The checker shows measured and expected values in every result,
   because "fail" alone teaches nothing.

## The check kinds

The kinds, with their arguments, are defined as data in
[`lessons/check-kinds.yaml`](../lessons/check-kinds.yaml); the checker reads that file, and
[`tools/lint-lessons.rb`](../tools/lint-lessons.rb) holds every `check.yaml` to it. The tables
below say what each kind is for and which SolidCraft commands answer it. The drafts invented some
kinds several times under different names; they were migrated to these names in the second
iteration, and the linter now rejects anything else.

Each item has one kind. `body:` (the body selector), `tol`, `derive`, `sanity`, `orientation`,
`expect`, `timeout_s` and `budget_s` are modifiers, not kinds. A kind's `expect` holds either
further checks (on `change`, `config`, `config_probe`: the changed design is checked with any
kinds) or the kind's own result fields (`trace`'s `end` and `stopped`, `plot`'s `values`, …).
Kinds also serve as advice conditions: `when: {history: {redo: 0}}`.

### live: read-only on the open design

| Kind | Checks | SolidCraft |
|---|---|---|
| `body_count`, `volume`, `area`, `mass` (+`material`), `bbox` (size, any orientation, or placed `{min, max}`), `center_of_mass`, `face_types`, `faces`, `closed`, `body_names`, `body_volumes`, `material` | The shape. Body selectors: `{name}`, `{closed: true}`, `{surface: true}`, `{created_by: <command>}`, `{occurrence: <name>}`, `each: true` | `inspect.measure` |
| `rebuild` | `clean` (no failures, no warnings) or `no_failures` | `document.inspect` diagnostics |
| `parameters` | `required`, `must_drive`, `values`, `unit`, `ranges` (stated ranges, swept) | `parameters.list`, `parameters.users`, `inspect.parameter_sweep` |
| `change` | Rebuilds at other values; `expect` takes any kind. Live when `expect` uses only volume, mass, body count and rebuild; otherwise on the copy | `inspect.parameter_variants` (≤ 12 variants, ≤ 16 parameters each) |
| `sketch` | Every sketch a feature consumes is fully constrained (`dof: 0`), or a named one is | `sketch.inspect`, `sketch.solve`, `timeline.inspect` (`definition.sketch`) |
| `sketch_profile` | A closed region with this area and hole count | `sketch.inspect` (`profiles[]`) |
| `holes` | Count, diameter, through, depth, centres (`~` = anywhere along the axis) | `inspect.holes` |
| `threads` | Designation and span | `model.threads` (cannot tell cosmetic from modelled) |
| `cylinders`, `coaxial` | Cylindrical faces by radius and axis; two that share an axis | `model.faces` |
| `history` | Feature names (`names`, `names_include`), `present`/`absent`, `count` by type, a feature's parameters and results (`feature`), folders, marker position, rolled-back state, redo depth. A check only where the history is the outcome (M0, M4, M10); otherwise advice | `document.inspect`, `timeline.inspect` |
| `unchanged` | The design is as it started (`from: start`), comparing `script`, `parameters` and/or `shape`, apart from what is ignored (`parameter:answer_*`, `parameter_comments`): a clean undo (A1), or a review that must not edit (A4) | `timeline.export_script` (no path) compared with the start's; `parameters.list`; `inspect.measure` |
| `answer` | Answer and review parameters (`param` with a `value`, or a `measure` the checker takes itself), the review convention's findings (`finding`, `findings`), a named selection (`selection`); see the format | `parameters.list`, `named_selection.list`, `note.list` |
| `config` | The configuration `table`'s columns and rows; one `row` checked with `expect`; `rows: all` rebuild and measure right (`expect_each`) | `config.table`, `config.preview` (values after rules), then `inspect.parameter_variants` with those values |
| `clouds` | Point clouds kept in the design | `pointcloud.list` |
| `self_check` | The learner ticks it; never graded, kept in progress | none |

### copy: a scratch copy the checker may change

| Kind | Checks | SolidCraft |
|---|---|---|
| `change` with position checks | As above, plus bbox, centre of mass, holes, faces, compare at the changed values | `parameters.change` on the copy, then the live kinds |
| `compare` | Same shape and placement as another design: `with: reference \| start \| <file> \| lesson:<id> \| artifact:<file>`, at the same parameter values, within `max_deviation` | `component.insert_design` (or `file.insert_step`) of the other design into the copy, then `inspect.compare`. A design can't be inserted into itself, so the reference is a separate file. |
| `config_probe` | A rule fires: set a row that breaks it and see it corrected | `config.row`, `config.activate` |

### analysis: read-only, managed

| Kind | SolidCraft | Notes |
|---|---|---|
| `interference`, `clearance`, `overlap`, `contains` | `inspect.interference`, `inspect.clearance`, bounding boxes | Give a `budget_s`; without one, results can be truncated |
| `draft` | `model.faces` (plane normals, cone half-angles) | `inspect.draft` returns no numbers |
| `continuity` | `inspect.continuity` (`edges_at`, `min_order`) | Changes the shading view: restore it |
| `machinability`, `thickness` | `inspect.machinability`, `inspect.thickness` | Thickness reads 4.007 for a 4 mm wall: tolerance needed |
| `cloud_deviation` | `pointcloud.deviation` | |
| `links` | `component.links` | Linked component files: found, current |
| mechanism: `components`, `grounded`, `joints` (list, `count` by type, `distance`), `couplings`, `gear_ratio` (ratio, pitch diameters against a centre distance), `dof`, `joints_solved`, `joint_value`, `study`, `trace` (or a kept trace), `plot`, `contact_sets`, `sweep`, `motion_clear`, `exploded` | `joint.list`, `joint.inspect`, `motion.trace` (on its own copy), `motion.plot`, `contact.check`, `joint.sweep` (no `apply`), `motion.interference` (with `budget_s`), `explode.list` | `trace` compares a traced path with reference points within a tolerance. `motion.trace` stops at joint limits without saying so: compare the path's length too. |
| fabrication: `flat_pattern`, `sheet_rule`, `dxf`, `plastic_rule`, `welds` | `sheet.flat_pattern {summary}`, `sheet.export_dxf` without a path (returns the text), `plastic.rules`, `weld.status` | |
| output: `drawing_views`, `drawing_dimensions`, `drawing_check`, `title_block`, `appearance`, `render_setup`, `print_faces` | `drawing.inspect`, `drawing.check`, `appearance.list`, `render.settings.get`, `body.print_faces` | |
| `gdt` | `solidcraft-cli textconv` of the saved file | Headless only: `drawing.inspect` leaves frames and datums out |

### app: desktop state outside the design

| Kind | SolidCraft | Notes |
|---|---|---|
| `assistant` | `ui.agent_chat` (agents, permission mode) | Whether an endpoint is local isn't readable (no `base_url`); custom instructions aren't readable either, so those are `self_check` |
| `assistant_reply` | `assistant.read`: a pattern on the reply, as `bench-assistant` grades its own tasks | |
| `assistant_transcript` | `assistant.read` (`changes[].undone`, pills used) | Mostly for advice (A2's "by picking alone" can't be graded: the result is the same by hand) |

Transcripts are read through the host and never leave the learner's machine.

### outside: hand-ins

`artifact` items grade a file or folder the learner hands in, or a file the checker exports
itself headless when that proves the same thing:

| `as:` | Checked with |
|---|---|
| `design`, `command_script` | Opened or run headless, then any kind; `expect` can run another lesson's check (`with_check: a3.spec-to-part`) |
| `step`, `3mf`, `stl` | `file.verify_export`, then measured after import. The 3MF must come from `file.export_3mf` with `lay_on_print_faces`; `run --out x.3mf` ignores print faces |
| `dxf` | Parsed: layers, entity counts, extent, units |
| `urdf` | Parsed: links, joints, axes, limits; joint positions by forward kinematics |
| `pdf`, `png` | Exists, size, page count; `file.verify_export` for PDFs |
| `csv`, `text` | Columns, rows, patterns |
| `git` | A repository: tracked files, `textconv` set up, and `run` with `env` + `timeout_s` + `expect: {exit}`, plus `mutate`: break one family member in a copy and require the learner's CI to fail |

Hand-ins that run learner code (`runs_learner_code: true`: A6, A9, the product-family capstone)
run only on the learner's machine through the host, or in CI. They never run in the web app or on
a shared server. A9's bug-report hand-in is re-run by the checker: the script must fail at the
planted step, and the report must quote the checker's own error line.

## The nightly runner

For every lesson, against the latest SolidCraft build, headless:

1. Build `reference.json`, `right/*`, `stretch-reference.json`, `start.json` and every generated
   asset (`make-start.json`); save each as `.sc`.
2. Run the lesson's check against each. The reference must pass all; each `wrong/` fixture must
   fail exactly the checks it lists and pass the ones it lists; hand-in fixtures likewise.
3. Run every `change` test on the saved `.sc` (`eval x.sc --param`); a script that defines the
   parameter itself refuses `--param`.
4. Lint (`tools/lint-lessons.rb`), then check the links between lessons: `checks_from` and `spec_from` targets exist; copied
   references are identical to their source; `reference_until` marks exist; `requires` ids exist.
5. Assert that no check kind changed `document.revision` on the live-design path.
6. Record `tested_with: <version>` per lesson; the page shows it.
7. Lint scripts: every `open` is visible, no `run` outside setup and starts, handles against the
   per-release handle inventory.

A failure opens an issue naming the lesson, the fixture, the check and the measured value.

**Status.** `site/engine/checker.mjs` (was `checker/checker.mjs`) is the v1 checker: one function, `runCheck(checks, env)`, over
an `exec` for read-only commands and an env that can make scratch copies and open other designs.
Kinds it can't check yet (artifacts, links, study, ranges, …) return *skip* with a reason, never
a pass. `tools/run-fixtures.mjs [ids…] [--mvp] [--json out]` is steps 1–2: it builds every
fixture with `solidcraft-cli run` from a scratch copy of the lesson folder (scripts save and
export with relative paths and must not write into `lessons/`), resolves asset paths, builds
`.sc` assets from their scripts, and grades each fixture against its `passes`/`fails`. A fixture
whose mistake makes the design fail to rebuild says `builds_with_errors: true`. With 0.59.0:
83 lessons, 265 fixtures, 236 ok, 0 mismatched, 29 skipped (hand-ins and artifacts, not built
yet), 496 expectations not verifiable yet (skipped kinds). Steps 3–7 are not wired up.

## What to ask SolidCraft for

Ordered by how much they simplify the checker. Each comes from a lesson that hit it.

1. **`inspect.parameter_variants`: bounding box and centre of mass per variant**, ideally per body,
   and hole centres. Moves 7–9 MVP lessons from *copy* to *live*. (`m2.parametric-plate`,
   `m3.l-bracket`, most of M1–M3)
2. **`inspect.compare` against a design file** without inserting it, read-only. Removes the copy
   for most comparisons. (`m1.slotted-plate`, `a3.spec-to-part`, M10)
3. **Configurations:** `config.preview {measure: true}`; preview for cells of an unsaved row;
   `parameter_variants` applying configuration rules; more than 12 variants. (`m2.bolt-family`,
   `m2.config-rules`)
4. **Side-effect-free analyses:** `inspect.draft` returning angles; `inspect.continuity` without
   switching the view. (`m5.draft-for-moulding`, `m5.smooth-blend`, M6)
5. **Readable state:** a drawing's GD&T in `drawing.inspect`; an agent endpoint's `base_url` and the
   custom instructions in `ui.agent_chat`; a library gear's pitch diameter after insertion;
   `motion.trace` saying where it stopped. (M9, A1, A3, A7, M8, the gearbox capstone)
6. **Expressions where numbers are taken now:** `component.insert_design`'s `translate`; slot
   points; snap-fit and boss positions; inline parameter definitions in `solid.cylinder`. Without
   them, those lessons can't have a change test on placement. (M7, M8, M10)
7. **Picks that survive change:** patches stored by edge points and welds by face index break
   when the geometry moves. (`m6.ergonomic-handle`, `m7.welded-frame`)
8. **CLI:** `eval --param` on a script that defines the parameter; `eval --script-relative`;
   `run --out x.dxf`; `run --out x.3mf` honouring print faces. (nightly runner)
9. **Bugs to report** (A9-style, minimal scripts): `solid.split_body` drops the material;
   `body.rename` on a converted mesh body is lost on rebuild; `inspect.holes` reports a shelled
   revolve's inside as a hole; `parameter_sweep` reports no failure where `bore_d = od` silently
   gives a disc; `inspect.continuity` changes the view; trig in equation curves is in degrees
   (documented?).

Found while building the v1 checker, on 0.59.0:

- **Weld beads aren't built when a saved design is opened** until something rebuilds it: the
  welded-frame reference has four beads in the session that made it and none when reopened. The
  checker works around it on a scratch copy (it sets a parameter to its own value).
- **`timeline.export_script` refuses designs with nested components or bodies moved between
  components (#886)**, and `parameters.list`'s `used_by` misses uses in positions (a hole's or a
  cylinder's), so "drives the model" falls back to `parameters.users` there.

## Recommended scope

The owner's rule was to build the lessons first, then decide the checker's scope. With the
lessons drafted, the recommendation is:

**Version 1 (the MVP modules M0–M3 and A1–A3, 26 lessons; the curriculum's `mvp` list is 22 of them):** the *live* kinds, `change`, `compare`,
`config` and `config_probe` with the scratch copy on both desktop and web, `self_check`, and the
A1 kinds (`assistant`, `assistant_reply`, `unchanged`). Plus the nightly runner (steps 1–5) and the
allow-list with the revision guard. That grades all 26 MVP lessons; A2's "by picking" stays
advice, as planned. Ask SolidCraft for items 1–3 at the same time: each one that lands deletes
code from the copy path.

**Version 2:** the *analysis* kinds (M4–M8, A4, A8), the review convention's `answer`, and the
handle-inventory lint for the recorder.

**Advice patterns** need specifying before advice goes beyond `fails`/`passes`. A kind used as an
advice condition is a pattern on what that kind reads, and the linter checks only its top-level
keys. The lessons use four patterns the format doesn't define yet: a parameter comment without a
stated range (`m2.three-change-tests`), configuration rule types (`m2.config-rules`), re-created
features (`m4.reorder-and-folders`, `history: {feature: {id_above: 5}}`), and a change test with
a negated target plus transcript patterns (`a2.five-picks`).

**Version 3:** hand-ins and learner code (M9, M10, A5–A7, A9, capstones), git checks with
mutation, and `gdt` through headless `textconv`.

The checker module stays one pure function per kind, so each version adds kinds without
touching the earlier ones, and the lesson files don't change between versions: a kind the
checker doesn't know yet shows as *not checked yet* on the page.
