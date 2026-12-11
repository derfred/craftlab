---
id: a2.hole-review
title: Review a hole before it is cut
module: a2
level: L2
minutes: 20
skills: [hole review card, correcting an agent's proposal, Show in model, Attach selection]
requires: [a2.five-picks, m3.heat-sink]
runs_in: [desktop]
start: start.json
variants: [assistant]
---

## Goal

Add two mounting holes to a heat sink through the Assistant's hole review: point at the place,
let the agent propose the hole, check and correct its numbers in the review card, and apply it
yourself. Then use **Show in model** to see what the message changed.

## Coming from another CAD tool

The review card is a preview you own: the agent proposes, the viewport shows the cut without
changing the design, and nothing happens until you click **Apply**. It is the Assistant's
equivalent of a feature dialog with a live preview, filled in by someone else.

## Spec

The start file is a heat sink: a 58 × 50 × 5 mm base with eight 2 mm fins at an 8 mm pitch, the
first fin at x = −29 … −27. The gaps between fins are 6 mm wide; the first gap is centred at
x = −24.

Add two Ø3.4 mm through holes (M3 clearance) in the base, between fins:

- one in the first gap from −X, at (−24, +20), and
- one in the last gap, at (+24, −20),

so the two sit on a diagonal. Nothing else changes.

## Steps

1. Open the start file and the Assistant. Leave **Attach selection** on.
2. Click the base's top face in the first gap from the left, near its back end. Then ask:

   ```prompt
   Propose a Ø3.4 through hole on the selected face, centred in that gap between the fins,
   20 mm behind the centre line. Show it for review before cutting.
   ```

3. A review card appears with **X**, **Y**, **Z**, **Diameter** and **Depth**, and the viewport
   shows the cut. Check each number against the spec: the agent picks the gap's centre from your
   click, which is rarely exact. Correct X to −24 and Y to 20 if needed; leave Depth empty for a
   through hole. Click **Apply**.
4. Do the same for the second hole at (+24, −20).
5. Under the answer, click **Show in model**: the features the message added light up. Click
   **Hide highlight**.
6. Run the check.

## Hints

### Concept

The agent can't see exactly where you clicked inside a face, only which face. The numbers in the
card are its proposal; you are the reviewer.

### Command

The review card's **Apply** and **Cancel**; **Show in model** and **Hide highlight** under an
answer that changed the design.

### Show me

[Watch a hole proposed, corrected and applied](script:demo)

## With the Assistant

This lesson is the Assistant variant. If the agent cuts the hole straight away instead of
proposing it, say "propose it for review first" and undo its message.

## Format notes

- **Self-assessed step.** Show in model changes nothing in the design, so the check can't see
  it. Added a provisional `self_assess` item to check.yaml (a tick box the learner sets, stored
  with progress, never failing the lesson).
- **The review card's handles** are `agent_chat:hole_review:{x,y,z,diameter,depth}` and
  `agent_chat:hole_review:apply` in the source; used as script targets.
