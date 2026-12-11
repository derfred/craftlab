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
The shell feature fails because the wall is too thick. It happened in
/home/alice/clients/acme/battery-sled.sc after I changed the wall.

### Attachments
None needed: the script above reproduces it. No design files attached.
