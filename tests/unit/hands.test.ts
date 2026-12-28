import { beforeEach, describe, expect, it } from 'vitest';
import { make } from '../../src/sim/bag.ts';
import { PROPS } from '../../src/sim/data.ts';
import { rng } from '../../src/sim/rng.ts';
import { World, type Player } from '../../src/sim/sim.ts';

let w: World, p: Player, q: Player;
/** What the page of the player and the page of a friend are told is in the hands. */
const seen = () => ({ mine: w.drain().map((e) => e.ev as Record<string, unknown>).filter((e) => e.e === 'busy' && e.secs).at(-1)?.k, friend: w.view(q.id).pl[0]!.held, own: w.view(q.id).pl[0]!.own });
const near = (kind: string) => { for (let r = 60; r < 2000; r *= 2) { const o = w.land.propsNear(p.x, p.z, r).find((o) => o.kind === kind); if (o) return o; } throw Error(kind); };
const gather = (id: string, tool = true) => w.act(p.id, { c: 'prop', id, tool });
/** Stands beside the nearest thing of a kind. */
const at = (kind: string) => { const o = near(kind); p.x = o.x + PROPS[kind]!.r + 0.6; p.z = o.z; return o.id; };
const obj = (k: string, more = {}) => w.put({ k, x: p.x + 1, z: p.z, ry: 0, ...more } as never);

beforeEach(() => { w = new World(7, 'easy', rng(7)); p = w.join('a', '가'); q = w.join('b', '나'); w.nextEvent = 1e9; w.hour = 24 * 3 + 11; w.mobs.clear(); p.bag.fill(null); p.bag[0] = make('bow', 1, 0); p.sel = 0; w.drain(); });

describe('what the hands use', () => {
  it('coal_is_mined_with_the_pick_from_the_pack_while_the_bow_is_chosen', () => { p.bag[3] = make('pick', 1, 0); gather(at('coal')); expect(p.busy?.what).toBe('mine'); expect(seen()).toEqual({ mine: 'pick', friend: 'pick', own: 'bow' }); });
  it('a_tree_is_felled_with_the_axe_and_its_twigs_picked_with_bare_hands', () => { p.bag[3] = make('iron_axe', 1, 0); const id = at('pine'); gather(id); expect(seen().friend).toBe('iron_axe'); p.busy = null; gather(id, false); expect(seen()).toEqual({ mine: '', friend: '', own: 'bow' }); });
  it('a_mound_is_dug_with_the_shovel_or_by_hand', () => { const o = obj('mound'); w.act(p.id, { c: 'obj', id: o.id, how: 'dig' }); expect(seen().mine).toBe(''); p.busy = null; p.bag[3] = make('shovel', 1, 0); w.act(p.id, { c: 'obj', id: o.id, how: 'dig' }); expect(seen().mine).toBe('shovel'); });
  it('a_carcass_is_opened_with_the_knife', () => { p.bag[3] = make('knife', 1, 0); const o = obj('corpse', { v: 'deer' }); w.act(p.id, { c: 'obj', id: o.id, how: 'open' }); expect(p.busy?.what).toBe('skin'); expect(seen().mine).toBe('knife'); });
  it('a_gun_stays_in_the_hand_while_it_is_loaded', () => { w.start(p, 'reload', 2, () => {}, false); expect(seen()).toEqual({ mine: undefined, friend: 'bow', own: 'bow' }); });
});
