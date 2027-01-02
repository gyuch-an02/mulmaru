// Nothing fails in silence: each refusal has its words, each mark its drawing, and a fault of the game itself is told.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { MINED, TIDINGS, troubled, WALLED } from '../../src/client/game.ts';
import { drawn, EXTRA } from '../../src/client/icons.ts';
import { AT, FAIL, NEAR, NO, TOOLICON } from '../../src/client/ui.ts';
import { isles } from '../../src/net/isles.ts';
import { playAlone } from '../../src/net/link.ts';
import { BUILDS, EVENTS, ITEMS, RECIPES } from '../../src/sim/data.ts';
import { World } from '../../src/sim/sim.ts';

const source = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? source(`${dir}/${f.name}`) : f.name.endsWith('.ts') ? [readFileSync(`${dir}/${f.name}`, 'utf8')] : [])), all = (dir: string, what: RegExp) => [...new Set(source(dir).flatMap((t) => [...t.matchAll(what)].map((m) => m[1]!)))];
const shown = (k: string) => drawn(k) || k in ITEMS || k in BUILDS;

it('every_reason_the_rules_give_has_its_words', () => {
  const why = all('src/sim', /\bno\([^(),]+, '(\w+)'/g); expect(why.length).toBeGreaterThan(50);
  expect(why.filter((k) => !NO[k] && !['part', 'tool', 'item', 'skill', 'near'].includes(k))).toEqual([]);
});
it('every_place_something_is_made_at_has_its_words_and_its_mark', () => { for (const r of RECIPES) if (r.at) { expect(NEAR[r.at], r.at).toBeTruthy(); expect(shown(AT[r.at]!), r.at).toBe(true); } });
it('no_mark_falls_back_to_the_flag', () => {
  const told = [NO, FAIL, TIDINGS, WALLED, MINED].flatMap((t) => Object.values(t).map((q) => q[0])), happens = Object.values(EVENTS).map((e) => e.icon), called = all('src/client', /\b(?:ui\.say|this\.say|icon|brushed)\('(\w+)'/g); expect(called.length).toBeGreaterThan(30);
  expect([...told, ...happens, ...Object.values(TOOLICON), ...Object.keys(EXTRA), ...called].filter((k) => !shown(k))).toEqual([]); expect(drawn('nothing of the kind')).toBe(false);
});

const shelf = (full = false) => { const kept = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { if (full) throw new DOMException('no room', 'QuotaExceededError'); kept.set(k, v); }, removeItem: (k: string) => kept.delete(k), key: (n: number) => [...kept.keys()][n] ?? null, get length() { return kept.size; } }); vi.stubGlobal('addEventListener', () => {}); vi.stubGlobal('removeEventListener', () => {}); vi.stubGlobal('sessionStorage', { setItem: (k: string, v: string) => kept.set(k, v) }); return kept; };
it('an_island_that_cannot_be_saved_is_told_during_play_and_over_the_title', () => {
  const kept = shelf(true), log = vi.spyOn(console, 'error').mockImplementation(() => {}), heard: { e: string; k?: unknown; why?: unknown }[] = [], link = playAlone({ diff: 'easy', seed: 5 }, (e) => heard.push(e));
  link.pause!(true); const t = heard.find((e) => e.e === 'trouble'); expect(t).toMatchObject({ k: 'save' }); expect(troubled('save', String(t!.why))).toContain('저장 공간이 가득 찼습니다'); link.close(); expect(kept.get('mulmaru.why')).toBe('unsaved'); log.mockRestore();
});
it('a_fault_in_the_rules_is_told_and_the_island_goes_on', () => {
  shelf(); const log = vi.spyOn(console, 'error').mockImplementation(() => {}), heard: { e: string; why?: unknown }[] = [], link = playAlone({ diff: 'easy', seed: 5 }, (e) => heard.push(e)), w = (link as unknown as { world: World }).world, act = vi.spyOn(w, 'act').mockImplementation(() => { throw new Error('a stone fell'); });
  link.send({ c: 'wave' }); expect(heard.at(-1)).toMatchObject({ e: 'trouble', k: 'rule', why: 'Error: a stone fell' }); act.mockRestore(); link.send({ c: 'wave' }); expect(heard.at(-1)!.e).toBe('wave'); link.close(); log.mockRestore();
});
it('an_island_whose_file_is_broken_stays_in_the_list_with_the_reason', () => { const kept = shelf(), log = vi.spyOn(console, 'error').mockImplementation(() => {}); kept.set('mulmaru.save', '{"hour":'); expect(isles()[0]).toMatchObject({ key: 'mulmaru.save', broken: expect.stringContaining('SyntaxError') }); expect(kept.get('mulmaru.save')).toBe('{"hour":'); log.mockRestore(); });
it('clothes_stay_on_with_a_reason_when_the_pack_is_full', () => {
  const w = new World(5, 'easy'), p = w.join('a', '하나'); p.bag = p.bag.map(() => ({ k: 'axe', n: 1, hp: 50 })); const worn = Object.keys(p.wear).find((s) => p.wear[s as 'body'])!; w.drain(); w.act(p.id, { c: 'off', slot: worn });
  expect(p.wear[worn as 'body']).toBeTruthy(); expect(w.drain().map((q) => q.ev)).toContainEqual(expect.objectContaining({ e: 'no', why: 'pack' }));
});
