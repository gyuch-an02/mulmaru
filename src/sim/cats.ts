// Stray cats: five that rest in a sunny yard of the village its people have left, and one that somebody meets by chance elsewhere.
// Nobody tames them and nothing hurts them. Rules in design/gdd/stray-cats.md.
import { is, type Bag } from './bag.ts';
import type { Land } from './land.ts';
import { HOME } from './land.ts';
import { lerp } from './rng.ts';
import type { MobAt, Player, World } from './sim.ts';
import { daylight } from './weather.ts';
import { atVillage, inVillage, VILLAGE, type Village } from './village.ts';

export const CATS = {
  /** Who rests in the yard; the kitten stays by the first. */ kinds: ['cat_cheese', 'cat_mackerel', 'cat_calico', 'cat_tuxedo', 'cat_kitten'],
  /** The yard: its middle in the village's metres, and how near one must come for them to be there. */ yard: [9, -23] as [number, number], near: 120,
  /** Metres at which a cat makes off: from somebody who runs, who walks, and who creeps or stands. A kitten is shyer by `young`. */ shy: { run: 9, walk: 2.6, still: 1.1 }, young: 1.3,
  /** It looks at whoever is this near. */ minds: 9,
  /** Metres a second. */ pace: { walk: 0.75, creep: 0.55, run: 6.6, carry: 1.5 },
  /** A fish on the ground: how far it is smelled, how far everybody must keep from it, seconds of sniffing at it and of looking back with it. */ fish: { smells: 16, room: 3.2, sniffs: 1.6, looks: 2.6 },
  /** Hours until one that was driven off, and one that carried a fish away, is back in the yard. */ back: { scared: 3, fed: 12 },
  /** Seconds between two changes of its rest. */ rests: [35, 110] as [number, number],
  /** One met by chance: how far off it sits, and how long it stays, in seconds. */ met: { near: 13, far: 24, stays: 100 },
  /** Out of sight: metres from everybody at which one that goes away is gone, and the most seconds it runs. */ gone: 38, flees: 24,
};
/** What a cat is about. `from`: it belongs to the yard or was met by chance. */
export interface Cat { from: 'yard' | 'met'; /** its seat, by number, or -1 */ at: number; /** clock until it thinks anew */ till: number; /** how it rests when it sits down */ rest: MobAt['mode']; /** clock since when it makes off */ off?: number; /** the fish it has an eye on */ prey?: number; /** it has one in its mouth */ has?: boolean }
export const puss = (k: string) => k.startsWith('cat_');

/** A place to rest: in the village's metres, which way one looks there, and whether rain keeps off it. */
export interface Seat { x: number; z: number; ry: number; dry: boolean; rests: MobAt['mode'][] }
/** What one can climb in the yard, in its own metres: middle, half sizes, turn, and height over the ground. */
interface Perch { x: number; z: number; w: number; d: number; turn: number; up: number }
const house = VILLAGE.homes.find((h) => h.id === 'v_wall')!, porch = (a: number, b: number): [number, number] => { const c = Math.cos(house.turn), s = Math.sin(house.turn); return [house.at[0] + a * c + b * s, house.at[1] - a * s + b * c]; };
/** The things set there for them (`stands` of the village), and the boards before the house. */
export const NETS = { x: 4.9, z: -21.2, ry: 0.5 }, CRATES = { x: 11.1, z: -22.1, ry: -0.35 };
const beside = (o: { x: number; z: number; ry: number }, a: number, b: number): [number, number] => [o.x + a * Math.cos(o.ry) + b * Math.sin(o.ry), o.z - a * Math.sin(o.ry) + b * Math.cos(o.ry)];
const perches: Perch[] = [
  ...[-1, 1].map((s): Perch => { const [x, z] = porch(s * 2.15, HOME.d + 0.5); return { x, z, w: 1.32, d: 0.36, turn: house.turn, up: 0.43 }; }),
  ...([[0, 0, 0.34, 0.25, 0.8], [0.72, 0.06, 0.34, 0.25, 0.4]] as const).map(([a, b, w, d, up]): Perch => { const [x, z] = beside(CRATES, a, b); return { x, z, w, d, turn: CRATES.ry, up }; }),
  { x: NETS.x, z: NETS.z, w: 0.5, d: 0.42, turn: NETS.ry, up: 0.3 },
];
const seat = ([x, z]: readonly [number, number], ry: number, dry: boolean, ...rests: MobAt['mode'][]): Seat => ({ x, z, ry, dry, rests });
/** Every seat of the yard. Under the eaves it stays dry, and there they all go at night and in the rain. */
export const SEATS: Seat[] = [
  seat(beside(CRATES, 0, 0), 0.1, false, 'loaf', 'sit'), seat([NETS.x, NETS.z], 0.9, false, 'curl', 'loaf'), seat([8.3, -21.6], -0.5, false, 'flop', 'loaf', 'wash'), seat(beside(CRATES, 0.72, 0.06), 0.4, false, 'sit', 'wash', 'loaf'), seat([9.1, -21.1], -1.2, false, 'sit', 'wash', 'flop'),
  ...[-2.95, -2.2, -1.4, 1.6, 2.4, 3.1].map((a) => seat(porch(a, HOME.d + 0.5), house.turn + (a % 0.5) * 0.8, true, 'loaf', 'curl', 'sit')),
];
/** How high a cat stands over the ground at a spot of the yard. */
export function perched(v: Village | undefined | null, x: number, z: number): number {
  if (!v) return 0; const p = inVillage(v, x, z); if (Math.abs(p.x - CATS.yard[0]) > 9 || Math.abs(p.z - CATS.yard[1]) > 7) return 0; let up = 0;
  for (const o of perches) { const c = Math.cos(o.turn), s = Math.sin(o.turn), a = p.x - o.x, b = p.z - o.z; if (Math.abs(a * c - b * s) < o.w && Math.abs(a * s + b * c) < o.d) up = Math.max(up, o.up); } return up;
}

const wild = (w: World) => [...w.mobs.values()].filter((m) => m.cat), dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** Whether they keep under the eaves now. */
const huddles = (w: World) => w.sky.rain > 0.05 || daylight(w.hour) < 0.25;
const pick = <A>(w: World, l: readonly A[]) => l[Math.floor(w.rand() * l.length)]!;
/** A free seat for one of the yard; at night and in the rain a dry one. */
function free(w: World, me?: MobAt, away?: Player): number {
  const dry = huddles(w), taken = new Set(wild(w).filter((m) => m !== me).map((m) => m.cat!.at)), v = w.land.village!, l = SEATS.map((s, i) => [s, i] as const).filter(([s, i]) => !taken.has(i) && i !== me?.cat!.at && (!dry || s.dry) && (!away || dist(atVillage(v, s.x, s.z), away) > CATS.shy.walk + 1)); return l.length ? (dry ? pick(w, l) : /* by day the sunny seats go first */ pick(w, l.slice(0, 4)))[1] : -1;
}
const resting = (w: World, s: Seat): MobAt['mode'] => (huddles(w) ? (w.rand() < 0.75 ? 'curl' : 'loaf') : s.rests[w.rand() < 0.6 ? 0 : Math.floor(w.rand() * s.rests.length)]!);

/** Puts the cats of the yard to their seats when somebody comes near the village. Those driven off or fed are missing for a while. */
export function gather(w: World, here: Player[]) {
  const v = w.land.village; if (!v) return; const mid = atVillage(v, ...CATS.yard); if (!here.some((p) => dist(p, mid) < CATS.near)) return; const now = wild(w).filter((m) => m.cat!.from === 'yard');
  for (const k of CATS.kinds) { if (now.some((m) => m.k === k) || w.hour < (w.strays[k] ?? 0) || (now.length && here.some((p) => dist(p, mid) < 22))) continue; const i = free(w); if (i < 0) continue; const s = SEATS[i]!, q = atVillage(v, s.x, s.z), m = w.addMob(k, q.x, q.z); m.ry = v.ry + s.ry; m.cat = { from: 'yard', at: i, till: w.clock + lerp(...CATS.rests, w.rand()), rest: resting(w, s) }; m.mode = m.cat.rest; }
}
/** Somebody comes upon a cat that sits and looks at them. */
export function stray(w: World, at: { x: number; z: number }, p: Player) {
  const m = w.addMob(CATS.kinds[Math.floor(w.rand() * CATS.kinds.length)]!, at.x, at.z); m.ry = Math.atan2(p.x - at.x, p.z - at.z); m.cat = { from: 'met', at: -1, till: w.clock + CATS.met.stays, rest: pick(w, ['sit', 'loaf', 'wash']) }; m.mode = m.cat.rest; return m;
}
/** Whether the straight way from a spot leads through no house and no deep water, and up no wall of rock. */
function open(land: Land, x: number, z: number, a: number, far: number) { for (let d = 2; d <= far; d += 2) { const q = { x: x + Math.sin(a) * d, z: z + Math.cos(a) * d }; if (land.depth(q.x, q.z, 1) > 0.05 || land.slope(q.x, q.z) > 1.2 || land.places.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 4.6)) return false; } return true; }
/** It makes off, away from somebody, by a way that is free. */
function bolt(w: World, m: MobAt, p: { x: number; z: number }) {
  const c = m.cat!, from = Math.atan2(m.x - p.x, m.z - p.z); c.off ??= w.clock; c.prey = undefined; if (c.from === 'yard') w.strays[m.k] = w.hour + (c.has ? CATS.back.fed : CATS.back.scared); let best = from, good = -9;
  for (let i = 0; i < 20; i++) { const a = from + (i / 20) * Math.PI * 2, s = Math.cos(a - from) + (open(w.land, m.x, m.z, a, 16) ? 2 : 0) + w.rand() * 0.15; if (s > good) { good = s; best = a; } } m.tx = m.x + Math.sin(best) * 70; m.tz = m.z + Math.cos(best) * 70;
}
/** The nearest fish on the ground that nobody stands by and no other cat is after. */
function smell(w: World, m: MobAt, here: Player[]) {
  let best = null as { id: number; x: number; z: number } | null, d = CATS.fish.smells; for (const o of w.objs.values()) { if (o.k !== 'pack' || !o.bag?.some((s) => s && is(s, 'fish'))) continue; const e = dist(o, m); if (e < d && !here.some((p) => dist(p, o) < CATS.fish.room) && !wild(w).some((q) => q !== m && q.cat!.prey === o.id)) { d = e; best = o; } } return best;
}
/** True for a bundle with nothing but raw fish in it, which lies on the ground as it is. */
export const landed = (bag?: Bag) => !!bag?.some(Boolean) && bag.every((s) => !s || is(s, 'fish'));
/** One step of a cat: where it goes and what it does. Nothing stands in its way, for it slips through and leaps over. */
export function prowl(w: World, m: MobAt, here: Player[], dt: number) {
  const c = m.cat; if (!c) { w.mobs.delete(m.id); return; } const now = w.clock, v = w.land.village, young = m.k === 'cat_kitten' ? CATS.young : 1, F = CATS.fish; let p: Player | null = null, pd = 1e9; for (const q of here) { const e = dist(q, m); if (e < pd) { pd = e; p = q; } }
  const go = (pace: number) => { const a = Math.atan2(m.tx - m.x, m.tz - m.z), turn = ((a - m.ry + Math.PI * 3) % (Math.PI * 2)) - Math.PI; m.ry += Math.max(-dt * 9, Math.min(dt * 9, turn)); const left = Math.hypot(m.tx - m.x, m.tz - m.z), s = Math.min(left, pace * dt); m.x += Math.sin(a) * s; m.z += Math.cos(a) * s; return left - s < 0.05; };
  const face = (x: number, z: number, k: number) => { const turn = ((Math.atan2(x - m.x, z - m.z) - m.ry + Math.PI * 3) % (Math.PI * 2)) - Math.PI; m.ry += turn * Math.min(1, dt * k); }, quick = p && ['run', 'gallop'].includes(p.pose), fear = p ? (quick ? CATS.shy.run : ['walk', 'trot'].includes(p.pose) ? CATS.shy.walk : CATS.shy.still) * young : 0;
  if (c.off !== undefined) { // On its way out of sight: at a run when somebody is behind it, else with the fish at a walk.
    const hurries = pd < 9 || !c.has; if (c.has && pd < fear && m.mode !== 'dash') bolt(w, m, p!); if (c.has && now < c.till && !(pd < fear)) { m.mode = 'look'; if (p) face(p.x, p.z, 5); return; } m.mode = c.has ? (hurries && m.mode !== 'look' ? 'dash' : 'carry') : 'run'; if (c.has && m.mode === 'carry' && pd < 5) m.mode = 'dash';
    const end = go(m.mode === 'carry' ? CATS.pace.carry : CATS.pace.run); if (end || pd > CATS.gone || now - c.off > CATS.flees * (c.has ? 2.5 : 1) || w.land.depth(m.x, m.z, w.sea) > 0.3) w.mobs.delete(m.id); return;
  }
  if (p && pd < fear) { bolt(w, m, p); m.mode = 'run'; return; }
  // A fish it has an eye on, as long as nobody comes too near to it.
  let o = c.prey === undefined ? null : w.objs.get(c.prey) ?? null; if (o && (!o.bag?.some((s) => s && is(s, 'fish')) || here.some((q) => dist(q, o!) < F.room - 0.6))) o = null; if (!o) { const was = c.prey; c.prey = undefined; const f = m.k === 'cat_kitten' ? null : smell(w, m, here); if (f) { c.prey = f.id; o = w.objs.get(f.id)!; } else if (was !== undefined) c.till = now; }
  if (o) {
    const a = Math.atan2(m.x - o.x, m.z - o.z); m.tx = o.x + Math.sin(a) * 0.24; m.tz = o.z + Math.cos(a) * 0.24; c.at = -1; if (m.mode !== 'eat') { m.mode = 'stalk'; if (!go(CATS.pace.creep * (dist(o, m) > 4 ? 1.8 : 1))) return; m.mode = 'eat'; c.till = now + F.sniffs; } if (now < c.till) return;
    const i = o.bag!.findIndex((s) => s && is(s, 'fish')), s = o.bag![i]!; s.n--; if (!s.n) o.bag![i] = null; if (!o.bag!.some(Boolean)) w.remove(o.id); else w.changed(o); c.has = true; bolt(w, m, p ?? o); c.till = now + F.looks; m.mode = 'look'; return;
  }
  if (c.from === 'met') { if (now > c.till && pd > 5) { bolt(w, m, p ?? { x: m.x - 1, z: m.z }); return; } m.mode = c.rest; if (p && pd < CATS.met.far && c.rest === 'sit') face(p.x, p.z, 2); return; }
  if (!v) return; const s = SEATS[c.at]; if (!s || now > c.till || (huddles(w) && !s.dry)) { c.till = now + lerp(...CATS.rests, w.rand()); /* as often as not it only turns over where it lies */ if (s && !(huddles(w) && !s.dry) && w.rand() < 0.65) c.rest = resting(w, s); else { const i = free(w, m); if (i >= 0) { c.at = i; c.rest = resting(w, SEATS[i]!); } } return; }
  const q = atVillage(v, s.x, s.z); m.tx = q.x; m.tz = q.z; if (dist(q, m) > 0.06) { m.mode = 'walk'; go(CATS.pace.walk); return; }
  const wakes = p && pd < CATS.minds && !p.down; m.mode = wakes && (c.rest === 'wash' || (c.rest === 'flop' && pd < 5)) ? 'sit' : wakes && c.rest === 'curl' && pd < 5 ? 'loaf' : c.rest; if (wakes && m.mode === 'sit') face(p!.x, p!.z, 2.5); else face(m.x + Math.sin(v.ry + s.ry), m.z + Math.cos(v.ry + s.ry), 2);
}
