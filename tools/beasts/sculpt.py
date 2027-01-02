"""Makes one animal: sculpts it from forms.py, paints it, plants its fur and writes <kind>.glb.
   blender -b --python sculpt.py -- <kind> <work folder> <output folder>
Space while sculpting: x to its left side, y up, z ahead, metres; picture units (forms.py) become metres by `scale`."""
import sys, os, math
import bpy, bmesh, numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
KIND, WORK, OUT = sys.argv[sys.argv.index('--') + 1:][:3]
from forms import BEASTS
A = BEASTS[KIND]; K, MID, GND = A['scale'], A['mid'], A['ground']; rng = np.random.default_rng(7)
lerp = lambda a, b, t: a + (b - a) * t
def step(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def spot(q, s=1): return np.array([(q[2] if len(q) > 2 else 0) * s * K, (GND - q[1]) * K, (MID - q[0]) * K])
def pic(p): return MID - p[..., 2] / K, GND - p[..., 1] / K, np.abs(p[..., 0]) / K

# ---------- noise
LAT = rng.random((32, 32, 32)).astype(np.float32) * 2 - 1
def noise(p):
    i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); o = 0
    for c in range(8):
        a, b, d = c & 1, c >> 1 & 1, c >> 2
        o = o + LAT[(i[..., 0] + a) & 31, (i[..., 1] + b) & 31, (i[..., 2] + d) & 31] * np.where(a, f[..., 0], 1 - f[..., 0]) * np.where(b, f[..., 1], 1 - f[..., 1]) * np.where(d, f[..., 2], 1 - f[..., 2])
    return o

# ---------- bones
J = A['joint']; BONES = {}
if 'fore' in J:
    BONES['body'] = ([0, (GND - (J['fore'][1] + J['hind'][1]) / 2) * K, 0], None)
    for n, u in (('neck', 'body'), ('head', 'neck'), ('tail', 'body')): BONES[n] = (spot(J[n][:2]), u)
    for n, s in (('L', 1), ('R', -1)):
        for b, j, u in (('ear', 'ear', 'head'), ('upF', 'fore', 'body'), ('loF', 'knee', 'upF'), ('upB', 'hind', 'body'), ('loB', 'hock', 'upB')): BONES[b + n] = (spot(J[j], s), u + (n if u in ('upF', 'upB') else ''))
else:
    for n, (q, u) in J.items():
        if n.endswith('L'): BONES[n] = (spot(q), u); BONES[n[:-1] + 'R'] = (spot(q, -1), u)
        else: BONES[n] = (spot(q), u)
IDS = {n: i for i, n in enumerate(BONES)}

# ---------- forms: rows of slices, joined by distance fields
STEPS = 4
def spline(a, b, c, d, t): return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
class Solid: pass
def loft(f):
    """Slices given by their front/top and back/bottom edge in the picture, half width and offset to the side."""
    cuts, bones, b = [], [], 0
    for q in f['path']:
        if isinstance(q, str): b = IDS[q]
        else: cuts.append([*q, *([0] * (6 - len(q)))]); bones.append(b)
    C = np.array(cuts, float); n = len(C) - 1; g = lambda i: C[min(n, max(0, i))]; rows, bn = [], []
    for i in range(n + 1):
        for j in range(1 if i == n else STEPS): rows.append(spline(g(i - 1), g(i), g(i + 1), g(i + 2), j / STEPS)); bn.append(bones[i])
    R = np.array(rows); a = np.stack([R[:, 5] * K, (GND - R[:, 1]) * K, (MID - R[:, 0]) * K], 1); b2 = np.stack([R[:, 5] * K, (GND - R[:, 3]) * K, (MID - R[:, 2]) * K], 1)
    S = Solid(); S.c = (a + b2) / 2; d = (a - b2) / 2; S.r = np.maximum(np.linalg.norm(d, axis=1), 1e-5); S.h = d / S.r[:, None]; S.w = np.maximum(R[:, 4] * K, 1e-4); S.m = np.stack([S.h[:, 0], -S.h[:, 2], S.h[:, 1]], 1)
    run = np.gradient(S.c, axis=0); S.m *= np.where((run * S.m).sum(1) < 0, -1, 1)[:, None]; S.x = np.cross(S.m, S.h); S.bone = bn; S.k = f['k']; S.e = f['e']; S.cap = f.get('cap', 0) * K; S.cut = f.get('cut', 0); return S
def tube(at, r, k, bone=None, cut=0, flat=(1, 1, 1), e=2):
    """A row of round slices through points, picture units; `flat` scales the radii across and up."""
    P = np.array([spot(q) for q in at]); S = Solid(); S.c = P; t = unit(np.gradient(P, axis=0)); first = np.cross([0, 0, 1.] if abs(t[0, 1]) > .9 else [0, 1., 0], t[0]); S.x = np.tile(unit(first), (len(P), 1))
    for i in range(1, len(P)): S.x[i] = unit(S.x[i - 1] - t[i] * (S.x[i - 1] @ t[i]))
    S.h = np.cross(t, S.x); S.m = t; rr = np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(r)), r) * K; S.r = rr * flat[1]; S.w = rr * flat[0]; S.bone = [IDS[bone] if bone else -1] * len(P); S.k = k; S.e = e; S.cap = 0; S.cut = cut; return S
def ear(q):
    """An upright ear: a leaf from base to tip, turned `face` degrees out from straight ahead, hollowed in front."""
    B, T = spot(q['base']), spot(q['tip']); f = math.radians(q['face']); ax = unit(T - B); out = np.array([math.sin(f), 0, math.cos(f)]); out = unit(out - ax * (out @ ax)); side = np.cross(ax, out); prof = q.get('prof', [.62, .92, 1, .86, .55, .1]); n = len(prof); W, D = q['w'] * K, q['d'] * K; made = []
    for cut in (0, 1):
        S = Solid(); t = np.linspace(0, 1, n)[:, None]; bend = np.sin(t * math.pi) * q.get('bend', 0) * K; S.c = B + (T - B) * t * (.95 if cut else 1) - out * bend + (out * D * 1.02 if cut else 0) + (T - B) * (.07 if cut else 0); p = np.array(prof); S.h = np.tile(side, (n, 1)); S.x = np.tile(out, (n, 1)); S.m = np.tile(ax, (n, 1)); S.r = np.maximum(W * p * (.76 if cut else 1), 1e-4); S.w = np.maximum(D * p ** .6 * (.86 if cut else 1), 1e-4); S.bone = [IDS['earL']] * n; S.k = .004 if cut else .006; S.e = 2; S.cap = 0; S.cut = cut; made.append(S)
    return made
def near(S, i, P):
    """Distance from points to the stretch between slices i and i+1; far away where it is not theirs."""
    da = (P - S.c[i]) @ S.m[i]; db = (P - S.c[i + 1]) @ S.m[i + 1]; last = len(S.c) - 2; t = np.where(da < 0, 0, np.where(db > 0, 1, da / np.where(np.abs(da - db) < 1e-9, 1e-9, da - db))); g = np.where(da < 0, -da, np.where(db > 0, db, 0)); bad = ((da < 0) & (i > 0)) | ((db > 0) & (i < last)); t = t[..., None]
    o = P - (S.c[i] + (S.c[i + 1] - S.c[i]) * t); v = (o * (S.h[i] + (S.h[i + 1] - S.h[i]) * t)).sum(-1); u = o @ S.x[i]; t = t[..., 0]; r = lerp(S.r[i], S.r[i + 1], t); w = lerp(S.w[i], S.w[i + 1], t); cap = S.cap or np.minimum(r, w) * .7; ln = np.sqrt(u * u + v * v + g * g); rho = (np.abs(u / w) ** S.e + np.abs(v / r) ** S.e + (g / cap) ** S.e) ** (1 / S.e)
    return np.where(bad, 1e3, np.where(rho < 1e-4, -np.minimum(r, w), ln * (1 - 1 / np.maximum(rho, 1e-4)))), t
SOLIDS = [loft(f) for f in A['forms']] + [tube(**b) for b in A.get('blobs', [])] + [s for e in A.get('ears', []) for s in ear(e)] + [tube(**b) for b in A.get('late', [])]
CELL = A.get('cell', .004); pad = .05
lo = np.min([S.c.min(0) - max(S.r.max(), S.w.max()) for S in SOLIDS if not S.cut], 0) - pad; hi = np.max([S.c.max(0) + max(S.r.max(), S.w.max()) for S in SOLIDS if not S.cut], 0) + pad; lo[0] = -4.5 * CELL
N = np.ceil((hi - lo) / CELL).astype(int); F = np.full(N, 1e3, np.float32); LAB = np.zeros(N, np.int8); BEST = np.full(N, 1e3, np.float32)
axes = [lo[d] + np.arange(N[d]) * CELL for d in range(3)]
def add(S):
    global F, BEST, LAB
    G = np.full(N, 1e3, np.float32); L = np.zeros(N, np.int8); reach = S.k + CELL * 2
    for i in range(len(S.c) - 1):
        r = max(S.r[i], S.r[i + 1], S.w[i], S.w[i + 1]) + reach; a = np.clip(((np.minimum(S.c[i], S.c[i + 1]) - r - lo) / CELL).astype(int), 0, N - 1); b = np.clip(((np.maximum(S.c[i], S.c[i + 1]) + r - lo) / CELL).astype(int) + 2, 1, N)
        if (b <= a).any(): continue
        P = np.stack(np.meshgrid(*[axes[d][a[d]:b[d]] for d in range(3)], indexing='ij'), -1); d, t = near(S, i, P); sl = tuple(slice(a[q], b[q]) for q in range(3)); m = d < G[sl]; G[sl] = np.where(m, d, G[sl]); L[sl] = np.where(m, np.where(t > .5, S.bone[i + 1], S.bone[i]), L[sl])
    on = G < 1e2; s = -1 if S.cut else 1; e = F * s; h = np.maximum(0, S.k - np.abs(G - e)) / S.k; F = np.where(on, s * (np.minimum(G, e) - h * h * S.k * .25), F)
    if not S.cut and S.bone[0] >= 0: m = on & (G < BEST); BEST = np.where(m, G, BEST); LAB = np.where(m, L, LAB)
for S in SOLIDS: add(S)
F = F.astype(np.float32)
def sample(V, p):
    q = np.clip((p - lo) / CELL, 0, N - 1.001); i = q.astype(int); f = q - i; o = 0
    for c in range(8): a = np.array([c & 1, c >> 1 & 1, c >> 2]); o = o + V[tuple((i + a).T)] * np.prod(np.where(a, f, 1 - f), 1)
    return o
if A.get('eye'):
    # the ball sits half under the skin; its lids are made later
    ER = A['eyeR'] / K; ex, ey = A['eye'][:2]; q = spot([ex, ey]); xs = np.arange(0, .4, .0005); inside = np.array([True]) if A.get('eyeo') else sample(F, np.stack([xs, np.full_like(xs, q[1]), np.full_like(xs, q[2])], 1)) < 0; EO = A.get('eyeo') or xs[inside].max() / K - ER * A.get('sink', .5)
# Fur parts in clumps and skin has folds: a little relief where the coat is long.
def wh(w): return w[:, IDS['head']] if 'head' in IDS else np.zeros(len(w))
def flow(p, n, w):
    """Which way hair lies, as unit vectors along the skin."""
    d = np.tile(np.array(A.get('lie', [0, -.55, -1.])), (len(p), 1)); tail = np.array(A.get('tail_dir', [0, -.6, -.9]))
    for b, i in IDS.items():
        k = w[:, i:i + 1]
        if b[:2] in ('up', 'lo'): d = d * (1 - k) + np.array([0, -1, -.35]) * k
        elif b == 'tail': d = d * (1 - k) + tail * k
        elif b[:3] == 'ear': d = d * (1 - k) + np.array(A.get('ear_dir', [0, 1, -.2])) * k
        elif b == 'neck': d = d * (1 - k) + np.array([0, -1, -.7]) * k
    X, Y, O = pic(p)
    for x, y, rx, ry, to in A.get('comb', []): k = step(1.3, .8, np.hypot((X - x) / rx, (Y - y) / ry))[:, None]; d = d * (1 - k) + np.array(to) * k
    d[:, 0] += .25 * np.sign(p[:, 0]) * (np.abs(p[:, 0]) > .004) * (1 - .9 * wh(w)); return unit(d - n * (d * n).sum(1, keepdims=True))
import openvdb
grid = openvdb.FloatGrid(1.0); grid.copyFromArray(F); pts, tri, quad = grid.convertToPolygons(isovalue=0, adaptivity=0); pts = pts * CELL + lo
bm = bmesh.new(); vs = [bm.verts.new(p) for p in pts]
for q in list(quad) + list(tri):
    try: bm.faces.new([vs[i] for i in q])
    except ValueError: pass
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True)
# loose crumbs go
bm.verts.ensure_lookup_table(); seen, big = set(), []
for v in bm.verts:
    if v.index in seen: continue
    st, isle = [v], []; seen.add(v.index)
    while st:
        q = st.pop(); isle.append(q)
        for ed in q.link_edges:
            o = ed.other_vert(q)
            if o.index not in seen: seen.add(o.index); st.append(o)
    big.append(isle)
big.sort(key=len); bmesh.ops.delete(bm, geom=[v for i in big[:-1] for v in i], context='VERTS')
bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.verts.index_update(); bm.verts.ensure_lookup_table()
HP = np.array([v.co for v in bm.verts]); HT = np.array([[v.index for v in f.verts] for f in bm.faces]); HE = np.array([[v.index for v in e.verts] for e in bm.edges]); deg = np.bincount(HE.ravel(), minlength=len(HP))[:, None]
def soften(V, n):
    for _ in range(n):
        o = np.zeros_like(V)
        for c in range(V.shape[1]): o[:, c] = np.bincount(HE[:, 0], V[HE[:, 1], c], len(HP)) + np.bincount(HE[:, 1], V[HE[:, 0], c], len(HP))
        V = V * .4 + .6 * o / deg
    return V
def normals(p): e = .0042; g = np.stack([sample(F, p + np.eye(3)[d] * e) - sample(F, p - np.eye(3)[d] * e) for d in range(3)], 1); g[np.abs(p[:, 0]) < 1e-4, 0] = 0; return unit(g)
near_i = np.clip(np.round((HP - lo) / CELL).astype(int), 0, N - 1); lab = LAB[tuple(near_i.T)]; HW = np.eye(len(IDS))[lab]; HW = soften(HW, int(1.6 * (A.get('soft', 12 * K) / CELL) ** 2))
for n in IDS:
    if n.endswith('R'): HW[:, IDS[n]] = 0
HW /= HW.sum(1, keepdims=True)
if A.get('ears'):  # only what stands up turns with the ear, or the crown between the two is folded into a ridge
    e = A['ears'][0]; B, T_ = spot(e['base']), spot(e['tip']); k = step(.05, .4, (HP - B) @ (T_ - B) / ((T_ - B) @ (T_ - B))) * step(.3, .7, np.abs(HP[:, 0]) / B[0]); lost = HW[:, IDS['earL']] * (1 - k); HW[:, IDS['earL']] -= lost; HW[:, IDS['head']] += lost
HN = normals(HP); HN = unit(soften(HN, 2))
def fur_len(p, w):
    q = A['fur']; L = sum(w[:, i] * q.get(b, q.get(b[:-1], q.get(b[:2], 0))) for b, i in IDS.items()); X, Y, O = pic(p)
    for x, y, rx, ry, l, *o in A.get('tufts', []): L = lerp(L, l, step(1.25, .7, np.hypot((X - x) / rx, (Y - y) / ry)) * (step(o[0] - 4, o[0], O) if o else 1))
    return np.maximum(L, 0) * A.get('furk', 1)
HL = fur_len(HP, HW); HF = flow(HP, HN, HW)
clump = noise(np.stack([HP[:, 0] * 30, HP[:, 1] * 16, HP[:, 2] * 30], 1)) + .5 * noise(HP * [70, 30, 70])
HP2 = HP + HN * (clump * np.minimum(HL * .11, .007) * A.get('clump', 1))[:, None]; HP2[np.abs(HP[:, 0]) < 1e-4, 0] = 0
for v, p in zip(bm.verts, HP2): v.co = p
me = bpy.data.meshes.new('half'); bm.to_mesh(me); bm.free()

# ---------- fewer triangles, more of them in the head
col = bpy.context.scene.collection
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
ob = bpy.data.objects.new('half', me); col.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
want = A.get('faces', 6600) // 2; head = HW[:, [i for n, i in IDS.items() if n in ('head', 'earL')]].sum(1); vg = ob.vertex_groups.new(name='keep')
for q in range(11): vg.add(np.nonzero(np.round(head * 10) == q)[0].tolist(), q / 10 * A.get('headkeep', .75), 'REPLACE')
m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = want / len(HT); m.vertex_group = 'keep'; m.invert_vertex_group = True; m.vertex_group_factor = 1; bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.uv.smart_project(angle_limit=math.radians(75), island_margin=.004, area_weight=0); bpy.ops.object.mode_set(mode='OBJECT')
me = ob.data; P = np.array([v.co for v in me.vertices]); T = np.array([p.vertices[:] for p in me.polygons]); UV = np.array([l.uv for l in me.uv_layers[0].data]).reshape(-1, 3, 2) * .955 + .001
P[np.abs(P[:, 0]) < CELL * .6, 0] = 0
kd = KDTree(len(HP)); [kd.insert(p, i) for i, p in enumerate(HP2)]; kd.balance(); nn = np.array([kd.find(p)[1] for p in P]); W = HW[nn]; NR = HN[nn].copy(); NR[P[:, 0] == 0, 0] = 0; NR = unit(NR)
if A.get('rows'): P, NR, W, UV, T = A['rows'](IDS)  # a body made of rings, which keeps its cuts where it has to bend

# ---------- paint
def load(path):
    im = bpy.data.images.load(path); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(h, w, 4)[::-1, :, :3].copy()
def shrink(a): h, w = (np.array(a.shape[:2]) + 1) // 2 * 2; b = np.zeros((h, w, a.shape[2]), np.float32); b[:a.shape[0], :a.shape[1]] = a; return (b[::2, ::2] + b[1::2, ::2] + b[::2, 1::2] + b[1::2, 1::2]) / 4
def bilinear(a, x, y):
    h, w = a.shape[:2]; x = np.clip(x, 0, w - 1.001); y = np.clip(y, 0, h - 1.001); i, j = x.astype(int), y.astype(int); f, g = (x - i)[..., None], (y - j)[..., None]; return (a[j, i] * (1 - f) + a[j, i + 1] * f) * (1 - g) + (a[j + 1, i] * (1 - f) + a[j + 1, i + 1] * f) * g
def spread(rgb, ok):
    """Fills what is not the animal from its nearest colours."""
    a = np.dstack([rgb * ok[..., None], ok]); levels = [a]
    while min(levels[-1].shape[:2]) > 2: levels.append(shrink(levels[-1]))
    o = levels[-1][..., :3] / np.maximum(levels[-1][..., 3:], 1e-6)
    for l in levels[-2::-1]: y, x = np.mgrid[0:l.shape[0], 0:l.shape[1]]; u = bilinear(o, x / 2 - .25, y / 2 - .25); k = np.minimum(l[..., 3:], 1); o = l[..., :3] / np.maximum(l[..., 3:], 1e-6) * k + u * (1 - k)
    return o
def blur(a, s):
    r = int(s * 2.5) + 1; k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
    for ax in (0, 1): b = np.pad(a, [(r, r) if q == ax else (0, 0) for q in range(a.ndim)], 'edge'); a = sum(np.take(b, np.arange(a.shape[ax]) + i, ax) * w for i, w in enumerate(k))
    return a
SHEET = None
if A.get('sheet'):
    x0, y0, x1, y1 = A['sheet']; whole = load(os.path.join(HERE, '../../design/concepts/' + A.get('of', '4-animals.png'))); crop = whole[y0:y1, x0:x1]; H, Wd = crop.shape[:2]; ok = np.zeros((H * 2, Wd * 2), np.float32); X, Y, _ = pic(HP[HT])  # the animal's own outline in the picture
    X, Y = (X - x0) * 2, (Y - y0) * 2; c = np.stack([X, Y], -1)
    for a, b in ((1/3, 1/3), (.7, .15), (.15, .7), (.15, .15)): q = c[:, 0] * a + c[:, 1] * b + c[:, 2] * (1 - a - b); i = np.round(q).astype(int); g = (i[:, 0] >= 0) & (i[:, 0] < Wd * 2) & (i[:, 1] >= 0) & (i[:, 1] < H * 2); ok[i[g, 1], i[g, 0]] = 1
    ok = shrink((blur(ok, A.get('thick', 1.2)) > A.get('least', .3)).astype(np.float32)[..., None])[..., 0]; ok = (blur(ok, A.get('inset', 1.6)) > .96).astype(np.float32)
    for bx in A.get('skip', []): ok[int(bx[1] - y0):int(bx[3] - y0), int(bx[0] - x0):int(bx[2] - x0)] = 0
    # strips of plain backdrop inside the outline are not coat
    ring = blur((1 - blur(ok, 6) > .5).astype(np.float32), 2) > .5; bg = np.stack([np.interp(np.arange(H), np.nonzero(ring.any(1))[0], np.array([np.median(crop[r][ring[r]][:, c]) for r in np.nonzero(ring.any(1))[0]])) for c in range(3)], 1); far = np.abs(crop - bg[:, None]).max(-1); edge = blur(ok, A.get('fringe', 3)) < A.get('rim', .97); ok = ok * ~((far < A.get('key', .05)) & edge)
    SHEET = spread(crop, ok); SOFT = blur(SHEET, 5)
def plain(of, skip=None):
    """A picture of one animal before a plain backdrop, its colours drawn out over the backdrop."""
    a = load(os.path.join(HERE, '../../design/concepts/' + of)); like = np.abs(a - a[:30, :30].mean((0, 1))).max(-1) < .1; air = np.zeros_like(like); air[0] = air[:, 0] = air[:, -1] = 1; was = -1
    while air.sum() != was:
        was = air.sum()
        for _ in range(8): air = air | (like & (np.roll(air, 1, 0) | np.roll(air, -1, 0) | np.roll(air, 1, 1) | np.roll(air, -1, 1)))
    ok = (blur(1 - air.astype(np.float32), 4) > .97).astype(np.float32)
    if skip: x0, y0, x1, y1 = skip; a[y0:y1, x0:x1] = a[y0 - 8:y1 - 8, x1:2 * x1 - x0][:, ::-1]; ok[y0:y1, x0:x1] = 1  # the nose is painted on the body itself: the fur behind it goes on over its place
    return spread(a, ok)
# a second picture, of the head from the front: `mid` its middle and the height of the eyes in it, `at` that height on the side picture, `k` units to a pixel
FACE = plain(A['face']['of']) if A.get('face') else None
# a third, of the head from the side and larger than on the sheet: `eye` in it is `at` on the sheet, and it fades out over `back`
PROFILE = plain(A['profile']['of'], A['profile'].get('skip')) if A.get('profile') else None; PROSOFT = None if PROFILE is None else blur(PROFILE, 9)
def lin(c): return np.where(c <= .04045, c / 12.92, ((np.maximum(c, 0) + .055) / 1.055) ** 2.4)
def hair(p, f, fine, long, n=9):
    """Noise drawn out along the hair, so it reads as strands; about -1 to 1."""
    v = sum(noise((p + f * t) * fine) for t in np.linspace(-long / 2, long / 2, n)) / n; return v / .16
def coat(p, n, w):
    """The colour of the coat (sRGB) and its dullness at points of the skin."""
    X, Y, O = pic(p); f = flow(p, n, w); hd = np.clip(wh(w) * 1.3, 0, 1); strand = (hair(p, f, 330, .018) * .6 + hair(p, f, 120, .04) * .6) * (1 - hd) + hair(p, f, 620, .009) * .5 * hd
    if SHEET is not None:
        # an animal whose sides differ takes its far side from another place of the picture
        XS, YS = A['swap'](X, Y, p, noise(p * 9) + .5 * noise(p * 23)) if 'swap' in A else (X, Y); u, v = XS - A['sheet'][0], YS - A['sheet'][1]; face = step(.18, .62, np.abs(n[:, 0]))[:, None]; c = lerp(bilinear(SOFT, u, v), bilinear(SHEET, u, v), face)
        for x, y, rx, ry, dx, dy, o in A.get('clone', []): k = step(1.35, .75, np.hypot((X - x) / rx, (Y - y) / ry)) * step(o - 2, o, O); g = k > 0; c[g] = lerp(c[g], bilinear(SHEET, u[g] + dx, v[g] + dy), k[g, None])
        c = c * (1 + strand[:, None] * lerp(A.get('strand', .15), .05, face))
    else: c = np.tile(np.array(A['base'], float), (len(p), 1)) * (1 + strand[:, None] * A.get('strand', .12))
    if PROFILE is not None:
        g = A['profile']; u = g['eye'][0] + (X - g['at'][0]) / g['k']; v = g['eye'][1] + (Y - g['at'][1]) / g['k']; k = step(g['back'][1], g['back'][0], X) * step(1010, 930, v); c = lerp(c, lerp(bilinear(PROSOFT, u, v), bilinear(PROFILE, u, v), step(.12, .5, np.abs(n[:, 0]))[:, None]), k[:, None])
    if FACE is not None:
        g = A['face']; u = g['mid'][0] - p[:, 0] * A.get('mirror', 1) / K / g['k']; v = g['mid'][1] + (Y - g['at']) / g['k']; on = np.clip(w[:, IDS['head']] + w[:, IDS['earL']] + w[:, IDS['earR']] + .8 * w[:, IDS['neck']], 0, 1); k = on * step(*g.get('turn', (.2, .55)), n[:, 2]) * step(g['back'] + 40, g['back'], X) * step(1020, 960, v) * step(*g.get('tip', (-2, -1)), X) * step(g['wide'] + 60, g['wide'], np.abs(u - g['mid'][0])); c = lerp(c, bilinear(FACE, u, v), k[:, None])
        if 'crown' in g:  # between the ears the side picture shows an ear: the hair of the brow goes on over the crown instead
            x0, x1 = g['crown']; k = np.clip(1 - 1.6 * w[:, IDS['earL']] - 1.6 * w[:, IDS['earR']], 0, 1) * step(.4, .7, n[:, 1]) * step(x0 - 8, x0 + 4, X) * step(x1 + 22, x1, X); c = lerp(c, bilinear(FACE, u, 330 - (X - x0) * 2.6), k[:, None])
    dull = np.ones(len(p)); return A['paint'](c, dull, dict(X=X, Y=Y, O=O, x=p[:, 0], y=p[:, 1], z=p[:, 2], n=n, w=lambda b: w[:, IDS[b]], noise=lambda s: noise(p * s), strand=strand))
SIZE = A.get('size', 1024); tex = np.zeros((SIZE, SIZE, 4), np.float32); hit = np.zeros((SIZE, SIZE), bool); TP, TN, TW, AT, OUTSIDE = [], [], [], [], []  # what lies a little outside its triangle is laid first, so slivers thinner than a pixel have a colour too
for t, uv in zip(T, UV):
    q = uv * SIZE - .5; a = np.floor(q.min(0)).astype(int); b = np.ceil(q.max(0)).astype(int) + 1; y, x = np.mgrid[a[1]:b[1], a[0]:b[0]]; d = (q[1, 0] - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (q[1, 1] - q[0, 1])
    if abs(d) < 1e-9: continue
    s = ((x - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (y - q[0, 1])) / d; r = ((q[1, 0] - q[0, 0]) * (y - q[0, 1]) - (x - q[0, 0]) * (q[1, 1] - q[0, 1])) / d; tol = float(np.clip(.8 * max(np.ptp(q, 0)) / abs(d), .02, 3)); m = (s > -tol) & (r > -tol) & (s + r < 1 + tol) & (x >= 0) & (y >= 0) & (x < SIZE) & (y < SIZE); s, r = s[m][:, None], r[m][:, None]; out_ = np.maximum(np.maximum(-s, -r), s + r - 1)[:, 0]; s, r = np.clip(s, 0, 1), np.clip(r, 0, 1); k = np.maximum(0, 1 - s - r); z_ = s + r + k; s, r, k = s / z_, r / z_, k / z_; OUTSIDE.append(out_ > .02)
    TP.append(P[t[0]] * k + P[t[1]] * s + P[t[2]] * r); TN.append(NR[t[0]] * k + NR[t[1]] * s + NR[t[2]] * r); TW.append(W[t[0]] * k + W[t[1]] * s + W[t[2]] * r); AT.append(np.stack([y[m], x[m]], 1))
TP, TN, TW, AT = map(np.concatenate, (TP, TN, TW, AT)); by_ = np.argsort(~np.concatenate(OUTSIDE), kind='stable'); TP, TN, TW, AT = TP[by_], TN[by_], TW[by_], AT[by_]; c, dull = coat(TP, unit(TN), TW); tex[AT[:, 0], AT[:, 1]] = np.concatenate([c, dull[:, None]], 1); hit[AT[:, 0], AT[:, 1]] = 1
rgba = spread(tex[..., :3], hit.astype(np.float32)); al = spread(np.repeat(tex[..., 3:], 3, 2), hit.astype(np.float32))[..., :1]; tex = np.dstack([rgba, np.maximum(al, .1)])
MI = np.array([IDS[n[:-1] + {'L': 'R', 'R': 'L'}[n[-1]]] if n[-1] in 'LR' else i for n, i in IDS.items()]); BOTH = A.get('both'); FAR = None
if BOTH:  # the right side gets a picture of its own, beside the left one
    c, dull = coat(TP * [-1, 1, 1], unit(TN) * [-1, 1, 1], TW[:, MI]); far = np.zeros_like(tex); far[AT[:, 0], AT[:, 1]] = np.concatenate([c, dull[:, None]], 1); FAR = np.dstack([spread(far[..., :3], hit.astype(np.float32)), np.maximum(spread(np.repeat(far[..., 3:], 3, 2), hit.astype(np.float32))[..., :1], .1)])
# the eye keeps a corner of the picture: ball seen from its front, white to pupil outwards in
E_ = int(SIZE * .04); y, x = np.mgrid[0:E_, 0:E_]; rad = np.hypot(x - E_ / 2 + .5, y - E_ / 2 + .5) / (E_ / 2); iris = np.array([int(A['iris'][i:i + 2], 16) / 255 for i in (1, 3, 5)]); ang = np.arctan2(y - E_ / 2, x - E_ / 2); eye = np.where(rad[..., None] < A.get('pupil', .3), .02, np.where(rad[..., None] < .86, iris * (1 + .25 * np.sin(ang * 17)[..., None] * .6) * lerp(1.15, .55, np.clip((rad - .3) / .56, 0, 1))[..., None], np.array([.05, .035, .03]))); 
if A.get('glint'):  # the sky in a wet eye: a bright window above, a faint one below, and the iris lit through from under it
    up = (y - E_ / 2 + .5) / (E_ / 2); across = (x - E_ / 2 + .5) / (E_ / 2); eye = eye * (1 + np.clip(-up * 2.2, 0, 1.2) * (rad > .2))[..., None]
    for at, r, k in ((.24, .085, 1), (-.2, .05, .3)): eye = lerp(eye, np.array([.95, .97, 1.]), (k * step(1.25, .75, np.hypot(across / 1.15, up - at) / r))[..., None])
tex[-E_:, -E_:, :3] = eye; tex[-E_:, -E_:, 3] = .12
# plain corners for horn, claw and strap
SW = int(SIZE * .02); swat = A.get('swatch', []); 
for i, h in enumerate(swat): g = np.array([[int(c[q:q + 2], 16) / 255 for q in (1, 3, 5)] for c in h.split('|')]); tex[-E_:, i * SW:(i + 1) * SW, :3] = np.stack([np.interp(np.linspace(0, 1, E_), np.linspace(0, 1, len(g)), g[:, c]) for c in range(3)], 1)[:, None]; tex[-E_:, i * SW:(i + 1) * SW, 3] = .55

# ---------- both sides, eyes, horns
if BOTH: tex = np.concatenate([tex, FAR], 1)
parts = dict(P=[], N=[], W=[], UV=[], T=[]); count = 0
def put(p, n, w, uv, t):
    global count; parts['P'].append(p); parts['N'].append(n); parts['W'].append(w); parts['UV'].append(uv); parts['T'].append(np.asarray(t) + count); count += len(p)
flipx = np.array([-1, 1, 1])
cp, cn, cw, cu, ct = P[T].reshape(-1, 3), NR[T].reshape(-1, 3), W[T].reshape(-1, len(IDS)), UV.reshape(-1, 2), np.arange(len(T) * 3).reshape(-1, 3)
put(cp, cn, cw, cu, ct); put(cp * flipx, cn * flipx, cw[:, MI], cu + [1, 0] if BOTH else cu, ct[:, ::-1])
one = lambda b, n: np.tile(np.eye(len(IDS))[IDS[b]], (n, 1))
def ball(at, r, look, bone, seg=12, rows=8):
    """An eyeball looking along `look`, with the iris in the middle of its picture."""
    look = unit(np.array(look, float)); a = unit(np.cross([0, 1., 0], look)); b = np.cross(look, a); th = np.linspace(0, math.pi, rows); ph = np.linspace(0, 2 * math.pi, seg + 1); n = np.array([look * math.cos(t) + (a * math.cos(q) + b * math.sin(q)) * math.sin(t) for t in th for q in ph]); uv = np.array([[.98 + math.cos(q) * min(1, t / 1.2) * .0185, .98 + math.sin(q) * min(1, t / 1.2) * .0185] for t in th for q in ph]); t = []
    for i in range(rows - 1):
        for j in range(seg): k = i * (seg + 1) + j; t += [[k, k + seg + 1, k + 1], [k + 1, k + seg + 1, k + seg + 2]]
    return at + n * r, n, one(bone, len(n)), uv, t
def lids(s, look, rows=5, seg=20):
    """A shell over the ball with an almond opening; it takes its colours from the skin beside it."""
    c, R = spot([ex, ey, EO], s), A['eyeR']; look = unit(look); a = unit(np.cross([0, 1., 0], look)); b = np.cross(look, a); w, up, dn, sl = A.get('open', (1.0, .5, .5, .12)); p, n = [], []
    for i in range(rows):
        for q in np.linspace(0, 2 * math.pi, seg + 1):
            u, v = math.cos(q) * w, math.sin(q) * (up if math.sin(q) > 0 else dn) * (1 - .25 * abs(math.cos(q)) ** 3); u, v = u * 1.0, v - sl * u * s * (1 if a[0] * s < 0 else -1) * (-1 if s < 0 else 1); o = math.hypot(u, v); ang = lerp(o, 1.75, (i / (rows - 1)) ** 1.3); d = (a * u + b * v) / max(o, 1e-6); dr = look * math.cos(ang) + d * math.sin(ang); p.append(c + dr * R * (1.03 if i == 0 else 1.13 if i == 1 else 1.12)); n.append(unit(dr - (d * .5 if i == 0 else 0)))
    p, n = np.array(p), np.array(n); local_ = np.linalg.norm(TP * [s, 1, 1] - c, axis=1) < R * 3.2; Q, U = TP[local_] * [s, 1, 1], AT[local_][:, ::-1]; uv = np.array([(U[((Q - v) ** 2).sum(1).argmin()] + .5) / SIZE for v in p]); uv[:A.get('rim', 2) * (seg + 1)] = [.98 + .0175, .98]; t = []
    for i in range(rows - 1):
        for j in range(seg): k = i * (seg + 1) + j; t += [[k, k + seg + 1, k + 1], [k + 1, k + seg + 1, k + seg + 2]]
    return p, n, one('head', len(p)), uv, t
if A.get('eye'):
    for s in A.get('eyes', (1, -1)):
        lk = np.array(A.get('look', [.8, .05, .6])) * [s, 1, 1]; put(*ball(spot([ex, ey, EO], s), A['eyeR'], lk, A.get('eyebone', 'head'))); A.get('lids', 1) and put(*lids(s, lk))
def horn(at, r0, r1, sw, bone='head', seg=7, ring=0, sub=5):
    Q = np.array([spot(q) for q in at]); n = len(Q); fine = []; g = lambda i: Q[min(n - 1, max(0, i))]
    for i in range(n):
        for j in range(1 if i == n - 1 else sub): fine.append(spline(g(i - 1), g(i), g(i + 1), g(i + 2), j / sub))
    Q = np.array(fine); t = unit(np.gradient(Q, axis=0)); a = np.zeros_like(t); a[0] = unit(np.cross(t[0], [0.3, .1, 1.]))
    for i in range(1, len(t)): a[i] = unit(a[i - 1] - t[i] * (a[i - 1] @ t[i]))
    b = np.cross(t, a); rr = lerp(r0, r1, np.linspace(0, 1, len(Q)) ** 1.2) * K; rr = rr * (1 + ring * np.sin(np.arange(len(Q)) * 2.1)); ph = np.arange(seg + 1) / seg * 2 * math.pi; n_ = np.array([a[i] * math.cos(q) + b[i] * math.sin(q) for i in range(len(Q)) for q in ph]); p = np.repeat(Q, seg + 1, 0) + n_ * np.repeat(rr, seg + 1)[:, None]; tr = []
    for i in range(len(Q) - 1):
        for j in range(seg): k = i * (seg + 1) + j; tr += [[k, k + 1, k + seg + 1], [k + 1, k + seg + 2, k + seg + 1]]
    v = np.repeat(np.linspace(.1, .9, len(Q)), seg + 1); u = np.full(len(p), ((sw + .5) * SW) / SIZE); uv = np.stack([u, .962 + v * .036], 1); return p, n_, one(bone, len(p)), uv, tr
for h in A.get('horn', []):
    for s in (1, -1): put(*horn([[x, y, o * s] for x, y, o in h['at']], *h['r'], h.get('sw', 0), (lambda b: b[:-1] + 'R' if s < 0 and b.endswith('L') else b)(h.get('bone', 'head')), h.get('seg', 7), h.get('ring', 0), h.get('sub', 5)))
if A.get('collar'):
    a, b, wd, sw = A['collar']; c0 = (spot(a) + spot(b)) / 2; up = unit(spot(a) - spot(b)); ax = unit(np.cross([1., 0, 0], up)); ph = np.linspace(0, 2 * math.pi, 29); R = []
    for q in ph: d = np.array([1., 0, 0]) * math.cos(q) + up * math.sin(q); s = np.linspace(0, .3, 400); f = sample(F, np.abs(c0 + s[:, None] * d) * [1, 1, 1] if False else np.stack([np.abs(c0[0] + s * d[0]), c0[1] + s * d[1], c0[2] + s * d[2]], 1)); R.append(s[np.argmax(f > 0)] + A.get('collar_off', .009))
    R = np.array(R); R = (R + np.roll(R[:-1], 1).tolist().__add__([R[-2]]) + np.append(R[1:], R[1])) / 3; dirs = np.array([np.array([1., 0, 0]) * math.cos(q) + up * math.sin(q) for q in ph]); w2 = wd * K / 2; pp, nn_, tr = [], [], []
    for off, o2 in ((-w2, -.004), (-w2, 0), (w2, 0), (w2, -.004)): pp.append(c0 + dirs * (R + o2)[:, None] + ax * off); nn_.append(unit(dirs + ax * np.sign(off) * .4))
    m_ = len(ph)
    for r_ in range(3):
        for j in range(m_ - 1): k = r_ * m_ + j; tr += [[k, k + 1, k + m_], [k + 1, k + m_ + 1, k + m_]]
    if np.dot(np.cross(pp[1][1] - pp[1][0], pp[2][0] - pp[1][0]), nn_[1][0]) < 0: tr = [t[::-1] for t in tr]
    p = np.concatenate(pp); put(p, np.concatenate(nn_), one('neck', len(p)), np.tile([[((sw + .5) * SW) / SIZE, .98]], (len(p), 1)), tr)
B = {k: np.concatenate(v) for k, v in parts.items()}
if BOTH: B['UV'] = B['UV'] * [.5, 1]

# ---------- fur: tufts rooted in the skin, coloured by the coat under them
area = np.linalg.norm(np.cross(HP2[HT[:, 1]] - HP2[HT[:, 0]], HP2[HT[:, 2]] - HP2[HT[:, 0]]), axis=1) / 2; L3 = HL[HT].mean(1); dens = np.where(L3 > .008, area / np.maximum(L3, .015) ** A.get('spare', 1.5), 0)
tufts = A.get('cards', 950); fur = None
if dens.sum() > 0 and tufts:
    pick = rng.choice(len(HT), tufts * 6, p=dens / dens.sum()); bc = rng.dirichlet([1, 1, 1], len(pick)); mixv = lambda V: (V[HT[pick]] * bc[..., None]).sum(1); rp, rn, rw, rl = mixv(HP2), unit(mixv(HN)), mixv(HW), (HL[HT[pick]] * bc).sum(1)
    keep, kept, r0 = [], np.empty((0, 3)), 1.0  # evenly spread: refuse a root too near another
    lk = np.empty(0)
    r0 = A.get('gap', .42)
    for i in range(len(pick)):
        if len(keep) and (((kept - rp[i]) ** 2).sum(1) < (r0 * rl[i]) ** 2 * .35).any() and i < tufts * 5: continue
        keep.append(i); kept = rp[keep]
        if len(keep) >= tufts: break
    rp, rn, rw, rl = rp[keep], rn[keep], rw[keep], rl[keep] * rng.uniform(.75, 1.25, len(keep)); n = len(keep); rf = flow(rp, rn, rw); rf = unit(rf + np.cross(rn, rf) * rng.normal(0, .22, n)[:, None]); near12 = [((rp - q) ** 2).sum(1).argsort()[:12] for q in rp]
    def dye(x): c = lin(np.clip(x, 0, 1)); return c * .25 + np.array([c[q].mean(0) for q in near12]) * .78
    rc = dye(coat(rp, rn, rw)[0]); rc2 = dye(coat(rp * flipx, rn * flipx, rw[:, MI])[0]) if BOTH else rc
    lift = A.get('lift', .38); wide = A.get('wide', .24); sd = unit(np.cross(rf, rn)); roll = rng.normal(0, .55, n)[:, None]; sd = unit(sd * np.cos(roll) + rn * np.sin(roll)); hang = np.array([0, -1., 0]) * A.get('hang', .35)
    d1 = unit(rf + rn * lift); d2 = unit(rf + rn * lift * .15 + hang * step(.03, .09, rl)[:, None]); a = rp - rn * .004; b = a + d1 * rl[:, None] * .5; c_ = b + d2 * rl[:, None] * .55; h = sd * np.maximum(rl * wide, .009)[:, None]; tile = rng.integers(0, 4, n)
    V = np.stack([a - h * .8, a + h * .8, b - h, b + h, c_], 1); nv = unit(rn * 1.0 + d1 * .25); u0 = tile / 4 + .01; u1 = u0 + .23; fl = rng.random(n) < .5; u0, u1 = np.where(fl, u1, u0), np.where(fl, u0, u1); uv = np.stack([np.stack([u, np.full(n, v)], 1) for u, v in ((u0, 0.), (u1, 0.), (u0, .5), (u1, .5), ((u0 + u1) / 2, .99))], 1); shade = rng.uniform(.93, 1.1, n)[:, None, None]; C, C2 = (np.stack([q * s for s in (1, 1, 1.06, 1.06, 1.2)], 1) * shade for q in (rc, rc2))
    q = np.arange(n)[:, None, None] * 5; t = (np.array([[0, 1, 2], [1, 3, 2], [2, 3, 4]])[None] + q).reshape(-1, 3); f = lambda V: V.reshape(-1, V.shape[-1]); fp, fnn, fw, fu, fc = f(V), np.repeat(nv, 5, 0), np.repeat(rw, 5, 0), f(uv), f(C)
    fur = dict(P=np.concatenate([fp, fp * flipx]), N=np.concatenate([fnn, fnn * flipx]), W=np.concatenate([fw, fw[:, MI]]), UV=np.concatenate([fu, fu]), T=np.concatenate([t, t[:, ::-1] + len(fp)]), C=np.concatenate([fc, f(C2)]))
def strands(n=256):
    """Four tufts side by side: strands that start together at the bottom and part towards their tips."""
    o = np.zeros((n, n, 2), np.float32); y = np.arange(n) / n; r = np.random.default_rng(5)
    for t in range(4):
        cx = (t + .5) * n / 4
        for i in range(30):
            s = r.uniform(-1, 1); ln = r.uniform(.5, 1) * (1 - .35 * abs(s)); x = cx + n / 4 * (s * .36 * (1 - .15 * y) + np.sin(y * r.uniform(1, 3) + r.uniform(0, 6)) * .035 + s * .03 * y - .3 * s * y ** 2 * r.uniform(0, 1)); half = np.where(y < ln, r.uniform(1.1, 2.2) * n / 256 * (1 - (y / ln) ** 2) ** .7, 0); L = r.uniform(.84, 1)
            for j in range(n):
                if half[j] < .25: continue
                xs = np.arange(int(x[j] - 4), int(x[j] + 5)); xs = xs[(xs >= t * n // 4 + 1) & (xs < (t + 1) * n // 4 - 1)]; c = np.clip(half[j] + .5 - np.abs(xs - x[j]), 0, 1); o[j, xs, 0] = o[j, xs, 0] * (1 - c) + L * c; o[j, xs, 1] = np.maximum(o[j, xs, 1], c)
    a = o[..., 1:]; rgb = spread(np.repeat(o[..., :1] / np.maximum(a, 1e-3), 3, 2), a[..., 0]); return np.dstack([rgb, a])

# ---------- out to the game
if 'out' in A:  # a small animal is sculpted large, so that grain and fur keep their measure, and leaves small
    K *= A['out']; BONES = {n: (np.array(p) * A['out'], u) for n, (p, u) in BONES.items()}; B['P'] = B['P'] * A['out']
    if fur: fur['P'] = fur['P'] * A['out']
def image(name, a):
    im = bpy.data.images.new(name, a.shape[1], a.shape[0], alpha=True); im.alpha_mode = 'CHANNEL_PACKED'; im.pixels.foreach_set(np.clip(a, 0, 1).astype(np.float32).ravel()); im.filepath_raw = f'{WORK}/{KIND}_{name}.png'; im.file_format = 'PNG'; im.save(); im.pack(); return im
arm = bpy.data.armatures.new('game'); ao = bpy.data.objects.new('game', arm); col.objects.link(ao); bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT'); toB = lambda p: Vector((p[0], -p[2], p[1]))
for n, (p, u) in BONES.items(): b = arm.edit_bones.new(n); b.head = toB(p); b.tail = b.head + Vector((0, 0, .05)); b.roll = 0; b.parent = arm.edit_bones[u] if u else None
bpy.ops.object.mode_set(mode='OBJECT'); bpy.data.objects.remove(ob); made = []
def mesh(name, D, img):
    s = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1); me = bpy.data.meshes.new(name); me.from_pydata(s(D['P']).tolist(), [], np.asarray(D['T']).tolist()); uv = me.uv_layers.new(name='UVMap'); idx = np.asarray(D['T']).ravel(); uv.data.foreach_set('uv', D['UV'][idx].astype(np.float32).ravel())
    if 'C' in D: ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.c_[np.clip(D['C'], 0, 1), np.ones(len(D['C']))].astype(np.float32).ravel()); me.color_attributes.active_color = ca
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.normals_split_custom_set_from_vertices(s(unit(D['N'])).tolist()); o = bpy.data.objects.new(name, me); col.objects.link(o); o.parent = ao; o.modifiers.new('Armature', 'ARMATURE').object = ao; w = D['W']; w = np.where(w < np.sort(w, 1)[:, -4:-3] if w.shape[1] > 4 else False, 0, w); w = w / w.sum(1, keepdims=True); r = np.round(w, 3)
    for b, i in IDS.items():
        g = o.vertex_groups.new(name=b)
        for v in np.nonzero(r[:, i] > .004)[0]: g.add([int(v)], float(r[v, i]), 'REPLACE')
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; bs = m.node_tree.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = .8; L = m.node_tree.links
    if 'C' in D:
        a = m.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; x = m.node_tree.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; L.new(t.outputs[0], x.inputs[6]); L.new(a.outputs[0], x.inputs[7]); L.new(x.outputs[2], bs.inputs[0]); L.new(t.outputs[1], bs.inputs['Alpha'])
    else: L.new(t.outputs[0], bs.inputs[0]); m.node_tree.links.new(t.outputs[1], bs.inputs['Roughness'])
    me.materials.append(m); made.append(o); o.visible_shadow = name != 'fur'; return o
skin_im = image('coat', tex); mesh('coat', B, skin_im)
if fur: tuft_im = image('tuft', strands()); mesh('fur', fur, tuft_im)
print('TRIS', KIND, [(o.name, len(o.data.polygons)) for o in made], 'tall', round(float(B['P'][:, 1].max()), 2), 'long', round(float(np.ptp(B['P'][:, 2])), 2))
def glb(path, meshes):
    """Writes the model packed small: whole numbers for normals, weights and picture places, no copies of shared corners."""
    blob, views, acc, prims = bytearray(), [], [], []
    def view(b): blob.extend(b'\0' * (-len(blob) % 4)); views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(b))); blob.extend(b); return len(views) - 1
    def attr(a, kind, ct, norm=0, box=0):
        d = dict(bufferView=view(np.ascontiguousarray(a).tobytes()), componentType=ct, count=len(a), type=kind)
        if norm: d['normalized'] = True
        if box: d['min'], d['max'] = a.min(0).tolist(), a.max(0).tolist()
        acc.append(d); return len(acc) - 1
    texs = []
    for name, D, png in meshes:
        key = np.round(np.c_[D['P'] * 1e4 / A.get('out', 1), D['UV'] * 4096, D['N'] * 40, D['W'] * 16], 0).astype(np.int32); _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True); g = lambda k: D[k][first]; T_ = back.ravel()[np.asarray(D['T'])]; T_ = T_[(T_[:, 0] != T_[:, 1]) & (T_[:, 1] != T_[:, 2]) & (T_[:, 0] != T_[:, 2])]
        w = g('W'); top = np.argsort(-w, 1)[:, :4]; v = np.take_along_axis(w, top, 1); v = np.pad(v, ((0, 0), (0, 4 - v.shape[1]))); top = np.pad(top, ((0, 0), (0, 4 - top.shape[1]))); v = np.floor(v / v.sum(1, keepdims=True) * 255 + .5).astype(int); v[:, 0] += 255 - v.sum(1); top = np.where(v > 0, top, 0); n8 = np.pad(np.round(unit(g('N')) * 127), ((0, 0), (0, 1))).astype(np.int8)
        a = dict(POSITION=attr(g('P').astype(np.float32), 'VEC3', 5126, box=1), TEXCOORD_0=attr(np.round(np.clip(g('UV') * [1, -1] + [0, 1], 0, 1) * 65535).astype(np.uint16), 'VEC2', 5123, 1), JOINTS_0=attr(top.astype(np.uint8), 'VEC4', 5121), WEIGHTS_0=attr(v.astype(np.uint8), 'VEC4', 5121, 1)); d = dict(bufferView=view(n8.tobytes()), componentType=5120, count=len(n8), type='VEC3', normalized=True); views[d['bufferView']]['byteStride'] = 4; acc.append(d); a['NORMAL'] = len(acc) - 1
        if 'C' in D: a['COLOR_0'] = attr(np.pad(np.round(np.clip(g('C'), 0, 1) * 255), ((0, 0), (0, 1)), constant_values=255).astype(np.uint8), 'VEC4', 5121, 1)
        prims.append(dict(name=name, primitives=[dict(attributes=a, indices=attr(T_.astype(np.uint16).ravel(), 'SCALAR', 5123), material=len(texs))])); texs.append(view(open(png, 'rb').read()))
    names = list(IDS); at = np.array([BONES[n][0] for n in names], float); nodes = []
    for i, n in enumerate(names): u = BONES[n][1]; d = dict(name=n, translation=(at[i] - (at[IDS[u]] if u else 0)).tolist()); kids = [IDS[m] for m in names if BONES[m][1] == n]; nodes.append({**d, **({'children': kids} if kids else {})})
    inv = np.tile(np.eye(4), (len(names), 1, 1)); inv[:, 3, :3] = -at; ib = attr(inv.astype(np.float32).reshape(-1, 16), 'MAT4', 5126); roots = [i for i, n in enumerate(names) if not BONES[n][1]] + [len(names) + i for i in range(len(prims))]; nodes += [dict(name=m['name'], mesh=i, skin=0) for i, m in enumerate(prims)]
    js = dict(asset=dict(version='2.0', generator='tools/beasts/sculpt.py'), extensionsUsed=['KHR_mesh_quantization', 'EXT_texture_webp'], extensionsRequired=['KHR_mesh_quantization', 'EXT_texture_webp'], scene=0, scenes=[dict(nodes=roots)], nodes=nodes, skins=[dict(joints=list(range(len(names))), inverseBindMatrices=ib)], meshes=prims, accessors=acc, bufferViews=views, images=[dict(bufferView=t, mimeType='image/webp') for t in texs], textures=[dict(extensions=dict(EXT_texture_webp=dict(source=i))) for i in range(len(texs))], materials=[dict(pbrMetallicRoughness=dict(baseColorTexture=dict(index=i), metallicFactor=0)) for i in range(len(texs))], buffers=[dict(byteLength=len(blob) + -len(blob) % 4)])
    import json, struct
    blob.extend(b'\0' * (-len(blob) % 4)); jb = json.dumps(js, separators=(',', ':')).encode(); jb += b' ' * (-len(jb) % 4); open(path, 'wb').write(struct.pack('<4sIII4s', b'glTF', 2, 28 + len(jb) + len(blob), len(jb), b'JSON') + jb + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
def webp(im, q):
    s = bpy.context.scene.render.image_settings; s.file_format = 'WEBP'; s.color_mode = 'RGBA'; s.quality = q; path = f'{WORK}/{KIND}_{im.name}.webp'; v = bpy.context.scene.view_settings; v.view_transform = 'Raw'; im.colorspace_settings.name = 'Non-Color'; im.save_render(path); im.colorspace_settings.name = 'sRGB'; v.view_transform = 'Standard'; return path
os.makedirs(OUT, exist_ok=True); glb(f'{WORK}/{KIND}.glb', [('coat', B, webp(skin_im, 88))] + ([('fur', fur, webp(tuft_im, 70))] if fur else [])); bpy.context.scene.render.image_settings.file_format = 'PNG'; import shutil; shutil.copy(f'{WORK}/{KIND}.glb', f'{OUT}/{KIND}.part'); os.replace(f'{OUT}/{KIND}.part', f'{OUT}/{KIND}.glb'); print('SIZE', os.path.getsize(f'{OUT}/{KIND}.glb') // 1024, 'KB')

# ---------- test pictures: side, three-quarter, front, back, head
def light(rot, e, c): l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = c; l.angle = .1; l.use_shadow = True; o = bpy.data.objects.new('s', l); o.rotation_euler = [math.radians(a) for a in rot]; col.objects.link(o)
light((50, 0, -40), 3.2, (1, .92, .82)); light((60, 0, 130), .9, (.7, .8, 1)); s = bpy.context.scene; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.22, .24, .25, 1)
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); col.objects.link(co); s.camera = co; s.render.engine = 'BLENDER_EEVEE_NEXT' if bpy.app.version < (5, 0) else 'CYCLES'; s.cycles.samples = 12; s.cycles.use_denoising = False; s.render.resolution_x = 800; s.render.resolution_y = 600; s.eevee.taa_render_samples = 16; s.view_settings.view_transform = 'Standard'
box = B['P'].min(0), B['P'].max(0); mid = (box[0] + box[1]) / 2; big = float(np.linalg.norm(box[1] - box[0])); hd = spot(A.get('portrait', [*(A['eye'][:2] if A.get('eye') else [MID, GND])])); hs = A.get('headsize', 90) * K; shots = []
def shot(name, az, el, at, d, lens):
    a, e = math.radians(az), math.radians(el); v = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)]); p = toB(at + v * d); co.location = p; co.rotation_euler = (toB(at) - p).to_track_quat('-Z', 'Y').to_euler(); cam.lens = lens; s.render.filepath = f'{WORK}/{KIND}_{name}.png'; bpy.ops.render.render(write_still=True); shots.append(load(s.render.filepath))
shot('side', 90, 4, mid, big * 3.3, 85); shot('q', 40, 14, mid, big * 3.1, 85); shot('front', 4, 5, mid, big * 3, 85); shot('back', 150, 25, mid, big * 3.1, 85); hc = np.array([0, hd[1], hd[2]]); shot('head', 48, 8, hc, hs * 5, 85); shot('face', 6, 6, hc, hs * 5, 85)
sheet = np.concatenate([np.concatenate(shots[:3], 1), np.concatenate(shots[3:], 1)], 0); None if SHEET is None else image('spread', np.dstack([SHEET, np.ones(SHEET.shape[:2])])[::-1]); im = bpy.data.images.new('sheet', sheet.shape[1], sheet.shape[0]); im.pixels.foreach_set(np.dstack([sheet, np.ones(sheet.shape[:2])])[::-1].astype(np.float32).ravel()); im.filepath_raw = f'{WORK}/{KIND}.png'; im.file_format = 'PNG'; im.save()
