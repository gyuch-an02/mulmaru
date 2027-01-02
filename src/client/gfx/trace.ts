// The way of the first day: red strokes of a brush over the ground to where one has to go, and a ring round it.
import { rng } from '../../sim/rng.ts';
import type { Spot } from '../../sim/walk.ts';
import { marks } from '../guide.ts';
import { G, T, THREE } from './shape.ts';

/** `gap`, `long`, `wide`: metres between strokes and of each; `ring`: metres across; `lift`: metres each is drawn nearer to the eye, so that grass does not hide it while people and trees still do; `low`: the same for the ring, which lies round something; `most`: strokes at once; `from`, `far`: metres from the player where they come in and where they fade away; `red`: the colour of the circle on the map. */
export const TRACE = { gap: 1.5, long: 0.95, wide: 0.42, ring: 2.3, lift: 0.9, low: 0.25, most: 60, from: [0.9, 1.7], far: [26, 44], red: [186, 44, 26], beat: 2.2, rest: 0.72 };
const ALONG = 6, KINDS = 3, CORNERS = (ALONG + 1) * 2, RING = 14;

/** Three strokes and a ring, drawn hair by hair. */
function sheet() {
  const W = 512, H = 1024, c = document.createElement('canvas'), r = rng(7), ink = (a: number) => `rgba(${TRACE.red.join()},${a})`; c.width = W; c.height = H; const x = c.getContext('2d')!; x.fillStyle = ink(1 / 255); x.fillRect(0, 0, W, H);
  for (let k = 0; k < KINDS; k++) { const mid = (k + 0.5) * 512 / KINDS; for (let i = 0; i < 52; i++) { const e = Math.abs(i / 51 - 0.5) * 2, y = mid + (i / 51 - 0.5) * 76, from = 34 + e * 46 + r() * 26, to = W - 36 - e * 70 - r() * 66; x.strokeStyle = ink(0.65 + r() * 0.35); x.lineWidth = 2.8; x.beginPath(); x.moveTo(from, y); x.quadraticCurveTo(W / 2, y - 9, to, y + 2); x.stroke(); } }
  for (let i = 0; i < 12; i++) { const o = (i / 11 - 0.5) * 17, from = 0.35 + r() * 0.15; x.strokeStyle = ink(0.5); x.lineWidth = 4.2; x.beginPath(); x.ellipse(W / 2, 768, 205 + o, 205 + o, 0, from, 6.35 + r() * 0.2); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export class Trace {
  readonly mesh: THREE.Mesh; private pos: THREE.BufferAttribute; private uv: THREE.BufferAttribute; private geo = new THREE.BufferGeometry();
  constructor(private high: (x: number, z: number) => number) {
    const corners = TRACE.most * CORNERS + (RING + 1) ** 2, idx: number[] = []; this.pos = new THREE.BufferAttribute(new Float32Array(corners * 3), 3); this.uv = new THREE.BufferAttribute(new Float32Array(corners * 2), 2); for (let n = 0; n < TRACE.most; n++) for (let i = 0; i < ALONG; i++) { const a = n * CORNERS + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    for (let j = 0; j < RING; j++) for (let i = 0; i < RING; i++) { const a = TRACE.most * CORNERS + j * (RING + 1) + i; idx.push(a, a + RING + 1, a + 1, a + 1, a + RING + 1, a + RING + 2); }
    this.geo.setAttribute('position', this.pos); this.geo.setAttribute('uv', this.uv); this.geo.setIndex(idx);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }), p = T.positionGeometry, ink = T.texture(sheet(), T.uv()), d = T.length(p.xz.sub(G.hero.xz)).toVarying('vFar'), stroke = T.step(0.5, T.uv().y);
    m.positionNode = p.add(T.normalize(G.eye.sub(p)).mul(T.mix(TRACE.low, TRACE.lift, T.step(0.5, T.uv().y)))); m.colorNode = ink.rgb; /* a slow beat runs along the strokes towards the goal; the ring stands still */
    m.opacityNode = ink.a.mul(T.mix(1, T.smoothstep(TRACE.from[0]!, TRACE.from[1]!, d).mul(T.sin(d.mul(0.55).sub(G.time.mul(TRACE.beat))).mul((1 - TRACE.rest) / 2).add((1 + TRACE.rest) / 2)), stroke)).mul(T.smoothstep(TRACE.far[1]!, TRACE.far[0]!, d));
    this.mesh = new THREE.Mesh(this.geo, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false;
  }
  /** Lays the strokes along this way and the ring round its goal; no goal puts all away. */
  lay(path: readonly Spot[], goal: Spot | null) {
    this.mesh.visible = !!goal; if (!goal) return; const P = this.pos, U = this.uv, put = (i: number, x: number, z: number, u: number, v: number) => { P.setXYZ(i, x, this.high(x, z) + 0.05, z); U.setXY(i, u, v); }, end = path.at(-1), there = !!end && Math.hypot(end.x - goal.x, end.z - goal.z) < 1, l = marks(path, TRACE.gap, there ? TRACE.ring / 2 + 0.5 : 0, TRACE.most);
    for (let n = 0; n < TRACE.most; n++) { const q = l[n], s = q ? Math.sin(q.ry) : 0, c = q ? Math.cos(q.ry) : 0, kind = n % KINDS; for (let i = 0; i <= ALONG; i++) for (let e = 0; e < 2; e++) { const at = n * CORNERS + i * 2 + e; if (!q) { P.setXYZ(at, 0, -99, 0); continue; } const a = (i / ALONG - 0.5) * TRACE.long, b = (e - 0.5) * TRACE.wide; put(at, q.x + s * a + c * b, q.z + c * a - s * b, i / ALONG, 1 - (kind + e) / KINDS / 2); } }
    for (let j = 0; j <= RING; j++) for (let i = 0; i <= RING; i++) put(TRACE.most * CORNERS + j * (RING + 1) + i, goal.x + (i / RING - 0.5) * TRACE.ring, goal.z + (j / RING - 0.5) * TRACE.ring, i / RING, 0.499 * (1 - j / RING));
    P.needsUpdate = U.needsUpdate = true;
  }
}
