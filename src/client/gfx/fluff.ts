// The deep soft coat of a cat, grown from its skin. Its body and its face are made in tools/beasts (sculpt.py, borrow.py); how long
// the fur is at each spot comes with the body.
import { G, T, THREE } from './shape.ts';
import type { BoneDef } from './flesh.ts';
import { clamp, rng } from '../../sim/rng.ts';

type V3 = [number, number, number];
/** From 0 at `a` to 1 at `b`, whichever is the greater. */
const step = (v: number, a: number, b: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
/** Where the eyes of each cat are in its picture, as tools/beasts/borrow.py prints them, in metres: how far from the middle, how high, behind what depth there are none, half their width and height, and the colour of the fur over them. */
export const EYES: Record<string, { x: number; y: number; z: number; w: number; h: number; lid: string }> = {
  cat_cheese: { x: 0.0201, y: 0.2526, z: 0.1978, w: 0.0082, h: 0.0077, lid: '#caae9a' }, cat_mackerel: { x: 0.0214, y: 0.2523, z: 0.1978, w: 0.0077, h: 0.0056, lid: '#917f73' }, cat_calico: { x: 0.0209, y: 0.2522, z: 0.1978, w: 0.0094, h: 0.0085, lid: '#9e704b' },
  cat_tuxedo: { x: 0.0213, y: 0.2548, z: 0.1978, w: 0.009, h: 0.0079, lid: '#0d0e0f' }, cat_kitten: { x: 0.0211, y: 0.2546, z: 0.1978, w: 0.0119, h: 0.0119, lid: '#a7866e' },
};
/** Where a cat holds what it carries: height and depth of its lips. */
export const LIPS = [0.204, 0.225] as const;

/** Which way the hairs lie. */
const lie = ([x, y]: V3, name: string): V3 => (name === 'head' ? [Math.sign(x) * 0.5, (y - 0.24) * 11, -1] : name.startsWith('tail') ? [0, -0.9, -0.5] : name.startsWith('lo') || name.startsWith('up') ? [0, -1, -0.45] : [0, -0.5, -1]);

/** Layers of the coat, from the skin to the tips. The first four alone are enough from afar. */
const LAYERS = [0.25, 0.5, 0.72, 0.9, 0.12, 0.38, 0.61, 0.81, 1].map((v) => v * 0.97), FAR = { m: 11, n: 4 };
/** The fur of a cat: the skin again and again, each time further out, for the hairs to be cut from. */
export function groom(g: THREE.BufferGeometry, defs: BoneDef[]): THREE.BufferGeometry {
  const p = g.attributes.position!, n = p.count, I = g.attributes.skinIndex!, W = g.attributes.skinWeight!, long = g.attributes._fur!, ix = Array.from(g.index!.array), same = new Map<string, number>(), id = new Int32Array(n), old: V3[] = [];
  for (let i = 0; i < n; i++) { const v: V3 = [p.getX(i), p.getY(i), p.getZ(i)], key = v.map((c) => Math.round(c * 2e4)).join(); old.push(v); if (!same.has(key)) same.set(key, same.size); id[i] = same.get(key)!; }
  const sum = new Float32Array(same.size * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < ix.length; i += 3) { a.fromBufferAttribute(p, ix[i]!); b.fromBufferAttribute(p, ix[i + 1]!).sub(a); c.fromBufferAttribute(p, ix[i + 2]!).sub(a); b.cross(c); for (let j = 0; j < 3; j++) { const k = id[ix[i + j]!]! * 3; sum[k]! += b.x; sum[k + 1]! += b.y; sum[k + 2]! += b.z; } }
  const N = g.attributes.normal!; for (let i = 0; i < n; i++) { const k = id[i]! * 3; a.set(sum[k]!, sum[k + 1]!, sum[k + 2]!); if (a.lengthSq() > 1e-20) { a.normalize(); N.setXYZ(i, a.x, a.y, a.z); } }
  const L = new Float32Array(n), F = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a.set(0, 0, 0); const l = long.getX(i); for (let j = 0; j < 4; j++) { const w = W.getComponent(i, j), name = defs[I.getComponent(i, j)]?.name ?? ''; if (w <= 0) continue; a.add(b.set(...lie(old[i]!, name)).normalize().multiplyScalar(w)); } L[i] = l; b.fromBufferAttribute(N, i); a.addScaledVector(b, -a.dot(b)); if (a.length() > 1) a.normalize(); a.toArray(F, i * 3); }
  g.userData.fur = { L, F }; const tri: number[] = []; for (let i = 0; i < ix.length; i += 3) if (L[ix[i]!]! + L[ix[i + 1]!]! + L[ix[i + 2]!]! > 0.0045) tri.push(ix[i]!, ix[i + 1]!, ix[i + 2]!);
  const used = [...new Set(tri)], to = new Map(used.map((v, i) => [v, i])), m = used.length, K = LAYERS.length, P = new Float32Array(m * K * 3), Q = new Float32Array(m * K * 3), U = new Float32Array(m * K * 2), H = new Float32Array(m * K), SI = new Uint16Array(m * K * 4), SW = new Float32Array(m * K * 4), X = new Uint32Array(tri.length * K), uv = g.attributes.uv!;
  LAYERS.forEach((h, k) => { used.forEach((v, i) => { const at = k * m + i, l = L[v]!, out = l * h * 0.82, lay = l * h * h * 0.75; for (let j = 0; j < 3; j++) { Q[at * 3 + j] = N.getComponent(v, j); P[at * 3 + j] = p.getComponent(v, j) + N.getComponent(v, j) * out + F[v * 3 + j]! * lay; } U[at * 2] = uv.getX(v); U[at * 2 + 1] = uv.getY(v); H[at] = h; for (let j = 0; j < 4; j++) { SI[at * 4 + j] = I.getComponent(v, j); SW[at * 4 + j] = W.getComponent(v, j); } }); tri.forEach((v, i) => { X[k * tri.length + i] = to.get(v)! + k * m; }); });
  const f = new THREE.BufferGeometry(); for (const [name, arr, s] of [['position', P, 3], ['normal', Q, 3], ['uv', U, 2], ['lay', H, 1], ['skinIndex', SI, 4], ['skinWeight', SW, 4]] as const) f.setAttribute(name, new THREE.BufferAttribute(arr, s)); f.setIndex(new THREE.BufferAttribute(X, 1)); f.userData.layer = tri.length; return f;
}
/** Draws fewer layers of a cat that is far off. */
export function thin(m: THREE.Mesh): void { const at = new THREE.Vector3(), eye = new THREE.Vector3(), g = m.geometry, one = g.userData.layer as number; m.onBeforeRender = (_r, _s, cam) => { m.getWorldPosition(at); g.setDrawRange(0, one * (at.distanceTo(eye.setFromMatrixPosition(cam.matrixWorld)) > FAR.m ? FAR.n : LAYERS.length)); }; }

let hairs: THREE.DataTexture | undefined;
/** How high the hairs stand, seen from above: locks with finer hairs in them, to be laid side by side. */
function locks(): THREE.DataTexture {
  if (hairs) return hairs; const S = 256, r = rng(77), h = new Float32Array(S * S), sow = (count: number, wide: number, high: number) => { for (let i = 0; i < count; i++) { const x = r() * S, y = r() * S, R = wide * (0.75 + r() * 0.5), top = high * (0.6 + r() * 0.4); for (let v = Math.floor(y - R); v <= y + R; v++) for (let u = Math.floor(x - R); u <= x + R; u++) { const d = Math.hypot(u - x, v - y) / R; if (d >= 1) continue; const k = ((v + S) % S) * S + ((u + S) % S); h[k] = Math.max(h[k]!, top * (1 - d ** 1.5)); } } };
  sow(1500, 7.5, 1); const big = h.slice(); h.fill(0); sow(9000, 3, 1); const px = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { px.fill(255, i * 4, i * 4 + 4); px[i * 4] = Math.round(clamp(big[i]! * 0.68 + h[i]! * 0.42, 0, 1) * 255); }
  hairs = new THREE.DataTexture(px, S, S); hairs.wrapS = hairs.wrapT = THREE.RepeatWrapping; hairs.magFilter = THREE.LinearFilter; hairs.minFilter = THREE.LinearMipmapLinearFilter; hairs.generateMipmaps = true; hairs.needsUpdate = true; return hairs;
}
/** The fur in the colours of the skin it grows from, dark between the hairs and light at their tips. */
export function coatOf(map: THREE.Texture): THREE.Material {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }), h = (T.attribute('lay', 'float') as any).toVarying('vLay'), t = T.texture(map).rgb.mul(h.mul(0.42).add(0.7)), high = T.texture(locks(), T.uv().mul(4.5)).bias(-1).r;
  m.colorNode = t; m.emissiveNode = t.mul(T.mix(T.float(0.16), T.float(0.03), G.night)); m.maskNode = high.greaterThan(h.mul(0.86)); return m;
}
/** For the picture in the book, which is made of plain coloured corners: the skin cut fine enough to show its pattern and single hairs over the whole coat. `head` moves what belongs to the head. */
export function dressed(map: THREE.Texture, skin: THREE.BufferGeometry, head: (v: THREE.Vector3, i: number) => THREE.Vector3): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], C: number[] = [], im = map.image as ImageBitmap, cv = document.createElement('canvas'), d2 = cv.getContext('2d', { willReadFrequently: true })!; cv.width = im.width; cv.height = im.height; d2.drawImage(im, 0, 0); const px = d2.getImageData(0, 0, im.width, im.height).data, col = new THREE.Color(), hueAt = (u: number, w: number) => { const k = (Math.round(clamp(w) * (im.height - 1)) * im.width + Math.round(clamp(u) * (im.width - 1))) * 4; col.setRGB(px[k]! / 255, px[k + 1]! / 255, px[k + 2]! / 255, THREE.SRGBColorSpace); /* the light of the pictures takes colour away */ const g = col.r * 0.3 + col.g * 0.55 + col.b * 0.15; return [col.r, col.g, col.b].map((q) => Math.max(0, g + (q - g) * 1.5)); };
  const I = skin.index!, { L, F } = skin.userData.fur as { L: Float32Array; F: Float32Array }, r = rng(5), p = skin.attributes.position!, n = skin.attributes.normal!, uv = skin.attributes.uv!, corner = (at: THREE.Vector3, no: THREE.Vector3, c: readonly number[], k = 1) => { P.push(at.x, at.y, at.z); N.push(no.x, no.y, no.z); C.push(c[0]! * k, c[1]! * k, c[2]! * k, 0); }, way = new THREE.Vector3(), tip = new THREE.Vector3(), wide = new THREE.Vector3(), v = new THREE.Vector3(), CUT = 2;
  for (let f = 0; f < I.count; f += 3) {
    const q = [0, 1, 2].map((j) => I.getX(f + j)), at = q.map((i) => head(new THREE.Vector3().fromBufferAttribute(p, i), i)), no = q.map((i) => new THREE.Vector3().fromBufferAttribute(n, i)), l = (L[q[0]!]! + L[q[1]!]! + L[q[2]!]!) / 3, blend = (a: number, b: number) => { const w = [1 - a - b, a, b], o = new THREE.Vector3(), m = new THREE.Vector3(); let x = 0, y = 0; q.forEach((i, j) => { o.addScaledVector(at[j]!, w[j]!); m.addScaledVector(no[j]!, w[j]!); x += uv.getX(i) * w[j]!; y += uv.getY(i) * w[j]!; }); return { o, m: m.normalize(), c: hueAt(x, y), w }; };
    for (let a = 0; a < CUT; a++) for (let b = 0; b < CUT - a; b++) for (const t of a + b < CUT - 1 ? [[[a, b], [a + 1, b], [a, b + 1]], [[a + 1, b], [a + 1, b + 1], [a, b + 1]]] : [[[a, b], [a + 1, b], [a, b + 1]]]) for (const [x, y] of t) { const e = blend(x! / CUT, y! / CUT); corner(e.o, e.m, e.c); }
    if (l < 0.002) continue; for (let h = 0; h < 4; h++) { let a = r(), b = r(); if (a + b > 1) { a = 1 - a; b = 1 - b; } const e = blend(a, b), long = l * (0.55 + r() * 0.4), k = 0.9 + r() * 0.25; way.set(0, 0, 0); q.forEach((i, j) => way.addScaledVector(v.fromArray(F, i * 3), e.w[j]!)); tip.copy(e.o).addScaledVector(e.m, long * 0.6).addScaledVector(way, long); wide.crossVectors(e.m, way).normalize().multiplyScalar(0.0016 + long * 0.07); corner(v.copy(e.o).add(wide), e.m, e.c, k * 0.85); corner(v.copy(e.o).sub(wide), e.m, e.c, k * 0.85); corner(tip, e.m, e.c, k * 1.08); }
  }
  const out = new THREE.BufferGeometry(); for (const [name, arr, k] of [['position', P, 3], ['normal', N, 3], ['tone', C, 4]] as const) out.setAttribute(name, new THREE.Float32BufferAttribute(arr, k)); return out;
}
