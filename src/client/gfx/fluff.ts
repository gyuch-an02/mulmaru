// What makes a cat sweet to look at: a big round head with a short nose on a short neck, short legs, wide eyes and a deep soft coat.
// The bodies are sculpted after real slender cats (tools/beasts); here they are pressed into that shape and given their fur.
import { G, T, THREE } from './shape.ts';
import type { BoneDef } from './flesh.ts';
import { clamp, rng } from '../../sim/rng.ts';

type V3 = [number, number, number];
/** From 0 at `a` to 1 at `b`, whichever is the greater. */
const step = (v: number, a: number, b: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
/** The sculpted cat, in metres: base of the neck and of the skull (height, depth), and the eyes. */
const AT = { neck: [0.2501, 0.1415], head: [0.2919, 0.1856], eye: [0.0197, 0.2945, 0.215] as V3 } as const;
/** How the shape changes: size of the head, how far it comes back and down to the shoulders, length left of the nose and of the legs, breadth of cheeks and trunk. */
const CUTE = { head: 1.3, down: 0.022, back: 0.022, nose: 0.66, cheeks: 0.15, legs: 0.82, trunk: 1.1 };
/** Where a spot of the sculpted body comes to lie. */
export function plump([x, y, z]: readonly [number, number, number]): V3 {
  const [ny, nz] = AT.neck, [hy, hz] = AT.head, dy = hy - ny, dz = hz - nz, k = step(((y - ny) * dy + (z - nz) * dz) / (dy * dy + dz * dz), 0.15, 0.95), C = CUTE;
  const qz = z > 0.205 ? 0.205 + (z - 0.205) * C.nose : z, cheek = 1 + C.cheeks * Math.exp(-(((y - 0.272) / 0.026) ** 2) - (((z - 0.208) / 0.03) ** 2)), to: V3 = [x * C.head * cheek, hy + (y - hy) * C.head - C.down, hz + (qz - hz) * C.head - C.back];
  const wide = lerpTo(1, C.trunk, step(y, 0.1, 0.17) * step(z, -0.19, -0.14)), low = 0.165, at: V3 = [x * wide, y, z], mix = (i: number) => at[i]! + (to[i]! - at[i]!) * k, h = mix(1);
  return [mix(0), h < low ? h * C.legs : h - low * (1 - C.legs), mix(2)];
}
const lerpTo = (a: number, b: number, k: number) => a + (b - a) * k;
/** The eyes of a cat: where they are, and how wide and high. */
const [ex, ey, ez] = plump(AT.eye); export const EYES = { x: ex + 0.0008, y: ey, w: 0.0134, h: 0.0126, z: ez - 0.03 };
export const IRIS: Record<string, [string, string]> = { cat_cheese: ['#7a4410', '#c98a2c'], cat_mackerel: ['#39501f', '#8fa648'], cat_calico: ['#6b4a12', '#c9a23c'], cat_tuxedo: ['#465418', '#aeb346'] };

/** How deep the fur is at a spot of the sculpted body, in metres, by the bones it hangs on. */
const DEPTH: Record<string, number> = { body: 0.025, loin: 0.026, neck: 0.031, head: 0.015, ear: 0.0025, tail: 0.03, upF: 0.016, upB: 0.022, loF: 0.0055, loB: 0.0065 };
function depth([x, y, z]: V3, name: string) {
  const L = DEPTH[name] ?? DEPTH[name.slice(0, 4)] ?? DEPTH[name.slice(0, 3)] ?? 0; if (name !== 'head') return L * (name.startsWith('lo') ? step(y, 0.012, 0.05) : 1) * (1 + 0.5 * step(z, 0.1, 0.15) * step(y, 0.3, 0.23) * step(y, 0.13, 0.18));
  const eye = Math.hypot((Math.abs(x) - AT.eye[0]) / 0.0165, (y - AT.eye[1]) / 0.0165), muzzle = step(z, 0.236, 0.212); return L * step(eye, 0.85, 1.6) * (0.16 + 0.84 * muzzle) * lerpTo(0.55, 1.5, step(y, 0.305, 0.27));
}
/** Which way the hairs lie. */
const lie = ([x, y]: V3, name: string): V3 => (name === 'head' ? [Math.sign(x) * 0.5, (y - 0.285) * 14, -1] : name.startsWith('tail') ? [0, -0.9, -0.5] : name.startsWith('lo') || name.startsWith('up') ? [0, -1, -0.45] : [0, -0.5, -1]);

/** Layers of the coat, from the skin to the tips. The first four alone are enough from afar. */
const LAYERS = [0.25, 0.5, 0.72, 0.9, 0.12, 0.38, 0.61, 0.81, 1].map((v) => v * 0.97), FAR = { m: 11, n: 4 };
/** Presses the skin of a cat into shape and returns its fur: the skin again and again, each time further out, for the hairs to be cut from. */
export function groom(g: THREE.BufferGeometry, defs: BoneDef[]): THREE.BufferGeometry {
  const p = g.attributes.position!, n = p.count, I = g.attributes.skinIndex!, W = g.attributes.skinWeight!, ix = Array.from(g.index!.array), same = new Map<string, number>(), id = new Int32Array(n), old: V3[] = [];
  for (let i = 0; i < n; i++) { const v: V3 = [p.getX(i), p.getY(i), p.getZ(i)], key = v.map((c) => Math.round(c * 2e4)).join(); old.push(v); if (!same.has(key)) same.set(key, same.size); id[i] = same.get(key)!; }
  /* whiskers are pieces of their own, and bare */ const up = Int32Array.from({ length: same.size }, (_, i) => i), root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; }; for (let i = 0; i < ix.length; i += 3) { const a = root(id[ix[i]!]!); up[root(id[ix[i + 1]!]!)] = a; up[root(id[ix[i + 2]!]!)] = a; }
  const size = new Map<number, number>(); for (let i = 0; i < same.size; i++) size.set(root(i), (size.get(root(i)) ?? 0) + 1); const trunk = [...size].sort((a, b) => b[1] - a[1])[0]![0];
  for (let i = 0; i < n; i++) p.setXYZ(i, ...plump(old[i]!)); const sum = new Float32Array(same.size * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < ix.length; i += 3) { a.fromBufferAttribute(p, ix[i]!); b.fromBufferAttribute(p, ix[i + 1]!).sub(a); c.fromBufferAttribute(p, ix[i + 2]!).sub(a); b.cross(c); for (let j = 0; j < 3; j++) { const k = id[ix[i + j]!]! * 3; sum[k]! += b.x; sum[k + 1]! += b.y; sum[k + 2]! += b.z; } }
  const N = g.attributes.normal!; for (let i = 0; i < n; i++) { const k = id[i]! * 3; a.set(sum[k]!, sum[k + 1]!, sum[k + 2]!); if (a.lengthSq() > 1e-20) { a.normalize(); N.setXYZ(i, a.x, a.y, a.z); } }
  const L = new Float32Array(n), F = new Float32Array(n * 3); for (let i = 0; i < n; i++) { if (root(id[i]!) !== trunk) continue; a.set(0, 0, 0); let l = 0; for (let j = 0; j < 4; j++) { const w = W.getComponent(i, j), name = defs[I.getComponent(i, j)]?.name ?? ''; if (w <= 0) continue; l += w * depth(old[i]!, name); a.add(b.set(...lie(old[i]!, name)).normalize().multiplyScalar(w)); } L[i] = l; b.fromBufferAttribute(N, i); a.addScaledVector(b, -a.dot(b)); if (a.length() > 1) a.normalize(); a.toArray(F, i * 3); }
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
/** Wide eyes painted over the sculpted ones: a dark rim, a bright iris, a big round pupil and the sky in it. `u` and `v` go from -1 to 1 over the eye, `side` is 1 on its left. */
export function gaze(kind: string, u: any, v: any, x: any): any {
  const [deep, lit] = (IRIS[kind] ?? IRIS.cat_cheese!).map((c) => T.color(new THREE.Color(c))), r = u.mul(u).add(v.mul(v)).sqrt(), pupil = T.smoothstep(0.74, 0.6, T.vec2(u.mul(1.16), v).length()), iris = T.mix(lit as any, deep as any, T.smoothstep(0.45, -0.55, v.negate().add(r.mul(0.25))).mul(0.75)), dot = (a: number, b: number, s: number) => T.smoothstep(s, s * 0.7, T.vec2(x.sub(a), v.sub(b)).length());
  const c = T.mix(T.mix(iris, T.vec3(0.006, 0.005, 0.005), pupil), T.vec3(0.012, 0.009, 0.008), T.smoothstep(0.84, 0.96, r)).mul(T.smoothstep(1.15, 0.35, v.add(u.mul(u).mul(0.25))).mul(0.6).add(0.4)); return T.mix(c, T.vec3(0.95, 0.97, 1), T.max(dot(-0.26, 0.3, 0.24), dot(0.26, -0.34, 0.12).mul(0.45)));
}
/** For the picture in the book, which is made of plain coloured corners: the skin cut fine enough to show its pattern, single hairs over the whole coat and the two wide eyes. `head` moves what belongs to the head. */
export function dressed(kind: string, map: THREE.Texture, skin: THREE.BufferGeometry, head: (v: THREE.Vector3, i: number) => THREE.Vector3): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], C: number[] = [], im = map.image as ImageBitmap, cv = document.createElement('canvas'), d2 = cv.getContext('2d', { willReadFrequently: true })!; cv.width = im.width; cv.height = im.height; d2.drawImage(im, 0, 0); const px = d2.getImageData(0, 0, im.width, im.height).data, col = new THREE.Color(), hueAt = (u: number, w: number) => { const k = (Math.round(clamp(w) * (im.height - 1)) * im.width + Math.round(clamp(u) * (im.width - 1))) * 4; col.setRGB(px[k]! / 255, px[k + 1]! / 255, px[k + 2]! / 255, THREE.SRGBColorSpace); /* the light of the pictures takes colour away */ const g = col.r * 0.3 + col.g * 0.55 + col.b * 0.15; return [col.r, col.g, col.b].map((q) => Math.max(0, g + (q - g) * 1.5)); };
  const I = skin.index!, { L, F } = skin.userData.fur as { L: Float32Array; F: Float32Array }, r = rng(5), p = skin.attributes.position!, n = skin.attributes.normal!, uv = skin.attributes.uv!, corner = (at: THREE.Vector3, no: THREE.Vector3, c: readonly number[], k = 1) => { P.push(at.x, at.y, at.z); N.push(no.x, no.y, no.z); C.push(c[0]! * k, c[1]! * k, c[2]! * k, 0); }, way = new THREE.Vector3(), tip = new THREE.Vector3(), wide = new THREE.Vector3(), v = new THREE.Vector3(), CUT = 2;
  for (let f = 0; f < I.count; f += 3) {
    const q = [0, 1, 2].map((j) => I.getX(f + j)), at = q.map((i) => head(new THREE.Vector3().fromBufferAttribute(p, i), i)), no = q.map((i) => new THREE.Vector3().fromBufferAttribute(n, i)), l = (L[q[0]!]! + L[q[1]!]! + L[q[2]!]!) / 3, blend = (a: number, b: number) => { const w = [1 - a - b, a, b], o = new THREE.Vector3(), m = new THREE.Vector3(); let x = 0, y = 0; q.forEach((i, j) => { o.addScaledVector(at[j]!, w[j]!); m.addScaledVector(no[j]!, w[j]!); x += uv.getX(i) * w[j]!; y += uv.getY(i) * w[j]!; }); return { o, m: m.normalize(), c: hueAt(x, y), w }; };
    for (let a = 0; a < CUT; a++) for (let b = 0; b < CUT - a; b++) for (const t of a + b < CUT - 1 ? [[[a, b], [a + 1, b], [a, b + 1]], [[a + 1, b], [a + 1, b + 1], [a, b + 1]]] : [[[a, b], [a + 1, b], [a, b + 1]]]) for (const [x, y] of t) { const e = blend(x! / CUT, y! / CUT); corner(e.o, e.m, e.c); }
    if (l < 0.002) continue; for (let h = 0; h < 4; h++) { let a = r(), b = r(); if (a + b > 1) { a = 1 - a; b = 1 - b; } const e = blend(a, b), long = l * (0.55 + r() * 0.4), k = 0.9 + r() * 0.25; way.set(0, 0, 0); q.forEach((i, j) => way.addScaledVector(v.fromArray(F, i * 3), e.w[j]!)); tip.copy(e.o).addScaledVector(e.m, long * 0.6).addScaledVector(way, long); wide.crossVectors(e.m, way).normalize().multiplyScalar(0.0016 + long * 0.07); corner(v.copy(e.o).add(wide), e.m, e.c, k * 0.85); corner(v.copy(e.o).sub(wide), e.m, e.c, k * 0.85); corner(tip, e.m, e.c, k * 1.08); }
  }
  const [deep, lit] = (IRIS[kind] ?? IRIS.cat_cheese!).map((c) => new THREE.Color(c)), ring = [0, 0.16, 0.32, 0.48, 0.6, 0.7, 0.8, 0.88, 0.95, 1.02], seg = 28, spot = (x: number, y: number) => { let best = 1e9, k = 0; for (let i = 0; i < p.count; i++) { if (p.getZ(i) < EYES.z || L[i]! > 0.006) continue; const d = Math.hypot(p.getX(i) - x, p.getY(i) - y); if (d < best) { best = d; k = i; } } return k; };
  for (const s of [1, -1]) { const mid = spot(s * EYES.x, EYES.y), nm = new THREE.Vector3().fromBufferAttribute(n, mid).setY(0.05).normalize(), o = new THREE.Vector3(s * EYES.x, EYES.y, p.getZ(mid)), across = new THREE.Vector3(0, 1, 0).cross(nm).normalize(), upright = new THREE.Vector3().crossVectors(nm, across), pt = (i: number, j: number) => { const a = (j / seg) * Math.PI * 2, u = Math.cos(a) * ring[i]!, w = Math.sin(a) * ring[i]!; return { u, w, at: head(o.clone().addScaledVector(across, u * EYES.w).addScaledVector(upright, w * EYES.h).addScaledVector(nm, 0.0005 + 0.0045 * (1 - ring[i]! ** 2)), mid), no: nm.clone().addScaledVector(across, u * 0.6).addScaledVector(upright, w * 0.6).normalize() }; }, hue = (u: number, w: number) => { const d = Math.hypot(u, w); if (Math.hypot(u + 0.26, w - 0.3) < 0.2) return [0.9, 0.93, 1]; if (Math.hypot(u * 1.16, w) < 0.68 || d > 0.88) return [0.008, 0.007, 0.006]; const c = lit!.clone().lerp(deep!, step(w, -0.5, 0.6) * 0.75).multiplyScalar(0.7); return [c.r, c.g, c.b]; };
    for (let i = 0; i < ring.length - 1; i++) for (let j = 0; j < seg; j++) for (const t of [[[i, j], [i + 1, j], [i + 1, j + 1]], [[i, j], [i + 1, j + 1], [i, j + 1]]]) { const c = t.map(([a, b]) => pt(a!, b!)), h = hue((c[0]!.u + c[1]!.u + c[2]!.u) / 3, (c[0]!.w + c[1]!.w + c[2]!.w) / 3); for (const e of c) corner(e.at, e.no, h); } }
  const out = new THREE.BufferGeometry(); for (const [name, arr, k] of [['position', P, 3], ['normal', N, 3], ['tone', C, 4]] as const) out.setAttribute(name, new THREE.Float32BufferAttribute(arr, k)); return out;
}
