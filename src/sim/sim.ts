// The whole game without a picture: one World that a server (co-op) or the page itself (alone) ticks.
// Players send Commands, the world answers with Events and snapshots. Nothing here touches the DOM or the network.
import { islandLook, looks, type Look } from './look.ts';
import { add, count, fill, fits, has, inside, joins, make, move, pour, quiver, room, sort, spend, spill, take, weight, type Bag, type Stack, topUp } from './bag.ts';
import { STORE, ARROWS, ASIDE, BEDS, BODY, BOOK, BUILDS, DEEP, DIFFICULTY, DOG, DRIP, gunOf, DRYING, FIGHT, FIRE, FISHING, HOTBAR, HUNT, HURTS, ITEMS, JOIN, KNOW, LAY, LAIR, LAIRS, LOOT, LOG, LUCK, MOBS, MOVE, NEW_KIT, PARTS_OF_BODY, PROPS, RAW, REACH, RECIPES, SEASON, SECONDS_PER_HOUR, SIGHT, SKILL, SLOTS, SPAWN, SPLIT, STILL, TIDE, TOGETHER, TRADER, WEARS, type Buff, type Part, type Recipe, type Skill, type Slot, type ToolKind, WATER, SIP, SHAVE } from './data.ts';
import { fate, letter } from './events.ts';
import { able, bring, carried, fallen, guards, lead, mouthful, rouse, seek, wounded, type Fetch, type Trail } from './dog.ts';
import { grow, tend } from './farm.ts';
import { hang, lay, lift, rests, simmer, type Pan } from './hearth.ts';
import { chosen, PLAIN, practiceOf, share, type Made } from './person.ts';
import { better, blowOf, breathMax, breathOf, carry, deed, guard, has as feels, knows, level, luck, practise, quality, quick, ripen, scent, scraps, skillFor, slip, spoils, spread, strideOf, teaches, wasted, wearyOf, type Hurts } from './skills.ts';
import { finish, newTale, setOut, touch, voyage, type Tale } from './story.ts';
import { blind, bond, bondOf, checkHolds, comesRound, dragOf, driven, flee, grab, guarded, hands, haul, hauled, huddled, keepWatch, leaveTrunk, letGo, logsNear, meal, pass, pull, shout, takeLogs, takeTrunk, watches, type Bond } from './together.ts';
import { checkSwaps, deal, endSwap, ferry, noTrader, stall, swap, type Swap, type Trader } from './trade.ts';
import { CABIN, CAVE, FIELDS, landOf, SIZE, type Land } from './land.ts';
import { barred, byDoor, crack, outOf, walk, walled } from './walk.ts';
import { apart, deepAt, DEEPS, keepOff, lodes, nook, wayOut } from './deep.ts';
import { clamp, hash, lerp, rng } from './rng.ts';
import { airTemp, daylight, seaAt, tideIndex, weatherAt, windTo, winter, type Weather } from './weather.ts';

export interface Body { warm: number; food: number; water: number; rest: number; hp: number }
export interface Wounds { bleed: number; sprain: number; infect: number; poison: number }
/** Where the cupboard of a cabin stands, clear of the bed and the door. */
const CUPBOARD: [number, number] = [-1.7, 1.55];
/** Where people lie on the bed `o`, in the world. */
export const lies = (o: { k: string; x: number; z: number; ry: number }) => (BEDS[o.k] ?? []).map(([x, y, z]) => ({ x: o.x + Math.cos(o.ry) * x + Math.sin(o.ry) * z, y, z: o.z - Math.sin(o.ry) * x + Math.cos(o.ry) * z }));
export interface Busy { what: string; until: number; secs: number; run: () => void; x: number; z: number; still: boolean; key?: string; helped?: boolean; /** what is being eaten, drunk or given */ k?: string }
export interface Player {
  id: string; name: string; key: string; on: boolean; x: number; z: number; ry: number; pose: string; body: Body; wet: number; wounds: Wounds;
  bag: Bag; wear: Record<Slot, Stack | null>; sel: number; busy: Busy | null; asleep: boolean; down: number; cause: string; over: boolean;
  home: { x: number; z: number }; /** the bed last slept in, for the map */ bed?: number; seen: string[]; born: number; /** the hour the beard was last cut */ shaved?: number; open: number | null; feels: number; roof: boolean; fire: boolean; region: string; tint: number; look: Look;
  /** Short breath for blows and rolls, and the clock when it was last spent. */
  /** a bow or gun held up to the eye, for friends to see */ aim?: boolean; breath: number; spent: number; rolled: number; buffs: Partial<Record<Buff, number>>; skill: Partial<Record<Skill, number>>; deeds: Record<string, number>; been: string[]; asks: string; nibble: number; /** learned know-how, the hour of the last escape by a hair, and the hour to wake */ perks: string[]; stood: number; till: number; /** who they were before, where they are hurt and which of it is bandaged, the books they have read, and all they have done here */ made: Made; hurts: Hurts; bound: Part[]; read: string[]; /** clock when the rifle is loaded again */ cocked: number; tally: Record<string, number>; /** the same, day by day, for the journal */ diary: { day: number; n: Record<string, number> }[]; /** what the hands are on: a friend's id or `o` and a thing's number; the clocks of the last bite and shout */ holds: string; ate: number; cried: number;
}
export interface Obj { id: number; k: string; x: number; z: number; ry: number; v?: string; bag?: Bag; /** what people wrote on a box */ name?: string; fuel?: number; lit?: boolean; n?: number; /** how sound a fallen arrow is */ d?: number; hold?: string; due?: number; hp?: number; by?: string; /** what is still on a carcass */ parts?: string[]; /** what cooks on a fire */ pans?: Pan[]; /** a fire that rain hardly touches */ snug?: boolean; /** a plot's water in hours, whether it was fed and whether it is dry */ wet?: number; rich?: boolean; dry?: boolean }
export interface MobAt { id: number; k: string; x: number; z: number; ry: number; hp: number; mode: 'idle' | 'walk' | 'run' | 'bite' | 'ready' | 'stalk' | 'hurt'; tx: number; tz: number; next: number; mad: string; bite: number;
  max: number; /** clock until it recovers from a blow */ stun: number; /** clock when the wound-up bite lands */ wind: number; /** clock until it circles */ back: number; bleed: number; drip: number; stuck: Stack[]; hunt: number; loot?: Stack; spiked: number; /** clock when it finishes the piece of meat before it */ meal?: number; /** who put it to flight, and when */ from?: string; fled?: number;
  /** clocks: until when it only growls, leaves people be, crouches to charge, charges, may not charge again and stands dazed; how near one was when it growled, which way it charges, and whether it was dodged */ warn: number; calm: number; brace: number; rush: number; rushed: number; daze: number; near: number; way: number; slip: boolean }
export interface Shot { x: number; z: number; ry: number; left: number; by: string; hurt: number; k: string; /** how sound the arrow was */ d?: number; /** where a loud shot was fired; the sound follows the round */ from?: { x: number; z: number; gun: string }; /** aimed by eye: how much it climbs with each metre, where it began, how far it has come */ rise?: number; y0?: number; gone?: number }
export interface DogAt { x: number; z: number; ry: number; mode: 'sit' | 'walk' | 'run' | 'dig' | 'lie' | 'bark'; friend: string; full: number; stay: boolean; find: number; pet: number; next: number; tx: number; tz: number; play: number; /** the smell she follows */ trail?: Trail; fetch?: Fetch; /** the hour from which she may wake people again */ woke?: number }
export type Command = Record<string, unknown> & { c: string };
export type Event = Record<string, unknown> & { e: string };
export interface Mark { x: number; z: number; by: string; k: string }

const SKILL_MORE = SKILL.more, CELLS = SIZE / SIGHT.cell, dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
const int = (v: unknown, max: number): number => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < max ? (v as number) : -1);
const BOXES = new Set(['box', 'cache', 'pack', 'corpse', 'wash']);

export class World {
  land: Land; seed: number; diff: string; hour = 7.5; players = new Map<string, Player>(); objs = new Map<number, Obj>(); mobs = new Map<number, MobAt>();
  /** Harvested props: the hour they return. `h` marks one picked by hand, which still stands. */
  gone = new Map<string, number>(); seen: Uint8Array = new Uint8Array(CELLS * CELLS); marks: Mark[] = []; dog: DogAt; nextId = 1; tide = 0; stormed = false; rate = 1;
  nextEvent = 7.5 + 6; lastEvent = ''; shoal = 0; lairs: Record<string, number> = {}; trader: Trader = noTrader(); swaps: Swap[] = []; shots: Shot[] = []; tale: Tale = newTale(); /** what each two people have done together */ bonds: Record<string, Bond> = {};
  /** The action that is finishing now. */
  private lastBusy: Busy | null = null; private sinceSpawn = 0; private sinceSight = 0; clock = 0; rand: () => number = Math.random; private out: { to: string | null; ev: Event }[] = [];
  constructor(seed: number, diff: string, rand: () => number = Math.random, lay = LAY) { this.seed = seed; this.diff = DIFFICULTY[diff] ? diff : 'normal'; this.land = landOf(seed, lay).own(); this.rand = rand; this.tide = tideIndex(this.hour); const [dx, dz] = FIELDS[0]!; this.dog = { x: dx, z: dz, ry: 0, mode: 'sit', friend: '', full: 0, stay: false, find: 0, pet: 0, next: 0, tx: dx, tz: dz, play: 0 }; this.fill(); }
  get rule() { return DIFFICULTY[this.diff]!; }
  get sky(): Weather { return weatherAt(this.seed, this.hour); }
  get sea() { return seaAt(this.hour); }
  get day() { return Math.floor(this.hour / 24) + 1; }
  emit(to: string | null, ev: Event) { this.out.push({ to, ev }); }
  /** Events since the last call, each for one player or for everyone. */
  drain() { const o = this.out; this.out = []; return o; }

  // ---- the first day ----------------------------------------------------------------------------
  roll(table: string, r = this.rand): Stack[] { const t = LOOT[table]!, n = Math.floor(lerp(t.rolls[0], t.rolls[1] + 1, r() * 0.999)), sum = t.of.reduce((s, o) => s + o[1], 0), out: Stack[] = []; for (let i = 0; i < n; i++) { let p = r() * sum; for (const [k, w, a, b] of t.of) { p -= w; if (p <= 0) { const s = make(k, Math.floor(lerp(a, b + 1, r() * 0.999)), this.hour); if (s.d) s.d = 0.35 + r() * 0.5; out.push(s); break; } } } return out; }
  bagOf(items: Stack[], size: number): Bag { const b: Bag = Array(size).fill(null); items.forEach((s) => add(b, s)); return b; }
  put(o: Omit<Obj, 'id'>): Obj { const it = { ...o, id: this.nextId++ }; this.objs.set(it.id, it); if (o.k === 'hut') this.level(); this.emit(null, { e: 'obj', o: it }); return it; }
  remove(id: number) { const was = this.objs.get(id); if (!was) return; this.objs.delete(id); if (was.k === 'hut') this.level(); this.emit(null, { e: 'gone', id }); }
  /** Houses stand on level ground. */
  private level() { this.land.level([...this.objs.values()].filter((o) => o.k === 'hut')); }
  changed(o: Obj) { this.emit(null, { e: 'obj', o }); }
  private fill() {
    const r = rng(hash(this.seed, 500)), /* the books are dealt out, so that no two houses hold the same one before every kind is somewhere */ books: string[] = [], book = () => { if (!books.length) books.push(...LOOT.shelf!.of.map((o) => o[0]).filter((k) => k !== 'bk_gun')); return make(books.splice(Math.floor(r() * books.length), 1)[0]!, 1, 0); }, at = (p: { x: number; z: number; ry: number }, dx: number, dz: number) => ({ x: p.x + dx * Math.cos(p.ry) + dz * Math.sin(p.ry), z: p.z - dx * Math.sin(p.ry) + dz * Math.cos(p.ry) });
    for (const p of this.land.places) {
      const cache = (dx: number, dz: number, table: string, v: string, turn = 0) => this.put({ k: 'cache', v, ...at(p, dx, dz), ry: p.ry + turn + (r() - 0.5), bag: this.bagOf(this.roll(table, r), 12) });
      if (p.kind === 'cabin') { cache(-1.8, -1.35, 'cabin', 'crate'); cache(1.9, 0.9, r() < 0.5 ? 'cabin' : 'barrel', 'barrel'); this.put({ k: 'cot', ...at(p, 1.5, -1.2), ry: p.ry }); /* Somebody left the fisherman's fire burning. */ const warm = p.id === 'fisher'; if (p.id === 'hunter') { const g = make('rifle', 1, 0); g.d = 0.5; this.put({ k: 'cache', v: 'bundle', ...at(p, 2.05, 0), ry: p.ry, bag: this.bagOf([g, make('round', 4, 0), make('bk_gun', 1, 0)], 12) }); } else this.put({ k: 'cache', v: 'bundle', ...at(p, 2.05, 0), ry: p.ry, bag: this.bagOf([book()], 12) }); cache(...CUPBOARD, 'cupboard', 'cupboard', Math.PI); this.put({ k: 'stove', ...at(p, -0.2, -1.5), ry: p.ry, fuel: warm ? FIRE.max : 0, lit: warm }); }
      if (p.kind === 'tower') { cache(3.6, 1.2, 'tower', 'crate'); cache(3.8, -0.6, 'barrel', 'barrel'); cache(3.2, 2.6, 'toolbox', 'toolbox'); }
      if (p.kind === 'mine') { cache(2.6, 2.4, 'mine', 'crate'); cache(-2.8, 1.6, 'mine', 'barrel'); cache(1.4, 3.4, 'toolbox', 'toolbox'); }
      if (p.kind === 'cave') { cache(-1.9, -1.5, 'cave', 'crate'); if (r() < 0.6) cache(2, -1.1, 'cave', 'bundle'); this.put({ k: 'pool', ...at(p, 0.3, -1.7), ry: p.ry, n: 2 }); }
      if (p.kind === 'camp') { cache(2.2, -1.4, 'suitcase', 'suitcase'); cache(-2.4, 0.4, 'crate', 'crate'); this.put({ k: 'cache', v: 'hiker', ...at(p, 1.7, 1.2), ry: p.ry, bag: this.bagOf([make('pistol', 1, 0), make('bullet', 4, 0), ...this.roll('hiker', r), book()], 12) }); this.put({ k: 'fire', ...at(p, 0, 1.6), ry: 0, fuel: 0, lit: false }); }
      if (p.kind === 'wreck' || p.kind === 'icewreck') { cache(-9.5, 5, 'wreck', 'crate'); cache(-7, -5.2, 'wreck', 'barrel'); cache(-11.6, 1.6, 'suitcase', 'suitcase'); cache(-8.4, -1.2, 'toolbox', 'toolbox'); this.put({ k: 'cache', v: 'suitcase', ...at(p, -12.4, -2.8), ry: p.ry, bag: this.bagOf([...this.roll('suitcase', r), book()], 12) }); }
    }
    this.deepen(); this.wash(TIDE.washPerTide * 2); setOut(this);
  }
  /** Fills the deep part of every cave, once for each island. */
  private deepen() {
    for (const d of DEEPS) { const r = rng(hash(this.seed, d.x, d.z, 902)), own = lodes(this.seed, d), put = (room: number, o: Omit<Obj, 'id' | 'x' | 'z' | 'ry'>) => { for (let i = 0; i < 12; i++) { const q = nook(d, room, r, 0.75); if (q && !own.some((p) => dist(p, q) < 1.7) && ![...this.objs.values()].some((p) => dist(p, q) < 1.5)) return void this.put({ ...o, ...q }); } };
      DEEP.holds.forEach(([table, v], i) => put(d.rooms.length - DEEP.holds.length + i, { k: 'cache', v, bag: this.bagOf(this.roll(table, r), 12) })); put(4, { k: 'pool', n: DEEP.pool }); }
  }
  /** Squeezes through the crack between a cave and its deep. */
  private crawl(p: Player) {
    const deep = deepAt(p.x, p.z), at = deep ? wayOut(deep) : DEEPS.map((d) => crack(this.land, d.id)).find((q) => q && dist(q, p) < DEEP.reach + 0.6), to = deep ? crack(this.land, deep.id) : at && wayOut(DEEPS.find((d) => { const q = crack(this.land, d.id); return q && dist(q, at) < 0.1; })!); if (!at || !to || dist(p, at) > DEEP.reach + 0.6) return;
    this.start(p, 'crawl', DEEP.crawl, () => { letGo(this, p); const q = outOf(to, 0, 1.1); p.x = q.x; p.z = q.z; p.ry = to.ry; this.emit(p.id, { e: 'put', x: p.x, z: p.z, ry: p.ry }); });
  }
  private wash(n: number) {
    const kinds: [string, number][] = [['driftwood', 9], ['crate', 3], ['barrel', 2.5], ['net', 3], ['bottle', 4], ['suitcase', 1.4], ['sailcloth', 1.8]], sum = kinds.reduce((s, k) => s + k[1], 0);
    for (let i = 0; i < n; i++) { const p = this.land.shore[Math.floor(this.rand() * this.land.shore.length)]!; let q = this.rand() * sum, v = 'driftwood'; for (const [k, w] of kinds) { q -= w; if (q <= 0) { v = k; break; } } this.put({ k: 'wash', v, x: p.x + (this.rand() - 0.5) * 7, z: p.z + (this.rand() - 0.5) * 7, ry: this.rand() * 6.28, bag: this.bagOf(this.roll(v), 6), due: this.hour + TIDE.washStays * (0.6 + this.rand() * 0.8) }); }
  }

  // ---- players ----------------------------------------------------------------------------------
  /** Lets someone in. `raw` is who they chose to be, untrusted; it counts only the first time. */
  join(key: string, name: string, raw?: unknown): Player {
    const had = [...this.players.values()].find((q) => q.key === key); let p: Player; if (had) p = had; else { const made = chosen(raw, this.diff), id = `p${this.nextId++}`, s = this.land.start; p = { id, name, key, on: true, x: s.x + this.players.size * 1.4, z: s.z, ry: 0, pose: 'idle', body: { warm: 80, food: 62, water: 55, rest: 82, hp: 78 }, wet: 0.35, wounds: { bleed: 0, sprain: 0, infect: 0, poison: 0 }, bag: this.bagOf([...NEW_KIT, ...(DIFFICULTY[this.diff]!.kit ?? [])].map(([k, n, d]) => ({ ...make(k, n, this.hour), ...(d ? { d } : {}) })), SLOTS), wear: { head: null, body: make('shirt', 1, 0), under: null, hands: null, legs: make('trousers', 1, 0), feet: null, back: null }, sel: 0, busy: null, asleep: false, down: 0, cause: '', over: false, home: { x: s.x, z: s.z }, seen: ['bottle', 'bandage', 'can'], born: this.hour, open: null, feels: 15, roof: false, fire: false, region: '', tint: this.players.size % 4, breath: 100, spent: 0, rolled: -9, buffs: {}, skill: practiceOf(made), deeds: {}, been: [], asks: '', nibble: 0, perks: [], stood: -99, till: 0, made, look: looks((raw as { look?: unknown } | null | undefined)?.look, this.players.size), hurts: {}, bound: [], read: [], cocked: 0, tally: {}, diary: [], holds: '', ate: -99, cried: -9 }; ripen(p); this.players.set(id, p); }
    p.on = true; p.name = name.slice(0, 12) || '이름 없음'; this.wake(p); p.busy = null; p.open = null; p.spent = p.nibble = p.cocked = 0; p.rolled = p.cried = -9; p.ate = -99; p.asks = p.holds = ''; this.sight(p); return p;
  }
  leave(id: string) { const p = this.players.get(id); if (p) { endSwap(this, p); letGo(this, p); this.wake(p); p.on = false; p.busy = null; p.open = null; } }
  here() { return [...this.players.values()].filter((p) => p.on && !p.over); }
  held(p: Player) { const s = p.bag[p.sel]; return s ? { s, it: ITEMS[s.k]! } : null; }
  tool(p: Player, kind: ToolKind, power = 1): Stack | null { let best: Stack | null = null; const h = p.bag[p.sel]; if (h && ITEMS[h.k]?.tool?.kind === kind && ITEMS[h.k]!.tool!.power >= power) return h; for (const s of p.bag) { const t = s && ITEMS[s.k]!.tool; if (s && t && t.kind === kind && t.power >= power && (!best || t.power > ITEMS[best.k]!.tool!.power)) best = s; } return best; }
  wearDown(p: Player, s: Stack | null, uses = 1) { const t = s && ITEMS[s.k]!.tool; if (!s || !t || s.d === undefined) return; s.d -= uses * (knows(p, 'thrift') ? KNOW.thrift : 1) * share(p, 'wear') / t.uses / LUCK.lasts[s.q ?? 0]!; if (s.d <= 0) { const i = p.bag.indexOf(s); if (i >= 0) p.bag[i] = null; this.emit(p.id, { e: 'broke', k: s.k }); } }
  /** Counts what someone has done here; the page adds it up over all islands for the feats. */
  tally(p: Player, k: string, n = 1) { p.tally[k] = (p.tally[k] ?? 0) + n; this.jot(p, k, n); }
  /** Notes something in the journal of the day only; `kind:what` tells of what it was. */
  jot(p: Player, k: string, n = 1) { const { day } = this; let d = p.diary.at(-1); if (d?.day !== day) { p.diary.push(d = { day, n: {} }); if (p.diary.length > LOG.days) p.diary.shift(); } d.n[k] = (d.n[k] ?? 0) + n; }
  /** Gives items; what does not fit is laid at the player's feet. */
  give(p: Player, items: Stack[]) { const got: [string, number][] = []; const rest: Stack[] = []; for (const s of items) { if (s.n <= 0) continue; got.push([s.k, s.n]); if (!p.seen.includes(s.k)) p.seen.push(s.k); const left = add(p.bag, s, this.hour); if (left) rest.push({ ...s, n: left }); } if (rest.length) { this.dropPack(p.x, p.z, rest, 48); this.no(p, 'spilt'); } this.emit(p.id, { e: 'got', items: got }); }
  dropPack(x: number, z: number, items: Stack[], hours: number, v = 'bundle') { const near = [...this.objs.values()].find((o) => o.k === 'pack' && o.v === v && v === 'bundle' && Math.hypot(o.x - x, o.z - z) < 1.6); let left = items; if (near) { left = items.map((s) => ({ ...s, n: add(near.bag!, s, this.hour) })).filter((s) => s.n); this.changed(near); } if (left.length) this.put({ k: 'pack', v, x, z, ry: this.rand() * 6, bag: this.bagOf(left, Math.max(12, left.length)), due: this.hour + hours }); }
  yields(list: [string, number, number, number?][]): Stack[] { return list.filter((y) => y[3] === undefined || this.rand() < y[3]).map(([k, a, b]) => make(k, Math.floor(lerp(a, b + 1, this.rand() * 0.999)), this.hour)).filter((s) => s.n > 0); }

  // ---- shelter, fire, warmth --------------------------------------------------------------------
  roofAt(x: number, z: number): { warm: number } | null {
    if (deepAt(x, z)) return DEEP;
    for (const p of this.land.places) { const d = Math.hypot(p.x - x, p.z - z); if (d > 9) continue; if (p.kind === 'cabin') { const c = Math.cos(p.ry), s = Math.sin(p.ry), dx = x - p.x, dz = z - p.z, lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < CABIN.w && Math.abs(lz) < CABIN.d) return { warm: 9 }; } if (p.kind === 'tower' && d < 3.9) return { warm: 6 }; if (p.kind === 'mine' && d < 2.6) return { warm: 6 }; if (p.kind === 'cave') { const c = Math.cos(p.ry), s = Math.sin(p.ry), dx = x - p.x, dz = z - p.z; if (Math.abs(dx * c - dz * s) < CAVE.w && Math.abs(dx * s + dz * c) < CAVE.d) return { warm: 8 }; } if (p.kind === 'camp' && Math.hypot(p.x - Math.sin(p.ry) * 1.8 - x, p.z - Math.cos(p.ry) * 1.8 - z) < 1.7) return { warm: 4 }; }
    for (const o of this.objs.values()) { const b = BUILDS[o.k]; if (b?.roof && Math.hypot(o.x - x, o.z - z) < b.roof) return { warm: b.warm! }; } return null;
  }
  fireNear(x: number, z: number, r = FIRE.reach): Obj | null { let best: Obj | null = null, d = r; for (const o of this.objs.values()) if ((o.k === 'fire' || o.k === 'stove') && o.lit) { const q = Math.hypot(o.x - x, o.z - z); if (q < d) { d = q; best = o; } } return best; }
  private near(p: Player, k: string, r = 3.6) { return [...this.objs.values()].find((o) => o.k === k && dist(o, p) < r) ?? null; }

  // ---- commands ---------------------------------------------------------------------------------
  /** Begins an action. Friends busy with the same `key` finish together, and sooner. */
  start(p: Player, what: string, secs: number, run: () => void, still = true, key?: string, k?: string) {
    let until = this.clock + secs, helped = false; if (key) for (const q of this.here()) if (q !== p && q.busy?.key === key && dist(p, q) < TOGETHER.near * 2) { helped = true; until = this.clock + Math.min(q.busy.until - this.clock, secs) * TOGETHER.faster; q.busy.until = until; q.busy.helped = true; this.emit(q.id, { e: 'hurry', secs: until - this.clock }); bond(this, p, q, 'work'); }
    p.busy = { what, until, secs, run, x: p.x, z: p.z, still, key, helped, k }; this.emit(p.id, { e: 'busy', what, k, secs: until - this.clock });
  }
  /** Someone as they look by now. */
  lookOf(p: Player) { return islandLook(p.look, this.hour - p.born, p.shaved === undefined ? undefined : this.hour - p.shaved); }
  /** Cuts off the beard with a knife. */
  private shave(p: Player, i: number) { const t = i >= 0 ? p.bag[i] : null; if (!t || ITEMS[t.k]!.tool?.kind !== 'knife' || p.busy || p.asleep || this.lookOf(p).beard === 'none') return; this.start(p, 'shave', SHAVE, () => { if (p.bag[i] !== t) return; p.shaved = this.hour; this.wearDown(p, t); this.did(p, 'shave', t.k); }, true, undefined, t.k); }
  /** Tells whoever did something that it is done: what, with which thing, and what came of it. */
  did(p: Player, what: string, k = '', more: Record<string, unknown> = {}) { this.emit(p.id, { e: 'did', what, k, ...more }); }
  no(p: Player, why: string, k?: string) { this.emit(p.id, { e: 'no', why, k }); }
  /** Handles one message from a player. Everything in it is untrusted. */
  act(id: string, m: Command): void {
    const p = this.players.get(id); if (!p || !p.on || typeof m?.c !== 'string') return;
    if (m.c === 'move') return this.moveTo(p, m);
    if (m.c === 'crawl') { if (!p.down && !p.asleep && !p.over) this.crawl(p); return; }
    if (m.c === 'say') { const text = String(m.text ?? '').trim().slice(0, 120); if (text) this.emit(null, { e: 'say', id, name: p.name, text }); return; }
    if (m.c === 'ping') { const x = num(m.x), z = num(m.z); if (x === x && z === z) this.emit(null, { e: 'ping', id, x, z, k: String(m.k ?? '').slice(0, 12) }); return; }
    if (m.c === 'wave') { this.emit(null, { e: 'wave', id, k: String(m.k ?? 'wave').slice(0, 6) }); return; }
    if (m.c === 'mark') { const x = num(m.x), z = num(m.z); if (x !== x || z !== z) return; const i = this.marks.findIndex((k) => Math.hypot(k.x - x, k.z - z) < 22); if (i >= 0) this.marks.splice(i, 1); else if (this.marks.length < 60) this.marks.push({ x, z, by: p.id, k: String(m.k ?? 'x').slice(0, 8) }); this.emit(null, { e: 'marks', marks: this.marks }); return; }
    if (m.c === 'giveup' && p.down) { p.down = 0.01; return; }
    if (p.down || p.over) return;
    if (m.c === 'wake') { this.wake(p); return; } if (p.asleep) return;
    if (m.c === 'stop') { p.busy = null; return; } if (m.c === 'loose') { if (p.holds) letGo(this, p); return; } if (m.c === 'shout') return shout(this, p);
    if (m.c === 'close') { p.open = null; return; } if (m.c === 'diary') { this.emit(p.id, { e: 'diary', days: p.diary }); return; }
    if (m.c === 'swapwith') return swap(this, p, m);
    if (this.swaps.some((q) => q.a === id || q.b === id)) return;
    if (p.holds && (m.c === 'roll' || !['sel', 'swap', 'sort', 'label', 'close'].includes(m.c))) letGo(this, p);
    if (m.c === 'roll') return this.dodge(p);
    if (m.c === 'reel') return this.reel(p);
    if (m.c === 'sel') { const i = int(m.i, HOTBAR); if (i >= 0) { p.sel = i; } return; }
    if (m.c === 'swap') { const i = int(m.i, SLOTS), j = int(m.j, SLOTS); if (i >= 0 && j >= 0) move(p.bag, i, p.bag, j, m.n === undefined ? undefined : Math.max(1, int(m.n, 999)), this.hour); return; }
    if (m.c === 'sort' || m.c === 'label') { const o = m.c === 'label' || m.box ? this.objs.get(p.open ?? -1) : undefined; if (m.c === 'sort' && !m.box) { sort(p.bag, HOTBAR, this.hour); return; } if (!o?.bag || !STORE.kinds.includes(o.k) || dist(o, p) > REACH + 1.5) return;
      if (m.c === 'sort') sort(o.bag, 0, this.hour); else { const name = [...String(m.name ?? '').replace(/\s+/g, ' ').trim()].slice(0, STORE.name).join(''); if (name) o.name = name; else delete o.name; } this.changed(o); return; }
    if (m.c === 'drop') { const i = int(m.i, SLOTS), s = i >= 0 ? p.bag[i] : null; if (s) { const n = m.n === undefined ? s.n : clamp(int(m.n, 999), 1, s.n); this.dropPack(p.x + Math.sin(p.ry) * 0.7, p.z + Math.cos(p.ry) * 0.7, [{ ...s, n }], 48); s.n -= n; if (!s.n) p.bag[i] = null; } return; }
    if (m.c === 'box') return this.boxMove(p, m);
    if (p.busy) return;
    switch (m.c) {
      case 'grab': return grab(this, p, m);
      case 'pull': case 'care': { const q = this.players.get(String(m.id)); if (!q?.on || q === p || q.down || q.over) return; if (m.c === 'pull') return pull(this, p, q); if (dist(p, q) < REACH) this.useItem(p, int(m.i, SLOTS), q, m.part); return; }
      case 'prop': return this.harvest(p, String(m.id), m.tool === true);
      case 'obj': return this.useObj(p, num(m.id), String(m.how ?? ''), m);
      case 'use': return this.useItem(p, int(m.i, SLOTS), p, m.part);
      case 'craft': return this.craft(p, int(m.i, RECIPES.length), int(m.n, 99));
      case 'build': return this.build(p, String(m.k), num(m.x), num(m.z), num(m.ry));
      case 'hit': return this.swing(p, num(m.ry), clamp(num(m.hold) || 0), Number.isFinite(m.rise) ? clamp(num(m.rise), -3, 3) : undefined);
      case 'deal': return deal(this, p, m);
      case 'stall': { if (this.trader.here && dist(this.trader, p) < 7) stall(this, p.id); return; }
      case 'fill': return this.fillBottles(p);
      case 'boil': return hang(this, p, int(m.i, SLOTS));
      case 'spill': { const s = p.bag[int(m.i, SLOTS)]; if (s?.v && !p.busy) spill(s); return; }
      case 'sip': { if (!this.land.lakeAt(p.x, p.z, 2.4)) return; return this.start(p, 'drink', 1.6, () => { p.body.water = Math.min(100, p.body.water + SIP); if (this.rand() < 0.22 * (knows(p, 'iron_gut') ? KNOW.iron_gut : 1)) this.sicken(p); }); }
      case 'fish': return this.fish(p);
      case 'dog': return this.dogDo(p, String(m.how), String(m.k ?? ''));
      case 'shave': return this.shave(p, int(m.i, SLOTS));
      case 'tear': return this.tear(p, int(m.i, SLOTS), m.all === true);
      case 'join': { const i = int(m.i, SLOTS), t = i >= 0 ? p.bag[i] : null; if (!t || !joins(p.bag, i)) return; return this.start(p, 'make', JOIN.secs, () => { const q = p.bag[i] === t ? joins(p.bag, i) : null; if (!q) return; t.d = q.d; p.bag[q.j] = null; this.did(p, 'fix', t.k); }, false); }
      case 'fix': return this.fix(p, int(m.i, SLOTS), m.slot);
      case 'off': { const s = String(m.slot) as Slot, w = Object.hasOwn(p.wear, s) ? p.wear[s] : null; if (w && add(p.bag, w) === 0) p.wear[s] = null; return; }
      case 'help': { const q = this.players.get(String(m.id)); if (q?.down && dist(p, q) < REACH) this.start(p, 'help', TOGETHER.raise.secs * (knows(p, 'healer') ? KNOW.healer : 1), () => { if (!q.down) return; q.down = 0; q.pose = 'idle'; comesRound(this, q); bond(this, p, q, 'raise'); q.wounds.bleed = 0; q.body.water = Math.max(q.body.water, 12); q.body.food = Math.max(q.body.food, 12); this.emit(null, { e: 'up', id: q.id, by: p.id }); }); return; }
    }
  }
  private dogDo(p: Player, how: string, want = '') {
    const g = this.dog, d = dist(g, p); if (how === 'call' && g.friend) { g.friend = p.id; g.stay = false; g.trail = g.fetch = undefined; if (d > 70) { g.x = p.x - Math.sin(p.ry) * 14; g.z = p.z - Math.cos(p.ry) * 14; } g.mode = 'run'; g.next = 0; this.emit(null, { e: 'whistle', id: p.id }); return; } if (d > REACH + 1) return;
    if (how === 'feed') { const h = p.bag[p.sel], k = Object.hasOwn(DOG.likes, want) ? (count(p.bag, want) ? want : undefined) : h && DOG.likes[h.k] ? h.k : Object.keys(DOG.likes).filter((q) => count(p.bag, q)).sort((a, b) => DOG.likes[a]! - DOG.likes[b]!)[0]; if (!k) return this.no(p, 'item', 'meat'); return this.start(p, 'pet', 1.8, () => { if (!take(p.bag, k, 1)) return; const back = ITEMS[k]!.eat?.back; if (back) add(p.bag, make(back, 1, this.hour)); g.full = Math.min(DOG.full, g.full + DOG.likes[k]!); if (!g.friend) { g.friend = p.id; g.find = this.hour + DOG.findEvery; g.play = 8; this.emit(null, { e: 'friend', id: p.id }); finish(this, 'dog', p); } else { this.emit(null, { e: 'happy' }); this.did(p, 'dog', k); } deed(this, p, 'dog'); }); }
    if (!g.friend) return; if (how === 'seek') return seek(this, p, want); if (how === 'pet') return this.start(p, 'pet', 2, () => { if (this.hour > g.pet) { g.pet = this.hour + DOG.petEvery; p.body.rest = Math.min(100, p.body.rest + DOG.pet); } this.emit(null, { e: 'happy' }); this.did(p, 'pet', 'dog'); }); if (how === 'stay') { g.stay = !g.stay; g.trail = g.fetch = undefined; g.friend = p.id; this.emit(p.id, { e: 'dogstay', on: g.stay, fed: able(g) }); }
  }
  // The dog keeps pace beside its person, romps ahead in the reeds now and then, sits when they rest, digs things up, and warns of hunters.
  /** Which way a beast or the dog turns aside when something is in front of it, and until when. */
  private aside = new WeakMap<object, { held: number; way: number; till: number }>();
  /** Moves a beast around whatever stands in its way. Returns false while it cannot get on. */
  private tread(b: { x: number; z: number }, ry: number, far: number, body: number, dt: number): boolean {
    const a = this.aside.get(b) ?? { held: 0, way: 0, till: 0 }, to = walk(this.land, this.objs.values(), this.gone, b, Math.sin(ry) * far, Math.cos(ry) * far, true, body), got = Math.hypot(to.x - b.x, to.z - b.z);
    b.x = to.x; b.z = to.z; if (this.clock > a.till) a.way = 0; a.held = got < far * 0.4 ? a.held + dt : 0; if (a.held > ASIDE.after) { a.held = 0; a.way = (a.way > 0 ? -1 : 1) * ASIDE.turn; a.till = this.clock + ASIDE.lasts; } this.aside.set(b, a); return !a.held;
  }
  /** The clock when the dog may next romp ahead. */
  private romped = 0;
  private dogLives(dt: number, h: number, here: Player[]) {
    const g = this.dog; g.full = Math.max(0, g.full - h); let p = here.find((q) => q.id === g.friend) ?? null; if (g.friend && !p) p = here.reduce<Player | null>((b, q) => (!b || dist(q, g) < dist(b, g) ? q : b), null); let speed = 0; const go = (x: number, z: number, v: number) => { g.tx = x; g.tz = z; speed = v; };
    if (!g.friend) { const q = here.reduce<Player | null>((b, c) => (!b || dist(c, g) < dist(b, g) ? c : b), null), d = q ? dist(q, g) : 1e9; if (q && d < DOG.notices && d > DOG.shy) { go(q.x, q.z, d > 10 ? DOG.walk * 1.6 : DOG.walk); g.mode = 'walk'; } else { g.mode = 'sit'; if (q && d < DOG.notices) g.ry = Math.atan2(q.x - g.x, q.z - g.z); } }
    else if (p) {
      const d = dist(p, g), foe = [...this.mobs.values()].find((m) => (MOBS[m.k]!.mind === 'thief' || MOBS[m.k]!.mind === 'hunter' || MOBS[m.k]!.mind === 'temper' || MOBS[m.k]!.mind === 'ambush') && dist(m, g) < DOG.warns && (g.stay || dist(m, p!) < DOG.warns + 8)), field = this.land.fieldAt(p.x, p.z) > 0.4; g.play = Math.max(0, g.play - dt);
      if (p.down) { if (d > 1.1) { go(p.x, p.z, d > 4 ? DOG.run : DOG.walk); g.mode = d > 4 ? 'run' : 'walk'; } else g.mode = 'lie'; }
      else if (foe && (p.asleep || g.stay) && (rouse(this, g, foe), g.stay)) { g.ry = Math.atan2(foe.x - g.x, foe.z - g.z); g.mode = dist(foe, g) < DOG.wakes ? 'bark' : 'sit'; if (g.mode === 'bark' && this.clock > g.next) { g.next = this.clock + 1.6; this.emit(null, { e: 'bark', x: g.x, z: g.z }); } }
      else if (g.stay) g.mode = this.clock % 40 > 20 ? 'lie' : 'sit';
      else if (foe && d < 14 && !p.asleep) { g.ry = Math.atan2(foe.x - g.x, foe.z - g.z); g.mode = 'bark'; if (this.clock > g.next) { g.next = this.clock + 1.6; this.emit(null, { e: 'bark', x: g.x, z: g.z }); } }
      else if (g.fetch && p.id === g.fetch.by && !p.asleep) { const to = bring(this, g, p); if (to) go(to.x, to.z, to.v); }
      else if (g.trail && p.id === g.trail.by && !p.asleep) { const to = lead(this, g, p); if (to) go(to.x, to.z, to.v); }
      else if (g.mode === 'dig') { if (this.clock > g.next) { g.mode = 'sit'; g.find = this.hour + DOG.findEvery * (0.7 + this.rand() * 0.6); let q = this.rand() * DOG.finds.reduce((s, f) => s + f[1], 0); for (const [k, w, a, b] of DOG.finds) { q -= w; if (q <= 0) { this.dropPack(g.x + Math.sin(g.ry) * 0.6, g.z + Math.cos(g.ry) * 0.6, [make(k, Math.floor(lerp(a, b + 1, this.rand() * 0.999)), this.hour)], 24); break; } } this.emit(null, { e: 'found', x: g.x, z: g.z }); } }
      else if (g.full > 0 && this.hour > g.find && d < 12 && !p.asleep && this.land.depth(g.x, g.z, this.sea) < 0.05 && !this.roofAt(g.x, g.z)) { g.mode = 'dig'; g.next = this.clock + 4; }
      else if (g.play > 0 || (field && p.pose === 'run' && this.clock > this.romped)) { if (g.play <= 0) g.play = DOG.romp.secs; this.romped = this.clock + DOG.romp.every; const off = p.pose === 'run' ? 5 : 0, a = off ? p.ry + Math.sin(this.clock * 0.7) * 0.5 : this.clock * 0.8, R = off || 2.8; go(p.x + Math.sin(a) * R, p.z + Math.cos(a) * R, off ? DOG.run : DOG.run * 0.45); g.mode = 'run'; }
      else if (d < 12 && byDoor(this.land, this.objs.values(), g, p) !== p) { go(p.x, p.z, DOG.walk * 1.25); g.mode = 'walk'; }
      else if (d > DOG.near * (g.mode === 'sit' || g.mode === 'lie' ? 2 : 1)) { /* The further behind, the faster: beside someone on the move this settles at their own pace. */ const v = clamp((d - DOG.near * 0.6) * 1.5, DOG.walk * 0.6, DOG.run); go(p.x, p.z, v); g.mode = v > (g.mode === 'run' ? 4 : 5) ? 'run' : 'walk'; const den = d > 110 ? deepAt(p.x, p.z) : null; if (den) { const q = { x: p.x + Math.cos(p.ry) * 1.2, z: p.z - Math.sin(p.ry) * 1.2 }; keepOff(den, q, DOG.body); g.x = q.x; g.z = q.z; } else if (d > 110) { g.x = p.x - Math.sin(p.ry) * 16; g.z = p.z - Math.cos(p.ry) * 16; } }
      else { if (g.mode !== 'sit' && g.mode !== 'lie') { g.mode = 'sit'; g.next = this.clock + 12; } if (p.asleep || this.clock > g.next) g.mode = 'lie'; }
    } else g.mode = 'lie';
    if (!speed) return; const by = byDoor(this.land, this.objs.values(), g, { x: g.tx, z: g.tz }), to = Math.atan2(by.x - g.x, by.z - g.z) + (this.aside.get(g)?.way ?? 0), turn = ((to - g.ry + Math.PI * 3) % (Math.PI * 2)) - Math.PI; g.ry += clamp(turn, -dt * 6, dt * 6); if (Math.hypot(g.tx - g.x, g.tz - g.z) < 0.4) { g.mode = 'sit'; return; } this.tread(g, g.ry, speed * dt, DOG.body, dt); carried(this);
  }
  private moveTo(p: Player, m: Command) {
    const x = num(m.x), z = num(m.z), ry = num(m.ry); if (x !== x || z !== z || ry !== ry || p.down || p.asleep || p.over) return;
    // The page moves its own player; a jump further than anyone can run is refused and corrected.
    const gone = Math.hypot(x - p.x, z - p.z);
    if (gone > 4 || Math.abs(x) > SIZE / 2 - 30 || Math.abs(z) > SIZE / 2 - 30) { this.emit(p.id, { e: 'put', x: p.x, z: p.z }); return; }
    this.tally(p, 'km', gone / 1000); p.x = x; p.z = z; p.ry = ry; p.pose = String(m.pose ?? 'idle').slice(0, 6); p.aim = m.aim === true; if (p.holds && gone) haul(this, p, gone); if (p.busy?.still && Math.hypot(p.busy.x - x, p.busy.z - z) > 0.7) { p.busy = null; this.emit(p.id, { e: 'busy', what: '', secs: 0 }); }
  }
  private harvest(p: Player, id: string, whole: boolean) {
    const at = this.land.prop(id), d = at && PROPS[at.kind]; if (!at || !d || dist(at, p) > REACH + d.r || this.gone.has(id)) return;
    const more = (k: Skill, list: Stack[], helped = false) => { if (list[0] && this.rand() < (k === 'forage' && knows(p, 'keen') ? KNOW.keen : 0) + SKILL_MORE * level(p, k) + luck(p, this.diff) * 0.5 + (helped ? 0.5 : 0)) list[0].n++; return list; };
    if (whole || !d.hand) {
      const need = d.tool; if (!need) return; const t = this.tool(p, need.kind, need.power); if (!t) return this.no(p, 'tool', need.kind); const fast = ITEMS[t.k]!.tool!.power, sk: Skill = need.kind === 'axe' ? 'wood' : 'mine';
      return this.start(p, need.kind === 'axe' ? 'chop' : 'mine', need.secs / [1, 1, 1.8, 2.8][fast]! * quick(p, sk) * (knows(p, 'chopper') ? KNOW.chopper : 1), () => { if (this.gone.has(id)) return; const helped = this.lastBusy?.helped; this.gone.set(id, this.hour + d.regrow * this.slowGrowth); this.gone.delete(`${id}h`); this.emit(null, { e: 'cut', id }); this.wearDown(p, t, 4); this.tire(p, 1.6); practise(this, p, sk, 2); const got = this.yields(need.gives), all = this.fumble(p, sk) ? this.half(got) : more(sk, got, helped); this.give(p, leaveTrunk(this, p, at, all)); }, true, id);
    }
    const stays = !!d.tool, key = stays ? `${id}h` : id; if (this.gone.has(key)) return this.no(p, 'picked');
    this.start(p, 'pick', d.hand.secs * quick(p, 'forage'), () => { if (this.gone.has(key)) return; this.gone.set(key, this.hour + (stays ? 40 : d.regrow) * this.slowGrowth); this.emit(null, { e: 'cut', id: key }); practise(this, p, 'forage'); const got = this.yields(d.hand!.gives); this.give(p, SKILL.frail.includes(at.kind) && this.fumble(p, 'forage') ? this.half(got) : more('forage', got)); });
  }
  /** Rolls for a slip of the hand and tells the player. `what` names the line shown. */
  fumble(p: Player, k: Skill, what: string = k, chance = slip(p, k, this.diff)) { if (chance <= 0 || this.rand() >= chance) return false; this.emit(p.id, { e: 'fail', k: what }); return true; }
  /** What is left of a clumsy harvest. */
  private half(list: Stack[]) { return list.map((s) => ({ ...s, n: Math.max(1, Math.floor(s.n / 2)) })); }
  tire(p: Player, k: number) { p.body.rest = Math.max(0, p.body.rest - k); p.body.water = Math.max(0, p.body.water - k * 0.4); p.body.food = Math.max(0, p.body.food - k * 0.3); }
  /** The chance that a fire catches, and what hinders it most. */
  spark(p: Pick<Player, 'wet' | 'bag' | 'skill' | 'perks'> & { made?: Made }, o: Obj, t: Stack, resin = true): { chance: number; why: string; wind: number; rain: number; wet: number; resin: number } { const S = FIRE.spark, w = this.sky, out = o.k === 'fire' && !this.roofAt(o.x, o.z), wind = out ? w.wind * S.wind : 0, rain = out ? Math.min(1, w.rain + w.fog * 0.4) * S.rain : 0, wet = knows(p, 'dryhands') ? 0 : p.wet * S.wet, pitch = resin && count(p.bag, 'resin') ? S.resin : 0, why = Math.max(wind, rain, wet) < 0.08 ? 'spark' : rain >= wind && rain >= wet ? 'damp' : wet >= wind ? 'wethands' : 'wind'; return { chance: clamp(ITEMS[t.k]!.tool!.power * share(p, 'spark') * (1 - slip(p, 'fire', this.diff)) + this.rule.spark - wind - rain - wet + pitch, S.least, 1), why, wind, rain, wet, resin: pitch }; }
  private useObj(p: Player, id: number, how: string, m: Command) {
    const o = this.objs.get(id); if (!o || dist(o, p) > REACH + 1 || barred(this.land, this.objs.values(), p, o)) return; const b = BUILDS[o.k];
    if (o.k === 'fire' || o.k === 'stove') {
      if (how === 'light') { if (o.lit) return; if (!o.fuel) return this.no(p, 'fuel'); const own = p.bag[int(m.tool, SLOTS)], resin = m.resin !== false, t = own && ITEMS[own.k]!.tool?.kind === 'fire' ? own : this.tool(p, 'fire', 0); if (!t) return this.no(p, 'tool', 'fire'); if (count(p.bag, 'fibre') < FIRE.tinder) return this.no(p, 'item', 'fibre'); if (this.sky.rain > 0.75 && !this.roofAt(o.x, o.z) && o.k === 'fire') return this.no(p, 'rain');
        return this.start(p, 'light', 4, () => { if (o.lit || !take(p.bag, 'fibre', FIRE.tinder)) return; const c = this.spark(p, o, t, resin); if (c.resin) take(p.bag, 'resin', 1); this.wearDown(p, t); const ok = this.rand() <= c.chance; practise(this, p, 'fire', ok ? 5 : 2); if (!ok) return this.no(p, c.why); o.lit = true; o.snug = knows(p, 'stormfire'); deed(this, p, 'fire'); this.tally(p, 'fire'); this.changed(o); this.did(p, 'light', 'fire'); }); }
      if (how === 'fuel') { const i = int(m.i, SLOTS), s = i >= 0 ? p.bag[i] : p.bag.find((q) => q && (q.k === 'stick' || q.k === 'log')) ?? null, f = (s && ITEMS[s.k]!.fuel || 0) * (knows(p, 'ember') ? KNOW.ember : 1); if (!s || !f) return this.no(p, 'fuel'); const k = s.k, from = o.fuel ?? 0, n = Math.min(clamp(int(m.n, 100), 1, 99), count(p.bag, k), Math.floor((FIRE.max - from) / f + 1e-6)); if (n < 1) return this.no(p, 'full'); const own = Math.min(n, s.n); s.n -= own; if (!s.n) p.bag[p.bag.indexOf(s)] = null; if (n > own) take(p.bag, k, n - own); o.fuel = from + n * f; this.changed(o); this.emit(p.id, { e: 'snd', k: 'wood' }); this.did(p, 'fuel', k, { h: o.lit ? o.fuel : 0 }); return; }
      if (how === 'lift') return lift(this, p, o); if (how === 'take' && (o.n ?? 0) >= 1) { const n = Math.floor(o.n!); o.n = 0; this.give(p, [make('charcoal', n, this.hour)]); this.changed(o); } if (how !== 'break') return;
    }
    if (o.k === 'plot' && how !== 'break') return tend(this, p, o, how, m);
    if (o.k === 'tale') return touch(this, p, o, how);
    if (o.k === 'mound') { const t = this.tool(p, 'dig'); return this.start(p, 'dig', t ? 5 : 16, () => { if (!this.objs.has(id)) return; this.remove(id); if (t) this.wearDown(p, t, 4); deed(this, p, 'dig'); this.emit(null, { e: 'dug', x: o.x, z: o.z, id: p.id }); this.give(p, this.roll('treasure')); }, true, `o${id}`); }
    if (o.k === 'trunk') return takeTrunk(this, p, o);
    if (o.k === 'shot') { this.remove(id); this.give(p, [{ ...make(o.v!, 1, this.hour), d: o.d ?? 1 }]); return; }
    if (o.k === 'signal' && how === 'light') { if (this.trader.here) return this.no(p, 'ferry'); if (o.due && this.hour < o.due) return this.no(p, 'burnt'); const t = this.tool(p, 'fire', 0); if (!t) return this.no(p, 'tool', 'fire'); if (!count(p.bag, 'resin')) return this.no(p, 'item', 'resin'); return this.start(p, 'light', 4, () => { if (!take(p.bag, 'resin', 1)) return; o.due = this.hour + 40; o.lit = true; o.fuel = 5; this.trader.next = Math.min(this.trader.next, this.hour + TRADER.signal); this.changed(o); this.emit(null, { e: 'smoke' }); }); }
    if (o.k === 'corpse' && (how === 'meat' || how === 'hide' || how === 'rest')) return this.carve(p, o, how);
    if (how === 'open' && BOXES.has(o.k)) { const all = o.bag?.filter((q): q is Stack => !!q) ?? []; if (o.k === 'pack' && fits([...p.bag.map((q) => q && { ...q })], all)) { this.remove(id); this.give(p, all); return; } if (o.k === 'corpse') { const d = MOBS[o.v!]!, t = this.tool(p, 'knife'); return this.start(p, 'skin', quick(p, 'hunt') * d.size * (t ? (ITEMS[t.k]!.tool!.power > 1 ? 3 : 5) : 10), () => { if (!this.objs.has(id)) return; this.remove(id); if (t) this.wearDown(p, t, 2); practise(this, p, 'hunt'); if (o.bag) this.give(p, o.bag.filter((s): s is Stack => !!s)); const bad = this.fumble(p, 'hunt', 'skin'), all = (this.yields(t ? d.gives : d.gives.map(([k, a, c]) => [k, MOBS[o.v!]!.lord && a === c && c === 1 ? 1 : Math.floor(a / 2), Math.ceil(c / 2)] as [string, number, number]))); this.give(p, bad ? this.half(all) : all); }); }
      if (o.k === 'wash') return this.start(p, 'pick', o.v === 'driftwood' || o.v === 'bottle' ? 1.2 : 2.4, () => { if (!this.objs.has(id)) return; this.remove(id); this.give(p, o.bag!.filter((s): s is Stack => !!s)); });
      if (o.k === 'cache' && !o.by) { o.by = p.id; this.jot(p, 'box'); } p.open = id; this.emit(p.id, { e: 'open', id }); return; }
    if (how === 'sleep' && BEDS[o.k]) { /* one who joins a sleeping friend wakes with them, tired or not */ const mate = this.here().find((q) => q !== p && q.asleep); if (!mate && p.body.rest > 92) return this.no(p, 'awake'); const free = lies(o).filter((s) => !this.here().some((q) => q !== p && q.asleep && dist(q, s) < 0.3)).sort((s, t) => dist(p, s) - dist(p, t))[0]; if (!free) return this.no(p, 'bunk'); p.asleep = true; p.till = mate ? mate.till : m.h === undefined ? 0 : this.hour + clamp(num(m.h) || 1, 1, 12); p.home = { x: p.x, z: p.z }; p.bed = o.id; p.pose = 'sleep'; p.x = free.x; p.z = free.z; p.ry = o.ry + Math.PI / 2; this.emit(p.id, { e: 'sleep', on: true }); if (!mate) for (const q of this.here()) if (q !== p) this.emit(q.id, { e: 'dozed', id: p.id }); return; }
    if ((o.k === 'catcher' || o.k === 'still' || o.k === 'pool') && how === 'take') { const n = Math.min(Math.floor(o.n ?? 0), room(p.bag, 'water')); if (!n) return this.no(p, (o.n ?? 0) >= 1 ? 'item' : 'empty', 'bottle'); o.n! -= n; this.changed(o); this.draw(p, 'water', n); return; }
    /* Only clean water goes in, so what comes out is always safe. */ if (o.k === 'catcher' && how === 'pour') { const fits = () => Math.min(count(p.bag, 'water'), Math.floor(WATER.rain.holds - (o.n ?? 0))); if (fits() < 1) return this.no(p, count(p.bag, 'water') ? 'full' : 'item', 'water'); return this.start(p, 'pour', 1.4, () => { const n = fits(); if (n < 1 || !this.objs.has(id)) return; const empty = pour(p.bag, 'water', n); o.n = (o.n ?? 0) + n; this.changed(o); this.give(p, [make('bottle', empty, this.hour)]); }); }
    if (o.k === 'rack') { if (how === 'take' && o.hold) { if (this.hour < o.due!) return this.no(p, 'wait'); const it = o.hold; o.hold = undefined; const n = o.n ?? 1; o.n = 0; this.changed(o); this.give(p, [make(DRYING[it]!.to, n, this.hour)]); return; }
      if (how === 'hang' && !o.hold) { const k = Object.keys(DRYING).find((q) => count(p.bag, q)); if (!k) return this.no(p, 'item', 'hide'); const n = Math.min(3, count(p.bag, k)); take(p.bag, k, n); o.hold = k; o.n = n; o.due = this.hour + DRYING[k]!.hours; this.changed(o); this.did(p, 'hang', k, { h: DRYING[k]!.hours }); } if (how !== 'break') return; }
    if ((o.k === 'snare' || o.k === 'trap') && how === 'take' && o.hold) { const k = o.hold; o.hold = undefined; o.due = this.hour + 10 + this.rand() * 22; this.changed(o); this.give(p, k === 'rabbit' ? this.yields(MOBS.rabbit!.gives) : [make('fish', 1 + Math.floor(this.rand() * 2), this.hour)]); return; }
    if (how === 'break' && b && o.k !== 'spikes' && (!o.by || o.by === p.id || !this.players.get(o.by)?.on || o.k !== 'box')) { if (o.hold || o.pans?.length || o.bag?.some(Boolean)) return this.no(p, 'inside'); return this.start(p, 'break', 3, () => { if (!this.objs.has(id)) return; this.remove(id); this.give(p, Object.entries(b.in).map(([k, n]) => make(k, Math.floor(n / 2), this.hour)).filter((s) => s.n)); }); }
  }
  private boxMove(p: Player, m: Command) {
    const o = p.open === null ? null : this.objs.get(p.open); if (!o?.bag || dist(o, p) > REACH + 1.5) { p.open = null; return; } const from = m.from === 'box' ? o.bag : p.bag, to = m.from === 'box' && m.to !== 'box' ? p.bag : o.bag;
    if (m.like) { if (topUp(p.bag, o.bag, HOTBAR, this.hour)) this.changed(o); return; }
    if (m.all) { for (let i = 0; i < o.bag.length; i++) { const s = o.bag[i]; if (s) { if (!p.seen.includes(s.k)) p.seen.push(s.k); const left = add(p.bag, s, this.hour); o.bag[i] = left ? { ...s, n: left } : null; } } } else { const i = int(m.i, from.length), s = i >= 0 ? from[i] : null; if (!s) return; if (m.from === 'box' && !p.seen.includes(s.k)) p.seen.push(s.k); const j = m.j === undefined ? -1 : int(m.j, to.length); const n = m.n === undefined ? s.n : clamp(int(m.n, 999), 1, s.n); if (j >= 0) move(from, i, to, j, n, this.hour); else { s.n -= n - add(to, { ...s, n }, this.hour); if (!s.n) from[i] = null; } }
    if (o.k === 'pack' && !o.bag.some(Boolean)) { p.open = null; this.remove(o.id); } else this.changed(o);
  }
  /** Uses what is in a slot of the pack, on oneself or on the friend `q`; a bandage goes on the `part` asked for if it needs one. */
  private useItem(p: Player, i: number, q = p, part?: unknown) {
    const s = i >= 0 ? p.bag[i] : null; if (!s) return; const it = inside(s), k = s.v ? s.w! : s.k, own = q === p; if (!own && !it.eat && !it.cures) return;
    if (it.wear) { const old = p.wear[it.wear.slot]; p.wear[it.wear.slot] = s; p.bag[i] = old; return; }
    if (s.k === 'letter') return this.start(p, 'read', 2, () => { if (p.bag[i] !== s || !letter(this, p)) return; s.n--; if (!s.n) p.bag[i] = null; this.give(p, [make('bottle', 1, this.hour)]); }, false); if (it.book) { if (!teaches(p, s.k)) return this.no(p, 'read'); return this.start(p, 'read', BOOK.secs, () => { if (p.bag[i] !== s || !teaches(p, s.k)) return; p.read.push(s.k); this.tally(p, 'read'); practise(this, p, it.book!, BOOK.xp); this.emit(p.id, { e: 'learnt', k: it.book }); }, false); }
    const sore = it.cures?.includes('bleed') ? this.sorest(q, part) : null; if (!it.eat && !it.cures) return; if (it.cures && !it.eat && !sore && !it.cures.some((c) => q.wounds[c] > 0)) return this.no(p, 'well'); if (!own && it.eat && q.asleep) return this.no(p, 'asleep'); if (!own && it.eat && !it.cures?.some((c) => q.wounds[c] > 0) && ((it.eat.food ?? 0) <= 0 || q.body.food > 96) && ((it.eat.water ?? 0) <= 0 || q.body.water > 96)) return this.no(p, 'sated');
    this.start(p, !own ? (it.eat ? 'feed' : q.asleep || q.pose === 'sit' ? 'treat' : 'tend') : it.cures && !it.eat ? 'treat' : it.eat!.water && !it.eat!.food ? 'drink' : 'eat', it.cures && !it.eat ? 3 * (knows(p, 'healer') ? KNOW.healer : 1) : 1.8, () => {
      if (p.bag[i] !== s) return; if (!own && (!q.on || q.down || dist(p, q) > REACH)) return this.no(p, 'away'); const bad = s.t !== undefined && this.hour > s.t, cup = !!s.v; if (cup) spill(s, 1); else if (!--s.n) p.bag[i] = null; const e = it.eat, b = q.body; this.did(p, own ? (!e ? 'treat' : e.water && !e.food ? 'drink' : 'eat') : e ? 'feed' : 'care', k, own ? {} : { whom: q.id });
      if (e) { const k = (bad ? 0.5 : 1) * (knows(p, 'savour') ? KNOW.savour : 1); b.food = clamp(b.food + (e.food ?? 0) * k, 0, 100); b.water = clamp(b.water + (e.water ?? 0), 0, 100); b.warm = clamp(b.warm + (e.warm ?? 0), 0, 100); b.rest = clamp(b.rest + (e.rest ?? 0), 0, 100); if (this.rand() < (bad ? 0.7 : e.sick ?? 0) * (knows(q, 'iron_gut') ? KNOW.iron_gut : 1) * share(q, 'sick')) this.sicken(q); if (e.food && !bad) meal(this, q); if (e.buff && !bad) { q.buffs[e.buff[0]] = Math.max(q.buffs[e.buff[0]] ?? 0, e.buff[1]); this.emit(q.id, { e: 'buff', k: e.buff[0] }); } if (e.back && !cup) this.give(p, [make(e.back, 1, this.hour)]); }
      if (sore && !q.bound.includes(sore)) { q.bound.push(sore); if (!it.cures!.some((c) => q.wounds[c] > 0)) this.emit(q.id, { e: 'cured', k: 'bound' }); } for (const c of it.cures ?? []) if (q.wounds[c] > 0) { q.wounds[c] = c === 'sprain' ? Math.min(q.wounds[c], 6) : 0; if (knows(p, 'healer')) b.hp = Math.min(100, b.hp + KNOW.heals); this.emit(q.id, { e: 'cured', k: c }); }
      if (!own) { this.emit(q.id, { e: 'cared', by: p.id, k }); bond(this, p, q, it.eat ? 'feed' : 'care'); }
    }, !own, undefined, it.eat && k);
  }
  /** The part asked for if it is hurt and has no bandage yet, or else the worst such part. */
  private sorest(p: Player, want?: unknown) { const open = (Object.keys(p.hurts) as Part[]).filter((k) => !p.bound.includes(k)); return open.find((k) => k === want) ?? open.sort((a, b) => p.hurts[b]! - p.hurts[a]!)[0] ?? null; }
  private sicken(p: Player) { p.wounds.poison = BODY.poisonHours; this.emit(p.id, { e: 'hurt', k: 'poison' }); }
  /** The station a recipe needs is within reach. */
  stationNear(p: Player, at: Recipe['at']) { return !at || (at === 'fire' ? !!this.fireNear(p.x, p.z, 3.6) : at === 'kiln' ? !!this.near(p, 'kiln') : !!this.near(p, 'bench')); }
  private craft(p: Player, i: number, n = 1) {
    const r = RECIPES[i]; if (!r) return; if (!has(p.bag, r.in)) return this.no(p, 'item', Object.keys(r.in).find((k) => count(p.bag, k) < r.in[k]!)); if (!this.stationNear(p, r.at)) return this.no(p, 'near', r.at); const t = r.tool ? this.tool(p, r.tool) : null; if (r.tool && !t) return this.no(p, 'tool', r.tool);
    if (rests(r)) return lay(this, p, r, n); const sk = skillFor(r); this.start(p, r.at === 'fire' ? 'cook' : 'make', r.secs * quick(p, sk), () => { if (!has(p.bag, r.in)) return; if (t) this.wearDown(p, t); if (this.fumble(p, sk, sk, spoils(p, r, this.diff))) { const lost = wasted(r.in, knows(p, 'salvage') ? KNOW.salvage : undefined); this.give(p, [make('bottle', spend(p.bag, lost), this.hour)]); practise(this, p, sk, 1); return; } const empty = spend(p.bag, r.in), out = make(r.out, r.n ?? 1, this.hour), it = ITEMS[r.out]!; if ((it.tool && it.tool.kind !== 'light') || it.wear) { const q = quality(this, p); if (q) out.q = q; } else if (sk === 'cook' && this.rand() < 0.05 * level(p, 'cook')) out.n++; if (r.out.startsWith('star_')) deed(this, p, 'star'); practise(this, p, sk, it.tool || it.wear ? 4 : 1.5); this.tally(p, sk); this.jot(p, 'made', out.n); /* what was poured out leaves its bottle */ this.give(p, [out, ...Object.entries({ ...(empty ? { bottle: empty } : {}), ...r.back }).map(([k, n]) => make(k, n, this.hour))]); if (out.q) this.emit(p.id, { e: 'fine', k: r.out, q: out.q }); });
  }
  /** Whether a building may stand here; the page uses it for the preview too. */
  canBuild(k: string, x: number, z: number): boolean {
    if (!Object.hasOwn(BUILDS, k)) return false; const b = BUILDS[k]!, y = this.land.at(x, z), dep = this.land.depth(x, z, 0); if (b.wet ? dep < 0.25 || dep > 1.8 : dep > 0.02 || y < 0.5) return false; if (deepAt(x, z) && (b.roof || walled(this.land, [], { x, z }))) return false; if (!b.wet && this.land.slope(x, z) > (k === 'hut' ? 0.3 : 0.45)) return false; const rad = k === 'hut' ? 3.6 : k === 'leanto' ? 1.9 : Math.max(0.6, b.r);
    for (const o of this.objs.values()) if (BUILDS[o.k] || o.k === 'cache' || o.k === 'cot') { const other = o.k === 'hut' ? 3.4 : o.k === 'leanto' ? 1.8 : 0.6, inside = (o.k === 'hut' || o.k === 'leanto') && !b.roof; if (!inside && Math.hypot(o.x - x, o.z - z) < rad + other) return false; if (inside && Math.hypot(o.x - x, o.z - z) < 0.5) return false; }
    for (const p of this.land.places) if (p.kind !== 'camp' && Math.hypot(p.x - x, p.z - z) < (b.roof ? 9 : 0)) return false; return !this.land.propsNear(x, z, rad + 1).some((q) => PROPS[q.kind]!.r > 0 && !this.gone.has(q.id));
  }
  private build(p: Player, k: string, x: number, z: number, ry: number) {
    const b = Object.hasOwn(BUILDS, k) ? BUILDS[k] : null; if (!b || x !== x || z !== z || ry !== ry || Math.hypot(x - p.x, z - p.z) > 8) return; const own = (q: string) => count(p.bag, q) + (q === 'log' ? logsNear(this, p) : 0), able = () => Object.entries(b.in).every(([q, n]) => own(q) >= n); if (!able()) return this.no(p, 'item', Object.keys(b.in).find((q) => own(q) < b.in[q]!)); if (!this.canBuild(k, x, z)) return this.no(p, 'place');
    this.start(p, 'build', b.secs * quick(p, 'craft'), () => { if (!able() || !this.canBuild(k, x, z)) return this.no(p, 'place'); for (const [q, n] of Object.entries(b.in)) take(p.bag, q, q === 'log' ? takeLogs(this, p, n) : n); this.tire(p, b.secs * 0.2); practise(this, p, 'craft', 4); if (k === 'hut') deed(this, p, 'house'); if (BEDS[k]) p.home = { x, z: z + 1.5 };
      this.jot(p, `built:${k}`); this.put({ k, x, z, ry, by: p.id, ...(b.box ? { bag: Array(b.box).fill(null) as Bag } : {}), ...(k === 'fire' ? { fuel: FIRE.start, lit: false } : {}), ...(k === 'snare' || k === 'trap' ? { due: this.hour + 8 + this.rand() * 18 } : {}), ...(k === 'catcher' || k === 'still' || k === 'plot' ? { n: 0 } : {}), ...(k === 'plot' ? { wet: 6 } : {}), ...(k === 'spikes' ? { hp: FIGHT.spikes.uses } : {}) }); }, true, `b${Math.round(x)},${Math.round(z)}`);
  }
  private fillBottles(p: Player) { const l = this.land.lakeAt(p.x, p.z, 2.4), salt = !l && [0, 1.5, 3].some((r) => this.land.depth(p.x + Math.sin(p.ry) * r, p.z + Math.cos(p.ry) * r, this.sea) > 0.15), snow = !l && this.land.climate(p.x, p.z).temp < -2 && !!this.fireNear(p.x, p.z); if (!l && !snow && !salt) return; /* the sea goes into bottles only: nobody wants a can of it */ const sea = salt && !snow, all = () => (sea ? count(p.bag, 'bottle') : room(p.bag, 'water_d')), n = all(); if (!n) return this.no(p, 'item', 'bottle'); this.start(p, 'fill', Math.min(6, 1.5 + n * 0.4), () => { if (sea) { const q = all(); take(p.bag, 'bottle', q); this.give(p, [make('water_s', q, this.hour)]); } else this.draw(p, 'water_d', all()); }); }
  /** Puts `n` bottles of the water `k` into what the pack has to hold it. */
  draw(p: Player, k: string, n: number) { const full = fill(p.bag, k, n); if (n > full) { if (!p.seen.includes(k)) p.seen.push(k); this.emit(p.id, { e: 'got', items: [[k, n - full]] }); } this.give(p, [make(k, full, this.hour)]); }
  /** Boils all the dirty water in a vessel at once. */
  private fish(p: Player) {
    const t = this.tool(p, 'rod'); if (!t) return this.no(p, 'tool', 'rod'); if (![2, 4, 6].some((r) => this.land.depth(p.x + Math.sin(p.ry) * r, p.z + Math.cos(p.ry) * r, this.sea) > 0.4)) return this.no(p, 'place');
    const h = this.hour % 24, dusk = Math.abs(h - 6.5) < 2 || Math.abs(h - 18.5) < 2, bait = count(p.bag, 'bait') > 0, wait = lerp(FISHING.wait[0], FISHING.wait[1], this.rand()) * (dusk ? 0.7 : 1) * (bait ? FISHING.bait : 1) * (this.hour < this.shoal ? 0.4 : 1) * quick(p, 'fish');
    this.start(p, 'fish', wait, () => { const secs = FISHING.answer + (knows(p, 'patient') ? KNOW.patient : 0); p.nibble = this.clock + secs; this.start(p, 'fish', secs, () => { p.nibble = 0; if (bait) take(p.bag, 'bait', 1); this.wearDown(p, t); this.no(p, 'miss'); }); this.emit(p.id, { e: 'nibble', secs }); });
  }
  /** Pulls the line in. In time it brings something up; too early it scares the fish. */
  private reel(p: Player) {
    if (p.busy?.what !== 'fish') return; const t = this.tool(p, 'rod'), on = p.nibble > this.clock; p.busy = null; p.nibble = 0; this.emit(p.id, { e: 'busy', what: '', secs: 0 }); if (!on || !t) return this.no(p, 'early'); this.wearDown(p, t); take(p.bag, 'bait', 1); if (this.fumble(p, 'fish')) return practise(this, p, 'fish', 1);
    const l = luck(p, this.diff) + level(p, 'fish') * 0.03, list = FISHING.of.map(([k, w, a, b]) => [k, w * (FISHING.rare.includes(k) ? 1 + l * 8 : 1), a, b] as const); let q = this.rand() * list.reduce((s, o) => s + o[1], 0); for (const [k, w, a, b] of list) { q -= w; if (q <= 0) { const s = make(k, Math.floor(lerp(a, b + 1, this.rand() * 0.999)), this.hour); if (s.d) s.d = 0.4; if (k === 'fish' || k === 'snapper') { deed(this, p, 'fish'); this.tally(p, 'fish', s.n); } practise(this, p, 'fish', 3); this.emit(p.id, { e: 'caught', k }); this.give(p, [s]); break; } }
  }
  /** Mends what lies in a slot of the pack, or what is worn at `slot`. */
  private fix(p: Player, i: number, slot?: unknown) { const at = () => (typeof slot === 'string' ? (Object.hasOwn(p.wear, slot) ? p.wear[slot as Slot] : null) : i >= 0 ? p.bag[i] : null), s = at(), it = s && ITEMS[s.k]!, mat = it?.tool?.fix ?? it?.wear?.fix; if (!s || !mat || s.d === undefined || s.d > 0.95) return; if (!count(p.bag, mat)) return this.no(p, 'item', mat); this.start(p, 'make', 3, () => { if (at() === s && take(p.bag, mat, 1) && !this.fumble(p, 'craft', 'fix', slip(p, 'craft', this.diff, SKILL.hard.fix))) { s.d = Math.min(1, s.d! + (it!.tool?.kind === 'light' ? 1 : 0.45)); this.did(p, 'fix', s.k); } }); }

  /** Picks a garment or tool apart for what it is made of. */
  /** Takes a thing apart, or the whole stack of it. */
  private tear(p: Player, i: number, all: boolean) {
    const s = i >= 0 ? p.bag[i] : null, got = s && scraps(s, p); if (!s || !got) return; const n = all ? s.n : 1, need = SPLIT[s.k]?.tool, t = need ? this.tool(p, need) : null; if (need && !t) return this.no(p, 'tool', need);
    this.start(p, 'make', 3 * n, () => { if (p.bag[i] !== s || s.n < n) return; s.n -= n; if (!s.n) p.bag[i] = null; if (t) this.wearDown(p, t, n); practise(this, p, 'craft', 1); this.did(p, 'tear', s.k); this.give(p, [make(got[0], got[1] * n, this.hour)]); });
  }
  /** Takes the meat, the skin, or sinew and bones off a carcass. */
  private carve(p: Player, o: Obj, part: 'meat' | 'hide' | 'rest') {
    const d = MOBS[o.v!]!, t = this.tool(p, 'knife'), of = (k: string) => (k === 'meat' || k === 'fat' ? 'meat' : k === 'hide' || k === 'fur' || ITEMS[k]!.rare ? 'hide' : 'rest'); o.parts ??= [...new Set(d.gives.map((g) => of(g[0])))]; if (!o.parts.includes(part)) return; if (part === 'hide' && !t) return this.no(p, 'tool', 'knife');
    this.start(p, 'skin', HUNT.part[part] * d.size * quick(p, 'hunt') * (t ? (ITEMS[t.k]!.tool!.power > 1 ? 0.65 : 1) : 2) * (knows(p, 'clean') ? KNOW.clean : 1), () => {
      if (!this.objs.has(o.id) || !o.parts?.includes(part)) return; o.parts = o.parts.filter((q) => q !== part); if (t) this.wearDown(p, t, 1); practise(this, p, 'hunt', 1); const bad = !knows(p, 'clean') && this.fumble(p, 'hunt', 'skin'), all = this.yields(d.gives.filter((g) => of(g[0]) === part)).map((s) => ({ ...s, n: ITEMS[s.k]!.rare ? s.n : Math.max(1, Math.round(s.n * (t ? 1 : 0.5) * (o.n ?? 1))) }));
      if (part === 'rest' && o.bag) all.push(...o.bag.filter((s): s is Stack => !!s)); if (!o.parts.length) { if (part !== 'rest' && o.bag) all.push(...o.bag.filter((s): s is Stack => !!s)); this.remove(o.id); } else this.changed(o); this.give(p, bad ? this.half(all) : all); });
  }

  // ---- fighting ---------------------------------------------------------------------------------
  private spend(p: Player, n: number) { p.breath = Math.max(0, p.breath - n); p.spent = this.clock; }
  /** A roll: for a moment nothing can touch the player. */
  private dodge(p: Player) { if (this.clock < p.rolled + FIGHT.rollGap || p.breath < FIGHT.roll || p.wounds.sprain > 0) return this.no(p, 'breath'); if (p.busy) { p.busy = null; this.emit(p.id, { e: 'busy', what: '', secs: 0 }); } this.spend(p, FIGHT.roll); p.rolled = this.clock; this.emit(null, { e: 'roll', id: p.id }); }
  private swing(p: Player, ry: number, hold: number, rise?: number) {
    if (ry !== ry) return; p.ry = ry; if (this.held(p)?.s.k === 'stone') return this.hurl(p, ry, hold); const h = this.held(p), t = h?.it.tool, bow = t?.kind === 'bow'; if (t?.kind === 'gun') return this.shoot(p, ry, hold, h!.s, rise); const heavy = !bow && hold >= 0.95 && p.breath >= FIGHT.heavy, tired = p.breath < FIGHT.light; const q = better(h?.s) * (tired ? 0.5 : 1) * (1 + level(p, bow ? 'bow' : 'hunt') * 0.03);
    if (bow) { const k = ARROWS.find((a) => count(p.bag, a)); if (!k) return this.no(p, 'item', 'arrow'); /* take() draws from the last stack */ const d = p.bag.findLast((s) => s?.k === k)!.d ?? 1; take(p.bag, k, 1); this.spend(p, FIGHT.light); this.wearDown(p, h!.s, 1); const off = (this.rand() - 0.5) * spread(p, 'bow', hold); practise(this, p, 'bow', 0.5); this.shots.push({ x: p.x, z: p.z, ry: ry + off, left: FIGHT.arrow.range * (0.45 + 0.55 * hold), by: p.id, hurt: (t!.hurt + ITEMS[k]!.tip!) * (0.45 + 0.55 * hold) * q, k, d, ...this.eyed(p, rise) }); this.emit(null, { e: 'swing', id: p.id, bow, x: p.x, z: p.z, ry: ry + off, far: FIGHT.arrow.range * (0.45 + 0.55 * hold), rise }); p.busy = { what: 'swing', until: this.clock + 0.7, secs: 0.5, run: () => {}, x: p.x, z: p.z, still: false }; return; }
    this.spend(p, heavy ? FIGHT.heavy : FIGHT.light); this.emit(null, { e: 'swing', id: p.id, bow, heavy }); this.tire(p, heavy ? 0.4 : 0.2); p.busy = { what: 'swing', until: this.clock + (heavy ? 0.8 : 0.5), secs: 0.5, run: () => {}, x: p.x, z: p.z, still: false };
    const reach = t?.kind === 'spear' ? 3.5 : t?.kind === 'club' || t?.kind === 'axe' ? 2.7 : 2.5, wide = heavy ? 1.05 : 0.75, hits: [MobAt, number][] = []; for (const m of this.mobs.values()) { const d = dist(m, p), size = MOBS[m.k]!.size, a = Math.abs(((Math.atan2(m.x - p.x, m.z - p.z) - ry + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (d < reach + size * 0.5 && a < wide + (size * 0.55) / Math.max(1, d)) hits.push([m, d]); } if (!hits.length) return;
    hits.sort((a, b) => a[1] - b[1]); if (h) this.wearDown(p, h.s, 1); const poor = this.fumble(p, 'hunt', 'hit') ? SKILL.glance : 1; for (const [m] of heavy ? hits.slice(0, 3) : hits.slice(0, 1)) this.wound(m, (t?.hurt ?? 5) * (0.8 + this.rand() * 0.4) * (heavy ? FIGHT.heavyHurt : 1) * q * poor * blowOf(p), p, (heavy ? FIGHT.stagger.heavy : FIGHT.stagger.light) * (t?.kind === 'club' ? FIGHT.stagger.club : 1));
  }
  /** A shot aimed by eye flies from the eye, up or down as it was pointed. */
  private eyed(p: Player, rise?: number) { return rise === undefined ? {} : { rise, y0: this.land.floor(p.x, p.z) + FIGHT.eye, gone: 0 }; }
  /** One round from a gun, heard far off. A worn one may jam; the round is kept then. */
  private shoot(p: Player, ry: number, hold: number, gun: Stack, rise?: number) {
    const G = gunOf(gun.k), busy = (what: string, secs: number) => { p.cocked = this.clock + secs; this.start(p, what, secs, () => {}, false); }; if (this.clock < p.cocked) return this.no(p, 'reload'); if (!count(p.bag, G.ammo)) return this.no(p, 'item', G.ammo); if (this.rand() < G.jam * (1 - (gun.d ?? 1)) ** 2) { this.emit(p.id, { e: 'jam' }); return busy('reload', G.clear); }
    take(p.bag, G.ammo, 1); const way = ry + (this.rand() - 0.5) * spread(p, 'gun', hold, p.pose === 'walk' || p.pose === 'run', G); practise(this, p, 'gun', 1); this.shots.push({ x: p.x, z: p.z, ry: way, left: G.range, by: p.id, hurt: ITEMS[gun.k]!.tool!.hurt * better(gun), k: 'round', from: { x: p.x, z: p.z, gun: gun.k }, ...this.eyed(p, rise) }); this.emit(null, { e: 'swing', id: p.id, bow: false, k: 'round', x: p.x, z: p.z, ry: way, far: G.range, rise }); this.wearDown(p, gun, 1); busy('reload', G.reload * quick(p, 'gun'));
  }
  /** A shot rings out: the timid run, hunters close by run too, and those farther off come to see. */
  private startle(by: string, { x, z, gun }: { x: number; z: number; gun: string }) {
    const G = gunOf(gun); for (const m of this.mobs.values()) { const d = MOBS[m.k]!, far = Math.hypot(m.x - x, m.z - z); if (far > G.loud || d.lord || d.mind === 'crab') continue; const shy = !d.hurt || d.mind === 'prey' || (d.mind === 'hunter' && far < G.scares); if (!shy && d.mind === 'ambush') continue; const a = Math.atan2(m.x - x, m.z - z) + (this.rand() - 0.5) * 0.6; m.next = this.clock + G.scared;
      if (shy) { m.tx = m.x + Math.sin(a) * 90; m.tz = m.z + Math.cos(a) * 90; m.mode = 'run'; m.mad = ''; m.hunt = 0; m.wind = m.warn = m.brace = m.rush = 0; m.bite = this.clock + G.scared; } else if (far > G.scares) { m.tx = x; m.tz = z; m.mode = 'walk'; m.next = this.clock + far; } else m.mad = by; }
  }
  /** A stone from the hand: enough to stun a rabbit or turn a head. */
  private hurl(p: Player, ry: number, hold: number) { const s = this.held(p)!.s, far = HUNT.stone.range * (0.5 + 0.5 * hold), off = (this.rand() - 0.5) * spread(p, 'stone', hold); s.n--; if (!s.n) p.bag[p.sel] = null; this.spend(p, FIGHT.light); this.shots.push({ x: p.x, z: p.z, ry: ry + off, left: far, by: p.id, hurt: HUNT.stone.hurt, k: 'stone' }); this.emit(null, { e: 'swing', id: p.id, bow: false, k: 'stone', x: p.x, z: p.z, ry: ry + off, far }); p.busy = { what: 'swing', until: this.clock + 0.6, secs: 0.5, run: () => {}, x: p.x, z: p.z, still: false }; }
  /** An arrow after its flight, one shot more worn; none when that was its last. Its archer hears of it. */
  private landed(s: Shot): Stack | null { const d = (s.d ?? 1) - 1 / ITEMS[s.k]!.lasts!; if (d > 1e-6) return { k: s.k, n: 1, d }; if (this.players.has(s.by)) this.emit(s.by, { e: 'broke', k: s.k }); return null; }
  /** Arrows fly on until they meet a body, a trunk or the end of their strength. */
  private fly(dt: number) {
    for (const s of [...this.shots]) { const ball = s.k === 'round'; let go = Math.min(s.left, (ball ? FIGHT.gun.speed : FIGHT.arrow.speed) * dt); while (go > 0) { const step = Math.min(0.7, go); go -= step; s.left -= step; s.x += Math.sin(s.ry) * step; s.z += Math.cos(s.ry) * step; const p = this.players.get(s.by), rose = s.rise === undefined ? null : s.y0! + s.rise * (s.gone = s.gone! + step) - (ball ? 0 : 1.1 * (s.gone / (s.gone + s.left)) ** 2), hit = [...this.mobs.values()].find((m) => { if (dist(m, s) >= MOBS[m.k]!.size * 0.55 + 0.3) return false; if (rose === null) return true; const h = rose - this.land.floor(m.x, m.z); return h > -0.4 && h < MOBS[m.k]!.size * FIGHT.tall + 0.3; }); if (rose !== null && rose < this.land.floor(s.x, s.z) - 0.1) s.left = 0;
      if (hit && p && s.k === 'stone') { this.shots.splice(this.shots.indexOf(s), 1); practise(this, p, 'hunt', 1); this.wound(hit, s.hurt, p, HUNT.stone.stagger); break; }
      if (hit && p) { this.shots.splice(this.shots.indexOf(s), 1); practise(this, p, ball ? 'gun' : 'bow', 3); this.tally(p, 'shot'); const left = ball ? null : this.landed(s); if (left) hit.stuck.push(left); const lungs = Math.abs(Math.sin(s.ry - hit.ry)) > HUNT.side && this.rand() < HUNT.lungs + (knows(p, 'vital') ? KNOW.vital : 0); hit.bleed = Math.max(hit.bleed, this.clock + FIGHT.bleedSecs * (knows(p, 'deep') ? KNOW.deep : 1) * (lungs ? HUNT.lungBleed : 1)); this.wound(hit, s.hurt * (0.85 + this.rand() * 0.3) * (lungs ? HUNT.lungHurt : 1), p, ball ? FIGHT.gun.stagger : FIGHT.stagger.light); if (lungs) this.emit(p.id, { e: 'lungs', k: hit.k }); break; }
      if (s.left <= 0.01 || walled(this.land, this.objs.values(), s) || this.land.propsNear(s.x, s.z, 1.2).some((q) => PROPS[q.kind]!.r > 0 && !this.gone.has(q.id) && dist(q, s) < PROPS[q.kind]!.r * q.s)) { this.shots.splice(this.shots.indexOf(s), 1); if (s.k !== 'stone' && !ball && this.land.depth(s.x, s.z, this.sea) < 0.3) { const left = this.landed(s); if (left) this.put({ k: 'shot', v: s.k, d: left.d, x: s.x, z: s.z, ry: s.ry, due: this.hour + FIGHT.arrow.hold }); } break; } } if (s.from && !this.shots.includes(s)) this.startle(s.by, s.from); }
  }
  /** How much stronger the island's beasts have grown by now. */
  get threat() { return 1 + Math.min(FIGHT.threatMax, (this.day - 1) * FIGHT.threatPerDay); }
  private wound(m: MobAt, hurt: number, p: Player, stagger: number) {
    const d = MOBS[m.k]!, calm = ((m.mode === 'idle' || m.mode === 'walk') && !m.mad) || m.daze > this.clock, crit = this.rand() < FIGHT.crit + level(p, 'hunt') * 0.02 + luck(p, this.diff) * 0.5; m.hp -= hurt * (calm ? FIGHT.sneakHurt : 1) * (crit ? FIGHT.critHurt : 1); this.emit(null, { e: 'struck', id: m.id, x: m.x, z: m.z, crit: crit || calm, by: p.id }); if (m.loot) { this.dropPack(m.x, m.z, [m.loot], 24); m.loot = undefined; }
    if (m.hp <= 0) return this.die(m, p); if (hurt > d.hp * 0.12) m.bleed = Math.max(m.bleed, this.clock + FIGHT.bleedSecs * 0.5); if (m.bleed > this.clock) wounded(this, m, p);
    const hold = stagger / Math.max(0.7, d.size) * (d.lord ? 0.35 : 1); if (hold > 0.2 && this.clock > m.stun + 0.8) { m.stun = Math.max(m.stun, this.clock + hold); m.wind = m.brace = m.rush = 0; m.mode = 'hurt'; }
    if (d.mind === 'prey' || d.mind === 'thief') { m.next = this.clock + 7; const a = Math.atan2(m.x - p.x, m.z - p.z); m.tx = m.x + Math.sin(a) * 60; m.tz = m.z + Math.cos(a) * 60; if (!hold || hold <= 0.2) m.mode = 'run'; } else m.mad = p.id;
  }
  private die(m: MobAt, p: Player | null) {
    const d = MOBS[m.k]!; this.mobs.delete(m.id); if (p) { practise(this, p, 'hunt', 2 + d.size * 5); if (m.k !== 'crab') { deed(this, p, 'hunt'); this.tally(p, 'kill'); this.jot(p, `kill:${m.k}`); } driven(this, m, p); } if (d.lord) { const l = LAIRS.find((q) => q.mob === m.k); if (l) this.lairs[l.at] = this.hour + LAIR.again; for (const q of this.here()) if (dist(q, m) < 60) deed(this, q, 'lords'); this.emit(null, { e: 'slain', k: m.k }); }
    if (m.k === 'crab' && p) return this.give(p, this.yields(d.gives)); const o = this.put({ k: 'corpse', v: m.k, x: m.x, z: m.z, ry: m.ry, n: 1, due: this.hour + 30, ...(m.stuck.length ? { bag: this.bagOf(m.stuck, 6) } : {}) }); fallen(this, m, p, o);
  }
  /** Damage to a player. `cause` is kept to explain a death. */
  harm(p: Player, hp: number, cause: string) { if (p.down || p.over) return; p.body.hp -= hp; p.cause = cause; if (p.body.hp <= 0 && knows(p, 'stand') && this.hour > p.stood + KNOW.stand.every) { p.stood = this.hour; p.body.hp = KNOW.stand.hp; this.emit(p.id, { e: 'stood' }); } if (p.body.hp <= 0) this.fall(p); }
  private fall(p: Player) { this.jot(p, 'fell'); p.body.hp = 0; p.busy = null; p.asleep = false; p.open = null; p.pose = 'down'; endSwap(this, p); letGo(this, p); /* The beasts lose interest in someone who no longer moves. */ for (const m of this.mobs.values()) if (m.mad === p.id) { const b = Math.atan2(m.x - p.x, m.z - p.z); m.mad = ''; m.hunt = 0; m.wind = 0; m.mode = 'run'; m.tx = m.x + Math.sin(b) * 90; m.tz = m.z + Math.cos(b) * 90; m.bite = this.clock + 14; m.next = this.clock + 12; } const help = this.here().some((q) => q !== p && !q.down); p.down = help ? this.rule.downSecs : this.rule.aloneSecs; this.emit(null, { e: 'down', id: p.id, cause: p.cause, secs: p.down, help }); }
  private lost(p: Player) {
    p.down = 0; if (this.rule.ends) { p.over = true; const all = [...p.bag, ...Object.values(p.wear)].filter((s): s is Stack => !!s); if (all.length) this.dropPack(p.x, p.z, all, 96, 'lost'); p.bag.fill(null); this.emit(null, { e: 'over', id: p.id, cause: p.cause, days: Math.floor((this.hour - p.born) / 24) }); return; }
    const full = p.bag.map((s, i) => (s ? i : -1)).filter((i) => i >= 0).sort(() => this.rand() - 0.5), out = full.slice(0, Math.ceil(full.length * this.rule.loses)).map((i) => { const s = p.bag[i]!; p.bag[i] = null; return s; }); if (out.length) this.dropPack(p.x, p.z, out, 72, 'lost');
    p.x = p.home.x; p.z = p.home.z; p.pose = 'idle'; p.wet = 0; p.buffs = {}; p.breath = 60; p.wounds = { bleed: 0, sprain: 0, infect: 0, poison: 0 }; p.hurts = {}; p.bound = []; p.body = { warm: 60, food: 40, water: 40, rest: 50, hp: 50 }; this.emit(p.id, { e: 'put', x: p.x, z: p.z }); this.emit(p.id, { e: 'back', cause: p.cause, lost: out.map((s) => [s.k, s.n]), at: out.length });
  }
  /** Gets a sleeper up again, beside the bed where they lay down. */
  wake(p: Player) { if (!p.asleep) return; p.asleep = false; p.pose = 'idle'; p.x = p.home.x; p.z = p.home.z; this.emit(p.id, { e: 'sleep', on: false }); }

  // ---- time -------------------------------------------------------------------------------------
  /** Advances the world by dt real seconds. */
  tick(dt: number): void {
    this.clock += dt; const here = this.here(), awake = here.filter((p) => !p.down); this.rate = awake.length ? pass(this, BODY.sleepRate) : 1;
    const h = (dt / SECONDS_PER_HOUR) * this.rate, w = this.sky, before = Math.floor(this.hour / 0.25); this.hour += h; for (const p of here) this.live(p, h, dt, w); checkHolds(this); keepWatch(this, h);
    const n = tideIndex(this.hour); if (w.kind === 'storm') this.stormed = true; if (n !== this.tide) { this.tide = n; this.wash(TIDE.washPerTide + (this.stormed ? TIDE.washAfterStorm : 0)); this.stormed = false; }
    this.burn(h, w); if (Math.floor(this.hour / 0.25) !== before) this.slow(w); this.sinceSight += dt; if (this.sinceSight > 0.4) { this.sinceSight = 0; here.forEach((p) => this.sight(p)); } fate(this); ferry(this); voyage(this); checkSwaps(this); this.fly(dt); this.herd(dt, here); this.dogLives(dt, h, here); this.sinceSpawn += dt; if (this.sinceSpawn > SPAWN.everySecs) { this.sinceSpawn = 0; this.spawn(here); }
  }
  private live(p: Player, h: number, dt: number, w: Weather) {
    if (p.down) { p.down -= dt * (hands(this, p.id).length ? TOGETHER.raise.slower : 1); if (p.down <= 0) this.lost(p); return; }
    if (p.busy && this.clock >= p.busy.until) { const b = p.busy; p.busy = null; this.lastBusy = b; b.run(); this.lastBusy = null; }
    const b = p.body, D = this.rule.drain, W = p.wounds, roof = this.roofAt(p.x, p.z), fire = this.fireNear(p.x, p.z), dep = this.land.depth(p.x, p.z, this.sea), lake = this.land.lakeAt(p.x, p.z), run = p.pose === 'run', load = weight(p.bag), kg = carry(p), hot = lake?.hot && dep > 0.2; p.roof = !!roof; p.fire = !!fire; p.region = this.land.regionAt(p.x, p.z).id;
    let warm = 0, dry = 0; for (const s of Object.values(p.wear)) if (s) { const k = 0.4 + 0.6 * (s.d ?? 1); warm += ITEMS[s.k]!.wear!.warm * k * better(s); dry += ITEMS[s.k]!.wear!.dry * k; }
    const air = airTemp(this.land, w, p.x, p.z, this.hour), wetRain = air > 0.5 ? w.rain : w.rain * 0.35; if (dep > 0.5 && !hot) p.wet = Math.min(1, p.wet + h * 60); else if (dep > 0.15 && !hot) p.wet = Math.min(1, Math.max(p.wet, Math.min(p.wet + h * 3, 0.45))); if (!roof && wetRain > 0.05) p.wet = Math.min(1, p.wet + h * BODY.soak * wetRain * (1 - Math.min(0.85, dry))); else if (dep < 0.15) p.wet = Math.max(0, p.wet - h * (fire ? BODY.dryFire : BODY.dry * (roof ? 1.3 : 1)));
    const torch = this.held(p)?.s.k === 'torch' ? 3 : 0, glow = fire ? FIRE.warmth * (1 - dist(fire, p) / FIRE.reach) : 0; p.feels = air + warm * (1 - p.wet * 0.55) + (roof?.warm ?? 0) + (p.asleep && this.dog.friend && dist(this.dog, p) < 4 ? DOG.warmth : 0) + (huddled(this, p) ? TOGETHER.huddle.warmth : 0) + glow + torch + (feels(p, 'hot') ? 6 : 0) + (hot ? 26 : 0) + (run ? 3 : 0) - p.wet * BODY.wetCold - (roof ? 0 : w.wind * BODY.windCold * this.land.climate(p.x, p.z).wind * (1 - Math.min(0.7, dry)));
    const gap = p.feels - BODY.comfort; b.warm = clamp(b.warm + h * (gap < 0 ? -Math.min(BODY.maxChill, -gap * BODY.chill) * D * (knows(p, 'hardy') ? KNOW.hardy : 1) * share(p, 'cold') : Math.min(BODY.maxWarm, gap * BODY.warmUp)), 0, 100);
    const z = p.asleep ? BODY.sleepSlow : 1, sick = W.poison > 0 ? 1.8 : 1; b.food = clamp(b.food - h * D * z * share(p, 'food') * (feels(p, 'fed') ? 0.45 : 1) * (BODY.food + (run ? BODY.runFood : 0) + (gap < 0 ? 0.8 : 0)), 0, 100); b.water = clamp(b.water - h * D * (p.asleep ? BODY.sleepThirst : 1) * sick * share(p, 'water') * (BODY.water + (run ? BODY.runWater : 0) + Math.max(0, p.feels - 30) * BODY.heatWater), 0, 100);
    b.rest = clamp(b.rest + h * (p.asleep ? BODY.sleepRest * (roof ? 1 : 0.8) * (knows(p, 'sleeper') ? KNOW.sleeper : 1) * (guarded(this, p) ? TOGETHER.watch.rest : 1) : -D * (feels(p, 'shared') ? TOGETHER.meal.tire : 1) * (watches(this, p) ? TOGETHER.watch.tire : 1) * share(p, 'tire') * wearyOf(p) * (BODY.rest + (run ? BODY.runRest : 0) + (load > kg.free ? 3 : 0))), 0, 100);
    for (const k of Object.keys(p.buffs) as Buff[]) { p.buffs[k]! -= h; if (p.buffs[k]! <= 0) delete p.buffs[k]; } if (this.clock > p.spent + FIGHT.refillAfter) p.breath = Math.min(breathMax(p), p.breath + dt * FIGHT.refill * breathOf(p) * (feels(p, 'brisk') ? 1.5 : 1) * (b.rest < 15 ? 0.5 : 1) * (run ? 0.4 : 1));
    if (!p.been.includes(p.region)) { p.been.push(p.region); this.jot(p, `to:${p.region}`); deed(this, p, 'regions', p.been.length); } deed(this, p, 'days', Math.floor((this.hour - p.born) / 24)); this.tally(p, 'hours', h); if (air < 0) this.tally(p, 'cold', h);
    let lose = 0, why = ''; const pain = (k: number, c: string) => { lose += k; if (k > 0) why = c; }; if (b.rest <= 0) pain(BODY.hurtRest, 'rest'); if (b.food <= 0) pain(BODY.hurtFood, 'food'); if (W.infect > 0) pain(BODY.infect, 'infect'); if (W.poison > 0) pain(BODY.poison * (b.water > 40 ? 0.55 : 1), 'poison'); if (b.water <= 0) pain(BODY.hurtWater, 'water'); if (W.bleed > 0) pain(BODY.bleed, 'bleed'); if (b.warm <= 0) pain(BODY.hurtCold, 'cold');
    if (dep > 1.5 && b.rest <= 2) pain(200, 'drown');
    if (W.bleed > 0) { W.bleed += h; if (W.bleed > BODY.infectAfter && !W.infect) { W.infect = 1; W.bleed = 0; this.emit(p.id, { e: 'hurt', k: 'infect' }); } } for (const k of ['sprain', 'poison'] as const) if (W[k] > 0) { W[k] = Math.max(0, W[k] - h * (p.asleep ? 1.6 : 1)); if (!W[k]) this.emit(p.id, { e: 'cured', k }); }
    if (lose) this.harm(p, lose * h * D, why); else if (b.warm > 20 && b.food > 20 && b.water > 20) b.hp = Math.min(100, b.hp + h * BODY.healOk * (knows(p, 'mend') ? KNOW.mend : 1) * (feels(p, 'shared') ? TOGETHER.meal.heal : 1) * share(p, 'heal') * (p.asleep ? BODY.healSleep : 1));
    for (const k of Object.keys(p.hurts) as Part[]) { p.hurts[k]! -= h * HURTS.heals * share(p, 'heal') * (p.asleep ? HURTS.asleep : 1) * (p.bound.includes(k) ? HURTS.bound : 1); if (p.hurts[k]! <= 0) { delete p.hurts[k]; p.bound = p.bound.filter((q) => q !== k); } }
    for (const s of Object.values(p.wear)) if (s?.d) s.d = Math.max(0.05, s.d - h * 0.0025); const L = p.bag[p.sel]; if (L && ITEMS[L.k]!.tool?.kind === 'light') { L.d = (L.d ?? 1) - h / (L.k === 'torch' ? 2.2 : 12); if (L.d <= 0) { if (L.k === 'torch') { L.n--; L.d = 1; if (!L.n) p.bag[p.sel] = null; this.emit(p.id, { e: 'broke', k: 'torch' }); } else L.d = 0; } }
    if (p.asleep && ((p.till ? this.hour >= p.till : b.rest >= 100) || b.warm < 8 || b.water < 3 || b.food < 1 || lose > 10)) this.wake(p);
  }
  private burn(h: number, w: Weather) { for (const o of this.objs.values()) if (o.lit && o.fuel !== undefined) { const open = o.k === 'fire' && w.rain > 0.1 && !o.snug && !this.roofAt(o.x, o.z); simmer(this, o, Math.min(h, o.fuel)); o.fuel -= h * (open ? FIRE.rain * (w.rain + 0.4) : 1); o.n = Math.min(12, (o.n ?? 0) + h * FIRE.charcoalPerHour); if (o.fuel <= 0) { o.fuel = 0; o.lit = false; this.changed(o); } } }
  // Things that need looking at only a few times an hour.
  /** Everything grows back more slowly in winter. */
  private get slowGrowth() { return 1 + winter(this.hour) * SEASON.regrow; }
  private slow(w: Weather) {
    { const a = winter(this.hour - 0.25) > SEASON.falls, b = winter(this.hour) > SEASON.falls; if (a !== b) this.emit(null, { e: 'season', k: b ? 'winter' : 'thaw' }); }
    for (const [id, t] of this.gone) if (this.hour > t) { this.gone.delete(id); this.emit(null, { e: 'grow', id }); }
    for (const o of [...this.objs.values()]) { /* the time left over a fire is read on every screen */ if (o.lit && o.fuel !== undefined) this.changed(o); if (o.k === 'plot') grow(this, o, 0.25, w); if (o.k === 'still' && (o.n ?? 0) < STILL.holds) { const was = Math.floor(o.n ?? 0); o.n = (o.n ?? 0) + STILL.perHour * 0.25 * 1.6 * daylight(this.hour) * (1 - w.cloud * 0.75); if (Math.floor(o.n) !== was) this.changed(o); } if (o.k === 'pool' && (o.n ?? 0) < DRIP.holds) { o.n = (o.n ?? 0) + DRIP.perHour * 0.25; this.changed(o); } if (o.k === 'catcher' && w.rain > 0.1 && (o.n ?? 0) < WATER.rain.holds) { o.n = Math.min(WATER.rain.holds, (o.n ?? 0) + w.rain * WATER.rain.fills); this.changed(o); } if ((o.k === 'snare' || o.k === 'trap') && !o.hold && this.hour > (o.due ?? 0)) { o.hold = o.k === 'snare' ? 'rabbit' : 'fish'; this.changed(o); } if ((o.k === 'wash' || o.k === 'pack' || o.k === 'corpse' || o.k === 'shot' || o.k === 'cache' || o.k === 'trunk') && this.hour > (o.due ?? 1e9)) this.remove(o.id); }
  }
  private sight(p: Player) {
    p = this.land.outside(p);
    const w = this.sky, up = Math.max(0, this.land.at(p.x, p.z) - 6), r = Math.min(SIGHT.max, (SIGHT.base + up * SIGHT.perMetreUp) * lerp(SIGHT.night, 1, daylight(this.hour)) * lerp(1, SIGHT.fog, w.fog) * (w.kind === 'storm' ? SIGHT.storm : 1)), c = SIGHT.cell, ci = Math.floor((p.x + SIZE / 2) / c), cj = Math.floor((p.z + SIZE / 2) / c), a = Math.ceil(r / c), fresh: number[] = [];
    for (let j = Math.max(0, cj - a); j <= Math.min(CELLS - 1, cj + a); j++) for (let i = Math.max(0, ci - a); i <= Math.min(CELLS - 1, ci + a); i++) { const k = j * CELLS + i; if (!this.seen[k] && Math.hypot(i - ci, j - cj) * c < r) { this.seen[k] = 1; fresh.push(k); } } if (fresh.length) this.emit(null, { e: 'seen', cells: fresh });
  }

  // ---- animals ----------------------------------------------------------------------------------
  private spawn(here: Player[]) {
    for (const m of this.mobs.values()) if (!here.some((p) => dist(p, m) < SPAWN.drop)) this.mobs.delete(m.id); const night = 1 - daylight(this.hour);
    for (const l of LAIRS) { const q = this.land.places.find((c) => c.id === l.at); if (!q || this.hour < (this.lairs[l.at] ?? 0) || [...this.mobs.values()].some((m) => m.k === l.mob) || !here.some((p) => (deepAt(p.x, p.z)?.id === l.at || (dist(p, q) < LAIR.near && dist(p, q) > 24 && !DEEPS.some((c) => c.id === l.at))))) continue; const c = DEEPS.find((e) => e.id === l.at); if (c) { const [a, b] = c.rooms.at(-1)!; this.addMob(l.mob, c.x + a, c.z + b); continue; } const x = q.x + Math.sin(q.ry) * LAIR.out, z = q.z + Math.cos(q.ry) * LAIR.out; this.addMob(l.mob, x, z); }
    for (const p of here) { const c = deepAt(p.x, p.z), life = c && DEEP.life[c.id], key = `${c?.id}+`; if (life && this.hour >= (this.lairs[key] ?? 0)) { this.lairs[key] = this.hour + DEEP.rest; const n = life[0] === 'wolf' ? Math.round(life[1] * this.rule.wolves) : life[1]; for (let i = 0; i < n; i++) { const [a, b] = c.rooms[c.rooms.length - 2 - (i % 3)]!; this.addMob(life[0], c.x + a + (i % 2), c.z + b); } } if (c) continue; if ([...this.mobs.values()].filter((m) => dist(m, p) < SPAWN.drop).length >= SPAWN.perPlayer) continue; const a = this.rand() * 6.283, r = lerp(SPAWN.near, SPAWN.far, this.rand()), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (Math.abs(x) > 1000 || Math.abs(z) > 1000 || here.some((q) => Math.hypot(q.x - x, q.z - z) < SPAWN.near)) continue;
      const y = this.land.at(x, z), g = this.land.regionAt(x, z), beach = y > 0.3 && y < 2.2, list = Object.entries(g.mobs).filter(([k]) => (k === 'crab' || k === 'seal' ? beach : k === 'croc' ? y < 1.6 && y > -0.8 : y > 1.5)).map(([k, v]) => [k, v * (k === 'wolf' || k === 'bear' ? this.rule.wolves * (0.5 + night) : 1)] as const); let q = this.rand() * list.reduce((s, l) => s + l[1], 0); if (!list.length) continue;
      for (const [k, v] of list) { q -= v; if (q <= 0) { const pack = k === 'wolf' ? 1 + Math.floor(this.rand() * 2 * this.rule.wolves) : k === 'deer' || k === 'seal' || k === 'goat' ? 1 + Math.floor(this.rand() * 3) : 1; for (let i = 0; i < pack; i++) this.addMob(k, x + i * 2.2, z + (i % 2) * 2.5); break; } } }
  }
  addMob(k: string, x: number, z: number): MobAt {
    const d = MOBS[k]!, tough = d.mind === 'hunter' || d.mind === 'temper' || d.mind === 'ambush', hp = d.hp * (tough ? this.threat * (1 + TOGETHER.mobHp * Math.max(0, this.here().filter((p) => Math.hypot(p.x - x, p.z - z) < 160).length - 1)) : 1);
    const m: MobAt = { id: this.nextId++, k, x, z, ry: this.rand() * 6.28, hp, max: hp, mode: 'idle', tx: x, tz: z, next: 0, mad: '', bite: 0, stun: 0, wind: 0, back: 0, bleed: 0, drip: 0, stuck: [], hunt: 0, spiked: 0, warn: 0, calm: 0, brace: 0, rush: 0, rushed: 0, daze: 0, near: 0, way: 0, slip: false }; this.mobs.set(m.id, m); return m;
  }
  /** The wound-up bite lands, unless its target has rolled or stepped away. */
  private bite(m: MobAt, p: Player, pd: number, rush = false) {
    const d = MOBS[m.k]!; m.wind = 0; m.bite = this.clock + FIGHT.rest; m.mode = 'bite'; if (d.rush) m.back = this.clock + FIGHT.rest + this.rand() * 1.4;
    if (pd > 1.9 + d.size * 0.8 || this.clock < p.rolled + FIGHT.free) { this.emit(p.id, { e: 'dodged', by: m.k }); return; }
    const hard = (rush ? d.rush!.hurt : 1) * d.hurt * this.rule.hurt * this.threat * (0.8 + this.rand() * 0.4) * (1 - guard(p)) * share(p, 'hurt'), part = this.partHit(); this.sore(p, part, hard); this.jot(p, `hurt:${m.k}`); this.emit(null, { e: 'bite', id: p.id, by: m.k, part, ...(rush ? { push: m.way } : {}) }); this.wake(p); if (p.busy?.still) { p.busy = null; this.emit(p.id, { e: 'busy', what: '', secs: 0 }); } for (const s of Object.values(p.wear)) if (s?.d && ITEMS[s.k]!.wear!.guard) s.d = Math.max(0.05, s.d - 0.02);
    if (!p.wounds.bleed && this.rand() < 0.35) { p.wounds.bleed = 0.01; this.emit(p.id, { e: 'hurt', k: 'bleed' }); } else if (!p.wounds.sprain && (part === 'legL' || part === 'legR') && this.rand() < 0.3) { p.wounds.sprain = BODY.sprainHours; this.emit(p.id, { e: 'hurt', k: 'sprain' }); } this.harm(p, hard, m.k);
    if (m.hp < m.max * 0.3 && d.mind === 'hunter' && !d.lord) { const a = Math.atan2(m.x - p.x, m.z - p.z); m.tx = m.x + Math.sin(a) * 60; m.tz = m.z + Math.cos(a) * 60; m.mode = 'run'; m.mad = ''; m.hunt = 0; m.next = this.clock + 9; m.back = 0; m.bite = this.clock + 12; }
  }
  /** A charge: the crouch, then a run that hardly turns. It strikes whoever is still there, and leaves the beast dazed when it finds nobody or a tree. */
  private rushes(m: MobAt, p: Player | null, pd: number, dt: number) {
    const R = MOBS[m.k]!.rush!, now = this.clock; if (m.brace) { if (p) { m.tx = p.x; m.tz = p.z; } m.mode = 'ready'; if (now < m.brace) return; m.brace = 0; m.rush = now + R.secs; m.rushed = m.rush + R.every; m.slip = false; m.way = Math.atan2(m.tx - m.x, m.tz - m.z); this.emit(null, { e: 'charge', id: m.id, by: m.k, x: m.x, z: m.z }); }
    m.mode = 'run'; m.next = now + 1.5; const off = p ? ((Math.atan2(p.x - m.x, p.z - m.z) - m.way + Math.PI * 3) % (Math.PI * 2)) - Math.PI : 0;
    if (p && pd < 1.45 + MOBS[m.k]!.size * 0.8 && Math.abs(off) < 1.1) { if (now >= p.rolled + FIGHT.free) { m.rush = 0; return this.bite(m, p, pd, true); } if (!m.slip) { m.slip = true; this.emit(p.id, { e: 'dodged', by: m.k }); } } else if (p && Math.abs(off) > 1.4) return this.dazed(m); else if (now >= m.rush) { m.rush = 0; return; }
    if (Math.abs(off) < 0.9) m.way += clamp(off, -R.turn * dt, R.turn * dt); m.tx = m.x + Math.sin(m.way) * 12; m.tz = m.z + Math.cos(m.way) * 12;
  }
  /** A charge gone wrong: it stands reeling, open to a hard blow. */
  private dazed(m: MobAt) { m.rush = 0; m.stun = m.daze = this.clock + MOBS[m.k]!.rush!.daze; m.mode = 'hurt'; this.emit(null, { e: 'dazed', x: m.x, z: m.z }); }
  /** Where a bite lands. */
  private partHit(): Part { const l = Object.entries(PARTS_OF_BODY) as [Part, { weight: number }][]; let q = this.rand() * 0.9999 * l.reduce((s, [, v]) => s + v.weight, 0); for (const [k, v] of l) { q -= v.weight; if (q < 0) return k; } return 'body'; }
  /** Leaves a part sore; thick clothes over it take some of that. A fresh wound undoes the bandage. */
  sore(p: Player, k: Part, hard: number) { const over = PARTS_OF_BODY[k].slots.reduce((s, q) => { const w = p.wear[q], it = w && ITEMS[w.k]!.wear!; return s + (it ? HURTS.clothed + it.warm / HURTS.warmest * 0.3 + (it.guard ?? 0) : 0); }, 0); p.hurts[k] = Math.min(1, (p.hurts[k] ?? 0) + Math.max(HURTS.least, hard / HURTS.full * (1 - Math.min(0.7, over)))); p.bound = p.bound.filter((q) => q !== k); }
  /** A fox looks for food left lying in a box, a bundle or a sleeper's bag. */
  private steal(m: MobAt, here: Player[]): boolean {
    const eats = (b?: Bag) => b?.findIndex((s) => s && ITEMS[s.k]!.eat?.food && !ITEMS[s.k]!.eat!.back) ?? -1; let best: { x: number; z: number } | null = null, bag: Bag | null = null, o: Obj | null = null, d = 60; for (const q of this.objs.values()) if ((q.k === 'box' || q.k === 'pack') && eats(q.bag) >= 0) { const e = dist(q, m); if (e < d) { d = e; best = q; bag = q.bag!; o = q; } } for (const q of here) if (!q.down && (q.asleep || q.pose !== 'run') && eats(q.bag) >= 0) { const e = dist(q, m) + (q.asleep ? 0 : 6); if (e < d) { d = e; best = q; bag = q.bag; o = null; } }
    if (!best || !bag) return false; m.tx = best.x; m.tz = best.z; m.mode = 'walk'; if (dist(best, m) < 1.5) { const i = eats(bag), s = bag[i]!, n = Math.min(s.n, 3); m.loot = { ...s, n }; s.n -= n; if (!s.n) bag[i] = null; if (o) this.changed(o); m.next = this.clock + 14; m.mode = 'run'; const a = Math.atan2(m.x, m.z) + Math.PI + (this.rand() - 0.5); m.tx = m.x + Math.sin(a) * 90; m.tz = m.z + Math.cos(a) * 90; this.emit(null, { e: 'stole', k: s.k, x: m.x, z: m.z }); } return true;
  }
  /** A hunter goes to raw meat lying about, a carcass or a dropped lure, and eats it. */
  private feast(m: MobAt, meats: Obj[]): boolean {
    let o: Obj | null = null, d = HUNT.lure; for (const q of meats) { const e = dist(q, m); if (e < d && this.objs.has(q.id) && !this.fireNear(q.x, q.z, 9)) { d = e; o = q; } } if (!o) { m.meal = 0; return false; }
    if (d > 1.6) { m.meal = 0; m.tx = o.x; m.tz = o.z; m.mode = 'walk'; m.next = this.clock + 2; return true; } m.mode = 'idle'; if (!m.meal) { m.meal = this.clock + HUNT.meal; return true; } if (this.clock < m.meal) return true; m.meal = this.clock + HUNT.meal;
    if (o.k === 'pack') { const i = o.bag!.findIndex((s) => s && (s.k === 'meat' || s.k === 'fish')), s = o.bag![i]; if (s) { s.n--; if (!s.n) o.bag![i] = null; } if (!o.bag!.some(Boolean)) this.remove(o.id); else this.changed(o); }
    else { o.n = (o.n ?? 1) - 0.25; if (o.n <= 0.05) { o.n = 1; o.parts = (o.parts ?? ['meat', 'hide', 'rest']).filter((q) => q !== 'meat'); if (!o.parts.length) { this.remove(o.id); return true; } } this.changed(o); } return true;
  }
  private herd(dt: number, here: Player[]) {
    const blow = windTo(this.seed, this.hour), gust = 0.35 + this.sky.wind, meats = [...this.objs.values()].filter((o) => (o.k === 'corpse' && (o.parts?.includes('meat') ?? true)) || (o.k === 'pack' && o.bag?.some((s) => s && (s.k === 'meat' || s.k === 'fish')))); const night = 1 - daylight(this.hour), sea = this.sea, now = this.clock, spikes = [...this.objs.values()].filter((o) => o.k === 'spikes');
    for (const m of [...this.mobs.values()]) {
      const d = MOBS[m.k]!; if (m.bleed > now) { m.hp -= dt * FIGHT.bleedPerSec * (m.bleed > 1e8 ? 0.15 : 1); if (now > m.drip) { m.drip = now + FIGHT.bloodEvery; this.emit(null, { e: 'blood', x: m.x, z: m.z }); } if (m.hp <= 0) { this.die(m, here.reduce<Player | null>((b, q) => (!b || dist(q, m) < dist(b, m) ? q : b), null)); continue; } }
      const within = deepAt(m.x, m.z); let p: Player | null = null, pd = 1e9; for (const q of here) if (!q.down) { const e = dist(q, m); if (e < pd) { pd = e; p = q; } } const hunted = m.hunt > this.hour ? here.find((q) => q.id === m.mad && !q.down) : undefined; if (hunted && dist(hunted, m) < pd + 12) { p = hunted; pd = dist(p, m); }
      const wind = p ? Math.cos(Math.atan2(m.x - p.x, m.z - p.z) - blow) * Math.min(1, gust) : 0, nose = wind > 0 ? lerp(1, HUNT.down, wind) : lerp(1, HUNT.up, -wind), reek = p && d.hurt && d.mind !== 'ambush' ? 1 + scent(p.bag) * HUNT.smell : 1, quiet = p ? share(p, 'notice') * (knows(p, 'soft') ? 1 - KNOW.soft : 1) - Object.values(p.wear).reduce((s, w) => s + (w ? ITEMS[w.k]!.wear!.quiet ?? 0 : 0), 0) : 1, sneak = (p?.pose === 'sneak' ? 0.5 : p?.pose === 'run' ? 1.35 : 1) * quiet, calmed = p && this.dog.friend && dist(this.dog, p) < 12 ? DOG.calms : 1, sees = d.sees * sneak * (d.rush ? Math.max(FIGHT.dares.wind, nose) : nose) * reek * (m.meal ? HUNT.eating : 1) * (d.mind === 'hunter' ? calmed : 1) * (p ? blind(this, m, p) * (within && apart(within, m, p) ? 0.5 : 1) : 1);
      const away = (x: number, z: number, r: number) => { const a = Math.atan2(m.x - x, m.z - z) + (this.rand() - 0.5) * 0.7; m.tx = m.x + Math.sin(a) * r; m.tz = m.z + Math.cos(a) * r; }; let speed = 0; const tough = d.mind === 'hunter' || d.mind === 'temper' || d.mind === 'ambush', fire = tough && !d.lord ? this.fireNear(m.x, m.z, 9) : null, torch = p && pd < 7 && !d.lord && this.held(p)?.s.k === 'torch', near = 1.1 + d.size * 0.8, bold = d.lord ? 1 : (d.mind === 'hunter' ? FIGHT.dares.hunter + night * FIGHT.dares.night : d.mind === 'ambush' ? FIGHT.dares.ambush : FIGHT.dares.temper) * Math.min(1, FIGHT.dares.first + (this.day - 1) * FIGHT.dares.grows);
      if (now < m.stun) { m.mode = 'hurt'; continue; } if (m.mode === 'hurt') m.mode = tough ? 'run' : m.next > now ? 'run' : 'idle';
      if (m.wind) { if (p) { m.tx = p.x; m.tz = p.z; } m.mode = 'ready'; if (now >= m.wind) { if (p) this.bite(m, p, pd); else m.wind = 0; } }
      else if (m.brace || m.rush) this.rushes(m, p, pd, dt);
      else if (fire || (torch && d.mind === 'hunter')) { const f = fire ?? p!; away(f.x, f.z, 24); m.mode = 'run'; m.warn = 0; if (!hunted) m.mad = ''; m.next = now + 2; }
      else if (d.mind === 'thief' && !m.loot && m.next <= now && !(p && pd < 4 && p.pose === 'run') && !(dist(this.dog, m) < guards(this.dog, 9)) && this.steal(m, here)) { /* on its way */ }
      else if (p && (d.mind === 'prey' || d.mind === 'crab' || d.mind === 'thief') && !m.loot && pd < sees) { if (now > m.next - 4 || m.mode !== 'run') { if (m.k === 'seal') { const c = Math.hypot(m.x, m.z); m.tx = m.x + (m.x / c) * 40; m.tz = m.z + (m.z / c) * 40; } else away(p.x, p.z, 45); } if (m.mode !== 'run' || m.from === p.id) flee(this, m, p); m.mode = 'run'; m.next = now + 5; }
      else if (p && now >= m.bite - FIGHT.rest + 0.01 && (hunted || (tough && now >= m.calm && pd < sees * bold) || (m.mad === p.id && pd < 45))) {
        // It shows its teeth first: whoever steps back without running is let go.
        if (tough && !hunted && m.mad !== p.id) { m.mad = p.id; m.warn = now + FIGHT.warn; m.near = pd; this.emit(null, { e: 'growl', id: m.id, by: m.k, to: p.id, x: m.x, z: m.z }); }
        if (now < m.warn) { m.tx = p.x; m.tz = p.z; m.mode = 'ready'; m.next = now + 1.5; if (d.mind === 'temper' && !d.lord && pd > m.near + FIGHT.yields && p.pose !== 'run') { m.mad = ''; m.warn = 0; m.calm = now + FIGHT.calm; m.mode = 'idle'; m.next = now + 3; continue; } } else {
        // Hunters circle between bites and take turns.
        const busy = d.mind === 'hunter' && [...this.mobs.values()].some((q) => q !== m && q.k === m.k && (q.wind > 0 || q.brace > 0 || q.rush > 0) && dist(q, m) < 14); m.mad = p.id;
        if (now < m.back || (busy && pd < FIGHT.circle + 2)) { const a = Math.atan2(m.x - p.x, m.z - p.z) + (m.id % 2 ? 0.7 : -0.7); m.tx = p.x + Math.sin(a) * FIGHT.circle; m.tz = p.z + Math.cos(a) * FIGHT.circle; m.mode = 'stalk'; }
        else if (d.rush && now > m.rushed && pd > near + 1.2 && pd < d.rush.from) { m.brace = now + FIGHT.brace; m.mode = 'ready'; m.tx = p.x; m.tz = p.z; }
        else { m.tx = p.x; m.tz = p.z; if (pd < near + 0.25) { if (now > m.bite) { m.wind = now + FIGHT.ready * (0.8 + d.size * 0.25); m.mode = 'ready'; this.emit(p.id, { e: 'ready', by: m.k, id: m.id }); } else m.mode = 'stalk'; } else m.mode = 'run'; } m.next = now + 1.5; }
      }
      else if (d.hurt && d.mind !== 'ambush' && !d.lord && m.k !== 'goat' && !hunted && this.feast(m, meats)) { /* it has smelled meat */ }
      else if (now > m.next) { if (m.loot) { this.mobs.delete(m.id); continue; } if (!hunted) m.mad = ''; if (m.mode === 'idle' && this.rand() < 0.6) { m.mode = 'walk'; const a = this.rand() * 6.283, r = 5 + this.rand() * 14; m.tx = m.x + Math.sin(a) * r; m.tz = m.z + Math.cos(a) * r; } else m.mode = 'idle'; m.next = now + 3 + this.rand() * 7; }
      if (m.mode === 'walk') speed = d.walk; else if (m.mode === 'run') speed = m.rush ? d.rush!.speed : d.run * (m.hp < m.max * 0.4 ? 0.72 : 1); else if (m.mode === 'stalk') speed = pd < near ? 0 : d.walk * 1.7;
      const by = within && !m.rush ? byDoor(this.land, [], m, { x: m.tx, z: m.tz }) : { x: m.tx, z: m.tz }, to = Math.atan2(by.x - m.x, by.z - m.z) + (this.aside.get(m)?.way ?? 0); if (speed || m.mode === 'bite' || m.mode === 'ready' || m.mode === 'stalk') { const turn = ((to - m.ry + Math.PI * 3) % (Math.PI * 2)) - Math.PI, k = m.mode === 'ready' ? 2.2 : 7; m.ry += clamp(turn, -dt * k, dt * k); } if (!speed) continue; if (Math.hypot(m.tx - m.x, m.tz - m.z) < 0.6) { if (m.mode !== 'stalk') m.mode = 'idle'; continue; }
      const sp = spikes.find((o) => dist(o, m) < FIGHT.spikes.r); if (sp && d.size > 0.42) { if (now > m.spiked) { m.spiked = now + 1.2; m.hp -= FIGHT.spikes.hurt; m.stun = now + 0.5; sp.hp = (sp.hp ?? 1) - 1; this.emit(null, { e: 'struck', id: m.id, x: m.x, z: m.z }); if (sp.hp <= 0) this.remove(sp.id); if (m.hp <= 0) { this.die(m, null); continue; } } speed *= 0.35; }
      const nx = m.x + Math.sin(m.ry) * speed * dt, nz = m.z + Math.cos(m.ry) * speed * dt, dep = this.land.depth(nx, nz, sea), swims = d.mind === 'ambush' || m.k === 'seal'; if ((dep > 0.7 && !swims) || (swims && dep > 5) || (d.mind === 'ambush' && this.land.at(nx, nz) > 3.4) || this.land.slope(nx, nz) > 1.6 || Math.abs(nx) > 1000 || Math.abs(nz) > 1000 || (!within && d.size > 0.6 && this.roofAt(nx, nz))) { if (m.rush) { this.dazed(m); continue; } if (swims && dep > 5) this.mobs.delete(m.id); m.tx = m.x + (this.rand() - 0.5) * 30; m.tz = m.z + (this.rand() - 0.5) * 30; m.mode = m.mode === 'run' ? 'run' : 'idle'; continue; } if (!this.tread(m, m.ry, speed * dt, Math.min(0.5, d.size * 0.3), dt) && m.rush) this.dazed(m);
    }
  }

  // ---- views and saving -------------------------------------------------------------------------
  /** What one player needs ten times a second. */
  view(id: string) {
    const p = this.players.get(id)!, r = (v: number) => Math.round(v * 100) / 100; return { hour: r(this.hour), rate: this.rate, day: this.day,
      me: { look: this.lookOf(p), x: r(p.x), z: r(p.z), body: Object.fromEntries(Object.entries(p.body).map(([k, v]) => [k, r(v)])) as unknown as Body, wet: r(p.wet), wounds: p.wounds, bag: p.bag, wear: p.wear, sel: p.sel, asleep: p.asleep, bed: p.bed, down: r(p.down), over: p.over, open: p.open, feels: r(p.feels), roof: p.roof, fire: p.fire, region: p.region, seen: p.seen.length, busy: p.busy ? p.busy.what : '', breath: r(p.breath / breathMax(p)), buffs: [...Object.keys(p.buffs), ...(watches(this, p) ? ['watch'] : guarded(this, p) ? ['guarded'] : []), ...(huddled(this, p) ? ['huddle'] : [])], ry: r(p.ry), holds: p.holds, load: dragOf(this, p), logs: logsNear(this, p), skill: p.skill, perks: p.perks, deeds: p.deeds, made: p.made, hurts: p.hurts, bound: p.bound, read: p.read, tally: p.tally, luck: r(luck(p, this.diff)) },
      pl: [...this.players.values()].filter((q) => q.on && q.id !== id).map((q) => ({ id: q.id, name: q.name, x: r(q.x), z: r(q.z), ry: r(q.ry), pose: q.pose, aim: !!q.aim, dry: q.bag[q.sel]?.k === 'bow' && !quiver(q.bag, 'bow'), busy: q.busy?.what ?? '', held: q.busy?.k ?? q.bag[q.sel]?.k ?? '', body: q.wear.body?.k ?? '', head: q.wear.head?.k ?? '', back: q.wear.back?.k, feet: q.wear.feet?.k, tint: q.tint, look: this.lookOf(q), down: r(q.down), over: q.over, hp: Math.round(q.body.hp), holds: q.holds, asleep: q.asleep, body4: [q.body.warm, q.body.rest, q.body.water, q.body.food].map(Math.round), feels: Math.round(q.feels), wounds: Object.keys(q.wounds).filter((k) => q.wounds[k as keyof Wounds] > 0), hurts: Object.fromEntries(Object.entries(q.hurts).map(([k, v]) => [k, r(v)])) as Hurts, bound: q.bound, bond: Object.fromEntries(Object.entries(bondOf(this, id, q.id)).map(([k, v]) => [k, Math.floor(v)])) as Bond })),
      loads: [...hauled(this), ...mouthful(this)],
      mobs: [...this.mobs.values()].filter((m) => dist(m, p) < 200).map((m) => [m.id, m.k, r(m.x), r(m.z), r(m.ry), m.mode, r(m.hp / m.max)] as const), tale: this.tale, dog: { x: r(this.dog.x), z: r(this.dog.z), ry: r(this.dog.ry), mode: this.dog.mode, friend: this.dog.friend, full: r(this.dog.full / DOG.full), stay: this.dog.stay, trail: this.dog.trail?.k ?? '' }, trader: this.trader.here ? { x: r(this.trader.x), z: r(this.trader.z), ry: r(this.trader.ry) } : null };
  }
  /** Everything a page needs when it enters. */
  hello(id: string) { const p = this.players.get(id)!; return { id, seed: this.seed, lay: this.land.lay, diff: this.diff, hour: this.hour, tint: p.tint, look: p.look, known: p.seen, born: p.born, objs: [...this.objs.values()], gone: [...this.gone.keys()], seen: pack(this.seen), marks: this.marks, tale: this.tale }; }
  save(): string { return JSON.stringify({ v: 1, cups: true, deep: true, lay: this.land.lay, seed: this.seed, diff: this.diff, hour: this.hour, tide: this.tide, stormed: this.stormed, dog: { ...this.dog, next: 0, trail: undefined, fetch: undefined }, nextEvent: this.nextEvent, lastEvent: this.lastEvent, shoal: this.shoal, lairs: this.lairs, trader: this.trader, bonds: this.bonds, nextId: this.nextId, players: [...this.players.values()].map((p) => ({ ...p, busy: null, on: false, open: null, asleep: false })), objs: [...this.objs.values()], gone: [...this.gone], seen: pack(this.seen), marks: this.marks, tale: this.tale }); }
  static load(text: string, rand?: () => number): World {
    const d = JSON.parse(text) as { v: number; cups?: boolean; deep?: boolean; lay?: number; seed: number; diff: string; hour: number; tide: number; stormed: boolean; dog: DogAt; nextId: number; players: Player[]; objs: Obj[]; gone: [string, number][]; seen: string; marks: Mark[]; nextEvent?: number; lastEvent?: string; shoal?: number; lairs?: Record<string, number>; trader?: Trader; tale?: Tale; bonds?: Record<string, Bond> }; if (d.v !== 1) throw new Error(`unknown save version ${d.v}`);
    const w = new World(d.seed, d.diff, rand, d.lay ?? 1); w.hour = d.hour; w.tide = d.tide; w.stormed = d.stormed; w.dog = d.dog; w.nextId = d.nextId; w.players = new Map(d.players.map((p) => [p.id, { ...p, wear: Object.fromEntries(WEARS.map((k) => [k, p.wear[k] ?? null])) as Player['wear'], bag: [...p.bag, ...Array(Math.max(0, SLOTS - p.bag.length)).fill(null)], perks: p.perks ?? [], made: p.made ?? PLAIN, look: looks(p.look, p.tint), hurts: p.hurts ?? {}, bound: p.bound ?? [], read: p.read ?? [], cocked: 0, tally: p.tally ?? {}, diary: p.diary ?? [], stood: p.stood ?? -99, till: 0, breath: 100, spent: 0, rolled: -9, buffs: p.buffs ?? {}, skill: p.skill ?? {}, deeds: p.deeds ?? {}, been: p.been ?? [], asks: '', nibble: 0, holds: '', ate: -99, cried: -9 }])); for (const p of w.players.values()) ripen(p); w.bonds = d.bonds ?? {}; w.nextEvent = d.nextEvent ?? d.hour + 6; w.lastEvent = d.lastEvent ?? ''; w.shoal = d.shoal ?? 0; w.lairs = d.lairs ?? {}; w.trader = d.trader ?? { ...noTrader(), next: d.hour + 12 }; w.objs = new Map(d.objs.map((o) => [o.id, o])); w.level(); w.gone = new Map(d.gone); w.seen = unpack(d.seen); w.marks = d.marks; w.tale = d.tale ?? newTale(); if (!d.deep) w.deepen(); setOut(w); w.out = []; /* Older camps have a bottle inside every cup of tea and bowl of soup. */ if (!d.cups) for (const { bag } of [...w.players.values(), ...w.objs.values()]) if (bag) { const n = bag.reduce((q, c) => q + (c && RECIPES.some((r) => r.out === c.k && r.in.water && r.out !== 'bread') ? c.n : 0), 0); if (n) add(bag, make('bottle', n, w.hour)); } /* Older camps have the cupboard on the pillow of the bed. */ for (const o of w.objs.values()) if (o.k === 'cache' && o.v === 'cupboard') for (const c of w.objs.values()) if (c.k === 'cot' && dist(o, c) < 1) { const h = w.land.places.find((q) => q.kind === 'cabin' && dist(q, o) < 3); if (h) { const [x, z] = CUPBOARD; o.x = h.x + x * Math.cos(h.ry) + z * Math.sin(h.ry); o.z = h.z - x * Math.sin(h.ry) + z * Math.cos(h.ry); o.ry += Math.PI; } } return w;
  }
}
/** Run lengths of the explored map, as text. */
export function pack(a: Uint8Array): string { const out: string[] = []; let v = 0, n = 0; for (const c of a) { if (c === v) n++; else { out.push(n.toString(36)); v = c; n = 1; } } out.push(n.toString(36)); return out.join(','); }
export function unpack(s: string): Uint8Array { const a = new Uint8Array(CELLS * CELLS); let i = 0, v = 0; for (const t of s.split(',')) { const n = parseInt(t, 36); if (v) a.fill(1, i, i + n); i += n; v ^= 1; } return a; }
/** Walking speed in metres a second for this state of the body. */
export function pace(p: { bag: Bag; body: Body; wounds: Wounds; wear?: Record<string, Stack | null>; deeds?: Record<string, number>; perks?: string[]; made?: Made; hurts?: Hurts; /** share of the pace left by what the hands drag */ load?: number }, run: boolean, depth: number): number { const kg = weight(p.bag), C = carry(p); const full = (p.load ?? 1) < 1; let v = depth > 1.25 ? MOVE.swim * (knows(p, 'swimmer') ? KNOW.swimmer : 1) : run && !full && p.body.rest > 4 && kg < C.max ? MOVE.run : MOVE.walk; if (depth <= 1.25) for (const w of Object.values(p.wear ?? {})) if (w) v *= 1 + (ITEMS[w.k]!.wear?.speed ?? 0); if (depth > 0.35 && depth <= 1.25) v *= MOVE.wade; if (p.wounds.sprain > 0) v *= MOVE.sprain; if (p.body.rest < 8) v *= MOVE.exhausted; if (kg > C.free) v *= clamp(1 - (kg - C.free) / (C.max - C.free) * 0.65, 0.3, 1); return v * (p.load ?? 1) * share(p, 'speed') * strideOf(p); }
