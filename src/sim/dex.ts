// The creatures of the island: what bites where, and the book of them that everybody on the island fills together.
import { FISH, MOBS, SIGHTED, type Swimmer } from './data.ts';
import { make, type Stack } from './bag.ts';
import { seasonAt } from './weather.ts';
import type { Player, World } from './sim.ts';

/** What is known of a creature: how many were caught, and the longest one in centimetres with who caught it. */
export interface Known { n: number; cm?: number; by?: string }
export type Dex = Record<string, Known>;
/** Everything that has a place in the book, in its order. */
export const CREATURES = [...Object.keys(FISH), ...Object.keys(MOBS)];

const isWhen = (when: string | undefined, h: number) => !when || (when === 'dusk' ? Math.abs(h - 6.5) < 2 || Math.abs(h - 18.5) < 2 : (h >= 6 && h < 18.5) === (when === 'day'));
/** What may bite at a place at this hour, and how often each does. `rare` lifts the rare ones. */
export function biting(water: Swimmer['water'], region: string, hour: number, rare = 1): [string, number][] { return Object.entries(FISH).filter(([, f]) => f.water === water && (!f.at || f.at.includes(region)) && (!f.in || f.in === seasonAt(hour).k) && isWhen(f.when, ((hour % 24) + 24) % 24)).map(([k, f]) => [k, f.often * (f.big ? rare : 1)]); }
/** The water at a place: lakes and streams are fresh. */
export const waterAt = (w: World, x: number, z: number) => (w.land.lakeAt(x, z) || w.land.streamAt(x, z) ? 'fresh' as const : 'sea' as const);
const drawn = (w: World, l: [string, number][]) => { let q = w.rand() * l.reduce((s, o) => s + o[1], 0); return (l.find((o) => (q -= o[1]) <= 0) ?? l[0]!)[0]; };
/** What takes the hook of somebody at the water before them, and how long it is. Luck brings the big ones. */
export function hooked(w: World, p: Player, luck: number, lure: number): { k: string; cm: number } {
  const r = [2, 4, 6].find((d) => w.land.depth(p.x + Math.sin(p.ry) * d, p.z + Math.cos(p.ry) * d, w.sea) > 0.4) ?? 2, x = p.x + Math.sin(p.ry) * r, z = p.z + Math.cos(p.ry) * r;
  const k = drawn(w, biting(waterAt(w, x, z), w.land.regionAt(x, z).id, w.hour, (1 + luck) * lure)), [a, b] = FISH[k]!.cm; return { k, cm: Math.round(a + (b - a) * w.rand() ** (1.8 / (1 + luck * 0.4))) };
}
/** What swam into a trap: only small ones fit. */
export function netted(w: World, p: Player | null, x: number, z: number, n: number): Stack { const k = drawn(w, biting(waterAt(w, x, z), w.land.regionAt(x, z).id, w.hour).filter(([q]) => !FISH[q]!.big)); if (p) noted(w, p, k, undefined, n); return make(k, n, w.hour); }
/** Writes a catch into the book and tells everybody. Returns whether it is the longest of its kind so far. */
export function noted(w: World, p: Player, k: string, cm?: number, n = 1): boolean {
  const was = w.dex[k], top = cm !== undefined && cm > (was?.cm ?? 0); w.dex[k] = { ...was, n: (was?.n ?? 0) + n, ...(top ? { cm, by: p.name } : {}) };
  w.emit(null, { e: 'dex', k, v: w.dex[k], ...(was ? {} : { by: p.id }) }); return top && !!was?.cm;
}
/** Beasts go into the book as soon as somebody sees them from near. */
export function sighted(w: World, p: Player) { for (const m of w.mobs.values()) if (!w.dex[m.k] && Math.hypot(m.x - p.x, m.z - p.z) < SIGHTED) { w.dex[m.k] = { n: 0 }; w.emit(null, { e: 'dex', k: m.k, v: w.dex[m.k], by: p.id }); } }
/** What a save holds of the book, and nothing that has no place in it. */
export const readDex = (raw: unknown): Dex => Object.fromEntries(Object.entries((raw ?? {}) as Dex).filter(([k, v]) => CREATURES.includes(k) && Number.isFinite(v?.n)));
