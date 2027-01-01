// What the sea hides and lays bare: a cave in the cliff of the isle of the nests that every high tide shuts, and the
// wide bottom about the reef that only a great tide shows. Rules in design/gdd/tideland.md.
import { make } from './bag.ts';
import type { Isle } from './data.ts';
import type { Land, Place } from './land.ts';
import { hash, lerp, rng, step } from './rng.ts';
import type { Ground } from './shapes.ts';
import type { World } from './sim.ts';
import type { Ruin } from './village.ts';
import { into, outOf, type Solid, type Spot } from './turn.ts';
import { seaAt } from './weather.ts';

/** The cave, in metres of its own: x across, z towards its mouth. `w` and `d` are half its inside, `door` half its mouth; its floor lies `floor` high and climbs between `steps` to a shelf at `shelf`, over every tide.
 * The sea shuts the mouth over `shut`. The rock about it is `thick` and the cliff behind it `cliff` high. `fills`: the level of the falling sea at which it has been filled anew. */
export const GROTTO = { lay: 4, w: 5.6, d: 8, door: 1.7, floor: -0.55, shelf: 2.05, steps: [-1.6, -5.4] as const, shut: 0.55, thick: 3.4, cliff: 4.4, rim: 17, apron: 9, fills: 0.2, warns: -0.15,
  /** rock pools with fish left in them, mussels on the walls, and what the sea washed in: x, z */ pools: [[-3, 1.6], [3.1, 4.3], [2.9, -0.6]] as const, mussels: [[-5, 4.6], [5, 1.6], [-5, -0.9], [-4.9, 6.9]] as const, drift: [[-2.6, 5.4], [3.4, 6.6]] as const, /** share of tides that bring a chest */ chest: 0.35, bunch: [3, 5] as const };
/** The bottom about the reef: how high it lies, how uneven it is, from and to where it reaches in shares of the isle's radius, and what a great tide shows there. The frames of an old ship stick out of it at `ship` metres from the middle. */
export const SHOALS = { lay: 4, high: -1.5, rough: 0.34, full: 1.9, ends: 2.5, ship: 1.55, pools: 5, kelp: 12, sunk: 3, rocks: 34, weed: [3, 6] as const, lowest: -2.2, highest: -0.9 };

/** The cave of this island, if it has one. */
export const grottoOf = (land: { places: Place[] }): Place | undefined => land.places.find((p) => p.kind === 'grotto');
/** Whether a spot lies inside the cave, or `more` metres about it. */
export function inGrotto(land: { places: Place[] }, x: number, z: number, more = 0): boolean { const o = grottoOf(land); if (!o || Math.abs(o.x - x) + Math.abs(o.z - z) > 40) return false; const q = into(o, { x, z }); return Math.abs(q.x) < GROTTO.w + more && Math.abs(q.z) < GROTTO.d + more; }
/** What shuts the mouth of the cave while the sea stands over it. */
export function shut(land: { places: Place[] }, sea: number): Solid[] { const o = sea > GROTTO.shut && grottoOf(land); if (!o) return []; const a = outOf(o, -GROTTO.door, GROTTO.d + 1.4), b = outOf(o, GROTTO.door, GROTTO.d + 1.4); return [[a.x, a.z, b.x, b.z, 1.1]]; }
/** Hours until the sea next goes under (`down`) or over the top of the mouth. */
export function turnsIn(hour: number, down: boolean): number { let t = 0; while (t < 30 && (seaAt(hour + t) > GROTTO.shut) === down) t += 0.05; return t; }

/** Cuts the cave into the side of the isle that looks out to the east, and raises the cliff it lies in. */
export function cutGrotto(g: Ground, o: Isle): void {
  const G = GROTTO, out = (a: number) => { let r = o.r * 1.7; while (r > 12 && g.at(o.x + Math.cos(a) * r, o.z + Math.sin(a) * r) < 0.4) r -= 1; return r; }; let a = 0, r = 0; for (let k = -3; k <= 3; k++) { const q = out(k * 0.2); if (q > r + 1) { r = q; a = k * 0.2; } }
  const at = { x: o.x + Math.cos(a) * (r - G.d), z: o.z + Math.sin(a) * (r - G.d), ry: Math.PI / 2 - a };
  g.each(at.x, at.z, G.d + G.rim + G.apron + 14, (k, _, x, z) => {
    const { x: u, z: v } = into(at, { x, z }), dx = Math.max(0, Math.abs(u) - G.w - G.thick), back = Math.max(0, -v - G.d - G.thick), e = Math.hypot(dx, back), ahead = v - G.d; let h = g.h[k]!;
    if (ahead < 1) /* the cliff, highest beside the cave and lower towards its front */ h = Math.max(h, lerp(G.cliff, h, step(3, G.rim, e)) * step(5, -4, ahead));
    const floor = lerp(G.floor, G.shelf, step(G.steps[0], G.steps[1], v)), edge = ahead > 0 ? Math.hypot(Math.max(0, Math.abs(u) - G.w), Math.max(0, ahead - G.apron)) / 1.6 : e; h = lerp(floor, h, step(0.4, ahead > 0 ? 6 : 4.5, edge)); g.h[k] = h;
  });
  g.places.push({ id: 'tidecave', kind: 'grotto', name: '밀물굴', x: at.x, z: at.z, y: G.floor, ry: at.ry });
}
/** Lays a wide shoal about the reef, deep enough that no common tide shows it. */
export function layShoals(g: Ground, o: Isle): void { const S = SHOALS; if (g.lay < S.lay) return; g.each(o.x, o.z, o.r * S.ends, (k, d, x, z) => { const h = g.h[k]!; if (h < S.high) g.h[k] = Math.max(h, lerp(Math.min(S.high + S.rough * g.noise(x * 0.045 + 40, z * 0.045, 3), -1.05), h, step(o.r * S.full, o.r * S.ends, d))); }); }
/** Where the frames of the old ship stand: on the bare bottom away from the way of sand. */
export function shipOf(land: Land): { x: number; z: number; ry: number } | null { const o = land.lay >= SHOALS.lay && land.isles.find((q) => q.id === 'reef'); if (!o) return null; for (const a of [0.35, 0.8, 0, 1.2, 2.6, 3]) { const x = o.x + Math.cos(a) * o.r * SHOALS.ship, z = o.z + Math.sin(a) * o.r * SHOALS.ship, y = land.at(x, z); if (y < SHOALS.highest && y > SHOALS.lowest) return { x, z, ry: 0.5 - a }; } return null; }
export function shoalRuins(land: Land): Ruin[] {
  const s = shipOf(land), o = land.isles.find((q) => q.id === 'reef'); if (!s || !o) return []; const r = rng(hash(land.seed, 973)), out: Ruin[] = [{ k: 'old_ribs', ...s, s: 1 }];
  /* rocks over the whole bottom, clear of the ship */ for (let i = 0; i < 200 && out.length <= SHOALS.rocks; i++) { const a = r() * 6.283, d = o.r * lerp(0.95, SHOALS.full, Math.sqrt(r())), x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d, y = land.at(x, z); if (y < SHOALS.highest && y > SHOALS.lowest && Math.hypot(x - s.x, z - s.z) > 10) out.push({ k: 'shoal', x, z, ry: r() * 6.283, s: 0.7 + r() * 0.6 }); } return out;
}
/** Nothing takes root in the cave. */
export const grottoBare = (land: Land, x: number, z: number, solid: number) => inGrotto(land, x, z, solid ? 7 : 0.8);

const lies = (w: World, v: string, at: Spot, items: [string, number][], r: () => number) => w.put({ k: 'wash', v, ...at, ry: r() * 6.28, on: true, n: 1, bag: items.map(([k, n]) => make(k, n, w.hour)) });
/** Every quarter of an hour: the falling sea leaves things in the cave, and the rising sea takes them again. */
export function tideCave(w: World, h: number): void {
  const o = grottoOf(w.land); if (!o) return; const sea = w.sea, was = seaAt(w.hour - h), G = GROTTO;
  if (sea > was && sea >= G.shut) for (const q of [...w.objs.values()]) if (q.k === 'wash' && q.n && inGrotto(w.land, q.x, q.z)) w.remove(q.id);
  if (!(was > G.fills && sea <= G.fills)) return; const r = rng(hash(w.seed, Math.round(w.hour), 971)), at = ([u, v]: readonly [number, number]) => outOf(o, u, v);
  for (const q of G.pools) lies(w, 'rockpool', at(q), [['fish', 1]], r); for (const q of G.mussels) lies(w, 'mussels', at(q), [['mussel', G.bunch[0] + Math.floor(r() * (G.bunch[1] - G.bunch[0] + 1))]], r);
  lies(w, 'net', at(G.drift[0]), w.roll('net', r).map((s) => [s.k, s.n]), r); if (r() < G.chest) lies(w, 'crate', at(G.drift[1]), w.roll('crate', r).map((s) => [s.k, s.n]), r);
}
/** What a great tide shows about the reef; gone again when the sea comes back, `hours` later. */
export function bareShoals(w: World, hours: number): void {
  const S = SHOALS, o = w.land.lay >= S.lay && w.land.isles.find((q) => q.id === 'reef'); if (!o) return; const r = rng(hash(w.seed, Math.round(w.hour), 972)), due = w.hour + hours, ship = shipOf(w.land), taken: Spot[] = ship ? [ship] : [];
  const spot = (from: number, to: number, c: Spot = o): Spot | null => { for (let i = 0; i < 60; i++) { const a = r() * 6.283, d = lerp(from, to, Math.sqrt(r())), q = { x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d }, y = w.land.at(q.x, q.z); if (y < S.highest && y > S.lowest && taken.every((p) => Math.hypot(p.x - q.x, p.z - q.z) > 4)) { taken.push(q); return q; } } return null; };
  const lay = (n: number, v: string, items: () => [string, number][]) => { for (let i = 0; i < n; i++) { const q = spot(o.r * 0.9, o.r * S.full); if (q) w.put({ k: 'wash', v, ...q, ry: r() * 6.28, on: true, bag: items().map(([k, m]) => make(k, m, w.hour)), due }); } };
  lay(S.pools, 'rockpool', () => [[r() < 0.5 ? 'fish' : 'crab', 1], ['mussel', 2]]); lay(S.kelp, 'kelp', () => [['seaweed', S.weed[0] + Math.floor(r() * (S.weed[1] - S.weed[0] + 1))]]);
  for (let i = 0; i < S.sunk; i++) { const q = ship && spot(4.5, 13, ship); if (q) w.put({ k: 'mound', v: 'sunk', ...q, ry: r() * 6.28, bag: w.roll('sunk', r), due }); }
}
