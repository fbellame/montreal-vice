# Trees. First a picture of real little leaves (feuilles.webp: broad leaves, fine
# leaves, needles, bark), then crowns made of cards that carry it.
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from atelier import *
R = np.random.default_rng(7)

# ——— The picture. Four cells of 2 × 2, seen from above.
def lit(name, value):
    m = bpy.data.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*value, 1); p.inputs['Roughness'].default_value = .55; return m
def leaves(name, at, spots, outline, tones):
    # spots: x, y, height, heading, size, pitch, roll
    v, f, k = [], [], []
    for x, y, z, a, s, pitch, roll in spots:
        M = Matrix.LocRotScale(Vector((at[0] + x, at[1] + y, z)), None, None) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(pitch, 4, 'X') @ Matrix.Rotation(roll, 4, 'Y') @ Matrix.Scale(s, 4)
        n = len(v); v.append(tuple(M @ Vector((0, .45, 0)))); v += [tuple(M @ Vector((q[0], q[1], abs(q[0]) * .35))) for q in outline]
        m = len(outline); t = int(R.integers(len(tones)))
        for i in range(m): f.append((n, n + 1 + i, n + 1 + (i + 1) % m)); k.append(t)
    return mesh(v, f, *tones, name=name, index=k, smooth=False)
def half(points): return points + [(-x, y) for x, y in points[::-1] if x > 0]
MAPLE = half([(0, 0), (.1, .02), (.42, -.04), (.36, .14), (.6, .3), (.46, .4), (.5, .6), (.28, .52), (.2, .62), (.22, .82), (.1, .78), (0, 1)])
OVAL = half([(0, 0), (.17, .16), (.25, .42), (.19, .72), (0, 1)])
def picture():
    reset(); s = bpy.context.scene
    tones = [lit('t%d' % i, (v * w, v, v * u)) for i, (v, w, u) in enumerate([(.95, .97, .8), (.8, .92, .74), (.66, .9, .78), (.9, 1.0, .62), (.54, .88, .8)])]; twig = lit('twig', (.42, .33, .25))
    def disc(n, rim):  # evenly spread, on an uneven outline
        out = []
        while len(out) < n:
            a, r = R.random() * math.tau, math.sqrt(R.random())
            out.append((a, r * rim * (.86 + .14 * math.sin(a * 5 + 1) * math.sin(a * 3))))
        return out
    spots = [(math.cos(a) * r, math.sin(a) * r, .1 + .35 * R.random() * (1.1 - r), a - math.pi / 2 + R.normal(0, .7), .13 + .06 * R.random(), R.normal(0, .4), R.normal(0, .4)) for a, r in disc(330, .82)]
    leaves('maple', (0, 0), spots, MAPLE, tones)
    spots = []
    for a, r in disc(135, .7):  # compound leaves: pairs along a stalk
        h, x, y, z, L = a + R.normal(0, .8), math.cos(a) * r, math.sin(a) * r, .1 + .3 * R.random(), .3 + .1 * R.random()
        for i in range(9):
            t = i / 8 * L; bend = h + (t - .15) * .8; px, py = x + math.cos(bend) * t, y + math.sin(bend) * t
            for side in (-1, 1): spots.append((px, py, z - t * .2, bend - math.pi / 2 + side * 1.0, .1 + .025 * R.random(), R.normal(0, .3), R.normal(0, .3)))
    spots = [q for q in spots if math.hypot(q[0], q[1]) < .85]
    leaves('fine', (2, 0), spots, OVAL, tones)
    for c in (0, 2):
        for i in range(9):
            a = i / 9 * math.tau + .2; tube([(c, 0, .02), (c + math.cos(a) * .35, math.sin(a) * .35, .05), (c + math.cos(a + .2) * .68, math.sin(a + .2) * .68, .06)], [.016, .011, .004], twig, 5)
    needles = []  # a flat branch of spruce, from the foot of its cell to the top
    def spray(x, y, a, L, z):
        n = int(L * 85)
        for i in range(n):
            t = i / n * L
            for side in (-1, 1): needles.append((x + math.cos(a) * t, y + math.sin(a) * t, z + .02 * R.random(), a - math.pi / 2 + side * (.75 + .25 * R.random()), .085 + .03 * R.random(), R.normal(0, .3), 0))
        tube([(2 + x - 2, 2 + y, z), (x + math.cos(a) * L, 2 + y + math.sin(a) * L, z)], [.012, .004], twig, 4)
    spray(0, -.94, math.pi / 2, 1.8, .1)
    for i in range(13):
        y = -.8 + i * .125; L = .86 * (1 - i / 14) ** .8
        for side in (-1, 1):
            a = math.pi / 2 - side * (1.0 - i * .02); spray(0, y, a, L, .06)
            for k in (.35, .62): spray(math.cos(a) * L * k, y + math.sin(a) * L * k, a + side * .6, L * .36, .05); spray(math.cos(a) * L * k, y + math.sin(a) * L * k, a - side * .6, L * .36, .05)
    needles = [q for q in needles if abs(q[0]) < .9 and abs(q[1]) < .9]
    leaves('needles', (0, 2), needles, [(-.06, 0), (.06, 0), (.045, .7), (0, 1), (-.045, .7)], tones)
    # Bark: long broken ridges.
    n = 220; g = np.linspace(-1, 1, n + 1); X, Y = np.meshgrid(g, g); H = np.zeros_like(X)
    for i in range(7):
        f = 7 + i * 5; H += np.abs(np.sin(X * f * .5 * math.pi + 1.3 * np.sin(Y * (1.7 + i * .8) * math.pi + i) + i * 2.1)) / (1 + i * .5)
    H = H / H.max() * .16; q = n + 1; ix = np.arange(n * q).reshape(n, q)[:, :-1].reshape(-1)
    mesh(np.stack([X + 2, Y + 2, H], -1).reshape(-1, 3).tolist(), np.stack([ix, ix + 1, ix + q + 1, ix + q], -1).tolist(), lit('bark', (.8, .76, .72)))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 4; cam.location = (1, 1, 5); s.camera = cam
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); bpy.context.collection.objects.link(sun); sun.data.energy = 2.1; sun.data.angle = .3; sun.rotation_euler = (.5, .35, 0)
    s.world.use_nodes = True; b = s.world.node_tree.nodes.get('Background') or s.world.node_tree.nodes.new('ShaderNodeBackground'); b.inputs[0].default_value = (1, 1, 1, 1); b.inputs[1].default_value = .62
    o = s.world.node_tree.nodes.get('World Output') or s.world.node_tree.nodes.new('ShaderNodeOutputWorld'); s.world.node_tree.links.new(b.outputs[0], o.inputs[0])
    s.cycles.samples = 256; s.render.film_transparent = True; s.render.resolution_x = s.render.resolution_y = 2048
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.filepath = os.path.join(CACHE, 'feuilles-brut.png'); bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(s.render.filepath); px = np.empty(2048 * 2048 * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(1024, 2, 1024, 2, 4)
    a = px[..., 3:]; w = a.sum((1, 3)); rgb = (px[..., :3] * a).sum((1, 3)) / np.maximum(w, 1e-4); a = w / 4
    # Bleed colour under the transparent parts: no dark outline when seen from afar.
    c, m = rgb * a, a.copy()
    for _ in range(40):
        c2 = sum(np.roll(c, d, x) for d in (-1, 1) for x in (0, 1)) / 4 + c; m2 = sum(np.roll(m, d, x) for d in (-1, 1) for x in (0, 1)) / 4 + m
        c, m = c2 / 2, m2 / 2
        rgb = np.where(a > .02, rgb, np.where(m > 1e-7, c / np.maximum(m, 1e-9), (.7, .74, .55)))
    out = bpy.data.images.new('feuilles', 1024, 1024, alpha=True); out.alpha_mode = 'CHANNEL_PACKED'; out.pixels.foreach_set(np.concatenate([rgb, a], -1).astype(np.float32).reshape(-1)); out.file_format = 'PNG'; out.filepath_raw = os.path.join(CACHE, 'feuilles.png'); out.save()

# ——— The trees. The height is one unit.
CELL = {'large': (0, 0), 'fine': (.5, 0), 'aiguilles': (0, .5), 'ecorce': (.5, .5)}
class Tree:
    def __init__(self): self.g = {'bois': [], 'feuille': []}
    def quad(self, group, P, N, C, U):  # corners in order
        for t in ((0, 1, 2), (0, 2, 3)): self.g[group].append([(P[i], N[i], C[i], U[i]) for i in t])
    def limb(self, pts, radii, n):
        P = [np.array(p, float) for p in pts]; rings = []; cx, cy = CELL['ecorce']; side = None
        for i, p in enumerate(P):
            d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; d /= np.linalg.norm(d)
            side = np.cross(d, (0, 0, 1) if abs(d[2]) < .9 else (1, 0, 0)) if side is None else side - d * (side @ d); side = side / np.linalg.norm(side); w = np.cross(side, d)
            rings.append([(p + (side * math.cos(a) + w * math.sin(a)) * radii[i], side * math.cos(a) + w * math.sin(a)) for a in (k / n * math.tau for k in range(n + 1))])
        for i in range(len(P) - 1):
            for k in range(n):
                q = [(i, k), (i, k + 1), (i + 1, k + 1), (i + 1, k)]
                uv = [(cx + .02 + .46 * b / n * min(1, radii[0] * 40), cy + .02 + .46 * ((a % 2) if len(P) > 2 else a)) for a, b in q]
                shade = [.62 + .38 * min(1, rings[a][b][0][2] * 3) if rings[a][b][0][2] < .33 else 1 - .45 * min(1, (rings[a][b][0][2] - .33) * 5) for a, b in q]
                self.quad('bois', [rings[a][b][0] for a, b in q], [rings[a][b][1] for a, b in q], [(c, c, c) for c in shade], uv)
    def card(self, at, face, up, w, h, cell, normal, shade):
        face = face / np.linalg.norm(face); r = np.cross(up, face); r = r / max(1e-6, np.linalg.norm(r)); u = np.cross(face, r); cx, cy = CELL[cell]
        c = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; P = [at + r * a * w + u * b * h for a, b in c]
        self.quad('feuille', P, [normal(p) for p in P], [(shade(p),) * 3 for p in P], [(cx + .25 + a * .245, cy + .25 + b * .245) for a, b in c])
    def store(self, crate, name):
        for group, T_ in self.g.items():
            a = [np.array([[c[k] for c in t] for t in T_], np.float32).reshape(-1, 3 if k < 3 else 2) for k in range(4)]
            crate.pack(name, group, float(np.abs(a[0]).max()), a[0], a[1], a[2], a[3])
        print('  %-18s' % name, {g: len(t) for g, t in self.g.items()})

def unit(v): v = np.array(v, float); return v / max(1e-9, np.linalg.norm(v))
def broad(seed, mid, reach, lobes, cell, fork, cards, size, far=False):
    global R
    R = np.random.default_rng(seed); t = Tree(); mid = np.array(mid, float); reach = np.array(reach, float)
    # Lobes on an uneven spiral around the crown.
    L = []
    for i in range(lobes):
        z = 1 - 2 * (i + .5) / lobes; a = i * 2.39996 + R.normal(0, .25); r = math.sqrt(1 - z * z); d = np.array((math.cos(a) * r, math.sin(a) * r, z * .95))
        L.append((mid + d * reach * (.56 + .1 * R.random()), (.4 + .12 * R.random()) * reach.mean()))
    n = 4 if far else 7; lean = R.normal(0, .008, 2); top = np.array((lean[0], lean[1], fork))
    if far: t.limb([(0, 0, 0), top, mid], [.021, .014, .006], n)
    else:
        t.limb([(0, 0, -.01), (0, 0, .03), (lean[0] * .4, lean[1] * .4, fork * .5), top, top * (1, 1, 0) + (0, 0, mid[2])], [.034, .022, .018, .0155, .008], n)
        for i, (c, r) in enumerate(L):
            s = top * (1, 1, 0) + np.array((0, 0, fork * (.92 + .5 * R.random()))) if c[2] > mid[2] - .05 else top * (1, 1, 0) + np.array((0, 0, fork * (.86 + .2 * R.random())))
            m = s + (c - s) * .5 + np.array((0, 0, .03)); e = c + (c - mid) * .35; t.limb([s, m, c, e], [.0095, .0068, .0045, .0015], 4)
            for _ in range(1): d = unit(R.normal(0, 1, 3) + (0, 0, .5)); t.limb([m + (c - m) * .5, c + d * r * .8], [.004, .001], 3)
    low = mid[2] - reach[2]
    def normal(p):
        d = (p - mid) / reach; return unit(unit(d) + (0, 0, .35))
    def shade(p):
        d = np.linalg.norm((p - mid) / reach); h = (p[2] - low) / (2 * reach[2]); return float(np.clip(.34 + .42 * min(1, d) ** 2 + .3 * h, .3, 1.05))
    for i in range(cards):
        c, r = L[i % lobes]; d = unit(R.normal(0, 1, 3)); out = unit((c - mid) / reach)
        if d @ out < -.35: d = -d
        at = c + d * r * (.55 + .4 * R.random()) ; k = size * (.8 + .4 * R.random())
        t.card(at, unit(d + R.normal(0, .45, 3)), unit(R.normal(0, 1, 3)), k, k, cell, normal, shade)
    return t
def spruce(far=False):
    global R
    R = np.random.default_rng(4); t = Tree(); t.limb([(0, 0, 0), (0, 0, .5), (0, 0, .97)], [.017, .011, .002], 4 if far else 6)
    rows, per = (7, 4) if far else (15, 7)
    for j in range(rows):
        q = j / (rows - 1); z = .13 + .8 * q ** .92; L = (.235 * (1 - q) + .03) * (1.0 if j % 2 else .9)
        for i in range(per):
            a = (i + .5 * (j % 2)) / per * math.tau + R.normal(0, .12); d = np.array((math.cos(a), math.sin(a), 0)); droop = .32 - .5 * q + R.normal(0, .06)
            along = unit(d + (0, 0, -droop)); at = np.array((0, 0, z)) + along * L * .95; w = L * (1.15 if far else .8)
            for tilt in ((0,) if far else (-.45, .45)):  # two leaves of a book
                s = np.cross(along, (0, 0, 1)); s = unit(s); f = unit(np.cross(s, along) + s * tilt)
                t.card(at, f, along, w, L, 'aiguilles', lambda p: unit((p[0] * 2.2, p[1] * 2.2, .3)), lambda p: float(np.clip(.4 + 2.2 * math.hypot(p[0], p[1]) + .25 * p[2], .36, 1)))
    for a in (0, math.pi / 2): t.card(np.array((0, 0, .945)), np.array((math.cos(a), math.sin(a), 0)), np.array((0, 0, 1)), .035, .06, 'aiguilles', lambda p: unit((p[0], p[1], .5)), lambda p: 1.0)
    return t

if __name__ == '__main__':
    if 'sans-image' not in sys.argv: picture()
    crate = Crate()
    kinds = {'erable': (11, (0, 0, .63), (.33, .33, .34), 13, 'large', .3), 'orme': (23, (0, 0, .69), (.41, .41, .28), 14, 'large', .36), 'fevier': (35, (0, 0, .62), (.29, .29, .36), 13, 'fine', .3), 'pommetier': (47, (0, 0, .6), (.42, .42, .36), 11, 'fine', .22)}
    for name, k in kinds.items():
        broad(*k, 190, .092).store(crate, name); broad(*k, 44, .165, far=True).store(crate, name + '-loin')
    spruce().store(crate, 'epinette'); spruce(True).store(crate, 'epinette-loin')
    crate.save('arbres.bin')
