---
id: a9.plugin-check
title: Check a plugin before you install it
module: a9
level: L3
minutes: 20
skills: [plugin manifest, plugin permissions, plugin check, plugin test]
requires: [a9.planted-bug-report]
runs_in: [desktop]
start: folder:start/plate-maker
variants: [by-hand, assistant]
hand_in:
  kind: folder                # plate-maker/
  accept: [plugin.json, plate-maker.wasm]
  runs_learner_code: true     # plugin test runs the plugin
---

## Goal

You've been sent a small plugin, Plate Maker, that adds a square plate from a ribbon button. Before
installing it, run SolidCraft's own package check, read what it refuses and why, and fix the
manifest until the check passes. Plugins are experimental in SolidCraft; this lesson only teaches
the safe habit, not plugin development.

## Coming from another CAD tool

Add-ins in other CAD tools usually run with your full user rights. A SolidCraft plugin is a
WebAssembly component that can call only the commands its manifest lists, never the network, and
reach files only through folders you grant. `solidcraft-cli plugin check` reads a package the way
Install does, without running any of its code, and lists each problem with the field, what is
wrong and how to fix it.

## Spec

`start/plate-maker/` holds `plugin.json` and `plate-maker.wasm`. Fix `plugin.json` so that
`solidcraft-cli plugin check plate-maker --json` reports `"ok": true`, without changing what the
plugin does: same id, same entry `plate`, same commands, same input fields. Then run
`solidcraft-cli plugin test plate-maker` and hand in the folder.

The check reports one problem at a time: fix it, run it again.

## Hints

### Concept

A manifest says three things: which host interfaces the plugin uses (`capabilities`), which
commands it may call (`runtime.commands`), and what else it asks for (`runtime.permissions`).
SolidCraft refuses some requests outright, whatever you approve.

### Command

`solidcraft-cli plugin check plate-maker --json`; each problem's `fix` says what to write. The
user guide's Writing a plugin chapter has the manifest's fields.

### Show me

[Watch the check run](script:demo)

## With the Assistant

```prompt
Run solidcraft-cli plugin check on the plate-maker folder with --json. For each problem, change
plugin.json as its fix says, and run the check again until it reports ok. Don't change the
plugin's id, entries, commands or input schema, and don't touch the .wasm file. Then run
solidcraft-cli plugin test plate-maker and tell me the result.
```

What to look for: an agent may "fix" the network refusal by adding a folder grant or a command
group it doesn't need. The only right fix is to remove `net`.

## Format notes

- **Not verified end to end.** `plate-maker.wasm` must be built from the plugin walkthrough in
  SolidCraft's user guide (`docs/book/src/dev/plugins.md`, its `plate-maker-src` crate, MIT OR
  Apache-2.0) for SolidCraft's WIT version; no wasm toolchain was set up here. With a stand-in file
  instead of a component, `plugin check` on 0.59.0 reported the manifest problems in this order:
  `capabilities` ("a plugin with a runtime needs the commands capability"), then
  `runtime.permissions.net` ("asks for network access (net)"), then, with both fixed, only the
  stand-in's own `package` problem (component parsing failed). So the two planted problems and
  their order are confirmed; `ok: true` on the reference is not.
- `start: folder:start/plate-maker` (provisional): the start is a folder handed to the learner,
  not a design. Hand-in and fixtures are folders too.
- `plugin check` stops at the first error in a pass, so "one problem at a time" is the real
  behaviour, not a teaching device.
- Plugin work is on hold upstream; this lesson should be dropped or rewritten if the manifest
  format changes. The nightly run (`plugin check` on `reference/`) would show it.
