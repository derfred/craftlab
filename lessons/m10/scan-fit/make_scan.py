# Writes scan.xyz: a synthetic scan of a 60 x 40 x 15 mm block with a 20 mm through hole at its
# centre, sampled on every face (about 1 point per 0.6 mm²), with normal noise of sigma 0.03 mm, then
# turned 12 deg about Z and moved to (100, 50, 0). Deterministic: seed 7. Run: python3 -I make_scan.py
import math, random
random.seed(7)
L, W, H, R = 60.0, 40.0, 15.0, 10.0
cx, cy = 30.0, 20.0
pts = []
def add(p, n):
    s = random.gauss(0, 0.03)
    pts.append((p[0]+n[0]*s, p[1]+n[1]*s, p[2]+n[2]*s))
dens = 1/0.6
def inhole(x, y): return (x-cx)**2 + (y-cy)**2 < R*R
# top and bottom
for z, nz in ((0, -1), (H, 1)):
    for _ in range(int(L*W*dens)):
        x, y = random.uniform(0, L), random.uniform(0, W)
        if not inhole(x, y): add((x, y, z), (0, 0, nz))
# sides
for _ in range(int(L*H*dens)):
    x, z = random.uniform(0, L), random.uniform(0, H); add((x, 0, z), (0, -1, 0))
    x, z = random.uniform(0, L), random.uniform(0, H); add((x, W, z), (0, 1, 0))
for _ in range(int(W*H*dens)):
    y, z = random.uniform(0, W), random.uniform(0, H); add((0, y, z), (-1, 0, 0))
    y, z = random.uniform(0, W), random.uniform(0, H); add((L, y, z), (1, 0, 0))
# hole wall (normals point into the hole, out of the material)
for _ in range(int(2*math.pi*R*H*dens)):
    a, z = random.uniform(0, 2*math.pi), random.uniform(0, H)
    add((cx+R*math.cos(a), cy+R*math.sin(a), z), (-math.cos(a), -math.sin(a), 0))
t = math.radians(12); c, s = math.cos(t), math.sin(t)
with open("scan.xyz", "w") as f:
    for x, y, z in pts:
        f.write("%.4f %.4f %.4f\n" % (c*x - s*y + 100, s*x + c*y + 50, z))
print(len(pts), "points")
