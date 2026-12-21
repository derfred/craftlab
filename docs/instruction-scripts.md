# Instruction scripts (v1)

`script.yaml` describes what a lesson *shows*: the demo video above the spec, the short "Show
me" clips behind hints, and stills for skimming. The recorder replays it in the real SolidCraft
app through the control channel (`ui.*` methods, SolidCraft's `docs/control-protocol.md`) with
the app's visible agent cursor, and writes the media into `media/`. Because the media come from a
script, they are re-made when the interface changes instead of silently going stale.

v1 is v0 plus what 83 drafted lessons needed. Every script has been played against SolidCraft
0.68.0 (each file's top comment says so, and names any scene that doesn't play); see "Status" at
the end.

Three rules:

1. **Everything on screen is something a learner can do.** A step clicks the visible ribbon,
   menus and dialogs. `open` always takes the visible path; jumping into a command is allowed only
   behind `jump: true` with a reason, and the linter reports it.
2. **Nothing happens off screen without saying so.** State built off screen (a scene's start, a
   `cut_to`) is announced by the caption of the step that follows it.
3. **A script proves itself.** `expect` steps assert state as the script goes, and a `demo` ends
   with the lesson's own check. A recording that fails them writes nothing.

## Shape of the file

```yaml
app: {width: 1280, height: 800, theme: light, cursor_speed: 1}
terminal: {width: 100, height: 28, cwd: work}   # optional: a recorded shell beside the app
setup:                          # before recording, never shown
  - prefs: {show_donate_button: false, show_discord_button: false}
  - assistant: {agent: replay, permissions: edits}
scenes:
  demo:
    start: blank
    intro: "Goal: a 60 × 40 × 8 mm plate with a centred 12 mm hole, driven by four parameters."
    steps:
      - id: params              # stable: captions are translated by it
        caption: Parameters first. Open Parameters and add width = 60 mm.
        still: true
        hold_ms: 1500
        do:
          - open: parameters.change
          - click: dialog:table:parameters:add
          - type: width
          - key: Tab
          - type: 60 mm
          - key: Enter
    end:
      expect: {check: pass}
  hint-hole:
    start: {reference_until: box-done}
    steps: [...]
```

A scene is a list of **steps**; a step has an `id`, a `caption` (the captions file is cut from
these), optional `still`, `hold_ms` (default 1500) and `do`, a list of **actions**. Scenes named
`hint-*` are linked from lesson.md as `script:hint-…`.

### Scene starts

| `start:` | State before the first step |
|---|---|
| `blank` | A new design. |
| `start` | The lesson's start (start.json, sample, imported file). |
| `reference` | The finished reference. |
| `{reference_until: <mark>}` | The reference script run up to and including the command carrying `"mark": "<mark>"`. Command scripts accept the extra key. A bare number (the first *n* commands) is still read, but breaks silently when the reference changes: the linter asks for a mark. |
| `{script: wrong/x.json}` | Any of the lesson's command scripts, e.g. a wrong solution to be repaired on screen. |
| `{file: assets/part.step, then: reference.json}` | Import a file, then optionally run a script on it. |
| `{after: <scene>}` | Where another scene ended. |
| `none` | No design: a terminal-only scene. |

### Setup

| Key | Does |
|---|---|
| `prefs: {…}` | `ui.prefs` settings. Used so far: `show_donate_button`, `show_discord_button`, `mcp_allow_agents`, `mcp_compact`, `hole_moves`. |
| `assistant: {agent, permissions, custom_instructions, attach_selection}` | `ui.agent_chat`: which agent, permission mode (`ask`, `edits`, `all`), the custom instructions text. `agent: replay` is the recorder's stand-in (below). |
| `asset: <file>` | Copies a lesson asset into the recording's home folder. |
| `model_server: {…}` | A local model endpoint for A7's recordings. |
| `run: {command, params}` | An engine command with no visible path. Allowed only here and in starts. |

## Targets

Where an action points. Raw `ui.handles` names pass through; the rest are resolved by the
recorder at the moment of the action, so they survive layout changes.

| Target | Means | Resolved with |
|---|---|---|
| `toolbar:<command>`, `tab:<NAME>`, `dropdown:<command>`, `button:<label>`, `row:<label>`, `fold:<label>`, `eye:<label>` | A handle the app draws | `ui.handles` |
| `dialog:<field>`, `dialog:ok`, `dialog:table:<table>:<row>:<column>`, `dialog:list:<name>` | Dialog fields, tables, lists. Field names are the dialog's own handle names, not the visible label, where they differ. | `ui.handles` |
| `param:<name>` | A parameter's value cell in Change Parameters | `ui.handles` |
| `agent_chat:<part>` | The Assistant panel: `input`, `send`, `attach`, `undo`, `connect`, `hole_review:<field>` | `ui.handles` |
| `motion:<part>`, `review:<part>`, `drawing_view:<label>` | Handles of the motion study, review mode, drawing views | `ui.handles` |
| `world: [x, y, z]` | A point on the model, mm | `ui.at {world}` |
| `sketch: [x, y]` | A point in the active sketch; as a pick, the profile region containing it | `ui.at {sketch}` |
| `paper: [x, y]` | A point on a drawing sheet, mm | `ui.at` |
| `plane: XY`, `axis: Z` | Origin planes and axes (in a sketch, `axis: X` is the sketch's) | `ui.at` |
| `dimension: d1` | A sketch dimension's value text | `ui.at {dimension}` |
| `face: {body, normal, type, largest, at, index}` | A face by what it is | `model.faces`, then `ui.at` on it |
| `edge: {body, between: [face, face]}` / `{body, at}` | An edge by its faces or a nearby point | `model.edges` |
| `timeline: <name>` / `{step: n}` | A History item, by name or position (samples repeat names) | `ui.handles` |
| `timeline_gap: {after: <name>}` | The gap after an item: a drop target when reordering | `ui.handles` |
| `menu: <item>` | A row of the open context menu | `ui.menu` |
| `assistant:last_message` | The Assistant's latest reply, for callouts | `ui.handles` |

## Actions

### Opening and editing commands

| Action | Does |
|---|---|
| `open: <command>` | The visible path: switch ribbon tab, open the drop-down group if needed, click the button. The recorder works the path out from the ribbon layout (`ui.describe`). |
| `open: {command, via: search}` | Through command search (`ribbon:search`), typing the name. |
| `open: {command, jump: true, why}` | `ui.start`. Linted. |
| `edit: <feature>` | Double-clicks the feature in the History (the `ui.editFeature` path, visibly). |

### Pointer and keyboard

| Action | Does |
|---|---|
| `click: <target>` | Options: `double: true`, `button: right`, `with: [shift, ctrl]`. |
| `pick: <target>` / `pick: {input: <field>, target}` | Selects geometry into the open dialog; `with: [ctrl]` adds to it. |

A click or pick on the model (`world`, `sketch`, `plane`, `axis`, `face`, `edge`) first moves the pointer there, as a learner's hand does, and fails if a dialog card, the view cube or the status toast covers the point: turn the view, or select the geometry before opening the command. A dialog field that is scrolled out of the card, or a Preferences field below the window's edge, is scrolled into view with the wheel.
| `hover: <target>` | Moves there without clicking. |
| `drag: {from, to, via?, button?}` | Press, move, release. `button: right` orbits, `middle` pans, as the learner's mouse does. |
| `scroll: {at, delta}` | Wheel; negative zooms in. |
| `menu: {at, pick}` | Context menu on a target (model, browser row, History item), then a row. |
| `type: <text>` | Types at typing speed. |
| `key: <key>` / `shortcut: Ctrl+Z` | One key or chord. |

### Dialogs and files

| Action | Does |
|---|---|
| `fill: {<field>: <text>, …}` | For each field: click, select all, type, Tab. |
| `choose: {<field>: <option>}` | A drop-down or segmented field. |
| `check: {<field>: true \| false}` | A check box. |
| `ok`, `cancel` | The dialog's buttons. |
| `file_dialog: {asset: <file>}` / `{path}` / `{save_as: <name>}` | Answers an open or save dialog, typing the path the way a learner would. |

### The view

| Action | Does |
|---|---|
| `view: iso` | `front`, `top`, `right`, …, `home`, `fit`, animated. |
| `camera: {yaw, pitch, distance, target, fit, zoom, over_ms}` | `ui.camera`; `zoom` > 1 steps back after a fit. |
| `orbit: {yaw, pitch, over_ms}` | Turns the view relative to where it is. |
| `section: {plane: XZ, offset}` / `section: off` | A section view, through the visible Section Analysis tool. |

### Presentation (drawn by the recorder, not by the app)

| Action | Does |
|---|---|
| `callout: {target, text, ms}` | An arrow and a label pointing at a target. |
| `focus: {target, zoom, ms}` | Crops in on a region in the final encode. |
| `pause: <ms>` | Holds still. |
| `cut_to: {reference_until: <mark>}` | A jump cut: the state is built off screen and the video cuts to it. The next caption must say what happened ("Two sketches later:"). For long lessons whose hint is about the last step only. |
| `show_check` | Shows the lesson's checklist, as the lesson viewer would, beside the app. |

### Assertions and waiting

| Action | Does |
|---|---|
| `wait: dialog` / `wait: idle` / `wait: {handle: <name>}` / `wait: {ms: 500}` | Until the app is there; `timeout_ms` on any. `idle`: nothing in `ui.operations`. `wait: {for: idle}` and `wait: {for: {handle: <name>}}` are the same waits, written as in the Assistant lessons. |
| `expect: {dialog: <title>}` | The open dialog. |
| `expect: {params: {width: 80 mm}}` | Parameter values. |
| `expect: {<kind>: …}` | Any check kind from check.yaml, inline. |
| `expect: {check: pass}` / `{check: {pass: [ids], fail: [ids]}}` | The lesson's check, or some of its items. |
| `expect: {error: {contains: <text>}}` | The last status message is an error containing the text: for scenes that show a failure on purpose. |

### The Assistant (desktop only)

| Action | Does |
|---|---|
| `assistant: {connect: true}` | Connects the scene's agent in the Assistant panel (its Connect button). Needs a live agent or `agent: replay`. |
| `assistant: {send: prompt:<id>}` / `{send: <text>}` | Types the prompt into the panel and sends it. `prompt:<id>` is a ` ```prompt {#id} ` block of lesson.md, so the video always shows the prompt the page gives. |
| `assistant: {wait: done \| plan \| approval, timeout_s}` | Until the turn ends, a plan is shown, or a tool call waits for approval. |
| `assistant: {approve: all \| plan \| <n>}` | Clicks Approve. |

Agents answer differently each time, so recording a live agent is not reproducible. Scenes with
`assistant` actions are recorded with `agent: replay`: an agent stand-in that replays a recorded
transcript (its tool calls and text) through the same panel. The transcript lives in
`media/<scene>.transcript.json`, is captured once from a real agent, and is re-captured by hand
when the lesson changes. The end check still runs on the result.

### The terminal

| Action | Does |
|---|---|
| `terminal: {type: <command>, wait_for: <text>, timeout_s}` | Types a command into the recorded shell (top-level `terminal:` block) and waits for output containing the text. |
| `terminal: {expect_exit: 0}` | Asserts the last command's exit status. |

## Outputs

| File | From |
|---|---|
| `media/<scene>.mp4`, `media/<scene>.vtt` | Each scene; captions from step captions |
| `media/<scene>-poster.jpg` | The scene's last frame |
| `media/stills/<scene>-<step id>.png` | Steps with `still: true` |
| `media/<scene>.json` | Recording metadata: SolidCraft version, date, the end check's result |

Translations: `script.<lang>.yaml` holds `{<scene>.<step id>: caption}` only.

## Status and what the recorder must check

- **The handle inventory.** `tools/handle-inventory.mjs` starts the desktop app on a private X
  display, walks every ribbon tab and panel (in a sketch too), opens the panels the scripts use
  and the dialog of every command the scripts open or the ribbon shows, and writes
  `build/handles/solidcraft-<version>.json` (`ui.handles` names, per dialog). The inventory
  isn't kept in the repository: make it for the release you work against (the linter reads
  `build/handles/`, or `$CRAFTLAB_HANDLES`, and skips the handle checks without one). It takes about
  20 minutes and restarts the app when a command leaves it in a state Escape can't undo. The
  linter then checks every script against the newest inventory: `open:` commands are on the
  ribbon (as a button, or a panel's menu row), `fill`/`choose`/`check` fields exist in that
  command's dialog, raw targets exist, and `expect:` uses check kinds. Run with
  `SOLIDCRAFT_APP=<desktop binary>`; Linux needs `libxkbcommon-x11` and `libxcb-xkb` (point
  `SOLIDCRAFT_LD_LIBRARY_PATH` at them if they aren't installed).
- **What the inventory can't see.** It records each dialog as it first opens. Fields that appear
  only after a choice or a pick (the Hole dialog's `Distance 1` once a face is picked, a joint's
  `Min`/`Max` once limits are on, the configuration table's rule editor) show as *unknown* until
  a dry run replays the scripts. Drawing commands (the drawing workspace's ribbon), the File menu
  and the render workspace aren't walked yet, so their `open:` lines are flagged as "not on the
  ribbon" although they may be. With 0.59.0: 597 `open:` lines (76 flagged), 695 dialog fields
  (310 unknown after fixing the 49 that were only label-versus-key mismatches), 287 raw targets
  (97 unknown).
- **The dry run: `tools/play-script.mjs`.** Replays each scene in the desktop app without video,
  resolves every target, checks every pick lands on what it names (`ui.inspect`'s hover), holds
  every `expect`, and runs the lesson's check at `end`. It stops a scene at its first failure and
  names the step and action. `--mvp` plays the lessons marked `mvp:` in curriculum.yaml,
  `--scene` one scene, `--json` writes the results, `--shots <dir>` a screenshot of each failure
  and, with `--step-shots`, one after every step. `--record <dir>` is the recorder. Scenes with
  `assistant` actions that need an agent end as *unsupported* until `agent: replay` exists.
  An `ok` that leaves its dialog open fails the scene there (a missing pick or a refused value)
  instead of at the next step.
  Each scene gets a freshly started app with an empty home (unless it continues the last one),
  since session state (a drop-down's scroll, the sketch camera, a Browser folder or dialog
  section left open) otherwise carries over and makes results depend on run order.
  With 0.68.0, 151 of the 198 scenes play; 38 end *unsupported* (the Assistant and terminal
  steps, `open … via: search`, `paper` targets, export save pickers, folder starts) and 9 don't:
  m1.dxf-trace (AutoConstrain has no "Add dimensions" setting), m7.sheet-cover hint-bead (no Bead
  command), m7.welded-frame hint-weld (the Weld panel can't pick yet), m10.scan-fit
  hint-deviation (no Point Cloud Deviation in the UI), m6.repair-import hint-auto (no Repair Part
  for that import), m4.copy-paste demo (the inline dimension editor drops the first edit after
  start), m9.bracket-drawing hint-check (`$view` for views `drawing.create` makes), and
  m8.gear-train's demo intermittently (Insert Gear's fields).
- **The recorder: `--record <dir>`.** Plays each scene with the app's agent cursor and the
  script's theme, grabs the X display (ImageMagick `import`) at 10 frames a second into ffmpeg,
  and writes `<dir>/<lesson>/<scene>.mp4` (H.264, with a full ffmpeg) or `.webm` (VP9, with the
  ffmpeg Playwright ships, which can't write MP4), the `.vtt` captions timed from the steps, a
  poster, stills of `still: true` steps and a metadata `.json`. A scene whose end check fails
  leaves no media. Update checks are off (`SOLIDCRAFT_UPDATE_CHECK=0`) so no update chip shows.
  With 0.59.0, 39 of the 49 MVP scenes record; m1.dxf-trace needs a redesign (AutoConstrain has
  no dialog and always adds dimensions), m3.heat-sink's demo fails intermittently (36 faces
  instead of 34 after the pattern), and the 7 Assistant scenes wait for `agent: replay`.
- **The web app** draws the same interface, so the same scripts should replay in the embedded
  web app through `window.solidcraft.request`. Not tried; the recorder targets the desktop app
  first.
- **The stand-in agent** (`agent: replay`) does not exist yet. Without it, the Assistant scenes
  can only be recorded live and kept when their end check passes.
