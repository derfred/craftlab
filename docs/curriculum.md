# SolidCraft curriculum

## Design principles

1. **Every exercise checks itself.** Each one comes with a dimensioned spec and target values: volume, mass in a named material, bounding box, and sometimes a face count. SolidCraft can measure all of these headless, so a checker can grade a submitted `.sc` file with `solidcraft-cli` (physical properties, `inspect.compare` against a reference body).
2. **A "change test" in every modelling exercise.** The checker changes a named parameter (say width 60 → 80) and checks that the model rebuilds to a second target. This grades design intent, which experienced users from other tools get wrong most often, not just the final shape.
3. **One part, three passes.** From the second module on, each exercise has three variants:
   - **By hand:** you build it yourself.
   - **With the Assistant:** you get the agent to build or edit it.
   - **Agent as reviewer:** the agent audits your version.

   The AI skills grow alongside the CAD skills instead of being tacked on at the end.
4. **Bridges for CAD veterans.** Each module opens with a short note in generic terms ("history-based, like you know; here's what's different") linked to the glossary. Never copy another vendor's tutorial text or terminology tables, because the project's clean-room rules apply in spirit.
5. **Pinned to a version, tested nightly.** SolidCraft releases daily, so each exercise's reference solution is a command script. Run them all against every nightly build in CI, and you'll know an exercise broke before a learner does.

## Exercise page layout

| Block | Content |
|---|---|
| Goal | One sentence, and the skill it teaches |
| Spec | Dimensioned drawing or 3D embed (the web app supports design links and embeds) |
| Start | Empty design, or a starter `.sc` file opened in the web app with one click |
| Hints | Collapsed, in steps: concept → command name → video |
| Check | Upload the file, or run `solidcraft-cli` locally → pass or fail per target, plus the change test |
| Agent variant | The prompt task and what to look for in the agent's result |
| Stretch | An optional harder variant |

## Core track: modelling

Levels go from L1 (orientation) to L4 (advanced). Each module has 5–10 exercises, about 90 in all.

**M0: Orientation (L1, 30 min)**
- Install the desktop app, or use the web app.
- Start-page samples, the window tour, navigation, the timeline.
- Exercises:
  - Open a sample, change a parameter, roll back the history marker, step through the history.

**M1: Sketching (L1)**
- Constraints and dimensions, construction geometry, projecting edges, offset, sketch patterns and mirror, slots, polygons, splines, text, DXF/SVG insert, equation curves.
- Exercises:
  - Fully constrain a gasket outline, using Inspect Sketch to find what's still free.
  - A slotted adjustment plate.
  - An equation-driven profile.
  - Trace an imported DXF.

**M2: Parametric thinking (L1–L2)**
- User parameters, expressions, naming bodies and features, configurations (table and rules).
- Exercises:
  - A plate whose holes follow `width`.
  - A bolt family as a configuration table.
  - A design that must pass three change tests.

**M3: Solid features (L2)**
- Extrude, revolve, hole, thread, fillet, chamfer, shell, draft, patterns and pattern on path, mirror, sweep, loft, pipe, coil, rib, web, emboss, press pull, split and combine.
- Exercises:
  - An L-bracket.
  - A flanged bushing with threads.
  - A bottle (revolve, shell, emboss).
  - A compression spring (coil).
  - A heat sink (pattern, then a change test on the fin count).
  - A knurled knob.

**M4: References and timeline skill (L2–L3)**
- Construction planes, axes and points; reordering features and folders; feature dependents; repairing and updating links; copying and pasting features.
- **Exercises:**
  - **"Fix the fragile design":** a starter file that breaks when a parameter changes. Repair it until the change test passes.

**M5: Inspect and verify (L2)**
- Measure, materials and mass properties, sections, interference, clearance, draft, curvature and zebra analysis, compare bodies, machinability, accessibility.
- Exercises:
  - Hit a target mass in aluminium.
  - Find the interference in an assembly.
  - Check a part's draft for moulding.

**M6: Surfaces (L3)**
- Patch, surface loft and sweep, boundary, blend, trim and untrim, stitch, thicken, match, fair, offset, midsurface.
- Exercises:
  - An ergonomic handle.
  - A mouse-style shell closed into a solid.
  - Repairing an imported surface model.

**M7: Specialised parts (L3)**
- **Sheet metal:** flange, hem, path flange, bead, perforate, flat pattern, DXF and bend table.
- **Plastic parts:** boss, lip, snap fit, rules.
- **Fabrication:** tab and slot, finger joint, dogbone.
- **Also:** frames and welds, shaft splines, pulleys.
- Exercises:
  - A sheet-metal electronics enclosure with its flat-pattern DXF checked.
  - A two-part plastic case with snap fits.
  - A finger-jointed box ready for laser cutting.

**M8: Assemblies and motion (L3–L4)**
- Components and links, joints, gears, rack and pinion, screw and cam couplings, drive joints, closed loops, contact sets, motion studies with plots, exploded views, dynamics, URDF export.
- Exercises:
  - A four-bar linkage with a plotted path.
  - A gear train whose ratio is checked.
  - A vise with contact sets.
  - A robot arm exported as URDF.

**M9: Output (L2–L3)**
- Drawings (views, dimensions, GD&T, model-based definition), rendering, STEP/3MF/STL export, Send to Slicer, DXF.
- Exercises:
  - A complete drawing of the M3 bracket.
  - A product render.
  - A 3MF sent to a slicer.

**M10: Interop (L3)**
- STEP, IGES, FreeCAD and Rhino import, meshes, scans and point clouds with mesh fitting, inserted designs, keeping designs in git.
- Exercises:
  - Import a FreeCAD file and finish it with SolidCraft features.

## AI and agent track

Each AI module unlocks after the core module named in brackets, and every one has its own graded exercises.

| # | After | Topic | What the learner can do afterwards | Graded exercise |
|---|---|---|---|---|
| A1 | M0 | **The Assistant** | Pick the right workflow: a coding agent via ACP, an API or local model, or an external MCP client. Set permissions (Ask, Auto-allow model edits, Allow everything). Understand one undo step per message and Attach view. | Have the agent explain a sample design, then undo its changes cleanly |
| A2 | M1–M3 | **Pointing, not describing** | Attach selection, Pick context pills and `@` picks: "fillet «1» to match «2»". The hole-review card. Show in model. | Make five M3 edits by picking alone; the checker grades the result |
| A3 | M2 | **Spec to part** | Give the agent a dimensioned spec. Learn that agents build static shapes unless told otherwise, and fix that with Custom instructions ("use named parameters", "sketch on XZ with explicit vectors"). Plan mode. | The agent builds the M3 bracket and **must pass the change test**. Most first attempts fail, which is the lesson. |
| A4 | M5 | **Agent as reviewer** | Have the agent audit a design for under-constrained sketches, fragile references, interference, machinability and parameter ranges. This is the `solidcraft-checking` skill's job. | The agent finds three planted defects in a starter file |
| A5 | M4 | **External MCP** | `uvx solidcraft mcp` with Claude Code, Codex, Cursor and the like. Bridged mode (watch the agent model live in the window) vs headless. Installing the skills (`skills/`). Asking for only the replies you need. | Drive the desktop app from a terminal agent, then run the same task headless |
| A6 | M2 + A5 | **Automation** | Export a timeline as a command script, run it with `solidcraft-cli run`, the Python API, parameter sweeps and variants (`inspect.parameter_sweep`), designs in git with regression checks in CI. | Make a family of 12 part variants with an agent. A CI job checks every variant's mass. |
| A7 | A1 | **Local and private** | Ollama and LM Studio, which models handle tool calls, the benchmark command, the privacy model. | Benchmark two local models on the A3 task |
| A8 | M8 | **Agents for mechanisms** | Joints, motion links and studies built through the agent (the `solidcraft-mechanisms` skill). | The agent builds the four-bar linkage, and its plotted path matches the reference |
| A9 | any | **Giving back** | The `solidcraft-reporting` skill: the agent reproduces a failure, shrinks it to a minimal script and writes the bug report. Plugin basics (experimental). | File a reproducible report for a planted bug |

## Capstones (L4)

Each capstone uses several modules and ends with a change test plus an agent review.

1. **Electronics enclosure:** a sheet-metal or plastic case around a parametric board outline, its drawing, and a 3MF or DXF out.
2. **Small gearbox:** gears, housing, a motion study, interference-free through the full motion, and an exploded view.
3. **Parametric product family in git:** built mostly by an agent, with your own acceptance checks in CI.
4. **Import and modernise:** take a FreeCAD or STEP part, rebuild it so it's parametric, and prove it with change tests.

## Building the website

- **Format:** the project's docs use mdBook, so a separate mdBook (or Astro or Docusaurus) site with exercise pages fits. Embed the web app for "open the start file" so nothing needs installing until A1. The in-app Agent chat is **desktop only**; flag that clearly.
- **Checker:** a small service, or a downloadable script, that runs `solidcraft-cli` headless: open the design, measure it, change the named parameter, measure again. The checks also run in the learner's own terminal, which itself teaches A6.
- **Media:** record your own screenshots and videos. `examples/demo/record_ui.sh` shows how the project scripts its UI recordings, so they can be re-recorded when the UI changes.
- **Branding:** SolidCraft's brand licence (§3c) explicitly allows tutorials that show the name, logo and icons. Don't present the site as official without the maintainer's agreement.
- **Gaps to watch:**
  - The Python API is partly built.
  - Plugins are experimental, and plugin work is on hold upstream.
  - CAM doesn't exist yet. It could become an M11 later.

**Suggested MVP:** M0–M3 plus A1–A3, about 25 exercises, with the checker and nightly CI of the reference solutions. That covers the core loop (spec → build → change test → agent variant) before you invest in the rest.
