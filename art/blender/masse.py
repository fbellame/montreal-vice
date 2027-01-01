# Buildings, made of plain faces gathered in one list: quick to write, light to
# draw. X right, Z up; the front of anything looks towards −Y.
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from atelier import *
TAU, PI = math.tau, math.pi
with open(os.path.join(os.path.dirname(__file__), 'plans.json')) as f: PLANS = json.load(f)
plan = lambda name: [tuple(p) for p in PLANS[name]['p']]

def offset(pts, d):  # a polygon grown by d, corners kept
    n, out = len(pts), []
    for i in range(n):
        a, b, c = (Vector(pts[(i + k) % n]) for k in (-1, 0, 1)); u, v = (b - a).normalized(), (c - b).normalized()
        p, q = Vector((u.y, -u.x)), Vector((v.y, -v.x)); k = 1 + p.dot(q)
        m = (p + q) / k if k > .35 else (p + q).normalized() * 1.7 if k > 1e-3 else p
        out.append(tuple(b + m * d))
    return out
def rect(x, y, w, d): return [(x - w / 2, y - d / 2), (x + w / 2, y - d / 2), (x + w / 2, y + d / 2), (x - w / 2, y + d / 2)]
def ngon(r, n, x=0, y=0, a=0, ry=None): return [(x + r * math.cos(a + i / n * TAU), y + (ry or r) * math.sin(a + i / n * TAU)) for i in range(n)]
def inside(pts, x, y):
    c = False
    for (a, b), (d, e) in zip(pts, pts[1:] + pts[:1]):
        if (b > y) != (e > y) and x < (d - a) * (y - b) / (e - b) + a: c = not c
    return c
# The outline of an opening, sill in the middle of its foot: square, round or pointed head.
def shape(w, h, arch='', n=5):
    r = w / 2
    if arch == 'rond': return [(-r, 0), (r, 0)] + [(r * math.cos(PI * i / (2 * n)), h - r + r * math.sin(PI * i / (2 * n))) for i in range(2 * n + 1)]
    if arch == 'ogive':
        R = w * 1.05; rise = math.sqrt(R * R - (R - r) ** 2); t = math.acos((R - r) / R); s = h - rise
        right = [(r - R + R * math.cos(t * i / n), s + R * math.sin(t * i / n)) for i in range(n + 1)]
        return [(-r, 0), (r, 0)] + right + [(-x, z) for x, z in right[::-1][1:]]
    if arch == 'cercle': return [(r * math.cos(i / (4 * n) * TAU), r + r * math.sin(i / (4 * n) * TAU)) for i in range(4 * n)]
    return [(-r, 0), (r, 0), (r, h), (-r, h)]

class Mass:
    def __init__(s): s.v, s.f, s.mi, s.mats, s.T, s.L = [], [], [], [], Matrix(), 0
    def at(s, x=0, y=0, z=0, yaw=0, size=1):
        c = Mass(); c.v, c.f, c.mi, c.mats = s.v, s.f, s.mi, s.mats
        c.T = s.T @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Scale(size, 4); return c
    def tilt(s, a, axis='X'): c = s.at(); c.T = c.T @ Matrix.Rotation(a, 4, axis); return c
    # The side of a footprint from a to b, seen from outside: X along it, −Y outwards.
    def side(s, a, b):
        c = s.at(a[0], a[1], 0, math.atan2(b[1] - a[1], b[0] - a[0])); c.L = math.hypot(b[0] - a[0], b[1] - a[1]); return c
    def sides(s, pts, least=0):
        for a, b in zip(pts, pts[1:] + pts[:1]):
            c = s.side(a, b)
            if c.L >= least: yield c
    def slot(s, m):
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def put(s, pts): n = len(s.v); s.v += [tuple(s.T @ Vector(p)) for p in pts]; return n
    def face(s, pts, m): n = s.put(pts); s.f.append(tuple(range(n, n + len(pts)))); s.mi.append(s.slot(m))
    def grid(s, rows, m, closed=False, flip=False):  # shared corners: round things look round
        w, k = len(rows[0]), s.slot(m); n = s.put([p for r in rows for p in r])
        for j in range(len(rows) - 1):
            for i in range(w if closed else w - 1):
                a, b = n + j * w + i, n + j * w + (i + 1) % w; q = (a, b, b + w, a + w); s.f.append(q[::-1] if flip else q); s.mi.append(k)
    def box(s, x, y, z, w, d, h, m, top=None, under=False, yaw=0):
        c = s.at(x, y, z, yaw) if yaw else s.at(x, y, z); c.prism(rect(0, 0, w, d), 0, h, m, top or m, under)
    def prism(s, pts, z0, z1, m, top=None, under=False, walls=True):
        if walls:
            for a, b in zip(pts, pts[1:] + pts[:1]): s.face([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], m)
        if top: s.face([(*p, z1) for p in pts], top)
        if under: s.face([(*p, z0) for p in pts[::-1]], m)
    def slope(s, pts, z0, z1, inset, m, top=None):
        q = offset(pts, -inset)
        for (a, b), (c, d) in zip(zip(pts, pts[1:] + pts[:1]), zip(q, q[1:] + q[:1])): s.face([(*a, z0), (*b, z0), (*d, z1), (*c, z1)], m)
        if top: s.face([(*p, z1) for p in q], top)
        return q
    def cornice(s, pts, z, h, out, m):  # a band that stands out from the walls
        q = offset(pts, out)
        for (a, b), (c, d) in zip(zip(pts, pts[1:] + pts[:1]), zip(q, q[1:] + q[:1])):
            s.face([(*c, z), (*d, z), (*d, z + h), (*c, z + h)], m); s.face([(*c, z + h), (*d, z + h), (*b, z + h), (*a, z + h)], m); s.face([(*a, z), (*b, z), (*d, z), (*c, z)], m)
    def lathe(s, prof, m, n=16, x=0, y=0, z=0, a0=0, a1=TAU, flip=False, ry=1):
        whole = abs(a1 - a0 - TAU) < 1e-6; k = n if whole else n + 1
        s.grid([[(x + r * math.cos(a0 + (a1 - a0) * i / n), y + ry * r * math.sin(a0 + (a1 - a0) * i / n), z + h) for i in range(k)] for r, h in prof], m, whole, flip)
    def dome(s, r, h, m, n=24, rings=7, x=0, y=0, z=0, top=.0, **k): s.lathe([(max(top, r * math.cos(i / rings * PI / 2)), h * math.sin(i / rings * PI / 2)) for i in range(rings + 1)], m, n, x, y, z, **k)
    def column(s, x, y, z, h, r, m, n=10, rich=True):
        s.box(x, y, z, r * 2.7, r * 2.7, h * .035, m)
        s.lathe([(r * 1.25, h * .035), (r * 1.25, h * .055), (r, h * .07), (r * .86, h * .9), (r * .9, h * .905)] + ([(r * .95, h * .915), (r * 1.35, h * .965)] if rich else [(r * 1.2, h * .965)]), m, n, x, y, z)
        s.box(x, y, z + h * .965, r * 2.8, r * 2.8, h * .035, m, under=True)
    def tri(s, x, y, z, w, d, h, m, roof=None, out=.35):  # pediment or gable, its face at y, running back by d
        r = roof or m; a, b, c = (x - w / 2, z), (x + w / 2, z), (x, z + h)
        s.face([(a[0], y, z), (b[0], y, z), (x, y, z + h)], m); s.face([(b[0], y + d, z), (a[0], y + d, z), (x, y + d, z + h)], m)
        k, t = math.hypot(w / 2, h), .3
        for sx in (-1, 1):
            e = x + sx * (w / 2 + out); ez = z - out * h / (w / 2); P = [(e, y - out, ez + t), (x, y - out, z + h + t), (x, y + d + out, z + h + t), (e, y + d + out, ez + t)]; Q = [(p[0], p[1], p[2] - t) for p in P]
            s.face(P if sx < 0 else P[::-1], r)
            s.face([Q[0], P[0], P[1], Q[1]] if sx < 0 else [Q[1], P[1], P[0], Q[0]], m); s.face([Q[3], P[3], P[0], Q[0]] if sx < 0 else [Q[0], P[0], P[3], Q[3]], m)
            s.face(Q[::-1] if sx < 0 else Q, m)
    def spire(s, x, y, z, r, h, m, n=8, a=PI / 8):
        q = ngon(r, n, x, y, a)
        for c, d in zip(q, q[1:] + q[:1]): s.face([(*c, z), (*d, z), (x, y, z + h)], m)
    def cross(s, x, y, z, h, m, t=None): t = t or h * .09; s.box(x, y, z, t, t, h, m); s.box(x, y, z + h * .6, h * .56, t, t, m, under=True)
    # An opening laid on a wall: a surround that stands out, and what fills it.
    def win(s, x, z, w, h, fill, trim=None, arch='', rim=.18, out=.12, y=0, n=5, bars=0, deep=0):
        q = [(x + a, z + b) for a, b in shape(w, h, arch, n)]
        s.face([(a, y - .03, b) for a, b in q], fill)
        if trim:
            o = [(a, b) for a, b in offset(q, rim)]
            for (a, b), (c, d) in zip(zip(q, q[1:] + q[:1]), zip(o, o[1:] + o[:1])):
                s.face([(c[0], y - out, c[1]), (d[0], y - out, d[1]), (b[0], y - out, b[1]), (a[0], y - out, a[1])], trim)
                s.face([(c[0], y, c[1]), (d[0], y, d[1]), (d[0], y - out, d[1]), (c[0], y - out, c[1])], trim)
                s.face([(a[0], y - out, a[1]), (b[0], y - out, b[1]), (b[0], y, b[1]), (a[0], y, a[1])], trim)
            if bars:
                for i in range(1, bars + 1): s.box(x - w / 2 + w * i / (bars + 1), y - .07, z, .09, .08, h * (1 if not arch else .8), trim)
                s.box(x, y - .07, z + h * .55, w, .08, .09, trim)
    def row(s, x0, x1, step, z, w, h, fill, trim=None, **k):
        n = max(1, round((x1 - x0) / step))
        for i in range(n): s.win(x0 + (x1 - x0) * (i + .5) / n, z, w, h, fill, trim, **k)
    def steps(s, x, y, w, n, rise, run, m, z=0, sides=True):  # going up from y towards +Y
        for i in range(n): s.box(x, y + (i + n) / 2 * run, z + i * rise, w, (n - i) * run, rise, m)
    def rail(s, pts, z, m, h=1, gap=2.5, t=.07):  # a balustrade along points
        for a, b in zip(pts, pts[1:]):
            c = s.side(a, b); c.box(c.L / 2, 0, z + h - t, c.L, t, t, m, under=True); k = max(1, round(c.L / gap))
            for i in range(k + 1): c.box(c.L * i / k, 0, z, t, t, h, m)
    def beam(s, a, b, t, m, n=4):  # a straight bar between two points
        a, b = Vector(a), Vector(b); d = (b - a).normalized(); u = d.cross(Vector((0, 0, 1)) if abs(d.z) < .95 else Vector((1, 0, 0))).normalized(); w = d.cross(u)
        r = [[tuple(p + (u * math.cos(k / n * TAU + PI / 4) + w * math.sin(k / n * TAU + PI / 4)) * t * .7) for k in range(n)] for p in (a, b)]; s.grid(r, m, True, True)
    def statue(s, x, y, z, h, m, yaw=0, arm=0):  # a robed figure
        c = s.at(x, y, z, yaw, h / 1.8); c.lathe([(.3, 0), (.26, .5), (.2, .95), (.26, 1.35), (.12, 1.5), (.07, 1.53)], m, 7, ry=.8); c.lathe([(.02, 1.5), (.11, 1.58), (.12, 1.68), (.08, 1.78), (.01, 1.81)], m, 6)
        if arm: c.beam((.2, 0, 1.38), (.45, -.15, 1.38 + arm), .1, m)
        else: c.beam((.24, 0, 1.35), (.15, -.25, 1.0), .1, m); c.beam((-.24, 0, 1.35), (-.15, -.25, 1.0), .1, m)
    def done(s, name='masse', weld=False):
        o = mesh(s.v, s.f, *s.mats, name=name, index=s.mi)
        if weld: b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-4); b.to_mesh(o.data); b.free()
        return o

# What things are made of; materials.js and monuments-view.js know these names.
def M(group): return lambda c=0xffffff: mat(group, c)
plain, stone, metal, glass, glow, copper, lattice, pierced, ribbon, black, stained, concrete, brick, gold = map(M, ('body', 'pierre', 'metal', 'verre', 'glow', 'cuivre', 'trame', 'percee', 'ruban', 'noire', 'vitrail', 'beton', 'brique', 'dore'))
GREY, PALE, LIME, DARKS, COPPER, SLATE, INK, WHITE = 0xaaa69b, 0xd8d3c6, 0xc3bba8, 0x77736b, 0x74ab97, 0x4b5057, 0x22262b, 0xf1efe9
