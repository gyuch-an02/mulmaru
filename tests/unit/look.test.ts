import { describe, expect, it } from 'vitest';
import { anyone, BEARDS, DYES, FACES, HAIRS, looks, SEATS, shapesOf, SKINS, TALL } from '../../src/sim/look.ts';
import { rng } from '../../src/sim/rng.ts';
import { World } from '../../src/sim/sim.ts';

describe('how one looks', () => {
  it('keeps a look that was chosen', () => { const l = anyone(rng(5)); expect(looks(JSON.parse(JSON.stringify(l)))).toEqual(l); });
  it('gives the look of the seat to those who chose none', () => { for (const raw of [undefined, null, 3, 'x', []]) expect(looks(raw, 1)).toEqual(SEATS[1]); });
  it('makes anything sent from outside safe', () => {
    const l = looks({ sex: 'x', tall: 1e9, heavy: NaN, strong: '1', skin: 99, dye: -1, eyes: 0.5, hair: 'constructor', beard: {}, face: { jaw: 40, asian: -3, __proto__: { nose: 1 }, evil: 1 } });
    expect(l).toEqual({ ...SEATS[0], tall: TALL.max, face: { jaw: 1 } });
  });
  it('makes only people who pass the same check', () => { const r = rng(9); for (let i = 0; i < 200; i++) { const l = anyone(r); expect(looks(l)).toEqual(l); expect(HAIRS).toContain(l.hair); expect(BEARDS).toContain(l.beard); expect(SKINS[l.skin]).toBeDefined(); expect(DYES[l.dye]).toBeDefined(); } });
  it('fills in trousers and pack for people saved before those could be chosen', () => { const { legs: _l, pack: _p, ...old } = SEATS[1]!; expect(looks(old)).toMatchObject({ legs: 0, pack: 0 }); expect(looks({ ...old, legs: 99, pack: -1 })).toMatchObject({ legs: 0, pack: 0 }); });
  it('turns one slider into two opposite shapes', () => { const s = shapesOf({ ...SEATS[0]!, heavy: -0.5, face: { age: -0.4 } }); expect([s.thin, s.heavy]).toEqual([0.5, 0]); expect(shapesOf({ ...SEATS[0]!, heavy: 0.5 })).toMatchObject({ thin: 0, heavy: 0.5 }); });
  it('keeps wrinkle depth in the look without deforming the jaw', () => {
    for (const age of [-1, -0.4, 0.5, 1]) {
      const l = looks({ face: { age, jaw: 0.35, tilt: -0.7 } });
      expect(l.face.age).toBe(age);
      expect(shapesOf(l)).toMatchObject({ young: 0, age: 0, tilt: 0, eyeSlope: -0.7 });
      expect(shapesOf(l)).toEqual(shapesOf(looks({ face: { jaw: 0.35, tilt: -0.7 } })));
    }
  });
  it('preserves tied hairstyles and equipment colours together', () => {
    for (const hair of ['twins', 'sidepony', 'halfup', 'lob']) {
      const pick = { hair, sex: 'f', eyes: 4, pack: 2, legs: 1, boots: 4, tips: 3 };
      expect(looks(pick)).toMatchObject(pick);
    }
  });
  it('starts the first seat from the untouched face', () => { expect(Object.values(shapesOf(SEATS[0]!)).every((v) => v === 0)).toBe(true); expect(FACES[0]).toEqual({}); });
  it('is kept with the player, saved, and shown to friends', () => {
    const w = new World(7, 'normal', rng(3)), l = anyone(rng(2)), a = w.join('a', '하나', { work: 'cook', traits: [], feats: [], look: l }), b = w.join('b', '둘'); expect(a.look).toEqual(l); expect(b.look).toEqual(SEATS[1]);
    expect(w.view(b.id).pl[0]!.look).toEqual(l); expect(w.join('a', '하나', { look: SEATS[2] }).look).toEqual(l);
    const old = JSON.parse(w.save()) as { players: { look?: unknown }[] }; expect(World.load(JSON.stringify(old)).players.get(a.id)!.look).toEqual(l); delete old.players[0]!.look; expect(World.load(JSON.stringify(old)).players.get(a.id)!.look).toEqual(SEATS[0]);
  });
});
