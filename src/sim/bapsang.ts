// A table laid with rice and what was put by: one meal out of the paddy, the jar and the woods. Rules in design/gdd/items-and-crafting.md.
import type { Bit, Mix } from './mix.ts';

/** What each side dish is called on the table. */
const SIDE: Record<string, string> = { kimchi: '김치', kkak: '깍두기', yeol: '열무김치', jeot: '젓갈', namul: '나물', deodeok_c: '더덕구이', fish_c: '생선구이', egg_c: '구운 알', octopus_c: '구운 낙지', gulbi: '굴비' };
const SIDES: Record<string, Bit> = {
  kimchi: { n: 1, tell: '새콤함, 입맛 돋움', food: 18, water: 4 }, kkak: { n: 1, tell: '아삭함, 입맛 돋움', food: 15, water: 6 }, yeol: { n: 1, tell: '시원함, 입맛 돋움', food: 13, water: 16 }, jeot: { n: 1, tell: '짜고 깊은 맛, 밥도둑', food: 8, water: -6 },
  namul: { n: 1, tell: '봄 향, 몸이 가벼워짐', food: 20 }, deodeok_c: { n: 1, tell: '쌉쌀하고 구수함', food: 17, warm: 6, rest: 6 }, fish_c: { n: 1, tell: '담백함, 든든함', food: 30 }, egg_c: { n: 1, tell: '부드러움', food: 13 }, octopus_c: { n: 1, tell: '기운이 돌아옴', food: 26, rest: 12 }, gulbi: { n: 1, tell: '짭조름함, 가장 든든함', food: 36, water: -4 },
};
/** The table: rice, one or two side dishes and a cold broth. */
export const BAPSANG: Mix = {
  name: '밥상', law: '', plain: { bapsang: 'bap-kimchi-0-0' },
  seats: [
    { name: '밥', spot: [0.14, 0.82, 0.4, 0.6], of: { bap: { n: 1, tell: '든든함', food: 34, warm: 8 } } },
    { name: '반찬', spot: [0.14, 0.14, 0.38, 0.42], of: SIDES },
    { name: '반찬 하나 더', free: true, spot: [0.86, 0.14, 0.62, 0.42], of: SIDES },
    { name: '국물', free: true, spot: [0.86, 0.82, 0.6, 0.6], of: { dong: { n: 1, tell: '시원함, 입맛 돋움, 배탈에 좋음', food: 8, water: 32, rest: 6, cures: ['poison'] } } },
  ],
  call: ([, a, b, c]) => `${[...new Set([a!, b!])].filter((q) => q !== '0').map((q) => SIDE[q]).join(' ')}${c === 'dong' ? ' 동치미' : ''} 밥상`,
  about: ([, a, b, c]) => `밥에 ${[...new Set([a!, b!])].filter((q) => q !== '0').map((q) => SIDE[q]).join(', ')}${c === 'dong' ? ', 동치미' : ''} 반찬을 갖추어 차린 상. ${c === 'dong' ? '동치미 국물이 시원하다.' : b !== '0' && b !== a ? '' : a === 'jeot' ? '' : ''}`.trim(),
};
