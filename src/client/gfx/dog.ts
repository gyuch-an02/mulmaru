// How the dog holds herself when she is not going anywhere: sitting, lying, being petted, playing, shaking. Her paws stay where they stand while the body moves over them.
import { clamp, lerp } from '../../sim/rng.ts';
import { glance } from './gait.ts';
import type { Rig } from './flesh.ts';
import { THREE, vec, type V3 } from './shape.ts';

/** What she does at one moment. Angles in radians, lengths in metres from how she stands. */
interface Pose {
  /** moves the body: aside, up, ahead */ at: V3; body: V3; loin: V3; neck: V3; head: V3; tail: V3; tip: V3; /** ears laid back, and lifted off the head */ ear: V3; /** how far the mouth is open, 0 to 1, and how far the tongue is out */ jaw: V3;
  /** each paw from where it stands at rest: apart, up, ahead */ FL: V3; FR: V3; BL: V3; BR: V3;
  /** hind legs folded under (0 or 1); legs hanging free instead of standing: fore, hind */ fold: V3;
}
const LEGS = ['FL', 'FR', 'BL', 'BR'] as const;
/** Seconds of each still thing she thinks of, one after another. */
const IDEA = 6.5;
/** How quickly a part follows, and how much it swings on: the body is heavy, ears and tail are not. */
const PACE: Partial<Record<keyof Pose, [w: number, damp: number]>> = { at: [7.5, 0.95], body: [7.5, 0.95], loin: [7.5, 0.9], neck: [9, 0.85], head: [11, 0.8], tail: [9, 0.6], tip: [8, 0.35], ear: [15, 0.4], jaw: [16, 1], fold: [8, 1] };
/** Legs hanging free as she lies on her back: hip and knee, fore and hind. */
const SLACK = { F: [-0.55, 1.75], B: [-0.75, 1.15] } as const;
const stand = (): Pose => ({ at: [0, 0, 0], body: [0, 0, 0], loin: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], tail: [0.12, 0, 0], tip: [0, 0, 0], ear: [0, 0, 0], jaw: [0, 0, 0], FL: [0, 0, 0.02], FR: [0, 0, -0.02], BL: [0, 0, -0.03], BR: [0, 0, 0.02], fold: [0, 0, 0] });
/** On her haunches, the forelegs straight, the tail along the ground. */
const sit = (): Pose => ({ ...stand(), at: [0, -0.108, 0], body: [-0.478, 0, 0], neck: [0.3, 0, 0], head: [0.12, 0, 0], tail: [0.72, 0.25, 0], tip: [0.12, 0.1, 0], FL: [0, 0, -0.02], FR: [0, 0, -0.03], BL: [0.035, 0, 0.23], BR: [0.035, 0, 0.23], fold: [1, 0, 0] });
/** Flat on the chest with the forelegs out, resting on one hip. */
const lie = (): Pose => ({ ...stand(), at: [0, -0.25, 0], body: [-0.05, 0, 0], loin: [0, 0.06, 0.2], neck: [0.06, 0, 0], head: [0.02, 0, 0], tail: [0, 0.6, 0], tip: [0.15, 0.3, 0], FL: [0.015, 0.02, 0.31], FR: [0, 0.02, 0.27], BL: [0.1, 0.02, 0.2], BR: [0.02, 0.02, 0.17], fold: [1, 0, 0] });

/** What of the world matters to how she holds herself. */
export interface Mind { pose: string; speed: number; /** how glad she is, 0 to 1 */ wag: number; wade: number; /** the head of whoever is near, in the world */ heed: THREE.Vector3 | null; /** the hour of the day */ hour: number }

export class Manners {
  /** How much of this is seen: 0 while she walks, 1 when she stands still. */ much = 0;
  private r: Rig; private now = stand(); private v: Pose = Object.fromEntries(Object.keys(stand()).map((k) => [k, [0, 0, 0]])) as unknown as Pose;
  private pose = ''; private before = ''; private since = 0; private wet = 0; private heat = 0; private seed: number; private tongue: THREE.Object3D | undefined; private m = new THREE.Matrix4(); private p = vec(0, 0, 0);
  constructor(r: Rig, seed = Math.random() * 9) { this.r = r; this.seed = seed; this.tongue = r.bones.jaw?.children.find((o) => o.name === 'tongue'); }

  /** Lays her bearing over the walk the bones hold already. */
  update(t: number, dt: number, mind: Mind) {
    const { pose, speed, wag, wade } = mind; if (pose !== this.pose) { this.before = this.pose; this.pose = pose; this.since = t; }
    const still = speed < 0.3 && wade < 0.42; this.much = clamp(this.much + (still ? dt / 0.28 : -dt / 0.2)); if (this.much === 0) { this.now = stand(); for (const k of Object.keys(this.v) as (keyof Pose)[]) this.v[k] = [0, 0, 0]; }
    this.heat = clamp(this.heat + (speed > 3.5 ? dt / 9 : -dt / 26)); if (wade > 0.3) this.wet = 1.9; else if (this.wet > 0 && still) this.wet -= dt;
    const want = this.think(t, mind), quick: Partial<Pose> = {}; const shake = pose === 'shake' ? t - this.since - (this.before === 'belly' ? 1.05 : 0.35) : this.wet > 0 && this.wet < 1.6 ? 1.6 - this.wet : -1; if (shake > 0 && shake < 1.5) this.shudder(t, shake / 1.5, want, quick);
    this.beat(t, mind, quick);
    // The mouth: open and panting when warm or glad.
    const pant = Math.max(clamp(this.heat * 1.4), pose === 'pet' || pose === 'bow' ? 0.7 : 0, wag * 0.6); if (pant > 0.15 && !want.jaw[0]) { want.jaw = [pant * 0.75, pant, 0]; const b = Math.sin(t * lerp(15, 21, this.heat)) * pant; quick.jaw = [b * 0.1, 0, 0]; quick.body = plus(quick.body, [b * 0.006, 0, 0]); quick.head = plus(quick.head, [b * 0.012, 0, 0]); }
    const n = Math.max(1, Math.ceil(dt * 90)), h = Math.min(dt, 0.1) / n; for (const k of Object.keys(want) as (keyof Pose)[]) { const [w, d] = PACE[k] ?? [10, 0.95], x = this.now[k], v = this.v[k], to = want[k]; for (let i = 0; i < 3; i++) for (let j = 0; j < n; j++) { v[i]! += (w * w * (to[i]! - x[i]!) - 2 * d * w * v[i]!) * h; x[i]! += v[i]! * h; } }
    if (this.much > 0) this.lay(quick); this.mouth(quick, speed);
  }

  /** The bearing she is moving towards. */
  private think(t: number, { pose, wag, heed, hour }: Mind): Pose {
    const at = t - this.since, look = glance(t, this.seed), idle = Math.sin(t * 0.7 + this.seed), breath = Math.sin(t * 2.4) * 0.012, slot = Math.floor(t / IDEA + this.seed), idea = Math.abs(Math.sin(slot * 78.2 + this.seed) * 437.5) % 1, into = (t / IDEA + this.seed - slot) * IDEA; let q: Pose, eyes = 0.4;
    if (pose === 'lie') {
      q = lie(); const night = hour > 21 || hour < 5; if (at > (night ? 14 : 45)) { // Asleep, curled up with the nose to the tail.
        q.at = [0, -0.262, 0]; q.body = [0, 0.32, 0.3]; q.loin = [0.12, -0.62, 0.1]; q.neck = [0.95, 0.75, 0]; q.head = [0.1, 0.35, 0.25]; q.tail = [-0.1, 1.15, 0]; q.tip = [0.1, 0.8, 0]; q.FL = [0, 0.02, 0.14]; q.FR = [-0.03, 0.02, 0.1]; q.BL = [0.02, 0.02, 0.26]; q.BR = [0, 0.02, 0.24]; const dream = Math.max(0, Math.sin(t * 0.21 + this.seed)) ** 20; q.FL[2] += Math.sin(t * 13) * 0.02 * dream; q.ear[2] = Math.sin(t * 11) * 0.3 * dream; q.body[0] += breath * 0.8; return q; }
      if (at > 13) { q.neck = [0.86 + breath, look * 0.1, 0]; q.head = [-0.62, look * 0.12, 0.06]; if (idea > 0.6 && into < 2.6) { q.neck[0] -= 0.35; q.head[0] += 0.3; } else eyes = 0; } else q.neck[0] += breath;
    } else if (pose === 'sit' || pose === 'pet' || pose === 'eat') {
      q = sit(); q.neck[0] += breath; q.at[0] = idle * 0.006; if (pose === 'pet') return this.fondled(t, at, q); if (pose === 'eat') return this.eats(t, at, q);
      if (idea < 0.12) { /* nose in the wind */ q.neck[0] -= 0.2; q.head = [-0.35 + Math.sin(t * 9) * 0.02, look * 0.4, 0]; eyes = 0; }
      else if (idea < 0.22 && into < 3.4 && at > 2) { this.scratch(t, into, q); eyes = 0; }
      else if (idea < 0.31 && into < 2) { const y = Math.sin(clamp(into / 2) * Math.PI); q.jaw = [y * 1.7, y * 0.5, 0]; q.head[0] -= y * 0.3; q.ear[0] = -0.5 * y; eyes = 0; }
      else if (idea < 0.5) { q.head[2] = into < 3 ? 0.36 * Math.sign(idle || 1) : 0; eyes = 1; } else if (idea < 0.75) eyes = 1;
    } else if (pose === 'belly') return this.rolls(t, at);
    else if (pose === 'bow') { // Elbows down, rump up: come and play. Then a hop aside and down again.
      q = stand(); const side = Math.floor(at / 0.95) % 2 ? 1 : -1; if (at % 0.95 > 0.16) { q.at = [side * 0.03, -0.134, -0.02]; q.body = [0.53, side * 0.1, 0]; q.neck = [-0.62, 0, 0]; q.head = [-0.1, 0, side * 0.12]; q.FL = [0.05, 0, 0.29]; q.FR = [0.05, 0, 0.27]; } else { q.at = [0, 0.03, 0]; q.FL = [0, 0.05, 0.12]; q.FR = [0, 0.05, 0.12]; } q.tail = [1.05, 0, 0]; q.tip = [0.4, 0, 0]; q.ear = [0.15, 0, 0.2]; eyes = 0.8;
    } else if (pose === 'dig') { // The chest low between the hind feet, the nose over the hole; every so often she stops to smell it.
      q = stand(); const sniff = at % 1.9 > 1.35; q.at = [0, -0.075, -0.05]; q.body = [0.3, 0, 0]; q.neck = [0.62, 0, 0]; q.head = [sniff ? 0.32 : 0.1, 0, 0]; q.tail = [0.75, 0, 0]; q.tip = [0.3, 0, 0]; q.BL = [0.045, 0, -0.03]; q.BR = [0.045, 0, 0.02]; q.FL = [0, 0, 0.1]; q.FR = [0, 0, 0.1]; return q;
    } else if (pose === 'bark') { q = stand(); q.at = [0, -0.02, 0.02]; q.body = [-0.03, 0, 0]; q.neck = [-0.1, 0, 0]; q.head = [-0.06, 0, 0]; q.tail = [0.85, 0, 0]; q.tip = [0.35, 0, 0]; q.ear = [0.2, 0, 0.12]; q.FL[0] = q.FR[0] = 0.02; q.FL[2] = 0.05; eyes = 0; }
    else if (pose === 'shake' && this.before === 'belly' && at < 0.55) q = lie();
    else { q = stand(); q.at = [idle * 0.008, 0, idle * 0.006]; q.body[0] = breath; if (pose !== 'shake' && idea < 0.3 && at > 1) { q.neck = [0.85, look * 0.35, 0]; q.head = [0.25, 0, 0]; eyes = 0; } }
    // She looks at her person as far as her neck turns, and else about her.
    const to = heed && eyes ? this.r.root.worldToLocal(this.p.copy(heed)) : null, yaw = to ? Math.atan2(to.x, to.z) : 0, seen = to && Math.abs(yaw) < 1.9 && to.length() < 6 ? eyes : 0, high = to ? Math.atan2(to.y - 0.62 - q.at[1] * 0.6, Math.hypot(to.x, to.z)) : 0; const turn = lerp(look * 0.75, clamp(yaw, -1.25, 1.25), seen);
    q.neck[1] += turn * 0.5; q.head[1] += turn * 0.5; q.neck[0] -= clamp(high, -0.2, 0.7) * 0.3 * seen; q.head[0] -= clamp(high, -0.2, 0.7) * 0.5 * seen; if (wag > 0.3) { q.ear[0] = -0.3 * wag; q.tail[0] += 0.12 * wag; } return q;
  }

  /** Being petted: she stretches up into the hand, tilts and rubs her head on it, and offers a paw. */
  private fondled(t: number, at: number, q: Pose): Pose {
    const rub = Math.sin(t * 2.6), on = clamp(at / 0.5), paw = at % 5.2 > 1.7 && at % 5.2 < 2.9, tilt = Math.sin(t * 1.3 + 0.5); q.neck = [lerp(0.3, 0.1 - rub * 0.07, on), tilt * 0.16 * on, tilt * 0.14 * on]; q.head = [lerp(0.12, -0.12 - rub * 0.13, on), tilt * 0.12 * on, tilt * 0.34 * on]; q.body[2] = tilt * 0.05 * on; q.at[0] = tilt * 0.02 * on; q.at[2] = 0.02 * on; q.ear = [-0.55 * on, 0, -0.12 * on]; q.tail[1] = 0;
    if (paw) { q.FR = [-0.03, 0.2 + Math.sin(t * 5) * 0.015, 0.15]; q.body[2] -= 0.05; q.at[0] += 0.015; } return q;
  }
  /** Takes what is held out to her and chews it. */
  private eats(t: number, at: number, q: Pose): Pose { const got = at > 0.9; q.at[2] = got ? 0 : 0.03; q.neck = [got ? 0.34 : 0.62, 0, 0]; q.head = [got ? 0.12 : 0.05, 0, got ? Math.sin(t * 2.2) * 0.12 : 0]; q.jaw = [got ? 0.28 + Math.sin(t * 13) * 0.28 : at > 0.45 ? 0.7 : 0.1, at > 2 ? 0.5 : 0, 0]; q.ear[0] = -0.15; return q; }
  /** A hind foot goes at the ear, the head bent down to it. */
  private scratch(t: number, into: number, q: Pose) { const go = into > 0.45 && into < 2.9; q.body[2] = -0.2; q.at[0] = -0.03; q.loin = [0, 0.12, -0.1]; q.neck = [0.42, 0.42, 0.2]; q.head = [0.28, 0.3, 0.42]; q.BL = go ? [0.08, 0.3 + Math.sin(t * 30) * 0.045, 0.4 + Math.cos(t * 30) * 0.03] : q.BL; }
  /** First down, then over on her back with the paws in the air, wriggling. */
  private rolls(t: number, at: number): Pose {
    const q = lie(); if (at < 0.55) return q; const w = Math.sin(t * 5.2), u = Math.sin(t * 2.1); q.at = [0, -0.14, 0]; q.body = [0, w * 0.07, 2.62 + u * 0.12]; q.loin = [-0.12, -w * 0.12, u * 0.14]; q.neck = [0.72, w * 0.2, 0]; q.head = [-0.55, w * 0.22, 0.2]; q.tail = [0.35, 0, 0]; q.tip = [0.1, 0, 0]; q.ear = [-0.4, 0, 0.5]; q.jaw = [0.55, 0.9, 0]; q.fold = [0, 1, 1]; return q;
  }
  /** Shaking herself: it starts at the head and runs out through the tail. */
  private shudder(t: number, k: number, q: Pose, quick: Partial<Pose>) {
    const w = (lag: number) => Math.sin(t * 28 - lag) * Math.sin(clamp(k * 1.35 - lag * 0.16) * Math.PI); for (const n of LEGS) q[n][0] += 0.03; q.at[1] -= 0.015; q.neck[0] += 0.22; q.ear[2] += 0.35 * Math.sin(k * Math.PI);
    quick.head = [0, w(0) * 0.18, w(0) * 0.62]; quick.neck = [0, 0, w(0.35) * 0.3]; quick.body = [0, 0, w(0.9) * 0.24]; quick.loin = [0, 0, w(1.5) * 0.24]; quick.tail = [0, w(2.1) * 0.7, 0]; quick.tip = [0, w(2.7) * 0.6, 0]; quick.ear = [0, 0, w(0.5) * 0.7];
  }
  /** What is too quick for the weight of the body: wagging, digging, barking. */
  private beat(t: number, { pose, wag }: Mind, quick: Partial<Pose>) {
    const at = t - this.since, glad = pose === 'pet' || pose === 'belly' ? Math.max(wag, clamp(at / 0.6) * 0.8) : pose === 'bow' ? 1 : pose === 'eat' ? 0.5 : pose === 'dig' ? 0.6 : pose === 'bark' ? 0.15 : wag, w = t * lerp(4, 15, glad), wide = pose === 'lie' && at > 13 ? 0 : (pose === 'bark' ? 0.02 : 0.06) + glad * 0.62;
    quick.tail = plus(quick.tail, [0, Math.sin(w) * wide, 0]); quick.tip = plus(quick.tip, [0, Math.sin(w - 1.1) * wide * 0.7, 0]); if (glad > 0.3) { /* the whole rear goes with it */ quick.loin = plus(quick.loin, [0, -Math.sin(w - 0.4) * 0.075 * glad, 0]); quick.body = plus(quick.body, [0, Math.sin(w - 0.4) * 0.028 * glad, 0]); }
    if (pose === 'dig' && at % 1.9 < 1.35) for (const [n, o] of [['FL', 0], ['FR', Math.PI]] as const) { const c = t * 19 + o; quick[n] = [0, Math.max(0, Math.sin(c)) * 0.11, Math.cos(c) * 0.12]; quick.body = plus(quick.body, [0, Math.sin(c) * (o ? 0 : 0.05), 0]); }
    if (pose === 'bark') { /* two barks, a breath */ const c = (at % 1.6) / 0.24, k = c < 2 ? Math.max(0, Math.sin((c % 1) * Math.PI)) ** 0.7 : 0; quick.jaw = [k * 1.25, 0, 0]; quick.head = [-0.3 * k, 0, 0]; quick.neck = [-0.12 * k, 0, 0]; quick.at = [0, 0.012 * k, -0.03 * k]; quick.body = plus(quick.body, [-0.05 * k, 0, 0]); quick.ear = [0, 0, 0.35 * k]; }
    if (pose === 'belly' && at > 1) for (const [i, n] of LEGS.entries()) quick[n] = [0, 0, Math.sin(t * (i < 2 ? 4.3 : 3.1) + i * 1.9) * 0.22];
  }

  /** Sets the bones: the body where it is going, then every leg bent so its paw stays on its place. */
  private lay(quick: Partial<Pose>) {
    const { bones: b, rest } = this.r, k = this.much * this.much * (3 - 2 * this.much), of = (n: keyof Pose): V3 => plus(this.now[n], quick[n] ?? [0, 0, 0]), turn = (n: string, x: number, y: number, z: number) => { const o = b[n]; if (o) o.rotation.set(lerp(o.rotation.x, x, k), lerp(o.rotation.y, y, k), lerp(o.rotation.z, z, k)); };
    const at = of('at'), ear = of('ear'); this.r.root.position.y = lerp(this.r.root.position.y, 0, k); b.body!.position.set(rest.body!.x + at[0] * k, rest.body!.y + at[1] * k, rest.body!.z + at[2] * k); for (const n of ['body', 'loin', 'neck', 'head', 'tail', 'tip'] as const) turn(n, ...of(n)); turn('earL', ear[0], 0, ear[2]); turn('earR', ear[0], 0, -ear[2]);
    b.body!.updateMatrix(); b.loin!.updateMatrix(); const [fold, slackF, slackB] = this.now.fold, tall = rest.body!.y;
    for (const n of LEGS) {
      const hind = n[0] === 'B', s = n[1] === 'L' ? 1 : -1, hip = rest[`up${n}`]!, lo = rest[`lo${n}`]!, base = hind ? rest.loin! : vec(0, 0, 0), up = tall + base.y + hip.y, [px, py, pz] = of(n); this.m.copy(b.body!.matrix); if (hind) this.m.multiply(b.loin!.matrix);
      const v = this.p.set(hip.x + s * px, py, base.z + hip.z + pz).applyMatrix4(this.m.invert()).sub(hip), L1 = Math.hypot(lo.y, lo.z), r1 = Math.atan2(-lo.z, -lo.y), L2 = Math.hypot(up + lo.y, lo.z), r2 = Math.atan2(lo.z, up + lo.y), full = Math.max(v.length(), 0.05), out = Math.asin(clamp(v.x / full, -0.9, 0.9)), d = clamp(full, Math.abs(L1 - L2) + 0.01, L1 + L2 - 0.002), way = Math.atan2(-v.z, -v.y);
      const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), c = Math.acos(clamp((L2 * L2 + d * d - L1 * L1) / (2 * L2 * d), -1, 1)), q = hind ? 1 - 2 * clamp(fold!) : -1, t1 = way + q * a, t2 = way - q * c, free = clamp(hind ? slackB! : slackF!), [sh, sk] = hind ? SLACK.B : SLACK.F;
      turn(`up${n}`, lerp(t1 - r1, sh + pz, free), 0, lerp(out, s * (hind ? 0.42 : 0.16), free)); turn(`lo${n}`, lerp(t2 - r2 - (t1 - r1), sk - pz * 0.8, free), 0, 0);
    }
  }
  /** The jaw and the tongue, which move also while she runs. */
  private mouth(quick: Partial<Pose>, speed: number) {
    const { jaw } = this.r.bones; if (!jaw) return; const run = clamp((speed - 3) / 2) * 0.5, open = clamp(Math.max(0, this.now.jaw[0] + (quick.jaw?.[0] ?? 0), run), 0, 1.8), out = clamp(Math.max(this.now.jaw[1], run * 1.6)); jaw.rotation.x = open * 0.3; if (this.tongue) { this.tongue.visible = open > 0.12 && out > 0.05; this.tongue.scale.set(1, 1, lerp(0.35, 1, out)); }
  }
  /** Where in the world a hand of someone before her goes, `side` 1 for their left: on her head, on her belly, or held out to her mouth. */
  touch(t: number, side: 1 | -1, out: THREE.Vector3): THREE.Vector3 | null {
    const { bones: b } = this.r, s = Math.sin(t * 2.6), on = (n: string, x: number, y: number, z: number) => b[n]!.localToWorld(out.set(x, y, z)); this.r.root.updateWorldMatrix(true, true);
    if (this.pose === 'eat') return side < 0 ? on('head', 0, -0.04, 0.27) : null; if (this.pose === 'belly') return on('body', side * -0.05, -0.13, side * 0.09 + Math.sin(t * 5.2 + side) * 0.07);
    if (this.pose !== 'pet') return null; return side < 0 ? on('head', 0.015, 0.115 - Math.max(0, -s) * 0.05, 0.03 - (s + 1) * 0.075) : on('head', -0.075, -0.035 + Math.sin(t * 5.2) * 0.02, -0.005 + Math.cos(t * 5.2) * 0.02);
  }
}
const plus = (a: V3 | undefined, b: V3): V3 => (a ? [a[0] + b[0], a[1] + b[1], a[2] + b[2]] : b);
