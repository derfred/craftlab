---
id: m8.robot-arm-urdf
title: A three-joint arm exported as URDF
module: m8
level: L4
minutes: 50
skills: [open-chain joints, joint limits, joint dynamics, inverse kinematics drag, URDF export]
requires: [m8.hinged-lid]
runs_in: [desktop]
start: blank
variants: [by-hand, assistant]
hand_in:
  kind: folder
  accept: [arm.urdf, "*.stl"]
  runs_learner_code: false
---

## Goal

Build a three-joint arm (waist, shoulder, elbow), give each joint its limits and the effort and
speed a simulator should use, and export it as a URDF robot. The check reads both the design and
the URDF file you hand in.

## Coming from another CAD tool

URDF describes a robot as a tree of links joined by joints, in metres and radians, with each
joint's frame given relative to its parent. SolidCraft writes it from the assembly: each
component becomes a link with its mesh, mass and inertia, each joint a URDF joint, grounded parts
a fixed joint to `base_link`. Limits come from the joints' limits; effort and velocity come from
**Joint Dynamics**, and a joint without them gets the export's defaults (1000 and 10), which a
simulator will take literally. A revolute joint without limits is written as `continuous`.

## Spec

| Component | Body | Size and place (mm) |
|---|---|---|
| `Base` (grounded) | cylinder | Ø80 × 20, on the XY plane at the origin |
| `Turret` | cylinder | Ø50 × 40, z 20…60 |
| `Upper arm` | box | 20 × 20 × 120, centred on the Z axis, z 60…180 |
| `Forearm` | box | 100 × 16 × 16, x −8…92, centred on y = 0 and z = 180 |

| Joint | Between | Axis through | Limits (deg) | Effort | Velocity |
|---|---|---|---|---|---|
| `Waist` | Base, Turret | (0, 0, 20) along Z | −170 … 170 | 30 N·m | 1 rad/s |
| `Shoulder` | Turret, Upper arm | (0, 0, 60) along Y | −90 … 90 | 20 N·m | 1.5 rad/s |
| `Elbow` | Upper arm, Forearm | (0, 0, 180) along Y | −135 … 135 | 10 N·m | 2 rad/s |

Export the arm as `arm.urdf` (File › Export URDF…, meshes next to it) with the arm in the pose
above, and hand in the folder.

## Steps

These are not graded, but do them before you export:

1. Drag the forearm's tip in the viewport: the drag solves all three joints at once (inverse
   kinematics). Try to reach (60, 0, 120).
2. Drive every joint back to 0 (Drive Joints): a URDF has no starting pose, so the export is the
   same either way, but the design you save should be in its reference pose.

## Hints

### Concept

An open chain: each joint joins a link to the one before it, and only the base is grounded. Give
both origins of each joint the same point and axis with Flip on. Effort and velocity are joint
properties, set once per joint; they don't change how the design moves.

### Command

Assemble › As-Built Joint (Revolute, Limits), since the parts already sit in place. Right-click a
joint › Edit Joint, Dynamics section. File › Export URDF…, or Export URDF with Options from command
search.

### Show me

[Watch a joint get its limits and dynamics](script:hint-dynamics) ·
[Watch the export](script:hint-export)

## With the Assistant

```prompt
Build the three-joint arm in this lesson's spec (components Base, Turret, Upper arm, Forearm;
revolute joints Waist, Shoulder and Elbow with the limits in the table), set each joint's
dynamics (effort and velocity from the table), and export it as arm.urdf with its meshes next
to it.
```

Check the agent's URDF against `urdf-joints` before you trust it: agents often leave a joint
without limits, which the export writes as a continuous joint.

## Stretch

Add a gripper jaw on a slider at the forearm's tip and export again with motion links written as
`<mimic>`.

## Format notes

- `artifact` with `as: urdf`: the checker parses the URDF, walks the joint tree to get
  each joint's world position and axis at zero, and converts metres and radians to the lesson's
  mm and degrees. The folder is handed in because the meshes sit next to the `.urdf`.
- Exporting headless from the design (`solidcraft-cli run --in arm.sc --out arm.urdf`) gives the
  same file when the export options are the defaults, so the checker could produce it itself;
  grading the learner's own file also grades that they found and used the export, and catches
  options such as mesh prefix or `<mimic>`. Both are listed: `urdf-joints` reads the handed-in
  file, `dynamics` reads the design.
- `## Steps` in a modelling lesson: the inverse-kinematics drag is worth doing but changes the
  design (`joint.reach` moves the joints), so the checker cannot run it read-only and it is not
  graded.
