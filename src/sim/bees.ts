// A hive of native bees: it fills by itself and is emptied once a year, in autumn. Rules in design/gdd/items-and-crafting.md.
import { count, make, take } from './bag.ts';
import type { Obj, Player, World } from './sim.ts';
import { practise, quick } from './skills.ts';
import { seasonAt, type Weather } from './weather.ts';

/** Hours until bees have moved into a new hive, hours after a harvest before the next may ripen (longer than what is left of one autumn, shorter than a year), jars it gives under a sound roof and under a torn one, how much of the roof an hour of storm takes, how sound it is when it counts as torn, and the straw that mends it. */
export const BEES = { settle: 120, rest: 600, gives: 4, poor: 2, storm: 1 / 120, torn: 0.35, straw: 8, secs: { take: 5, mend: 4 } };
/** Whether the wind has torn the straw off. */
export const torn = (o: Pick<Obj, 'hp'>) => (o.hp ?? 1) <= BEES.torn;
/** What `h` hours do to a hive: storms pick at its roof, and in autumn the comb is full. The bees never die, whatever the weather. */
export function hum(w: World, o: Obj, h: number, sky: Pick<Weather, 'kind'>) {
  if (sky.kind === 'storm') { const was = torn(o); o.hp = Math.max(0, (o.hp ?? 1) - BEES.storm * h); if (torn(o) !== was) w.changed(o); }
  if (!o.hold && w.hour >= (o.due ?? 0) && seasonAt(w.hour).k === 'autumn') { o.hold = 'honey'; w.changed(o); }
}
/** One player's hands on a hive. */
export function keepBees(w: World, p: Player, o: Obj, how: string) {
  const here = () => w.objs.has(o.id);
  if (how === 'take') { if (!o.hold) return w.no(p, 'nohoney'); return w.start(p, 'pick', BEES.secs.take * quick(p, 'forage'), () => { if (!here() || !o.hold) return; o.hold = undefined; o.due = w.hour + BEES.rest; practise(w, p, 'forage', 4); w.changed(o); w.give(p, [make('honey', torn(o) ? BEES.poor : BEES.gives, w.hour)]); }, true, `o${o.id}`); }
  if (how === 'mend') { if (!torn(o)) return w.no(p, 'sound'); if (count(p.bag, 'fibre') < BEES.straw) return w.no(p, 'item', 'fibre'); return w.start(p, 'build', BEES.secs.mend, () => { if (!here() || !torn(o) || count(p.bag, 'fibre') < BEES.straw) return; take(p.bag, 'fibre', BEES.straw); o.hp = 1; w.changed(o); }, true, `o${o.id}`); }
}
