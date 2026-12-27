import { expect, it } from 'vitest';
import { Follower, FOLLOW, type Ahead } from '../../src/client/follow.ts';
import { CABIN } from '../../src/sim/land.ts';
import { World } from '../../src/sim/sim.ts';
import { barred, byDoor, outOf, walk, type Spot } from '../../src/sim/walk.ts';

const w = new World(7, 'story'), land = w.land, none = new Set<string>(), apart = (a: Spot, b: Spot) => barred(land, [], a, b), DT = 0.05, gap = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
/** A friend who walks through `goals`, and somebody `behind` who follows from the start for so long. */
function chase(from: Spot, goals: Spot[], behind: Spot, secs: number, pace = 3.4) {
  const f = new Follower(), p: Ahead = { ...from, id: 'b', pose: 'walk' }; let me = { ...behind }, n = 0, end = '', most = 0; f.mark([p]); f.start('b', me, 0);
  for (let t = 0; t < secs && !end; t += DT) {
    const g = goals[n]; if (g) { const by = byDoor(land, [], p, g), k = Math.min(1, pace * DT / (gap(p, by) || 1)), to = walk(land, [], none, p, (by.x - p.x) * k, (by.z - p.z) * k, false); p.x = to.x; p.z = to.z; if (gap(p, g) < 0.4) n++; } f.mark([p]);
    const s = f.way(me, p, t, 80, apart); if (s === 'stuck') end = s; else if (s) me = walk(land, [], none, me, s.x * (s.run ? 5.7 : 3.4) * DT, s.z * (s.run ? 5.7 : 3.4) * DT, false); if (t > secs / 2) most = Math.max(most, gap(me, p));
  } return { me, p, n, end, most };
}
const open = () => { const s = land.shore.find((q) => { const r = Math.hypot(q.x, q.z), a = { x: q.x * (1 - 60 / r), z: q.z * (1 - 60 / r) }; return land.at(a.x, a.z) > 1 && gap(walk(land, [], none, a, 6, 0, false), a) > 5.5; })!, r = Math.hypot(s.x, s.z); return { x: s.x * (1 - 60 / r), z: s.z * (1 - 60 / r) }; };

it('stops_beside_a_friend_and_sets_off_again_only_when_they_go', () => {
  const f = new Follower(), p: Ahead = { x: 10, z: 0, id: 'b', pose: 'walk' }, no = () => false; f.mark([p]); f.start('b', { x: 0, z: 0 }, 0); const go = f.way({ x: 0, z: 0 }, p, 0, 80, no); expect(go).toMatchObject({ run: true }); expect((go as Spot).x).toBeCloseTo(1, 5);
  expect(f.way({ x: 0, z: 0 }, p, 0, 5, no)).toMatchObject({ run: false }); expect(f.way({ x: 8.5, z: 0 }, p, 1, 80, no)).toBeNull(); expect(f.way({ x: 7, z: 0 }, p, 1.1, 80, no)).toBeNull(); expect(f.way({ x: 6, z: 0 }, p, 1.2, 80, no)).not.toBeNull();
});
it('goes_after_a_friend_into_a_house_by_the_door', () => {
  const c = land.places.find((q) => q.kind === 'cabin')!, out = outOf(c, 0, CABIN.d + 4), r = chase(out, [outOf(c, 0, CABIN.d + 1), outOf(c, 0, -0.5)], outOf(c, 6, CABIN.d + 9), 30); expect(r.n).toBe(2); expect(r.end).toBe(''); expect(gap(r.me, r.p)).toBeLessThan(FOLLOW.off); expect(apart(r.me, r.p)).toBe(false);
});
it('catches_up_from_afar_and_keeps_up_through_the_woods', () => {
  const at = open(); let kept = 0, tried = 0; for (let i = 0; i < 6; i++) { const a = i * 1.05, goal = { x: at.x + Math.sin(a) * 45, z: at.z + Math.cos(a) * 45 }, r = chase(at, [goal, at], { x: at.x - 5, z: at.z }, 32); tried++; if (!r.end && r.most < 10) kept++; } expect([kept, tried]).toEqual([6, 6]);
});
it('gives_up_when_nothing_leads_on', () => { const f = new Follower(), p: Ahead = { x: 30, z: 0, id: 'b', pose: 'idle' }; f.mark([p]); f.start('b', { x: 0, z: 0 }, 0); let end: unknown; for (let t = 0; t < 20 && end !== 'stuck'; t += DT) end = f.way({ x: 0, z: 0 }, p, t, 80, () => false); expect(end).toBe('stuck'); });
