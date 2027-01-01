// People, animals and the dog: one smooth body each, posed by code every frame.
import { TALL } from '../../sim/look.ts';
import { ITEMS, PONY, STOCK } from '../../sim/data.ts';
import { clamp, lerp, rng } from '../../sim/rng.ts';
import { Manners } from './dog.ts';
import { cadence, foot, glance, keys, leg, paw } from './gait.ts';
import { skinMat, type Rig } from './flesh.ts';
import { creature, GAPE, KINDS, loadBeasts, portrait, skinOf } from './beasts.ts';
import { PERCH, tack } from './tack.ts';
import type { Kit } from '../../sim/pony.ts';
import { G } from './shape.ts';
import { clothing, redress, shed, survivor, swing, type Outfit } from './hero.ts';
import { LOCK } from './sway.ts';
import { base, BREWS } from '../../sim/mix.ts';
import { REACH, tool } from './tools.ts';
import { cooker, COVERS, fittingsOn, frameOn, shapeOf } from './wares.ts';
import { rockGeo, Build, shade, THREE, vec, type V3 } from './shape.ts';

const X = vec(1, 0, 0), ease = (a: number, b: number, k: number) => a + (b - a) * k;
/** The plain material for things held or worn, which are ordinary meshes. */
const propMat = (() => { let m: THREE.MeshStandardNodeMaterial | null = null; return () => (m ??= skinMat(0.7, true)); })();
const lump = (b: Build) => { const m = new THREE.Mesh(b.geo(), propMat()); m.castShadow = true; return m; };

// ---- people --------------------------------------------------------------------------------------
/** One piece of clothing, a crab or the dog's head, for its picture. */
export const garment = (k: string): THREE.BufferGeometry => (k === 'dog' ? portrait('dog', /^(head|jaw|neck|ear|body|upF)/, [1, 1, 1], [0.71, 0.265, 0.045]) : k.startsWith('beast_') ? portrait(k.slice(6), /./) : k.startsWith('crab') ? portrait('crab', /./, k === 'crab_c' ? [1.5, 1.1, 0.7] : [1, 1, 1]) : clothing(k));

/** One scoop with bare hands. `body`: chest forward and turned. `palm`: the middle of the two palms (metres to the left, up, forward) and half the gap between them. */
const CLAW = { body: [[0, 0.62, 0], [0.18, 0.86, 0], [0.42, 0.74, 0], [0.6, 0.7, 0.1], [0.8, 0.74, 0.5], [1, 0.62, 0]], palm: [[0, 0, 0.24, 0.6, 0.13], [0.14, 0, 0.16, 0.74, 0.12], [0.2, 0, 0.05, 0.72, 0.12], [0.42, -0.05, 0.06, 0.48, 0.09], [0.52, -0.05, 0.17, 0.46, 0.06], [0.76, 0.32, 0.14, 0.62, 0.07], [0.84, 0.36, 0.13, 0.64, 0.14], [1, 0, 0.24, 0.6, 0.13]] };
/** One load with the shovel. `body`: chest forward and turned, how low, the right foot's way onto the blade and its height. `haft`: the upper hand (metres to the left, up, forward), the blade's dip and turn to the left and tilt, and where along the haft the lower hand is. `top` is where the upper hand holds it. */
const DIG = { top: -0.24, throws: 0.8, body: [[0, 0.3, -0.05, 0.05, 0, 0], [0.18, 0.12, -0.1, 0.02, 0, 0], [0.3, 0.42, 0, 0.08, 0, 0], [0.36, 0.42, 0, 0.07, 1, 0.24], [0.46, 0.5, 0.02, 0.12, 1, 0.13], [0.54, 0.5, 0.02, 0.16, 0, 0], [0.66, 0.44, -0.12, 0.14, 0, 0], [0.8, 0.16, 0.55, 0.04, 0, 0], [0.88, 0.14, 0.62, 0.04, 0, 0], [1, 0.3, -0.05, 0.05, 0, 0]],
  haft: [[0, -0.2, 0.98, 0.26, 0.72, 0, 0, 0.36], [0.18, -0.2, 1.12, 0.26, 0.86, 0, 0, 0.36], [0.325, -0.14, 1.04, 0.44, 1.02, 0, 0, 0.32], [0.45, -0.13, 0.96, 0.48, 1.08, 0, 0, 0.32], [0.56, -0.2, 0.82, 0.24, 0.62, 0, 0, 0.42], [0.68, -0.27, 0.84, 0.16, 0.2, 0.1, 0, 0.5], [0.8, -0.22, 0.94, 0.24, -0.02, 0.85, 0.35, 0.5], [0.87, -0.18, 0.96, 0.26, 0.02, 1.15, 1.1, 0.48], [1, -0.2, 0.98, 0.26, 0.72, 0, 0, 0.36]] };
/** The bowstring, one metre of it, and an arrow lying nock first along z. */
const CORD = new THREE.CylinderGeometry(0.0014, 0.0014, 1, 4).translate(0, 0.5, 0), CORDED = new THREE.MeshStandardMaterial({ color: '#cfc4a8', roughness: 0.9 }), NOCK = new THREE.CylinderGeometry(0.0045, 0.0045, 0.72, 6).rotateX(Math.PI / 2).translate(0, 0, 0.36), NOCKED = new THREE.MeshStandardMaterial({ color: '#8a745a', roughness: 0.8 });
const held = new Map<string, THREE.Object3D | null>();
/** What a person carries in the hand, as seen from outside. Held along -y from the palm, business end forward. */
export function inHand(k: string): THREE.Object3D | null {
  if (held.has(k)) return held.get(k)?.clone() ?? null; const b = new Build(2), any = tool(b, k);
  const m = any ? lump(b) : null; held.set(k, m); return m?.clone() ?? null;
}

/** Food and drink as it lies in the hand: the thing of the picture, at the size of a mouthful or a mug, upright. */
const DISH = { cup: 0.21, bite: 0.15, vessel: 0.34, /** half as wide as this, a pan */ ware: 0.36 }, isCup = (k: string) => { const e = ITEMS[k]?.eat; return !!e && (e.back === 'bottle' || !e.food || !!(e.warm && (e.water ?? 0) > 0)); }, dishes = new Map<string, THREE.Mesh>();
export function dish(k: string): THREE.Object3D { let m = dishes.get(k); if (!m) { const g = shapeOf(k).clone(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 2).fill(-1), 2)); g.computeBoundingBox(); const box = g.boundingBox!, size = box.getSize(vec(0, 0, 0)), mid = box.getCenter(vec(0, 0, 0)); g.translate(-mid.x, -mid.y, -mid.z); const s = (ITEMS[k]!.holds ? DISH.vessel : isCup(k) ? DISH.cup : DISH.bite) / Math.max(size.x, size.y, size.z); g.scale(s, s, s); m = new THREE.Mesh(g, propMat()); m.castShadow = true; dishes.set(k, m); } return m.clone(); }
/** A pan or a pot on the fire with the food in it, standing on its own bottom. */
export function cooking(ware: string, k: string): THREE.Mesh { const at = `${ware}+${k}`; let m = dishes.get(at); if (!m) { const g = cooker(ware, k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 2).fill(-1), 2)); g.scale(DISH.ware, DISH.ware, DISH.ware); m = new THREE.Mesh(g, propMat()); m.castShadow = true; dishes.set(at, m); } return m.clone(); }

/** A book lying open: its spine along z, the pages up, and the top of them away from the reader. */
const PAGE = { w: 0.15, h: 0.215, slope: 0.2 };
function openBook(k: string): THREE.Object3D { const was = held.get(k); if (was) return was.clone(); const b = new Build(k.length + 5), col = COVERS[k.replace(/\d$/, '')] ?? '#6a5640', { w, h, slope } = PAGE;
  for (const s of [-1, 1]) { const at = (x: number, y: number, z = 0): V3 => [s * (x * Math.cos(slope) - y * Math.sin(slope)), x * Math.sin(slope) + y * Math.cos(slope), z], r: V3 = [0, 0, s * slope];
    b.box(w + 0.012, 0.005, h + 0.014, col, { p: at(w / 2 + 0.002, 0), r, round: 0.002, vary: 0.1 }).box(w, 0.013, h, '#d3c6a4', { p: at(w / 2, 0.009), r, round: 0.003, vary: 0.05 });
    for (let i = 0; i < 9; i++) b.box(i % 5 === 4 ? w * 0.4 : w * 0.72, 0.0012, 0.0035, '#75664c', { p: at(w * (i % 5 === 4 ? 0.36 : 0.52), 0.0158, h * 0.36 - i * h * 0.088), r }); }
  const m = lump(b.box(0.016, 0.006, h + 0.014, col, { p: [0, -0.002, 0], round: 0.002 })); held.set(k, m); return m.clone(); }

/** Things with a body that move. */
export interface Actor { root: THREE.Group; update(t: number, dt: number, s: Frame): void }
/** How a body feels, 0 to 1 each. */
export interface Mood { cold: number; tired: number; hurt: number }
/** What an actor is doing this frame. */
export interface Frame { speed: number; pose: string; busy: string; /** depth of the water it stands in */ wade?: number; mood?: Mood; /** height of the ground, to plant feet on slopes */ floor?: (x: number, z: number) => number; /** sits down with its hands to a fire */ warm?: boolean; /** hands on a load it faces: dragging it alone, or bearing it with someone */ haul?: '' | 'drag' | 'bear'; /** going backwards */ back?: boolean; /** lying, and being dragged by the arms */ hauled?: boolean }
const CALM: Mood = { cold: 0, tired: 0, hurt: 0 }, ZERO: V3 = [0, 0, 0];

/** A stroke of the paddle, for the left side: strokes a second; where its grip and its blade are at each moment (metres from the boards under the one who sits); how the back leans and turns; how it lies at rest; how far down the shaft the lower hand is. It is in the water from 0.12 to 0.55. */
export const ROW = { rate: 0.72, hold: 0.6, shaft: [[0, 0.16, 0.74, 0.46, 0.78, 0.02, 1.2], [0.12, 0.18, 0.7, 0.54, 0.74, -0.42, 1.05], [0.35, 0.2, 0.66, 0.54, 0.74, -0.48, 0.45], [0.55, 0.18, 0.62, 0.46, 0.76, -0.34, 0.0], [0.7, 0.1, 0.66, 0.42, 1.0, 0.1, 0.2], [0.86, 0.1, 0.72, 0.42, 0.96, 0.12, 0.85], [1, 0.16, 0.74, 0.46, 0.78, 0.02, 1.2]], back: [[0, 0.24, -0.26], [0.12, 0.28, -0.24], [0.55, 0.06, 0.22], [0.75, 0.08, 0.1], [1, 0.24, -0.26]], rest: [[-0.42, 0.5, 0.3], [0.9, 0.46, 0.42]] as [V3, V3] };
/** A paddle, its grip at the origin and its blade towards +z. */
function paddle(b: Build) { b.limb([[0, 0, 0], [0.004, 0, 0.45], [0, 0, 0.98]], 0.0155, 0.017, '#a5835c', { sides: 9, seg: 10, vary: 0.05 }).limb([[-0.052, 0, 0], [0, 0, -0.012], [0.052, 0, 0]], 0.016, 0.016, '#8f6f4c', { sides: 8, seg: 8 }); const n = 16, g = new THREE.SphereGeometry(1, 18, n), P = g.attributes.position!; for (let i = 0; i < P.count; i++) { const v = P.getY(i), w = 0.082 * (1 - 0.18 * v); P.setXYZ(i, P.getX(i) * w, P.getZ(i) * (0.0125 + 0.006 * Math.max(0, -v)), 1.14 + v * 0.27); } g.computeVertexNormals(); b.add(g, '#9a7650', { vary: 0.04, shade: (_, y, z) => (z > 1.2 ? 0.78 : 1) * (1 - 6 * Math.abs(y)) }); }
/** The middle of the closed right hand, from the wrist; tools/hero/export.py prints it. */
const GRIP: V3 = [0.03, -0.1, -0.003];
/** The mouth, from the base of the skull. */
const MOUTH: V3 = [0, 0.022, 0.12];
/** The top of the neck, seen from the eye. */
const NECK: V3 = [0, -0.15, -0.04];
/** One stroke of the breaststroke, as shares of it: a long glide, the arms sweep out and in, the heels draw up, arms shoot forward and the legs kick.
 *  arm: raise, spread, elbow. leg: hip, spread, knee, toes. body: how flat it lies, chest, head, height of the hips, surge ahead in metres. `rate` is strokes a second. */
const SWIM = { rate: 0.68,
  arm: [[0, -2.95, 0.04, -0.06], [0.24, -2.9, 0.06, -0.06], [0.42, -2.4, 0.95, -0.35], [0.54, -1.75, 0.8, -1.25], [0.64, -1.35, 0.12, -2.05], [0.72, -1.85, 0.02, -1.75], [0.86, -2.8, 0.03, -0.35], [1, -2.95, 0.04, -0.06]],
  leg: [[0, 0.04, 0.03, 0.06, 0.95], [0.46, 0.02, 0.05, 0.12, 0.9], [0.68, -0.7, 0.3, 1.75, -0.1], [0.75, -0.66, 0.48, 1.65, -0.35], [0.86, -0.12, 0.5, 0.45, 0.1], [0.96, 0.05, 0.05, 0.03, 0.8], [1, 0.04, 0.03, 0.06, 0.95]],
  body: [[0, 1.44, 0, -0.72, -0.98, 0.07], [0.28, 1.4, -0.02, -0.85, -0.97, 0], [0.6, 1.14, -0.2, -0.72, -0.94, -0.07], [0.76, 1.24, -0.1, -0.85, -0.95, -0.06], [0.92, 1.42, 0.02, -0.72, -0.98, 0.05], [1, 1.44, 0, -0.72, -0.98, 0.07]] };

/** A felled trunk without its crown, along z, thick end forward. */
export function trunk(): Actor {
  const b = new Build(5), bark = '#40332a', L = 1.35; b.limb([[0, 0, L], [0.02, 0.015, 0.4], [-0.02, 0, -0.5], [0, 0.02, -L]], 0.185, 0.135, bark, { sides: 12, seg: 14 });
  for (const [z, r] of [[L, 0.178], [-L, 0.128]] as const) { const s = Math.sign(z); b.add(new THREE.CylinderGeometry(r, r, 0.02, 14), '#c9a673', { p: [0, z < 0 ? 0.02 : 0, z + s * 0.008], r: [Math.PI / 2, 0, 0] }); b.add(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.02, 12), '#b08a58', { p: [0, z < 0 ? 0.02 : 0, z + s * 0.012], r: [Math.PI / 2, 0, 0] }); }
  for (const [z, a, l] of [[0.6, 0.9, 0.16], [-0.1, 2.6, 0.13], [-0.75, -0.7, 0.2], [0.15, -1.9, 0.1]] as const) b.limb([[Math.sin(a) * 0.1, Math.cos(a) * 0.1, z], [Math.sin(a) * (0.16 + l), Math.cos(a) * (0.16 + l), z - 0.07]], 0.042, 0.03, bark, { sides: 7, seg: 1 });
  const root = new THREE.Group(); root.add(lump(b)); return { root, update() { /* wood lies still */ } };
}
/** The colour each player shows in when something hides them. */
const WASH = ['#f0b45e', '#7fc4cf', '#a8cf7a', '#d99bc4'];
export class Person implements Actor {
  root = new THREE.Group(); private r!: Rig; private key = ''; /** the look the body was made for */ private body = ''; private frame: THREE.Mesh | null = null; /** How high the hip joint and the ankle are at rest. */ private hip = 0.93; private ankle = 0.1; private item = ''; /** the plain thing it is a kind of */ private plain = ''; private inHand: THREE.Object3D | null = null; private phase = 0; private cur: Record<string, THREE.Euler> = {}; private lift = 0; swing = 0; /** The kick of a shot, 1 just after it. */ kick = 0; /** set to 1 when something hurts */ flinch = 0; light: THREE.Vector3 | null = null; private blend = 0; private go = 0; private stroke = 0; private surge = 0;
  dress(o: Outfit) { const key = `${o.tint}|${o.body}|${o.head}|${o.back}|${o.feet}|${o.legs}|${o.hands}|${o.under}|${o.look ? JSON.stringify(o.look) : ''}`; if (key === this.key) return; this.key = key; const body = `${o.tint}|${JSON.stringify(o.look)}`, same = body === this.body; this.body = body; if (same) redress(this.r, o); else { if (this.r) { this.root.remove(this.r.root); shed(this.r); } this.r = survivor(o); } this.frame?.removeFromParent(); this.frame = null; shade(this.r.root, WASH[o.tint] ?? WASH[0]!); if (o.back && base(o.back) !== 'frame') { const g = fittingsOn(o.back); if (g) { const f = (this.frame = lump(g)); f.scale.setScalar(0.37); f.rotation.y = Math.PI; f.position.set(0, -0.083, -0.206); f.renderOrder = 2; this.r.bones.chest!.add(f); } } if (o.back && base(o.back) === 'frame') { const f = (this.frame = lump(frameOn(o.back))); f.scale.setScalar(0.37); f.rotation.set(-0.06, Math.PI, 0); f.position.set(0, 0.09, base(o.body) === 'shirt' || !o.body ? -0.165 : -0.185); f.renderOrder = 2; this.r.bones.chest!.add(f); } if (same) return; this.root.add(this.r.root); this.r.root.scale.setScalar(1.06 * (o.look?.tall ?? TALL.m) / TALL.m); const y = (n: string): number => { let h = 0; for (let q: THREE.Object3D | null = this.r.bones[n]!; q && (q as THREE.Bone).isBone; q = q.parent) h += q.position.y; return h; }; this.hip = y('legL'); this.ankle = y('footL'); this.item = ''; this.inHand = null; }
  /** how much of the wind reaches the hair: none in a picture */ breeze = 1;
  /** Long hair hangs, swings after every step and flies in the wind. */
  private breathe(t: number, dt: number) {
    if (!this.r.root.userData.strung) return; const puff = 0.72 + 0.34 * Math.sin(t * 0.9 + this.seed) * Math.sin(t * 0.37) + 0.12 * Math.sin(t * 3.1 + this.seed), v = LOCK.wind * G.wind.value * puff * (1 - G.indoors.value) * this.breeze, turn = Math.sin(t * 1.3 + this.seed) * 0.25, [x, z] = LOCK.way as [number, number];
    this.root.updateWorldMatrix(true, true); swing(this.r, vec((x - z * turn) * v, 0, (z + x * turn) * v), dt, this.root.position.y + 0.02);
  }
  /** How high the hips are, standing. */
  get hips() { return this.hip * this.r.root.scale.y; }
  /** How high the base of the skull is above the ground, standing. */
  headAt() { this.root.updateWorldMatrix(true, true); return this.r.bones.head!.getWorldPosition(new THREE.Vector3()).y - this.root.position.y; }
  /** Where the head is in the world. */
  /** Where a hand is now. */
  fist(out: THREE.Vector3, left = false) { return this.r?.bones[left ? 'handL' : 'handR']!.getWorldPosition(out) ?? null; }
  eyes(out: THREE.Vector3) { return this.r ? this.r.bones.head!.getWorldPosition(out) : /* not dressed yet, in the first frame */ null; }
  /** Looks straight ahead. */
  still() { this.r.bones.head!.rotation.set(0, 0, 0); }
  /** Frees the body. */
  shed() { shed(this.r); }
  /** The two halves of the bowstring and the arrow on it, which follow the drawing hand. */
  private get bow() { return ITEMS[this.item]?.tool?.kind === 'bow'; }
  private string: THREE.Mesh[] = []; /** a bow with no arrow left to lay on it */ dry = false; private nock: THREE.Mesh | null = null;
  private bend(pull: number) { const z = -0.06 - pull; this.string.forEach((m, i) => { const s = i ? -1 : 1, to = vec(0, -s * 0.6, z + 0.06), l = to.length(); m.position.set(0, s * 0.6, -0.06); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(vec(0, 1, 0), to.divideScalar(l)); }); if (this.nock) { this.nock.visible = this.draw > 0 && !this.dry; this.nock.position.z = z; } }
  /** Puts the body behind the sights of an eye that looks along `yaw` and `pitch`: the neck under the eye, the weapon `off` from it, both arms bent to hold it, the left hand at `left` along it. The head goes, for the eye is in it. */
  behind(at: THREE.Vector3, yaw: number, pitch: number, off: V3, left: V3, k: number) {
    const near = k > 0.55, { root } = this, b = this.r.bones; b.head!.scale.setScalar(near ? 0.001 : 1); if (this.bare !== near) { this.bare = near; this.r.root.traverse((o) => { o.castShadow = !near; }); if (!near) this.inHand?.position.set(...GRIP); } if (!near || !this.inHand) return;
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(-pitch, yaw, 0, 'YXZ')), spot = (v: V3) => vec(...v).applyQuaternion(turn).add(at); root.quaternion.copy(turn); root.updateWorldMatrix(true, true); root.position.add(spot(NECK).sub(b.head!.getWorldPosition(vec(0, 0, 0)))); root.updateWorldMatrix(true, true);
    this.bendTo('R', spot(off), 1); this.bendTo('L', spot([off[0] + left[0], off[1] + left[1], off[2] + left[2]]), 1); const hand = b.handR!; hand.updateWorldMatrix(true, false); const m = new THREE.Matrix4().compose(spot(off), turn, vec(1, 1, 1)).premultiply(hand.matrixWorld.clone().invert()); m.decompose(this.inHand.position, this.inHand.quaternion, this.inHand.scale);
  }
  private bare = false;
  /** What is in the hand. */
  get held() { return this.item; }
  /** Takes `k` into the hand. A light among the belongings (`own`) that has to make room for a tool stands beside the feet and goes on burning. */
  hold(k: string, own = k) { const by = own !== k && ITEMS[own]?.tool?.kind === 'light' ? own : ''; if (by !== this.by) { this.by = by; this.aside?.removeFromParent(); this.aside = by ? inHand(by) : null; if (this.aside) this.root.add(this.aside); } if (k === this.item) return; this.item = k; this.plain = base(k); if (this.inHand) this.inHand.removeFromParent(); this.inHand = ITEMS[k]?.eat ? dish(k) : ITEMS[k]?.book ? openBook(k) : inHand(k); if (this.inHand) { this.inHand.traverse((o) => { o.renderOrder = 2; }); this.inHand.position.set(...GRIP); this.r.bones.handR!.add(this.inHand); } this.string = []; this.nock = null; if (ITEMS[k]?.tool?.kind === 'bow' && this.inHand) { this.string = [0, 1].map(() => new THREE.Mesh(CORD, CORDED)); const n = (this.nock = new THREE.Mesh(NOCK, NOCKED)); n.position.x = -0.022; this.inHand.add(...this.string, n); this.bend(0); } }
  private by = ''; private aside: THREE.Object3D | null = null;
  /** The light that is carried, in the hand or set down. */
  get glow() { return this.by || this.item; }
  /** Where the flame of a torch or lantern is, or null. */
  lamp(out: THREE.Vector3): boolean { const m = this.aside ?? this.inHand, k = this.aside ? base(this.by) : this.plain; if (!m?.visible || (k !== 'torch' && k !== 'lantern' && k !== 'crystal_lamp')) return false; m.updateWorldMatrix(true, false); out.set(0, k === 'torch' ? 0 : -0.22, k === 'torch' ? REACH.flame : 0).applyMatrix4(m.matrixWorld); return true; }
  /** Where the tip of a rod is, or false without one. */
  rodTip(out: THREE.Vector3): boolean { const m = this.inHand; if (!m || this.plain !== 'rod') return false; m.updateWorldMatrix(true, false); out.set(0, 0, 1.1).applyMatrix4(m.matrixWorld); return true; }
  /** Which way the rod is leant in a struggle, and how hard it is drawn, 0 to 1. */ sway = 0; strain = 0.4;
  private yaw = 0; private spin = 0; private acc = 0; private was = 0; private doing = ''; private since = 0; private grip = 0; private seed = Math.random() * 9;
  /** Counts footfalls, for the sound of steps. */
  steps = 0; /** which foot came down last (1 left, -1 right) and how far ahead of the body, for its print */ side = 1; ahead = 0.3;
  /** Set to 1 to start a roll or a wave; each runs down by itself. */
  rolling = 0; waving = 0; /** a shout, hands to the mouth */ calling = 0; /** how far a held blow or the bow is drawn, above 0 while held */ draw = 0;
  /** Poses the body for this frame. The angles of every action are here; the arithmetic is in gait.ts. */
  update(t: number, dt: number, { speed, pose, busy, wade = 0, mood = CALM, floor, warm = false, haul = '', back: rear = false, hauled = false }: Frame) {
    const b = this.r.bones, P: Record<string, V3> = {}, set = (n: string, x: number, y = 0, z = 0) => { P[n] = [x, y, z]; }, SIDES = [['L', 1], ['R', -1]] as const, add = (n: string, x: number, y = 0, z = 0) => { const q = (P[n] ??= [0, 0, 0]); q[0] += x; q[1] += y; q[2] += z; };
    if (busy !== this.doing) { this.doing = busy; this.since = t; } const e = t - this.since, ry = this.root.rotation.y, d = Math.max(dt, 1e-3), turned = ((ry - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; this.yaw = ry; this.spin = ease(this.spin, clamp(turned / d, -9, 9), Math.min(1, dt * 8)); this.acc = ease(this.acc, clamp((speed - this.was) / d, -16, 16), Math.min(1, dt * 7)); this.was = speed;
    const { cold, tired, hurt } = mood, run = clamp((speed - 3.7) / 1.6), move = clamp(speed / 0.9), low = pose === 'sneak', still = 1 - move, br = Math.sin(t * lerp(1.6, 2.6, tired)); let lift = 0, tilt = 0, quick = 13 + run * 45 /* smoothing flattens a runner's fast arms */, feet = true, grip = 0, at = 0, bite = -1, sip = false, aim: number | null = null, dug = -1, claw = -1; // aim: how far below level a held shaft points, whatever the arm does

    // Feet first: each is planted while it is down and the hips ride above them.
    const duty = lerp(0.62, 0.37, clamp((speed - 1) / 4.4)), front = lerp(0.3, 0.36, run) * (1 - tired * 0.12), back = lerp(0.42, 0.56, run) * (1 - tired * 0.1), old = this.phase; this.phase += dt * cadence(speed, duty, (front + back) * 1.06) * 0.84 * (rear ? -1 : 1); const f = this.phase; if (Math.floor(f * 2) !== Math.floor(old * 2) && move > 0.3) { this.steps++; this.side = Math.floor(f * 2) % 2 ? -1 : 1; this.ahead = front; }
    const fore = Math.cos(f * Math.PI * 2), side = Math.sin(f * Math.PI * 2), bob = Math.cos((f - duty / 2) * Math.PI * 4), lean = lerp(0.05, 0.24, run) * move + clamp(this.acc * 0.016, -0.16, 0.14) + tired * 0.07, bank = -clamp(this.spin * speed * 0.011, -0.2, 0.2), shift = Math.sin(t * 0.42 + this.seed) * 0.05 * still;
    lift = lerp(-0.006, lerp(-0.004 + bob * 0.013, -0.055 - bob * 0.05, run), move) - (low ? 0.24 : 0) - tired * 0.012; const hx = lean + (low ? 0.36 : 0), hy = -fore * lerp(0.1, 0.15, run) * move, hz = bank + side * 0.045 * move + shift;
    const stand: Record<string, [z: number, y: number, pitch: number]> = {}; for (const [n, q] of SIDES) { const w = foot(f + (q > 0 ? 0 : 0.5), duty), limp = q > 0 ? 1 - hurt * 0.4 : 1, z = (w.along > 0 ? w.along * front : w.along * back) * limp; stand[n] = [z * move + (still * (q > 0 ? 0.022 : -0.028)) + (low ? 0.05 : 0), 0.1 + (w.up * lerp(0.1, 0.4, run) + w.heel * lerp(0.075, 0.14, run)) * move, (w.heel * lerp(0.6, 0.95, run) - Math.max(0, w.along - 0.55) * 0.75) * move]; if (hurt && q > 0 && w.down) lift -= 0.045 * hurt * move; }
    set('hips', hx, hy, hz); set('chest', 0.02 + lerp(0.02, 0.07, run) * move + br * 0.014 + tired * 0.15, -hy * 2.3 - this.spin * 0.012, -hz * 1.25); set('head', -hx * 0.75 - 0.03 + tired * 0.17 * still, hy * 1.1 + clamp(this.spin * 0.1, -0.5, 0.5) + glance(t, this.seed) * 0.6 * still, -bank * 0.5);
    for (const [n, q] of SIDES) { const sw = Math.cos((f - 0.03) * Math.PI * 2) * q; /* Running, the elbow stays bent, drives back past the ribs and brings the fist up before the chest. */ set(`arm${n}`, (sw * lerp(0.4, 0.72, run) + run * 0.12) * move * (1 - tired * 0.35) - hx * 0.5 + br * 0.012, 0, q * (0.08 + run * 0.08 + clamp(wade - 0.3) * 0.75)); set(`fore${n}`, -lerp(0.2, 0.34, move) - run * 1.3 - Math.max(0, -sw) * lerp(0.35, 0.3, run) * move, 0, -q * run * 0.22); }
    if (low) { set('chest', 0.34); set('head', -0.6, glance(t, this.seed) * 0.7); for (const [n, q] of SIDES) { set(`arm${n}`, -0.55 + fore * q * 0.2 * move, 0, q * 0.16); set(`fore${n}`, -0.85); } }
    // Cold hunches the shoulders, hugs the arms and shakes them.
    if (cold > 0.05) { const j = Math.sin(t * 41) * 0.016 * cold * (0.6 + 0.4 * Math.sin(t * 2.3)); add('chest', 0.12 * cold, 0, j); add('head', 0.05 * cold, 0, -j * 1.6); const h = clamp((cold - 0.35) * 2) * lerp(1, 0.45, move); for (const [n, q] of SIDES) { const A = P[`arm${n}`]!, F = P[`fore${n}`]!; A[0] = lerp(A[0], -0.72 + j * 2, h); A[2] = lerp(A[2], -q * 0.42, h); F[0] = lerp(F[0], -1.95, h); } }
    if (this.plain === 'torch' || this.plain === 'lantern' || this.plain === 'crystal_lamp') { set('armR', -0.95 + bob * 0.03 * move, 0, -0.12); set('foreR', -0.75); if (this.plain !== 'torch') set('handR', 1.7 + side * 0.12 * move); } else if (this.plain === 'rifle') { set('armR', -0.12 + fore * -0.05 * move, 0, 0.12); set('foreR', -1.25); set('chest', 0, 0.12); aim = 0.32; grip = 1; at = 0.36; } else if (this.item.includes('spear') || this.plain === 'rod') { set('armR', -0.32 + fore * -0.13 * move, 0, -0.1); set('foreR', -0.95); set('handR', 0.1); }

    const plant = (l: number, r: number, drop: number) => { stand.L = [l, 0.1, 0]; stand.R = [r, 0.1 + Math.max(0, -r - 0.25) * 0.3, Math.max(0, -r - 0.2) * 1.2]; lift = -drop; }, kneel = () => { feet = false; lift = -0.42; set('legL', -1.5); set('shinL', 1.55); set('footL', 0); set('legR', -0.35); set('shinR', 1.75); set('footR', 0.6); };
    const beat = (e % 0.97) / 0.97, hands = (ra: number, rf: number, la: number, lf: number, out = 0.1) => { set('armR', ra, 0, out); set('foreR', rf); set('armL', la, 0, -out); set('foreL', lf); };
    // Every blow lands at 0.62 of its beat, where the sound is.
    if (busy === 'chop') { const [cx, cy, ax, az, fx, h, dip] = keys(beat, [[0, 0.2, 0.42, -1.05, 0.3, -0.4, 0.25, 0.09], [0.36, -0.06, -0.72, -1.75, -0.42, -1.45, -0.45, 0.04], [0.48, -0.08, -0.8, -1.85, -0.46, -1.5, -0.5, 0.05], [0.62, 0.24, 0.52, -1.12, 0.36, -0.22, 0.34, 0.12], [0.76, 0.22, 0.48, -1.1, 0.33, -0.3, 0.3, 0.1], [1, 0.2, 0.42, -1.05, 0.3, -0.4, 0.25, 0.09]]) as [number, number, number, number, number, number, number]; plant(0.24, -0.3, dip); set('hips', 0.1, cy * 0.4); set('chest', cx, cy * 0.75); set('head', 0.02, -cy * 0.8); set('armR', ax, 0, az); set('foreR', fx); set('handR', h); quick = 30; grip = 1; at = -0.13; }
    else if (busy === 'mine') { const [cx, ax, fx, h, dip] = keys(beat, [[0, 0.5, -0.85, -0.35, 0.35, 0.16], [0.38, -0.2, -2.75, -1.05, -0.5, 0.01], [0.48, -0.24, -2.85, -1.1, -0.6, 0], [0.62, 0.58, -0.95, -0.15, 0.45, 0.2], [0.76, 0.54, -0.9, -0.25, 0.4, 0.18], [1, 0.5, -0.85, -0.35, 0.35, 0.16]]) as [number, number, number, number, number]; plant(0.26, -0.28, dip); set('hips', 0.14); set('chest', cx, 0.06); set('head', -cx * 0.4); set('armR', ax, 0, 0.12); set('foreR', fx); set('handR', h); quick = 30; grip = 1; at = -0.13; }
    else if (busy === 'pick') { const [cx, a, g] = keys(beat, [[0, 0.62, -1.15, -0.5], [0.4, 0.86, -1.25, -0.15], [0.55, 0.88, -1.28, -0.12], [0.7, 0.5, -1.0, -1.15], [1, 0.62, -1.15, -0.5]]) as [number, number, number]; kneel(); set('hips', 0.18); set('chest', cx, Math.sin(e * 3.2) * 0.08); set('head', 0.05); hands(a, g, a + 0.12, g - 0.12); quick = 18; }
    else if (busy === 'light') { const s = Math.sin(t * 15) * 0.13; kneel(); set('hips', 0.2); set('chest', 0.62, s * 0.2); set('head', 0.12); hands(-1.05 + s, -0.62 - s, -1.05 - s, -0.62 + s, 0.22); quick = 40; }
    else if (busy === 'cook') { kneel(); set('hips', 0.14); set('chest', 0.38); set('head', 0.12, Math.sin(t * 0.7) * 0.1); hands(-1.1 + Math.sin(t * 3) * 0.12, -0.5 - Math.cos(t * 3) * 0.14, -0.7, -1.1, 0.12); P.armR![2] += Math.cos(t * 3) * 0.14; }
    else if (busy === 'skin' || busy === 'pet' || busy === 'help') { const w = busy === 'skin' ? 5.5 : 2.6, s = Math.sin(t * w); kneel(); set('hips', 0.2); set('chest', busy === 'pet' ? 0.4 : 0.66, -0.12); set('head', 0.08, 0.1, busy === 'pet' ? 0.14 : 0); hands(-1.1 + s * 0.2, -0.45 - s * 0.32, busy === 'pet' ? -0.65 : -1.15, busy === 'pet' ? -0.9 : -0.55, 0.14); quick = 18; }
    else if (busy === 'treat') { const s = t * 6; kneel(); set('hips', 0.16); set('chest', 0.42); set('head', 0.28); hands(-0.95 + Math.sin(s) * 0.13, -1.15 + Math.cos(s) * 0.2, -0.85, -1.35, 0.3); quick = 20; }
    else if (busy === 'build' || busy === 'break') { const [a, g, cx] = keys(beat, [[0, -1.0, -0.6, 0.45], [0.42, -1.75, -1.55, 0.3], [0.62, -0.95, -0.4, 0.52], [1, -1.0, -0.6, 0.45]]) as [number, number, number]; kneel(); set('hips', 0.16); set('chest', cx); set('head', 0.12); hands(a, g, -0.95, -0.65, 0.12); quick = 28; }
    else if (busy === 'make') { const s = Math.sin(t * 7), c = Math.cos(t * 4.3); kneel(); set('hips', 0.12); set('chest', 0.42 + c * 0.02); set('head', 0.24, c * 0.06); hands(-0.8 + s * 0.09, -1.15 - s * 0.14, -0.78 - c * 0.07, -1.2 + s * 0.1, 0.26); quick = 20; }
    else if (busy === 'dig' && this.plain === 'shovel') { // Two beats a load: driven in at 0.325, thrown aside at 0.825, where the sounds are.
      dug = (e % 1.94) / 1.94; const [cx, cy, dip, step, up] = keys(dug, DIG.body) as [number, number, number, number, number]; plant(0.24, -0.24, dip); if (step > 0.02) stand.R = [lerp(-0.24, 0.66, step), 0.1 + up, 0.12 * step]; set('hips', 0.16, cy * 0.3); set('chest', cx, cy * 0.7); set('head', 0.1 - cx * 0.25, cy * 0.15); quick = 22; }
    else if (busy === 'dig') { // By hand: both reach out, claw the earth back to the knee, and push it aside.
      claw = (e % 1.94) / 1.94; const [cx, cy] = keys(claw, CLAW.body) as [number, number]; kneel(); set('hips', 0.34); set('chest', cx, cy); set('head', -0.05, -cy * 0.4); hands(-1.2, -0.4, -1.2, -0.4, 0.02); quick = 20; }
    else if (busy === 'sow') { const s = Math.sin(t * 4.4); plant(0.18, -0.2, 0.14); set('hips', 0.3); set('chest', 0.5); set('head', -0.05); hands(-0.9 + s * 0.22, -0.55 - s * 0.3, -0.55, -1.35, 0.12); quick = 16; }
    else if (busy === 'pour') { const s = Math.sin(t * 2.4) * 0.12; plant(0.16, -0.16, 0.06); set('hips', 0.16); set('chest', 0.34, s); set('head', 0.12); set('armR', -1.15 + s, 0, 0.1); set('foreR', -0.35); set('handR', 0.95); set('armL', -0.5); set('foreL', -0.9); }
    else if (busy === 'reload') { const [dip, l] = keys(clamp(e / 2.6), [[0, 0.1, 0.36], [0.16, 0.95, 0.3], [0.4, 0.95, 0.06], [0.58, 0.95, 0.1], [0.8, 0.5, 0.3], [1, 0.1, 0.36]]) as [number, number]; set('chest', 0.16, 0.12); set('head', 0.34, -0.06); set('armR', -0.25, 0, 0.14); set('foreR', -1.25); aim = dip * 0.75; grip = 1; at = l; quick = 16; }
    else if (busy === 'read') { const line = Math.sin(t * 0.9); plant(0.05, -0.05, 0.01); set('chest', 0.12); set('head', 0.42, line * 0.07); hands(-0.72, -1.45, -0.72, -1.45, -0.16); if (pose === 'sit') { /* on the ground, the knees drawn up a little and the book over the lap */ feet = false; lift = -0.76; set('hips', -0.08); set('chest', 0.2 + br * 0.015); set('head', 0.34, line * 0.07); for (const [n, q] of SIDES) { set(`leg${n}`, -1.78 - q * 0.12, 0, q * 0.16); set(`shin${n}`, 1.35 + q * 0.2); set(`foot${n}`, 0.1); } quick = 6; } }
    else if (busy === 'shave') { const s = Math.sin(t * 3.4); plant(0.05, -0.05, 0.01); set('chest', 0.03); set('head', -0.16, 0.22 + s * 0.05); hands(-1.02 + s * 0.05, -2.02 - s * 0.09, -0.25, -0.5, 0.2); quick = 14; }
    else if (busy === 'fill') { kneel(); set('hips', 0.3); set('chest', 0.72); set('head', -0.1); hands(-1.05 + Math.sin(t * 2) * 0.03, -0.12, -0.6, -1.0, 0.05); }
    else if (busy === 'eat' || busy === 'drink') { sip = isCup(this.item); const [k] = keys(e, sip ? [[0, 0], [0.5, 1], [1.35, 1], [1.8, 0]] : [[0, 0], [0.4, 1], [0.6, 1], [0.95, 0.15], [1.3, 1], [1.5, 1], [1.8, 0.1]]) as [number]; bite = k; quick = 12; set('chest', sip ? -0.05 * k : 0.05 * k + 0.02); set('head', sip ? -0.3 * k : 0.13 * k + (1 - k) * (0.05 + Math.sin(t * 15) * 0.022)); if (pose === 'sit') { feet = false; lift = -0.76; set('hips', -0.1); set('chest', 0.34); for (const [n, q] of SIDES) { set(`leg${n}`, -2.3 + q * 0.05, 0, q * 0.14); set(`shin${n}`, 2.2); set(`foot${n}`, 0.2); } set('armL', -1.1, 0, -0.1); set('foreL', -0.5); quick = 9; } }
    else if (busy === 'reeling') { const q = this.strain, hum = Math.sin(t * 19) * 0.02 * q, crank = t * 9; plant(0.24, -0.2, 0.07); set('chest', -0.12 - q * 0.2 + hum, this.sway * 0.3, -this.sway * 0.12); set('head', 0.2 + q * 0.1, -this.sway * 0.2); set('armR', -1.05 - q * 0.2 + hum, -this.sway * 0.35, 0.05); set('foreR', -0.75 - q * 0.25); set('armL', -0.85 + Math.sin(crank) * 0.06, 0.25, -0.2); set('foreL', -1.15 + Math.cos(crank) * 0.12); aim = -0.55 - q * 0.45; grip = 1; at = -0.24; }
    else if (busy === 'fish') { const tug = Math.max(0, Math.sin(t * 0.9)) ** 8; plant(0.16, -0.12, 0.03); set('chest', 0.1 - tug * 0.16, 0.08); set('head', 0.16); set('armR', -0.95 - tug * 0.2, 0, 0.12); set('foreR', -0.6 - tug * 0.35 + Math.sin(t * 1.3) * 0.03); aim = -0.5 - tug * 0.35; grip = 1; at = -0.24; }
    else if (busy === 'wind') { /* round and round with a crank */ const s = e * 4.2, up = Math.cos(s), out = Math.sin(s); plant(0.28, -0.26, 0.1 - up * 0.05); set('hips', 0.14); set('chest', 0.42 - up * 0.2, 0.05); set('head', -0.1); hands(-1.1 - up * 0.36, -0.62 - out * 0.4, -1.05 - up * 0.36, -0.66 - out * 0.4, 0.04); quick = 26; }
    else if (busy === 'turn') { /* leans on it and pushes it round by turns of the hands */ const [k] = keys((e % 1.3) / 1.3, [[0, 0], [0.55, 1], [0.7, 1], [1, 0]]) as [number]; plant(0.34, -0.36, 0.1 + k * 0.05); set('hips', 0.16); set('chest', 0.22 + k * 0.24, 0.24 - k * 0.42); set('head', -0.14); hands(-1.5 + k * 0.22, -0.75 + k * 0.55, -1.2 - k * 0.25, -0.25 - k * 0.6, 0.06); quick = 18; }
    else if (busy === 'ride') { /* one hand on the rope */ plant(0.05, -0.05, 0.02); set('chest', 0.02, 0.05); set('head', -0.12, Math.sin(t * 0.8) * 0.2); set('armL', -2.35 + bob * 0.02, 0, 0.1); set('foreL', -0.7); }
    else if (busy === 'tend') { const s = t * 6; plant(0.12, -0.12, 0.05); set('hips', 0.1); set('chest', 0.26, Math.sin(t * 1.7) * 0.05); set('head', 0.24); hands(-1.05 + Math.sin(s) * 0.12, -0.75 + Math.cos(s) * 0.18, -0.95, -0.85, 0.12); quick = 20; }
    else if (busy === 'feed') { const k = Math.min(1, e * 2.4), s = Math.sin(t * 3.4) * 0.05; plant(0.2, -0.16, 0.03); set('hips', 0.06); set('chest', 0.12, 0.22 * k); set('head', 0.06, -0.16); set('armR', lerp(-0.5, -1.62, k) + s, 0, 0.12); set('foreR', lerp(-1.2, -0.42, k) - s); set('armL', -0.95, 0, -0.05); set('foreL', -0.8); }
    else if (busy === 'pull') { const [l, cx, a, g] = keys(clamp(e / 2.4), [[0, 0.2, 0.35, -0.9, -0.3], [0.28, 0.42, 0.95, -1.2, -0.06], [0.45, 0.42, 0.95, -1.25, -0.04], [0.85, 0.2, -0.3, -1.2, -1.15], [1, 0.05, -0.05, -0.8, -0.9]]) as [number, number, number, number]; plant(0.3, -0.26, l); set('hips', cx * 0.4); set('chest', cx); set('head', -cx * 0.5); hands(a, g, a, g, 0.02); quick = 22; }
    else if (haul) { const drag = haul === 'drag', w = Math.sin(f * Math.PI * 4) * 0.03 * move; lift -= drag ? 0.13 : 0.05; set('hips', drag ? 0.3 : 0.1, hy * 0.5, hz * 0.6); set('chest', drag ? 0.36 : 0.06, -hy * 0.6); set('head', drag ? -0.42 : -0.1, -hy * 0.4 + (rear && move > 0.4 ? Math.max(0, Math.sin(t * 0.9)) ** 6 * 1.1 : 0)); if (drag) hands(-0.72 + w, -0.12, -0.72 - w, -0.12, 0.02); else hands(-0.42 + w, -1.0, -0.42 + w, -1.0, 0.06); quick = 14; }
    else if (pose === 'sit' && !warm) { feet = false; lift = -0.76; set('hips', -0.1); set('chest', 0.5 + br * 0.02); set('head', -0.12, glance(t, this.seed) * 0.3); for (const [n, q] of SIDES) { set(`leg${n}`, -2.35, 0, q * 0.05); set(`shin${n}`, 2.25); set(`foot${n}`, 0.15); set(`arm${n}`, -1.12, 0, -q * 0.2); set(`fore${n}`, -0.62, 0, -q * 0.5); } quick = 4; }
    else if (warm) { feet = false; lift = -0.76; set('hips', -0.12); set('chest', 0.42 + br * 0.02); set('head', -0.16, glance(t, this.seed) * 0.25); for (const [n, q] of SIDES) { set(`leg${n}`, -2.3 + q * 0.05, 0, q * 0.14); set(`shin${n}`, 2.2); set(`foot${n}`, 0.2); set(`arm${n}`, -1.35 + Math.sin(t * 1.1 + q) * 0.03, 0, -q * 0.1); set(`fore${n}`, -0.35 + Math.sin(t * 2.2 + q) * 0.05); } quick = 4; }

    // Held back: the bow drawn to the cheek, a spear by the ear, anything else over the shoulder.
    if (this.kick > 0) this.kick = Math.max(0, this.kick - dt * 3.2); const kick = Math.sin(Math.min(1, this.kick * 1.4) * Math.PI / 2) * this.kick;
    if (this.plain === 'rifle' && (this.draw > 0 || this.kick > 0)) { const br2 = Math.sin(t * 1.7) * 0.008; plant(0.17, -0.2, 0.05); quick = 26; set('chest', 0.06 - kick * 0.16, 0.18); set('head', 0.16, -0.12, 0.12); set('armR', -1.05 + br2 + kick * 0.14, 0, 0.3); set('foreR', -1.62 - kick * 0.12); aim = -kick * 0.22; grip = 1; at = 0.38; }
    else if (this.plain === 'pistol' && (this.draw > 0 || this.kick > 0)) { plant(0.16, -0.16, 0.03); quick = 26; set('chest', 0.04 - kick * 0.05, 0.12); set('head', 0.06, -0.1); set('armR', -1.5 + Math.sin(t * 1.7) * 0.008 - kick * 0.2, 0, 0.3); set('foreR', -0.12 - kick * 0.25); aim = -kick * 0.3; grip = 1; at = -0.03; }
    else if (this.draw > 0 && !this.swing) { const q = clamp(this.draw * 1.15), j = q > 0.98 ? Math.sin(t * 34) * 0.008 : 0; quick = 24; if (this.bow) { plant(0.2, -0.22, 0.03); set('chest', 0, 0.5); set('head', 0, -0.45); set('armR', -1.52 + j, 0, 0.35); set('foreR', -0.05); aim = 0; grip = 1; at = -0.08 - q * 0.4; } else if (this.item.includes('spear')) { plant(0.12, -0.36, 0.06 + q * 0.05); set('chest', 0.05, lerp(-0.2, -0.7, q)); set('head', -0.05, lerp(0.2, 0.65, q)); set('armR', lerp(-0.3, 0.4, q) + j, 0, 0.1); set('foreR', lerp(-1.2, -1.8, q)); aim = 0.1; grip = 1; at = 0.34; } else { plant(0.14, -0.34, 0.05 + q * 0.05); set('chest', lerp(0, -0.16, q), lerp(-0.2, -0.65, q)); set('head', 0.05, lerp(0.2, 0.6, q)); set('armR', lerp(-1.4, -2.75, q) + j, 0, -0.3); set('foreR', lerp(-0.9, -1.35, q)); set('armL', -0.6, 0, 0.2); set('foreL', -0.9); } }
    if (this.calling > 0) { this.calling = Math.max(0, this.calling - dt * 0.8); const c = Math.sin(clamp((1 - this.calling) * 1.15) * Math.PI) ** 0.4; set('chest', -0.12 * c); set('head', -0.22 * c); for (const [n, q] of SIDES) { set(`arm${n}`, -1.25 * c, 0, -q * 0.12 * c); set(`fore${n}`, -2.0 * c, 0, -q * 0.1 * c); } quick = 18; }
    if (this.waving > 0) { this.waving = Math.max(0, this.waving - dt * 0.45); set('armL', -2.75, 0, 0.32); set('foreL', -0.35, 0, Math.sin(t * 11) * 0.45); set('head', -0.1); quick = 16; }
    if (this.swing > 0) { this.swing = Math.max(0, this.swing - dt * 2.1); const p = 1 - this.swing; quick = 42;
      if (this.item.includes('spear')) { const [cy, a, g, l] = keys(p, [[0, -0.2, -0.3, -1.3, 0.1], [0.22, -0.65, 0.35, -1.75, 0.05], /* it meets the body straight ahead, and the trunk turns on after that */ [0.42, 0.08, -1.0, -0.1, 0.44], [0.62, 0.3, -1.0, -0.2, 0.4], [1, 0, -0.4, -1, 0.1]]) as [number, number, number, number]; plant(l, -0.38, 0.05 + l * 0.25); set('hips', 0.12 + l * 0.2, cy * 0.3); set('chest', 0.1, cy); set('head', -0.1, -cy); set('armR', a, 0, 0.1); set('foreR', g); aim = 0.12; grip = 1; at = 0.34; }
      else if (this.bow) { const pull = keys(p, [[0, 0], [0.5, 1], [0.62, 1], [0.7, 0], [1, 0]])[0]!; plant(0.2, -0.2, 0.03); set('chest', 0, 0.5); set('head', 0, -0.45); set('armR', -1.52, 0, 0.35); set('foreR', -0.05); aim = 0; grip = 1; at = -0.06 - pull * 0.42; }
      else { const [cx, cy, a, az, g, l] = keys(p, [[0, 0, -0.2, -1.4, -0.1, -1, 0.1], [0.24, -0.12, -0.6, -2.65, -0.3, -1.25, 0.08], [0.45, 0.5, 0.1, -0.85, 0.05, -0.1, 0.38], [0.64, 0.46, 0.5, -0.5, 0.35, -0.2, 0.32], [1, 0.1, 0, -0.4, 0, -0.5, 0.1]]) as [number, number, number, number, number, number]; plant(l, -0.32, 0.04 + l * 0.2); set('hips', 0.08 + l * 0.2, cy * 0.35); set('chest', cx, cy); set('head', -cx * 0.5, -cy * 0.8); set('armR', a, 0, az); set('foreR', g); set('armL', 0.3, 0, 0.35); set('foreL', -0.9); } }
    // Out of depth: a breaststroke on the move, as one swims with a pack on; upright and sculling when still.
    const afloat = wade > 1.25 && pose !== 'down', go = this.go = ease(this.go, afloat ? clamp(speed / 0.7) : 0, Math.min(1, dt * 4)); let surge = 0; if (this.aside) { /* it is lifted along by whoever walks while at work */ const lift = speed > 0.15 ? 0.55 : 0; if (base(this.by) === 'torch') { this.aside.rotation.x = -Math.PI / 2; this.aside.position.set(-0.55, 0.3 + lift, 0.2); } else this.aside.position.set(-0.5, 0.29 + lift, 0.25); } if (this.inHand) this.inHand.visible = !afloat && !haul && busy !== 'pull' && (busy === 'read' || !ITEMS[this.item]?.book);
    if (afloat) {
      feet = false; grip = 0; aim = null; quick = 22; this.stroke += dt * lerp(0.4, SWIM.rate, clamp(speed / 1.5)); const u = this.stroke % 1, [ax, az, fx] = keys(u, SWIM.arm) as [number, number, number], [lx, lz, sx, tx] = keys(u, SWIM.leg) as [number, number, number, number], [tl, cx, hd, up, on] = keys(u, SWIM.body) as [number, number, number, number, number], s = t * 2.7;
      tilt = lerp(0.12, tl, go); lift = lerp(-1.2 + Math.sin(s) * 0.025, up, go); surge = on * go; set('hips', 0); set('chest', lerp(0.05, cx, go)); set('head', lerp(-0.08, hd, go), glance(t, this.seed) * 0.5 * (1 - go));
      for (const [n, q] of SIDES) { const c = t * 4.2 + (q > 0 ? 0 : Math.PI); // Still: the hands sweep out and in just under the surface, the legs circle by turns.
        set(`arm${n}`, lerp(-0.75 + Math.cos(s) * 0.08, ax, go), 0, q * lerp(0.62 + Math.sin(s) * 0.32, az, go)); set(`fore${n}`, lerp(-0.85 + Math.sin(s) * 0.2, fx, go)); set(`leg${n}`, lerp(-0.85 + Math.sin(c) * 0.3, lx, go), 0, q * lerp(0.28 + Math.cos(c) * 0.16, lz, go)); set(`shin${n}`, lerp(1.15 + Math.cos(c) * 0.45, sx, go)); set(`foot${n}`, lerp(0.35, tx, go)); }
    }
    if (pose === 'sleep' || pose === 'down') { feet = false; grip = 0; tilt = pose === 'down' ? 1.5 : -1.52; lift = pose === 'down' ? -0.86 : -0.8; quick = 5; for (const [n, q] of SIDES) { set(`leg${n}`, pose === 'down' ? 0.1 * q : -0.35); set(`shin${n}`, 0.55); set(`foot${n}`, 0.3); set(`arm${n}`, pose === 'down' ? -2.5 : 0.12, 0, q * (pose === 'down' ? 0.5 : 0.2)); set(`fore${n}`, pose === 'down' ? -0.9 : -1.15 - q * 0.1, 0, pose === 'down' ? 0 : -q * 1.0); } set('hips', 0); set('chest', Math.sin(t * 1.1) * 0.03); set('head', 0.1); if (hauled) { for (const [n, q] of SIDES) { set(`arm${n}`, -2.95, 0, -q * 0.08); set(`fore${n}`, -0.08); set(`leg${n}`, 0.03 * q); set(`shin${n}`, 0.12); } tilt = 1.36; lift = -0.72; set('head', 0.3); } }
    if (this.flinch > 0) { this.flinch = Math.max(0, this.flinch - dt * 2.6); const k = Math.sin(this.flinch * Math.PI) ; add('chest', 0.38 * k, 0.3 * k, 0.12 * k); add('head', 0.3 * k); add('armL', -0.5 * k, 0, 0.2 * k); lift -= 0.05 * k; }

    // A roll: tucked in, once over the shoulder and up onto the feet again.
    let over = 0; if (this.rolling > 0) { this.rolling = Math.max(0, this.rolling - dt * 2.1); const p = 1 - this.rolling, tuck = Math.sin(Math.min(1, p * 1.05) * Math.PI) ** 0.55; over = p * p * (3 - 2 * p) * Math.PI * 2; feet = false; grip = 0; aim = null; quick = 38; lift = -0.5 * tuck; for (const [n, q] of SIDES) { set(`leg${n}`, -2.0 * tuck, 0, q * 0.06); set(`shin${n}`, 2.15 * tuck); set(`foot${n}`, 0.3 * tuck); set(`arm${n}`, -1.15 * tuck, 0, -q * 0.12); set(`fore${n}`, -1.5 * tuck); } set('hips', 0); set('chest', 0.75 * tuck); set('head', 0.65 * tuck); }
    // A spear at rest leans out from the shoulder, clear of the face.
    // Aboard a canoe: on the seat with the feet before it, whatever the hands do.
    // On a pony: the legs down round its barrel, the hands at the rein, or on the friend in front.
    let reins = false, hold = 0; const astride = pose === 'mount' || pose === 'trot' || pose === 'gallop'; if (astride) { const go = pose === 'gallop' ? 1 : pose === 'trot' ? 0.35 : 0; hold = go; const bob = Math.sin(t * (pose === 'gallop' ? 14 : 11)) * go; feet = false; tilt = 0; lift = 0; surge = 0; quick = Math.min(quick, 14); set('hips', 0); for (const [n, q] of SIDES) { set(`leg${n}`, -0.82, 0, q * 0.44); set(`shin${n}`, 1.12 + go * 0.12, 0, -q * 0.2); set(`foot${n}`, -0.22); }
      if (!busy && !this.draw && !this.swing && !this.waving && !this.calling) { grip = 0; aim = null; const lean = 0.06 + go * 0.3 + bob * 0.03; set('chest', lean + br * 0.012); set('head', -lean * 0.7, glance(t, this.seed) * (1 - go) * 0.5); reins = true; } }
    const slumped = pose === 'slump', seated = pose === 'ride' || pose === 'row' || slumped; let oar = -1; if (seated) { feet = false; tilt = 0; lift = -0.6; surge = 0; quick = Math.min(quick, 14); set('hips', 0); for (const [n, q] of SIDES) { set(`leg${n}`, -1.8, 0, q * 0.05); set(`shin${n}`, 1.5 + q * 0.05); set(`foot${n}`, 0.45); } if (slumped) { grip = 0; aim = null; quick = 5; set('chest', 0.78 + br * 0.02, 0.1); set('head', 0.55, 0.15); for (const [n, q] of SIDES) { set(`arm${n}`, -0.95, 0, q * 0.12); set(`fore${n}`, -0.25); } } else if (!busy && !this.draw && !this.swing && !this.waving && !this.calling) { oar = pose === 'row' ? (t * ROW.rate) % 1 : -0.5; grip = 0; aim = null; const [lean, twist] = pose === 'row' ? (keys(oar, ROW.back) as [number, number]) : [0.06, 0]; set('chest', lean + br * 0.012, twist * this.side_, 0); set('head', -lean * 0.5, -twist * this.side_ * 0.8 + (pose === 'row' ? 0 : glance(t, this.seed) * 0.5)); } }
    if (aim === null && this.item.includes('spear') && P.handR) add('handR', 0, -0.34, 0);
    if (aim !== null) set('handR', aim - P.hips![0] - P.chest![0] - P.armR![0] - P.foreR![0]);
    if (feet) { // The ground under each foot, so nobody stands on air on a slope.
      const s = Math.sin(ry), c = Math.cos(ry), { x, y, z } = this.root.position, under: Record<string, number> = { L: 0, R: 0 }; if (floor && wade < 0.6) for (const [n, q] of SIDES) under[n] = clamp(floor(x + s * stand[n]![0] + c * q * 0.11, z + c * stand[n]![0] - s * q * 0.11) - y, -0.3, 0.3); lift += Math.min(0, under.L!, under.R!) * 0.65;
      const H = P.hips!; for (const [n] of SIDES) { const [fz, fy, pitch] = stand[n]!, [h, k] = leg(fz, fy - 0.1 + this.ankle + under[n]! - this.hip - lift, this.r.rest[`shin${n}`]!.length(), this.r.rest[`foot${n}`]!.length()); set(`leg${n}`, h - H[0], -H[1], -H[2] + (n === 'L' ? 0.055 : -0.055) * still); set(`shin${n}`, k); set(`foot${n}`, pitch - h - k); } }
    const k = Math.min(1, dt * quick), fast = Math.min(1, dt * (feet ? Math.max(quick, 12 + 18 * move) : quick)); for (const [n, bone] of Object.entries(b)) { const q = P[n] ?? ZERO, r = (this.cur[n] ??= new THREE.Euler()), j = /leg|shin|foot|hips/.test(n) ? fast : k; r.x = ease(r.x, q[0], j); r.y = ease(r.y, q[1], j); r.z = ease(r.z, q[2], j); bone.rotation.copy(r); }
    this.lift = ease(this.lift, lift, Math.min(1, dt * (warm ? 4 : 16 + run * 45))); this.blend = ease(this.blend, tilt, Math.min(1, dt * 6)); this.surge = ease(this.surge, surge, Math.min(1, dt * 12)); this.r.root.position.z = this.surge; this.r.root.position.y = this.lift + (Math.abs(this.blend) > 0.6 ? 0.1 : 0); b.hips!.rotation.x += this.blend + over;
    if (this.bow) this.bend(this.draw > 0 ? clamp(this.draw * 1.15) * 0.4 : 0);
    this.fondle(busy === 'pet', t, dt); this.row(oar, dt); if (this.inHand && reins) this.inHand.visible = false; this.rein(reins, hold, dt); this.shovel(dug, dt); this.claw(claw, dt); this.raise(bite, sip, dt); this.leaf(busy === 'read', dt); this.shave(busy === 'shave' ? Math.sin(t * 3.4) : null, dt); this.grip = ease(this.grip, this.inHand ? grip : 0, Math.min(1, dt * 14)); if (this.inHand && this.grip > 0.02) this.reach(at); this.breathe(t, dt);
  }
  /** The dog, when she is near enough to be touched. */ pal: Manners | null = null; private near = 0; private palms: Record<'L' | 'R', THREE.Vector3> = { L: vec(0, 0, 0), R: vec(0, 0, 0) };
  /** Both hands on the dog: one strokes her head, the other rubs her cheek. */
  private fondle(on: boolean, t: number, dt: number) {
    const to = vec(0, 0, 0), there = on && this.pal && this.pal.touch(t, -1, to); this.near = ease(this.near, there ? 1 : 0, Math.min(1, dt * 7)); if (this.near < 0.02) return;
    for (const [n, side] of [['R', -1], ['L', 1]] as const) { if (there && this.pal!.touch(t, side, to)) this.palms[n].copy(to); else if (n === 'L' && there) continue; this.root.updateWorldMatrix(true, true); this.bendTo(n, this.palms[n].clone(), this.near); }
  }
  private paws = 0; private scoop = 0;
  /** Digging with bare hands: `u` from 0 to 1 is one scoop, the palms on the ground before the knee. */
  private claw(u: number, dt: number) {
    this.paws = ease(this.paws, u < 0 ? 0 : 1, Math.min(1, dt * 9)); if (this.paws < 0.02) return; if (u >= 0) this.scoop = u; this.root.updateWorldMatrix(true, true);
    for (const [n, q] of [['L', 1], ['R', -1]] as const) { const [x, y, z, apart] = keys((this.scoop + (q > 0 ? 0 : 0.05)) % 1, CLAW.palm) as [number, number, number, number]; this.r.bones.chest!.updateWorldMatrix(true, true); this.bendTo(n, this.root.localToWorld(vec(x + q * apart, y, z)), this.paws); }
  }
  /** Which side the paddle is on: 1 left, -1 right. The one behind paddles on the left. */ side_ = 1; private oar: THREE.Mesh | null = null; private rows = 0; private pull = 0; private laid = 0;
  /** Draws the paddle through the water, `u` from 0 to 1 a stroke; -0.5 rests it across the knees and -1 puts it away. The upper hand holds its grip, the lower one its shaft. */
  private row(u: number, dt: number) {
    if (u === -1) { this.rows = 0; if (this.oar) this.oar.visible = false; if (this.inHand) this.inHand.visible = true; return; } if (!this.oar) { const b = new Build(5); paddle(b); this.oar = lump(b); this.root.add(this.oar); } this.oar.visible = true; if (this.inHand) this.inHand.visible = false;
    this.rows = ease(this.rows, 1, Math.min(1, dt * 7)); this.laid = ease(this.laid, u < 0 ? 1 : 0, Math.min(1, dt * 6)); if (u >= 0) this.pull = u; const s = this.side_, [x, y, z, bx, by, bz] = keys(this.pull, ROW.shaft) as [number, number, number, number, number, number], mixed = (a: V3, r: V3) => vec(lerp(a[0], r[0], this.laid) * s, lerp(a[1], r[1], this.laid), lerp(a[2], r[2], this.laid)), top = mixed([x, y, z], ROW.rest[0]), way = mixed([bx, by, bz], ROW.rest[1]).sub(top).normalize();
    const flat = vec(0, 0, 1).addScaledVector(way, -way.z).normalize(), m = new THREE.Matrix4().makeBasis(flat.clone().cross(way), flat, way); this.oar.position.copy(top); this.oar.quaternion.setFromRotationMatrix(m); this.root.updateWorldMatrix(true, true); const [up, low] = s > 0 ? (['R', 'L'] as const) : (['L', 'R'] as const);
    this.bendTo(up, this.root.localToWorld(top.clone()), this.rows); this.r.bones.chest!.updateWorldMatrix(true, true); this.bendTo(low, this.root.localToWorld(top.clone().addScaledVector(way, ROW.hold)), this.rows);
  }
  private reined = 0;
  /** Closes both hands on the reins before the saddle. */
  private rein(on: boolean, go: number, dt: number) {
    this.reined = ease(this.reined, on ? 1 : 0, Math.min(1, dt * 8)); if (this.reined < 0.02) return; this.root.updateWorldMatrix(true, true); const y = this.hips + 0.2 + go * 0.05, z = 0.3 + go * 0.16;
    for (const [n, q] of [['L', 1], ['R', -1]] as const) { this.r.bones.chest!.updateWorldMatrix(true, true); this.bendTo(n, this.root.localToWorld(vec(q * 0.07, y, z)), this.reined); }
  }
  private spade = 0; private earth: THREE.Mesh | null = null; private clods: THREE.Mesh[] = []; private load = 0;
  /** Moves the shovel through one load, `u` from 0 to 1, with both hands on the haft; the earth rides on the blade and flies off it. Below 0 it goes back to the hand. */
  private shovel(u: number, dt: number) {
    this.spade = ease(this.spade, u < 0 ? 0 : 1, Math.min(1, dt * 9)); for (const c of this.clods) if (c.visible) { const v = c.userData.v as THREE.Vector3; v.y -= 9.8 * dt; c.position.addScaledVector(v, dt); c.rotation.x += dt * 7; c.rotation.z += dt * 5; if (c.position.y < 0) c.visible = false; }
    if (!this.inHand || this.plain !== 'shovel' || (u < 0 && this.spade < 0.02)) { if (this.spade > 0) { this.spade = 0; this.inHand?.position.set(...GRIP); this.inHand?.quaternion.identity(); if (this.earth) this.earth.visible = false; } return; }
    if (!this.earth) { const soil = (n: number, s: V3 | number) => { const b = new Build(n); b.add(rockGeo(n, 0.8, 7, 1), '#5d4a37', { s, flat: true }); return lump(b); }; this.earth = soil(3, [0.09, 0.05, 0.13]); this.clods = Array.from({ length: 9 }, (_, i) => soil(i, 0.022 + (i % 3) * 0.012)); this.root.add(...this.clods); this.clods.forEach((c) => { c.visible = false; }); } if (this.earth.parent !== this.inHand) this.inHand.add(this.earth); this.earth.position.set(0, 0.045, 0.98);
    if (u >= 0) { const was = this.load; this.load = u; this.earth.visible = u > 0.5 && u < DIG.throws; if (was < DIG.throws && u >= DIG.throws) { this.root.updateWorldMatrix(true, true); const from = this.root.worldToLocal(this.inHand.localToWorld(vec(0, 0.05, REACH.blade))); this.clods.forEach((c, i) => { const r = (k: number) => Math.sin(i * 12.9 + k * 78.2) * 0.5; c.visible = true; c.position.copy(from).add(vec(r(1) * 0.16, r(2) * 0.06, r(3) * 0.16)); c.userData.v = vec(1.7 + r(4), 1.5 + r(5) * 0.9, 0.5 + r(6) * 0.8); }); } }
    const [x, y, z, down, turn, roll, at] = keys(this.load, DIG.haft) as [number, number, number, number, number, number, number], { root } = this, handR = this.r.bones.handR!, size = this.r.root.scale.y; root.updateWorldMatrix(true, true); const top = root.localToWorld(vec(x, y * size + this.lift * 0.5, z)), turnQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(down, turn, roll, 'YXZ')).premultiply(root.getWorldQuaternion(new THREE.Quaternion()));
    this.bendTo('R', top.clone(), this.spade); handR.updateWorldMatrix(true, false); const hold = new THREE.Matrix4().compose(top.clone().sub(vec(0, 0, DIG.top).applyQuaternion(turnQ)), turnQ, vec(1, 1, 1)).premultiply(handR.matrixWorld.clone().invert()), p = vec(0, 0, 0), q = new THREE.Quaternion(); hold.decompose(p, q, this.inHand.scale); this.inHand.position.set(...GRIP).lerp(p, this.spade); this.inHand.quaternion.identity().slerp(q, this.spade);
    this.r.bones.chest!.updateWorldMatrix(true, true); this.bendTo('L', this.inHand.localToWorld(vec(0, 0, at)), this.spade);
  }
  private fed = 0;
  /** Brings what is in the right hand from before the chest (0) to the mouth (1), and tips a cup there. Below 0 the hand goes back to what it did. */
  private raise(k: number, sip: boolean, dt: number) {
    this.fed = ease(this.fed, k < 0 ? 0 : 1, Math.min(1, dt * 9)); if (!this.inHand || !ITEMS[this.item]?.eat) return; if (k < 0 && this.fed < 0.02) { this.inHand.position.set(...GRIP); this.inHand.quaternion.identity(); return; }
    k = Math.max(0, k); this.root.updateWorldMatrix(true, true); const { head, chest, handR } = this.r.bones, yaw = new THREE.Quaternion().setFromAxisAngle(vec(0, 1, 0), this.root.rotation.y), tip = sip ? 1.75 * k * k : 0, up = vec(0, Math.cos(tip), -Math.sin(tip)).applyQuaternion(yaw), on = vec(0, 0, 1).applyQuaternion(yaw), side = vec(-1, 0, 0).applyQuaternion(yaw), mouth = head!.localToWorld(vec(...MOUTH));
    const lips = sip ? mouth.addScaledVector(up, -DISH.cup * 0.5) : mouth.addScaledVector(on, DISH.bite * 0.42), low = chest!.localToWorld(vec(0, 0, 0)).addScaledVector(on, 0.27).addScaledVector(side, 0.1); low.y -= 0.02; const to = low.lerp(lips, k), hold = to.clone(); this.bendTo('R', to, this.fed);
    handR!.updateWorldMatrix(true, false); new THREE.Matrix4().compose(hold, yaw.clone().multiply(new THREE.Quaternion().setFromAxisAngle(vec(1, 0, 0), -tip)), vec(1, 1, 1)).premultiply(handR!.matrixWorld.clone().invert()).decompose(this.inHand.position, this.inHand.quaternion, this.inHand.scale);
  }
  private leafed = 0;
  /** Holds the open book before the chest with a hand under either cover, tilted to the eyes. */
  private leaf(on: boolean, dt: number) {
    this.leafed = ease(this.leafed, on ? 1 : 0, Math.min(1, dt * 7)); if (!this.inHand || !ITEMS[this.item]?.book || this.leafed < 0.02) return;
    this.root.updateWorldMatrix(true, true); const { chest, handR } = this.r.bones, yaw = new THREE.Quaternion().setFromAxisAngle(vec(0, 1, 0), this.root.rotation.y), turn = yaw.clone().multiply(new THREE.Quaternion().setFromAxisAngle(vec(1, 0, 0), -0.75)), mid = chest!.localToWorld(vec(0, 0, 0)).add(vec(0, 0.02, 0.34).applyQuaternion(yaw));
    for (const [n, q] of [['L', 1], ['R', -1]] as const) { chest!.updateWorldMatrix(true, true); this.bendTo(n, mid.clone().add(vec(q * PAGE.w * 0.92, 0.012, -PAGE.h * 0.22).applyQuaternion(turn)), this.leafed); }
    handR!.updateWorldMatrix(true, false); new THREE.Matrix4().compose(mid, turn, vec(1, 1, 1)).premultiply(handR!.matrixWorld.clone().invert()).decompose(this.inHand.position, this.inHand.quaternion, this.inHand.scale);
  }
  private razor = 0;
  /** Draws the blade in the right hand up and down the cheek (`s` from -1 to 1), or lets it sink again. */
  private shave(s: number | null, dt: number) {
    const was = this.razor; this.razor = ease(was, s === null ? 0 : 1, Math.min(1, dt * 9)); if (!this.inHand || (s === null && was < 0.02)) { if (was) { this.razor = 0; this.inHand?.position.set(...GRIP); this.inHand?.quaternion.identity(); } return; }
    this.root.updateWorldMatrix(true, true); const { head, handR } = this.r.bones, yaw = new THREE.Quaternion().setFromAxisAngle(vec(0, 1, 0), this.root.rotation.y), jaw = head!.localToWorld(vec(...MOUTH)), to = jaw.add(vec(-0.11, -0.13 + (s ?? 0) * 0.022, 0.03).applyQuaternion(yaw)), hold = to.clone(); this.bendTo('R', to, this.razor);
    const turn = yaw.multiply(new THREE.Quaternion().setFromUnitVectors(vec(0, 0, 1), vec(0.3, 1, -0.12).normalize())), p = vec(0, 0, 0), q = new THREE.Quaternion(); handR!.updateWorldMatrix(true, false); new THREE.Matrix4().compose(hold, turn, vec(1, 1, 1)).premultiply(handR!.matrixWorld.clone().invert()).decompose(p, q, this.inHand.scale); this.inHand.position.set(...GRIP).lerp(p, this.razor); this.inHand.quaternion.identity().slerp(q, this.razor);
  }
  /** Bends the left arm so its hand closes on what the right one holds, `along` metres up the haft. */
  private reach(along: number) {
    // The left arm may be too short for where the right one swings: then the right one comes over by what is missing, turned at the shoulder.
    const { chest, armL, foreL, handL, armR } = this.r.bones as Record<string, THREE.Object3D>, long = foreL!.position.length() + handL!.position.length() - GRIP[1] - 0.01; chest!.updateWorldMatrix(true, true);
    for (let i = 0; i < 4; i++) { const to = chest!.worldToLocal(this.inHand!.localToWorld(vec(0, 0, along))).sub(armL!.position), over = to.length() - long; if (over < 0.002) break; const from = chest!.worldToLocal(this.inHand!.getWorldPosition(vec(0, 0, 0))).sub(armR!.position), near = from.clone().addScaledVector(to.normalize(), -over * this.grip); armR!.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(from.normalize(), near.normalize())); armR!.updateWorldMatrix(false, true); }
    this.bendTo('L', this.inHand!.localToWorld(vec(0, 0, along)), this.grip);
  }
  /** Bends an arm so its palm meets a spot in the world, elbow down and out. */
  private bendTo(side: 'L' | 'R', to: THREE.Vector3, much: number) {
    const { bones } = this.r, chest = bones.chest!, arm = bones[`arm${side}`]!, fore = bones[`fore${side}`]!, hand = bones[`hand${side}`]!; chest.worldToLocal(to).sub(arm.position); const a = fore.position.length(), c = hand.position.length() - GRIP[1], d = clamp(to.length(), 0.08, a + c - 0.004), dir = to.normalize(), pole = vec(side === 'L' ? 0.7 : -0.7, -1, -0.25); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const cos = clamp((a * a + d * d - c * c) / (2 * a * d), -1, 1), up = dir.clone().multiplyScalar(cos).addScaledVector(pole, Math.sqrt(1 - cos * cos)), on = dir.multiplyScalar(d).addScaledVector(up, -a).normalize(), qa = new THREE.Quaternion().setFromUnitVectors(fore.position.clone().normalize(), up); arm.quaternion.slerp(qa, much); fore.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(hand.position.clone().normalize(), on.applyQuaternion(qa.clone().invert())), much);
  }
}

// ---- four legs -----------------------------------------------------------------------------------
/** Variants move like the animal they come from. */
const LIKE: Record<string, string> = { white_wolf: 'wolf', fox: 'wolf', old_bear: 'bear', old_croc: 'croc', nanny: 'goat', ...Object.fromEntries(KINDS.filter((k) => k.startsWith('pony_')).map((k) => [k, 'pony'])) };
/** The gallop, in leg lengths and radians: how far a paw reaches either way, how the body rocks, how far the back bends, how high it leaps and how low it runs. */
const HOUND = { reach: 0.62, rock: 0.1, bend: 0.3, leap: 0.09, crouch: 0.1, duty: 0.19, BR: 0.07, FL: 0.54, FR: 0.64 };
/** A pony's back is stiff: it canters in three beats, a hind foot, the other with a forefoot, the last forefoot, and hangs in the air a moment. */
const CANTER: typeof HOUND = { reach: 0.6, rock: 0.11, bend: 0.06, leap: 0.06, crouch: 0.03, duty: 0.27, BR: 0.2, FL: 0.24, FR: 0.46 };
/** Lying on its side it must lie on the ground, not in it: how far the flank is from the middle. */
const flank = (r: Rig) => { r.mesh.geometry.computeBoundingBox(); return r.mesh.geometry.boundingBox!.max.x * 0.85 - 0.16; };

export class Beastie implements Actor {
  root: THREE.Group = new THREE.Group(); private r: Rig; private phase = Math.random() * 6; private gait = 0; private a: { h: number; flop: boolean; mass: boolean; paws: boolean; d: number }; private cur: Record<string, V3> = {}; private y = 0; wag = 0; private kind: string; private was = ''; private since = 0; private side: number;
  constructor(kind: string) { this.kind = LIKE[kind] ?? kind; this.r = creature(kind); if (kind === 'dog') shade(this.r.root, '#d9a45c'); const { upFL, upBL } = this.r.rest; this.a = { h: upFL!.y + this.r.rest.body!.y, flop: kind === 'dog', mass: this.kind === 'bear', paws: ['dog', 'wolf', 'bear'].includes(this.kind), d: -upBL!.z - this.r.rest.loin!.z }; this.side = flank(this.r); this.root.add(this.r.root); if (kind === 'dog') this.manners = new Manners(this.r); }
  private worn: Record<'halter' | 'saddle' | 'baskets' | 'goods', THREE.Mesh> | null = null;
  /** Puts on what a pony wears, or takes it off. */
  wear(o: Kit) {
    if (!o || (!this.worn && !o.saddle && o.won < PONY.feeds)) return; const g = tack(skinOf('pony')); if (!this.worn) { const R = this.r.rest, B = this.r.bones, loin = R.body!.clone().add(R.loin!), head = R.body!.clone().add(R.neck!).add(R.head!), hang = (k: 'halter' | 'saddle' | 'baskets' | 'goods', b: THREE.Object3D, at: THREE.Vector3) => { const m = new THREE.Mesh(g[k], propMat()); m.castShadow = m.receiveShadow = true; m.renderOrder = 2; m.position.copy(at).negate(); b.add(m); return m; }; this.worn = { halter: hang('halter', B.head!, head), saddle: hang('saddle', B.body!, R.body!), baskets: hang('baskets', B.loin!, loin), goods: hang('goods', B.loin!, loin) }; }
    const w = this.worn; w.halter.visible = o.won >= PONY.feeds; w.saddle.visible = o.saddle; w.baskets.visible = !!o.load; w.goods.visible = !!o.load && o.kg > 0;
  }
  /** Where a rider sits, as the back moves now. */
  perch(out: THREE.Vector3) { const b = this.r.bones.body!; b.updateWorldMatrix(true, false); return b.localToWorld(out.set(0, PERCH - this.r.rest.body!.y, PONY.seat)); }
  /** Where the rein is tied, left (1) or right (-1). */
  ring(side: number, out: THREE.Vector3) { const { rest: R, bones } = this.r, [x, y, z] = tack(skinOf('pony')).ring; bones.head!.updateWorldMatrix(true, false); return bones.head!.localToWorld(out.set(x * side, y - R.body!.y - R.neck!.y - R.head!.y, z - R.neck!.z - R.head!.z)); }
  /** Where a rope lies round its neck. */
  collar(out: THREE.Vector3) { return this.r.bones.head!.getWorldPosition(out).lerp(this.r.bones.neck!.getWorldPosition(SPOT), 0.55); }
  /** The dog's bearing when she stands still. */ manners?: Manners; /** the head of whoever she knows is near, and the hour */ heed: THREE.Vector3 | null = null; hour = 12;
  private yaw = 0; private spin = 0; private wet = 0; private seed = Math.random() * 9;
  update(t: number, dt: number, { speed: going, pose: bearing, wade = 0 }: Frame) {
    // The dog walks here and does everything else in dog.ts; turning on the spot she steps round.
    const { manners } = this, pose = manners ? 'walk' : bearing, speed = manners && !/lie|belly/.test(bearing) ? Math.max(going, Math.abs(this.spin) > 0.9 ? Math.min(1, Math.abs(this.spin) * 0.32) : 0) : going;
    if (pose !== this.was) { this.was = pose; this.since = t; } const at = t - this.since, { a } = this, b = this.r.bones, P: Record<string, V3> = {}, set = (n: string, x: number, y = 0, z = 0) => { P[n] = [x, y, z]; }, add = (n: string, x: number, y = 0, z = 0) => { const q = P[n]!; q[0] += x; q[1] += y; q[2] += z; }, dog = this.kind === 'dog', w = this.wag, ry = this.root.rotation.y, turned = ((ry - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; this.yaw = ry; this.spin = ease(this.spin, clamp(turned / Math.max(dt, 1e-3), -8, 8), Math.min(1, dt * 7));
    // Speed for its size decides the gait: a walk in four beats, a trot on the diagonals, a gallop with a leap in it.
    const fr = speed / Math.sqrt(9.8 * a.h), hop = this.kind === 'rabbit', STRIDE = this.kind === 'pony' ? CANTER : HOUND; this.gait = ease(this.gait, hop ? (fr > 0.1 ? 2 : 0) : clamp((fr - 0.42) / 0.25) + clamp((fr - 1.6) / 0.5), Math.min(1, dt * 5)); const g = this.gait, tr = clamp(g), ga = clamp(g - 1), of = (x: number, y: number, z: number) => lerp(lerp(x, y, tr), z, ga), mv = clamp(speed / 0.4), H = a.h, duty = of(0.66, 0.48, hop ? 0.3 : STRIDE.duty), amp = of(0.36, 0.46, hop ? 0.95 : 0.76);
    this.phase += dt * Math.min(cadence(speed, duty, of(2 * H * Math.sin(amp), 2 * H * Math.sin(amp), hop ? 2 * H * Math.sin(amp) : STRIDE.reach * 2 * H)) * 0.92, 3.3); const f = this.phase, wave = (k: number, o = 0) => Math.sin((f * k + o) * Math.PI * 2), pitch = (hop ? wave(1, 0.1) * 0.17 : -Math.cos((f - 0.08) * Math.PI * 2) * STRIDE.rock) * ga * mv, bend = hop ? 0 : (Math.cos((f - 0.29) * Math.PI * 2) * STRIDE.bend - 0.05) * ga * mv, off: Record<string, number> = { BL: 0, BR: of(0.5, 0.5, hop ? 0 : STRIDE.BR), FL: of(0.25, 0.5, hop ? 0.52 : STRIDE.FL), FR: of(0.75, 1, hop ? 0.56 : STRIDE.FR) };
    for (const [n, o] of Object.entries(off)) { const s = foot(f + o, duty), hind = n[0] === 'B'; set(`up${n}`, (-s.along * amp - s.up * (hind ? 0.1 : 0.28)) * mv - pitch, 0, 0); set(`lo${n}`, (hind ? -1 : 1) * (s.up * of(0.62, 0.85, 1.25) + s.heel * 0.12) * mv); }
    let y = (of(Math.abs(wave(1)) * 0.012, Math.abs(wave(1, 0.12)) * 0.05, hop ? Math.max(0, wave(1, -0.02)) * 0.9 : Math.cos((f - 0.295) * Math.PI * 4) * STRIDE.leap - STRIDE.crouch) - 0.02) * a.h * mv; const lean = -clamp(this.spin * speed * 0.012, -0.22, 0.22), look = glance(t, this.seed) * (1 - mv), breath = Math.sin(t * (dog ? 3.2 : 1.8)) * 0.012;
    set('loin', bend); set('body', pitch + breath * 0.5, wave(1) * 0.05 * (1 - ga) * mv, wave(1, 0.2) * 0.05 * (1 - tr) * mv + lean); set('neck', -pitch * 0.9 + wave(2, 0.1) * 0.05 * (1 - ga) * mv + ga * (hop ? 0.2 : 0.3 + Math.cos((f - 0.33) * Math.PI * 2) * 0.13 * mv) + (this.kind === 'wolf' ? 0.32 * mv * (1 - ga) : 0) + breath, clamp(this.spin * 0.09, -0.5, 0.5) + look * 0.55, 0); set('head', pitch * 0.3 - ga * (hop ? 0 : 0.2) - wave(2, 0.02) * 0.04 * mv - (this.kind === 'wolf' ? 0.25 * mv * (1 - ga) : 0), clamp(this.spin * 0.05, -0.25, 0.25) + look * 0.35, 0);
    const beat = t * (4 + w * 12); set('tail', 0.12 + ga * (hop ? -0.3 : 0.3) - bend * 0.6 + w * 0.12 - wave(1, -0.12) * 0.25 * ga * mv, Math.sin(beat) * (0.1 + w * 0.7) + wave(1, 0.3) * 0.14 * mv * (1 - ga)); if (w > 0.4) add('body', 0, Math.sin(beat - 0.6) * 0.05 * w);
    const flap = (Math.max(0, wave(ga > 0.5 ? 1 : 2, -0.18)) * of(0.12, 0.35, 0.75)) * mv, twitch = (o: number) => (a.flop ? 0 : Math.max(0, Math.sin(t * 0.9 + this.seed + o)) ** 24 * Math.sin(t * 30) * 0.5); set('earL', -0.1 * ga, twitch(0), flap); set('earR', -0.1 * ga, twitch(2.1), -flap);

    // At a gallop each paw is put on the ground where it belongs and the leg is bent to reach it: hind feet, a stretched leap, forefeet, a leap folded up.
    if (ga > 0 && !hop) for (const [n, o] of Object.entries(off)) {
      const R = this.r.rest, hind = n[0] === 'B', s = paw(f + o, duty), hip = R[`up${n}`]!, lo = R[`lo${n}`]!, L1 = Math.hypot(lo.y, lo.z), r1 = Math.atan2(-lo.z, -lo.y), L2 = Math.hypot(H + lo.y, lo.z), r2 = Math.atan2(lo.z, H + lo.y); let hz = hip.z, hy = hip.y, turn = pitch;
      if (hind) { hz = hip.z * Math.cos(bend) + hip.y * Math.sin(bend) + R.loin!.z; hy = hip.y * Math.cos(bend) - hip.z * Math.sin(bend) + R.loin!.y; turn += bend; } const Y = R.body!.y + y + hy * Math.cos(pitch) - hz * Math.sin(pitch), Z = hy * Math.sin(pitch) + hz * Math.cos(pitch), home = hind ? hip.z + R.loin!.z + H * 0.12 : hip.z + H * 0.05, dz = home + s.z * STRIDE.reach * H - Z, dy = s.y * H * (hind ? 0.42 : 0.55) - Y + (R.body!.y + hip.y + (hind ? R.loin!.y : 0) - H);
      const d = clamp(Math.hypot(dz, dy), Math.abs(L1 - L2) + 0.01, L1 + L2 - 0.002), way = Math.atan2(-dz, -dy), q = hind ? 1 : -1, t1 = way + q * Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), t2 = way - q * Math.acos(clamp((L2 * L2 + d * d - L1 * L1) / (2 * L2 * d), -1, 1)), up = P[`up${n}`]!, low = P[`lo${n}`]!, m = ga * mv; up[0] = lerp(up[0], t1 - r1 - turn, m); low[0] = lerp(low[0], t2 - r2 - (t1 - r1), m);
    }

    // Something to do while standing about; a new idea every few seconds.
    if (pose === 'idle' && speed < 0.05 && !hop) { const idea = (Math.sin(Math.floor(t / 5.5 + this.seed) * 78.2 + this.seed) * 437.5) % 1, m = Math.abs(idea); if (this.kind === 'wolf') { if (m < 0.35) { set('neck', 0.78 + Math.sin(t * 10) * 0.03, Math.sin(t * 1.1) * 0.35); set('head', 0.3 + Math.sin(t * 10 + 1) * 0.05); } } else if (m < 0.68 && this.kind === 'pony') { /* a long neck reaches the grass: down from the shoulder, the face hanging straight */ set('neck', 1.52 + Math.sin(t * 0.8) * 0.04, Math.sin(t * 0.5) * 0.12); set('head', -0.75 + Math.sin(t * 6) * 0.04, 0, Math.sin(t * 6) * 0.03); } else if (m < 0.68) { set('neck', 1.02 + Math.sin(t * 0.8) * 0.05, Math.sin(t * 0.5) * 0.2); set('head', 0.28 + Math.sin(t * 6) * 0.045, 0, Math.sin(t * 6) * 0.03); } else { add('neck', -0.12); set('earL', -0.15, 0.3); set('earR', -0.15, -0.3); } if (m > 0.85) add('upFR', Math.max(0, Math.sin(t * 5)) * -0.3); }
    if (pose === 'sit') { y = -a.h * 0.14; set('body', -0.52 + breath); set('upFL', 0.46); set('upFR', 0.46); set('loFL', 0.05); set('loFR', 0.05); set('upBL', -1.05); set('upBR', -1.05); set('loBL', 1.35); set('loBR', 1.35); set('neck', 0.3, look * 0.6); set('head', 0.1, look * 0.35, Math.max(0, Math.sin(t * 0.37 + this.seed)) ** 6 * 0.38); set('tail', -0.25, Math.sin(beat) * (0.3 + w * 0.6)); }
    if (pose === 'lie') { y = -a.h * 0.62 + breath * 0.3; for (const n of ['FL', 'FR']) { set(`up${n}`, -1.45); set(`lo${n}`, 0.15); } for (const n of ['BL', 'BR']) { set(`up${n}`, -1.2); set(`lo${n}`, 1.7); } set('neck', 0.75 + Math.sin(t * 1.3) * 0.03, look * 0.25); set('head', 0.1); set('tail', -0.3, Math.sin(t * 1.2) * 0.12); }
    if (pose === 'bite') { const [n, h, bd, l] = keys((at * 0.95 + 0.3) % 1, [[0, 0.3, -0.1, 0.05, 0], [0.3, 0.05, -0.35, -0.12, 0.2], [0.48, 0.6, 0.28, 0.16, -0.5], [0.62, 0.5, 0.2, 0.12, -0.4], [1, 0.3, -0.1, 0.05, 0]]) as [number, number, number, number]; set('neck', n); set('head', h); set('body', bd); add('upFL', l); add('upFR', l); set('earL', -0.5); set('earR', -0.5); }
    // About to strike: a bear rears up, paws crouch low, hooves scrape with the head down.
    if (pose === 'ready') { const q = Math.sin(t * 38) * 0.012; if (a.mass) { const up = 0.85; y = a.d * Math.sin(up) + Math.sin(t * 3) * 0.02; set('body', -up, q); for (const [n, o] of [['L', 0], ['R', 1.4]] as const) { set(`upB${n}`, up - 0.1); set(`loB${n}`, 0.1); set(`upF${n}`, -0.55 + Math.sin(t * 6 + o) * 0.16); set(`loF${n}`, 0.75); } set('neck', 0.62); set('head', 0.1 + q * 3); }
      else if (a.paws) { y = -a.h * 0.15; set('body', 0.13, q); for (const n of ['L', 'R']) { set(`upF${n}`, -0.62); set(`loF${n}`, 0.14); set(`upB${n}`, -0.6); set(`loB${n}`, 0.62); } set('neck', 0.42); set('head', -0.3 + q); set('tail', 0.55, Math.sin(t * 16) * 0.08); set('earL', -0.6); set('earR', -0.6); }
      else { y = -a.h * 0.04; const s = Math.sin(t * 13); set('body', 0.07, q); set('neck', 0.72); set('head', 0.5); set('upFR', -0.45 + s * 0.42); set('loFR', 0.45 - s * 0.35); set('tail', 0.6); set('earL', -0.5); set('earR', -0.5); } }
    // Circling: the body slung low between the shoulders, eyes ahead.
    if (pose === 'stalk') { y -= a.h * 0.09; add('body', 0.05, 0, wave(1, 0.2) * 0.07 * mv); set('neck', 0.5 + Math.sin(t * 1.7) * 0.03, Math.sin(t * 0.9) * 0.12); set('head', -0.34); add('upFL', -0.1); add('upFR', -0.1); add('upBL', -0.4); add('upBR', -0.4); add('loBL', 0.5); add('loBR', 0.5); set('tail', 0.5, Math.sin(t * 2) * 0.1); set('earL', -0.35); set('earR', -0.35); }
    // A blow lands: the whole animal jerks aside and gathers itself.
    if (pose === 'hurt') { const q = Math.exp(-at * 4.5) * Math.cos(at * 16); y -= a.h * 0.07 * Math.exp(-at * 5); add('body', -0.12 * q, 0.26 * q, 0.24 * q); add('neck', -0.35 * q, 0.55 * q); add('head', -0.2 * q, 0.2 * q, 0.35 * q); set('earL', -0.7); set('earR', -0.7); set('tail', 0.6); }
    // Dead, on its side: slack legs, no two alike.
    const dead = pose === 'x'; this.r.root.position.x = dead ? this.side : 0; if (dead) { y = 0; const j = (n: number) => Math.sin(this.seed * 7 + n * 2.3) * 0.22; set('body', 0); [['FL', 1], ['FR', 2], ['BL', 3], ['BR', 4]].forEach(([n, i]) => { const hind = String(n)[0] === 'B'; set(`up${n}`, (hind ? 0.12 : -0.35) + j(+i!)); set(`lo${n}`, (hind ? -0.25 : 0.55) + j(+i! + 5)); }); set('neck', 0.18 + j(9), 0.12); set('head', 0.15, 0.1); set('tail', 0.35, j(11)); set('earL', -0.2); set('earR', -0.2); }
    // Water: paddling when it floats, and a good shake once ashore.
    if (wade > (this.kind === 'pony' ? PONY.wades + 0.2 : 0.42)) { // A dog's paddle: nose high, rump low; each forepaw reaches out, presses down and back, and folds on its way forward again.
      const w = lerp(5.5, 8.5, mv); y = -a.h * 0.32 + Math.sin(t * 2) * 0.015; set('body', -0.24, Math.sin(t * w) * 0.03, Math.sin(t * w) * 0.035); if (P.loin) set('loin', 0.12); set('neck', -0.18 + Math.sin(t * w * 2) * 0.02); set('head', 0.12); set('tail', 0.25, Math.sin(t * w * 0.5) * 0.3);
      for (const [n, o] of [['FL', 0], ['FR', Math.PI], ['BL', Math.PI], ['BR', 0]] as const) { const c = t * w + o, fold = Math.max(0, Math.cos(c)); if (n[0] === 'F') { set(`up${n}`, -0.45 - Math.sin(c) * 0.6); set(`lo${n}`, 0.25 + fold * 1.0); } else { set(`up${n}`, -0.3 - Math.sin(c) * 0.45); set(`lo${n}`, 0.35 + fold * 0.7); } } } if (wade > 0.3) this.wet = 1.5; else if (this.wet > 0 && speed < 1.2 && !manners) { this.wet -= dt; if (this.wet < 1.2) { const k = Math.sin(t * 46), m = Math.sin(clamp(this.wet / 1.2) * Math.PI); add('body', 0, 0, k * 0.24 * m); add('neck', 0.1 * m, 0, -k * 0.3 * m); add('head', 0, 0, k * 0.5 * m); add('tail', 0, k * 0.5 * m); add('earL', 0, 0, 0.7 * m); add('earR', 0, 0, -0.7 * m); } }
    const k = Math.min(1, dt * (this.wet > 0 && this.wet < 1.2 ? 45 : 14 + 12 * mv + 90 * ga * mv)); /* A gallop is too quick to be eased: the legs would lag and hardly move. */ for (const [n, q] of Object.entries(P)) { const e = (this.cur[n] ??= [0, 0, 0]); const j = pose === 'idle' && !mv && this.wet <= 0 && (n === 'neck' || n === 'head') ? Math.min(1, dt * 5) : k; for (let i = 0; i < 3; i++) e[i] = ease(e[i]!, q[i]!, j); b[n]!.rotation.set(e[0], e[1], e[2]); } this.y = ease(this.y, y, Math.min(1, dt * (18 + 90 * ga * mv))); this.r.root.position.y = this.y; if (manners) { manners.update(t, dt, { pose: bearing, speed, wag: w, wade, heed: this.heed, hour: this.hour }); GAPE.value = clamp(this.r.bones.jaw!.rotation.x / 0.06); }
  }
}

/** A gull with wings hinged at the shoulder and the wrist. */
export function gull(): { root: THREE.Group; wings: THREE.Object3D[] } {
  const root = new THREE.Group(), b = new Build(3); b.add(new THREE.SphereGeometry(0.12, 12, 9), '#dcdad3', { s: [0.9, 0.85, 2.5] }); b.ball(0.075, '#e4e2dc', { p: [0, 0.05, 0.3] }); b.add(new THREE.ConeGeometry(0.022, 0.1, 6), '#b98a3a', { p: [0, 0.04, 0.4], r: [Math.PI / 2, 0, 0] }); b.strip([[0, 0, -0.22], [0, 0.01, -0.46]], 0.16, 0.012, '#d5d3cd', X); root.add(lump(b));
  const wings = [1, -1].map((s) => { const arm = new THREE.Group(), tip = new THREE.Group(), p = new Build(4), q = new Build(5); p.strip([[0, 0, 0.02], [s * 0.24, 0.02, 0.07], [s * 0.46, 0, 0.03]], 0.23, 0.018, '#8f9498', vec(0, 0, 1)); q.strip([[0, 0, 0], [s * 0.26, 0, -0.06], [s * 0.42, -0.01, -0.13]], 0.19, 0.012, '#9a9ea0', vec(0, 0, 1)); q.strip([[s * 0.4, 0, -0.12], [s * 0.6, -0.02, -0.24]], 0.11, 0.01, '#2f3032', vec(0, 0, 1)); arm.position.set(s * 0.07, 0.05, 0.04); tip.position.set(s * 0.45, 0, 0.02); tip.add(lump(q)); arm.add(tip, lump(p)); root.add(arm); return arm; }); return { root, wings };
}

// ---- crab, seal, crocodile -------------------------------------------------------------------------
class Crawler implements Actor {
  root = new THREE.Group(); private r: Rig; private ph = 0; private kind: string; private was = ''; private since = 0; private side: number;
  constructor(kind: string) { this.kind = LIKE[kind] ?? kind; this.r = creature(kind); this.side = flank(this.r); this.root.add(this.r.root); }
  update(t: number, dt: number, { speed, pose }: { speed: number; pose: string }) {
    if (pose !== this.was) { this.was = pose; this.since = t; } const at = t - this.since, { bones: b, rest, root } = this.r, turn = (n: string, x: number, y = 0, z = 0) => b[n]!.rotation.set(x, y, z), crab = this.kind === 'crab'; this.ph += dt * (crab ? Math.min(speed, 2.5) * 17 : 1 + speed * 3); const f = this.ph, m = clamp(speed * (crab ? 3 : 1)), jolt = pose === 'hurt' ? Math.exp(-at * 4.5) * Math.cos(at * 16) : 0, ready = pose === 'ready', dead = pose === 'x'; root.position.x = dead && !crab ? this.side : 0;
    if (crab) {
      // Sideways, legs in two sets that lift by turns; claws up when it means it.
      root.rotation.set(dead ? Math.PI - 1.45 : 0, Math.PI / 2 * m, jolt * 0.4); b.body!.position.y = rest.body!.y * (dead ? -0.4 : ready ? 1.25 : 1) + Math.abs(Math.sin(f)) * 0.006 * m; for (const [n, s] of [['L', 1], ['R', -1]] as const) { for (let i = 1; i <= 4; i++) { const g = f + (i % 2) * Math.PI + (s > 0 ? 0 : 1.2), up = Math.max(0, Math.sin(g)) * m; turn(`leg${i}${n}`, 0, Math.cos(g) * 0.1 * m, s * (up * 0.3 + Math.cos(g) * 0.16 * m) + (dead ? s * 0.7 : 0)); } const k = ready ? 1 : pose === 'bite' ? Math.max(0, Math.sin(at * 9)) : 0; turn(`claw${n}`, -k * 0.95 + Math.sin(t * 1.3 + s) * 0.05, -s * k * 0.25, 0); } return;
    }
    const swim = Math.sin(f), snap = pose === 'bite' ? Math.max(0, Math.sin(at * 7.5 + 0.6)) : 0; turn('mid', 0, swim * 0.12 * m + jolt * 0.3, jolt * 0.3); turn('tail', 0, Math.sin(f - 1) * 0.3 * m + Math.sin(t * 0.8) * 0.05); turn('head', 0, -swim * 0.1 * m, 0); root.position.y = 0;
    if (this.kind === 'seal') { const hump = Math.sin(f * 1.6); root.position.y = Math.abs(hump) * 0.07 * m; b.mid!.rotation.x = hump * 0.1 * m; b.tail!.rotation.x = -hump * 0.16 * m; b.head!.rotation.x = Math.sin(t * 0.7) * 0.1 - 0.05 - (ready ? 0.45 : 0) + snap * 0.5 + (dead ? 0.3 : 0); b.head!.rotation.y += glance(t, 3) * 0.5 * (1 - m); for (const [n, s] of [['L', 1], ['R', -1]] as const) turn(`fin${n}`, Math.sin(f * 1.6 + 0.8) * 0.5 * m, 0, s * Math.max(0, hump) * 0.25 * m); return; }
    // The crocodile lifts itself on bent legs, sways as it goes and gapes before it lunges.
    const gape = ready ? 0.62 + Math.sin(t * 9) * 0.03 : snap * 0.7; turn('jaw', gape * 0.5); b.head!.rotation.x = -gape * 0.5 + (ready ? -0.05 : 0); b.mid!.rotation.x = ready ? -0.07 : 0; root.position.y = ready ? 0.04 : 0; root.position.z = snap * 0.22; if (ready) b.tail!.rotation.y = Math.sin(t * 5) * 0.35;
    for (const [n, o] of [['FL', 0], ['BR', 0.6], ['FR', Math.PI], ['BL', Math.PI + 0.6]] as const) { const s = n[1] === 'L' ? 1 : -1, g = f * 2 + o; turn(`leg${n}`, 0, Math.cos(g) * 0.42 * m * s, s * Math.max(0, Math.sin(g)) * 0.22 * m + (dead ? s * 0.4 : 0)); }
  }
}
const SPOT = vec(0, 0, 0);
// ---- hen -------------------------------------------------------------------------------------------
class Fowl implements Actor {
  root = new THREE.Group(); private r = creature('hen'); private ph = Math.random() * 6; private seed = Math.random() * 90; private was = ''; private since = 0; private down = 0; private side = flank(this.r); private flap = 0;
  constructor() { this.root.add(this.r.root); }
  update(t: number, dt: number, { speed, pose }: { speed: number; pose: string }) {
    if (pose !== this.was) { this.was = pose; this.since = t; } const { bones: b, root } = this.r, turn = (n: string, x: number, y = 0, z = 0) => b[n]!.rotation.set(x, y, z), m = clamp(speed / 0.25), dead = pose === 'x', at = t - this.since; this.ph += dt * Math.min(speed * 13, 25); const f = this.ph, fright = pose === 'hurt' ? Math.exp(-at * 2) : clamp((speed - 2.4) / 1.5);
    // Standing, it scratches about: down to the ground in quick pecks, then up again for a look round.
    const turnOf = Math.floor(t / 3.4 + this.seed), mood = Math.abs(Math.sin(turnOf * 78.2 + this.seed) * 437.5) % 1, pecks = !dead && m < 0.1 && mood < 0.6; this.down = ease(this.down, pecks ? 1 : 0, Math.min(1, dt * 7)); const d = this.down, peck = d * Math.max(0, Math.sin(t * 9)) * 0.22, look = (1 - d) * (1 - m) * Math.sin(Math.floor(t * 1.4 + this.seed) * 2.7) * 0.7;
    // The head is held still while the body moves on under it, then thrown forward: once a step.
    const nod = Math.sin(f * 2) * 0.22 * m; root.position.y = Math.abs(Math.sin(f)) * 0.008 * m; root.position.x = dead ? this.side : 0; turn('mid', d * 0.42 - fright * 0.12, 0, Math.sin(f) * 0.05 * m); turn('neck', d * 1.05 + peck + nod + fright * 0.35, look * 0.4, 0); turn('head', d * 0.35 - nod * 0.9 - fright * 0.3, look, 0); turn('tail', -d * 0.2 + Math.sin(t * 1.3 + this.seed) * 0.04, 0, 0);
    this.flap = ease(this.flap, fright, Math.min(1, dt * 9)); for (const [n, s] of [['L', 1], ['R', -1]] as const) { const g = f + (s > 0 ? 0 : Math.PI); turn(`wing${n}`, 0, 0, s * this.flap * (0.9 + Math.sin(t * 34) * 0.7)); turn(`leg${n}`, dead ? 0.7 : -Math.cos(g) * 0.55 * m - d * 0.42 + fright * 0.12, 0, 0); turn(`foot${n}`, dead ? 0.6 : Math.max(0, Math.sin(g)) * 0.9 * m, 0, 0); }
  }
}
/** A posable animal of any kind the island has. */
export const animal = (k: string): Actor & { wag?: number } => { const a = k === 'hen' ? new Fowl() : /seal|croc|crab/.test(k) ? new Crawler(k) : new Beastie(k); /* one that walks at somebody's side is painted after the shapes of the hidden, or people show through it */ if (STOCK[k] || k.startsWith('pony')) a.root.traverse((o) => { o.renderOrder = 2; }); return a; };
/** Fetches every animal before the game opens. */
export const warmUp = () => loadBeasts(KINDS);
