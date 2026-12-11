---
id: a2
title: Pointing, not describing
level: L2
after: [m1, m2, m3]
lessons:
  - five-picks
  - hole-review
---

## What this module teaches

How to tell the Assistant *which* face, edge or feature you mean by pointing at it instead of
describing it. Three ways, all desktop only:

- **Attach selection** (on by default): what is selected in the model goes with the message.
- **Pick context** and **`@`**: pick things into numbered pills in the text, so "make «1» match
  «2»" says which is which.
- **Hole review**: the Assistant proposes a hole and shows it; you correct the numbers in the
  review card and apply it yourself. **Show in model** then highlights what a message changed.

Both lessons are MVP. `five-picks` is the module's graded exercise from the curriculum ("make five
M3 edits by picking alone"); `hole-review` covers the review card and Show in model.

## Coming from another CAD tool

There is no equivalent in a classic CAD tool; the nearest habit is pre-selecting before you
start a command. Here the selection is context for a conversation. The agent receives each pick
with the names and numbers its tools take, plus its size and place, so it does not have to guess
from "the edge at the back". Coordinates typed into a prompt are the slow way; a pill is exact.

## Format notes

- **What "by picking alone" can grade.** The checker reads the design, not the conversation, so
  it can grade the *result* of the five edits (they are the M3 bracket's last five features) but
  not *how* they were made. A learner could do them by hand and pass. Whether pills were used is
  visible only in the Assistant's transcript (`assistant.read` over the control channel: user
  items carry the `«n: …»` marks and the picks). That is a method check, so it can only be
  advice, never a failure. `five-picks/check.yaml` uses a provisional `transcript` condition for
  that advice; it needs the desktop host and a read of the transcript, which `docs/
  checker-requirements.md` would have to allow (it is read-only).
- `after:` takes a list here (the curriculum says "M1–M3").
