// The keeper's story: what he left on the island, what relighting his lamp takes, and the ship that sees it. Rules in design/gdd/story.md.
import { FILM, STORY, STRAYS, TALE, type Beat, type Leaf } from './data.ts';
import type { Land } from './land.ts';
import type { Obj, Player, World } from './sim.ts';
import { deed } from './skills.ts';
import { seat } from './spring.ts';

/** How far the story has come. Shared by everyone in the world and kept in the save. */
export interface Tale { /** ids of finished beats, in the order they were done */ done: string[]; /** the hour the lamp was lit, or 0 */ lit: number; /** the hour the ship comes, or 0 */ ship: number; /** the hour from which the mine may be guarded again */ guard: number }
export const newTale = (): Tale => ({ done: [], lit: 0, ship: 0, guard: 0 });

/** The shore below the north lighthouse, where the ship's boat lands. */
export function landing(land: Land): { x: number; z: number; ry: number } { const n = land.places.find((p) => p.id === 'north')!; return land.shore.reduce((a, b) => (Math.hypot(b.x - n.x, b.z - n.z) < Math.hypot(a.x - n.x, a.z - n.z) ? b : a)); }
const berths = new WeakMap<Land, { x: number; z: number; out: number }>();
/** Where the ship lies at anchor and which way it sails: the nearest water off the landing without a shoal beside it or on its way out. */
export function anchorage(land: Land): { x: number; z: number; out: number } {
  const was = berths.get(land); if (was) return was; const p = landing(land), sea = Math.atan2(p.x, p.z); let best = { x: 0, z: 0, out: sea }, least = Infinity;
  for (let d = FILM.anchor; d <= FILM.anchor + 40; d += 8) for (let i = 0; i <= 8; i++) {
    const out = sea + Math.ceil(i / 2) * (i % 2 ? 0.2 : -0.2), x = p.x + Math.sin(out) * d, z = p.z + Math.cos(out) * d; let top = -Infinity;
    for (let far = -16; far <= FILM.sails; far += 4) for (let side = -16; side <= 16; side += 4) top = Math.max(top, land.at(x + Math.sin(out) * far + Math.cos(out) * side, z + Math.cos(out) * far - Math.sin(out) * side));
    const cost = Math.max(0, top + FILM.draught) * 100 + (d - FILM.anchor) / 8 + i / 2; if (cost < least) { least = cost; best = { x, z, out }; }
  }
  berths.set(land, best); return best;
}
/** All that lies on the island for the story, by its id. */
export const leaf = (id?: string): Leaf | undefined => STORY.find((b) => b.id === id) ?? STRAYS.find((b) => b.id === id);
/** Where a beat happens. The dog's own place is wherever she sits. */
export function placeOf(land: Land, b: Leaf): { x: number; z: number; ry: number } { if (b.id === 'ship') return landing(land); const p = seat(land, b) ?? { id: '', x: 0, z: 0, ry: 0 }, [dx, dz] = b.there && p.id === b.moved ? b.there : b.off, c = Math.cos(p.ry), s = Math.sin(p.ry); return { x: p.x + dx * c + dz * s, z: p.z - dx * s + dz * c, ry: p.ry }; }
/** The beat the story waits for now, or null when nothing is left to do. The ship counts only while it is here. */
export function next(t: Tale, here = false): Beat | null { return STORY.find((b) => !t.done.includes(b.id) && (b.id !== 'ship' || here)) ?? null; }
/** What is still missing before the lamp can burn. */
export const missing = (t: Tale) => STORY.filter((b) => b.part && !t.done.includes(b.id)).map((b) => b.part!);

/** Lays out what the story needs and is not there yet: a new island, or a save from before the story. */
export function setOut(w: World) { for (const b of [...STORY, ...STRAYS]) if ((!('only' in b) || w.land.places.some((p) => p.id === b.only)) && b.id !== 'dog' && b.id !== 'ship' && !(b.part && w.tale.done.includes(b.id)) && ![...w.objs.values()].some((o) => o.k === 'tale' && o.v === b.id)) w.put({ k: 'tale', v: b.id, ...placeOf(w.land, b) }); if (w.dog.friend) finish(w, 'dog'); }
/** Marks a beat as done and tells everyone. */
export function finish(w: World, id: string, p?: Player) { if (w.tale.done.includes(id)) return; w.tale.done.push(id); w.emit(null, { e: 'tale', id, by: p?.id ?? '', tale: w.tale }); if (['fisher', 'hunter', 'hut'].every((k) => w.tale.done.includes(k))) for (const q of w.here()) deed(w, q, 'notes'); }

/** A player reads, takes, lights or boards what the story left here. */
export function touch(w: World, p: Player, o: Obj, how: string) {
  const b = leaf(o.v), t = w.tale; if (!b) return;
  if (b.id === 'ship') { if (how === 'leave') { deed(w, p, 'home'); w.emit(null, { e: 'leave', id: p.id, days: Math.max(1, Math.floor((w.hour - p.born) / 24)) }); } if (how === 'stay') { w.remove(o.id); t.ship = w.hour + TALE.again; w.emit(null, { e: 'stay', id: p.id }); } return; }
  if (b.id === 'north') { if (t.lit) { w.emit(p.id, { e: 'page', id: b.id }); return; } const need = missing(t); if (need.length) return w.no(p, 'part', need[0]); return w.start(p, 'light', TALE.light, () => { if (t.lit) return; t.lit = w.hour; t.ship = dawnAfter(w.hour + TALE.sail); finish(w, 'north', p); w.emit(null, { e: 'lamp', id: p.id }); for (const q of w.here()) deed(w, q, 'lamp'); }, true, 'lamp'); }
  w.start(p, b.page ? 'read' : 'pick', TALE.read, () => { if (!w.objs.has(o.id)) return; if (b.part) w.remove(o.id); if (b.page) w.emit(p.id, { e: 'page', id: b.id }); if (!STRAYS.includes(b)) finish(w, b.id, p); }, true, `o${o.id}`);
}
const dawnAfter = (h: number) => { const d = Math.floor(h / 24) * 24 + TALE.dawn; return d >= h ? d : d + 24; };

/** Brings the ship when its hour has come and the bear to the mine while the lens is there. */
export function voyage(w: World) {
  const t = w.tale; if (t.ship && w.hour >= t.ship && w.here().length) { t.ship = 0; const at = landing(w.land); w.put({ k: 'tale', v: 'ship', ...at }); w.emit(null, { e: 'ship', x: at.x, z: at.z }); }
  if (!t.done.includes('mine') && w.hour > t.guard) { const m = w.land.places.find((q) => q.id === 'mine')!, near = w.here().some((p) => { const d = Math.hypot(p.x - m.x, p.z - m.z); return d < TALE.bear && d > TALE.bear / 2; }); if (near) { t.guard = w.hour + TALE.guards; w.addMob('bear', m.x + Math.sin(m.ry) * 9, m.z + Math.cos(m.ry) * 9); } }
}
