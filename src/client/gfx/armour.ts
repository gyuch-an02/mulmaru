// The armour of crocodile scales (design/gdd/items-and-crafting.md): plates cut from the hide, laced row above row with leather cord over a lining,
// with four short flaps below the waist. It is laid on the shirt or the jacket that is worn under it, so it fits every body.
import { bumped, G, noise, T, THREE } from './shape.ts';

type V3 = [number, number, number];
/** Metres, on the body as it stands in the model: where the rows begin from below, how wide a plate is and how the flaps hang. */
const CUT = {
  waist: 0.965, rows: [0.965, 1.062, 1.16, 1.258, 1.352], plate: 0.049, lining: 0.006, low: 0.012, high: 0.0075, thick: 0.0055, gap: 0.0016, lap: 0.006,
  half: 0.152, neck: { low: 1.35, top: 1.45, wide: 0.08, back: 1.44 }, open: 0.005, flaps: { rows: 3, tall: 0.078, from: 0.09, to: 1.3, flare: 0.13, lift: 0.013 },
} as const;
const HUE = { plate: '#3a3124', ridge: '#7d683f', edge: '#5a4b31', deep: '#17120c', cord: '#7a4a2c', dark: '#33231a', lining: '#2b2018' } as const;
/** The flaps in the order of their bones: whether it hangs in front, and its side (1 left, -1 right). */
export const FLAPS: [before: boolean, side: 1 | -1][] = [[true, 1], [true, -1], [false, 1], [false, -1]];
/** How far the knots of the net lie apart on which the bones are looked up, metres. */
const NET = 0.024;
/** The middle of the chest from front to back. */
const MID = 0.02;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, t: number) => a + (b - a) * t;
const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5; return x - Math.floor(x); };
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, go = (a: V3, n: V3, d: number): V3 => [a[0] + n[0] * d, a[1] + n[1] * d, a[2] + n[2] * d];

/** What the armour lies on. `keep` says which corners count. */
export interface Under { geo: THREE.BufferGeometry; keep?: (corner: number) => boolean }

/** A map of heights over two coordinates, filled triangle by triangle with the farthest one. */
class Relief {
  cells: Float32Array;
  constructor(readonly u0: number, readonly u1: number, readonly nu: number, readonly v0: number, readonly v1: number, readonly nv: number, readonly round = false) { this.cells = new Float32Array(nu * nv).fill(-9); }
  face(a: V3, b: V3, c: V3) {
    const s = (p: V3): V3 => [(p[0] - this.u0) / (this.u1 - this.u0) * this.nu - 0.5, (p[1] - this.v0) / (this.v1 - this.v0) * this.nv - 0.5, p[2]], [A, B, C] = [s(a), s(b), s(c)], det = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(det) < 1e-9) return;
    for (let y = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))); y <= Math.min(this.nv - 1, Math.max(A[1], B[1], C[1])); y++) for (let x = Math.ceil(Math.min(A[0], B[0], C[0])); x <= Math.max(A[0], B[0], C[0]); x++) {
      if (!this.round && (x < 0 || x >= this.nu)) continue; const p = ((B[0] - x) * (C[1] - y) - (C[0] - x) * (B[1] - y)) / det, q = ((C[0] - x) * (A[1] - y) - (A[0] - x) * (C[1] - y)) / det; if (p < -1e-4 || q < -1e-4 || p + q > 1.0001) continue;
      const i = y * this.nu + ((x % this.nu) + this.nu) % this.nu, h = p * A[2] + q * B[2] + (1 - p - q) * C[2]; if (h > this.cells[i]!) this.cells[i] = h;
    }
  }
  private near(x: number, y: number) { return this.cells[clamp(y, 0, this.nv - 1) * this.nu + (this.round ? ((x % this.nu) + this.nu) % this.nu : clamp(x, 0, this.nu - 1))]!; }
  /** Fills what nothing covered along each row, then draws the surface taut: hollows are bridged, bumps stay. */
  taut(times: number) {
    for (let n = 0; n < 40; n++) { let left = 0; const was = this.cells.slice(); for (let y = 0; y < this.nv; y++) for (let x = 0; x < this.nu; x++) { if (was[y * this.nu + x]! > -8) continue; left++; let s = 0, k = 0; for (const [i, j] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) { if (!this.round && (i < 0 || i >= this.nu) || j < 0 || j >= this.nv) continue; const q = was[j * this.nu + ((i % this.nu) + this.nu) % this.nu]!; if (q > -8) { s += q; k++; } } if (k) this.cells[y * this.nu + x] = s / k; } if (!left) break; }
    for (let n = 0; n < times; n++) { const next = new Float32Array(this.cells.length); for (let y = 0; y < this.nv; y++) for (let x = 0; x < this.nu; x++) { const c = this.near(x, y), m = (this.near(x - 1, y) + this.near(x + 1, y) + this.near(x, y - 1) + this.near(x, y + 1)) / 4; next[y * this.nu + x] = Math.max(c * 0.75 + m * 0.25, m); } this.cells = next; }
  }
  at(u: number, v: number) { const x = (u - this.u0) / (this.u1 - this.u0) * this.nu - 0.5, y = (v - this.v0) / (this.v1 - this.v0) * this.nv - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j; return mix(mix(this.near(i, j), this.near(i + 1, j), a), mix(this.near(i, j + 1), this.near(i + 1, j + 1), a), b); }
}

/** The armour for a body in these clothes. `arms` are the numbers of the bones of both arms, `legs` of the left and right thigh, `hips` that of the hips, `flap` the first of the four of the flaps (`FLAPS`). */
export function armour(under: Under[], arms: Set<number>, legs: [left: number, right: number], hips: number, flap: number): THREE.BufferGeometry {
  const ring = new Relief(-Math.PI, Math.PI, 120, 0.68, 1.34, 66, true), front = new Relief(-0.22, 0.22, 64, 1.22, 1.56, 50), back = new Relief(-0.22, 0.22, 64, 1.22, 1.56, 50), cells = new Map<string, number[]>(), from: { p: V3; w: [number, number][] }[] = [], cell = (p: V3) => p.map((x) => Math.floor(x / 0.04)) as V3;
  for (const { geo, keep } of under) {
    const { position: p, skinIndex: J, skinWeight: W } = geo.attributes as Record<string, THREE.BufferAttribute>, I = geo.index!, arm = (i: number) => { let s = 0; for (let k = 0; k < 4; k++) if (arms.has(J!.getComponent(i, k))) s += W!.getComponent(i, k); return s; }, body = Array.from({ length: p!.count }, (_, i) => arm(i) < 0.5 && (keep?.(i) ?? true)), spot = (i: number): V3 => [p!.getX(i), p!.getY(i), p!.getZ(i)];
    body.forEach((ok, i) => { const at = spot(i); if (!ok || at[1] < 0.66) return; const w: [number, number][] = []; for (let k = 0; k < 4; k++) if (W!.getComponent(i, k) > 0.01) w.push([J!.getComponent(i, k), W!.getComponent(i, k)]); const key = cell(at).join(); (cells.get(key) ?? cells.set(key, []).get(key)!).push(from.push({ p: at, w }) - 1); });
    for (let f = 0; f < I.count; f += 3) {
      const q = [I.getX(f), I.getX(f + 1), I.getX(f + 2)]; if (!q.every((i) => body[i])) continue; const t = q.map(spot) as [V3, V3, V3], turn = t.map((s) => Math.atan2(s[0], s[2] - MID)); if (Math.max(...turn) - Math.min(...turn) > Math.PI) turn.forEach((a, i) => { if (a < 0) turn[i] = a + Math.PI * 2; });
      ring.face(...t.map((s, i): V3 => [turn[i]!, s[1], Math.hypot(s[0], s[2] - MID)]) as [V3, V3, V3]); front.face(...t); back.face(...t.map((s): V3 => [s[0], s[1], -s[2]]) as [V3, V3, V3]);
    }
  }
  ring.taut(6); front.taut(3); back.taut(3);
  const known = new Map<string, [number, number][]>(), knot = (a: number, b: number, c: number): [number, number][] => { const key = `${a},${b},${c}`, p: V3 = [a * NET, b * NET, c * NET], had = known.get(key); if (had) return had; const [x, y, z] = cell(p), near: [number, number][] = []; for (let r = 1; r < 5 && near.length < 4; r++) { near.length = 0; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) for (const n of cells.get([x + i, y + j, z + k].join()) ?? []) { const q = from[n]!.p, d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (near.length === 8 && d >= near[7]![0]) continue; let at = near.length; while (at && near[at - 1]![0] > d) at--; near.splice(at, 0, [d, n]); if (near.length > 8) near.pop(); } } const sum = new Map<number, number>(); for (const [d, n] of near) for (const [b, w] of from[n]!.w) { const at = b; sum.set(at, (sum.get(at) ?? 0) + w * (arms.has(b) ? 0.5 : 1) / (d + 0.01)); } const all = [...sum.values()].reduce((t, x) => t + x, 0) || 1, out = [...sum].map(([b, w]): [number, number] => [b, w / all]); known.set(key, out); return out; };
  /** Between the knots of a net the bones change evenly, so that a scale and the lining under it move as one. */
  const bones = (p: V3): [number, number][] => { const q = p.map((x) => x / NET) as V3, f = q.map(Math.floor) as V3, sum = new Map<number, number>(); for (let n = 0; n < 8; n++) { const o = [n & 1, (n >> 1) & 1, n >> 2], w = o.reduce((t, e, k) => t * (e ? q[k]! - f[k]! : 1 - q[k]! + f[k]!), 1); if (w > 1e-4) for (const [b, x] of knot(f[0] + o[0]!, f[1] + o[1]!, f[2] + o[2]!)) sum.set(b, (sum.get(b) ?? 0) + x * w); } return [...sum]; };

  // How much of the cloth in front goes with the thigh at each height, evened out: a flap that bent otherwise would sink into it.
  const LOW = 0.68, STEP = 0.01, share = Array.from({ length: 32 }, () => [0, 0] as [number, number]); for (const { p, w } of from) if (p[2] > 0.06 && p[1] < 1) { const q = share[clamp(Math.round((p[1] - LOW) / STEP), 0, 31)]!; q[0] += w.reduce((t, [b, x]) => t + (legs.includes(b) ? x : 0), 0); q[1]++; }
  let bend = share.map(([a, n], i) => (n ? a / n : ease(0.97, 0.8, LOW + i * STEP))); for (let n = 0; n < 12; n++) bend = bend.map((x, i) => (x * 2 + bend[Math.max(0, i - 1)]! + bend[Math.min(31, i + 1)]!) / 4);
  const thigh = (y: number) => { const x = clamp((y - LOW) / STEP, 0, 30.999), i = Math.floor(x); return mix(bend[i]!, bend[i + 1]!, x - i); };
  const P: number[] = [], C: number[] = [], U: number[] = [], J: number[] = [], W: number[] = [], I: number[] = [], tint = Object.fromEntries(Object.entries(HUE).map(([k, c]) => [k, new THREE.Color(c)])) as Record<keyof typeof HUE, THREE.Color>, had = new THREE.Color();
  /** `hard` is 1 on scale and 0 on leather. `side` is the flap a corner belongs to, counted from 1. */
  const put = (p: V3, c: THREE.Color, hard: number, id: number, side = 0) => {
    let w = bones(p); const leg = w.reduce((t, [b, x]) => t + (legs.includes(b) ? x : 0), 0), all = w.reduce((t, [, x]) => t + x, 0) || 1; if (side) { const k = (FLAPS[side - 1]![0] ? thigh(p[1]) : Math.max(leg / all, ease(CUT.waist, 0.82, p[1]))) * ease(CUT.waist + 0.01, CUT.waist - 0.03, p[1]); /* in front as the cloth of the thigh bends */ w = [[hips, 1 - k], [flap + side - 1, k]]; } else if (leg) w = [...w.filter(([b]) => !legs.includes(b) && b !== hips), [hips, leg + (w.find(([b]) => b === hips)?.[1] ?? 0)]]; w.sort((a, b) => b[1] - a[1]); w = w.slice(0, 4); const s = w.reduce((t, [, x]) => t + x, 0) || 1;
    for (let k = 0; k < 4; k++) { J.push(w[k]?.[0] ?? 0); W.push((w[k]?.[1] ?? 0) / s); } P.push(...p); C.push(c.r, c.g, c.b); U.push(hard, id); return P.length / 3 - 1;
  };
  type Sheet = (u: number, v: number) => V3;
  const facing = (s: Sheet, u: number, v: number): V3 => { const e = 0.02, a = sub(s(u + e, v), s(u - e, v)), b = sub(s(u, v + e), s(u, v - e)); return unit(cross(a, b)); };
  const grid = (nu: number, nv: number, corner: (i: number, j: number) => number) => { const at: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) at.push(corner(i, j)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = at[j * (nu + 1) + i]!, b = at[j * (nu + 1) + i + 1]!, c = at[(j + 1) * (nu + 1) + i]!, d = at[(j + 1) * (nu + 1) + i + 1]!; I.push(a, b, d, a, d, c); } };
  /** A cord through these places. */
  const cord = (L: V3[], r: number, c: THREE.Color, side = 0, sides = 4, shut = false) => {
    const rows: number[][] = []; let a: V3 | null = null; L.forEach((p, i) => { const d = unit(sub(L[shut ? (i + 1) % L.length : Math.min(i + 1, L.length - 1)]!, L[shut ? (i - 1 + L.length) % L.length : Math.max(i - 1, 0)]!)); a = a ? unit(go(a, d, -(a[0] * d[0] + a[1] * d[1] + a[2] * d[2]))) : unit(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1])); const b = cross(a, d), ring: number[] = []; for (let k = 0; k < sides; k++) { const t = k / sides * Math.PI * 2; ring.push(put(go(go(p, a, Math.cos(t) * r), b, Math.sin(t) * r), c, 0, i * 0.37, side)); } rows.push(ring); });
    if (shut) rows.push(rows[0]!); for (let i = 1; i < rows.length; i++) for (let k = 0; k < sides; k++) { const [p, q] = [rows[i - 1]!, rows[i]!], n = (k + 1) % sides; I.push(p[k]!, p[n]!, q[n]!, p[k]!, q[n]!, q[k]!); }
  };
  let count = 0;
  /** One scale on a sheet: a slab with worn round corners and a keel down its middle, the lower end standing off over the row below. */
  const plate = (s: Sheet, u0: number, u1: number, v0: number, v1: number, wide: number, tall: number, side = 0) => {
    const id = ++count, AT = [0, 0.07, 0.28, 0.5, 0.72, 0.93, 1], UP = [0, 0.06, 0.27, 0.5, 0.74, 0.94, 1], gap = CUT.gap / wide * (u1 - u0), lap = CUT.lap / tall, keel = 0.0045 + rnd(id) * 0.003, lean = (rnd(id + 9) - 0.5) * 0.05, tone = 0.82 + rnd(id + 3) * 0.36;
    grid(AT.length - 1, UP.length - 1, (i, j) => {
      const a = AT[i]!, b = UP[j]!, rim = i === 0 || j === 0 || i === AT.length - 1 || j === UP.length - 1, corner = (i < 1 || i > 5) && (j < 1 || j > 5) ? 0.13 : 0, x = mix(a, 0.5, corner) + lean * (b - 0.5), y = mix(b, 0.5, corner * 0.6), u = mix(u0 + gap, u1 - gap, clamp(x, 0, 1)), v = mix(v0 - lap * 0.2, v1 - lap * 1.1, y) + (rnd(id + 5) - 0.5) * 0.04, n = facing(s, clamp(u, u0, u1), clamp(v, 0.04, 0.96));
      const crest = Math.exp(-(((a - 0.5) / 0.13) ** 2)) * Math.max(0, 1 - ((b - 0.48) / 0.46) ** 2), h = mix(CUT.low, CUT.high, b) + (rim ? -0.003 : CUT.thick - 0.001 + keel * crest);
      had.copy(tint.plate).lerp(tint.deep, rim ? 0.75 : i === 2 || i === 4 ? 0.3 : 0).lerp(tint.deep, !rim && j === 5 ? 0.35 : 0).lerp(tint.ridge, crest * 0.75).lerp(tint.edge, !rim && (i === 1 || i === 5 || j === 1) ? 0.5 : 0).multiplyScalar(tone); return put(go(s(u, v), n, h), had, 1, id, side);
    });
  };
  /** A staple of cord from one row into the next, or over the edge of two plates. */
  const staple = (s: Sheet, u: number, v0: number, v1: number, side = 0) => cord([0, 0.2, 0.8, 1].map((t, i) => { const v = mix(v0, v1, t); return go(s(u, v), facing(s, u, clamp(v, 0.04, 0.96)), [0.006, 0.0172, 0.0172, 0.006][i]!); }), 0.0028, tint.cord, side, 3);
  const lining = (s: Sheet, nu: number, nv: number, side = 0) => { for (const back of side ? [0, 1] : [0]) grid(nu, nv, (i, j) => { const u = i / nu, v = j / nv; return put(go(s(back ? 1 - u : u, v), facing(s, clamp(back ? 1 - u : u, 0.02, 0.98), clamp(v, 0.04, 0.96)), CUT.lining - (side ? 0.0045 : 0) - back * 0.003), tint.lining, 0, j, side); }); };
  /** The seam under a row, all along it. */
  const seam = (s: Sheet, v: number, n: number, r: number, side = 0, c = tint.dark, off = 0.0125) => cord(Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return go(s(u, v), facing(s, clamp(u, 0.02, 0.98), clamp(v, 0.04, 0.96)), off); }), r, c, side);

  const waist = (a: number, y: number): V3 => { const r = ring.at(a, y); return [Math.sin(a) * r, y, MID + Math.cos(a) * r]; };
  // Places round the body that lie one plate apart, from the opening in front round to it again.
  const N = 720, way = [0]; for (let i = 1; i <= N; i++) way.push(way[i - 1]! + Math.hypot(...sub(waist(i / N * Math.PI * 2, 1.12), waist((i - 1) / N * Math.PI * 2, 1.12)))); const long = way[N]!, turn = (m: number) => { const d = clamp(m, CUT.open, long - CUT.open); let lo = 0, hi = N; while (hi - lo > 1) { const q = (lo + hi) >> 1; if (way[q]! <= d) lo = q; else hi = q; } return (lo + (d - way[lo]!) / (way[hi]! - way[lo]!)) / N * Math.PI * 2; };
  /** The top of the third row: lower under the arms. */
  const armhole = (a: number) => { const b = a > Math.PI ? Math.PI * 2 - a : a; return R3 - 0.06 * ease(0.95, 1.35, b) * ease(2.3, 1.9, b); }, R3 = CUT.rows[3];
  const round = Math.max(14, Math.round(long / CUT.plate / 2) * 2), R = CUT.rows; for (let r = 0; r < 3; r++) {
    const s: Sheet = (u, v) => { const a = turn(u * long); return waist(a, mix(R[r]!, r === 2 ? armhole(a) : R[r + 1]!, v)); }, tall = R[r + 1]! - R[r]!; lining(s, 48, 3); seam(s, 0.0, 56, r ? 0.0032 : 0.0055, 0, tint.dark, r ? 0.0125 : 0.011); if (r === 2) seam(s, 1, 56, 0.0032);
    for (let i = 0; i < round; i++) { plate(s, i / round, (i + 1) / round, 0, 1, long / round, tall); if (r) staple(s, (i + (i < round / 2 ? 1 : 0)) / round - (i < round / 2 ? 0.1 : -0.1) / round, 0.13, -0.15); }
  }
  const strip: Sheet = (u, v) => { const y = mix(R[0]!, 1.345, v), a = (u - 0.5) * 0.16; return y < 1.25 ? waist(a, y) : [a * 0.17, y, mix(waist(a, 1.25)[2], front.at(a * 0.17, y), ease(1.25, 1.27, y))]; }; grid(2, 10, (i, j) => put(go(strip(i / 2, j / 10), [0, 0, 1], CUT.lining - 0.002), tint.lining, 0, j)); // nothing white shows through the slit in front
  // Over the chest and the back up to the shoulders: each column climbs its own side until the two meet on the ridge.
  const N2 = CUT.neck, ridge = (x: number): number => { let y = Math.abs(x) < 0.11 ? ridge(0.112) + (0.11 - Math.abs(x)) * 0.04 : 1.5; if (Math.abs(x) < 0.11) return y; while (y > 1.36 && front.at(x, y) + back.at(x, y) < 0.05) y -= 0.002; return y; }, neck = (y: number, before: boolean) => (before ? Math.max(CUT.open, N2.wide * clamp((y - N2.low) / (N2.top - N2.low)) ** 0.85) : 0.0015);
  const tops = new Map<number, number>(), top = (x: number) => { const k = Math.round(x * 200); if (!tops.has(k)) tops.set(k, ridge(k / 200)); const k2 = k + (x * 200 > k ? 1 : -1); if (!tops.has(k2)) tops.set(k2, ridge(k2 / 200)); return mix(tops.get(k)!, tops.get(k2)!, Math.abs(x * 200 - k)); };
  const wall = (x: number, y: number, before: boolean): V3 => [x, y, before ? front.at(x, y) : -back.at(x, y)];
  for (const before of [true, false]) for (const side of [-1, 1]) {
    // u runs so that the sheet faces outwards: from the wearer's right to their left in front, the other way behind.
    const across = (u: number, y: number) => { const t = (side > 0) === before ? u : 1 - u; return side * mix(neck(y, before), CUT.half, t); };
    const low: Sheet = (u, v) => { const y = mix(R[3]!, R[4]!, v); return wall(across(u, y), y, before); };
    // The upper row follows the cloth over the shoulder by its length, not by its height.
    const high: Sheet = (u, v) => { const x0 = across(u, R[4]!), x1 = mix(before ? N2.wide : 0, CUT.half, (side > 0) === before ? u : 1 - u), Y = Math.min(top(side * x1), before ? 9 : mix(N2.back, 9, ease(N2.wide - 0.02, N2.wide + 0.3, x1))), y = mix(R[4]!, Y, Math.sin(clamp(v, -0.2, 1) * Math.PI / 2) * 0.55 + 0.45 * v), x = mix(x0, across(u, y), clamp(v * 3)); return wall(x, y, before); };
    const n = 3; for (const [s, tall] of [[low, R[4]! - R[3]!], [high, 0.115]] as const) { lining(s, 9, 6); for (let i = 0; i < n; i++) { plate(s, i / n, (i + 1) / n, 0, s === high ? 0.97 : 1, CUT.plate, tall); staple(s, (i + 0.5) / n, 0.12, -0.13); } seam(s, 0, 10, 0.0032); }
    const edge = (u: number): V3[] => [low, high].flatMap((s) => [0, 0.25, 0.5, 0.75, ...(s === high ? [1] : [])].map((v) => go(s(u, v), facing(s, clamp(u, 0.05, 0.95), clamp(v, 0.04, 0.96)), 0.01))); cord(edge(0), 0.0048, tint.dark); cord(edge(1), 0.0048, tint.dark);
    if (before) { /* leather over the shoulder, laced to both halves */
      const over = (u: number, v: number): V3 => { const x = side * mix(N2.wide + 0.004, CUT.half - 0.002, u), y = top(x), t = Math.sin(v * Math.PI); return [x, y + t * 0.007 - (1 - t) * 0.006, mix(front.at(x, y - 0.012), -back.at(x, y - 0.012), v) + (v < 0.5 ? 1 : -1) * (1 - t) * 0.012]; };
      grid(5, 6, (i, j) => put(over(side > 0 ? i / 5 : 1 - i / 5, j / 6), tint.dark, 0, j)); for (let i = 0; i < 4; i++) for (const k of [0, 1]) cord([0.34, 0.2, -0.06].map((v, n) => { const q = over((i + 0.5) / 4, clamp(k ? 1 - v : v)); return [q[0], q[1] + [0.001, 0.005, -0.012][n]!, q[2] + (k ? -1 : 1) * [0, 0.004, 0.004][n]!]; }), 0.0028, tint.cord, 0, 3);
    }
  }
  // Under the arms the two halves are bound off.
  for (const side of [-1, 1]) { const A = Array.from({ length: 9 }, (_, i) => waist(side * mix(0.9, 2.35, i / 8), armhole(mix(0.9, 2.35, i / 8)))); cord(A.map((p) => go(p, unit([p[0], 0, p[2] - MID]), 0.01)), 0.0055, tint.dark); }
  // Four flaps, each going with its own thigh.
  const F = CUT.flaps, hem = (a: number, y: number): V3 => { const d = Math.max(0, CUT.waist - y), hang = ring.at(a, CUT.waist) + F.flare * d, lie = ring.at(a, y) + 0.004, near = Math.max(0, 0.05 - Math.abs(hang - lie)), r = Math.max(hang, lie) + near * near * 5 /* no crease where the thigh pushes it out */ + F.lift * ease(0, 0.03, d); return [Math.sin(a) * r, y, MID + Math.cos(a) * r]; };
  for (const [no, [before, side]] of FLAPS.entries()) {
    const from0 = before ? F.from : Math.PI - F.from, to = before ? F.to : Math.PI - F.to, [a0, a1] = [side * from0, side * to].sort((a, b) => a - b) as [number, number];
    for (let r = 0; r < F.rows; r++) { const y1 = CUT.waist - r * F.tall, s: Sheet = (u, v) => hem(mix(a0, a1, u), y1 - F.tall * (1 - v)), n = 4, wide = Math.hypot(...sub(s(1, 0.5), s(0, 0.5))) / n; lining(s, 12, 5, no + 1); seam(s, 0, 9, r === F.rows - 1 ? 0.0045 : 0.0032, no + 1); for (let i = 0; i < n; i++) { plate(s, i / n, (i + 1) / n, 0, 1, wide, F.tall, no + 1); staple(s, (i + 0.5) / n, r ? 1.16 : 1.1, r ? 0.85 : 0.88, no + 1); } }
    for (const u of [a0, a1]) cord(Array.from({ length: 8 }, (_, i) => { const y = CUT.waist - F.tall * F.rows * i / 7, p = hem(u, y); return go(p, unit([p[0], 0, p[2] - MID]), 0.008); }), 0.0045, tint.dark, no + 1);
  }
  // Three bows of cord hold it shut in front.
  for (const y of [1.335, 1.16, 0.985]) {
    const z = Math.max(waist(0, Math.min(y, 1.3))[2], front.at(0, y)) + 0.021, at = (x: number, h: number, d = 0): V3 => [x, y + h, z + d]; cord([at(-0.03, 0.002, -0.012), at(-0.012, 0.001, 0), at(0.012, -0.001, 0), at(0.03, 0.002, -0.012)], 0.0034, tint.cord, 0, 5);
    for (const s of [-1, 1]) { cord(Array.from({ length: 11 }, (_, i) => { const t = i / 10 * Math.PI * 2; return at(s * (0.019 * (1 - Math.cos(t))), 0.0095 * Math.sin(t) + 0.004 * (1 - Math.cos(t)) - 0.0015 * (1 - Math.cos(t)) ** 2, 0.003); }), 0.0026, tint.cord, 0, 5); cord([at(0, 0, 0.003), at(s * 0.008, -0.014, 0.002), at(s * 0.016, -0.034, -0.002), at(s * 0.019, -0.055, -0.003)], 0.0026, tint.cord, 0, 5); }
    cord([at(0, 0.006, 0.002), at(0.001, 0, 0.0055), at(0, -0.006, 0.002)], 0.0045, tint.cord, 0, 6);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I); g.computeVertexNormals(); g.userData.own = true; return g;
}

const mats = new Map<number, THREE.Material>();
/** Rough horn that shines a little where it is worn, and the leather it is laced with. */
export function armourMat(wear: number): THREE.Material {
  const had = mats.get(wear); if (had) return had; const m = new THREE.MeshStandardNodeMaterial({ side: THREE.FrontSide }), p = T.positionGeometry.toVarying('vCut'), hard = T.uv().x, one = T.uv().y, tone = T.attribute('color', 'vec3'), near = T.smoothstep(0.004, 0.001, p.fwidth().length()); m.shadowSide = THREE.BackSide;
  const q = p.add(T.vec3(one.mul(0.37), 0, 0)), lump = noise(q.mul(T.vec3(70, 62, 70))), fine = noise(q.mul(260)).mul(near), crack = noise(q.mul(T.vec3(95, 80, 95))).abs().oneMinus().pow(9).mul(near);
  let c: any = tone.mul(lump.mul(0.22).add(fine.mul(0.3)).add(1)).mul(crack.mul(0.42).mul(hard).oneMinus()); if (wear) c = T.mix(c, c.mul(T.vec3(0.72, 0.6, 0.45)), noise(p.mul(14)).mul(0.5).add(0.5).clamp().mul(wear / 4));
  m.normalNode = bumped(T.positionView, T.normalView, lump.mul(0.0011).add(fine.mul(0.0005)).sub(crack.mul(0.0007)).mul(hard).add(fine.mul(0.0003))); m.roughnessNode = T.mix(T.float(0.88), lump.mul(0.16).add(0.55), hard); m.colorNode = c; m.emissiveNode = c.mul(T.mix(T.float(0.12), T.float(0.03), G.night)); mats.set(wear, m); return m;
}
