# What the great landmarks are adorned with, outside and in: carved figures,
# columns with their capitals, pierced walls, coffers, tracery, organs.
# Everything is laid in a Mass (see masse.py): X right, Z up, the front towards −Y.
from masse import *
wood, marble, tiles, painted, sky_, cloth, ice, turf = map(M, ('bois', 'marbre', 'sol', 'peint', 'voute', 'etoffe', 'glace', 'gazon'))

# ——— Figures, modelled once out of soft volumes, then set down wherever needed
_figures = {}
def figure(kind, tris):
    if (kind, tris) in _figures: return _figures[kind, tris]
    wide = {'ange': .8, 'christ': .95, 'bras': .62}.get(kind, .5); c = Clay((-wide, -.5, -.02), (wide, .5, 2.12 if kind in ('bras', 'ange') else 1.96), .021)
    fold = np.arctan2(c.Y, c.X)
    if kind == 'christ':
        c.add(c.cone((0, 0, 1.12), (0, 0, 1.4), .115, .15, .7)); c.add(c.cone((0, 0, .95), (0, 0, 1.12), .13, .11, .75))
        for s in (-1, 1):
            c.add(c.cone((s * .15, 0, 1.45), (s * .48, .02, 1.53), .055, .042)); c.add(c.cone((s * .48, .02, 1.53), (s * .85, .03, 1.63), .04, .03))
            c.add(c.cone((s * .07, 0, .98), (s * .06, -.09, .55), .075, .055)); c.add(c.cone((s * .06, -.09, .55), (s * .02, -.02, .14), .05, .035))
        c.add(c.cone((0, 0, .8), (0, 0, 1.02), .16, .14, .8) + .012 * np.sin(fold * 9 + c.Z * 20)); head = (.05, -.07, 1.6)
    elif kind == 'assis':  # seated, a book on the knees
        c.add(c.slab((0, .12, .28), (.3, .24, .28), .03)); c.add(c.cone((0, .1, .55), (0, .06, 1.12), .2, .17, .75) + .012 * np.sin(fold * 9))
        for s in (-1, 1): c.add(c.cone((s * .12, .05, .62), (s * .14, -.3, .6), .11, .09)); c.add(c.cone((s * .14, -.3, .58), (s * .13, -.26, .05), .1, .13)); c.add(c.cone((s * .22, .05, 1.14), (s * .28, -.12, .86), .075, .06)); c.add(c.cone((s * .28, -.12, .86), (s * .08, -.28, .84), .055, .045))
        c.add(c.slab((0, -.3, .84), (.16, .1, .025), .01), .01); head = (0, 0, 1.38)
    else:
        robe = c.cone((0, 0, .1), (0, .01, 1.3), .27, .15, .78); c.add(robe + .02 * np.sin(fold * 10 + 1.2 * np.sin(c.Z * 4)) * np.clip(1.35 - c.Z, 0, 1))
        c.add(c.cone((-.16, 0, 1.38), (.16, 0, 1.38), .1, .1, .85), .06)
        mantle = c.cone((-.16, -.05, 1.3), (.16, -.06, .5), .1, .17, .7); c.add(mantle + .012 * np.sin(c.X * 40 + c.Z * 26), .03)
        arm = lambda s, e, h: (c.add(c.cone((s * .22, 0, 1.36), e, .085, .075), .04), c.add(c.cone(e, h, .07, .042), .03), c.add(c.ball(h, .045), .02))
        if kind in ('priere', 'ange'): [arm(s, (s * .29, -.06, 1.08), (s * .03, -.25, 1.24)) for s in (-1, 1)]
        elif kind == 'bras': arm(1, (.36, -.05, 1.52), (.42, -.12, 1.84)); arm(-1, (-.3, -.06, 1.08), (-.12, -.25, 1.12))
        elif kind == 'baton': arm(1, (.31, -.08, 1.1), (.34, -.26, 1.2)); arm(-1, (-.3, -.05, 1.08), (-.1, -.22, 1.02)); c.add(c.cone((.35, -.27, .02), (.35, -.27, 1.9), .022, .022), .01)
        else: arm(1, (.3, -.06, 1.08), (.06, -.26, 1.1)); arm(-1, (-.3, -.05, 1.05), (-.06, -.24, .98)); c.add(c.slab((0, -.3, 1.08), (.1, .03, .13), .01), .01)
        if kind == 'ange':
            for s in (-1, 1):
                for a, b, r in (((.1, .14, 1.35), (.42, .24, 1.85), .09), ((.42, .24, 1.85), (.6, .28, 1.2), .1), ((.34, .22, 1.6), (.48, .27, .85), .1), ((.2, .2, 1.45), (.34, .25, .8), .08)): c.add(c.cone((a[0] * s, *a[1:]), (b[0] * s, *b[1:]), r, r * .55, .35), .03)
        head = (0, -.03, 1.6)
    x, y, z = head; c.add(c.cone((x * .6, 0, z - .2), (x, y + .02, z - .06), .055, .05), .03); c.add(c.ball((x, y, z), (.082, .1, .12)), .02); c.add(c.ball((x, y + .035, z + .02), (.1, .1, .125)) + .006 * np.sin(c.Z * 90), .015); c.add(c.ball((x, y - .1, z - .01), (.018, .03, .03)), .015)
    if kind in ('livre', 'baton', 'christ', 'assis'): c.add(c.ball((x, y - .06, z - .11), (.06, .055, .085)), .02)
    if kind not in ('christ', 'assis'): c.add(c.slab((0, 0, .03), (.27, .23, .04), .01), .01)
    o = c.solid(mat('body'), tris); me = o.data; r = _figures[kind, tris] = ([tuple(v.co) for v in me.vertices], [tuple(p.vertices) for p in me.polygons]); remove(o); return r
def stamp(g, kind, x, y, z, h, m, yaw=0, tris=700, mirror=False):  # h: height of a standing figure
    V, F = figure(kind, tris); c = g.at(x, y, z, yaw, h / 1.8); n = c.put([(-a, b, d) for a, b, d in V] if mirror else V); k = c.slot(m)
    for f in F: c.f.append(tuple(n + i for i in (f[::-1] if mirror else f))); c.mi.append(k)
SAINTS = ('livre', 'baton', 'bras', 'priere')

# ——— Columns
def leaves(g, x, y, z, r, h, n, m, a0=0, a1=TAU, lean=.5):  # one ring of acanthus
    for i in range(n):
        a = a0 + (a1 - a0) * (i + .5) / n; w = (a1 - a0) / n * .42; P = [(r * 1.02, 0, 1), (r * 1.06, h * .55, 1), (r * (1.14 + lean * .2), h * .9, .8), (r * (1.24 + lean * .4), h, .5), (r * (1.3 + lean * .4), h * .86, .2)]
        g.grid([[(x + q * math.cos(a + s * w * k), y + q * math.sin(a + s * w * k), z + b) for s, q in ((-1, p), (0, p * 1.04), (1, p))] for p, b, k in P], m)
def capital(g, x, y, z, r, h, m, lip=None, a0=0, a1=TAU):  # Corinthian, for a shaft of radius r
    g.lathe([(r, 0), (r * 1.08, h * .03), (r * 1.08, h * .07), (r * .98, h * .1), (r * 1.02, h * .6), (r * 1.3, h * .86)], m, 14, x, y, z, a0, a1); part = (a1 - a0) / TAU
    leaves(g, x, y, z + h * .08, r, h * .38, max(3, round(8 * part)), m, a0, a1); leaves(g, x, y, z + h * .28, r * 1.02, h * .44, max(3, round(8 * part)), lip or m, a0 + .39, a1 + .39 if part == 1 else a1 - .39)
    for i in range(4):
        a = PI / 4 + i * PI / 2
        if part < 1 and not a0 - .1 <= a - (TAU if a > a1 + .1 else 0) <= a1 + .1: continue
        for t in range(1): c = g.at(x + math.cos(a) * r * 1.42, y + math.sin(a) * r * 1.42, z + h * .76, a + PI / 2); c.tilt(PI / 2).lathe([(.01, -r * .12), (r * .22, -r * .12), (r * .22, r * .12), (.01, r * .12)], lip or m, 8)
    g.box(x, y, z + h * .87, r * 2.9, r * 2.9, h * .13, m, under=True)
def order(g, x, y, z, h, r, m, lip=None, flutes=18, base=None, a0=0, a1=TAU):  # a whole column: base, fluted shaft, capital
    b = base or m; cap = r * 2.3; g.box(x, y, z, r * 2.8, r * 2.8, r * .45, b); g.lathe([(r * 1.36, 0), (r * 1.42, r * .14), (r * 1.34, r * .3), (r * 1.16, r * .36), (r * 1.14, r * .5), (r * 1.26, r * .6), (r * 1.22, r * .74), (r, r * .82)], b, 18, x, y, z + r * .45, a0, a1)
    z0, z1 = z + r * 1.27, z + h - cap; whole = a1 - a0 > 6.2; n = round(flutes * 3 * (a1 - a0) / TAU); R = lambda i: .93 if i % 3 == 1 else 1
    g.grid([[(x + r * k * R(i) * math.cos(a0 + (a1 - a0) * i / n), y + r * k * R(i) * math.sin(a0 + (a1 - a0) * i / n), q) for i in range(n if whole else n + 1)] for q, k in ((z0, 1), (z0 + (z1 - z0) * .33, 1), (z0 + (z1 - z0) * .7, .94), (z1, .86))], m, whole)
    capital(g, x, y, z1, r * .87, cap, m, lip, a0, a1)
def pilaster(g, x, y, z, w, h, m, lip=None, base=None, d=.28, flutes=5):  # flat and fluted, standing out from y
    b = base or m; c = g.at(x, y, z); cap = w * 1.15; c.box(0, -d / 2, 0, w * 1.25, d * 1.5, w * .22, b); c.box(0, -d / 2, w * .22, w * 1.12, d * 1.25, w * .14, b)
    z0, z1 = w * .36, h - cap; W = w / (flutes * 2 + 1); c.face([(-w / 2, 0, z0), (-w / 2, -d, z0), (-w / 2, -d, z1), (-w / 2, 0, z1)], m); c.face([(w / 2, -d, z0), (w / 2, 0, z0), (w / 2, 0, z1), (w / 2, -d, z1)], m)
    for i in range(flutes * 2 + 1):
        a, b_ = -w / 2 + W * i, -w / 2 + W * (i + 1)
        if i % 2 == 0: c.face([(a, -d, z0), (b_, -d, z0), (b_, -d, z1), (a, -d, z1)], m)
        else: q = (a + b_) / 2; c.face([(a, -d, z0), (q, -d + W * .6, z0), (q, -d + W * .6, z1), (a, -d, z1)], m); c.face([(q, -d + W * .6, z0), (b_, -d, z0), (b_, -d, z1), (q, -d + W * .6, z1)], m)
    k = c.at(0, 0, z1); k.box(0, -d / 2, 0, w * 1.06, d * 1.2, cap * .07, lip or m, under=True); k.box(0, -d / 2, cap * .07, w * .96, d, cap * .8, m)
    for row, (zz, n, hh) in enumerate(((.07, 4, .4), (.3, 3, .44))):
        for i in range(n):
            q = -w / 2 + w * (i + .5) / n; e = w / n * .44; k.grid([[(q - e * t, -d - o, cap * zz + cap * hh * v), (q, -d - o - .02, cap * zz + cap * hh * v), (q + e * t, -d - o, cap * zz + cap * hh * v)] for v, o, t in ((0, .01, 1), (.6, .04, 1), (.95, .12, .75), (1, .2, .4), (.86, .23, .15))], lip or m)
    for s in (-1, 1): k.at(s * w * .5, -d - .08, cap * .77).tilt(PI / 2).lathe([(.01, -.06), (w * .13, -.06), (w * .13, .06), (.01, .06)], lip or m, 8)
    k.box(0, -d / 2 - .05, cap * .87, w * 1.24, d * 1.6, cap * .13, m, under=True)

# ——— Walls with real openings, mouldings, balustrades
def pierced(g, x0, x1, z0, z1, ops, m, depth=0, y=0, soffit=None, back=True, n=6, trim=None, rim=.2):  # ops: (x, width, height, head, sill)
    for side in ((0, depth) if depth and back else (0,)):
        at = x0
        for x, w, h, arch, zs in sorted(ops):
            C = [(x + a, zs + b) for a, b in (lambda s: s[1:] + s[:1])(shape(w, h, arch, n))]
            if x - w / 2 > at + 1e-4: g.face([(at, y + side, z0), (x - w / 2, y + side, z0), (x - w / 2, y + side, z1), (at, y + side, z1)], m)
            if zs > z0 + 1e-4: g.face([(x - w / 2, y + side, z0), (x + w / 2, y + side, z0), (x + w / 2, y + side, zs), (x - w / 2, y + side, zs)], m)
            for p, q in zip(C, C[1:]):
                if p[0] - q[0] > 1e-4: g.face([(q[0], y + side, q[1]), (p[0], y + side, p[1]), (p[0], y + side, z1), (q[0], y + side, z1)], m)
                if depth and not side: g.face([(*p[:1], y, p[1]), (q[0], y, q[1]), (q[0], y + depth, q[1]), (p[0], y + depth, p[1])], soffit or m)
            if trim and not side: band(g, C, rim, trim, y)
            at = x + w / 2
        if x1 > at + 1e-4: g.face([(at, y + side, z0), (x1, y + side, z0), (x1, y + side, z1), (at, y + side, z1)], m)
def band(g, C, rim, m, y=0, out=.1):  # a moulding along a curve (x, z), on its left-hand side
    O = []
    for i, p in enumerate(C):
        a, b = Vector(C[max(0, i - 1)]), Vector(C[min(len(C) - 1, i + 1)]); d = (b - a).normalized(); O.append((p[0] + d.y * rim, p[1] - d.x * rim))
    for p, q, r, s in zip(C, C[1:], O, O[1:]):
        g.face([(p[0], y - out, p[1]), (r[0], y - out, r[1]), (s[0], y - out, s[1]), (q[0], y - out, q[1])], m); g.face([(r[0], y - out, r[1]), (r[0], y, r[1]), (s[0], y, s[1]), (s[0], y - out, s[1])], m); g.face([(p[0], y - out, p[1]), (q[0], y - out, q[1]), (q[0], y, q[1]), (p[0], y, p[1])], m)
def profile(g, x0, x1, steps, m, y=0, ends=True):  # steps: (out, z) from bottom to top, drawn along X
    P = [(y - o, z) for o, z in steps]
    for p, q in zip(P, P[1:]): g.face([(x0, *p), (x1, *p), (x1, *q), (x0, *q)], m)
    if ends:
        for x in (x0, x1): g.face([(x, y, P[0][1])] + [(x, *p) for p in P] + [(x, y, P[-1][1])], m)
ENTAB = lambda h, k=1: [(0, 0), (.08 * k, 0), (.08 * k, h * .12), (.14 * k, h * .13), (.14 * k, h * .26), (.22 * k, h * .3), (.1 * k, h * .32), (.1 * k, h * .62), (.24 * k, h * .68), (.3 * k, h * .74), (.75 * k, h * .78), (.8 * k, h * .9), (1. * k, h)]
def dentils(g, x0, x1, z, w, h, d, m, y=0):
    n = max(1, round((x1 - x0) / (w * 1.9)))
    for i in range(n): x = x0 + (x1 - x0) * (i + .5) / n; g.box(x, y - d / 2, z, w, d, h, m, under=True)
def balusters(g, x0, x1, z, h, m, y=0, step=.34, top=None, post=3.2, n=6):  # turned balusters under a rail
    t = top or m; L = x1 - x0; g.box((x0 + x1) / 2, y, z, L, .3, h * .12, t); g.box((x0 + x1) / 2, y, z + h * .86, L, .34, h * .14, t, under=True); k = max(1, round(L / post))
    for i in range(k + 1): g.box(x0 + L * i / k, y, z, .34, .38, h, t)
    for i in range(max(1, round(L / step))): x = x0 + L * (i + .5) / max(1, round(L / step)); g.lathe([(.05, .12 * h), (.1, .3 * h), (.045, .62 * h), (.07, .86 * h)], m, n, x, y, z)
def gallery(g, x0, x1, z, h, m, lip, back, y=0, step=.62):  # a Gothic parapet: little arches over a dark ground
    L = x1 - x0; n = max(1, round(L / step)); g.face([(x0, y + .06, z), (x1, y + .06, z), (x1, y + .06, z + h), (x0, y + .06, z + h)], back)
    profile(g, x0, x1, [(0, z - .34), (.1, z - .3), (.1, z - .16), (.2, z - .1), (.2, z), (0, z + .02)], m, y); profile(g, x0, x1, [(0, z + h - .1), (.16, z + h - .06), (.18, z + h + .04), (0, z + h + .05)], lip, y); g.face([(x0, y - .1, z + h + .05), (x1, y - .1, z + h + .05), (x1, y + .3, z + h + .05), (x0, y + .3, z + h + .05)], m)
    for i in range(n):
        x = x0 + L * (i + .5) / n; w = L / n; pierced(g, x - w / 2, x + w / 2, z + .02, z + h - .1, [(x, w * .7, h * .72, 'ogive', z + .05)], m, .05, y, back=False, n=2); g.box(x, y - .02, z - .34 - .18, .07, .07, .2, lip, under=True)
        q = [(x + .09 * math.cos(t / 8 * TAU), y - .03, z + h * .36 + .09 * math.sin(t / 8 * TAU)) for t in range(8)]; g.face(q, lip)
def rose(g, x, z, r, m, glass_, petals=12, y=0):  # tracery of a round window over what fills it
    g.face([(x + r * math.cos(i / 32 * TAU), y + .05, z + r * math.sin(i / 32 * TAU)) for i in range(32)], glass_)
    ring = lambda R, k, cx=0, cz=0, n=24: band(g, [(x + cx + R * math.cos(-i / n * TAU), z + cz + R * math.sin(-i / n * TAU)) for i in range(n + 1)], k, m, y, .14)
    ring(r, r * .1, n=32); ring(r * .3, r * .06, n=16)
    for i in range(petals):
        a = i / petals * TAU; g.beam((x + math.cos(a) * r * .32, y - .05, z + math.sin(a) * r * .32), (x + math.cos(a) * r, y - .05, z + math.sin(a) * r), r * .05, m, 4); b = a + PI / petals; q = r * math.sin(PI / petals) * .78; ring(q * .8, r * .035, math.cos(b) * r * .8, math.sin(b) * r * .8, 10)
def coffers(g, curve, y0, y1, ny, m, panel, lip, depth=.28, border=.16, skip=None, rosette=True):  # curve: [(x, z)], a vault along Y; its cells sunk in
    N = []
    for i, p in enumerate(curve): a, b = Vector(curve[max(0, i - 1)]), Vector(curve[min(len(curve) - 1, i + 1)]); d = (b - a).normalized(); N.append(Vector((d.y, -d.x)))  # towards the room
    up = lambda p, n, k: (p[0] - n[0] * k, p[1] - n[1] * k)
    for i, (p, q) in enumerate(zip(curve, curve[1:])):
        for j in range(ny):
            a, b = y0 + (y1 - y0) * j / ny, y0 + (y1 - y0) * (j + 1) / ny; P, Q = Vector(p), Vector(q); O = [(*P, a), (*Q, a), (*Q, b), (*P, b)]; w = (Q - P).length; e, f = border / w, border / (b - a)
            lerp = lambda s, t, k=0: (lambda c, n: (c[0] - n[0] * k, a + (b - a) * t, c[1] - n[1] * k))(P.lerp(Q, s), N[i].lerp(N[i + 1], s))
            if skip and skip(i, j): g.face([lerp(0, 0), lerp(1, 0), lerp(1, 1), lerp(0, 1)], m); continue
            A = [lerp(0, 0), lerp(1, 0), lerp(1, 1), lerp(0, 1)]; B = [lerp(e, f), lerp(1 - e, f), lerp(1 - e, 1 - f), lerp(e, 1 - f)]; k2 = 1.9; C = [lerp(e * k2, f * k2, depth * .5), lerp(1 - e * k2, f * k2, depth * .5), lerp(1 - e * k2, 1 - f * k2, depth * .5), lerp(e * k2, 1 - f * k2, depth * .5)]; k3 = 2.5; D = [lerp(e * k3, f * k3, depth), lerp(1 - e * k3, f * k3, depth), lerp(1 - e * k3, 1 - f * k3, depth), lerp(e * k3, 1 - f * k3, depth)]
            for U, V, mm in ((A, B, m), (B, C, lip), (C, D, m)):
                for t in range(4): g.face([U[t], U[(t + 1) % 4], V[(t + 1) % 4], V[t]], mm)
            g.face(D, panel)
            if rosette:
                R = min(w, b - a) * .17; tip = lerp(.5, .5, depth * .45); ring = []
                for t in range(8): u = t / 8 * TAU; rr = R * (1 if t % 2 else .6); ring.append(lerp(.5 + math.cos(u) * rr / w, .5 + math.sin(u) * rr / (b - a), depth * .85))
                for t in range(8): g.face([ring[t], ring[(t + 1) % 8], tip], lip)
def pipes(g, x0, x1, z, h, r, m, lip, rise=lambda t: 1, y=0, bow=0):  # a flat of organ pipes, mouths and all
    n = max(1, round((x1 - x0) / (r * 2.15)))
    for i in range(n):
        t = (i + .5) / n; x = x0 + (x1 - x0) * t; H = h * rise(t); Y = y - bow * math.sin(PI * t); foot = .9 * min(1, H / 3); g.lathe([(.02, 0), (r, foot), (r, H), (r * .8, H)], m, 9, x, Y, z); w = r * .62; g.face([(x - w, Y - r * 1.02, z + foot + .05), (x + w, Y - r * 1.02, z + foot + .05), (x, Y - r * 1.06, z + foot + .05 + r * 2.4)], lip)
def crocket(g, x, y, z, r, h, m, lip, n=4):  # a pinnacle with its buds
    g.spire(x, y, z, r, h, m, n, PI / 4)
    for k in (.2, .42, .64):
        for i in range(4): a = PI / 4 + i * PI / 2; q = r * (1 - k) * 1.05; g.at(x + math.cos(a) * q, y + math.sin(a) * q, z + h * k).lathe([(.01, -r * .16), (r * .2, 0), (.01, r * .2)], lip, 4)
    g.lathe([(.01, h * .96), (r * .28, h * 1.01), (.01, h * 1.1)], lip, 6, x, y, z)
def niche(g, x, z, w, h, m, lip, fill, kind=None, body=None, y=0, tris=500, mirror=False, gable=True):  # a canopied niche and its saint
    pierced(g, x - w * .7, x + w * .7, z, z + h * 1.02, [(x, w, h * .96, 'ogive', z + .06)], m, w * .42, y, back=False, n=4, trim=lip, rim=w * .07); r = w / 2; g.lathe([(r, 0), (r, h * .95)], fill, 8, x, y + w * .3, z, 0, PI)
    for s in (-1, 1): g.lathe([(w * .075, 0), (w * .05, h * .04), (w * .05, h * .62), (w * .09, h * .68)], lip, 6, x + s * w * .6, y - w * .06, z); crocket(g, x + s * w * .7, y, z + h * .98, w * .1, h * .34, m, lip)
    if gable: g.face([(x - w * .66, y - .05, z + h), (x + w * .66, y - .05, z + h), (x, y - .05, z + h * 1.36)], m); g.beam((x - w * .68, y - .08, z + h), (x, y - .08, z + h * 1.4), w * .05, lip); g.beam((x + w * .68, y - .08, z + h), (x, y - .08, z + h * 1.4), w * .05, lip); crocket(g, x, y, z + h * 1.34, w * .09, h * .3, m, lip)
    if kind: g.box(x, y + w * .16, z, w * .6, w * .5, h * .1, lip, m); stamp(g, kind, x, y + w * .16, z + h * .1, h * .68, body, 0, tris, mirror)
# Stained glass keeps its own drawing (salles-view.js): each pane says what it shows and how large it is.
PANES = []
def stained_pane(g, x, z, w, h, arch='ogive', style=0, y=0, n=6, frame=None, rim=.2, mullions=0):
    s = shape(w, h, arch, n); seed = len(PANES) % 16; PANES.append(([tuple(g.T @ Vector((x + a, y - .04, z + b))) for a, b in s], [(a / w + .5, b / h) for a, b in s], (style * 16 + seed) << 16 | min(255, round(w * 10)) << 8 | min(255, round(h * 10))))
    if frame:
        C = [(x + a, z + b) for a, b in s[1:] + s[:1]]; band(g, C + [C[0]], rim, frame, y, .16)
        for i in range(1, mullions + 1): u = -w / 2 + w * i / (mullions + 1); top = h * (.66 if arch else 1); g.box(x + u, y - .09, z, .1, .12, top, frame)
        if mullions and arch:
            for i in range(mullions + 1): u = -w / 2 + w * (i + .5) / (mullions + 1); e = w / (mullions + 1); C = [(x + u + a, z + h * .66 - e * .5 + b) for a, b in shape(e * .96, e * .9, 'ogive', 3)[1:]]; band(g, C, .07, frame, y, .15)
            C = [(x + w * .2 * math.cos(-t / 12 * TAU), z + h * .8 + w * .2 * math.sin(-t / 12 * TAU)) for t in range(13)]; band(g, C, .07, frame, y, .15)
def panes():  # all of them, as one object with its coordinates
    V, F, U, K, Q = [], [], [], [], []
    for pts, uv, code in PANES:
        n = len(V); V += pts; F.append(tuple(range(n, n + len(pts)))); U += uv; m = mat('vitrail', code)
        if m not in Q: Q.append(m)
        K.append(Q.index(m))
    o = mesh(V, F, *Q, name='vitraux', index=K, smooth=False); o.data.uv_layers.new().data.foreach_set('uv', [float(c) for q in U for c in q]); PANES.clear(); return o
