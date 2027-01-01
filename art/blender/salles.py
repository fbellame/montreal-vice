# Inside the largest landmarks. The light is baked into the colours, so the game
# only has to show them. X right, Y away from the door, Z up, floor at zero.
#   blender -b -P salles.py -- [essai] [nom…]
import sys, os, random, bmesh
sys.path.insert(0, os.path.dirname(__file__))
from details import *
ROOMS = {}
def room(f): ROOMS[f.__name__] = f; return f
class Hall(Mass):  # also keeps what stops a visitor, and where the lamps hang
    def __init__(s): super().__init__(); s.stop = {'murs': [], 'ronds': []}; s.lamps = []
    def block(s, x, y, w, d): s.stop['murs'].append([round(v, 2) for v in (x - w / 2, y - d / 2, x + w / 2, y + d / 2)])
    def disc(s, x, y, r): s.stop['ronds'].append([round(x, 2), round(y, 2), round(r, 2)])
    def lamp(s, x, y, z, power, color=(1, .86, .68), size=.6): s.lamps.append((x, y, z, power, color, size))
    def wing(s, side, x): return s.at(side * x, 0, 0, -side * PI / 2)  # a side wall, seen from the nave: its X runs along −side·Y
def floor(g, x0, y0, x1, y1, tone, t=1.5):  # tone(i, j) gives the tile
    nx, ny = max(1, round((x1 - x0) / t)), max(1, round((y1 - y0) / t))
    for i in range(nx):
        for j in range(ny): X, Y, a, b = x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny, (x1 - x0) / nx, (y1 - y0) / ny; g.face([(X, Y, 0), (X + a, Y, 0), (X + a, Y + b, 0), (X, Y + b, 0)], tone(i, j))
def wall(g, a, b, z0, z1, m): g.face([(*b, z0), (*a, z0), (*a, z1), (*b, z1)], m)
def arc(hw, rise, kind, n=12):  # half profile to half profile of a vault, left to right
    if kind == 'ogive': R = (hw * hw + rise * rise) / (2 * hw); t = math.asin(min(1, rise / R)); L = [(-hw + R - R * math.cos(t * i / (n // 2)), R * math.sin(t * i / (n // 2))) for i in range(n // 2 + 1)]; return L + [(-x, z) for x, z in L[::-1][1:]]
    return [(-hw * math.cos(PI * i / n), rise * math.sin(PI * i / n)) for i in range(n + 1)]
def along(A, t):  # a point of a curve, t from 0 to 1
    f = t * (len(A) - 1); i = min(len(A) - 2, int(f)); return tuple(a + (b - a) * (f - i) for a, b in zip(A[i], A[i + 1]))
def spandrel(g, A, y, z, top, m):  # what closes a wall above an arch
    for a, b in zip(A, A[1:]): g.face([(a[0], y, z + a[1]), (b[0], y, z + b[1]), (b[0], y, top), (a[0], y, top)], m)
def rotunda(g, x, y, half, z, r, drum, h, m, panel, rib, light, n=48, windows=16, style=3, medals=True, ribs=16):
    c = g.at(x, y, z); ci = lambda R, Z: [(R * math.cos(TAU * i / n), R * math.sin(TAU * i / n), Z) for i in range(n)]; sq = []
    for i in range(n): a = TAU * i / n; k = half / max(abs(math.cos(a)), abs(math.sin(a))); sq.append((k * math.cos(a), k * math.sin(a)))
    c.grid([[(*p, 0) for p in sq], ci(r, .6)], m, True, flip=True)
    c.grid([ci(r, .5), ci(r - .25, .55), ci(r - .25, .8), ci(r - .7, 1.1), ci(r - .75, 1.5), ci(r - .2, 1.6), ci(r - .15, 2)], rib, True, flip=True)
    for i in range(72): a = TAU * i / 72; c.box(math.cos(a) * (r - .45), math.sin(a) * (r - .45), .82, .3, .3, .25, m, None, True, a)
    c.grid([ci(r, 2), ci(r, 2 + drum)], m, True, flip=True); D = 3.4 + drum
    c.grid([ci(r, 2 + drum), ci(r - .2, 2.1 + drum), ci(r - .25, 2.5 + drum), ci(r - .7, 2.9 + drum), ci(r - .7, 3.2 + drum), ci(r - .1, D)], rib, True, flip=True)
    Z = lambda t: (r - .1) * math.cos(t * PI / 2); H = lambda t: D + h * math.sin(t * PI / 2); c.grid([ci(max(1.3, Z(t / 14)), H(t / 14)) for t in range(14)], panel, True, flip=True); top = H(13 / 14)
    c.grid([ci(1.4, top - .1), ci(1.2, top - .2), ci(1.1, top + .5)], rib, True); c.face([(*p[:2], top + .5) for p in ci(1.15, 0)], light)
    for i in range(windows):
        a = TAU * (i + .5) / windows; w = c.at(r * math.cos(a) * .985, r * math.sin(a) * .985, 0, a - PI / 2); stained_pane(w, 0, 2.5, TAU * r / windows * .5, drum * .84, 'rond', style, 0, 4, rib, .18)
        e = TAU * i / windows; w = c.at(r * math.cos(e) * .99, r * math.sin(e) * .99, 0, e - PI / 2); pilaster(w, 0, 0, 2, TAU * r / windows * .24, drum, m, rib, flutes=3)
    for i in range(ribs):
        e = TAU * (i + .5) / ribs; rows = []
        for t in range(13): q, k = Z(t / 14) * .985, .5 * (1 - t / 17); rows.append([(math.cos(e) * q - math.sin(e) * k * o, math.sin(e) * q + math.cos(e) * k * o, H(t / 14) - u) for o, u in ((-1, 0), (-.8, .16), (.8, .16), (1, 0))])
        c.grid(rows, rib)
        if medals:
            f = TAU * i / ribs
            for t, R in ((.3, .62), (.56, .46), (.78, .26)): q, zz = Z(t) * .985, H(t); u, v = Vector((-math.sin(f), math.cos(f), 0)), Vector((-math.cos(f) * math.sin(t * PI / 2), -math.sin(f) * math.sin(t * PI / 2), math.cos(t * PI / 2))); o = Vector((math.cos(f) * q, math.sin(f) * q, zz)); ring = lambda k: [tuple(o + (u * math.cos(j / 14 * TAU) + v * math.sin(j / 14 * TAU)) * k) for j in range(14)]; c.grid([ring(R), ring(R * .8)], rib, True); c.face(ring(R * .5), rib)
def pews(g, x0, x1, y0, y1, step, m, lip=None, ends=True):
    n = int((y1 - y0) / step); x, w = (x0 + x1) / 2, x1 - x0
    for i in range(n):
        y = y0 + i * step; g.box(x, y, .42, w, .44, .05, m, under=True); g.face([(x0, y - .2, .47), (x1, y - .2, .47), (x1, y - .3, 1), (x0, y - .3, 1)], m); g.face([(x0, y - .27, .1), (x1, y - .27, .1), (x1, y - .35, 1), (x0, y - .35, 1)], m); g.box(x, y - .32, .98, w, .1, .06, lip or m, under=True); g.box(x, y - .5, .14, w, .16, .05, m, under=True); g.box(x, y - .42, .68, w, .16, .03, m, under=True)
        for e in (x0, x1):
            if ends: P = [(-.42, 0), (.28, 0), (.28, .5), (.16, .68), (-.12, .78), (-.2, 1.02), (-.3, 1.14), (-.42, 1.06)]; [g.face([(e + o, y + a, b) for a, b in P], m) for o in (-.045, .045)]; [g.face([(e - .045, y + a[0], a[1]), (e + .045, y + a[0], a[1]), (e + .045, y + b[0], b[1]), (e - .045, y + b[0], b[1])], m) for a, b in zip(P, P[1:])]; o = .06 if e > x else -.06; g.face([(e + o, y - .08 + .13 * math.cos(t / 8 * TAU), .42 + .13 * math.sin(t / 8 * TAU)) for t in range(8)], lip or m)
    g.block(x, (y0 + y1 - step) / 2, w + .1, (n - 1) * step + .7)
def lantern(g, x, y, z, top, m, r=.16, power=0): g.beam((x, y, z + .5), (x, y, top), .025, m, 3); g.lathe([(r * .5, 0), (r, .06), (r, .42), (r * .2, .6)], glow(0xffdf9e), 6, x, y, z); [g.beam((x + r * 1.05 * math.cos(i / 6 * TAU), y + r * 1.05 * math.sin(i / 6 * TAU), z + .04), (x + r * 1.05 * math.cos(i / 6 * TAU), y + r * 1.05 * math.sin(i / 6 * TAU), z + .44), .02, m, 3) for i in range(6)]; power and g.lamp(x, y, z - .3, power)
def chandelier(g, x, y, z, r, top, m):
    g.beam((x, y, z + 1.1), (x, y, top), .04, m, 3); g.lathe([(r, 0), (r + .07, .06), (r + .07, .2), (r - .07, .2), (r - .07, 0), (r, 0)], m, 20, x, y, z)
    for i in range(6): a = i / 6 * TAU; g.beam((x + math.cos(a) * r, y + math.sin(a) * r, z + .2), (x, y, z + 1.2), .03, m, 3)
    for i in range(16): a = i / 16 * TAU; g.lathe([(.035, .2), (.035, .46)], plain(0xf6efdc), 5, x + math.cos(a) * r, y + math.sin(a) * r, z); g.lathe([(.01, .46), (.05, .53), (.005, .66)], glow(0xffe2a0), 5, x + math.cos(a) * r, y + math.sin(a) * r, z)
    g.lamp(x, y, z - .3, 170)
def candles(g, x, y, yaw, m, n=7, rows=3):  # a stand of votive lights
    c = g.at(x, y, 0, yaw); c.box(0, 0, 0, n * .2 + .2, .5, .7, m)
    for j in range(rows):
        c.box(0, .1 * j, .7 + .14 * j, n * .2 + .1, .16, .05, m)
        for i in range(n): c.lathe([(.045, 0), (.055, .12)], glow(random.choice((0xd8321e, 0xd8321e, 0x8f1c14, 0xe8812a))), 6, (i - (n - 1) / 2) * .2, .1 * j, .75 + .14 * j)
    g.disc(x, y, .75)
def altar(g, x, y, z, w, m, lip, cloth_=True, saints=5):
    c = g.at(x, y, z); c.box(0, 0, 0, w, 1.2, .14, m); c.box(0, 0, .14, w * .94, 1.05, .84, m); c.box(0, 0, .98, w * 1.04, 1.3, .12, m, under=True)
    for i in range(saints): u = (i - (saints - 1) / 2) * w * .9 / saints; pierced(c, u - w * .09, u + w * .09, .14, .98, [(u, w * .13, .7, 'rond', .18)], lip, .06, -.6, back=False, n=3); stamp(c, SAINTS[i % 4], u, -.56, .2, .6, lip, 0, 220)
    if cloth_: c.box(0, -.02, 1.1, w * .9, 1.34, .02, W := cloth(0xf6f2e6)); [c.box(s * w * .36, .15, 1.12, .1, .1, .5, lip) for s in (-1, 1)]; [c.lathe([(.04, .5), (.04, .95)], plain(0xf7f1de), 6, s * w * .36, .15, 1.12) for s in (-1, 1)]; [c.lathe([(.01, .95), (.05, 1.03), (.005, 1.15)], glow(0xffe2a0), 5, s * w * .36, .15, 1.12) for s in (-1, 1)]

@room
def notredame(g):
    random.seed(1829); W, W2, GO, CR = wood(0x5b371f), wood(0x774a29), gold(0xd9a43a), plain(0xd9c59a); SKY, RED, TEAL, IV = sky_(0x2a63ad), painted(0x9c3226), painted(0x1f6a74), plain(0xefe3c8); DIM = plain(0x3a2a1c); Y0, Y1, H, B = 9, 82, 17.5, 9.125
    def tone(i, j):  # blue aisle with its tan emblems, planks elsewhere
        return tiles(0x6a4c33 if (i + j) % 2 else 0x5f432c)
    floor(g, -18.5, Y0, -1.6, Y1, tone, 1.3); floor(g, 1.6, Y0, 18.5, Y1, tone, 1.3)
    floor(g, -1.6, Y0, 1.6, 66, lambda i, j: tiles(0xcdb083 if (j % 16 in (4, 5, 6, 7, 8) and i in (3, 4)) or (j % 16 == 6 and 1 < i < 6) or i in (0, 7) else 0x2c6fae), .4); floor(g, -1.6, 66, 1.6, Y1, tone, 1.3)
    # The vault: painted sky, and ribs that fan out of every column.
    A = arc(10.5, 8, 'ogive', 24); g.grid([[(x, Y0 + (Y1 - Y0) * j / 24, H + z) for x, z in A] for j in range(25)], SKY)
    for i in range(9):
        y = Y0 + B * i
        for s in (-1, 1):
            for dy in (-4.56, -3.04, -1.52, 0, 1.52, 3.04, 4.56):
                if not Y0 - .1 <= y + dy <= Y1 + .1: continue
                P = []
                for t in range(10): x, z = along(A, t / 18); n = Vector((x, z - 1)).normalized(); P.append((-s * (x - n.x * .1), y + dy * (t / 9) ** .8, H + z - n.y * .1))
                for p, q in zip(P, P[1:]): g.beam(p, q, .17 if dy else .26, RED if dy else GO, 4); g.beam((p[0], p[1], p[2] - .13), (q[0], q[1], q[2] - .13), .06, GO, 3)
    for k in (-1, 0, 1): x, z = along(A, .5 + k * .16); g.beam((x, Y0, H + z - .1), (x, Y1, H + z - .1), .16, GO if not k else RED, 4)
    for i in range(33): g.lathe([(.01, -.3), (.2, -.24), (.3, -.1), (.34, 0)], GO, 8, 0, Y0 + B * i / 4, H + 7.9)
    for y in (Y0 + B * 1.5, Y0 + B * 3.5, Y0 + B * 5.5, Y0 + B * 7.1):  # the octagonal skylights
        c = g.at(0, y, H + 7.4); R = 1.9; c.face([(R * math.cos(i / 8 * TAU), R * math.sin(i / 8 * TAU), 0) for i in range(8)], glow(0xbfd6f2)); c.grid([[(k * math.cos(i / 8 * TAU), k * math.sin(i / 8 * TAU), z) for i in range(8)] for k, z in ((R, -.02), (R, -.14), (R + .3, -.14), (R + .34, .2))], GO, True)
        for i in range(8): a = i / 8 * TAU; c.beam((0, 0, -.06), (R * math.cos(a), R * math.sin(a), -.06), .07, GO, 4); c.beam((R * .55 * math.cos(a), R * .55 * math.sin(a), -.06), (R * .55 * math.cos(a + TAU / 8), R * .55 * math.sin(a + TAU / 8), -.06), .06, GO, 4)
        g.lamp(0, y, H + 5.6, 260, (.72, .84, 1), 1.5)
    for s in (-1, 1):
        wall(g, (s * 18.5, Y0), (s * 18.5, Y1), 0, H + .4, CR); g.face([(s * 10.5, Y0, H), (s * 18.5, Y0, H), (s * 18.5, Y1, H), (s * 10.5, Y1, H)], SKY); c = g.wing(s, 18.45); K = lambda y: -s * y; span = lambda a, b: sorted((K(a), K(b)))
        for a in range(8):  # one bay after the other
            y = Y0 + B * (a + .5); k = K(y); stained_pane(c, k, 2.5, 2.9, 4.1, 'ogive', 0, 0, 7, GO, .22, 2); stained_pane(c, k, 8.3, 2.3, 3.2, 'ogive', 1, 0, 6, GO, .18, 1); stained_pane(c, k, 13.2, 2.5, 3.7, 'ogive', 1, 0, 6, GO, .18, 1)
            q = span(y - B / 2, y + B / 2); profile(c, *q, [(0, 0), (.16, 0), (.16, .3), (.1, .36), (.1, 2), (.2, 2.1), (.2, 2.2), (0, 2.25)], W, 0, False)
            for i in range(8): u = q[0] + B * (i + .5) / 8; C = [(u + x, .55 + z) for x, z in shape(.72, 1.35, 'ogive', 3)]; band(c, (C[1:] + C[:1])[::-1], .05, GO, -.1, .05)
            for e in (-1, 1): u = k + e * 3.1; pilaster(c, u, 0, 2.25, .34, 4.5, RED, GO, GO, .14, 1); c.box(u, -.1, 9, .22, .16, 8, TEAL)
            for i in range(7): yy = y - B / 2 + B * i / 7; g.box(s * 14.8, yy, 6.74, 7.4, .16, .28, W, None, True); g.box(s * 15, yy, 11.76, 7, .16, .26, W, None, True)
            lantern(g, s * 13, y, 5.1, 6.9, GO, .17, 75); lantern(g, s * 13.2, y, 10.2, 11.9, GO, .15, 55)
            if a in (1, 3, 5): g.lamp(s * 15, y, 15.6, 70)
        for z, w in ((7, 7.6), (12, 7.2)):  # two galleries, with their carved fronts
            x, e = s * (18.5 - w / 2), 18.5 - w; g.box(x, (Y0 + 76) / 2, z, w, 76 - Y0, .35, W2, W, True); f = g.wing(s, e); gallery(f, *span(Y0, 76), z + .35, 1.15, W2, GO, DIM)
            for i in range(3): yb = lambda j: Y0 + B * j + 1; [g.box(s * (e + 1.3 + i * 1.5), Y0 + B * (j + .5), z + .35 + .35 * i, 1.4, B - 2, .42, W, None) for j in range(7)]
        f = g.wing(s, 10.5); pierced(f, *span(Y0, Y1), 12.9, H + .1, [(K(Y0 + B * (i + .5)), 7.7, 4.2, 'ogive', 12.9) for i in range(8)], TEAL, .25, -.1, GO, True, 7, GO, .22)
        for i in range(9):  # clustered columns, painted and gilded
            y = Y0 + B * i; x = s * 10.6; y += .5 if i == 0 else -.5 if i == 8 else 0; g.lathe([(1.02, 0), (1.06, .2), (.96, .3), (.96, .8), (1.02, .9), (.86, 1.05)], W, 16, x, y)
            for j in range(9): a = j / 8 * TAU; r, R = (.5, 0) if j == 8 else (.17, .56); g.lathe([(r, 1), (r, H - 1.7)], (RED if j % 2 else TEAL) if j < 8 else GO, 10 if j == 8 else 7, x + R * math.cos(a), y + R * math.sin(a))
            for z in (3.6, 6.6, 9.4, 11.7, 14.2): g.lathe([(.7, 0), (.8, .05), (.8, .17), (.7, .22)], GO, 16, x, y, z)
            capital(g, x, y, H - 1.75, .72, 1.75, GO, GO); g.disc(x, y, 1)
        pews(g, *sorted((s * 1.9, s * 9.2)), 17, 62, 1.25, W2, GO); pews(g, *sorted((s * 12.2, s * 17.2)), 17, 66, 1.25, W2, GO); candles(g, s * 17.4, 70, -s * PI / 2, GO)
        for y in (22.7, 59.2): stamp(g, 'ange', s * 9.4, y + .1, 5, 1.9, GO, s * -PI / 2, 600)
    for y in (22.7, 41, 59.2): chandelier(g, 0, y, 12.5, 1.3, H + 7.6, GO)
    # Sanctuary: blue light between blind lancets, then the great retable of walnut and gold.
    g.face([(-18.5, Y1, 0), (18.5, Y1, 0), (18.5, Y1, H + 8.2), (-18.5, Y1, H + 8.2)], plain(0x4f86d8)); f = g.at(0, Y1)
    for i in range(9): x = (i - 4) * 2.3; h = 17.5 - abs(i - 4) * 1.5; stained_pane(f, x, 5, 1.5, h - 1, 'ogive', 5, -.05, 6, GO, .14, 1)
    for s in (-1, 1):
        for i in range(4): x = s * (11.7 + i * 1.9); pierced(f, x - .95, x + .95, 0, 6.6, [(x, 1.4, 4.6, 'ogive', 1.4)], W, .2, -.5, GO, False, 4, GO, .1); stamp(f, SAINTS[i], x, -.25, 1.5, 2.6, IV, 0, 450)
        gallery(f.at(0, -.6), *sorted((s * 10.8, s * 18.5)), 6.7, 1, W, GO, DIM)
    for i in range(3): g.box(0, 74 + i * .6, i * .17, 21 - i, 16 - i * 1.2, .17, tiles(0x7a2c2a), None)
    gallery(g.at(0, 66.3), -10.3, -1.7, .3, .6, W2, GO, DIM, 0, .5); gallery(g.at(0, 66.3), 1.7, 10.3, .3, .6, W2, GO, DIM, 0, .5); g.stop['murs'].append([-10.5, 65.9, 10.5, 82])
    q = g.at(0, 79.2, .5); NI = glow(0x9a6420); q.box(0, .4, 0, 18.4, 2, 2.9, W, GO)
    for i in range(18): x = -8.7 + i * 1.02; pierced(q, x - .5, x + .5, .3, 2.7, [(x, .72, 2, 'ogive', .5)], W2, .1, -.72, GO, False, 3)
    niche(q, 0, 4.1, 3.5, 6.2, W2, GO, NI, None, None, -.5); c = q.at(0, -.1, 4.5); c.box(0, .1, 0, .2, .14, 5.1, W); c.box(0, .1, 3.75, 2.5, .14, .2, W); stamp(c, 'christ', 0, -.02, 1.45, 2.5, IV, 0, 1500); [stamp(c, 'priere', s * 1.1, -.2, 0, 2.3, IV, -s * .5, 900, s > 0) for s in (-1, 1)]
    niche(q, 0, 13.3, 2.7, 3.7, W2, GO, NI, None, None, -.4); [stamp(q, 'assis', s * .6, -.2, 13.5, 2.1, IV, -s * .4, 900) for s in (-1, 1)]; crocket(q, 0, -.1, 18.3, .7, 4.6, W2, GO)
    for x, w, tiers, top in ((2.95, 1.9, ((3.1, 4.6), (9.4, 4)), 15.2), (5.35, 1.75, ((3.1, 4.1), (8.7, 3.4)), 13.4), (7.7, 1.6, ((3.1, 3.7),), 8.2)):
        for s in (-1, 1):
            for i, (z, h) in enumerate(tiers): niche(q, s * x, z, w * .82, h, W2, GO, NI, SAINTS[(int(x) + i) % 4], IV, -.25 - .1 * (x < 3), 700, s > 0)
            crocket(q, s * x, 0, top, .5, 3, W2, GO); e = s * (x + w * .62); q.box(e, -.1, 2.9, .34, .6, top - 3.4, W2, GO); [q.box(e, -.45, z, .2, .14, .5, GO) for z in np.arange(3.6, top - 1.4, 1.5)]; crocket(q, e, -.1, top - .5, .26, 2.2, GO, GO)
    altar(g, 0, 75.4, .5, 4.6, W2, GO, saints=7); q.box(0, -1, 2.9, 1.5, .8, 1.1, GO); q.lathe([(.5, 4), (.4, 4.5), (.05, 5)], GO, 8, 0, -1)
    for s in (-1, 1): stamp(g, 'ange', s * 3.6, 75.2, 1.1, 2, GO, -s * .5, 800); g.box(s * 3.6, 75.2, .5, .8, .8, .6, W, GO); g.lamp(s * 5, 72.5, 7, 240); g.lamp(s * 6.5, 80.9, 6, 420, (.25, .48, 1), 1); g.lamp(s * 4.4, 80.9, 14, 420, (.25, .48, 1), 1)
    g.lamp(0, 73, 9, 420); g.lamp(0, 80.9, 20.5, 520, (.25, .48, 1), 1); g.lamp(0, 78, 6.6, 60)
    # The pulpit turns around its column; the organ stands above the doors.
    p = g.at(-10.6, Y0 + B * 4); zt = 3.3
    for i in range(18):
        a = PI * 1.05 + i * .25; z = zt * (i + 1) / 18; c = p.at(0, 0, 0, a); c.box(1.28, 0, z - .1, .95, .46, .1, W2, None, True); c.beam((1.72, 0, z), (1.72, 0, z + .95), .05, GO, 4)
        b = a + .25; c0, c1 = (1.72 * math.cos(a), 1.72 * math.sin(a), z + .95), (1.72 * math.cos(b), 1.72 * math.sin(b), z + .95 + zt / 18); p.beam(c0, c1, .11, W, 4); p.face([(c0[0], c0[1], z - .25), (c1[0], c1[1], z - .25 + zt / 18), (c1[0], c1[1], z + .02 + zt / 18), (c0[0], c0[1], z + .02)], W)
    c = p.at(1.9, 0, 0); c.lathe([(.1, 1.9), (.5, 2.3), (.62, 2.7), (1.1, 3.1), (1.15, 3.3), (1.05, 3.4), (1.05, 4.3), (1.2, 4.38), (1.2, 4.5), (1, 4.5)], W2, 8)
    for i in range(8): a = (i + .5) / 8 * TAU; stamp(c, SAINTS[i % 4], math.cos(a) * 1.02, math.sin(a) * 1.02, 3.42, .82, GO, a + PI / 2, 260); a = i / 8 * TAU; c.lathe([(.06, 3.3), (.06, 4.5)], GO, 5, math.cos(a) * 1.08, math.sin(a) * 1.08); crocket(c, math.cos(a) * 1.15, math.sin(a) * 1.15, 7.3, .16, 1, W2, GO)
    c.lathe([(.05, 6.75), (1.2, 6.8), (1.3, 7), (1.3, 7.3), (.9, 7.5), (.7, 8.3), (.75, 8.4), (.4, 8.6), (.3, 9.4)], W2, 8); c.face([(.8 * math.cos(i / 16 * TAU) * (1 if i % 2 else .6), .8 * math.sin(i / 16 * TAU) * (1 if i % 2 else .6), 6.73) for i in range(16)], GO); stamp(c, 'ange', 0, 0, 9.4, 1.7, GO, -PI / 2, 700)
    for s in (-1, 1): stamp(p, 'assis', 1.5, s * .75, .5, 1.9, W2, PI / 2 + s * .5, 900); p.box(1.5, s * .75, 0, .9, .8, .5, W)
    g.disc(-9.5, Y0 + B * 4, 1.5)
    o = g.at(0, 14.9, 0, PI); g.box(0, 12, 6.9, 20.6, 5.8, .45, W2, W, True); gallery(o, -10.3, 10.3, 7.35, 1.15, W2, GO, DIM); o.lathe([(.5, 0), (.62, .1), (.5, .2)], GO, 16, 0, -.3, 7.8); PI_ = metal(0xd6d3c8)
    for s in (-1, 1): order(g, s * 3.6, 14.3, 0, 6.9, .26, W2, GO, 10); g.disc(s * 3.6, 14.3, .4)
    k = o.at(0, 3.1, 8); k.box(0, .6, 0, 19, 1.6, 2, W, GO)
    for x, w, h, bow in ((0, 2.8, 8.4, .9), (-4.1, 1.7, 7.4, .6), (4.1, 1.7, 7.4, .6), (-7.9, 1.9, 9.2, .7), (7.9, 1.9, 9.2, .7)):
        pipes(k, x - w / 2, x + w / 2, 2, h, .17, PI_, W, lambda t: .86 + .14 * math.sin(PI * t), 0, bow); k.box(x, -.2, 1.8, w + .5, 1.2, .3, GO, None, True)
        for s in (-1, 1): k.box(x + s * (w / 2 + .18), -.1, 2, .26, .7, h + .9, W2, GO); crocket(k, x + s * (w / 2 + .18), -.1, h + 2.9, .22, 1.6, W2, GO)
        gallery(k.at(0, -bow * .6), x - w / 2, x + w / 2, h + 2.3, .5, W2, GO, W2, 0, .4)
    for a, b, r in ((-6.8, -5.1, -1), (-3.1, -1.6, 1), (1.6, 3.1, -1), (5.1, 6.8, 1)): pipes(k, a, b, 2, 5.6, .1, PI_, W, lambda t, r=r: .74 + .26 * (t if r > 0 else 1 - t))
    wall(g, (18.5, Y0), (-18.5, Y0), 0, H + 8.2, plain(0x3566b4)); d = g.at(0, Y0 + .05, 0, PI); g.lamp(-5, 10, 15, 200, (.4, .6, 1), 1); g.lamp(5, 10, 15, 200, (.4, .6, 1), 1); g.lamp(0, 18, 13, 220)
    for x in (-6, 0, 6): pierced(d, x - 2, x + 2, 0, 6.6, [(x, 2.9, 5.2, 'ogive', 0)], W, .15, -.2, GO, False, 6, GO, .18); d.face([(x - 1.4, -.1, 0), (x + 1.4, -.1, 0), (x + 1.4, -.1, 5.2), (x - 1.4, -.1, 5.2)], W2); [d.box(x + e, -.14, .3 + 1.5 * j, .9, .06, 1.2, W) for e in (-.65, .65) for j in range(3)]; d.box(x, -.16, 0, .06, .06, 4.9, GO)
    return {'in': [0, 11.4], 'limites': [-18.5, Y0, 18.5, Y1], 'maille': 1.3}

@room
def marie(g):
    random.seed(1894); S, S2, GO, W = plain(0xe8dfc6), plain(0xd8cca8), gold(0xd8ab4e), wood(0x8a5a30); MA, GR, RO = marble(0x8d4a38), plain(0xc3d3bf), plain(0xc98f7c); CO = plain(0xf0e6c8); Y0, Y1, C, H, HW = 14, 100, 62, 13, 10.5; L = glow(0xfff6dc); BZ = gold(0x6b4426)
    def tone(i, j): i, j = i % 8, j % 8; return tiles(0x9c6a4a if (i in (3, 4) and 1 < j < 6) or (j in (3, 4) and 1 < i < 6) else 0xc9b490 if i in (0,) or j in (0,) else 0xe3d8c0)
    floor(g, -18, Y0, 18, Y1, tone, .75); floor(g, -30, 53, -18, 71, tone, .75); floor(g, 18, 53, 30, 71, tone, .75)
    top = 21; A = [(x, H + 1.1 + z) for x, z in arc(HW - .3, 6.8, 'rond', 13)]; spare = lambda i, j: False
    coffers(g, A, Y0, 51, 17, CO, S2, GO, .3, .2); coffers(g, A, 73, Y1, 12, CO, S2, GO, .3, .2); [spandrel(g, A, y, 0, top + .4, S) for y in (51, 73)]
    for s in (-1, 1): q = g.at(0, C, 0, -s * PI / 2); Q = [(x * .87, z) for x, z in A]; coffers(q, Q, HW + .3, 30, 9, CO, S2, GO, .3, .2); spandrel(q, Q, HW + .3, 0, top + .4, S)
    rotunda(g, 0, C, HW, top - .6, 10.3, 6.6, 11, S, RO, CO, L)
    for a in range(4):  # the evangelists, in the pendentives
        t = PI / 4 + a * PI / 2; c = g.at(math.cos(t) * 11.7, C + math.sin(t) * 11.7, 17.1, t - PI / 2).tilt(-.42); stained_pane(c, 0, 0, 3.1, 3.1, 'cercle', 6, -.4, 6); K = [(1.55 * math.cos(-i / 24 * TAU), 1.55 + 1.55 * math.sin(-i / 24 * TAU)) for i in range(25)]; band(c, K, .26, GO, -.4, .2)
        c = g.at(math.cos(t) * 13.4, C + math.sin(t) * 13.4, 0, t - PI / 2); c.box(0, 1.4, 0, 4.6, 3, top, S); pilaster(c, 0, -.1, 0, 2, H - 1.8, S, GO, MA, .35, 7); profile(c, -2.4, 2.4, [(o + .35, H - 1.8 + z) for o, z in ENTAB(1.9)], S, -.1)
        g.box(math.cos(t) * 11.9, C + math.sin(t) * 11.9, 14.2, .01, .01, .01, GO)
    for s in (-1, 1):
        for a, b in ((Y0, 51), (73, Y1)): g.face([(s * 10.15, a, H - .1), (s * 10.15, b, H - .1), (s * 10.15, b, H + 1.5), (s * 10.15, a, H + 1.5)], CO); g.face([(s * 9.3, a, H + .05), (s * 12.2, a, H + .05), (s * 12.2, b, H + .05), (s * 9.3, b, H + .05)], S)
        q = g.at(0, C, 0, -s * PI / 2)
        for e in (-1, 1): q.face([(e * 8.85, 10.5, H - .1), (e * 8.85, 30.5, H - .1), (e * 8.85, 30.5, H + 1.5), (e * 8.85, 10.5, H + 1.5)], CO); q.face([(e * 7.9, 10.5, H + .05), (e * 11.2, 10.5, H + .05), (e * 11.2, 30.5, H + .05), (e * 7.9, 30.5, H + .05)], S)
    def arcade(a, b, n):  # one side of the nave, bay by bay
        d = (b - a) / n
        for s in (-1, 1):
            f = g.wing(s, 10.6); K = lambda y: -s * y; q = sorted((K(a), K(b))); ops = [(K(a + d * (i + .5)), d - 2.9, 9.6, 'rond', 0) for i in range(n)]; pierced(f, *q, 0, H, ops, S, 1.5, 0, S2, True, 8, GO, .3)
            for x, w, h, _, _ in ops: f.box(x, .1, h - .1, .5, .5, .8, GO, None, True); [f.box(x + e * (w / 2 + .12), .6, h - w / 2 - .3, .3, 1.7, .3, CO, None, True) for e in (-1, 1)]; [stamp(f, 'ange', x + e * (w / 2 - .1), -.12, h - 1.3, 1.5, CO, e * .5, 450, e > 0) for e in (-1, 1)]
            profile(f, *q, [(o + .3, H - 1.9 + z) for o, z in ENTAB(1.95)], S, 0); dentils(f, *q, H - .62, .2, .2, .25, GO, -.42); f.face([(q[0], -.41, H - 1.25), (q[1], -.41, H - 1.25), (q[1], -.41, H - .75), (q[0], -.41, H - .75)], GO)
            for i in range(round((q[1] - q[0]) / .5)): f.box(q[0] + .25 + i * .5, -.43, H - 1.17, .07 + .2 * random.random(), .03, .34, plain(0x5a4022))  # the Latin inscription
            for i in range(n + 1):
                y = min(max(a + d * i, a + .8), b - .8); g.block(s * 11.3, y, 2, 2.8)
                for e in (-.72, .72): pilaster(f, K(min(max(a + d * i, a + 1.4), b - 1.4)) + e, 0, 0, 1.1, H - 1.9, S, GO, MA, .3, 5)
                if i < n:
                    y = a + d * (i + .5); o = g.wing(s, 17.95); k = K(y); w = [(x + k * 0, z) for x, z in arc(2.9, 1.7, 'rond', 7)]; c = g.at(s * 15.1, y, 0, 0); coffers(c, [(x, 9 + z) for x, z in w], -d / 2, d / 2, 4, GR, plain(0xa9c0aa), GO, .2, .13)
                    stained_pane(o, k, 2.5, 3.1, 4.3, '', 6); Kq = [(k - 1.55, 2.5), (k - 1.55, 6.8), (k + 1.55, 6.8), (k + 1.55, 2.5), (k - 1.55, 2.5)]; band(o, Kq, -.34, GO, 0, .2); stained_pane(o, k, 7.6, 1.5, 1.7, 'rond', 3, 0, 5, GO, .14); profile(o, k - d / 2, k + d / 2, [(0, 0), (.2, 0), (.2, .9), (.14, 1), (.14, 1.7), (.25, 1.8), (.25, 1.95), (0, 2)], MA, 0, False)
                    for e in (-1, 1): pilaster(o, k + e * (d / 2 - .8), 0, 2, .8, 7, GR, GO, None, .2, 3)
                    g.lamp(s * 15, y, 7.4, 95); g.lamp(s * 9.3, y, H + 1.2, 130, (1, .9, .72), 1)
            wall(g, (s * 18, a), (s * 18, b), 0, 9.2, GR)
    arcade(Y0, 51, 5); arcade(73, Y1, 4)
    for s in (-1, 1):  # the transepts end in an apse, out of reach
        for y, e in ((53, 0), (71, 1)):
            f = g.at(0, y, 0, PI * (1 - e)); q = sorted((s * 12.6, s * 30)) if e else sorted((-s * 12.6, -s * 30)); pierced(f, *q, 0, H, [((q[0] + q[1]) / 2, 2.6, 5.6, 'rond', 2.2)], S, .8, 0, S2, False, 7, GO, .25); x = (q[0] + q[1]) / 2; f.lathe([(1.3, 2.2), (1.3, 7.9)], GR, 8, x, .1, 0, 0, PI); stamp(f, SAINTS[(s + 1) + e], x, .35, 2.4, 3.3, CO, 0, 1100); f.box(x, .2, 2, 2.8, 1.2, .3, S)
            for i in range(4): pilaster(f, q[0] + 1.2 + (q[1] - q[0] - 2.4) * i / 3, 0, 0, 1.1, H - 1.9, S, GO, MA, .3, 5)
            profile(f, *q, [(o + .3, H - 1.9 + z) for o, z in ENTAB(1.95)], S, 0); dentils(f, *q, H - .62, .2, .2, .25, GO, -.42)
        f = g.wing(s, 30); pierced(f, -C - 9 if s > 0 else C - 9, -C + 9 if s > 0 else C + 9, 0, top, [(-s * C, 13.4, 18.6, 'rond', 0)], S, .5, 0, S2, False, 10, GO, .4); c = f.at(-s * C, .5); apse(c, 6.7, 11.9, S, S2, GO, CO, MA); altar(f, -s * C, -1.2, .3, 3.6, MA, GO); f.box(-s * C, -1, 0, 7, 3.6, .3, MA); f.beam((-s * C, .2, 1.2), (-s * C, .2, 5.5), .14, BZ); stamp(f, 'christ' if s < 0 else 'priere', -s * C, .1, 2.2, 3, CO, 0, 1400); g.block(s * 28.6, C, 3.6, 7.2); g.lamp(s * 23, C, 9.5, 420); g.lamp(s * 32, C, 9, 160); candles(g, s * 26.5, C - 6.5, -s * PI / 2, BZ)
        pews(g, *sorted((s * 1.6, s * 8.4)), 19, 50, 1.25, W, GO)
    f = g.at(0, Y1); pierced(f, -18, 18, 0, top + .6, [(0, 15, 19.3, 'rond', 0)], S, .5, 0, S2, False, 10, GO, .4); c = f.at(0, .5); apse(c, 7.5, 11.8, S, S2, GO, CO, MA); altar(g, 0, 96.5, .6, 4, MA, GO); g.box(0, 97, 0, 13, 6, .3, MA); g.box(0, 97.3, .3, 12, 5.4, .3, MA); g.block(0, 97, 13.2, 6.2); stamp(g, 'priere', 0, 99, 3.2, 3.6, CO, 0, 1600); g.box(0, 99, .6, 2, 1.4, 2.6, MA, GO); g.lamp(0, 102, 9, 200); [stamp(g, 'ange', s * 3.2, 98.4, .6, 2.6, GO, -s * .4, 900) for s in (-1, 1)]
    for s in (-1, 1):  # the stalls of the choir
        for r in range(2):
            for i in range(14): x, y = s * (6.6 + r * 1.3), 77 + i * .95; g.box(x, y, r * .25, .9, .9, .45, W); g.box(x + s * .42, y, r * .25 + .45, .1, .9, 1.3 + r * .5, W, GO); g.box(x, y - .46, r * .25, .8, .07, 1.15, W, GO)
        g.block(s * 7.4, 83.2, 3.2, 14.2)
    # The baldachin over the high altar: twisted columns of bronze, angels, and a crown.
    c = g.at(0, C); [c.lathe([(r, z0), (r, z1), (.05, z1)], MA if k != 1 else marble(0xe8dfcc), 48) for k, (r, z0, z1) in enumerate(((6.9, 0, .18), (6.5, .18, .36), (4.9, .36, .54)))]; g.disc(0, C, 6.9); WM = marble(0xeae2d2)
    for i in range(4):  # the rail around it, open on the axes
        for j in range(18): a = PI / 2 * i + .17 + (PI / 2 - .34) * (j + .5) / 18; c.at(math.cos(a) * 6.2, math.sin(a) * 6.2, .36, a).lathe([(.05, 0), (.09, .2), (.04, .5), (.06, .72)], BZ, 6)
        a0, a1 = PI / 2 * i + .17, PI / 2 * (i + 1) - .17; c.lathe([(6.02, 1.06), (6.02, 1.2), (6.38, 1.2), (6.38, 1.06), (6.02, 1.06)], WM, 20, 0, 0, 0, a0, a1); [c.box(math.cos(a) * 6.2, math.sin(a) * 6.2, .36, .42, .42, .9, WM, GO, False, a) for a in (a0, (a0 + a1) / 2, a1)]
        for j in range(9): a = a0 + (a1 - a0) * (j + .5) / 9; c.lathe([(.12, 0), (.16, .26)], plain(0x7a4a2c), 7, math.cos(a) * 6.75, math.sin(a) * 6.75, .18); [c.lathe([(.02, -.1), (.2, .04), (.1, .17), (.01, .2)], cloth(0xc0202a), 6, math.cos(a) * 6.75 + .1 * math.cos(t), math.sin(a) * 6.75 + .1 * math.sin(t), .5 + .05 * (t > 2)) for t in (0, 2.1, 4.2)]
    for i in (-1, 1):
        for j in (-1, 1):
            x, y = i * 2.75, j * 2.75; c.box(x, y, .54, 1.35, 1.35, .2, MA); c.box(x, y, .74, 1.1, 1.1, 1.25, WM); c.box(x, y, 1.99, 1.3, 1.3, .18, MA); k = 64; twist = lambda t: TAU * 4.5 * t / k; c.lathe([(.5, 0), (.55, .1), (.42, .22), (.46, .32)], GO, 14, x, y, 2.17)
            rows = [[(x + .13 * math.cos(twist(t)) + (.36 - .05 * t / k) * math.cos(a / 12 * TAU), y + .13 * math.sin(twist(t)) + (.36 - .05 * t / k) * math.sin(a / 12 * TAU), 2.45 + t / k * 6.1) for a in range(12)] for t in range(k + 1)]; c.grid(rows, BZ, True)
            for t in range(0, k, 2):  # the vine that climbs it
                b = twist(t) + 2.4 + t * .1; c.at(x + .13 * math.cos(twist(t)) + .37 * math.cos(b), y + .13 * math.sin(twist(t)) + .37 * math.sin(b), 2.5 + t / k * 6.1, b).lathe([(.01, -.1), (.08, 0), (.01, .12)], GO, 5)
            capital(c, x, y, 8.55, .33, .8, GO, GO); c.box(x, y, 9.35, 1.05, 1.05, .5, BZ, GO, True); stamp(c, 'ange', x * 1.1, y * 1.1, 11, 2.1, GO, math.atan2(y, x) + PI / 2, 1100)
    for i in range(4):
        b = c.at(0, 0, 0, i * PI / 2); profile(b, -3.4, 3.4, [(o + .1, 9.8 + z) for o, z in ENTAB(1.2, .8)], BZ, -2.9)
        for j in range(9): u = -3 + j * .75; P = [(u - .34, 9.85), (u + .34, 9.85), (u + .34, 9.1), (u + .2, 8.8), (u, 8.7), (u - .2, 8.8), (u - .34, 9.1)]; b.face([(p, -3.12, z) for p, z in P], cloth(0x7a2f22) if j % 2 else BZ); b.lathe([(.01, -.16), (.06, -.06), (.01, 0)], GO, 5, u, -3.12, 8.7); b.box(u, -3.16, 9.15, .12, .04, .34, GO)
        a = PI / 4; P = [(4 * (1 - t) ** .55 * math.cos(a), -4 * (1 - t) ** .55 * math.sin(a), 11 + 3.7 * t ** .7 + .5 * math.sin(t * PI)) for t in [j / 8 * .96 for j in range(9)]]
        for p, q in zip(P, P[1:]): b.beam(p, q, .34, BZ, 6); b.beam((p[0], p[1], p[2] + .24), (q[0], q[1], q[2] + .24), .12, GO, 4)
    c.box(0, 0, 9.7, 5.6, 5.6, .12, BZ, None, True); c.lathe([(.9, 14.5), (1, 14.7), (.8, 14.9), (.9, 15.3), (.3, 15.7), (.35, 15.9), (.01, 16.3)], GO, 14); c.cross(0, 0, 16.2, 1.7, GO, .13); altar(g, 0, C, .54, 3.4, WM, GO); c.box(0, .9, .54, 1.2, .7, 2.3, WM, GO); c.cross(0, .9, 2.84, 2, GO, .1); stamp(c, 'christ', 0, .78, 2.95, 1.5, GO, 0, 900)
    g.lamp(0, C - 7.5, 7.5, 260); g.lamp(0, C, 9, 60); g.lamp(0, C, 26, 1100, (1, .95, .85), 3)
    wall(g, (18, Y0), (-18, Y0), 0, top + .6, S); d = g.at(0, Y0 + .05, 0, PI); d.box(0, -2, 7.4, 20, 4, .5, S, W, True); balusters(d, -9.8, 9.8, 7.9, 1.05, CO, -3.8, .42, GO); dentils(d, -9.8, 9.8, 7.15, .22, .22, .24, GO, -3.8); PI_ = metal(0xd9d2bc)
    for x, w, h in ((0, 3.2, 6.6), (-4.4, 2.4, 5.4), (4.4, 2.4, 5.4)):  # the organ, its three turrets under arches
        pipes(d.at(0, -1.6), x - w / 2, x + w / 2, 9.2, h - .6, .14, PI_, W, lambda t: .8 + .2 * math.sin(PI * t), 0, .5); d.box(x, -1, 7.9, w + .7, 1.7, 1.4, W, GO); [pilaster(d, x + e * (w / 2 + .28), -1.5, 9.2, .34, h + .4, W, GO, GO, .2, 1) for e in (-1, 1)]; d.tri(x, -1.9, 9.6 + h, w + 1, 1.2, .9, W, GO, .1)
    for x in (-6.5, 0, 6.5): d.box(x, -.1, 0, 3.2, .3, 5.4, MA); d.box(x, -.3, 0, 2.5, .12, 4.9, W); [d.box(x + e * .6, -.38, .35 + 1.5 * j, .9, .06, 1.2, wood(0x6b4223)) for e in (-1, 1) for j in range(3)]; d.tri(x, -.35, 5.4, 3.3, .3, .8, MA, GO, .05)
    for s in (-1, 1): order(g, s * 3.2, Y0 + 3.5, 0, 7.4, .34, MA, GO, 12); g.disc(s * 3.2, Y0 + 3.5, .55)
    g.lamp(0, 20, 12.5, 260); g.lamp(0, 30, 19, 180); g.lamp(0, 42, 19, 180); g.lamp(0, 82, 18, 220)
    return {'in': [0, 18.2], 'limites': [-30, Y0, 30, Y1], 'vides': [[-30, Y0, -18, 53], [18, Y0, 30, 53], [-30, 71, -18, Y1], [18, 71, 30, Y1]], 'maille': 1.3}
def apse(c, r, h, m, panel, lip, pale, base):  # a round end, its orders and its half dome; centre at the origin, hollow towards −Y
    c.lathe([(r, 0), (r, h)], m, 20, 0, 0, 0, 0, PI); c.lathe([(r - .2, 0), (r - .2, 1.6), (r, 1.7)], base, 20, 0, 0, 0, 0, PI); c.lathe([(r - o, h - 1.6 + z) for o, z in ENTAB(1.6, .7)], m, 20, 0, 0, 0, 0, PI); c.lathe([(r - .22, h - 1), (r - .22, h - .6)], lip, 20, 0, 0, 0, 0, PI)
    c.lathe([(max(.1, (r - .1) * math.cos(t / 8 * PI / 2)), h + (r - .1) * math.sin(t / 8 * PI / 2)) for t in range(9)], panel, 20, 0, 0, 0, 0, PI); c.face([(-r, 0, 0), (r, 0, 0), (r * .7, r * .7, 0), (0, r, 0), (-r * .7, r * .7, 0)], tiles(0xe3d8c0))
    for i in range(7):
        a = PI * i / 6; rows = []
        for t in range(9): q, zz = (r - .32) * math.cos(t / 8 * PI / 2 * .98), h + (r - .32) * math.sin(t / 8 * PI / 2 * .98); rows.append([(math.cos(a) * q - math.sin(a) * k * (1 - t / 11), math.sin(a) * q + math.cos(a) * k * (1 - t / 11), zz) for k in (-.3, -.24, .24, .3)])
        c.grid(rows, lip); k = c.at(math.cos(a) * r, math.sin(a) * r, 0, a - PI / 2); pilaster(k, 0, 0, 0, .85, h - 1.6, m, lip, base, .22, 3)
        if i < 6: b = PI * (i + .5) / 6; k = c.at(math.cos(b) * r * .965, math.sin(b) * r * .965, 0, b - PI / 2); stained_pane(k, 0, h * .55, r * .22, r * .36, 'rond', 3, 0, 5, lip, .14); pierced(k, -r * .15, r * .15, 1.8, h * .5, [(0, r * .2, h * .34, 'rond', 2)], m, .12, -.1, lip, False, 4, lip, .1)

@room
def oratoire(g):
    random.seed(1904); S, D, D2, GO = plain(0xdccfb8), plain(0xc4b59c), plain(0xefe5d0), gold(0xd6a63f); W, W2 = wood(0x8a4f2c), wood(0xa9713f); RED = cloth(0xa3262a); BK = metal(0x2a2622); Y0, Y1, C, HW, top = 4, 102, 58, 13, 27.5
    def tone(i, j): return tiles(0xb9a382 if (i + j) % 2 else 0xa8906d)
    floor(g, -HW, Y0, HW, Y1, tone, 1.3); floor(g, -33, 46, -HW, 70, tone, 1.3); floor(g, HW, 46, 33, 70, tone, 1.3)
    SEC = lambda d, hw=HW: [(-hw + d, 0), (-hw + d, 10.5 - d), (-hw * .86 + d, 16.5 - d), (-hw * .56 + d * .6, 22.4 - d), (-hw * .24 + d * .2, 25.8 - d), (hw * .24 - d * .2, 25.8 - d), (hw * .56 - d * .6, 22.4 - d), (hw * .86 - d, 16.5 - d), (hw - d, 10.5 - d), (hw - d, 0)]
    def frame(c, y, w, d0, d1, m, m2, hw=HW):  # a folded concrete arch: two slanted faces meeting on an edge
        a, b = SEC(d0, hw), SEC(d1, hw)
        for (p, q), (r, s) in zip(zip(a, a[1:]), zip(b, b[1:])): c.face([(p[0], y - w, p[1]), (q[0], y - w, q[1]), (s[0], y, s[1]), (r[0], y, r[1])], m); c.face([(r[0], y, r[1]), (s[0], y, s[1]), (q[0], y + w, q[1]), (p[0], y + w, p[1])], m2)
    def vaulted(c, y0, y1, n, hw=HW, lights=True):
        d = (y1 - y0) / n; P = SEC(0, hw)
        for a, b in zip(P, P[1:]): c.face([(a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])], S)
        for i in range(n + 1): y = min(max(y0 + d * i, y0 + 1), y1 - 1); frame(c, y, 1.25, .25, 1.35, D2, D, hw); frame(c, y - 1.5 if i else y + 1.5, .5, .02, .6, D, D2, hw); frame(c, y + 1.5 if i < n else y - 1.5, .5, .02, .6, D2, D, hw)
    vaulted(g, Y0, 45, 5); vaulted(g, 71, Y1, 4)
    for y in (45, 71): P = SEC(0); [g.face([(a[0], y, a[1]), (b[0], y, b[1]), (b[0], y, top), (a[0], y, top)], S) for a, b in zip(P[1:-1], P[2:-1])]
    for s in (-1, 1): q = g.at(0, C, 0, -s * PI / 2); vaulted(q, 13, 33, 3, 12); P = SEC(0, 12); [q.face([(a[0], 13, a[1]), (b[0], 13, b[1]), (b[0], 13, top), (a[0], 13, top)], S) for a, b in zip(P[1:-1], P[2:-1])]
    rotunda(g, 0, C, 13, top, 12.8, 5.4, 15, S, D2, D, glow(0xfff3d6), 64, 32, 7, False, 8); cr = g.at(0, C, top)
    for R, z in ((9.6, 18.2), (5.4, 22.4)): cr.lathe([(R + .25, z - .1), (R, z - .25), (R - .25, z + .12)], D, 8, a0=PI / 8, a1=TAU + PI / 8)
    ST = lambda c, k, z, w, h, st=2: stained_pane(c, k, z, w, h, 'rond', st, 0, 5, D, .25, 1)
    for s in (-1, 1):
        for a, b, n in ((Y0, 45, 5), (71, Y1, 4)):
            f = g.wing(s, HW - .04); d = (b - a) / n
            for i in range(n + 1): y = min(max(a + d * i, a + 1), b - 1); g.block(s * (HW - .6), y, 1.5, 2.7)
            for i in range(n):
                y = a + d * (i + .5); k = -s * y; ST(f, k, 4.4, 2.3, 7.6); g.lamp(s * 9.6, y, 9, 150); g.lamp(s * 10.5, y, 3.5, 45); c = f.at(k, 0, 1.6); r = .85  # a station of the Cross
                if a == Y0: Q = ngon(r, 8, 0, 0, PI / 8); c.face([(x, -.16, z + .9) for x, z in Q], D2); [c.face([(p[0], -.3, p[1] + .9), (q[0], -.3, q[1] + .9), (q[0] * 1.16, 0, q[1] * 1.16 + .9), (p[0] * 1.16, 0, p[1] * 1.16 + .9)], D) for p, q in zip(Q, Q[1:] + Q[:1])]; stamp(c, SAINTS[i % 4], -.25, -.2, .22, 1.15, D2, .3, 300); stamp(c, 'priere', .27, -.2, .2, .95, D2, -.4, 300); c.beam((-.5, -.24, .5), (.45, -.24, 1.45), .1, D2)
        for i in range(5): y = Y0 + 8.2 * (i + 1) - .0; x = s * (HW - 1.42); g.face([(x, y - .55, 13.4), (x, y + .55, 13.4), (x, y + .55, 3.2), (x, y, 2.7), (x, y - .55, 3.2)], RED) if i < 4 else None; (g.face([(x - s * .02, y - .3, 12.9), (x - s * .02, y - .22, 12.9), (x - s * .02, y - .22, 3.5), (x - s * .02, y - .3, 3.5)], GO), g.beam((x, y - .7, 13.45), (x, y + .7, 13.45), .06, BK, 4)) if i < 4 else None
        for y, e in ((46, 1), (70, 0)):  # the apostles of carved wood, in the transepts
            f = g.at(0, y, 0, PI * e)
            for i in range(3): x = (s if not e else -s) * (17.2 + i * 6.6); f.box(x, -.9, 0, 1.5, 1.3, 2.1, D); f.box(x, -.9, 2.1, 1.7, 1.5, .2, D2, None, True); stamp(f, SAINTS[(i + (y > 50) * 2) % 4], x, -.9, 2.3, 4.6, W2, 0, 1700, i % 2 == 0); g.block(s * (17.2 + i * 6.6), y + (.9 if e else -.9), 1.8, 1.7); g.lamp(s * (17.2 + i * 6.6), y + (3.5 if e else -3.5), 7.5, 45)
        f = g.wing(s, 32.95); wall(g, (s * 33, 46), (s * 33, 70), 0, top, S); [ST(f, -s * C + o, 6 + (o == 0) * 1, 3.2, 12.5 - abs(o) * .9 + .5) for o in (-4.6, 0, 4.6)]; g.lamp(s * 24, C, 11, 420); altar(f, -s * C, -2.2, .4, 3.4, marble(0xd8c2a4), D2); f.box(-s * C, -2, 0, 7, 4, .2, D); f.box(-s * C, -1.9, .2, 6.2, 3.2, .2, D); g.block(s * 30.8, C, 4.2, 7.2)
        pews(g, *sorted((s * 1.8, s * 10.4)), 13.5, 44, 1.3, W); pews(g, *sorted((s * 14.5, s * 21)), 51, 56.6, 1.3, W); pews(g, *sorted((s * 14.5, s * 21)), 61, 66.6, 1.3, W); candles(g, s * 23.5, 50, 0, BK, 9); candles(g, s * 23.5, 66, 0, BK, 9)
        for i in (-1, 1): g.box(s * 13.9, C + i * 13.4, 0, 2.6, 2.6, top, D); [g.box(s * 13.9 - s * (1.3 + .12 * k), C + i * 13.4, 0, .3, 1.9 - .5 * k, top - .3 - k, D2 if k % 2 else S) for k in range(3)]; g.block(s * 13.9, C + i * 13.4, 3.1, 2.8)
    g.lamp(0, C, 30.5, 2300, (1, .95, .86), 4); g.lamp(0, C, 14, 300)
    # The sanctuary: a screen of iron and gold, the crucifix before it, a crown of light above the altar.
    for i in range(5): g.box(0, 83 + i * .8, i * .16, 21 - i * .6, 17 - 1.6 * i, .16, marble(0xb99c7c if i % 2 else 0xc9ad8c))
    g.block(0, 83.5, 21.2, 17.8); z0 = .8; f = g.at(0, 93.5, z0); g.face([(-12, 97.5, 0), (12, 97.5, 0), (12, 97.5, 25), (-12, 97.5, 25)], gold(0xc28a34)); mo = g.at(0, 97.4)
    for i in range(900): x, z, w, h = random.uniform(-11, 11), random.uniform(1, 23), random.uniform(.2, .7), random.uniform(.2, .6); mo.box(x, 0, z, w, .1, h, gold(random.choice((0xe2b04a, 0xb97c2a, 0xf0cf7a, 0x8a5a22, 0xa33a24))))
    for i in range(41): x = (i - 20) * .36; h = 15.5 * math.sqrt(max(0, 1 - (abs(x) / 8.2) ** 2.6)); f.box(x, 0, 0, .07, .1, h, BK)
    for i in range(330): x = (random.randrange(40) - 19.5) * .36; h = 15 * math.sqrt(max(0, 1 - (abs(x) / 8.2) ** 2.6)); z = random.uniform(.5, max(1, h)); f.box(x, random.choice((-.05, .05)), z, .36, .05, random.uniform(.12, .7), random.choice((GO, GO, BK, gold(0x9a6a2a))))
    C_ = [(7.9 * math.cos(-t / 20 * PI + PI), 7.6 + 8.3 * math.sin(t / 20 * PI)) for t in range(21)]; band(f, [(-7.9, 0)] + C_ + [(7.9, 0)], -1, D2, 0, .9); band(f, [(-9.1, 0)] + [(x * 1.15, 7.6 + (z - 7.6) * 1.15) for x, z in C_] + [(9.1, 0)], -.5, D, 0, .5)
    k = g.at(0, 90.4, z0); k.box(0, 0, 0, 3, 1.4, 1.2, marble(0xb99c7c)); k.box(0, .2, 1.2, .3, .2, 7.2, W); k.box(0, .2, 6.5, 3.9, .2, .32, W); stamp(k, 'christ', 0, .02, 3.1, 3.9, W2, 0, 2400); [stamp(k, 'priere', s * 1.05, 0, 1.2, 2.5, W2, -s * .5, 1300, s > 0) for s in (-1, 1)]; altar(g, 0, 84.5, z0, 5.2, marble(0xe2c8a8), D2, saints=7)
    r = g.at(0, 84.5, 13.2); r.lathe([(4.1, 0), (4.1, .55), (3.9, .55), (3.9, 0), (4.1, 0)], BK, 40); [r.lathe([(.05, -.5), (.1, -.42), (.1, .5), (.04, .6)], glow(0xfff0c8), 6, 4 * math.cos(i / 30 * TAU), 4 * math.sin(i / 30 * TAU), 0) for i in range(30)]; [r.beam((4 * math.cos(i / 6 * TAU), 4 * math.sin(i / 6 * TAU), .5), (.3 * math.cos(i / 6 * TAU), .3 * math.sin(i / 6 * TAU), 11), .03, BK, 3) for i in range(6)]
    g.lamp(0, 84.5, 12, 420); g.lamp(0, 95.6, 9, 500, (1, .78, .42), 1.5); g.lamp(0, 95.6, 17, 260, (1, .78, .42), 1.5); g.lamp(0, 79, 8, 260); wall(g, (-HW, Y1), (HW, Y1), 0, top, S)
    for s in (-1, 1): candles(g, s * 9.8, 73, 0, BK); [g.lathe([(.28, 0), (.05, .1), (.05, 1.9), (.16, 2)], GO, 8, s * (3.6 + i * .8), 84.5, z0) for i in range(3)]; [g.lathe([(.05, 2), (.05, 2.6)], plain(0xf7f1de), 6, s * (3.6 + i * .8), 84.5, z0) for i in range(3)]; [g.lathe([(.01, 2.6), (.06, 2.7), (.005, 2.84)], glow(0xffe2a0), 5, s * (3.6 + i * .8), 84.5, z0) for i in range(3)]
    # Over the doors, the great organ: bare pipes in tall fans.
    wall(g, (HW, Y0), (-HW, Y0), 0, top, S); d = g.at(0, Y0 + .05, 0, PI); d.box(0, -2.4, 7, 24, 4.8, .7, D2, D, True); profile(d, -12, 12, [(0, 7), (.15, 7.1), (.15, 8.6), (.3, 8.7), (.3, 8.9), (0, 8.95)], W, -4.8); TI, CU = metal(0xd9d6cc), gold(0xb87440)
    for x, w, h, r in ((0, 2.6, 6.4, .12), (-3.4, 3, 8.6, .17), (3.4, 3, 8.6, .17), (-7.2, 3.4, 10.4, .21), (7.2, 3.4, 10.4, .21)): d.box(x, -1.6, 7.7, w + .3, 1.8, 1.6, W); pipes(d.at(0, -2), x - w / 2, x + w / 2, 9.3, h, r, TI if abs(x) != 3.4 else CU, BK, lambda t, x=x: .72 + .28 * (t if x < 0 else 1 - t) if x else .8 + .2 * math.sin(PI * t), 0, .5)
    for i in range(23): d.lathe([(.05, 0), (.07, 1.5), (.13, 1.9)], CU, 7, -5.5 + i * .5, -3.3, 9.2) if i % 2 == 0 else None
    for s in (-1, 1): g.box(s * 5, Y0 + 4.3, 0, .9, .9, 7, D2); g.block(s * 5, Y0 + 4.3, 1, 1)
    for x in (-7.8, 0, 7.8): d.box(x, -.1, 0, 3.6, .3, 5.2, D2); d.box(x, -.3, 0, 2.9, .12, 4.7, W); [d.box(x + e * .7, -.38, .4 + 1.45 * j, 1, .06, 1.1, W2) for e in (-1, 1) for j in range(3)]
    stained_pane(d, 0, 20, 7, 4.6, 'rond', 2, -.5, 7, D, .4, 3); g.lamp(0, 9, 16, 220); g.lamp(0, 7.5, 5.5, 70)
    return {'in': [0, 10.4], 'limites': [-33, Y0, 33, Y1], 'vides': [[-33, Y0, -HW, 46], [HW, Y0, 33, 46], [-33, 70, -HW, Y1], [HW, 70, 33, Y1]], 'maille': 1.5}

# Seats all around: n steps from an oval, leaving the way in open at the near end.
# The seats themselves are set out by the game, from the same numbers.
def stands(g, data, rx, ry, run, rise, n, tones, base=0, gate=3, seg=96, aisles=12, block=None, rail=None):
    E = lambda a, k: ((rx + run * k) * math.cos(a), (ry + run * k) * math.sin(a)); C, K, Y = concrete(0xa9a79f), concrete(0x8d8b84), plain(0xd9b23a); data.setdefault('tribunes', []).append({'rx': rx, 'ry': ry, 'pas': run, 'haut': rise, 'n': n, 'base': base, 'porte': gate, 'allees': aisles, 'seg': seg, 'teintes': tones, 'bloc': block})
    for i in range(seg):
        a, b = TAU * i / seg, TAU * (i + 1) / seg; m = (a + b) / 2
        if abs(E(m, 0)[0]) < gate and math.sin(m) < 0: continue
        walk = i % (seg // aisles) == 0
        for k in range(n):
            z = base + rise * (k + 1); p, q, r, s = E(a, k), E(b, k), E(b, k + 1), E(a, k + 1); g.face([(*p, z), (*q, z), (*r, z), (*s, z)], K if walk else C); g.face([(*q, z - rise), (*p, z - rise), (*p, z), (*q, z)], C)
            if walk:
                u, v, w, x = E(a, k), E(b, k), E(b, k + .07), E(a, k + .07); g.face([(*u, z + .01), (*v, z + .01), (*w, z + .01), (*x, z + .01)], Y); u, v, w, x = E(a, k - .45), E(b, k - .45), E(b, k), E(a, k)
                if k: g.face([(*u, z - rise / 2), (*v, z - rise / 2), (*w, z - rise / 2), (*x, z - rise / 2)], K); g.face([(*u, z - rise), (*v, z - rise), (*v, z - rise / 2), (*u, z - rise / 2)], K)
        if walk and rail:
            for k in range(1, n - 1, 3): c = (*E(m, k), base + rise * (k + .6)), (*E(m, k + 2), base + rise * (k + 2.6)); up = lambda p: (p[0], p[1], p[2] + .95); g.beam(up(c[0]), up(c[1]), .05, rail, 4); g.beam(c[0], up(c[0]), .05, rail, 4); g.beam(c[1], up(c[1]), .05, rail, 4)
@room
def stade(g):
    random.seed(76); D = {}; W, C, DK = plain(0xeeece5), concrete(0xb5b2a8), concrete(0x6b6a66); BL, YE = 0x2b62b4, 0xe9b92c; n = 96; ring = lambda k, z, n=n: [((66 + k) * math.cos(TAU * i / n), (48 + k) * math.sin(TAU * i / n), z) for i in range(n)]
    for i in range(18):  # the turf, in bands
        y0, y1 = -46 + i * 92 / 18, -46 + (i + 1) * 92 / 18; f = lambda y: 64 * math.sqrt(max(0, 1 - (y / 46.01) ** 2)); g.grid([[(-f(y) + 2 * f(y) * k / 16, y, 0) for k in range(17)] for y in (y0, y1)], turf(0x3f8a3c if i % 2 else 0x4b9a45))
    line = lambda a, b, w=.06: (lambda v: (lambda n: g.face([(a[0] - n[0], a[1] - n[1], .02), (b[0] - n[0], b[1] - n[1], .02), (b[0] + n[0], b[1] + n[1], .02), (a[0] + n[0], a[1] + n[1], .02)], W))((-v.y, v.x)))((Vector(b) - Vector(a)).normalized() * w)
    box_ = lambda x0, y0, x1, y1: [line(*e) for e in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0)))]; curve = lambda x, y, r, a0, a1, n=24: [line((x + r * math.cos(a0 + (a1 - a0) * i / n), y + r * math.sin(a0 + (a1 - a0) * i / n)), (x + r * math.cos(a0 + (a1 - a0) * (i + 1) / n), y + r * math.sin(a0 + (a1 - a0) * (i + 1) / n))) for i in range(n)]
    box_(-50, -30, 50, 30); line((0, -30), (0, 30)); curve(0, 0, 9.15, 0, TAU, 48); curve(0, 0, .2, 0, TAU, 8)
    for s in (-1, 1):
        box_(s * 50, -20.15, s * 33.5, 20.15); box_(s * 50, -9.15, s * 44.5, 9.15); curve(s * 39, 0, .2, 0, TAU, 8); curve(s * 39, 0, 9.15, (PI if s > 0 else 0) - .92, (PI if s > 0 else 0) + .92); [curve(s * 50, e * 30, 1, math.atan2(-e, -s) - PI / 4, math.atan2(-e, -s) + PI / 4, 6) for e in (-1, 1)]
        q = g.at(s * 50, 0, 0, -s * PI / 2); [q.beam((x, 0, 0), (x, 0, 2.44), .13, W, 8) for x in (-3.66, 3.66)]; q.beam((-3.66, 0, 2.44), (3.66, 0, 2.44), .13, W, 8); NET = plain(0xd5d8da)
        for i in range(25): x = -3.66 + 7.32 * i / 24; q.beam((x, 0, 2.44), (x, .9, 2.44), .018, NET, 3); q.beam((x, .9, 2.44), (x, 2, 0), .018, NET, 3)
        for i in range(9): t = i / 8; q.beam((-3.66, .9 + 1.1 * t, 2.44 * (1 - t)), (3.66, .9 + 1.1 * t, 2.44 * (1 - t)), .018, NET, 3); [q.beam((e * 3.66, 0, 2.44 * (1 - t)), (e * 3.66, .9 + 1.1 * t, 2.44 * (1 - t)), .018, NET, 3) for e in (-1, 1)]
        g.block(s * 51, 0, 2.2, 7.6)
        b = g.at(s * 14, 37.5); b.box(0, .5, 0, 9, .1, 2.1, plain(0xa9c4d6)); b.box(0, 0, 2.1, 9, 1.3, .08, W, None, True); [b.box(i * .62 - 4, 0, .3, .5, .5, .1, plain(BL), None, True) for i in range(14)]; [b.box(i * .62 - 4, .3, .4, .5, .08, .6, plain(BL)) for i in range(14)]; g.block(s * 14, 37.7, 9.2, 1.6)
        for e in (-1, 1): g.beam((s * 50, e * 30, 0), (s * 50, e * 30, 1.5), .05, plain(0xe9b92c), 5); g.face([(s * 50, e * 30, 1.5), (s * 50 - .4, e * 30, 1.4), (s * 50, e * 30, 1.2)], cloth(0xd9482c))
    gap = lambda i: abs((66 * math.cos(TAU * (i + .5) / n))) < 4.4 and i > n / 2
    for i in range(n):  # the padded wall around the field
        if gap(i): continue
        j = (i + 1) % n; a, b, c, d = ring(-.3, 0)[i], ring(-.3, 0)[j], ring(0, 0)[j], ring(0, 0)[i]; up = lambda p, z: (p[0], p[1], z); g.face([a, b, up(b, 1.25), up(a, 1.25)], cloth(0x24509a if i % 8 < 6 else 0xe7e4da)); g.face([up(a, 1.25), up(b, 1.25), up(c, 1.25), up(d, 1.25)], plain(YE)); g.face([d, c, up(c, 1.25), up(d, 1.25)], C)
    stands(g, D, 66, 48, 1.1, .5, 24, [[9, BL], [24, YE]], 0, 4.4, rail=metal(0xb9bcbe), aisles=24); A = ring
    g.grid([A(26.4, 12), A(26.4, 18)], DK, True); g.grid([A(20, 18.6), A(20, 17)], W, True); g.grid([A(20, 17), A(27, 17)], DK, True); g.grid([A(19.9, 18.1), A(19.9, 17.4)], glow(0x3d78d8), True)
    for i in range(96): a = (i + .5) / 96 * TAU; g.at((66 + 26.2) * math.cos(a), (48 + 26.2) * math.sin(a), 0, a - PI / 2).box(0, 0, 13, 4.2, .2, 2.6, glass(0x24303a) if i % 4 else plain(0xffe2a8)); i % 3 == 0 and g.box((66 + 22) * math.cos(a), (48 + 22) * math.sin(a), 16.8, 1.2, .3, .12, glow(0xfff6e0), None, True)
    u = g.at(0, 0, 18); stands(u, D, 86, 68, 1.05, .68, 30, [[20, YE], [30, BL]], 0, 0, block=[4, BL], aisles=24, rail=metal(0xb9bcbe)); D['tribunes'][1]['base'] = 18
    for k in range(48): a = k / 48 * TAU; c = g.at(86 * math.cos(a), 68 * math.sin(a), 18, a - PI / 2); c.beam((-2.6, 0, 1.5), (2.6, 0, 1.5), .06, metal(0xb9bcbe), 4); c.beam((-2.6, 0, .9), (2.6, 0, .9), .05, metal(0xb9bcbe), 4)
    g.grid([A(51.5, 38.4), A(51.5, 47)], DK, True); N = 34; RI, RO_ = 11, 52
    g.grid([A(RO_, 46.4), A(40, 50.5), A(26, 53), A(RI + 3, 53.6)], concrete(0x55534f), True)  # the dark underside, and the 34 arms that carry the ring
    for i in range(N):
        a = (i + .5) / N * TAU; rows = []
        for k, z, w, h in ((RO_, 43, 2.2, 3.6), (40, 48, 1.9, 2.9), (26, 51, 1.6, 2.3), (RI, 52.4, 1.3, 1.6)): p = Vector(((66 + k) * math.cos(a), (48 + k) * math.sin(a), 0)); t = Vector((-math.sin(a), math.cos(a), 0)); rows.append([tuple(p + t * e * w / 2 + Vector((0, 0, z + f * h))) for e, f in ((-1, 1), (-.7, 0), (.7, 0), (1, 1))])
        g.grid(rows, C, True)
        for k, z in ((34, 48.5), (20, 51)): p = ((66 + k) * math.cos(a + .09), (48 + k) * math.sin(a + .09)); g.beam((*p, z + 2.4), (*p, z + .4), .1, DK, 4); g.at(*p, z, a + .09).box(0, 0, -.5, 1.5, 1, 1.1, plain(0x2b2b2d), None, True); g.at(*p, z, a + .09).box(0, 0, -.56, 1.2, .8, .06, glow(0xfffaf0), None, True)
    g.grid([A(RI, 50.6), A(RI, 54.4)], C, True); g.grid([A(RI + 3.4, 50.6), A(RI, 50.6)], C, True); g.grid([A(RI - .1, 51.4), A(RI - .1, 50.9)], W, True)
    for i in range(136): a = (i + .5) / 136 * TAU; g.at((66 + RI - .3) * math.cos(a), (48 + RI - .3) * math.sin(a), 50.7, a - PI / 2).box(0, 0, 0, 1.5, .5, .5, glow(0xffffff), None, True)
    M_ = 20; V = [[((66 + RI) * k * math.cos(TAU * (i + o) / M_), (48 + RI) * k * math.sin(TAU * (i + o) / M_), z) for i in range(M_)] for k, o, z in ((1, 0, 54), (.74, .5, 57.5), (.46, 0, 60.5), (.2, .5, 62.5))]; T = [cloth(c) for c in (0x8fa3b8, 0x9db0c3, 0x8397ad)]  # the blue cloth, pulled up by its cables
    for r, (p, q) in enumerate(zip(V, V[1:])):
        for i in range(M_): j = (i + 1) % M_; (a, b) = ((p[i], p[j], q[i]), (p[j], q[j], q[i])) if r % 2 == 0 else ((p[i], p[j], q[j]), (p[i], q[j], q[i])); g.face(list(a), T[i % 3]); g.face(list(b), T[(i + r + 1) % 3]); [g.beam(e, f, .12, plain(0xdfe5ea), 3) for e, f in ((a[0], a[2]), (a[1], a[2]), (q[i], q[j]))]
    g.face(V[-1], T[0]); [g.lathe([(.9, -.5), (.2, 0), (.02, 1)], metal(0x6a6f74), 8, *p) for r in V[1:] for p in r[::2]]
    for s in (-1, 1):  # the scoreboards; their pictures come from the game
        g.box(s * 84, 0, 29.6, 1.2, 33, 11, plain(0x17191d), None, True); [g.beam((s * 84, y, 40.6), (s * 88, y, 51), .3, DK, 4) for y in (-14, -5, 5, 14)]
    for s in (-1, 1): g.face([(s * 4.4, -47, 0), (s * 4.4, -74.2, 0), (s * 4.4, -74.2, 13), (s * 4.4, -47, 1)], C); [g.beam((s * 4.25, -50 - i * 4, 0), (s * 4.25, -50 - i * 4, 1.6 + i * 1.6), .3, DK, 4) for i in range(7)]; g.beam((s * 4.1, -48, 1.05), (s * 4.1, -74, 1.05), .07, plain(YE), 4)
    floor(g, -4.4, -93, 4.4, -45, lambda i, j: concrete(0x77756f if (i + j) % 2 else 0x716f69), 2.2); wall(g, (4.4, -74.2), (-4.4, -74.2), 0, 18, C); d = g.at(0, -74.1, 0, PI); d.win(0, 0, 4, 3.6, plain(0x24509a), W); [d.box(x, -.1, 1, .5, .06, .1, metal(0xd0d3d5)) for x in (-.5, .5)]; g.lamp(0, -66, 9, 500); g.lamp(0, -56, 6, 300)
    for i in range(12): a = i / 12 * TAU; g.lamp(62 * math.cos(a), 45 * math.sin(a), 47, 15000, (1, .98, .94), 4)
    return {'in': [0, -71], 'gradins': {'rx': 66, 'ry': 48, 'pas': 1.1, 'haut': .5, 'n': 24, 'porte': 4, 'fond': -73.4}, 'maille': 4.5, 'ecrans': [[83.3, 0, 35, 31, 9.6, -90], [-83.3, 0, 35, 31, 9.6, 90]], **D}
@room
def centrebell(g):
    random.seed(24); D = {}; R, N, W, C, DK = plain(0xb3202c), plain(0x1d2f6b), plain(0xf3f5f7), concrete(0x8f8d88), concrete(0x3d3e42); ICE = ice(0xeef5f9); rx, ry = 30, 13; RED, GL = 0xb01e2a, glass(0xa9c0cc)  # the rink: a rectangle with round corners
    def rink(o, z, r=8.5): return [(sx * (rx - r) + (r + o) * math.cos(t), sy * (ry - r) + (r + o) * math.sin(t), z) for sx, sy, t0 in ((1, 1, 0), (-1, 1, PI / 2), (-1, -1, PI), (1, -1, PI * 1.5)) for t in [t0 + PI / 2 * k / 9 for k in range(10)]]
    P = rink(0, 0); g.grid([P, [(x * .5, y * .5, z) for x, y, z in P], [(x * .02, y * .02, z) for x, y, z in P]], ICE, True); flat = lambda pts, c: g.face([(x, y, .012) for x, y in pts], c); NI, RI_ = ice(0x2347a8), ice(0xc8242e)
    for x, w, c in ((0, .3, RI_), (-8, .3, NI), (8, .3, NI), (-26, .07, RI_), (26, .07, RI_)): h = ry - .05 if abs(x) < 22 else ry - 1.1; flat([(x - w / 2, -h), (x + w / 2, -h), (x + w / 2, h), (x - w / 2, h)], c)
    for i in range(12): flat([(-.05, -12.6 + i * 2.1), (.05, -12.6 + i * 2.1), (.05, -11.8 + i * 2.1), (-.05, -11.8 + i * 2.1)], W)
    for x, y, c in ((0, 0, NI), (-19, -6.7, RI_), (-19, 6.7, RI_), (19, -6.7, RI_), (19, 6.7, RI_)):
        g.at(x, y, .014).grid([[(r * math.cos(i / 48 * TAU), r * math.sin(i / 48 * TAU), 0) for i in range(48)] for r in (4.5, 4.42)], c, True); g.at(x, y, .014).face([(.3 * math.cos(i / 14 * TAU), .3 * math.sin(i / 14 * TAU), 0) for i in range(14)], c)
        if x: [flat([(x + sx * .6, y + sy * .35), (x + sx * 1.8, y + sy * .35), (x + sx * 1.8, y + sy * .41), (x + sx * .6, y + sy * .41)], c) for sx in (-1, 1) for sy in (-1, 1)]; [flat([(x + sx * .6, y + sy * .35), (x + sx * .66, y + sy * .35), (x + sx * .66, y + sy * 1.3), (x + sx * .6, y + sy * 1.3)], c) for sx in (-1, 1) for sy in (-1, 1)]; [flat([(x + sx * .9, y + sy * 4.5), (x + sx * .96, y + sy * 4.5), (x + sx * .96, y + sy * 5.1), (x + sx * .9, y + sy * 5.1)], c) for sx in (-1, 1) for sy in (-1, 1)]
    for sx, sy in ((-1, -1), (-1, 1), (1, -1), (1, 1)): flat([(sx * 5.5 + .28 * math.cos(i / 12 * TAU), sy * 6.7 + .28 * math.sin(i / 12 * TAU)) for i in range(12)], RI_)
    for s in (-1, 1):
        flat([(s * 26, -1.2)] + [(s * 26 - s * 1.8 * math.cos(t), 1.8 * math.sin(t)) for t in np.linspace(-.73, .73, 12)] + [(s * 26, 1.2)], ice(0x7fb3e0)); NET = plain(0xe4e7ea)
        for y in (-.92, .92): g.beam((s * 26, y, 0), (s * 26, y, 1.22), .07, R, 8)
        g.beam((s * 26, -.92, 1.22), (s * 26, .92, 1.22), .07, R, 8); [g.beam((s * 26.5, -.9 + 1.8 * i / 14, 1.2), (s * 27.05, -.9 + 1.8 * i / 14, 0), .014, NET, 3) for i in range(15)]; [g.beam((s * (26.5 + .55 * t), -.9, 1.2 * (1 - t)), (s * (26.5 + .55 * t), .9, 1.2 * (1 - t)), .014, NET, 3) for t in np.linspace(0, 1, 9)]; [g.beam((s * 26, e * .92, z), (s * (26.5 + .55 * (1 - z / 1.2)), e * .9, z), .014, NET, 3) for e in (-1, 1) for z in np.linspace(0, 1.2, 8)]; g.beam((s * 27.05, -.92, .05), (s * 27.05, .92, .05), .06, W, 5); g.block(s * 26.5, 0, 1.2, 2)
    A, k = rink(0, 0), len(P); out = lambda p, o, z: (lambda q: (q[0], q[1], z))(rink(o, 0)[p]); AD = (0xf1eee6, 0xf1eee6, 0x1d2f6b, 0xf1eee6, 0xf1eee6, 0xb3202c, 0xf1eee6)
    def board(p, q, o0, o1, tone):  # boards, their red cap and blue foot, and the glass on top
        (a, b), (c, d) = (p, q), (o0, o1); g.face([(*a, .2), (*b, .2), (*b, 1.02), (*a, 1.02)], plain(tone)); g.face([(*a, 0), (*b, 0), (*b, .2), (*a, .2)], plain(0xe8c42e)); g.face([(*c, 0), (*d, 0), (*d, 1.02), (*c, 1.02)], W); g.face([(*a, 1.02), (*b, 1.02), (*b, 1.12), (*a, 1.12)], R); g.face([(*a, 1.12), (*b, 1.12), (*d, 1.12), (*c, 1.12)], R)
        m = lambda t: (a[0] + (c[0] - a[0]) * .5 + (b[0] - a[0]) * t, a[1] + (c[1] - a[1]) * .5 + (b[1] - a[1]) * t); g.beam((*m(0), 1.12), (*m(0), 2.9), .05, metal(0xc8ced2), 4); g.beam((*m(0), 2.9), (*m(1), 2.9), .025, metal(0xdfe6ea), 3)
    for i in range(k):
        j = (i + 1) % k; p, q, c, d = A[i][:2], A[j][:2], rink(.16, 0)[i][:2], rink(.16, 0)[j][:2]; L = math.hypot(q[0] - p[0], q[1] - p[1]); n_ = max(1, round(L / 2.4))
        for t in range(n_):
            f = lambda a, b, u: (a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u); a, b = f(p, q, t / n_), f(p, q, (t + 1) / n_)
            if (a[0] + b[0]) / 2 > -2.1 and (a[0] + b[0]) / 2 < 2.1 and a[1] < -12.9 and b[1] < -12.9: continue
            board(a, b, f(c, d, t / n_), f(c, d, (t + 1) / n_), AD[(i * 3 + t) % 7])
    floor_ = [(36 * math.cos(math.atan2(y / ry, x / rx)), 19 * math.sin(math.atan2(y / ry, x / rx)), 0) for x, y, _ in P]; g.grid([rink(.16, 0), floor_], concrete(0x55575c), True)
    for s in (-1, 1):  # the benches of the players, across from the penalty box
        b = g.at(s * 9, 14.6); b.box(0, 0, 0, 11, 2, .16, concrete(0x6b6d72)); b.box(0, .5, .16, 10.4, .4, .46, wood(0x8a5a34)); b.box(0, 1.1, .16, 11, .12, 1.5, R if s < 0 else N); [b.lathe([(.05, 0), (.05, .24)], plain(random.choice((0xd8f0e0, 0xf0d8c0))), 6, -4.6 + i * .7, .05, .62) for i in range(13)]; g.block(s * 9, 14.9, 11.2, 2.6)
    stands(g, D, 36, 19, .95, .48, 22, [[22, RED]], 0, 3, aisles=24, rail=metal(0x9a9da1), block=None); u = g.at(0, 0, 14); stands(u, D, 50, 33, .85, .62, 15, [[15, RED]], 0, 0, aisles=24, rail=metal(0x9a9da1)); D['tribunes'][1]['base'] = 14; n = 96; ring = lambda o, z: [((36 + o) * math.cos(TAU * i / n), (19 + o) * math.sin(TAU * i / n), z) for i in range(n)]
    g.grid([ring(20.9, 10.5), ring(20.9, 14)], DK, True); g.grid([ring(14, 14.7), ring(14, 12.4)], DK, True); g.grid([ring(14, 12.4), ring(21, 12.4)], DK, True)
    for i in range(96):  # the boxes behind their glass, each with its lamp
        a = (i + .5) / 96 * TAU; c = g.at((36 + 20.7) * math.cos(a), (19 + 20.7) * math.sin(a), 10.6, a - PI / 2); w = 3.1 if abs(math.cos(a)) > .7 else 3.4; c.face([(-w / 2, 0, .5), (w / 2, 0, .5), (w / 2, 0, 1.8), (-w / 2, 0, 1.8)], glow(random.choice((0xffdca0, 0xffe6bc, 0x8a6a40, 0xd9b27a)))); c.box(-w / 2, -.1, 0, .14, .3, 1.9, DK); c.box(0, -.12, .3, w, .3, .16, metal(0x9a9da1)); [c.lathe([(.16, .46), (.14, .9), (.1, 1), (.12, 1.2), (.02, 1.32)], plain(random.choice((0x2a1a18, 0x5a1a20, 0x1d2f6b))), 6, e, -.05, 0) for e in (-.8, .5) if random.random() < .6]
    for o in (25, 32): pass
    ROOF = plain(0x1d1e22); g.grid([ring(27, 23), ring(27, 30), ring(0, 32), [(.3 * x, .3 * y, 32.5) for x, y, _ in ring(0, 0)]], ROOF, True); g.face([(.3 * x, .3 * y, 32.5) for x, y, _ in ring(0, 0)], ROOF); ME = metal(0x54585e)
    for y in np.arange(-36, 37, 6):  # trusses of the roof, catwalks, lights
        w = 58 * math.sqrt(max(0, 1 - (y / 44) ** 2)); m = max(4, round(w / 2.6)); [g.beam((-w, y, z), (w, y, z), .2, ME, 4) for z in (26.6, 29)]; [g.beam((-w + 2 * w * i / m, y, 26.6 if i % 2 else 29), (-w + 2 * w * (i + 1) / m, y, 29 if i % 2 else 26.6), .12, ME, 3) for i in range(m)]
    for x in (-34, -12, 12, 34): g.box(x, 0, 26.2, 1.4, 60, .12, ME, None, True); [g.beam((x + e, -30, 27.2), (x + e, 30, 27.2), .05, ME, 3) for e in (-.7, .7)]
    for x in range(-30, 31, 6):
        for y in (-15, -7, 7, 15): g.box(x, y, 25.5, 1, .8, .5, plain(0x111214), None, True); g.box(x, y, 25.42, .84, .64, .07, glow(0xffffff), None, True)
    c = g.at(0, 0, 10.6)  # the scoreboard hangs over centre ice; its screens are drawn by the game
    c.box(0, 0, 0, 9.4, 6.4, 5.4, plain(0x0e0f12), None, True); c.box(0, 0, -.5, 7.6, 4.8, .5, plain(0x17191d), None, True); c.box(0, 0, 5.4, 10, 7, .7, plain(0x17191d), None, True); [c.beam((x, y, 6), (x * 1.3, y * 1.3, 16), .1, ME, 4) for x in (-4, 0, 4) for y in (-2.6, 2.6)]
    for i in range(4): b = c.at(0, 0, 0, i * PI / 2); w, d = (9.4, 3.2) if i % 2 == 0 else (6.4, 4.7); b.box(0, -d - .04, 5.55, w * 1.02, .08, .4, glow(0x3d6fe0), None, True); b.box(0, -d - .04, .05, w, .08, .12, R)
    for i in range(24):  # championship banners, and the retired numbers between them
        x = (i % 12 - 5.5) * 4.4; y = -19 if i < 12 else 19; g.face([(x - 1.2, y, 25.6), (x + 1.2, y, 25.6), (x + 1.2, y, 21.9), (x, y, 21.3), (x - 1.2, y, 21.9)], cloth(0xf2efe6)); g.beam((x - 1.3, y, 25.6), (x + 1.3, y, 25.6), .07, ME, 4); [g.box(x, y, z, 2.38, .05, h, cloth(t)) for z, h, t in ((24.9, .28, 0xb01e2a), (24.5, .28, 0x1d2f6b), (22.2, .2, 0xb01e2a))]
    for s in (-1, 1): g.face([(s * 3, -18.6, 0), (s * 3, -38, 0), (s * 3, -38, 10.6), (s * 3, -18.6, 1)], C); g.beam((s * 2.8, -19, 1.05), (s * 2.8, -37.8, 1.05), .07, R, 4)
    floor(g, -3, -42, 3, -12.9, lambda i, j: cloth(0x33353b), 1.5); wall(g, (3, -38), (-3, -38), 0, 14, C); d = g.at(0, -37.9, 0, PI); d.win(0, 0, 3, 3, plain(0x1d2f6b), W); [d.box(e, -.1, 1, .4, .06, .1, metal(0xd0d3d5)) for e in (-.4, .4)]; g.lamp(0, -32, 7, 260); g.lamp(0, -24, 4.5, 120)
    for x in (-24, -8, 8, 24):
        for y in (-8, 8): g.lamp(x, y, 25, 3600, (1, 1, 1), 2)
    return {'in': [0, -35.4], 'patinoire': [rx, ry, 8.5], 'gradins': {'rx': 36, 'ry': 19, 'pas': .95, 'haut': .48, 'n': 22, 'porte': 2.6, 'fond': -37.2}, 'maille': 2.6, 'ecrans': [[0, -3.3, 13.5, 9, 4.3, 0], [0, 3.3, 13.5, 9, 4.3, 180], [4.8, 0, 13.5, 6, 4.3, 90], [-4.8, 0, 13.5, 6, 4.3, -90]], **D}

def refine(o, size):  # enough corners for the light to change along a wall
    b = bmesh.new(); b.from_mesh(o.data)
    for _ in range(7):
        long = [e for e in b.edges if e.calc_length() > size]
        if not long or len(b.verts) > 420000: break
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
        bpy.ops.object.bake(type='DIFFUSE', target='VERTEX_COLORS'); a = np.empty(len(me.vertices) * 4, np.float32); me.color_attributes['ao'].data.foreach_get('color', a); a = a.reshape(-1, 4); v = np.maximum(v, a[:, :3])
    me.flip_normals(); tint = v.copy(); v = v.mean(1); ref = np.median(v[v > 1e-4]) if (v > 1e-4).any() else 1; print('  lumière médiane %.4f' % ref)
    tint = (tint + ref * .12) / (tint.max(1, keepdims=True) + ref * .12); v = 1 - np.exp(-gain * v / ref); v = .1 + .9 * v
    # A few rounds of smoothing between neighbours take the grain out.
    e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); n = np.zeros(len(v)); np.add.at(n, e[:, 0], 1); np.add.at(n, e[:, 1], 1)
    for _ in range(2): t = np.zeros(len(v)); np.add.at(t, e[:, 0], v[e[:, 1]]); np.add.at(t, e[:, 1], v[e[:, 0]]); v = .5 * v + .5 * t / np.maximum(n, 1)
    bright = [i for i, m in enumerate(me.materials) if m['group'] == 'glow']
    for p in me.polygons:
        if p.material_index in bright: v[list(p.vertices)] = 1; tint[list(p.vertices)] = 1
    a[:, :3] = v[:, None]; a[:, 3] = 1; me.color_attributes['ao'].data.foreach_set('color', a.reshape(-1)); me['low'] = 0; remove(*L)
    t = np.ones((len(v), 4), np.float32); t[:, :3] = tint; me.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', t.reshape(-1))
def look(o, name, eye, to):
    s = bpy.context.scene
    for m in o.data.materials:
        t = m.node_tree; t.nodes.clear(); out = t.nodes.new('ShaderNodeOutputMaterial'); e = t.nodes.new('ShaderNodeEmission'); a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'ao'; x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; x.inputs[6].default_value = (*m['rgb'], 1); t.links.new(a.outputs[0], x.inputs[7]); t.links.new(x.outputs[2], e.inputs[0]); t.links.new(e.outputs[0], out.inputs[0])
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(c); c.data.lens = 20; c.location = eye; c.rotation_euler = (Vector(to) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); s.camera = c; s.cycles.samples = 16; s.view_settings.view_transform = 'Standard'; s.render.resolution_x, s.render.resolution_y = 760, 480; s.render.filepath = os.path.join(CACHE, 's-%s.png' % name); bpy.ops.render.render(write_still=True)
if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; trial = 'essai' in args
    for name in [a for a in args if a != 'essai'] or list(ROOMS):
        reset(); import atelier; atelier._mats.clear(); g = Hall(); data = ROOMS[name](g); o = g.done(name); size = data.pop('maille', 1.8); print('  faces', len(o.data.polygons)); refine(o, size); print('  sommets', len(o.data.vertices)); light(o, g.lamps, 96, 1.1); data.update(g.stop)
        crate = Crate(); crate.add('salle', o, angle=42); k = len(PANES) and crate.add('vitraux', panes(), uv=True); os.makedirs(os.path.join(OUT, 'monuments'), exist_ok=True); crate.save('monuments/salle-%s.bin' % name)
        os.makedirs(CACHE, exist_ok=True); json.dump(data, open(os.path.join(CACHE, 'salle-%s.json' % name), 'w'))
        if trial: x, y = data['in']; look(o, name, (x + .5, y + 1, 2.2), (0, y + 40, 5.5))
