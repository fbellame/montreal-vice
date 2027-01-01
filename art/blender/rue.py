# Street furniture: lamps, poles, traffic lights, stops. The foot is at the origin.
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from atelier import *
B = lambda c: mat('body', c)

def lamp():  # cobra head, arm towards +Y
    m = B(0x3a4241); o = [lathe([(.17, 0), (.17, .04), (.14, .07), (.13, .62), (.1, .72), (.075, .78), (.062, 3.5), (.045, 6.35), (.05, 6.4)], m, 12, caps=False), box(0, -.128, .36, .1, .012, .24, B(0x2a302f), .004, 1)]
    for a in range(4): o.append(cylinder((math.cos(a * math.pi / 2 + .78) * .15, math.sin(a * math.pi / 2 + .78) * .15, .06), .016, .05, B(0x8d9390), 6))
    o.append(tube([(0, 0, 6.2), (0, .1, 6.5), (0, .4, 6.72), (0, .9, 6.8), (0, 1.42, 6.79)], [.042, .04, .036, .032, .032], m, 8)); o.append(tube([(0, .02, 5.95), (0, .35, 6.42), (0, .62, 6.75)], .014, m, 5))
    c = Clay((-.2, 1.3, 6.6), (.2, 2.15, 6.92), .016); c.add(c.cone((0, 1.42, 6.785), (0, 1.62, 6.775), .05, .1, 1), .03); c.add(c.ball((0, 1.72, 6.76), (.14, .32, .085)), .05); c.keep(c.slab((0, 1.7, 6.82), (.3, .6, .115), .01), .01); o.append(c.solid(m, 320))
    return o
def lantern():
    m = B(0x1b1e20); o = [lathe([(.2, 0), (.2, .06), (.17, .1), (.165, .5), (.13, .58), (.12, .7), (.085, .78), (.095, .83), (.06, .88), (.052, 1.6), (.046, 3.5), (.07, 3.54), (.07, 3.6), (.05, 3.64), (.12, 3.72), (.15, 3.75), (.15, 3.78)], m, 16, caps=False)]
    for i in range(8): a = i / 8 * math.tau; o.append(tube([(math.cos(a) * .172, math.sin(a) * .172, .12), (math.cos(a) * .167, math.sin(a) * .167, .48)], .012, m, 4))
    for i in range(6): a = i / 6 * math.tau; o.append(tube([(math.cos(a) * .15, math.sin(a) * .15, 3.77), (math.cos(a) * .215, math.sin(a) * .215, 4.26)], .013, m, 5))
    return o + [lathe([(.225, 4.24), (.245, 4.26), (.24, 4.3), (.15, 4.42), (.07, 4.5), (.05, 4.52), (.05, 4.56), (.02, 4.6), (.032, 4.65), (.001, 4.7)], m, 16, caps=False)]
def globe(): return [lathe([(.135, 3.78), (.17, 3.9), (.198, 4.1), (.2, 4.23), (.001, 4.25)], mat('body', 0xffffff), 12)]
def mast():  # weathered steel, on a pier
    m = B(0xa9a69e); arc = [(0, 2.7 * (1 - math.cos(f)), 9.4 + 1.5 * math.sin(f)) for f in np.linspace(0, 1.45, 9)]
    c = Clay((-.25, 2.2, 10.7), (.25, 3.4, 11.1), .02); c.add(c.ball((0, 2.8, 10.88), (.17, .42, .1)), .02); c.keep(c.slab((0, 2.8, 10.95), (.4, .8, .11), .01), .01)
    return [lathe([(.16, 1.4), (.16, 1.5), (.115, 1.56), (.075, 9.4)], m, 12, caps=False), tube(arc, np.linspace(.075, .045, 9), m, 8), lathe([(.1, 5.0), (.105, 5.05), (.1, 5.1)], B(0x8d8a82), 12, caps=False), c.solid(B(0x3b3f41), 260)]
def pole():  # wood, crossarm along X, transformer on +X
    w, d, g = B(0x7a5f49), B(0x5a4636), B(0x9aa0a2); o = [lathe([(.15, 0), (.145, .3), (.13, 3), (.105, 8.75), (.09, 8.8), (.001, 8.82)], w, 11, caps=False), box(0, .13, 8, 1.95, .1, .12, d, .012, 1)]
    for s in (-1, 1): o.append(tube([(s * .55, .12, 7.96), (0, .13, 7.5)], .016, g, 4))
    for x in (-.8, -.35, .8): o.append(lathe([(.012, 0), (.012, .05), (.045, .07), (.03, .1), (.045, .12), (.025, .16), (.03, .19), (.001, .2)], B(0xb8c4c2), 9, (x, .13, 8.05), caps=False))
    o += [lathe([(.001, 0), (.19, .01), (.2, .05), (.2, .66), (.21, .68), (.2, .72), (.1, .79), (.001, .8)], g, 14, (.33, 0, 6.2), caps=False), box(.14, 0, 6.6, .12, .08, .4, g, .01, 1)]
    for a in range(5): o.append(box(.33 + math.cos(a - 2) * .215, math.sin(a - 2) * .215, 6.55, .04, .02, .5, g, .004, 1, (0, 0, a - 2)))
    for x in (-.05, .07): o.append(lathe([(.02, 0), (.034, .03), (.02, .06), (.034, .09), (.012, .14)], B(0x6a3f2c), 7, (.33 + x, 0, 6.98), caps=False))
    return o + [tube([(.33, 0, 7.1), (.3, .1, 7.6), (-.35 + .8, .13, 8.0)], .008, B(0x222426), 4), box(0, -.14, 1.9, .1, .01, .16, B(0xd8d4c8), .003, 1)]
def signal():  # horizontal heads: one along X at 4.75, one along Y at 4.2
    m, d, y = B(0x3f4446), B(0x17191c), B(0xe0a92c); o = [lathe([(.16, 0), (.16, .05), (.13, .08), (.12, .5), (.075, .58), (.065, 5.3), (.07, 5.34), (.001, 5.4)], m, 12, caps=False)]
    for z, turn in ((4.75, 0), (4.2, math.pi / 2)):
        q = [box(0, 0, 0, 1.3, .035, .5, y, .05, 2), box(0, 0, 0, 1.18, .2, .36, d, .05, 2)]
        for s in (-1, 1):
            for i in (-1, 0, 1): q.append(tint_arc(i * .36, s))
        g = join(q); o.append(move(g, (0, 0, z), (0, 0, turn)))
    o.append(box(0, .1, 1.15, .1, .06, .2, y, .02, 1)); return o
def tint_arc(x, s):  # the visor over a lens
    v, f, n = [], [], 9
    for j, (y, r) in enumerate([(.09, .142), (.26, .142), (.26, .132), (.09, .132)]):
        for i in range(n + 1): a = -.35 + (math.pi + .7) * i / n; v.append((x + math.cos(a) * r, s * y, math.sin(a) * r))
    for j in range(3):
        for i in range(n): q = j * (n + 1) + i; f.append((q, q + 1, q + n + 2, q + n + 1))
    return normals(mesh(v, f, B(0x17191c)))
def stop():  # bus stop, sign facing ±Y
    m, blue, white = B(0x8f979b), B(0x1767b8), B(0xf6f6f2); o = [lathe([(.09, 0), (.09, .02), (.036, .04), (.036, 2.95), (.001, 2.97)], m, 10, caps=False), box(.27, 0, 2.6, .46, .03, .64, blue, .03, 3), box(.27, 0, 1.75, .3, .035, .42, B(0xe9ebe8), .01, 1), box(.27, 0, 1.75, .24, .04, .34, B(0x5c6a72), .005, 1)]
    for s in (-1, 1):  # a bus, front view
        y = s * .017; o += [box(.27, y, 2.7, .24, .008, .25, white, .035, 3), box(.27, y * 1.25, 2.73, .19, .008, .11, blue, .015, 1), box(.27, y, 2.385, .34, .008, .07, white, .01, 1)]
        for q in (-1, 1): o += [box(.27 + q * .075, y * 1.25, 2.61, .035, .008, .03, blue, .012, 1), box(.27 + q * .08, y, 2.565, .04, .008, .04, white, .008, 1)]
    return o

if __name__ == '__main__':
    reset(); crate = Crate(); show = []; x = 0
    for name, f, k in [('lampadaire', lamp, .13), ('lanterne', lantern, .16), ('globe', globe, 1), ('mat', mast, .2), ('poteau', pole, .12), ('feu', signal, .16), ('arret', stop, .2)]:
        o = join(f(), name); occlude([o], .5, 0, .45); crate.add(name, o, angle=40)
        if k < 1: far = copy(o); thin(far, k); crate.add(name + '-loin', far, angle=55); remove(far)
        if name == 'globe': o.hide_render = True; continue
        show.append(move(o, (x, 0, 0), (0, 0, -1.2))); x += 2.4
    crate.save('rue.bin')
    studio(show, 'rue-0.png', (5.5, 16, 4.4), (6, 0, 4.6), (1500, 900), 34); studio(show, 'rue-1.png', (9.5, 5, 5.2), (10.6, 0, 4.4), (1200, 900), 40)
