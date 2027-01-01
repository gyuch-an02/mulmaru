// Plots: sow, water, wait, gather. Rules in design/gdd/farming-and-trade.md.
import { guards } from './dog.ts';
import { count, make, pour, take, water } from './bag.ts';
import { CROPS, early, FARM, KNOW, soil } from './data.ts';
import { scares } from './water.ts';
import type { Command, Obj, Player, World } from './sim.ts';
import { deed, knows, level, practise, quick } from './skills.ts';
import { airTemp, type Weather } from './weather.ts';

/** One player's hands on a plot. */
export function tend(w: World, p: Player, o: Obj, how: string, m: Command) {
  const c = o.v ? CROPS[o.v] : undefined, S = soil(o), flooded = o.k === 'paddy';
  if (how === 'sow' && !o.v) { const k = Object.hasOwn(CROPS, String(m.k)) ? String(m.k) : Object.keys(CROPS).find((q) => !!CROPS[q]!.paddy === flooded && count(p.bag, CROPS[q]!.seed)); if (k && !!CROPS[k]!.paddy !== flooded) return w.no(p, flooded ? 'paddy' : 'dryland'); if (!k || !count(p.bag, CROPS[k]!.seed)) return w.no(p, 'seed'); return w.start(p, 'sow', 2.4 * quick(p, 'farm'), () => { if (o.v || !take(p.bag, CROPS[k]!.seed, 1)) return; if (w.fumble(p, 'farm')) return practise(w, p, 'farm'); o.v = k; o.n = 0; practise(w, p, 'farm', 2); w.changed(o); w.did(p, 'sow', CROPS[k]!.seed); }); }
  if (how === 'water') { const k = ['water_d', 'water'].find((q) => water(p.bag, q)); if (!k) return w.no(p, 'item', 'water_d'); if ((o.wet ?? 0) > S.again) return w.no(p, 'full'); return w.start(p, 'pour', 1.4, () => { if (!water(p.bag, k)) return; const empty = pour(p.bag, k, 1); o.wet = Math.min(S.holds, (o.wet ?? 0) + S.perWater); practise(w, p, 'farm'); w.give(p, [make('bottle', empty, w.hour)]); w.changed(o); w.did(p, 'water', k); }); }
  if (how === 'feed' && !o.rich) { if (!count(p.bag, 'compost')) return w.no(p, 'item', 'compost'); return w.start(p, 'sow', 1.6, () => { if (o.rich || !take(p.bag, 'compost', 1)) return; o.rich = true; w.changed(o); w.did(p, 'rich', 'compost'); }); }
  if (how === 'reap' && c) { const young = m.young ? early(c, o.n ?? 0) : undefined; if ((o.n ?? 0) < 1 && !young) return w.no(p, 'unripe'); return w.start(p, 'pick', 2.6 * quick(p, 'farm'), () => { if (!o.v || ((o.n ?? 0) < 1 && !young)) return; const k = (o.rich ? FARM.compost : 1) * (1 + 0.08 * level(p, 'farm')) * (knows(p, 'green') ? KNOW.green : 1), got = w.yields((young ?? c).gives).map((s) => ({ ...s, n: young && s.k === c.seed ? s.n : Math.max(1, Math.round(s.n * k)) })); if (c.again) o.n = 1 - c.again / c.hours; else { o.v = undefined; o.n = 0; } o.rich = false; practise(w, p, 'farm', young ? 3 : 6); deed(w, p, 'crop'); w.changed(o); w.give(p, got); }); }
}
/** What `h` hours do to a plot. */
export function grow(w: World, o: Obj, h: number, sky: Weather) {
  const left = Math.ceil(o.wet ?? 0); o.wet = Math.min(soil(o).holds, (o.wet ?? 0) + sky.rain * soil(o).rain * h); const c = o.v ? CROPS[o.v] : undefined; if (!c) return; const was = o.n ?? 0; if (was >= 1) return;
  if (o.wet > 0 && airTemp(w.land, sky, o.x, o.z, w.hour) >= c.coldest) o.n = Math.min(1, was + h / c.hours); o.wet = Math.max(0, o.wet - h);
  const near = (x: number, z: number, r: number) => Math.hypot(o.x - x, o.z - z) < r, safe = [...w.objs.values()].some((q) => q.k === 'scarecrow' && near(q.x, q.z, scares(q))) || near(w.dog.x, w.dog.z, guards(w.dog, FARM.scare)) || w.here().some((p) => near(p.x, p.z, 10));
  if (!safe && was > 0.15 && w.rand() < FARM.nibble * h * 4) { o.n = Math.max(0.05, was - 0.3); w.emit(o.by ?? null, { e: 'nibbled' }); }
  if (Math.floor((o.n ?? 0) * 4) !== Math.floor(was * 4) || /* the hours left are read beside the plot */ Math.ceil(o.wet) !== left || (o.wet > 0) !== (o.dry !== true)) { o.dry = o.wet <= 0; w.changed(o); }
}
