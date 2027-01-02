// A canoe for two: it glides by its paddles, stops where the bottom is too near, and is dragged over land like a trunk.
// The page of whoever steers and the server move it by the same rule. Rules in design/gdd/canoe.md.
import { shut } from './tideland.ts';
import { deepAt } from './deep.ts';
import { CANOE, MOVE, STOCK } from './data.ts';
import { clamp } from './rng.ts';
import { worth } from './sites.ts';
import { aboard, led } from './stock.ts';
import { hands } from './together.ts';
import { SIZE, type Land } from './land.ts';
import type { Command, DogAt, Obj, Player, World } from './sim.ts';
import { dismount, mountOf } from './pony.ts';
import { outOf, solids, touches, walled, type Spot } from './walk.ts';

/** Who sits where: the number of a canoe, and 0 behind or 1 in front. */
export interface Ride { id: number; seat: number }
/** A canoe under way: where it is, which way its bow points, and how fast it goes. */
export interface Hull extends Spot { ry: number; v: number }
type Able = { ride?: Ride | null; down: number; asleep: boolean };
const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z), HOLD = [-CANOE.hull, 0, CANOE.hull] as const;

/** Where the one in a seat is. */
export const seatAt = (o: Spot & { ry: number }, seat: number): Spot => outOf(o, 0, CANOE.seats[seat]!);
/** Whoever steers a canoe: the one behind, or the other when that one is gone or fallen. */
export const helmOf = <T extends Able>(all: Iterable<T>, id: number): T | undefined => [...all].filter((p) => p.ride?.id === id && !p.down && !p.asleep).sort((a, b) => a.ride!.seat - b.ride!.seat)[0];
/** Metres a second at full stroke: by its materials, how many paddle, the wind, and how tired the one who steers is. */
export const stride = (o: Pick<Obj, 'k' | 'of'>, two: boolean, wind: number, rest: number) => (two ? CANOE.two : CANOE.solo) * worth(o.k, o.of).pace * (1 - CANOE.gale.slows * clamp((wind - CANOE.gale.from) / (1 - CANOE.gale.from))) * (rest < 8 ? MOVE.exhausted : 1);
/** The least water under it, from stern to bow. */
export const under = (land: Land, h: Spot & { ry: number }, sea: number) => Math.min(...HOLD.map((l) => { const q = outOf(h, 0, l); return land.depth(q.x, q.z, sea); }));
/** Whether it floats in its middle, so that it can be got into. */
export const floats = (land: Land, o: Spot, sea: number) => land.depth(o.x, o.z, sea) >= CANOE.draft;

/** Paddles for `dt` seconds towards `to`, a way to go, or lets it run out. It turns as it goes, backs off when asked to go behind itself, and what is aground may still go where there is more water. */
export function paddle(land: Land, objs: Iterable<Obj>, gone: { has(id: string): boolean }, h: Hull, to: Spot | null, top: number, sea: number, dt: number): void {
  let turn = 0, want = 0; if (to) { const off = Math.atan2(Math.sin(Math.atan2(to.x, to.z) - h.ry), Math.cos(Math.atan2(to.x, to.z) - h.ry)), c = Math.cos(off); turn = clamp(off * 2.5, -CANOE.turn, CANOE.turn) * dt; want = top * (c > 0 ? c : c * CANOE.back); }
  h.v += (want - h.v) * Math.min(1, dt * (to ? CANOE.gains : CANOE.slows)); if (!to && Math.abs(h.v) < 0.05) h.v = 0; if (!turn && !h.v) return;
  const near = [...solids(land, objs, gone, h.x, h.z, 4), ...shut(land, sea)], hits = (q: Spot & { ry: number }) => HOLD.filter((l) => touches(near, outOf(q, 0, l), CANOE.beam)).length, was = Math.min(CANOE.draft, under(land, h, sea)), hit = hits(h), edge = SIZE / 2 - 40;
  const go = (ry: number, v: number) => { const q = { x: clamp(h.x + Math.sin(ry) * v * dt, -edge, edge), z: clamp(h.z + Math.cos(ry) * v * dt, -edge, edge), ry }; /* the caves lie hidden off the corners of the sea */ if (HOLD.some((l) => { const e = outOf(q, 0, l); return deepAt(e.x, e.z); }) || under(land, q, sea) < was - 1e-6 || hits(q) > hit) return false; Object.assign(h, q); return true; };
  if (go(h.ry + turn, h.v) || (turn && go(h.ry, h.v))) return; h.v = 0; if (turn) go(h.ry + turn, 0);
}

// ---- getting in and out ----------------------------------------------------------------------------
/** Whoever has a seat in a canoe or on a pony. */
export const crew = (w: World, id: number) => [...w.players.values()].filter((p) => p.ride?.id === id);
/** Whether anybody sits in it. */
export const manned = (w: World, o: Obj) => crew(w, o.id).length > 0;
/** Moves one who sits, with whatever they are busy with. */
export const place = (p: Player, at: Spot) => { if (p.busy) { p.busy.x += at.x - p.x; p.busy.z += at.z - p.z; } p.x = at.x; p.z = at.z; };
/** Gets into a canoe that floats. Someone who left the game gives up the seat when it is needed. */
export function board(w: World, p: Player, o: Obj) {
  if (p.ride) return; if (!floats(w.land, o, w.sea)) return w.no(p, 'aground'); if (hands(w, `o${o.id}`).length) return w.no(p, 'held');
  const mine = led(w, p.id); if (mine.some((m) => STOCK[m.k]!.steed)) return w.no(p, 'toobig'); if (mine.length && /* one goat fills it, or two hens */ [...mine, ...aboard(w, o.id)].reduce((n, m) => n + 1 / STOCK[m.k]!.lead, 0) > 1) return w.no(p, 'crowded');
  let on = crew(w, o.id); if (on.length >= CANOE.seats.length) { const off = on.find((q) => !q.on); if (!off) return w.no(p, 'crowded'); const s = w.land.shore.reduce((b, q) => (dist(q, off) < dist(b, off) ? q : b)); off.ride = null; off.x = s.x; off.z = s.z; on = crew(w, o.id); }
  p.ride = { id: o.id, seat: on.some((q) => q.ride!.seat === 0) ? 1 : 0 }; p.ry = o.ry; p.pose = 'ride'; p.open = null; place(p, seatAt(o, p.ride.seat)); w.emit(null, { e: 'snd', k: 'splash', x: o.x, z: o.z });
}
/** Where one gets out: the nearest ground to stand on, else over the side into the water. */
function ashore(w: World, o: Obj): Spot {
  const near = solids(w.land, w.objs.values(), w.gone, o.x, o.z, CANOE.step + 1);
  for (let r = 1; r <= CANOE.step; r += 0.4) { let best: Spot | null = null, low = CANOE.wades; for (let a = 0; a < 6.28; a += 0.3) { const q = { x: o.x + Math.sin(a) * r, z: o.z + Math.cos(a) * r }, d = w.land.depth(q.x, q.z, w.sea); if (d < low && w.land.slope(q.x, q.z) < 1 && !touches(near, q, 0.3) && !walled(w.land, w.objs.values(), q)) { low = d; best = q; } } if (best) return best; }
  return outOf(o, 1.1, 0);
}
/** Gets out of the canoe. */
export function debark(w: World, p: Player) { const o = w.objs.get(p.ride?.id ?? -1); p.ride = null; p.busy = null; p.pose = 'idle'; if (!o) return; Object.assign(p, ashore(w, o)); w.changed(o); w.emit(p.id, { e: 'put', x: p.x, z: p.z }); }
/** What cannot be done from a canoe. */
export const landOnly = (p: Player, m: Command) => ['roll', 'grab', 'build', 'shift', 'lead', 'prop', 'pull', 'dog'].includes(m.c) || (m.c === 'obj' && m.id !== p.ride!.id);
/** A word from the page of someone aboard: whoever steers brings the canoe along, the other only paddles and looks about. */
export function rowTo(w: World, p: Player, m: Command) {
  const o = w.objs.get(p.ride!.id), x = Number(m.x), z = Number(m.z), ry = Number(m.ry), way = Number(m.way); if (!o || !Number.isFinite(ry)) return; p.ry = ry; p.pose = m.pose === 'row' ? 'row' : 'ride'; p.aim = m.aim === true;
  if (helmOf(w.here(), o.id) !== p || m.way === undefined || ![x, z, way].every(Number.isFinite)) return; const gone = Math.hypot(x - o.x, z - o.z);
  if (gone > 4 || Math.abs(x) > SIZE / 2 - 30 || Math.abs(z) > SIZE / 2 - 30 || deepAt(x, z)) { w.changed(o); w.emit(p.id, { e: 'put', x: p.x, z: p.z }); return; }
  o.x = x; o.z = z; o.ry = way; for (const q of crew(w, o.id)) { place(q, seatAt(o, q.ride!.seat)); if (gone && q.on) w.tally(q, 'row', gone / 1000); }
}
/** Lets go of a canoe or a pony that is no more, and of whoever is beyond help. */
export function keepSeats(w: World) { for (const p of w.players.values()) if (p.ride) { if (mountOf(w, p)) { /* whoever falls, falls off */ if (p.down || p.over) dismount(w, p); } else if (!w.objs.has(p.ride.id) || p.over) p.ride = null; } }
/** The dog jumps in after her person, sits in the middle, and gets out with them. True while she is aboard. */
export function dogAboard(w: World, g: DogAt): boolean {
  const p = w.here().find((q) => q.id === g.friend), o = w.objs.get(p?.ride?.id ?? -1);
  if (p && o && !g.stay && (g.ride === o.id || dist(g, o) < CANOE.calls)) { g.ride = o.id; /* she makes room for a goat or hens */ const at = outOf(o, 0, [...w.mobs.values()].some((m) => m.tame?.ride === o.id) ? CANOE.bow : 0); g.x = g.tx = at.x; g.z = g.tz = at.z; g.ry = o.ry; g.mode = 'sit'; g.trail = undefined; g.fetch = undefined; return true; }
  if (g.ride !== undefined) { g.ride = undefined; if (p && !o && dist(p, g) < 6) { g.x = p.x + 0.7; g.z = p.z; } } return false;
}
/** Canoes with people in them, for the page to move: number, place, way they point, and one pair of hands. */
export const afloat = (w: World): [number, number, number, number, number][] => { const r = (v: number) => Math.round(v * 100) / 100; return [...new Set([...w.players.values()].filter((p) => p.on && p.ride).map((p) => p.ride!.id))].flatMap((id) => { const o = w.objs.get(id); return o ? [[id, r(o.x), r(o.z), Math.round(o.ry * 1000) / 1000, 1] as [number, number, number, number, number]] : []; }); };
