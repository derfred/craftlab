# Acceptance checks for the shelf-bracket family: one row per family member, each built and
# measured headless. Usage: python3 ci/accept.py family.sc   (exit 0: every member passes)
import json, math, os, subprocess, sys, tempfile

DESIGN = sys.argv[1]
CLI = os.environ.get("SOLIDCRAFT_CLI", "solidcraft-cli")
# name: (arm length mm, shelf holes) -- the requirement table
FAMILY = {"B060": (60, 2), "B080": (80, 2), "B100": (100, 2),
          "B120": (120, 3), "B150": (150, 3), "B200": (200, 4)}
T, W, H = 5, 20, 60          # thickness, width, upright height (mm)

def expected_volume(arm, holes):
    return arm*W*T + T*W*H - T*W*T - math.pi*2.5**2*T - holes*math.pi*2**2*T

def measure(row):
    with tempfile.TemporaryDirectory() as d:
        s = os.path.join(d, "act.json"); o = os.path.join(d, "out.json")
        json.dump({"commands": [{"command": "config.activate", "params": {"row": row}}]}, open(s, "w"))
        r = subprocess.run([CLI, "eval", s, "--in", DESIGN, "--quiet", "--json-out", o],
                           capture_output=True, text=True)
        if r.returncode != 0:
            return None, r.stderr.strip().splitlines()[-1:] or ["eval failed"]
        return json.load(open(o)), []

failures = 0
for row, (arm, holes) in FAMILY.items():
    m, err = measure(row)
    problems = list(err)
    if m:
        bodies = m["bodies"]
        if len(bodies) != 1:
            problems.append("%d bodies" % len(bodies))
        else:
            b = bodies[0]
            size = [b["bbox"]["max"][i] - b["bbox"]["min"][i] for i in range(3)]
            if abs(size[0] - arm) > 0.01: problems.append("arm %.2f, want %d" % (size[0], arm))
            if abs(size[2] - H) > 0.01: problems.append("height %.2f, want %d" % (size[2], H))
            cyl = b["face_types"].get("cylinder", 0)
            if cyl != holes + 1: problems.append("%d holes, want %d + 1 wall hole" % (cyl, holes))
            v = expected_volume(arm, holes)
            if abs(b["volume_mm3"] - v) > v * 0.001: problems.append("volume %.1f, want %.1f" % (b["volume_mm3"], v))
    print("%s: %s" % (row, "ok" if not problems else "; ".join(problems)))
    failures += bool(problems)
sys.exit(1 if failures else 0)
