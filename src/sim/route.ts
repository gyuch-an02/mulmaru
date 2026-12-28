// Finding a way on foot: straight on where nothing stands between, else the shortest way round (A* over a grid of small squares).
import { deepAt, rock } from './deep.ts';
import type { Land } from './land.ts';
import type { Obj } from './sim.ts';
import { BODY, solids, type Solid, type Spot } from './walk.ts';

/** `cell`: metres a square is wide; `room`: metres kept from things besides one's own width; `most`: squares looked at before the best way so far is taken; `steep`: the climb it still takes; `deep`: water from here on is swum, which counts `swim` times as long; `keen`: how strongly the search leans towards the goal; `block`: metres of ground whose solid things are looked up together. */
export const ROUTE = { cell: 0.6, room: 0.06, most: 2200, steep: 0.95, deep: 1.1, swim: 5, keen: 1.15, block: 8, step: 0.4 };
export interface Route { /** Corners of the way, the last one its end. */ path: Spot[]; /** It leads all the way. */ whole: boolean }

/** The ground as a walker finds it at this moment. Made anew for each search, for doors, trees and boxes come and go. */
export class Footing {
  private blocks = new Map<string, Solid[]>(); private heights = new Map<number, number>(); private all: Obj[];
  constructor(private land: Land, objs: Iterable<Obj>, private gone: { has(id: string): boolean }, private sea: number) { this.all = [...objs]; }
  private near(x: number, z: number): Solid[] { const B = ROUTE.block, i = Math.floor(x / B), j = Math.floor(z / B), k = `${i},${j}`; let l = this.blocks.get(k); if (!l) this.blocks.set(k, l = solids(this.land, this.all, this.gone, (i + 0.5) * B, (j + 0.5) * B, B * 0.72 + 3)); return l; }
  /** Whether a body fits here. */
  fits(x: number, z: number): boolean {
    const deep = deepAt(x, z); if (deep && rock(deep, x, z) > -BODY) return false; const body = BODY + ROUTE.room;
    for (const [ax, az, bx, bz, r] of this.near(x, z)) { const lx = bx - ax, lz = bz - az, l = lx * lx + lz * lz, t = l ? Math.max(0, Math.min(1, ((x - ax) * lx + (z - az) * lz) / l)) : 0; if (Math.hypot(x - ax - lx * t, z - az - lz * t) < r + body) return false; } return true;
  }
  private wet(x: number, z: number) { return this.land.depth(x, z, this.sea) > ROUTE.deep; }
  /** Whether one can walk straight from a to b, dry and without a climb that is too steep. The first half metre is given, for one may already lean on something. */
  open(a: Spot, b: Spot): boolean {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / ROUTE.step), swims = this.wet(a.x, a.z); let y = this.land.at(a.x, a.z);
    for (let i = 1; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n, h = this.land.at(x, z), s = d * i / n; if ((h - y) / (d / n) > ROUTE.steep) return false; y = h; if (s > 0.5 && d - s > 0.3 && !this.fits(x, z)) return false; if (!swims && this.wet(x, z)) return false; } return true;
  }
  /** The way from a to b, or as near to it as the search came. */
  route(a: Spot, b: Spot): Route {
    if (this.open(a, b)) return { path: [{ x: b.x, z: b.z }], whole: true };
    const C = ROUTE.cell, W = 4096, H = W / 2, key = (i: number, j: number) => (i + H) * W + j + H, at = (k: number): Spot => ({ x: a.x + (Math.floor(k / W) - H) * C, z: a.z + (k % W - H) * C }), high = (k: number) => { let y = this.heights.get(k); if (y === undefined) { const p = at(k); this.heights.set(k, y = this.land.at(p.x, p.z)); } return y; };
    this.heights.clear(); const cost = new Map<number, number>(), from = new Map<number, number>(), done = new Set<number>(), fit = new Map<number, number>(), heap: [number, number][] = [], left = (k: number) => { const p = at(k); return Math.hypot(p.x - b.x, p.z - b.z); };
    const push = (f: number, k: number) => { let i = heap.push([f, k]) - 1; while (i) { const u = (i - 1) >> 1; if (heap[u]![0] <= heap[i]![0]) break; [heap[u], heap[i]] = [heap[i]!, heap[u]!]; i = u; } };
    const pop = () => { const top = heap[0]!, last = heap.pop()!; if (heap.length) { heap[0] = last; for (let i = 0; ;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c]![0] < heap[m]![0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i]!, heap[m]!]; i = m; } } return top[1]; };
    /** What a square counts for each metre, 0 when no body fits. */ const pays = (k: number) => { let v = fit.get(k); if (v === undefined) { const p = at(k); fit.set(k, v = !this.fits(p.x, p.z) ? 0 : this.wet(p.x, p.z) ? ROUTE.swim : 1); } return v; };
    const start = key(0, 0); let best = start, whole = false; cost.set(start, 0); push(left(start), start);
    while (heap.length && done.size < ROUTE.most) {
      const k = pop(); if (done.has(k)) continue; done.add(k); if (left(k) < left(best)) best = k; if (left(k) < C * 1.1) { best = k; whole = true; break; }
      const i = Math.floor(k / W) - H, j = k % W - H, y = high(k);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { if (!di && !dj) continue; const q = key(i + di, j + dj); if (done.has(q)) continue; const v = pays(q); if (!v) continue; const s = di && dj ? C * Math.SQRT2 : C; if (di && dj && (!pays(key(i + di, j)) || !pays(key(i, j + dj)))) continue; if ((high(q) - y) / s > ROUTE.steep) continue; const c = cost.get(k)! + s * v; if (c >= (cost.get(q) ?? Infinity)) continue; cost.set(q, c); from.set(q, k); push(c + left(q) * ROUTE.keen, q); }
    }
    const way: Spot[] = []; for (let k: number | undefined = best; k !== undefined && k !== start; k = from.get(k)) way.unshift(at(k)); if (whole) way.push({ x: b.x, z: b.z });
    // Corners nobody needs are dropped, so that feet go straight and not along the squares.
    const path: Spot[] = []; let me = a; for (let i = 0; i < way.length;) { let n = i; for (let j = Math.min(way.length - 1, i + 24); j > i; j--) if (this.open(me, way[j]!)) { n = j; break; } path.push(me = way[n]!); i = n + 1; } return { path, whole };
  }
}
