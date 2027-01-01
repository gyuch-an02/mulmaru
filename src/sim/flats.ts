// The flat the sea lays bare twice a day: razor clams driven up with salt, octopuses dug out of their holes, and crabs. Rules in design/gdd/tidal-flats.md.
import { count, make, take } from './bag.ts';
import { FISH, FLATS, ITEMS, TIDE } from './data.ts';
import { noted } from './dex.ts';
import { SIZE, type Land } from './land.ts';
import { lerp } from './rng.ts';
import type { Obj, Player, World } from './sim.ts';
import { luck, practise } from './skills.ts';
import { seaAt } from './weather.ts';
import { VILLAGE } from './village.ts';

const F = FLATS;
/** The spot straight out from a point of the shore where the bottom is `low` high, unless it lies too far out or is steeper than `steep`. */
export function bottom(land: Land, s: { x: number; z: number; /** minus the way out to sea */ ry: number }, low: number, steep: number): { x: number; z: number } | null {
  const a = Math.PI / 2 + s.ry; let r = 0; while (r < 110 && land.at(s.x + Math.sin(a) * r, s.z + Math.cos(a) * r) > low) r += 1.5; /* a stride too far on a steep edge is taken back bit by bit */ for (let i = 0; i < 6 && r > 0.25 && land.at(s.x + Math.sin(a) * r, s.z + Math.cos(a) * r) < low - 0.03; i++) r -= 0.25;
  const x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r; return r >= 110 || Math.abs(x) > SIZE / 2 - 24 || Math.abs(z) > SIZE / 2 - 24 || land.slope(x, z) > steep ? null : { x, z };
}
/** Every quarter of an hour: what the sea covers again is gone, and where it has just drawn back holes open in the mud and crabs come out. */
export function ebb(w: World, h: number) {
  const sea = w.sea, was = seaAt(w.hour - h); for (const o of [...w.objs.values()]) if (o.k === 'hole' && w.land.at(o.x, o.z) < sea - 0.12 && sea > was) w.remove(o.id);
  if (sea > was) for (const m of w.mobs.values()) if (m.k === 'crab' && w.land.depth(m.x, m.z, sea) > 1) w.mobs.delete(m.id);
  const f = F.falls.findLast((q) => was > q[0] && sea <= q[0]), here = w.here(), l = f && w.land.shore.filter((s) => here.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < F.near)); if (!f || !l?.length) return;
  /* the wide flat of the village isle holds more than a beach */ const v = w.land.village, many = f[3] + (v && here.some((p) => Math.hypot(p.x - v.isle.x, p.z - v.isle.z) < v.isle.r + VILLAGE.near) ? VILLAGE.more : 0);
  const at: { x: number; z: number }[] = []; for (let i = 0; i < many * 4 && at.length < many; i++) {
    const c = bottom(w.land, l[Math.floor(w.rand() * l.length)]!, lerp(f[1], f[2], w.rand()), F.steep); if (!c || at.some((q) => Math.hypot(q.x - c.x, q.z - c.z) < F.apart)) continue; at.push(c);
    const one = w.rand() < F.octo, n = one ? 1 : F.beds[0] + Math.floor(w.rand() * (F.beds[1] - F.beds[0] + 1)); for (let j = 0; j < n; j++) { const a = j * 2.4 + w.rand(), d = one ? 0 : F.r * Math.sqrt((j + 0.3) / n); const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, y = w.land.at(x, z); /* only within the band this fall lays bare: deeper ones stay under water, higher ones outlast the flood */ if (y >= f[1] - F.off && y <= f[2] + F.off) w.put({ k: 'hole', v: one ? 'octo' : 'clam', x, z, ry: w.rand() * 6.28 }); }
    if (!here.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < F.shy)) for (let j = 0; j < F.crabs; j++) w.addMob('crab', c.x + 2, c.z + j);
  }
}
/** Clams that have tasted salt come up, stand there for a moment and are gone for good. */
export function rise(w: World) { for (const [id, t] of w.salted) { const o = w.objs.get(id); if (!o) w.salted.delete(id); else if (w.clock > t[1]) { w.salted.delete(id); w.remove(id); } else if (!o.on && w.clock > t[0]) { o.on = true; w.changed(o); } } }
/** What somebody does at a hole: strewing salt, pulling out what came up, or digging. */
export function harvest(w: World, p: Player, o: Obj, how: string) {
  const k = o.v === 'octo' ? 'octopus' : 'razor', still = () => w.objs.get(o.id) === o, got = () => { const [a, b] = FISH[k]!.cm; w.remove(o.id); w.give(p, [make(k, 1, w.hour)]); noted(w, p, k, Math.round(a + (b - a) * w.rand() ** 1.8)); practise(w, p, 'forage', k === 'octopus' ? 4 : 1); };
  if (how === 'pull' && o.on) return w.start(p, 'pick', F.grab, () => { if (still() && o.on) got(); }, true, `o${o.id}`);
  if (how === 'salt' && o.v === 'clam' && !o.n) { if (!count(p.bag, 'salt')) return w.no(p, 'item', 'salt'); return w.start(p, 'sow', F.salt.secs, () => { if (!still() || !take(p.bag, 'salt', 1)) return; for (const q of w.objs.values()) if (q.k === 'hole' && q.v === 'clam' && !q.n && Math.hypot(q.x - o.x, q.z - o.z) < F.salt.r) { const up = w.clock + lerp(...F.salt.rises, w.rand()); q.n = 1; w.salted.set(q.id, [up, up + lerp(...F.salt.stays, w.rand())]); w.changed(q); } }); }
  if (how === 'dig' && !o.n) { const t = w.tool(p, 'dig'), [secs, chance] = F.dig[o.v!]![t ? 'tool' : 'hand']; return w.start(p, 'dig', secs / (t ? ITEMS[t.k]!.tool!.cut ?? 1 : 1), () => { if (!still()) return; if (t) w.wearDown(p, t); if (w.rand() < chance + luck(p, w.diff)) return got(); w.remove(o.id); practise(w, p, 'forage', 1); w.no(p, `hid_${o.v}`); }, true, `o${o.id}`, t?.k); }
}
/** How often crabs come at a spot, against an ordinary beach: more of them where the sea has just drawn back. 0 where none can walk. */
export const crabs = (y: number, sea: number) => (y > 0.3 && y < 2.2 ? 1 : y > sea + 0.1 && y <= 0.3 && y > -TIDE.great.low ? F.often : 0);
