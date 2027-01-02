import { describe, expect, it } from 'vitest';
import { anyone, BEARDS, DYES, FACES, FEATURES, GROOMED, HAIRS, STRANDS, strandsOf, looks, mane, SEATS, shapesOf, SKINS, TALL } from '../../src/sim/look.ts';
import { rng } from '../../src/sim/rng.ts';
import { World } from '../../src/sim/sim.ts';

describe('how one looks', () => {
  it('keeps a look that was chosen', () => { const l = anyone(rng(5)); expect(looks(JSON.parse(JSON.stringify(l)))).toEqual(l); });
  it('gives the look of the seat to those who chose none', () => { for (const raw of [undefined, null, 3, 'x', []]) expect(looks(raw, 1)).toEqual(SEATS[1]); });
  it('makes anything sent from outside safe', () => {
    const l = looks({ sex: 'x', tall: 1e9, heavy: NaN, strong: '1', skin: 99, dye: -1, eyes: 0.5, hair: 'constructor', beard: {}, face: { jaw: 40, asian: -3, __proto__: { nose: 1 }, evil: 1 } });
    expect(l).toEqual({ ...SEATS[0], tall: TALL.max, face: { jaw: 1, asian: 0 } });
  });
  it('makes only people who pass the same check', () => { const r = rng(9); for (let i = 0; i < 200; i++) { const l = anyone(r); expect(looks(l)).toEqual(l); expect(HAIRS).toContain(l.hair); expect(BEARDS).toContain(l.beard); expect(SKINS[l.skin]).toBeDefined(); expect(DYES[l.dye]).toBeDefined(); } });
  it('fills in trousers and pack for people saved before those could be chosen', () => { const { legs: _l, pack: _p, ...old } = SEATS[1]!; expect(looks(old)).toMatchObject({ legs: 0, pack: 0 }); expect(looks({ ...old, legs: 99, pack: -1 })).toMatchObject({ legs: 0, pack: 0 }); });
  it('turns one slider into two opposite shapes', () => { const s = shapesOf({ ...SEATS[0]!, heavy: -0.5, face: { age: -0.4 } }); expect([s.thin, s.heavy]).toEqual([0.5, 0]); expect(shapesOf({ ...SEATS[0]!, heavy: 0.5 })).toMatchObject({ thin: 0, heavy: 0.5 }); });
  it('combs the fringe back only on the styles that have one, and keeps the choice', () => {
    for (const hair of HAIRS) { const sex = hair.startsWith('m_') ? 'm' : 'f'; expect(mane(looks({ sex, hair, swept: true }))).toBe(GROOMED.includes(hair) ? `${hair}_swept` : hair); }
    expect(mane(looks({ sex: 'f', hair: 'f_bob' }))).toBe('f_bob'); expect(looks({ swept: 'yes' })).not.toHaveProperty('swept');
    const l = looks({ sex: 'f', hair: 'f_bun', swept: true }); expect(looks(JSON.parse(JSON.stringify(l)))).toEqual(l);
    expect(strandsOf('f_bob', true).map(([k]) => k)).not.toContain('fringe'); expect(strandsOf('f_bob').map(([k]) => k)).toContain('fringe');
  });
  it('keeps every slider of the face and of the hair', () => {
    const face = Object.fromEntries(FEATURES.flatMap((f) => f.list.map(([k]) => [k, 0.5]))), strand = Object.fromEntries(STRANDS.map(([k]) => [k, -0.5]));
    const l = looks({ sex: 'f', hair: 'f_long', face, strand }); expect(l.face).toMatchObject(face); expect(l.strand).toEqual(strand); expect(looks(JSON.parse(JSON.stringify(l)))).toEqual(l);
    expect(looks({ strand: { fringe: 9, evil: 1, lift: 'x' } }).strand).toEqual({ fringe: 1 }); expect(looks({ strand: {} })).not.toHaveProperty('strand');
  });
  it('has a thick fringe unless told otherwise, and one chosen earlier looks as it did', () => {
    const of = (strand?: Record<string, number>) => shapesOf(looks({ sex: 'f', hair: 'f_bob', strand })).sheer!; expect(of()).toBe(1); expect(of({ dense: -1 })).toBe(-1); expect(of({ dense: 1 })).toBe(2);
    for (const old of [-1, -0.5, 0, 0.5, 1]) { expect(of({ sheer: old })).toBeCloseTo(old); const l = looks({ sex: 'f', hair: 'f_bob', strand: { sheer: old } }); expect(looks(l)).toEqual(l); expect(l.strand ?? {}).not.toHaveProperty('sheer'); }
  });
  it('names each slider once, the face and the hair together', () => { const all = [...FEATURES.flatMap((f) => f.list.map(([k]) => k)), ...STRANDS.map(([k]) => k)]; expect(new Set(all).size).toBe(all.length); });
  it('takes the two ends of the volume and of the length from shapes of their own', () => {
    const of = (strand: Record<string, number>) => shapesOf({ ...SEATS[1]!, strand }); expect(of({ lift: -0.5, fall: 0.5 })).toMatchObject({ flat: 0.5, grow: 0.5 }); expect(of({ lift: 0.5, fall: -0.5 })).toMatchObject({ flat: 0, grow: 0 });
  });
  it('offers only the hair sliders that do something', () => { for (const h of GROOMED) { expect(HAIRS).toContain(h); expect(strandsOf(h).map(([k]) => k)).toContain('fringe'); } expect(strandsOf('none')).toEqual([]); expect(strandsOf('f_bun').map(([k]) => k)).not.toContain('fall'); expect(strandsOf('m_dandy').map(([k]) => k)).toEqual(['lift']); });
  it('keeps wrinkle depth in the look without deforming the jaw', () => {
    for (const age of [-1, -0.4, 0.5, 1]) {
      const l = looks({ face: { age, jaw: 0.35, tilt: -0.7 } });
      expect(l.face.age).toBe(age);
      expect(shapesOf(l)).toMatchObject({ young: 0, age: 0, tilt: 0, eyeSlope: -0.7 });
      expect(shapesOf(l)).toEqual(shapesOf(looks({ face: { jaw: 0.35, tilt: -0.7 } })));
    }
  });
  it('preserves tied hairstyles and equipment colours together', () => {
    for (const hair of ['f_twins', 'f_ponytail', 'f_jjok', 'f_hush']) {
      const pick = { hair, sex: 'f', eyes: 4, pack: 2, legs: 1, boots: 4, tips: 3 };
      expect(looks(pick)).toMatchObject(pick);
    }
  });
  it('gives an old haircut its new name and no one a cut of the other sex', () => {
    expect(looks({ sex: 'm', hair: 'crop' }).hair).toBe('m_dandy'); expect(looks({ sex: 'f', hair: 'braid01' }).hair).toBe('f_daenggi'); expect(looks({ sex: 'm', hair: 'f_bob' }).hair).toBe('m_dandy'); expect(looks({ sex: 'f', hair: 'm_sangtu' }).hair).toBe('f_bob'); expect(looks({ sex: 'f', hair: 'none' }).hair).toBe('none');
  });
  it('starts every face from the one its skin is painted for', () => {
    expect(shapesOf(looks({ face: { jaw: 0.3 } })).asian).toBe(1); expect(shapesOf(SEATS[0]!).asian).toBe(1); for (const face of [{ african: 1 }, { asian: 0 }]) for (const sex of ['m', 'f']) { const s = shapesOf(looks({ sex, face })); expect(s.asian).toBe(1); expect(s.asian_f).toBe(sex === 'f' ? 1 : 0); expect(s.african ?? 0).toBeLessThan(0.4); }
    for (const s of SEATS) expect(JSON.stringify(looks({ ...s, face: s.face }).face) === JSON.stringify(looks(looks(s)).face)).toBe(true); expect(JSON.stringify(looks(SEATS[0]).face)).toBe(JSON.stringify(SEATS[0]!.face)); // the page marks the face that is on by comparing them as text
  });
  it('is kept with the player, saved, and shown to friends', () => {
    const w = new World(7, 'normal', rng(3)), l = anyone(rng(2)), a = w.join('a', '하나', { work: 'cook', traits: [], feats: [], look: l }), b = w.join('b', '둘'); expect(a.look).toEqual(l); expect(b.look).toEqual(SEATS[1]);
    expect(w.view(b.id).pl[0]!.look).toEqual(l); expect(w.join('a', '하나', { look: SEATS[2] }).look).toEqual(l);
    const old = JSON.parse(w.save()) as { players: { look?: unknown }[] }; expect(World.load(JSON.stringify(old)).players.get(a.id)!.look).toEqual(l); delete old.players[0]!.look; expect(World.load(JSON.stringify(old)).players.get(a.id)!.look).toEqual(SEATS[0]);
  });
});
