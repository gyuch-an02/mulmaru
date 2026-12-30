// The fishing line of everybody with a rod out: from its tip to the float, slack or taut, and the rings where something fights.
import { G, T, THREE, vec } from './shape.ts';
import { fish, LOOK } from './fish.ts';
import type { Person } from './actors.ts';
import type { Land } from '../../sim/land.ts';

const DOTS = 18, REST = 5;
/** One line with its float. `far` 0 to 1 is how much of it is out, `pull` how taut it is, `side` where the fish runs. */
export class Tackle {
  root = new THREE.Group(); far = 1; pull = 0.2; side = 0; private at = new THREE.Vector3(); private off = 0; private line: THREE.Line; private float: THREE.Mesh; private rings: THREE.Mesh[]; private tip = vec(0, 0, 0);
  constructor() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DOTS * 3), 3)); this.line = new THREE.Line(g, new THREE.LineBasicNodeMaterial({ color: '#e8e2d2', transparent: true, opacity: 0.75 })); this.line.frustumCulled = false;
    const f = new THREE.MeshStandardNodeMaterial({ roughness: 0.6 }); f.colorNode = T.mix(T.color('#efe8da'), T.color('#b5402c'), T.step(0.01, T.positionLocal.y)); this.float = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10).scale(1, 1.5, 1), f);
    this.rings = [0, 1].map((i) => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), k = T.fract(G.time.mul(0.9).add(i * 0.5)), r = T.uv().sub(0.5).length().mul(2); m.colorNode = T.color('#dfe9ec'); m.opacityNode = T.smoothstep(0.1, 0, r.sub(k.mul(0.85)).abs()).mul(k.oneMinus()).mul(0.55); const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m); q.renderOrder = 5; return q; });
    this.root.add(this.line, this.float, ...this.rings); this.root.visible = false;
  }
  /** Draws it for this frame. `fights`: something is on the hook; `dips`: something nibbles. */
  update(t: number, dt: number, who: Person, land: Land, sea: number, on: boolean, fights: boolean, dips: boolean) {
    const has = on && who.rodTip(this.tip); this.root.visible = has; if (!has) return; const ry = who.root.rotation.y, p = who.root.position, sin = Math.sin(ry), cos = Math.cos(ry); this.off += ((fights ? this.side * 1.7 : 0) - this.off) * Math.min(1, dt * 1.8); let from = 2; for (const d of [2, 3, 4, 5, 6]) if (land.depth(p.x + sin * d, p.z + cos * d, sea) > 0.3) { from = d; break; }
    const d = from + REST * (fights ? this.far : 0.7), x = p.x + sin * d - cos * this.off, z = p.z + cos * d + sin * this.off, y = land.at(x, z) + Math.max(0, land.depth(x, z, sea)), dip = fights ? 0.09 + Math.sin(t * 17) * 0.03 * this.pull : dips ? 0.1 + Math.sin(t * 22) * 0.04 : Math.sin(t * 1.7) * 0.015;
    this.at.set(x, y + 0.03 - dip, z); this.float.position.copy(this.at); this.float.rotation.set(Math.sin(t * 1.3) * 0.12, 0, Math.cos(t * 1.1) * 0.12); this.rings.forEach((r) => { r.position.set(x, y + 0.03, z); r.scale.setScalar(fights ? 1.1 + (this.side ? 1.3 : 0) : dips ? 1.1 : 0.45); });
    const a = this.line.geometry.attributes.position as THREE.BufferAttribute, sag = (1 - Math.min(1, this.pull * 1.6)) * 0.7; for (let i = 0; i < DOTS; i++) { const k = i / (DOTS - 1); a.setXYZ(i, this.tip.x + (x - this.tip.x) * k, this.tip.y + (this.at.y - this.tip.y) * k - Math.sin(k * Math.PI) * sag, this.tip.z + (z - this.tip.z) * k); } a.needsUpdate = true;
  }
}

const LINKS = 12;
/** The rope a goat is led by: from a hand to its neck, hanging the more the nearer they walk. */
export class Leash {
  mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 6).translate(0, 0.5, 0), Object.assign(new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }), { colorNode: T.color('#8a7450') }), LINKS); private o = new THREE.Object3D(); private a = vec(0, 0, 0); private b = vec(0, 0, 0);
  constructor() { this.mesh.frustumCulled = false; this.mesh.castShadow = true; /* after the shapes of the hidden */ this.mesh.renderOrder = 2; }
  draw(from: THREE.Vector3, to: THREE.Vector3, slack?: number, thin = 1) {
    const long = from.distanceTo(to), sag = slack ?? Math.max(0.05, 0.85 - long * 0.24), at = (k: number, v: THREE.Vector3) => { v.lerpVectors(from, to, k); v.y -= Math.sin(k * Math.PI) * sag; return v; };
    for (let i = 0; i < LINKS; i++) { at(i / LINKS, this.a); at((i + 1) / LINKS, this.b).sub(this.a); this.o.position.copy(this.a); this.o.scale.set(thin, this.b.length() * 1.04, thin); this.o.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, this.b.normalize()); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); } this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const JUMPS = 9, SHADES = 46;
/** A shoal off the beach: dark backs crowding under the surface, fish leaping from it, and rings where they fall. */
export class School {
  root = new THREE.Group(); /** where it lies, or null */ at: { x: number; z: number } | null = null; private jump: THREE.InstancedMesh; private back: THREE.InstancedMesh; private ring: THREE.InstancedMesh; private o = new THREE.Object3D();
  constructor() {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.28, metalness: 0.15 }); m.colorNode = T.attribute('tone', 'vec4').rgb; this.jump = new THREE.InstancedMesh(fish(LOOK.mackerel!, 0.4).scale(0.32, 0.32, 0.32), m, JUMPS);
    const flat = (color: string, shape: (r: any) => any) => { const q = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); q.colorNode = T.color(color); q.opacityNode = shape(T.uv().sub(0.5).length().mul(2)); return q; }, plane = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.back = new THREE.InstancedMesh(plane(), flat('#0d2a33', (r) => T.smoothstep(1, 0.35, r).mul(0.5)), SHADES); this.ring = new THREE.InstancedMesh(plane(), flat('#e6eef0', (r) => T.smoothstep(0.13, 0, r.sub(0.82).abs()).mul(0.6)), JUMPS);
    this.back.renderOrder = 4; this.ring.renderOrder = 5; for (const q of [this.jump, this.back, this.ring]) { q.frustumCulled = false; this.root.add(q); } this.root.visible = false;
  }
  private put(q: THREE.InstancedMesh, i: number, x: number, y: number, z: number, ry: number, tip: number, sx: number, sz = sx) { const { o } = this; o.position.set(x, y, z); o.rotation.set(0, ry, tip, 'YXZ'); o.scale.set(sx, sx, sz); o.updateMatrix(); q.setMatrixAt(i, o.matrix); }
  /** Draws it for this moment; where each fish is follows from the time alone, so everybody sees the same. */
  update(t: number, land: Land, sea: number) {
    this.root.visible = !!this.at; if (!this.at) return; const { x: cx, z: cz } = this.at, top = (x: number, z: number) => { const d = land.depth(x, z, sea); return d > 0.15 ? land.at(x, z) + d + 0.03 : null; }, rnd = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5; return s - Math.floor(s); };
    for (let i = 0; i < SHADES; i++) { const r = 1 + rnd(i) * 5.5, a = rnd(i + 90) * 6.28 + t * (0.75 - r * 0.07), x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r, y = top(x, z); this.put(this.back, i, x, y ?? 0, z, a, 0, y === null ? 0 : 0.5, 0.17); }
    for (let i = 0; i < JUMPS; i++) {
      const long = 1.9 + rnd(i + 7) * 1.6, n = Math.floor(t / long + rnd(i)), k = (t / long + rnd(i)) % 1, s = i * 31 + (n % 997) * 7, r = Math.sqrt(rnd(s)) * 5.5, a = rnd(s + 1) * 6.28, dir = rnd(s + 2) * 6.28, up = 0.5 + rnd(s + 3) * 0.6, f = k / 0.42, go = (Math.min(1, f) - 0.5) * 1.7, x0 = cx + Math.sin(a) * r, z0 = cz + Math.cos(a) * r, x = x0 + Math.cos(dir) * go, z = z0 - Math.sin(dir) * go, y = top(x, z);
      /* its head leads: the fish is modelled along x with the head at the low end */ this.put(this.jump, i, x, (y ?? 0) + 4 * up * f * (1 - f) - 0.08, z, dir + Math.PI, Math.atan2(4 * up * (1 - 2 * f), 1.7) * -1, f < 1 && y !== null ? 1 : 0);
      const e = (k - 0.42) / 0.5; this.put(this.ring, i, x, y ?? 0, z, 0, 0, e > 0 && e < 1 && y !== null ? 0.3 + e * 1.3 : 0);
    }
    for (const q of [this.jump, this.back, this.ring]) q.instanceMatrix.needsUpdate = true;
  }
}
