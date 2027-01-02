// Footprints pressed into the ground itself: every footfall is stamped into a map of depths around the player, and the ground bends its light and colour by it.
import { clamp } from '../../sim/rng.ts';
import { T, THREE } from './shape.ts';

/** `lasts`: seconds on soft ground; `snow`: times longer in snow; `fades`: seconds a print takes to fill; `washed`: how much faster in a downpour; `most`: kept at once; `map`: texels across the map; `wide`: metres it covers, by how far the eye is; `deep`: metres pressed into earth and into snow. */
export const TRACK = { lasts: { person: 200, beast: 110 }, snow: 2.5, fades: 25, washed: 6, most: 800, map: 2048, wide: [32, 64, 128], deep: [0.028, 0.075] };
/** The shapes a foot leaves, in the order they lie on the sheet. */
const SHAPES = ['boot', 'paw', 'hoof', 'bear', 'web', 'dot', 'bird', 'round'] as const; type Shape = (typeof SHAPES)[number];
/** What a walker leaves: the shape, metres across of the stamp, metres from foot to foot, metres to either side; `hind`: how far behind the fore foot the hind one lands. */
export interface Tread { shape: Shape; size: number; stride: number; side: number; hind?: number }
export const TREADS: Record<string, Tread> = {
  person: { shape: 'boot', size: 0.44, stride: 0.7, side: 0.1 }, dog: { shape: 'paw', size: 0.15, stride: 0.42, side: 0.09, hind: 0.13 }, wolf: { shape: 'paw', size: 0.23, stride: 0.6, side: 0.1, hind: 0.18 }, white_wolf: { shape: 'paw', size: 0.28, stride: 0.7, side: 0.13, hind: 0.2 }, fox: { shape: 'paw', size: 0.13, stride: 0.36, side: 0.05, hind: 0.11 }, rabbit: { shape: 'paw', size: 0.12, stride: 0.42, side: 0.06, hind: 0.16 },
  nanny: { shape: 'hoof', size: 0.13, stride: 0.42, side: 0.08, hind: 0.12 }, deer: { shape: 'hoof', size: 0.18, stride: 0.6, side: 0.1, hind: 0.15 }, goat: { shape: 'hoof', size: 0.16, stride: 0.5, side: 0.1, hind: 0.14 }, boar: { shape: 'hoof', size: 0.17, stride: 0.46, side: 0.11, hind: 0.14 }, bear: { shape: 'bear', size: 0.42, stride: 0.75, side: 0.2, hind: 0.32 }, old_bear: { shape: 'bear', size: 0.5, stride: 0.85, side: 0.24, hind: 0.38 },
  croc: { shape: 'web', size: 0.28, stride: 0.5, side: 0.28, hind: 0.5 }, old_croc: { shape: 'web', size: 0.36, stride: 0.62, side: 0.36, hind: 0.6 }, seal: { shape: 'web', size: 0.32, stride: 0.4, side: 0.26 }, crab: { shape: 'dot', size: 0.12, stride: 0.16, side: 0.1 },
  ...Object.fromEntries(['pony', 'pony_chestnut', 'pony_black', 'pony_pied'].map((k) => [k, { shape: 'round', size: 0.17, stride: 0.72, side: 0.11, hind: 0.2 }])),
  otter: { shape: 'paw', size: 0.13, stride: 0.34, side: 0.08, hind: 0.11 }, crane: { shape: 'bird', size: 0.24, stride: 0.42, side: 0.04 },
  ...Object.fromEntries(['cheese', 'mackerel', 'calico', 'tuxedo', 'kitten'].map((k) => [`cat_${k}`, { shape: 'paw', size: k === 'kitten' ? 0.035 : 0.05, stride: 0.2, side: 0.025, hind: 0.03 }])),
  tiger: { shape: 'paw', size: 0.27, stride: 0.75, side: 0.13, hind: 0.12 },
  hen: { shape: 'bird', size: 0.11, stride: 0.2, side: 0.035 },
};

const oval = (u: number, v: number, x: number, y: number, a: number, b: number, turn = 0) => { const c = Math.cos(turn), s = Math.sin(turn), p = (u - x) * c + (v - y) * s, q = (v - y) * c - (u - x) * s; return (Math.hypot(p / a, q / b) - 1) * Math.min(a, b); };
const near = (...d: number[]) => Math.min(...d), blend = (a: number, b: number, k: number) => { const h = clamp(0.5 + (b - a) / (2 * k)); return b + (a - b) * h - k * h * (1 - h); };
/** How far a spot of the stamp lies outside the foot, below 0 inside it. Toes point to +v; the stamp reaches from -0.5 to 0.5. The boot is a right one. */
export function outline(k: Shape, u: number, v: number): number {
  if (k === 'boot') return blend(oval(u, v, 0.012, 0.14, 0.122, 0.24, 0.07), blend(oval(u, v, -0.012, -0.09, 0.075, 0.13), oval(u, v, -0.004, -0.245, 0.09, 0.12), 0.05), 0.05);
  if (k === 'bird') return near(oval(u, v, 0, 0.13, 0.034, 0.25), oval(u, v, -0.14, 0.06, 0.03, 0.2, 0.75), oval(u, v, 0.14, 0.06, 0.03, 0.2, -0.75), oval(u, v, 0, -0.21, 0.028, 0.1));
  if (k === 'paw') return near(blend(oval(u, v, 0, -0.1, 0.17, 0.13), oval(u, v, 0, -0.17, 0.2, 0.07), 0.05), ...[[-0.22, 0.09, 0.25], [-0.085, 0.24, 0.08], [0.085, 0.24, -0.08], [0.22, 0.09, -0.25]].flatMap(([x, y, t]) => [oval(u, v, x!, y!, 0.068, 0.105, t), oval(u, v, x! * 1.12, y! + 0.15, 0.016, 0.03)]));
  if (k === 'hoof') return near(...[-1, 1].flatMap((s) => [oval(u, v, s * 0.105, 0.04 - Math.abs(u) * 0.15, 0.085, 0.3, s * 0.13), oval(u, v, s * 0.13, -0.38, 0.035, 0.04)]));
  if (k === 'bear') return near(blend(oval(u, v, 0, 0.0, 0.25, 0.12), oval(u, v, 0.02, -0.2, 0.15, 0.17), 0.09), ...[-2, -1, 0, 1, 2].flatMap((i) => [oval(u, v, i * 0.112, 0.2 - i * i * 0.017, 0.05, 0.062), oval(u, v, i * 0.122, 0.34 - i * i * 0.022, 0.013, 0.042)]));
  if (k === 'round') { /* one hoof, open at the heel, with the wedge of the frog in it */ const rim = Math.abs(oval(u, v, 0, 0.02, 0.27, 0.32)) - 0.055, heel = Math.max(rim, -0.24 - v); return near(heel, oval(u, v, 0, -0.1, 0.06 + clamp(-v) * 0.12, 0.17)); }
  if (k === 'web') return blend(oval(u, v, 0, -0.12, 0.13, 0.12), near(...[-1.5, -0.5, 0.5, 1.5].map((i) => oval(u, v, i * 0.12, 0.13 - Math.abs(i) * 0.05, 0.04, 0.22, -i * 0.32))), 0.07);
  return near(...[-1, 0, 1].map((i) => oval(u, v, i * 0.2, 0.1 - Math.abs(i) * 0.2, 0.05, 0.09)));
}
/** Depth and the raised edge of a spot of the stamp, 0 to 1 each. A boot leaves its tread and digs in at heel and toe. */
export function pressed(k: Shape, u: number, v: number): [number, number] {
  const d = outline(k, u, v), inside = clamp((0.012 - d) / 0.045), smooth = inside * inside * (3 - 2 * inside), lug = k === 'boot' && (v > -0.06 || v < -0.15) ? 0.84 + 0.16 * clamp(Math.sin((v + Math.abs(u) * 0.5) * 78) * 2, -1, 1) : 1;
  return [smooth * lug * (k === 'boot' ? 0.82 + 0.18 * clamp(Math.abs(v + 0.05) / 0.3) : 1), d > 0 ? Math.exp(-(((d - 0.03) / 0.03) ** 2)) * 0.8 : 0];
}

interface Print { x: number; z: number; ry: number; size: number; shape: number; flip: number; left: number; snow: boolean }
/** Who walks where. `foot` is given by a body that counts its own footfalls: how many, which side, how far ahead it lands. */
export interface Walker { id: string; kind: string; x: number; z: number; ry: number; foot?: { n: number; side: number; ahead: number } }
/** Every print there is, by whom it was left and how long it still lasts. */
export class Trail {
  prints: Print[] = []; fresh = false; private last = new Map<string, { x: number; z: number; n: number; side: number }>();
  /** `soft` tells what a spot is: 0 takes no print, 1 is earth, 2 is snow. */
  walk(list: Iterable<Walker>, soft: (x: number, z: number) => 0 | 1 | 2, reads = 1) {
    const here = new Set<string>();
    for (const w of list) { const t = TREADS[w.kind]; if (!t) continue; here.add(w.id); const q = this.last.get(w.id), d = q ? Math.hypot(w.x - q.x, w.z - q.z) : 0; if (!q || d > 6) { this.last.set(w.id, { x: w.x, z: w.z, n: w.foot?.n ?? 0, side: 1 }); continue; } if (w.foot ? w.foot.n === q.n || d < 0.12 : d < t.stride) continue;
      const side = w.foot?.side ?? -q.side; this.last.set(w.id, { x: w.x, z: w.z, n: w.foot?.n ?? 0, side }); const s = Math.sin(w.ry), c = Math.cos(w.ry); for (const back of t.hind ? [0, t.hind] : [0]) { const a = (w.foot?.ahead ?? 0) - back, o = side * (back ? t.side * 0.82 : t.side), x = w.x + s * a + c * o, z = w.z + c * a - s * o, on = soft(x, z); if (!on) continue; this.prints.push({ x, z, ry: w.ry + Math.sin(x * 91 + z * 47) * 0.07 - side * (w.foot ? 0.09 : 0.03), size: t.size * (back ? 0.92 : 1), shape: SHAPES.indexOf(t.shape), flip: side, left: (w.foot ? TRACK.lasts.person : TRACK.lasts.beast * reads) * (on === 2 ? TRACK.snow : 1), snow: on === 2 }); this.fresh = true; } }
    for (const id of this.last.keys()) if (!here.has(id)) this.last.delete(id); if (this.prints.length > TRACK.most) this.prints.splice(0, this.prints.length - TRACK.most);
  }
  /** Prints somebody left here earlier, across the spot. */
  line(kind: string, x: number, z: number, ry: number, soft: (x: number, z: number) => 0 | 1 | 2) { const n = 26, s = Math.sin(ry), c = Math.cos(ry), at = (i: number): Walker => { const a = (i - n / 2) * TREADS[kind]!.stride, o = Math.sin(i * 0.22) * 0.9; return { id: 'old', kind, x: x + s * a + c * o, z: z + c * a - s * o, ry }; }; for (let i = 0; i < n; i++) this.walk([at(i)], soft, 4); }
  /** Lets time and falling rain or snow (0 to 1) fill the prints. */
  age(dt: number, falling: number) { const n = dt * (1 + falling * TRACK.washed); for (const p of this.prints) p.left -= n; this.prints = this.prints.filter((p) => p.left > 0); }
}

const CELL = 96;
/** The stamps side by side: depth in red, the raised edge in green. */
function sheet() { const w = CELL * SHAPES.length, d = new Uint8Array(w * CELL * 4); SHAPES.forEach((k, i) => { for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) { const [a, b] = pressed(k, (x + 0.5) / CELL - 0.5, (y + 0.5) / CELL - 0.5), o = (y * w + i * CELL + x) * 4; d[o] = a * 255; d[o + 1] = b * 255; d[o + 3] = 255; } }); const t = new THREE.DataTexture(d, w, CELL); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }

/** The map of depths, drawn anew only when a foot came down, the player went on or prints have faded a little. */
export class Prints {
  trail = new Trail(); private map = new THREE.RenderTarget(TRACK.map, TRACK.map, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false }); private mid = T.uniform(new THREE.Vector2(1e6, 0)); private wide = T.uniform(TRACK.wide[0]!); private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1); private geo = new THREE.InstancedBufferGeometry(); private a = new THREE.InstancedBufferAttribute(new Float32Array(TRACK.most * 4), 4); private b = new THREE.InstancedBufferAttribute(new Float32Array(TRACK.most * 4), 4); private since = 9;
  constructor() {
    const plane = new THREE.PlaneGeometry(1, 1), g = this.geo; g.setIndex(plane.index); g.setAttribute('position', plane.attributes.position!); g.setAttribute('pa', this.a); g.setAttribute('pb', this.b); this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage); this.map.texture.minFilter = this.map.texture.magFilter = THREE.LinearFilter;
    const a = T.attribute('pa', 'vec4'), b = T.attribute('pb', 'vec4'), q = T.positionGeometry.xy, o = T.vec2(q.x.mul(b.x).add(q.y.mul(b.y)), q.y.mul(b.x).sub(q.x.mul(b.y))).mul(a.z), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    m.positionNode = T.vec3(a.xy.add(o).sub(this.mid).div(this.wide.mul(0.5)), 0); const uv = T.vec2(q.x.mul(b.w).add(0.5).clamp(0.01, 0.99).add(a.w).div(SHAPES.length), q.y.add(0.5)).toVarying('vStamp'); m.fragmentNode = T.vec4(T.texture(sheet(), uv).rg.mul(b.z.toVarying('vPress')), 0, 1);
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.scene.add(mesh); this.scene.background = new THREE.Color(0);
  }
  /** Depth, raised edge and slope of the prints at a point of the world, for the material of the ground. */
  read(p: any) {
    const at = (x: number, z: number) => { const u = p.xz.sub(this.mid).div(this.wide).add(0.5).add(T.vec2(x, z).div(TRACK.map)); return T.texture(this.map.texture, T.vec2(u.x, u.y.oneMinus())).level(0).rg; }, here = at(0, 0).toVar(), h = (v: any) => v.y.mul(0.45).sub(v.x), d = p.xz.sub(this.mid).abs().toVar(), inside = T.step(d.x.max(d.y), this.wide.mul(0.49)), e = this.wide.div(TRACK.map).mul(2);
    return { press: here.x.mul(inside), rim: here.y.mul(inside), slope: T.vec2(h(at(1, 0)).sub(h(at(-1, 0))), h(at(0, 1)).sub(h(at(0, -1)))).div(e).mul(inside) };
  }
  update(r: THREE.WebGPURenderer, dt: number, x: number, z: number, zoom: number, falling: number) {
    this.since += dt; const t = this.trail, wide = TRACK.wide.find((w) => w > zoom * 1.7) ?? TRACK.wide.at(-1)!, far = Math.max(Math.abs(x - this.mid.value.x), Math.abs(z - this.mid.value.y)) > wide * 0.12, turn = this.since > 1 && (t.prints.length > 0 || this.geo.instanceCount !== 0); if (this.since > 1) { t.age(this.since, falling); this.since = 0; } if (!t.fresh && !far && !turn && wide === this.wide.value) return;
    t.fresh = false; this.wide.value = wide; if (far) this.mid.value.set(Math.round(x), Math.round(z)); const A = this.a.array as Float32Array, B = this.b.array as Float32Array; t.prints.forEach((p, i) => { const k = i * 4; A[k] = p.x; A[k + 1] = p.z; A[k + 2] = p.size; A[k + 3] = p.shape; B[k] = Math.cos(p.ry); B[k + 1] = Math.sin(p.ry); B[k + 2] = clamp(p.left / TRACK.fades); B[k + 3] = p.flip; }); this.a.needsUpdate = this.b.needsUpdate = true; this.geo.instanceCount = t.prints.length;
    const was = r.getRenderTarget(); r.setRenderTarget(this.map); r.render(this.scene, this.cam); r.setRenderTarget(was);
  }
}
