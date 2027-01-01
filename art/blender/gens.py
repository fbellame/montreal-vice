# People, in pieces that turn around their joints: the player, the contacts of
# the missions and the passers-by share them. Each piece is modelled around its
# own joint; the game puts them together (src/jeu/corps.js).
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from atelier import *
V3 = Vector
WHITE = lambda g: mat(g, 0xffffff)

# Colour by place: f(x, y, z) gives a multiplier for each vertex.
def tint(o, f):
    me = o.data; a = me.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(me.vertices): a.data[i].color = (*f(*v.co), 1)
    return o
def near(p, q, r): return max(0, 1 - math.sqrt(sum(((a - b) / k) ** 2 for a, b, k in zip(p, q, r))))
def ease(t): t = min(1, max(0, t)); return t * t * (3 - 2 * t)

# ——— The head. Its joint is the foot of the neck; eyes at .214, crown at .345.
EYE = (.034, .0805, .213)
def head_field(step=.0036, grow=0):
    c = Clay((-.13, -.18, -.06), (.13, .16, .42), step)
    c.add(c.ball((0, -.014, .238), (.085, .107, .106)), .01)
    c.add(c.cone((0, .024, .19), (0, .046, .112), .069, .041), .05)
    c.add(c.ball((0, .012, .14), (.064, .07, .05)), .035)
    for s in (-1, 1): c.add(c.ball((s * .043, .058, .176), (.026, .026, .022)), .03)
    c.add(c.ball((0, .078, .243), (.054, .02, .014)), .022)
    c.add(c.ball((0, .079, .094), (.021, .019, .016)), .022)
    if not grow:
        for s in (-1, 1): c.carve(c.ball((s * .034, .104, .213), (.021, .018, .0125)), .012)
        for s in (-1, 1):  # upper and lower lids
            e = c.ball((s * EYE[0], EYE[1] + .0006, EYE[2]), .0178); c.add(np.maximum(e, EYE[2] + .0048 - c.Z), .003); c.add(np.maximum(e, c.Z - EYE[2] + .0082), .003)
        c.add(c.cone((0, .094, .22), (0, .121, .172), .0075, .0125), .012)
        for s in (-1, 1): c.add(c.ball((s * .0115, .108, .165), (.0085, .011, .008)), .008)
        c.add(c.ball((0, .088, .134), (.03, .02, .02)), .016)
        c.add(c.ball((0, .1045, .1385), (.0235, .009, .0052)), .004); c.add(c.ball((0, .1035, .1275), (.0195, .0095, .0062)), .004)
        c.carve(c.ball((0, .1155, .1332), (.026, .006, .0014)), .003)
        for s in (-1, 1): c.add(c.ball((s * .087, -.006, .198), (.0095, .02, .032)), .007); c.carve(c.ball((s * .1, .001, .2), (.007, .011, .019)), .006)
    c.add(c.cone((0, -.022, -.05), (0, -.012, .13), .051, .046), .022)
    return c
def face(x, y, z):
    lips = near((x, y, z), (0, .106, .133), (.03, .02, .0145)); lips = ease(lips * 3)
    cheek = ease(near((abs(x), y, z), (.045, .075, .17), (.035, .05, .03)) * 1.4)
    socket = ease(near((abs(x), y, z), (.034, .09, .214), (.027, .03, .018)) * 1.6)
    return tuple(1 - a * lips - b * cheek - c * socket for a, b, c in ((.2, .02, .16), (.48, .12, .22), (.42, .12, .22)))
def head(tris): return tint(head_field().solid(WHITE('peau'), tris), face)
# Hair and beards follow the skull a little way out, kept where they grow.
def shell(out, keep, tris, group='cheveux', k=.012, wave=.0025, extra=None, step=.0045):
    c = head_field(step, 1); c.d = c.d - out
    c.d = c.d + wave * (np.sin(c.X * 170 + c.Z * 60) * np.sin(c.Y * 90 + 2 * np.sin(c.Z * 70)))
    c.carve(-keep(c), k)
    if extra: extra(c)
    return c.solid(WHITE(group), tris)
def hairline(c, front=.292, side=.205, back=.1):
    # The lower edge rises towards the forehead and dips behind the ears.
    a = np.clip((c.Y + .03) / .1, 0, 1); b = np.clip((-.02 - c.Y) / .07, 0, 1)
    z = side + (front - side) * a * a * (3 - 2 * a) + (back - side) * b * b * (3 - 2 * b)
    return z - c.Z
def court(tris): return shell(.012, hairline, tris, extra=lambda c: [c.add(c.ball((.02, .06, .325), (.066, .044, .026)), .02), c.add(c.ball((-.015, -.01, .345), (.07, .08, .022)), .02)])
def long(tris):
    def fall(c):
        for s in (-1, 1): c.add(c.cone((s * .078, -.012, .27), (s * .088, -.03, .02), .026, .022, 1.7), .02)
        c.add(c.cone((0, -.075, .25), (0, -.085, -.03), .084, .074, .62), .03); c.add(c.ball((.03, .062, .318), (.06, .04, .024)), .02)
        c.d = c.d + .0022 * np.sin(c.X * 260 + 3 * np.sin(c.Z * 25))
    return shell(.013, hairline, tris, extra=fall)
def chignon(tris): return shell(.009, lambda c: hairline(c, .29, .2, .11), tris, extra=lambda c: [c.add(c.ball((0, -.1, .345), (.05, .046, .043)), .012), c.add(c.ball((0, .055, .318), (.07, .03, .02)), .02)])
def frise(tris): return shell(.032, lambda c: hairline(c, .3, .2, .12), tris, k=.02, wave=.006)
def cheeks(c):  # the area of a full beard: under the cheekbones, around the mouth
    y = np.clip((c.Y - .02) / .07, 0, 1); top = .2 - .052 * y
    d = np.maximum(c.Z - top, -.012 - c.Y); mouth = c.ball((0, .11, .134), (.031, .04, .015))
    return np.maximum(np.maximum(d, .055 - c.Z), -mouth)
def beard(tris): return shell(.011, cheeks, tris, k=.008, extra=lambda c: c.add(c.ball((0, .072, .075), (.036, .03, .026)), .02), step=.004)
def under(f):  # the same hair, without what a hat would hide
    def cut_(tris):
        o = f(tris); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, 0, .288), plane_no=(0, 0, 1), clear_outer=True); b.to_mesh(o.data); b.free(); return o
    return cut_
def moustache(tris):
    c = Clay((-.06, .06, .11), (.06, .15, .18), .0022)
    for s in (-1, 1): c.add(c.cone((s * .005, .111, .1505), (s * .031, .0955, .1405), .0092, .0042), .006)
    return c.solid(WHITE('cheveux'), tris)
def brow():  # one, on the right; its joint is its middle
    return tube([(-.017, .0005, -.0012), (-.004, .0025, .0022), (.008, .001, .002), (.018, -.005, -.0022)], [.0032, .004, .0036, .0016], WHITE('cheveux'), 6)
def eye():
    def ball(r, y, m, n, cap=math.pi): return lathe([(max(1e-4, math.sin(a) * r), math.cos(a) * r) for a in np.linspace(0, cap, 7)], m, n, (0, y, 0), (-math.pi / 2, 0, 0), caps=False)
    return [ball(.0152, 0, WHITE('blanc'), 14), ball(.0156, 0, WHITE('iris'), 14, .5), ball(.0159, 0, mat('body', 0x0a0808), 10, .24), box(.0032, .0152, .0036, .003, .002, .003, mat('body', 0xffffff), 0, 1)]
def mouth():  # behind the lips; the game opens it
    return [move(lathe([(1e-4, -.5), (.35, -.36), (.5, 0), (.35, .36), (1e-4, .5)], mat('body', 0x3a1214), 14), size=(1, .35, 1)), box(0, .13, .27, .62, .12, .16, mat('body', 0xf4efe6), .03, 1)]
def glasses():
    m = mat('body', 0x18171a); o = [tube([(-.016, .118, .22), (0, .122, .223), (.016, .118, .22)], .002, m, 5)]
    for s in (-1, 1):
        ring = [(s * .036 + math.cos(a) * .0235, .113 - abs(math.cos(a) * .0235 + .036) * .18 + .004, .213 + math.sin(a) * .0185) for a in np.linspace(0, math.tau, 19)]
        o += [tube(ring, .0024, m, 5, False), tube([(s * .06, .108, .217), (s * .086, .06, .216), (s * .091, -.012, .212)], .002, m, 5)]
    return o
def cap():
    c = head_field(.0045, 1); c.d = c.d - .021; c.carve(-(.272 - c.Z), .004); c.add(c.ball((0, -.01, .33), (.09, .105, .036)), .02)
    o = [c.solid(WHITE('accent'), 700), lathe([(.001, .004), (.007, .003), (.008, 0)], WHITE('accent'), 8, (0, -.012, .372))]
    v, f = [], []; n = 12
    for k, dz in ((0, .005), (1, 0)):
        for j in range(5):
            for i in range(n + 1):
                a = (i / n - .5) * 2.0; r = j / 4; x = math.sin(a) * (.093 + .004 * r); y = .012 + math.cos(a) * .1 + r * .085 * math.cos(a) ** .7; v.append((x, y, .281 - r * .016 - (x / .1) ** 2 * .02 + dz))
    w = n + 1
    for k in (0, 1):
        for j in range(4):
            for i in range(n): q = k * 5 * w + j * w + i; f.append((q, q + 1, q + w + 1, q + w) if not k else (q, q + w, q + w + 1, q + 1))
    f += [(4 * w + i, 4 * w + i + 1, 9 * w + i + 1, 9 * w + i) for i in range(n)]
    return o + [tint(normals(mesh(v, f, WHITE('accent'))), lambda x, y, z: (.78,) * 3)]
def tuque():
    c = head_field(.0045, 1); c.d = c.d - .021; c.d = c.d + .0016 * np.sin(np.arctan2(c.X, c.Y) * 34); c.carve(-(.27 - c.Z), .004); c.add(c.ball((0, -.014, .345), (.08, .092, .046)), .03)
    ring = [(math.cos(a) * .1, -.008 + math.sin(a) * .122, .283 - .008 * math.cos(a - math.pi / 2)) for a in np.linspace(0, math.tau, 37)]
    pom = Clay((-.05, -.06, .37), (.05, .04, .47), .004); pom.add(pom.ball((0, -.014, .415), .03), .001); pom.d = pom.d + .003 * np.sin(pom.X * 420) * np.sin(pom.Y * 420) * np.sin(pom.Z * 420)
    return [c.solid(WHITE('accent'), 900), tube(ring, .0205, mat('body', 0xf1ece0), 9, False), pom.solid(mat('body', 0xf1ece0), 260)]

# ——— The body. Joints: hips .75 above the ground, shoulders and neck from there.
def folds(c, k=.0026): c.d = c.d + k * np.sin(c.Z * 62 + 5 * np.sin(c.X * 9 + 1) + c.Y * 14) * np.exp(-((c.Z - .1) / .14) ** 2); return c
def chest_field(step=.0085, grow=0):
    c = Clay((-.3, -.22, -.13), (.3, .24, .7), step)
    c.add(c.cone((0, -.006, -.06), (0, .002, .2), .184, .147, .72), .02); c.add(c.cone((0, .004, .26), (0, 0, .42), .166, .172, .68), .07)
    c.add(c.cone((-.128, -.008, .478), (.128, -.008, .478), .066, .066, .98), .06); c.add(c.cone((0, -.014, .47), (0, -.018, .575), .1, .06), .06)
    for s in (-1, 1): c.add(c.ball((s * .075, .075, .4), (.075, .045, .062)), .05); c.add(c.ball((s * .172, -.006, .485), (.056, .058, .056)), .04)
    c.d = c.d - grow; return c
def shirt(tris, grow=0):
    c = folds(chest_field(grow=grow)); c.keep(c.slab((0, 0, .26), (.4, .3, .315), .004), .006); c.carve(c.cone((0, .0, .575), (0, .04, .67), .054, .08), .008)
    ring = [(math.cos(a) * .058, -.014 + math.sin(a) * .063, .57 - .014 * math.sin(a)) for a in np.linspace(0, math.tau, 21)]
    return [c.solid(WHITE('haut'), tris), tint(tube(ring, .0085, WHITE('haut'), 6, False), lambda *p: (.8,) * 3)]
def hips(tris):
    c = Clay((-.22, -.2, -.16), (.22, .2, .1), .008)
    c.add(c.cone((0, -.006, -.03), (0, -.004, .05), .14, .128, .74), .02)
    for s in (-1, 1): c.add(c.cone((s * .078, 0, -.02), (s * .092, 0, -.12), .086, .083, 1), .04); c.add(c.ball((s * .06, -.048, -.04), (.066, .058, .062)), .04)
    c.keep(c.slab((0, 0, -.04), (.4, .3, .115), .01), .01); return c.solid(WHITE('bas'), tris)
def sleeve(tris):
    c = Clay((-.1, -.1, -.36), (.1, .1, .1), .006); c.add(c.ball((0, 0, 0), .054), .01); c.add(c.cone((0, 0, -.01), (0, -.004, -.33), .053, .05), .03)
    c.d = c.d + .0016 * np.sin(c.Z * 80 + c.X * 30); c.keep(c.slab((0, 0, -.1), (.2, .2, .185), .002), .003); return c.solid(WHITE('haut'), tris)
def forearm(tris, group='avant'):
    c = Clay((-.08, -.08, -.28), (.08, .08, .06), .0055); c.add(c.ball((0, -.002, 0), .044), .01); c.add(c.cone((0, 0, -.02), (0, .004, -.225), .0435, .0315), .03); return c.solid(WHITE(group), tris)
def hand(tris):  # palm towards the thigh, thumb forward
    c = Clay((-.06, -.08, -.42), (.06, .1, -.19), .0034); c.add(c.cone((0, .003, -.2), (0, .003, -.25), .026, .024), .01); c.add(c.slab((0, .002, -.279), (.0125, .034, .038), .012), .014)
    for i, (y, l) in enumerate([(.027, .062), (.0095, .07), (-.0085, .066), (-.026, .052)]):
        a = (0, y, -.312); b = (-.004, y * 1.05, -.312 - l * .55); e = (-.016, y * 1.02, -.312 - l); c.add(c.cone(a, b, .0092, .0084), .005); c.add(c.cone(b, e, .0084, .0068), .003)
    c.add(c.cone((-.004, .03, -.262), (-.012, .056, -.3), .0125, .0098), .012); c.add(c.cone((-.012, .056, -.3), (-.017, .058, -.325), .0096, .0076), .004)
    return c.solid(WHITE('peau'), tris)
def thigh(tris, top=.02):
    c = Clay((-.13, -.13, -.44), (.13, .13, .12), .0075); c.add(c.cone((0, 0, top), (0, .006, -.36), .086, .061), .02); c.add(c.ball((0, .008, -.36), .062), .02)
    c.d = c.d + .002 * np.sin(c.Z * 70 + c.Y * 40) * np.exp(-((c.Z + .33) / .06) ** 2); return c.solid(WHITE('bas'), tris)
def shin(tris):
    c = Clay((-.1, -.12, -.39), (.1, .12, .08), .007); c.add(c.ball((0, .004, 0), .06), .01); c.add(c.cone((0, -.004, -.02), (0, -.004, -.3), .058, .05), .03); c.add(c.ball((0, -.018, -.1), (.05, .052, .08)), .03)
    c.d = c.d + .0028 * np.sin(c.Z * 95 + c.X * 25) * np.exp(-((c.Z + .29) / .07) ** 2); c.keep(c.slab((0, 0, -.1), (.2, .2, .222), .006), .008); return c.solid(WHITE('bas'), tris)
def shoe(tris):  # joint at the ankle, ground at −.055
    c = Clay((-.08, -.12, -.07), (.08, .22, .09), .0048); c.add(c.cone((0, -.012, .05), (0, -.014, -.005), .043, .044), .01); c.add(c.cone((0, -.03, -.012), (0, .09, -.022), .042, .036, 1), .03); c.add(c.ball((0, .118, -.022), (.043, .06, .032)), .03)
    c.keep(c.slab((0, .04, .02), (.2, .3, .058), .005), .004)
    sole = Clay((-.08, -.12, -.08), (.08, .22, 0), .0048); sole.add(sole.cone((0, -.034, -.042), (0, .122, -.042), .044, .048), .01); sole.keep(sole.slab((0, .04, -.042), (.2, .3, .0135), .004), .003)
    lace = [box(0, .052 + i * .019, .0245 - i * .0085, .046, .006, .006, mat('body', 0xf4efe4), .002, 1, (-.4, 0, 0)) for i in range(4)] if tris > 300 else []
    return [c.solid(WHITE('soulier'), tris), sole.solid(mat('body', 0xf1ede2), tris // 3), *lace]

# ——— What the contacts wear
def apron():
    c = chest_field(.007, .012); c.d = np.maximum(np.maximum(np.maximum(np.abs(c.X) - np.where(c.Z > .24, .105 + np.clip(.42 - c.Z, 0, 1) * .1, .15), .02 - c.Y), np.maximum(c.Z - .43, -.09 - c.Z)), c.d)
    low = Clay((-.2, .0, -.34), (.2, .2, .02), .008); low.add(low.cone((0, -.01, .04), (0, .0, -.4), .192, .2, .72), .01); low.d = np.maximum(np.maximum(low.d, np.abs(low.X) - .152), np.maximum(np.maximum(.05 - low.Y, low.Z), -.31 - low.Z)); m = mat('body', 0xf1e8d6)
    o = [c.solid(m, 900), low.solid(m, 400), box(0, .148, .08, .17, .014, .1, mat('body', 0xd6c8ad), .005, 1)]
    for s in (-1, 1): o.append(tube([(s * .09, .122, .42), (s * .082, .098, .48), (s * .066, .03, .545), (s * .05, -.06, .55)], .009, m, 5))
    return o
def vest():
    c = chest_field(.007, .013); arm = np.minimum(*[c.ball((s * .222, 0, .45), (.075, .12, .13)) for s in (-1, 1)]); neck = c.cone((0, .03, .45), (0, .05, .63), .03, .11)
    c.d = np.maximum(np.maximum(c.d, np.maximum(c.Z - .54, .0 - c.Z)), np.maximum(-arm, -neck)); o = c.solid(WHITE('body'), 2600)
    def paint(x, y, z):
        band = abs(z - .14) < .024 or abs(abs(x) - .092) < .019 and z > .14
        return srgb(0xf4f0c8) if band else srgb(0xf2651a)
    return tint(o, paint)
def scarf():
    ring = [(math.cos(a) * (.076 + .006 * math.sin(3 * a)), -.004 + math.sin(a) * .08, .572 + .01 * math.sin(2 * a + 1)) for a in np.linspace(0, math.tau, 31)]
    c = Clay((-.02, .02, .2), (.13, .22, .64), .006); c.add(c.cone((.03, .078, .565), (.055, .132, .42), .032, .03, .5), .01); c.add(c.cone((.055, .132, .42), (.064, .14, .28), .031, .036, .42), .01); c.d = c.d + .002 * np.sin(c.X * 170); c.keep(c.slab((.05, .1, .43), (.2, .2, .155), .003), .004)
    return [tube(ring, .031, WHITE('accent'), 9, False), tube([(x, y * .97, z - .03) for x, y, z in ring], .028, WHITE('accent'), 8, False), c.solid(WHITE('accent'), 420)]

def pieces():
    P = {'tete': lambda: head(3000), 'court': lambda: court(1300), 'long': lambda: long(1900), 'chignon': lambda: chignon(1400), 'frise': lambda: frise(1200), 'court-bas': lambda: under(court)(1300), 'long-bas': lambda: under(long)(1900), 'barbe': lambda: beard(1000), 'moustache': lambda: moustache(260), 'sourcil': brow, 'oeil': eye, 'bouche': mouth, 'lunettes': glasses, 'casquette': cap, 'tuque': tuque,
        'torse': lambda: shirt(1500), 'bassin': lambda: hips(500), 'bras': lambda: sleeve(420), 'avant-bras': lambda: forearm(300), 'main': lambda: hand(620), 'cuisse': lambda: thigh(420), 'jambe': lambda: shin(420), 'pied': lambda: shoe(520), 'tablier': apron, 'dossard': vest, 'foulard': scarf}
    return {k: join(o) if isinstance(o := f(), list) else o for k, f in P.items()}
# Passers-by: the same people with far fewer triangles, whole colours per piece.
# Shirts are roomier, for so few triangles cut corners; the shin carries its shoe.
def crowd():
    def dots(o):  # eyes, painted on
        return [o] + [box(s * .034, .0985, .214, .017, .006, .009, mat('body', 0x1c1614), .003, 1) for s in (-1, 1)]
    return {'foule-tete': dots(head(340)), 'foule-court': court(130), 'foule-long': long(200), 'foule-chignon': chignon(150), 'foule-frise': frise(150), 'foule-court-bas': under(court)(130), 'foule-long-bas': under(long)(200), 'foule-casquette': cap(), 'foule-tuque': tuque(),
        'foule-torse': shirt(260, .011)[:1], 'foule-bassin': hips(90), 'foule-bras': sleeve(64), 'foule-avant': [forearm(44, 'peau'), hand(90)], 'foule-cuisse': thigh(64, -.03), 'foule-jambe': [shin(60), move(tint(join(shoe(90)), lambda *p: (.16, .15, .15)), (0, 0, -.34))]}

def assemble(P, x, avec=(), hair='court'):
    out = []
    def put(name, at, rot=(0, 0, 0), flip=False):
        o = copy(P[name]);
        if flip: o.data.transform(Matrix.Scale(-1, 4, (1, 0, 0))); o.data.flip_normals()
        out.append(move(o, (x + at[0], at[1], at[2]), rot))
    put('torse', (0, 0, .75)); put('bassin', (0, 0, .75)); n = .75 + .535
    for k in ('tete', hair, *[q for q in avec if q not in ('tablier', 'dossard', 'foulard')]): put(k, (0, 0, n))
    for k in avec:
        if k in ('tablier', 'dossard', 'foulard'): put(k, (0, 0, .75))
    put('bouche', (0, 0, 0)); move(out[-1], (-x, 0, 0)); move(out[-1], (x, .1, n + .1332), size=(.032, .02, .003))
    for s in (-1, 1):
        put('oeil', (s * EYE[0], EYE[1], n + EYE[2])); put('sourcil', (s * .036, .1, n + .2435), flip=s < 0)
        put('bras', (s * .2, 0, 1.225), (0, s * -.09, 0), s < 0); put('avant-bras', (s * .225, 0, .945), (.12, 0, 0), s < 0); put('main', (s * .225, 0, .945), (.12, 0, 0), s < 0)
        put('cuisse', (s * .092, 0, .75)); put('jambe', (s * .092, 0, .39)); put('pied', (s * .092, 0, .055), (0, 0, -s * .1))
    return out

if __name__ == '__main__':
    reset(); P = pieces(); occlude(list(P.values()), .07, low=.5); crate = Crate()
    for k, o in P.items(): crate.add(k, o, angle=50)
    F = {k: join(o) if isinstance(o, list) else o for k, o in crowd().items()}; occlude(list(F.values()), .1, low=.5)
    for k, o in F.items():
        if k in ('foule-casquette', 'foule-tuque'): thin(o, .22)
        crate.add(k, o, angle=60)
    crate.save('gens.bin')
    if '--' in sys.argv:
        show = assemble(P, -1.0, ('lunettes', 'tablier'), 'chignon') + assemble(P, -.33, ('casquette', 'moustache', 'dossard'), 'court-bas') + assemble(P, .33, ('foulard',), 'long') + assemble(P, 1.0, ('barbe', 'tuque'), 'court-bas')
        t = {k: srgb(v) for k, v in dict(peau=0xd9a379, cheveux=0x6b4a30, haut=0x51608f, bas=0x26314a, accent=0xb8262f, avant=0xd9a379, soulier=0x3a332e, blanc=0xfbf6ec, iris=0x4a3524).items()}
        studio(show, 'gens-0.png', (0, 4.6, 1.5), (0, 0, .95), (1500, 900), 62, t); studio(show, 'gens-1.png', (-.4, 1.5, 1.55), (-.05, 0, 1.45), (1500, 700), 40, t); studio(show, 'gens-2.png', (1.5, -4, 1.7), (0, 0, .95), (1500, 900), 60, t)
