// What was set up is taken to another spot or turned where it stands, whole and with what lies in it. Rules in design/gdd/items-and-crafting.md.
import { BEDS, REACH, SHIFT } from './data.ts';
import type { Command, Obj, Player, World } from './sim.ts';
import { loosen } from './water.ts';

type Spot = { x: number; z: number };
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
/** Whether hands can take this to another spot at all. */
export const shifts = (o: Obj): boolean => SHIFT.kinds.includes(o.k);
/** Whether anything lies or hangs in it. */
export const laden = (o: Obj): boolean => !!o.hold || !!o.bag?.some(Boolean);
/** What about the thing itself keeps it where it is, or null. */
export const stuck = (o: Obj): string | null => (o.lit ? 'burning' : o.pans?.length ? 'inside' : o.v === 'buried' ? 'buried' : null);
/** Why the thing `o` cannot be taken from where it is to `to` by someone at `by`: too far for what is laden, or out of their reach. */
export const astray = (o: Obj, to: Spot, by: Spot): string | null => (laden(o) && far(o, to) > SHIFT.laden ? 'tether' : far(o, by) > SHIFT.reach || far(to, by) > SHIFT.reach ? 'yonder' : null);
/** Why others keep this person from moving or taking down the thing: it is a friend's box, or somebody uses it. */
export function claimed(w: World, p: Player, o: Obj): string | null {
  const all = [...w.players.values()].filter((q) => q !== p && q.on);
  return o.k === 'box' && all.some((q) => q.id === o.by) ? 'theirs' : all.some((q) => q.open === o.id && far(q, o) < REACH + 1.5) ? 'opened' : all.some((q) => q.asleep && q.bed === o.id) ? 'slept' : null;
}
/** Takes a thing to the spot and the angle that the message asks for. Nothing is paid, and ropes tied to it come back. */
export function shift(w: World, p: Player, m: Command): void {
  const o = w.objs.get(Number(m.id)), to = { x: Number(m.x), z: Number(m.z) }, ry = Number(m.ry); if (!o || !shifts(o) || ![to.x, to.z, ry].every(Number.isFinite)) return;
  const at = { x: o.x, z: o.z, ry: o.ry }, why = () => stuck(o) ?? claimed(w, p, o) ?? astray(o, to, p) ?? w.barred(o.k, to.x, to.z, o.id), no = why(); if (no) return w.no(p, no);
  w.start(p, 'pick', laden(o) ? SHIFT.secs.laden : SHIFT.secs.bare, () => {
    if (w.objs.get(o.id) !== o) return; /* a friend may have moved it, lit it or opened it meanwhile */ if (o.x !== at.x || o.z !== at.z || o.ry !== at.ry) return w.no(p, 'place'); const no = why(); if (no) return w.no(p, no);
    const back = far(at, to) > 0.01 ? loosen(w, o) : []; o.tie = back.length ? undefined : o.tie; Object.assign(o, to, { ry }); w.changed(o); if (back.length) w.give(p, back);
    /* whoever wakes or comes round beside this bed does so at its new place */ if (BEDS[o.k]) for (const q of w.players.values()) if (q.bed === o.id || far(q.home, at) < 2) q.home = { x: q.home.x + to.x - at.x, z: q.home.z + to.z - at.z };
  });
}
