# The metro: trains on rubber tyres, the driver's desk, the vault of the tunnels
# and what stands in the stations. Sizes follow src/jeu/metro.js.
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from atelier import *
B = lambda c: mat('body', c)
M = lambda c=0xc4c8ca: mat('metal', c)
G = lambda c=0xffffff: mat('glow', c)
DARK = lambda c=0x12161b: mat('verre', c)
BLUE, WHITE, INK, GREY, SEAT = 0x0a5fb4, 0xf1f2f2, 0x1b1d20, 0xc9ccce, 0x2467a8
CAR, DOORS, DOOR = 16.6, (-5.2, 0, 5.2), .8
E = CAR / 2 - .12
TAU = math.tau

# Cut a large face in tiles, so that the shadows baked in its corners stay there.
def dice(o, step, axes=(0, 1, 2)):
    b = bmesh.new(); b.from_mesh(o.data)
    for a in axes:
        v = [q.co[a] for q in b.verts]; lo, hi = min(v), max(v); n = int((hi - lo) / step)
        for i in range(1, n + 1):
            no = [0, 0, 0]; no[a] = 1; co = [0, 0, 0]; co[a] = lo + (hi - lo) * i / (n + 1)
            bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=co, plane_no=no, dist=1e-5)
    b.to_mesh(o.data); b.free(); return o
# A profile [(x, z)…] drawn out along Y; `thick` gives it a back.
def extrude(profile, y0, y1, m, smooth=True, closed=False, n=1):
    P = len(profile); v = [(x, y0 + (y1 - y0) * j / n, z) for j in range(n + 1) for x, z in profile]; f = []
    for j in range(n):
        for i in range(P if closed else P - 1): a, b = j * P + i, j * P + (i + 1) % P; f.append((a, b, b + P, a + P))
    if closed: f += [tuple(range(P)), tuple(range(n * P, n * P + P))[::-1]]
    o = mesh(v, f, m, smooth=smooth); return normals(o) if closed else o
def facing(o, to):  # a sheet turned so that its middle looks towards a point
    me = o.data; p = min(me.polygons, key=lambda p: abs(p.center.x))
    if p.normal.dot(Vector(to) - p.center) < 0: me.flip_normals()
    return o
def ring(w, h, r, n=5):  # a rounded rectangle, as points
    return [(sx * (w / 2 - r) + r * math.cos(a + k * math.pi / 2 / n), sz * (h / 2 - r) + r * math.sin(a + k * math.pi / 2 / n)) for sx, sz, a in ((1, 1, 0), (-1, 1, math.pi / 2), (-1, -1, math.pi), (1, -1, math.pi * 1.5)) for k in range(n + 1)]
# A frame around a rounded opening, in the plane of X or of Y.
def frame(at, w, h, r, t, d, m, axis='x', n=5):
    a, b = ring(w, h, r, n), ring(w + 2 * t, h + 2 * t, r + t, n); N = len(a); v = []
    for loop, off in ((a, -d / 2), (b, -d / 2), (b, d / 2), (a, d / 2)):
        for u, z in loop: v.append((off, u, z) if axis == 'x' else (u, off, z))
    f = [(j * N + i, j * N + (i + 1) % N, (j + 1) % 4 * N + (i + 1) % N, (j + 1) % 4 * N + i) for j in range(4) for i in range(N)]
    return move(normals(mesh(v, f, m)), at)
# A plate across X with a rounded window through it.
def pane(x, y, z0, z1, t, l, m, hole=None, r=.1):
    o = box(x, y, (z0 + z1) / 2, t, l, z1 - z0, m, 0, smooth=False)
    if hole:
        w, h, zc = hole; k = extrude([(u, v) for u, v in ring(w, h, r)], -.3, .3, m, closed=True)
        cut(o, move(k, (x, y, zc), (0, 0, math.pi / 2)))
    return o

ROOF = [(1.25, 1.98), (1.25, 2.1), (1.225, 2.24), (1.15, 2.36), (1.0, 2.45), (.78, 2.5), (.4, 2.53), (0, 2.54)]
CEIL = [(1.18, 2.0), (1.165, 2.1), (1.1, 2.19), (.95, 2.25), (.72, 2.28), (.66, 2.29), (.44, 2.29), (.38, 2.3), (0, 2.31)]
both = lambda p: p + [(-x, z) for x, z in p[::-1][1:]]

def seat(at, turn):  # a shell on a bracket, its back to the wall at +Y
    side = [(-.45, .4), (-.455, .435), (-.42, .452), (-.3, .44), (-.16, .432), (-.09, .46), (-.055, .55), (-.035, .74), (-.02, .93), (0, .955), (.012, .93), (.012, .5), (-.03, .41), (-.1, .395)]
    n = len(side); v, f = [], []
    for x, k in ((-.222, .9), (-.205, 1), (-.1, 1.0), (.1, 1.0), (.205, 1), (.222, .9)):
        dip = .016 if abs(x) < .15 else 0
        for y, z in side: v.append((x, y if k == 1 else -.2 + (y + .2) * .95, (z if k == 1 else .6 + (z - .6) * .97) - (dip if z < .5 and y < -.12 else 0)))
    for j in range(5):
        for i in range(n): a, b = j * n + i, j * n + (i + 1) % n; f.append((a, b, b + n, a + n))
    f += [tuple(range(n)), tuple(range(5 * n, 6 * n))[::-1]]
    s = normals(mesh(v, f, B(SEAT)))
    pad = box(0, -.25, .452, .33, .27, .02, B(0x1a4f86), .01, 1)
    return move(join([s, pad, box(0, -.13, .34, .08, .24, .1, B(0x7d8286), .01, 1)]), at, (0, 0, turn))

def wheels(y):
    o = [box(0, y, -.52, 1.5, 2.1, .2, B(0x26292d), .04, 1)]
    for a in (-.72, .72):
        o.append(cylinder((0, y + a, -.52), .07, 1.9, B(0x3a3d41), 8, (0, math.pi / 2, 0)))
        for s in (-1, 1): o.append(lathe([(.16, -.1), (.2, -.14), (.37, -.14), (.42, -.09), (.42, .09), (.37, .14), (.2, .14), (.16, .1)], B(0x17181a), 14, (s * .96, y + a, -.52), (0, math.pi / 2, 0)))
    return o
# The car without its two ends, which change where a cab stands.
def voiture():
    o = [dice(box(0, 0, -.05, 2.4, E * 2, .1, B(0x5b6168), 0, smooth=False), .8, (0, 1)), box(0, 0, -.34, 1.9, E * 2 - 5.4, .44, B(0x202225), .05, 1)]
    for s in (-1, 1): o.append(box(s * .7, 0, .002, .03, E * 2 - .2, .006, B(0x82888e), 0, smooth=False))
    o.append(extrude(both(ROOF), -E, E, B(0xe4e6e7), n=8)); facing(o[-1], (0, 0, 9))
    o.append(extrude(both(CEIL), -E, E, B(0xe9eaea), n=12)); facing(o[-1], (0, 0, 0))
    for y in (-5.4, 5.4, 0): o.append(box(0, y, 2.58, 1.3, 2.3, .12, B(0xb9bdc0), .05, 1))
    for y in np.arange(-7, 7.1, 1.4): o.append(box(0, y, 2.3, .5, .7, .02, B(0xb4b8bb), .008, 1)); o += [box(0, y + d, 2.288, .44, .03, .008, B(0x5f6468), 0, smooth=False) for d in (-.24, -.12, 0, .12, .24)]
    parts = [(-E, DOORS[0] - DOOR, -7.1, 2), (DOORS[0] + DOOR, -DOOR, -2.6, 3.4), (DOOR, DOORS[2] - DOOR, 2.6, 3.4), (DOORS[2] + DOOR, E, 7.1, 2)]
    for s in (-1, 1):
        o.append(box(s * .55, 0, 2.283, .16, E * 2 - .5, .02, G(), .006, 1))
        for a, b, m, w in parts:
            l, hole = b - a, (w - .16, .98, 1.42)
            o += [dice(pane(s * 1.19, (a + b) / 2, 0, 2.02, .03, l, B(GREY), hole), .5, (1, 2)), pane(s * 1.235, (a + b) / 2, .86, 1.975, .03, l, DARK(), hole)]
            o += [box(s * 1.235, (a + b) / 2, .4, .035, l, .94, B(WHITE), .008, 1), box(s * 1.25, (a + b) / 2, .2, .02, l, .2, B(BLUE), .004, 1)]
            o.append(frame((s * 1.19, m, 1.42), w - .16, .98, .1, .035, .06, B(0x3b4046)))
            if abs(m) < 5:  # seats between the doors; those of the ends come with them
                for i in range(7): o.append(seat((s * 1.165, m + (i - 3) * .468, 0), -s * math.pi / 2))
                for e in (-1, 1): o += post(s, m + e * 1.72, -e)
                o.append(box(s * 1.165, m, 2.04, .03, 2.9, .22, B(0xd7dadb), .01, 1))
                for i, c in enumerate((0xe7c25c, 0x3f7d5a, 0xc8452f, 0x2f6f8f)): o += [box(s * 1.147, m + (i - 1.5) * .7, 2.04, .01, .62, .17, B(c), .004, 1), box(s * 1.141, m + (i - 1.5) * .7 - .1, 2.055, .004, .3, .035, B(0xf4f1e8), 0, smooth=False)]
        for d in DOORS:
            o += [box(s * 1.19, d, 2.12, .05, DOOR * 2, .2, B(0xd7dadb), .01, 1), box(s * 1.235, d, 2.05, .03, DOOR * 2, .12, DARK(), .004, 1), box(s * 1.158, d, 2.1, .014, .9, .035, G(0xffb84a), .004, 1)]
            o += [dice(box(s * 1.02, d, .006, .34, DOOR * 2, .012, B(0xe5bd3c), .003, 1), .5, (1,))] + [box(s * 1.02, d + i * .16, .014, .28, .03, .006, B(0xb08f28), 0, smooth=False) for i in range(-4, 5)]
            for e in (-1, 1): o += [box(s * 1.2, d + e * (DOOR + .02), 1.02, .1, .05, 2.04, B(0x3b4046), .015, 1)]
        o.append(tube([(s * .5, y, 2.06) for y in (-5.95, 0, 5.95)], .018, M(), 8))
        for y in np.linspace(-5.9, 5.9, 7): o.append(tube([(s * .5, y, 2.06), (s * .5, y, 2.3)], .012, M(), 6))
        for y in np.arange(-5.52, 5.6, .92): o += strap(s * .5, y)
    for y in (-5.2, 5.2): o += wheels(y)
    return o
def strap(x, y):
    return [box(x, y, 1.97, .012, .03, .16, B(0x2b2f33), .004, 1), tube([(x + .0, y + math.cos(a) * .062, 1.84 + math.sin(a) * .055) for a in np.linspace(0, TAU, 9)], .011, B(0xe5bd3c), 5, caps=False)]
def post(s, y, e):  # the curved bar and its screen, where the seats end
    return [tube([(s * .74, y, .03), (s * .72, y, .5), (s * .7, y, 1.2), (s * .68, y, 1.8), (s * .62, y, 2.15), (s * .5, y, 2.3)], .019, M(), 8), box(s * .96, y, .72, .42, .022, .78, B(0x3a6f9c), .01, 1), tube([(s * .74, y, 1.14), (s * 1.0, y, 1.16), (s * 1.17, y, 1.16)], .014, M(), 6)]
# The end at +Y of a car that leads to another: seats, and the gangway.
def bout():
    o = []
    for s in (-1, 1):
        for i in range(4): o.append(seat((s * 1.165, 7.02 + (i - 1.5) * .468, 0), -s * math.pi / 2))
        o += post(s, 6.05, 1) + strap(s * .5, 6.44) + strap(s * .5, 7.36) + [tube([(s * .5, 5.95, 2.06), (s * .5, 7.7, 2.06), (s * .5, 7.78, 2.1), (s * .5, 7.8, 2.3)], .018, M(), 8)]
        o.append(box(s * 1.01, E - .05, 1.02, .38, .16, 2.04, B(0xd0d3d5), .05, 2))
    o += [box(0, E - .05, 2.17, 2.3, .16, .3, B(0xd0d3d5), .05, 2), box(0, E - .135, 2.17, 1.96, .02, .25, B(INK), .01, 1)]
    for i in range(4): o.append(frame((0, E + .03 + i * .045, 1.05), 1.66 + (i % 2) * .05, 2.0 + (i % 2) * .05, .12, .07, .05, B(0x2e3237 if i % 2 else 0x454a50), 'y', 3))
    o.append(box(0, E + .08, -.03, 1.6, .3, .06, B(0x4a4f55), 0, smooth=False))
    return o
def leaf():  # one door leaf, closed at y=0, seen from both sides
    w = DOOR - .02; o = [pane(0, 0, 0, 2.0, .04, w, B(0xe3e5e6), (w - .24, .98, 1.38), .09), frame((0, 0, 1.38), w - .24, .98, .09, .03, .055, B(0x2b2f33)), box(0, 0, .2, .046, w - .004, .2, B(BLUE), .003, 1)]
    return o + [box(0, e * (w / 2 - .008), 1, .05, .018, 2.0, B(0x17181a), .004, 1) for e in (-1, 1)]

# ——— The nose. Its face is a height over (x, z), which the desk sees from inside.
def width(z): return float(np.interp(z, [-.75, -.4, 0, 1.98, 2.1, 2.24, 2.36, 2.45, 2.5, 2.54], [1.05, 1.2, 1.25, 1.25, 1.25, 1.225, 1.15, 1.0, .78, .5]))
def bulge(u, z): return .46 * (1 - abs(u) ** 3.2) ** .6 * (1 - .5 * max(0, (z - .95) / 1.6) ** 1.5) * (1 - .25 * max(0, (.3 - z)) ** 1.2)
def through(lo, hi, marks, step):  # even steps that fall on every mark
    p = [lo, *marks, hi]; return np.array([a + (b - a) * i / k for a, b in zip(p, p[1:]) for k in [max(1, round((b - a) / step))] for i in range(k)] + [hi])
def skin(pick, m, inside=0):
    Z = through(-.72, 2.53, (-.12, .06, .34, .44, .98, 2.02, 2.08, 2.32), .13); U = through(0, 1, (.62, .8, .93), .09); U = np.concatenate((-U[:0:-1], U)); nu, nz = len(U) - 1, len(Z) - 1
    v = [(u * (width(z) - inside), bulge(u, z) - inside, z) for z in Z for u in U]; f = []; ix = []
    for j in range(nz):
        for i in range(nu):
            k = pick((U[i] + U[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2)
            if k is None: continue
            a = j * (nu + 1) + i; q = (a, a + 1, a + nu + 2, a + nu + 1); f.append(q if inside else q[::-1]); ix.append(k)
    return mesh(v, f, *m, index=ix)
glass = lambda u, z: abs(u) < .93 and .98 < z < 2.02
def nose():
    def pick(u, z): return 1 if glass(u, z) or 2.08 < z < 2.32 and abs(u) < .8 else 2 if .06 < z < .34 or abs(u) > .62 and .34 <= z < .44 else 3 if z < -.12 else 0
    o = [skin(pick, (B(WHITE), DARK(), B(BLUE), B(0x24272b)))]
    for s in (-1, 1): o += [tube([(s * .2, bulge(.16, 1.06) + .012, 1.04), (s * .52, bulge(.42, 1.5) + .012, 1.55)], .01, B(0x0a0b0c), 5), box(s * .9, bulge(.72, .62) - .02, .62, .42, .05, .17, B(0x1b1d20), .03, 2, (0, 0, -s * .42))]
    o += [box(0, .3, -.55, .5, .5, .2, B(0x17181a), .05, 1), dice(box(0, -2.1, 1.05, 2.36, .06, 2.1, B(0xd4d7d9), .005, 1), .6, (0, 2)), box(0, -2.145, 1.02, .8, .05, 2.02, B(0x8b9196), .02, 1), box(.3, -2.18, 1.05, .03, .04, .16, M(), .01, 1), box(-.75, -2.14, 1.5, .5, .02, .66, B(0xf3c14b), .01, 1), box(-.75, -2.155, 1.6, .38, .01, .2, B(0xc8452f), .004, 1)]
    return o
def phare(): return [box(0, 0, 0, .34, .04, .1, G(), .03, 2)]
# The same nose from the driver's seat.
def poste():
    L = B(0x464c53); o = [skin(lambda u, z: None if glass(u, z) else 0, (L,), .05)]
    rim = [(u, z) for u, z in [(-.93, .98), (0, .98), (.93, .98), (.93, 1.5), (.93, 2.02), (0, 2.02), (-.93, 2.02), (-.93, 1.5), (-.93, .98)]]
    pts = []
    for (u0, z0), (u1, z1) in zip(rim, rim[1:]):
        for t in np.linspace(0, 1, 7)[:-1]: u, z = u0 + (u1 - u0) * t, z0 + (z1 - z0) * t; pts.append((u * (width(z) - .05), bulge(u, z) - .05, z))
    o.append(tube(pts + [pts[0]], .028, B(0x16181b), 6))
    # A desk that curves around: a slope of instruments over a rounded lip.
    v, f, ix, N = [], [], [], 24; P = [(-.62, .62), (-.64, .8), (-.62, .855), (-.57, .875), (-.3, .9), (-.05, 1.0), (.08, 1.03), (.3, 1.0)]
    for i in range(N + 1):
        x = -1.14 + 2.28 * i / N; c = -.2 * (abs(x) / 1.14) ** 2.4
        for k, (y, z) in enumerate(P): v.append((x, min(y + (c if k < 6 else 0), bulge(x / 1.25, z) - .06), z))
    for i in range(N):
        for k in range(len(P) - 1): a = i * len(P) + k; f.append((a, a + len(P), a + len(P) + 1, a + 1)); ix.append(0 if k < 3 else 1)
    o += [mesh(v, f, B(0x1c1f23), B(0x30353b), index=ix), box(0, -.45, .35, 2.1, .12, .7, B(0x24282d), .04, 1)]
    tilt = .36
    def on(x, y): return (x, y, .9 + (y + .3) * .4 + .008)
    # The middle screen's picture is drawn by the game: here, only its bezel.
    o += [box(0, -.17, .97, .5, .24, .03, B(0x0c0e10), .02, 2, (tilt, 0, 0))]
    for s in (-1, 1): o += [box(s * .42, -.17, .965, .26, .2, .026, B(0x0c0e10), .015, 2, (tilt, 0, 0)), box(s * .42, -.172, .98, .22, .16, .004, G(0x123a52), .004, 1, (tilt, 0, 0))]
    for i in range(3): o += [box(-.49 + i * .07, -.17, .984, .05, .11 - .03 * i, .004, G((0x5fe08a, 0x5fe08a, 0xffb84a)[i]), .002, 1, (tilt, 0, 0))]
    for i in range(3): o += [box(.42, -.215 + i * .05, .965 + i * .019, .17 - i * .04, .018, .004, G(0x8fd0ff), .002, 1, (tilt, 0, 0))]
    for i, c in enumerate((0x5fe08a, 0xffb84a, 0x4db4ff, 0xf1f2f2, 0xff5a48)): x = -.28 + i * .14; o += [cylinder((x, -.4, .895), .022, .02, M(0x8d9296), 10, (.1, 0, 0), .004), cylinder((x, -.4, .906), .015, .012, G(c), 10, (.1, 0, 0), .003)]
    o += [cylinder((-.72, -.42, .89), .05, .02, B(0xe5bd3c), 14, (.1, 0, 0), .004), lathe([(.022, 0), (.022, .03), (.048, .04), (.05, .055), (.035, .07), (.001, .074)], B(0xd9372b), 14, (-.72, -.42, .9), (.1, 0, 0), caps=False)]
    o += [box(.58, -.42, .89, .11, .25, .024, B(0x0c0e10), .012, 2, (.09, 0, 0))]  # the slot of the lever
    o += [tube([(-.95, -.35, .9), (-.95, -.34, 1.05), (-.9, -.38, 1.15), (-.82, -.46, 1.17)], .01, B(0x17181a), 6), lathe([(.012, -.03), (.02, -.02), (.02, .03), (.001, .04)], B(0x17181a), 8, (-.81, -.47, 1.17), (1.1, 0, 0))]
    o += [box(0, -.02, 2.16, 1.7, .3, .1, B(0x30353b), .04, 2)] + [box(x, -.14, 2.1, .3, .02, .008, G(0xfff0cf), .003, 1) for x in (-.5, .5)]
    for s in (-1, 1): o += [box(s * .62, -.1, 2.02, .46, .012, .11, B(0x1b1e22), .02, 2, (.5, 0, 0))]
    return o
def lever(): return [tube([(0, 0, 0), (0, 0, .09), (0, -.005, .13)], .012, M(), 8), lathe([(.001, .1), (.03, .112), (.042, .14), (.036, .168), (.001, .18)], B(0xd9372b), 14, caps=False)]

# ——— Tunnel and track: six metres of each, the foot of the vault at the origin.
ARCH = [(3.42, 0), (3.42, 1.1), (3.42, 2.2), (3.42, 3.2)] + [(3.42 * math.cos(a), 3.2 + 1.24 * math.sin(a)) for a in np.linspace(0, math.pi / 2, 8)[1:]]
def tunnel(far=False):
    P = both(ARCH if not far else ARCH[:1] + ARCH[3:7:3] + ARCH[7:]); o = [facing(extrude(P, -3.05, 3.05, B(0x8f8a80), n=1 if far else 8), (0, 0, 2))]
    if far: return o + [box(s * 3.3, 0, z, .12, 6.1, .2, B(0x2a2a2c), 0, smooth=False) for s in (-1, 1) for z in (2.5,)]
    for y in (-3, 0):  # joints between the rings, one of them a stout rib
        d, t = (.3, .1) if y else (.06, .03); q = both(ARCH); r = [(x * (1 - t / 3.42), z if z < 3.2 else z - t) for x, z in q]
        n = len(q); v = [(x, y + e, z) for e in (-d / 2, d / 2) for x, z in r] + [(x, y + e, z) for e in (-d / 2, d / 2) for x, z in q]
        f = [(i, i + 1, i + 1 + n, i + n) for i in range(n - 1)] + [(i + 2 * n, i + 1 + 2 * n, i + 1, i) for i in range(n - 1)] + [(i + n, i + 1 + n, i + 1 + 3 * n, i + 3 * n) for i in range(n - 1)]
        k = mesh(v, f, B(0x7c776e)); k.data.polygons.foreach_set('use_smooth', [False] * len(k.data.polygons))
        for p in k.data.polygons:
            if p.normal.dot(Vector((0, y, 2)) - p.center) < 0: p.flip()
        o.append(k)
    for s in (-1, 1):
        for i, (z, r, c) in enumerate(((2.28, .035, 0x1d1e20), (2.42, .035, 0x1d1e20), (2.56, .028, 0x7a3526), (2.7, .028, 0x1d1e20))):
            o.append(tube([(s * 3.3, y, z - .035 * math.sin((y + 3.05) / 6.1 * TAU * 2 - math.pi / 2) - .035) for y in np.linspace(-3.05, 3.05, 13)], r, B(c), 6, caps=False))
        for y in (-3.02, -1.52, 0, 1.52): o.append(box(s * 3.34, y, 2.47, .16, .05, .62, B(0x5f6468), .01, 1))
        o += [dice(box(s * 3.16, 0, .45, .52, 6.1, .9, B(0x8a857b), 0, smooth=False), .8, (1,)), box(s * 2.91, 0, .9, .03, 6.1, .04, B(0xd9c46a), 0, smooth=False)]
        o.append(tube([(s * 3.27, -3.05, 1.72), (s * 3.27, 3.05, 1.72)], .018, M(0x8b9094), 6, caps=False))
    o += [tube([(-1.1, -3.05, 4.2), (-1.1, 3.05, 4.2)], .07, B(0x8a3a2c), 8, caps=False), box(-1.1, .8, 4.24, .2, .06, .12, B(0x5f6468), .01, 1)]
    return o
def track(far=False):
    o = [dice(box(0, 0, -.1, 7, 6.1, .2, B(0x625e58), 0, smooth=False), 1 if not far else 9, (0, 1))]
    for s in (-1, 1):
        for k in (-1, 1):
            o += [box(s * 1.55 + k * .96, 0, .08, .3, 6.1, .16, B(0x8a867e), .02 if not far else 0, 1, smooth=False), box(s * 1.55 + k * .715, 0, .09, .07, 6.1, .12, M(0x9a9b9c), .01 if not far else 0, 1, smooth=False)]
            if far: continue
            o += [box(s * 1.55 + k * 1.3, 0, .36, .05, 6.1, .13, M(0x77716a), .01, 1, smooth=False)]
            for y in (-2.25, -.75, .75, 2.25): o += [box(s * 1.55 + k * 1.3, y, .15, .1, .12, .3, B(0x3c3a38), .02, 1), box(s * 1.55 + k * .715, y, .025, .2, .16, .05, B(0x3c3a38), .01, 1)]
        if not far:
            for y in (-2.6, -1.1, .4, 1.9): o.append(box(s * 1.55, y, .02, 2.3, .3, .05, B(0x544f49), .01, 1))
    return o
def portal():  # closes the station around the mouth of the vault
    P = both(ARCH); n = len(P); q = [(max(-3.75, min(3.75, x * 1.3)), 0 if z == 0 else 4.9 if z > 3.25 else z) for x, z in P]
    for i, (x, z) in enumerate(P):
        if 3.2 < z < 3.4: q[i] = (math.copysign(3.75, x), 4.9)
    v = [(x, 0, z) for x, z in P] + [(x, 0, z) for x, z in q]; o = mesh(v, [(i, i + 1, i + 1 + n, i + n) for i in range(n - 1)], B(0x8f8a80), smooth=False)
    for p in o.data.polygons:
        if p.normal.y < 0: p.flip()
    t = [(x * 1.0, .02, z) for x, z in P]
    return [o, tube(t, .07, B(0xd9c46a), 6)]

# ——— Stations
def bench():  # 2.6 m along X, its back to a wall at -Y
    o = []
    for i in range(5): o.append(move(seat((0, 0, 0), math.pi), ((i - 2) * .51, -.26, .02)))
    for q in o:
        for m in list(q.data.materials):
            new = {'body:%06x' % SEAT: 0xc9772e, 'body:1a4f86': 0xa85f22}.get(m.name)
            if new: q.data.materials[list(q.data.materials).index(m)] = B(new)
    return o + [box(0, -.1, .37, 2.56, .07, .07, M(0x8d9296), .015, 1)] + [box(x, -.06, .18, .06, .34, .36, M(0x8d9296), .015, 1) for x in (-1.02, 0, 1.02)] + [box(x, .0, .012, .12, .42, .024, M(0x8d9296), .006, 1) for x in (-1.02, 0, 1.02)]
def bin_():  # sorting bins: waste and recycling
    o = [box(0, 0, .45, .44, .42, .88, B(0x3f464c), .05, 2), box(0, 0, .9, .46, .44, .05, M(), .02, 1)]
    for s, c in ((-1, 0x2f7f4f), (1, 0x2f6fae)): o += [box(s * .105, .212, .62, .17, .012, .4, B(c), .01, 1), box(s * .105, .218, .74, .12, .014, .07, B(0x0d0f11), .02, 2)]
    return o
def gate():  # a cabinet between two ways, entered from -Y
    o = [box(0, 0, .47, .2, 1.16, .94, M(0xb4b9bc), .06, 3), box(0, 0, .965, .24, 1.22, .05, B(0x23272b), .024, 3), box(0, 0, .04, .22, 1.18, .08, B(0x23272b), .01, 1), box(0, -.38, 1.0, .15, .2, .04, B(0x0f1113), .02, 2, (.25, 0, 0))]
    for s in (-1, 1): o += [box(s * .103, 0, .55, .008, .8, .12, B(BLUE), .003, 1), box(s * .15, .1, .74, .1, .035, .3, B(0xd9372b), .03, 2), cylinder((s * .11, .1, .74), .05, .03, M(0x6f757a), 12, (0, math.pi / 2, 0), .006)]
    return o
def vending():  # a ticket machine against a wall at -Y, .14 deep
    o = [box(0, .03, .95, .92, .2, 1.9, B(BLUE), .03, 2), box(0, .125, 1.02, .78, .02, 1.6, B(0xd9dcde), .02, 2), box(-.1, .14, 1.35, .48, .02, .34, B(0x0c0e10), .015, 2), box(-.1, .152, 1.35, .43, .006, .29, G(0x1f6ea8), .004, 1), box(.28, .14, 1.38, .15, .02, .24, B(0x2b2f33), .01, 1)]
    for i in range(3): o.append(box(-.1, .157, 1.43 - i * .075, .34 - i * .07, .004, .035, G(0xf4f1e8), .002, 1))
    for i in range(12): o.append(box(.24 + i % 3 * .042, .153, 1.45 - i // 3 * .045, .03, .012, .03, M(), .004, 1))
    return o + [box(.28, .145, 1.13, .13, .03, .05, B(0xe5bd3c), .01, 1), box(-.1, .14, .62, .46, .03, .2, B(0x0d0f11), .03, 2), box(0, .14, 1.72, .7, .02, .14, B(BLUE), .01, 1)]
def lamp():  # 2.5 m along Y, hung at z=0
    return [facing(extrude([(-.17, -.02), (-.15, .03), (-.07, .07), (.07, .07), (.15, .03), (.17, -.02)], -1.25, 1.25, B(0x8d9296)), (0, 0, 9)), facing(extrude([(-.17, -.02), (-.1, -.045), (.1, -.045), (.17, -.02)], -1.2, 1.2, G(0xfff6e2)), (0, 0, -9))] + [box(0, s * 1.23, .005, .34, .05, .1, B(0x6f757a), .015, 1) for s in (-1, 1)]
def rail(): return [cylinder((0, 0, 0), .5, 1, M(0xb9bdc0), 10, (math.pi / 2, 0, 0))]  # one metre of anything round

# ——— On the street. The wall is at y=0, people come from +Y.
def porch():
    F = B(0x3a4046); o = []
    for s in (-1, 1):
        o.append(tube([(s * 1.45, .2, 0), (s * 1.45, .2, 2.3), (s * 1.44, .24, 2.62), (s * 1.4, .4, 2.86), (s * 1.38, .75, 2.98), (s * 1.38, 1.3, 2.98)], .065, F, 8))
        o += [box(s * 1.45, .06, 1.35, .2, .2, 2.7, F, .03, 2)]
        for e in (.07, 1.29): o.append(box(s * e, .17, 1.22, .07, .07, 2.4, M(), .015, 1))
        for z in (.08, 1.05, 2.4): o.append(box(s * .68, .17, z, 1.26, .065, .09 if z != 1.05 else .05, M(), .012, 1))
        o.append(tube([(s * .2, .2, .85), (s * .2, .27, .9), (s * .2, .27, 1.35), (s * .2, .2, 1.4)], .018, M(0xe9e7e0), 6))
    roof = [(0, 2.66), (.2, 2.72), (.42, 2.92), (.75, 3.04), (1.35, 3.05), (1.38, 3.0), (.76, 2.99), (.46, 2.87), (.24, 2.68), (0, 2.6)]
    k = move(extrude([(y, z) for y, z in roof], -1.7, 1.7, B(BLUE), closed=True, n=4), rot=(0, 0, 0)); k.data.transform(Matrix(((0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))); normals(k)
    return o + [k, box(0, .1, 2.56, 2.8, .16, .24, F, .03, 1), box(0, .7, 2.955, 1.9, .14, .03, G(0xfff0cf), .01, 1), box(0, .45, .01, 2.5, .7, .02, B(0x2a2d30), .006, 1)]
def totem():  # the sign's pole; its two lit faces are laid on by the game
    return [lathe([(.17, 0), (.17, .05), (.1, .08), (.085, .2), (.07, 2.9), (.07, 3.0)], B(0x2c3a44), 12, caps=False), box(0, 0, 3.45, .98, .2, .98, B(BLUE), .06, 3), box(0, 0, 2.9, .5, .16, .08, B(0x2c3a44), .03, 1)]

LIST = [('voiture', voiture, .5, 1), ('bout', bout, .5, 1), ('porte', leaf, .3, 0), ('nez', nose, .4, .25), ('phare', phare, 0, 0), ('poste', poste, .35, 0), ('manette', lever, .1, 0), ('tunnel', tunnel, .8, 0), ('voie', track, .5, 0), ('portail', portal, 0, 0), ('banc', bench, .4, 0), ('poubelle', bin_, .3, 0), ('tourniquet', gate, .4, 0), ('distributrice', vending, .3, 0), ('luminaire', lamp, 0, 0), ('rampe', rail, 0, 0), ('entree', porch, .6, 0), ('totem', totem, .5, 0)]
# Far away, a car is its shell, its windows and a block of seats.
def voiture_loin():
    o = [box(0, 0, -.05, 2.4, E * 2, .1, B(0x5b6168), 0, smooth=False), box(0, 0, -.5, 1.8, E * 2 - 2, .7, B(0x202225), 0, smooth=False), facing(extrude(both(ROOF[1::2] + ROOF[-1:]), -E, E, B(0xe4e6e7)), (0, 0, 9)), facing(extrude(both([CEIL[0], CEIL[3], CEIL[-1]]), -E, E, B(0xe0e2e2)), (0, 0, 0))]
    for s in (-1, 1):
        o.append(box(s * .55, 0, 2.27, .16, E * 2 - .5, .02, G(), 0, smooth=False))
        for a, b in ((-E, -6), (-4.4, -.8), (.8, 4.4), (6, E)):
            m, l = (a + b) / 2, b - a; o += [box(s * 1.22, m, .43, .06, l, .96, B(WHITE), 0, smooth=False), box(s * 1.252, m, .2, .012, l, .2, B(BLUE), 0, smooth=False), box(s * 1.22, m, 1.935, .06, l, .08, DARK(), 0, smooth=False)]
            for e in (a + .05, b - .05): o.append(box(s * 1.22, e, 1.41, .06, .12, 1.0, DARK(), 0, smooth=False))
            if abs(m) < 5: o += [box(s * .96, m, .43, .42, l - .4, .06, B(SEAT), 0, smooth=False), box(s * 1.15, m, .7, .05, l - .4, .5, B(SEAT), 0, smooth=False)]
        for d in DOORS: o += [box(s * 1.22, d, 2.07, .06, DOOR * 2, .14, B(WHITE), 0, smooth=False)]
    return o
def bout_loin():
    o = [box(0, E, 2.17, 2.3, .2, .3, B(0xa8abad), 0, smooth=False)]
    for s in (-1, 1): o += [box(s * 1.0, E, 1.02, .38, .2, 2.04, B(0xa8abad), 0, smooth=False), box(s * .96, 7.02, .43, .42, 1.8, .06, B(SEAT), 0, smooth=False), box(s * 1.15, 7.02, .7, .05, 1.8, .5, B(SEAT), 0, smooth=False)]
    return o
FAR = {'voiture': voiture_loin, 'bout': bout_loin, 'tunnel': lambda: tunnel(True), 'voie': lambda: track(True)}

if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    reset(); crate = Crate(); made = {}
    for name, f, shade, near in LIST:
        o = join(f(), name)
        if shade: occlude([o], shade, None, .5)
        crate.add(name, o, angle=38); made[name] = o
        if name in FAR: k = join(FAR[name](), name + '-loin'); crate.add(name + '-loin', k, angle=38); remove(k)
        if name == 'nez': k = copy(o); thin(k, near); crate.add('nez-loin', k, angle=50); remove(k)
        o.hide_render = True
    crate.save('metro.bin')
    if 'essai' in args:
        v, b, n = made['voiture'], made['bout'], made['nez']; c = copy(b); move(c, rot=(0, 0, math.pi)); move(n, (0, 8.3, 0)); move(made['poste'], (0, 8.3, 0))
        for o in (v, b, c, n, made['poste']): move(o, (0, 0, 1))
        studio([v, c, n], 'metro-train.png', (6.5, 15.5, 2.9), (0, 5, 2.1), (1400, 800), 34)
        studio([v, c, b], 'metro-dedans.png', (.1, -6.6, 2.62), (0, 5, 2.2), (1400, 800), 20)
        studio([v, c, made['poste']], 'metro-poste.png', (0, 7.3, 2.66), (0, 9, 2.15), (1400, 800), 18)
        t = made['tunnel']; studio([t, made['voie']], 'metro-tunnel.png', (1.4, -2.8, 2.4), (0, 3, 2), (1100, 700), 20)
        x = 0; row = []
        for k in ('banc', 'poubelle', 'tourniquet', 'distributrice', 'entree', 'totem'): move(made[k], (x, 0, 0)); x -= {'banc': 2.1, 'poubelle': 1, 'tourniquet': 1.2, 'distributrice': 2.6, 'entree': 2.6}.get(k, 0); row.append(made[k])
        studio(row, 'metro-station.png', (-3.2, 9, 2.4), (-4.4, 0, 1.3), (1600, 800), 34)
