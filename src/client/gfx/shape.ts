// Making shapes in code: a collector that merges coloured parts into one mesh, the shared painted material,
// and Crowd, which draws every copy of a model in one call.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, noise2, rng, step } from '../../sim/rng.ts';
import { BARK, hueOf, SKIN, wrap } from './surface.ts';

// ponytail: node chains are typed as any; @types/three cannot follow them and the shader compiler checks them.
export const T = TSL as any; // eslint-disable-line
export { THREE };
export type V3 = [number, number, number];
export const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const UP = vec(0, 1, 0), bumps = noise2(5);

/** How much of the sky a wet surface gives back, seen from straight above and how much more along it. */
export const SHEEN = { flat: 0.03, edge: 0.5 };
/** Values every material reads; the stage keeps them up to date. */
export const G = {
  time: T.uniform(0), wind: T.uniform(0.3), hero: T.uniform(new THREE.Vector3()), eye: T.uniform(new THREE.Vector3()), /** how wet the land lies, how far its hollows are filled, and how hard it rains now */ wet: T.uniform(0), pools: T.uniform(0), rain: T.uniform(0), /** the light of the sky that lies on wet things */ sky: T.uniform(new THREE.Color('#000')), snow: T.uniform(0), night: T.uniform(0), sea: T.uniform(0),
  /** 1 while a person is photographed for the book. */ room: T.uniform(0), /** 1 while the player is under a roof. */ indoors: T.uniform(0), /** 1 during a scripted scene. */ film: T.uniform(0), /** The year in the leaves: how far they have turned, how many are gone, how thick they lie. */ turned: T.uniform(0), fallen: T.uniform(0), lie: T.uniform(0), /** The way a felled tree goes down. */ fell: T.uniform(new THREE.Vector2(1, 0)),
};

// One block of ready-made noise replaces the long sums the graphics card would otherwise have to prepare and repeat.
// It wraps every 16 units; the second block holds the distance to the nearest of a scatter of points.
const WRAP = 16;
let blocks: [THREE.Data3DTexture, THREE.Data3DTexture] | null = null;
function noiseBlocks() {
  if (blocks) return blocks; const r = rng(4242), L = WRAP, id = (x: number, y: number, z: number) => ((z & (L - 1)) * L + (y & (L - 1))) * L + (x & (L - 1)), G3 = new Float32Array(L ** 3 * 3), dots = new Float32Array(L ** 3 * 3); for (let i = 0; i < L ** 3; i++) { const z = r() * 2 - 1, a = r() * 6.2832, q = Math.sqrt(1 - z * z); G3.set([Math.cos(a) * q, Math.sin(a) * q, z], i * 3); dots.set([r(), r(), r()], i * 3); }
  const make = (n: number, f: (x: number, y: number, z: number) => number) => { const d = new Uint16Array(n ** 3); let o = 0; for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[o++] = THREE.DataUtils.toHalfFloat(f((i + 0.5) * L / n, (j + 0.5) * L / n, (k + 0.5) * L / n)); const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.type = THREE.HalfFloatType; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }, ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const perlin = (x: number, y: number, z: number) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, eu = ease(u), ev = ease(v), ew = ease(w); let sum = 0; for (let c = 0; c < 8; c++) { const a = c & 1, b = (c >> 1) & 1, e = c >> 2, o = id(i + a, j + b, k + e) * 3; sum += (a ? eu : 1 - eu) * (b ? ev : 1 - ev) * (e ? ew : 1 - ew) * (G3[o]! * (u - a) + G3[o + 1]! * (v - b) + G3[o + 2]! * (w - e)); } return sum * 1.35; };
  const near = (x: number, y: number, z: number) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let m = 9; for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const o = id(i + a, j + b, k + c) * 3; m = Math.min(m, (i + a + dots[o]! - x) ** 2 + (j + b + dots[o + 1]! - y) ** 2 + (k + c + dots[o + 2]! - z) ** 2); } return Math.sqrt(m); };
  return blocks = [make(96, perlin), make(64, near)];
}
/** Smooth noise, about -1 to 1. */
export const noise = (v: any): any => T.texture3D(noiseBlocks()[0], T.vec3(v).div(WRAP)).level(0).r;
/** Layers of noise, each half the size and strength of the last. */
export const fractal = (v: any, n = 3): any => { const p = T.vec3(v); let s = noise(p); for (let i = 1; i < n; i++) s = s.add(noise(p.mul(2 ** i).add(i * 5.3)).mul(0.5 ** i)); return s; };
/** Rings of raindrops on still water, as the slope they give it: `at` in metres. Two nets of drops, each falling at its own time. */
export const rings = (at: any): any => [[2.1, 0.9], [3.3, 1.25]].map(([n, v], k) => { const q = at.mul(n).add(k * 17.3), id = q.floor().toVar(), lot = T.fract(T.sin(T.vec3(id.dot(T.vec2(127.1, 311.7)), id.dot(T.vec2(269.5, 183.3)), id.dot(T.vec2(113.5, 271.9)))).mul(43758.5453)).toVar(), age = T.fract(G.time.mul(v).add(lot.z)).toVar(), from = q.fract().sub(lot.xy.mul(0.4).add(0.3)).toVar(), r = from.length().max(0.02), wide = age.mul(0.3); return from.div(r).mul(T.sin(r.sub(wide).mul(55))).mul(T.smoothstep(0.09, 0, r.sub(wide).abs())).mul(age.oneMinus()); }).reduce((a: any, b: any) => a.add(b));
/** Distance to the nearest scattered point. */
export const cells = (v: any): any => T.texture3D(noiseBlocks()[1], T.vec3(v).div(WRAP)).level(0).r;

/** What a thing can be made of, by the number the shaders know it by. */
export const STUFF: Record<string, number> = { cloth: 1, sail: 2, leather: 3, fur: 4, white_pelt: 4, stick: 5, log: 5, plank: 5, boltwood: 5, baleen: 6, bone: 6, shell: 6, iron: 7, nails: 7, star: 7, scrap: 7.4, stone: 8, flint: 8, obsidian: 9, rope: 10, fibre: 11, gut: 12, scale: 13 };
const dyes = new Map<string, number>();
/** Tells what the colours of a table stand for, so that whatever is built in them gets the surface of its material. */
export function dyed<K extends Record<string, string>>(table: K): K { for (const [k, c] of Object.entries(table)) if (STUFF[k]) dyes.set(c, STUFF[k]!); return table; }
/** The fine surface of a material. `p` is where in the thing, in metres, `n` which way it faces there, `along` the way its grain runs. Gives height in metres, a colour to multiply with and how rough it is. */
export function madeOf(p: any, n: any, /** a plain number builds the one material alone, a node all of them */ kind: any, along: any): { h: any; c: any; r: any; on: any } {
  const one = typeof kind === 'number' ? Math.floor(kind) : 0, is = (k: number) => T.step(k - 0.5, kind).mul(T.step(kind, k + 0.499)), pick = (k: number, a: any, b: any) => (one ? (one === k ? a : b) : T.mix(b, a, is(k)));
  const size = p.fwidth().length().toVar(), seen = (pitch: number) => T.smoothstep(pitch * 0.55, pitch * 0.16, size);
  const an = n.abs(), nx = T.step(an.y.max(an.z), an.x), ny = nx.oneMinus().mul(T.step(an.z, an.y)), q = T.mix(T.mix(p.xy, p.xz, ny), p.zy, nx).toVar(), l = p.dot(along).toVar(), across = p.sub(along.mul(l));
  const weave = (pitch: number) => { const a = q.mul(Math.PI / pitch), s = T.vec2(T.sin(a.x), T.sin(a.y)), over = T.step(0, T.sin(a.x.mul(0.5)).mul(T.sin(a.y.mul(0.5)))); return T.mix(s.x.abs(), s.y.abs(), over).sub(0.6).mul(seen(pitch)).toVar(); };
  // One broad and one middling cloud serve every material; only the finest layer is its own.
  const broad = noise(p.mul(11)).toVar(), mid = noise(p.mul(pick(4, T.vec3(90, 26, 90), T.vec3(38)))).toVar(), fine = noise(pick(5, p.mul(300).sub(along.mul(l.mul(278))), pick(4, p.mul(T.vec3(330, 42, 330)), p.mul(260)))).toVar();
  const crease = T.smoothstep(0.16, 0, noise(p.mul(62).add(broad.mul(2))).abs()).mul(T.smoothstep(-0.25, 0.35, mid)).mul(seen(0.012)).toVar(), pores = cells(p.mul(210)).toVar(), ring = noise(across.mul(46).add(along.mul(l.mul(3.5)))).toVar();
  const twist = T.sin(l.mul(560).add(across.x.add(across.y).add(across.z).mul(420))).abs().toVar(), reed = T.sin(q.y.mul(Math.PI / 0.011).add(T.step(0, T.sin(q.x.mul(Math.PI / 0.022))).mul(Math.PI / 2))).abs().mul(seen(0.011)).toVar(), nick = T.smoothstep(0.05, 0, noise(p.mul(T.vec3(30, 210, 30)).add(broad)).abs()).mul(T.smoothstep(0.05, 0.4, mid)).toVar();
  // Horny plates, big and small, with dark skin between them.
  const plate = T.smoothstep(0.62, 0.3, cells(p.mul(T.vec3(100, 78, 100)).add(broad.mul(0.5)))).toVar(), knit = weave(0.0042), canvas = weave(0.0068), rust = T.smoothstep(7.2, 7.4, kind).mul(T.smoothstep(-0.1, 0.35, mid.add(broad.mul(0.8))));
  const fold = mid.mul(0.0014).add(broad.mul(0.002)), stain = broad.mul(0.2).add(mid.mul(0.12)).sub(crease.mul(0.1));
  /** By number: height, lightness, roughness. */
  const list: Record<number, [h: any, f: any, r: any]> = {
    1: [knit.mul(0.0011).add(fold), knit.mul(0.55).add(stain), T.float(0.95)],
    2: [canvas.mul(0.0011).add(fold), canvas.mul(0.55).add(stain), T.float(0.95)],
    3: [pores.mul(0.0005).mul(seen(0.005)).sub(crease.mul(0.00045)).add(broad.mul(0.0025)).add(mid.mul(0.0009)), broad.mul(0.5).add(mid.mul(0.24)).sub(crease.mul(0.13)).add(fine.mul(0.08)), broad.mul(0.12).add(0.55)],
    4: [fine.mul(0.0032).add(mid.mul(0.005)), fine.mul(0.55).add(mid.mul(0.45)).add(broad.mul(0.25)), T.float(1)],
    5: [fine.mul(0.0007).add(ring.mul(0.0011)), ring.mul(0.5).add(fine.mul(0.35)).add(broad.mul(0.14)), T.float(0.8)],
    6: [mid.mul(0.0007).sub(crease.mul(0.0002)), mid.mul(0.1).add(broad.mul(0.12)).sub(crease.mul(0.12)), T.float(0.55)],
    7: [mid.mul(0.0006).sub(nick.mul(0.0005)), nick.mul(0.5).add(mid.mul(0.24)).add(broad.mul(0.3)).sub(0.24), T.mix(T.float(0.5), T.float(0.88), rust)],
    8: [mid.mul(0.003).add(fine.mul(0.0008)).sub(crease.mul(0.0008)), mid.mul(0.35).add(fine.mul(0.3)).add(broad.mul(0.25)), T.float(0.92)],
    9: [T.sin(p.length().mul(150).add(broad.mul(5))).mul(0.0003), broad.mul(0.3), T.float(0.12)],
    10: [twist.mul(0.0022), twist.mul(0.75).sub(0.5).add(fine.mul(0.2)), T.float(0.95)],
    11: [reed.mul(0.0024).add(fine.mul(0.0006)), reed.mul(0.55).sub(0.32).add(fine.mul(0.35)).add(mid.mul(0.2)), T.float(0.95)],
    12: [ring.mul(0.0007), ring.mul(0.25), T.float(0.45)],
    13: [plate.mul(0.0024), plate.mul(0.4).sub(0.22).add(broad.mul(0.25)), T.float(0.56)],
  };
  const all = (i: 0 | 1 | 2) => (one ? list[one]![i] : Object.entries(list).map(([k, v]) => is(+k).mul(v[i])).reduce((a, b) => a.add(b)));
  // Damp browns the hollows of bone, rust sits on old iron, and the sky alone would make bare metal and stone blue.
  const tint = pick(6, T.mix(T.vec3(1), T.vec3(0.86, 0.7, 0.46), crease.mul(0.8)), pick(7, T.mix(T.vec3(1), T.vec3(1.25, 0.66, 0.38), rust.mul(0.75)).mul(T.vec3(0.8, 0.7, 0.56)), pick(8, T.vec3(1.02, 0.92, 0.76), pick(9, T.vec3(1, 0.86, 0.72), T.vec3(1)))));
  // From afar the bumps are finer than a dot of the picture and would only glitter.
  return { h: all(0).mul(T.smoothstep(0.0048, 0.0014, size)), c: tint.mul(all(1).add(1).clamp(0.25, 1.75)), r: all(2), on: T.step(0.5, kind) };
}

export interface Part { p?: V3; r?: V3; s?: number | V3; m?: THREE.Matrix4 | null; vary?: number; flat?: boolean; shade?: ((x: number, y: number, z: number, i: number) => number) | null; /** how much wind moves it; below zero it is bark */ w?: number | ((x: number, y: number, z: number) => number); /** where each corner sits on the leaf sheet */ uv?: number[]; /** a number of `STUFF`; without it the colour tells */ of?: number }
export class Build {
  private g: THREE.BufferGeometry[] = []; r: () => number;
  constructor(seed = 1) { this.r = rng(seed); }
  add(geo: THREE.BufferGeometry, col: string, { p = [0, 0, 0], r = [0, 0, 0], s = 1, m = null, vary = 0.05, flat = false, shade = null, w = 0, uv, of = dyes.get(col) ?? 0 }: Part = {}): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m ?? new THREE.Matrix4().compose(vec(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), Array.isArray(s) ? vec(...s) : vec(s, s, s)));
    if (flat || !g.attributes.normal) g.computeVertexNormals(); const c = new THREE.Color(col), P = g.attributes.position!, n = P.count, k = 1 + (this.r() - 0.5) * 2 * vary, a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const f = k * (shade ? shade(P.getX(i), P.getY(i), P.getZ(i), i) : 1); a[i * 4] = c.r * f; a[i * 4 + 1] = c.g * f; a[i * 4 + 2] = c.b * f; a[i * 4 + 3] = typeof w === 'number' ? w : w(P.getX(i), P.getY(i), P.getZ(i)); }
    // Off the leaf sheet the two numbers say the material and which way its grain runs: along the longest side.
    let turn = 1; if (of) { geo.computeBoundingBox(); const v = geo.boundingBox!.getSize(vec(0, 0, 0)); g.computeBoundingBox(); if (!m && !r.some(Boolean)) g.boundingBox!.getSize(v); turn = v.x > v.y && v.x > v.z ? 0 : v.z > v.y ? 2 : 1; }
    const out = new THREE.BufferGeometry(); out.setAttribute('position', P); out.setAttribute('normal', g.attributes.normal!); out.setAttribute('tone', new THREE.BufferAttribute(a, 4)); out.setAttribute('uv', new THREE.BufferAttribute(uv ? new Float32Array(uv) : Float32Array.from({ length: n * 2 }, (_, i) => -1 - (i & 1 ? turn : of)), 2)); this.g.push(out); return this;
  }
  /** Colours the last shape, or the one `back` from the end, anew corner by corner. */
  tone(f: (i: number, p: V3) => V3, back = 1) { const g = this.g.at(-back)!, P = g.attributes.position!, a = g.attributes.tone!; for (let i = 0; i < P.count; i++) { const c = f(i, [P.getX(i), P.getY(i), P.getZ(i)]); a.setXYZ(i, ...c); } return this; }
  /** Takes in a finished shape with the colours it has. */
  whole(g: THREE.BufferGeometry) { this.g.push(g); return this; }
  box(w: number, h: number, d: number, col: string, o: Part & { round?: number } = {}) { return this.add(softBox(w, h, d, o.round ?? Math.min(w, h, d) * 0.14), col, o); }
  ball(r: number, col: string, o: Part = {}) { return this.add(new THREE.SphereGeometry(r, 14, 10), col, o); }
  /** A tapering limb along points. */
  limb(pts: V3[], r0: number, r1: number, col: string, { sides = 7, seg = pts.length * 4, end = '#c9a878', ...o }: Part & { sides?: number; seg?: number; /** colour of the cut ends */ end?: string } = {}) {
    const c = new THREE.CatmullRomCurve3(pts.map((q) => vec(...q))), g = new THREE.TubeGeometry(c, seg, 1, sides), P = g.attributes.position!, q = vec(0, 0, 0);
    for (let i = 0; i <= seg; i++) { const t = i / seg, ctr = c.getPointAt(t), rad = lerp(r0, r1, t); for (let j = 0; j <= sides; j++) { const k = i * (sides + 1) + j; q.fromBufferAttribute(P, k).sub(ctr).multiplyScalar(rad).add(ctr); P.setXYZ(k, q.x, q.y, q.z); } }
    g.computeVertexNormals(); this.add(g, col, o);
    // Cut ends are closed so a log does not look like a pipe.
    for (const [q0, q1, rad] of [[pts[0]!, pts[1]!, r0], [pts[pts.length - 1]!, pts[pts.length - 2]!, r1]] as const) if (rad > 0.05) { const d = vec(q0[0] - q1[0], q0[1] - q1[1], q0[2] - q1[2]).normalize(), m = new THREE.Matrix4().compose(vec(...q0), new THREE.Quaternion().setFromUnitVectors(vec(0, 0, 1), d), vec(1, 1, 1)); if (o.m) m.premultiply(o.m); this.add(new THREE.CircleGeometry(rad, sides), end, { m, vary: 0.02 }); } return this;
  }
  /** A board that follows points. */
  strip(pts: V3[], w: number, thick: number, col: string, side: THREE.Vector3 = UP, o: Part = {}) {
    const P: number[] = [], I: number[] = []; pts.forEach((q, i) => { const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!, t = vec(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), s = side.clone(), n = t.clone().cross(s).normalize(); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) P.push(q[0] + s.x * w * x / 2 + n.x * thick * y / 2, q[1] + s.y * w * x / 2 + n.y * thick * y / 2, q[2] + s.z * w * x / 2 + n.z * thick * y / 2); if (i) for (let j = 0; j < 4; j++) { const k = (i - 1) * 4, l = (j + 1) % 4; I.push(k + j, k + 4 + j, k + l, k + l, k + 4 + j, k + 4 + l); } });
    const e = (pts.length - 1) * 4; I.push(0, 1, 2, 0, 2, 3, e, e + 2, e + 1, e, e + 3, e + 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return this.add(g, col, { flat: true, ...o });
  }
  /** Loose triangles with given normals: leaves, needles, thatch. */
  tris(P: number[], N: number[], col: string, o: Part = {}) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return this.add(g, col, o); }
  geo(): THREE.BufferGeometry { return mergeGeometries(this.g); }
}

/** A box with rounded edges and corners, so light catches them. */
export function softBox(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  const n = 3, g = new THREE.BoxGeometry(w, h, d, n + 2, n + 2, n + 2), P = g.attributes.position!, N = g.attributes.normal!, v = vec(0, 0, 0), c = vec(0, 0, 0), hw = w / 2, hh = h / 2, hd = d / 2; r = Math.min(r, hw, hh, hd);
  const at = (x: number, half: number) => { const t = Math.round((x / half + 1) / 2 * (n + 2)), e = [0, 0.35, 1][Math.min(t, n + 2 - t)] ?? 1; return t * 2 < n + 2 ? -half + e * r : half - e * r; };
  for (let i = 0; i < P.count; i++) { v.set(at(P.getX(i), hw), at(P.getY(i), hh), at(P.getZ(i), hd)); c.set(clamp(v.x, -hw + r, hw - r), clamp(v.y, -hh + r, hh - r), clamp(v.z, -hd + r, hd - r)); const e = v.clone().sub(c); if (e.lengthSq() > 1e-9) { const l = Math.max(Math.abs(e.x), Math.abs(e.y), Math.abs(e.z)); if (l > r * 0.99) e.normalize().multiplyScalar(r); else e.setLength(r); v.copy(c).add(e); e.normalize(); N.setXYZ(i, e.x, e.y, e.z); } P.setXYZ(i, v.x, v.y, v.z); } return g;
}
/** The way of the grain that `Build` wrote beside the material. */
export const grainOf = (card: any): any => { const a = card.y.negate().sub(1).round(); return T.vec3(T.step(a, 0.5), T.step(0.5, a).mul(T.step(a, 1.5)), T.step(1.5, a)); };
/** A boulder: a ball planed by a few flat cuts, with soft edges between them. */
export function rockGeo(seed: number, squash = 0.75, cuts = 9, detail = 3): THREE.BufferGeometry {
  const r = rng(seed), g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position!, N = new Float32Array(P.count * 3), v = vec(0, 0, 0), pl = [...Array(cuts)].map(() => [vec(r() * 2 - 1, r() * 1.7 - 0.5, r() * 2 - 1).normalize(), 0.52 + r() * 0.3] as const);
  const f = (q: THREE.Vector3) => { q.normalize(); for (const [n, d] of pl) { const o = q.dot(n) - d; if (o > 0) q.addScaledVector(n, -o * 0.92); } const k = 1 + bumps.n(q.x * 1.6 + seed * 3, q.z * 1.6 + q.y) * 0.1; q.set(q.x * k, q.y * k * squash, q.z * k); return q; }, e = 0.05, a = vec(0, 0, 0), b = vec(0, 0, 0);
  // Normals come from the shape itself: the ball has no shared corners to average.
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); const t = (Math.abs(v.y) > 0.9999 ? vec(1, 0, 0) : vec(-v.z, 0.001, v.x)).normalize(), s = v.clone().cross(t), c = f(v.clone()); a.copy(f(v.clone().addScaledVector(t, e))).sub(c); b.copy(f(v.clone().addScaledVector(s, e))).sub(c); a.cross(b).normalize(); if (a.dot(v) < 0) a.negate(); N.set([a.x, a.y, a.z], i * 3); P.setXYZ(i, c.x, c.y, c.z); } g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
export const rockShade = (x: number, y: number, z: number) => 0.72 + 0.34 * step(-0.6, 0.8, y) + bumps.n(x * 2, z * 2 + y * 3) * 0.12;

/** Foliage: cards of drawn leaves turned every way, shaded as one mass with gaps the sky shows through. */
export function clump(b: Build, [x, y, z]: V3, R: number, n: number, col: string, { size = R * 0.62, flatY = 0.72, vary = 0.12, w = 1, cell = 0, up = 0.3, sheds = 0 } = {}) {
  const r = b.r, d = vec(0, 0, 0), k = [] as Card[]; for (let i = 0; i < n; i++) { d.set(r() * 2 - 1, r() * 1.9 - 0.8, r() * 2 - 1).normalize(); const rad = R * (0.35 + r() * 0.6), face = d.clone().add(vec(r() - 0.5, r() * 0.9, r() - 0.5).multiplyScalar(1.1)).normalize(), u = vec(r() - 0.5, r() - 0.5, r() - 0.5).cross(face).normalize(); k.push({ at: vec(x + d.x * rad, y + d.y * rad * flatY, z + d.z * rad), u: u.multiplyScalar(size * (0.75 + r() * 0.5)), v: face.clone().cross(u).normalize().multiplyScalar(size * (0.75 + r() * 0.5)), n: vec(d.x * 0.8, d.y * 0.8 + up, d.z * 0.8).normalize(), tone: (0.62 + 0.5 * step(-R * flatY, R * flatY, d.y * rad * flatY)) * (0.72 + 0.4 * rad / R) * (1 + (r() - 0.5) * 2 * vary) }); }
  return cards(b, k, col, cell, w, sheds);
}
/** A flat leaf card: middle, half width, half height, normal for the light, brightness. */
export interface Card { at: THREE.Vector3; u: THREE.Vector3; v: THREE.Vector3; n: THREE.Vector3; tone: number }
/** What leaves do in autumn, by the whole part of their place on the sheet: 0 stays green, 1 to 3 turn to these colours and fall, 4 lies on the ground, 5 is in the air. */
const TURNS = ['#e8b400', '#c9963a', '#b4572a'] as const, /** oak leaves that lie on the ground */ LITTER = '#9a5f30';
/** Lays cards from one quarter of the leaf sheet: 0 broad leaves, 1 needles, 2 a palm frond, 3 small bush leaves. */
export function cards(b: Build, list: Card[], col: string, cell: number, w = 1, sheds = 0) {
  const P: number[] = [], N: number[] = [], uv: number[] = [], S: number[] = [], cx = (cell % 2) / 2, cy = (cell >> 1) / 2; for (const c of list) for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) { P.push(c.at.x + c.u.x * s + c.v.x * t, c.at.y + c.u.y * s + c.v.y * t, c.at.z + c.u.z * s + c.v.z * t); N.push(c.n.x, c.n.y, c.n.z); uv.push(sheds + cx + 0.004 + (s + 1) * 0.246, cy + 0.004 + (1 - t) * 0.246); S.push(c.tone); }
  return b.tris(P, N, col, { vary: 0, w, uv, shade: (_, __, ___, i) => S[i]! });
}

let sheet: THREE.CanvasTexture | null = null;
/** Leaves drawn once on a canvas: grey for light and dark, greener than red where a leaf is yellowing. */
export function leafSheet(): THREE.CanvasTexture {
  if (sheet) return sheet; const S = 1024, H = S / 2, c = document.createElement('canvas'); c.width = c.height = S * 1; const g = c.getContext('2d')!, r = rng(77), grey = (v: number, old = 0) => `rgb(${v | 0},${(v + old) | 0},${v | 0})`;
  const leafAt = (x: number, y: number, a: number, l: number, w: number, v: number, old = 0) => { g.save(); g.translate(x, y); g.rotate(a); const f = g.createLinearGradient(0, -w, 0, w); f.addColorStop(0, grey(v * 1.12, old)); f.addColorStop(0.49, grey(v * 0.98, old)); f.addColorStop(0.51, grey(v * 0.76, old)); f.addColorStop(1, grey(v * 0.86, old)); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.25, -w, l * 0.7, -w * 0.8, l, 0); g.bezierCurveTo(l * 0.7, w * 0.8, l * 0.25, w, 0, 0); g.fill(); g.strokeStyle = grey(v * 1.3, old); g.lineWidth = Math.max(0.7, w * 0.07); g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.92, 0); g.stroke(); g.restore(); };
  const inCell = (i: number, f: () => void) => { g.save(); g.beginPath(); g.rect((i % 2) * H, (i >> 1) * H, H, H); g.clip(); g.translate((i % 2) * H, (i >> 1) * H); f(); g.restore(); };
  const sprig = (n: number, l: number, w: number) => { for (let s = 0; s < 6; s++) { const a0 = -Math.PI / 2 + (s - 2.5) * 0.5 + (r() - 0.5) * 0.2, L = H * (0.5 + r() * 0.22); let x = H / 2, y = H * 0.8; g.strokeStyle = grey(58); g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); const pts: [number, number, number][] = []; for (let q = 1; q <= n; q++) { const a = a0 + Math.sin(q * 0.5 + s) * 0.2; x += Math.cos(a) * L / n; y += Math.sin(a) * L / n; g.lineTo(x, y); pts.push([x, y, a]); } g.stroke(); pts.forEach(([px, py, a], q) => { for (const k of [-1, 1]) leafAt(px, py, a + k * (0.65 + r() * 0.55), l * (0.7 + r() * 0.5), w * (0.75 + r() * 0.5), 84 + r() * 70 + q * 2, r() < 0.08 ? 26 : 0); }); const e = pts[n - 1]!; leafAt(e[0], e[1], e[2], l, w, 150); } };
  inCell(0, () => sprig(9, 50, 14)); inCell(3, () => sprig(13, 28, 9));
  // A flat spray of needles that grows from the bottom edge, side twigs shortening to the tip.
  inCell(1, () => { const needle = (x: number, y: number, a: number, L: number) => { const n = Math.round(L / 2.6); g.strokeStyle = grey(70); g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); for (let i = 0; i < n; i++) { const t = i / n, px = x + Math.cos(a) * L * t, py = y + Math.sin(a) * L * t; for (const k of [-1, 1]) { const b = a + k * (0.75 + r() * 0.35), l = 19 * (1 - t * 0.3) * (0.75 + r() * 0.5); g.strokeStyle = grey(70 + r() * 75 + t * 34); g.lineWidth = 1.9; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); g.stroke(); } } }; needle(H / 2, H - 2, -Math.PI / 2, H * 0.93); for (let i = 0; i < 15; i++) { const t = (i + r() * 0.8) / 15, y = H * (0.95 - t * 0.85); for (const k of [-1, 1]) if (r() > 0.1) needle(H / 2, y + r() * 14, -Math.PI / 2 + k * (0.85 + r() * 0.35 - t * 0.3), H * (0.46 - t * 0.38) * (0.45 + r() * 0.6)); } });
  // Half a frond is never seen alone: a midrib with long blades to both sides.
  inCell(2, () => { for (let i = 0; i < 62; i++) { const t = i / 62, y = H * (0.99 - t * 0.95), l = H * 0.47 * Math.sin(Math.PI * (0.16 + t * 0.74)); for (const k of [-1, 1]) leafAt(H / 2, y, -Math.PI / 2 + k * (1.12 - t * 0.55 + (r() - 0.5) * 0.12), l * (0.85 + r() * 0.2), 5.2, 88 + r() * 62, r() < 0.12 ? 24 : 0); } g.strokeStyle = grey(165, 14); g.lineWidth = 6; g.beginPath(); g.moveTo(H / 2, H); g.lineTo(H / 2, H * 0.05); g.stroke(); });
  // Clear pixels take the colour of leaves, so edges do not darken in the distance.
  const d = g.getImageData(0, 0, S, S); for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3]! < 8) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 105; d.data[i + 3] = 1; } g.putImageData(d, 0, 0);
  sheet = new THREE.CanvasTexture(c); sheet.flipY = false; sheet.colorSpace = THREE.NoColorSpace; sheet.anisotropy = 8; sheet.generateMipmaps = true; sheet.minFilter = THREE.LinearMipmapLinearFilter; return sheet;
}

let wilds: THREE.CanvasTexture | null = null;
/** Quarters of `wildSheet`. */
export const WILD_CELL = { bamboo: 0, camellia: 1, oak: 2, kudzu: 3 } as const;
/** Leaves of the trees of the south, drawn once: a hanging twig of bamboo with its narrow blades in fans, and a sprig of camellia, thick oval leaves with the sky on them, a spray of the long toothed leaves of the sawtooth oak, and a length of kudzu with its leaves of three. Each grows from the middle of its lower edge. */
export function wildSheet(): THREE.CanvasTexture {
  if (wilds) return wilds; const S = 1024, H = S / 2, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, r = rng(58), grey = (v: number, old = 0) => `rgb(${v | 0},${(v + old) | 0},${v | 0})`;
  const inCell = (i: number, f: () => void) => { g.save(); g.beginPath(); g.rect((i % 2) * H, (i >> 1) * H, H, H); g.clip(); g.translate((i % 2) * H, (i >> 1) * H); f(); g.restore(); };
  /* a narrow blade, widest near its foot and drawn out to a long point, one half lighter than the other */
  const blade = (x: number, y: number, a: number, l: number, w: number, v: number, old: number) => { g.save(); g.translate(x, y); g.rotate(a); for (const k of [-1, 1]) { g.fillStyle = grey(k < 0 ? v * 1.1 : v * 0.84, old); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.12, k * w, l * 0.5, k * w * 0.95, l, l * 0.05); g.lineTo(0, 0); g.fill(); } g.strokeStyle = grey(v * 1.28, old); g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, 0, l * 0.94, l * 0.045); g.stroke(); g.restore(); };
  inCell(WILD_CELL.bamboo, () => { const twig = (x: number, y: number, a: number, L: number, n: number) => { for (let i = 0; i < n; i++) { const nx = x + Math.cos(a) * L / n, ny = y + Math.sin(a) * L / n; g.strokeStyle = grey(92); g.lineWidth = 3.2 - 1.6 * i / n; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; if (i < 1) continue; if (i < n - 1 && i % 2) continue; const fan = i === n - 1 ? 4 : 2; for (let j = 0; j < fan; j++) { const t = j / (fan - 1) - 0.5; blade(x, y, a + t * 1.5 + (r() - 0.5) * 0.7, H * (0.2 + r() * 0.11), H * 0.0185 * (0.85 + r() * 0.35), 82 + r() * 66, r() < 0.1 ? 30 : 0); } } };
    for (const [a, L, n] of [[-1.57, 0.66, 7], [-2.1, 0.58, 6], [-1.03, 0.58, 6], [-2.6, 0.42, 4], [-0.54, 0.42, 4]] as const) twig(H / 2, H * 0.97, a, H * L, n); });
  const oval = (x: number, y: number, a: number, l: number, w: number, v: number) => { g.save(); g.translate(x, y); g.rotate(a); const path = () => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.16, -w, l * 0.72, -w * 1.02, l, 0); g.bezierCurveTo(l * 0.72, w * 1.02, l * 0.16, w, 0, 0); }; path(); g.fillStyle = grey(v * 0.86); g.fill(); g.clip(); g.fillStyle = grey(v * 0.66); g.fillRect(0, 0, l, w);
    /* the gloss: a soft stripe of sky along the lit half */ const f = g.createLinearGradient(0, -w * 0.85, 0, -w * 0.1); f.addColorStop(0, grey(v)); f.addColorStop(0.45, grey(Math.min(235, v * 1.75))); f.addColorStop(1, grey(v * 0.9)); g.fillStyle = f; g.beginPath(); g.ellipse(l * 0.52, -w * 0.4, l * 0.33, w * 0.24, -0.06, 0, 7); g.fill(); g.strokeStyle = grey(v * 1.3); g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(l, 0); g.stroke(); path(); g.strokeStyle = grey(v * 0.55); g.lineWidth = 2; g.stroke(); g.restore(); };
  inCell(WILD_CELL.camellia, () => { for (let s = 0; s < 6; s++) { const a = -Math.PI / 2 + (s - 2.5) * 0.47 + (r() - 0.5) * 0.15, L = H * (0.5 + r() * 0.17), n = 6; let x = H / 2, y = H * 0.9; for (let q = 1; q <= n; q++) { const nx = x + Math.cos(a + Math.sin(q + s) * 0.14) * L / n, ny = y + Math.sin(a) * L / n; g.strokeStyle = grey(64); g.lineWidth = 4 - q * 0.35; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; if (q > 1) oval(x, y, a + (q % 2 ? 1 : -1) * (0.75 + r() * 0.45), H * (0.135 + r() * 0.035), H * (0.036 + r() * 0.009), 74 + r() * 56); } for (const k of [-0.5, 0.5, 0]) oval(x, y, a + k, H * 0.14, H * 0.038, 96 + r() * 46); } });
  /* a long leaf with a tooth at the end of each side vein */
  const toothed = (x: number, y: number, a: number, l: number, w: number, v: number, old: number) => { const n = 11, half = (t: number) => w * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)) ** 0.75; g.save(); g.translate(x, y); g.rotate(a); for (const k of [-1, 1]) { g.fillStyle = grey(k < 0 ? v * 1.12 : v * 0.85, old); g.beginPath(); g.moveTo(0, 0); for (let i = 1; i < n; i++) { const t = i / n; g.lineTo(l * t, k * half(t) * 0.88); g.lineTo(l * (t + 0.035), k * half(t) * 1.14); } g.lineTo(l, 0); g.closePath(); g.fill(); g.strokeStyle = grey(v * (k < 0 ? 0.92 : 0.7), old); g.lineWidth = 1.2; for (let i = 1; i < n; i++) { const t = i / n; g.beginPath(); g.moveTo(l * (t - 0.06), 0); g.lineTo(l * t, k * half(t) * 0.9); g.stroke(); } } g.strokeStyle = grey(v * 1.4, old); g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.96, 0); g.stroke(); g.restore(); };
  inCell(WILD_CELL.oak, () => { for (let s = 0; s < 5; s++) { const a = -Math.PI / 2 + (s - 2) * 0.52 + (r() - 0.5) * 0.15, L = H * (0.44 + r() * 0.12), n = 5; let x = H / 2, y = H * 0.94; for (let q = 1; q <= n; q++) { const nx = x + Math.cos(a) * L / n, ny = y + Math.sin(a) * L / n; g.strokeStyle = grey(62); g.lineWidth = 4.5 - q * 0.5; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; if (q > 1) toothed(x, y, a + (q % 2 ? 1 : -1) * (0.7 + r() * 0.4), H * (0.19 + r() * 0.05), H * (0.033 + r() * 0.007), 84 + r() * 62, r() < 0.12 ? 24 : 0); } for (const k of [-0.45, 0.45, 0]) toothed(x, y, a + k, H * 0.21, H * 0.037, 104 + r() * 48, 0); } });
  /* one broad leaflet, pointed, with pale veins; kudzu carries three of them on a stalk */
  const broad = (x: number, y: number, a: number, l: number, w: number, v: number) => { g.save(); g.translate(x, y); g.rotate(a); for (const k of [-1, 1]) { g.fillStyle = grey(k < 0 ? v * 1.1 : v * 0.86); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.02, k * w * 1.1, l * 0.5, k * w * 1.25, l, 0); g.closePath(); g.fill(); g.strokeStyle = grey(v * 1.32); g.lineWidth = 1.5; for (const t of [0.04, 0.24, 0.46, 0.66]) { g.beginPath(); g.moveTo(l * t, 0); g.quadraticCurveTo(l * (t + 0.1), k * w * 0.45 * (1 - t), l * (t + 0.24), k * w * 0.82 * (1 - t * 0.85)); g.stroke(); } } g.strokeStyle = grey(v * 1.45); g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.95, 0); g.stroke(); g.restore(); };
  inCell(WILD_CELL.kudzu, () => { const vine = (t: number) => [H * (0.5 + 0.1 * Math.sin(t * 5)), H * (0.97 - t * 0.72)] as const; g.strokeStyle = grey(78); g.lineWidth = 5; g.beginPath(); g.moveTo(...vine(0)); for (let i = 1; i <= 12; i++) g.lineTo(...vine(i / 12)); g.stroke(); for (let i = 0; i < 6; i++) { const t = 0.1 + i * 0.18, [x, y] = vine(Math.min(1, t)), a = i === 5 ? -Math.PI / 2 : i % 2 ? -0.35 - r() * 0.45 : Math.PI + 0.35 + r() * 0.45, st = H * (i === 5 ? 0.02 : 0.13 + r() * 0.04), X = x + Math.cos(a) * st, Y = y + Math.sin(a) * st, v = 84 + r() * 52, l = H * (0.165 + r() * 0.03); g.strokeStyle = grey(96); g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); for (const k of [-1.5, 1.5, 0]) broad(X, Y, a + k, l * (k ? 0.86 : 1.05), l * 0.42, v * (0.92 + r() * 0.16)); } });
  const d = g.getImageData(0, 0, S, S); for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3]! < 8) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 105; d.data[i + 3] = 1; } g.putImageData(d, 0, 0);
  wilds = new THREE.CanvasTexture(c); wilds.flipY = false; wilds.colorSpace = THREE.NoColorSpace; wilds.anisotropy = 8; wilds.generateMipmaps = true; wilds.minFilter = THREE.LinearMipmapLinearFilter; return wilds;
}

let fans: [THREE.CanvasTexture, THREE.CanvasTexture] | null = null;
/** Ginkgo leaves, drawn once: the sheet for the tree (bunches on short spurs, a single leaf, a few lying loose) and the tile of them that covers the ground under it. */
export function fanSheet(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  if (fans) return fans; const S = 1024, H = S / 2, r = rng(41), made = (size: number, f: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d')!; f(g); const d = g.getImageData(0, 0, size, size); for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3]! < 8) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 105; d.data[i + 3] = 1; } g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
  /* a stalk, and a blade spread from its end like a fan, wavy along the rim and cleft in the middle */
  const fan = (g: CanvasRenderingContext2D, x: number, y: number, a: number, R: number, v: number, W = 1.12 + r() * 0.2, cleft = 0.16 + r() * 0.3) => { const grey = (k: number) => `rgb(${k | 0},${k | 0},${k | 0})`; g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = grey(v * 0.9); g.lineWidth = Math.max(1.6, R * 0.05); g.beginPath(); g.moveTo(-R * 0.55, R * 0.06); g.quadraticCurveTo(-R * 0.2, -R * 0.05, 0, 0); g.stroke(); const rim = (t: number) => R * (0.9 + 0.045 * Math.sin(t * 9 + a * 5) + 0.03 * Math.sin(t * 23)) * (1 - cleft * Math.exp(-((t * 9) ** 2))) * (1 - 0.14 * Math.abs(t / W) ** 3); const f = g.createRadialGradient(0, 0, 0, 0, 0, R); f.addColorStop(0, grey(v * 0.72)); f.addColorStop(0.55, grey(v)); f.addColorStop(1, grey(v * 1.16)); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); for (let i = 0; i <= 40; i++) { const t = -W + (2 * W * i) / 40; g.lineTo(Math.cos(t) * rim(t), Math.sin(t) * rim(t)); } g.closePath(); g.fill(); g.lineWidth = Math.max(0.7, R * 0.012); g.strokeStyle = grey(v * 0.8); for (let i = 1; i < 12; i++) { const t = -W + (2 * W * i) / 12; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(t) * rim(t) * 0.94, Math.sin(t) * rim(t) * 0.94); g.stroke(); } g.restore(); };
  const tree = made(S, (g) => { const cell = (i: number, f: () => void) => { g.save(); g.beginPath(); g.rect((i % 2) * H, (i >> 1) * H, H, H); g.clip(); g.translate((i % 2) * H, (i >> 1) * H); f(); g.restore(); }; cell(0, () => { for (let i = 0; i < 44; i++) { const a = i * 2.4, d = H * 0.36 * Math.sqrt((i + 0.4) / 44); fan(g, H / 2 + Math.cos(a) * d * 0.9, H / 2 + Math.sin(a) * d * 0.9, a + (r() - 0.5) * 1.6, H * (0.085 + r() * 0.035), 78 + r() * 74); } }); cell(1, () => fan(g, H * 0.36, H * 0.5, 0, H * 0.5, 128)); cell(3, () => { for (let i = 0; i < 9; i++) fan(g, H * (0.18 + (i % 3) * 0.32 + (r() - 0.5) * 0.12), H * (0.18 + ((i / 3) | 0) * 0.32 + (r() - 0.5) * 0.12), r() * 6.28, H * 0.14, 100 + r() * 50); }); });
  const tile = made(H, (g) => { for (let i = 0; i < 150; i++) { const x = r() * H, y = r() * H, a = r() * 6.28, R = 25 + r() * 10, v = 70 + (i / 150) * 62 + r() * 24, W = 1.12 + r() * 0.2, cleft = 0.16 + r() * 0.3; for (const dx of [-H, 0, H]) for (const dy of [-H, 0, H]) if (Math.abs(x + dx - H / 2) < H * 0.6 && Math.abs(y + dy - H / 2) < H * 0.6) fan(g, x + dx, y + dy, a, R, v, W, cleft); } }); tile.wrapS = tile.wrapT = THREE.RepeatWrapping; return (fans = [tree, tile]);
}

/** Height of the fine surface, about -1 to 1: furrowed bark and grain, or cracked stone. */
export function relief(g: any, grain: 0 | 1 | 2, bark: any = T.float(0)): any {
  if (!grain) return T.float(0); if (grain === 2) { const a = fractal(g.mul(2.3), 4), rift = noise(g.mul(1.5).add(9)).abs(); return a.mul(0.9).sub(T.smoothstep(0.07, 0, rift).mul(0.4)).add(noise(g.mul(24)).mul(0.22)); }
  const furrow = noise(g.mul(T.vec3(15, 2.1, 15))).abs().mul(-2.2).add(0.55), wood = noise(g.mul(T.vec3(21, 5, 21))).mul(0.5).add(noise(g.mul(55)).mul(0.3)); return T.mix(wood, furrow.add(wood.mul(0.4)), bark);
}
/** Tilts a world normal by a height field, whatever way the surface was turned. */
export function bumped(P: any, n: any, h: any): any { const sx = P.dFdx(), sy = P.dFdy(), r1 = sy.cross(n), r2 = n.cross(sx), det = sx.dot(r1), k = det.sign(); return n.mul(det.abs()).sub(r1.mul(h.dFdx()).add(r2.mul(h.dFdy())).mul(k)).normalize(); 
}

/** Years of weather on a surface: faded colour, damp stains, scratches and grit. `g` is a position where about 1 is a hand's work across. */
export function worn(c: any, g: any): any {
  const stain = T.smoothstep(0.02, 0.5, fractal(g.mul(2.1), 3)), nick = T.smoothstep(0.045, 0, noise(g.mul(T.vec3(4, 31, 4)).add(noise(g.mul(3)))).abs()).mul(T.smoothstep(0.05, 0.4, noise(g.mul(4.3).add(7)))), grit = noise(g.mul(19)).mul(0.6).add(noise(g.mul(47)).mul(0.4));
  const faded = T.mix(T.vec3(T.luminance(c)), c, 0.7); return T.mix(T.mix(faded, faded.mul(T.vec3(0.44, 0.39, 0.33)), stain.mul(0.72)), faded.mul(1.5).add(0.035), nick.mul(0.5)).mul(grit.mul(0.34).add(0.96));
}

export interface PaintOpts { /** poured smooth, as concrete: it is stained but has no relief, which low sun turns into speckles on a large wall */ cast?: boolean; /** has leaf cards */ leaf?: boolean; /** its leaves are those of the ginkgo */ fan?: boolean; /** its leaves are on `wildSheet`: bamboo, camellia */ wild?: boolean; /** surface relief: 1 for timber and cloth, 2 for stone, 0 for smooth */ grain?: 0 | 1 | 2; /** the photographed surface of stone, a number of `SKIN` */ skin?: number; rough?: number; metal?: number; glow?: number; /** hides what stands between the eye and the player */ cut?: boolean; /** with `cut`: opens before the player outdoors too, as the `wild` leaves it hangs on do */ airy?: boolean; snow?: number; moss?: number; both?: boolean; /** still water: ripples, and the sky lies on it */ pond?: boolean; /** dies back in winter and is not there */ dies?: boolean; /** parts with `w` below zero are photographed bark or stone, as their `of` says */ bark?: boolean }
/** Metres a falling leaf sinks before it begins again. */
export const AIR = 8;
/** Metres one square of photographed rock and of bark covers, and how strongly they tilt the surface. */
const GRAIN = { rock: 1.7, bark: 0.8, tall: 1.4, deep: 1.7 };
/** The opening in the leaves of a bamboo wood: metres on the ground about the player within which it is widest and where it ends, and the share of leaves left out. */
const AIRY = { from: 6, to: 15, most: 0.93 };
/** Rotates, scales and places a copy, bends it in the wind and hides it when it covers the player. */
/** The `w` that marks leaves which fall in winter. */
export const SHEDS = 0.77;
export function paint({ rough = 0.86, metal = 0, glow = 0, cut = false, airy = false, snow = 1, moss = 0, both = false, cast = false, dies = false, leaf = false, fan = false, wild = false, bark = leaf, grain = 1, pond = false, skin = moss ? SKIN.lichen : SKIN.rock }: PaintOpts = {}): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ side: both ? THREE.DoubleSide : THREE.FrontSide, metalness: metal }), a = T.attribute('ia', 'vec4'), b = T.attribute('ib', 'vec4'), tone = T.attribute('tone', 'vec4'), turn = (v: any) => T.vec3(v.x.mul(b.x).add(v.z.mul(b.y)), v.y, v.z.mul(b.x).sub(v.x.mul(b.y)));
  const g = T.positionGeometry, ph = G.time.mul(1.4).add(a.x.mul(0.21)).add(a.z.mul(0.17)), lift = g.y.max(0).mul(0.14), sway = T.vec3(T.sin(ph).mul(0.5).add(T.sin(ph.mul(2.7).add(g.x.mul(1.7))).mul(0.22)).add(0.45), T.float(0), T.cos(ph.mul(0.8)).mul(0.3)).mul(G.wind).mul(lift.mul(lift).add(lift.mul(0.35))).mul(tone.w.abs());
  const c0 = T.attribute('ic', 'vec2'), foot = turn(g).mul(a.w).toVar();
  m.positionNode = foot.add(T.vec3(0, foot.x.mul(c0.x).add(foot.z.mul(c0.y)), 0)).add(a.xyz).add(sway).add(T.vec3(T.sin(G.time.mul(38)), 0, T.cos(G.time.mul(31))).mul(b.w.mul(T.step(b.w, 1.5))).mul(g.y.mul(0.012).add(0.012)));
  // Leaves in the air (5 on the sheet) sink through the height they were set at, swinging, and begin again above.
  if (leaf) { const on = T.step(4.5, T.attribute('uv', 'vec2').x), down = G.time.mul(0.55), /* the height of its middle, which its normal carries: all its corners begin again together */ mid = T.normalGeometry.y.sub(1), y = mid.sub(down).div(AIR).fract().mul(AIR), turnAt = down.mul(2.2).add(mid.mul(1.7)); m.positionNode = (m.positionNode as any).add(T.vec3(T.sin(turnAt).mul(0.5).add(G.wind.mul(T.float(AIR).sub(y)).mul(0.35)), y.sub(mid).mul(a.w), T.cos(turnAt.mul(0.8)).mul(0.5)).mul(on)); }
  if (dies) m.positionNode = T.mix(m.positionNode as any, a.xyz.sub(T.vec3(0, 0.5, 0)), T.step(b.z.sub(0.95).mul(0.6).add(0.3), G.snow));
  // A willow (its leaves have a sway of `SHEDS`) turns to straw and drops most leaves: all corners of one leaf share a normal, and so the same lot.
  const weeps = leaf ? T.step(tone.w.sub(SHEDS).abs(), 0.002) : T.float(0), lot = T.fract(T.sin(T.normalGeometry.dot(T.vec3(127.1, 311.7, 74.7))).mul(437.5)); if (leaf) m.positionNode = T.mix(m.positionNode as any, a.xyz, weeps.mul(T.step(lot, G.snow.mul(0.72))));
  // Felled: the copy tips over about its foot by the angle carried in `shake` above 2.
  if (cut) { const o = turn(g).mul(a.w).toVar(), tip = b.w.sub(2).max(0), along = o.x.mul(G.fell.x).add(o.z.mul(G.fell.y)).toVar(), go = along.mul(T.cos(tip).sub(1)).add(o.y.mul(T.sin(tip))); m.positionNode = (m.positionNode as any).add(T.vec3(G.fell.x.mul(go), o.y.mul(T.cos(tip).sub(1)).sub(along.mul(T.sin(tip))), G.fell.y.mul(go))); }
  const n = turn(T.normalGeometry).toVarying('vN'), P = T.positionWorld, spot = noise(P.mul(0.9)).toVar(), isBark = T.step(tone.w.toVarying('vW'), -0.01), card = T.attribute('uv', 'vec2').toVarying('vCard'), sheds = card.x.floor().max(0).toVar(), sheet = leaf ? T.texture(fan ? fanSheet()[0] : wild ? wildSheet() : leafSheet(), card.sub(T.vec2(sheds, 0)).max(0)) : null, onCard = T.step(0, card.x);
  const fade = T.smoothstep(0.05, 0.012, P.fwidth().length()).toVar(), photo = bark || grain === 2, own = bark && !leaf ? isBark.oneMinus() : T.float(photo ? 0 : 1), h = leaf || grain === 2 ? T.float(0) : relief(g, grain, isBark).mul(own).mul(fade).toVar(); let look: any = T.vec3(1), face = n.normalize();
  // Rock and bark are photographed; the rest is made of noise.
  if (photo) { const q = g.mul(a.w).toVarying('vSkinAt'), m0 = T.normalGeometry.toVarying('vSkinN').normalize(), s = grain === 2 ? wrap(skin, q.div(GRAIN.rock), m0) : wrap(card.x.negate().sub(1 + BARK).round().clamp(SKIN.rock, SKIN.damp), q.div(T.vec3(GRAIN.bark, GRAIN.tall, GRAIN.bark)), m0, !leaf), /* Birch is smooth. */ much = grain === 2 ? T.float(1) : isBark.mul(T.smoothstep(0.55, 0.85, tone.rgb.toVarying('vTone').g).mul(0.65).oneMinus()); look = T.mix(T.vec3(1), hueOf(s.s), much); face = turn(m0.add(s.tilt.mul(GRAIN.deep).mul(much))).normalize(); }
  m.normalNode = leaf || cast || grain === 2 ? T.transformNormalToView(face) : T.transformNormalToView(bumped(P, face, h.mul(0.012))).normalize();
  let c = tone.rgb.toVarying('vTone').mul(b.z.toVarying('vTint')).mul(spot.mul(0.1).add(1)).mul(h.mul(cast ? 0.15 : 0.45).add(1).clamp(0.45, 1.4)).mul(look);
  if (leaf) {
    const straw = weeps.toVarying('vSheds').mul(T.smoothstep(0, 0.4, G.snow)); c = T.mix(c, T.color('#b08f52').mul(T.dot(c, T.vec3(0.3, 0.6, 0.1)).mul(4.2)), straw);
    // Broken horizontal lenticels lie flush with the pale bark.
    const pale = T.smoothstep(0.55, 0.85, tone.rgb.toVarying('vTone').g).mul(isBark);
    const marks = noise(g.mul(T.vec3(10, 86, 10))).add(noise(g.mul(52)).mul(0.17));
    c = c.mul(T.smoothstep(0.28, 0.47, marks).mul(pale).mul(fade).mul(0.8).oneMinus());
  }
  if (!leaf && grain === 1) c = bark ? T.mix(worn(c, g), c, isBark) : worn(c, g);
  if (sheet) c = c.mul(T.mix(T.float(1), sheet.r.mul(2.1), onCard)).mul(T.mix(T.vec3(1), T.vec3(1.12, 1.02, 0.7), sheet.g.sub(sheet.r).mul(4).clamp(0, 1).mul(onCard)));
  if (pond) { const q = P.xz.mul(5), rip = (k: number) => noise(T.vec3(q.x.add(G.time.mul(0.25 + k * 0.1)), q.y.mul(1 + k), G.time.mul(0.3).add(k * 7))), tilt = T.vec3(rip(0).mul(0.07), 1, rip(1).mul(0.07)).normalize(), see = T.cameraPosition.sub(P).normalize(), up = see.dot(tilt).clamp(0, 1).oneMinus(); m.normalNode = T.transformNormalToView(tilt); c = T.mix(c, T.color('#93a09e').mul(G.night.mul(0.9).oneMinus()), up.pow(2.2).mul(0.95).add(rip(0).mul(0.13)).add(0.03).clamp(0, 0.62)); }
  if (sheet) { /* in autumn the leaves of trees that shed take their own colour, as light or dark as they were */
    const hue = T.mix(T.mix(T.color(wild ? LITTER : TURNS[0]), T.color(TURNS[1]), T.step(1.5, sheds).mul(T.step(sheds, 2.5))), T.color(TURNS[2]), T.step(2.5, sheds).mul(T.step(sheds, 3.5))); c = T.mix(c, hue.mul(T.luminance(c).mul(3.5)), onCard.mul(T.step(0.5, sheds)).mul(G.turned.max(T.step(3.5, sheds))).mul(0.95)); }
  if (moss) c = T.mix(c, T.color('#5a6b35').mul(spot.mul(0.3).add(0.9)), T.smoothstep(0.35, 0.8, n.y.add(spot.mul(0.4))).mul(moss));
  if (snow) { const s = T.smoothstep(0.3, 0.62, n.y.add(spot.mul(0.25))).mul(snowAt(P)).mul(snow); c = T.mix(c, T.color('#eaf1f8'), s); }
  m.colorNode = c.mul(T.mix(T.float(1), T.float(0.72), G.wet.mul(snow ? 1 : 0))); m.roughnessNode = T.mix(T.float(rough), T.float(rough * 0.55), G.wet); if (glow) m.emissiveNode = tone.rgb.mul(glow); else if (snow && !leaf) { /* rain leaves a film on what faces the sky */ const see = G.eye.sub(P).normalize(); m.emissiveNode = G.sky.mul(T.smoothstep(0.25, 0.9, face.y)).mul(see.dot(face).max(0).oneMinus().pow(3).mul(SHEEN.edge).add(SHEEN.flat)).mul(G.wet); }
  // What stands before the player opens only while they are inside, to show the room; outdoors it stays whole, but for leaves that would brush the lens.
  // In a grove of bamboo or camellias the leaves close over the path, so there they thin out round the line from the eye to the player; the stems stay.
  if (cut) { const ray = G.hero.sub(G.eye), len = ray.length(), dir = ray.div(len), to = P.sub(G.eye), along = to.dot(dir), off = to.sub(dir.mul(along)).length(), thin = wild || airy ? T.smoothstep(2.2, 4.6, off).add(T.smoothstep(len.sub(0.5), len.add(2), along)).max(airy ? 0 : onCard.mul(T.step(card.y, 0.5)).oneMinus()).max(G.film) : null, whole = G.indoors.oneMinus(), open = T.smoothstep(1.5, 3.4, off.sub(along.sub(len.sub(9)).max(0).mul(0.12))).add(T.smoothstep(len.sub(1.9), len.add(-1.1), along)).add(thin ? whole.mul(thin.min(1)) : whole).min(leaf ? T.smoothstep(1.2, 3, to.length()) : 1); m.maskNode = open.greaterThan(T.interleavedGradientNoise(T.screenCoordinate.xy).mul(0.9).add(0.05)); m.maskShadowNode = T.bool(true); }
  if (sheet) { const one = T.sin(tone.r.mul(911).add(tone.g.mul(367))).mul(4375.85).fract().toVarying('vOne'), stays = T.select(sheds.lessThan(0.5), T.float(0), T.select(sheds.lessThan(3.5), G.fallen, T.select(sheds.lessThan(4.5), G.lie.oneMinus(), G.lie.mul(G.fallen.oneMinus()).mul(4).min(1).oneMinus()))), solid = onCard.lessThan(0.5).or(sheet.a.greaterThan(0.42).and(one.greaterThanEqual(stays)).and(stays.lessThan(0.995))); m.maskNode = m.maskNode ? T.and(m.maskNode, solid) : solid; m.maskShadowNode = solid;
    /* A bamboo wood is a closed roof of leaves over whoever walks in it. Where the look through a leaf falls on the ground about the player most leaves are left out, one by one; culms, branches and shade stay. */
    if (wild) { const look = P.sub(G.eye), down = look.y.min(-0.001), on = G.eye.xz.add(look.xz.mul(G.hero.y.sub(G.eye.y).div(down))), near = T.smoothstep(AIRY.to, AIRY.from, on.sub(G.hero.xz).length()).mul(T.step(look.y, -0.01)).mul(T.step(G.hero.y.add(1), P.y)).mul(G.film.oneMinus()).mul(AIRY.most), bamboo = onCard.mul(T.step(card.x, 0.5)).mul(T.step(card.y, 0.5)); m.maskNode = T.and(m.maskNode, one.greaterThanEqual(near.mul(bamboo))); } }
  return m;
}
/** Metres something must stand in front of a body before its shape shows through, so blades of grass do not count. */
const HIDDEN = 0.45;
const hides = new Map<string, THREE.Material>(); let ahead: any = null;
/** Shows a body as a flat shape of one colour wherever something stands before it. The shape is painted after the island and before the body itself, which then covers it where it can be seen: so a body never hides itself, whatever its pose. */
export function shade(root: THREE.Object3D, tint: string) {
  let m = hides.get(tint) as THREE.MeshBasicNodeMaterial | undefined; if (!m) {
    m = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false, fog: false }); ahead ??= T.viewportDepthTexture(T.screenUV, null, new THREE.DepthTexture(1, 1));
    m.colorNode = T.color(tint).mul(T.mix(T.float(0.5), T.float(0.24), G.night)); m.maskNode = T.perspectiveDepthToViewZ(ahead.r, T.cameraNear, T.cameraFar).sub(T.positionView.z).greaterThan(HIDDEN).and(G.film.lessThan(0.5)); hides.set(tint, m);
  }
  const all: THREE.SkinnedMesh[] = []; root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh && !o.userData.wash) all.push(o as THREE.SkinnedMesh); });
  for (const o of all) { o.renderOrder = 2; const s = new THREE.SkinnedMesh(o.geometry, m); s.bind(o.skeleton, o.bindMatrix); s.frustumCulled = false; s.renderOrder = 1; s.userData.wash = s; o.userData.wash = s; root.add(s); }
}
/** How much snow lies at a point: the region's own and the high ground's. Filled in by the ground. */
export let snowAt: (p: any) => any = () => T.float(0);
export function setSnow(f: (p: any) => any) { snowAt = f; }

export interface Copy { x: number; y: number; z: number; ry: number; s: number; tint?: number; shake?: number; /** how the ground rises under it along x and z: it leans its foot to that and stays upright */ lean?: [number, number] }
const mats = new Map<string, THREE.MeshStandardNodeMaterial>();
/** The same material for the same options, so the graphics card prepares each only once. */
export const painted = (o: PaintOpts = {}) => { const k = JSON.stringify(Object.entries(o).sort()); let m = mats.get(k); if (!m) mats.set(k, m = paint(o)); return m; };

/** Leaves lie many deep, and painting each of them took half the time of a picture in the woods. So a crowd of leaves is drawn twice: `veil` finds the foremost ones without painting, then `skin` paints only those. */
const leaves: ({ skin: THREE.Material; veil: THREE.Material } | undefined)[] = [];
export function foliage(o: PaintOpts) {
  const kind = o.fan ? 1 : o.wild ? 2 : 0, had = leaves[kind]; if (had) return had; const skin = paint(o), veil = new THREE.MeshBasicNodeMaterial({ side: skin.side, colorWrite: false, /* a hair behind, or the skin would fight with it */ polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
  veil.positionNode = skin.positionNode; veil.maskNode = skin.maskNode; skin.depthWrite = false; return (leaves[kind] = { skin, veil });
}

/** Joins corners that are alike in everything, so each is stored and reckoned once. Not a dot of the picture changes: shapes built from loose triangles hold most corners four to six times. */
export function weld(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (geo.index) return geo; const parts = Object.entries(geo.attributes).map(([k, a]) => ({ k, size: a.itemSize, from: a.array as Float32Array, bits: new Uint32Array((a.array as Float32Array).buffer, (a.array as Float32Array).byteOffset, a.array.length) })), n = geo.attributes.position!.count;
  let room = 1024; while (room < n * 2) room *= 2; const table = new Int32Array(room).fill(-1), first = new Uint32Array(n), index = new Uint32Array(n); let kept = 0;
  for (let i = 0; i < n; i++) {
    let h = 2166136261; for (const { bits, size } of parts) for (let c = 0, o = i * size; c < size; c++) h = Math.imul(h ^ bits[o + c]!, 16777619) ^ (h >>> 15); h = (h ^ (h >>> 13)) & (room - 1);
    for (;;) { const at = table[h]!; if (at < 0) { table[h] = kept; first[kept] = i; index[i] = kept++; break; } const j = first[at]!; let same = true; for (const { bits, size } of parts) { for (let c = 0; c < size; c++) if (bits[i * size + c] !== bits[j * size + c]) { same = false; break; } if (!same) break; } if (same) { index[i] = at; break; } h = (h + 1) & (room - 1); }
  }
  const out = new THREE.BufferGeometry(); for (const { k, size, from } of parts) { const to = new Float32Array(kept * size); for (let i = 0; i < kept; i++) for (let c = 0, o = first[i]! * size; c < size; c++) to[i * size + c] = from[o + c]!; out.setAttribute(k, new THREE.BufferAttribute(to, size)); }
  out.setIndex(new THREE.BufferAttribute(kept < 65535 ? Uint16Array.from(index) : index, 1)); return out;
}
/** One triangle too small to see, with everything a model has: a crowd that nobody has met yet is drawn as this while the shaders are built. */
const SPECK = (() => { const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['tone', 4], ['uv', 2]] as const) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3).fill(k === 'normal' ? 0.577 : 0), n)); return g.setIndex([0, 1, 2]); })();
/** A model on call: it is there at once or a moment later. */
export type Form = () => THREE.BufferGeometry | Promise<THREE.BufferGeometry>;
/** Every copy of one model, drawn together. A model given as a function is asked for when its first copy is to be seen. */
export class Crowd {
  mesh: THREE.Mesh; private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute; private c: THREE.InstancedBufferAttribute; private geo!: THREE.InstancedBufferGeometry; private made = false; private many = 0;
  constructor(readonly form: THREE.BufferGeometry | Form, mat: THREE.Material, readonly max: number, scene: THREE.Object3D, cast = true, veil?: THREE.Material) {
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); for (const t of [this.a, this.b, this.c]) t.setUsage(THREE.DynamicDrawUsage);
    this.mesh = new THREE.Mesh(undefined, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = cast; this.mesh.receiveShadow = true; this.mesh.visible = false; scene.add(this.mesh);
    if (veil) { const v = new THREE.Mesh(undefined, veil); v.frustumCulled = false; v.renderOrder = -1; this.mesh.add(v); }
    this.wear(typeof form === 'function' ? SPECK : form); this.made = typeof form !== 'function';
  }
  private wear(form: THREE.BufferGeometry) {
    const geo = weld(form), g = this.geo = new THREE.InstancedBufferGeometry(); g.setIndex(geo.index); for (const k of ['position', 'normal', 'tone', 'uv']) g.setAttribute(k, geo.attributes[k]!); g.setAttribute('ic', this.c); g.setAttribute('ia', this.a); g.setAttribute('ib', this.b); g.instanceCount = this.many; this.mesh.geometry = g; for (const v of this.mesh.children) (v as THREE.Mesh).geometry = g;
  }
  set(list: Copy[]) { if (!this.made && list.length) { this.made = true; const g = (this.form as Form)(); if (g instanceof Promise) void g.then((v) => this.wear(v)); else this.wear(g); } const n = Math.min(this.max, list.length), a = this.a.array as Float32Array, b = this.b.array as Float32Array, l = this.c.array as Float32Array; for (let i = 0; i < n; i++) { const c = list[i]!, k = i * 4; a[k] = c.x; a[k + 1] = c.y; a[k + 2] = c.z; a[k + 3] = c.s; b[k] = Math.cos(c.ry); b[k + 1] = Math.sin(c.ry); b[k + 2] = c.tint ?? 1; b[k + 3] = c.shake ?? 0; l[i * 2] = c.lean?.[0] ?? 0; l[i * 2 + 1] = c.lean?.[1] ?? 0; } this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true; this.geo.instanceCount = this.many = n; this.mesh.visible = n > 0; }
}
