---
id: a7.benchmark
title: Benchmark two local models
module: a7
level: L2
minutes: 60
skills: [solidcraft-cli bench-assistant, reading a benchmark report, comparing models on a real task]
requires: [a7.local-model, a3.spec-to-part]
runs_in: [desktop]
start: blank
variants: [assistant]
hand_in:                     # provisional: the files the learner uploads, by pattern
  - {pattern: "bench-*.json", count: 2, what: "bench-assistant --json reports, one per model"}
  - {pattern: "a3-*.sc", count: 2, what: "the A3 bracket as each model left it"}
---

## Goal

Measure two local models the same way: SolidCraft's standard Assistant benchmark, then the A3
task (the bracket that must pass a change test). You hand in the two benchmark reports and the two
designs, and decide which model you'd use.

## Spec

Pick two local models with tool support (two different models, or one model in two
quantizations). For each:

1. Run the standard test with `solidcraft-cli bench-assistant` against the desktop app, all
   eleven tasks, and keep the JSON report.
2. In the Assistant, with the same model, run the A3 task: its prompt, from a new design, in a
   new chat, with your Custom instructions from A3. Save the design as `a3-<model>.sc`, whatever
   it looks like.

Hand in four files: `bench-<model>.json` twice and `a3-<model>.sc` twice. The check reads the
reports and grades both designs with A3's own check. A model that fails A3 is a result, not a
failure of this lesson.

## Steps

1. Save your work: each benchmark task replaces the open design.
2. Start the desktop app with a control port: `solidcraft --control 9271`.
3. In another terminal, for the first model:

   ```sh
   solidcraft-cli bench-assistant --connect 127.0.0.1:9271 \
     --base-url http://localhost:11434/v1 --model <first model> \
     --json bench-<first model>.json --markdown bench-<first model>.md
   ```

   It adds the endpoint as an agent named "bench", runs each task in a new chat with All
   permissions, checks the design after each, and puts your permission setting back at the end.
   Each turn may take up to 300 s (`--timeout-s`).
4. Read the Markdown: a pass or a failure category per task ("wrote the call as text", "wrong
   arguments", "only talked", …).
5. Repeat for the second model.
6. For each model: **New design**, open the Assistant, choose the endpoint, **New chat**, send
   A3's prompt (lesson `a3.spec-to-part`), wait, and save as `a3-<model>.sc`.
7. Upload the four files and run the check. Then answer for yourself: which model would you use,
   for what, and what did the A3 task show that the eleven benchmark tasks didn't?

## Hints

### Concept

The benchmark's tasks are small and fixed, so two runs are comparable. A3 is closer to real work:
a part with parameters and a change test. A model can pass ten benchmark tasks and still build a
static bracket.

### Command

`solidcraft-cli bench-assistant --help`. `--tasks 1,2,5` runs a few tasks while you set things
up; the graded reports need all eleven.

### Show me

[Watch one benchmark task run](script:demo)

## With the Assistant

This lesson is the Assistant variant: step 6.

## Format notes

- The curriculum says "benchmark two local models on the A3 task", but `bench-assistant` runs
  only its eleven fixed tasks (standard test v1, embedded in the CLI: "Changing a prompt or a rule
  makes it another test"); there is no option for a custom task. The lesson therefore asks for
  both: the benchmark reports and the A3 task by hand, graded with A3's check.
- New check kinds: `artifact` items read uploaded files (JSON fields, a pattern, a count, fields
  that must differ between files), and `artifact_design` grades an uploaded `.sc` with another
  lesson's check.yaml (`with_check: a3.spec-to-part`) and **records** the result
  (`require: graded`) instead of requiring a pass. The check runs headless with `solidcraft-cli`
  on the uploaded files; nothing reads the app.
- `hand_in:` in the front matter (provisional) lists what the learner uploads, so the page can
  show the upload slots.
- No reference.json or wrong/*.json: there's no design to build. The report checks are proved by
  `fixtures/` (trimmed bench reports: the fields the check reads, without each task's designs and
  conversation). The fixture list in check.yaml points at folders, not command scripts.
- No by-hand variant (`variants: [assistant]`).
