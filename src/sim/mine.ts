// The old mine: three levels under the ridge, each shut off by a riddle that one person can solve alone.
// 1 Rocks to prop up and clear, then a lift that needs a friend at the crank or stones for a counterweight.
// 2 Three sluices to open from the highest down, so that the water runs off and the way on lies dry.
// 3 Doors that lead the wind: air takes the shortest open way to the shaft, and only along it can one breathe.
// Rules in design/gdd/regions.md.
import { count, make, take } from './bag.ts';
import { DEEP, ITEMS, MINE } from './data.ts';
import { deepAt, DEEPS, inHall, LEVELS, lodes, nook, spots, wayOut, type Deep } from './deep.ts';
import { hash, rng } from './rng.ts';
import type { Land } from './land.ts';
import type { Command, Obj, Player, World } from './sim.ts';
import { practise, quick } from './skills.ts';
import { crack } from './walk.ts';

interface Spot { x: number; z: number }
type Placed = Spot & { ry: number };
/** A way between two pieces of the map: `a` lies nearer to the daylight. */
export interface Gate { kind: 'crack' | 'adit' | 'hatch' | 'lift' | 'steps'; a: Placed; b: Placed }
const known = new WeakMap<Land, Gate[]>(), level = (id: string) => LEVELS.find((d) => d.id === id)!, far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
/** Every way between the island, the caves and the levels of the mine. */
export function gates(land: Land): Gate[] {
  let l = known.get(land); if (l) return l; const [one, two, three] = [level('mine1'), level('mine2'), level('mine3')];
  l = DEEPS.map((d): Gate => ({ kind: 'crack', a: crack(land, d.id)!, b: wayOut(d) })); l.push({ kind: 'adit', a: crack(land, 'mine')!, b: wayOut(one) }, { kind: 'hatch', a: spots(one, 'hatch')[0]!, b: wayOut(two) }, { kind: 'lift', a: spots(one, 'lift', 1)[0]!, b: spots(two, 'lift', 1)[0]! }, { kind: 'steps', a: spots(two, 'steps')[0]!, b: wayOut(three) });
  known.set(land, l); return l;
}
/** The way within reach of a spot, and the end that is meant. */
export function gateNear(land: Land, p: Spot, reach = DEEP.reach): { gate: Gate; from: Placed; to: Placed; down: boolean } | null {
  let best = null, d = reach; for (const gate of gates(land)) for (const down of [true, false]) { const from = down ? gate.a : gate.b, q = far(from, p); if (q < d) { d = q; best = { gate, from, to: down ? gate.b : gate.a, down }; } } return best;
}
/** The end of the next way to take from one piece of the map to another. */
export function toward(land: Land, from: Spot, to: Spot): Placed | null {
  const id = (p: Spot) => deepAt(p.x, p.z)?.id ?? '', goal = id(to), seen = new Set([id(from)]); let line: [string, Placed | null][] = [[id(from), null]];
  while (line.length) { const next: typeof line = []; for (const [at, first] of line) { if (at === goal) return first; for (const g of gates(land)) for (const [p, q] of [[g.a, g.b], [g.b, g.a]] as const) if (id(p) === at && !seen.has(id(q))) { seen.add(id(q)); next.push([id(q), first ?? p]); } } line = next; } return null;
}
type Objs = Iterable<Obj>;
const one = (objs: Objs, k: string, v?: string) => { for (const o of objs) if (o.k === k && (v === undefined || o.v === v)) return o; return undefined; };
/** Why a way cannot be taken now, or nothing. `wound`: a friend turns the crank of the lift. */
export function shut(land: Land, objs: Objs, gate: Gate, down: boolean, wound: boolean): '' | 'hatch' | 'lift' | 'sunk' {
  if (gate.kind === 'hatch' && down && !one(objs, 'hatch')?.on) return 'hatch'; if (gate.kind === 'lift' && !wound && (one(objs, 'lift', 'top')?.n ?? 0) < MINE.lift.stones) return 'lift';
  return gate.kind === 'steps' && land.depth(gate.a.x, gate.a.z, -99) > MINE.water.wades ? 'sunk' : '';
}

// ---- wind ---------------------------------------------------------------------------------------
/** The rooms the wind blows through, in order, from the way in to the shaft; empty when a door stops it. */
export function wind(objs: Objs): number[] {
  const d = level('mine3'), closed = new Set<number>(); for (const o of objs) if (o.k === 'airdoor' && !o.on) closed.add(MINE.doors[o.n!]![0]);
  const cost = d.rooms.map(() => Infinity), via = d.rooms.map(() => -1); cost[MINE.bad.enter] = 0; for (let n = 0; n < d.rooms.length; n++) d.halls.forEach(([i, j], h) => { if (closed.has(h)) return; const l = Math.hypot(d.rooms[i]![0] - d.rooms[j]![0], d.rooms[i]![1] - d.rooms[j]![1]); for (const [a, b] of [[i, j], [j, i]] as const) if (cost[a]! + l < cost[b]!) { cost[b] = cost[a]! + l; via[b] = a; } });
  if (cost[MINE.bad.leave] === Infinity) return []; const way = [MINE.bad.leave]; while (via[way[0]!]! >= 0) way.unshift(via[way[0]!]!); return way;
}
/** Whether the air at a spot cannot be breathed. */
export function stale(objs: Objs, p: Spot): boolean {
  const d = deepAt(p.x, p.z); if (d?.id !== 'mine3') return false; const way = wind(objs), fresh = (i: number) => i < 2 || way.includes(i), u = p.x - d.x, v = p.z - d.z; let best = 1e9, bad = false;
  d.rooms.forEach(([x, z, r], i) => { const m = Math.hypot(u - x, v - z) - r; if (m < best) { best = m; bad = !fresh(i); } }); if (best < 0) return bad;
  for (const [i, j, w] of d.halls) { const [ax, az] = d.rooms[i]!, [bx, bz] = d.rooms[j]!, lx = bx - ax, lz = bz - az, t = Math.max(0, Math.min(1, ((u - ax) * lx + (v - az) * lz) / (lx * lx + lz * lz))), m = Math.hypot(u - ax - lx * t, v - az - lz * t) - w; if (m < best) { best = m; const a = way.indexOf(i), b = way.indexOf(j); bad = !((i < 2 && j < 2) || (a >= 0 && b >= 0 && Math.abs(a - b) === 1)); } } return bad;
}
/** Breathing in bad air: a while is borne, then it tells. The dog smells it first and barks, and nothing ever happens to her. */
export function breathe(w: World, p: Player, dt: number) {
  const objs = [...w.objs.values()], bad = stale(objs, p), was = p.gasp ?? 0, g = w.dog; if (!bad) { p.gasp = Math.max(0, was - dt * MINE.bad.back); if (deepAt(p.x, p.z)?.id !== 'mine3' || g.friend !== p.id || far(g, p) > 9) return; const s = Math.sin(p.ry), c = Math.cos(p.ry); if (w.clock > (g.smelt ?? 0) && stale(objs, { x: p.x + s * MINE.bad.smells, z: p.z + c * MINE.bad.smells })) { g.smelt = w.clock + 14; g.mode = 'bark'; w.emit(null, { e: 'bark', x: g.x, z: g.z }); w.emit(p.id, { e: 'mine', k: 'smell' }); } return; }
  if (!was) w.emit(p.id, { e: 'mine', k: 'air' }); p.gasp = was + dt; if (p.asleep && p.gasp > 2) w.wake(p); if (was < MINE.bad.hold && p.gasp >= MINE.bad.hold) w.emit(p.id, { e: 'mine', k: 'choke' }); if (p.gasp > MINE.bad.hold) w.harm(p, MINE.bad.hurt * dt, 'air');
}

// ---- water --------------------------------------------------------------------------------------
/** Metres below the dry floor at which the water stands, for the share `d` of it that is left. */
export const drop = (d: number) => MINE.water.brim + (1 - d) * (MINE.dip + 0.1 - MINE.water.brim);
/** The share of the water that is left once `n` sluices are open. */
export const ebb = (n: number) => 1 - n / 3;
/** The water goes down as sluices open. Heavy rain lets a little in again, and the wheel lifts it out. */
export function flow(w: World, dt: number, h: number) {
  const o = one(w.objs.values(), 'wheel'); if (!o) return; const W = MINE.water, was = o.d!, wet = o.n === 3 && w.sky.rain > W.heavy, goal = wet ? W.seep : ebb(o.n!);
  const d = was + Math.max(-dt / W.secs, Math.min(wet ? h * W.rain : dt / W.secs, goal - was));
  o.d = d; w.land.flood = drop(d); if (Math.round(d * 40) !== Math.round(was * 40)) w.changed(o);
}

// ---- what people do -----------------------------------------------------------------------------
/** What is built into the mine; `operate` tells how each is worked. */
export const WORKS = new Set(['fall', 'lift', 'wheel', 'sluice', 'airdoor', 'board']);
export function operate(w: World, p: Player, o: Obj, how: string, _m: Command) {
  const all = () => [...w.objs.values()], here = () => w.objs.get(o.id) === o;
  if (o.k === 'board') return w.emit(p.id, { e: 'mine', k: `board_${o.v}` });
  if (o.k === 'fall') {
    const F = MINE.fall; if (o.v === 'open') return;
    if (how === 'prop') { if (o.v === 'held') return; if (count(p.bag, 'log') < F.logs) return w.no(p, 'item', 'log'); return w.start(p, 'build', F.prop * quick(p, 'craft'), () => { if (!here() || o.v !== 'shut' || !take(p.bag, 'log', F.logs)) return; o.v = 'held'; practise(w, p, 'craft', 3); w.changed(o); w.emit(p.id, { e: 'mine', k: 'propped' }); }, true, `o${o.id}p`); }
    const t = w.tool(p, 'pick') ?? w.tool(p, 'dig'); return w.start(p, t ? 'mine' : 'dig', (t ? F.secs / (ITEMS[t.k]!.tool!.cut ?? 1) : F.bare) * quick(p, 'mine'), () => {
      if (!here() || o.v === 'open') return; if (t) w.wearDown(p, t, 2); w.tire(p, 1.5); const held = o.v === 'held'; o.n!--; if (held) practise(w, p, 'mine', 2); w.give(p, w.yields(held ? F.gives : F.gives.slice(0, 1)));
      if (o.n! <= 0) { if (held) { o.v = 'open'; w.emit(null, { e: 'mine', k: 'clear', x: o.x, z: o.z }); } else { o.n = F.loads; w.emit(null, { e: 'mine', k: 'crash', x: o.x, z: o.z }); w.emit(p.id, { e: 'mine', k: 'again' }); if (w.rand() < F.risk) w.harm(p, F.hurt, 'rocks'); } } w.changed(o);
    }, true, `o${o.id}`, t?.k);
  }
  if (o.k === 'lift') {
    const top = one(w.objs.values(), 'lift', 'top')!, L = MINE.lift; if (how === 'ride') return w.act(p.id, { c: 'crawl' }); if (how === 'wind') return w.start(p, 'wind', L.wind, () => {});
    if (how === 'load') { const n = () => Math.min(count(p.bag, 'stone'), L.stones - (top.n ?? 0)); if (n() < 1) return w.no(p, top.n! >= L.stones ? 'full' : 'item', 'stone'); return w.start(p, 'work', L.load, () => { const k = n(); if (k < 1 || !take(p.bag, 'stone', k)) return; top.n = (top.n ?? 0) + k; w.changed(top); if (top.n >= L.stones) w.emit(null, { e: 'mine', k: 'weighed', x: top.x, z: top.z }); }); } return;
  }
  if (o.k === 'sluice') {
    const wheel = one(w.objs.values(), 'wheel')!; if (o.on) return; return w.start(p, 'turn', MINE.water.turn, () => {
      if (!here() || o.on) return; if (Number(o.v) === wheel.n) { o.on = true; wheel.n!++; w.changed(o); w.emit(null, { e: 'mine', k: wheel.n === 3 ? 'drained' : 'ebb', x: o.x, z: o.z }); } else { for (const q of all()) if (q.k === 'sluice' && q.on) { q.on = false; w.changed(q); } wheel.n = 0; w.emit(null, { e: 'mine', k: 'back', x: o.x, z: o.z }); } w.changed(wheel);
    }, true, `o${o.id}`);
  }
  if (o.k === 'airdoor') { if (o.v === 'jam') return w.no(p, 'jam'); return w.start(p, 'turn', MINE.bad.door, () => { if (!here()) return; const had = wind(all()).join(); o.on = !o.on; w.changed(o); const now = wind(all()); w.emit(null, { e: 'mine', k: now.join() === had ? 'door' : now.length ? 'wind' : 'still', x: o.x, z: o.z }); }, true, `o${o.id}`); }
}
/** Through the way at hand: a crack, a ladder, the lift or the steps. */
export function cross(w: World, p: Player, leave: () => void) {
  const at = gateNear(w.land, p, DEEP.reach + 0.6); if (!at) return; const { gate, to, down } = at, wound = () => w.here().some((q) => q !== p && q.busy?.what === 'wind'), bar = () => shut(w.land, w.objs.values(), gate, down, wound()), why = bar(); if (why) return w.no(p, why);
  w.start(p, gate.kind === 'lift' ? 'ride' : 'crawl', gate.kind === 'lift' ? MINE.lift.ride : gate.kind === 'crack' || gate.kind === 'adit' ? DEEP.crawl : MINE.climb, () => {
    const no = bar(); if (no) return w.no(p, no); if (gate.kind === 'hatch' && !down) { const o = one(w.objs.values(), 'hatch'); if (o && !o.on) { o.on = true; w.changed(o); w.emit(null, { e: 'mine', k: 'hatch' }); } }
    leave(); const out = gate.kind === 'crack' ? 1.1 : 1.45; p.x = to.x + Math.sin(to.ry) * out; p.z = to.z + Math.cos(to.ry) * out; p.ry = to.ry; w.emit(p.id, { e: 'put', x: p.x, z: p.z, ry: p.ry });
  });
}
/** Builds the works into the mine, once for each island. Which sluice stands highest and which door is stuck differs from island to island. */
export function dig(w: World) {
  const r = rng(hash(w.seed, 903)), order = [0, 1, 2]; for (let i = 2; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j]!, order[i]!]; } const [first, second, third] = [level('mine1'), level('mine2'), level('mine3')];
  MINE.falls.forEach(([h, t]) => w.put({ k: 'fall', v: 'shut', n: MINE.fall.loads, ...inHall(first, h, t) })); w.put({ k: 'hatch', on: false, ...spots(first, 'hatch')[0]! }); w.put({ k: 'lift', v: 'top', n: 0, ...spots(first, 'lift', 1)[0]! }); w.put({ k: 'lift', v: 'low', ...spots(second, 'lift', 1)[0]! });
  { /* side on to the wall, from which its trough comes */ const q = spots(second, 'wheel', 2)[0]!; w.put({ k: 'wheel', n: 0, d: 1, ...q, ry: q.ry - Math.PI / 2 }); } spots(second, 'sluice').forEach((q, i) => w.put({ k: 'sluice', v: String(order[i]), on: false, ...q }));
  /* One door is stuck shut. The three others stand just the wrong way round. */ const stuck = Math.floor(r() * 4), right = stuck === 0 || stuck === 3 ? [false, true, true, false] : [true, false, false, true]; MINE.doors.forEach(([h, t], i) => w.put({ k: 'airdoor', n: i, on: i === stuck ? false : !right[i], ...(i === stuck ? { v: 'jam' } : {}), ...inHall(third, h, t) }));
  for (const d of [first, second, third]) w.put({ k: 'board', v: d.id, ...spots(d, 'board', 0.5)[0]! });
  for (const [id, room, table, v, sure] of MINE.holds) { const d: Deep = level(id), own = lodes(w.seed, d); for (let i = 0; i < 20; i++) { const q = nook(d, room, r, 0.75); if (!q || own.some((o) => far(o, q) < 1.7) || [...w.objs.values()].some((o) => far(o, q) < 1.5)) continue; w.put({ k: 'cache', v, bag: w.bagOf([...(sure ? [make(sure[0], sure[1], 0)] : []), ...w.roll(table, r)], 12), ...q }); break; } }
  w.land.flood = drop(1);
}
