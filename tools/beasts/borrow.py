"""Gives the sculpted cats (sculpt.py) the heads of free models: mint.gg, CC0 1.0. See assets/provenance.yaml.

python tools/beasts/borrow.py <folder of sculpted cat_*.glb> <folder of the free models> <folder to write to> [kind ...]

The body is pressed into the shape of a cat that is sweet to look at (`plump`), its own head is taken off at the neck and the
borrowed one put on: behind the cut it runs out onto the neck of the body, in place, in colour and in the bones it hangs on.
How long the fur is at each corner goes along as `_FUR`, for src/client/gfx/fluff.ts to grow it. Needs bpy, scipy and pillow.
"""
import io, json, struct, sys, colorsys
import numpy as np, bpy
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

BASE, FREE, OUT, *KINDS = sys.argv[1:]
# of each free model, in its own measure: middle of the face, eye (out from the middle, height, depth) and half its width and height,
# throat and nape where its head ends (height, depth), breadth of the head; `wide` is that breadth on our cat, in metres
HEADS = dict(
    cat_cheese=dict(of='tabby-house-cat', body='cat_cheese', mid=-.0275, eye=(.118, .525, .83), iris=(.062, .066), throat=(.2, .60), nape=(.60, .38), breadth=.65, wide=.112, hue='amber', pupil=(.42, .62), like=1),
    cat_mackerel=dict(of='american-shorthair-cat', body='cat_mackerel', mid=0, eye=(.118, .575, .84), iris=(.056, .05), throat=(.3, .68), nape=(.62, .40), breadth=.58, wide=.11, hue='moss', warm=[1.06, 1, .88], pupil=(.4, .62), like=1),
    cat_calico=dict(of='calico-cat', body='cat_calico', mid=-.16, eye=(.112, .55, .85), iris=(.056, .05), throat=(.33, .72), nape=(.55, .42), breadth=.62, wide=.11, hue='amber', open=.9, pupil=(.54, .66), like=.5, scruff=1),
    cat_tuxedo=dict(of='tuxedo-cat', body='cat_tuxedo', mid=-.005, eye=(.1, .475, .86), iris=(.045, .034), throat=(.3, .70), nape=(.47, .45), breadth=.46, wide=.1, hue='moss', open=.88, pupil=(.54, .68), like=0),
    cat_kitten=dict(of='realistic-kitten', body='cat_cheese', mid=-.0, eye=(.117, .45, .83), iris=(.066, .066), throat=(.2, .69), nape=(.50, .36), breadth=.62, wide=.112, hue='', like=1),
)
UP, ON = .011, .012   # how much higher and further on its eyes are than those of the sculpted cat
TRIS, RUN, TEX = 3600, .026, 1024   # triangles of a head, metres over which it runs out onto the neck, width of its picture

def step(v, a, b): k = np.clip((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def lin(c): return np.where(c <= .04045, c / 12.92, ((np.maximum(c, 0) + .055) / 1.055) ** 2.4)
def srgb(c): return np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)

# ---- reading a .glb
KIND = {5120: 'i1', 5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; WIDE = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16)
class Glb:
    def __init__(s, f):
        b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; s.j = json.loads(b[20:20 + n]); s.b = b[28 + n:]
    def raw(s, i): v = s.j['bufferViews'][i]; o = v.get('byteOffset', 0); return s.b[o:o + v['byteLength']]
    def acc(s, i):
        a = s.j['accessors'][i]; t = np.dtype(KIND[a['componentType']]); c = WIDE[a['type']]; assert 'byteStride' not in s.j['bufferViews'][a['bufferView']]
        d = np.frombuffer(s.raw(a['bufferView']), t, a['count'] * c, a.get('byteOffset', 0)).reshape(-1, c)
        return np.maximum(d / np.iinfo(t).max, -1) if a.get('normalized') else d.copy()
    def mesh(s): p = s.j['meshes'][0]['primitives'][0]; return {k: s.acc(v) for k, v in p['attributes'].items() if k != 'NORMAL'}, s.acc(p['indices']).reshape(-1, 3).astype(int)
    def image(s, k): return Image.open(io.BytesIO(s.raw(s.j['images'][k]['bufferView'])))

# ---- the shape of a sweet cat: how the sculpted body is pressed (metres; base of the neck and of the skull: height, depth)
NECK, HEAD = np.array([.2501, .1415]), np.array([.2919, .1856]); BIG, DOWN, BACK, LEGS, TRUNK = 1.3, .022, .022, .82, 1.1
def plump(p):
    x, y, z = p.T; d = HEAD - NECK; k = step(((y - NECK[0]) * d[0] + (z - NECK[1]) * d[1]) / (d @ d), .15, .95)
    to = np.stack([x * BIG, HEAD[0] + (y - HEAD[0]) * BIG - DOWN, HEAD[1] + (z - HEAD[1]) * BIG - BACK], 1)
    wide = 1 + (TRUNK - 1) * step(y, .1, .17) * step(z, -.19, -.14); at = np.stack([x * wide, y, z], 1); m = at + (to - at) * k[:, None]
    h = m[:, 1]; m[:, 1] = np.where(h < .165, h * LEGS, h - .165 * (1 - LEGS)); return m
DEPTH = dict(body=.025, neck=.031, head=.015, earL=.0025, earR=.0025, tail=.03, upFL=.016, upFR=.016, upBL=.022, upBR=.022, loFL=.0055, loFR=.0055, loBL=.0065, loBR=.0065)
def depth(p, W, names):
    x, y, z = p.T; out = np.zeros(len(p))
    for i, n in enumerate(names): out += W[:, i] * DEPTH[n] * (step(y, .012, .05) if n[:2] == 'lo' else 1) * (1 + .25 * step(z, .1, .15) * step(-y, -.24, -.2) * step(y, .13, .18))
    return out

def fewer(P, I, U, n, w):
    """The same surface with about n triangles; where w is 0, in the face, all of them stay."""
    me = bpy.data.meshes.new('h'); me.from_pydata(P.tolist(), [], I.tolist()); uv = me.uv_layers.new(); uv.data.foreach_set('uv', U[I.ravel()].ravel().astype(np.float32)); o = bpy.data.objects.new('h', me); bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True); grp = o.vertex_groups.new(name='w'); [grp.add([int(i)], float(v), 'REPLACE') for i, v in enumerate(w)]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-6); bpy.ops.object.mode_set(mode='OBJECT')
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / len(I)); m.vertex_group = 'w'; m.vertex_group_factor = 10; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = e.to_mesh(); q.calc_loop_triangles()
    V = np.array([v.co for v in q.vertices]); L = np.array([t.loops for t in q.loop_triangles]); T = np.array([t.vertices for t in q.loop_triangles]); uv = np.array([d.uv for d in q.uv_layers[0].data]); bpy.data.objects.remove(o)
    key = np.concatenate([T.ravel()[:, None], np.round(uv[L.ravel()] * 1e5)], 1); _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True); return V[T.ravel()[first]], back.reshape(-1, 3), uv[L.ravel()[first]]

def normals(P, I):
    _, at = np.unique(np.round(P * 2e4), axis=0, return_inverse=True); at = at.ravel(); f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); s = np.zeros((at.max() + 1, 3))
    for j in range(3): np.add.at(s, at[I[:, j]], f)
    return unit(s[at])
def look(im, uv): h, w = im.shape[:2]; return im[np.clip((uv[:, 1] * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)]
def texels(I, U, n):
    """For every spot of a picture n wide: the triangle that shows it and where in the triangle."""
    tri = np.full((n, n), -1); bar = np.zeros((n, n, 3), np.float32)
    for t, (a, b, c) in enumerate(U[I] * n - .5):
        lo = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1, 0); hi = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 1, n - 1); d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-12 or (hi < lo).any(): continue
        y, x = np.mgrid[lo[1]:hi[1] + 1, lo[0]:hi[0] + 1]; u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d; v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d; w = np.stack([u, v, 1 - u - v], -1); ok = w.min(-1) > -.08; tri[y[ok], x[ok]] = t; q = np.clip(w[ok], 0, 1); bar[y[ok], x[ok]] = q / q.sum(1, keepdims=True)
    return tri, bar

def graft(kind):
    H = HEADS[kind]; g = Glb(f'{BASE}/{H["body"]}.glb'); a, I = g.mesh(); names = [n['name'] for n in g.j['nodes'] if n.get('name') not in ('coat', None)]; joints = g.j['skins'][0]['joints']; jn = [g.j['nodes'][i]['name'] for i in joints]
    W = np.zeros((len(a['POSITION']), len(jn))); [np.add.at(W, (np.arange(len(W)), a['JOINTS_0'][:, k]), a['WEIGHTS_0'][:, k]) for k in range(4)]; W /= W.sum(1, keepdims=True)
    raw = a['POSITION'].astype(float); fur = depth(raw, W, jn); P = plump(raw); U = a['TEXCOORD_0'].astype(float)
    # the joints, in the same way
    at = {}
    def walk(i, o): o = o + np.array(g.j['nodes'][i].get('translation', [0, 0, 0])); at[g.j['nodes'][i]['name']] = o; [walk(c, o) for c in g.j['nodes'][i].get('children', [])]
    walk(joints[0], np.zeros(3)); at = {k: plump(v[None])[0] for k, v in at.items()}
    # the borrowed head, in metres, its eyes where those of the sculpted cat were
    f = Glb(f'{FREE}/{H["of"]}.glb'); b, J = f.mesh(); Q = b['POSITION'].astype(float); V = b['TEXCOORD_0'].astype(float); s = H['wide'] / H['breadth']; ey = plump(np.array([[.0197, .2945, .215]]))[0]; put = lambda q: (q - [H['mid'], H['eye'][1], H['eye'][2]]) * s + [0, ey[1] + UP, ey[2] + ON]
    Q = put(Q); th, na = [put(np.array([H['mid'], *H[k]]))[1:] for k in ('throat', 'nape')]; way = np.array([-(th - na)[1], (th - na)[0]]); way /= np.linalg.norm(way); way *= np.sign(way @ [0, 1]) or 1; ahead = lambda p: (p[:, 1:] - th) @ way
    J = J[(ahead(Q)[J] > -RUN).any(1)]; J = J[(Q[J][..., 1] > .12).all(1)]; use, back = np.unique(J, return_inverse=True); OQ, OJ, OV = Q[use], back.reshape(-1, 3), V[use]   # as it came: what its picture shows
    _, at_, many = np.unique(np.round(OQ * 1e5), axis=0, return_inverse=True, return_counts=True); seam = many[at_.ravel()] > 1   # corners where its picture is cut stay, or it is smeared
    mid = [H['eye'][0] * s, ey[1] + UP - .006, ey[2] + ON]; near = np.linalg.norm((np.abs(OQ * [1, 0, 0]) + OQ * [0, 1, 1] - mid) / [.03, .024, .03], axis=1); Q, J, V = fewer(OQ, OJ, OV, TRIS, step(near, .7, 1.2) * np.where(seam, .05, 1))
    # the body keeps what lies behind the cut and is not its head
    hd = [jn.index(n) for n in ('head', 'earL', 'earR')]; gone = (W[:, hd].sum(1) > .55) | (ahead(P) > .004) & (P[:, 1] > .15); K = I[~gone[I].all(1)]; r = np.random.default_rng(3); ar = np.linalg.norm(np.cross(P[K[:, 1]] - P[K[:, 0]], P[K[:, 2]] - P[K[:, 0]]), axis=1); t = r.choice(len(K), 60000, p=ar / ar.sum()); w = r.dirichlet([1, 1, 1], 60000); mix = lambda A: (A[K[t]] * w[..., None]).sum(1); Sp, Su, Sw, Sf = mix(P), mix(U), mix(W), (fur[K[t]] * w).sum(1); tree = cKDTree(Sp)
    K = I[~(gone | (ahead(P) > -RUN * .2) & (P[:, 1] > .15))[I].all(1)]; nape = lambda p: 1 - .45 * step(ahead(p), -.05, -.02) * step(p[:, 1], na[0] - .03, na[0])
    chin = lambda p: nape(p) * (1 - .72 * step(p[:, 2], th[1] - .035, th[1] - .005) * step(p[:, 1], th[0] - .055, th[0] - .015)); fur = fur * chin(P); Sf = Sf * chin(Sp)
    body = np.array(g.image(0).convert('RGBA')).astype(np.float32) / 255; paint = np.array(f.image(f.j['textures'][f.j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']).convert('RGB').resize((TEX, TEX), Image.LANCZOS)).astype(np.float32) / 255
    back_ = np.clip(-ahead(Q) / RUN, 0, 1); d, near = tree.query(Q, k=12); nw = 1 / (d + .002); nw /= nw.sum(1, keepdims=True); on = (Sp[near] * nw[..., None]).sum(1); k = step(back_, .1, .95)[:, None]; Q0 = Q.copy(); Q = Q + (on - Q) * k
    scruff = lambda p, C: C
    if 'scruff' in H:   # where the head runs out onto patches of three colours they met in a grey smear and hard corners: one ginger patch lies over both there, torn at its edge like fur
        rn = np.random.default_rng(5); hair = gaussian_filter(rn.standard_normal((256, 512)), (5, .8), mode='wrap'); hair /= hair.std(); torn = gaussian_filter(rn.standard_normal((256, 512)), (9, 4), mode='wrap'); torn /= torn.std(); raw_ = lin(look(body, Su)[:, :3]); gold = (raw_[:, 0] > .12) & (raw_[:, 2] < raw_[:, 0] * .4); gold = raw_[gold].mean(0)
        def scruff(p, C):
            way_ = np.arctan2(p[:, 0], -(p[:, 2] - na[1] - .05)); i, j = (p[:, 1] * 2200 - p[:, 2] * 900).astype(int) % 256, (way_ / np.pi * 400).astype(int) % 512; far = np.linalg.norm((p - [0, na[0] - .012, na[1] - .006]) / [.06, .046, .05], axis=1) + torn[i, j] * .07
            k = (1 - step(far, .88, 1.06))[:, None]; return C + (gold * (1 + .16 * hair[i, j])[:, None] - C) * k
        body = np.array(Image.fromarray((body * 255).round().astype(np.uint8)).resize((TEX, TEX), Image.LANCZOS)).astype(np.float32) / 255; ti, ba = texels(I, U, TEX); on_ = ti >= 0; body[on_, :3] = srgb(np.clip(scruff((P[I[ti[on_]]] * ba[on_][..., None]).sum(1), lin(body[on_, :3])), 0, 1))
    # the bones of the head: all of it on the skull, the ears on their own, the run-out as the neck beneath
    sk = np.zeros((len(Q), len(jn))); ear = step(Q[:, 1], at['earL'][1] + .004, at['earL'][1] + .02) * step(np.abs(Q[:, 0]), .018, .03); sk[:, jn.index('head')] = 1 - ear; sk[:, jn.index('earL')] = ear * (Q[:, 0] > 0); sk[:, jn.index('earR')] = ear * (Q[:, 0] <= 0); k2 = step(back_, 0, .9)[:, None]; sk = sk * (1 - k2) + (Sw[near] * nw[..., None]).sum(1) * k2
    # colours
    e = np.array([H['eye'][0] * s, ey[1] + UP, ey[2] + ON]); iw, ih = H['iris'][0] * s, H['iris'][1] * s; tri, bar = texels(OJ, OV, TEX); m = tri >= 0; c3 = OJ[tri[m]]; bw = bar[m][..., None]; q = (OQ[c3] * bw).sum(1); c = paint[m]; 
    if H['hue']:   # the iris is where the picture is green
        r_ = (np.abs(np.abs(q[:, 0]) - e[0]) < iw * 1.5) & (np.abs(q[:, 1] - e[1]) < ih * 1.7) & (q[:, 2] > e[2] - .016); h_ = np.array([colorsys.rgb_to_hsv(*x) for x in c[r_]]); g_ = (h_[:, 1] > .24) & (h_[:, 2] > .2) & (h_[:, 0] > .17) & (h_[:, 0] < .5); G = np.abs(q[r_][g_][:, :2] * [1, 1]); lo, hi = np.percentile(G, 3, 0), np.percentile(G, 97, 0); e[:2] = (lo + hi) / 2; iw, ih = (hi - lo) / 2 * 1.08
    u = (np.abs(q[:, 0]) - e[0]) / iw; v = (q[:, 1] - e[1]) / ih; eye = (np.hypot(u, v) < 1.25) & (q[:, 2] > e[2] - .016)
    hsv = np.array([colorsys.rgb_to_hsv(*x) for x in c[eye]]); colour = (hsv[:, 1] > .32) & (hsv[:, 2] > .15) & (hsv[:, 0] > .14) & (hsv[:, 0] < .5)
    if H['hue']: h0, s0, v0 = dict(amber=(.105, .8, .92), moss=(.17, .55, .8))[H['hue']]; hsv[colour] = np.stack([h0 + (hsv[colour, 0] - np.median(hsv[colour, 0])) * .25, np.clip(hsv[colour, 1] * s0 / np.median(hsv[colour, 1]), 0, 1), np.clip(hsv[colour, 2] * v0 / np.median(hsv[colour, 2]), 0, 1)], 1); c[eye] = np.array([colorsys.hsv_to_rgb(*x) for x in hsv])
    if 'open' in H:   # eyes half shut in the model are opened: a round iris with a dark rim
        iw = min(iw, .0094); ih = iw * H['open']; e[1] += .0008; v = (q[:, 1] - e[1]) / ih; near_ = np.abs(q[:, 2] - e[2]) < .016; rr = np.hypot(u, v); iris = np.array(colorsys.hsv_to_rgb(*dict(amber=(.115, .8, .9), moss=(.17, .6, .8))[H['hue']])); tone = (iris * (1 - .45 * step(v, -.3, .9))[:, None]) * (1 - .9 * step(rr, .8, .97))[:, None]; k = (step(-rr, -1.08, -.98) * near_)[:, None]; c = c * (1 - k) + tone * k; eye = (rr < 1.25) & near_
    if 'pupil' in H:   # a wide dark pupil, with the sky in it: a slit looks stern
        pw, ph = H['pupil']; pu = np.hypot(u / pw, v / ph); k = step(-pu, -1.12, -.9)[:, None] * eye[:, None]; c = c * (1 - k) + .012 * k; side = np.sign(q[:, 0]) * u; gl = step(-np.hypot((side + .22) / .2, (v - .34) / .2), -1.1, -.8)[:, None] * eye[:, None]; c = c * (1 - gl) + .95 * gl
    _, nq = tree.query(q, k=24); under = look(body, Su[nq.ravel()]).reshape(len(q), 24, -1).mean(1); L = lin(c) * H.get('warm', [1, 1, 1])
    if H['like'] == .5:   # only its orange in the tone of its body's
        orange = lambda C: step((C[:, 0] - C[:, 2]) / np.maximum(C[:, 0], 1e-4), .6, .8) * step(C[:, 0], .08, .16); ref = lin(look(body, Su)[:, :3]); ref = ref[orange(ref) > .6].mean(0); w_ = orange(L) * ~(np.hypot(u, v) < 1.3) * (1 - step(L[:, 2] - L[:, 1], -.01, .01)); grey = L @ [.3, .55, .15]; L = L + (ref * (grey / grey[w_ > .6].mean())[:, None] ** .8 - L) * w_[:, None]
    elif H['like']:   # in the tones of its body: the dark and the light of its fur, white and bare skin left as they are
        grey = L @ [.3, .55, .15]; side = ~eye & (q[:, 2] < e[2] - .01) & (q[:, 1] > e[1] - .02); crown = (Sp[:, 1] > .17) & (Sp[:, 2] > .0); ref = lin(look(body, Su[crown])[:, :3]); rg = ref @ [.3, .55, .15]; lo, hi = np.percentile(grey[side], [10, 85]); k = np.clip((grey - lo) / (hi - lo), .12, 1.2)[:, None]; A, B = ref[rg < np.percentile(rg, 20)].mean(0), ref[rg > np.percentile(rg, 70)].mean(0); to = np.maximum(A + (B - A) * k, .2 * A)
        sat = (L.max(1) - L.min(1)) / np.maximum(L.max(1), 1e-4); pale = step(grey, hi * 1.15, hi * 1.9) if kind != 'cat_mackerel' else step(grey, hi * 1.25, hi * 2.2); pink = (L[:, 0] > L[:, 1] * 1.55) & (np.abs(q[:, 0]) < .009) & (q[:, 2] > e[2] + .01); f_ = (1 - pale) * (1 - step(1.5 - np.hypot(u, v), 0, .3) * (q[:, 2] > e[2] - .016)) * ~pink; L = L + (to - L) * f_[:, None]
    run = step(-ahead(q) / RUN, -.55, .55)[:, None]; L = scruff(q, L + (lin(under[:, :3]) - L) * run)
    dull = np.where(np.hypot(u, v) * (1 + 9 * (q[:, 2] < e[2] - .016)) < .95, .12, 1.)
    pic = np.zeros((TEX, TEX, 4), np.float32); pic[m] = np.concatenate([srgb(np.clip(L, 0, 1)), dull[:, None]], 1); ok = m.copy()
    for _ in range(8):   # the edges of its pieces run on into the empty space between
        sm, n = np.zeros_like(pic), np.zeros((TEX, TEX, 1))
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)): sm += np.roll(pic * ok[..., None], (dy, dx), (0, 1)); n += np.roll(ok, (dy, dx), (0, 1))[..., None]
        new = ~ok & (n[..., 0] > 0); pic[new] = (sm / np.maximum(n, 1))[new]; ok |= new
    pic[~ok] = [*pic[m][:, :3].mean(0), 1]; bi = Image.fromarray((body * 255).round().astype(np.uint8)); hb = bi.height * TEX // bi.width; full = Image.new('RGBA', (2 * TEX, TEX)); full.paste(bi.resize((TEX, TEX), Image.LANCZOS), (0, 0)); full.paste(Image.fromarray((pic * 255).round().astype(np.uint8)), (TEX, 0))
    # length of the fur on the head: bare nose and eyes, short in the face, full cheeks and nape
    er = np.hypot((np.abs(Q[:, 0]) - e[0]) / iw, (Q[:, 1] - e[1]) / ih); face = step(-Q[:, 2], -(e[2] + .004), -(e[2] - .03)); hf = .014 * face * step(er, 1.3, 2.6) * (1 + .55 * step(-Q[:, 1], -e[1], -(e[1] - .03))) * (1 - ear * .85); hf = hf * (1 - k2[:, 0]) + np.maximum((Sf[near] * nw).sum(1), .016 * step(Q[:, 1], th[0] + .01, th[0] + .04)) * k2[:, 0]
    keep, bk = np.unique(K, return_inverse=True); n0 = len(keep); PP = np.concatenate([P[keep], Q]); II = np.concatenate([bk.reshape(-1, 3), J + n0]); UU = np.concatenate([U[keep] * [.5, 1], V * [.5, 1] + [.5, 0]]); WW = np.concatenate([W[keep], sk]); FF = np.concatenate([fur[keep], hf]); N = normals(PP, II)
    top = np.argsort(-WW, 1)[:, :4]; tw = np.take_along_axis(WW, top, 1); tw /= tw.sum(1, keepdims=True); tq = np.round(tw * 255).astype(int); tq[:, 0] += 255 - tq.sum(1); top[tq == 0] = 0
    b_ = io.BytesIO(); full.save(b_, 'WEBP', quality=86, method=6, exact=True); write(f'{OUT}/{kind}.glb', g, jn, at, PP, N, UU, top, tq, FF, II, b_.getvalue())
    face_ = Q[(np.abs(Q[:, 0]) < .004) & (ahead(Q) > .02)]; nose = face_[face_[:, 2].argmax()]; print(kind, 'TRIS', len(II), 'HEAD', len(J), 'EYE', np.round([e[0], e[1], e[2] - .016, iw, ih], 4).tolist(), 'NOSE', np.round(nose, 4).tolist(), 'LID', '#' + ''.join(f'{int(x * 255):02x}' for x in np.median(srgb(np.clip(L[(np.abs(np.hypot(u, v) - 1.75) < .25) & (v > .3) & (q[:, 2] > e[2] - .02)], 0, 1)), 0)))

def write(path, g, jn, at, P, N, U, J, W, F, I, pic):
    blob, views, accs = bytearray(), [], []
    def view(b): blob.extend(b'\0' * (-len(blob) % 4)); views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(b))); blob.extend(b); return len(views) - 1
    def acc(a, ct, kind, norm=False, box=False): a = np.ascontiguousarray(a, dtype=KIND[ct]); q = dict(bufferView=view(a.tobytes()), componentType=ct, count=len(a), type=kind); q.update(dict(normalized=True) if norm else {}); q.update(dict(min=a.min(0).tolist(), max=a.max(0).tolist()) if box else {}); accs.append(q); return len(accs) - 1
    pad = lambda a: np.concatenate([a, np.zeros((len(a), 1))], 1); up = {}
    for n in g.j['nodes']: [up.__setitem__(g.j['nodes'][c]['name'], n['name']) for c in n.get('children', []) if 'name' in n]
    nodes = [dict(name=n, translation=(at[n] - (at[up[n]] if n in up else 0)).tolist()) for n in jn]
    for i, n in enumerate(jn):
        kids = [jn.index(c) for c, p in up.items() if p == n]
        if kids: nodes[i]['children'] = kids
    inv = np.stack([np.eye(4)] * len(jn)); inv[:, 3, :3] = [-at[n] for n in jn]
    at_ = dict(POSITION=acc(P, 5126, 'VEC3', box=True), TEXCOORD_0=acc(np.round(np.clip(U, 0, 1) * 65535), 5123, 'VEC2', True), JOINTS_0=acc(J, 5121, 'VEC4'), WEIGHTS_0=acc(W, 5121, 'VEC4', True), _FUR=acc(F[:, None], 5126, 'SCALAR')); v = np.round(pad(N) * 127).astype('i1'); accs.append(dict(bufferView=view(v.tobytes()), componentType=5120, count=len(v), type='VEC3', normalized=True)); views[-1]['byteStride'] = 4; at_['NORMAL'] = len(accs) - 1
    idx = acc(I.ravel()[:, None], 5123, 'SCALAR'); im = view(pic); ib = acc(inv.reshape(-1, 16), 5126, 'MAT4'); nodes.append(dict(name='coat', mesh=0, skin=0))
    j = dict(asset=dict(version='2.0', generator='mulmaru tools/beasts/borrow.py'), extensionsUsed=['KHR_mesh_quantization', 'EXT_texture_webp'], extensionsRequired=['KHR_mesh_quantization', 'EXT_texture_webp'], scene=0, scenes=[dict(nodes=[0, len(nodes) - 1])], nodes=nodes, skins=[dict(joints=list(range(len(jn))), inverseBindMatrices=ib)], meshes=[dict(name='coat', primitives=[dict(attributes=at_, indices=idx, material=0)])], materials=[dict(pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0))], textures=[dict(extensions=dict(EXT_texture_webp=dict(source=0)))], images=[dict(bufferView=im, mimeType='image/webp')], accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(blob))])
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); blob.extend(b'\0' * (-len(blob) % 4)); open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(blob)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(blob), 0x004E4942) + blob)

for k in KINDS or HEADS: graft(k)
