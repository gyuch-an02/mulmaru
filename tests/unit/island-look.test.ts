import { describe, expect, it } from 'vitest';
import { FACES, islandLook, looks } from '../../src/sim/look.ts';
import { World } from '../../src/sim/sim.ts';
import { rng } from '../../src/sim/rng.ts';

describe('personal appearance over time', () => {
  const base = looks({ sex: 'm', beard: 'none', hair: 'm_dandy', tips: 4, boots: 5 });
  it('provides ten distinct starting faces and rejects invalid palette indices', () => {
    expect(new Set(FACES.map(face => JSON.stringify(looks({face}).face))).size).toBe(10);
    const bad = looks({ tips: 25, blush: -1, boots: '2', hat: 1.2 });
    expect([bad.tips, bad.boots, 'hat' in bad, 'blush' in bad]).toEqual([0,0,false,false]);
    expect(bad.natural).toBe(true);
  });
  it('grows by elapsed time without changing the saved look', () => {
    expect([0, 2, 5, 12].map(d => islandLook(base, d * 24).beard)).toEqual(['none','stubble','short','full']);
    expect(islandLook(base, 167).hair).toBe('m_dandy');
    expect(islandLook(base, 168).hair).toBe('m_leaf');
    expect(islandLook(base, 504).hair).toBe('m_long');
    expect(islandLook({...base, natural:false}, 504).hair).toBe(base.hair);
    expect(islandLook({...base, sex:'f'}, 504).beard).toBe('none');
  });
  it('shows the same changes to friends after sleep and reload', () => {
    const w = new World(7, 'normal', rng(9)), a = w.join('a','a',{ look: base });
    w.hour += 168;
    const b = w.join('b','b',{look:base});
    expect(w.view(b.id).pl[0]!.look).toEqual(w.view(a.id).me.look);
    expect(w.view(b.id).me.look).toEqual(base);
    expect(World.load(w.save()).view(a.id).me.look).toEqual(islandLook(base,168));
    expect(a.look).toEqual(base);
  });
});
