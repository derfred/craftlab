# Emulates the a9.planted-bug-report checks on a hand-in folder. Usage: python3 -I a9check.py DIR
import json, os, re, subprocess, sys, tempfile
D = sys.argv[1]
res = {}
def run(script):
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as f:
        json.dump(script, f); p = f.name
    r = subprocess.run(['solidcraft-cli', 'run', p, '--quiet'], capture_output=True, text=True)
    os.unlink(p)
    lines = r.stderr.splitlines()
    err = [l for l in lines if l.startswith('error:')]
    feat = [l.strip() for l in lines if l.startswith('  ')]
    return r.returncode, (err[0] if err else ''), feat
repro = json.load(open(os.path.join(D, 'repro.json')))
cmds = repro['commands']
rc, err, feat = run(repro)
m = re.match(r'error: step (\d+) \(([^)]+)\)', err)
step, cmd = (int(m.group(1)), m.group(2)) if m else (None, None)
shell_feature_failed = False
if rc != 0 and not m:
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as f:
        json.dump(repro, f); p = f.name
    subprocess.run(['solidcraft-cli', 'eval', p, '--allow-errors', '--quiet', '--json-out', p + '.out'], capture_output=True)
    ev = json.load(open(p + '.out')); os.unlink(p); os.unlink(p + '.out')
    shell_feature_failed = any(t['error'] and t['type'] == 'ShellFeature' for t in ev['timeline'])
res['reproduces'] = rc != 0
res['planted'] = cmd == 'solid.shell' or shell_feature_failed
res['minimal'] = len(cmds) <= 3
if step:
    rc2, _, _ = run({'commands': cmds[:step-1]})
    res['fails-at-the-step'] = rc2 == 0
b = json.load(open(os.path.join(D, 'boundary.json')))
ok = False
if step and b.get('step') == step:
    def at(v):
        s = json.loads(json.dumps(repro)); s['commands'][step-1]['params'][b['field']] = v; return run(s)[0]
    try:
        gap = float(str(b['fails_at']).split()[0]) - float(str(b['works_at']).split()[0])
    except Exception:
        gap = 99
    ok = at(b['works_at']) == 0 and at(b['fails_at']) != 0 and 0 < gap <= 0.5
res['boundary'] = ok
rep = open(os.path.join(D, 'report.md')).read()
res['template'] = all(h in rep for h in ('**Reproduced on:**', '### Steps', '### Expected', '### Actual', '### Attachments'))
res['version'] = re.search(r'Reproduced on:\*\* SolidCraft \d+\.\d+\.\d+', rep) is not None
body = err[len('error: '):] if m else (feat[0].split(': ', 1)[1] if feat else None)
res['actual-quoted'] = bool(body) and body in rep
res['privacy'] = re.search(r'(/home/|/Users/|[A-Z]:\\Users\\)', rep) is None
script_in_report = re.search(r'```json\s*(\{.*?\})\s*```', rep, re.S)
res['script-in-report'] = bool(script_in_report) and json.loads(script_in_report.group(1)) == repro
for k, v in res.items(): print('  %s: %s' % (k, 'pass' if v else 'FAIL'))
