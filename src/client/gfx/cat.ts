// How a stray cat rests: upright, as a loaf, curled up, stretched on its side, washing a paw. Its bones are those of every four-legged
// beast (`actors.ts`) with three more in the tail. Rules in design/gdd/stray-cats.md.
import type { Rig } from './flesh.ts';
import { clamp } from '../../sim/rng.ts';

type V3 = [number, number, number];
/** What a resting cat adds to the turn of its bones: how high its body sits, how far it lies to the side, and how far its eyes are shut. */
export interface Rest { y: number; x: number; lid: number }
/** The ways a cat rests; the host names them as the `mode` of a beast. */
export const RESTS = ['sit', 'loaf', 'curl', 'flop', 'wash', 'eat'] as const;
const LEGS = ['FL', 'FR', 'BL', 'BR'] as const;

/** Bends a leg so that its paw stands at a place of the cat's own measure: metres over the ground and before the middle of its body. */
function plant(r: Rig, P: Record<string, V3>, n: (typeof LEGS)[number], Y: number, paw: [y: number, z: number], out = 0) {
  const R = r.rest, hind = n[0] === 'B', hip = R[`up${n}`]!, lo = R[`lo${n}`]!, foot = R.body!.y + (hind ? R.loin!.y : 0) + hip.y + lo.y, pitch = P.body![0], bend = hind ? P.loin![0] : 0; let hy = hip.y, hz = hip.z;
  if (hind) { hy = hip.y * Math.cos(bend) - hip.z * Math.sin(bend) + R.loin!.y; hz = hip.y * Math.sin(bend) + hip.z * Math.cos(bend) + R.loin!.z; }
  const y = Y + hy * Math.cos(pitch) - hz * Math.sin(pitch), z = hy * Math.sin(pitch) + hz * Math.cos(pitch), L1 = Math.hypot(lo.y, lo.z), L2 = Math.hypot(foot, lo.z), r1 = Math.atan2(-lo.z, -lo.y), r2 = Math.atan2(lo.z, foot), dy = paw[0] - y, dz = paw[1] - z, d = clamp(Math.hypot(dy, dz), Math.abs(L1 - L2) + 0.004, L1 + L2 - 0.001);
  const way = Math.atan2(-dz, -dy), q = hind ? 1 : -1, t1 = way + q * Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), t2 = way - q * Math.acos(clamp((L2 * L2 + d * d - L1 * L1) / (2 * L2 * d), -1, 1)), s = n[1] === 'L' ? 1 : -1; P[`up${n}`] = [t1 - r1 - pitch - bend, 0, s * out]; P[`lo${n}`] = [t2 - r2 - (t1 - r1), 0, 0];
}
/** Folds a leg under the body: the upper part, drawn together to `short` of its length as flesh is when it bends, goes down to `low` metres over the ground, `way` 1 forward or -1 back, and the lower part lies flat before it. */
function fold(r: Rig, P: Record<string, V3>, S: Record<string, V3>, n: (typeof LEGS)[number], Y: number, low: number, way: number, short: number, lower = 1, out = 0, dip = 0) {
  const R = r.rest, hind = n[0] === 'B', hip = R[`up${n}`]!, lo = R[`lo${n}`]!, foot = R.body!.y + (hind ? R.loin!.y : 0) + hip.y + lo.y, pitch = P.body![0], bend = hind ? P.loin![0] : 0; let hy = hip.y, hz = hip.z;
  if (hind) { hy = hip.y * Math.cos(bend) - hip.z * Math.sin(bend) + R.loin!.y; hz = hip.y * Math.sin(bend) + hip.z * Math.cos(bend) + R.loin!.z; }
  const y = Y + hy * Math.cos(pitch) - hz * Math.sin(pitch), L1 = Math.hypot(lo.y, lo.z) * short, r1 = Math.atan2(-lo.z, -lo.y), r2 = Math.atan2(lo.z, foot), t1 = -way * Math.acos(clamp((y - low) / L1, -0.3, 0.98)), t2 = -Math.PI / 2 + dip, s = n[1] === 'L' ? 1 : -1, wide = 1 + (1 - short) * 0.35;
  P[`up${n}`] = [t1 - r1 - pitch - bend, 0, s * out]; P[`lo${n}`] = [t2 - r2 - (t1 - r1), 0, 0]; S[`up${n}`] = [1, short, wide]; /* the lower part is turned by about a quarter: what was short above is thick below */ S[`lo${n}`] = [1, lower / wide, 0.72 / short];
}
/** The tail laid round the body towards `side`: `lift` is how far from hanging each joint is raised in the end, `turn` how far it goes round there, about what is upright for that joint. */
const wrap = (P: Record<string, V3>, lift: [number, number, number, number], side: number, turn: V3, tip: number) => { let was = P.body![0] + P.loin![0]; ['tail', 'tail2', 'tail3', 'tail4'].forEach((n, i) => { const l = lift[i]!, a = side * (turn[i] ?? turn[2]!) + (i === 3 ? tip : 0); P[n] = [l - was, a * Math.cos(l), -a * Math.sin(l)]; was = l; }); };
/** Draws the trunk together, as a cat does that sits down on all its paws: the loin shorter and broader, the head close to the shoulders. */
const huddle = (S: Record<string, V3>, long: number, neck: number) => { S.loin = [1.1, 1, long]; S.neck = [1.08, neck, neck]; S.head = [1 / 1.08, 1 / neck, 1 / neck]; };

/** Lays a cat down to one of its rests. `look` is where it turns its head by itself; `seed` makes each lie its own way. */
export function rest(pose: string, r: Rig, P: Record<string, V3>, S: Record<string, V3>, t: number, seed: number, look: number): Rest | null {
  const side = Math.sin(seed * 41) > 0 ? 1 : -1, breath = Math.sin(t * 1.5 + seed), flick = Math.max(0, Math.sin(t * 0.8 + seed)) ** 8 * Math.sin(t * 5) * 0.35, H = r.rest.body!.y, slow = Math.max(0, Math.sin(t * 0.31 + seed * 3)) ** 10; P.loin = [0, 0, 0];
  if (pose === 'sit' || pose === 'wash') {
    const wash = pose === 'wash', Y = H * 0.77, lean = -0.9; P.body = [lean + breath * 0.006, 0, 0]; P.loin = [-0.12, 0, 0]; for (const n of ['BL', 'BR'] as const) fold(r, P, S, n, Y, 0.034, 1, 0.64, 1, 0.22, 0.12); for (const n of ['FL', 'FR'] as const) plant(r, P, n, Y, [-0.01, 0.085]); S.loin = [1.12, 1, 0.95];
    P.neck = [0.42, look * 0.7, 0]; P.head = [0.44, look * 0.5, slow * 0.2]; wrap(P, [1.15, 0.7, 0.45, 0.4], side, [0.9, 0.9, 0.8], flick);
    if (wash) { const lap = Math.sin(t * 8.5), up = Math.max(0, Math.sin(t * 0.55 + seed)) > 0.5 ? 1 : 0, n = side > 0 ? 'FL' : 'FR'; P[`up${n}`] = [-0.42 - up * 0.1 + lap * 0.04, 0, 0]; P[`lo${n}`] = [-1.75 - up * 0.35 + lap * 0.08, 0, -side * 0.35]; P.neck = [0.85 - up * 0.15, side * 0.22, 0]; P.head = [0.5 + lap * 0.1 - up * 0.25, side * 0.12, -side * up * (0.3 + lap * 0.12)]; }
    return { y: Y - H, x: 0, lid: wash ? 0.75 : slow };
  }
  if (pose === 'loaf') {
    const Y = H * 0.36; P.body = [-0.06 + breath * 0.008, 0, 0]; P.loin = [0.06, 0, 0]; huddle(S, 0.8, 0.78); for (const n of ['FL', 'FR'] as const) fold(r, P, S, n, Y, 0.02, -1, 0.8, 0.72, 0, 0.05); for (const n of ['BL', 'BR'] as const) fold(r, P, S, n, Y, 0.03, 1, 0.72, 0.5, 0.05, 0.35);
    P.neck = [0.1 + breath * 0.01, look * 0.5, 0]; P.head = [0.08, look * 0.4, 0]; wrap(P, [0.75, 0.55, 0.45, 0.4], side, [1.1, 0.85, 0.7], flick); return { y: Y - H, x: 0, lid: slow > 0.25 ? 0.1 : 0.95 };
  }
  if (pose === 'curl') {
    const Y = H * 0.36; P.body = [0.02 + breath * 0.012, -side * 0.55, 0]; P.loin = [-0.04, side * 1.3, 0]; huddle(S, 0.85, 0.85); for (const n of ['FL', 'FR'] as const) fold(r, P, S, n, Y, 0.02, -1, 0.7, 0.55, 0, 0.05); for (const n of ['BL', 'BR'] as const) fold(r, P, S, n, Y, 0.045, 1, 0.5, 0.5, 0, 0.3);
    P.neck = [0.85, -side * 0.95, 0]; P.head = [0.35, -side * 0.6, -side * 0.35]; wrap(P, [0.8, 0.6, 0.45, 0.4], side, [1.15, 1, 0.9], flick * 0.3); return { y: Y - H, x: 0, lid: 1 };
  }
  if (pose === 'flop') {
    const up = slow > 0.3 ? 1 : 0; P.body = [0.04, 0, side * 1.42]; P.loin = [0.25 + breath * 0.01, 0, 0]; P.upFL = [-0.75, 0, 0]; P.upFR = [-0.45, 0, 0]; P.loFL = [0.3, 0, 0]; P.loFR = [-0.35, 0, 0]; P.upBL = [-0.4, 0, 0]; P.upBR = [-0.7, 0, 0]; P.loBL = [0.3, 0, 0]; P.loBR = [0.5, 0, 0];
    P.neck = [0.15, -side * up * 0.5, -side * 0.15]; P.head = [0.1, 0, -side * (0.1 + up * 0.5)]; P.tail = [0.5, 0, 0]; P.tail2 = [0.1, 0, 0]; P.tail3 = [0.2 + flick, 0, 0]; P.tail4 = [0.3 + flick, 0, 0]; return { y: -H + 0.062, x: 0, lid: up ? 0.35 : 1 };
  }
  if (pose === 'eat') { const Y = H * 0.74; P.body = [0.16, 0, 0]; P.loin = [0.05, 0, 0]; for (const n of ['BL', 'BR'] as const) plant(r, P, n, Y, [0, -0.1], 0.1); for (const n of ['FL', 'FR'] as const) plant(r, P, n, Y, [0, 0.1]); P.neck = [0.95, 0, 0]; P.head = [0.15 + Math.sin(t * 9) * 0.05, 0, Math.sin(t * 4.5) * 0.12]; wrap(P, [0.6, 0.6, 0.5, 0.4], side, [0.3, 0.3, 0.3], flick); return { y: Y - H, x: 0, lid: 0.3 }; }
  return null;
}
