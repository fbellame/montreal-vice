# The landmarks of Montréal, on their surveyed footprints (plans.json). Seen from
# the street: what is behind the walls is in salles.py. Heights are the real ones.
#   blender -b -P monuments.py -- [essai] [nom…]
import sys, os, random
sys.path.insert(0, os.path.dirname(__file__))
from details import *
ALL = {}
def monument(f): ALL[f.__name__] = f; return f

# ——— Pieces that come back
def facing(g, pts, i, j, yaw=0):  # a frame in the middle of the line i→j of a footprint, looking out
    a, b = pts[i], pts[j]; c = g.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, math.atan2(b[1] - a[1], b[0] - a[0]) + yaw); c.L = math.hypot(b[0] - a[0], b[1] - a[1]); return c
def storeys(g, pts, rows, fill, trim, least=4, step=3.6, **k):  # rows of windows all around: (z, w, h, arch)
    for c in g.sides(pts, least):
        for z, w, h, arch in rows: c.row(.8, c.L - .8, step, z, w, h, fill, trim, arch=arch, n=3, **k)
def portico(g, w, d, z, h, r, n, m, roof=None, pitch=.24, steps=0, rich=True, entab=.16):  # columns under a pediment, standing out from y=0
    if steps: g.steps(0, -d - steps * .36, w + 1.5, steps, z / steps, .36, m)
    g.box(0, -d / 2, 0, w + .8, d + .8, z, m)
    for i in range(n): g.column(-w / 2 + r * 1.4 + (w - r * 2.8) * i / (n - 1), -d + r * 1.3, z, h, r, m, rich=rich)
    g.box(0, -d / 2, z + h, w + .5, d + .5, h * entab, m, under=True); g.tri(0, -d - .2, z + h * (1 + entab), w + .5, d + .4, w * pitch, m, roof)
def nave(g, pts_w, y0, y1, h, rise, wall, roof, fill, trim, step=7, win=(2, 9), sill=5, arch='ogive', buttress=True):  # a long body with a pitched roof, its axis along Y
    w, l = pts_w, y1 - y0; g.prism(rect(0, (y0 + y1) / 2, w, l), 0, h, wall); g.tri(0, y0, h, w, l, rise, wall, roof)
    for s, a, b in ((-1, (-w / 2, y1), (-w / 2, y0)), (1, (w / 2, y0), (w / 2, y1))):
        c = g.side(a, b); n = max(1, round(c.L / step)); c.row(0, c.L, step, sill, *win, fill, trim, arch=arch, n=4)
        if buttress:
            for i in range(n + 1): c.box(c.L * i / n, -.5, 0, .9, 1, h * .8, wall)
def clock(g, x, y, z, r, yaw=0):  # a lit dial with its hands
    c = g.at(x, y, z, yaw); q = [(r * math.cos(i / 24 * TAU), -.1, r * math.sin(i / 24 * TAU)) for i in range(24)]; c.face(q, glow(0xfff3d6))
    o = [(p[0] * 1.14, -.16, p[2] * 1.14) for p in q]
    for i in range(24): j = (i + 1) % 24; c.face([(q[i][0], -.16, q[i][2]), o[i], o[j], (q[j][0], -.16, q[j][2])], metal(0x2a2d31))
    for a, l, t in ((1.0, .55, .1), (2.6, .82, .07)): c.beam((0, -.18, 0), (math.cos(a) * r * l, -.18, math.sin(a) * r * l), r * t, plain(INK))
    for i in range(12): a = i / 12 * TAU; c.beam((math.cos(a) * r * .84, -.14, math.sin(a) * r * .84), (math.cos(a) * r * .97, -.14, math.sin(a) * r * .97), r * .045, plain(INK))

@monument
def stade(g):
    P = offset(plan('stade'), -1); W, V = concrete(0xdcd8cd), concrete(0xc9c4b8); cx = cy = 0
    n = 34
    # Ribs of the bowl: each leaves the ground, leans out, then reaches in to the ring around the field.
    oval = lambda a, rx, ry: (math.cos(a) * rx, math.sin(a) * ry); turn = PI * .75
    spin = lambda p: (p[0] * math.cos(turn) - p[1] * math.sin(turn), p[0] * math.sin(turn) + p[1] * math.cos(turn))
    at = lambda a, k: spin(oval(a, 139 + (92 - 139) * k, 139 + (62 - 139) * k))
    H = [(0, 9), (.02, 16), (.07, 23), (.14, 29), (.24, 35), (.36, 40.5), (.5, 45), (.66, 49), (.84, 52), (1, 53)]; GL, DK, TE = glass(0x31404a), plain(0x3a3c3e), glass(0x7fb0a4); m = 136
    skin = [[(*at(i / m * TAU, k), z + (.5 if i % 2 else 0)) for i in range(m)] for k, z in H]
    for j in range(len(H) - 1):  # concrete below and above, a belt of skylights between the ribs
        for i in range(m):
            q = [skin[j][i], skin[j][(i + 1) % m], skin[j + 1][(i + 1) % m], skin[j + 1][i]]; g.face(q, TE if 3 <= j <= 5 and i % 4 in (0, 3) or j == 4 and i % 4 in (1, 2) else W)
    for j in (3, 4, 5, 6): g.grid([[(p[0], p[1], p[2] + e) for p in skin[j]] for e in (.05, .5)], V, True)
    for i in range(n):  # the 34 ribs: hollow beams that leave the ground, lean out and reach in
        a = (i + .5) / n * TAU; rows = []
        for k, z in H:
            w, h = .017 - .006 * k, 3.4 - 1.5 * k; o = lambda e, kk=k: at(a + e, max(-.04, kk)); rows.append([(*o(-w), z - .4), (*o(-w * .8), z + h), (*o(-w * .25), z + h + .25), (*o(w * .25), z + h + .25), (*o(w * .8), z + h), (*o(w), z - .4)])
        g.grid(rows, V)
        for d in (-.03, .03):  # two legs, spread at the foot
            L = [[(*at(a + d * (1 - t) + e, .05 * (1 - t) - .02 * t + f), 12 * t) for e, f in ((-.011, 0), (.011, 0), (.011, .07), (-.011, .07))] for t in (0, .5, 1)]; g.grid(L, V, True)
        p, q = at(a - .05, .0), at(a + .05, .0); g.face([(*p, 9), (*q, 9), (*q, 10.4), (*p, 10.4)], W)
    for i in range(m):  # the glazed gallery under the bowl
        a, b = i / m * TAU, (i + 1) / m * TAU; p, q = at(a, .07), at(b, .07); g.face([(*p, 0), (*q, 0), (*q, 10), (*p, 10)], GL); g.beam((*p, 0), (*p, 10), .22, metal(0xaab2b5), 4); [g.beam((*p, z), (*q, z), .16, metal(0xaab2b5), 4) for z in (3.2, 6.6)]
        if i % 17 == 0: p, q = at(a, .03), at(b, .03); g.face([(*p, 3.1), (*q, 3.1), (*at(b, .09), 3.3), (*at(a, .09), 3.3)], V)
    g.grid([[(*at(i / 68 * TAU, 1), z) for i in range(68)] for z in (53, 57)], V, True)
    # The roof hangs from the mast on its cables: a shallow tent.
    top = [[(*spin(oval(i / 68 * TAU, 92 * k, 62 * k)), 56.5 + 9 * (1 - k * k) + (1.3 if i % 4 == 0 else 0) * k) for i in range(68)] for k in (1, .8, .6, .4, .2, .02)]; g.grid(top, plain(0xe4e8ea), True); [g.beam(p, q, .22, metal(0xb9c0c4), 3) for r, t in zip(top, top[1:]) for p, q in zip(r[::4], t[::4])]; g.rail([(*spin(oval(i / 68 * TAU, 91, 61)),) for i in range(69)], 57, metal(0xd8dcdd), 1.1, 3, .1)
    mast(g.at(132, 129), cables=True)
def mast(g, cables=False):
    # The leaning tower, in the frame of its own footprint: from its tail in the north-east, over the field.
    W, V = concrete(0xe2ded3), concrete(0xbdb8ac); c = g.at(103, 105, 0, PI * 1.25); c.T = c.T @ Matrix.Diagonal((1.1, 1, 1, 1))  # X runs under the tower
    spine = [(0, 3, 0, 9), (30, 13, 0, 13), (60, 27, 0, 18), (88, 46, 0, 24), (112, 70, 8, 27), (136, 98, 38, 26), (160, 124, 74, 24), (184, 146, 106, 24), (206, 160, 132, 27), (222, 166, 146, 31), (236, 166, 153, 33)]  # along, top, under, half width
    half = [9, 14, 20, 21, 17, 13, 11, 10.5, 11.5, 14, 15.5]; rows = []
    for (x, t, b, _), w in zip(spine, half): rows.append([(x, -w, b), (x, w, b), (x, w * .72, t), (x, -w * .72, t)])
    c.grid(rows, W, True); c.face([tuple(p) for p in rows[-1]], V); c.face([tuple(p) for p in rows[0]][::-1], V)
    for i in range(4, 9):  # windows of the offices, and the track of the cable car on its back
        (x0, t0, b0, _), (x1, t1, b1, _) = spine[i], spine[i + 1]; w0, w1 = half[i], half[i + 1]
        for s in (-1, 1):
            f = lambda k, u: (x0 + (x1 - x0) * k, s * ((w0 + (w1 - w0) * k) * (1 - .28 * u) + .12), (b0 + (b1 - b0) * k) + ((t0 + (t1 - t0) * k) - (b0 + (b1 - b0) * k)) * u)
            for u in (.3, .5, .7):
                q = [f(.06, u - .06), f(.94, u - .06), f(.94, u + .06), f(.06, u + .06)]; c.face(q[::-1] if s > 0 else q, glass(0x2b3842))
    for s in (-1, 1): c.grid([[(x, s * 2.2, t + .1), (x, s * 2.2, t + 1), (x, s * 3.2, t + 1), (x, s * 3.2, t + .1)] for x, t, _, _ in spine], V)
    c.box(186, 0, 148.5, 8, 5, 4, glass(0x3a4a55), red := plain(0xc8342c))
    for z in (154, 158.5, 163): c.box(236.2, 0, z, .5, 25, 2, glass(0x26333c))
    # Wings of the base, over the pools.
    for s in (-1, 1):
        A = [(6, s * 9, 3), (44, s * 17, 21), (84, s * 20, 42), (112, s * 16, 60)]; B = [(18, s * 34, 2), (52, s * 62, 9), (92, s * 78, 9), (126, s * 62, 3)]
        M_ = [tuple((p + q) / 2 - (0 if i < 2 else 6 + 3 * (k == 2)) for i, (p, q) in enumerate(zip(a, b))) for k, (a, b) in enumerate(zip(A, B))]
        c.grid([A, M_, B], W, flip=s > 0); c.grid([B, [(x, y, 0) for x, y, _ in B]], V, flip=s > 0)
    if cables:
        for i in range(14):
            a = i / 14 * TAU; u = 222 + 9 * math.cos(a); v = 11 * math.sin(a); X = 300 + math.cos(a) * 56; Y = math.sin(a) * 42
            c.beam((u, v, 150), (X, Y, 62), .28, metal(0xe8e8e4), 3)
@monument
def biodome(g):
    P = plan('biodome'); W = concrete(0xd9d5ca); q = offset(P, -3); g.prism(q, 0, 7, W); n = len(P); c = (4, -4)
    low = [(*p, 7) for p in P]; g.cornice(q, 6.2, 1.6, 3, W)
    rows = [[((1 - k) * x + k * c[0], (1 - k) * y + k * c[1], 7.8 + h) for x, y, _ in low] for k, h in ((0, 0), (.12, 7), (.3, 13.5), (.5, 18), (.72, 21), (.98, 22.5))]; g.grid(rows, W, True)
    for s in range(6):  # skylights between the arches
        for k, h, d in ((.16, 8.9, .2), (.38, 15.9, .2)):
            for i in range(s, n, 6):
                j = (i + 3) % n; f = lambda m, e, z: ((1 - e) * P[m][0] + e * c[0], (1 - e) * P[m][1] + e * c[1], z)
                if math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) > 4 and s == 0: g.face([f(i, k, 7.8 + h - 1.6 + .6), f(j, k, 7.8 + h - 1.6 + .6), f(j, k + .11, 7.8 + h + 2.6), f(i, k + .11, 7.8 + h + 2.6)], glass(0x53707f))
    for s in g.sides(q, 5): s.row(.5, s.L - .5, 4, 1, 3, 4.4, glass(0x33444e))

@monument
def oratoire(g):
    # Stands on its terrace, 24 m above the street; monuments.js raises the hill.
    S, T, C = stone(0xc9c4b6), stone(0xdad5c8), copper(0x6fa58f); P = plan('oratoire'); G = glass(0x2c343a)
    g.prism(P, 0, 25, stone(0x9c978b), T); up = g.at(0, 0, 24)
    f = up.at(7, 79.2, 0, PI); w = 31  # the crypt: a broad base with rounded ends
    base = [(-30, 9), (-26, 3), (-17, .3), (17, .3), (26, 3), (30, 9), (30, 22), (24, 27), (-24, 27), (-30, 22)]
    f.prism(base, -24, 14, S, T); f.cornice(base, 12.6, 1.2, .6, T); f.cornice(base, 4.2, .5, .25, T); [balusters(c, 0, c.L, 14, 1.15, T, .4, .46, post=3.4) for c in (f.side(a, e) for a, e in zip(base[:5], base[1:6]))]
    for x in (-13.5, -6.75, 0, 6.75, 13.5): f.win(x, .3, 3.1, 8.2 if x else 8.8, plain(0x6e2f24) if not x else G, T, 'rond', .5, .3, .3, bars=0 if not x else 2)
    for x in (-10.1, -3.4, 3.4, 10.1): pilaster(f, x, .3, 0, 1.3, 12.6, T, T, T, .35, 5)
    dentils(f, -17, 17, 12.2, .35, .35, .35, T, .3); [f.box(e * .68, -.14, .5 + 1.9 * j, .95, .1, 1.5, plain(0x86402f)) for e in (-1, 1) for j in range(3)]
    for s in (-1, 1): p = f.at(s * 7.5, -5.5); p.lathe([(.3, 0), (.34, .3), (.12, .6), (.09, 3.6), (.2, 3.7)], plain(0x2b2a29), 8); [p.lathe([(.03, 3.7), (.2, 3.9), (.22, 4.2), (.04, 4.45)], glow(0xffe8bc), 8, o) for o in (-.45, 0, .45)]; p.beam((-.45, 0, 3.7), (.45, 0, 3.7), .06, plain(0x2b2a29), 4)
    for x, y, a in ((-21.6, 1.6, .29), (21.6, 1.6, -.29), (-28.2, 5.6, .96), (28.2, 5.6, -.96)): f.at(x, y, 0, -a if x < 0 else -a).win(0, .8, 2.6, 7, G, T, 'rond', .4, .25, 0, bars=1)
    f.steps(0, -6.6, 12, 8, .15, .7, T)
    # The basilica: a tall façade with its portico, then the great cross under the dome.
    b = f.at(0, 24, 14); H = 29
    b.prism(rect(0, 28, 30, 50), 0, H, S); b.tri(0, 3, H, 30, 50, 7.5, S, C)
    b.prism(rect(0, 58, 68, 27), 0, H - 3, S, copper(0x7fae9b)); b.cornice(rect(0, 58, 68, 27), H - 4.2, 1.2, .7, T); b.prism(rect(0, 92, 30, 44), 0, H - 3, S, copper(0x7fae9b)); b.tri(0, 72, H - 3, 30, 42, 6.5, S, C)
    b.box(0, 1.4, 0, 31, 3.4, H + 1.4, S, T); b.cornice(rect(0, 1.4, 31, 3.4), H - 1.6, 1.3, .6, T)
    b.win(0, 14.4, 13, 11, G, T, 'rond', .9, .5, -.3, 7, bars=5)
    k = b.at(0, -.3); k.box(0, -2.3, 0, 17.8, 5.4, 1.2, T); [order(k, x, -3.5, 1.2, 12, .78, T, T, 16) for x in (-7.2, -2.55, 2.55, 7.2)]; [pilaster(k, x, .4, 1.2, 1.3, 12, T, T, T, .4, 5) for x in (-7.2, -2.55, 2.55, 7.2)]; k.box(0, -2.3, 13.2, 17.5, 5.1, 2, T, None, True); profile(k, -8.9, 8.9, [(o, 13.2 + z) for o, z in ENTAB(2, .7)], T, -4.85); dentils(k, -8.6, 8.6, 14.5, .28, .28, .25, T, -5); balusters(k, -8.6, 8.6, 15.2, 1.2, T, -4.7, .42, post=4.3)
    for x, w, h in ((-4.9, 2.2, 5.6), (0, 2.8, 7), (4.9, 2.2, 5.6)): b.win(x, 1.3, w, h, plain(0x4a3526), T, '', .3, .3); [b.box(x + e * w * .25, -.45, 1.7 + h * .31 * j, w * .36, .08, h * .26, plain(0x5f4633)) for e in (-1, 1) for j in range(3)]; b.win(x, 9.4, w * .7, 2.6, G, T, 'rond', .2, .2, 0, 4, 1)
    b.cornice(rect(0, 1.4, 31, 3.4), 24.4, .5, .35, T); dentils(b, -10.4, 10.4, H - 2.1, .35, .35, .4, T, -.35); b.lathe([(1.5, -.2), (1.5, .2)], T, 4, 0, -.3, H + 3.4); stamp(b, 'priere', 0, -.9, H + 1.6, 3.2, T, 0, 1200)
    for s in (-1, 1):
        b.box(s * 13.4, .8, 0, 5.4, 5, H + 2.5, S, T); b.cornice(rect(s * 13.4, .8, 5.4, 5), H + 1.2, 1.3, .5, T)
        b.lathe([(2.1, H + 2.5), (2.1, H + 7.2), (2.5, H + 7.3), (2.5, H + 7.8)], S, 10, s * 13.4, 1.2); b.lathe([(2.6, H + 7.8), (1.4, H + 10.4), (.05, H + 12.6)], plain(0x9a5b40), 10, s * 13.4, 1.2)
        for z, hh in ((4, 5), (13, 5), (21, 4.4)): b.win(s * 13.4, z, 1.5, hh, G, T, 'rond', .25, .18, -1.75)
        c = b.side((s * 34, 44.5) if s > 0 else (-34, 71.5), (34, 71.5) if s > 0 else (-34, 44.5)); c.win(13.5, 6, 10, 15, G, T, 'rond', .8, .4, n=7, bars=4)
        for y0 in (12, 20, 28, 36): b.side(*((s * 15, y0), (s * 15, y0 + 6))[::s]).win(3, 9, 3, 13, G, T, 'rond', .4, .25, bars=1)
        for y0 in (78, 87, 96, 105): b.side(*((s * 15, y0), (s * 15, y0 + 6))[::s]).win(3, 9, 3, 13, G, T, 'rond', .4, .25, bars=1)
    d = b.at(0, 58, H - 3); r = 19.5  # octagon, drum, dome, lantern
    d.prism(ngon(23, 8, a=PI / 8), 0, 5, S, T); d.cornice(ngon(23, 8, a=PI / 8), 4, 1, .5, T); d.lathe([(r - 1, 5), (r - 1, 15), (r + .6, 15.2), (r + .6, 16.4), (r - .4, 16.6)], S, 32)
    for i in range(16):
        a = (i + .5) / 16 * TAU; k = d.at(math.cos(a) * (r - 1), math.sin(a) * (r - 1), 0, a + PI / 2); k.win(0, 7, 2.6, 6.6, G, T, 'rond', .35, .3, -.12); e = (i / 16) * TAU; k = d.at(math.cos(e) * (r - .7), math.sin(e) * (r - .7), 0, e + PI / 2); k.box(0, 0, 5, 1.1, .9, 10, T)
    for i in range(32): a = i / 32 * TAU; d.at(math.cos(a) * (r + .2), math.sin(a) * (r + .2), 0, a + PI / 2).box(0, 0, 14.5, .5, .6, .6, T, None, True)
    d.rail([((r + .4) * math.cos(i / 40 * TAU), (r + .4) * math.sin(i / 40 * TAU)) for i in range(41)], 16.4, T, 1.1, 1.5, .14); d.dome(r - .2, 25, C, 56, 12, z=16.6, top=2.6)
    for i in range(10): a = (i + .5) / 10 * TAU; k = d.at(math.cos(a) * 17.6, math.sin(a) * 17.6, 23.4, a + PI / 2); k.box(0, .4, 0, 1.5, 2, 2, C); k.win(0, .3, .9, 1.3, INK_ := plain(0x20282c), None, 'rond', y=-.62); k.tri(0, -.7, 2, 1.8, 2, .8, C, None, .06)
    for i in range(20):
        a = i / 20 * TAU; d.grid([[(math.cos(a + e) * (q + .22), math.sin(a + e) * (q + .22), z) for e in (-.012, .012)] for q, z in [((r - .2) * math.cos(t / 7 * PI / 2), 16.6 + 25 * math.sin(t / 7 * PI / 2)) for t in range(7)]], copper(0x86bba5), flip=True)
    d.lathe([(3, 41), (3, 42.2), (2.1, 42.3), (2.1, 47.5), (2.9, 47.7), (2.6, 48.4), (1.5, 51), (.5, 53.5), (.3, 54.5)], C, 12)
    for i in range(8): a = i / 8 * TAU; d.at(math.cos(a) * 2.1, math.sin(a) * 2.1, 0, a + PI / 2).win(0, 43, .9, 3.8, INKG := glass(0x20282c), None, 'rond')
    d.cross(0, 0, 54.3, 6.5, gold(0xd9b25a), .5)

@monument
def notredame(g):
    S, T, R, G, DK = stone(0xe9e3d4), stone(0xf4efe3), metal(0x707c80), glass(0x262c33), plain(0x2b2a29); W = plain(0x5b3a22)
    f = facing(g, [(-25.8, 50.5), (14.8, 55)], 1, 0); W_ = 40.6
    # Body behind the towers, with its tall pointed windows.
    f.prism(rect(0, 55, 38.5, 98), 0, 24, S); f.tri(0, 8, 24, 38.5, 96, 12, S, R)
    for a, b in (((19.25, 14), (19.25, 102)), ((-19.25, 102), (-19.25, 14))):
        c = f.side(a, b)
        for z, h in ((2.6, 7.2), (12, 9)): c.row(0, c.L, 8, z, 2.6, h, stained(0x46506e), T, arch='ogive', n=5, rim=.35, bars=1)
        for i in range(12): c.box(c.L * i / 11, -.6, 0, 1.2, 1.4, 23, S); c.box(c.L * i / 11, -.8, 0, 1.5, 1.8, 9, S, T); crocket(c, c.L * i / 11, -.6, 23, .8, 3.4, T, T)
        c.cornice([(0, 0), (c.L, 0), (c.L, 1), (0, 1)], 23.2, .9, .4, T); balusters(c, 0, c.L, 24, 1, T, 0, 1.1)
    def lancet(c, x, z, w, h, fill=G, d=.55, louvre=False):  # a deep window with its tracery
        pierced(c, x - w * .5 - .5, x + w * .5 + .5, z - .3, z + h + .5, [(x, w, h, 'ogive', z)], T, d, -d, T, False, 6, T, .28); q = [(x + a, -.05, z + b) for a, b in shape(w, h, 'ogive', 6)]; c.face(q, fill); c.box(x, -.18, z, .16, .2, h * .7, T)
        for s in (-1, 1): C = [(x + s * w * .25 + a, z + h * .6 + b) for a, b in shape(w * .46, h * .2, 'ogive', 3)[1:]]; band(c, C, .1, T, -.16, .12)
        K = [(x + w * .17 * math.cos(-t / 14 * TAU), z + h * .83 + w * .17 * math.sin(-t / 14 * TAU)) for t in range(15)]; band(c, K, .1, T, -.16, .12); band(c, [(x + a * 1.28, z + h * .52 + (b - h * .52) * 1.13) for a, b in shape(w, h, 'ogive', 6)[2:]], .2, T, -d, .24)
        if louvre: [c.box(x, -.2, z + .4 + i * .62, w * .9, .3, .12, S, None, True) for i in range(int(h * .72 / .62))]
    for s in (-1, 1):
        t = f.at(s * (W_ / 2 - 5.6), 5.6); q = rect(0, 0, 11.2, 11.2); t.prism(q, 0, 61, S, T)
        for e in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            x, y = e[0] * 5.3, e[1] * 5.3; t.prism(ngon(1.55, 8, x, y, PI / 8), 0, 15.5, S, T); t.prism(ngon(1.3, 8, x, y, PI / 8), 15.5, 66, S)
            for z in (5, 15.5, 23, 30, 42, 50, 59, 64.6): t.cornice(ngon(1.3 if z > 15 else 1.55, 8, x, y, PI / 8), z, .5, .22, T)
            for k in range(8): a = k / 8 * TAU; c = t.at(x + 1.2 * math.cos(a), y + 1.2 * math.sin(a), 0, a + PI / 2); [c.win(0, z, .42, h, DK, T, 'ogive', .09, .08, 0, 2) for z, h in ((32, 8.4), (43.5, 5.6), (51, 7), (60.2, 3.8))] if x * e[0] * math.cos(a) + y * e[1] * math.sin(a) * e[1] * e[1] > -9 else None
            crocket(t, x, y, 66, 1.2, 5, T, T); [crocket(t, x + 1.15 * math.cos(k / 4 * TAU), y + 1.15 * math.sin(k / 4 * TAU), 65.6, .26, 1.8, T, T) for k in range(4)]
        for z in (15.5, 30, 42, 59): t.cornice(q, z, .9, .45, T); t.cornice(q, z - .5, .4, .2, S)
        for c in t.sides(q):
            lancet(c, 5.6, 2.2, 3, 9.6); lancet(c, 5.6, 18, 2.8, 10.4); lancet(c, 5.6, 44.2, 3.6, 13.6, DK, .7, True); rose(c, 5.6, 35.8, 2, T, DK, 8, -.25)
            for i in range(9): x = 1.9 + i * .925; c.win(x, 30.9, .55, 1.9, DK, T, 'ogive', .1, .1, 0, 3); c.win(x, 57, .55, 1.6, DK, T, 'ogive', .1, .1, 0, 3) if abs(i - 4) > 2 else None
            for i in range(5): x = 1.9 + 1.85 * i; c.box(x, .25, 61, 1.05, .6, 2, T); c.box(x, .25, 63, 1.25, .8, .3, T, None, True); c.box(x + .92, .25, 61, .85, .4, .9, T)
    # The porch: three open arches, as deep as a room; saints above, then the gallery.
    c = f.at(0, 1.2); ops = [(x, 4.7, 14.2, 'ogive', 0) for x in (-6, 0, 6)]; pierced(c, -9.3, 9.3, 0, 33, ops, S, 1.6, 0, T, True, 9, T, .55); c.box(0, 5, 15.2, 18.4, 6.8, 17.8, S, T); c.face([(-9.3, 4.6, 0), (9.3, 4.6, 0), (9.3, 4.6, 15.3), (-9.3, 4.6, 15.3)], stone(0xc4beb0)); c.face([(-9.3, 0, 15.2), (9.3, 0, 15.2), (9.3, 7, 15.2), (-9.3, 7, 15.2)], T); c.face([(-9.3, 0, .06), (9.3, 0, .06), (9.3, 7, .06), (-9.3, 7, .06)], T)
    for x in (-6, 0, 6):
        b = c.at(x, 4.55); band(b, [(a * 1.5, h * 1.02) for a, h in shape(2.9, 9, 'ogive', 6)[1:] + [(-1.45, 0)]], .4, T, 0, .5); b.win(0, 6, 2.7, 4.6, stained(0x55608a), T, 'ogive', .2, .25, 0, 5, 1)
        for e in (-1, 1): b.box(e * .78, -.1, 0, 1.5, .2, 5.4, W); [b.box(e * .78, -.24, .5 + 1.6 * j, 1.05, .08, 1.3, plain(0x6d482c)) for j in range(3)]; b.lathe([(.05, -.06), (.05, .06)], gold(0xd9b25a), 6, e * .16, -.3, 2.5)
        b.beam((0, -2, 9), (0, -2, 15), .05, DK, 3); b.lathe([(.1, 7.7), (.34, 7.9), (.34, 8.8), (.08, 9.2)], glow(0xffdf9e), 6, 0, -2)
        for e in (-1, 1): [c.lathe([(.26, 0), (.3, .3), (.2, .4), (.2, 8.6), (.34, 9), (.34, 9.3)], T, 8, x + e * (2.35 + .34 * k), .2 - .28 * k) for k in range(3)]
        pierced(c, x - 1.9, x + 1.9, 16.6, 24.2, [(x, 2.3, 5.8, 'ogive', 17.2)], T, .9, -.35, T, False, 6, T, .25); c.face([(x + a, .5, 17.2 + h) for a, h in shape(2.3, 5.8, 'ogive', 6)], stone(0x8f8a7e)); c.box(x, .1, 17.2, 1.7, .9, .5, T); stamp(c, {-6: 'baton', 0: 'priere', 6: 'livre'}[x], x, .1, 17.7, 3.7, T, 0, 1500)
        c.face([(x - 1.9, -.38, 24.2), (x + 1.9, -.38, 24.2), (x, -.38, 26.6)], T); crocket(c, x, -.3, 26.3, .3, 1.8, T, T)
        for e in (-1, 1): crocket(c, x + e * 2.1, -.3, 24, .32, 2.6, T, T); c.box(x + e * 2.1, -.3, 16.6, .5, .6, 7.4, T)
    for i in range(17): c.win(-8 + i, 27.6, .62, 3.2, DK, T, 'ogive', .12, .14, 0, 3)
    for z, h, o in ((15.3, .9, .5), (26.9, .4, .3), (31.6, 1.2, .6)): c.cornice(rect(0, 5, 18.6, 10), z, h, o, T)
    for i in range(33): c.box(-8.96 + i * .56, -.35, 31.2, .26, .4, .45, T, None, True)
    for i in range(9): x = -8 + 2 * i; c.box(x, .3, 33, 1.15, .6, 1.8, T); c.box(x, .3, 34.8, 1.35, .8, .3, T, None, True); c.box(x + 1, .3, 33, .9, .4, .8, T) if i < 8 else None
    f.steps(0, -2.6, 42, 5, .18, .5, T); b = f.at(0, 104); b.box(0, 0, 0, 20, 6, 16, S, R)
    for x in (-12, 12): p = f.at(x, -3.4); p.lathe([(.28, 0), (.3, .3), (.1, .5), (.07, 3.4), (.14, 3.5)], DK, 8); p.lathe([(.12, 3.5), (.26, 3.7), (.3, 4.3), (.05, 4.6)], glow(0xffe2a0), 6)
@monument
def marie(g):
    S, T, C, G, DK = stone(0xe0dacb), stone(0xf0ebde), copper(0x6fb09b), glass(0x2a3137), plain(0x23221f); CU = copper(0x66a78f); ED = stone(0xa8a396); W = plain(0x3d2c20)
    f = g.at(.5, 57.5, 0, PI + .01); WD = 54
    # Façade: a wall pierced by its porch, giant Corinthian order, attic and saints.
    ops = [(x, 3, 6.6, '' if x else '', .9) for x in (-11.4, -5.6, 5.6, 11.4)] + [(0, 3.8, 7.4, '', .9)] + [(x, 4.2, 8.6, 'rond', .9) for x in (-22.4, 22.4)]
    f.box(0, 6.8, 0, WD, 10.4, 17.8, S); f.box(0, 6, 17.8, WD, 12, 6.8, S, T); pierced(f, -WD / 2, WD / 2, 0, 17.8, [(x, w, h, a, z) for x, w, h, a, z in ops], S, 1.5, 0, T, False, 7, T, .32)
    for s in (-1, 1): f.box(s * WD / 2 - s * .2, .8, 0, .4, 1.6, 17.8, S); k = f.at(s * (WD / 2 - .9), .4, 0, 0)
    for x, w, h, a, z in ops:
        f.face([(x - w / 2, 1.5, z), (x + w / 2, 1.5, z), (x + w / 2, 1.5, z + h), (x - w / 2, 1.5, z + h)], DK if abs(x) > 20 else W)
        if abs(x) < 20: [f.box(x + e * w * .25, 1.42, z + .3 + h * .32 * j, w * .38, .1, h * .28, plain(0x553d2b)) for e in (-1, 1) for j in range(3)]; f.tri(x, -.5, z + h + .4, w + 1.2, .5, .9, T, None, .1); [f.box(x + e * (w / 2 + .5), -.15, z, .5, .4, h + .3, T) for e in (-1, 1)]
        else: [f.beam((x - w / 2 + w * i / 8, 1, z), (x - w / 2 + w * i / 8, 1, z + h * .9), .07, DK, 4) for i in range(1, 8)]
    for x in (-22.4, -11.4, -5.6, 0, 5.6, 11.4, 22.4):  # the windows of the gallery, each with its balcony
        q = [(x + a, .0 - .06, 11.3 + b) for a, b in shape(1.9, 3.8, 'rond', 5)]; f.face(q, G); band(f, [(x + a, 11.3 + b) for a, b in shape(1.9, 3.8, 'rond', 5)[1:] + [(-.95, 0)]], .3, T, 0, .25); balusters(f, x - 1.4, x + 1.4, 10.3, .95, T, -.45, .36, post=2.8); f.box(x, -.3, 10.1, 3.1, .8, .22, T, None, True); f.box(x, -.1, 11.3, .1, .1, 3.2, T); f.box(x, -.1, 13, 1.9, .1, .1, T)
        for e in (-1, 1): f.lathe([(.15, 0), (.13, 3.4), (.2, 3.7)], T, 8, x + e * 1.45, -.35, 11.2)
        f.tri(x, -.55, 15.2, 3.5, .55, .8, T, None, .08) if int(x) % 2 == 0 else f.lathe([(1.7, 0), (1.85, .15), (1.85, .3)], T, 12, x, 0, 15.3, PI, TAU)
    for x in (-25.6, -19.2, -16.9, -14.2, -8.5, -2.75, 2.75, 8.5, 14.2, 16.9, 19.2, 25.6):
        f.box(x, -.75, 0, 2.3, 1.7, 3, T); f.box(x, -.75, 0, 2.6, 2, .5, T); f.box(x, -.75, 2.8, 2.5, 1.9, .3, T)
        if abs(x) < 16: order(f, x, -.8, 3.1, 14.7, .8, T, T, 14)
        else: pilaster(f, x, 0, 3.1, 1.5, 14.7, T, T, T, .4, 5)
    FR = rect(0, 5.6, WD + 1, 13.6); f.prism(FR, 17.8, 20.1, T, None, True); profile(f, -WD / 2 - 1, WD / 2 + 1, [(o + 1.2, 17.8 + z) for o, z in ENTAB(2.4, 1.1)], ED, 0); dentils(f, -WD / 2 - .6, WD / 2 + .6, 19.35, .3, .3, .35, T, -1.45); f.cornice(FR, 19.7, .5, .7, ED)
    f.box(0, 6, 20.1, WD - 1, 12, 4.5, S, T); f.tri(0, -2.4, 20.2, 22, 3.6, 4.4, S, ED, .3); dentils(f, -10.6, 10.6, 20.2, .3, .3, .3, T, -2.4); c = f.at(0, -2.5); stamp(c, 'ange', -1.9, .2, 20.5, 2.2, T, .2, 800); stamp(c, 'ange', 1.9, .2, 20.5, 2.2, T, -.2, 800); c.lathe([(.9, -.05), (.9, .05)], T, 14, 0, .1, 22)
    f.cornice(rect(0, 6, WD - 1, 12), 23.9, .8, .6, T)
    for x in (-22.4, -16.9, -12.6, 12.6, 16.9, 22.4): f.win(x, 21, 1.6, 2, G, T, '', .28, .25, 0, bars=1); [f.box(x + e * 1.9, -.05, 20.3, .7, .3, 3.7, T) for e in (-1, 1)]
    for i in range(13): x = (i - 6) * 4.1; f.box(x, -.2, 24.7, 1.6, 1.6, 1.3, T); f.box(x, -.2, 25.8, 1.8, 1.8, .2, T, None, True); stamp(f, ('livre', 'bras', 'baton', 'priere', 'livre', 'baton')[i % 6], x, -.2, 26, 4, CU, 0, 1100, i % 2 == 0)
    balusters(f, -WD / 2 + .6, WD / 2 - .6, 24.7, 1, T, .1, .5, post=4.1)
    f.steps(0, -6.8, 44, 6, .15, .5, T)
    for s in (-1, 1): f.box(s * 22.4, -5, 0, .7, 4, 1.3, T); [f.beam((s * e, -6.9, 1), (s * e, -4, 1.85), .05, DK, 5) for e in (4, 14)]; [f.beam((s * e, y, 0), (s * e, y, 1 + (y + 6.9) * .293), .05, DK, 5) for e in (4, 14) for y in (-6.9, -5.45, -4)]
    b = f.at(0, 12); b.prism(rect(0, 46, 38, 92), 0, 21, S, T); b.cornice(rect(0, 46, 38, 92), 19.6, 1, .6, T); b.cornice(rect(0, 46, 38, 92), 10.2, .5, .3, T); b.tri(0, 0, 21, 22, 92, 6, S, C)
    b.prism(rect(0, 50, 62, 19), 0, 21, S, T); b.cornice(rect(0, 50, 62, 19), 19.6, 1, .6, T); q = b.at(0, 50, 0, PI / 2); q.tri(0, -31, 21, 19, 62, 5.4, S, C)
    for s in (-1, 1):
        c = b.at(s * 31, 50); A0, A1 = (-PI / 2, PI / 2) if s > 0 else (PI / 2, PI * 1.5); c.lathe([(7, 0), (7, 15), (7.5, 15.2), (7.5, 15.8), (6.8, 16)], S, 18, a0=A0, a1=A1); c.dome(6.8, 4, C, 18, 5, z=16); [c.at(7 * math.cos(a), 7 * math.sin(a), 0, a + PI / 2).win(0, 8, 1.5, 3.6, G, T, 'rond', .25, .2, 0, 4) for a in np.linspace(A0 + .4, A1 - .4, 4)]
        for y in (24, 76): c = b.at(s * 13, y, 21); c.prism(ngon(3.4, 8, a=PI / 8), 0, 2, S, T); c.lathe([(2.7, 2), (2.7, 6), (3.1, 6.2), (3.1, 6.6)], T, 16); [c.at(2.72 * math.cos(a), 2.72 * math.sin(a), 0, a + PI / 2).win(0, 2.7, .9, 2.6, G, T, 'rond', .15, .12, 0, 3) for a in np.arange(8) / 8 * TAU]; c.dome(2.9, 3.4, C, 16, 6, z=6.6, top=.5); c.lathe([(.5, 10), (.5, 11.3), (.7, 11.4), (.05, 12.6)], C, 8); c.cross(0, 0, 12.5, 1.3, gold(0xd9b25a), .1)  # the small domes
    for a, e in (((19, 2), (19, 38)), ((-19, 38), (-19, 2)), ((19, 62), (19, 90)), ((-19, 90), (-19, 62))):
        c = b.side(a, e); c.row(0, c.L, 6, 4, 2.2, 4.4, G, T, arch='rond', n=5, bars=1); c.row(0, c.L, 6, 12, 2.2, 4, G, T, arch='rond', n=5, bars=1)
        for i in range(round(c.L / 6) + 1): pilaster(c, min(max(c.L * i / round(c.L / 6), .7), c.L - .7), 0, 0, 1.1, 19.6, T, T, T, .25, 3)
    d = b.at(0, 50, 21); H_ = lambda t: 17.8 + 15.5 * math.sin(t * PI / 2); R_ = lambda t: 11.7 * math.cos(t * PI / 2)
    d.prism(rect(0, 0, 25, 25), 0, 5, S, T); d.cornice(rect(0, 0, 25, 25), 4, .8, .5, T); d.lathe([(11.6, 5), (11.6, 14.6), (13, 14.9), (13, 15.9), (11.6, 16.2), (11.6, 17.8)], T, 48)
    for i in range(16):
        a = i / 16 * TAU
        for e in (-.055, .055): order(d, math.cos(a + e) * 12.5, math.sin(a + e) * 12.5, 5, 9.7, .36, T, T, 8)
        a += PI / 16; k = d.at(math.cos(a) * 11.6, math.sin(a) * 11.6, 0, a + PI / 2); k.win(0, 7, 2, 5.4, G, T, 'rond', .3, .25, -.05, 5, 1); k.tri(0, -.5, 12.9, 2.9, .4, .7, T, None, .06)
        k = d.at(math.cos(a) * 9.9, math.sin(a) * 9.9, 21.2, a + PI / 2); i % 2 == 0 and (k.box(0, 0, 0, 1.3, 1.4, 1.7, C), k.win(0, .2, .8, 1.2, DK, None, '', y=-.7), k.tri(0, -.8, 1.7, 1.6, 1.4, .7, C, None, .06))
    d.dome(11.7, 15.5, C, 48, 11, z=17.8, top=2)
    for i in range(16): a = i / 16 * TAU; d.grid([[(math.cos(a + e) * (R_(t / 10) + o), math.sin(a + e) * (R_(t / 10) + o), H_(t / 10)) for e, o in ((-.03, .05), (-.022, .32), (.022, .32), (.03, .05))] for t in range(9)], copper(0x86c2ad), flip=True)
    d.lathe([(2.4, 33), (2.4, 34.2), (1.5, 34.4), (1.5, 39), (2.3, 39.2), (2.3, 39.6), (1.8, 40.4), (.6, 42.6), (.5, 43)], C, 16); [d.column(1.95 * math.cos(i / 8 * TAU), 1.95 * math.sin(i / 8 * TAU), 34.3, 4.9, .17, C, 6) for i in range(8)]; d.rail([(2.7 * math.cos(i / 16 * TAU), 2.7 * math.sin(i / 16 * TAU)) for i in range(17)], 33.6, C, .9, 1, .07); d.lathe([(.05, 43), (.5, 43.3), (.8, 43.8), (.5, 44.3), (.05, 44.6)], gold(0xd9b25a), 12); d.cross(0, 0, 44.4, 4.6, gold(0xd9b25a), .35)
@monument
def biosphere(g):
    # The cage itself is drawn by its own material, on the sphere that closes the file.
    W, K, CO, C2 = metal(0xd5d9da), metal(0x8d9698), concrete(0xbdb9af), concrete(0xa9a59b); G, GP = glass(0x4a6472), glass(0x86a9b8); LE, WD, WA = (plain(0x4f7d3c), plain(0x6a9a4a), plain(0x3d6a34)), plain(0xa07a50), glass(0x2f6f86); random.seed(67)
    g.lathe([(30.2, 0), (30.2, 2.4), (30.5, 2.5), (30.5, 2.7), (28.9, 2.7), (29.2, 2.4), (29.2, 0)], CO, 64, a0=-PI / 2 + .16, a1=PI * 1.5 - .16)
    for i in range(20): a = -PI / 2 + .3 + (TAU - .6) * i / 19; g.at(30.4 * math.cos(a), 30.4 * math.sin(a), 0, a).box(0, 0, 0, 1, .7, 2.9, C2); g.lathe([(.12, 2.9), (.16, 3.15), (.02, 3.3)], glow(0xfff0cc), 6, 30.3 * math.cos(a), 30.3 * math.sin(a))
    for k in range(6): g.lathe([(29 - k * 4.8, .05 + .004 * k), (29 - (k + 1) * 4.8 + .1, .05 + .004 * k)], C2 if k % 2 else CO, 48, flip=True)
    for s in (-1, 1): g.box(s * 3.4, -32, 0, .5, 12, 1.1, CO); g.beam((s * 3.4, -38, 1.5), (s * 3.4, -26, 1.5), .08, K, 5); [g.beam((s * 3.4, -38 + i * 2, 1), (s * 3.4, -38 + i * 2, 1.5), .06, K, 4) for i in range(7)]
    def tree(x, y, h, r, tub=True):
        if tub: g.prism(ngon(1.1, 8, x, y), 0, .7, WD, plain(0x4a3a2a))
        g.beam((x, y, 0), (x + .1, y, h * .6), .2, plain(0x5a4632), 6)
        for i in range(7): a, q = i * 2.4, r * .5 * (i > 0); g.lathe([(.05, -r * .55), (r * .5, -r * .3), (r * .66, 0), (r * .42, r * .36), (.05, r * .5)], LE[i % 3], 7, x + q * math.cos(a), y + q * math.sin(a), h * .72 + r * .22 * (i % 3) + (r * .5 if not i else 0))
    for a in (.35, .8, 1.5, 2.1, 2.75, 3.4, 3.95, 5.5, 5.95): q = 23.5 + 2 * math.sin(a * 7); tree(q * math.cos(a), q * math.sin(a), 5 + 1.6 * math.sin(a * 5), 2)
    for a0, a1, r0, r1 in ((.1, 1.2, 25.6, 28.4), (1.9, 3, 25.6, 28.4), (3.3, 4.2, 25.4, 28.4)):  # planted beds
        g.lathe([(r0, 0), (r0, .6), (r0 + .3, .6), (r1, .55), (r1, 0)], CO, 20, a0=a0, a1=a1)
        for i in range(70): a, q = random.uniform(a0, a1), random.uniform(r0 + .4, r1 - .2); h = random.uniform(.3, 1); g.lathe([(.03, 0), (.3 * h + .1, h * .4), (.02, h)], random.choice(LE), 5, q * math.cos(a), q * math.sin(a), .55)
    for x, y, w, d in ((16, -9, 9, 13), (-19, -8, 7, 11)):  # the pools under the dome
        g.box(x, y, 0, w, d, .5, CO); g.box(x, y, .5, w - .8, d - .8, .03, WA, WA); [g.lathe([(.05, 0), (.3, .02), (.28, .05)], random.choice(LE), 8, x + random.uniform(-.4, .4) * w, y + random.uniform(-.4, .4) * d, .53) for _ in range(14)]
    def rooms(x, y, z, w, d, h):  # a glazed volume: posts, rails, a roof that overhangs
        g.box(x, y, z, w - .3, d - .3, h, GP); [g.box(x + i * w / 2, y + j * d / 2, z, .3, .3, h, W) for i in (-1, 1) for j in (-1, 1)]; g.box(x, y, z + h, w + 1, d + 1, .35, W, CO, True)
        for c in g.sides(rect(x, y, w, d)): n = max(2, round(c.L / 1.6)); [c.box(c.L * i / n, 0, z, .1, .14, h, W) for i in range(1, n)]; [c.box(c.L / 2, 0, z + h * t, c.L, .14, .1, W) for t in (.02, .34, .97)]
        g.box(x, y, z + .05, w * .5, d * .4, h * .45, plain(0xd9772e)); [g.box(x + e * w * .3, y, z + h - .5, .14, d * .7, .1, glow(0xfff0cc), None, True) for e in (-1, 0, 1)]
    def deck(x, y, w, d, z, inner=(), legs=True):
        g.box(x, y, z, w, d, .35, W, CO, under=True); [g.box(x + w * (i / 8 - .5) * .98, y, z - .45, .16, d, .45, W, None, True) for i in range(9)]; [g.box(x, y + d * (i / 5 - .5) * .98, z - .28, w, .12, .28, K, None, True) for i in range(6)]; [g.box(x + w * (i - 1.5) / 4, y + d * (j - 1) / 3, z - .12, .9, .5, .08, glow(0xfff0cc), None, True) for i in range(4) for j in range(3)]; g.box(x, y, z - 1.15, w, .2, .18, W, None, True); m = [(x - w / 2, y - d / 2), (x + w / 2, y - d / 2), (x + w / 2, y + d / 2), (x - w / 2, y + d / 2)]
        for c in g.sides(m):  # a truss along each edge, and a railing above
            n = max(3, round(c.L / 2.2)); c.box(c.L / 2, .1, z - 1.2, c.L, .2, .2, W, None, True); [c.beam((c.L * i / n, .1, z - 1.1 if i % 2 else z), (c.L * (i + 1) / n, .1, z if i % 2 else z - 1.1), .12, W, 4) for i in range(n)]
            c.box(c.L / 2, .08, z + 1.4, c.L, .09, .07, K, None, True); [c.box(c.L / 2, .08, z + .35 + .26 * k, c.L, .03, .03, K, None, True) for k in range(1, 4)]; [c.box(c.L * i / n, .08, z + .35, .08, .08, 1.05, K) for i in range(n + 1)]
        for r in inner: rooms(x + r[0], y + r[1], z + .35, *r[2:])
        if legs:
            for i in (-1, 1):
                for j in (-1, 1):
                    X, Y = x + i * (w / 2 - 2), y + j * (d / 2 - 2); Z = z - 1; [g.box(X + a, Y + b, 0, .26, .26, Z, W) for a, b in ((-.9, -.9), (.9, -.9), (.9, .9), (-.9, .9))]; n = max(2, round(Z / 1.9)); g.box(X, Y, 0, 2.6, 2.6, .5, CO)
                    for k in range(n):
                        a, b = Z * k / n, Z * (k + 1) / n; s = 1 if k % 2 else -1
                        for u, v in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))): u, v = (u, v) if s > 0 else (v, u); g.beam((X + u[0] * .9, Y + u[1] * .9, a), (X + v[0] * .9, Y + v[1] * .9, b), .1, W, 4); g.beam((X + u[0] * .9, Y + u[1] * .9, b), (X + v[0] * .9, Y + v[1] * .9, b), .08, W, 4)
    deck(-3, 4, 34, 22, 7.5, ((-7, 1, 16, 14, 4.4), (10, 3, 8, 11, 3.6))); deck(5, -1, 24, 28, 15, ((2, 5, 13, 12, 4.2),)); deck(-2, 6, 26, 15, 22.5, ((-3, 0, 14, 9, 4),)); deck(6, 2, 14, 13, 30.5)
    for x in (-10, 2): tree(x, -3, 0, 0, False) if 0 else None
    for (x0, y0, z0), (x1, y1, z1) in (((-17.5, -15, 0), (-9, -7, 7.8)), ((14, -6, 7.8), (14, -14, 15.3)), ((-4, -14, 15.3), (-12, -1, 22.8))):  # stairs in the air
        n = round((z1 - z0) / .19); dx, dy = (x1 - x0) / n, (y1 - y0) / n; yaw = math.atan2(dy, dx); [g.box(x0 + dx * i, y0 + dy * i, z0 + .19 * i, .36, 1.7, .07, K, None, True, yaw) for i in range(n + 1)]; nx, ny = -math.sin(yaw) * .88, math.cos(yaw) * .88
        for e in (-1, 1): a, b = (x0 + nx * e, y0 + ny * e), (x1 + nx * e, y1 + ny * e); g.beam((*a, z0 - .1), (*b, z1 - .1), .24, W, 4); g.beam((*a, z0 + 1), (*b, z1 + 1), .08, K, 5); [g.beam((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z0 + (z1 - z0) * t), (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z0 + (z1 - z0) * t + 1), .05, K, 4) for t in np.linspace(0, 1, 9)]
    c = g.at(-16.5, 12); c.box(0, 0, 0, 3.6, 3.6, 34, GP, W); [c.box(i * 1.85, j * 1.85, 0, .3, .3, 35, W) for i in (-1, 1) for j in (-1, 1)]; [c.cornice(rect(0, 0, 3.7, 3.7), z, .18, .12, W) for z in np.arange(2.4, 35, 2.4)]; c.box(0, 0, 9, 2.8, 2.8, 2.6, plain(0xd9772e))  # the glass lift
    for x, y, t in ((9, -19, 0xd9772e), (12.5, -19, 0x2f8f8a), (-9, -19, 0x5a8f3c), (-12.5, -19, 0xe0b23a)): g.box(x, y, 0, 2.2, .3, 2.5, plain(t)); g.box(x, y - .17, .9, 1.8, .04, 1.2, plain(0xf1eee4)); g.box(x, y - .2, 1.2, 1.1, .03, .6, plain(t))  # exhibition panels
    for x, y in ((6.5, -14.5), (-6.5, -14.5), (6.5, -23), (-6.5, -23)): g.box(x, y, .42, 2.2, .6, .1, WD); [g.box(x + e * .8, y, 0, .12, .5, .42, K) for e in (-1, 1)]
    e = g.at(10.5, 9, 0); e.lathe([(1.6, 0), (1.6, .8), (1.4, .9)], CO, 20); e.lathe([(2.1 * math.cos(t), 3.3 + 2.1 * math.sin(t)) for t in np.linspace(-PI / 2 + .01, PI / 2 - .01, 14)], plain(0x2f74b0), 24)  # a great globe
    for i in range(9): a, t = i * 2.1, math.sin(i * 1.7) * .9; o = Vector((math.cos(a) * math.cos(t), math.sin(a) * math.cos(t), math.sin(t))); u = o.cross(Vector((0, 0, 1))).normalized(); v = o.cross(u); R = .5 + .25 * math.sin(i * 3); e.face([tuple(Vector((0, 0, 3.3)) + (o * 2.0 + (u * math.cos(k / 9 * TAU) + v * math.sin(k / 9 * TAU) * .8) * R * (1 + .25 * math.sin(k * 2.7 + i))).normalized() * 2.14) for k in range(9)], LE[i % 2])
def cage(r, level, z):  # every triangle carries its own corners, which the material turns into bars
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=level, radius=r); o = bpy.context.object; me = o.data; v, f, t = [], [], []
    for p in me.polygons:
        q = [me.vertices[i].co for i in p.vertices]
        if min(c.z for c in q) + z < -1: continue
        n = len(v); v += [(c.x, c.y, max(c.z + z, .1)) for c in q]; f.append((n, n + 1, n + 2)); t += [1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1]
    remove(o); o = mesh(v, f, mat('treillis')); o.data.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', [float(x) for x in t]); return o

@monument
def habitat(g):
    random.seed(67); P = plan('habitat'); C = [concrete(c) for c in (0xc4b59d, 0xbcae97, 0xcabca5)]; G = glass(0x2f3a42); TREE = plain(0x5b7f45)
    a = math.radians(28.6); g = g.at(0, 0, 0, a); ca, sa = math.cos(a), math.sin(a); w, d, h = 11.7, 6.4, 3.05
    home = lambda x, y: (x * ca - y * sa, x * sa + y * ca); taken = {}
    def ground(x, y): return sum(inside(P, *home(x + i * 4, y + j * 2)) for i in (-1, 0, 1) for j in (-1, 1)) >= 3
    peaks = [(-92, 11), (-18, 12), (62, 12), (104, 9)]
    for k in range(12):
        for i in range(-11, 12):
            for j in range(-6, 7):
                x, y = i * w * 1.06 + (k % 2) * 3.6 + (j % 2) * 4.5, j * d * 1.5 + (k % 3) * 2.2
                if not ground(x, y): continue
                top = max(t - abs(x - c) / 7.5 for c, t in peaks)
                if k > top or random.random() < (.12 if k < 2 else .36): continue
                under = [t for t in taken.get(k - 1, ()) if abs(t[0] - x) < w * .85 and abs(t[1] - y) < d * .95] if k else [1]
                if not under: continue
                taken.setdefault(k, []).append((x, y)); turn = PI / 2 if (i + j + k) % 5 == 0 else 0; m = random.choice(C); b = g.at(x, y, k * h, turn); b.box(0, 0, 0, w, d, h - .12, m, concrete(0xa39a89), under=k > 0)
                for s in (0, PI):
                    c = b.at(0, 0, 0, s); c.win(random.choice((-2.6, 2.4)), .75, 3.4, 1.55, G, y=-d / 2); c.win(random.choice((-4.6, 4.5)), .75, 1.1, 1.55, G, y=-d / 2)
                c = b.at(0, 0, 0, PI / 2); c.win(0, .5, 2.6, 2.1, G, y=-w / 2)
                if random.random() < .55:
                    b.box(0, -d / 2 + .1, h - .12, w, .18, 1, m); b.box(-w / 2 + .1, 0, h - .12, .18, d, 1, m)
                    if random.random() < .5: b.box(w / 2 - 1.6, 0, h - .1, 1.8, 2.4, 1 + random.random(), TREE)
    for x in (-60, 20, 84): g.box(x, 2, 0, 5, 5, 37, C[0])

@monument
def bonsecours(g):
    S, T, R, G = stone(0xb9b4a6), stone(0xcfcabd), metal(0xa9b0b2), glass(0x2c343b); P = plan('bonsecours'); g = g.at(0, 0, 0, .256)
    for x, w, d, h in ((0, 158, 15.5, 11.5), (-71, 15, 20.5, 13), (71, 15, 20.5, 13), (-28, 14, 17, 12.2), (28, 14, 17, 12.2)):
        q = rect(x, 0, w, d); g.prism(q, 0, h, S); g.cornice(q, h - .8, .8, .5, T); g.slope(offset(q, .5), h, h + 4, d * .36, R, R)
    for s in (0, PI):
        c = g.at(0, 0, 0, s)
        for a, b in ((-63, -36), (-20, -11), (11, 20), (36, 63)): c.row(a, b, 4.4, 1, 2.4, 4.4, G, T, arch='rond', y=-7.75); c.row(a, b, 4.4, 7, 1.6, 2.8, G, T, y=-7.75, bars=1)
        for x in (-71, 71): c.row(x - 7, x + 7, 4.4, 1, 2.4, 4.6, G, T, arch='rond', y=-10.25); c.row(x - 7, x + 7, 4.4, 7.4, 1.6, 3, G, T, y=-10.25, bars=1)
        for x in (-28, 28): c.row(x - 6, x + 6, 4, 1, 2.4, 4.6, G, T, arch='rond', y=-8.5); c.row(x - 6, x + 6, 4, 7.2, 1.6, 3, G, T, y=-8.5)
        for x in range(-60, 61, 12):
            if abs(x) > 12: c.box(x, -5.4, 12.5, 1.6, 2, 2.6, S, R); c.win(x, 12.9, 1, 1.6, G, T, '', .12, .08, -6.4)
    g.box(0, 0, 0, 24, 20, 15.5, S, R); g.cornice(rect(0, 0, 24, 20), 14.6, .9, .6, T)
    portico(g.at(0, 10, 0, PI), 14, 5.5, 2.4, 9, .72, 6, T, R, .2, 9, rich=False); portico(g.at(0, -10), 14, 2.6, 1, 10.4, .66, 4, T, R, .2, rich=False)
    d = g.at(0, 0, 15.5); d.lathe([(9.6, 0), (9.6, 2.4), (8.5, 2.5), (8.5, 12), (9.5, 12.2), (9.5, 13.2), (8.6, 13.4)], T, 32)
    for i in range(16):
        a = i / 16 * TAU; d.column(math.cos(a) * 9, math.sin(a) * 9, 2.4, 9.8, .42, T, 8, False); k = d.at(math.cos(a + PI / 16) * 8.5, math.sin(a + PI / 16) * 8.5, 0, a + PI / 16 + PI / 2); k.win(0, 4, 1.7, 6, G, T, 'rond', .25, .15, -.05, bars=1)
    d.dome(8.7, 9, R, 32, 8, z=13.4, top=1.6); d.lathe([(1.9, 22.2), (1.9, 23), (1.3, 23.2), (1.3, 26.2), (1.9, 26.4), (1.3, 27.6), (.2, 29), (.05, 31.5)], R, 12)

@monument
def chapelle(g):
    S, T, C, G = stone(0xa9a497), stone(0xc6c1b3), copper(0x79b39e), stained(0x3c4c70); g = g.at(-3, 18, 0, PI + .29)
    nave(g, 19, 2, 36, 11, 8, S, metal(0x8c9698), G, T, 6, (1.6, 6), 3, 'rond', False)
    g.box(0, 1.2, 0, 21, 2.8, 12, S, T); g.tri(0, -.2, 12, 21, 3, 8, S, C); g.win(0, .6, 3.4, 6, plain(0x6b2f22), T, 'rond', .5, .4, -.2)
    for x in (-6, 6): g.win(x, .5, 2, 4.4, plain(0x6b2f22), T, 'rond', .35, .3, -.2); g.win(x, 7, 1.6, 4, G, T, 'rond', .3, .25, -.2)
    g.win(0, 8.6, 2.6, 5.6, G, T, 'rond', .35, .3, -.2)
    for s in (-1, 1):
        t = g.at(s * 9.8, 1.4); t.prism(ngon(1.9, 8, a=PI / 8), 0, 16, S); t.lathe([(2.1, 16), (1.5, 16.4), (1.5, 19.6), (2, 19.9)], C, 8); t.dome(1.9, 1.6, C, 8, 4, z=19.9); t.lathe([(.5, 21.3), (.05, 25)], C, 6)
    t = g.at(0, 2.2); t.box(0, 0, 14, 5.6, 5.6, 9, S, C); t.cornice(rect(0, 0, 5.6, 5.6), 22.4, .8, .5, C)
    for k, (r, z, h) in enumerate(((2.7, 23.2, 6), (2.0, 30, 4.6))):
        t.lathe([(r * .55, z), (r * .55, z + h)], plain(0x23282c), 8)
        for i in range(8): a = (i + .5) / 8 * TAU; t.box(math.cos(a) * r, math.sin(a) * r, z, .42, .42, h, C, yaw=a)
        t.prism(ngon(r * 1.25, 8, a=PI / 8), z + h, z + h + .7, C, C, True)
    t.spire(0, 0, 35.3, 2, 10.5, C); t.cross(0, 0, 45.4, 2, gold(0xd9b25a), .14)
    # Star of the Sea, arms open towards the harbour, between her angels.
    b = g.at(0, 37, 0, PI); b.box(0, 1.5, 0, 15, 5, 13, S, T); b.rail([(-7.5, -1), (7.5, -1)], 13, T, 1, 1.2, .16); b.win(0, 2, 2.2, 6, G, T, 'rond', .3, .25, -1); b.box(0, 1.2, 13, 5, 4, 6, S, C); b.dome(2.6, 2.2, C, 12, 5, y=1.2, z=19); b.statue(0, 1.2, 21, 6, copper(0x8cc0ac), 0, .2)
    b.at(0, 1.2, 21).beam((-.6, 0, 4.6), (-1.9, -.7, 4.2), .2, copper(0x8cc0ac))
    for s in (-1, 1): b.statue(s * 6, .5, 14, 3.2, copper(0x8cc0ac), 0, .5)

@monument
def hdv(g):
    S, T, R, G = stone(0xb6b1a3), stone(0xcac5b7), copper(0x55605f), glass(0x2a3239); P = plan('hdv')
    g = g.at(0, -1, 0, .05); q = rect(0, 0, 68, 35); H = 17.5; g.prism(q, 0, H, S); storeys(g, q, ((1, 1.5, 2.6, 'rond'), (5.4, 1.8, 4.4, 'rond'), (11.6, 1.6, 3.8, '')), G, T, step=4.2, bars=1)
    g.cornice(q, 4.4, .5, .3, T); g.cornice(q, 10.4, .6, .35, T); g.cornice(q, H - .9, 1, .8, T); g.slope(q, H, H + 8, 4, R, R)
    for s in (0, PI):
        c = g.at(0, 0, 0, s)
        for x in range(-24, 25, 6):
            if abs(x) > 6: c.box(x, -15.2, H, 2.4, 3, 3.6, S, R); c.win(x, H + .7, 1.3, 2.2, G, T, 'rond', .2, .15, -16.7)
    for x, y in ((-29, -13), (29, -13), (29, 13), (-29, 13)):  # pavilions with their tall roofs
        r = rect(x, y, 13, 12); g.prism(r, 0, H + 1.6, S); g.cornice(r, H + .6, 1, .8, T); g.slope(r, H + 1.6, H + 12.5, 3, R, R); g.cornice(offset(r, -3), H + 12.5, .5, .4, metal(0x3b4144))
        for c in g.sides(r): c.row(1, c.L - 1, 4, 5.4, 1.8, 4.4, G, T, arch='rond', bars=1); c.row(1, c.L - 1, 4, 11.6, 1.6, 3.8, G, T, bars=1); c.row(1, c.L - 1, 4, 1, 1.5, 2.6, G, T, arch='rond'); c.box(c.L / 2, 1.2, H + 1.6, 3, 2.4, 4.6, S, R); c.win(c.L / 2, H + 2.4, 1.7, 3, G, T, 'rond', .25, .18)
        g.box(x * 1.14, y * .9, H + 2, 1.6, 2.6, 13.5, S, T)
    f = g.at(0, -17.5); f.box(0, 1, 0, 17, 5, H + 4.5, S, T); f.cornice(rect(0, 1, 17, 5), H + 3.4, 1.1, .7, T)
    f.steps(0, -12.5, 15, 14, .2, .42, T); f.box(0, -3.4, 0, 15, 4.8, 2.8, T); f.win(0, 2.9, 2.8, 5, plain(0x3b2a1e), T, 'rond', .4, .3, -1.5)
    for x in (-6, -3.6, 3.6, 6): f.column(x, -4.6, 2.8, 6, .42, T); f.column(x, -2.1, 10.2, 6.4, .42, T)
    f.box(0, -3.6, 8.8, 14.6, 4, .9, T, under=True); f.rail([(-7.2, -5.5), (7.2, -5.5)], 9.7, T, 1.1, .9, .16)  # the balcony of 1967
    f.row(-7, 7, 4.6, 10.4, 2, 5.4, G, T, arch='rond', y=-1.5); clock(f, 0, -1.6, H + 1.2, 1.25); f.tri(0, -1.8, H + 4.5, 9, 5, 2.6, S, R)
    t = g.at(0, 2, H + 8); t.box(0, 0, -1, 7.5, 7.5, 6, S, R); t.cornice(rect(0, 0, 7.5, 7.5), 4.2, .8, .5, R)
    for i in range(4): t.at(0, 0, 0, i * PI / 2).at(0, -3.8).win(0, .6, 2, 3, G, T, 'rond')
    for r, z, h in ((2.9, 5, 6.5), (1.9, 12.6, 3.2)):
        t.lathe([(r * .5, z), (r * .5, z + h)], plain(INK), 8)
        for i in range(8): a = (i + .5) / 8 * TAU; t.box(math.cos(a) * r, math.sin(a) * r, z, .5, .5, h, R, yaw=a)
        t.prism(ngon(r * 1.3, 8, a=PI / 8), z + h, z + h + .9, R, R, True)
    t.spire(0, 0, 16.6, 2.2, 7, R); t.beam((0, 0, 23), (0, 0, 27), .12, metal(0x888888)); g.box(0, 19, 0, 64, 6, 9, S, R)

@monument
def pvm(g):
    g = g.at(0, 0, 0, -.016); A = lattice(0xc9cdcd); D = plain(0x3b4045)
    for w, d in ((36, 88), (88, 36)):
        q = rect(0, 0, w, d); g.prism(q, 9, 172, A); g.prism(offset(q, -1.2), 172, 186, D, plain(0x77797a)); g.cornice(q, 171, 1.6, .3, metal(0xc9cdcd)); g.cornice(offset(q, -.6), 184.6, 2, .6, metal(0xd5d8d8)); g.cornice(q, 92, 3, .15, D); g.prism(offset(q, -3), 0, 9, glass(0x39464e))
        for c in g.sides(offset(q, -.5)):
            for i in range(int(c.L / 6) + 1): c.box(min(c.L, i * 6) , 0, 0, .8, .8, 9, metal(0xc9cdcd))
    for x in (-1, 1):
        for y in (-1, 1): q = rect(x * 31, y * 31, 26, 26); g.prism(q, 0, 11, ribbon(0xbfc2bf), concrete(0xa8a69e)); g.cornice(q, 10.2, 1, .3, metal(0xc9cdcd))
    g.lathe([(3, 186), (3, 189), (1.6, 189), (1.6, 191), (.05, 191.4)], metal(0xdadcdc), 12)
@monument
def mille(g):
    S, D = pierced(0xb9aa94), glass(0x2f6a66); P = plan('mille'); q = offset(P, -.5); g.prism(q, 0, 19, S, concrete(0x9d9587)); g.cornice(q, 18.2, 1.2, .5, stone(0xc2b49f)); g.cornice(q, 6, .8, .4, stone(0xc2b49f))
    for c in g.sides(q, 20): c.row(2, c.L - 2, 7, .8, 4.6, 4.8, glass(0x2f3c42), stone(0xc2b49f))
    t = g.at(1, 8); w = 42; oct_ = lambda w, k: [(-w / 2 + k, -w / 2), (w / 2 - k, -w / 2), (w / 2, -w / 2 + k), (w / 2, w / 2 - k), (w / 2 - k, w / 2), (-w / 2 + k, w / 2), (-w / 2, w / 2 - k), (-w / 2, -w / 2 + k)]
    t.prism(oct_(w, 4), 19, 138, S); t.prism(oct_(w - 1.5, 8), 138, 168, S); t.cornice(oct_(w, 4), 137, 1.4, .3, stone(0xc2b49f))
    for i in range(4):
        c = t.at(0, 0, 0, i * PI / 2); c.box(0, -w / 2 - .2, 19, 13, .8, 138, D); c.box(0, -w / 2 - .4, 19, .7, 1, 140, stone(0xc2b49f)); c.win(0, 145, 11, 20, D, stone(0xc2b49f), 'ogive', .8, .5, -w / 2 + .6)
        for x in (-1, 1): c.box(x * 12.4, -w / 2 + 2, 138, 6, 4, 13, S, concrete(0x9d9587))
    r = oct_(w - 1.5, 8); up = t.slope(r, 168, 196, 14.5, copper(0x3f8d83)); t.prism(up, 196, 199, copper(0x3f8d83)); t.slope(up, 199, 205, 4, copper(0x357a72), copper(0x357a72))
    for i in range(4): c = t.at(0, 0, 0, i * PI / 2); c.face([(-7, -19.6, 169), (7, -19.6, 169), (3, -7.6, 193), (-3, -7.6, 193)], D)
@monument
def rene(g):
    B, D = ribbon(0xc7cfca), pierced(0xb8bdb6); R = [(-33.6, -36.8), (2.5, -36.8), (7, -33)] + [(14.8 - .0098 * (y + 2) ** 2 * (1 if y > 0 else .55), y) for y in range(-28, 50, 6)] + [(-3, 57), (-12, 58), (-13.6, 63), (-33.6, 62.8)]
    g.prism(R, 14, 186, B); g.prism(offset(R, .2), 0, 14, glass(0x3c4b52)); g.prism(offset(R, -2), 186, 199, D, concrete(0x8c908c)); g.cornice(offset(R, -1), 190, 1, 6, metal(0xd5dad6)); g.cornice(R, 14, 1.4, .5, metal(0xd5dad6))
    for c in g.sides(R, 4):
        for i in range(int(c.L // 9) + 1): c.box(min(c.L, i * 9), -.2, 0, 1, 1, 14, D)
    g.prism([(-30.9, -54.9), (5, -58), (29.6, -53.7), (29.6, -29.4), (8, -29.4), (2.5, -36.8), (-33.6, -36.8)], 0, 118, D, concrete(0x8c908c)); g.lathe([(.9, 199), (.6, 212), (.3, 226)], metal(0xeeeeee), 6, -14, 10)
@monument
def bourse(g):
    K, C, D = black(0x26282b), concrete(0xbab3a5), plain(0x1a1c1f); t = g.at(-25, 0)
    for z0, z1, w in ((8, 62, 43.5), (68, 126, 42), (132, 180, 40.5)): t.prism(rect(0, 0, w, w), z0, z1, K, D)
    for z0, z1, w in ((0, 8, 37), (62, 68, 38.5), (126, 132, 37), (180, 190, 36.5)): t.prism(rect(0, 0, w, w), z0, z1, D, D)
    for x in (-1, 1):
        for y in (-1, 1): t.grid([[(x * (s + e[0]), y * (s + e[1]), z) for e in ((0, 0), (5.4, 0), (5.4, 5.4), (0, 5.4))][::x * y] for s, z in ((18, 0), (17, 100), (15.6, 188))], C, True); t.box(x * 18.3, y * 18.3, 187.9, 5.4, 5.4, .2, C)
    q = [(3, -20), (50.4, -20.8), (49.8, 26.6), (3, 26)]; g.prism(q, 0, 13, ribbon(0x85827a), concrete(0x8a877f)); g.cornice(q, 12, 1.4, .4, C); g.prism(rect(-25, 0, 48, 60), 0, 5, C, concrete(0x9a958a))
@monument
def horloge(g):
    S, T = stone(0xd9d3c3), stone(0xe5e0d2); t = g.at(2.7, -9, 0, -.38); q = rect(0, 0, 8.6, 8.6)
    t.prism(offset(q, 1.2), 0, 3.2, S, T); t.prism(q, 3.2, 27, S); t.cornice(q, 26, 1, .6, T)
    for i in range(4):
        c = t.at(0, 0, 0, i * PI / 2); c.win(0, .2, 2, 4, plain(0x4b3626), T, 'rond', .4, .35, -5.5 if not i else -4.3); [c.win(0, z, 1, 3.2, glass(INK), T, '', .2, .15, -4.3) for z in (8, 13.5, 19)]; clock(c, 0, -4.1, 31, 2.1)
        for x in (-3.6, 3.6): c.box(x, -3.7, 3.2, 1.2, 1.4, 23, T)
    t.prism(rect(0, 0, 7.8, 7.8), 27, 35, S); t.cornice(rect(0, 0, 7.8, 7.8), 34, 1, .6, T); t.prism(rect(0, 0, 5, 5), 35, 36, T)
    for x in (-1, 1):
        for y in (-1, 1): t.box(x * 2, y * 2, 36, .9, .9, 4.6, T); t.column(x * 3.2, y * 3.2, 35, 2.4, .28, T, 6)
    t.box(0, 0, 40.6, 5.2, 5.2, .8, T, under=True); t.dome(2.3, 2.6, copper(0x79b39e), 12, 5, z=41.4); t.lathe([(.3, 44), (.05, 46)], metal(0xcccccc), 6)
    w = g.side((-2.6, -5.5), (-6.5, 12)); [w.column(w.L * i / 6, 0, 0, 5, .35, T, 8, False) for i in range(7)]; w.box(w.L / 2, 0, 5, w.L + 1, 1.2, 1, T, under=True)
    u = g.at(-4.2, 11.4, 0, -.38); u.prism(rect(0, 0, 3.6, 3.6), 0, 11, S); u.cornice(rect(0, 0, 3.6, 3.6), 10, 1, .4, T); u.dome(1.6, 1.8, copper(0x79b39e), 10, 4, z=11)

@monument
def roue(g):  # the fixed part; the wheel and its cabins turn in the game
    W = metal(0xf2f4f5); g.box(0, 0, 0, 26, 15, .9, concrete(0xb5b2a8)); g.box(-8, -5.5, .9, 8, 3, 3.2, glass(0x31414c), W)
    for s in (-1, 1):
        for x in (-11, 11): g.beam((x, s * 6.5, .9), (0, s * 2.2, 32), .75, W, 6)
        g.beam((-5.6, s * 4.4, 16.5), (5.6, s * 4.4, 16.5), .4, W, 6)
    g.at(0, 0, 32).tilt(PI / 2).lathe([(1.5, -3), (1.5, 3)], W, 14)
def wheel():
    g = Mass(); W = metal(0xf4f6f7); R = 27; n = 42
    for y in (-1.5, 1.5):
        for r, t in ((R, .2), (R - 2.4, .13)): g.grid([[((r + t * math.cos(k / 4 * TAU)) * math.cos(i / n * TAU), y + t * math.sin(k / 4 * TAU), (r + t * math.cos(k / 4 * TAU)) * math.sin(i / n * TAU)) for i in range(n)] for k in range(5)], W, True)
        for i in range(21): a = i / 21 * TAU; g.beam((math.cos(a) * 1.2, y * .5, math.sin(a) * 1.2), (math.cos(a) * (R - 2.4), y, math.sin(a) * (R - 2.4)), .07, W, 3)
        for i in range(n): a, b = i / n * TAU, (i + .5) / n * TAU; g.beam((math.cos(a) * R, y, math.sin(a) * R), (math.cos(b) * (R - 2.4), y, math.sin(b) * (R - 2.4)), .09, W, 3)
    for i in range(n): a = i / n * TAU; g.beam((math.cos(a) * R, -1.5, math.sin(a) * R), (math.cos(a) * R, 1.5, math.sin(a) * R), .1, W, 3)
    for i in range(n): a = (i + .5) / n * TAU; g.box(math.cos(a) * (R + .25), 0, math.sin(a) * (R + .25) - .2, .4, .4, .4, glow(0xffffff))
    return g.done()
def cabin(): g = Mass(); W = metal(0xffffff); g.box(0, 0, -2.5, 1.9, 2.1, .6, W, under=True); g.box(0, 0, -1.9, 1.84, 2.04, 1.3, glass(0x394b57)); g.slope(rect(0, 0, 1.9, 2.1), -.6, -.2, .4, W, W); g.beam((0, 0, -.2), (0, 0, .1), .12, W); return g.done()

@monument
def croix(g):
    W, L = metal(0xdfe3e5), glow(0xffffff); H = 31.4
    def truss(a, b, axis, w=1.3):
        a, b = Vector(a), Vector(b); n = max(2, round((b - a).length / 2.4)); u, v = (Vector((1, 0, 0)), Vector((0, 1, 0))) if axis == 'z' else (Vector((0, 1, 0)), Vector((0, 0, 1)))
        c = [(u * i + v * j) * w for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for q in c: g.beam(a + q, b + q, .14, W)
        for k in range(n):
            p, r = a + (b - a) * k / n, a + (b - a) * (k + 1) / n
            for i in range(4): g.beam(p + c[i], r + c[(i + 1) % 4], .08, W, 3); g.beam(p + c[i], p + c[(i + 1) % 4], .08, W, 3)
    truss((0, 0, 0), (0, 0, H), 'z'); truss((-5.6, 0, 22.5), (5.6, 0, 22.5), 'x'); g.box(0, 0, 0, 5, 5, 1.2, stone(GREY))
    for s in (-1, 1):
        for i in range(27): g.box(0, s * 1.45, 1.8 + i * 1.12, .42, .12, .42, L)
        for i in range(-5, 6):
            if i: g.box(i * 1.12, s * 1.45, 22.3, .42, .12, .42, L)
@monument
def cartier(g):
    S, T, B = stone(0xcdc7b9), stone(0xd9d4c7), copper(0x4f8a79); g = g.at(0, 0, 0, -PI / 2)
    for i in range(6): g.box(0, 0, i * .36, 21 - i * 2, 21 - i * 2, .36, T)
    g.prism(ngon(6, 8, a=PI / 8), 2.1, 6.4, S, T); g.cornice(ngon(6, 8, a=PI / 8), 6, .5, .4, T); g.prism(rect(0, 0, 5.6, 5.6), 6.4, 11, S, T); g.cornice(rect(0, 0, 5.6, 5.6), 10.2, .8, .5, T)
    g.grid([[(x * w, y * w, z) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for w, z in ((1.9, 11), (1.55, 23))], S, True); g.cornice(rect(0, 0, 3.1, 3.1), 22.4, .9, .5, T); g.prism(rect(0, 0, 4.1, 4.1), 23.3, 24, T, T); g.dome(1.5, 1.5, T, 12, 4, z=24)
    a = g.at(0, 0, 25.3); a.statue(0, 0, 0, 4.2, B, 0, .75)  # Renown, wings spread
    for s in (-1, 1): a.face([(s * .2, .3, 3.2), (s * 2.5, 1.1, 4.9), (s * 2.1, 1, 3.4), (s * 1.2, .7, 2.2)], B); a.face([(s * .2, .25, 3.2), (s * 1.2, .65, 2.2), (s * 2.1, .95, 3.4), (s * 2.5, 1.05, 4.9)], B)
    g.statue(0, -3.3, 6.4, 3.4, B, 0, .3)
    for i in range(4):
        c = g.at(0, 0, 0, i * PI / 2)
        for x in (-2.6, 0, 2.6): c.statue(x, -6.2, 2.2, 2.9, B)
        l = c.at(7.6, -7.6, 2.1, PI / 4); l.box(0, 0, 0, 1.8, 3.6, 1.1, T); l.box(0, .2, 1.1, 1, 2.6, .9, B); l.box(0, -1.1, 1.5, .9, .9, 1, B); l.box(0, -1.6, 1.6, .5, .5, .5, B)  # lions
@monument
def chalet(g):
    S, T, R, G = stone(0xa89a85), stone(0xc2b59e), plain(0x7d5a41), glass(0x39464c); a = math.atan2(-21.7 - 2.7, 22.2 - 31.1); g = g.at(0, 0, 0, -.355); q = rect(0, 0, 49, 23)
    g.prism(q, -3, 7.5, S); W = plain(0x4c3424)
    for c in g.sides(q):
        c.row(1.5, c.L - 1.5, 5.3, .5, 3.2, 5.4, G, T, arch='rond', n=5, bars=2)
        for i in range(round(c.L / 2.6) + 1): x = c.L * i / round(c.L / 2.6); c.beam((x, -.1, 5.4), (x, -2, 7.9), .16, W)
    e = offset(q, 2.6); top = g.slope(e, 7.5, 13.6, 10.5, R, R); g.face([(*p, 7.5) for p in e[::-1]], W); g.tri(0, -14.6, 7.5, 14, 14, 6.4, S, R, .9); g.box(0, -12.4, 0, 11, 3, 7.5, S); g.at(0, -13.9).row(-4.8, 4.8, 3.2, .3, 2.4, 6, G, T, arch='rond')
    for x in (-17, 17): g.box(x, 2, 8, 2, 2, 7.5, S)
    for i in range(18):  # the lookout and its balustrade
        b = [PI + PI * (i + k) / 18 for k in (0, 1)]; p = [(math.cos(t) * 30, -16 + math.sin(t) * 22) for t in b]; g.rail(p, 0, T, 1.05, 1.4, .2)
@monument
def windsor(g):
    S, T, R, G = stone(0x9a968b), stone(0xb3aea2), copper(0x5d6e6b), glass(0x262d33); P = offset(plan('windsor'), -.6); H = 23
    g.prism(P, 0, H, S); g.cornice(P, H - 1, 1, .6, T); g.cornice(P, 7.6, .6, .35, T); g.slope(offset(P, .4), H, H + 6, 5, R, R)
    for c in g.sides(P, 9):
        c.row(1, c.L - 1, 7.6, 0, 5, 7, plain(0x1a1d21), T, arch='rond', rim=.7, out=.5); c.row(1, c.L - 1, 3.8, 9, 2.2, 3, G, T); c.row(1, c.L - 1, 3.8, 13.6, 2.2, 3.8, G, T, arch='rond', n=3); c.row(1, c.L - 1, 2.4, 19, 1.1, 2.4, G, arch='rond', n=3)
        for i in range(max(1, round(c.L / 15.2))): x = c.L * (i + .5) / max(1, round(c.L / 15.2)); c.tri(x, -.3, H, 6, 6, 5, S, R); c.win(x, H + .4, 1.8, 2.6, G, T, 'rond', .25, .18, -.3)
    x, y = max(P, key=lambda p: p[0] + p[1]); t = g.at(x - 4, y - 4); q = rect(0, 0, 11, 11); t.prism(q, 0, 38, S); t.cornice(q, 37, 1, .7, T); t.slope(offset(q, .5), 38, 49, 5, R)
    for c in t.sides(q): c.win(5.5, 0, 5, 7, plain(0x1a1d21), T, 'rond', .7, .5); [c.row(1.4, 9.6, 2.8, z, 1.6, h, G, T, arch='rond', n=3) for z, h in ((10, 4), (17, 4), (25, 3.4), (31, 4.6))]
    for a in range(4): b = PI / 4 + a * PI / 2; t.lathe([(1.3, 30), (1.3, 40), (1.6, 40.2), (.05, 45)], S, 8, math.cos(b) * 7.7, math.sin(b) * 7.7)
@monument
def centrebell(g):
    P = offset(plan('centrebell'), -.8); B, T, T2, G, MT, DK = brick(0x9a5a41), concrete(0xcfc8b8), concrete(0xb3ac9c), glass(0x3c525e), metal(0xc8cccd), plain(0x2a2c30); g.prism(P, 0, 24, B); g.cornice(P, 23, 1.6, .6, T); g.cornice(P, 8.2, .9, .4, T); g.cornice(P, 21.4, .4, .3, T2)
    for c in g.sides(P, 14):
        n = max(2, round(c.L / 8.5)); d = c.L / n
        for i in range(n + 1): x = min(max(d * i, .8), c.L - .8); c.box(x, -.35, 0, 1.5, .9, 23, T); c.box(x, -.6, 0, 1.9, 1.3, 1.2, T2)
        for i in range(n):
            x = d * (i + .5); w = d - 2.4; c.box(x, -.15, .2, w, .3, 7.4, G); [c.box(x - w / 2 + w * j / 5, -.36, .2, .12, .16, 7.4, MT) for j in range(6)]; [c.box(x, -.36, z, w, .16, .14, MT) for z in (.2, 3.1, 5.4, 7.5)]; c.box(x, -1.3, 3.1, w, 2, .22, MT, None, True)
            if i % 3 == 1: c.box(x, -.2, 9.8, w, .3, 10.8, G); [c.box(x - w / 2 + w * j / 4, -.4, 9.8, .12, .16, 10.8, MT) for j in range(5)]; [c.box(x, -.4, 9.8 + 2.7 * j, w, .16, .14, MT) for j in range(5)]
            else: [c.box(x, -.12, z, w, .24, .3, T2) for z in (10, 13.6, 17.2, 20.8)]; c.box(x, -.3, 10.6, w * .5, .12, 9.6, plain((0xb3202c, 0xf0ede4, 0x1d2f6b)[i % 3])); c.box(x, -.38, 14.3, w * .5, .06, 1.1, plain(0xf0ede4 if i % 3 != 1 else 0xb3202c)) if i % 3 != 1 else None
    g.face([(*p, 24.3) for p in P], metal(0xa4aaac)); r = g.at(0, 0, 0, -.14); q = rect(0, 0, 78, 112); r.prism(q, 24, 33, ribbon(0x9aa3a7)); r.cornice(q, 32.2, .8, .5, MT); r.slope(q, 33, 37, 14, metal(0xb4b9bb), metal(0xb4b9bb))
    for i in range(7): r.beam((-37, -48 + i * 16, 33.3), (-25, -40 + i * 13.3, 37.3), .5, MT); r.beam((37, -48 + i * 16, 33.3), (25, -40 + i * 13.3, 37.3), .5, MT)
    for x, y, w, d_, h in ((-10, 20, 9, 6, 2.6), (8, -14, 7, 10, 2.2), (-6, -30, 6, 5, 3), (12, 26, 5, 5, 2)): r.box(x, y, 37, w, d_, h, MT); r.cornice(rect(x, y, w, d_), 37 + h - .3, .3, .2, T2); [r.lathe([(.9, 0), (.9, .5), (.1, .55)], DK, 12, x + e * w * .25, y, 37 + h) for e in (-1, 1)]
    f = g.side(*max(zip(P, P[1:] + P[:1]), key=lambda e: e[0][1] + e[1][1] - 200 * (math.hypot(e[0][0] - e[1][0], e[0][1] - e[1][1]) < 40))); w = min(34, f.L * .5); m = f.L / 2; f.box(m, 2, 0, w, 9, 30, G, MT)
    for i in range(13): x = m - w / 2 + w * i / 12; f.box(x, -2.62, 0, .34 if i % 2 else .7, .4 if i % 2 else .7, 30, MT)
    for i in range(11): f.box(m, -2.62, 2.9 + 2.7 * i, w, .3, .2, MT)
    f.box(m, -4.6, 6, w + 6, 7, .5, MT, None, True); f.box(m, -8, 5.7, w + 6, .3, 1.1, plain(0xb3202c), None, True); [f.beam((m + e * (w / 2 + 2), -7.4, 6.4), (m + e * (w / 2), -2.6, 12), .18, MT, 5) for e in (-1, -.5, 0, .5, 1)]
    for i in range(10): x = m - w / 2 + 1.8 + i * (w - 3.6) / 9; f.box(x, -2.7, 0, 2.4, .3, 2.8, glass(0x6a7f8a)); [f.box(x + e, -2.9, 0, .1, .12, 2.8, MT) for e in (-1.2, 0, 1.2)]; f.lathe([(.2, 5.6), (.2, 5.8)], glow(0xfff0cc), 8, x, -5.5)
    for e, h in ((-1, 34), (1, 34)): f.box(m + e * (w / 2 + 2.6), 1, 0, 5, 8, h, T, T2); [f.cornice(rect(m + e * (w / 2 + 2.6), 1, 5, 8), z, .3, .15, T2) for z in range(4, 34, 5)]
@monument
def hornstein(g):
    S, T, G = stone(0xd6d1c6), stone(0xe2ddd3), glass(0x2c343a); P = plan('hornstein'); g.prism(P, 0, 17, S, concrete(0x99958b)); g.cornice(P, 15.4, 1.3, .7, T); g.cornice(P, 3.2, .4, .25, T)
    f = facing(g, [(-20.1, -26.9), (19.7, -27.5)], 0, 1); portico(f, 21, 4.4, 2.6, 10.6, .85, 4, T, T, .12, 10); f.win(0, 2.7, 3, 7, plain(0x3c2d22), T)
    for x in (-15.6, 15.6): f.win(x, 4.6, 2.6, 5.6, G, T, bars=1)
    for c in g.sides(P, 12): c.row(2, c.L - 2, 7, 10.6, 3, 2, plain(0x9d988c), T) if c.L < 39 else None
@monument
def desmarais(g):
    S, T, G = stone(0xe0dcd2), stone(0xebe8e0), glass(0x53717f); P = plan('desmarais'); g.prism(P, 0, 23, S, concrete(0x99958b)); g.cornice(P, 21.6, 1.4, .2, T)
    a, b = max(((a, b) for a, b in zip(P, P[1:] + P[:1]) if a[1] > 12 and b[1] > 12), key=lambda e: math.hypot(e[0][0] - e[1][0], e[0][1] - e[1][1])); f = g.side(a, b); L = f.L; m = L / 2
    f.win(m, .2, L * .5, 15.5, G, T, '', .9, .8); f.box(m, -2, 4.6, L * .5, 4, .6, T, under=True); [f.win(m + s * L * .36, 9.5, 4, 4, glass(INK), T, 'cercle', .5, .3) for s in (-1, 1)]; [f.win(m + s * L * .36, .2, 4, 7.4, glass(INK), T, '', .4, .3) for s in (-1, 1)]; f.win(m, 17.5, 4, 3, G, T, '', .4, .3); f.row(1, L - 1, 2.2, 19.6, 1.3, .8, plain(0x6c6a64))
    for x, c in ((m - 7, 0xd94f3a), (m, 0xf0c238), (m + 7, 0x2f6fb0)): f.box(x, -.2, 6.4, 4.4, .1, 7, plain(c))
@monument
def mcgill(g):
    S, T, R, G = stone(0xbfb8a7), stone(0xd0c9b9), metal(0x6e7f7c), glass(0x2a3238); P = plan('mcgill'); H = 13
    g.prism(P, 0, H, S); g.cornice(P, H - .8, .8, .5, T); g.slope(offset(P, .3), H, H + 3.5, 5, R, R)
    for c in g.sides(P, 6): c.row(1, c.L - 1, 3.8, 1.2, 1.5, 3, G, T, bars=1); c.row(1, c.L - 1, 3.8, 5.6, 1.5, 3, G, T, bars=1); c.row(1, c.L - 1, 3.8, 9.6, 1.5, 2.2, G, T, bars=1)
    f = g.at(-.5, -19, 0, -.045); f.box(0, 9, 0, 21, 18, 15.5, S, R); portico(f, 13, 5.4, 2, 7.6, .6, 6, T, R, .2, 10, rich=False); f.row(-10, 10, 5, 11.5, 2, 2.8, G, T)
    t = f.at(0, 10, 15.5); t.prism(ngon(5, 8, a=PI / 8), 0, 3.4, S, T); t.prism(ngon(3.6, 8, a=PI / 8), 3.4, 9, T); [t.at(0, 0, 0, i * PI / 4).win(0, 4.2, 1.4, 3.8, G, T, 'rond', .2, .15, -3.35) for i in range(8)]; t.cornice(ngon(3.6, 8, a=PI / 8), 8.6, .7, .5, T); t.dome(3.8, 3.2, R, 16, 5, z=9.3); t.beam((0, 0, 12), (0, 0, 21), .09, metal(0xeeeeee)); t.face([(.1, 0, 17.6), (4.2, 0, 17.6), (4.2, 0, 20.4), (.1, 0, 20.4)], plain(0xd02c33)); t.face([(.1, .02, 17.6), (.1, .02, 20.4), (4.2, .02, 20.4), (4.2, .02, 17.6)], plain(0xd02c33))
@monument
def pda(g):
    P = offset(plan('pda'), -1.5); W, G = concrete(0xdad6cb), glass(0x35444d); g.prism(P, 0, 17, G); g.prism(offset(P, .6), 17, 20, W, concrete(0xa9a59b), True); g.prism(offset(P, .6), 0, 1.4, W, W); q = ngon(25, 28, 0, -6, ry=34); g.prism(q, 20, 31, W); g.cornice(q, 30, 1.2, .5, W); g.slope(q, 31, 34, 6, copper(0x7aa695), copper(0x7aa695))
    e = offset(P, .9)
    for c in g.sides(e):  # the tall fins all around the foyer
        k = max(1, round(c.L / 2.6))
        for i in range(k): x = c.L * (i + .5) / k; c.box(x, 0, 1.4, .5, 1.5, 15.6, W); c.face([(x - 1.2, .4, 15.2), (x + 1.2, .4, 15.2), (x + 1.2, .1, 17), (x - 1.2, .1, 17)], W)
@monument
def sjb(g):
    S, T, R, G = stone(0xa8a294), stone(0xbeb8a9), copper(0x77a895), stained(0x54506b); f = g.at(2, -37.6, 0, 0)
    nave(f, 24, 5, 62, 19, 8, S, R, G, T, 7, (2.4, 8), 8, 'rond', True); f.prism(rect(0, 42, 43, 15), 0, 19, S, R); q = f.at(0, 42, 0, PI / 2); q.tri(0, -21.5, 19, 15, 43, 5.5, S, R); f.lathe([(12, 0), (12, 16), (12.3, 16.2)], S, 16, 0, 62, 0, 0, PI); f.lathe([(12.3, 16), (.1, 23)], R, 16, 0, 62, 0, 0, PI)
    for s in (-1, 1): c = f.side(*(((21.5, 34.5), (21.5, 49.5)) if s > 0 else ((-21.5, 49.5), (-21.5, 34.5)))); c.win(7.5, 6, 5, 10, G, T, 'rond', .5, .3, bars=2); c.lathe([(5, 0), (5, 10), (.1, 13)], S, 10, 7.5, 0, 0, PI, TAU)
    f.box(0, 4, 0, 34, 8, 21, S, T); f.cornice(rect(0, 4, 34, 8), 11.4, .9, .5, T); f.cornice(rect(0, 4, 34, 8), 20, 1, .7, T); portico(f, 20, 4.2, 2, 8.6, .6, 6, T, T, .1, 10)
    for x in (-5, 0, 5): f.win(x, 2, 2.4, 5.6, plain(0x4b3323), T, 'rond', .35, .25); f.win(x, 13.4, 2, 5, G, T, 'rond', .35, .3)
    f.tri(0, -.3, 21, 19, 8, 5.5, S, R)
    for s in (-1, 1):
        [f.win(s * 13, z, 2, h, G, T, 'rond', .35, .3) for z, h in ((4, 5), (13.4, 5))]; t = f.at(s * 13.2, 4); t.prism(rect(0, 0, 7, 7), 21, 26, S, T); t.cornice(rect(0, 0, 7, 7), 25.2, .8, .5, T); t.lathe([(1.9, 26), (1.9, 33)], plain(INK), 10)
        for i in range(8): a = (i + .5) / 8 * TAU; t.column(math.cos(a) * 2.7, math.sin(a) * 2.7, 26, 7, .34, T, 7, False)
        t.lathe([(3.4, 33), (3.4, 34)], T, 16); t.dome(3.2, 4, R, 16, 6, z=34, top=.5); t.lathe([(.5, 37.8), (.5, 39.4), (.05, 41)], R, 6); t.cross(0, 0, 40.8, 2.2, gold(0xd9b25a), .16)
    d = f.at(0, 42, 21); d.prism(ngon(8, 8, a=PI / 8), 0, 8, S, T); d.dome(7.4, 8, R, 24, 6, z=8, top=1); d.lathe([(1, 15.8), (1, 18.6), (.05, 21)], R, 8)

@monument
def silo(g):
    P = plan('silo'); C, D, G = concrete(0xb9b2a3), concrete(0xa49d8e), glass(0x39434a); X = [p[0] for p in P]; a = math.radians(27); low = offset(P, -.4); g.prism(low, 0, 7, D, concrete(0x8d8779))
    # In the axis of the quay: the cylinders, the two heads and the long galleries.
    c = g.at(141, 209, 0, a)
    for x, y, w, d, h in ((-80, 4, 56, 44, 42), (-32, 0, 40, 40, 64), (32, 2, 74, 38, 46), (76, 2, 20, 34, 66)): c.box(x, y, 0, w, d, h, C, D)
    for i in range(7):
        for s in (-1, 1): c.lathe([(4.3, 0), (4.3, 45), (4, 46)], C, 14, 0 + i * 9.6, 2 + s * 18.5)
    for i in range(6):
        for s in (-1, 1): c.lathe([(4.6, 0), (4.6, 41), (4.3, 42)], C, 14, -104 + i * 10, 4 + s * 21)
    for x, w, d, h, z in ((-32, 40, 40, 64, 46), (76, 20, 34, 66, 48)): q = rect(x, 0 if x < 0 else 2, w, d); [s.row(2, s.L - 2, 5, z + k * 5.2, 2.4, 2.6, G, D) for s in c.sides(q) for k in range(3)]
    c.box(-80, 4, 42, 50, 14, 7, metal(0x8f8a80), D); c.box(32, 2, 46, 72, 12, 8, metal(0x8f8a80), D); [c.row(-103, -57, 5, 44, 2.6, 2.6, G, D, y=-3.1) for _ in (0,)]
    for x0, x1, y in ((86, 284, 21), (-400, -100, -36)):  # conveyor galleries on their legs
        c.box((x0 + x1) / 2, y, 19, x1 - x0, 6, 5, metal(0x8b9690), metal(0x737d78), under=True); n = round((x1 - x0) / 14)
        for i in range(n + 1): x = x0 + (x1 - x0) * i / n; c.beam((x - 1.6, y - 2, 0), (x, y - 2, 19), .5, D); c.beam((x + 1.6, y + 2, 0), (x, y + 2, 19), .5, D); c.box(x, y, 8, 1, 5, .8, D, under=True)
    c.beam((84, 8, 62), (140, 20, 23), 1.6, metal(0x8b9690))
@monument
def roses(g):
    P = plan('roses'); B, T, G = brick(0x9a4f3b), brick(0xb06a50), glass(0x353d42); g.prism(P, 0, 26, B, concrete(0x8a857b)); g.cornice(P, 25, 1.4, .3, T)
    for c in g.sides(P, 8): [c.row(1, c.L - 1, 4, 2 + k * 4.6, 2, 2.6, G, T, bars=1) for k in range(5)]
    a = math.radians(26); c = g.at(0, 2, 26, a); c.box(-30, 0, 0, 12, 20, 12, B, T); c.box(26, 0, 0, 14, 20, 18, B, T); c.row(20, 32, 4, 11, 2, 3, G, T, y=-10.1); S = metal(0x2f3338)
    for i in range(12):  # the scaffold that carries the letters; the game lights them
        x = -25 + i * 50 / 11; c.beam((x, 0, 0), (x, 0, 24), .22, S); c.beam((x, 0, 20), (x, 7, 0), .18, S)
        if i: w = 50 / 11; [c.beam((x - w, 0, z), (x, 0, z + 5 * (1 if i % 2 else -1) + (0 if i % 2 else 5) * 1), .12, S, 3) for z in (1, 6)]
    for z in (.5, 6, 9, 15.4, 17, 23.5): c.beam((-25.5, 0, z), (25.5, 0, z), .16, S)
@monument
def julep(g):
    O = plain(0xf26a1b); R = 11.6; n = 32; c = math.asin(3.6 / R)
    rows = [(R * math.cos(t), 4.2 + R * .86 * (math.sin(t) + .3)) for t in [-.3 + (PI / 2 + .3) * i / 12 for i in range(12)]] + [(.02, 4.2 + R * .86 * 1.3)]; g.lathe(rows, O, n)
    g.lathe([(10.9, 0), (10.9, 1.1)], plain(0xe8e4da), n); g.lathe([(10.8, 1.1), (10.8, 3.5)], glass(0x6b5a3c), n); g.lathe([(13.4, 3.5), (13.4, 4.2), (10.6, 4.5)], plain(0xf4f1ea), n); g.lathe([(13.3, 3.5), (10.7, 3.5)], glow(0xfff0c8), n, flip=True)
    for i in range(16): a = i / 16 * TAU; g.box(math.cos(a) * 10.95, math.sin(a) * 10.95, 0, .3, .3, 3.6, plain(0xf4f1ea), yaw=a)
    for i in range(7): a = i / 7 * TAU + .3; x, y = math.cos(a) * 17, math.sin(a) * 17; g.lathe([(.06, 0), (.06, .75), (.9, .78), (.9, .84), (.02, .86)], plain(0xd8392c), 10, x, y)
@monument
def nelson(g):
    S, T = stone(0xa9a396), stone(0xbab4a6)
    for i in range(3): g.box(0, 0, i * .3, 7 - i, 7 - i, .3, T)
    g.prism(rect(0, 0, 3.4, 3.4), .9, 4.6, S); g.cornice(rect(0, 0, 3.4, 3.4), 4.2, .5, .4, T); g.win(0, 1.6, 1.8, 1.8, stone(0x8f897c), T, 'cercle', .2, .1, -1.7); g.box(0, 0, 4.7, 3, 3, .5, T)
    g.lathe([(1.35, 5.2), (1.35, 5.5), (1.12, 5.9), (.9, 16), (1.0, 16.2), (1.25, 16.7)], S, 18); g.box(0, 0, 16.7, 2.7, 2.7, .5, T, under=True); g.lathe([(.8, 17.2), (.7, 18.2)], T, 12); g.statue(0, 0, 18.2, 2.9, stone(0x8f897c), 0, .1)
@monument
def casino(g):
    P = offset(plan('casino'), -.5); W, A, G = concrete(0xe6e6e2), metal(0xf0f2f3), glass(0x41525c); g.prism(P, 0, 7, W, concrete(0xb5b3ab)); g.prism(offset(P, .1), 3, 6, G)
    c = g.at(48, 30)  # the former French pavilion: curved decks behind aluminium blades
    for k in range(6): r = 29 + 1.6 * k - (k > 3) * 2; c.lathe([(r - 2, 7 + k * 4.6), (r - 2, 11 + k * 4.6)], G, 40); c.lathe([(r, 10.6 + k * 4.6), (r, 11.6 + k * 4.6), (.1, 11.6 + k * 4.6)], W, 40)
    for i in range(84):
        a = i / 84 * TAU
        if 3.7 < a < 4.5: continue
        p = [(29.5, 7), (32, 13), (35.5, 22), (38, 31), (37.5, 38)]; c.grid([[(math.cos(a + e) * r, math.sin(a + e) * r, z) for e in (-.006, .006)] + [(math.cos(a) * (r + 1.6), math.sin(a) * (r + 1.6), z)] for r, z in p], A, True)
    c.lathe([(2.4, 34), (1.6, 44), (.4, 56), (.1, 66)], A, 10); c.lathe([(14, 34.6), (13, 39), (12, 39.4), (.1, 40)], W, 24)
    d = g.at(-45, -3, 0, .55); d.box(0, 0, 0, 46, 42, 20, W, concrete(0xb5b3ab)); q = rect(0, 0, 46, 42); [d.box(0, 0, z, 46.6, 42.6, 1.8, glow(0xffcf6b) if z == 17 else G, W) for z in (5, 10, 17)]
@monument
def atwater(g):
    P = plan('atwater'); B, T, G = brick(0xb98d5e), stone(0xc9bda4), glass(0x343d42); a, b = P[0], P[1]; n = math.atan2(*(lambda u: (u[1], u[0]))((P[1][0] - P[0][0], P[1][1] - P[0][1])))
    L = [(p, q) for p, q in zip(P, P[1:] + P[:1])]; l = max(L, key=lambda e: math.hypot(e[0][0] - e[1][0], e[0][1] - e[1][1])); yaw = math.atan2(l[1][1] - l[0][1], l[1][0] - l[0][0]); g = g.at(0, 0, 0, yaw)
    if (math.sin(yaw) > 0): g = g.at(0, 0, 0, PI)
    q = rect(0, 0, 128, 34); g.prism(q, 0, 12, B, concrete(0x8d887d)); g.prism(offset(q, -1.5), 12, 14, B, concrete(0x8d887d)); g.cornice(q, 4.6, .5, 3.2, plain(0x5f7d5f)); g.cornice(q, 11.4, .8, .3, T)
    for c in g.sides(q):
        c.row(1, c.L - 1, 4.2, .6, 3, 3.6, G, T); c.row(1, c.L - 1, 4.2, 6.6, 2, 3.8, G, T, bars=1); k = round(c.L / 4.2); [c.box(c.L * i / k, -.2, 4.6, .7, .7, 8.6 if i % 2 else 9.4, B) for i in range(k + 1)]
    for s in (1,):
        e = g.at(s * 60, 0); e.box(0, 0, 0, 12, 22, 18, B, T); t = e.at(0, 0); r = rect(0, 0, 8.4, 8.4); t.prism(r, 18, 41, B, T); t.cornice(r, 40, 1, .3, T)
        for i in range(4): c = t.at(0, 0, 0, i * PI / 2); [c.box(x, -4.3, 18, .9, .7, 24 if x else 21, B, T) for x in (-3.8, -1.9, 0, 1.9, 3.8)]; c.box(0, -4.4, 31, 5.4, .8, 6, T); clock(c, 0, -4.85, 34, 2)
        t.prism(rect(0, 0, 6, 6), 41, 44, T, T); [e.at(x, 0) for x in (0,)]
    for i in range(5):  # the florists' tents
        t = g.at(69, -14 + i * 7); [t.beam((x, y, 0), (x, y, 2.6), .08, metal(0xeeeeee)) for x in (-3, 3) for y in (-3, 3)]; t.spire(0, 0, 2.6, 4.6, 2.8, plain(0xf0c22f if i % 2 else 0xf4f1ea), 4, PI / 4)
@monument
def udem(g):
    P = offset(plan('udem'), -.3); B, T, G = brick(0xd3b67c), stone(0xdcc797), glass(0x343c40); H = 23; g.prism(P, 0, H, B, concrete(0x99917f)); g.cornice(P, H - .9, 1.1, .3, T)
    for c in g.sides(P, 8):
        k = max(1, round(c.L / 4)); [c.row(.6, c.L - .6, 4, z, 1.5, 2.4, G) for z in (1.6, 5.4, 9.2, 13, 16.8)]; [c.box(c.L * i / k, -.15, 0, .8, .5, H + .8, T) for i in range(k + 1)]
    # The tower rises over the hall of honour, on the axis of the two wings.
    t = g.at(-1, -11, 0, .22); t.box(0, 9, 0, 34, 26, 33, B, T); q = rect(0, 9, 34, 26); [c.row(1, c.L - 1, 4, 22, 1.8, 8, G, T) for c in t.sides(q)]
    for w, z0, z1 in ((16, 30, 66), (13.5, 66, 74), (10.5, 74, 80)):
        r = rect(0, 9, w, w); t.prism(r, z0, z1, B, T); t.cornice(r, z1 - .8, .9, .25, T)
        for c in t.sides(r): c.row(1.5, c.L - 1.5, 2.6, z0 + 2, 1.2, z1 - z0 - 4.5, G); [c.box(x * c.L, -.2, z0, 1, .6, z1 - z0 + 1, T) for x in (0, .25, .5, .75, 1)]
    t.dome(4.6, 4.6, copper(0x86b59f), 20, 6, y=9, z=80)
@monument
def christ(g):
    S, T, R, G = stone(0x8f8876), stone(0xcdb98f), plain(0x565a5c), stained(0x47547a); f = g.at(-.7, -29.6, 0, -.01)
    nave(f, 13, 2, 58, 15, 9, S, R, G, T, 6, (1.3, 4), 9.5); [f.prism(rect(s * 9, 24, 7, 40), 0, 7, S, R) for s in (-1, 1)]
    for s in (-1, 1): c = f.side(*(((12.5, 4), (12.5, 44)) if s > 0 else ((-12.5, 44), (-12.5, 4)))); c.row(0, c.L, 6, 1.6, 1.8, 4.2, G, T, arch='ogive', n=4); [c.box(c.L * i / 7, -.4, 0, .8, 1, 6.6, S) for i in range(8)]; f.face([(s * 5.9, 4, 10.4), (s * 12.9, 4, 6.9), (s * 12.9, 44, 6.9), (s * 5.9, 44, 10.4)][::s], R)
    f.prism(rect(0, 39, 33, 10.5), 0, 14, S); q = f.at(0, 39, 0, PI / 2); q.tri(0, -16.5, 14, 10.5, 33, 7, S, R); [f.side(*(((16.5, 34), (16.5, 44)) if s > 0 else ((-16.5, 44), (-16.5, 34)))).win(5, 4, 4, 11, G, T, 'ogive', .4, .25, bars=2) for s in (-1, 1)]
    f.box(0, 2, 0, 13, 3, 15, S); f.tri(0, .4, 15, 13, 4, 9.5, S, T); f.win(0, 11, 5, 5, stained(0x6a4f86), T, 'cercle', .6, .35, .4)
    for s in (-1, 1): f.prism(ngon(1.3, 8, s * 7, 1.4, PI / 8), 0, 19, S); f.spire(s * 7, 1.4, 19, 1.5, 5, T); f.win(s * 10, 2.2, 2.4, 5.6, G, T, 'ogive', .4, .3, 3.9)
    for x, w, h in ((-4.6, 3.4, 8), (0, 4.2, 10), (4.6, 3.4, 8)): f.tri(x, -3, h * .62, w + .8, 4, h * .62, T, T, .1); f.win(x, 0, w, h * .9, plain(0x17191c), T, 'ogive', .5, .5, -3); f.win(x, .1, w * .6, h * .5, plain(0x7c2420), None, 'ogive', y=-3.1)
    t = f.at(0, 39, 15); t.prism(rect(0, 0, 9, 9), 0, 14, S, T); t.cornice(rect(0, 0, 9, 9), 13, 1, .4, T); [(t.at(0, 0, 0, i * PI / 2).row(-4, 4, 3.6, 4, 1.8, 7.4, plain(INK), T, arch='ogive', y=-4.5), t.spire(*(lambda a: (math.cos(a) * 5.9, math.sin(a) * 5.9))(PI / 4 + i * PI / 2), 14, .9, 5, T)) for i in range(4)]
    t.spire(0, 0, 14, 4.6, 27, metal(0xa9a08a)); t.cross(0, 0, 40.5, 2.6, gold(0xd9b25a), .2)
@monument
def patrick(g):
    S, T, R, G = stone(0x8a857a), stone(0xa39e91), copper(0x5e7f78), stained(0x3f5a78); a, b = (-14.1, -35.1), (20.4, -29.6); f = facing(g, [a, b], 0, 1); f = f.at(0, 1)
    nave(f, 31, 4, 62, 21, 11, S, R, G, T, 6.5, (2, 12), 5); f.box(0, 3, 0, 33, 6, 22, S, T); f.tri(0, 0, 22, 33, 6, 11.5, S, R)
    for x, w, h in ((-10.5, 3, 7.4), (0, 4.2, 10), (10.5, 3, 7.4)): f.win(x, .2, w, h, plain(0x4a3122), T, 'ogive', .6, .5)
    f.win(0, 14.5, 6, 6, stained(0xd9a447), T, 'cercle', .7, .5); [f.win(x, 12, 1.8, 8, G, T, 'ogive', .35, .3) for x in (-10.5, 10.5)]
    for s in (-1, 1):
        for x in (16.2, 6.6): f.prism(ngon(1.5, 8, s * x, .4, PI / 8), 0, 27 if x > 10 else 40, S); f.spire(s * x, .4, 27 if x > 10 else 40, 1.7, 7, T)
    t = f.at(0, 5); q = rect(0, 0, 11, 11); t.prism(q, 22, 44, S, T); t.cornice(q, 43, 1, .5, T); [t.at(0, 0, 0, i * PI / 2).row(-4, 4, 4, 31, 2.4, 10, glow(0xffdf9a) if i == 0 else plain(INK), T, arch='ogive', y=-5.5) for i in range(4)]; t.spire(0, 0, 44, 5.4, 24, copper(0x74c2b0)); t.cross(0, 0, 67.5, 3, gold(0xd9b25a), .22)
    f.lathe([(12, 0), (12, 17)], S, 12, 0, 62, 0, 0, PI); f.lathe([(12.4, 17), (.1, 26)], R, 12, 0, 62, 0, 0, PI)
@monument
def banque(g):
    S, T, G = stone(0xc4beaf), stone(0xd3cdbf), glass(0x2b3338); P = plan('banque'); g.prism(P, 0, 14.5, S, concrete(0x9a958a)); g.cornice(P, 13.4, 1.1, .7, T); f = facing(g, [(-15.5, -12.8), (16.8, -13.4)], 0, 1)
    portico(f, 24, 4.2, 1.6, 11.2, .82, 6, T, T, .16, 8); f.win(0, 1.7, 3, 6.4, plain(0x3b2b20), T); [f.win(x, 2.6, 2, 4.6, G, T, bars=1) for x in (-12.6, -7, 7, 12.6)]; [f.win(x, 9, 2, 3, G, T, bars=1) for x in (-12.6, -7, 0, 7, 12.6)]
    for i in range(9): x = -6 + i * 1.5; f.statue(x, -4.35, 14.7, 1.6 + 1.1 * (1 - abs(i - 4) / 4), T)
    g.lathe([(9.6, 14.5), (9.6, 18.5), (10, 18.8)], S, 28); g.dome(9.8, 6.5, copper(0x6fa893), 28, 7, z=18.8, top=1); g.lathe([(1.2, 25.2), (1.2, 27), (.1, 28.4)], T, 10)
@monument
def sunlife(g):
    S, T, G = pierced(0xc2beb1), stone(0xcfcbbf), glass(0x2c343a); P = offset(plan('sunlife'), -.8); g.prism(P, 0, 30, S, T)
    for z, h, o in ((6, 1, .7), (28.6, 1.8, 1.1)): g.cornice(P, z, h, o, T)
    for c in g.sides(P, 30):  # giant columns above a tall base, on every street
        k = round(c.L / 6); [c.column(c.L * (i + .5) / k, -.5, 7, 21.6, .8, T, 8) for i in range(k)]; c.row(0, c.L, c.L / max(1, k - 1), .6, 2.6, 4.6, G, T, arch='rond', n=3) if k > 1 else None
    w = rect(0, 0, 58, 118)
    for x, y, d, z0, z1 in ((54, 112, 0, 30, 52), (47, 84, 0, 52, 82), (40, 64, 0, 82, 110)): q = rect(0, 0, x, y); g.prism(q, z0, z1, S, T); g.cornice(q, z1 - 1.6, 1.8, .9, T); g.cornice(q, z1 - 7, .7, .4, T)
    q = rect(0, 0, 40.6, 64.6)
    for c in g.sides(q): k = round(c.L / 5); [c.column(c.L * (i + .5) / k, -.3, 93, 15, .55, T, 8) for i in range(k)]
    g.prism(rect(0, 0, 32, 52), 110, 118, S, T); g.cornice(rect(0, 0, 32, 52), 117, 1, .6, T); g.slope(rect(0, 0, 30, 50), 118, 122, 8, copper(0x6f8f87), copper(0x6f8f87)); [g.beam((0, y, 122), (0, y, 136), .14, metal(0xeeeeee)) for y in (-16, 0, 16)]
@monument
def jeantalon(g):
    P = plan('jeantalon'); B, W, G = brick(0x8f5b46), plain(0x3f6b4f), glass(0x47545a); X = [p[0] for p in P]; Y = [p[1] for p in P]; q = rect((min(X) + max(X)) / 2, (min(Y) + max(Y)) / 2, max(X) - min(X) - 1, max(Y) - min(Y) - 1); g.prism(q, 0, 4.4, G); w, d = max(X) - min(X), max(Y) - min(Y)
    for c in g.sides(q): k = round(c.L / 5); [c.box(c.L * i / k, 0, 0, .7, .7, 4.6, B) for i in range(k + 1)]; c.box(c.L / 2, 0, 0, c.L, .4, 1, B)
    g.slope(offset(q, 2.6), 4.4, 8, 9, W, W); g.prism(offset(q, -10), 7.6, 10, G); g.slope(offset(q, -9), 10, 12, 4, W, W); t = g.at(0, 0); t.box(0, 0, 0, 5, 5, 15, B, W); t.spire(0, 0, 15, 4.2, 4, W, 4, PI / 4); [clock(t.at(0, 0, 0, i * PI / 2), 0, -2.6, 13, 1.2) for i in range(4)]
    random.seed(4)
    for c in g.sides(offset(q, 3), 14):  # stalls
        for i in range(int(c.L / 3.4)):
            x = 1.8 + i * 3.4; c.box(x, 0, .5, 2.8, 1.3, .3, plain(0x8a6a48)); [c.box(x - 1 + j * .68, -.1, .8, .6, 1.1, .2 + random.random() * .18, plain(random.choice((0xd9342b, 0xf29a1f, 0x5d9a3a, 0xf3d03a, 0x7a3f8c, 0xc9e06a)))) for j in range(4)]; c.box(x, .5, 0, .1, .1, 2.6, metal(0xeeeeee)); c.face([(x - 1.6, -1.2, 2.3), (x + 1.6, -1.2, 2.3), (x + 1.6, 1.2, 2.9), (x - 1.6, 1.2, 2.9)], plain((0xc8402f, 0xf4f1ea, 0x3f7d5a)[i % 3]))
@monument
def bouteille(g):
    W = plain(0xf2f1ec); S = metal(0x555b5f); [g.beam((x * 2.2, y * 2.2, 0), (x * 1.5, y * 1.5, 4), .2, S) for x in (-1, 1) for y in (-1, 1)]; g.lathe([(2.3, 4), (2.45, 4.3), (2.45, 9), (2.2, 10), (1.2, 12), (1.05, 12.6), (1.05, 13.4), (1.3, 13.5), (1.3, 14.1)], W, 24); g.lathe([(1.34, 13.4), (1.34, 14.2), (.05, 14.5)], plain(0xd8dcde), 24); g.lathe([(2.48, 6), (2.48, 8.4)], plain(0xc8342c), 24)
@monument
def pont(g):  # the cantilever span over the river, along Y; the roadway is the game's
    S, T = metal(0x6f8f80), metal(0x86a695); W = 11.5; L = 150; top = lambda y: 9 + 33 * math.exp(-((abs(y) - 95) / 34) ** 2) + 3 * math.cos(y / 95 * PI / 2) * (abs(y) < 95); N = 20
    Y = [-L + 2 * L * i / N for i in range(N + 1)]
    for s in (-1, 1):
        x = s * W
        for i, y in enumerate(Y):
            g.beam((x, y, 0), (x, y, top(y)), .35, S)
            if i < N: z = Y[i + 1]; g.beam((x, y, top(y)), (x, z, top(z)), .55, T); g.beam((x, y, 1.2), (x, z, 1.2), .5, T); g.beam((x, y, 1.2), (x, z, top(z)), .28, S) if i % 2 == 0 else g.beam((x, y, top(y)), (x, z, 1.2), .28, S)
    for i, y in enumerate(Y):
        h = top(y); g.beam((-W, y, h), (W, y, h), .35, S)
        if h > 12: g.beam((-W, y, h), (W, y, max(8, h - 9)), .22, S, 3); g.beam((W, y, h), (-W, y, max(8, h - 9)), .22, S, 3); g.beam((-W, y, 8), (W, y, 8), .3, S)
    for s in (-1, 1):
        for y in (-95, 95):
            t = g.at(s * W, y, top(95)); t.box(0, 0, 0, 1.6, 1.6, 2, T, T); t.spire(0, 0, 2, 1, 7, T, 4, PI / 4); [t.beam((a * .8, b * .8, 0), (a * .3, b * .3, 6), .12, T, 3) for a in (-1, 1) for b in (-1, 1)]; g.box(s * W, y, -3, 2.6, 3.4, 4, stone(0x9a958a))

# ——— Seen from far away: what the skyline keeps of the largest
def far_stade(g):
    W = concrete(0xdcd8cd); g.lathe([(138, 0), (132, 24), (105, 44), (78, 54), (40, 62), (.1, 65)], W, 24); mast(g.at(132, 129))
def far_oratoire(g):
    S, C = stone(0xc9c4b6), copper(0x6fa58f); g.prism(rect(7, 58, 60, 40), 0, 38, S, S); b = g.at(7, 79, 38, PI).at(0, 24); b.prism(rect(0, 50, 30, 96), 0, 29, S, C); b.prism(rect(0, 58, 68, 27), 0, 26, S, C); b.lathe([(20, 24), (19.5, 42)], S, 20, 0, 58); b.dome(19.3, 25, C, 20, 6, y=58, z=42, top=1); b.lathe([(2.4, 66), (2.4, 73), (.1, 82)], C, 8, 0, 58)
def far_udem(g):
    B = brick(0xd3b67c); g.prism(plan('udem'), 0, 23, B, B); t = g.at(-1, -11, 0, .22); t.prism(rect(0, 9, 16, 16), 23, 66, B, B); t.prism(rect(0, 9, 11, 11), 66, 80, B, B); t.dome(4.6, 4.6, copper(0x86b59f), 10, 4, y=9, z=80)
FAR = {'stade': far_stade, 'oratoire': far_oratoire, 'udem': far_udem}

# What a walker bumps into outside the surveyed footprint: columns, steps, legs.
def solids(g, name):
    S = .8; around = [] if name in ('oratoire', 'biosphere') else [plan(name)] if name in PLANS else []
    if name == 'oratoire': return []
    if name == 'stade': c, d = PLANS['stade']['c'], PLANS['tour']['c']; around.append([(x + d[0] - c[0], y - d[1] + c[1]) for x, y in plan('tour')])
    cells = set()
    for f in g.f:
        p = [g.v[i] for i in f]
        if min(q[2] for q in p) > 1.9 or max(q[2] for q in p) < .7: continue
        for i in range(1, len(p) - 1):
            a, b, c = Vector(p[0]), Vector(p[i]), Vector(p[i + 1]); n = max(1, int(max((b - a).length, (c - a).length, (c - b).length) / .5))
            if n > 400: n = 400
            for u in range(n + 1):
                for v in range(n + 1 - u):
                    q = a + (b - a) * (u / n) + (c - a) * (v / n)
                    if .6 <= q.z <= 1.9: cells.add((math.floor(q.x / S), math.floor(q.y / S)))
    cells = {(i, j) for i, j in cells if not any(inside(P, (i + .5) * S, (j + .5) * S) for P in around)}; out = []
    while cells:
        i, j = min(cells); w = h = 1
        while (i + w, j) in cells: w += 1
        while all((i + k, j + h) in cells for k in range(w)): h += 1
        cells -= {(i + a, j + b) for a in range(w) for b in range(h)}; out.append([round(v, 1) for v in (i * S, j * S, (i + w) * S, (j + h) * S)])
    return out
if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; trial = 'essai' in args; names = [a for a in args if a != 'essai'] or list(ALL)
    for name in names:
        reset(); import atelier; atelier._mats.clear(); g = Mass(); ALL[name](g); crate = Crate(); o = g.done(name); occlude([o], 5, low=.5); crate.add('pres', o, angle=35); extra = {}
        if name in FAR: k = Mass(); FAR[name](k); q = k.done(); crate.add('loin', q, angle=35); remove(q)
        if name == 'biosphere': extra = {'cage': cage(38, 5, 24.5), 'cage2': cage(36.4, 4, 24.5)}
        if name == 'roue': extra = {'grande-roue': wheel(), 'cabine': cabin()}
        for k, q in extra.items(): crate.add(k, q, angle=35)
        os.makedirs(CACHE, exist_ok=True); json.dump(solids(g, name), open(os.path.join(CACHE, 'solides-%s.json' % name), 'w')); os.makedirs(os.path.join(OUT, 'monuments'), exist_ok=True); crate.save('monuments/%s.bin' % name)
        if trial:
            v = np.array(g.v); lo, hi = v.min(0), v.max(0); mid = (lo + hi) / 2; d = max(hi - lo) * 1.0; front = -1 if name not in ('notredame', 'marie', 'oratoire', 'chapelle', 'bonsecours', 'desmarais', 'centrebell') else 1
            studio([o] + list(extra.values())[:1] * (name == 'roue'), 'm-%s.png' % name, (mid[0] + d * .75, mid[1] + front * d * 1.15, max(4, hi[2] * .55) + d * .18), (mid[0], mid[1], hi[2] * .42), (560, 420), 38)
