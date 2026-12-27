import { describe, expect, it } from 'vitest';
import { josa } from '../../src/client/words.ts';
import { EVENTS, FILM, ITEMS, MOBS, STORY, TIPS } from '../../src/sim/data.ts';

describe('words', () => {
  it('fits the particle to the last sound of a name', () => {
    expect(josa('칼', '이가')).toBe('칼이'); expect(josa('도끼', '이가')).toBe('도끼가'); expect(josa('밧줄', '을를')).toBe('밧줄을'); expect(josa('횃대', '을를')).toBe('횃대를');
  });
  it('ends every item and animal name in a Korean syllable, which the particle needs', () => {
    for (const { name } of [...Object.values(ITEMS), ...Object.values(MOBS)]) expect(name).toMatch(/[가-힣]$/);
  });
  it('tells what happens on the island in whole, polite sentences', () => {
    const told = [...Object.values(EVENTS).map((e) => e.say), ...STORY.flatMap((b) => b.map.filter(Boolean) as string[]), ...STORY.find((b) => b.id === 'ship')!.page!, ...TIPS, FILM.line];
    for (const line of told) expect(line).toMatch(/(니다|십시오)\.?$/);
  });
});
