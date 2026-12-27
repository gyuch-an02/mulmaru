// The island: height, regions, lakes, ruins and everything that grows. A pure function of the seed, so the
// server and every player build the same land and only changes to it travel over the network.
import { MAX_WOODS, PROPS, PROP_TRIES, REGIONS } from './data.ts';
import { clamp, hash, lerp, noise2, rng, step } from './rng.ts';

export const SIZE = 2048, CHUNK = 64, HALF = SIZE / 2;
const CELL = 4, N = SIZE / CELL + 1;

export interface Lake { x: number; z: number; r: number; y: number; hot?: boolean; ice: boolean }
export interface Place { id: string; kind: 'wreck' | 'cabin' | 'tower' | 'mine' | 'camp' | 'bones' | 'icewreck' | 'cave'; name: string; x: number; z: number; y: number; ry: number }
export interface PropAt { id: string; kind: string; x: number; y: number; z: number; ry: number; s: number }

/** Open meadows of tall golden reed: centre and radius. */
export const FIELDS: [number, number, number][] = [[-150, 610, 95], [190, 610, 80], [330, 400, 85], [400, 40, 70]];

/** Size of a building's flat floor, half width and half depth, with the door in the middle of +z. */
export const CABIN = { w: 2.6, d: 2.1, door: 0.62 };

/** The same for a cave, whose mouth is wide. */
export const CAVE = { w: 3.1, d: 2.7, door: 1.15 };

const made = new Map<number, Land>();
/** The island of a seed, built once. It never changes, so everyone may share it. */
export function landOf(seed: number): Land { let l = made.get(seed); if (!l) { l = new Land(seed); made.set(seed, l); } return l; }

export class Land {
  readonly h = new Float32Array(N * N); readonly region = new Uint8Array(N * N);
  readonly lakes: Lake[] = []; readonly places: Place[] = []; readonly shore: { x: number; z: number; ry: number }[] = [];
  start = { x: 0, z: 0 };
  private chunks = new Map<string, PropAt[]>(); private nz; private warp;
  readonly seed: number;
  constructor(seed: number) {
    this.seed = seed;
    this.nz = noise2(hash(seed, 1)); this.warp = noise2(hash(seed, 2));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const [y, r] = this.raw(i * CELL - HALF, j * CELL - HALF); this.h[j * N + i] = y; this.region[j * N + i] = r; }
    this.addLakes(); this.addPlaces(); this.findShore();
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
    if (marsh > 0.02) { const c = Math.abs(nz.fbm(x * 0.012 + 60, z * 0.012, 3)), low = 1.1 + fine * 0.9 - step(0.085, 0.015, c) * 2.2; y = lerp(y, low, marsh * step(4, 30, s)); }
    return [y, k];
  }

  private cell(x: number, z: number) { const i = clamp(Math.round((x + HALF) / CELL), 0, N - 1), j = clamp(Math.round((z + HALF) / CELL), 0, N - 1); return j * N + i; }
  private each(x: number, z: number, r: number, f: (k: number, d: number, px: number, pz: number) => void) {
    const a = Math.ceil(r / CELL), ci = Math.round((x + HALF) / CELL), cj = Math.round((z + HALF) / CELL);
    for (let j = cj - a; j <= cj + a; j++) for (let i = ci - a; i <= ci + a; i++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const px = i * CELL - HALF, pz = j * CELL - HALF, d = Math.hypot(px - x, pz - z); if (d <= r) f(j * N + i, d, px, pz); }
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
  }
  /** Walks outward from the middle until the ground is `h` high. */
  private toShore(angle: number, h: number) { let r = 1010; const c = Math.cos(angle), s = Math.sin(angle); while (r > 200 && this.at(c * r, s * r) < h) r -= 2; return { x: c * r, z: s * r }; }
  private addPlaces() {
    const S = Math.PI / 2, add = (id: string, kind: Place['kind'], name: string, x: number, z: number, ry = 0) => {
      const y = kind === 'wreck' || kind === 'icewreck' ? this.at(x, z) : Math.max(1.8, this.at(x, z)); if (kind !== 'wreck' && kind !== 'icewreck' && kind !== 'bones') this.each(x, z, 19, (k, d) => { this.h[k] = lerp(y, this.h[k]!, step(7, 19, d)); });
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
  private findShore() { for (let k = 0; k < 420; k++) { const a = k / 420 * Math.PI * 2, p = this.toShore(a, 0.95); this.shore.push({ ...p, ry: -a }); } }

  /** Ground height in metres; the calm sea is at 0. */
  at(x: number, z: number): number {
    const fx = clamp((x + HALF) / CELL, 1, N - 3), fz = clamp((z + HALF) / CELL, 1, N - 3), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, h = this.h;
    // Uniform cubic B-spline: smooth slopes, no creases at cell borders.
    const b = (t: number) => { const s = 1 - t; return [s * s * s / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (3 * s * s * s - 6 * s * s + 4) / 6, t * t * t / 6] as const; }, bu = b(u), bv = b(v); let y = 0;
    for (let n = 0; n < 4; n++) { const k = (j + n - 1) * N + i - 1; y += bv[n]! * (bu[0] * h[k]! + bu[1] * h[k + 1]! + bu[2] * h[k + 2]! + bu[3] * h[k + 3]!); }
    return y;
  }
  /** How thick the tall reed stands here, 0 to 1. */
  fieldAt(x: number, z: number) { let m = 0; for (const [a, b, r] of FIELDS) { const d = Math.hypot(a - x, b - z); if (d < r * 1.4) m = Math.max(m, 1 - step(r * 0.6, r * 1.1, d + this.nz.fbm(x * 0.03, z * 0.03, 3) * r * 0.7)); } return m ? m * step(2.2, 3.4, this.at(x, z)) : 0; }
  slope(x: number, z: number) { return Math.hypot(this.at(x + 1, z) - this.at(x - 1, z), this.at(x, z + 1) - this.at(x, z - 1)) / 2; }
  regionAt(x: number, z: number) { return REGIONS[this.region[this.cell(x, z)]!]!; }
  /** Region temperature blended across borders. */
  mix(x: number, z: number) { return this.weights(x, z).w; }
  climate(x: number, z: number) { const { w } = this.weights(x, z); let temp = 0, swing = 0, damp = 0, wind = 0; REGIONS.forEach((g, i) => { temp += g.temp * w[i]!; swing += g.swing * w[i]!; damp += g.damp * w[i]!; wind += g.wind * w[i]!; }); return { temp, swing, damp, wind }; }
  lakeAt(x: number, z: number, pad = 0) { return this.lakes.find((l) => Math.hypot(l.x - x, l.z - z) < l.r + pad && this.at(x, z) < l.y + pad * 0.12) ?? null; }
  /** Depth of water here at this sea level: lakes and the sea. */
  depth(x: number, z: number, sea: number) { const y = this.at(x, z), l = this.lakeAt(x, z); return l?.ice ? 0 : Math.max(0, (l ? l.y : sea) - y); }
  /** Where feet stand: the ground, or the ice over a frozen lake. */
  floor(x: number, z: number) { const y = this.at(x, z); for (const l of this.lakes) if (l.ice && l.y > y && Math.hypot(l.x - x, l.z - z) < l.r) return l.y; return y; }

  /** The dark wood that stands behind the fisherman's cabin. */
  private grove(x: number, z: number) { const p = this.places.find((q) => q.id === 'fisher')!; return z < p.z + 12 && Math.hypot(p.x - x, (p.z - z) * 0.8) < 62; }
  /** What grows or lies in one chunk. */
  props(cx: number, cz: number): PropAt[] {
    const key = `${cx}_${cz}`, had = this.chunks.get(key); if (had) return had; const out: PropAt[] = [], r = rng(hash(this.seed, cx, cz, 77)), taken: [number, number, number][] = [];
    for (let i = 0; i < PROP_TRIES + MAX_WOODS; i++) {
      const x = (cx + r()) * CHUNK, z = (cz + r()) * CHUNK, pick = r(), ry = r() * 6.283, s = 0.8 + r() * 0.45, y = this.at(x, z); if (y < 0.55) continue;
      const g = this.grove(x, z) ? REGIONS.find((q) => q.id === 'forest')! : this.regionAt(x, z), extra = i - PROP_TRIES; if (extra >= (g.woods ?? 0)) continue; const slope = this.slope(x, z), dens = this.nz.fbm(x * 0.017 + 90, z * 0.017, 3); let kind = '', acc = 0; for (const [k, p] of Object.entries(g.props)) { const tree = PROPS[k]!.r > 0 && PROPS[k]!.r < 0.6; acc += p * (tree ? clamp(1 + dens * 2.2, 0.1, 1.5) : 1); if (pick < acc) { kind = k; break; } }
      if (y < 1.7 && kind !== 'mangrove' && kind !== 'reed' && kind !== 'clay' && kind !== 'moss') { const q = pick * 7 % 1; kind = q < 0.12 ? 'shell' : q < 0.2 ? 'weed' : q < 0.25 ? 'stones' : q < 0.31 ? 'sticks' : q < 0.39 ? 'drift' : q < 0.44 && g.temp > 0 ? 'moss' : q < 0.48 ? 'nest' : ''; }
      if (!kind || !PROPS[kind]) continue; const def = PROPS[kind]!; if (extra >= 0 && (!def.r || def.r > 0.6)) continue; const rad = def.r > 0.6 ? 2 : def.r ? 1.7 : 0.8; if (def.r && def.r < 0.6 && (slope > 0.85 || y > 78)) continue; if (this.lakeAt(x, z, 1.5)) continue; if (def.r && this.fieldAt(x, z) > 0.35 && i % 9) continue;
      if (this.places.some((p) => Math.hypot(p.x - x, p.z - z) < (p.kind === 'wreck' || p.kind === 'icewreck' ? 12.5 : 7.5)) || taken.some(([a, b, c]) => Math.hypot(a - x, b - z) < rad + c)) continue;
      taken.push([x, z, rad]); out.push({ id: `${key}_${i}`, kind, x, y, z, ry, s });
    }
    this.chunks.set(key, out); return out;
  }
  prop(id: string) { const [a, b] = id.split('_').map(Number); return Number.isInteger(a) && Number.isInteger(b) && Math.abs(a!) < 40 && Math.abs(b!) < 40 ? this.props(a!, b!).find((p) => p.id === id) ?? null : null; }
  propsNear(x: number, z: number, r: number): PropAt[] { const out: PropAt[] = []; for (let cz = Math.floor((z - r) / CHUNK); cz <= Math.floor((z + r) / CHUNK); cz++) for (let cx = Math.floor((x - r) / CHUNK); cx <= Math.floor((x + r) / CHUNK); cx++) for (const p of this.props(cx, cz)) if (Math.hypot(p.x - x, p.z - z) < r) out.push(p); return out; }
}
