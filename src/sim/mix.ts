// Things made of materials one picks: tools, food, clothes. Each kind has its own rule (`law`). What goes into each seat decides how strong, how lasting
// and how filling the thing is. Rules in design/gdd/items-and-crafting.md.
// Every mixture is an item of its own, named `base-first-second-third` ('0' for an empty seat), so all that reads ITEMS
// reads it too: name, weight, blow, repair. The mixture a thing was always made of keeps the plain name.
import { BAPSANG } from './bapsang.ts';
import { GIMBAP } from './gimbap.ts';
import type { Bag } from './bag.ts';
import { DOG, GOODS, ITEMS, LASTS, MEAL, PICKLED, RECIPES, REFIT, type Item, type Recipe } from './data.ts';

/** What a material does in a seat. */
export interface Bit {
  /** How many go in. */ n: number;
  /** One or two words on its character, shown before anybody has tried it. */ tell: string;
  // Multiplied: blow, uses, pace of work, how far a bow strays, time to draw, how long a beast reels, wait for a bite, hours of burning, how often rare things bite.
  hurt?: number; uses?: number; cut?: number; sway?: number; draw?: number; stun?: number; wait?: number; burn?: number; lure?: number;
  // Added: metres of reach, seconds of bleeding, chance of one more, seconds to strike, degrees.
  reach?: number; bleed?: number; more?: number; hold?: number; glow?: number;
  /** times the breath a blow takes */ puff?: number; /** times the wear while its owner is soaked */ damp?: number;
  /** metres farther off that beasts keep from its smoke; seconds what it hits burns */ fume?: number; flame?: number;
  /** Of arrows: added to the blow, times the shots, times the straying. */ tip?: number; lasts?: number; stray?: number;
  // Food: added, but `keeps` multiplies the hours until it spoils and `long` adds hours to its lasting good.
  food?: number; water?: number; warm?: number; rest?: number; keeps?: number; long?: number; cures?: NonNullable<Item['cures']>;
  // Clothes: added (and `warm`), but `tough` multiplies how long they last.
  dry?: number; guard?: number; quiet?: number; speed?: number; /** added to the steepest rise a metre that feet still take */ climb?: number; /** degrees of heat it takes off one */ cool?: number; carry?: number; grip?: number; ease?: number; /** share added to the pace on snow */ snow?: number; /** needs nothing of `with` */ bare?: boolean; tough?: number; /** times the weight bulky goods keep */ bulk?: number;
  kg?: number;
  /** The thing it makes instead, when the material asks for another make. */ out?: string; at?: Recipe['at'];
}
export interface Seat { name: string; /** may stay empty */ free?: boolean; of: Record<string, Bit>; /** where its square lies beside the picture, and the point of the picture it belongs to, in shares */ spot: [number, number, number, number] }
/** What two materials do to each other: `tell` names it, and what it changes is written as for a material. The same `tell` in two kinds is one thing learned. */
export type Bond = Omit<Bit, 'n' | 'out' | 'at'> & { /** they spoil each other */ bad?: boolean };
export interface Mix {
  /** By 'first+second', in the order of the seats. None may lie in a plain thing: those keep their numbers. */ bonds?: Record<string, Bond>;
  name: string; seats: Seat[]; /** what each plain thing is made of */ plain: Record<string, string>; /** what a thing found but never made is counted as made of */ like?: Record<string, string>; /** mixtures everybody knew before */ known?: string[]; /** nothing about it has to be found out */ open?: boolean;
  /** The seat whose material mends it. */ fix?: number; /** goes in every time */ with?: Record<string, number>;
  /** The rule of this kind, in a line. */ law: string; /** what follows from the materials together */ rule?(p: string[], it: Item): void;
  call(p: string[]): string; about(p: string[]): string;
}

const HEADS: Record<string, [string, string]> = { stone: ['돌도끼', ''], flint: ['부싯돌 도끼', '돌보다 날카롭지만 조금 무르다.'], obsidian: ['흑요석 도끼', '잘 들지만 쉽게 깨진다.'], iron: ['쇠도끼', '날이 오래간다.'], star: ['별쇠 도끼', '좀처럼 무뎌지지 않는다.'] };
const EDGE: Record<string, string> = { stone: '돌', flint: '부싯돌', obsidian: '흑요석', iron: '쇠', star: '별쇠', bone: '뼈', shell: '조개', scrap: '고철', nails: '못', claw: '발톱' }, HAFT: Record<string, string> = { stick: '나뭇가지', bone: '뼈', plank: '널빤지', log: '통나무', boltwood: '벼락나무', baleen: '고래수염', bamboo: '대나무' }, TIE: Record<string, string> = { rope: '밧줄로', gut: '힘줄로', leather: '가죽으로' };
const MAIN: Record<string, string> = { meat: '고기', fish: '생선', crab: '게', egg: '알', snapper: '참돔', can: '통조림', razor: '맛조개', mussel: '홍합', octopus: '낙지', sora: '소라', seonggye: '성게', meongge: '멍게', muneo: '문어', herb: '쑥', naeng: '냉이', dallae: '달래', deodeok: '더덕', goguma: '고구마', muk: '도토리묵' }, MORE: Record<string, string> = { potato: '감자', mushroom: '버섯', seaweed: '미역', egg: '알', berry: '산딸기', pumpkin: '호박', rice: '쌀', jeonbok: '전복', sora_c: '소라', fish: '생선', crab: '게', meat: '고기', choco: '초콜릿', herb: '쑥', coconut: '코코넛', barley: '보리', moss: '이끼', sancho: '초피', salt: '소금', fat: '기름', cabbage: '양배추', napa: '배추', radish: '무', chili: '고추', kimchi: '김치', doen: '된장', gan: '간장', gochu: '고추장', apple: '사과', cheese: '치즈', juksun_c: '죽순', tofu: '두부', yeol: '열무김치' }, FOODS: Record<string, string> = { ...MAIN, ...MORE };
/** `word` with the ending its last sound asks for. */
const eul = (w: string) => `${w}${(w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '을' : '를'}`, listed = (l: (string | undefined)[]) => l.filter((q): q is string => !!q).join(', ');
/** Ties that several tools share. */
const TIES: Record<string, Bit> = { rope: { n: 1, tell: '흔함, 물에 강함' }, gut: { n: 2, tell: '탄력, 젖으면 빨리 닳음', uses: 1.25, cut: 1.08, puff: 0.9, damp: 1.8 }, leather: { n: 1, tell: '아주 질김, 둔함', uses: 1.4, cut: 0.92, puff: 1.12 } };
/** Bonds that hold in several kinds. */
const SHOCK: Bond = { tell: '뼈에 울려 깨지는 흑요석', uses: 0.7, bad: true }, FUSED: Bond = { tell: '한 몸처럼 맞물린 뼈', uses: 1.35 }, SPLINTER: Bond = { tell: '살 속에 남는 조각', bleed: 8 };
/** Wood the lightning has been through, as a haft. */
const BOLT = (n: number): Bit => ({ n, tell: '좀처럼 안 닳음', uses: 2, puff: 0.92, kg: -0.1 }), SKYFALL: Bond = { tell: '하늘에서 온 둘', hurt: 1.12, cut: 1.12 };
const SPRING = '탄력으로 파고드는 날', LADEN = '무게가 실린 쇠', FRAIL = '제 무게를 못 이긴 날', DOWNY = '숨을 품은 깃털', TAMED = '기름 먹어 길든 가죽', STIFF = '뻣뻣하게 굳은 천', MATTED = '송진에 엉긴 털', TIGHT = '바람이 새지 않는 털';
/** Threads of clothes. */
const THREAD = (n: number): Record<string, Bit> => ({ gut: { n, tell: '질김' }, rope: { n: 1, tell: '굵음, 빨리 해짐', tough: 0.65 } });
const AT = { head: [0.3, 0.1, 0.62, 0.3], haft: [0.84, 0.78, 0.38, 0.58], tie: [0.93, 0.44, 0.6, 0.33], more: [0.14, 0.44, 0.52, 0.4], nw: [0.14, 0.14, 0.38, 0.42], ne: [0.86, 0.14, 0.62, 0.42], sw: [0.14, 0.82, 0.4, 0.6], se: [0.86, 0.82, 0.6, 0.6] } satisfies Record<string, Seat['spot']>;
/** What a garment is cut from, said before its name. */
const CUT: Record<string, string> = { fibre: '풀', cloth: '천', leather: '가죽', fur: '모피', sail: '돛천', white_pelt: '흰 늑대 털', scale: '비늘', bone: '뼈', feather: '깃털', moss: '이끼', resin: '송진', fat: '기름', nails: '못', rope: '밧줄', stick: '나뭇가지', plank: '널빤지', gut: '힘줄', baleen: '고래수염', bamboo: '대나무', gal: '갈천', sambe: '삼베', mosi: '모시' };
/** What stands before the name of a tool with this haft. */
const GRIP: Record<string, string> = { bone: '뼈 자루 ', boltwood: '벼락나무 ' };

export const MIXES: Record<string, Mix> = {
  axe: { name: '도끼', fix: 0, law: '날카로울수록 나무가 빨리 넘어가고, 질길수록 오래감', plain: { axe: 'stone-stick-rope', iron_axe: 'iron-stick-leather', star_axe: 'star-stick-leather' },
    bonds: { 'obsidian+bone': SHOCK, 'flint+gut': { tell: SPRING, cut: 1.12 }, 'iron+bone': { tell: '묵직하게 맞물린 쇠와 뼈', hurt: 1.15 }, 'star+gut': { tell: '가볍게 튕기는 별쇠', cut: 1.15 }, 'star+boltwood': SKYFALL },
    seats: [
      { name: '날', spot: [0.3, 0.1, 0.62, 0.3], of: { stone: { n: 2, tell: '무거움' }, flint: { n: 2, tell: '날카로움', hurt: 1.29, uses: 0.78, cut: 1.12, kg: -0.2 }, obsidian: { n: 2, tell: '아주 날카로움, 잘 깨짐', hurt: 2, uses: 0.57, cut: 1.4, kg: -0.3 }, iron: { n: 2, tell: '날카로움, 질김', out: 'iron_axe' }, star: { n: 2, tell: '아주 날카로움, 거의 안 닳음', out: 'star_axe' } } },
      { name: '자루', spot: [0.84, 0.78, 0.38, 0.58], of: { stick: { n: 1, tell: '가벼움' }, bone: { n: 1, tell: '단단함', uses: 1.3, kg: 0.1 }, boltwood: BOLT(1) } },
      { name: '묶는 것', spot: [0.93, 0.44, 0.6, 0.33], of: TIES },
    ],
    call: ([h, s]) => `${GRIP[s!] ?? ''}${HEADS[h!]![0]}`, about: ([h, s, b]) => `${HAFT[s!]} 자루에 ${EDGE[h!]} 날을 ${TIE[b!]} 동여맨 도끼. ${HEADS[h!]![1]}`.trim() },
  bow: { name: '활', fix: 2, law: '덧댄 활은 세지만 천천히 당겨짐', plain: { bow: 'stick-0-gut-0' },
    bonds: { 'bone+gut': { tell: '함께 휘었다 튕기는 활', draw: 0.9 }, 'plank+iron': { tell: '쇠를 받쳐 주는 널빤지', uses: 1.25 }, 'baleen+gut': { tell: '바다와 뭍의 탄력', draw: 0.88 }, 'iron+rope': { tell: '쇠를 못 버티는 밧줄', uses: 0.65, bad: true } },
    seats: [
      { name: '활대', spot: [0.14, 0.12, 0.5, 0.29], of: { stick: { n: 3, tell: '잘 휨' }, plank: { n: 2, tell: '뻣뻣함', hurt: 1.12, uses: 1.2, draw: 1.12, kg: 0.3 } } },
      { name: '덧대기', free: true, spot: [0.9, 0.84, 0.76, 0.65], of: { bone: { n: 1, tell: '단단함', hurt: 1.25, uses: 1.2, draw: 1.25, kg: 0.2 }, iron: { n: 1, tell: '아주 단단함', hurt: 1.45, uses: 1.5, draw: 1.5, kg: 0.6, at: 'bench' }, baleen: { n: 2, tell: '세게 튕기고 가벼움', hurt: 1.4, uses: 1.6, draw: 1.05, kg: 0.1 } } },
      { name: '시위', spot: [0.14, 0.78, 0.47, 0.5], of: { gut: { n: 2, tell: '탄력' }, rope: { n: 1, tell: '늘어짐', hurt: 0.75, uses: 0.8, draw: 0.85 } } },
      { name: '손잡이', free: true, spot: [0.9, 0.14, 0.61, 0.37], of: { cloth: { n: 1, tell: '폭신함, 빨리 당겨짐', sway: 0.88, draw: 0.92 }, leather: { n: 1, tell: '미끄럽지 않음', sway: 0.75 } } },
    ],
    call: ([s, b]) => `${b === 'bone' ? '뼈를 덧댄 ' : b === 'iron' ? '쇠를 덧댄 ' : b === 'baleen' ? '고래수염 ' : ''}${s === 'plank' ? '널빤지 활' : '활'}`,
    about: ([s, b, g, h]) => `${s === 'plank' ? '널빤지를' : '나뭇가지를'} 깎아 ${g === 'rope' ? '밧줄' : '힘줄'} 시위를 건 활. ${b === 'baleen' ? '고래수염이 휘었다가 채찍처럼 되튄다.' : b !== '0' ? '세게 휘지만 당기는 데 오래 걸린다.' : g === 'rope' ? '급할 때 쓸 만하다.' : h !== '0' ? '손에 착 감긴다.' : '다루기 쉽다.'}` },
  pick: { name: '곡괭이', fix: 0, law: '뾰족하면 빨리 캐고, 묵직하면 하나 더 얻음', plain: { pick: 'stone-stick-rope', iron_pick: 'iron-stick-leather' },
    bonds: { 'bone+bone': FUSED, 'flint+gut': { tell: SPRING, cut: 1.12 }, 'flint+plank': { tell: FRAIL, uses: 0.7, bad: true }, 'iron+plank': { tell: LADEN, more: 0.12 }, 'star+bone': { tell: '손까지 울리지 않는 뼈 자루', cut: 1.1 }, 'star+boltwood': SKYFALL },
    seats: [
      { name: '촉', spot: AT.head, of: { stone: { n: 3, tell: '무거움' }, bone: { n: 3, tell: '가벼움', hurt: 0.9, uses: 0.8, cut: 1.15, kg: -0.4 }, flint: { n: 3, tell: '뾰족함, 잘 깨짐', cut: 1.35, uses: 0.6, kg: -0.2 }, iron: { n: 3, tell: '단단함, 오래감', out: 'iron_pick' }, star: { n: 2, tell: '바위를 가름, 거의 안 닳음', hurt: 1.7, uses: 4, cut: 1.4, more: 0.3, kg: -0.3, out: 'iron_pick' } } },
      { name: '자루', spot: AT.haft, of: { stick: { n: 2, tell: '가벼움' }, bone: { n: 2, tell: '단단함', uses: 1.3, kg: 0.2 }, plank: { n: 1, tell: '묵직함', more: 0.25, cut: 0.92, kg: 0.6 }, boltwood: BOLT(1) } },
      { name: '묶는 것', spot: AT.tie, of: TIES },
    ],
    call: ([h, s]) => `${s === 'plank' ? '묵직한 ' : GRIP[s!] ?? ''}${h === 'iron' ? '쇠곡괭이' : `${EDGE[h!]}곡괭이`}`, about: ([h, s, b]) => `${HAFT[s!]} 자루에 ${EDGE[h!]} 촉을 ${TIE[b!]} 동여맨 곡괭이. ${s === 'plank' ? '한 번에 크게 떨어져 나온다.' : h === 'flint' ? '바위에 잘 박히지만 금세 이가 나간다.' : ''}`.trim() },
  spear: { name: '창', fix: 0, law: '긴 자루는 멀리 닿고, 미늘은 피를 흘리게 함', plain: { spear: 'flint-stick-rope-0', glass_spear: 'obsidian-stick-gut-0', iron_spear: 'iron-stick-leather-0', star_spear: 'star-stick-gut-0' },
    bonds: { 'obsidian+bone': SHOCK, 'bone+bone': FUSED, 'flint+gut': { tell: SPRING, hurt: 1.12 }, 'iron+plank': { tell: LADEN, hurt: 1.12 }, 'bone+shell': SPLINTER, 'star+boltwood': SKYFALL },
    seats: [
      { name: '촉', spot: [0.72, 0.08, 0.73, 0.21], of: { flint: { n: 1, tell: '날카로움' }, bone: { n: 1, tell: '무딤, 잘 안 부러짐', hurt: 0.85, uses: 1.35 }, obsidian: { n: 2, tell: '아주 날카로움, 잘 깨짐', out: 'glass_spear' }, iron: { n: 2, tell: '깊이 박힘, 질김', out: 'iron_spear' }, star: { n: 2, tell: '아주 날카로움, 거의 안 닳음', out: 'star_spear' } } },
      { name: '자루', spot: [0.72, 0.82, 0.36, 0.68], of: { stick: { n: 2, tell: '가벼움' }, plank: { n: 2, tell: '길고 무거움', reach: 0.7, uses: 1.1, kg: 0.7 }, bone: { n: 3, tell: '짧고 단단함', reach: -0.5, hurt: 1.12, uses: 1.4, kg: 0.2 }, boltwood: BOLT(2) } },
      { name: '묶는 것', spot: [0.9, 0.46, 0.66, 0.31], of: TIES },
      { name: '미늘', free: true, spot: [0.24, 0.2, 0.69, 0.27], of: { shell: { n: 3, tell: '살을 찢음', bleed: 10 }, nails: { n: 4, tell: '깊이 걸림', bleed: 22, uses: 0.9 }, claw: { n: 1, tell: '움켜 찢음', hurt: 1.12, bleed: 45 } } },
    ],
    call: ([h, s, , m]) => `${m === 'claw' ? '발톱 달린 ' : m !== '0' ? '미늘 달린 ' : ''}${s === 'plank' ? '긴 ' : s === 'boltwood' ? '벼락나무 ' : ''}${({ flint: '창', bone: '뼈창', obsidian: '흑요석 창', iron: '쇠창', star: '별쇠 창' } as Record<string, string>)[h!]}`, about: ([h, s, b, m]) => `${HAFT[s!]} 자루에 ${EDGE[h!]} 촉을 ${TIE[b!]} 묶은 창. ${m !== '0' ? '박히면 상처가 벌어져 피가 멎지 않는다.' : s === 'plank' ? '멀찍이 서서 찌를 수 있다.' : s === 'bone' ? '짧아서 바짝 다가서야 한다.' : ''}`.trim() },
  knife: { name: '칼', fix: 0, law: '잘 드는 칼은 손질이 빠르고 한 점 더 얻음', plain: { knife: 'flint-stick-fibre', iron_knife: 'iron-bone-leather' },
    bonds: { 'obsidian+bone': SHOCK, 'obsidian+leather': { tell: '칼끝까지 닿는 손맛', more: 0.15 }, 'shell+cloth': { tell: '젖은 손에도 붙는 칼', cut: 1.15 }, 'claw+leather': { tell: '손과 한 몸이 된 발톱', hurt: 1.15 } },
    seats: [
      { name: '날', spot: [0.4, 0.08, 0.66, 0.28], of: { flint: { n: 1, tell: '날카로움' }, shell: { n: 3, tell: '얇음, 금방 닳음', hurt: 0.7, uses: 0.6, cut: 1.12, kg: -0.1 }, obsidian: { n: 1, tell: '아주 날카로움, 잘 깨짐', hurt: 1.5, uses: 0.62, cut: 1.5, more: 0.3 }, iron: { n: 1, tell: '날카로움, 질김', out: 'iron_knife' }, claw: { n: 1, tell: '휘어서 깊이 찢음', hurt: 1.6, uses: 0.8, bleed: 18, out: 'iron_knife' }, star: { n: 1, tell: '아주 날카로움, 거의 안 닳음', hurt: 1.9, uses: 3.5, cut: 1.35, more: 0.35, out: 'iron_knife' } } },
      { name: '자루', spot: [0.76, 0.82, 0.31, 0.7], of: { stick: { n: 1, tell: '가벼움' }, bone: { n: 1, tell: '단단함', uses: 1.25 } } },
      { name: '감는 것', spot: [0.12, 0.42, 0.36, 0.62], of: { fibre: { n: 2, tell: '거침' }, cloth: { n: 1, tell: '손에 붙음, 빠름', cut: 1.15 }, leather: { n: 1, tell: '질김, 오래감', cut: 1.05, uses: 1.3 } } },
    ],
    call: ([h, s]) => `${s === 'bone' ? '뼈 자루 ' : ''}${({ flint: '부싯돌 칼', shell: '조개 칼', obsidian: '흑요석 칼', iron: '쇠칼', claw: '발톱 칼', star: '별쇠 칼' } as Record<string, string>)[h!]}`, about: ([h, s, w]) => `${HAFT[s!]} 자루에 ${EDGE[h!]} 날을 끼우고 ${CUT[w!]}${w === 'fibre' ? '섬유로' : w === 'cloth' ? '으로' : '으로'} 감은 칼. ${h === 'obsidian' ? '종잇장처럼 얇게 저며, 버리는 살점이 없다.' : h === 'shell' ? '얇게 갈아 급할 때 쓴다.' : h === 'claw' ? '한 번 걸리면 살을 끌고 나온다.' : h === 'star' ? '뼈에 닿아도 이가 나가지 않는다.' : ''}`.trim() },
  club: { name: '몽둥이', fix: 0, law: '무거울수록 맞은 짐승이 오래 비틀거림', plain: { club: 'stick-stone-rope' },
    bonds: { 'log+iron': { tell: '머리로 쏠린 무게', stun: 1.2 }, 'bone+nails': { tell: '뼈에 깊이 박힌 못', bleed: 8 }, 'stick+iron': { tell: '쇠를 못 버티는 가지', uses: 0.75, bad: true } },
    seats: [
      { name: '몸통', spot: AT.haft, of: { stick: { n: 3, tell: '가벼움' }, bone: { n: 3, tell: '단단함', hurt: 1.1, uses: 1.4 }, log: { n: 1, tell: '굵고 무거움', hurt: 1.25, stun: 1.3, kg: 1.6 } } },
      { name: '머리', spot: AT.head, of: { stone: { n: 1, tell: '묵직함' }, nails: { n: 6, tell: '박혀서 찢음', hurt: 1.35, stun: 0.85, bleed: 12, kg: -0.4 }, iron: { n: 1, tell: '아주 묵직함', hurt: 1.5, stun: 1.35, uses: 1.7, kg: 0.4, at: 'bench' } } },
      { name: '묶는 것', spot: AT.tie, of: TIES },
    ],
    call: ([s, h]) => `${h === 'nails' ? '못 박은 ' : h === 'iron' ? '쇠뭉치 ' : ''}${s === 'log' ? '통나무 ' : s === 'bone' ? '뼈 ' : ''}몽둥이`, about: ([s, h, b]) => `${HAFT[s!]} 끝에 ${eul(EDGE[h!]!)} ${h === 'nails' ? '박고' : '얹고'} ${TIE[b!]} 조인 몽둥이. ${h === 'nails' ? '맞은 자리에서 피가 난다.' : s === 'log' || h === 'iron' ? '제대로 맞으면 맹수도 주저앉는다.' : ''}`.trim() },
  shovel: { name: '삽', fix: 1, law: '날이 얇고 단단할수록 빨리 파냄', plain: { shovel: 'stone-stick-rope' },
    bonds: { 'shell+plank': { tell: FRAIL, uses: 0.75, bad: true }, 'scrap+bone': { tell: '흔들림 없는 이음새', uses: 1.25 }, 'iron+plank': { tell: LADEN, cut: 1.15 } },
    seats: [
      { name: '날', spot: AT.head, of: { stone: { n: 1, tell: '두꺼움' }, shell: { n: 4, tell: '얇음, 잘 깨짐', cut: 1.25, uses: 0.6, kg: -0.4 }, scrap: { n: 2, tell: '얇은 쇠', cut: 1.55, uses: 1.5 }, iron: { n: 2, tell: '단단함, 오래감', hurt: 1.4, cut: 2, uses: 3, kg: 0.2, at: 'bench' } } },
      { name: '자루', spot: AT.haft, of: { stick: { n: 2, tell: '가벼움' }, bone: { n: 2, tell: '단단함', uses: 1.3 }, plank: { n: 1, tell: '힘이 잘 실림', cut: 1.12, kg: 0.5 }, boltwood: BOLT(1) } },
      { name: '묶는 것', spot: AT.tie, of: TIES },
    ],
    call: ([h, s]) => `${GRIP[s!] ?? ''}${EDGE[h!]}삽`, about: ([h, s, b]) => `${HAFT[s!]} 자루에 ${EDGE[h!]} 날을 ${TIE[b!]} 묶은 삽. ${h === 'shell' ? '모래는 잘 떠내지만 돌에 약하다.' : h === 'scrap' || h === 'iron' ? '굳은 땅에도 쑥 들어간다.' : ''}`.trim() },
  rod: { name: '낚싯대', fix: 1, law: '줄과 바늘은 입질을 앞당기고, 찌는 챌 틈을 늘림', plain: { rod: 'stick-rope-bone-0' }, known: ['rod-stick-rope-nails-0'],
    bonds: { 'gut+shell': { tell: '물결에 흔들리는 반짝임', wait: 0.88 }, 'plank+gut': { tell: '뻣뻣한 대에 쓸리는 힘줄', uses: 0.8, bad: true }, 'nails+pearl': { tell: '단단히 물린 진주', lure: 1.25 } },
    seats: [
      { name: '대', spot: [0.8, 0.2, 0.62, 0.34], of: { stick: { n: 2, tell: '잘 휨' }, plank: { n: 1, tell: '뻣뻣함, 튼튼함', hold: -0.3, uses: 1.6, kg: 0.3 }, bone: { n: 3, tell: '가늘고 단단함', uses: 1.3 }, baleen: { n: 2, tell: '끝까지 휘고 안 부러짐', hold: 0.6, uses: 2.4, lure: 1.3 }, bamboo: { n: 2, tell: '길고 낭창함', hold: 0.35, uses: 1.35, wait: 0.95 } } },
      { name: '줄', spot: [0.14, 0.5, 0.35, 0.67], of: { rope: { n: 1, tell: '굵어서 눈에 띔' }, gut: { n: 2, tell: '가늘어서 안 보임', wait: 0.78 } } },
      { name: '바늘', spot: [0.82, 0.8, 0.34, 0.71], of: { bone: { n: 1, tell: '뭉툭함' }, nails: { n: 1, tell: '날카로움', hold: 0.3 }, shell: { n: 2, tell: '반짝임, 약함', wait: 0.85, uses: 0.75 } } },
      { name: '찌', free: true, spot: [0.24, 0.16, 0.39, 0.62], of: { feather: { n: 2, tell: '입질이 잘 보임', hold: 0.7 }, pearl: { n: 1, tell: '귀한 것을 부름', lure: 2.2 } } },
    ],
    call: ([s, l, h, f]) => `${s === 'baleen' ? '고래수염 ' : s === 'bamboo' ? '대나무 ' : ''}${f === 'pearl' ? '진주 ' : f === 'feather' ? '깃털 찌 ' : ''}${l === 'gut' ? '힘줄 ' : h === 'shell' ? '조개 바늘 ' : ''}낚싯대`, about: ([s, l, h, f]) => `${HAFT[s!]} 대에 ${CUT[l!]} 줄과 ${EDGE[h!]} 바늘을 맨 낚싯대. ${f === 'pearl' ? '진주 빛에 깊은 데 사는 것들이 올라온다.' : f === 'feather' ? '깃털이 까딱하면 챌 때를 안다.' : s === 'baleen' ? '큰 놈이 버텨도 휘기만 한다.' : s === 'bamboo' ? '낭창하게 휘어 작은 입질도 손에 온다.' : ''}`.trim() },
  arrow: { name: '화살', law: '깃은 곧게 날게 하고, 촉은 깊이 박히게 함', plain: { arrow: 'stick-flint-feather-0', iron_arrow: 'stick-iron-feather-0' },
    bonds: { 'plank+feather': { tell: '바람을 가르는 곧은 대', stray: 0.8 }, 'bone+shell': SPLINTER, 'obsidian+gut': { tell: '깨져도 붙어 있는 촉', lasts: 1.4 } },
    seats: [
      { name: '대', spot: [0.5, 0.86, 0.48, 0.5], of: { stick: { n: 2, tell: '가벼움' }, plank: { n: 1, tell: '곧음', stray: 0.7, lasts: 1.2 }, bamboo: { n: 1, tell: '곧고 가벼움, 잘 쪼개짐', stray: 0.75, lasts: 0.8 } } },
      { name: '촉', spot: [0.86, 0.2, 0.73, 0.53], of: { flint: { n: 1, tell: '날카로움' }, bone: { n: 1, tell: '무딤, 오래감', tip: -4, lasts: 1.6 }, nails: { n: 4, tell: '가늘고 깊이 박힘', tip: 6, lasts: 1.2 }, obsidian: { n: 1, tell: '아주 날카로움, 잘 깨짐', tip: 14, lasts: 0.4 }, iron: { n: 1, tell: '깊이 박힘, 질김', out: 'iron_arrow' }, star: { n: 1, tell: '뼈까지 뚫음, 닳지 않음', tip: 12, lasts: Infinity, out: 'iron_arrow' } } },
      { name: '깃', spot: [0.14, 0.2, 0.25, 0.41], of: { feather: { n: 2, tell: '곧게 낢' }, cloth: { n: 1, tell: '조금 흔들림', stray: 1.35 }, fibre: { n: 4, tell: '많이 흔들림', stray: 1.7 } } },
      { name: '덧대기', free: true, spot: [0.86, 0.78, 0.68, 0.56], of: { shell: { n: 2, tell: '살을 찢음', bleed: 16 }, gut: { n: 1, tell: '촉이 안 빠짐', lasts: 1.5 }, sulfur: { n: 1, tell: '날아가 불을 붙임', flame: 7, lasts: 0.4 } } },
    ],
    call: ([, h, , x]) => `${x === 'shell' ? '미늘 달린 ' : ''}${(x === 'sulfur' ? { flint: '불화살', bone: '뼈촉 불화살', nails: '못촉 불화살', obsidian: '흑요석 불화살', iron: '쇠촉 불화살', star: '별쇠 불화살' } as Record<string, string> : { flint: '화살', bone: '뼈촉 화살', nails: '못촉 화살', obsidian: '흑요석 화살', iron: '쇠촉 화살', star: '별쇠 화살' } as Record<string, string>)[h!]}`, about: ([s, h, f, x]) => `${s === 'plank' ? '널빤지를 곧게 켜' : s === 'bamboo' ? '대나무를 가늘게 쪼개' : '나뭇가지를 다듬어'} ${EDGE[h!]} 촉과 ${CUT[f!]} 깃을 단 화살. ${x === 'sulfur' ? '유황이 타올라 맞은 짐승은 겁에 질려 달아난다.' : x === 'shell' ? '빠지면서 상처를 벌린다.' : f === 'fibre' ? '멀리서는 어디로 갈지 모른다.' : h === 'obsidian' ? '깊이 베지만 한두 번이면 깨진다.' : ''}`.trim() },
  torch: { name: '횃불', fix: 2, law: '천과 기름은 오래 타고, 숯은 더 뜨거움', plain: { torch: 'stick-fibre-resin' },
    bonds: { 'sail+resin': { tell: '송진을 머금은 돛천', burn: 1.2 }, 'bone+charcoal': { tell: '숯을 받치는 뼈', burn: 1.2 }, 'fibre+fat': { tell: '기름이 흘러내리는 풀', burn: 0.8, bad: true } },
    seats: [
      { name: '대', spot: AT.haft, of: { stick: { n: 1, tell: '함께 탐' }, bone: { n: 1, tell: '타지 않고 남음' }, boltwood: { n: 1, tell: '속불이 오래감', burn: 1.9, glow: 1 } } },
      { name: '심지', spot: AT.head, of: { fibre: { n: 4, tell: '빨리 탐' }, cloth: { n: 1, tell: '오래 탐', burn: 1.5 }, sail: { n: 1, tell: '아주 오래 탐', burn: 2.4, kg: 0.2 } } },
      { name: '먹이는 것', spot: AT.tie, of: { resin: { n: 1, tell: '밝음' }, fat: { n: 1, tell: '천천히 탐', burn: 1.5, glow: -1 }, dongbaek: { n: 1, tell: '맑은 불, 그을음 없이 오래 탐', burn: 1.8 }, charcoal: { n: 3, tell: '뜨거움', glow: 4, burn: 0.8 }, sulfur: { n: 2, tell: '매운 연기, 맹수가 물러섬', fume: 7, burn: 1.1 } } },
    ],
    call: ([s, w, o]) => `${GRIP[s!] ?? ''}${w === 'sail' ? '돛천 ' : w === 'cloth' ? '천 ' : ''}${o === 'charcoal' ? '숯불 횃불' : o === 'fat' ? '기름 횃불' : o === 'dongbaek' ? '동백기름 횃불' : o === 'sulfur' ? '유황 횃불' : '횃불'}`, about: ([s, w, o]) => `${HAFT[s!]}에 ${w === 'fibre' ? '풀을' : eul(CUT[w!]!)} 감고 ${o === 'charcoal' ? '숯을' : o === 'fat' ? '기름을' : o === 'dongbaek' ? '동백기름을' : o === 'sulfur' ? '유황을' : '송진을'} 먹인 횃불. ${o === 'sulfur' ? '매운 연기에 곰도 물러선다.' : ''}${o === 'sulfur' ? '' : s === 'bone' ? '다 타도 뼈는 건진다.' : s === 'boltwood' ? '벼락 맞은 속불이 좀처럼 꺼지지 않는다.' : o === 'charcoal' ? '들고만 있어도 몸이 녹는다.' : w === 'sail' ? '밤새 걸을 만큼 오래 탄다.' : ''}`.trim() },
  soup: { name: '국', law: '국물이 목마름과 추위까지 달램', plain: { soup: 'water-meat-mushroom-0', stew: 'water-meat-potato-salt' }, known: ['soup-water-fish-0-seaweed', 'soup-water-seonggye-0-seaweed'],
    seats: [
      { name: '국물', spot: [0.14, 0.14, 0.3, 0.48], of: { water: { n: 1, tell: '맑음', water: 22 }, coconut: { n: 1, tell: '달큼함', water: 26, food: 10 } } },
      { name: '건더기', spot: [0.86, 0.14, 0.62, 0.46], of: { meat: { n: 1, tell: '푸짐함', food: 32 }, fish: { n: 1, tell: '담백함', food: 30 }, crab: { n: 1, tell: '시원함', food: 22, water: 6 }, egg: { n: 2, tell: '부드러움', food: 22, warm: 4 }, snapper: { n: 1, tell: '귀한 맛', food: 58 }, razor: { n: 3, tell: '쫄깃하고 달큼함', food: 26, water: 3 }, mussel: { n: 4, tell: '국물이 뽀얗고 시원함', food: 24, water: 6 }, octopus: { n: 1, tell: '기운이 돌아옴', food: 30, rest: 12 }, sora: { n: 2, tell: '쫄깃하고 시원함', food: 25, water: 3 }, seonggye: { n: 3, tell: '달고 깊은 바다 맛', food: 26, rest: 8 }, naeng: { n: 4, tell: '봄 향, 몸이 가벼워짐', food: 18, water: 4 }, herb: { n: 4, tell: '쌉쌀함, 속이 따뜻해짐', food: 14, warm: 8 }, dallae: { n: 4, tell: '알싸함', food: 16, warm: 4 } } },
      { name: '더 넣기', free: true, spot: [0.14, 0.82, 0.4, 0.55], of: { potato: { n: 2, tell: '걸쭉함', food: 16, warm: 6 }, mushroom: { n: 2, tell: '향긋함', food: 10 }, cabbage: { n: 1, tell: '달큼하고 시원함', food: 12, water: 6 }, napa: { n: 1, tell: '구수함', food: 13, water: 6 }, tofu: { n: 1, tell: '부드럽고 든든함', food: 16 }, radish: { n: 1, tell: '맑고 시원함, 배탈에 좋음', food: 10, water: 9, cures: ['poison'] } } },
      { name: '간', free: true, spot: [0.86, 0.82, 0.56, 0.55], of: { seaweed: { n: 2, tell: '바다 맛', food: 12 }, salt: { n: 1, tell: '짭짤함', food: 4 }, doen: { n: 1, tell: '구수함', food: 8, rest: 6 } } },
    ],
    call: ([w, m, x, s]) => `${w === 'coconut' ? '코코넛 ' : ''}${MAIN[m!]}${s === 'doen' ? `${MORE[x!] ? ` ${MORE[x!]}` : ''} 된장국` : MORE[x!] ? ` ${MORE[x!]}국` : s === 'seaweed' ? ' 미역국' : '국'}`,
    about: ([w, m, x, s]) => { const l = [MAIN[m!]!, MORE[x!], MORE[s!]].filter((q): q is string => !!q); return `${w === 'coconut' ? '코코넛 물에' : '맑은 물에'} ${l.join(', ')}${(l.at(-1)!.charCodeAt(l.at(-1)!.length - 1) - 0xac00) % 28 ? '을' : '를'} 넣고 푹 끓인 국.${s === 'salt' ? ' 간이 딱 맞는다.' : x === 'potato' ? ' 걸쭉해서 속이 든든하다.' : ' 몸속까지 데운다.'}`; } },
  skewer: { name: '꼬치', law: '많이 꿸수록 배부르고, 소금을 치면 오래감', with: { stick: 1 }, plain: { skewer: 'meat-mushroom-0-0' },
    seats: [
      { name: '첫째', spot: [0.86, 0.14, 0.57, 0.52], of: { meat: { n: 1, tell: '육즙', food: 36 }, fish: { n: 1, tell: '담백함', food: 30 }, crab: { n: 1, tell: '짭조름함', food: 22 }, snapper: { n: 1, tell: '귀한 맛', food: 60 }, razor: { n: 3, tell: '쫄깃하고 달큼함', food: 24, water: 3 }, octopus: { n: 1, tell: '기운이 돌아옴', food: 28, rest: 12 } } },
      { name: '둘째', free: true, spot: [0.14, 0.14, 0.37, 0.44], of: { mushroom: { n: 2, tell: '향긋함', food: 12 }, potato: { n: 1, tell: '포슬함', food: 14, warm: 4 }, egg: { n: 1, tell: '부드러움', food: 10 }, seaweed: { n: 2, tell: '바다 맛', food: 7 } } },
      { name: '셋째', free: true, spot: [0.14, 0.82, 0.47, 0.54], of: { mushroom: { n: 2, tell: '향긋함', food: 12 }, potato: { n: 1, tell: '포슬함', food: 14, warm: 4 }, berry: { n: 4, tell: '새콤함', food: 9, water: 5 }, pumpkin: { n: 1, tell: '달큼함', food: 18, water: 4 } } },
      { name: '바르기', free: true, spot: AT.se, of: { salt: { n: 1, tell: '짭짤함, 오래감', food: 4, water: -5, keeps: 1.8 }, fat: { n: 1, tell: '고소함', food: 9, warm: 8 } } },
    ],
    call: ([a, b, c]) => `${[MAIN[a!], MORE[b!], c === b ? '' : MORE[c!]].filter(Boolean).join(' ')} 꼬치`, about: ([a, b, c, s]) => `${eul(listed([MAIN[a!], MORE[b!], c === b ? undefined : MORE[c!]]))} 가지에 꿰어 구운 꼬치. ${b !== '0' && c !== '0' && b !== c ? '한 입마다 맛이 다르다.' : s === 'fat' ? '기름이 불에 떨어질 때마다 냄새가 퍼진다.' : s === 'salt' ? '소금을 쳐서 며칠은 거뜬하다.' : '불가에 둘러앉아 들고 먹는다.'}` },
  fries: { name: '튀김', law: '옷을 입히면 더 배부름', with: { fat: 1 }, plain: { fries: 'potato-0-salt' },
    seats: [
      { name: '튀길 것', spot: AT.nw, of: { potato: { n: 3, tell: '포슬함', food: 40 }, fish: { n: 1, tell: '담백함', food: 34 }, crab: { n: 1, tell: '짭조름함', food: 28 }, snapper: { n: 1, tell: '귀한 맛', food: 62 }, meat: { n: 1, tell: '육즙', food: 40 }, mushroom: { n: 3, tell: '향긋함', food: 26 }, pumpkin: { n: 1, tell: '달큼함', food: 24, water: 4 }, seaweed: { n: 3, tell: '파삭함', food: 14 }, razor: { n: 3, tell: '쫄깃하고 달큼함', food: 28, water: 3 }, octopus: { n: 1, tell: '기운이 돌아옴', food: 34, rest: 12 } } },
      { name: '튀김옷', free: true, spot: AT.ne, of: { barley: { n: 4, tell: '바삭함', food: 14 }, egg: { n: 1, tell: '폭신함', food: 9 } } },
      { name: '곁들임', free: true, spot: AT.se, of: { salt: { n: 1, tell: '짭짤함', food: 4 }, sancho: { n: 1, tell: '얼얼함', warm: 10 }, berry: { n: 3, tell: '새콤함', food: 5, water: 5 } } },
    ],
    call: ([a, b, c]) => `${b === 'barley' ? '바삭한 ' : b === 'egg' ? '폭신한 ' : ''}${c === 'sancho' ? '초피 ' : c === 'berry' ? '산딸기 ' : ''}${FOODS[a!]}튀김`, about: ([a, b, c]) => `${eul(FOODS[a!]!)} ${b === '0' ? '' : `${FOODS[b!]} 옷을 입혀 `}기름에 튀겼다. ${c === 'sancho' ? '혀끝이 얼얼해 자꾸 손이 간다.' : c === 'berry' ? '새콤한 즙이 느끼함을 잡는다.' : b !== '0' ? '베어 물면 껍질이 부서진다.' : '식기 전에 집어 먹는다.'}` },
  saute: { name: '볶음', law: '보리를 넣으면 볶음밥이 됨', plain: { saute: 'meat-potato-salt' },
    seats: [
      { name: '볶을 것', spot: AT.nw, of: { meat: { n: 1, tell: '푸짐함', food: 40 }, egg: { n: 2, tell: '부드러움', food: 28 }, fish: { n: 1, tell: '담백함', food: 32 }, crab: { n: 1, tell: '짭조름함', food: 28 }, snapper: { n: 1, tell: '귀한 맛', food: 60 }, can: { n: 1, tell: '짭짤한 햄', food: 38 }, razor: { n: 3, tell: '쫄깃하고 달큼함', food: 30, water: 3 }, octopus: { n: 1, tell: '기운이 돌아옴', food: 38, rest: 12 } } },
      { name: '함께 볶기', free: true, spot: AT.ne, of: { potato: { n: 2, tell: '포슬함', food: 24 }, mushroom: { n: 2, tell: '향긋함', food: 14 }, cabbage: { n: 1, tell: '아삭함', food: 18, water: 4 }, napa: { n: 1, tell: '아삭함', food: 17, water: 5 }, barley: { n: 5, tell: '고슬함', food: 22 }, seaweed: { n: 2, tell: '바다 맛', food: 9 }, pumpkin: { n: 1, tell: '달큼함', food: 20, water: 4 }, juksun_c: { n: 1, tell: '아삭하고 담백함', food: 19, water: 3 } } },
      { name: '맛내기', free: true, spot: AT.se, of: { salt: { n: 1, tell: '짭짤함', food: 4 }, fat: { n: 1, tell: '고소함', food: 12, warm: 6 }, sancho: { n: 1, tell: '얼얼함', warm: 10 }, chili: { n: 2, tell: '칼칼함', warm: 12 }, kimchi: { n: 2, tell: '새콤하고 칼칼함', food: 18, warm: 6 }, gan: { n: 1, tell: '짭짤하고 감칠맛', food: 9 }, gochu: { n: 1, tell: '맵고 달큼함', food: 9, warm: 12 } } },
    ],
    call: ([a, b, c]) => `${c === 'sancho' ? '초피 ' : c === 'chili' ? '매콤한 ' : c === 'kimchi' ? '김치 ' : c === 'gan' ? '간장 ' : c === 'gochu' ? '고추장 ' : ''}${b === 'barley' ? `${MAIN[a!]} 볶음밥` : a === 'egg' ? `${b === '0' ? '' : `${FOODS[b!]} `}알부침` : `${MAIN[a!]}${b === '0' ? '' : ` ${FOODS[b!]}`} 볶음`}`, about: ([a, b, c]) => `${eul(listed([MAIN[a!], b === '0' ? undefined : FOODS[b!]]))} 달군 팬에 ${a === 'egg' && b !== 'barley' ? '부쳤다' : '볶았다'}. ${b === 'barley' ? '바닥에 눌은 것이 제일 맛있다.' : c === 'fat' ? '기름이 돌아 윤이 난다.' : c === 'sancho' ? '한 입마다 입안이 얼얼하다.' : c === 'chili' ? '한 입마다 입안이 화끈하다.' : c === 'kimchi' ? '김치가 눌어붙어 새콤하고 고소하다.' : c === 'gan' ? '간장이 눌어 짭짤하고 윤이 난다.' : c === 'gochu' ? '맵고 달큼한 장이 겉에 착 붙었다.' : '불 냄새가 살짝 배었다.'}` },
  hotpot: { name: '탕', law: '한 번에 세 그릇, 효능이 가장 오래감', known: ['hotpot-fish-radish-chili', 'hotpot-fish-radish-doen'], with: { water: 3 }, plain: { hotpot: 'fish-potato-sancho' },
    seats: [
      { name: '건더기', spot: AT.nw, of: { fish: { n: 2, tell: '시원함', food: 24 }, crab: { n: 2, tell: '깊은 맛', food: 20, water: 4 }, snapper: { n: 1, tell: '귀한 맛', food: 34 }, meat: { n: 2, tell: '푸짐함', food: 28 }, razor: { n: 3, tell: '쫄깃하고 달큼함', food: 20, water: 3 }, mussel: { n: 4, tell: '국물이 뽀얗고 시원함', food: 19, water: 5 }, octopus: { n: 1, tell: '기운이 돌아옴', food: 26, rest: 12 } } },
      { name: '채소', free: true, spot: AT.ne, of: { potato: { n: 3, tell: '걸쭉함', food: 16 }, mushroom: { n: 3, tell: '향긋함', food: 10 }, cabbage: { n: 1, tell: '달큼하고 시원함', food: 10, water: 6 }, napa: { n: 1, tell: '구수함', food: 12, water: 5 }, tofu: { n: 2, tell: '부드럽고 든든함', food: 14 }, radish: { n: 2, tell: '맑고 시원함, 배탈에 좋음', food: 13, water: 8, cures: ['poison'] }, kimchi: { n: 3, tell: '새콤하고 칼칼함', food: 18, warm: 6 }, pumpkin: { n: 1, tell: '달큼함', food: 11 }, seaweed: { n: 3, tell: '바다 맛', food: 9 } } },
      { name: '양념', free: true, spot: AT.se, of: { chili: { n: 3, tell: '칼칼함, 땀이 남', warm: 14, food: 2 }, doen: { n: 2, tell: '구수함', food: 9, rest: 8 }, gochu: { n: 1, tell: '맵고 걸쭉함', food: 8, warm: 13 }, sancho: { n: 2, tell: '얼얼함', warm: 10 }, salt: { n: 2, tell: '짭짤함', food: 4 }, coconut: { n: 1, tell: '달큼함', food: 5, water: 8 } } },
    ],
    call: ([a, b, c]) => a === 'octopus' && b === 'radish' && (c === '0' || c === 'salt') ? '연포탕' : `${c === 'coconut' ? '코코넛 ' : ''}${b !== 'kimchi' ? '' : c === 'chili' ? '얼큰한 ' : c === 'doen' ? '구수한 ' : c === 'gochu' ? '걸쭉한 ' : c === 'sancho' ? '초피 ' : c === 'salt' ? '짭짤한 ' : ''}${MAIN[a!]}${b === '0' ? '' : ` ${FOODS[b!]}`}${b === 'kimchi' ? '찌개' : c === 'doen' ? ' 된장찌개' : c === 'gochu' ? ' 고추장찌개' : c === 'chili' ? ' 매운탕' : c === 'sancho' ? ' 초피탕' : c === 'coconut' ? ' 전골' : ' 맑은탕'}`, about: ([a, b, c]) => `${eul(listed([MAIN[a!], b === '0' ? undefined : FOODS[b!]]))} 솥에 안쳐 세 그릇을 끓였다. ${c === 'doen' ? '구수한 냄새가 멀리까지 간다.' : c === 'gochu' ? '국물이 걸쭉하고 매워 밥 생각이 난다.' : c === 'chili' ? '국물이 칼칼해 이마에 땀이 맺힌다.' : c === 'sancho' ? '혀가 저릴 만큼 얼얼하다.' : b === 'kimchi' ? '새콤한 국물에 자꾸 숟가락이 간다.' : c === 'coconut' ? '국물이 달고 뽀얗다.' : '국물이 맑고 시원하다.'}` },
  braise: { name: '조림', law: '소금에 조리면 두 배로 오래감', with: { water: 1 }, plain: { braise: 'fish-potato-salt' },
    seats: [
      { name: '조릴 것', spot: AT.nw, of: { fish: { n: 2, tell: '담백함', food: 28 }, meat: { n: 2, tell: '푸짐함', food: 34 }, crab: { n: 2, tell: '짭조름함', food: 22 }, egg: { n: 4, tell: '쫀득함', food: 24 }, snapper: { n: 1, tell: '귀한 맛', food: 36 }, razor: { n: 3, tell: '쫄깃하고 달큼함', food: 23, water: 3 }, octopus: { n: 1, tell: '기운이 돌아옴', food: 30, rest: 12 } } },
      { name: '함께 조리기', free: true, spot: AT.ne, of: { potato: { n: 3, tell: '포슬함', food: 16 }, pumpkin: { n: 1, tell: '달큼함', food: 13 }, radish: { n: 2, tell: '양념이 속까지 배어듦', food: 15, water: 5 }, mushroom: { n: 3, tell: '향긋함', food: 11 }, seaweed: { n: 3, tell: '바다 맛', food: 9 } } },
      { name: '조림장', spot: AT.se, of: { salt: { n: 2, tell: '짭짤함, 오래감', food: 2, keeps: 2 }, berry: { n: 5, tell: '새콤달콤함', food: 6, rest: 6 }, sancho: { n: 2, tell: '얼얼함', warm: 10 }, chili: { n: 3, tell: '칼칼함', warm: 13 }, gan: { n: 1, tell: '짭짤하고 감칠맛, 오래감', food: 9, keeps: 2 }, gochu: { n: 1, tell: '맵고 달큼함', food: 9, warm: 12 } } },
    ],
    call: ([a, b, c]) => `${c === 'gan' ? '간장 ' : c === 'gochu' ? '고추장 ' : c === 'berry' ? '달콤한 ' : c === 'sancho' ? '초피 ' : c === 'chili' ? '매운 ' : ''}${MAIN[a!]}${b === '0' ? '' : ` ${FOODS[b!]}`} 조림`, about: ([a, b, c]) => `${eul(listed([MAIN[a!], b === '0' ? undefined : FOODS[b!]]))} 국물이 졸아들 때까지 끓였다. ${c === 'gan' ? '간장이 속까지 배어 윤이 난다.' : c === 'gochu' ? '맵고 달큼한 장이 자작하게 졸았다.' : c === 'salt' ? '짭짤해서 며칠을 두고 먹는다.' : c === 'berry' ? '산딸기 즙이 반들반들하게 배었다.' : c === 'sancho' ? '얼얼한 맛이 속까지 배었다.' : '매운맛이 속까지 배었다.'}` },
  tea: { name: '차', law: '잎이 효과를, 단것이 지속 시간을 정함', plain: { tea: 'water-herb-0', chik_tea: 'water-chik-0', pine_tea: 'water-resin-berry', black_tea: 'water-leaves-0', yuzu_tea: 'water-yuzu_c-0', coffee_c: 'water-coffee-0' },
    seats: [
      { name: '물', spot: AT.nw, of: { water: { n: 1, tell: '맑음' }, coconut: { n: 1, tell: '달큼함', food: 9, water: 4 } } },
      { name: '우릴 것', spot: AT.ne, of: { herb: { n: 2, tell: '씀, 배탈에 좋음' }, insam: { n: 1, tell: '쌉쌀함, 기운이 솟음', warm: 16, rest: 34 }, chik: { n: 1, tell: '달큼하고 씀, 술이 깸', out: 'chik_tea' }, resin: { n: 1, tell: '솔향, 숨이 트임', out: 'pine_tea' }, leaves: { n: 1, tell: '떫음, 속이 더워짐', out: 'black_tea' }, yuzu_c: { n: 1, tell: '새콤달콤함, 추위를 오래 막음', out: 'yuzu_tea' }, coffee: { n: 1, tell: '진함, 잠이 깸', out: 'coffee_c' } } },
      { name: '더하기', free: true, spot: AT.se, of: { berry: { n: 3, tell: '새콤달콤함', food: 4, water: 5, long: 2 }, choco: { n: 1, tell: '달콤함', food: 12, rest: 10, long: 5 }, moss: { n: 2, tell: '떫음, 덧난 상처에 좋음', cures: ['infect'] } } },
    ],
    call: ([w, l, x]) => `${w === 'coconut' ? '코코넛 ' : ''}${x === '0' ? '' : `${MORE[x!]} `}${({ herb: '쑥차', insam: '인삼차', chik: '칡차', resin: '솔잎차', leaves: '홍차', yuzu_c: '유자차', coffee: '커피' } as Record<string, string>)[l!]}`, about: ([w, l, x]) => `${w === 'coconut' ? '코코넛 물에' : '맑은 물에'} ${({ herb: '쑥을', insam: '얇게 저민 인삼을', chik: '두드려 찢은 칡뿌리를', resin: '송진과 솔잎을', leaves: '찻잎을', yuzu_c: '유자청을', coffee: '커피를' } as Record<string, string>)[l!]} ${x === '0' ? '우렸다.' : `넣고 ${eul(MORE[x!]!)} 더해 우렸다.`} ${x === 'choco' ? '달콤해서 기운이 오래 돈다.' : x === 'berry' ? '새콤한 맛이 혀끝에 남는다.' : x === 'moss' ? '맛은 고약해도 약이 된다.' : '한 모금마다 김이 오른다.'}` },
  namul: { name: '무침', law: '불 없이 손으로 무침, 장에 따라 맛이 달라짐', open: true, plain: { namul: 'naeng-doen-0' }, /* whichever it is, it is greens on a table */ rule: (_, it) => { it.as = 'namul'; },
    seats: [
      { name: '나물', spot: AT.nw, of: { naeng: { n: 3, tell: '봄 향, 몸이 가벼워짐', food: 12 }, dallae: { n: 3, tell: '알싸함', food: 11, warm: 4 }, herb: { n: 3, tell: '쌉쌀함, 배탈에 좋음', food: 8, cures: ['poison'] }, deodeok: { n: 2, tell: '아삭함, 빠른 회복', food: 20, rest: 4 }, seaweed: { n: 4, tell: '바다 맛', food: 11, water: 3 }, radish: { n: 1, tell: '시원함', food: 12, water: 7 }, cabbage: { n: 1, tell: '아삭함', food: 14, water: 4 }, muk: { n: 1, tell: '말캉하고 쌉싸름함', food: 24, water: 8 }, juksun_c: { n: 1, tell: '아삭하고 담백함', food: 17, water: 4 } } },
      { name: '장', spot: AT.ne, of: { doen: { n: 1, tell: '구수함', food: 6, rest: 4 }, gan: { n: 1, tell: '짭짤하고 감칠맛', food: 5 }, gochu: { n: 1, tell: '맵고 달큼함', food: 6, warm: 12 }, salt: { n: 1, tell: '짭짤함', food: 3 } } },
      { name: '더하기', free: true, spot: [0.5, 0.86, 0.48, 0.5], of: { chamgi: { n: 1, tell: '고소함, 더 배부름', food: 9, rest: 4 } } },
    ],
    call: ([a, b, c]) => `${c === 'chamgi' ? '고소한 ' : b === 'gochu' ? '매콤한 ' : b === 'gan' ? '간장 ' : b === 'salt' ? '맑은 ' : ''}${FOODS[a!]}무침`, about: ([a, b]) => `${eul(FOODS[a!]!)} ${({ doen: '된장에', gan: '간장에', gochu: '고추장에', salt: '소금만 뿌려' } as Record<string, string>)[b!]} 조물조물 무쳤다. ${a === 'deodeok' ? '방망이로 두드려 결대로 찢었다.' : a === 'naeng' ? '뿌리째 씹으면 흙냄새와 봄 향이 난다.' : a === 'dallae' ? '코끝이 알싸하다.' : a === 'muk' ? '젓가락 사이로 자꾸 미끄러진다.' : a === 'juksun_c' ? '씹을 때마다 사각사각 소리가 난다.' : b === 'gochu' ? '입안이 화끈하게 깨어난다.' : '밥상에 하나면 입맛이 돈다.'}` },
  bibim: { name: '비빔밥', law: '간장에 비비면 얹은 것이, 고추장과 된장에 비비면 장이 효능을 정함', with: { bap: 1 }, plain: { bibim: 'naeng-gochu-0' },
    seats: [
      { name: '얹을 것', spot: AT.nw, of: { naeng: { n: 2, tell: '봄 향, 몸이 가벼워짐', food: 10 }, dallae: { n: 2, tell: '알싸함', food: 9, warm: 3 }, deodeok: { n: 1, tell: '아삭함, 빠른 회복', food: 14, rest: 3 }, kimchi: { n: 1, tell: '새콤함, 입맛 돋움', food: 12, warm: 4 }, yeol: { n: 1, tell: '아삭하고 시원함, 입맛 돋움', food: 13, water: 12 }, radish: { n: 1, tell: '시원함', food: 11, water: 6 }, mushroom: { n: 3, tell: '향긋함', food: 12 }, seonggye: { n: 2, tell: '달고 깊은 바다 맛', food: 17, rest: 8 }, meongge: { n: 2, tell: '쌉싸름한 바다 향, 몸이 가벼워짐', food: 16, water: 4 }, sora_c: { n: 1, tell: '쫄깃하고 고소함', food: 16 } } },
      { name: '장', spot: AT.ne, of: { gochu: { n: 1, tell: '맵고 달큼함', food: 8, warm: 14, rest: 4 }, doen: { n: 1, tell: '구수함', food: 8, rest: 8 }, gan: { n: 1, tell: '짭짤하고 감칠맛', food: 7, rest: 4 } } },
      { name: '더하기', free: true, spot: [0.5, 0.86, 0.48, 0.5], of: { chamgi: { n: 1, tell: '고소함, 더 배부름', food: 10, rest: 4 }, egg: { n: 1, tell: '부드러움, 더 배부름', food: 12 }, meat: { n: 1, tell: '푸짐함', food: 22 } } },
    ],
    call: ([a, b, c]) => `${b === 'doen' ? '된장 ' : b === 'gan' ? '간장 ' : ''}${c === 'egg' ? '달걀 ' : c === 'meat' ? '고기 ' : c === 'chamgi' ? '고소한 ' : ''}${FOODS[a!]} 비빔밥`, about: ([a, b, c]) => `갓 지은 밥에 ${eul(FOODS[a!]!)} 얹고 ${({ gochu: '고추장을', doen: '된장을', gan: '간장을' } as Record<string, string>)[b!]} 비볐다. ${c === 'chamgi' ? '참기름 냄새에 멀리 있던 사람도 돌아온다.' : c === 'egg' ? '노른자를 터뜨리면 매운맛이 가라앉는다.' : c === 'meat' ? '한 그릇이면 하루 일이 거뜬하다.' : '바닥까지 긁게 된다.'}` },
  bapsang: BAPSANG, gimbap: GIMBAP,
  porridge: { name: '죽', law: '쑥을 넣으면 배탈에 듣는 약죽이 됨', with: { water: 2 }, known: ['porridge-rice-jeonbok-0'], plain: { porridge: 'pumpkin-0-0' },
    seats: [
      { name: '바탕', spot: AT.nw, of: { pumpkin: { n: 1, tell: '달큼함' }, barley: { n: 6, tell: '구수함', food: 4, warm: -4 }, potato: { n: 4, tell: '걸쭉함', food: -4, warm: 6 }, rice: { n: 3, tell: '부드럽고 담백함', food: -6, rest: 6 } } },
      { name: '더 넣기', free: true, spot: AT.ne, of: { egg: { n: 2, tell: '부드러움', food: 8, rest: 4 }, fish: { n: 1, tell: '깊은 맛', food: 14 }, crab: { n: 1, tell: '시원함', food: 12, water: 4 }, jeonbok: { n: 1, tell: '귀한 맛, 기운이 돌아옴', food: 18, rest: 16 }, mushroom: { n: 3, tell: '향긋함', food: 9 }, apple: { n: 2, tell: '새콤달콤함', food: 9, water: 5 } } },
      { name: '맛내기', free: true, spot: AT.se, of: { herb: { n: 2, tell: '씀, 배탈에 좋음', cures: ['poison'] }, coconut: { n: 1, tell: '고소함', food: 7, water: 9 }, salt: { n: 1, tell: '짭짤함, 오래감', food: 3, keeps: 1.6 } } },
    ],
    call: ([a, b, c]) => `${c === 'herb' ? '쑥 ' : c === 'coconut' ? '코코넛 ' : ''}${a === 'rice' ? (b === '0' ? '흰죽' : `${MORE[b!]}죽`) : `${b === '0' ? '' : `${MORE[b!]} `}${MORE[a!]}죽`}`, about: ([a, b, c]) => `${eul(listed([MORE[a!], MORE[b!], MORE[c!]]))} 넣고 오래 저은 죽. ${c === 'herb' ? '쓰지만 뒤틀린 속이 가라앉는다.' : b === 'jeonbok' ? '먹고 나면 식은 손끝까지 기운이 돈다.' : a === 'barley' ? '한 그릇이면 한나절은 버틴다.' : '아픈 몸에도 술술 넘어간다.'}` },
  bread: { name: '빵', law: '속을 채우면 배부르지만 빨리 상함', with: { water: 1 }, plain: { bread: 'barley-0-0' },
    seats: [
      { name: '반죽', spot: AT.nw, of: { barley: { n: 6, tell: '투박함, 오래감' }, potato: { n: 4, tell: '촉촉함', food: -3, water: 4, keeps: 0.6 }, pumpkin: { n: 1, tell: '달큼함', food: 2, water: 4, keeps: 0.6 } } },
      { name: '속', free: true, spot: AT.ne, of: { meat: { n: 1, tell: '푸짐함', food: 20, keeps: 0.3 }, fish: { n: 1, tell: '담백함', food: 16, keeps: 0.3 }, egg: { n: 2, tell: '부드러움', food: 9, keeps: 0.4 }, mushroom: { n: 3, tell: '향긋함', food: 8, keeps: 0.6 }, berry: { n: 6, tell: '새콤달콤함', food: 9, water: 5, keeps: 0.6 }, apple: { n: 3, tell: '새콤달콤함', food: 12, water: 5, keeps: 0.6 }, cheese: { n: 1, tell: '짭짤하고 고소함', food: 16, keeps: 0.8 }, choco: { n: 1, tell: '달콤함', food: 9, rest: 8 } } },
      { name: '겉', free: true, spot: AT.se, of: { salt: { n: 1, tell: '짭짤함, 오래감', food: 2, keeps: 1.7 }, fat: { n: 1, tell: '바삭함', food: 7, warm: 5 } } },
    ],
    call: ([a, b, c]) => `${c === 'fat' ? '기름에 구운 ' : ''}${b === '0' ? '' : `${MORE[b!]} `}${MORE[a!]}빵`, about: ([a, b, c]) => `${eul(a === 'barley' ? '보리 반죽' : `${MORE[a!]} 반죽`)} ${b === '0' ? '돌판에 구웠다.' : `빚어 ${eul(MORE[b!]!)} 채워 구웠다.`} ${b === '0' ? (c === 'salt' ? '짭짤해서 물리지 않는다.' : '뜯을수록 구수하다.') : b === 'choco' || b === 'berry' ? '식기 전에 먹으면 더 달다.' : '하나면 끼니가 된다.'}` },
  jerky: { name: '말린 고기', law: '연기에 그을리면 가장 오래가고 목이 덜 마름', plain: { jerky: 'meat-salt-0', fish_d: 'fish-salt-0' },
    seats: [
      { name: '말릴 것', spot: AT.nw, of: { meat: { n: 1, tell: '질김' }, fish: { n: 1, tell: '담백함', out: 'fish_d' }, snapper: { n: 1, tell: '두툼함', out: 'fish_d', food: 22 }, razor: { n: 4, tell: '쫄깃하고 달큼함', out: 'fish_d', food: 6 }, octopus: { n: 1, tell: '질기지만 기운이 돌아옴', out: 'fish_d', rest: 12 }, muneo: { n: 1, tell: '두툼하고 쫄깃함, 기운이 돌아옴', out: 'fish_d', food: 24, rest: 16 } } },
      { name: '절임', spot: AT.ne, of: { salt: { n: 1, tell: '바싹 마름' }, seaweed: { n: 3, tell: '감칠맛, 덜 짬', food: 3, water: 3, keeps: 0.6 }, charcoal: { n: 2, tell: '연기 맛, 오래감', water: 3, keeps: 1.6 } } },
      { name: '향', free: true, spot: AT.se, of: { herb: { n: 1, tell: '쌉쌀함, 덜 상함', keeps: 1.3 }, berry: { n: 3, tell: '새콤함', food: 3, water: 3, keeps: 0.8 }, fat: { n: 1, tell: '기름짐, 배부름', food: 13, keeps: 0.7 } } },
    ],
    call: ([a, b, c]) => `${c === '0' ? '' : c === 'fat' ? '기름 ' : `${MORE[c!]} `}${b === 'charcoal' ? '훈제' : '말린'} ${MAIN[a!]}`, about: ([a, b, c]) => `${eul(MAIN[a!]!)} ${a === 'razor' ? '줄에 꿰어' : a === 'octopus' || a === 'muneo' ? '납작하게 펴서' : '얇게 저며'} ${b === 'charcoal' ? '숯 연기에 그을렸다.' : b === 'seaweed' ? '미역에 재워 말렸다.' : '소금에 절여 말렸다.'} ${c === 'fat' ? '기름을 먹여 한 줌으로도 하루를 걷는다.' : c === 'berry' ? '산딸기 즙이 배어 새콤하다.' : '오래 씹을수록 맛이 난다.'}` },
  ramen: { name: '라면', law: '매콤해서 속이 더워지고, 건더기만큼 배부름', with: { noodles: 1, water: 1 }, plain: { ramen: '0-0' },
    seats: [
      { name: '건더기', free: true, spot: AT.ne, of: { egg: { n: 1, tell: '부드러움', food: 9 }, crab: { n: 1, tell: '시원함', food: 16, water: 4 }, meat: { n: 1, tell: '푸짐함', food: 26 }, can: { n: 1, tell: '푸짐함', food: 30 } } },
      { name: '더 넣기', free: true, spot: AT.nw, of: { mushroom: { n: 2, tell: '향긋함', food: 9 }, seaweed: { n: 2, tell: '바다 맛', food: 7 }, potato: { n: 2, tell: '걸쭉함', food: 13, warm: 4 } } },
    ],
    call: ([a, b]) => `${[MAIN[a!], MORE[b!]].filter(Boolean).join(' ')} 라면`, about: ([a, b]) => `${eul(listed([MAIN[a!], MORE[b!]]))} 넣고 끓인 라면. ${a !== '0' && b !== '0' ? '국물까지 비우면 땀이 난다.' : '봉지 맛 그대로인데 한결 낫다.'}` },
  palm_hat: { name: '모자', fix: 0, law: '깃털은 가볍게 데우고, 송진은 비를 막음', plain: { palm_hat: 'fibre-0-0', wool_hat: 'cloth-0-0', fur_hat: 'leather-fur-0' },
    bonds: { 'fibre+resin': { tell: '틈을 메운 송진', dry: 0.1 }, 'leather+fat': { tell: TAMED, dry: 0.08 }, 'cloth+feather': { tell: DOWNY, warm: 0.8 } },
    seats: [
      { name: '겉감', spot: AT.nw, of: { fibre: { n: 12, tell: '챙이 넓음', warm: 0.5, dry: 0.25, kg: 0.2, cool: 2 }, cloth: { n: 3, tell: '따뜻함, 비에 젖음', warm: 2.5, kg: 0.2, out: 'wool_hat' }, leather: { n: 2, tell: '질김, 비를 막음', warm: 1.5, dry: 0.15, guard: 0.02, kg: 0.3, out: 'wool_hat' } } },
      { name: '안감', free: true, spot: AT.ne, of: { cloth: { n: 2, tell: '포근함', warm: 1, kg: 0.1 }, feather: { n: 10, tell: '가볍고 따뜻함', warm: 2, kg: 0.03 }, fur: { n: 1, tell: '아주 따뜻함', warm: 3, kg: 0.2, out: 'fur_hat' }, white_pelt: { n: 1, tell: '가장 따뜻함, 조용함', warm: 5.5, dry: 0.1, quiet: 0.1, kg: 0.2, out: 'fur_hat' } } },
      { name: '칠', free: true, spot: AT.se, of: { resin: { n: 2, tell: '비가 안 스밈', dry: 0.2 }, fat: { n: 1, tell: '비가 덜 스밈', dry: 0.12 } } },
    ],
    call: ([a, b, c]) => `${c === 'resin' ? '송진 먹인 ' : c === 'fat' ? '기름 먹인 ' : ''}${b === 'fur' || b === 'white_pelt' ? `${b === 'fur' ? '' : '흰 늑대 '}${CUT[a!]} 남바위` : `${b === '0' ? '' : `${CUT[b!]} 댄 `}${a === 'fibre' ? '삿갓' : `${CUT[a!]} 모자`}`}`, about: ([a, b, c]) => `${eul(CUT[a!]!)} ${b === 'fur' || b === 'white_pelt' ? '꿰매고 가장자리에 털을 두른 남바위' : a === 'fibre' ? '엮어 만든 삿갓' : '꿰매 만든 모자'}. ${c !== '0' ? '빗방울이 구슬처럼 굴러떨어진다.' : b !== '0' ? `안에 ${eul(CUT[b!]!)} 대어 귀까지 따뜻하다.` : '없는 것보다 훨씬 낫다.'}` },
  coat: { name: '겉옷', fix: 0, law: '털은 추위를, 송진은 비를, 뼈는 이빨을 막음', plain: { coat: 'cloth-leather-gut-0', dorongi: 'fibre-0-rope-0', raincoat: 'sail-0-rope-resin', fur_coat: 'fur-leather-gut-0', white_cloak: 'white_pelt-leather-gut-0', scale_vest: 'scale-leather-gut-0' },
    bonds: { 'leather+fat': { tell: TAMED, dry: 0.1, quiet: 0.05 }, 'sail+fur': { tell: TIGHT, warm: 1.5 }, 'scale+bone': { tell: '빈틈없이 엮인 비늘', guard: 0.05 }, 'cloth+resin': { tell: STIFF, warm: -0.5, quiet: -0.05, bad: true }, 'fur+resin': { tell: MATTED, warm: -2, bad: true } },
    seats: [
      { name: '겉감', spot: AT.nw, of: { cloth: { n: 10, tell: '두툼함', warm: 6.5, dry: 0.2, kg: 1.4 }, leather: { n: 5, tell: '질김, 바람을 막음', warm: 5, dry: 0.35, guard: 0.1, kg: 2 }, fibre: { n: 24, tell: '비가 타고 흐름, 버석거림', warm: 2.5, dry: 0.5, quiet: -0.05, tough: 0.8, kg: 1, out: 'dorongi' }, sail: { n: 2, tell: '비를 막음', warm: 3.5, dry: 0.35, kg: 0.9, out: 'raincoat' }, fur: { n: 4, tell: '아주 따뜻함, 무거움', warm: 12.5, dry: 0.2, guard: 0.09, kg: 2.6, out: 'fur_coat' }, white_pelt: { n: 1, tell: '가장 따뜻함, 조용함', warm: 15.5, dry: 0.35, guard: 0.14, quiet: 0.3, kg: 2.2, out: 'white_cloak' }, scale: { n: 1, tell: '이빨이 안 들어감', warm: 5.5, dry: 0.3, guard: 0.34, kg: 3.6, out: 'scale_vest' } } },
      { name: '덧대기', free: true, spot: AT.ne, of: { leather: { n: 2, tell: '질김', warm: 0.5, dry: 0.1, guard: 0.06, kg: 0.4 }, fur: { n: 1, tell: '목을 감쌈', warm: 3, kg: 0.5 }, bone: { n: 5, tell: '이빨을 막음', guard: 0.13, kg: 1 } } },
      { name: '실', spot: AT.sw, of: THREAD(2) },
      { name: '칠', free: true, spot: AT.se, of: { resin: { n: 3, tell: '비가 안 스밈, 뻣뻣함', dry: 0.3, kg: 0.2 }, fat: { n: 2, tell: '비가 덜 스밈, 부드러움', dry: 0.15, quiet: 0.06, kg: 0.1 } } },
    ],
    call: ([a, b, , d]) => `${d === 'resin' ? '송진 먹인 ' : d === 'fat' ? '기름 먹인 ' : ''}${b === 'bone' ? '뼈를 덧댄 ' : b === 'fur' && a !== 'fur' ? '털깃 ' : ''}${({ cloth: '누비 두루마기', leather: '가죽 두루마기', fibre: '도롱이', sail: '돛천 비옷', fur: '모피 두루마기', white_pelt: '흰 늑대 두루마기', scale: '비늘 갑옷' } as Record<string, string>)[a!]}`, about: ([a, b, t, d]) => `${eul(CUT[a!]!)} ${t === 'rope' ? '밧줄로' : '힘줄로'} ${a === 'fibre' ? '층층이 엮은' : '꿰맨'} 겉옷. ${b === 'bone' ? '가슴에 엮은 뼈가 이빨을 막는다.' : b === 'fur' ? '목덜미에 두른 털이 바람을 막는다.' : d !== '0' ? '빗물이 겉에서 흘러내린다.' : t === 'rope' ? '솔기가 금세 벌어진다.' : '몸에 두르면 바람이 멎는다.'}` },
  sweater: { name: '받쳐 입는 옷', fix: 0, law: '속에 누빈 것이 따뜻함을 정함', plain: { sweater: 'cloth-0-gut', hide_vest: 'leather-0-gut' },
    bonds: { 'cloth+feather': { tell: DOWNY, warm: 0.8 }, 'leather+moss': { tell: '땀을 빨아들이는 이끼', dry: 0.08 } },
    seats: [
      { name: '감', spot: AT.nw, of: { cloth: { n: 6, tell: '포근함', warm: 3.5, kg: 0.6 }, leather: { n: 3, tell: '이빨을 막음', warm: 4, guard: 0.08, kg: 1, out: 'hide_vest' }, sambe: { n: 5, tell: '바람이 통함, 까슬함', warm: 0.8, cool: 4, tough: 1.3, kg: 0.4 }, mosi: { n: 5, tell: '아주 시원하고 가벼움', warm: 0.5, cool: 5.5, kg: 0.25 }, gal: { n: 6, tell: '땀이 안 참, 질김', warm: 2, cool: 1.5, dry: 0.12, guard: 0.03, tough: 1.6, kg: 0.7 }, fur: { n: 2, tell: '아주 따뜻함', warm: 6.5, guard: 0.04, kg: 1.4, out: 'hide_vest' } } },
      { name: '누비기', free: true, spot: AT.ne, of: { fibre: { n: 10, tell: '버석거림', warm: 1, quiet: -0.05, kg: 0.2 }, feather: { n: 14, tell: '가볍고 따뜻함', warm: 2.5, kg: 0.05 }, moss: { n: 10, tell: '물기를 먹음', warm: 0.8, dry: 0.1, kg: 0.1 } } },
      { name: '실', spot: AT.se, of: THREAD(1) },
    ],
    call: ([a, b]) => `${b === '0' ? '' : `${CUT[b!]} 누빈 `}${a === 'cloth' ? '저고리' : a === 'gal' ? '갈적삼' : a === 'sambe' || a === 'mosi' ? `${CUT[a]} 적삼` : a === 'leather' ? '가죽 배자' : '털배자'}`, about: ([a, b, t]) => `${eul(CUT[a!]!)} 꿰매 외투 안에 받쳐 입는다. ${b === '0' && a === 'sambe' ? '성긴 올 사이로 바람이 드나들어 땀이 금방 마른다.' : b === '0' && a === 'mosi' ? '잠자리 날개처럼 얇아 한여름에도 살갗에 붙지 않는다.' : b === 'feather' ? '깃털을 넣어 입은 줄도 모르게 가볍다.' : b === 'moss' ? '이끼가 비와 땀을 빨아들인다.' : b === 'fibre' ? '걸을 때마다 풀이 버석거린다.' : t === 'rope' ? '굵은 솔기가 살갗에 쓸린다.' : '한 겹이 꽤 든든하다.'}` },
  wraps: { name: '장갑', fix: 0, law: '손바닥을 덧대면 조준이 덜 흔들림', plain: { wraps: 'cloth-0-0', mitts: 'fur-0-gut' },
    bonds: { 'leather+resin': { tell: '손에 착 붙는 가죽', grip: 0.06 }, 'cloth+resin': { tell: STIFF, tough: 0.75, bad: true }, 'fur+resin': { tell: MATTED, grip: -0.05, bad: true } },
    seats: [
      { name: '감', spot: AT.nw, of: { cloth: { n: 2, tell: '얇음', warm: 1, kg: 0.1 }, leather: { n: 1, tell: '질김', warm: 1.5, dry: 0.1, guard: 0.03, kg: 0.2 }, fur: { n: 1, tell: '아주 따뜻함', warm: 3, dry: 0.1, kg: 0.3, out: 'mitts' }, scale: { n: 1, tell: '이빨이 안 들어감', warm: 1.2, dry: 0.2, guard: 0.12, kg: 0.6 } } },
      { name: '손바닥', free: true, spot: AT.ne, of: { leather: { n: 1, tell: '미끄럽지 않음', grip: 0.18, kg: 0.1 }, resin: { n: 1, tell: '끈끈함', grip: 0.1 }, cloth: { n: 1, tell: '포근함', warm: 0.6, kg: 0.05 } } },
      { name: '실', free: true, spot: AT.se, of: { gut: { n: 1, tell: '질김', tough: 1.4 } } },
    ],
    call: ([a, b]) => `${b === '0' ? '' : `${CUT[b!]} 손바닥 `}${b === '0' && a === 'cloth' ? '천 토시' : b === '0' && a === 'fur' ? '털토시' : a === 'cloth' ? '천 손싸개' : a === 'leather' ? '가죽 장갑' : a === 'scale' ? '비늘 장갑' : '모피 장갑'}`, about: ([a, b]) => `${eul(CUT[a!]!)} ${b === '0' && (a === 'cloth' || a === 'fur') ? '팔뚝에 끼우게 꿰맨 토시' : a === 'cloth' ? '손에 감은 싸개' : '손에 맞춰 꿰맨 장갑'}. ${b === 'leather' ? '활도 총도 손에서 미끄러지지 않는다.' : b === 'resin' ? '송진이 묻어 무엇이든 착 붙는다.' : '손가락이 곱지 않는다.'}` },
  hide_trousers: { name: '바지', fix: 0, law: '가벼운 감은 빠르고, 뼈를 댄 무릎은 이빨을 막음', plain: { hide_trousers: 'leather-0-gut' },
    bonds: { 'leather+leather': { tell: '두 겹으로 맞선 가죽', guard: 0.04 }, 'sail+cloth': { tell: '버석임이 죽은 돛천', quiet: 0.04 }, 'cloth+bone': { tell: '뼈에 당겨지는 천', tough: 0.75, speed: -0.02, bad: true } },
    seats: [
      { name: '감', spot: AT.nw, of: { leather: { n: 3, tell: '질김', warm: 6, dry: 0.25, guard: 0.1, kg: 1.3 }, cloth: { n: 6, tell: '가벼움', warm: 3.5, speed: 0.03, kg: 0.6 }, sambe: { n: 5, tell: '바람이 통함, 까슬함', warm: 1, cool: 3, speed: 0.03, tough: 1.3, kg: 0.45 }, mosi: { n: 5, tell: '아주 시원하고 가벼움', warm: 0.6, cool: 4, speed: 0.04, kg: 0.3 }, gal: { n: 6, tell: '가벼움, 젖어도 금방 마름', warm: 2.5, cool: 1, dry: 0.2, guard: 0.03, speed: 0.03, tough: 1.6, kg: 0.7 }, sail: { n: 2, tell: '비를 막음', warm: 3, dry: 0.45, kg: 1 }, fur: { n: 3, tell: '아주 따뜻함, 무거움', warm: 9, dry: 0.2, guard: 0.1, speed: -0.02, kg: 2.2 }, scale: { n: 1, tell: '이빨이 안 들어감, 무거움', warm: 5, dry: 0.35, guard: 0.24, speed: -0.03, kg: 2.6 } } },
      { name: '무릎', free: true, spot: AT.ne, of: { leather: { n: 1, tell: '질김', guard: 0.04, kg: 0.2 }, bone: { n: 3, tell: '이빨을 막음', guard: 0.09, kg: 0.5 }, cloth: { n: 1, tell: '소리가 안 남', quiet: 0.06, warm: 0.4, kg: 0.05 } } },
      { name: '실', spot: AT.se, of: THREAD(2) },
    ],
    call: ([a, b]) => `${b === '0' ? '' : `${CUT[b!]} 무릎 `}${a === 'cloth' ? '무명 바지' : a === 'gal' ? '갈바지' : `${CUT[a!]} 바지`}`, about: ([a, b]) => `${eul(CUT[a!]!)} 다리에 맞춰 꿰맨 바지. ${b === 'bone' ? '무릎에 댄 뼈가 발톱을 튕겨 낸다.' : b === 'cloth' ? '풀숲을 지나도 스치는 소리가 작다.' : a === 'cloth' ? '가벼워서 뛰기에 좋다.' : a === 'sambe' ? '성긴 올 사이로 바람이 드나든다.' : a === 'mosi' ? '얇고 빳빳해 한여름에도 다리에 감기지 않는다.' : a === 'gal' ? '이슬에 젖어도 몸에 감기지 않는다.' : a === 'sail' ? '젖은 풀밭도 겁나지 않는다.' : a === 'scale' ? '늪에서 무엇이 물어도 이빨이 미끄러진다.' : '덤불에 긁혀도 끄떡없다.'}` },
  fur_boots: { name: '신발', fix: 0, law: '밧줄 밑창은 조용하고, 못과 쇠 밑창은 비탈을, 설피 테는 눈밭을 감당함', with: { gut: 2 }, plain: { fur_boots: 'leather-fur-0', jipsin: 'fibre-0-0', seolpi: 'leather-0-stick' }, like: { boots: 'leather-0-0' },
    bonds: { 'cloth+feather': { tell: DOWNY, warm: 0.8 }, 'sail+fur': { tell: TIGHT, warm: 1 }, 'cloth+rope': { tell: '소리 없이 닿는 발', quiet: 0.05 }, 'cloth+nails': { tell: '못에 찢기는 천', tough: 0.7, bad: true } },
    seats: [
      { name: '감', spot: AT.nw, of: { leather: { n: 2, tell: '질김', warm: 2, dry: 0.15, kg: 0.9, out: 'boots' }, cloth: { n: 4, tell: '가벼움, 비에 젖음', warm: 1.5, quiet: 0.05, kg: 0.4, out: 'boots' }, sail: { n: 1, tell: '물이 안 스밈', warm: 1, dry: 0.4, kg: 0.7, out: 'boots' }, fibre: { n: 14, tell: '가볍고 조용함, 빨리 해짐', warm: 0.3, speed: 0.01, quiet: 0.08, tough: 0.5, kg: 0.3, bare: true, out: 'jipsin' } } },
      { name: '안감', free: true, spot: AT.ne, of: { fur: { n: 1, tell: '아주 따뜻함', warm: 3, dry: 0.1, kg: 0.3, out: 'fur_boots' }, white_pelt: { n: 1, tell: '눈밭에서도 조용함', warm: 5, dry: 0.15, quiet: 0.12, kg: 0.3, out: 'fur_boots' }, feather: { n: 8, tell: '가볍고 따뜻함', warm: 1.8, kg: 0.03 }, fibre: { n: 8, tell: '푹신함', warm: 0.8, kg: 0.1 } } },
      { name: '밑창', free: true, spot: AT.se, of: { rope: { n: 2, tell: '소리가 안 남', quiet: 0.12, kg: 0.2 }, nails: { n: 10, tell: '땅에 박힘, 가파른 곳도 오름', speed: 0.04, quiet: -0.05, climb: 0.5, kg: 0.2 }, iron: { n: 1, tell: '바위에 박히는 징, 무거움', speed: -0.02, quiet: -0.1, climb: 1.3, tough: 1.5, kg: 0.5 }, plank: { n: 1, tell: '단단함', guard: 0.04, tough: 1.5, kg: 0.4 }, stick: { n: 6, tell: '눈에 빠지지 않음', snow: 0.18, kg: 0.4, out: 'seolpi' } } },
    ],
    call: ([a, b, c]) => `${c === 'stick' ? '설피 맨 ' : c === 'iron' ? '쇠징 박은 ' : c === 'nails' ? '못 박은 ' : c === 'rope' ? '밧줄 밑창 ' : c === 'plank' ? '나무 밑창 ' : ''}${a === 'fibre' ? (b === '0' ? '짚신' : `${CUT[b!]} 넣은 짚신`) : `${CUT[a!]} ${b === 'white_pelt' ? '흰 늑대 털신' : b === 'fur' ? '털신' : '신발'}`}`, about: ([a, b, c]) => `${eul(CUT[a!]!)} 발에 맞춰 ${a === 'fibre' ? '삼은' : '꿰맨'} 신발. ${c === 'stick' ? '나무 테에 얽은 끈이 눈 위에 발을 띄운다.' : c === 'rope' ? '밧줄 밑창이 발소리를 삼킨다.' : c === 'iron' ? '쇠징이 바위를 물어 절벽 같은 비탈도 오른다.' : c === 'nails' ? '못이 땅에 박혀 웬만한 비탈은 오른다.' : c === 'plank' ? '돌밭을 걸어도 발바닥이 멀쩡하다.' : b !== '0' ? '안을 채워 발가락이 시리지 않다.' : '맨발로 다닐 때와는 다르다.'}` },
  pack: { name: '배낭', open: true, law: '멘 배낭에 하나씩 바꿔 달며 키워 감', plain: { pack: 'cloth-0-rope-0-0', knapsack: 'knapsack-0-rope-0-0' },
    seats: [
      { name: '몸통', spot: [0.14, 0.5, 0.42, 0.56], of: { fibre: { n: 10, tell: '흔함, 작음', carry: -2, tough: 0.6, kg: -0.1 }, cloth: { n: 4, tell: '가벼움' }, leather: { n: 4, tell: '질김', carry: 2, tough: 1.6, dry: 0.03, kg: 0.7 }, sail: { n: 3, tell: '크고 물이 덜 스밈', carry: 3, tough: 1.3, dry: 0.05, kg: 0.5 }, knapsack: { n: 1, tell: '아주 큼', out: 'knapsack' } } },
      { name: '틀', free: true, spot: [0.14, 0.14, 0.36, 0.3], of: { stick: { n: 4, tell: '가벼움', carry: 2, kg: 0.4 }, plank: { n: 2, tell: '튼튼함, 무거움', carry: 4, kg: 1.2 }, bone: { n: 5, tell: '가볍고 단단함', carry: 3, kg: 0.5 }, iron: { n: 2, tell: '아주 튼튼함', carry: 5, kg: 0.9, at: 'bench' }, baleen: { n: 3, tell: '등을 따라 휨', carry: 5, ease: 0.15, kg: 0.2 } } },
      { name: '끈', spot: [0.86, 0.5, 0.6, 0.5], of: { rope: { n: 2, tell: '어깨가 배김' }, gut: { n: 4, tell: '질김', tough: 1.3, ease: 0.15 }, leather: { n: 2, tell: '넓어서 덜 지침', carry: 1, ease: 0.35 } } },
      { name: '주머니', free: true, spot: [0.86, 0.84, 0.58, 0.68], of: { cloth: { n: 2, tell: '작음', carry: 2 }, leather: { n: 2, tell: '넉넉함', carry: 3, kg: 0.3 } } },
      { name: '덮개', free: true, spot: [0.86, 0.14, 0.56, 0.28], of: { leather: { n: 1, tell: '비를 막음', dry: 0.06, kg: 0.2 }, sail: { n: 1, tell: '비를 잘 막음', dry: 0.1, kg: 0.3 }, moss: { n: 8, tell: '풀숲에 섞임', quiet: 0.08 } } },
    ],
    call: ([a, b]) => `${{ stick: '나무틀 ', plank: '널빤지 틀 ', bone: '뼈틀 ', iron: '쇠틀 ', baleen: '고래수염 틀 ' }[b!] ?? ''}${a === 'knapsack' ? '등산 배낭' : `${CUT[a!]} 배낭`}`,
    about: ([a, b, c, d, e]) => `${a === 'knapsack' ? '뱃사람이 메던 옛 배낭.' : a === 'fibre' ? '풀을 엮어 만든 망태기 같은 배낭.' : `${eul(CUT[a!]!)} 꿰매 만든 배낭.`} ${b !== '0' ? '등판에 틀이 서서 무거운 것을 넣어도 처지지 않는다.' : d !== '0' ? '겉주머니에 자잘한 것이 다 들어간다.' : e === 'moss' ? '이끼를 덮어 풀숲에 숨기 좋다.' : e !== '0' ? '덮개가 빗물을 흘려보낸다.' : c === 'leather' ? '넓은 끈이 어깨를 파고들지 않는다.' : '손볼 데가 아직 많다.'}` },
  frame: { name: '지게', fix: 1, law: '통나무, 돌, 쇠 같은 무거운 재료를 가볍게 지지만 걸음이 느려짐', plain: { frame: 'stick-rope-cloth' },
    bonds: { 'bone+gut': { tell: '함께 휘는 뼈와 힘줄', ease: 0.12 } },
    seats: [
      { name: '틀', spot: AT.nw, of: { stick: { n: 6, tell: '가벼움', kg: 0.7 }, plank: { n: 4, tell: '무거운 것에 강함', carry: 2, bulk: 0.8, kg: 1.8 }, bone: { n: 7, tell: '가볍고 단단함', carry: 1, bulk: 0.9, kg: 0.8 }, bamboo: { n: 3, tell: '속이 비어 아주 가벼움', carry: 1, kg: 0.3 } } },
      { name: '끈', spot: AT.ne, of: { rope: { n: 3, tell: '어깨가 배김' }, gut: { n: 6, tell: '질김', tough: 1.5, ease: 0.15 }, leather: { n: 2, tell: '넓어서 덜 지침', carry: 1, ease: 0.35 } } },
      { name: '등받이', spot: AT.se, of: { cloth: { n: 2, tell: '얇음' }, leather: { n: 1, tell: '두툼함', carry: 1, guard: 0.04, kg: 0.3 }, fur: { n: 1, tell: '등이 따뜻함', warm: 2, kg: 0.5 } } },
    ],
    call: ([a, b]) => `${b === 'leather' ? '가죽끈 ' : ''}${a === 'plank' ? '널빤지 지게' : a === 'bone' ? '뼈 지게' : a === 'bamboo' ? '대나무 지게' : '지게'}`, about: ([a, b, c]) => `${a === 'stick' ? '나뭇가지를' : eul(CUT[a!]!)} 짜고 ${CUT[b!]} 끈을 맨 지게. ${c === 'fur' ? '등에 털이 닿아 겨울에도 따뜻하다.' : b === 'leather' ? '넓은 끈이 어깨를 파고들지 않는다.' : '등에 지면 두 손이 남는다.'}` },
};

/** How each mixture is made, by its name. */
export const BREWS: Record<string, { mix: string; parts: string[]; r: Recipe }> = {};
/** The bonds between these materials, and the seats they join. */
export const bondsOf = (mix: string, p: readonly string[]) => Object.entries(MIXES[mix]!.bonds ?? {}).flatMap(([q, b]) => { const [x, y] = q.split('+'), i = p.indexOf(x!), j = p.indexOf(y!, i + 1); return i >= 0 && j > 0 ? [{ b, i, j }] : []; });
/** The bonds learned by whoever made these, by name. */
export const learned = (tried: Iterable<string>) => new Set([...tried].flatMap((k) => (BREWS[k] ? bondsOf(BREWS[k]!.mix, BREWS[k]!.parts).map((q) => q.b.tell) : [])));
/** The plain thing a mixture is a kind of. */
export const base = (k: string) => k.split('-')[0]!;
/** Hours the dog is full of this: any soup is soup to her. */
export const likes = (k: string) => DOG.likes[base(k)] ?? 0;
/** What a pack has for the dog, the plainest first. */
export const treats = (b: Bag) => [...new Set(b.flatMap((s) => (s && likes(s.k) ? [s.k] : [])))].sort((a, c) => likes(a) - likes(c));
/** The name of what these materials make. */
export const nameOf = (mix: string, parts: readonly string[]): string => { const M = MIXES[mix]!, at = parts.join('-'), plain = Object.entries(M.plain).find(([, q]) => q === at)?.[0]; return plain ?? `${M.seats.reduce((s, q, i) => q.of[parts[i]!]?.out ?? s, mix)}-${at}`; };
/** Whether everybody knows this one from the start. */
export const common = (k: string) => { const M = MIXES[BREWS[k]?.mix ?? '']; return !k.includes('-') || !!M?.open || !!M?.known?.includes(k); };
/** The making `r` of a pack by somebody who wears the pack `on`: only the parts that differ are asked for, and those taken off come back. Any other making stays as it is. */
export function fitted(r: Recipe, on?: string): Recipe {
  const was = BREWS[on ?? ''], to = BREWS[r.out]; if (was?.mix !== 'pack' || to?.mix !== 'pack' || on === r.out) return r;
  const need: Record<string, number> = {}, back: Record<string, number> = {}; let at: Recipe['at'];
  // The cloth of an old pack is cut up; a pack somebody found is given back whole.
  MIXES.pack!.seats.forEach((s, i) => { const a = was.parts[i]!, b = to.parts[i]!; if (a === b) return; if (s.of[b]) { need[b] = (need[b] ?? 0) + s.of[b]!.n; at ??= s.of[b]!.at; } if (s.of[a] && (i || ITEMS[a]!.rare)) back[a] = (back[a] ?? 0) + s.of[a]!.n; });
  for (const k of Object.keys(need)) { const both = Math.min(need[k]!, back[k] ?? 0); if (both) { need[k]! -= both; back[k]! -= both; } } for (const l of [need, back]) for (const k of Object.keys(l)) if (!l[k]) delete l[k];
  return { ...r, in: need, back, at, secs: REFIT, onto: true };
}

const two = (n: number) => Math.round(n * 100) / 100, TOOL_TIMES = ['cut', 'sway', 'draw', 'stun', 'wait', 'burn', 'lure', 'puff'] as const, TOOL_MORE = ['reach', 'bleed', 'more', 'hold', 'glow', 'fume'] as const, WEAR = ['warm', 'dry', 'guard', 'quiet', 'speed', 'carry', 'grip', 'ease', 'climb', 'snow', 'cool'] as const, EAT = ['food', 'water', 'warm', 'rest'] as const;
for (const [mix, M] of Object.entries(MIXES)) {
  const all = M.seats.reduce<string[][]>((l, s) => l.flatMap((p) => [...(s.free ? ['0'] : []), ...Object.keys(s.of)].map((k) => [...p, k])), [[]]), of = (p: string[]) => p.map((q, i) => M.seats[i]!.of[q]).filter((b): b is Bit => !!b);
  for (const parts of all) {
    const k = nameOf(mix, parts), made = base(k), plain = RECIPES.find((r) => r.out === k), damp = of(parts).reduce((s, b) => s * (b.damp ?? 1), 1); if (plain) { if (damp !== 1) ITEMS[k]!.tool!.damp = damp; BREWS[k] = { mix, parts, r: plain }; continue; }
    // The make of the thing it is a kind of, with these materials.
    const bits: Bit[] = [...of(parts), ...bondsOf(mix, parts).map(({ b }) => ({ ...b, n: 0 }))], like = RECIPES.find((r) => r.out === made) ?? RECIPES.find((r) => r.out === mix)!, r: Recipe = { ...like, out: k, in: { ...(bits.some((b) => b.bare) ? {} : M.with) } }, at = bits.find((b) => b.at)?.at; if (at) r.at = at; delete r.mix;
    parts.forEach((q, i) => { const b = M.seats[i]!.of[q]; if (b) r.in[q] = (r.in[q] ?? 0) + b.n; }); BREWS[k] = { mix, parts, r }; if (Object.hasOwn(ITEMS, k)) continue;
    const from = ITEMS[made]!, was = of((M.plain[made] ?? M.like?.[made] ?? '').split('-')), by = (f: keyof Bit) => bits.reduce((s, b) => s * ((b[f] as number) ?? 1), 1) / was.reduce((s, b) => s * ((b[f] as number) ?? 1), 1), sum = (f: keyof Bit) => two(bits.reduce((s, b) => s + ((b[f] as number) ?? 0), 0) - was.reduce((s, b) => s + ((b[f] as number) ?? 0), 0));
    const it: Item = { ...from, name: M.call(parts), about: M.about(parts), kg: Math.max(0.03, two(from.kg + sum('kg'))) }, mend = parts[M.fix ?? 0]!; if (parts.some((q) => ITEMS[q]?.rare)) it.rare = true;
    if (from.tool) { const t = it.tool = { ...from.tool, hurt: Math.round(from.tool.hurt * by('hurt')), uses: Math.round(from.tool.uses * by('uses')), fix: /* nobody hunts another bear to mend a knife */ mend === 'claw' ? 'bone' : mend }; if (damp !== 1) t.damp = damp; else delete t.damp; for (const f of TOOL_TIMES) if (Math.abs(by(f) - 1) > 1e-6) t[f] = by(f); for (const f of TOOL_MORE) if (sum(f)) t[f] = sum(f); }
    if (from.lasts) { it.tip = from.tip! + sum('tip'); const l = from.lasts * by('lasts'); /* what never wears still burns its sulphur away (`World.landed`) */ it.lasts = l === Infinity && sum('flame') ? from.lasts * 2 : Math.max(1, Math.round(l)); it.stray = by('stray'); it.bleed = sum('bleed'); if (sum('flame')) it.flame = sum('flame'); }
    if (from.eat) {
      const e = it.eat = { ...from.eat }, buff = from.eat.buff; for (const f of EAT) { const v = (from.eat[f] ?? 0) + sum(f); if (v) e[f] = v; else delete e[f]; } if (buff) e.buff = [buff[0], buff[1] + sum('long')]; if (from.keeps) it.keeps = Math.round(from.keeps * by('keeps'));
      const cures = new Set([...(from.cures ?? []), ...bits.flatMap((b) => b.cures ?? [])]); if (cures.size) it.cures = [...cures]; if (parts.includes('can')) r.back = { scrap: 1 };
    }
    if (from.wear) { const w = it.wear = { ...from.wear, fix: ITEMS[mend]!.rare ? from.wear.fix : mend }; for (const f of WEAR) { const v = two((from.wear[f] ?? 0) + sum(f)); if (v || f === 'warm' || f === 'dry') w[f] = v; else delete w[f]; } if (Math.abs(by('tough') - 1) > 1e-6) w.tough = by('tough'); if (w.bulk) w.bulk = two(w.bulk * by('bulk')); }
    M.rule?.(parts, it);
    // Not listed with the others: whoever goes through all things meets the plain ones only.
    Object.defineProperty(ITEMS, k, { value: it, enumerable: false });
  }
}
/** What one of these fills when it is eaten by itself, cooked if it has to be. */
const alone = (k: string) => (['water', 'salt', 'sancho', 'fat'].includes(k) ? 0 : ITEMS[RECIPES.find((r) => r.at === 'fire' && !r.mix && Object.keys(r.in).length === 1 && r.in[k] === 1)?.out ?? k]?.eat?.food ?? 0);
// Every dish: the good of its materials, and never less filling than they are one by one.
for (const [k, { mix, parts, r }] of Object.entries(BREWS)) {
  if (!LASTS[mix]) continue; const e = ITEMS[k]!.eat!, good = GOODS[[...Object.keys(r.in).filter((q) => !parts.includes(q)), ...parts].reverse().find((q) => GOODS[q]) ?? '']; if (good) e.buff = [good, LASTS[mix] + (parts.includes('salt') ? MEAL.salt : 0)]; else delete e.buff; if (parts.some((q) => PICKLED.has(q))) e.zest = MEAL.zestLasts;
  if (mix === 'jerky') continue; const apart = Object.entries(r.in).reduce((s, [q, n]) => s + alone(q) * n, 0), beside = parts.reduce((s, q, i) => s + (alone(q) ? 0 : MIXES[mix]!.seats[i]!.of[q]?.food ?? 0), 0);
  e.food = Math.min(100, Math.max(e.food ?? 0, Math.round((apart * MEAL.fuller) / (r.n ?? 1) + beside)));
}
