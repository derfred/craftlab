# A weak acceptance check: every row rebuilds into one body. It never looks at sizes, so a
# member with the wrong arm length or hole count passes.
import json, os, subprocess, sys, tempfile
DESIGN = sys.argv[1]
CLI = os.environ.get("SOLIDCRAFT_CLI", "solidcraft-cli")
bad = 0
for row in ["B060", "B080", "B100", "B120", "B150", "B200"]:
    with tempfile.TemporaryDirectory() as d:
        s = os.path.join(d, "a.json"); o = os.path.join(d, "o.json")
        json.dump({"commands": [{"command": "config.activate", "params": {"row": row}}]}, open(s, "w"))
        r = subprocess.run([CLI, "eval", s, "--in", DESIGN, "--quiet", "--json-out", o], capture_output=True)
        ok = r.returncode == 0 and len(json.load(open(o))["bodies"]) == 1
    print(row, "ok" if ok else "FAILED"); bad += not ok
sys.exit(1 if bad else 0)
