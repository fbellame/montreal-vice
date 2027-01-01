# Cars, bus and BIXI. A body is lofted from a few cross-sections, smoothed, then
# opened for its wheels; lamps, seams and grilles are laid on the finished skin.
import math, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from atelier import *
from mathutils.bvhtree import BVHTree

PAINT, BLACK, RUBBER = lambda: mat('paint'), lambda: mat('body', 0x15161a), lambda: mat('body', 0x111114)
GLASS, CHROME = lambda: mat('mirror', 0x39434d), lambda: mat('mirror', 0xc9ccd2)
WHEEL = .375

def loft(rings, faces_mat, mats, level=2, creases=(), caps=True):
    n = len(rings[0]); v = [p for r in rings for p in r]; f, k = [], []
    for j in range(len(rings) - 1):
        for i in range(n):
            f.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)); k.append(faces_mat(j, i))
    if caps: f += [tuple(range(n))[::-1], tuple(range(len(v) - n, len(v)))]; k += [0, 0]
    o = normals(mesh(v, f, *mats, index=k)); me = o.data
    c = me.attributes.new('crease_edge', 'FLOAT', 'EDGE'); lines = {frozenset((j * n + i, (j + 1) * n + i)): s for i, s in creases for j in range(len(rings) - 1)}
    for e in me.edges:
        s = lines.get(frozenset(e.vertices))
        if s: c.data[e.index].value = s
    return modify(o, 'SUBSURF', levels=level, render_levels=level)

def lower(S):
    rings = []
    for y, w, zb, zs, zt, crown in S['corps']:
        half = [(w * .78, zb), (w * .965, zb + .07), (w, zb + (zs - zb) * .55), (w * .985, zs), (w * .9, zt), (w * .5, zt + crown * .75)]
        rings.append([(0, y, zb)] + [(x, y, z) for x, z in half] + [(0, y, zt + crown)] + [(-x, y, z) for x, z in half[::-1]])
    # Round the nose and the tail off.
    def end(r, dy, k):
        cz = sum(p[2] for p in r) / len(r); return [(p[0] * k, p[1] + dy, cz + (p[2] - cz) * k) for p in r]
    a, b = rings[0], rings[-1]; t = S.get('bout', .05)
    rings = [end(a, -t, .55), end(a, -t * .8, .9)] + rings + [end(b, t * .8, .9), end(b, t, .55)]
    return loft(rings, lambda j, i: 0, [PAINT()], creases=[(4, S.get('arete', .55)), (10, S.get('arete', .55)), (2, .3), (12, .3)])

# Stations from the rear window's foot to the windshield's foot.
def cabin(S):
    C = S['toit']; wb, wr, zb, zr = C['wb'], C['wr'], C['zb'], C['zr']; rings = []
    for y, up, side in C['y']:  # up: 0 at the belt, 1 at the roof
        wb = C['wb'] * (.9 if y == C['y'][-1][0] else .95 if y == C['y'][0][0] else 1); z = zb + (zr - zb) * up; w = wr + (wb - wr) * (1 - up) * .55
        half = [(wb, zb - .06), (wb - .012, zb + .035 * min(1, up * 3 + .2)), (w + .02 * up, z - .075 * up), (w - .035, z - .012 * up), (w * .55, z + .022 * up)]
        rings.append([(x, y, q) for x, q in half] + [(0, y, z + .03 * up)] + [(-x, y, q) for x, q in half[::-1]])
    last = len(rings) - 2
    def skin(j, i):
        i = min(i, 9 - i); side = C['y'][j][2]
        if i == 1: return 1 if side else 0
        if i in (3, 4): return 1 if j in (0, last) and not (j == 0 and C.get('plein')) else 0
        return 0
    n = len(rings[0]); v = [p for r in rings for p in r]; f, k = [], []
    for j in range(len(rings) - 1):
        for i in range(n - 1): f.append((j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i)); k.append(skin(j, i))
    o = mesh(v, f, PAINT(), GLASS(), BLACK(), index=k)
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces)
    if sum(q.normal.z for q in b.faces) < 0: bmesh.ops.reverse_faces(b, faces=b.faces)
    b.to_mesh(o.data); b.free()
    c = o.data.attributes.new('crease_edge', 'FLOAT', 'EDGE'); m = {frozenset(e.vertices): e.index for e in o.data.edges}
    for j in range(len(rings) - 1):
        for i in (3, 7): c.data[m[frozenset((j * n + i, (j + 1) * n + i))]].value = .5
    for j in (1, last):  # the line where roof meets glass
        for i in range(n - 1): c.data[m[frozenset((j * n + i, j * n + i + 1))]].value = C.get('pli', .5)
    modify(o, 'SUBSURF', levels=2, render_levels=2)
    # A rubber seal sinks each pane into the body.
    b = bmesh.new(); b.from_mesh(o.data); glass = [q for q in b.faces if q.material_index == 1]
    for q in bmesh.ops.inset_region(b, faces=glass, thickness=.022, depth=-.012, use_even_offset=True)['faces']: q.material_index = 2
    b.to_mesh(o.data); b.free(); o.data.polygons.foreach_set('use_smooth', [q.material_index != 2 for q in o.data.polygons])
    return o

class Skin:  # lay things on a finished surface
    def __init__(self, *objects):
        v, f = [], []
        for o in objects:
            k = len(v); v += [tuple(p.co) for p in o.data.vertices]; f += [tuple(i + k for i in q.vertices) for q in o.data.polygons]
        self.t = BVHTree.FromPolygons(v, f)
    def hit(self, p, d):
        h = self.t.ray_cast(Vector(p), Vector(d))
        return (h[0], h[1]) if h[0] else self.t.find_nearest(Vector(p) + Vector(d) * 1.5)[:2]
    def patch(self, at, d, half, m, r=.35, lift=.006, tilt=0, n=(14, 7)):
        d = Vector(d).normalized(); right = d.cross(Vector((0, 0, 1))).normalized(); up = right.cross(d); v = []
        for j in range(n[1] + 1):
            for i in range(n[0] + 1):
                a, b = i / n[0] * 2 - 1, j / n[1] * 2 - 1
                # Square to rounded square.
                x, y = a * math.sqrt(1 - b * b * r * .5), b * math.sqrt(1 - a * a * r * .5)
                p = Vector(at) + right * (x * half[0]) + up * (y * half[1] + x * half[0] * tilt)
                q, k = self.hit(p, d); k = k if k.dot(d) < 0 else -k; edge = max(abs(a), abs(b)) > .999
                v.append(tuple(q + k * (lift * .35 if edge else lift)))
        w = n[0] + 1; f = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(n[1]) for i in range(n[0])]
        o = mesh(v, f, m); b = bmesh.new(); b.from_mesh(o.data)
        if sum((q.normal.dot(d) for q in b.faces)) > 0: bmesh.ops.reverse_faces(b, faces=b.faces)
        b.to_mesh(o.data); b.free(); return o
    # A line drawn on the skin: door gaps, hood edges.
    def seam(self, pts, d, m, width=.011, step=.07, lift=.0025):
        P = [Vector(p) for p in pts]; path = []
        for a, b in zip(P, P[1:]):
            k = max(1, int((b - a).length / step)); path += [a.lerp(b, i / k) for i in range(k)]
        path.append(P[-1]); q = [self.hit(p, d) for p in path]; v, f = [], []
        for i, (p, n) in enumerate(q):
            n = n if n.dot(Vector(d)) < 0 else -n
            t = (q[min(i + 1, len(q) - 1)][0] - q[max(i - 1, 0)][0]).normalized(); s = t.cross(n).normalized() * width / 2
            v += [tuple(p + s + n * lift), tuple(p - s + n * lift)]
        for i in range(len(q) - 1): f.append((i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2))
        o = mesh(v, f, m); b = bmesh.new(); b.from_mesh(o.data)
        if sum(g.normal.dot(Vector(d)) for g in b.faces) > 0: bmesh.ops.reverse_faces(b, faces=b.faces)
        b.to_mesh(o.data); b.free(); return o

def wheel(kind, r=WHEEL, w=.23):
    tyre = lathe([(r * .66, -w / 2 + .01), (r * .9, -w / 2), (r * .985, -w / 2 + .035), (r, -w / 4), (r, w / 4), (r * .985, w / 2 - .035), (r * .9, w / 2), (r * .66, w / 2 - .012)], RUBBER(), 28, caps=False)
    rim = CHROME() if kind != 'acier' else mat('body', 0x2b2d31)
    parts = [tyre, lathe([(r * .68, w / 2 - .012), (r * .66, w / 2 - .03), (r * .6, w / 2 - .05), (r * .55, w * .1)], rim, 28, caps=False), lathe([(r * .56, w * .1), (.001, w * .1)], BLACK(), 28, caps=False)]
    n, wide = {'sport': (5, .085), 'cinq': (5, .06), 'fin': (10, .03), 'acier': (8, .06), 'bus': (8, .05)}[kind]
    for i in range(n):
        a = i / n * math.tau; s = box(r * .33, 0, 0, r * .6, wide, .032, rim, .01, 1); move(s, rot=(0, -.1, 0)); move(s, (0, 0, w / 2 - .035), (0, 0, a)); parts.append(s)
    parts.append(lathe([(r * .17, w / 2 - .06), (r * .17, w / 2 - .02), (r * .12, w / 2 - .008), (.001, w / 2 - .006)], rim, 14, caps=False))
    o = join(parts); return move(o, rot=(0, math.pi / 2, 0))  # outside face towards +X

def car(S, name):
    body = lower(S); front, rear = S['roues']; W = S['corps'][len(S['corps']) // 2][1]; arch = WHEEL + .055
    body.data.materials.append(BLACK())
    for y in (front, rear):
        for s in (-1, 1): cut(body, lathe([(arch, -.2), (arch, .4)], BLACK(), 28, (s * (W - .12), y, WHEEL), (0, s * math.pi / 2, 0)))
    b = bmesh.new(); b.from_mesh(body.data)
    for f in b.faces:
        if f.normal.z < -.75 and f.calc_center_median().z < .45: f.material_index = len(body.data.materials) - 1
    b.to_mesh(body.data); b.free()
    top = cabin(S); skin = Skin(body, top); parts = [body, top]; add = parts.append
    # Lips around the wheels.
    for y in (front, rear):
        for s in (-1, 1):
            pts = []
            for i in range(15):
                a = math.radians(8 + 164 * i / 14); p = (s * 3, y + math.cos(a) * (arch + .012), WHEEL + math.sin(a) * (arch + .012)); q, _ = skin.hit(p, (-s, 0, 0)); pts.append((s * max(W * .93, min(W * 1.02, q.x * s)) - s * .008, p[1], p[2]))
            add(tube(pts, .022, BLACK() if S.get('plastique') else PAINT(), 6))
    zb, zs = S['toit']['zb'], S['corps'][3][3]
    for s in (-1, 1):
        d = (-s, 0, 0); X = s * 3
        for door in S['portes']: add(skin.seam([(X, y, z) for y, z in door], d, BLACK()))
        for y, z in S['poignees']: add(box(s * (skin.hit((X, y, z), d)[0].x * s + .012), y, z, .03, .17, .028, BLACK() if S.get('plastique') else PAINT(), .012))
        # Mirrors
        y, z = S['retro']; x = skin.hit((X, y, z - .02), d)[0].x
        add(box(x + s * .07, y, z, .16, .04, .03, BLACK(), .01)); add(box(x + s * .19, y + .01, z + .05, .22, .11, .15, PAINT(), .045, 3)); add(box(x + s * .19, y - .047, z + .05, .18, .012, .11, CHROME(), .004, 1))
        add(skin.seam([(X, front - arch - .02, S['bas']), (X, rear + arch + .02, S['bas'])], d, BLACK(), .07, .1, .004))
        if S.get('baguette'): add(skin.seam([(X, front - arch - .05, S['baguette']), (X, rear + arch + .05, S['baguette'])], d, BLACK(), .045, .1, .012))
    F, R = 4, -4
    for x, z, w, h, r, tilt, yaw in S['phares']:
        for s in (-1, 1):
            d = Vector((-s * math.sin(yaw), -math.cos(yaw), 0)); at = Vector((s * x, 2.0, z)) - d * 2
            add(skin.patch(at, d, (w + .02, h + .02), BLACK(), r, .008, -s * tilt)); add(skin.patch(at, d, (w, h), mat('glow', 0xfff6d8), r, .02, -s * tilt))
    for x, z, w, h, r, tilt, yaw in S['feux']:
        for s in (-1, 1):
            d = Vector((-s * math.sin(yaw), math.cos(yaw), 0)); at = Vector((s * x, -2.0, z)) - d * 2
            add(skin.patch(at, d, (w + .02, h + .02), BLACK(), r, .008, s * tilt)); add(skin.patch(at, d, (w, h), mat('glow', 0xe01822), r, .02, s * tilt))
    for x, z, w, h, r in S['calandre']: add(skin.patch((x, F, z), (0, -1, 0), (w, h), BLACK(), r, .008, 0, (14, 4)))
    for z, w, count in S.get('barres', []):
        for i in range(count): add(skin.patch((0, F, z + i * .05), (0, -1, 0), (w, .009), CHROME(), .1, .014, 0, (12, 1)))
    for x, z, w, h, r in S['arriere']: add(skin.patch((x, R, z), (0, 1, 0), (w, h), BLACK(), r, .008, 0, (14, 4)))
    q = skin.hit((0, R, S['plaque']), (0, 1, 0))[0]
    add(box(0, q.y - .012, S['plaque'], .36, .02, .17, mat('body', 0xf2f2ee), .008, 1)); add(box(0, q.y - .024, S['plaque'] - .012, .28, .006, .075, mat('body', 0x1f4e9a), .003, 1))
    add(skin.seam([(-S['capot'][0], S['capot'][1], 4), (-S['capot'][0] * .92, S['capot'][2], 4), (S['capot'][0] * .92, S['capot'][2], 4), (S['capot'][0], S['capot'][1], 4)], (0, 0, -1), BLACK()))
    for s in (-1, 1):  # wipers
        a = skin.hit((s * .1 - .3, S['toit']['y'][-1][0] - .04, 4), (0, 0, -1))[0]; e = skin.hit((s * .1 + .22, S['toit']['y'][-1][0] - .14, 4), (0, 0, -1))[0]
        add(tube([a + Vector((0, 0, .02)), e + Vector((0, 0, .02))], .009, BLACK(), 4))
        if S.get('echappement'): add(lathe([(.05, -.12), (.055, .02), (.042, .02), (.038, -.1)], CHROME(), 14, (s * .72, R / 4 * (S['bout_y'] - .1), .29), (math.pi / 2, 0, 0)))
    for extra in S.get('plus', []): parts += extra(skin, S)
    return join(parts, name), [(s * (W - .13), y) for y in (front, rear) for s in (-1, 1)]

# ——— The models. corps: y, half width, bottom, shoulder, top, crown
SPORT = dict(
    corps=[(-2.3, 1.02, .34, .8, .95, .01), (-2.0, 1.1, .27, .82, .99, .01), (-1.45, 1.13, .22, .84, 1.0, .015), (-.6, 1.1, .2, .8, .95, .02), (.3, 1.09, .2, .77, .9, .03), (1.0, 1.11, .22, .81, .9, .01), (1.5, 1.12, .24, .8, .87, -.01), (2.0, 1.07, .25, .65, .71, .02), (2.32, .98, .28, .5, .55, .02)],
    toit=dict(wb=.98, wr=.7, zb=.93, zr=1.34, plein=True, y=[(-1.75, .06, 0), (-.72, .97, 0), (-.5, 1, 1), (.1, 1, 1), (.32, .98, 1), (1.12, -.12, 0)]),
    roues=(1.5, -1.45), bas=.27, portes=[[(.95, .82), (1.0, .55), (.92, .32), (-.42, .32), (-.55, .6), (-.5, .92)]], poignees=[(-.36, .77)], retro=(.72, .96),
    phares=[(.7, .5, .24, .045, .25, .02, .12)], feux=[(.66, .74, .33, .095, .2, 0, .04)], calandre=[(0, .37, .62, .05, .3)], arriere=[(0, .74, 1.0, .125, .15), (0, .38, .8, .07, .2)], plaque=.54, capot=(.72, 1.02, 2.0), bout=.06, bout_y=2.36, echappement=True, arete=.8, plus=[])
def wing(skin, S):
    o = [box(0, -2.12, 1.235, 2.14, .34, .05, PAINT(), .02), box(0, -2.29, 1.25, 2.1, .03, .075, BLACK(), .01)]
    for s in (-1, 1): o += [box(s * .78, -2.1, 1.1, .05, .2, .27, BLACK(), .015), box(s * 1.075, -2.12, 1.2, .03, .36, .16, PAINT(), .012)]
    for i in range(6): y = -.86 - i * .15; z = skin.hit((0, y, 4), (0, 0, -1))[0].z; o.append(box(0, y, z + .02, 1.18 - i * .02, .115, .022, BLACK(), .008, 1, (.2, 0, 0)))
    for s in (-1, 1):  # air intakes, pop-up lamps, rear skirt
        o.append(skin.patch((s * 3, -.88, .62), (-s, 0, 0), (.17, .1), BLACK(), .3, .006, s * .3))
        o.append(skin.seam([(s * .42, 1.62, 3), (s * .42, 1.98, 3), (s * .92, 1.93, 3), (s * .92, 1.6, 3), (s * .42, 1.62, 3)], (0, 0, -1), BLACK()))
        o.append(skin.patch((s * .47, 4, .36), (0, -1, 0), (.09, .035), mat('glow', 0xffc870), .4, .014))
    o.append(skin.patch((0, -4, .87), (0, 1, 0), (.7, .014), mat('glow', 0xff3038), .2, .012, 0, (12, 1)))
    for i in range(-3, 4): o.append(box(i * .17, -2.33, .33, .022, .12, .13, BLACK(), .005, 1))
    return o
SPORT['plus'] = [wing]

SEDAN = dict(
    corps=[(-2.28, 1.0, .33, .86, 1.0, .02), (-1.9, 1.07, .27, .88, 1.04, .03), (-1.4, 1.1, .23, .88, 1.04, .03), (-.5, 1.1, .21, .87, .99, .03), (.4, 1.1, .21, .85, .96, .04), (1.0, 1.1, .22, .83, .94, .05), (1.5, 1.09, .23, .8, .9, .055), (2.0, 1.04, .25, .72, .81, .05), (2.28, .94, .28, .62, .7, .04)],
    toit=dict(wb=.985, wr=.72, zb=.97, zr=1.55, y=[(-1.62, .05, 0), (-.98, .95, 1), (-.72, 1, 0), (-.66, 1, 1), (-.06, 1, 0), (.02, 1, 1), (.34, .985, 1), (1.12, -.06, 0)]),
    roues=(1.5, -1.42), bas=.28, portes=[[(.86, .9), (.93, .6), (.86, .33), (-.02, .33), (-.02, .93)], [(-.02, .33), (-.72, .33), (-.98, .62), (-1.0, .93)]], poignees=[(.13, .84), (-.83, .84)], retro=(.74, 1.03),
    phares=[(.74, .66, .24, .075, .5, .1, .35)], feux=[(.74, .84, .24, .085, .4, .05, .3)], calandre=[(0, .56, .46, .075, .5), (0, .36, .7, .06, .4)], barres=[(.535, .4, 2)], arriere=[(0, .38, .66, .05, .3)], plaque=.76, capot=(.8, 1.05, 2.0), bout_y=2.34, plus=[])

HATCH = dict(
    corps=[(-2.02, 1.0, .33, .9, 1.02, .02), (-1.75, 1.06, .27, .92, 1.05, .02), (-1.35, 1.09, .23, .92, 1.05, .03), (-.5, 1.09, .21, .9, 1.02, .03), (.4, 1.09, .21, .88, .99, .04), (1.0, 1.09, .22, .86, .97, .05), (1.45, 1.08, .23, .83, .93, .055), (1.92, 1.03, .25, .74, .84, .05), (2.18, .94, .28, .64, .72, .04)],
    toit=dict(wb=.985, wr=.74, zb=1.0, zr=1.63, y=[(-1.96, .05, 0), (-1.55, .92, 1), (-1.12, 1, 0), (-1.0, 1, 1), (-.16, 1, 0), (-.08, 1, 1), (.32, .985, 1), (1.12, -.06, 0)]),
    roues=(1.45, -1.35), bas=.28, portes=[[(.86, .93), (.93, .6), (.86, .33), (-.12, .33), (-.12, .96)], [(-.12, .33), (-.75, .33), (-.94, .62), (-1.0, .96)]], poignees=[(.05, .87), (-.85, .87)], retro=(.74, 1.07),
    phares=[(.74, .69, .22, .085, .7, .12, .4)], feux=[(.82, .98, .13, .15, .4, 0, .35)], calandre=[(0, .5, .52, .1, .4), (0, .33, .6, .04, .4)], barres=[(.6, .4, 1)], arriere=[(0, .4, .75, .07, .3)], plaque=.78, capot=(.8, 1.05, 1.9), bout_y=2.08, plus=[])

SUV = dict(
    corps=[(-2.3, 1.04, .42, .98, 1.12, .02), (-2.0, 1.1, .36, 1.0, 1.15, .02), (-1.5, 1.13, .33, 1.0, 1.15, .02), (-.5, 1.12, .31, .98, 1.12, .03), (.4, 1.12, .31, .96, 1.1, .04), (1.0, 1.12, .32, .94, 1.08, .05), (1.5, 1.12, .33, .92, 1.05, .05), (2.02, 1.08, .35, .84, .96, .04), (2.28, 1.0, .4, .74, .84, .03)],
    toit=dict(wb=1.02, wr=.8, zb=1.1, zr=1.78, y=[(-2.24, .05, 0), (-1.95, .93, 1), (-1.42, 1, 0), (-1.3, 1, 1), (-.32, 1, 0), (-.22, 1, 1), (.42, .985, 1), (1.12, -.05, 0)]),
    roues=(1.5, -1.5), bas=.42, plastique=True, portes=[[(.9, 1.03), (.95, .7), (.9, .44), (-.26, .44), (-.26, 1.06)], [(-.26, .44), (-.9, .44), (-1.12, .75), (-1.2, 1.06)]], poignees=[(-.08, .97), (-1.0, .97)], retro=(.78, 1.17),
    phares=[(.8, .84, .2, .075, .4, .05, .4)], feux=[(.93, 1.05, .1, .2, .3, 0, .35)], calandre=[(0, .77, .5, .11, .35), (0, .48, .8, .08, .3)], barres=[(.72, .42, 3)], arriere=[(0, .5, .9, .1, .2)], plaque=.86, capot=(.84, 1.05, 2.05), bout_y=2.36, plus=[])
def rails(skin, S):
    o = []
    for s in (-1, 1): o += [tube([(s * .72, .25, 1.79), (s * .73, .1, 1.85), (s * .74, -1.5, 1.85), (s * .74, -1.7, 1.77)], .02, CHROME(), 6)]
    return o + [skin.patch((0, 4, .42), (0, -1, 0), (.6, .03), CHROME(), .3, .01, 0, (12, 2))]
SUV['plus'] = [rails]

VAN = dict(SUV, corps=[(-2.32, 1.04, .36, 1.0, 1.12, .02), (-2.0, 1.09, .3, 1.02, 1.15, .02), (-1.5, 1.11, .27, 1.02, 1.15, .02), (-.5, 1.11, .25, 1.0, 1.12, .03), (.6, 1.11, .25, .97, 1.09, .04), (1.1, 1.11, .26, .94, 1.04, .05), (1.55, 1.1, .27, .9, .98, .05), (2.05, 1.04, .29, .78, .86, .05), (2.32, .93, .32, .66, .74, .04)],
    toit=dict(wb=1.0, wr=.8, zb=1.09, zr=1.8, y=[(-2.27, .05, 0), (-2.05, .93, 1), (-1.35, 1, 0), (-1.25, 1, 1), (-.22, 1, 0), (-.12, 1, 1), (.62, .97, 1), (1.62, -.12, 0)]),
    bas=.32, plastique=False, portes=[[(1.02, .98), (1.0, .7), (.94, .36), (-.17, .36), (-.17, 1.06)], [(-.17, .36), (-1.02, .36), (-1.12, .7), (-1.3, 1.06)]], poignees=[(.02, .94), (-.32, .94)], retro=(1.05, 1.13),
    phares=[(.72, .74, .24, .08, .6, .16, .45)], feux=[(.93, 1.2, .09, .27, .3, 0, .3)], calandre=[(0, .6, .5, .07, .4), (0, .4, .75, .07, .3)], barres=[(.59, .4, 1)], capot=(.78, 1.5, 2.05), plus=[])

PICKUP = dict(SUV, corps=[(-2.34, 1.06, .45, 1.0, 1.1, .0), (-2.05, 1.1, .4, 1.02, 1.12, .0), (-1.5, 1.12, .37, 1.02, 1.12, .0), (-.72, 1.12, .35, 1.02, 1.12, .0), (.3, 1.12, .35, 1.0, 1.12, .03), (1.0, 1.12, .36, .98, 1.1, .05), (1.5, 1.12, .37, .96, 1.08, .05), (2.05, 1.09, .4, .9, 1.02, .04), (2.3, 1.03, .45, .82, .93, .03)],
    toit=dict(wb=1.0, wr=.8, zb=1.1, zr=1.8, y=[(-.86, .02, 0), (-.74, .94, 0), (-.6, 1, 0), (-.52, 1, 1), (.08, 1, 0), (.18, 1, 1), (.46, .985, 1), (1.14, -.04, 0)]),
    portes=[[(.9, 1.05), (.95, .7), (.9, .48), (.12, .48), (.12, 1.08)], [(.12, .48), (-.62, .48), (-.62, 1.08)]], poignees=[(.28, 1.0), (-.5, 1.0)], feux=[(.97, .92, .07, .17, .2, 0, .15)], calandre=[(0, .78, .56, .15, .3), (0, .52, .85, .06, .2)], barres=[(.7, .5, 4)], arriere=[(0, .52, .95, .07, .2)], plaque=.62, plus=[])
def bed(skin, S):
    z = skin.hit((0, -1.6, 4), (0, 0, -1))[0].z
    o = [box(0, -1.58, z + .006, 1.72, 1.36, .02, BLACK(), .005, 1)]
    for s in (-1, 1): o.append(box(s * .97, -1.58, z + .05, .15, 1.46, .12, PAINT(), .03))
    return o + [box(0, -2.28, z + .05, 1.9, .1, .12, PAINT(), .03), box(0, -.86, z + .05, 1.9, .06, .12, PAINT(), .02), box(0, -2.41, .55, 1.9, .16, .16, CHROME(), .04)]
PICKUP['plus'] = [bed]

def police(skin, S):
    z = 1.6; blue = mat('body', 0x123a78); o = [box(0, .02, z, 1.16, .3, .05, BLACK(), .02)]
    for s in (-1, 1):
        o += [box(s * .36, .02, z + .055, .42, .24, .085, mat('glow', 0x2a5cff if s < 0 else 0xff2233), .025)]
        # The blue band along the doors.
        for i in range(3): o.append(skin.seam([(s * 3, 1.0, .74 - i * .05), (s * 3, -1.0, .74 - i * .05)], (-s, 0, 0), blue, .052, .1, .0035))
    o += [box(0, 2.42, .52, .5, .07, .32, BLACK(), .03), box(0, .02, z + .06, .2, .22, .06, mat('glow', 0xffffff), .02)]
    return o
POLICE = dict(SEDAN, plus=[police])

# ——— STM bus: white over blue, 12 metres
def bus():
    white, blue, dark = mat('body', 0xf0f1ee), mat('body', 0x0a62b5), BLACK()
    H, W, L = 3.0, 1.26, 5.85; parts = []
    shell = box(0, 0, 1.66, W * 2, L * 2, 2.66, PAINT(), .16, 4); shell.data.materials.append(blue); shell.data.materials.append(dark)
    for y in (3.55, -3.0):
        for s in (-1, 1): cut(shell, lathe([(.56, -.2), (.56, .4)], dark, 26, (s * (W - .12), y, .5), (0, s * math.pi / 2, 0)))
    bmod = bmesh.new(); bmod.from_mesh(shell.data); bmesh.ops.bisect_plane(bmod, geom=bmod.verts[:] + bmod.edges[:] + bmod.faces[:], plane_co=(0, 0, .98), plane_no=(0, 0, 1))
    i = [m.name for m in shell.data.materials].index(blue.name)
    for f in bmod.faces:
        if f.calc_center_median().z < .98 and f.material_index == 0: f.material_index = i
    bmod.to_mesh(shell.data); bmod.free(); skin = Skin(shell); parts.append(shell); add = parts.append
    for s in (-1, 1):
        for k in range(7):
            y = 4.35 - k * 1.42
            if s > 0 and k in (0, 4): continue
            add(box(s * (W + .001), y, 2.02, .03, 1.34, 1.02, GLASS(), .06, 2)); add(box(s * (W + .012), y, 2.32, .02, 1.26, .03, dark, .005, 1))
        add(box(s * (W + .004), -.2, 2.62, .02, 10.6, .05, dark, .005, 1)); add(box(s * (W + .006), 0, 1.06, .02, 11.3, .06, white, .005, 1)); add(box(s * (W + .003), 0, .42, .02, 11.2, .05, dark, .005, 1))
        for z, w in ((-1, 1),): pass
        add(box(s * 1.42, 5.75, 2.35, .1, .16, .42, dark, .04)); add(tube([(s * 1.1, 5.85, 2.75), (s * 1.38, 5.9, 2.72), (s * 1.42, 5.78, 2.5)], .02, dark, 6))
        add(lathe([(.13, 0), (.12, .03), (.001, .045)], mat('glow', 0xfff6d8), 16, (s * .92, 5.85, .78), (-math.pi / 2, 0, 0), caps=False)); add(lathe([(.09, 0), (.08, .03), (.001, .04)], mat('glow', 0xffa52a), 14, (s * .64, 5.85, .78), (-math.pi / 2, 0, 0), caps=False))
        for z in (.85, 1.1, 1.35): add(lathe([(.085, 0), (.08, .03), (.001, .04)], mat('glow', 0xe01822 if z < 1.3 else 0xffa52a), 14, (s * 1.05, -5.85, z), (math.pi / 2, 0, 0), caps=False))
        for y in (3.55, -3.0): pass
    for y in (4.35, -1.33):  # doors, curb side
        add(box(W + .002, y, 1.52, .03, 1.24, 2.1, dark, .03, 1))
        for k in (-1, 1): add(box(W + .014, y + k * .3, 1.55, .02, .52, 1.9, GLASS(), .03, 1))
    add(box(0, 5.845, 1.98, 2.24, .05, 1.36, GLASS(), .1, 3)); add(box(0, 5.86, 2.8, 1.7, .04, .26, dark, .03)); add(box(0, 5.883, 2.8, 1.5, .012, .16, mat('glow', 0xffa52a), .01, 1)); add(box(0, 5.87, .5, 2.4, .08, .3, dark, .04)); add(box(0, 5.86, 1.16, .5, .02, .12, white, .01, 1))
    add(box(0, -5.85, 2.2, 1.9, .04, .8, GLASS(), .06, 2)); add(box(0, -5.855, 1.25, 1.6, .03, .7, dark, .04)); add(box(0, -5.87, .5, 2.4, .08, .3, dark, .04))
    for i in range(5): add(box(0, -5.875, 1.05 + i * .1, 1.5, .012, .02, white, .004, 1))
    add(box(0, -2.6, 3.06, 1.7, 2.6, .22, white, .08, 3)); add(box(0, 2.2, 3.04, 1.5, 1.6, .14, white, .06, 3))
    for s in (-1, 1): add(tube([(s * .55, 5.95, .95), (s * .55, 6.25, .95)], .025, dark, 6))
    add(tube([(-.75, 6.25, .95), (.75, 6.25, .95)], .025, dark, 6))
    return join(parts, 'bus'), [(s * (W - .15), y) for y in (3.55, -3.0) for s in (-1, 1)]

def bixi():
    p, grey, dark, tyre = PAINT(), mat('mirror', 0xb9bec4), BLACK(), RUBBER(); parts = []
    for y in (.56, -.55):
        ring = [(math.cos(a / 24 * math.tau) * .315, math.sin(a / 24 * math.tau) * .315) for a in range(25)]
        parts.append(tube([(0, y + a, .335 + b) for a, b in ring], .024, tyre, 7, False)); parts.append(tube([(0, y + a * .93, .335 + b * .93) for a, b in ring], .012, grey, 5, False))
        for k in range(8): a = k / 8 * math.tau; parts.append(tube([(0, y, .335), (0, y + math.cos(a) * .29, .335 + math.sin(a) * .29)], .0045, grey, 4, False))
        parts.append(cylinder((0, y, .335), .05, .12, grey, 12, (0, math.pi / 2, 0)))
        fender = [(0, y + math.cos(math.radians(a)) * .365, .335 + math.sin(math.radians(a)) * .365) for a in (range(20, 171, 15) if y > 0 else range(5, 171, 15))]
        f = tube(fender, .034, p, 6); parts.append(f)
    # The low step-through frame.
    parts += [tube([(0, .47, .82), (0, .38, .62), (0, .2, .43), (0, -.02, .36), (0, -.2, .38)], [.045, .05, .055, .055, .05], p, 10), tube([(0, -.12, .34), (0, -.25, .62), (0, -.31, .86)], .038, p, 8), tube([(0, -.31, .86), (0, -.34, 1.0)], .02, grey, 8),
        tube([(0, .52, .72), (0, .46, .95), (0, .41, 1.08)], [.036, .034, .026], p, 8), tube([(0, .4, 1.06), (0, .39, 1.12)], .03, dark, 8), box(0, -.53, .53, .07, .44, .34, p, .035, 3)]
    for s in (-1, 1):
        parts += [tube([(s * .055, .5, .78), (s * .055, .56, .335)], .02, p, 6), tube([(s * .05, -.2, .4), (s * .05, -.55, .335)], .016, p, 6), tube([(0, .39, 1.1), (s * .17, .37, 1.13), (s * .3, .24, 1.12)], .015, grey, 6), tube([(s * .24, .29, 1.125), (s * .33, .21, 1.12)], .02, dark, 7)]
        parts += [tube([(s * .06, -.02, .34), (s * .09, -.02 + s * .12, .34 - s * .09)], .014, grey, 5), box(s * .15, -.02 + s * .13, .34 - s * .1, .11, .08, .025, dark, .008, 1)]
    c = Clay((-.2, -.55, .92), (.2, -.12, 1.1), .012); c.add(c.ball((0, -.42, 1.015), (.12, .1, .045)), .02); c.add(c.cone((0, -.4, 1.02), (0, -.2, 1.025), .07, .028), .05); parts.append(c.solid(dark, 420))
    # Front rack with its elastic band, lamp and reflector.
    parts += [box(0, .72, .84, .3, .03, .05, dark, .01, 1), box(0, .62, .76, .28, .22, .02, dark, .008, 1), box(0, .54, .87, .3, .03, .22, dark, .015), box(0, .73, .72, .1, .04, .06, mat('glow', 0xffffff), .015), box(0, -.9, .5, .08, .02, .06, mat('glow', 0xe01822), .01, 1)]
    return join(parts, 'bixi')

if __name__ == '__main__':
    only = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    reset(); crate = Crate(); specs = {'sport': (SPORT, 'sport', .06), 'berline': (SEDAN, 'cinq', .06), 'compacte': (HATCH, 'fin', .06), 'vus': (SUV, 'cinq', .06), 'fourgonnette': (VAN, 'fin', .06), 'camionnette': (PICKUP, 'cinq', .06), 'police': (POLICE, 'acier', .07)}
    wheels = {k: wheel(k) for k in ('sport', 'cinq', 'fin', 'acier')}; big = move(wheel('bus', .5, .3)); occlude([*wheels.values(), big], .2, low=.45)
    for k, o in wheels.items(): crate.add('roue-' + k, o, angle=35)
    crate.add('roue-bus', big, angle=35)
    crate.items['pose'] = {}; show = []
    for name in [*specs, 'bus', 'bixi']:
        if only and name not in only: continue
        kind, ratio = 'bus', .16
        if name == 'bus': o, at = bus()
        elif name == 'bixi': o, at, ratio = bixi(), [], .22
        else: S, kind, ratio = specs[name]; o, at = car(S, name)
        occlude([o], 1.1 if at else .3, 0, .3)
        w = [move(copy(big if name == 'bus' else wheels[kind]), (x, y, .5 if name == 'bus' else WHEEL), (0, 0, math.pi if x < 0 else 0)) for x, y in at]
        crate.add(name, o, angle=38); crate.items['pose'][name] = {'roue': 'roue-' + kind, 'x': abs(at[0][0]), 'y': .5 if name == 'bus' else WHEEL, 'avant': at[0][1], 'arriere': at[2][1]} if at else {}
        if only:  # line them up for one picture, seen from both ends
            k = only.index(name); dx, dy = (k % 4) * 3.4, -(k // 4) * 7
            for flip in (0, 1): show += [move(copy(q), (dx + flip * 1.0 * 0, dy - flip * 16, 0)) if not flip else move(move(copy(q), rot=(0, 0, math.pi)), (dx, dy - 16, 0)) for q in (o, *w)]
        mid = copy(o); thin(mid, .3 if at else .5); crate.add(name + '-moyen', mid, angle=45)  # still with its own wheels
        far = join([copy(o), *w]); thin(far, ratio); crate.add(name + '-loin', far, angle=50); remove(o, mid, far)
    if only:
        t = {'paint': srgb(0xc4231c)}
        for i, y in enumerate((0, -16)): studio(show, 'chars-%d.png' % i, eye=(9.5, y + 11, 4.2), look=(4.6, y - 1.6, .4), size=(1300, 640), lens=38, tints=t)
    else: crate.save('chars.bin')
