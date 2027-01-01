import { LAIR, MOBS, TIGER } from './data.ts';
import { deepAt } from './deep.ts';
import { base } from './mix.ts';
import type { MobAt, Player, World } from './sim.ts';

const off = (a: number, b: number) => Math.abs(((a - b + Math.PI * 5) % (Math.PI * 2)) - Math.PI), far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** Whoever stays on the snowy heights is told of the tiger bit by bit: old prints, a roar far off, and only then itself, from behind. `lairs.tiger` is the hour of the next of these, `lairs.signs` how many there were. */
export function roam(w: World, here: Player[]): void {
  if (w.hour < (w.lairs.tiger ?? 0) || [...w.mobs.values()].some((m) => m.k === 'tiger')) return;
  const p = here.find((q) => !q.down && !q.asleep && !deepAt(q.x, q.z) && w.land.regionAt(q.x, q.z).id === TIGER.at); if (!p) return;
  const signs = w.lairs.signs ?? 0, spot = (turn: number, r: number) => ({ x: p.x + Math.sin(p.ry + turn) * r, z: p.z + Math.cos(p.ry + turn) * r }), fits = (q: { x: number; z: number }) => w.land.at(q.x, q.z) > 1.5 && w.land.slope(q.x, q.z) < 1.2 && !w.land.lakeAt(q.x, q.z) && !here.some((o) => far(o, q) < TIGER.comes * 0.7);
  if (signs === 0) w.emit(null, { e: 'spoor', ...spot(0.5, 9), ry: p.ry + 1.7 }); else if (signs === 1) w.emit(null, { e: 'roar', ...spot(2.4 + w.rand() * 1.4, 150) });
  else { const at = [2.6, 3.14, 3.7, 2.1, 4.2].map((a) => spot(a, TIGER.comes)).find(fits); if (!at) return; w.addMob('tiger', at.x, at.z); return; }
  w.lairs.signs = signs + 1; w.lairs.tiger = w.hour + TIGER.wait;
}
/** It is dead or has gone off: how long the heights are quiet. */
export function gone(w: World, slain: boolean): void { w.lairs.tiger = w.hour + (slain ? LAIR.again : TIGER.rests); w.lairs.signs = slain ? 0 : 1; }
/** Before it has made up its mind it creeps up on whoever does not look, stands still while looked at and goes away when stared down. It never comes near a fire. Gives its pace, or null once it attacks. */
export function creep(w: World, m: MobAt, p: Player | null, here: Player[], dt: number): number | null {
  const d = MOBS.tiger!, now = w.clock; if (m.mad || m.hp < m.max) return null;
  const pd = p ? far(p, m) : 1e9; if (!p || pd > TIGER.loses || now < m.calm) { if (pd > TIGER.loses) { w.mobs.delete(m.id); gone(w, false); return 0; } m.mode = 'walk'; return d.walk * 1.6; }
  const leave = () => { const a = Math.atan2(m.x - p.x, m.z - p.z); m.tx = m.x + Math.sin(a) * 200; m.tz = m.z + Math.cos(a) * 200; m.calm = now + 90; m.eyed = 0; m.mode = 'walk'; return d.walk; }, leap = () => { m.mad = p.id; m.warn = now + TIGER.warn; m.near = pd; m.mode = 'ready'; w.emit(null, { e: 'growl', id: m.id, by: m.k, to: p.id, x: m.x, z: m.z }); return 0; };
  const eyes = here.some((q) => !q.asleep && !q.down && far(q, m) < TIGER.seen && off(q.ry, Math.atan2(m.x - q.x, m.z - q.z)) < TIGER.eyes), fire = !!p.roof || !!w.fireNear(p.x, p.z, 8) || base(w.held(p)?.s.k ?? '') === 'torch'; m.tx = p.x; m.tz = p.z; m.mode = 'stalk'; m.next = now + 1.5;
  if (p.pose === 'run' && pd < TIGER.chase && !fire) return leap(); if (eyes) { m.eyed = (m.eyed ?? 0) + dt; if (pd < TIGER.shows) m.mode = 'ready'; return m.eyed > TIGER.stares ? leave() : 0; }
  if (fire && pd < TIGER.fire) { m.eyed = (m.eyed ?? 0) + dt * 0.15; return m.eyed > TIGER.stares ? leave() : 0; } return pd < TIGER.leap ? leap() : d.walk * (pd > 30 ? 2 : p.pose === 'sneak' ? 1 : 1.35);
}
