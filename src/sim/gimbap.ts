// Rice rolled in laver: a meal for the road, made without a fire. Rules in design/gdd/items-and-crafting.md.
import type { Bit, Mix } from './mix.ts';

/** What each filling is called in a roll. */
const HEART: Record<string, string> = { kimchi: '김치', namul: '나물', egg_c: '달걀', fish_c: '생선', octopus_c: '낙지' };
const HEARTS: Record<string, Bit> = {
  kimchi: { n: 1, tell: '새콤함, 빠른 회복', food: 16 }, namul: { n: 1, tell: '봄 향, 몸이 가벼워짐', food: 18 }, egg_c: { n: 1, tell: '부드러움', food: 12 }, fish_c: { n: 1, tell: '담백함, 든든함', food: 28 }, octopus_c: { n: 1, tell: '기운이 돌아옴', food: 24, rest: 12 },
};
/** The roll: rice and laver always, and one or two fillings. */
export const GIMBAP: Mix = {
  name: '김밥', law: '불 없이 말고, 가벼워서 먼 길에 좋으며 속이 효능을 정함', with: { bap: 1, gim: 2 }, plain: { gimbap: 'kimchi-0' },
  seats: [{ name: '속', spot: [0.14, 0.14, 0.4, 0.46], of: HEARTS }, { name: '속 하나 더', free: true, spot: [0.86, 0.14, 0.6, 0.46], of: HEARTS }],
  call: ([a, b]) => `${[...new Set([a!, b!])].filter((q) => q !== '0').map((q) => HEART[q]).join(' ')} 김밥`,
  about: ([a, b]) => `${[...new Set([a!, b!])].filter((q) => q !== '0').map((q) => HEART[q]).join(', ')}${b === '0' || a === b ? ' 한 가지만' : ' 두 가지를'} 넣고 김으로 단단히 만 밥. ${a === 'kimchi' || b === 'kimchi' ? '걸으면서 먹어도 국물이 새지 않는다.' : '품에 넣고 먼 길을 나서기 좋다.'}`,
};
