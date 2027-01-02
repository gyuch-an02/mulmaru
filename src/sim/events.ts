// The island's own ideas: a boat washed in, a falling star, wolves in the night. Rules in design/gdd/events-and-luck.md.
import { is } from './bag.ts';
import { DIFFICULTY, EVENT, EVENTS, SHOAL } from './data.ts';
import { CATS, stray } from './cats.ts';
import { deepAt } from './deep.ts';
import { netted } from './dex.ts';
import { befall } from './finds.ts';
import { SIZE } from './land.ts';
import { lerp } from './rng.ts';
import type { Player, World } from './sim.ts';
import { daylight } from './weather.ts';

const pickOf = (w: World, list: [string, number][]) => { let q = w.rand() * list.reduce((s, l) => s + l[1], 0); for (const [k, v] of list) { q -= v; if (q <= 0) return k; } return list[0]?.[0] ?? ''; };
/** Dry, gentle ground between two distances of a point, or null. */
export function spotNear(w: World, x: number, z: number, near: number, far: number, tries = 40): { x: number; z: number } | null {
  for (let i = 0; i < tries; i++) { const a = w.rand() * 6.283, r = lerp(near, far, w.rand()), q = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }; if (Math.abs(q.x) < SIZE / 2 - 64 && Math.abs(q.z) < SIZE / 2 - 64 && !deepAt(q.x, q.z) && w.land.at(q.x, q.z) > 1.8 && w.land.slope(q.x, q.z) < 0.45 && !w.land.lakeAt(q.x, q.z, 2) && !w.land.places.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 14) && !w.land.propsNear(q.x, q.z, 1.6).length) return q; } return null;
}
const shoreNear = (w: World, p: Player, from = 30) => w.land.shore.map((s) => ({ s, d: Math.hypot(s.x - p.x, s.z - p.z) })).filter((q) => q.d > from).sort((a, b) => a.d - b.d)[Math.floor(w.rand() * 5)]!;

/** Where a shoal lies, and until when. */
export interface Shoal { x: number; z: number; till: number }
/** The shoal somebody at a place can reach with a rod, if any. */
export const shoalAt = (w: World, x: number, z: number): Shoal | null => (w.shoal && w.hour < w.shoal.till && Math.hypot(w.shoal.x - x, w.shoal.z - z) < SHOAL.r ? w.shoal : null);
/** A shoal is driven to the beach: it boils in the water off the sand, and some lie on it already. */
function beach(w: World, s: { x: number; z: number }): { x: number; z: number } {
  /* the nearest water deep enough to swarm in */ let at = s, deep = 0; for (const r of [9, 13, 18, 24]) { if (deep > 0.9) break; for (let a = 0; a < 6.28; a += 0.4) { const q = { x: s.x + Math.sin(a) * r, z: s.z + Math.cos(a) * r }, d = Math.min(1.5, w.land.depth(q.x, q.z, w.sea)); if (d > deep) { deep = d; at = q; } } }
  w.shoal = { x: at.x, z: at.z, till: w.hour + EVENT.shoal }; let left = SHOAL.strands;
  for (let i = 0; i < 80 && left; i++) { const x = s.x + (w.rand() - 0.5) * 2 * SHOAL.spread, z = s.z + (w.rand() - 0.5) * 2 * SHOAL.spread, y = w.land.at(x, z) - w.sea; if (y < 0.15 || y > 1.3 || w.land.propsNear(x, z, 0.8).length) continue; w.dropPack(x, z, [netted(w, null, at.x, at.z, 1 + Math.floor(w.rand() * 3))], SHOAL.lies, 'stranded'); left--; }
  return at;
}

/** Makes one thing happen near a player; false when this is not the place for it. */
export function happen(w: World, k: string, p: Player): boolean {
  const near = (): { x: number; z: number } | null => spotNear(w, p.x, p.z, EVENT.near, EVENT.far); let at: { x: number; z: number } | null = null; const friends = w.here().length - 1;
  if (k === 'boat') { const s = shoreNear(w, p); if (s.d > 350) return false; at = s.s; w.put({ k: 'cache', v: 'boat', x: at.x, z: at.z, ry: s.s.ry + Math.PI / 2 + 0.3, bag: w.bagOf(w.roll('boat'), 12), due: w.hour + EVENT.stays * 2 }); }
  else if (k === 'meteor') { at = near(); if (!at) return false; w.put({ k: 'cache', v: 'meteor', ...at, ry: w.rand() * 6, bag: w.bagOf(w.roll('meteor'), 6), due: w.hour + EVENT.stays * 2 }); }
  else if (k === 'whale' || k === 'struck') { at = befall(w, k, p); if (!at) return false; }
  else if (k === 'shoal') { const s = shoreNear(w, p, 0); if (s.d > 250) return false; at = beach(w, s.s); }
  else if (k === 'crabs') { const s = shoreNear(w, p, 12); if (s.d > 140) return false; at = s.s; for (let i = 0; i < 9 + friends * 3; i++) w.addMob('crab', at.x + (w.rand() - 0.5) * 14, at.z + (w.rand() - 0.5) * 14); }
  else if (k === 'cat') { at = spotNear(w, p.x, p.z, CATS.met.near, CATS.met.far); if (!at) return false; stray(w, at, p); }
  else {
    at = near(); if (!at) return false;
    if (k === 'deer') { const m = w.addMob('deer', at.x, at.z); m.hp *= 0.4; m.bleed = 1e9; }
    if (k === 'fox') w.addMob('fox', at.x, at.z).next = 0;
    if (k === 'wolves') { const n = Math.round(2 * DIFFICULTY[w.diff]!.wolves + w.day / 12) + friends; for (let i = 0; i < Math.max(1, Math.min(6, n)); i++) { const m = w.addMob('wolf', at.x + i * 2, at.z + (i % 2) * 2); m.mad = p.id; m.hunt = w.hour + 2.5; } }
    if (k === 'bear') { const m = w.addMob('bear', at.x, at.z); m.mad = p.id; m.hunt = w.hour + 2; }
  }
  const E = EVENTS[k]!; if (E.bad) for (const q of w.here()) if (q.asleep && Math.hypot(q.x - p.x, q.z - p.z) < 60) w.wake(q);
  w.emit(null, { e: 'event', k, x: at.x, z: at.z, ...(k === 'shoal' ? { till: w.shoal!.till } : {}) }); return true;
}
/** Decides whether something happens now. */
export function fate(w: World) {
  const here = w.here().filter((p) => !p.down && !deepAt(p.x, p.z)); if (w.hour < w.nextEvent || !here.length) return; const night = daylight(w.hour) < 0.3, p = here[Math.floor(w.rand() * here.length)]!;
  const list = Object.entries(EVENTS).filter(([k, e]) => e.weight && k !== w.lastEvent && (!e.night || night) && w.day >= (e.from ?? 1) && (k !== 'bear' || p.bag.some((s) => s && (s.k === 'meat' || is(s, 'fish'))))).map(([k, e]): [string, number] => [k, e.weight * (e.bad ? w.rule.trouble : 1)]);
  const k = pickOf(w, list); w.nextEvent = w.hour + (k && happen(w, k, p) ? lerp(EVENT.every[0], EVENT.every[1], w.rand()) : 0.5); if (w.nextEvent > w.hour + 1) w.lastEvent = k;
}
/** A letter from a bottle names a place; the chest there is real. */
export function letter(w: World, p: Player) { p = w.land.outside(p); const at = spotNear(w, p.x, p.z, 110, 380, 300) ?? spotNear(w, 0, 300, 0, 300, 400); if (!at) return false; w.put({ k: 'mound', ...at, ry: w.rand() * 6 }); w.emit(null, { e: 'letter', ...at, id: p.id }); return true; }
