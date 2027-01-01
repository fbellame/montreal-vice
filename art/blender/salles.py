# Inside the largest landmarks. The light is baked into the colours, so the game
# only has to show them. X right, Y away from the door, Z up, floor at zero.
#   blender -b -P salles.py -- [essai] [nom…]
import sys, os, random, bmesh
sys.path.insert(0, os.path.dirname(__file__))
from masse import *
ROOMS = {}
def room(f): ROOMS[f.__name__] = f; return f
class Hall(Mass):  # also keeps what stops a visitor, and where the lamps hang
    def __init__(s): super().__init__(); s.stop = {'murs': [], 'ronds': []}; s.lamps = []
    def block(s, x, y, w, d): s.stop['murs'].append([round(v, 2) for v in (x - w / 2, y - d / 2, x + w / 2, y + d / 2)])
    def disc(s, x, y, r): s.stop['ronds'].append([round(x, 2), round(y, 2), round(r, 2)])
    def lamp(s, x, y, z, power, color=(1, .86, .68), size=.6): s.lamps.append((x, y, z, power, color, size))
def floor(g, x0, y0, x1, y1, a, b, t=1.5):  # tiles
    nx, ny = max(1, round((x1 - x0) / t)), max(1, round((y1 - y0) / t))
    for i in range(nx):
        for j in range(ny): X, Y = x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny; g.face([(X, Y, 0), (X + (x1 - x0) / nx, Y, 0), (X + (x1 - x0) / nx, Y + (y1 - y0) / ny, 0), (X, Y + (y1 - y0) / ny, 0)], a if (i + j) % 2 else b)
def wall(g, a, b, z0, z1, m): g.face([(*b, z0), (*a, z0), (*a, z1), (*b, z1)], m)  # seen from the left of a→b
def arc(hw, rise, kind, n=12):  # half profile to half profile of a vault, left to right
    if kind == 'ogive': R = (hw * hw + rise * rise) / (2 * hw); t = math.asin(min(1, rise / R)); L = [(-hw + R - R * math.cos(t * i / (n // 2)), R * math.sin(t * i / (n // 2))) for i in range(n // 2 + 1)]; return L + [(-x, z) for x, z in L[::-1][1:]]
    if kind == 'pans': return [(-hw, 0), (-hw * .82, rise * .5), (-hw * .36, rise), (hw * .36, rise), (hw * .82, rise * .5), (hw, 0)]
    return [(-hw * math.cos(PI * i / n), rise * math.sin(PI * i / n)) for i in range(n + 1)]
def vault(g, y0, y1, hw, z, rise, m, kind='rond', step=4, top=None, ribs=None, every=8, ends=None):
    A = arc(hw, rise, kind); k = max(1, round((y1 - y0) / step)); flat = kind == 'pans'
    rows = [[(x, y0 + (y1 - y0) * j / k, z + h) for x, h in A] for j in range(k + 1)]
    if flat: [g.face([r[i], r[i + 1], q[i + 1], q[i]], m) for r, q in zip(rows, rows[1:]) for i in range(len(A) - 1)]
    else: g.grid(rows, m, flip=False)
    if ribs:
        n = round((y1 - y0) / every)
        for j in range(n + 1):
            y = y0 + (y1 - y0) * j / n; B = [(x * .965, h * .965) for x, h in A]
            for a, b, c, d in zip(A, A[1:], B, B[1:]):
                for s, e in ((-.4, 1), (.4, -1)): q = [(a[0], y + s, z + a[1]), (b[0], y + s, z + b[1]), (d[0], y + s, z + d[1]), (c[0], y + s, z + c[1])]; g.face(q[::e], ribs)
                g.face([(c[0], y - .4, z + c[1]), (d[0], y - .4, z + d[1]), (d[0], y + .4, z + d[1]), (c[0], y + .4, z + c[1])], ribs)
    for y, s in ends or ():  # what closes the wall above the arch, up to the flat ceiling
        for a, b in zip(A, A[1:]): q = [(a[0], y, z + a[1]), (b[0], y, z + b[1]), (b[0], y, top), (a[0], y, top)]; g.face(q if s > 0 else q[::-1], m if not ribs else ribs)
    return A
def rotunda(g, x, y, half, z, r, drum, h, m, rib, light):  # square to circle, drum with windows, dome
    n = 32; c = g.at(x, y, z); sq = []
    for i in range(n): a = TAU * i / n; k = half / max(abs(math.cos(a)), abs(math.sin(a))); sq.append((k * math.cos(a), k * math.sin(a)))
    ci = lambda R, Z: [(R * math.cos(TAU * i / n), R * math.sin(TAU * i / n), Z) for i in range(n)]
    c.grid([[(*p, 0) for p in sq], ci(r, .6)], m, True, flip=True); c.grid([ci(r, .6), ci(r - .5, .8), ci(r - .5, 1.8), ci(r, 2)], rib, True, flip=True); c.grid([ci(r, 2), ci(r, 2 + drum)], m, True, flip=True); c.grid([ci(r, 2 + drum), ci(r - .5, 2.2 + drum), ci(r - .5, 3 + drum), ci(r, 3.2 + drum)], rib, True, flip=True)
    c.grid([ci(max(.6, r * math.cos(t / 8 * PI / 2)), 3.2 + drum + h * math.sin(t / 8 * PI / 2)) for t in range(9)], m, True, flip=True); c.face([(*p[:2], 3.1 + drum + h) for p in ci(.9, 0)][::-1], light)
    for i in range(16):
        a = TAU * (i + .5) / 16; w = c.at(r * math.cos(a) * .985, r * math.sin(a) * .985, 0, a - PI / 2); w.win(0, 2.6, r * .17, drum * .78, light, rib, 'rond', .25, .15)
        e = TAU * i / 16; rows = [[(math.cos(e + d) * q * .985, math.sin(e + d) * q * .985, Z) for d in (-.02, .02)] for q, Z in [(max(.8, r * math.cos(t / 8 * PI / 2)), 3.2 + drum + h * math.sin(t / 8 * PI / 2)) for t in range(9)]]; c.grid(rows, rib, flip=True)
def pane(g, x, z, w, h, frame, arch='ogive', tones=(0x2f57c8, 0xc8342f, 0xe8b53a, 0x3f9a5a, 0x8a3fb0, 0xf2e6c0, 0x2f57c8), cell=.5, y=0):  # stained glass
    s = shape(w, h, arch, 4); nx, nz = max(3, round(w / cell)), max(4, round(h / cell))
    g.face([(a, y - .02, z + b) for a, b in s], plain(0x14141c))
    for i in range(nx):
        for j in range(nz):
            a, b = -w / 2 + w * i / nx, h * j / nz; A, B = w / nx, h / nz
            if all(inside(s, a + A * u, b + B * v) for u in (.1, .9) for v in (.1, .9)): e = .035; g.face([(x + a + e, y - .05, z + b + e), (x + a + A - e, y - .05, z + b + e), (x + a + A - e, y - .05, z + b + B - e), (x + a + e, y - .05, z + b + B - e)], glow(random.choice(tones)))
    g.win(x, z, w, h, plain(0x14141c), frame, arch, .25, .3, y, 4)
def pews(g, x0, x1, y0, y1, step, m, gap=True):
    n = int((y1 - y0) / step)
    for i in range(n):
        y = y0 + i * step; x, w = (x0 + x1) / 2, x1 - x0; g.box(x, y, .42, w, .42, .06, m, under=True); g.box(x, y - .24, .15, w, .06, .85, m, under=True)
        for e in (x0, x1): g.box(e, y - .02, 0, .08, .55, 1.02, m)
    g.block((x0 + x1) / 2, (y0 + y1 - step) / 2, x1 - x0 + .1, (n - 1) * step + .6)
def chandelier(g, x, y, z, r, top, m): g.beam((x, y, z), (x, y, top), .04, m, 3); g.lathe([(r, 0), (r + .05, .12), (r - .05, .12)], m, 12, x, y, z); [g.box(x + math.cos(i / 10 * TAU) * r, y + math.sin(i / 10 * TAU) * r, z + .12, .09, .09, .3, glow(0xffe9b8)) for i in range(10)]; g.lamp(x, y, z - .3, 160)

@room
def notredame(g):
    random.seed(1829); B, GO, W, D, R = plain(0x2c4f96), gold(0xd9a93c), plain(0x8a5a34), plain(0x5a3820), plain(0x8e2f2c); T = plain(0x2f6f73); CR = plain(0xe0cfa4); Y0, Y1, H = 9, 82, 17.5
    floor(g, -18.5, Y0, 18.5, Y1, plain(0x8f8676), plain(0xa39a88), 1.8); g.box(0, 41, 0, 2.6, 56, .02, R)
    A = vault(g, Y0, Y1, 10.5, H, 8, B, 'ogive', 4, ribs=GO, every=9.125)
    for i in range(520):  # gold stars on the blue vault
        k = random.randrange(len(A) - 1); t = random.random(); x = A[k][0] + (A[k + 1][0] - A[k][0]) * t; z = H + A[k][1] + (A[k + 1][1] - A[k][1]) * t; y = random.uniform(Y0 + .6, Y1 - .6); d = Vector((A[k + 1][0] - A[k][0], 0, A[k + 1][1] - A[k][1])).normalized(); n = Vector((d.z, 0, -d.x)); s = random.uniform(.13, .26)
        c = Vector((x, y, z)) + n * .08; q = [c + d * (math.cos(j / 8 * TAU) * s * (1 if j % 2 == 0 else .36)) + Vector((0, 1, 0)) * (math.sin(j / 8 * TAU) * s * (1 if j % 2 == 0 else .36)) for j in range(8)]; g.face([tuple(p) for p in q], glow(0xe8bd55))
    for s in (-1, 1):
        a, b = (s * 18.5, Y0), (s * 18.5, Y1); wall(g, *((b, a) if s > 0 else (a, b))[::-1], 0, H + .4, CR)
        g.face([(s * 10.5, Y0, H), (s * 18.5, Y0, H), (s * 18.5, Y1, H), (s * 10.5, Y1, H)][::1 if s < 0 else -1], B); c = g.at(s * 18.45, 0, 0, -s * PI / 2)
        for i in range(8):
            y = Y0 + 9.125 * (i + .5); k = -y if s > 0 else y
            pane(c, k, 1.6, 2.6, 4.6, GO); pane(c, k, 9, 2.4, 3, GO); pane(c, k, 13.2, 2.4, 3.6, GO)
        for z, w in ((7, 7.6), (12, 7.2)):  # two galleries, with their carved fronts
            x = s * (18.5 - w / 2); g.box(x, (Y0 + 76) / 2, z, w, 76 - Y0, .5, W, D, True); e = s * (18.5 - w); g.box(e, (Y0 + 76) / 2, z + .5, .25, 76 - Y0, 1.1, W, GO, True); g.box(e - s * .15, (Y0 + 76) / 2, z + .1, .12, 76 - Y0, .3, GO, GO, True)
            for i in range(66): g.box(e - s * .16, Y0 + .6 + i, z + .62, .08, .62, .8, T if i % 2 else R, None, True)
        for i in range(9):  # clustered columns, painted and gilded
            y = Y0 + 9.125 * i; x = s * 10.6
            if i in (0, 8): y += .5 if i == 0 else -.5
            for dx, dy, r in ((0, 0, .55), (.5, 0, .22), (-.5, 0, .22), (0, .5, .22), (0, -.5, .22)): g.lathe([(r * 1.3, 0), (r * 1.3, .9), (r, 1.1), (r, H - 1.6), (r * 1.5, H - .8), (r * 1.6, H)], T if r > .3 else GO, 10, x + dx, y + dy)
            for z in (4, 8.5, 13.5): g.lathe([(.8, 0), (.84, .15), (.8, .3)], GO, 12, x, y, z)
            g.disc(x, y, .85)
            if 0 < i < 8: g.lamp(s * 14.5, y + 4, 5.6, 90)
        pews(g, *sorted((s * 1.6, s * 9.2)), 17, 62, 1.25, W); pews(g, *sorted((s * 12.2, s * 17.2)), 17, 66, 1.25, W)
    for y in (22, 36, 50): chandelier(g, 0, y, 12.5, 1.5, H + 7.6, GO)
    wall(g, (-18.5, Y1), (18.5, Y1), 0, H + 8, plain(0x1f3f86)); wall(g, (18.5, Y0), (-18.5, Y0), 0, H + 8, CR)
    # The high altar: a forest of carved pinnacles against a blue glow.
    g.box(0, 74, 0, 21, 16, .5, R); g.box(0, 75.5, .5, 18, 13, .5, R); g.stop['murs'].append([-10.4, 66.2, 10.4, 82]); q = g.at(0, 79, 1)
    g.face([(-9.6, 81.8, 1), (9.6, 81.8, 1), (9.6, 81.8, 20), (0, 81.8, 24), (-9.6, 81.8, 20)], glow(0x3b6fe0)); WD = plain(0xc79a5c)
    for x, w, h in ((0, 4, 15), (-4.4, 3.2, 10.5), (4.4, 3.2, 10.5), (-7.8, 2.6, 8), (7.8, 2.6, 8)):
        q.box(x, 0, 0, w, 2, h * .2, WD, GO); q.win(x, h * .22, w * .62, h * .42, glow(0x6f95ea), GO, 'ogive', .22, .25, -.6); q.statue(x, -.9, h * .2, h * .27, plain(0xf2ead8)); q.tri(x, -.8, h * .68, w * .8, 1, h * .14, WD, GO, .1)
        for s in (-1, 1): q.box(x + s * w * .44, -.3, 0, .4, .9, h * .72, WD, GO); q.spire(x + s * w * .44, -.3, h * .72, .36, h * .2, GO, 4, PI / 4)
        q.spire(x, 0, h * .8, .5, h * .3, GO, 6)
    q.box(0, -4.5, 0, 4.4, 1.3, 1.1, plain(0xf2ead8), GO); [q.box(x, -4.5, 1.1, .1, .1, .7, glow(0xffe9b8)) for x in (-1.8, -1.2, 1.2, 1.8)]; g.lamp(0, 72, 9, 420); g.lamp(-6, 73, 5, 120); g.lamp(6, 73, 5, 120)
    # The pulpit and its winding stair; the organ above the doors.
    p = g.at(10.2, 41); p.lathe([(.5, 2.4), (1.5, 3), (1.5, 4.2), (1.6, 4.25)], W, 10, -1.6, 0); p.lathe([(1.8, 7), (1.7, 7.4), (.1, 10.5)], GO, 10, -1.6, 0); p.beam((-1.6, 0, 0), (-1.6, 0, 2.6), .4, W, 8)
    g.box(0, 11.8, 7, 20.6, 5.2, .5, W, D, True); g.box(0, 14.3, 7.5, 20.6, .2, 1.1, W, GO, True)
    for i in range(33): x = (i - 16) * .5; h = 4.5 + 3.2 * abs(math.cos(i * PI / 8)) + (2 if abs(i - 16) < 4 else 0); g.lathe([(.05, 0), (.2, .5), (.2, h), (.05, h)], gold(0xcfc7b2), 7, x, 11.6, 8.2)
    g.box(0, 11, 7.5, 17.4, 1.6, 2, W, GO); g.lamp(0, 16, 11, 150); g.at(0, Y0 + .1, 0, PI).win(0, 0, 3, 5, plain(0x4a2f1c), GO, 'ogive')
    return {'in': [0, 11.4], 'limites': [-18.5, Y0, 18.5, Y1]}

@room
def marie(g):
    S, M1, GO, W = plain(0xe9e0cb), plain(0xcdbd9a), gold(0xd6a63f), plain(0x6a4428); R = plain(0x9a3a34); Y0, Y1, C = 14, 100, 62; H = 13; L = glow(0xfff6dc)
    floor(g, -18, Y0, 18, Y1, plain(0xd9d2c2), plain(0x9c8d78), 2); floor(g, -30, 53, -18, 71, plain(0xd9d2c2), plain(0x9c8d78), 2); floor(g, 18, 53, 30, 71, plain(0xd9d2c2), plain(0x9c8d78), 2)
    top = 21
    vault(g, Y0, 51.5, 10.5, H, 7.6, S, 'rond', 4, top, GO, 7.5, ((51.5, -1),)); vault(g, 72.5, Y1, 10.5, H, 7.6, S, 'rond', 4, top, GO, 6.9, ((72.5, 1),))
    for s in (-1, 1): q = g.at(0, C, 0, -s * PI / 2); vault(q, 10.5, 30, 9, H, 7.2, S, 'rond', 4, top, GO, 6.5, ((10.5, 1),))
    rotunda(g, 0, C, 10.5, top, 10.3, 9, 11, S, GO, L)
    for s in (-1, 1):
        for a, b in ((Y0, 51.5), (72.5, Y1)):
            n = round((b - a) / 7.5)
            for i in range(n + 1):  # piers, their pilasters and the cornice
                y = a + (b - a) * i / n; y = min(max(y, a + 1), b - 1); g.box(s * 11, y, 0, 2.2, 2, H, M1); g.box(s * 9.85, y, 0, .3, 1.4, 1, W); g.box(s * 9.85, y, 1, .25, 1.1, H - 2.2, S); g.box(s * 9.8, y, H - 1.2, .5, 1.5, 1.2, GO); g.block(s * 11, y, 2.3, 2.1)
                if i < n: pane(g.at(s * 17.95, 0, 0, -s * PI / 2), -s * (y + 3.75), 4, 2.2, 4.4, GO, 'rond', cell=.44); g.lamp(s * 14.5, y + 3.7, 7.5, 110); g.at(s * 11, y + 3.75, 0, -s * PI / 2).win(0, 0, .01, .01, S)
            g.box(s * 11, (a + b) / 2, H - .9, 2.2, b - a, .9, S, None, True); g.box(s * 9.7, (a + b) / 2, H - .1, .8, b - a, .5, GO, GO, True); g.face([(s * 12, a, 10), (s * 18, a, 10), (s * 18, b, 10), (s * 12, b, 10)][::1 if s < 0 else -1], S); wall(g, *(((s * 18, a), (s * 18, b)) if s < 0 else ((s * 18, b), (s * 18, a))), 0, 10, S); wall(g, *(((s * 12, a), (s * 12, b)) if s < 0 else ((s * 12, b), (s * 12, a))), 10, H, S)
        for y, e in ((53, 1), (71, -1)): wall(g, *(((s * 10.5, y), (s * 30, y)) if (s > 0) == (e < 0) else ((s * 30, y), (s * 10.5, y))), 0, H, S)
        wall(g, *(((30, 71), (30, 53)) if s > 0 else ((-30, 53), (-30, 71))), 0, top, S); pane(g.at(s * 29.9, C, 0, -s * PI / 2), 0, 4, 5, 11, GO, 'rond', cell=.6); g.lamp(s * 23, C, 9, 260); g.box(s * 28, C, 0, 2, 5, 1.2, S, GO); g.block(s * 28, C, 2.4, 5.4)
        for i in (-1, 1): g.box(s * 11.4, C + i * 10.9, 0, 3.4, 3.4, top, S); g.box(s * 9.7, C + i * 9.3, H - .5, .6, .6, .6, GO); g.block(s * 11.4, C + i * 10.9, 3.5, 3.5)
        pews(g, *sorted((s * 1.5, s * 8.8)), 19, 50, 1.25, W)
    # The baldachin over the high altar: four twisted columns of red copper and gold.
    c = g.at(0, C); c.box(0, 0, 0, 10, 10, .35, R); c.box(0, 0, .35, 8.6, 8.6, .35, plain(0xe6dcc8)); g.block(0, C, 10.2, 10.2); BR = gold(0x8f4f2c)
    for i in (-1, 1):
        for j in (-1, 1):
            x, y = i * 3, j * 3; c.box(x, y, .7, 1.2, 1.2, 1.5, plain(0xe6dcc8), GO); k = 40; rows = [[(x + .14 * math.cos(t / k * TAU * 4) + .36 * math.cos(a / 8 * TAU), y + .14 * math.sin(t / k * TAU * 4) + .36 * math.sin(a / 8 * TAU), 2.2 + t / k * 6.4) for a in range(8)] for t in range(k + 1)]; c.grid(rows, BR, True); c.box(x, y, 8.6, 1.1, 1.1, .5, GO, None, True); c.statue(x * 1.08, y * 1.08, 10.3, 1.5, GO)
    c.box(0, 0, 9.1, 7.4, 7.4, 1.2, BR, GO, True); [c.at(0, 0, 0, i * PI / 2).box(-3 + j, -3.75, 8.5, .8, .1, .8, GO if j % 2 else R, None, True) for i in range(4) for j in range(7)]
    for i in range(4):
        a = PI / 4 + i * PI / 2; pts = [(4.2 * (1 - t) ** .6 * math.cos(a), 4.2 * (1 - t) ** .6 * math.sin(a), 10.3 + 4 * t ** .8) for t in (0, .25, .5, .75, .97)]
        for p, q in zip(pts, pts[1:]): c.beam(p, q, .35, BR)
    c.lathe([(.7, 0), (.9, .5), (.05, 1.3)], GO, 10, 0, 0, 14); c.cross(0, 0, 15.2, 1.6, GO, .12); c.box(0, 0, .7, 3.4, 1.4, 1.1, plain(0xf4efe2), GO); g.lamp(0, C - 5, 7.5, 200); g.lamp(0, C, 27, 900, (1, .95, .85), 3)
    wall(g, (-18, Y1), (18, Y1), 0, top + 1, S); wall(g, (18, Y0), (-18, Y0), 0, top + 1, S); pane(g.at(0, Y1 - .1), 0, 6, 6, 9, GO, 'rond', cell=.6); g.box(0, 96, 0, 12, 5, .6, R); g.box(0, 97.5, .6, 4, 1.5, 3.4, plain(0xe6dcc8), GO); g.block(0, 96.5, 12, 6); g.at(0, Y0 + .1, 0, PI).win(0, 0, 3.2, 5.4, plain(0x4a2f1c), GO, 'rond')
    for y in (24, 38, 82): chandelier(g, 0, y, 10.5, 1.4, H + 7.4, GO)
    return {'in': [0, 16.4], 'limites': [-30, Y0, 30, Y1], 'vides': [[-30, Y0, -18, 53], [18, Y0, 30, 53], [-30, 71, -18, Y1], [18, 71, 30, Y1]]}

@room
def oratoire(g):
    S, D, W, GO, L = plain(0xd3c7ae), plain(0xb9ab8f), plain(0x7a5433), gold(0xd6a63f), glow(0xfff3d6); Y0, Y1, C = 4, 102, 58; H, top = 14, 27.5; HW = 13
    floor(g, -HW, Y0, HW, Y1, plain(0x8d8372), plain(0x9a907e), 2.6); floor(g, -33, 46, -HW, 70, plain(0x8d8372), plain(0x9a907e), 2.6); floor(g, HW, 46, 33, 70, plain(0x8d8372), plain(0x9a907e), 2.6)
    vault(g, Y0, 45, HW, H, 12.5, S, 'pans', 41, top, D, 8.2, ((45, -1),)); vault(g, 71, Y1, HW, H, 12.5, S, 'pans', 31, top, D, 7.75, ((71, 1),))
    for s in (-1, 1): vault(g.at(0, C, 0, -s * PI / 2), 13, 33, 12, H, 12.5, S, 'pans', 20, top, D, 6.66, ((13, 1),))
    rotunda(g, 0, C, 13, top, 12.8, 9, 17, S, D, L)
    for s in (-1, 1):
        for a, b, n in ((Y0, 45, 5), (71, Y1, 4)):
            wall(g, *(((s * HW, a), (s * HW, b)) if s < 0 else ((s * HW, b), (s * HW, a))), 0, H, S)
            for i in range(n + 1):
                y = a + (b - a) * i / n; g.box(s * (HW - .5), min(max(y, a + .6), b - .6), 0, 1.1, 1.2, H, D); g.block(s * (HW - .5), y, 1.2, 1.3)
                if i < n: pane(g.at(s * (HW - .05), 0, 0, -s * PI / 2), -s * (y + (b - a) / n / 2), 4, 2.6, 8.4, D, 'rond', (0x2f57c8, 0xe8b53a, 0xc8342f, 0xf2e6c0, 0x5f8ad8), .52); g.lamp(s * (HW - 3), y + 4, 8.5, 150)
        for y, e in ((46, 1), (70, -1)): wall(g, *(((s * HW, y), (s * 33, y)) if (s > 0) == (e < 0) else ((s * 33, y), (s * HW, y))), 0, H, S)
        wall(g, *(((33, 70), (33, 46)) if s > 0 else ((-33, 46), (-33, 70))), 0, top, S); pane(g.at(s * 32.9, C, 0, -s * PI / 2), 0, 5, 9, 15, D, 'rond', (0x2f57c8, 0xe8b53a, 0xc8342f, 0xf2e6c0, 0x5f8ad8), .8); g.lamp(s * 25, C, 11, 420); g.box(s * 30, C, 0, 2.4, 5, 1.2, S, D); g.block(s * 30, C, 2.8, 5.4); g.statue(s * 30.4, C, 1.2, 4, W, s * -PI / 2)
        for i in (-1, 1): g.box(s * 13.6, C + i * 13.6, 0, 2.4, 2.4, top, D); g.block(s * 13.6, C + i * 13.6, 2.6, 2.6)
        for i in range(24):  # wooden chairs, in rows
            for k in range(7): x = s * (2 + k * 1.3); y = 14 + i * 1.25; g.box(x, y, .42, .5, .46, .05, W, None, True); g.box(x, y - .22, .42, .5, .05, .5, W, None, True); g.box(x, y, 0, .4, .36, .42, D)
        g.block(s * 5.9, 14 + 11.5 * 1.25, 8.6, 23 * 1.25 + .6)
        for k in range(3): g.statue(s * 11.3, 9 + k * 16.4 + 7, 2.6, 3.6, W, -s * PI / 2); g.box(s * 11.5, 9 + k * 16.4 + 7, 2, 1.2, 1.2, .6, D, None, True)
    g.lamp(0, C, 32, 1900, (1, .95, .86), 4)
    for i in range(4): g.box(0, 79 + i, i * .22, 20, 15 - 2 * i, .22, plain(0xa2967e))
    g.block(0, 79.5, 20.2, 17); g.box(0, 79, .88, 4.6, 1.6, 1.1, plain(0xe9dfca), D); g.cross(0, 84, .9, 9, W, .5); g.lamp(0, 76, 10, 420)
    wall(g, (-HW, Y1), (HW, Y1), 0, top, S); wall(g, (HW, Y0), (-HW, Y0), 0, top, S); g.box(0, 98, 0, 23, 4, 8, W, D); g.block(0, 97, 24, 7)  # the great organ
    for i in range(43): x = (i - 21) * .5; h = 5 + 5 * abs(math.sin(i * PI / 14)) + (3 if abs(i - 21) < 5 else 0); g.lathe([(.06, 0), (.21, .6), (.21, h), (.05, h)], gold(0xcfc7b2), 7, x, 96.6, 8)
    g.at(0, Y0 + .1, 0, PI).win(0, 0, 3.4, 5.6, plain(0x4a2f1c), D, 'rond'); pane(g.at(0, Y0 + .1, 0, PI), 0, 12, 11, 10, D, 'rond', (0x2f57c8, 0xe8b53a, 0xf2e6c0, 0x5f8ad8), .8); g.lamp(0, 12, 9, 260)
    return {'in': [0, 6.6], 'limites': [-33, Y0, 33, Y1], 'vides': [[-33, Y0, -HW, 46], [HW, Y0, 33, 46], [-33, 70, -HW, Y1], [HW, 70, 33, Y1]]}

# Seats all around: n steps from an oval, leaving the way in open at the near end.
def stands(g, rx, ry, run, rise, n, tones, base=0, gate=3, seg=96, aisles=12, grow=1):
    E = lambda a, k: ((rx + run * k) * math.cos(a), (ry + run * k * grow) * math.sin(a)); C = plain(0xa5a39c)
    for i in range(seg):
        a, b = TAU * i / seg, TAU * (i + 1) / seg; m = (a + b) / 2
        if abs(E(m, 0)[0]) < gate and math.sin(m) < 0: continue
        walk = i % (seg // aisles) == 0
        for k in range(n):
            z = base + rise * (k + 1); p, q, r, s = E(a, k), E(b, k), E(b, k + 1), E(a, k + 1); g.face([(*p, z), (*q, z), (*r, z), (*s, z)], C); g.face([(*q, z - rise), (*p, z - rise), (*p, z), (*q, z)], C)
            if not walk: t, u, v, w = E(a, k + .42), E(b, k + .42), E(b, k + .62), E(a, k + .62); c = tones(i, k); g.face([(*t, z + .42), (*u, z + .42), (*v, z + .42), (*w, z + .42)], c); g.face([(*w, z + .3), (*v, z + .3), (*v, z + .95), (*w, z + .95)][::-1], c); g.face([(*t, z + .1), (*u, z + .1), (*u, z + .42), (*t, z + .42)], c)
@room
def stade(g):
    random.seed(76); Yl, B, O = plain(0xe8b630), plain(0x2f62ad), plain(0xd9582c); W, C = plain(0xe9e7e0), plain(0xb5b2a8)
    for i in range(14):  # the turf, mown in bands
        y0, y1 = -46 + i * 92 / 14, -46 + (i + 1) * 92 / 14; f = lambda y: 64 * math.sqrt(max(0, 1 - (y / 46.01) ** 2)); g.grid([[(-f(y0) + 2 * f(y0) * k / 12, y0, 0) for k in range(13)], [(-f(y1) + 2 * f(y1) * k / 12, y1, 0) for k in range(13)]], plain(0x3f8a3c if i % 2 else 0x4f9c46))
    for a, b in (((-50, -30), (50, -30)), ((50, -30), (50, 30)), ((50, 30), (-50, 30)), ((-50, 30), (-50, -30)), ((0, -30), (0, 30))): v = (Vector(b) - Vector(a)).normalized() * .12; n = (-v.y, v.x); g.face([(a[0] - n[0], a[1] - n[1], .02), (b[0] - n[0], b[1] - n[1], .02), (b[0] + n[0], b[1] + n[1], .02), (a[0] + n[0], a[1] + n[1], .02)], W)
    g.grid([[(r * math.cos(i / 40 * TAU), r * math.sin(i / 40 * TAU), .02) for i in range(40)] for r in (9.3, 9)], W, True)
    for s in (-1, 1):
        q = g.at(s * 50, 0, 0, -s * PI / 2)
        for x in (-3.66, 3.66): q.beam((x, 0, 0), (x, 0, 2.44), .12, W)
        q.beam((-3.66, 0, 2.44), (3.66, 0, 2.44), .12, W); g.block(s * 50, 0, .3, 7.6)
    stands(g, 66, 48, 1.1, .5, 24, lambda i, k: Yl if (i // 8 + k // 12) % 3 else O, gate=4.4)
    n = 96; ring = lambda kx, z: [((66 + kx) * math.cos(TAU * i / n), (48 + kx) * math.sin(TAU * i / n), z) for i in range(n)]
    g.grid([ring(26.4, 12), ring(26.4, 18)], C, True, flip=True); g.grid([ring(20, 18.4), ring(20, 17)], W, True, flip=False); g.grid([ring(20, 17), ring(27, 17)], C, True, flip=True)
    u = g.at(0, 0, 18); stands(u, 86, 68, 1.05, .68, 30, lambda i, k: Yl if (i // 8 + k // 15) % 4 else B, gate=0, seg=96)
    g.grid([ring(51.5, 38.4), ring(51.5, 47)], C, True, flip=True)
    for i in range(34): a = (i + .5) / 34 * TAU; c = g.at(0, 0, 0); p = [(66 + k) * 1 for k in (50, 20, -4)]; c.beam((p[0] * math.cos(a), (48 + 50) * math.sin(a), 44), ((66 + 4) * math.cos(a), (48 + 4) * math.sin(a), 52.5), 2, W)
    g.grid([[((66 + 52) * k * math.cos(TAU * i / n), (48 + 52) * k * math.sin(TAU * i / n), 47 + 11 * (1 - k * k)) for i in range(n)] for k in (1, .8, .6, .4, .2, .01)], plain(0xf1efe8), True, flip=True)
    g.grid([[((66 + 6) * k * math.cos(TAU * i / n), (48 + 6) * k * math.sin(TAU * i / n), z) for i in range(n)] for k, z in ((1, 51.4), (1.03, 51.4))], glow(0xffffff), True, flip=True)
    for s in (-1, 1): g.box(s * 84, 0, 30, 1, 30, 9, plain(0x17191d), None, True); [g.face([(s * 83.4, y, 31), (s * 83.4, y + 8, 31), (s * 83.4, y + 8, 37.5), (s * 83.4, y, 37.5)], glow(c)) for y, c in ((-13, 0x2f62ad), (-4, 0xe8b630), (5, 0xd9582c))]
    for s in (-1, 1): g.face([(s * 4.4, -47, 0), (s * 4.4, -74.2, 0), (s * 4.4, -74.2, 13), (s * 4.4, -47, 1)], C)
    g.face([(-4.4, -93, .01), (4.4, -93, .01), (4.4, -45, .01), (-4.4, -45, .01)], plain(0x77756f)); wall(g, (4.4, -74.2), (-4.4, -74.2), 0, 18, C); g.at(0, -74.1, 0, PI).win(0, 0, 4, 4, plain(0x2f62ad), W)
    for i in range(10): a = i / 10 * TAU; g.lamp(60 * math.cos(a), 44 * math.sin(a), 46, 16000, (1, .98, .94), 5)
    return {'in': [0, -71], 'gradins': {'rx': 66, 'ry': 48, 'pas': 1.1, 'haut': .5, 'n': 24, 'porte': 4, 'fond': -73.4}, 'maille': 5}
@room
def centrebell(g):
    random.seed(24); R, N, W, C = plain(0xb3202c), plain(0x1d2f6b), plain(0xf3f5f7), plain(0x8f8d88); ICE = plain(0xe9f2f7); rx, ry = 30, 13  # the rink: a rectangle with round corners
    def rink(o, z, r=8.5): return [(sx * (rx - r) + (r + o) * math.cos(t), sy * (ry - r) + (r + o) * math.sin(t), z) for sx, sy, t0 in ((1, 1, 0), (-1, 1, PI / 2), (-1, -1, PI), (1, -1, PI * 1.5)) for a in (0,) for t in [t0 + PI / 2 * k / 6 for k in range(7)]]
    P = rink(0, 0); g.grid([P, [(x * .5, y * .5, z) for x, y, z in P], [(x * .02, y * .02, z) for x, y, z in P]], ICE, True)
    for x, w, c in ((0, .3, R), (-8, .3, N), (8, .3, N), (-26, .08, R), (26, .08, R)): h = ry - .05 if abs(x) < 22 else ry - 1; g.face([(x - w / 2, -h, .015), (x + w / 2, -h, .015), (x + w / 2, h, .015), (x - w / 2, h, .015)], c)
    for x, y, c in ((0, 0, N), (-19, -6.7, R), (-19, 6.7, R), (19, -6.7, R), (19, 6.7, R)): g.at(x, y, .02).grid([[(r * math.cos(i / 32 * TAU), r * math.sin(i / 32 * TAU), 0) for i in range(32)] for r in (4.5, 4.38)], c, True)
    for s in (-1, 1):
        for y in (-.92, .92): g.beam((s * 26, y, 0), (s * 26, y, 1.22), .07, R)
        g.beam((s * 26, -.92, 1.22), (s * 26, .92, 1.22), .07, R); g.grid([[(s * 26, -.9, 1.2), (s * 26, .9, 1.2)], [(s * 27, -.7, 0), (s * 27, .7, 0)]], W); g.block(s * 26.4, 0, 1, 2)
    A, B, D = rink(0, 0), rink(0, 1.1), rink(.15, 1.1); k = len(A); gate = lambda p, q: abs((p[0] + q[0]) / 2) < 2 and p[1] < 0
    for i in range(k):
        j = (i + 1) % k
        if A[i][1] < -12.9 and A[j][1] < -12.9:  # the boards, with a gap on the near side
            for a, b in ((A[i][0], -2), (2, A[j][0])): g.face([(b, -ry, 0), (a, -ry, 0), (a, -ry, 1.1), (b, -ry, 1.1)], W); g.face([(a, -ry - .15, 0), (b, -ry - .15, 0), (b, -ry - .15, 1.1), (a, -ry - .15, 1.1)], W); g.face([(a, -ry - .15, 1.1), (b, -ry - .15, 1.1), (b, -ry, 1.1), (a, -ry, 1.1)], R)
            continue
        g.face([A[j], A[i], B[i], B[j]], W); g.face([B[i], D[i], D[j], B[j]], R); O, U = rink(.15, 0), D; g.face([O[i], O[j], U[j], U[i]], W)
    g.grid([rink(.15, 0), [(36 * math.cos(math.atan2(y / ry, x / rx)), 19 * math.sin(math.atan2(y / ry, x / rx)), 0) for x, y, _ in P]], plain(0x5a5c60), True, flip=True)
    stands(g, 36, 19, .95, .48, 22, lambda i, k: R if (i // 8 + (k > 10)) % 4 else N, gate=3, seg=96); u = g.at(0, 0, 14); stands(u, 50, 33, .85, .62, 13, lambda i, k: N if (i // 8) % 3 else R, gate=0)
    n = 96; ring = lambda o, z: [((36 + o) * math.cos(TAU * i / n), (19 + o) * math.sin(TAU * i / n), z) for i in range(n)]
    g.grid([ring(20.9, 10.5), ring(20.9, 14)], C, True, flip=True); g.grid([ring(14, 14.6), ring(14, 12.6)], glow(0x2b57c9), True); g.grid([ring(14, 12.6), ring(21, 12.6)], C, True, flip=True); g.grid([ring(25, 22), ring(25, 29), ring(0, 31), [(.3 * x, .3 * y, 31.5) for x, y, _ in ring(0, 0)]], plain(0x24262b), True, flip=True)
    c = g.at(0, 0, 11); c.box(0, 0, 0, 7, 5, 4, plain(0x15171b), None, True); [c.beam((x, y, 4), (x, y, 20), .08, C) for x in (-3, 3) for y in (-2, 2)]  # the scoreboard
    for i in range(4): q = c.at(0, 0, 0, i * PI / 2); w, d = (6.4, 2.55) if i % 2 == 0 else (4.4, 3.55); q.face([(-w / 2, -d, .4), (w / 2, -d, .4), (w / 2, -d, 3.6), (-w / 2, -d, 3.6)], glow(0x1b2f7a)); [q.box(x * w / 6.4, -d - .05, 1.3, .9 * w / 6.4, .04, 1.5, glow(t), None, True) for x, t in ((-2, 0xffffff), (-.9, 0xffffff), (.9, 0xff4a4a), (2, 0xff4a4a))]
    for i in range(16): x = (i % 8 - 3.5) * 9; y = -16 if i < 8 else 16; g.box(x, y, 24, 2.2, .06, 3.6, W if i % 3 else R, None, True)
    for s in (-1, 1): g.face([(s * 3, -18.6, 0), (s * 3, -38, 0), (s * 3, -38, 10.6), (s * 3, -18.6, 1)], C)
    g.face([(-3, -42, .01), (3, -42, .01), (3, -12.9, .01), (-3, -12.9, .01)], plain(0x5a5c60)); wall(g, (3, -38), (-3, -38), 0, 14, C); g.at(0, -37.9, 0, PI).win(0, 0, 3, 3.2, plain(0x1d2f6b), W)
    for x in (-24, -8, 8, 24):
        for y in (-8, 8): g.lamp(x, y, 27, 4200, (1, 1, 1), 2)
    return {'in': [0, -35.4], 'patinoire': [rx, ry, 8.5], 'gradins': {'rx': 36, 'ry': 19, 'pas': .95, 'haut': .48, 'n': 22, 'porte': 2.6, 'fond': -37.2}, 'maille': 3}

def refine(o, size):  # enough corners for the light to change along a wall
    b = bmesh.new(); b.from_mesh(o.data)
    for _ in range(7):
        long = [e for e in b.edges if e.calc_length() > size]
        if not long or len(b.verts) > 260000: break
        bmesh.ops.subdivide_edges(b, edges=long, cuts=1, use_grid_fill=True)
    bmesh.ops.triangulate(b, faces=b.faces); b.to_mesh(o.data); b.free()
def light(o, lamps, samples, gain):
    s = bpy.context.scene; s.cycles.samples = samples; s.cycles.max_bounces = 5; s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[1].default_value = 0 if 'Background' in s.world.node_tree.nodes else 0; L = []
    for x, y, z, p, c, r in lamps: l = bpy.data.lights.new('l', 'POINT'); l.energy = p * 6; l.color = c; l.shadow_soft_size = r; q = bpy.data.objects.new('l', l); q.location = (x, y, z); bpy.context.collection.objects.link(q); L.append(q)
    me = o.data
    for m in me.materials:
        m.use_nodes = True; t = m.node_tree; t.nodes.clear(); out = t.nodes.new('ShaderNodeOutputMaterial'); d = t.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (*m['rgb'], 1); t.links.new(d.outputs[0], out.inputs[0])
    me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = me.color_attributes['ao']; activate(o)
    b = s.render.bake; b.use_pass_direct = b.use_pass_indirect = True; b.use_pass_color = False; v = 0
    for turn in (0, 1):  # both faces, and the brighter one counts: some walls look the other way
        if turn: me.flip_normals()
        bpy.ops.object.bake(type='DIFFUSE', target='VERTEX_COLORS'); a = np.empty(len(me.vertices) * 4, np.float32); me.color_attributes['ao'].data.foreach_get('color', a); a = a.reshape(-1, 4); v = np.maximum(v, a[:, :3].mean(1))
    me.flip_normals(); ref = np.median(v[v > 1e-4]) if (v > 1e-4).any() else 1; print('  lumière médiane %.4f' % ref)
    v = 1 - np.exp(-gain * v / ref); v = .13 + .87 * v
    # A few rounds of smoothing between neighbours take the grain out.
    e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); n = np.zeros(len(v)); np.add.at(n, e[:, 0], 1); np.add.at(n, e[:, 1], 1)
    for _ in range(2): t = np.zeros(len(v)); np.add.at(t, e[:, 0], v[e[:, 1]]); np.add.at(t, e[:, 1], v[e[:, 0]]); v = .5 * v + .5 * t / np.maximum(n, 1)
    for p in me.polygons:
        if me.materials[p.material_index]['group'] == 'glow': v[list(p.vertices)] = 1
    a[:, :3] = v[:, None]; a[:, 3] = 1; me.color_attributes['ao'].data.foreach_set('color', a.reshape(-1)); me['low'] = 0; remove(*L)
def look(o, name, eye, to):
    s = bpy.context.scene
    for m in o.data.materials:
        t = m.node_tree; t.nodes.clear(); out = t.nodes.new('ShaderNodeOutputMaterial'); e = t.nodes.new('ShaderNodeEmission'); a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'ao'; x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; x.inputs[6].default_value = (*m['rgb'], 1); t.links.new(a.outputs[0], x.inputs[7]); t.links.new(x.outputs[2], e.inputs[0]); t.links.new(e.outputs[0], out.inputs[0])
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(c); c.data.lens = 20; c.location = eye; c.rotation_euler = (Vector(to) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); s.camera = c; s.cycles.samples = 16; s.view_settings.view_transform = 'Standard'; s.render.resolution_x, s.render.resolution_y = 760, 480; s.render.filepath = os.path.join(CACHE, 's-%s.png' % name); bpy.ops.render.render(write_still=True)
if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; trial = 'essai' in args
    for name in [a for a in args if a != 'essai'] or list(ROOMS):
        reset(); import atelier; atelier._mats.clear(); g = Hall(); data = ROOMS[name](g); o = g.done(name); size = data.pop('maille', 1.8); refine(o, size); print('  sommets', len(o.data.vertices)); light(o, g.lamps, 64, 1.1); data.update(g.stop)
        crate = Crate(); crate.add('salle', o, angle=35); os.makedirs(os.path.join(OUT, 'monuments'), exist_ok=True); crate.save('monuments/salle-%s.bin' % name)
        os.makedirs(CACHE, exist_ok=True); json.dump(data, open(os.path.join(CACHE, 'salle-%s.json' % name), 'w'))
        if trial: x, y = data['in']; look(o, name, (x + .5, y + 1, 2.2), (0, y + 40, 5.5))
