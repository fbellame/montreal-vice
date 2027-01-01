# Shared tools for the modelling scripts. Blender is Z up; here +Y is forward and
# +X right. On export this becomes the game's frame: x right, y up, −z forward.
import bpy, bmesh, gzip, json, math, os, struct, sys
import numpy as np
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'src', 'jeu', 'art')
CACHE = os.path.join(ROOT, '.cache', 'art')
os.makedirs(CACHE, exist_ok=True)
sys.dont_write_bytecode = True

# BLENDER_GPU=CUDA (or OPTIX, METAL) draws with the graphics card.
def device():
    kind = os.environ.get('BLENDER_GPU')
    if not kind: return 'CPU'
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = kind; p.get_devices()
    for d in p.devices: d.use = d.type == kind
    return 'GPU'

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = 32
    s.cycles.use_denoising = False
    s.cycles.device = device()
    s.view_settings.view_transform = 'Standard'
    s.world = bpy.data.worlds.new('w')

def srgb(h):
    c = [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c)

# A material is a group (which shader of the game draws it) and a colour.
_mats = {}
def mat(group, hex=0xffffff):
    key = '%s:%06x' % (group, hex)
    m = bpy.data.materials.get(key)
    if not m:
        m = bpy.data.materials.new(key); m.diffuse_color = (*srgb(hex), 1); m['group'] = group; m['rgb'] = srgb(hex)
    return m

def link(me, name, *mats):
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for m in mats: me.materials.append(m)
    return o

def mesh(verts, faces, *mats, name='m', smooth=True, index=None):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    o = link(me, name, *mats)
    if index: me.polygons.foreach_set('material_index', index)
    me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    return o

def activate(o):
    for q in bpy.context.selected_objects: q.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o

def bake_modifiers(o):
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    o.modifiers.clear(); o.data = me
    return o

def modify(o, kind, **k):
    m = o.modifiers.new(kind, kind)
    for a, v in k.items(): setattr(m, a, v)
    return bake_modifiers(o)

def normals(o):
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); return o

def move(o, at=(0, 0, 0), rot=(0, 0, 0), size=(1, 1, 1)):
    from mathutils import Euler
    size = (size,) * 3 if np.isscalar(size) else size
    o.data.transform(Matrix.LocRotScale(Vector(at), Euler(rot), Vector(size))); return o

# A box with soft edges: the plain cube is what makes a model look like a toy.
def box(x, y, z, w, d, h, m, r=.02, n=2, rot=(0, 0, 0), smooth=True):
    b = bmesh.new(); bmesh.ops.create_cube(b, size=1)
    bmesh.ops.scale(b, vec=(w, d, h), verts=b.verts)
    r = min(r, w * .49, d * .49, h * .49)
    if r > 0: bmesh.ops.bevel(b, geom=b.edges[:], offset=r, segments=n, profile=.5, affect='EDGES')
    me = bpy.data.meshes.new('box'); b.to_mesh(me); b.free()
    o = link(me, 'box', m); me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    return move(o, (x, y, z), rot)

# Turn a profile [(radius, height)…] around Z.
def lathe(profile, m, n=16, at=(0, 0, 0), rot=(0, 0, 0), smooth=True, caps=True):
    v = [(r * math.cos(i / n * math.tau), r * math.sin(i / n * math.tau), z) for r, z in profile for i in range(n)]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(profile) - 1) for i in range(n)]
    if caps: f += [tuple(range(n))[::-1], tuple(range((len(profile) - 1) * n, len(profile) * n))]
    return move(normals(mesh(v, f, m, smooth=smooth)), at, rot)

def cylinder(at, r, h, m, n=16, rot=(0, 0, 0), bevel=0):
    p = [(r, -h / 2), (r, h / 2)] if not bevel else [(r - bevel, -h / 2), (r, -h / 2 + bevel), (r, h / 2 - bevel), (r - bevel, h / 2)]
    return lathe(p, m, n, at, rot)

# A round tube along points, with its own radius at each.
def tube(points, radii, m, n=8, caps=True):
    P = [Vector(p) for p in points]; radii = [radii] * len(P) if np.isscalar(radii) else radii
    v, f = [], []; up = Vector((0, 0, 1)); side = None
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        if side is None:
            side = d.cross(up if abs(d.z) < .9 else Vector((1, 0, 0))).normalized()
        else: side = (side - d * side.dot(d)).normalized()
        w = side.cross(d)
        for k in range(n):
            a = k / n * math.tau; v.append(p + (side * math.cos(a) + w * math.sin(a)) * radii[i])
    for i in range(len(P) - 1):
        for k in range(n): f.append((i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k))
    if caps: f += [tuple(range(n))[::-1], tuple(range(len(P) * n - n, len(P) * n))]
    return normals(mesh([tuple(q) for q in v], f, m))

def mirror(o):
    c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c)
    c.data.transform(Matrix.Scale(-1, 4, (1, 0, 0))); c.data.flip_normals(); return c

def join(objects, name='joined'):
    objects = [o for o in objects if o and len(o.data.polygons)]
    if len(objects) == 1: objects[0].name = name; return objects[0]
    if any('tint' in o.data.color_attributes for o in objects):  # untinted pieces stay white, not black
        for o in objects:
            if 'tint' not in o.data.color_attributes: o.data.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', [1.0] * (4 * len(o.data.vertices)))
    for q in bpy.context.selected_objects: q.select_set(False)
    for o in objects: o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]; bpy.ops.object.join()
    o = objects[0]; o.name = name; return o

def copy(o, name='copy'):
    c = o.copy(); c.data = o.data.copy(); c.name = name; bpy.context.collection.objects.link(c); return c

def remove(*objects):
    for o in objects: bpy.data.objects.remove(o, do_unlink=True)

def cut(o, tool, keep=False):
    m = o.modifiers.new('cut', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = tool; m.solver = 'EXACT'
    bake_modifiers(o)
    if not keep: remove(tool)
    return o

def thin(o, ratio):
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True
    return bake_modifiers(o)

# ——— Shapes blended out of distances: bodies, faces, hair.
class Clay:
    def __init__(self, lo, hi, step):
        self.lo, self.step = np.array(lo, float), step
        n = [int((b - a) / step) + 1 for a, b in zip(lo, hi)]
        self.X, self.Y, self.Z = np.meshgrid(*[a + np.arange(k) * step for a, k in zip(lo, n)], indexing='ij')
        self.d = np.full(n, 1e3, np.float32)
    def ball(self, at, r):
        r = (r,) * 3 if np.isscalar(r) else r
        q = np.sqrt(((self.X - at[0]) / r[0]) ** 2 + ((self.Y - at[1]) / r[1]) ** 2 + ((self.Z - at[2]) / r[2]) ** 2)
        g = np.sqrt(((self.X - at[0]) / r[0] ** 2) ** 2 + ((self.Y - at[1]) / r[1] ** 2) ** 2 + ((self.Z - at[2]) / r[2] ** 2) ** 2)
        return np.where(q < 1e-4, -min(r), q * (q - 1) / np.maximum(g, 1e-6))
    def cone(self, a, b, ra, rb, flat=1):  # a rounded cone; flat squeezes it along Y
        a, b = np.array(a, float), np.array(b, float); e = b - a
        px, py, pz = self.X - a[0], self.Y - a[1], self.Z - a[2]
        t = np.clip((px * e[0] + py * e[1] + pz * e[2]) / max(1e-9, e @ e), 0, 1)
        return np.sqrt((px - t * e[0]) ** 2 + ((py - t * e[1]) / flat) ** 2 + (pz - t * e[2]) ** 2) - (ra + (rb - ra) * t)
    def slab(self, at, half, r):
        q = [np.abs(P - c) - h + r for P, c, h in zip((self.X, self.Y, self.Z), at, half)]
        return np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r
    def add(self, s, k=.03): h = np.clip(.5 + .5 * (self.d - s) / k, 0, 1); self.d = self.d * (1 - h) + s * h - k * h * (1 - h); return self
    def carve(self, s, k=.02): h = np.clip(.5 - .5 * (self.d + s) / k, 0, 1); self.d = self.d * (1 - h) - s * h + k * h * (1 - h); return self
    def keep(self, s, k=.02): return self.carve(-s, k)
    def solid(self, m, tris=None, name='clay'):
        import openvdb as vdb
        g = vdb.FloatGrid(1e3); g.copyFromArray(self.d.astype(np.float32))
        p, q = g.convertToQuads(isovalue=0.)
        o = mesh((p * self.step + self.lo).tolist(), q.tolist(), m, name=name); normals(o)
        if tris:
            n = len(o.data.polygons) * 2
            if tris < n: thin(o, tris / n)
        o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
        return o

# ——— Ambient occlusion, baked by Cycles into the vertices.
def occlude(objects, distance=.6, floor=None, low=.35):
    extra = []
    if floor is not None: extra.append(mesh([(-9, -9, floor), (9, -9, floor), (9, 9, floor), (-9, 9, floor)], [(0, 1, 2, 3)], mat('floor')))
    s = bpy.context.scene; s.world.light_settings.distance = distance; s.cycles.samples = 48
    for o in objects:
        me = o.data
        if 'ao' not in me.color_attributes: me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT')
        me.color_attributes.active_color = me.color_attributes['ao']
        for m in me.materials: m.use_nodes = True
        activate(o); bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        me['low'] = low
    remove(*extra)

# ——— Export. Each group of a model becomes one indexed mesh.
class Crate:
    def __init__(self): self.items, self.blob = {}, bytearray()
    def add(self, name, o, uv=False, angle=40, attributes=()):
        me = o.data
        me.calc_loop_triangles()
        nv, nl, nt = len(me.vertices), len(me.loops), len(me.loop_triangles)
        co = np.empty(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
        # Edges sharper than the angle stay sharp.
        me.set_sharp_from_angle(angle=math.radians(angle))
        ln = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', ln); ln = ln.reshape(-1, 3)
        lv = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', lv)
        tl = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3)
        tm = np.empty(nt, np.int32); me.loop_triangles.foreach_get('material_index', tm)
        ao = np.ones(nv, np.float32)
        if 'ao' in me.color_attributes:
            a = np.empty(nv * 4, np.float32); me.color_attributes['ao'].data.foreach_get('color', a)
            low = me.get('low', .35); ao = low + (1 - low) * np.clip(a.reshape(-1, 4)[:, 0], 0, 1)
        tint = None
        if 'tint' in me.color_attributes:
            a = np.empty(nv * 4, np.float32); me.color_attributes['tint'].data.foreach_get('color', a); tint = a.reshape(-1, 4)[:, :3]
        uvs = None
        if uv:
            a = np.empty(nl * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', a); uvs = a.reshape(-1, 2)
        scale = float(np.abs(co).max()) or 1
        groups = {}
        for t in range(len(me.materials)): groups.setdefault(me.materials[t].get('group', 'body'), []).append(t)
        for group, slots in groups.items():
            pick = np.isin(tm, slots); T = tl[pick]
            if not len(T): continue
            rgb = np.array([me.materials[t].get('rgb', (1, 1, 1)) for t in tm[pick]], np.float32)
            corner = T.reshape(-1); v = lv[corner]
            c = np.repeat(rgb, 3, 0) * ao[v][:, None]
            if tint is not None: c = c * tint[v]
            self.pack(name, group, scale, co[v], ln[corner], c, uvs[corner] if uv else None)
        print('  %-18s' % name, {g: e['t'] for g, e in self.items[name].items()})
    # One row per triangle corner; equal rows become one vertex.
    def pack(self, name, group, scale, co, normal, c, uv=None):
        # Stored as sRGB so that dark tones keep their steps.
        c = np.clip(c, 0, 1); c = np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
        p = np.round(co / scale * 32767).astype(np.int16)[:, [0, 2, 1]]; p[:, 2] *= -1
        n = np.round(np.clip(normal, -1, 1) * 127).astype(np.int8)[:, [0, 2, 1]]; n[:, 2] *= -1
        rows = [p.astype(np.int32), n.astype(np.int32), np.round(c * 255).astype(np.int32)]
        if uv is not None: rows.append(np.round(np.clip(uv, 0, 1) * 65535).astype(np.int32))
        key, idx = np.unique(np.concatenate(rows, 1), axis=0, return_inverse=True); idx = idx.reshape(-1)
        # Order of first use: the graphics card reuses more, and it packs better.
        first = np.full(len(key), len(idx)); np.minimum.at(first, idx, np.arange(len(idx))); order = np.argsort(first); rank = np.empty(len(key), int); rank[order] = np.arange(len(key)); key = key[order]; idx = rank[idx]
        e = {'n': len(key), 't': len(idx) // 3, 's': float(scale)}
        def put(a, k):
            while len(self.blob) % 4: self.blob.append(0)
            e[k] = len(self.blob); self.blob.extend(a.tobytes())
        put(key[:, 0:3].astype(np.int16), 'p'); put(key[:, 3:6].astype(np.int8), 'q'); put(key[:, 6:9].astype(np.uint8), 'c')
        if uv is not None: put(key[:, 9:11].astype(np.uint16), 'u')
        put(idx.astype(np.uint16 if len(key) < 65536 else np.uint32), 'i')
        self.items.setdefault(name, {})[group] = e
    def save(self, file):
        head = json.dumps(self.items, separators=(',', ':')).encode()
        head += b' ' * (-len(head) % 4)
        path = os.path.join(OUT, file)
        os.makedirs(OUT, exist_ok=True)
        with open(path, 'wb') as f: f.write(gzip.compress(struct.pack('<I', len(head)) + head + self.blob, 9, mtime=0))
        print(file, os.path.getsize(path) // 1024, 'Ko')

# ——— A studio picture, to judge a model without starting the game.
def studio(objects, file, eye=(4.5, 6, 2.6), look=(0, 0, .6), size=(900, 560), lens=50, tints=None):
    s = bpy.context.scene
    for m in bpy.data.materials:
        if 'rgb' not in m: continue
        m.use_nodes = True; t = m.node_tree; t.nodes.clear()
        out = t.nodes.new('ShaderNodeOutputMaterial'); p = t.nodes.new('ShaderNodeBsdfPrincipled'); t.links.new(p.outputs[0], out.inputs[0])
        g = m['group']; rgb = (tints or {}).get(g, m['rgb']); p.inputs['Base Color'].default_value = (*rgb, 1)
        a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'ao'; mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 0
        p.inputs['Roughness'].default_value = {'paint': .25, 'mirror': .06, 'body': .6}.get(g, .7)
        p.inputs['Metallic'].default_value = {'mirror': .85, 'paint': .2}.get(g, 0)
        if g == 'glow': p.inputs['Emission Color'].default_value = (*rgb, 1); p.inputs['Emission Strength'].default_value = 1.5
    for o in bpy.data.objects: o.hide_render = o not in objects
    w = s.world; w.use_nodes = True; w.node_tree.nodes.clear()
    o = w.node_tree.nodes.new('ShaderNodeOutputWorld'); b = w.node_tree.nodes.new('ShaderNodeBackground'); k = w.node_tree.nodes.new('ShaderNodeTexSky')
    try: k.sky_type = 'MULTIPLE_SCATTERING'
    except Exception: pass
    k.sun_elevation = .7; k.sun_rotation = 2.2; b.inputs[1].default_value = .12 if max(map(abs, eye)) < 30 else .035
    w.node_tree.links.new(k.outputs[0], b.inputs[0]); w.node_tree.links.new(b.outputs[0], o.inputs[0])
    w = 40 if max(map(abs, eye)) < 30 else 3000
    g = mesh([(-w, -w, 0), (w, -w, 0), (w, w, 0), (-w, w, 0)], [(0, 1, 2, 3)], mat('plain', 0x77787c))
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(c); c.data.lens = lens
    c.location = eye; c.rotation_euler = (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); s.camera = c
    s.cycles.samples = 64; s.cycles.use_denoising = False; s.cycles.max_bounces = 4; s.render.resolution_x, s.render.resolution_y = size; s.render.filepath = os.path.join(CACHE, file)
    s.render.film_transparent = False
    bpy.ops.render.render(write_still=True); remove(c, g)
    for o in bpy.data.objects: o.hide_render = False
