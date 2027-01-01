// Jars of fired clay: food keeps in them, and what was salted ripens. Rules in design/gdd/items-and-crafting.md.
import { add, fits, make } from './bag.ts';
import { BUILDS, FERMENT, ITEMS, JAR, SOAKS } from './data.ts';
import { clamp } from './rng.ts';
import { deed } from './skills.ts';
import { into, outOf } from './walk.ts';
import type { Weather } from './weather.ts';
import type { Obj, Player, World } from './sim.ts';

/** How fast things ripen in a jar at this temperature of the air: the ground keeps a buried one cool and even. */
export const pace = (buried: boolean, air: number) => (buried ? JAR.deep : clamp(JAR.base + air * JAR.each, JAR.least, JAR.most));
/** The terrace of stone under a jar, or nothing. */
export function shelf(objs: Iterable<Obj>, at: { x: number; z: number }): Obj | undefined { for (const o of objs) if (o.k === 'jangdok') { const q = into(o, at); if (Math.abs(q.x) <= JAR.shelf[0]! && Math.abs(q.z) <= JAR.shelf[1]!) return o; } return undefined; }
/** The first free spot for a jar `k` on the terrace `d`: large ones at the back, small ones in front of them. */
export function slot(objs: Iterable<Obj>, d: Obj, k: string): { x: number; z: number; ry: number } | null {
  const r = BUILDS[k]!.r, [w, h] = JAR.shelf as [number, number, number], on = [...objs].filter((o) => BUILDS[o.k]?.jar && Math.hypot(o.x - d.x, o.z - d.z) < 3), /* its foot is half as wide as its belly, and only the foot has to be on the stone */ f = r / 2, rows = r > 0.4 ? [f - h, h - f] : r > 0.3 ? [f - h, 0, h - f] : [h - f, 0, f - h];
  for (const z of rows) for (let x = f - w; x <= w - f + 0.001; x += 0.05) { const q = outOf(d, x, z); if (on.every((o) => Math.hypot(o.x - q.x, o.z - q.z) >= r + BUILDS[o.k]!.r + 0.01)) return { x: q.x, z: q.z, ry: d.ry }; } return null;
}
/** Counts the hours of rain on something that lies open, and tells whether it is wet by now. Those near hear of the first drop. */
export function soaked(w: World, o: Obj, rain: boolean, h: number, why: string): boolean {
  if (!rain) { if (o.damp) { o.damp = undefined; w.changed(o); } return false; }
  if (!o.damp) for (const p of w.players.values()) if (p.on && Math.hypot(p.x - o.x, p.z - o.z) < 60) w.no(p, why);
  const was = o.damp ?? 0; o.damp = Math.min(SOAKS, was + h); if (o.damp !== was) w.changed(o); return o.damp >= SOAKS;
}
/** What `h` hours do to what lies in a jar. Under an open lid the sun helps sauces along, and rain spoils everything. */
export function ferment(w: World, o: Obj, h: number, air: number, sky: Weather = w.sky) {
  if (!o.bag?.some(Boolean)) return; const buried = o.v === 'buried', open = !!o.on && !buried, roof = open && !!w.roofAt(o.x, o.z), rain = soaked(w, o, open && !roof && sky.rain > JAR.wet, h, 'lid'), sun = open && w.sunny(o), dais = !buried && !!shelf(w.objs.values(), o); let any = false;
  o.bag.forEach((s, i) => {
    if (!s || (s.t !== undefined && s.t <= w.hour)) return; const f = FERMENT[s.k]; if (rain && s.t !== undefined) { s.t -= h * (JAR.rain - 1); any = true; return; }
    if (!f) { if (s.t !== undefined && !open) { s.t += h * (1 - JAR.ages[buried ? 'buried' : 'stands']); any = true; } return; }
    any = true; if (s.t !== undefined) s.t += h; s.r = Math.min(1, (s.r ?? 0) + h * pace(buried, air) * (f.sun ? (sun ? JAR.sun : 1) * (dais ? JAR.dais : 1) : 1) / f.hours); if (s.r < 1) return;
    /* what drips off is poured into a place of its own, and waits for one */ const n = f.half ? Math.floor(s.n / 2) : 0; if (n) { const rest = make(f.half!, n, w.hour); if (!fits(o.bag!.map((q) => q && { ...q }), [rest], w.hour)) return; add(o.bag!, rest, w.hour); }
    o.bag![i] = make(f.to, s.n - n, w.hour); if (f.to === 'makgeolli') { const p = w.players.get(o.by ?? ''); if (p) deed(w, p, 'brew'); }
  });
  if (any) w.changed(o);
}
/** Sets a jar into the ground up to its mouth, or digs it up again. */
export function bury(w: World, p: Player, o: Obj) {
  const t = w.tool(p, 'dig'), was = o.v; w.start(p, 'dig', t ? JAR.secs.shovel / (ITEMS[t.k]!.tool!.cut ?? 1) : JAR.secs.hand, () => { if (!w.objs.has(o.id) || o.v !== was) return; if (t) w.wearDown(p, t, 2); if (was) delete o.v; else { o.v = 'buried'; delete o.on; } w.changed(o); }, true, `o${o.id}`, t?.k);
}
