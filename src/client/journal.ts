// The pictures in the journal: one a day, of its best moment, drawn in charcoal and kept on this computer.
import { clamp } from '../sim/rng.ts';
import type { Land } from '../sim/land.ts';
import { PROPS } from '../sim/data.ts';
import Coal from './coal.worker.ts?worker&inline';
import type { Shot } from './gfx/stage.ts';

/** A picture and the line under it; `rank` is how much the moment is worth. */
export interface Page { line: string; rank: number; url: string }
interface Spot { x: number; y: number; z: number; ry: number }
/** Degrees off the front of the player the picture may be taken from, the best first; the least share of the people that must be seen; and the seconds a moment waits for a free view. */
export const SKETCH = { from: [35, -35, 60, -60, 10, 90, -90, 130, -130], seen: 0.72, least: 0.4, waits: 9, near: 6, every: 0.7 };

/** Where to stand for a picture: in front of `me`, with everyone in `all` in it and nothing big in the way. */
export function stand(land: Pick<Land, 'at' | 'propsNear'>, me: Spot, all: Spot[], gone: { has(id: string): boolean }, blocks: { x: number; z: number; r: number }[] = []): { eye: [number, number, number]; to: [number, number, number] }[] {
  const x = all.reduce((s, p) => s + p.x, 0) / all.length, z = all.reduce((s, p) => s + p.z, 0) / all.length, r = Math.max(...all.map((p) => Math.hypot(p.x - x, p.z - z))) + 0.9, d = clamp(r / 0.27, 6.2, 13), y = me.y + 0.85, trees = [...land.propsNear(x, z, d + 2)].filter((p) => (PROPS[p.kind]!.r ?? 0) > 0 && !gone.has(p.id)).map((p) => ({ x: p.x, z: p.z, r: PROPS[p.kind]!.r! + 0.5 })).concat(blocks);
  return SKETCH.from.flatMap((off) => {
    const a = me.ry + off * Math.PI / 180, ux = Math.sin(a), uz = Math.cos(a), ex = x + ux * d, ez = z + uz * d, ey = Math.max(y + d * 0.2, land.at(ex, ez) + 0.9); if (ey > y + d * 0.55) return [];
    for (let i = 1; i < 10; i++) { const t = i / 10; if (land.at(x + ux * d * t, z + uz * d * t) > y + (ey - y) * t - 0.3) return []; }
    if (trees.some((p) => { const t = (p.x - x) * ux + (p.z - z) * uz; return t > r && t < d + p.r && Math.abs((p.x - x) * uz - (p.z - z) * ux) < p.r + r * (1 - t / d); })) return [];
    const side = off < 0 ? -1 : 1, slip = d * 0.07 * side; return [{ eye: [ex, ey, ez] as [number, number, number], to: [x + uz * slip, y + d * 0.035, z - ux * slip] as [number, number, number] }];
  });
}

const open = () => new Promise<IDBDatabase>((ok, no) => { const q = indexedDB.open('mulmaru', 1); q.onupgradeneeded = () => q.result.createObjectStore('journal'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
type Kept = { blob: Blob; line: string; rank: number };

/** The pictures of one survivor on one island. */
export class Journal {
  private pages = new Map<number, Page>(); private wish: { day: number; line: string; rank: number; from: number; to: number; tries: number; best?: Shot & { share: number } } | null = null; private making = { day: 0, rank: 0 }; private busy = false; private next = 0; private over = false;
  /** `camp` tells islands and people apart; `fresh` is called when a new page is dry. */
  constructor(private camp: string, private fresh: (day: number) => void, /** tells the player that a picture could not be read or kept */ private lost: (e: unknown) => void = (e) => console.warn('journal picture lost', e)) { void this.load(); }
  private async load() { try { const db = await open(), s = db.transaction('journal').objectStore('journal'), range = IDBKeyRange.bound(`${this.camp}/`, `${this.camp}/~`), keys = s.getAllKeys(range), all = s.getAll(range); all.onsuccess = () => { if (this.over) return; (all.result as Kept[]).forEach((p, i) => { const day = Number(String(keys.result[i]).split('/').at(-1)); if (!this.pages.has(day)) this.put(day, p); }); db.close(); }; } catch (e) { this.lost(e); } }
  private put(day: number, p: Kept) { const old = this.pages.get(day); if (old) URL.revokeObjectURL(old.url); this.pages.set(day, { line: p.line, rank: p.rank, url: URL.createObjectURL(p.blob) }); }
  /** The picture of a day. */
  of(day: number): Page | undefined { return this.pages.get(day); }
  /** Something worth drawing happens; it is drawn if the day has nothing better. `after` lets the body take its pose first. */
  moment(t: number, day: number, rank: number, line: string, after = 0.8) { if (rank <= (this.pages.get(day)?.rank ?? 0) || (this.making.day === day && rank <= this.making.rank) || (this.wish && this.wish.day === day && rank <= this.wish.rank)) return; this.wish = { day, line, rank, from: t + after, to: t + after + SKETCH.waits, tries: 0 }; }
  /** Looks for a good view of the moment, a few times a second at most; `take` gives the next one, or null while there is none. */
  async tick(t: number, take: (n: number) => Promise<Shot | null> | null) {
    const w = this.wish; if (!w || this.busy || t < w.from || t < this.next) return; this.next = t + SKETCH.every; this.busy = true;
    try {
      const s = await take(w.tries++); if (this.over || this.wish !== w) return; if (s) { let all = 0, seen = 0; for (let i = 0; i < s.who.length; i += 7) if (s.who[i]! > 0) { all++; if (s.who[i]! <= s.far[i]! + 0.06) seen++; } const share = all * 7 / s.who.length > 0.006 ? seen / all : 0; if (share > (w.best?.share ?? 0)) w.best = { ...s, share }; }
      const good = w.best && (w.best.share >= SKETCH.seen || ((t > w.to || w.tries >= SKETCH.from.length) && w.best.share >= SKETCH.least)); if (!good) { if (t > w.to) this.wish = null; return; }
      this.wish = null; this.making = { day: w.day, rank: w.rank }; const { share: _, ...shot } = w.best!, blob = await this.draw({ ...shot, seed: w.day * 7919 + w.rank }); if (this.over) return; const p = { blob, line: w.line, rank: w.rank }; this.put(w.day, p); this.fresh(w.day); const db = await open(); const x = db.transaction('journal', 'readwrite'); x.objectStore('journal').put(p, `${this.camp}/${w.day}`); x.oncomplete = () => db.close();
    } catch (e) { this.lost(e); this.wish = null; } finally { this.busy = false; this.making = { day: 0, rank: 0 }; }
  }
  private draw(f: Shot & { seed: number }) { return new Promise<Blob>((ok, no) => { const hand = new Coal(); hand.onmessage = (e: MessageEvent<Blob>) => { hand.terminate(); ok(e.data); }; hand.onerror = (e) => { hand.terminate(); no(new Error(e.message)); }; hand.postMessage(f, [f.rgb.buffer, f.far.buffer, f.who.buffer, f.soil.buffer] as Transferable[]); }); }
  /** The island is left. */
  close() { this.over = true; this.pages.forEach((p) => URL.revokeObjectURL(p.url)); this.pages.clear(); }
}
