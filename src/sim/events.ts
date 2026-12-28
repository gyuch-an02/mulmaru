// The island's own ideas: a boat washed in, a falling star, wolves in the night. Rules in design/gdd/events-and-luck.md.
import { DIFFICULTY, EVENT, EVENTS } from './data.ts';
import { deepAt } from './deep.ts';
import { befall } from './finds.ts';
import { lerp } from './rng.ts';
import type { Player, World } from './sim.ts';
import { daylight } from './weather.ts';

const pickOf = (w: World, list: [string, number][]) => { let q = w.rand() * list.reduce((s, l) => s + l[1], 0); for (const [k, v] of list) { q -= v; if (q <= 0) return k; } return list[0]?.[0] ?? ''; };
/** Dry, gentle ground between two distances of a point, or null. */
export function spotNear(w: World, x: number, z: number, near: number, far: number, tries = 40): { x: number; z: number } | null {
  for (let i = 0; i < tries; i++) { const a = w.rand() * 6.283, r = lerp(near, far, w.rand()), q = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }; if (Math.abs(q.x) < 960 && Math.abs(q.z) < 960 && w.land.at(q.x, q.z) > 1.8 && w.land.slope(q.x, q.z) < 0.45 && !w.land.lakeAt(q.x, q.z, 2) && !w.land.places.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 14) && !w.land.propsNear(q.x, q.z, 1.6).length) return q; } return null;
}
const shoreNear = (w: World, p: Player, from = 30) => w.land.shore.map((s) => ({ s, d: Math.hypot(s.x - p.x, s.z - p.z) })).filter((q) => q.d > from).sort((a, b) => a.d - b.d)[Math.floor(w.rand() * 5)]!;

/** Makes one thing happen near a player; false when this is not the place for it. */
export function happen(w: World, k: string, p: Player): boolean {
  const near = (): { x: number; z: number } | null => spotNear(w, p.x, p.z, EVENT.near, EVENT.far); let at: { x: number; z: number } | null = null; const friends = w.here().length - 1;
  if (k === 'boat') { const s = shoreNear(w, p); if (s.d > 350) return false; at = s.s; w.put({ k: 'cache', v: 'boat', x: at.x, z: at.z, ry: s.s.ry + Math.PI / 2 + 0.3, bag: w.bagOf(w.roll('boat'), 12), due: w.hour + EVENT.stays * 2 }); }
  else if (k === 'meteor') { at = near(); if (!at) return false; w.put({ k: 'cache', v: 'meteor', ...at, ry: w.rand() * 6, bag: w.bagOf(w.roll('meteor'), 6), due: w.hour + EVENT.stays * 2 }); }
  else if (k === 'whale' || k === 'struck') { at = befall(w, k, p); if (!at) return false; }
  else if (k === 'shoal') { const s = shoreNear(w, p, 0); if (s.d > 250) return false; at = s.s; w.shoal = w.hour + EVENT.shoal; }
  else if (k === 'crabs') { const s = shoreNear(w, p, 12); if (s.d > 140) return false; at = s.s; for (let i = 0; i < 9 + friends * 3; i++) w.addMob('crab', at.x + (w.rand() - 0.5) * 14, at.z + (w.rand() - 0.5) * 14); }
  else {
    at = near(); if (!at) return false;
    if (k === 'deer') { const m = w.addMob('deer', at.x, at.z); m.hp *= 0.4; m.bleed = 1e9; }
    if (k === 'fox') w.addMob('fox', at.x, at.z).next = 0;
    if (k === 'wolves') { const n = Math.round(2 * DIFFICULTY[w.diff]!.wolves + w.day / 12) + friends; for (let i = 0; i < Math.max(1, Math.min(6, n)); i++) { const m = w.addMob('wolf', at.x + i * 2, at.z + (i % 2) * 2); m.mad = p.id; m.hunt = w.hour + 2.5; } }
    if (k === 'bear') { const m = w.addMob('bear', at.x, at.z); m.mad = p.id; m.hunt = w.hour + 2; }
  }
  const E = EVENTS[k]!; if (E.bad) for (const q of w.here()) if (q.asleep && Math.hypot(q.x - p.x, q.z - p.z) < 60) w.wake(q);
  w.emit(null, { e: 'event', k, x: at.x, z: at.z }); return true;
}
/** Decides whether something happens now. */
export function fate(w: World) {
  const here = w.here().filter((p) => !p.down && !deepAt(p.x, p.z)); if (w.hour < w.nextEvent || !here.length) return; const night = daylight(w.hour) < 0.3, p = here[Math.floor(w.rand() * here.length)]!;
  const list = Object.entries(EVENTS).filter(([k, e]) => e.weight && k !== w.lastEvent && (!e.night || night) && w.day >= (e.from ?? 1) && (k !== 'bear' || p.bag.some((s) => s && (s.k === 'meat' || s.k === 'fish')))).map(([k, e]): [string, number] => [k, e.weight * (e.bad ? w.rule.trouble : 1)]);
  const k = pickOf(w, list); w.nextEvent = w.hour + (k && happen(w, k, p) ? lerp(EVENT.every[0], EVENT.every[1], w.rand()) : 0.5); if (w.nextEvent > w.hour + 1) w.lastEvent = k;
}
/** A letter from a bottle names a place; the chest there is real. */
export function letter(w: World, p: Player) { p = w.land.outside(p); const at = spotNear(w, p.x, p.z, 110, 380, 300) ?? spotNear(w, 0, 300, 0, 300, 400); if (!at) return false; w.put({ k: 'mound', ...at, ry: w.rand() * 6 }); w.emit(null, { e: 'letter', ...at, id: p.id }); return true; }
