// Lightning as it is seen: a channel that grows down out of the cloud, then lights up at one blow and flickers out.
import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
import { rng } from '../../sim/rng.ts';

/** How a bolt is built and how it goes on. Metres and seconds: how high it starts, how far its head stands off to a side, how crooked it is and how much of that is left at each halving; how many branches leave the stem, how long they are against what is left below them, and how bright; half the width of the glow round the stem and the least and, close by, the most it takes of the picture, below which height it straightens, how much of that is the white thread in it, and down to which brightness the thread is solid; when the channel reaches the ground, how fast its light dies, when it lights up again and how strongly, and when it is gone. */
export const BOLT = { high: 120, aside: 24, crook: 0.15, calm: 0.6, halvings: 7, branches: 14, reach: [0.2, 0.6], dim: 0.34, wide: 1.1, least: 0.006, near: 0.017, steep: 34, thread: 0.13, holds: 0.3, lands: 0.12, dies: 7.5, again: [[0.26, 0.6], [0.36, 0.35]], ends: 0.8 } as const;
type P = [number, number, number];
/** One crooked line of a bolt: its points, how bright it is at its root, and when its root and its tip are reached, 0 at the cloud and 1 at the ground. */
export interface Arm { at: P[]; lit: number; from: number; to: number }

/** The lines of one bolt that comes down on 0, 0, 0: the stem first. The same number gives the same bolt. */
export function armsOf(seed: number): Arm[] {
  const shape = BOLT, r = rng(seed), mid = () => r() * 2 - 1;
  const crooked = (a: P, b: P, n: number): P[] => { let l: P[] = [a, b], off = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * BOLT.crook; for (let i = 0; i < n; i++) { const next: P[] = [l[0]!]; for (let j = 1; j < l.length; j++) { const p = l[j - 1]!, q = l[j]!; next.push([(p[0] + q[0]) / 2 + mid() * off, (p[1] + q[1]) / 2 + mid() * off * 0.12, (p[2] + q[2]) / 2 + mid() * off], q); } l = next; off *= BOLT.calm; } return l; };
  const turn = r() * 6.283, stem = crooked([Math.sin(turn) * BOLT.aside, BOLT.high, Math.cos(turn) * BOLT.aside], [0, 0, 0], BOLT.halvings).map(([x, y, z]): P => { /* near the ground it comes straight down, so it is read from above too */ const k = Math.min(1, 0.3 + y / BOLT.steep); return y ? [x * k, Math.max(0, y), z * k] : [0, 0, 0]; }), arms: Arm[] = [{ at: stem, lit: 1, from: 0, to: 1 }];
  const branch = (of: Arm, n: number, deep: number) => { for (let i = 0; i < n; i++) {
    const k = 0.05 + 0.85 * ((i + r()) / n), root = of.at[Math.floor(k * (of.at.length - 1))]!, left = Math.max(16, root[1]), long = left * (shape.reach[0] + (shape.reach[1] - shape.reach[0]) * r() * r()) * (deep ? 0.6 : 1), a = r() * 6.283, lean = 0.45 + r() * 0.5, from = of.from + (of.to - of.from) * k;
    const arm: Arm = { at: crooked(root, [root[0] + Math.sin(a) * long * Math.sin(lean), Math.max(2, root[1] - long * Math.cos(lean)), root[2] + Math.cos(a) * long * Math.sin(lean)], deep ? 4 : 5), lit: of.lit * shape.dim * (0.6 + r() * 0.8), from, to: Math.min(1, from + (long / BOLT.high) * 1.3) }; arms.push(arm); if (deep < 1) branch(arm, 1 + Math.floor(r() * 3), deep + 1);
  } }; branch(arms[0]!, shape.branches, 0); return arms;
}
/** How bright the channel is `t` seconds after it left the cloud, and how far down it has come. */
export function flare(t: number): { light: number; head: number } {
  if (t < 0 || t > BOLT.ends) return { light: 0, head: 0 }; if (t < BOLT.lands) return { light: 0.1, head: t / BOLT.lands };
  let light = Math.exp(-(t - BOLT.lands) * BOLT.dies); for (const [at, much] of BOLT.again) if (t >= at) light = Math.max(light, much * Math.exp(-(t - at) * BOLT.dies)); return { light: light * Math.min(1, (BOLT.ends - t) * 5), head: 1 };
}

const ROOM = 4200;
/** One bolt, kept ready in the scene so that the first is not a hitch. */
export class Bolt {
  private light = T.uniform(0); private head = T.uniform(0); private foot = T.uniform(new THREE.Vector3()); private mesh: THREE.Mesh; /** the thread has a depth of its own, or what lies behind it blurs it away */ private thread: THREE.Mesh; private lamp = new THREE.PointLight('#bccdff', 0, 90, 1.1); private t = Infinity; private landed = false; private then: (() => void) | null = null; private geo = new THREE.BufferGeometry();
  constructor(scene: THREE.Scene) {
    for (const [k, n] of [['position', 3], ['way', 3], ['side', 1], ['glow', 2]] as const) this.geo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(ROOM * n), n)); this.geo.setIndex(new THREE.BufferAttribute(new Uint16Array(ROOM * 3), 1)); this.geo.setDrawRange(0, 0);
    const at = T.positionGeometry, side = T.attribute('side', 'float'), lit = T.attribute('glow', 'vec2'), eye = T.cameraPosition.sub(this.foot).sub(at), off = T.varying(side).abs(), much = T.varying(lit.x), come = T.step(T.varying(lit.y), this.head);
    /* seen from any side it is as wide, and far away never thinner than a line */ const spread = (k: number) => at.add(T.cross(T.attribute('way', 'vec3'), eye).normalize().mul(side).mul(T.max(T.min(T.float(BOLT.wide), eye.length().mul(BOLT.near)), eye.length().mul(BOLT.least)).mul(k).mul(lit.x.pow(0.45)))), hue = T.color('#c3d2ff'), light = much.pow(0.7).mul(this.light);
    const glow = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); glow.positionNode = spread(1); glow.colorNode = T.mix(T.color('#5f84ff'), hue, T.smoothstep(0.2, 0.06, off)).mul(T.smoothstep(0.17, 0.06, off).mul(3).add(T.exp(off.mul(-4.2)).sub(0.015).max(0).mul(1.1))).mul(light).mul(come);
    const solid = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); solid.positionNode = spread(BOLT.thread); solid.colorNode = hue.mul(light.mul(11).add(0.5)); solid.maskNode = come.greaterThan(0.5);
    const add = (m: THREE.Material) => { const o = new THREE.Mesh(this.geo, m); o.frustumCulled = o.visible = o.castShadow = o.receiveShadow = false; o.renderOrder = 6; scene.add(o); return o; }; this.mesh = add(glow); this.thread = add(solid); scene.add(this.lamp);
  }
  /** Sends one down on a place; `then` is called when it reaches the ground. */
  strike(x: number, y: number, z: number, seed: number, then: (() => void) | null = null) {
    const G = this.geo.attributes, P = G.position!.array, W = G.way!.array, S = G.side!.array, L = G.glow!.array, I = this.geo.index!.array; let v = 0, n = 0;
    for (const a of armsOf(seed)) { if (v + a.at.length * 2 > ROOM) break; a.at.forEach((p, i) => { const b = a.at[Math.max(0, i - 1)]!, c = a.at[Math.min(a.at.length - 1, i + 1)]!, k = i / (a.at.length - 1), lit = a.lit === 1 ? 1 : a.lit * (1 - k * 0.85); for (const s of [-1, 1]) { P.set(p, v * 3); W.set([c[0] - b[0], c[1] - b[1], c[2] - b[2]], v * 3); S[v] = s; L.set([lit, a.from + (a.to - a.from) * k], v * 2); if (s > 0 && i) I.set([v - 3, v - 2, v - 1, v - 1, v - 2, v], (n++) * 6); v++; } }); }
    for (const k of Object.values(G)) (k as THREE.BufferAttribute).needsUpdate = true; this.geo.index!.needsUpdate = true; this.geo.setDrawRange(0, n * 6); this.mesh.position.set(x, y, z); this.thread.position.set(x, y, z); this.foot.value.set(x, y, z); this.lamp.position.set(x, y + 5, z); this.t = 0; this.landed = false; this.then = then;
  }
  update(dt: number) {
    if (this.t > BOLT.ends) { if (this.mesh.visible) { this.mesh.visible = this.thread.visible = false; this.lamp.intensity = 0; } return; } this.t += dt; const f = flare(this.t); this.light.value = f.light; this.head.value = f.head; this.mesh.visible = true; this.thread.visible = f.light > BOLT.holds; this.lamp.intensity = f.head < 1 ? 0 : f.light * 260;
    if (!this.landed && this.t >= BOLT.lands) { this.landed = true; this.then?.(); }
  }
}
