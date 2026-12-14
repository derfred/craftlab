**Reproduced on:** SolidCraft 0.59.0 (release, solidcraft-cli), Linux x86_64

### Steps
1. Box, 60 × 12 × 25 mm, corner at the origin.
2. Shell, removing the top face, wall 6 mm.

Minimal script, pasted here as text so nothing needs attaching (`solidcraft-cli run repro.json`):

```json
{"commands":[
  {"command":"solid.box","params":{"length":60,"width":12,"height":25,"corner":[0,0,0]}},
  {"command":"solid.shell","params":{"faces":[[30,6,25]],"thickness":6}}
]}
```

### Expected
The shell fails, since two 6 mm walls fill the 12 mm width, and the message names the thickest
wall that fits (just under 6 mm, half the width), as Fillet names the largest radius that fits.

### Actual
The shell fails without naming a wall that would fit:

```text
error: step 2 (solid.shell): invalid input: shell: the wall may be too thick: no room for a cavity could be shown inside the body: a wall of 6 mm needs a point more than 6.00005 mm in from the faces the wall follows (the wall and half the kernel's resolution); the deepest point the search found is 6 mm in; try a thinner wall
```

Every time (3 of 3 runs). Boundary: a wall of 5.99 mm builds (volume 17981.74 mm³, as computed by
hand: 18000 − 48.02 × 0.02 × 19.01 = 17981.74); 6 mm fails. In the original design it showed up as
the Hollow feature failing after `wall` was changed from 2 mm to 6 mm; its history as a script
(`solidcraft-cli script`) fails the same way.

### Attachments
None needed: the script above reproduces it. No design files attached.
