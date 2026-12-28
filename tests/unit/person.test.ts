import { beforeEach, describe, expect, it } from 'vitest';
import { add, count, make } from '../../src/sim/bag.ts';
import { BOOK, DIFFICULTY, FIGHT, HURTS, ITEMS, MOVE, SKILL } from '../../src/sim/data.ts';
import { addUp, chosen, earned, FEATS, left, PLAIN, TRAITS, WORKS } from '../../src/sim/person.ts';
import { rng } from '../../src/sim/rng.ts';
import { pace, World, type Player } from '../../src/sim/sim.ts';
import { blowOf, carry, level, luck, spread } from '../../src/sim/skills.ts';

let w: World, p: Player;
const run = (secs: number) => { for (let t = 0; t < secs; t += 0.1) w.tick(0.1); }, heard = () => w.drain().map((o) => o.ev), hold = (k: string, d = 1) => { const s = make(k, 1, 0); s.d = d; p.bag[0] = s; p.sel = 0; };
beforeEach(() => { w = new World(7, 'normal', rng(3)); p = w.join('a', '하나'); w.nextEvent = 1e9; w.mobs.clear(); w.drain(); });

/** Nothing grows around the player. */
const bare = () => { for (const q of w.land.propsNear(p.x, p.z, 110)) w.gone.set(q.id, 1e9); };

describe('who one was', () => {
  it('keeps a choice that is paid for and turns down one that is not', () => {
    const fair = { work: 'none', traits: ['tough', 'lucky', 'thirsty'], feats: [] }; expect(left(fair)).toBe(0); expect(chosen(fair, 'normal')).toEqual(fair);
    expect(chosen({ work: 'none', traits: ['tough', 'quick', 'warmth'], feats: [] }, 'normal').traits).toEqual([]);
  });
  it('makes anything sent from outside safe', () => {
    for (const raw of [null, 3, 'x', [], { work: 'constructor', traits: 'tough', feats: { a: 1 } }]) expect(chosen(raw, 'normal')).toEqual(PLAIN);
    const m = chosen({ work: 'cook', traits: ['frail', 'frail', 'tough', '__proto__'], feats: Object.keys(FEATS) }, 'hard'); expect(m.traits).toEqual(['frail']); expect(m.feats).toHaveLength(DIFFICULTY.hard!.feats);
  });
  it('gives every trait an opposite sign to what it does for the points', () => { for (const [k, t] of Object.entries(TRAITS)) { const [f, v] = Object.entries(t.fx)[0]!, more = ['learn', 'heal', 'speed', 'breath', 'spark'], good = f === 'carry' || f === 'luck' ? v > 0 : more.includes(f) ? v > 1 : v < 1; expect(good, k).toBe(t.pts < 0); } });
  it('starts with the practice of the work and only the first time', () => {
    const q = w.join('b', '둘', { work: 'joiner', traits: [], feats: [] }); expect(level(q, 'craft')).toBe(3); expect(w.join('b', '둘', { work: 'cook', traits: [], feats: [] }).made.work).toBe('joiner');
  });
  it('changes what the body does', () => {
    const q = w.join('b', '둘', { work: 'logger', traits: ['swift', 'lucky', 'chilly', 'thirsty'], feats: [] }); q.bag = [...p.bag];
    expect(carry(q).free).toBe(carry(p).free + WORKS.logger!.fx.carry!); expect(pace(q, true, 0)).toBeCloseTo(pace(p, true, 0) * 1.06); expect(luck(q, 'normal')).toBeGreaterThan(luck(p, 'normal'));
    p.body.water = q.body.water = 80; run(20); expect(80 - q.body.water).toBeCloseTo((80 - p.body.water) * 1.3, 1);
  });
  it('loads a save from before there were people', () => {
    const d = JSON.parse(w.save()) as { players: Record<string, unknown>[] }; for (const q of d.players) for (const k of ['made', 'hurts', 'bound', 'pages', 'tally']) delete q[k];
    const v = World.load(JSON.stringify(d)), q = v.join('a', '하나'); expect(q.made).toEqual(PLAIN); expect(() => v.tick(0.1)).not.toThrow(); expect(v.view(q.id).me.hurts).toEqual({});
  });
});

describe('feats', () => {
  it('adds up over islands without counting anything twice', () => {
    const b = { total: {} as Record<string, number>, last: {} }; addUp(b, 'a', { fire: 30 }); addUp(b, 'a', { fire: 30 }); /* an older save opened again */ addUp(b, 'a', { fire: 10 }); addUp(b, 'a', { fire: 30 }); expect(b.total.fire).toBe(30); expect(earned('fire', b.total)).toBe(false);
    expect(addUp(b, 'b', { fire: 10 })).toEqual(['fire']); expect(addUp(b, 'b', { fire: 11 })).toEqual([]);
  });
});

describe('the old rifle', () => {
  const deer = (z: number) => { const m = w.addMob('deer', p.x, p.z + z); m.mode = 'idle'; m.next = 1e9; return m; };
  it('lies in the hunter\'s cabin with a few rounds', () => { const c = [...w.objs.values()].find((o) => o.bag?.some((s) => s?.k === 'rifle')); expect(c && count(c.bag!, 'round')).toBe(4); });
  it('fells a deer far beyond the reach of a bow and uses one round', () => {
    hold('rifle'); add(p.bag, make('round', 2, 0)); w.rand = () => 0.5; p.x = 0; p.z = 0; bare(); const far = FIGHT.arrow.range + 20, m = deer(far); w.act(p.id, { c: 'hit', ry: 0, hold: 1 }); run(0.6); expect(w.mobs.has(m.id)).toBe(false); expect(count(p.bag, 'round')).toBe(1); expect(p.tally.kill).toBe(1);
  });
  it('needs a round, and time to load the next one', () => {
    hold('rifle'); w.act(p.id, { c: 'hit', ry: 0, hold: 1 }); expect(heard().some((e) => e.e === 'no' && e.k === 'round')).toBe(true); add(p.bag, make('round', 3, 0)); w.act(p.id, { c: 'hit', ry: 0, hold: 1 }); w.act(p.id, { c: 'hit', ry: 0, hold: 1 }); expect(count(p.bag, 'round')).toBe(2); run(FIGHT.gun.reload + 0.2); w.act(p.id, { c: 'hit', ry: 0, hold: 1 }); expect(count(p.bag, 'round')).toBe(1);
  });
  it('jams when worn out and keeps the round, never when sound', () => {
    add(p.bag, make('round', 3, 0)); w.rand = () => 0; hold('rifle', 0.1); add(p.bag, make('round', 3, 0)); const n = count(p.bag, 'round'); w.act(p.id, { c: 'hit', ry: 0, hold: 1 }); expect(heard().some((e) => e.e === 'jam')).toBe(true); expect(count(p.bag, 'round')).toBe(n); p.busy = null; p.cocked = 0; hold('rifle', 1); w.act(p.id, { c: 'hit', ry: 0, hold: 1 }); expect(count(p.bag, 'round')).toBe(n - 1);
  });
  it('drives off a wolf close by and draws one from afar', () => {
    hold('rifle'); add(p.bag, make('round', 1, 0)); const near = w.addMob('wolf', p.x + 20, p.z), far = w.addMob('wolf', p.x + 80, p.z); w.act(p.id, { c: 'hit', ry: Math.PI, hold: 1 }); expect(near.mode).not.toBe('run'); run(0.5); expect(near.mode).toBe('run'); expect(near.tx).toBeGreaterThan(p.x + 20); expect(far.mode).toBe('walk'); expect(far.tx).toBe(p.x);
  });
  it('shoots straighter with practice, patience and still feet', () => { const s = (h: number, m = false) => spread(p, 'gun', h, m), was = s(1); expect(was).toBeLessThan(s(0)); expect(s(1, true)).toBeGreaterThan(was); p.skill.gun = SKILL.xp.at(-1)!; expect(s(1)).toBeLessThan(was / 2); });
  it('does not shoot through a wall', () => {
    const c = w.land.places.find((q) => q.kind === 'cabin')!, back = { x: c.x - Math.sin(c.ry) * 6, z: c.z - Math.cos(c.ry) * 6 }; w.rand = () => 0.5; hold('rifle'); add(p.bag, make('round', 1, 0)); p.x = c.x; p.z = c.z; bare(); const m = w.addMob('deer', back.x, back.z); m.mode = 'idle'; w.act(p.id, { c: 'hit', ry: c.ry + Math.PI, hold: 1 }); w.tick(0.1); expect(w.shots).toHaveLength(0); expect(m.hp).toBe(m.max);
  });
});

describe('sore parts', () => {
  it('weakens what the part is for', () => { const v = pace(p, false, 0), b = blowOf(p), s = spread(p, 'bow', 1); p.hurts = { legL: 1 }; expect(pace(p, false, 0)).toBeCloseTo(v * (1 - HURTS.off.pace)); p.hurts = { armR: 1 }; expect(blowOf(p)).toBeLessThan(b); expect(spread(p, 'bow', 1)).toBeGreaterThan(s); expect(pace(p, false, 0)).toBeCloseTo(MOVE.walk); });
  it('is less where thick clothes cover it', () => { w.sore(p, 'body', 20); const bare = p.hurts.body!; p.hurts = {}; p.wear.body = make('fur_coat', 1, 0); w.sore(p, 'body', 20); expect(p.hurts.body).toBeLessThan(bare); });
  it('heals by itself, sooner under a bandage, which goes to the worst part', () => {
    p.hurts = { armL: 0.5, legR: 0.8 }; p.bag[3] = make('bandage', 2, 0); w.act(p.id, { c: 'use', i: 3 }); run(4); expect(p.bound).toEqual(['legR']); expect(count(p.bag, 'bandage')).toBeGreaterThan(0); run(60); expect(0.8 - p.hurts.legR!).toBeGreaterThan((0.5 - p.hurts.armL!) * 2); p.hurts = { legR: 0.001 }; run(10); expect(p.hurts).toEqual({}); expect(p.bound).toEqual([]);
  });
});

describe('books', () => {
  it('teach once and stay for a friend', () => {
    p.bag[3] = make('bk_fish', 1, 0); w.hour = 34; w.act(p.id, { c: 'use', i: 3 }); run(BOOK.hours[0]! * 60 + 1); expect(p.pages.bk_fish).toBe(1); expect(p.bag[3]?.k).toBe('bk_fish'); w.drain(); w.act(p.id, { c: 'use', i: 3 }); expect(heard().some((e) => e.e === 'no' && e.why === 'read')).toBe(true); expect(ITEMS.bk_fish!.book).toBe('fish');
  });
});
