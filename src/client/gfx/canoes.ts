// Canoes on the water: each glides to where the server says it is, rides the ripples, leans into its turns and draws a wake.
import { CANOE } from '../../sim/data.ts';
import { seatAt } from '../../sim/canoe.ts';
import { outOf } from '../../sim/walk.ts';
import { clamp, lerp } from '../../sim/rng.ts';
import { looks } from '../../sim/sites.ts';
import type { Land } from '../../sim/land.ts';
import type { Obj } from '../../sim/sim.ts';
import { G, noise, T, THREE, type Copy } from './shape.ts';

/** How deep it sits, how high its boards are, and how high two people carry it, in metres. */
const SITS = 0.09, BOARDS = 0.18, BORNE = 0.5, WAKES = 2;
interface Afloat { x: number; y: number; z: number; ry: number; roll: number; v: number; gx: number; gz: number; gy: number; vx: number; vz: number; vy: number; lift: number }
const turnTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class Fleet {
  root = new THREE.Group(); private at = new Map<number, Afloat>(); private wakes: { mesh: THREE.Mesh; much: { value: number } }[] = [];
  constructor() {
    for (let i = 0; i < WAKES; i++) { const much = T.uniform(0), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), u = T.uv().x.sub(0.5).abs().mul(2), v = T.uv().y.oneMinus(), p = T.positionWorld, froth = T.smoothstep(0.3, 0.7, noise(T.vec3(p.x.mul(2.6), p.z.mul(2.6), G.time.mul(0.7))).mul(0.65).add(noise(T.vec3(p.x.mul(8), p.z.mul(8), G.time)).mul(0.35))).mul(0.85).add(0.15), wander = noise(T.vec3(p.x.mul(1.3), p.z.mul(1.3), 2)).sub(0.5).mul(0.16);
      const arm = T.smoothstep(v.mul(0.2).add(0.04), 0, u.sub(v.mul(0.72).add(0.1)).add(wander.mul(v.add(0.3))).abs()).mul(0.6), churn = T.smoothstep(0.3, 0, u).mul(T.smoothstep(0.35, 0.55, v)).mul(0.45); m.colorNode = T.color('#eaf2f2'); m.opacityNode = arm.add(churn).mul(froth).mul(T.smoothstep(1, 0.35, v)).mul(T.smoothstep(0, 0.12, v)).mul(much);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 7).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0, -1.6), m); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false; this.root.add(mesh); this.wakes.push({ mesh, much }); }
  }
  /** Where a canoe is on the screen now. */
  pose(id: number): Readonly<Afloat> | undefined { return this.at.get(id); }
  /** Where someone sits in it: the place, the height of the seat's boards and the way they face. */
  seat(id: number, seat: number): { x: number; y: number; z: number; ry: number } | null { const a = this.at.get(id); return a ? { ...seatAt(a, seat), y: a.y + BOARDS, ry: a.ry } : null; }
  /** A place on the boards `along` it and `across` it: the dog sits in the middle, led beasts stand there. */
  spot(id: number, across = 0, along = 0) { const a = this.at.get(id); return a ? { ...outOf(a, across, along), y: a.y + BOARDS, ry: a.ry } : null; }
  /** Moves them on by `dt` and returns how each is drawn. `own` is the one steered here, which is where its number says already; `gap` the seconds between two words of the server. */
  update(t: number, dt: number, objs: Iterable<Obj>, near: (o: Obj) => boolean, land: Land, sea: number, own: number, gap: number, borne: (id: number) => boolean): Map<string, Copy[]> {
    const out = new Map<string, Copy[]>(), live = new Set<number>(), going: Afloat[] = [];
    for (const o of objs) {
      if (o.k !== 'canoe') continue; live.add(o.id); let a = this.at.get(o.id); if (!a || Math.hypot(a.x - o.x, a.z - o.z) > 12) this.at.set(o.id, (a = { x: o.x, y: 0, z: o.z, ry: o.ry, roll: 0, v: 0, gx: o.x, gz: o.z, gy: o.ry, vx: 0, vz: 0, vy: 0, lift: 0 }));
      const { x, z, ry } = a; if (o.id === own) Object.assign(a, { x: o.x, z: o.z, ry: o.ry }); else { if (a.gx !== o.x || a.gz !== o.z || a.gy !== o.ry) { a.gx = o.x; a.gz = o.z; a.gy = o.ry; a.vx = (o.x - x) / gap; a.vz = (o.z - z) / gap; a.vy = turnTo(ry, o.ry) / gap; } const k = Math.hypot(a.vx, a.vz) * dt >= Math.hypot(o.x - x, o.z - z); a.x = k ? o.x : x + a.vx * dt; a.z = k ? o.z : z + a.vz * dt; a.ry = Math.abs(a.vy) * dt >= Math.abs(turnTo(ry, o.ry)) ? o.ry : ry + a.vy * dt; }
      const d = Math.max(dt, 1e-3), v = Math.hypot(a.x - x, a.z - z) / d, spin = turnTo(ry, a.ry) / d; a.v += (v - a.v) * Math.min(1, dt * 5);
      const deep = land.depth(a.x, a.z, sea), wet = clamp(deep / SITS), rocks = wet * (0.02 + a.v * 0.004); a.roll += (-spin * a.v * 0.02 * wet - a.roll) * Math.min(1, dt * 4); a.lift += ((borne(o.id) ? BORNE : 0) - a.lift) * Math.min(1, dt * 6);
      a.y = land.at(a.x, a.z) + Math.max(0, deep - SITS) + (land.lakeAt(a.x, a.z) ? 0 : (Math.sin(a.x * 0.2 + t * 0.8) * 0.6 + Math.sin(a.z * 0.27 - t)) * 0.035 * wet) /* as the sea is drawn */ + a.lift; if (!near(o)) continue; if (a.v > 0.5 && deep > SITS && !a.lift) going.push(a);
      const roll = clamp(a.roll + Math.sin(t * 1.7 + o.id * 2) * rocks, -0.07, 0.07), pitch = Math.sin(t * 1.1 + o.id) * rocks * 0.5 - Math.min(0.02, a.v * 0.003), s = Math.sin(a.ry), c = Math.cos(a.ry), [gx, gz] = land.tilt(a.x, a.z) as [number, number], dry = a.lift > 0.1 ? 0 : 1 - wet, k = looks(o.k, o.of);
      if (!out.has(k)) out.set(k, []); out.get(k)!.push({ x: a.x, y: a.y, z: a.z, ry: a.ry, s: 1, lean: [c * roll - s * pitch + gx * dry, -s * roll - c * pitch + gz * dry] });
    }
    for (const id of this.at.keys()) if (!live.has(id)) this.at.delete(id);
    this.wakes.forEach(({ mesh, much }, i) => { const a = going[i]; mesh.visible = !!a; if (!a) return; much.value = clamp((a.v - 0.5) / 5) * 0.8; mesh.position.set(a.x, land.at(a.x, a.z) + land.depth(a.x, a.z, sea) + 0.035, a.z); mesh.rotation.y = a.ry; mesh.scale.set(lerp(0.7, 1, clamp(a.v / CANOE.two)), 1, 1); });
    return out;
  }
}
