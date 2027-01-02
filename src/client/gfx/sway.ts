// Long hair that swings and flies: chains of small bones down the locks, held stiff at the head and loose at the ends, kept out of the body. (Games do it so: spring bones, KawaiiPhysics.)
import { THREE } from './shape.ts';

/** One joint of a lock as it lies combed: x, y, z on the body at rest and how much it goes with the chest. */
export type Joint = [x: number, y: number, z: number, chest: number];
/** How a lock behaves. How hard each piece turns back to the way it was combed below the piece above it (at the root, at the end; 9.8 would be a lock that only hangs), what a metre a second of air does, to a metre a second against the body; how wildly the air beats it; a jump, in metres, after which it starts anew. */
export const LOCK = { /** how much of the air the fringe catches: a few centimetres of hair far less than hair down the back */ brow: 0.1, /** how fast, each second, a lock much shorter than that comes back to where it was combed */ stiff: 12, root: 24, end: 6.5, drag: 1.7, calm: 5, beat: 0.34, /** how much of every jolt of the body, along the ground and up, the hair shares at once instead of lagging behind: a runner's head bounces at five times gravity here */ carry: [0.65, 0.88] as [number, number], /** how far off the back, in metres, the ends may lift in the strongest rush of air: hair is heavy and slides over the back */ lift: 0.022, /** how far to the side the ends may slide over the back, and how far up */ slide: 0.12, rise: 0.02, /** how far a piece may turn from the way it was combed: the cosine of 50 degrees */ bend: 0.64, leap: 1.5, step: 1 / 90, /** metres a second at full wind */ wind: 8, /** the way the grass leans too */ way: [0.97, 0.24] };
/** What the hair may not go into: middles and half sizes of round shapes on the resting body, and whether they go with the chest. */
export const BODY: [at: [number, number, number], half: [number, number, number], chest: boolean][] = [[[0, 1.6, 0.03], [0.083, 0.13, 0.105], false], [[0, 1.45, -0.005], [0.084, 0.14, 0.084], true], [[0, 1.36, -0.005], [0.2, 0.1, 0.085], true], [[0, 1.2, 0.01], [0.175, 0.26, 0.125], true]];
const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), back = [new THREE.Matrix4(), new THREE.Matrix4()], DOWN = new THREE.Vector3(0, -1, 0), tilt = new THREE.Vector3(), side0 = new THREE.Vector3();

/** The long hair of one person. */
export class Locks {
  /** Where each joint is in the world, lock after lock. */ readonly at: THREE.Vector3[][]; private was: THREE.Vector3[][]; private goal: THREE.Vector3[][]; private from: THREE.Vector3[][]; /** how fast the body carried each joint */ private pace: THREE.Vector3[][]; private fresh = true; private left = 0; private t = 0;
  /** How near each joint lies to the middle of each round shape when combed: it is never pushed out further than that. */ private near: number[][][];
  constructor(readonly joints: Joint[][], /** how much further out it lies on a thick coat */ puff = 0, /** how many of the last locks are the fringe */ brow = 0) { const S0 = LOCK;
    const blank = () => joints.map((l) => l.map(() => new THREE.Vector3())); this.at = blank(); this.was = blank(); this.goal = blank(); this.from = blank(); this.pace = blank();
    this.puff = puff; this.short = joints.map((_, i) => (i >= joints.length - brow ? S0.brow : 1));
    this.near = joints.map((l, i) => l.map(([x, y, z]) => BODY.map(([c, h], n) => { const d = Math.hypot((x - c[0]) / h[0], (y - c[1]) / h[1], (z - c[2]) / h[2]); return Math.min(1, d); })));
  }
  /** How much of the air each lock catches: 1, or less for the fringe. */ private short: number[];
  private puff: number;
  /** Moves the locks on by `dt` seconds. `head` and `chest` carry the resting body to where those bones are now, `wind` is in metres a second, `floor` the height of the ground. */
  step(head: THREE.Matrix4, chest: THREE.Matrix4, wind: THREE.Vector3, dt: number, floor = -Infinity) {
    const { joints, at, was, goal, from, pace } = this, S = LOCK; for (let i = 0; i < joints.length; i++) for (let k = 0; k < joints[i]!.length; k++) { const [x, y, z, w] = joints[i]![k]!; from[i]![k]!.copy(goal[i]![k]!); goal[i]![k]!.set(x, y, z).applyMatrix4(head).lerp(v.set(x, y, z).applyMatrix4(chest), w); }
    if (this.fresh || goal[0]![0]!.distanceTo(from[0]![0]!) > S.leap) { this.fresh = false; this.left = 0; for (let i = 0; i < joints.length; i++) for (let k = 0; k < joints[i]!.length; k++) for (const p of [at, was, from]) p[i]![k]!.copy(goal[i]![k]!); for (const l of pace) for (const p of l) p.set(0, 0, 0); return; }
    if (dt <= 0) return; dt = Math.min(dt, 0.1); const n = Math.max(1, Math.round(dt / S.step)), h = dt / n; if (this.left && Math.abs(this.left / h - 1) > 0.01) for (let i = 0; i < at.length; i++) for (let k = 0; k < at[i]!.length; k++) was[i]![k]!.lerp(at[i]![k]!, 1 - h / this.left); this.left = h;
    tilt.copy(DOWN).transformDirection(chest).sub(DOWN).multiplyScalar(-9.8); back[0]!.copy(head).invert(); back[1]!.copy(chest).invert();
    for (let s = 1; s <= n; s++) { this.t += h; for (let i = 0; i < joints.length; i++) for (let k = 0; k < joints[i]!.length; k++) {
      const p = at[i]![k]!, o = was[i]![k]!, to = a.copy(from[i]![k]!).lerp(goal[i]![k]!, s / n); if (!k) { o.copy(p); p.copy(to); continue; }
      const top = at[i]![k - 1]!, long = goal[i]![k]!.distanceTo(goal[i]![k - 1]!); to.sub(v.copy(from[i]![k - 1]!).lerp(goal[i]![k - 1]!, s / n)).add(top);
      // The body carries the hair along; what is left over is how the hair moves on the body, and a change of pace throws it back or forth.
      const u = k / (joints[i]!.length - 1), g0 = goal[i]![k]!, f0 = from[i]![k]!, bx = (g0.x - f0.x) / dt, by = (g0.y - f0.y) / dt, bz = (g0.z - f0.z) / dt, old = pace[i]![k]!, [flat, rise] = S.carry; if (s === 1) { const lag = Math.sqrt(this.short[i]!); o.x += (bx - old.x) * (1 - flat) * h * lag; o.y += (by - old.y) * (1 - rise) * h * lag; o.z += (bz - old.z) * (1 - flat) * h * lag; old.set(bx, by, bz); }
      const vx = (p.x - o.x) / h, vy = (p.y - o.y) / h, vz = (p.z - o.z) / h; p.x += bx * h; p.y += by * h; p.z += bz * h;
      // The air beats each lock in its own time, harder the faster it goes by; the beat runs down the lock.
      const sh = this.short[i]!, rx = (wind.x - bx) * sh, ry = (wind.y - by) * sh, rz = (wind.z - bz) * sh, air = Math.hypot(rx, ry, rz), /* locks that lie side by side move alike, or the hair tears */ own = joints[i]![0]![0] * 14, f = this.t * 7.1 - u * 2.6 + own, e = S.beat * air * S.drag * u, up = (Math.sin(f) + 0.5 * Math.sin(f * 1.83 + own)) * e, side = (Math.sin(f * 0.77 + own) + 0.5 * Math.cos(f * 1.61)) * e, l = Math.hypot(rx, rz) || 1, hold = (S.root + (S.end - S.root) * u) / long;
      b.set((to.x - p.x) * hold + (rx - vx) * S.drag - vx * S.calm + tilt.x - rz / l * side, (to.y - p.y) * hold + (ry - vy) * S.drag - vy * S.calm + tilt.y + up, (to.z - p.z) * hold + (rz - vz) * S.drag - vz * S.calm + tilt.z + rx / l * side);
      o.copy(p); p.x += (vx + b.x * h) * h; p.y += (vy + b.y * h) * h; p.z += (vz + b.z * h) * h; if (this.short[i]! < 1) /* a short lock is stiff: it is drawn back to its place at once, which no spring does without shaking */ p.lerp(to, 1 - Math.exp(-h * S.stiff * (1 - this.short[i]!) * (1.7 - 1.4 * u))); /* stiff where it leaves the scalp, softer towards its end (the user's word) */
      if (s === n) /* the body is where it will be only now */ for (let c = 0; c < BODY.length; c++) { const [mid, half, on] = BODY[c]!; if (!c && sh < 1) { /* a fringe lies on the brow, which is no round shape: it never comes nearer to the middle of the head than it was combed */ v.set(mid[0], mid[1], mid[2]).applyMatrix4(head); v.subVectors(goal[i]![k]!, v).normalize(); const d = (p.x - g0.x) * v.x + (p.y - g0.y) * v.y + (p.z - g0.z) * v.z; if (d < 0) p.addScaledVector(v, -d); continue; } const w = this.puff * (on ? 1 : 0), M = on ? chest : head; v.copy(p).applyMatrix4(back[on ? 1 : 0]!); const x = (v.x - mid[0]) / (half[0] + w), y = (v.y - mid[1]) / (half[1] + w), z = (v.z - mid[2]) / (half[2] + w), d = Math.hypot(x, y, z), least = this.near[i]![k]![c]!; if (d >= least || d < 1e-4) continue; const g = least / d; p.set(mid[0] + x * g * (half[0] + w), mid[1] + y * g * (half[1] + w), mid[2] + z * g * (half[2] + w)).applyMatrix4(M); }
      if (s === n) this.rest(p, goal[i]![k]!, joints[i]!, k, u * u, Math.min(1, air / 12), chest);
      if (p.y < floor) p.y = floor; p.sub(top).setLength(long); /* hair does not stretch, and a lock bends but never folds up */
      to.sub(top).setLength(1); const along = p.dot(to) / long; if (along < S.bend) { p.addScaledVector(to, -along * long); const off = p.length(); if (off > 1e-6) p.multiplyScalar(Math.sqrt(1 - S.bend ** 2) * long / off); p.addScaledVector(to, S.bend * long); } p.add(top);
    } }
  }
  /** Lays joint `k` of a lock that hangs down the back onto it: it may slide to the sides, and up and down, but not come off by more than `LOCK.lift`. What is combed in front of the shoulders swings free. */
  private rest(p: THREE.Vector3, goal: THREE.Vector3, J: Joint[], k: number, loose: number, air: number, chest: THREE.Matrix4) {
    const S = LOCK, [x0, y0, z0, w] = J[k]!, lift = S.lift * loose * air, far = S.slide * loose; if (z0 > -0.03) return; const mid = side0.copy(goal).applyMatrix4(back[1]!).x; v.copy(p).applyMatrix4(back[1]!); if (v.z > 0.02) return;
    const dx = v.x - mid, free = far * 0.6, over = Math.abs(dx) - free; /* softly, so that it never stops at a line */ if (over > 0) v.x = mid + Math.sign(dx) * (free + (far - free) * Math.tanh(over / (far - free))); v.y += (Math.min(v.y, y0 + S.rise * loose) - v.y) * w;
    let j = 1; while (j < J.length - 1 && J[j]![1] > v.y) j++; const A = J[j - 1]!, B = J[j]!, t = Math.min(1, Math.max(0, (A[1] - v.y) / Math.max(1e-4, A[1] - B[1]))), half = BODY[2]![1][0], bend = (x: number) => Math.sqrt(Math.max(0.2, 1 - (x / half) ** 2)), lies = (A[2] + (B[2] - A[2]) * t) * bend(v.x) / bend(x0);
    v.z += (Math.min(lies, Math.max(lies - lift, v.z)) - v.z) * w; p.copy(v.applyMatrix4(chest));
  }
  /** Turns the small bones, which hang on `mesh`, the way the locks lie. Bone k sits at joint k + 1's upper end and turns the hair below it. */
  turn(bones: THREE.Bone[], mesh: THREE.Object3D, head: THREE.Matrix4, chest: THREE.Matrix4, seen: boolean) {
    m.copy(mesh.matrixWorld).invert(); const s = seen ? head.getMaxScaleOnAxis() : 1e-3; let n = 0; const qh = new THREE.Quaternion(), qc = new THREE.Quaternion(), one = new THREE.Vector3(); head.decompose(v, qh, one); chest.decompose(v, qc, one);
    for (let i = 0; i < this.joints.length; i++) { const J = this.joints[i]!, P = this.at[i]!, G = this.goal[i]!; for (let k = 1; k < J.length; k++) {
      a.copy(G[k]!).sub(G[k - 1]!).normalize(); b.copy(P[k]!).sub(P[k - 1]!).normalize(); q.setFromUnitVectors(a, b).multiply(qh.clone().slerp(qc, J[k]![3])); const bone = bones[n++]!; bone.matrix.compose(seen ? P[k]! : G[0]!, q, one.setScalar(s)).premultiply(m); bone.matrixWorldNeedsUpdate = true; } }
  }
}
