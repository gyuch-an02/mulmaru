// The island: height, regions, lakes, ruins and everything that grows. A pure function of the seed, so the
// server and every player build the same land and only changes to it travel over the network.
import { AVENUE, CAPE, DEEP, LANDING, LAY, LEDGES, MARSH, MAX_WOODS, MINE, PERSIMMON, SWAPS, PROPS, PROP_TRIES, REGIONS, RELIEF, RESORT, RIVERS, SIGHT, STANDS, islesOf, regionsOf, type Isle, type Region, type Stand } from './data.ts';
import { beyond, hides, lift } from './resort.ts';
import { clamp, hash, lerp, noise2, rng, step } from './rng.ts';
import { inGrotto } from './tideland.ts';
import { CLEARS, PLANTS, RUINS_OF, SHAPES, SPOTS, TALLS, WILDS } from './shapes.ts';
import { clears, villageTrees, type Ruin, type Village } from './village.ts';
import { cleared, paved, planted, settleSeep } from './spring.ts';
import { into, outOf } from './turn.ts';
import { deepAt, DEEPS, floorAt, LEVELS, lodes } from './deep.ts';

export const SIZE = 3072, CHUNK = 64, /** Squares of the map a side, by which it is uncovered. */ CELLS = SIZE / SIGHT.cell;
const CELL = 4, /** The square the main island is made in, before the sea around it and its isles are added. */ INNER = 2048;
/** Metres between the points a lake's water is measured at. */
export const POOL = 2;

export interface Lake { x: number; z: number; r: number; y: number; hot?: boolean; ice: boolean; /** The way it runs, for a stream. */ flow?: Bend; /** Where the water stands, once the land has settled. */ pool?: Pool }
/** A lake's own small grid, `n` points a side and POOL metres apart from its corner `x`, `z`: 1 where the ground lies under its water. */
export interface Pool { x: number; z: number; n: number; wet: Uint8Array }
/** One point of a stream: where, how high the water stands, half its width, and the way it runs. */
export interface Bend { x: number; z: number; y: number; w: number; dx: number; dz: number }
export interface Place { id: string; kind: 'wreck' | 'cabin' | 'tower' | 'mine' | 'camp' | 'bones' | 'icewreck' | 'cave' | 'spring' | /** the cave that the tide shuts */ 'grotto' | /** a house of the village */ 'home' | 'school' | /** the house of the farm isle since lay 4 */ 'farmhouse'; name: string; x: number; z: number; y: number; ry: number }
export interface PropAt { id: string; kind: string; x: number; y: number; z: number; ry: number; s: number }

/** Open meadows of tall golden reed: centre and radius. */
export const FIELDS: [number, number, number][] = [[-150, 610, 95], [190, 610, 80], [330, 400, 85], [400, 40, 70]];

/** Size of a building's flat floor, half width and half depth, with the door in the middle of +z. */
export const CABIN = { w: 2.6, d: 2.1, door: 0.62 };

/** The same for a house of the village. */
export const HOME = { w: 3.5, d: 2.1, door: 0.62 };
/** The same for the farmhouse. */
export const FARMHOUSE = { w: 3, d: 2.1, door: 0.62 };
/** The size of a house one can go into, by the kind of place. */
export const roomOf = (kind: string) => (kind === 'cabin' ? CABIN : kind === 'home' ? HOME : kind === 'farmhouse' ? FARMHOUSE : null);

/** Ground made level for a house someone builds: metres from its middle that lie flat, and where the old slope is whole again. The flat reaches past the walls by more than one square of the drawn ground. */
export const PAD = { flat: 4.6, rim: 8 }, /** and the smaller one of a lean-to */ PATCH = { flat: 2.4, rim: 5.5 };
/** The same for a cave, whose mouth is wide. */
export const CAVE = { w: 3.1, d: 2.7, door: 1.15 };

const made = new Map<string, Land>();
/** The island of a seed, built once. It never changes, so everyone may share it; who levels ground on it asks for a copy of their `own`. */
export function landOf(seed: number, lay = LAY): Land { const k = `${seed}_${lay}`; let l = made.get(k); if (!l) { l = new Land(seed, lay); made.set(k, l); } return l; }

/** The number of an isle's region. */
const groundOf = (o: Isle) => REGIONS.findIndex((g) => g.id === (o.region ?? o.id));
/** The isle this spot belongs to and how far, 0 to 1. */
function isleNear(isles: Isle[], x: number, z: number): { region: number; k: number } | null { for (const o of isles) { const k = step(o.r * 1.9, o.r * 1.35, Math.hypot(o.x - x, o.z - z)); if (k > 0) return { region: groundOf(o), k }; } return null; }

export class Land {
  /** Points of the ground a side, and metres from its middle to its edge. */ n = INNER / CELL + 1; private half = INNER / 2;
  h = new Float32Array(this.n * this.n); region = new Uint8Array(this.n * this.n);
  lakes: Lake[] = []; /** Streams from their springs to the sea. */ readonly rivers: Bend[][] = []; private wet = new Map<number, [number, number]>(); readonly places: Place[] = []; readonly shore: { x: number; z: number; ry: number }[] = [];
  start = { x: 0, z: 0 }; /** The village on its isle, where the sea has one. */ village: Village | null = null; /** the small spring of the pine cape */ seep?: { x: number; z: number };
  private chunks = new Map<string, PropAt[]>(); private nz; private warp;
  readonly seed: number; readonly lay: number; /** The isles around it. */ readonly isles: Isle[]; /** The regions as this island has them, in the order of REGIONS. */ readonly regions: Region[];
  constructor(seed: number, lay = LAY) {
    this.seed = seed; this.lay = lay; this.isles = islesOf(lay); this.regions = regionsOf(lay);
    this.nz = noise2(hash(seed, 1)); this.warp = noise2(hash(seed, 2));
    for (let j = 0; j < this.n; j++) for (let i = 0; i < this.n; i++) { const [y, r] = this.raw(i * CELL - this.half, j * CELL - this.half); this.h[j * this.n + i] = y; this.region[j * this.n + i] = r; }
    this.addLakes(); this.addPlaces(); if (lay > 1) this.addRivers(); if (lay > 2) this.openPits(); for (const l of this.lakes) this.settle(l); if (lay > 3) this.seep = settleSeep(this); this.lakes = this.lakes.filter((l) => l.y - this.at(l.x, l.z) > 0.6); this.findShore(); this.widen(); this.avenue = this.layAvenue();
  }
  /** Lets a lake find its level: water runs out over the lowest place in its bank, and lies only where it can be reached from the middle. */
  private settle(l: Lake) {
    const m = Math.ceil(l.r * 1.25 / POOL), n = m * 2 + 1, x = l.x - m * POOL, z = l.z - m * POOL, y = Float32Array.from({ length: n * n }, (_, k) => this.at(x + (k % n) * POOL, z + Math.floor(k / n) * POOL)), mid = m * n + m, side = [1, -1, n, -n, n + 1, n - 1, 1 - n, -1 - n], edge = (k: number) => k % n === 0 || k % n === n - 1 || k < n || k >= n * (n - 1);
    /** Every point reached from the middle under this level, or null when the water runs away over the bank. */
    const fill = (level: number) => { const wet = new Uint8Array(n * n), todo = [mid]; wet[mid] = 1; while (todo.length) { const k = todo.pop()!; if (edge(k)) return null; for (const d of side) if (!wet[k + d] && y[k + d]! < level) { wet[k + d] = 1; todo.push(k + d); } } return wet; };
    let wet = fill(l.y), low = y[mid]!, high = l.y; if (!wet) { for (let i = 0; i < 9; i++) { const q = (low + high) / 2, w = fill(q); if (w) { low = q; wet = w; } else high = q; } l.y = low; } l.pool = { x, z, n, wet: wet ?? new Uint8Array(n * n) };
  }
  /** Whether a lake's water, or its bank within `pad` metres, is at this spot. */
  private holds(l: Lake, x: number, z: number, pad = 0): boolean {
    if (Math.hypot(l.x - x, l.z - z) > l.r * 1.25 + pad) return false; const p = l.pool; if (!p) return Math.hypot(l.x - x, l.z - z) < l.r + pad; const u = (x - p.x) / POOL, v = (z - p.z) / POOL, a = Math.ceil(pad / POOL), i0 = Math.max(0, Math.floor(u) - a), i1 = Math.min(p.n - 1, Math.floor(u) + 1 + a), j1 = Math.min(p.n - 1, Math.floor(v) + 1 + a);
    for (let j = Math.max(0, Math.floor(v) - a); j <= j1; j++) for (let i = i0; i <= i1; i++) if (p.wet[j * p.n + i]) return true; return false;
  }
  /** Lowers the rim of every hollow that can be fallen into but not climbed out of. */
  private openPits() {
    const y = new Float32Array(this.n * this.n), deep = new Uint8Array(this.n * this.n), home = this.cell(this.start.x, this.start.z), can = (a: number, b: number) => y[a]! > -3 && y[b]! > -3 && (deep[a]! > 0 || (y[b]! - y[a]!) / CELL < 1);
    const flood = (ok: (a: number, b: number) => boolean) => { const seen = new Uint8Array(this.n * this.n), todo = [home]; seen[home] = 1; while (todo.length) { const k = todo.pop()!; for (const d of [1, -1, this.n, -this.n]) { const q = k + d; if (q < 0 || q >= this.n * this.n || seen[q] || !ok(k, q)) continue; seen[q] = 1; todo.push(q); } } return seen; };
    for (let n = 0; n < 12; n++) {
      for (let k = 0; k < this.n * this.n; k++) { const x = (k % this.n) * CELL - this.half, z = Math.floor(k / this.n) * CELL - this.half; y[k] = this.at(x, z); deep[k] = y[k]! < -1 ? 1 : 0; } for (const l of this.lakes) if (!l.ice) this.each(l.x, l.z, l.r, (k) => { if (l.y - y[k]! > 1) deep[k] = 1; });
      const to = flood(can), back = flood((a, b) => can(b, a)), rim = new Set<number>(); for (let k = this.n * 4; k < this.n * (this.n - 4); k++) if (to[k] && !back[k]) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) rim.add(k + j * this.n + i); if (!rim.size) return;
      const next = [...rim].map((k) => [k, (this.h[k - 1]! + this.h[k + 1]! + this.h[k - this.n]! + this.h[k + this.n]! + this.h[k]!) / 5] as const); for (const [k, v] of next) this.h[k] = v;
    }
  }

  // Weight of each region at a point: distance to its centres with ragged borders.
  private weights(x: number, z: number) {
    const wx = x + this.warp.fbm(x * 0.006, z * 0.006, 3) * 110, wz = z + this.warp.fbm(x * 0.006 + 40, z * 0.006, 3) * 110; let best = 1e9, k = 0;
    const d = REGIONS.map((g, i) => { let m = 1e9; for (const [a, b] of g.at) m = Math.min(m, Math.hypot(wx - a, wz - b)); if (m < best) { best = m; k = i; } return m; });
    let sum = 0; const w = d.map((v) => { const e = Math.exp(-(v - best) / 38); sum += e; return e; }); return { w: w.map((e) => e / sum), k };
  }
  private raw(x: number, z: number): [number, number] {
    const { nz } = this, a = Math.atan2(z, x), r = Math.hypot(x, z), rim = 800 + nz.fbm(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6, 4) * 330 + nz.fbm(x * 0.0046 + 20, z * 0.0046, 3) * 250 + nz.fbm(x * 0.014, z * 0.014, 3) * 60;
    const s = Math.min(rim, 965) - r, { w, k } = this.weights(x, z), [coast, palm, marsh, forest, ridge, summit, ice] = w as [number, number, number, number, number, number, number];
    if (s < -4) return [Math.max(-24, s * lerp(0.075, 0.035, marsh) - 0.3 + nz.fbm(x * 0.02, z * 0.02, 3) * 1.6), k];
    const beach = lerp(26, 10, clamp(ridge + ice + forest * 0.5)), into = Math.max(0, s - beach), cliff = clamp(ridge * 1.1 + ice * 0.7 + forest * 0.4 + summit);
    let y = lerp(-0.6, 1.9, step(-4, beach, s)) + step(0, 16, into) * lerp(1.6, 7, cliff) + Math.min(into, 500) * 0.012;
    const hills = nz.fbm(x * 0.008, z * 0.008, 5), fine = nz.fbm(x * 0.03, z * 0.03, 3), inn = step(0, 90, into);
    y += inn * (coast * (hills * 9 + 3) + palm * (hills * 6 + 1) + forest * (hills * 26 + 11) + ice * (hills * 9 + 3)) + step(0, 40, into) * fine * lerp(3.4, 1, marsh);
    y += step(0, 160, into) * (ridge * (Math.max(0, nz.ridge(x * 0.0065, z * 0.0065, 5)) * 58 + 4) + summit * (Math.max(0, nz.ridge(x * 0.0055 + 7, z * 0.0055, 5)) * 105 + 26));
    if (this.lay > 2 && into > 0) {
      // Hills stand apart with level valley floors between them, spurs run off them, and in places the shore breaks off as a bluff.
      let big = 0, spur = 0, bluff = 0; REGIONS.forEach((g, i) => { big += (RELIEF.hills[g.id] ?? 0) * w[i]!; spur += (RELIEF.spurs[g.id] ?? 0) * w[i]!; bluff += (RELIEF.bluff[g.id] ?? 0) * w[i]!; });
      let calm = 1; for (const [a, b, q] of RELIEF.calm) calm = Math.min(calm, step(q * 0.75, q * 1.7, Math.hypot(x - a, z - b))); for (const [a, b, q] of FIELDS) calm = Math.min(calm, lerp(RELIEF.field, 1, step(q * 0.65, q * 1.3, Math.hypot(x - a, z - b))));
      const swell = nz.fbm(x * 0.0052 + 330, z * 0.0052, 3), up = step(-0.12, 0.42, swell); let more = step(0, 70, into) * (up * big + clamp(nz.ridge(x * 0.0085 + 90, z * 0.0085, 3) - 0.25) * spur * (0.35 + up)) + step(0, 9, into) * step(0.08, 0.3, nz.fbm(x * 0.0062 + 710, z * 0.0062, 2)) * bluff;
      for (const [a, b, q, high, hollow] of RELIEF.peaks) { const d = Math.hypot(x - a, z - b) * (1 + swell * 0.5) / q; if (d < 1) more = Math.max(more, step(0, 30, into) * (step(1, 0.12, d) * high - step(0.3, 0.1, d) * hollow)); }
      y += more * calm;
    }
    if (this.lay > 1 && into > 30) {
      // Ledges come and go along a hillside, so there is always a way around them.
      const cut = REGIONS.reduce((t, g, i) => t + (LEDGES.share[g.id] ?? 0) * w[i]!, 0) * step(0.02, 0.2, nz.fbm(x * 0.009 + 210, z * 0.009, 3)) * step(30, 60, into) * (this.lay > 2 ? RELIEF.ledges : 1);
      if (cut > 0.01) { const q = (y + fine * 1.5) / LEDGES.high, f = Math.floor(q); y = lerp(y, (f + step(0.5 - LEDGES.riser, 0.5 + LEDGES.riser, q - f) * 0.86 + (q - f) * 0.14) * LEDGES.high, cut * 0.85); }
    }
    if (marsh > 0.02) { const c = Math.abs(nz.fbm(x * 0.012 + 60, z * 0.012, 3)), wet = this.lay >= MARSH.lay, low = (wet ? MARSH.base : 1.1) + fine * 0.9 - step(0.085, 0.015, c) * (wet ? 3.4 : 2.2); y = lerp(y, low, marsh * step(4, 30, s)); }
    return [y, k];
  }

  /** The number of the ground point nearest to a spot. */
  cell(x: number, z: number) { const i = clamp(Math.round((x + this.half) / CELL), 0, this.n - 1), j = clamp(Math.round((z + this.half) / CELL), 0, this.n - 1); return j * this.n + i; }
  each(x: number, z: number, r: number, f: (k: number, d: number, px: number, pz: number) => void) {
    const a = Math.ceil(r / CELL), ci = Math.round((x + this.half) / CELL), cj = Math.round((z + this.half) / CELL);
    for (let j = cj - a; j <= cj + a; j++) for (let i = ci - a; i <= ci + a; i++) { if (i < 0 || j < 0 || i >= this.n || j >= this.n) continue; const px = i * CELL - this.half, pz = j * CELL - this.half, d = Math.hypot(px - x, pz - z); if (d <= r) f(j * this.n + i, d, px, pz); }
  }
  private addLakes() {
    const spots: [number, number, number, boolean?][] = [[-70, 560, 20], [330, 540, 17], [560, 380, 13], [-90, 330, 30], [210, 120, 24], [-350, 170, 26], [-560, -60, 22], [430, -60, 14, true], [560, -300, 12, true], [-140, -120, 24], [120, -480, 22], [-330, -520, 18]];
    for (const [sx, sz, r, hot] of spots) {
      // Settle into the lowest ground nearby so the water does not stand on a slope.
      let x = sx, z = sz, low = 1e9; for (let dz = -48; dz <= 48; dz += 12) for (let dx = -48; dx <= 48; dx += 12) { let m = 0, top = -1e9, bot = 1e9; for (let a = 0; a < 8; a++) { const v = this.h[this.cell(sx + dx + Math.cos(a) * r, sz + dz + Math.sin(a) * r)]!; m += v / 8; top = Math.max(top, v); bot = Math.min(bot, v); } const cost = (top - bot) * 2 + m * 0.1 + (bot < 2.4 ? 60 : 0); if (cost < low) { low = cost; x = sx + dx; z = sz + dz; } }
      const ring: number[] = []; for (let a = 0; a < 16; a++) ring.push(this.h[this.cell(x + Math.cos(a / 16 * 6.283) * r * 1.15, z + Math.sin(a / 16 * 6.283) * r * 1.15)]!); ring.sort((a, b) => a - b); const y = Math.max(1.4, ring[4]!);
      this.each(x, z, r * 2, (k, d, px, pz) => { const rr = r * (1 + this.nz.n(px * 0.06, pz * 0.06) * 0.28), bowl = y - 2.4 * step(rr, rr * 0.45, d), rim = y + 0.35 + Math.max(0, d - rr) * 0.05; this.h[k] = lerp(d < rr ? bowl : rim, this.h[k]!, step(rr * 1.02, r * 2, d)); });
      this.lakes.push({ x, z, r: r * 1.35, y, hot, ice: this.regionAt(x, z).temp < 0 });
    }
    if (this.lay >= MARSH.lay) for (const [x, z, r] of MARSH.meres) {
      this.each(x, z, r * 1.75, (k, d, px, pz) => {
        const rr = r * (1 + this.nz.fbm(px * 0.022 + 50, pz * 0.022, 3) * 0.55), m = this.nz.fbm(px * 0.05 + 300, pz * 0.05, 3), isle = d < 7 ? 0 : step(MARSH.islets, MARSH.islets + 0.14, m), bed = MARSH.level - lerp(MARSH.shoal, MARSH.deep, d < 7 ? 1 : step(0.06, -0.22, m));
        this.h[k] = lerp(lerp(bed, MARSH.level + MARSH.isle * (0.5 + m), isle), lerp(MARSH.level + 0.3 + Math.max(0, m) * 0.5, this.h[k]!, step(rr * 1.12, r * 1.75, d)), step(rr * 0.9, rr * 1.02, d));
      });
      this.lakes.push({ x, z, r: r * 1.35, y: MARSH.level, ice: false });
    }
  }
  /** Walks outward from the middle until the ground is `h` high. */
  private toShore(angle: number, h: number) { let r = 1010; const c = Math.cos(angle), s = Math.sin(angle); while (r > 200 && this.at(c * r, s * r) < h) r -= 2; return { x: c * r, z: s * r }; }
  private addPlaces() {
    const S = Math.PI / 2, edge = this.lay > 2 ? 34 : 19, add = (id: string, kind: Place['kind'], name: string, x: number, z: number, ry = 0) => {
      const y = kind === 'wreck' || kind === 'icewreck' ? this.at(x, z) : Math.max(id === 'stilt' && this.lay >= MARSH.lay ? MARSH.level + 0.4 : 1.8, this.at(x, z)); if (kind !== 'wreck' && kind !== 'icewreck' && kind !== 'bones') this.each(x, z, edge, (k, d) => { this.h[k] = lerp(y, this.h[k]!, step(7, edge, d)); });
      this.places.push({ id, kind, name, x, z, y, ry });
    };
    const w = this.toShore(S * 1.03, 0.35), near = this.toShore(S * 0.94, 3.2), tip = this.toShore(0.62, 3.4), north = this.toShore(-S * 0.92, 3), iw = this.toShore(-S * 1.22, 0.2), bn = this.toShore(-S * 0.66, 2);
    add('wreck', 'wreck', '난파선', w.x, w.z, -0.9); add('camp', 'camp', '버려진 야영지', -190, 470, 0.4); add('fisher', 'cabin', '어부의 집', near.x, near.z - 14, 0.2);
    add('hunter', 'cabin', '사냥꾼의 집', -30, 190, -0.3); add('wood', 'cabin', '벌목꾼의 집', -430, -20, 0.5); add('stilt', 'cabin', '습지의 집', -610, 330, 0.8);
    add('light', 'tower', '남쪽 등대', tip.x - 6, tip.z - 6, -0.6); add('north', 'tower', '북쪽 등대', north.x, north.z + 8, 0.1); add('mine', 'mine', '폐광', 520, -190, 0.2); add('hut', 'cabin', '산장', -120, -330, 0.1);
    add('ice', 'icewreck', '얼음에 갇힌 배', iw.x, iw.z, 2.2); add('bones', 'bones', '고래 무덤', bn.x, bn.z, 0.6); add('ridge', 'cabin', '광부의 집', 455, -110, -0.4);
    // Caves open downhill, on the steepest ground near where each is meant to be.
    const cave = (id: string, name: string, cx: number, cz: number) => { let best = -1, x = cx, z = cz; for (let dz = -60; dz <= 60; dz += 12) for (let dx = -60; dx <= 60; dx += 12) { const a = cx + dx, b = cz + dz, y = this.at(a, b); if (y < 4 || this.lakeAt(a, b, 14) || this.places.some((p) => Math.hypot(p.x - a, p.z - b) < 45)) continue; const s = Math.hypot(this.at(a + 6, b) - this.at(a - 6, b), this.at(a, b + 6) - this.at(a, b - 6)) / 12, v = s > 0.55 ? 0.55 - s : s; if (v > best) { best = v; x = a; z = b; } } add(id, 'cave', name, x, z, Math.atan2(this.at(x - 6, z) - this.at(x + 6, z), this.at(x, z - 6) - this.at(x, z + 6))); };
    cave('cove', '파도 동굴', 210, 690); cave('den', '곰굴', -330, 90); cave('windcave', '바람 동굴', 610, -330); cave('icecave', '얼음 동굴', -270, -300);
    // The first steps are on dry sand beside the wreck.
    let r = Math.hypot(w.x, w.z) - 12; const a = Math.atan2(w.z, w.x) + 0.012; while (r > 100 && this.at(Math.cos(a) * r, Math.sin(a) * r) < 1.3) r -= 1; this.start = { x: Math.cos(a) * r, z: Math.sin(a) * r };
  }
  // Water finds its way: the sea floods inland over the lowest ground first, and every cell remembers where it was reached from. Followed back, that is the bed of a stream.
  private addRivers() {
    const S = 8, n = INNER / S + 1, back = new Int32Array(n * n).fill(-2), top = new Float32Array(n * n), heap: [number, number][] = [], at = (k: number) => [(k % n) * S - this.half, Math.floor(k / n) * S - this.half] as const;
    const push = (c: number, k: number) => { let i = heap.push([c, k]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p]![0] <= c) break; heap[i] = heap[p]!; i = p; } heap[i] = [c, k]; };
    const pop = () => { const out = heap[0]!, last = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1]![0] < heap[c]![0]) c++; if (heap[c]![0] >= last[0]) break; heap[i] = heap[c]!; i = c; } heap[i] = last; } return out; };
    const kept = [...this.places, this.start], far = (x: number, z: number) => (kept.some((p) => Math.hypot(p.x - x, p.z - z) < RIVERS.clear) || this.lakes.some((l) => Math.hypot(l.x - x, l.z - z) < l.r * 1.5 + 6) || FIELDS.some(([a, b, r]) => Math.hypot(a - x, b - z) < r * 0.8) ? 90 : 0);
    for (let k = 0; k < n * n; k++) { const [x, z] = at(k); top[k] = this.h[this.cell(x, z)]! + this.nz.fbm(x * 0.02 + 300, z * 0.02, 2) * 5 + far(x, z); if (this.h[this.cell(x, z)]! < -1.5) { back[k] = -1; push(-99, k); } }
    while (heap.length) { const [c, k] = pop(), i = k % n, j = Math.floor(k / n); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if ((!a && !b) || i + a < 0 || j + b < 0 || i + a >= n || j + b >= n) continue; const q = k + b * n + a; if (back[q] !== -2) continue; back[q] = k; push(Math.max(c + 0.02 * Math.hypot(a, b), top[q]!), q); } }
    const springs = [...RIVERS.lakes.map((i) => { const l = this.lakes[i]!; let best = 1e9, x = l.x, z = l.z; for (let a = 0; a < 24; a++) { const px = l.x + Math.cos(a / 24 * 6.283) * (l.r * 1.5 + 14), pz = l.z + Math.sin(a / 24 * 6.283) * (l.r * 1.5 + 14), v = top[Math.round((pz + this.half) / S) * n + Math.round((px + this.half) / S)]!; if (v < best) { best = v; x = px; z = pz; } } return [x, z]; }), ...RIVERS.heights];
    const owner = new Map<number, Bend>();
    for (const [sx, sz] of springs) {
      let k = Math.round((sz! + this.half) / S) * n + Math.round((sx! + this.half) / S); const cells: number[] = []; let join: Bend | undefined; while (k >= 0 && !(join = owner.get(k))) { cells.push(k); k = back[k]!; } if (cells.length * S < RIVERS.shortest) continue;
      let line = cells.map((c) => at(c) as readonly [number, number]); if (join) line.push([join.x, join.z]);
      for (let t = 0; t < 3; t++) line = line.map((p, i) => { const a = line[i - 1], b = line[i + 1]; return a && b ? [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4] as const : p; });
      // The water never climbs: where the ground does, the stream has cut a gorge through it. It keeps its height until enough of a drop has gathered, then falls all at once.
      let low = 1e9; const run = line.map(([x, z]) => (low = Math.min(low, this.h[this.cell(x, z)]! - RIVERS.below))), bends: Bend[] = []; let y = run[0]!, long = 0;
      for (let i = 0; i < line.length; i++) { if (y - run[Math.min(line.length - 1, i + 3)]! > RIVERS.fall) y = run[Math.min(line.length - 1, i + 3)]!; else if (y - run[i]! > 0) y = Math.max(run[i]!, y - 0.12); const [x, z] = line[i]!, b = line[Math.min(line.length - 1, i + 1)]!, a = line[Math.max(0, i - 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; long += S; y = Math.min(y, run[i]! + 0.01); bends.push({ x, z, y: Math.max(join ? join.y : -0.05, y), w: lerp(RIVERS.from, RIVERS.to, clamp(long / RIVERS.grows)), dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l }); }
      cells.forEach((c, i) => { for (const o of [0, 1, -1, n, -n]) if (!owner.has(c + o)) owner.set(c + o, bends[i]!); }); this.rivers.push(bends);
    }
    // Cut every bed at once, each cell by the nearest stretch, so one bend does not dig up the next.
    const dug = new Map<number, [number, number, number]>();
    this.rivers.forEach((r, m) => r.forEach((p, i) => { const q = r[i + 1]; if (!q) return; this.each((p.x + q.x) / 2, (p.z + q.z) / 2, p.w * 3 + 10, (k, _, px, pz) => { const l = (q.x - p.x) ** 2 + (q.z - p.z) ** 2 || 1, t = clamp(((px - p.x) * (q.x - p.x) + (pz - p.z) * (q.z - p.z)) / l), d = Math.hypot(p.x + (q.x - p.x) * t - px, p.z + (q.z - p.z) * t - pz), had = dug.get(k); if (!had || d < had[0]) { dug.set(k, [d, lerp(p.y, q.y, t), lerp(p.w, q.w, t)]); this.wet.set(k, [m, i]); } }); }));
    dug.forEach(([d, y, w], k) => { const old = this.h[k]!; if (old < -0.4) return; const bed = d < w ? y - RIVERS.deep * (1 - (d / w) ** 2 * 0.7) : y + 0.3 + (d - w) * 0.22; this.h[k] = lerp(bed, old, step(w * 1.15, w * 1.9 + clamp(old - y, 0, 9), d)); if (d > w + 6) this.wet.delete(k); });
  }
  /** The stream at this spot, if its water reaches here. */
  streamAt(x: number, z: number, pad = 0): Bend | null { const c = this.wet.get(this.cell(x, z)); if (!c) return null; const r = this.rivers[c[0]]!; let out: Bend | null = null, near = 1e9; for (let i = Math.max(0, c[1] - 1); i < Math.min(r.length - 1, c[1] + 2); i++) { const p = r[i]!, q = r[i + 1]!, l = (q.x - p.x) ** 2 + (q.z - p.z) ** 2 || 1, t = clamp(((x - p.x) * (q.x - p.x) + (z - p.z) * (q.z - p.z)) / l), d = Math.hypot(p.x + (q.x - p.x) * t - x, p.z + (q.z - p.z) * t - z), w = lerp(p.w, q.w, t); if (d < near && d < w * 1.35 + pad) { near = d; out = { x: p.x, z: p.z, y: lerp(p.y, q.y, t), w, dx: p.dx, dz: p.dz }; } } return out; }
  private findShore() { for (let k = 0; k < 420; k++) { const a = k / 420 * Math.PI * 2, p = this.toShore(a, 0.95); this.shore.push({ ...p, ry: -a }); } }

  /** Level ground `r` metres wide about a spot, which is whole again at `rim`. */
  flatten(x: number, z: number, y: number, r: number, rim: number) { this.each(x, z, rim, (k, d) => { this.h[k] = lerp(y, this.h[k]!, step(r, rim, d)); }); }
  /** Digs a pool of fresh water and lets it find its level. */
  pool(x: number, z: number, r: number, hot?: boolean): Lake {
    const y = Math.max(1.4, this.at(x, z)); this.each(x, z, r * 2.4, (k, d) => { this.h[k] = d < r ? y - 1.8 * step(r, r * 0.4, d) : lerp(y + 0.35, this.h[k]!, step(r * 1.1, r * 2.4, d)); });
    const l: Lake = { x, z, r: r * 1.35, y, hot, ice: false }; this.settle(l); this.lakes.push(l); return l;
  }
  /** Digs a spring too small for the ground points, which lie 4 m apart: a bowl `r` metres wide and `deep` in level ground, with water from `down` metres under its rim. */
  bowl(x: number, z: number, r: number, deep: number, down: number): Lake {
    const y = this.at(x, z) - down; this.bowls.push({ x, z, r, deep }); const l: Lake = { x, z, r, y, ice: false }; this.settle(l); this.lakes.push(l); return l;
  }
  noise(x: number, z: number, octaves: number) { return this.nz.fbm(x, z, octaves); }
  /** Lays more sea around the island, raises the isles out of it and strews the bar of sand. What stands above the water of the main island stays as it was. */
  private widen() {
    const was = this.h, zone = this.region, m = this.n, a = (SIZE - INNER) / 2 / CELL, n = (this.n = SIZE / CELL + 1), old = this.wet; this.half = SIZE / 2; this.h = new Float32Array(n * n); this.region = new Uint8Array(n * n);
    this.wet = new Map([...old].map(([k, v]) => [(Math.floor(k / m) + a) * n + (k % m) + a, v]));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = i - a, v = j - a, k = j * n + i; if (u >= 0 && v >= 0 && u < m && v < m) { this.h[k] = was[v * m + u]!; this.region[k] = zone[v * m + u]!; continue; } /* out here the bottom only goes on falling */ const e = zone[clamp(v, 0, m - 1) * m + clamp(u, 0, m - 1)]!, d = Math.hypot(Math.max(0, -u, u - m + 1), Math.max(0, -v, v - m + 1)) * CELL, x = i * CELL - this.half, z = j * CELL - this.half; this.region[k] = e; this.h[k] = Math.max(-24, was[clamp(v, 0, m - 1) * m + clamp(u, 0, m - 1)]! - d * 0.07 + this.nz.fbm(x * 0.02, z * 0.02, 2) * Math.min(1.4, d * 0.05)); }
    this.isles.forEach((o) => {
      const region = groundOf(o), { moat } = o; if (moat) this.each(o.x, o.z, o.r * 2.1, (k, d) => { const y = this.h[k]!; if (y < -0.4) this.h[k] = Math.min(y, lerp(y, -moat, step(-0.4, -1.4, y) * step(o.r * 1.05, o.r * 1.25, d) * step(o.r * 2.1, o.r * 1.8, d))); }); this.each(o.x, o.z, o.r * 3.2, (k, d, x, z) => { const y = this.isle(o, x, z, d); if (y > this.h[k]!) this.h[k] = y; if (d < o.r * 1.6) this.region[k] = region; });
      if (o.bar) { const { bar } = o, l = Math.hypot(o.x - bar.x, o.z - bar.z), ux = (o.x - bar.x) / l, uz = (o.z - bar.z) / l; this.each((o.x + bar.x) / 2, (o.z + bar.z) / 2, l / 2 + 80, (k, _, x, z) => { const t = (x - bar.x) * ux + (z - bar.z) * uz; if (t < 0 || t > l) return; const off = Math.abs((x - bar.x) * -uz + (z - bar.z) * ux - Math.sin(t / l * Math.PI * 2) * bar.bend), y = bar.top + this.nz.fbm(x * 0.03 + 9, z * 0.03, 2) * 0.1 - Math.max(0, off - bar.wide) * 0.13; if (y > this.h[k]!) this.h[k] = y; }); }
      SHAPES[o.id]?.(this, o);
      if (o.id === 'fallow') { const x = o.x + 14, z = o.z - 30, y = Math.max(2.4, this.at(x, z)); this.each(x, z, 34, (k, d) => { this.h[k] = lerp(y, this.h[k]!, step(8, 34, d)); }); this.places.push({ id: 'farm', kind: this.lay > 3 ? 'farmhouse' : 'cabin', name: '묵정 농가', x, z, y, ry: 0.5 }); }
      for (let i = 0; i < 40; i++) { const g = i / 40 * Math.PI * 2, c = Math.cos(g), s = Math.sin(g); let r = o.r * 1.6; while (r > 10 && this.at(o.x + c * r, o.z + s * r) < 0.95) r -= 1.5; /* not inside the cave */ if (!inGrotto(this, o.x + c * r, o.z + s * r, 1.5)) this.shore.push({ x: o.x + c * r, z: o.z + s * r, ry: -g }); }
    });
  }
  /** How high an isle would stand at a spot `d` metres from its middle. */
  private isle(o: Isle, x: number, z: number, d: number) { const { nz } = this, a = Math.atan2(z - o.z, x - o.x), s = o.r * (1 + nz.fbm(Math.cos(a) * 1.3 + o.r, Math.sin(a) * 1.3, 3) * 0.55) + nz.fbm(x * 0.03 + o.r, z * 0.03, 2) * 9 - d; return s < 0 ? s * 0.055 - 0.6 : lerp(-0.6, 1.9, step(0, 22, s)) + step(0, 14, s - 22) * o.rise + step(0, 45, s - 24) * Math.max(0, nz.fbm(x * 0.014 + 50, z * 0.014, 3) + 0.25) * o.rolls; }

  /** How far below the dry floor the water in the mine stands. */ flood = MINE.water.brim;
  /** small springs, dug finer than the ground points */ readonly bowls: { x: number; z: number; r: number; deep: number }[] = []; private base?: Land; private pads: { x: number; z: number; y: number; flat: number; rim: number }[] = [];
  /** The same island to build on: only the ground levelled on it is its own. */
  own(): Land { const l = Object.create(this) as Land; l.base = this; l.pads = []; l.yard = null; l.cleared = new Map(); return l; }
  /** The terrace of the resort, if it stands here, and how high the ground under it lies. */ yard: { x: number; z: number; ry: number; y: number } | null = null; private cleared = new Map<string, PropAt[]>();
  /** Levels the ground under these houses, and lets it go wherever a house no longer stands. */
  level(roofed: { k: string; x: number; z: number; ry?: number }[]) {
    const r = roofed.find((o) => o.k === 'resort'), [a, b, c, d] = RESORT.flat; this.cleared.clear(); this.yard = r ? { x: r.x, z: r.z, ry: r.ry ?? 0, y: 0 } : null; if (this.yard) { let y = 0; for (let i = 0; i < 20; i++) { const q = outOf(this.yard, lerp(a, c, (i % 5) / 4), lerp(b, d, Math.floor(i / 5) / 3)); y += this.wild(q.x, q.z) / 20; } this.yard.y = y; }
    const of = (hut: boolean) => roofed.filter((o) => o !== r && (o.k === 'hut') === hut).map(({ x, z }) => ({ x, z, y: this.laid(x, z), ...(hut ? PAD : PATCH) })); /* houses last, so that nothing bends their floor */ this.pads = [...of(false), ...of(true)]; }
  /** How near the closest levelled place is, in metres. */
  padAt(x: number, z: number) { return this.pads.reduce((m, p) => Math.min(m, Math.hypot(p.x - x, p.z - z)), Infinity); }
  /** Ground height in metres; the calm sea is at 0. */
  at(x: number, z: number): number { return this.soil(x, z) + this.raised(x, z); }
  /** How high the terrace of the resort stands over the ground here. */
  raised(x: number, z: number) { const o = this.yard; if (!o || Math.abs(o.x - x) > 30 || Math.abs(o.z - z) > 30) return 0; const q = into(o, { x, z }); return lift(q.x, q.z); }
  /** The ground with what lies level for the resort. */
  private laid(x: number, z: number) { const y = this.wild(x, z), o = this.yard; if (!o || Math.abs(o.x - x) > 46 || Math.abs(o.z - z) > 46) return y; const q = into(o, { x, z }), d = beyond(q.x, q.z); return d < RESORT.rim ? lerp(o.y, y, step(0, RESORT.rim, d)) : y; }
  /** The earth itself, under the terrace as well. */
  soil(x: number, z: number): number { const deep = deepAt(x, z); if (deep) return floorAt(deep, x, z); let y = this.laid(x, z); for (const b of this.bowls) { const d = Math.hypot(b.x - x, b.z - z); if (d < b.r) y -= b.deep * step(b.r, b.r * 0.2, d); } for (const p of this.pads) { const d = Math.hypot(p.x - x, p.z - z); if (d < p.rim) y = lerp(p.y, y, step(p.flat, p.rim, d)); } return y; }
  /** Where a spot is on the island: the mouth of the cave for whoever is deep inside it. */
  outside<T extends { x: number; z: number }>(p: T): T { const d = deepAt(p.x, p.z), q = d && this.places.find((c) => c.id === (d.of ?? d.id)); return q ? { ...p, x: q.x, z: q.z } : p; }
  /** The ground as it was before anyone built. */
  private wild(x: number, z: number): number {
    const fx = clamp((x + this.half) / CELL, 1, this.n - 3), fz = clamp((z + this.half) / CELL, 1, this.n - 3), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, h = this.h;
    // Uniform cubic B-spline: smooth slopes, no creases at cell borders.
    const b = (t: number) => { const s = 1 - t; return [s * s * s / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (3 * s * s * s - 6 * s * s + 4) / 6, t * t * t / 6] as const; }, bu = b(u), bv = b(v); let y = 0;
    for (let n = 0; n < 4; n++) { const k = (j + n - 1) * this.n + i - 1; y += bv[n]! * (bu[0] * h[k]! + bu[1] * h[k + 1]! + bu[2] * h[k + 2]! + bu[3] * h[k + 3]!); }
    return y;
  }
  /** How tall the grass of `fieldAt` is here; 1 is that of the great reed fields. */
  tallAt(x: number, z: number): number { const o = this.lay > 3 ? this.isleAt(x, z) : null; return (o && TALLS[o.id]?.(this, x, z)) ?? 1; }
  /** How thick the tall reed stands here, 0 to 1. */
  fieldAt(x: number, z: number) { let m = 0; for (const [a, b, r] of FIELDS) { const d = Math.hypot(a - x, b - z); if (d < r * 1.4) m = Math.max(m, 1 - step(r * 0.6, r * 1.1, d + this.nz.fbm(x * 0.03, z * 0.03, 3) * r * 0.7)); } const o = this.lay > 3 ? this.isleAt(x, z) : null; if (o) m = Math.max(m, WILDS[o.id]?.(this, o, x, z) ?? 0); return m ? m * step(2.2, 3.4, this.at(x, z)) : 0; }
  slope(x: number, z: number) { return Math.hypot(...this.tilt(x, z)); }
  /** How much the ground rises a metre along x and along z. */
  tilt(x: number, z: number): [number, number] { return [(this.at(x + 1, z) - this.at(x - 1, z)) / 2, (this.at(x, z + 1) - this.at(x, z - 1)) / 2]; }
  regionAt(x: number, z: number) { if (this.places && deepAt(x, z)) ({ x, z } = this.outside({ x, z })); return this.regions[this.region[this.cell(x, z)]!]!; }
  /** Region temperature blended across borders. */
  mix(x: number, z: number) { const o = isleNear(this.isles, x, z), w = o && o.k >= 1 ? REGIONS.map(() => 0) : this.weights(x, z).w; if (o) { w.forEach((v, i) => (w[i] = v * (1 - o.k))); w[o.region] = o.k; } return w; }
  climate(x: number, z: number) { const w = this.mix(x, z); let temp = 0, swing = 0, damp = 0, wind = 0; this.regions.forEach((g, i) => { temp += g.temp * w[i]!; swing += g.swing * w[i]!; damp += g.damp * w[i]!; wind += g.wind * w[i]!; }); return { temp, swing, damp, wind }; }
  /** Fresh water here: a lake, or a stream standing in for one. */
  lakeAt(x: number, z: number, pad = 0): Lake | null { const deep = deepAt(x, z); if (deep) { const y = DEEP.floor - this.flood; if (!deep.low) return null; /* where one stands, else the nearest edge within reach */ for (let i = 0; i <= (pad ? 16 : 0); i++) { const r = i && (i > 8 ? pad : pad / 2), px = x + Math.sin(i * 0.785) * r, pz = z + Math.cos(i * 0.785) * r; if (this.at(px, pz) < y) return { x: px, z: pz, r: 9, y, ice: false }; } return null; } const l = this.lakes.find((q) => this.holds(q, x, z, pad) && this.at(x, z) < q.y + pad * 0.12); if (l) return l; const s = this.streamAt(x, z, pad); return s && s.y > 0.25 && this.at(x, z) < s.y + pad * 0.12 ? { x: s.x, z: s.z, r: s.w, y: s.y, ice: false, flow: s } : null; }
  /** Depth of water here at this sea level: lakes and the sea. */
  depth(x: number, z: number, sea: number) { const y = this.at(x, z), l = this.lakeAt(x, z); return l?.ice ? 0 : Math.max(0, (l ? l.y : sea) - y); }
  /** Where feet stand: the ground, or the ice over a frozen lake. */
  floor(x: number, z: number) { const y = this.at(x, z); for (const l of this.lakes) if (l.ice && l.y > y && this.holds(l, x, z)) return l.y; return y; }

  /** The dark wood that stands behind the fisherman's cabin. */
  private grove(x: number, z: number) { const p = this.places.find((q) => q.id === 'fisher')!; return z < p.z + 12 && Math.hypot(p.x - x, (p.z - z) * 0.8) < 62; }
  /** The isle a spot belongs to, with the shallows around it; null on the main island and out at sea. */
  isleAt(x: number, z: number): Isle | null { return this.isles.find((o) => Math.hypot(o.x - x, o.z - z) < o.r * 1.6) ?? null; }
  /** The kind of woodland here. */
  standAt(x: number, z: number, id: string): Stand | null { if (this.lay < 3) return null; const v = this.nz.fbm(x * 0.0085 + 520, z * 0.0085, 3); const o = this.isleAt(x, z), spot = o && SPOTS[o.id]?.(o, x, z, this.at(x, z)); return STANDS.find((s) => s.in === id && this.lay >= (s.from ?? 1) && this.lay <= (s.until ?? Infinity) && (s.spot ? s.spot === spot : v < s.upTo)) ?? null; }
  /** The middle of the ginkgo road and the way it runs, or null where the land leaves no room for it. */
  avenue: { x: number; z: number; dx: number; dz: number } | null = null;
  /** The levellest open stretch in the country behind the landing. */
  private layAvenue(): Land['avenue'] {
    if (this.lay < 2) return null; const A = AVENUE, half = A.long / 2; let best = 1e9, out: Land['avenue'] = null;
    for (let r = A.from; r <= A.to; r += 26) for (let i = 0; i < 20; i++) { const a = i * 0.314, x = this.start.x + Math.cos(a) * r, z = this.start.z + Math.sin(a) * r, y = this.at(x, z); if (y < 3.2 || y > 55 || this.regionAt(x, z).id !== 'coast' && this.regionAt(x, z).id !== 'forest') continue;
      for (let j = 0; j < 6; j++) { const dx = Math.cos(j * 0.5236), dz = Math.sin(j * 0.5236); let cost = r / 260; for (let t = -half; t <= half && cost < best; t += 7) { const p = x + dx * t, q = z + dz * t, s = this.slope(p, q), id = this.regionAt(p, q).id; cost += s > A.steep || this.at(p, q) < 2.8 || (id !== 'coast' && id !== 'forest') || this.lakeAt(p, q, 9) || this.grove(p, q) || this.fieldAt(p, q) > 0.3 || [this.start, ...this.places].some((o) => Math.hypot(o.x - p, o.z - q) < A.clear) ? 1e9 : s; } if (cost < best) { best = cost; out = { x, z, dx, dz }; } } }
    return out;
  }
  /** How far from the middle of the ginkgo road a spot lies, or far more beyond its ends. */
  roadAt(x: number, z: number) { const a = this.avenue; if (!a) return 1e9; const t = (x - a.x) * a.dx + (z - a.z) * a.dz; return Math.abs(t) > AVENUE.long / 2 + 3 ? 1e9 : Math.abs((x - a.x) * a.dz - (z - a.z) * a.dx); }
  /** Every ginkgo of the road. */
  avenueTrees(): PropAt[] {
    const v = this.avenue; if (!v) return []; const out: PropAt[] = [], n = Math.floor(AVENUE.long / AVENUE.every); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const q = rng(hash(this.seed, i, s, 91)), t = (i - n / 2) * AVENUE.every + (q() - 0.5), o = s * (AVENUE.side + (q() - 0.5) * 0.5), x = v.x + v.dx * t + v.dz * o, z = v.z + v.dz * t - v.dx * o; out.push({ id: `${Math.floor(x / CHUNK)}_${Math.floor(z / CHUNK)}_g${i * 2 + (s > 0 ? 1 : 0)}`, kind: 'ginkgo', x, y: this.at(x, z), z, ry: q() * 6.283, s: 0.9 + q() * 0.22 }); } return out;
  }
  private standing?: Ruin[];
  /** All that only stands about on the isles and never moves: walls, posts, rubble; reckoned once. */
  get ruins(): Ruin[] { return this.base ? this.base.ruins : this.standing ??= [...this.village?.ruins ?? [], ...this.isles.flatMap((o) => RUINS_OF[o.id]?.(this, o) ?? [])]; }
  /** Whether nothing may grow here, for what people once built on the isle; `solid` is the radius of a tree or boulder, 0 for small growth. */
  keptBare(x: number, z: number, solid: number): boolean { if (this.village && clears(this.village, x, z, solid)) return true; const o = this.isleAt(x, z); return !!o && !!CLEARS[o.id]?.(this, o, x, z, solid); }
  private planted: Map<string, PropAt[]> | null = null;
  /** The plants that the isles set out themselves, by chunk; reckoned once. */
  private plants(): Map<string, PropAt[]> {
    if (this.planted) return this.planted; const all = this.planted = new Map<string, PropAt[]>();
    for (const o of this.isles) for (const p of PLANTS[o.id]?.(this.seed, o, (x, z) => this.at(x, z), this.lay) ?? []) { if (!PROPS[p.kind]) continue; const key = `${Math.floor(p.x / CHUNK)}_${Math.floor(p.z / CHUNK)}`, at = { ...p, id: `${key}_${o.id}.${p.id}`, y: this.at(p.x, p.z) }, had = all.get(key); if (had) had.push(at); else all.set(key, [at]); }
    return all;
  }
  /** What grows or lies in one chunk. */
  props(cx: number, cz: number): PropAt[] {
    if (this.base) { const all = this.base.props(cx, cz), o = this.yard; if (!o || Math.abs((cx + 0.5) * CHUNK - o.x) > 80 || Math.abs((cz + 0.5) * CHUNK - o.z) > 80) return all; /* nothing grows through the resort, and what stands round it stands on its level ground */ const k = `${cx}_${cz}`; const wild = this.places.some((p) => p.id === 'spring'); let l = this.cleared.get(k); if (!l) this.cleared.set(k, (l = all.filter((p) => { const q = into(o, p); return beyond(q.x, q.z) > 0.5 && !(wild && p.kind !== 'palm' && PROPS[p.kind]!.r > 0 && PROPS[p.kind]!.r < 0.6 && hides(q.x, q.z)); }).map((p) => ({ ...p, y: this.soil(p.x, p.z) })))); return l; }
    const key = `${cx}_${cz}`, had = this.chunks.get(key); if (had) return had; const out: PropAt[] = [], r = rng(hash(this.seed, cx, cz, 77)), taken: [number, number, number][] = [];
    for (const t of this.avenueTrees()) if (Math.floor(t.x / CHUNK) === cx && Math.floor(t.z / CHUNK) === cz) { out.push(t); taken.push([t.x, t.z, 2]); }
    for (const t of planted(this)) if (Math.floor(t.x / CHUNK) === cx && Math.floor(t.z / CHUNK) === cz) { out.push(t); taken.push([t.x, t.z, t.kind === 'palm' ? 2.4 : 1]); }
    for (const t of this.plants().get(key) ?? []) { out.push(t); taken.push([t.x, t.z, 0.8]); }
    if (this.village) for (const t of villageTrees(this, this.village, CHUNK)) if (Math.floor(t.x / CHUNK) === cx && Math.floor(t.z / CHUNK) === cz) { out.push(t); taken.push([t.x, t.z, 2]); }
    for (let i = 0; i < PROP_TRIES + MAX_WOODS; i++) {
      const x = (cx + r()) * CHUNK, z = (cz + r()) * CHUNK, pick = r(), ry = r() * 6.283, s = 0.8 + r() * 0.45, y = this.at(x, z); if (y < 0.55 || deepAt(x, z)) continue;
      const dark = this.grove(x, z), g = dark ? this.regions.find((q) => q.id === 'forest')! : this.regionAt(x, z), stand = dark ? null : this.standAt(x, z, g.id), extra = i - PROP_TRIES; if (extra >= (stand ? stand.woods : g.woods ?? 0)) continue; const slope = this.slope(x, z), dens = this.nz.fbm(x * 0.017 + 90, z * 0.017, 3); let kind = '', acc = 0; for (const [k, p] of Object.entries(stand?.props ?? g.props)) { const tree = PROPS[k]!.r > 0 && PROPS[k]!.r < 0.6; acc += p * (tree ? clamp(1 + dens * 2.2, 0.1, 1.5) : 1); if (pick < acc) { kind = k; break; } }
      if (y < 1.7 && kind !== 'mangrove' && kind !== 'willow' && kind !== 'reed' && kind !== 'clay' && kind !== 'moss') { const q = pick * 7 % 1; kind = q < 0.12 ? 'shell' : q < 0.2 ? 'weed' : q < 0.25 ? 'stones' : q < 0.31 ? 'sticks' : q < 0.39 ? 'drift' : q < 0.44 && g.temp > 0 ? 'moss' : q < 0.48 ? 'nest' : ''; }
      /* willows and reeds stand in the pools of the marsh */ const pool = this.lay >= MARSH.lay && g.id === 'marsh' ? this.lakeAt(x, z) : null, wades = !!pool && extra < 0 && pool.y - y < MARSH.wades; if (wades) kind = pick < MARSH.share ? 'willow' : pick < MARSH.share + MARSH.reeds && pool.y - y < 0.4 ? 'reed' : ''; if (!kind || !PROPS[kind]) continue; const def = PROPS[kind]!; if (extra >= 0 && (!def.r || def.r > 0.6)) continue; const rad = kind === 'willow' ? 3.4 : def.r > 0.6 ? 2 : def.r ? 1.7 : 0.8; if (def.r && def.r < 0.6 && (slope > 0.85 || y > 78 || cleared(this, x, z))) continue; if (!wades && this.lakeAt(x, z, 1.5) || paved(this, x, z)) continue; if (this.roadAt(x, z) < (def.r ? AVENUE.side + 4 : AVENUE.side)) continue; if (def.r && this.fieldAt(x, z) > 0.35 && i % 9) continue; if (this.keptBare(x, z, def.r)) continue;
      if (this.places.some((p) => Math.hypot(p.x - x, p.z - z) < (p.kind === 'wreck' || p.kind === 'icewreck' ? 12.5 : 7.5)) || (this.lay > 2 && def.r && def.r < 0.6 && Math.hypot(this.start.x - x, this.start.z - z) < LANDING) || taken.some(([a, b, c]) => Math.hypot(a - x, b - z) < rad + c)) continue;
      if (this.lay > 2 && PERSIMMON[kind] && g.id !== 'forest' && hash(this.seed, cx * 64 + i, cz, 311) % PERSIMMON[kind]! === 0) kind = 'persimmon';
      for (const [n, q] of SWAPS.entries()) if (q.of === kind && this.lay >= (q.from ?? 1) && this.lay <= (q.until ?? Infinity) && q.in.includes(g.id) && y >= (q.high ?? 0) && slope >= (q.steep ?? 0) && slope <= (q.flat ?? 9) && hash(this.seed, cx * 64 + i, cz, 320 + n) % q.one === 0) { kind = q.to; break; }
      taken.push([x, z, rad]); out.push({ id: `${key}_${i}`, kind, x, y, z, ry, s: stand && def.r && def.r < 0.6 ? s * stand.size : s });
    }
    // Stones the stream has washed bare lie along both its banks, thickest under a fall.
    this.rivers.forEach((v, m) => v.forEach((p, i) => { if (Math.floor(p.x / CHUNK) !== cx || Math.floor(p.z / CHUNK) !== cz || p.y < 0.3) return; const drop = (v[i - 1]?.y ?? p.y) - p.y; for (let n = 0; n < (drop > 1.5 ? 4 : 2); n++) {
      const side = n % 2 ? 1 : -1, o = side * p.w * (drop > 1.5 ? 0.75 + r() * 0.5 : 0.95 + r() * 0.5), a = (r() - 0.5) * 7, x = p.x - p.dz * o + p.dx * a, z = p.z + p.dx * o + p.dz * a, kind = r() < (drop > 1.5 ? 0.8 : 0.34) ? 'boulder' : r() < 0.4 ? 'stones' : r() < 0.4 ? 'reed' : ''; if (!kind || taken.some(([c, d, e]) => Math.hypot(c - x, d - z) < e + 0.7)) continue; taken.push([x, z, 0.7]); out.push({ id: `${key}_s${m}.${i}.${n}`, kind, x, y: this.at(x, z), z, ry: r() * 6.283, s: 0.32 + r() * 0.5 });
    } }));
    if (this.lay >= CAPE.lay) this.cape(cx, cz, r, taken, out);
    if (Math.abs(cz + 0.5) > 12) for (const deep of [...DEEPS, ...LEVELS]) lodes(this.seed, deep).forEach((p, i) => { if (Math.floor(p.x / CHUNK) === cx && Math.floor(p.z / CHUNK) === cz) out.push({ ...p, id: `${key}_${deep.id}${i}` }); });
    this.chunks.set(key, out); return out;
  }
  /** Reefs of black rock along the shore of the camellia isle, and what is left of a dry stone wall above it. */
  private cape(cx: number, cz: number, r: () => number, taken: [number, number, number][], out: PropAt[]) {
    const x0 = cx * CHUNK, z0 = cz * CHUNK, mine = (x: number, z: number) => this.isleAt(x, z)?.id === 'camellia' && SPOTS.camellia!(this.isleAt(x, z)!, x, z, 0) !== 'path', free = (x: number, z: number, rad: number) => !taken.some(([a, b, c]) => Math.hypot(a - x, b - z) < rad + c) && !this.places.some((p) => Math.hypot(p.x - x, p.z - z) < 12) && !this.lakeAt(x, z, 1.5) && Math.hypot(this.start.x - x, this.start.z - z) > LANDING;
    const o = this.isles.find((q) => q.id === 'camellia'); if (!o || Math.hypot(Math.max(x0 - o.x, 0, o.x - x0 - CHUNK), Math.max(z0 - o.z, 0, o.z - z0 - CHUNK)) > o.r * 1.6) return;
    const S = CAPE.step, f = (i: number, j: number) => this.at(x0 + i * S, z0 + j * S) - CAPE.wall;
    for (let j = 0; j < CHUNK / S; j++) for (let i = 0; i < CHUNK / S; i++) {
      const c = [f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)], hit: [number, number][] = [], at = [[0, 0], [1, 0], [1, 1], [0, 1]]; for (let k = 0; k < 4; k++) { const a = c[k]!, b = c[(k + 1) % 4]!; if (a > 0 === b > 0) continue; const t = a / (a - b), p = at[k]!, q = at[(k + 1) % 4]!; hit.push([x0 + (i + p[0]! + (q[0]! - p[0]!) * t) * S, z0 + (j + p[1]! + (q[1]! - p[1]!) * t) * S]); }
      if (hit.length !== 2) continue; const [a, b] = hit as [[number, number], [number, number]], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.9 || this.nz.fbm(x * 0.021 + 310, z * 0.021, 2) < CAPE.built || this.slope(x, z) > CAPE.steep || !mine(x, z) || !free(x, z, 0.1)) continue;
      out.push({ id: `${cx}_${cz}_w${i}.${j}`, kind: 'drywall', x, y: this.at(x, z), z, ry: Math.atan2(a[1] - b[1], b[0] - a[0]), s: 0.92 + r() * 0.16 });
    }
    for (const w of out) if (w.kind === 'drywall') taken.push([w.x, w.z, 1]);
    const n = Math.floor(CHUNK / CAPE.gap); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = x0 + (i + r()) * CAPE.gap, z = z0 + (j + r()) * CAPE.gap, ry = r() * 6.283, big = r(), y = this.at(x, z); if (y < CAPE.deep || y > CAPE.high) continue; const v = this.nz.fbm(x * 0.024 + 700, z * 0.024, 2) - CAPE.reef; if (v < 0 || !mine(x, z) || Math.hypot(x - o.x - CAPE.cove[0], z - o.z - CAPE.cove[1]) < CAPE.cove[2]) continue;
      const s = 0.45 + big * big * 1.1 + Math.min(0.6, v * 3); if (!free(x, z, s * 0.62)) continue; taken.push([x, z, s * 0.62]); out.push({ id: `${cx}_${cz}_b${i}.${j}`, kind: 'basalt', x, y: this.at(x, z), z, ry, s });
    }
  }
  prop(id: string) { const [a, b] = id.split('_').map(Number); return Number.isInteger(a) && Number.isInteger(b) && Math.abs(a!) < 40 && Math.abs(b!) < 40 ? this.props(a!, b!).find((p) => p.id === id) ?? null : null; }
  propsNear(x: number, z: number, r: number): PropAt[] { const out: PropAt[] = []; for (let cz = Math.floor((z - r) / CHUNK); cz <= Math.floor((z + r) / CHUNK); cz++) for (let cx = Math.floor((x - r) / CHUNK); cx <= Math.floor((x + r) / CHUNK); cx++) for (const p of this.props(cx, cz)) if (Math.hypot(p.x - x, p.z - z) < r) out.push(p); return out; }
}
