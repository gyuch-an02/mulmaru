// Every tunable value of the game. Rationale: design/gdd/*.md. Times are game hours unless named otherwise;
// one game hour is SECONDS_PER_HOUR real seconds.
import { CRAG_STANDS } from './crags.ts';
import { FALLOW_BECAME, FALLOW_STANDS } from './fallow.ts';

// Elapsed island days since each survivor arrived, including sleep.
export const GROWTH = { hairDays: 7, beardDays: [2, 5, 12], weatherDays: 7, stages: 3 } as const;
export const SECONDS_PER_HOUR = 60;
export const REACH = 3.4;
export const SLOTS = 36;
export const HOTBAR = 5;
export const CARRY = { free: 24, max: 42 };

export type Slot = 'head' | 'body' | 'under' | 'hands' | 'legs' | 'feet' | 'back';
export const WEARS: Slot[] = ['head', 'body', 'under', 'hands', 'legs', 'feet', 'back'];
export type ToolKind = 'knife' | 'axe' | 'pick' | 'spear' | 'bow' | 'rod' | 'fire' | 'light' | 'dig' | 'club' | 'gun' | /** prises shells off rocks */ 'pry';
/** Lasting goods: fed slows hunger, hot warms, brisk refills breath faster. */
/** The parts of a body that can be hurt. */
export type Part = 'head' | 'body' | 'armR' | 'armL' | 'legR' | 'legL';
export type Buff = 'fed' | 'hot' | 'brisk' | 'quench' | 'mend' | 'shared' | 'zest';
/** Kimchi of every kind. Whoever eats it gets an appetite, with which the goods of food last longer. */
export const PICKLED = new Set(['kimchi', 'kimchi_o', 'kkak', 'dong', 'yeol']);
/** What each material gives the dish it goes into. All others only fill, and cure as ever. A dish has one: that of the last seat with any (seasoning, then what goes beside, then the main thing). */
export const GOODS: Record<string, Buff> = { barley: 'fed', potato: 'fed', cheese: 'fed', sancho: 'hot', pumpkin: 'hot', noodles: 'hot', choco: 'brisk', cabbage: 'quench', apple: 'quench', berry: 'quench', seaweed: 'mend', snapper: 'mend', chili: 'hot', gochu: 'hot', doen: 'fed', napa: 'quench', naeng: 'brisk', dallae: 'brisk', deodeok: 'mend', bap: 'fed', namul: 'brisk', gulbi: 'fed', tofu: 'fed', sora: 'fed', sora_c: 'fed', seonggye: 'mend', jeonbok: 'mend', meongge: 'brisk' };
/** Hours it lasts, by the way of cooking. */
export const LASTS: Record<string, number> = { jerky: 4, skewer: 5, namul: 5, bibim: 8, soup: 7, porridge: 7, bread: 7, ramen: 7, saute: 9, fries: 9, hotpot: 12, braise: 12, bapsang: 14, gimbap: 8 };
/** Hours salt adds; how much fuller a dish is than its materials cooked one by one; times hunger, weariness, thirst and healing; degrees; times the pace of breath. */
export const MEAL = { salt: 3, fuller: 1.15, fed: 0.45, tire: 0.8, quench: 0.8, mend: 1.2, hot: 6, brisk: 1.5, /** times as long a good lasts with the appetite from kimchi, and the hours of that appetite */ zest: 1.5, zestLasts: 6, /** times as long a good lasts in season */ season: 1.5 };
export interface Item {
  name: string; kg: number; /** How many go into one slot: 1, or 10 heavy or wet things, 20 materials and dry food, 50 small ones. Weight is what limits a pack. */ stack: number;
  /** What eating or drinking it gives; `sick` is the chance of food poisoning. */
  eat?: { food?: number; water?: number; warm?: number; rest?: number; /** life it gives back at once */ hp?: number; /** how drunk it makes (`DRINK`) */ drunk?: number; /** how much of that it takes away */ sobers?: number; sick?: number; back?: string; /** a lasting good and its hours */ buff?: [Buff, number]; /** hours of appetite that kimchi gives */ zest?: number };
  /** What it also counts as wherever that is asked for: a mackerel is a fish. */
  as?: string;
  /** Bottles of water that go into it. */
  holds?: number;
  /** Hours until it spoils. */
  keeps?: number;
  tool?: { kind: ToolKind; power: number; hurt: number; uses: number; fix: string; /** what mends it as well, used before `fix` */ also?: string; /** gives light without a flame, wound up by hand */ cold?: boolean; /** lights a fire only by the sun */ sun?: boolean; /** of a mixture (`mix.ts`), beside the plain thing: pace of work, how far a shot strays, time to draw, how long a beast reels, wait for a bite, hours of burning, how often rare things bite */ cut?: number; sway?: number; draw?: number; stun?: number; wait?: number; burn?: number; lure?: number; /** metres of reach, seconds a wound bleeds, chance of one more, seconds more to strike, degrees */ reach?: number; bleed?: number; more?: number; hold?: number; glow?: number; /** metres farther off that every beast but a lord keeps from its smoke */ fume?: number; /** times the breath a blow takes, times the wear while its owner is soaked */ puff?: number; damp?: number };
  /** What is told of a mixture; the plain things are in `about.ts`. */
  about?: string;
  /** Hours it burns in a fire. */
  fuel?: number;
  wear?: { slot: Slot; warm: number; dry: number; fix: string; /** share of a blow it stops */ guard?: number; /** share added to the pace on snow */ snow?: number; /** extra kilograms carried */ carry?: number; /** share of their weight that bulky goods (`BULKY`) keep on it */ bulk?: number; /** share of the strain of a load too heavy it takes away */ ease?: number; /** how much less animals notice you */ quiet?: number; /** share added to the pace on land */ speed?: number; /** added to the steepest rise a metre that feet still take (`STEEP`) */ climb?: number; /** degrees of heat it takes off one in summer (`HEAT`) */ cool?: number; /** how much less a shot strays */ grip?: number; /** how many times as long it lasts */ tough?: number };
  /** The skill a book teaches. */
  book?: Skill; /** its volume from 1 to 3, the first when left out */ vol?: number;
  /** Carried luck. */
  luck?: number;
  /** Uncommon things are named in gold. */
  rare?: boolean;
  /** Damage added to the bow by this arrow. */
  tip?: number;
  /** How many shots this arrow stands before it breaks. */
  lasts?: number;
  /** How far this arrow strays beside a plain one, and the seconds its wound bleeds. */
  stray?: number; bleed?: number;
  /** Seconds a beast it hits goes on burning. */
  flame?: number;
  cures?: ('bleed' | 'sprain' | 'infect' | 'poison')[];
  builds?: string;
}

const t = (kind: ToolKind, power: number, hurt: number, uses: number, fix: string) => ({ kind, power, hurt, uses, fix });
export const ITEMS: Record<string, Item> = {
  // Taken from the land by hand
  stick: { name: '나뭇가지', kg: 0.3, stack: 50, fuel: 0.4 },
  log: { name: '통나무', kg: 4, stack: 20, fuel: 3 },
  stone: { name: '돌', kg: 0.6, stack: 50 },
  flint: { name: '부싯돌', kg: 0.2, stack: 50 },
  fibre: { name: '풀섬유', kg: 0.05, stack: 50, fuel: 0.05 },
  resin: { name: '송진', kg: 0.1, stack: 20, fuel: 0.6 },
  clay: { name: '찰흙', kg: 1, stack: 20 },
  shell: { name: '조개껍데기', kg: 0.05, stack: 50 },
  feather: { name: '깃털', kg: 0.01, stack: 50 },
  coal: { name: '석탄', kg: 0.5, stack: 20, fuel: 4 },
  ore: { name: '철광석', kg: 1.2, stack: 20 },
  lead_ore: { name: '납광석', kg: 1.4, stack: 20 },
  lead: { name: '납덩이', kg: 0.8, stack: 20 },
  nitre: { name: '초석', kg: 0.1, stack: 20 },
  powder: { name: '화약', kg: 0.05, stack: 50 },
  obsidian: { name: '흑요석', kg: 0.4, stack: 20 },
  charcoal: { name: '숯', kg: 0.1, stack: 50, fuel: 1 },
  salt: { name: '소금', kg: 0.05, stack: 50 },
  compost: { name: '거름', kg: 0.5, stack: 20 },
  // Finds
  pearl: { name: '진주', kg: 0.01, stack: 20, rare: true },
  clover: { name: '네잎클로버', kg: 0.01, stack: 1, luck: 0.05, rare: true },
  letter: { name: '병 속 편지', kg: 0.1, stack: 10, rare: true },
  star: { name: '별쇠', kg: 1, stack: 10, rare: true },
  boltwood: { name: '벼락나무', kg: 0.6, stack: 10, rare: true },
  sulfur: { name: '유황', kg: 0.1, stack: 20, fuel: 0.5, rare: true },
  crystal: { name: '수정', kg: 0.3, stack: 20, rare: true },
  gear: { name: '톱니', kg: 0.6, stack: 10, rare: true },
  pulley: { name: '도르래', kg: 0.7, stack: 10, rare: true },
  valve: { name: '밸브', kg: 0.8, stack: 10, rare: true },
  baleen: { name: '고래수염', kg: 0.2, stack: 10, rare: true },
  white_pelt: { name: '흰 늑대 가죽', kg: 1.8, stack: 1, rare: true }, tiger_pelt: { name: '호랑이 가죽', kg: 3.2, stack: 1, rare: true },
  claw: { name: '늙은 곰의 발톱', kg: 0.2, stack: 1, rare: true },
  scale: { name: '검은 비늘', kg: 1.5, stack: 1, rare: true },
  charm: { name: '발톱 부적', kg: 0.2, stack: 1, luck: 0.08, rare: true },
  // Books: three volumes for a skill, each for its own levels (`BOOK`)
  bk_fire: { name: '불씨 다루는 법', kg: 0.4, stack: 1, fuel: 0.5, book: 'fire' },
  bk_forage: { name: '섬에서 나는 풀', kg: 0.4, stack: 1, fuel: 0.5, book: 'forage' },
  bk_hunt: { name: '짐승의 길', kg: 0.4, stack: 1, fuel: 0.5, book: 'hunt' },
  bk_fish: { name: '물때와 낚시', kg: 0.4, stack: 1, fuel: 0.5, book: 'fish' },
  bk_cook: { name: '어부의 부엌', kg: 0.4, stack: 1, fuel: 0.5, book: 'cook' },
  bk_craft: { name: '목수의 공책', kg: 0.4, stack: 1, fuel: 0.5, book: 'craft' },
  bk_farm: { name: '작은 밭 가꾸기', kg: 0.4, stack: 1, fuel: 0.5, book: 'farm' },
  bk_gun: { name: '사냥총 손질과 조준', kg: 0.4, stack: 1, fuel: 0.5, book: 'gun' },
  bk_fire2: { name: '젖은 나무에 불 붙이기', kg: 0.5, stack: 1, fuel: 0.5, book: 'fire', vol: 2 },
  bk_forage2: { name: '먹는 풀, 못 먹는 풀', kg: 0.5, stack: 1, fuel: 0.5, book: 'forage', vol: 2 },
  bk_hunt2: { name: '바람을 읽는 사냥꾼', kg: 0.5, stack: 1, fuel: 0.5, book: 'hunt', vol: 2 },
  bk_fish2: { name: '찌와 바늘', kg: 0.5, stack: 1, fuel: 0.5, book: 'fish', vol: 2 },
  bk_cook2: { name: '소금과 연기', kg: 0.5, stack: 1, fuel: 0.5, book: 'cook', vol: 2 },
  bk_craft2: { name: '이음새와 매듭', kg: 0.5, stack: 1, fuel: 0.5, book: 'craft', vol: 2 },
  bk_farm2: { name: '거름과 씨앗', kg: 0.5, stack: 1, fuel: 0.5, book: 'farm', vol: 2 },
  bk_gun2: { name: '총열과 화약', kg: 0.5, stack: 1, fuel: 0.5, book: 'gun', vol: 2 },
  bk_fire3: { name: '꺼지지 않는 불', kg: 0.6, stack: 1, fuel: 0.5, book: 'fire', vol: 3 },
  bk_forage3: { name: '사철 채집 달력', kg: 0.6, stack: 1, fuel: 0.5, book: 'forage', vol: 3 },
  bk_hunt3: { name: '큰 짐승을 쫓는 밤', kg: 0.6, stack: 1, fuel: 0.5, book: 'hunt', vol: 3 },
  bk_fish3: { name: '깊은 바다의 물고기', kg: 0.6, stack: 1, fuel: 0.5, book: 'fish', vol: 3 },
  bk_cook3: { name: '종갓집 비밀 장부', kg: 0.6, stack: 1, fuel: 0.5, book: 'cook', vol: 3 },
  bk_craft3: { name: '장인의 도면집', kg: 0.6, stack: 1, fuel: 0.5, book: 'craft', vol: 3 },
  bk_farm3: { name: '땅이 쉬는 해', kg: 0.6, stack: 1, fuel: 0.5, book: 'farm', vol: 3 },
  bk_gun3: { name: '먼 과녁', kg: 0.6, stack: 1, fuel: 0.5, book: 'gun', vol: 3 },
  // Seeds
  seed_b: { name: '보리 씨앗', kg: 0.01, stack: 50 },
  seed_p: { name: '호박 씨앗', kg: 0.01, stack: 50 },
  // Only from the sea and the ruins
  cloth: { name: '천', kg: 0.1, stack: 20 },
  sail: { name: '돛천', kg: 0.8, stack: 20 },
  nails: { name: '못', kg: 0.02, stack: 50 },
  scrap: { name: '고철', kg: 0.7, stack: 20 },
  // Made or worked
  rope: { name: '밧줄', kg: 0.2, stack: 20 },
  plank: { name: '널빤지', kg: 1.2, stack: 20, fuel: 0.9 },
  slab: { name: '구들장', kg: 2, stack: 10 },
  hanji: { name: '한지', kg: 0.1, stack: 20 },
  iron: { name: '쇳덩이', kg: 0.8, stack: 20 },
  hide: { name: '생가죽', kg: 1.2, stack: 20 },
  persimmon: { name: '풋감', kg: 0.12, stack: 20, keeps: 300, eat: { food: 3, water: 2 } },
  gal_r: { name: '감물 먹인 천', kg: 0.3, stack: 20 },
  gal: { name: '갈천', kg: 0.12, stack: 20 },
  leather: { name: '말린 가죽', kg: 0.8, stack: 20 },
  fur: { name: '두꺼운 모피', kg: 1.6, stack: 20 },
  gut: { name: '힘줄', kg: 0.05, stack: 20 },
  bone: { name: '뼈', kg: 0.3, stack: 20 },
  fat: { name: '기름', kg: 0.3, stack: 20, fuel: 1.5 },
  // Food
  berry: { name: '산딸기', kg: 0.05, stack: 50, keeps: 60, eat: { food: 4, water: 2 } },
  mushroom: { name: '버섯', kg: 0.05, stack: 20, keeps: 60, eat: { food: 5, sick: 0.25 } },
  mushroom_c: { name: '구운 버섯', kg: 0.05, stack: 20, keeps: 90, eat: { food: 9 } },
  coconut: { name: '코코넛', kg: 1, stack: 10, keeps: 400, eat: { food: 14, water: 22 } },
  seaweed: { name: '미역', kg: 0.1, stack: 20, keeps: 80, eat: { food: 4, water: -3 } },
  miyeok_d: { name: '말린 미역', kg: 0.02, stack: 50, keeps: 1600, as: 'seaweed', eat: { food: 3, water: -4 } },
  gim_r: { name: '물김', kg: 0.1, stack: 20, keeps: 48, eat: { food: 2, water: -2 } },
  gim: { name: '김', kg: 0.01, stack: 50, keeps: 1600, eat: { food: 2, water: -1 } },
  gimbap: { name: '김치 김밥', kg: 0.3, stack: 10, keeps: 36, eat: { food: 50, water: -2, buff: ['mend', 8] } },
  jogi_s: { name: '절인 조기', kg: 0.35, stack: 10, keeps: 240 },
  gulbi: { name: '굴비', kg: 0.2, stack: 20, keeps: 2400, eat: { food: 26, water: -6 } },
  tofu: { name: '두부', kg: 0.4, stack: 10, keeps: 36, eat: { food: 15, water: 3 } },
  honey: { name: '꿀', kg: 0.4, stack: 10, cures: ['infect'], eat: { food: 14, water: -2, rest: 10 } },
  egg: { name: '알', kg: 0.06, stack: 20, keeps: 120, eat: { food: 7, sick: 0.2 } },
  egg_c: { name: '구운 알', kg: 0.06, stack: 20, keeps: 72, eat: { food: 13 } },
  crab: { name: '게', kg: 0.4, stack: 10, keeps: 24, eat: { food: 8, sick: 0.5 } },
  crab_c: { name: '구운 게', kg: 0.3, stack: 10, keeps: 48, eat: { food: 20 } },
  fish: { name: '생선', kg: 0.7, stack: 10, keeps: 24, eat: { food: 12, sick: 0.35 } },
  fish_c: { name: '구운 생선', kg: 0.5, stack: 10, keeps: 60, eat: { food: 30 } },
  meat: { name: '고기', kg: 0.8, stack: 10, keeps: 30, eat: { food: 14, sick: 0.6 } },
  meat_c: { name: '구운 고기', kg: 0.6, stack: 10, keeps: 72, eat: { food: 38 } },
  jerky: { name: '말린 고기', kg: 0.2, stack: 20, keeps: 900, eat: { food: 22, water: -5 } },
  fish_d: { name: '말린 생선', kg: 0.15, stack: 20, keeps: 900, eat: { food: 18, water: -5 } },
  can: { name: '통조림', kg: 0.4, stack: 20, eat: { food: 34, water: 6, back: 'scrap' } },
  // Packed goods from before: they keep for ever, and nobody here can make them
  peach: { name: '복숭아 통조림', kg: 0.4, stack: 20, eat: { food: 22, water: 20, back: 'scrap' } },
  biscuit: { name: '건빵', kg: 0.15, stack: 20, eat: { food: 18, water: -6 } },
  choco: { name: '초콜릿', kg: 0.1, stack: 20, eat: { food: 15, rest: 6, buff: ['brisk', 2] } },
  noodles: { name: '라면', kg: 0.12, stack: 20, eat: { food: 12, water: -8 } },
  ramen: { name: '끓인 라면', kg: 0.6, stack: 10, keeps: 12, eat: { food: 46, water: 18, warm: 32, buff: ['hot', 5] } },
  coffee: { name: '커피 가루', kg: 0.05, stack: 20 },
  coffee_c: { name: '뜨거운 커피', kg: 0.6, stack: 10, eat: { water: 26, warm: 24, rest: 24, buff: ['brisk', 8] } },
  leaves: { name: '홍차 잎', kg: 0.05, stack: 20 },
  black_tea: { name: '뜨거운 홍차', kg: 0.6, stack: 10, eat: { water: 34, warm: 26, rest: 10, buff: ['hot', 8] } },
  soup: { name: '따뜻한 국', kg: 0.6, stack: 10, keeps: 30, eat: { food: 42, water: 22, warm: 30 } },
  skewer: { name: '고기 버섯 꼬치', kg: 0.5, stack: 10, keeps: 60, eat: { food: 48 } },
  razor: { name: '맛조개', kg: 0.08, stack: 20, keeps: 24, eat: { food: 4, sick: 0.35 } }, razor_c: { name: '구운 맛조개', kg: 0.06, stack: 20, keeps: 48, eat: { food: 10 } },
  mussel: { name: '홍합', kg: 0.06, stack: 20, keeps: 24, eat: { food: 3, sick: 0.35 } }, mussel_c: { name: '구운 홍합', kg: 0.05, stack: 20, keeps: 48, eat: { food: 9 } },
  octopus: { name: '낙지', kg: 0.5, stack: 10, keeps: 24, eat: { food: 9, rest: 6, sick: 0.3 } }, octopus_c: { name: '구운 낙지', kg: 0.4, stack: 10, keeps: 48, eat: { food: 26, rest: 12 } },
  snapper: { name: '참돔', kg: 2.2, stack: 10, keeps: 24, eat: { food: 26, sick: 0.35 }, rare: true },
  snapper_c: { name: '구운 참돔', kg: 1.6, stack: 10, keeps: 60, eat: { food: 62 } },
  potato: { name: '감자', kg: 0.2, stack: 20, keeps: 700, eat: { food: 6, sick: 0.15 } },
  potato_c: { name: '구운 감자', kg: 0.18, stack: 20, keeps: 90, eat: { food: 18, warm: 6 } },
  barley: { name: '보리', kg: 0.05, stack: 50, keeps: 2000 },
  bread: { name: '보리빵', kg: 0.3, stack: 20, keeps: 200, eat: { food: 30, buff: ['fed', 4] } },
  cabbage: { name: '양배추', kg: 0.9, stack: 10, keeps: 600, eat: { food: 10, water: 5 } },
  apple: { name: '사과', kg: 0.15, stack: 20, keeps: 500, eat: { food: 6, water: 5 } },
  camellia: { name: '동백꽃', kg: 0.02, stack: 50, keeps: 72, eat: { food: 1, water: 2 } },
  yuzu: { name: '유자', kg: 0.15, stack: 20, keeps: 500, eat: { food: 3, water: 8 } },
  yuzu_r: { name: '갓 재운 유자', kg: 0.4, stack: 20, keeps: 60, eat: { food: 6, water: 4 } },
  yuzu_c: { name: '유자청', kg: 0.4, stack: 20, keeps: 2000, eat: { food: 12, water: -4, warm: 4 } },
  yuzu_tea: { name: '유자차', kg: 0.6, stack: 10, eat: { food: 6, water: 32, warm: 24, rest: 10, buff: ['hot', 20] } },
  flax: { name: '삼', kg: 0.05, stack: 50 }, mosip: { name: '모시풀', kg: 0.05, stack: 50 }, samsil: { name: '삼실', kg: 0.04, stack: 50 }, mosisil: { name: '모시실', kg: 0.03, stack: 50 },
  sambe: { name: '삼베', kg: 0.1, stack: 20, as: 'cloth' }, mosi: { name: '모시', kg: 0.07, stack: 20 },
  hair: { name: '염소 털', kg: 0.05, stack: 50 },
  milk: { name: '염소젖', kg: 0.6, stack: 10, keeps: 36, eat: { food: 14, water: 24, back: 'bottle' } },
  cheese: { name: '치즈', kg: 0.3, stack: 20, keeps: 1600, eat: { food: 26, buff: ['fed', 5] } },
  seed_c: { name: '양배추 씨앗', kg: 0.01, stack: 50 },
  seed_f: { name: '삼씨', kg: 0.01, stack: 50 },
  seed_a: { name: '사과 씨앗', kg: 0.01, stack: 50 },
  // The Korean kitchen: what goes into a jar and what comes out of it (`FERMENT`)
  chili: { name: '고추', kg: 0.02, stack: 50, keeps: 700, eat: { food: 1, water: -4, warm: 3 } },
  napa: { name: '배추', kg: 1.2, stack: 10, keeps: 500, eat: { food: 9, water: 6 } },
  radish: { name: '무', kg: 0.6, stack: 10, keeps: 800, eat: { food: 7, water: 7 } },
  seed_h: { name: '고추 씨앗', kg: 0.01, stack: 50 },
  seed_n: { name: '배추 씨앗', kg: 0.01, stack: 50 },
  seed_r: { name: '무 씨앗', kg: 0.01, stack: 50 },
  yeolmu: { name: '열무', kg: 0.12, stack: 20, keeps: 72, eat: { food: 3, water: 3 } },
  yeol_r: { name: '갓 담근 열무김치', kg: 0.4, stack: 20, keeps: 36, eat: { food: 7, water: 8 } },
  yeol: { name: '열무김치', kg: 0.4, stack: 20, keeps: 100, eat: { food: 14, water: 13, zest: 6 } },
  napa_s: { name: '절인 배추', kg: 0.8, stack: 10, keeps: 72, eat: { food: 8, water: -2 } },
  jeot_r: { name: '갓 담근 젓갈', kg: 0.3, stack: 20, keeps: 48 },
  jeot: { name: '젓갈', kg: 0.3, stack: 20, keeps: 1600, eat: { food: 8, water: -10 } },
  kimchi_r: { name: '갓 담근 김치', kg: 0.5, stack: 20, keeps: 60, eat: { food: 12, water: 3 } },
  kimchi: { name: '배추김치', kg: 0.5, stack: 20, keeps: 200, eat: { food: 18, water: 4, zest: 6 } },
  kimchi_o: { name: '묵은지', kg: 0.5, stack: 20, keeps: 900, as: 'kimchi', eat: { food: 14, water: 4, zest: 6 } },
  kkak_r: { name: '갓 버무린 깍두기', kg: 0.4, stack: 20, keeps: 60, eat: { food: 9, water: 4 } },
  kkak: { name: '깍두기', kg: 0.4, stack: 20, keeps: 400, eat: { food: 15, water: 6, zest: 6 } },
  dong_r: { name: '갓 담근 동치미', kg: 0.7, stack: 10, keeps: 60, eat: { food: 4, water: 14 } },
  dong: { name: '동치미', kg: 0.7, stack: 10, keeps: 300, eat: { food: 8, water: 32, rest: 6, zest: 6 }, cures: ['poison'] },
  soy: { name: '콩', kg: 0.05, stack: 50, eat: { food: 2, sick: 0.1 } },
  meju_r: { name: '젖은 메주', kg: 1, stack: 10, keeps: 72 },
  meju: { name: '메주', kg: 0.8, stack: 10 },
  jang_r: { name: '메주 띄운 소금물', kg: 0.6, stack: 20, keeps: 72 },
  doen: { name: '된장', kg: 0.3, stack: 20, eat: { food: 5, water: -8 } },
  gan: { name: '간장', kg: 0.3, stack: 20 },
  gochu_r: { name: '갓 버무린 고추장', kg: 0.4, stack: 20, keeps: 72 },
  gochu: { name: '고추장', kg: 0.4, stack: 20, eat: { food: 6, water: -6, warm: 6 } },
  coil: { name: '옹기 흙가래', kg: 2, stack: 10 },
  jar1: { name: '작은 옹기', kg: 3, stack: 1 },
  jar2: { name: '옹기', kg: 6, stack: 1 },
  jar3: { name: '큰 옹기', kg: 12, stack: 1 },
  pumpkin: { name: '호박', kg: 1.8, stack: 10, keeps: 900, eat: { food: 14, water: 6 } },
  porridge: { name: '호박죽', kg: 0.6, stack: 10, keeps: 40, eat: { food: 44, water: 20, warm: 26, buff: ['hot', 6] } },
  stew: { name: '든든한 스튜', kg: 0.7, stack: 10, keeps: 40, eat: { food: 68, water: 18, warm: 30, buff: ['fed', 10] } },
  pine_tea: { name: '솔잎차', kg: 0.6, stack: 10, eat: { water: 30, warm: 18, rest: 8, buff: ['brisk', 5] } },
  // Out of the iron pan and the iron pot
  sancho: { name: '초피', kg: 0.02, stack: 50 },
  fries: { name: '감자튀김', kg: 0.4, stack: 10, keeps: 40, eat: { food: 62, water: -6, warm: 8, buff: ['fed', 5] } },
  saute: { name: '고기 감자 볶음', kg: 0.6, stack: 10, keeps: 48, eat: { food: 68, warm: 10, buff: ['fed', 5] } },
  hotpot: { name: '초피탕', kg: 0.7, stack: 10, keeps: 30, eat: { food: 44, water: 24, warm: 36, buff: ['hot', 10] } },
  braise: { name: '생선 감자 조림', kg: 0.5, stack: 10, keeps: 240, eat: { food: 48, warm: 8, buff: ['fed', 7] } },
  pan: { name: '무쇠 팬', kg: 1.6, stack: 1 },
  pot: { name: '무쇠솥', kg: 3, stack: 1 },
  // Water
  water_s: { name: '바닷물', kg: 0.6, stack: 10, eat: { water: -14, sick: 0.3, back: 'bottle' } },
  bottle: { name: '빈 물병', kg: 0.1, stack: 10 },
  waterskin: { name: '가죽 물주머니', kg: 0.3, stack: 1, holds: 3 },
  jerrycan: { name: '제리캔', kg: 1, stack: 1, holds: 10 },
  water_d: { name: '더러운 물', kg: 0.6, stack: 10, eat: { water: 34, sick: 0.45, back: 'bottle' } },
  water: { name: '맑은 물', kg: 0.6, stack: 10, eat: { water: 38, back: 'bottle' } },
  // Care
  herb: { name: '쑥', kg: 0.02, stack: 50, keeps: 240 },
  // Dug in the woods and out of the rocks
  naeng: { name: '냉이', kg: 0.05, stack: 20, keeps: 72, eat: { food: 3, water: 1 } },
  dallae: { name: '달래', kg: 0.04, stack: 20, keeps: 72, eat: { food: 3, warm: 2 } },
  deodeok: { name: '더덕', kg: 0.15, stack: 20, keeps: 480, eat: { food: 7, water: 3 } },
  deodeok_c: { name: '더덕구이', kg: 0.13, stack: 20, keeps: 72, eat: { food: 17, warm: 6, rest: 6, buff: ['mend', 5] } },
  namul: { name: '냉이무침', kg: 0.25, stack: 10, keeps: 48, eat: { food: 20, water: -2, rest: 4, buff: ['brisk', 5] } },
  insam: { name: '인삼', kg: 0.1, stack: 20, eat: { food: 6, warm: 14, rest: 24, buff: ['mend', 10] }, cures: ['poison'] },
  sam: { name: '산삼', kg: 0.06, stack: 10, rare: true, eat: { food: 10, warm: 40, rest: 70, hp: 50, buff: ['mend', 48] }, cures: ['poison', 'infect'] },
  sam_old: { name: '천종산삼', kg: 0.09, stack: 10, rare: true, eat: { food: 15, warm: 100, rest: 100, hp: 100, buff: ['mend', 96] }, cures: ['poison', 'infect', 'bleed'] },
  seed_s: { name: '인삼 씨', kg: 0.01, stack: 50 },
  // The paddy, the mortar, the press and the still
  byeo: { name: '벼', kg: 0.05, stack: 50 },
  rice: { name: '쌀', kg: 0.05, stack: 50 },
  bap: { name: '쌀밥', kg: 0.35, stack: 10, keeps: 30, eat: { food: 34, warm: 8, buff: ['fed', 6] } },
  tteok: { name: '인절미', kg: 0.25, stack: 20, keeps: 96, eat: { food: 26, rest: 6, buff: ['fed', 5] } },
  bibim: { name: '비빔밥', kg: 0.6, stack: 10, keeps: 24, eat: { food: 54, warm: 14, rest: 8, buff: ['hot', 8] } },
  bapsang: { name: '김치 밥상', kg: 0.9, stack: 10, keeps: 20, eat: { food: 60, water: 4, warm: 8, buff: ['fed', 14] } },
  goguma: { name: '고구마', kg: 0.2, stack: 20, keeps: 480, eat: { food: 8, water: 2 } },
  goguma_c: { name: '군고구마', kg: 0.18, stack: 20, keeps: 48, eat: { food: 25, warm: 16, rest: 4, buff: ['fed', 4] } },
  goguma_d: { name: '고구마말랭이', kg: 0.08, stack: 50, keeps: 900, eat: { food: 17, water: -2, rest: 3 } },
  sesame: { name: '참깨', kg: 0.02, stack: 50 },
  sesame_c: { name: '볶은 참깨', kg: 0.02, stack: 50 },
  // Oak, bamboo, kudzu and camellia
  dotori: { name: '도토리', kg: 0.02, stack: 50, keeps: 900, eat: { food: 1, sick: 0.3 } },
  dotori_f: { name: '도토리 가루', kg: 0.05, stack: 50, keeps: 2400 },
  muk: { name: '도토리묵', kg: 0.3, stack: 10, keeps: 60, eat: { food: 22, water: 12, buff: ['quench', 4] } },
  bamboo: { name: '대나무', kg: 1, stack: 20, fuel: 0.7 },
  juksun: { name: '죽순', kg: 0.3, stack: 20, keeps: 60, eat: { food: 4, water: 2, sick: 0.35 } },
  juksun_c: { name: '삶은 죽순', kg: 0.28, stack: 20, keeps: 120, eat: { food: 14, water: 5 } },
  vine: { name: '칡덩굴', kg: 0.1, stack: 50 },
  chik: { name: '칡뿌리', kg: 0.5, stack: 20, keeps: 900, eat: { food: 7, water: 4 } },
  chik_tea: { name: '칡차', kg: 0.6, stack: 10, eat: { water: 32, warm: 20, rest: 8, sobers: 0.5 } },
  dongbaek_s: { name: '동백 씨', kg: 0.02, stack: 50 },
  dongbaek: { name: '동백기름', kg: 0.35, stack: 10, fuel: 1.5 },
  eunhaeng: { name: '은행', kg: 0.02, stack: 50, keeps: 400, eat: { food: 2, sick: 0.5 } },
  eunhaeng_c: { name: '구운 은행', kg: 0.05, stack: 20, keeps: 120, eat: { food: 9, warm: 4 } },
  chamgi: { name: '참기름', kg: 0.35, stack: 10 },
  nuruk_r: { name: '누룩 덩이', kg: 0.5, stack: 10 },
  nuruk: { name: '누룩', kg: 0.35, stack: 10 },
  mak_r: { name: '술밑', kg: 0.6, stack: 20, keeps: 72 },
  makgeolli: { name: '막걸리', kg: 0.6, stack: 20, keeps: 240, eat: { food: 8, water: 22, rest: 10, drunk: 0.3 } },
  soju: { name: '소주', kg: 0.35, stack: 10, fuel: 1, eat: { water: 4, rest: 6, drunk: 0.6 } },
  gori: { name: '소줏고리', kg: 4, stack: 1 },
  moss: { name: '이끼', kg: 0.02, stack: 50 },
  bandage: { name: '붕대', kg: 0.05, stack: 20, cures: ['bleed'] },
  dressing: { name: '이끼 붕대', kg: 0.08, stack: 20, cures: ['bleed', 'infect'] },
  antiseptic: { name: '소독약', kg: 0.15, stack: 10, cures: ['infect'] },
  splint: { name: '부목', kg: 0.4, stack: 10, cures: ['sprain'] },
  tea: { name: '쑥차', kg: 0.6, stack: 10, cures: ['poison', 'infect'], eat: { water: 25, warm: 22, rest: 5 } },
  // Tools
  knife: { name: '돌칼', kg: 0.3, stack: 1, tool: t('knife', 1, 9, 60, 'flint') },
  axe: { name: '돌도끼', kg: 1.2, stack: 1, tool: t('axe', 1, 14, 70, 'stone') },
  pick: { name: '돌곡괭이', kg: 1.5, stack: 1, tool: t('pick', 1, 12, 60, 'stone') },
  spear: { name: '창', kg: 1, stack: 1, tool: t('spear', 1, 22, 50, 'flint') },
  bow: { name: '활', kg: 0.8, stack: 1, tool: t('bow', 1, 26, 80, 'gut') },
  rifle: { name: '낡은 사냥총', kg: 3.6, stack: 1, tool: t('gun', 1, 95, 45, 'scrap'), rare: true },
  round: { name: '사냥총탄', kg: 0.03, stack: 50 },
  pistol: { name: '낡은 권총', kg: 1, stack: 1, tool: t('gun', 1, 46, 70, 'scrap'), rare: true },
  bullet: { name: '권총탄', kg: 0.015, stack: 50 },
  hunting_knife: { name: '사냥칼', kg: 0.35, stack: 1, tool: t('knife', 2, 18, 160, 'iron') },
  machete: { name: '정글도', kg: 0.8, stack: 1, tool: t('knife', 2, 28, 180, 'iron') },
  arrow: { name: '화살', kg: 0.05, stack: 50, tip: 0, lasts: 5 },
  iron_arrow: { name: '쇠촉 화살', kg: 0.07, stack: 50, tip: 10, lasts: 12 },
  club: { name: '몽둥이', kg: 1.6, stack: 1, tool: t('club', 1, 18, 70, 'stick') },
  shovel: { name: '삽', kg: 1.4, stack: 1, tool: t('dig', 1, 12, 80, 'stick') },
  bait: { name: '미끼', kg: 0.02, stack: 50 },
  rod: { name: '낚싯대', kg: 0.6, stack: 1, tool: t('rod', 1, 3, 40, 'rope') },
  drill: { name: '불피우개', kg: 0.3, stack: 1, tool: t('fire', 0.75, 2, 15, 'stick') },
  striker: { name: '부싯돌과 쇠', kg: 0.3, stack: 1, tool: t('fire', 0.9, 2, 60, 'flint') },
  matches: { name: '성냥', kg: 0.02, stack: 1, tool: t('fire', 1, 1, 8, '') },
  lighter: { name: '라이터', kg: 0.05, stack: 1, tool: t('fire', 1, 1, 12, 'fat') },
  torch: { name: '횃불', kg: 0.5, stack: 10, tool: t('light', 1, 10, 1, 'resin') },
  lantern: { name: '등불', kg: 0.9, stack: 1, tool: { ...t('light', 2, 4, 1, 'fat'), also: 'dongbaek' } },
  crystal_lamp: { name: '수정 등', kg: 0.8, stack: 1, tool: { ...t('light', 3, 4, 1, ''), cold: true, burn: 2 } },
  sunglass: { name: '수정 돋보기', kg: 0.2, stack: 1, tool: { ...t('fire', 1, 1, 400, 'crystal'), sun: true } },
  pulley_bow: { name: '도르래 활', kg: 1.4, stack: 1, tool: { ...t('bow', 3, 44, 260, 'gut') } },
  bitchang: { name: '빗창', kg: 0.4, stack: 1, tool: t('pry', 1, 6, 160, 'iron') }, tewak: { name: '테왁', kg: 1.2, stack: 1 },
  sora: { name: '소라', kg: 0.15, stack: 20, keeps: 24, eat: { food: 6, sick: 0.25 } }, seonggye: { name: '성게', kg: 0.1, stack: 20, keeps: 16, eat: { food: 9, rest: 4, sick: 0.05 } }, haesam: { name: '해삼', kg: 0.3, stack: 10, keeps: 24, eat: { food: 7, rest: 8, sick: 0.1 } }, jeonbok: { name: '전복', kg: 0.3, stack: 10, keeps: 36, eat: { food: 10, rest: 6, sick: 0.15 }, rare: true },
  meongge: { name: '멍게', kg: 0.25, stack: 10, keeps: 20, eat: { food: 7, water: 4, rest: 3, sick: 0.06 } }, muneo: { name: '문어', kg: 2, stack: 1, keeps: 24, eat: { food: 14, rest: 8, sick: 0.3 }, rare: true }, muneo_c: { name: '구운 문어', kg: 1.6, stack: 10, keeps: 48, eat: { food: 42, rest: 18 } },
  sora_c: { name: '구운 소라', kg: 0.1, stack: 20, keeps: 48, eat: { food: 15 } }, jeonbok_c: { name: '구운 전복', kg: 0.2, stack: 10, keeps: 48, eat: { food: 28, rest: 10 } }, haesam_d: { name: '말린 해삼', kg: 0.04, stack: 20, keeps: 1600, eat: { food: 10, rest: 6, water: -4 } },
  iron_knife: { name: '쇠칼', kg: 0.3, stack: 1, tool: t('knife', 2, 15, 200, 'iron') },
  iron_axe: { name: '쇠도끼', kg: 1.6, stack: 1, tool: t('axe', 2, 24, 260, 'iron') },
  iron_pick: { name: '쇠곡괭이', kg: 2, stack: 1, tool: t('pick', 2, 20, 220, 'iron') },
  glass_spear: { name: '흑요석 창', kg: 1.1, stack: 1, tool: t('spear', 2, 38, 70, 'obsidian') },
  iron_spear: { name: '쇠창', kg: 1.4, stack: 1, tool: t('spear', 3, 48, 200, 'iron') },
  star_axe: { name: '별쇠 도끼', kg: 1.4, stack: 1, tool: t('axe', 3, 44, 900, 'star'), rare: true },
  star_spear: { name: '별쇠 창', kg: 1.2, stack: 1, tool: t('spear', 4, 66, 700, 'star'), rare: true },
  // Clothes
  knapsack: { name: '등산 배낭', kg: 1.2, stack: 1, wear: { slot: 'back', warm: 0, dry: 0, fix: 'cloth', carry: 16 }, rare: true },
  gloves: { name: '작업 장갑', kg: 0.15, stack: 1, wear: { slot: 'hands', warm: 1.8, dry: 0.1, fix: 'cloth', guard: 0.03 } },
  pack: { name: '천 배낭', kg: 0.5, stack: 1, wear: { slot: 'back', warm: 0, dry: 0, fix: 'cloth', carry: 6 } },
  saddle: { name: '안장', kg: 5, stack: 1 },
  panniers: { name: '짐바구니', kg: 2.5, stack: 1 },
  frame: { name: '지게', kg: 1.5, stack: 1, wear: { slot: 'back', warm: 0, dry: 0, fix: 'rope', carry: 8, bulk: 0.5, speed: -0.06 } },
  palm_hat: { name: '삿갓', kg: 0.2, stack: 1, wear: { cool: 2, slot: 'head', warm: 0.5, dry: 0.25, fix: 'fibre' } },
  wool_hat: { name: '천 모자', kg: 0.2, stack: 1, wear: { slot: 'head', warm: 2.5, dry: 0, fix: 'cloth' } },
  fur_hat: { name: '남바위', kg: 0.5, stack: 1, wear: { slot: 'head', warm: 4.5, dry: 0.15, fix: 'leather' } },
  shirt: { name: '낡은 셔츠', kg: 0.3, stack: 1, wear: { slot: 'body', warm: 1.5, dry: 0, fix: 'cloth' } },
  sweater: { name: '무명 저고리', kg: 0.6, stack: 1, wear: { slot: 'under', warm: 3.5, dry: 0, fix: 'cloth' } },
  hide_vest: { name: '가죽 배자', kg: 1, stack: 1, wear: { slot: 'under', warm: 4, dry: 0, fix: 'leather', guard: 0.08 } },
  wraps: { name: '천 토시', kg: 0.1, stack: 1, wear: { slot: 'hands', warm: 1, dry: 0, fix: 'cloth' } },
  mitts: { name: '털토시', kg: 0.3, stack: 1, wear: { slot: 'hands', warm: 3, dry: 0.1, fix: 'leather' } },
  dorongi: { name: '도롱이', kg: 1, stack: 1, wear: { slot: 'body', warm: 2.5, dry: 0.5, fix: 'fibre', tough: 0.8 } },
  raincoat: { name: '돛천 비옷', kg: 1.1, stack: 1, wear: { slot: 'body', warm: 3.5, dry: 0.65, fix: 'sail' } },
  coat: { name: '누비 두루마기', kg: 1.8, stack: 1, wear: { slot: 'body', warm: 7, dry: 0.3, fix: 'cloth', guard: 0.06 } },
  fur_coat: { name: '모피 두루마기', kg: 3, stack: 1, wear: { slot: 'body', warm: 13, dry: 0.3, fix: 'leather', guard: 0.15 } },
  scale_vest: { name: '비늘 갑옷', kg: 4, stack: 1, wear: { slot: 'body', warm: 6, dry: 0.4, fix: 'leather', guard: 0.4 }, rare: true },
  white_cloak: { name: '흰 늑대 두루마기', kg: 2.6, stack: 1, wear: { slot: 'body', warm: 16, dry: 0.45, fix: 'fur', guard: 0.2, quiet: 0.3 }, rare: true },
  trousers: { name: '낡은 바지', kg: 0.5, stack: 1, wear: { slot: 'legs', warm: 1.5, dry: 0, fix: 'cloth' } },
  hide_trousers: { name: '가죽 바지', kg: 1.3, stack: 1, wear: { slot: 'legs', warm: 6, dry: 0.25, fix: 'leather', guard: 0.1 } },
  boots: { name: '낡은 장화', kg: 0.9, stack: 1, wear: { slot: 'feet', warm: 2, dry: 0.15, speed: 0.03, fix: 'leather' } },
  fur_boots: { name: '가죽 털장화', kg: 1.2, stack: 1, wear: { slot: 'feet', warm: 5, dry: 0.25, speed: 0.05, fix: 'leather' } },
  jipsin: { name: '짚신', kg: 0.3, stack: 1, wear: { slot: 'feet', warm: 0.3, dry: 0, speed: 0.04, quiet: 0.08, fix: 'fibre', tough: 0.5 } },
  seolpi: { name: '설피', kg: 1.3, stack: 1, wear: { slot: 'feet', warm: 2, dry: 0.15, snow: 0.18, fix: 'leather' } },
};

/** What a frame on the back is made for: it keeps only a share (`bulk`) of its weight there. */
export const BULKY = new Set(['log', 'plank', 'stone', 'clay', 'ore', 'coal', 'iron', 'scrap', 'hide', 'pumpkin']);
/** Seconds it takes to change a part of the pack one wears. */
export const REFIT = 5;
/** Seconds a shave takes. */
export const SHAVE = 4;
/** What comes apart in the hands, one piece at a time: into what, how many, and the tool it takes. Worn tools and clothes give back part of what mends them (`scraps`). */
export const SPLIT: Record<string, { to: string; n: number; tool?: ToolKind }> = { sail: { to: 'cloth', n: 4, tool: 'knife' }, log: { to: 'stick', n: 5, tool: 'axe' }, bamboo: { to: 'stick', n: 3, tool: 'knife' }, torch: { to: 'stick', n: 1 }, rope: { to: 'fibre', n: 2 }, lantern: { to: 'scrap', n: 1 } };

export interface Recipe {
  out: string; n?: number; in: Record<string, number>; secs: number;
  /** Its materials are picked: the list of `MIXES` it stands under. Only the first of a list is shown. */
  mix?: string;
  /** What it is cooked in: one goes on the fire with the food and comes off with it. */
  ware?: 'pan' | 'pot' | 'gori';
  /** Parts changed on the pack one wears, not a thing of its own. */
  onto?: boolean;
  /** Work for a gathering: with a friend close by it goes faster and makes this many more. */
  shared?: number;
  /** Things left over. */
  back?: Record<string, number>;
  /** A tool of this kind in the pack; it is not used up but it wears. */
  tool?: ToolKind;
  at?: 'fire' | 'bench' | 'loader' | 'kiln' | 'furnace' | 'mortar' | 'press' | 'mulle' | 'beteul';
  group: 'basic' | 'tool' | 'food' | 'care' | 'wear' | 'build';
}
export const RECIPES: Recipe[] = [
  { out: 'rope', in: { fibre: 4 }, secs: 2, group: 'basic' },
  { out: 'rope', in: { flax: 2 }, secs: 2, group: 'basic' },
  { out: 'rope', in: { vine: 3 }, secs: 2, group: 'basic' },
  { out: 'cloth', in: { flax: 4 }, secs: 5, group: 'basic' },
  { out: 'samsil', n: 3, in: { flax: 3 }, secs: 5, at: 'mulle', group: 'basic' }, { out: 'mosisil', n: 3, in: { mosip: 4 }, secs: 6, at: 'mulle', group: 'basic' },
  { out: 'sambe', n: 2, in: { samsil: 4 }, secs: 9, at: 'beteul', group: 'basic' }, { out: 'mosi', n: 2, in: { mosisil: 5 }, secs: 12, at: 'beteul', group: 'basic' },
  { out: 'cloth', in: { hair: 3 }, secs: 5, group: 'basic' },
  { out: 'hanji', in: { fibre: 10, water: 1 }, secs: 5, group: 'basic' },
  { out: 'slab', in: { stone: 3, clay: 1 }, secs: 5, group: 'basic' },
  { out: 'plank', n: 3, in: { log: 1 }, tool: 'axe', secs: 4, group: 'basic' },
  { out: 'nails', n: 8, in: { scrap: 1 }, secs: 5, at: 'fire', group: 'basic' },
  { out: 'iron', in: { ore: 2, coal: 1 }, secs: 8, at: 'kiln', group: 'basic' },
  { out: 'iron', in: { scrap: 3, charcoal: 2 }, secs: 8, at: 'kiln', group: 'basic' },
  { out: 'iron', n: 2, in: { ore: 3, coal: 1 }, secs: 10, at: 'furnace', group: 'basic' },
  { out: 'lead', in: { lead_ore: 2, charcoal: 2 }, secs: 8, at: 'furnace', group: 'basic' },
  /* saltpetre comes out of old dung earth, washed with ash and boiled down */ { out: 'nitre', n: 2, in: { compost: 2, charcoal: 1 }, secs: 8, at: 'kiln', group: 'basic' },
  { out: 'coil', in: { clay: 3, water: 1 }, secs: 6, group: 'basic' },
  { out: 'jar1', in: { coil: 1, charcoal: 1 }, secs: 8, at: 'kiln', group: 'basic' },
  { out: 'jar2', in: { coil: 2, charcoal: 2 }, secs: 11, at: 'kiln', group: 'basic' },
  { out: 'jar3', in: { coil: 4, charcoal: 3 }, secs: 15, at: 'kiln', group: 'basic' },
  { out: 'powder', n: 3, in: { nitre: 2, sulfur: 1, charcoal: 1 }, secs: 6, at: 'loader', group: 'tool' },
  { out: 'round', n: 3, in: { lead: 1, scrap: 1, powder: 3 }, secs: 8, at: 'loader', group: 'tool' },
  { out: 'bullet', n: 6, in: { lead: 1, scrap: 1, powder: 3 }, secs: 8, at: 'loader', group: 'tool' },
  { out: 'compost', n: 2, in: { seaweed: 4, fibre: 4 }, secs: 4, group: 'basic' },
  { out: 'knife', mix: 'knife', in: { flint: 1, stick: 1, fibre: 2 }, secs: 4, group: 'tool' },
  { out: 'axe', mix: 'axe', in: { stone: 2, stick: 1, rope: 1 }, secs: 5, group: 'tool' },
  { out: 'pick', mix: 'pick', in: { stone: 3, stick: 2, rope: 1 }, secs: 6, group: 'tool' },
  { out: 'spear', mix: 'spear', in: { stick: 2, flint: 1, rope: 1 }, secs: 5, group: 'tool' },
  { out: 'drill', in: { stick: 2, fibre: 3 }, secs: 4, group: 'tool' },
  { out: 'matches', in: { sulfur: 2, stick: 1 }, secs: 5, group: 'tool' },
  { out: 'striker', in: { flint: 1, scrap: 1 }, secs: 5, group: 'tool' },
  { out: 'club', mix: 'club', in: { stick: 3, stone: 1, rope: 1 }, secs: 5, group: 'tool' },
  { out: 'shovel', mix: 'shovel', in: { stick: 2, stone: 1, rope: 1 }, secs: 5, group: 'tool' },
  { out: 'bait', n: 4, in: { shell: 2, seaweed: 1 }, secs: 3, group: 'tool' },
  { out: 'bait', n: 6, in: { crab: 1 }, secs: 3, group: 'tool' },
  { out: 'torch', mix: 'torch', in: { stick: 1, fibre: 4, resin: 1 }, secs: 3, group: 'tool' },
  { out: 'rod', mix: 'rod', in: { stick: 2, rope: 1, bone: 1 }, secs: 5, group: 'tool' },
  { out: 'bow', mix: 'bow', in: { stick: 3, gut: 2 }, secs: 8, tool: 'knife', group: 'tool' },
  { out: 'arrow', mix: 'arrow', n: 4, in: { stick: 2, flint: 1, feather: 2 }, secs: 5, tool: 'knife', group: 'tool' },
  { out: 'iron_arrow', mix: 'arrow', n: 6, in: { stick: 2, iron: 1, feather: 2 }, secs: 7, at: 'bench', group: 'tool' },
  { out: 'iron_spear', mix: 'spear', in: { iron: 2, stick: 2, leather: 1 }, secs: 10, at: 'bench', group: 'tool' },
  { out: 'star_axe', mix: 'axe', in: { star: 2, stick: 1, leather: 1 }, secs: 14, at: 'bench', group: 'tool' },
  { out: 'star_spear', mix: 'spear', in: { star: 2, stick: 2, gut: 2 }, secs: 14, at: 'bench', group: 'tool' },
  { out: 'glass_spear', mix: 'spear', in: { obsidian: 2, stick: 2, gut: 2 }, secs: 7, at: 'bench', group: 'tool' },
  { out: 'bitchang', in: { iron: 1, rope: 1 }, secs: 7, at: 'bench', group: 'tool' }, { out: 'tewak', in: { pumpkin: 1, stick: 3, fibre: 8, rope: 2 }, secs: 9, group: 'tool' },
  { out: 'iron_knife', mix: 'knife', in: { iron: 1, bone: 1, leather: 1 }, secs: 9, at: 'bench', group: 'tool' },
  { out: 'pan', in: { iron: 2 }, secs: 10, at: 'bench', group: 'tool' },
  { out: 'pot', in: { iron: 4 }, secs: 14, at: 'bench', group: 'tool' },
  { out: 'iron_axe', mix: 'axe', in: { iron: 2, stick: 1, leather: 1 }, secs: 10, at: 'bench', group: 'tool' },
  { out: 'iron_pick', mix: 'pick', in: { iron: 3, stick: 2, leather: 1 }, secs: 10, at: 'bench', group: 'tool' },
  { out: 'waterskin', in: { leather: 1, rope: 1, resin: 1 }, secs: 7, group: 'tool' },
  { out: 'lantern', in: { scrap: 2, bottle: 1, fat: 1 }, secs: 8, at: 'bench', group: 'tool' },
  { out: 'lantern', in: { scrap: 2, bottle: 1, dongbaek: 1 }, secs: 8, at: 'bench', group: 'tool' },
  { out: 'crystal_lamp', in: { crystal: 2, gear: 2, scrap: 2 }, secs: 12, at: 'bench', group: 'tool' },
  { out: 'sunglass', in: { crystal: 3, leather: 1 }, secs: 10, at: 'bench', group: 'tool' },
  { out: 'pulley_bow', in: { pulley: 2, iron: 2, plank: 1, gut: 3 }, secs: 14, at: 'bench', group: 'tool' },
  { out: 'saddle', in: { plank: 3, leather: 4, fibre: 8, rope: 2 }, secs: 14, at: 'bench', group: 'tool' },
  { out: 'panniers', in: { stick: 8, fibre: 12, rope: 1 }, secs: 10, group: 'tool' },
  { out: 'jerrycan', in: { valve: 1, iron: 2 }, secs: 12, at: 'bench', group: 'tool' },
  { out: 'water', in: { water_d: 1 }, secs: 15, at: 'fire', group: 'food' },
  { out: 'water', in: { water_s: 2 }, back: { salt: 1, bottle: 1 }, secs: 24, at: 'fire', group: 'food' },
  { out: 'jerky', mix: 'jerky', in: { meat: 1, salt: 1 }, secs: 4, tool: 'knife', group: 'food' },
  { out: 'fish_d', mix: 'jerky', in: { fish: 1, salt: 1 }, secs: 4, tool: 'knife', group: 'food' },
  ...Object.entries({ cod: 3, yellowtail: 3, salmon: 3, carp: 2 }).map(([k, n]): Recipe => ({ out: 'fish', n, in: { [k]: 1 }, secs: 4, tool: 'knife', group: 'food' })),
  { out: 'razor_c', in: { razor: 1 }, secs: 6, at: 'fire', group: 'food' }, { out: 'mussel_c', in: { mussel: 1 }, secs: 6, at: 'fire', group: 'food' }, { out: 'octopus_c', in: { octopus: 1 }, secs: 10, at: 'fire', group: 'food' }, { out: 'muneo_c', in: { muneo: 1 }, secs: 18, at: 'fire', group: 'food' },
  { out: 'sora_c', in: { sora: 1 }, back: { shell: 1 }, secs: 8, at: 'fire', group: 'food' }, { out: 'jeonbok_c', in: { jeonbok: 1 }, back: { shell: 1 }, secs: 10, at: 'fire', group: 'food' },
  { out: 'snapper_c', in: { snapper: 1 }, secs: 21, at: 'fire', group: 'food' },
  { out: 'potato_c', in: { potato: 1 }, secs: 12, at: 'fire', group: 'food' },
  { out: 'bread', mix: 'bread', n: 2, in: { barley: 6, water: 1 }, secs: 24, at: 'fire', group: 'food' },
  { out: 'porridge', mix: 'porridge', n: 2, in: { pumpkin: 1, water: 2 }, secs: 27, at: 'fire', group: 'food' },
  { out: 'stew', mix: 'soup', in: { meat: 1, potato: 2, salt: 1, water: 1 }, secs: 30, at: 'fire', group: 'food' },
  { out: 'pine_tea', mix: 'tea', in: { resin: 1, berry: 3, water: 1 }, secs: 15, at: 'fire', group: 'food' },
  { out: 'ramen', mix: 'ramen', in: { noodles: 1, water: 1 }, secs: 15, at: 'fire', group: 'food' },
  { out: 'coffee_c', mix: 'tea', in: { coffee: 1, water: 1 }, secs: 12, at: 'fire', group: 'food' },
  { out: 'yuzu_tea', mix: 'tea', in: { yuzu_c: 1, water: 1 }, secs: 12, at: 'fire', group: 'food' },
  { out: 'yuzu_r', n: 3, in: { yuzu: 3, camellia: 8 }, secs: 9, group: 'food', shared: 1 },
  { out: 'black_tea', mix: 'tea', in: { leaves: 1, water: 1 }, secs: 12, at: 'fire', group: 'food' },
  { out: 'seed_p', n: 4, in: { pumpkin: 1 }, secs: 2, group: 'food' },
  { out: 'seed_b', n: 2, in: { barley: 1 }, secs: 1, group: 'food' },
  { out: 'fish_c', in: { fish: 1 }, secs: 15, at: 'fire', group: 'food' },
  { out: 'meat_c', in: { meat: 1 }, secs: 18, at: 'fire', group: 'food' },
  { out: 'crab_c', in: { crab: 1 }, secs: 12, at: 'fire', group: 'food' },
  { out: 'cheese', in: { milk: 2, salt: 1 }, back: { bottle: 2 }, secs: 28, at: 'fire', group: 'food' },
  { out: 'egg_c', in: { egg: 1 }, secs: 9, at: 'fire', group: 'food' },
  { out: 'mushroom_c', in: { mushroom: 1 }, secs: 9, at: 'fire', group: 'food' },
  { out: 'napa_s', n: 2, in: { napa: 2, salt: 2 }, secs: 6, group: 'food', shared: 1 },
  { out: 'jeot_r', n: 3, in: { fish: 2, salt: 2 }, secs: 6, group: 'food', shared: 1 },
  /* what the flats give goes into the same jar */ { out: 'jeot_r', n: 2, in: { razor: 6, salt: 1 }, secs: 6, group: 'food', shared: 1 }, { out: 'jeot_r', n: 3, in: { octopus: 2, salt: 2 }, secs: 6, group: 'food', shared: 1 },
  { out: 'kimchi_r', n: 5, in: { napa_s: 2, chili: 4, radish: 1, jeot: 1 }, secs: 14, group: 'food', shared: 2 },
  { out: 'kkak_r', n: 4, in: { radish: 3, chili: 2, salt: 1 }, secs: 9, group: 'food', shared: 1 },
  { out: 'yeol_r', n: 3, in: { yeolmu: 4, chili: 1, salt: 1, water: 1 }, secs: 7, group: 'food', shared: 1 },
  { out: 'dong_r', n: 2, in: { radish: 2, water: 2, salt: 2 }, secs: 7, group: 'food', shared: 1 },
  { out: 'meju_r', in: { soy: 8, water: 1, fibre: 2 }, secs: 30, at: 'fire', group: 'food', ware: 'pot' },
  { out: 'jang_r', n: 6, in: { meju: 2, water: 3, salt: 3 }, secs: 8, group: 'food', shared: 2 },
  { out: 'gochu_r', n: 4, in: { meju: 1, chili: 6, barley: 4, salt: 1 }, secs: 10, group: 'food', shared: 1 },
  { out: 'rice', n: 3, in: { byeo: 4 }, secs: 5, at: 'mortar', group: 'food' },
  { out: 'bap', n: 2, in: { rice: 4, water: 1 }, secs: 24, at: 'fire', group: 'food', ware: 'pot' },
  { out: 'tteok', n: 3, in: { bap: 2, soy: 3 }, secs: 9, at: 'mortar', group: 'food' },
  { out: 'bibim', mix: 'bibim', in: { bap: 1, naeng: 2, gochu: 1 }, secs: 5, group: 'food' },
  { out: 'gimbap', mix: 'gimbap', in: { bap: 1, gim: 2, kimchi: 1 }, secs: 6, group: 'food' },
  { out: 'jogi_s', n: 2, in: { jogi: 2, salt: 1 }, secs: 4, group: 'food' },
  { out: 'tofu', n: 3, in: { soy: 8, salt: 1, water: 1 }, secs: 30, at: 'fire', group: 'food', ware: 'pot' },
  { out: 'bapsang', mix: 'bapsang', in: { bap: 1, kimchi: 1 }, secs: 6, group: 'food' },
  { out: 'goguma_c', in: { goguma: 1 }, secs: 12, at: 'fire', group: 'food' },
  { out: 'sesame_c', n: 6, in: { sesame: 6 }, secs: 9, at: 'fire', group: 'food', ware: 'pan' },
  { out: 'eunhaeng_c', n: 2, in: { eunhaeng: 8 }, secs: 8, at: 'fire', group: 'food', ware: 'pan' },
  { out: 'chamgi', in: { sesame_c: 12 }, secs: 12, at: 'press', group: 'food' },
  { out: 'dongbaek', in: { dongbaek_s: 12 }, secs: 12, at: 'press', group: 'basic' },
  { out: 'dotori_f', n: 3, in: { dotori: 8, water: 1 }, secs: 7, at: 'mortar', group: 'food' },
  { out: 'muk', n: 2, in: { dotori_f: 3, water: 2 }, secs: 24, at: 'fire', group: 'food', ware: 'pot' },
  { out: 'juksun_c', in: { juksun: 1 }, secs: 15, at: 'fire', group: 'food' },
  { out: 'chik_tea', mix: 'tea', in: { chik: 1, water: 1 }, secs: 15, at: 'fire', group: 'food' },
  { out: 'nuruk_r', in: { barley: 6, water: 1, fibre: 2 }, secs: 6, group: 'food' },
  { out: 'mak_r', n: 4, in: { bap: 2, nuruk: 1, water: 3 }, secs: 8, group: 'food', shared: 2 },
  { out: 'soju', in: { makgeolli: 3 }, secs: 32, at: 'fire', group: 'food', ware: 'gori' },
  { out: 'gori', in: { coil: 3, charcoal: 3 }, secs: 14, at: 'kiln', group: 'basic' },
  { out: 'antiseptic', in: { soju: 1, moss: 1 }, secs: 4, group: 'care' },
  { out: 'deodeok_c', in: { deodeok: 1 }, secs: 10, at: 'fire', group: 'food' },
  { out: 'namul', mix: 'namul', in: { naeng: 3, doen: 1 }, secs: 5, group: 'food' },
  { out: 'fries', mix: 'fries', in: { fat: 1, potato: 3, salt: 1 }, secs: 15, at: 'fire', group: 'food', ware: 'pan' },
  { out: 'saute', mix: 'saute', in: { meat: 1, potato: 2, salt: 1 }, secs: 15, at: 'fire', group: 'food', ware: 'pan' },
  { out: 'hotpot', mix: 'hotpot', n: 3, in: { water: 3, fish: 2, potato: 3, sancho: 2 }, secs: 36, at: 'fire', group: 'food', ware: 'pot' },
  { out: 'braise', mix: 'braise', n: 2, in: { water: 1, fish: 2, potato: 3, salt: 2 }, secs: 42, at: 'fire', group: 'food', ware: 'pot' },
  { out: 'soup', mix: 'soup', in: { meat: 1, mushroom: 2, water: 1 }, secs: 24, at: 'fire', group: 'food' },
  { out: 'skewer', mix: 'skewer', in: { stick: 1, meat: 1, mushroom: 2 }, secs: 21, at: 'fire', group: 'food' },
  { out: 'bandage', n: 2, in: { cloth: 1 }, secs: 2, group: 'care' },
  { out: 'dressing', in: { bandage: 1, moss: 2 }, secs: 3, group: 'care' },
  { out: 'splint', in: { stick: 2, cloth: 1 }, secs: 3, group: 'care' },
  { out: 'tea', mix: 'tea', in: { herb: 2, water: 1 }, secs: 15, at: 'fire', group: 'care' },
  { out: 'palm_hat', mix: 'palm_hat', in: { fibre: 12 }, secs: 5, group: 'wear' },
  { out: 'gal_r', in: { cloth: 1, persimmon: 2 }, secs: 3, group: 'basic' },
  { out: 'dorongi', mix: 'coat', in: { fibre: 24, rope: 1 }, secs: 9, group: 'wear' },
  { out: 'jipsin', mix: 'fur_boots', in: { fibre: 14 }, secs: 6, group: 'wear' },
  { out: 'seolpi', mix: 'fur_boots', in: { leather: 2, stick: 6, gut: 2 }, secs: 8, group: 'wear' },
  { out: 'pack', mix: 'pack', in: { cloth: 4, rope: 2 }, secs: 8, group: 'wear' },
  { out: 'frame', mix: 'frame', in: { stick: 6, rope: 3, cloth: 2 }, secs: 8, group: 'wear' },
  { out: 'wool_hat', mix: 'palm_hat', in: { cloth: 3 }, secs: 5, group: 'wear' },
  { out: 'wraps', mix: 'wraps', in: { cloth: 2 }, secs: 4, group: 'wear' },
  { out: 'sweater', mix: 'sweater', in: { cloth: 6, gut: 1 }, secs: 8, group: 'wear' },
  { out: 'mitts', mix: 'wraps', in: { fur: 1, gut: 1 }, secs: 7, at: 'bench', group: 'wear' },
  { out: 'hide_vest', mix: 'sweater', in: { leather: 3, gut: 1 }, secs: 8, at: 'bench', group: 'wear' },
  { out: 'raincoat', mix: 'coat', in: { sail: 2, rope: 1, resin: 3 }, secs: 8, group: 'wear' },
  { out: 'coat', mix: 'coat', in: { cloth: 10, leather: 2, gut: 2 }, secs: 10, at: 'bench', group: 'wear' },
  { out: 'hide_trousers', mix: 'hide_trousers', in: { leather: 3, gut: 2 }, secs: 9, at: 'bench', group: 'wear' },
  { out: 'fur_hat', mix: 'palm_hat', in: { leather: 2, fur: 1 }, secs: 8, at: 'bench', group: 'wear' },
  { out: 'fur_boots', mix: 'fur_boots', in: { leather: 2, fur: 1, gut: 2 }, secs: 9, at: 'bench', group: 'wear' },
  { out: 'fur_coat', mix: 'coat', in: { fur: 4, leather: 2, gut: 2 }, secs: 14, at: 'bench', group: 'wear' },
  { out: 'white_cloak', mix: 'coat', in: { white_pelt: 1, leather: 2, gut: 2 }, secs: 14, at: 'bench', group: 'wear' },
  { out: 'scale_vest', mix: 'coat', in: { scale: 1, leather: 2, gut: 2 }, secs: 14, at: 'bench', group: 'wear' },
  { out: 'charm', in: { claw: 1, pearl: 1, rope: 1 }, secs: 8, group: 'wear' },
];

/** Things that stand in the world, made of what is usual; `sites.ts` tells what else they can be made of. `r` blocks walking; `roof` is the sheltered radius. */
export interface Build { name: string; /** the tab it stands under on the page of buildings */ tab: 'home' | 'work' | 'food' | 'guard'; in: Record<string, number>; secs: number; r: number; roof?: number; box?: number; wet?: boolean; hp?: number; /** made of snow: stands only where it lies deep, and melts */ snow?: boolean; /** a jar of fired clay (`JAR`): it comes back whole, and what lies in it keeps and ferments */ jar?: boolean }
/** What one has to have had or met before a way of making is of any use: one of each list is enough (`opened.ts`). A word is a thing, `b:` a
 *  building that stood on this island, `#` a group of things, `@` a group of creatures. What is not named here waits for its materials alone. */
export const AFTER: Record<string, string[]> = {
  // Jars, and what is kept in them.
  'b:jangdok': ['jar1', 'jar2', 'jar3', '#ferments'], nuruk_r: ['bap', 'rice', 'byeo'], gori: ['nuruk', 'mak_r', 'makgeolli'],
  // Fields, and the water led to them.
  compost: ['#seed', 'sulfur'], 'b:plot': ['#seed'], 'b:paddy': ['byeo'], 'b:scarecrow': ['b:plot', 'b:paddy'], 'b:hive': ['honey', 'b:plot', 'b:hut'],
  'b:tank': ['b:catcher', 'b:plot', 'b:paddy', 'b:pen'], 'b:trough': ['b:plot', 'b:paddy', 'b:tank', 'b:pen'], 'b:gate': ['b:trough'], 'b:tilt': ['b:trough', 'b:tank'],
  // Work that waits for what is worked on.
  'b:mortar': ['byeo', 'bap', 'dotori'], 'b:mulle': ['flax', 'mosip'], 'b:beteul': ['samsil', 'mosisil'], 'b:press': ['sesame', 'sesame_c', 'dongbaek_s'], 'b:rack': ['#dries'],
  'b:furnace': ['ore', 'lead_ore', 'iron'], 'b:sled': ['b:bench', 'b:hut'], slab: ['b:leanto', 'b:hut'], hanji: ['b:leanto', 'b:hut'],
  // Hunting and fishing.
  arrow: ['bow', 'pulley_bow'], bait: ['rod'], bitchang: ['tewak', 'jeonbok'], nitre: ['sulfur'], round: ['rifle'], bullet: ['pistol'], powder: ['rifle', 'pistol'], 'b:loader': ['rifle', 'pistol'],
  // Animals.
  'b:pen': ['@flock'], saddle: ['@steed'], panniers: ['@steed'], 'b:spikes': ['@beast'], 'b:doldam': ['@beast', 'b:plot', 'b:paddy'], 'b:signal': ['@beast'], 'b:cans': ['b:spikes', 'b:snare', 'b:trap', 'b:trough'],
};
/** One length of a dry-stone wall in metres: how long and how high it is, from how near to an end the next one joins on, and how close the middles of two may come where the wall turns; from how far off a beast leaps over it. */
export const DOLDAM = { long: 1.5, high: 0.95, joins: 1.4, turns: 0.7, leap: 1.9 };
/** The steepest ground, in metres of rise a metre, a building stands on. Those with a roof level it; a bed lies as the ground does. */
/** What was set up and can be taken elsewhere whole: which kinds, seconds it takes bare and laden, how many metres from where it stands a laden one goes (so that the sled keeps its worth), and how far off hands still place it. */
export const SHIFT = { kinds: ['fire', 'bedroll', 'box', 'onggi1', 'onggi2', 'onggi3', 'catcher', 'rack', 'snare', 'trap', 'still', 'mortar', 'mulle', 'beteul', 'press', 'hive', 'scarecrow', 'loader', 'bench', 'tilt', 'cans'], secs: { bare: 1.5, laden: 2.5 }, laden: 5, reach: 8 };
export const STEEPEST: Record<string, number> = { any: 0.8, pen: 0.35, leanto: 0.6, hut: 0.45, burrow: 0.6, bedroll: 0.45 };
/** Where people lie on each bed: right, up and forward of its middle, pillow to the left unless a turn is given. As many can sleep there as there are places. */
export const BEDS: Record<string, [x: number, y: number, z: number, turn?: number][]> = { bedroll: [[0, 0.16, 0]], cot: [[0, 0.46, 0]], leanto: [[0, 0.2, 0.42], [0, 0.2, -0.44]], hut: [[-1.02, 0.16, -1.2], [1.02, 0.16, -1.2]], burrow: [[0, 0.16, -0.05, -Math.PI / 2]] };
export const BUILDS: Record<string, Build> = {
  fire: { name: '모닥불', tab: 'home', in: { stone: 5, stick: 4 }, secs: 4, r: 0.6 },
  leanto: { name: '기댄 움막', tab: 'home', in: { stick: 12, fibre: 14, rope: 2 }, secs: 8, r: 0, roof: 2.3 },
  bedroll: { name: '잠자리', tab: 'home', in: { fibre: 16, cloth: 2 }, secs: 5, r: 0 },
  box: { name: '보관함', tab: 'work', in: { plank: 5, rope: 1 }, secs: 6, r: 0.55, box: 20 },
  onggi1: { name: '작은 옹기', tab: 'food', in: { jar1: 1 }, secs: 1.5, r: 0.26, box: 6, jar: true },
  onggi2: { name: '옹기', tab: 'food', in: { jar2: 1 }, secs: 2, r: 0.36, box: 12, jar: true },
  onggi3: { name: '큰 옹기', tab: 'food', in: { jar3: 1 }, secs: 3, r: 0.48, box: 20, jar: true },
  jangdok: { name: '장독대', tab: 'food', in: { stone: 12, clay: 3 }, secs: 9, r: 1.3 },
  catcher: { name: '빗물받이', tab: 'food', in: { stick: 4, sail: 1, rope: 1 }, secs: 6, r: 0.8 },
  rack: { name: '건조대', tab: 'work', in: { stick: 6, rope: 2 }, secs: 6, r: 0.6 },
  snare: { name: '올가미', tab: 'food', in: { stick: 2, rope: 1 }, secs: 4, r: 0 },
  trap: { name: '통발', tab: 'food', in: { stick: 8, rope: 3 }, secs: 7, r: 0, wet: true },
  still: { name: '태양 증류기', tab: 'food', in: { stone: 6, sail: 1, bottle: 1 }, secs: 7, r: 0.6 },
  plot: { name: '밭', tab: 'food', in: { stick: 4, compost: 1 }, secs: 8, r: 0 },
  paddy: { name: '논', tab: 'food', in: { clay: 5, stone: 4, compost: 1 }, secs: 11, r: 0 },
  mortar: { name: '절구', tab: 'work', in: { log: 2 }, secs: 9, r: 0.36 },
  mulle: { name: '물레', tab: 'work', in: { plank: 3, stick: 8, rope: 2 }, secs: 10, r: 0.5 },
  beteul: { name: '베틀', tab: 'work', in: { log: 3, plank: 5, stick: 6, rope: 4 }, secs: 16, r: 0.72 },
  press: { name: '기름틀', tab: 'work', in: { log: 4, plank: 4, stone: 10, rope: 3 }, secs: 14, r: 0.75 },
  hive: { name: '토종벌통', tab: 'food', in: { log: 2, stone: 4, fibre: 12 }, secs: 10, r: 0.34 },
  scarecrow: { name: '허수아비', tab: 'food', in: { stick: 4, fibre: 8, cloth: 1 }, secs: 5, r: 0.2 },
  doldam: { name: '돌담', tab: 'guard', in: { stone: 5 }, secs: 3, r: 0.6 },
  spikes: { name: '가시 울타리', tab: 'guard', in: { stick: 8, rope: 1 }, secs: 6, r: 0.7 },
  signal: { name: '봉화', tab: 'guard', in: { log: 4, stone: 6, resin: 2 }, secs: 9, r: 0.8 },
  loader: { name: '탄약 작업대', tab: 'work', in: { log: 2, plank: 4, iron: 1, scrap: 2 }, secs: 12, r: 0.9 },
  sled: { name: '발구', tab: 'work', in: { log: 2, plank: 3, rope: 2 }, secs: 12, r: 0, box: 16 },
  bench: { name: '작업대', tab: 'work', in: { log: 2, plank: 4, stone: 2 }, secs: 9, r: 0.9 },
  kiln: { name: '가마', tab: 'work', in: { clay: 8, stone: 14 }, secs: 12, r: 0.9 },
  furnace: { name: '용광로', tab: 'work', in: { clay: 12, stone: 24, leather: 2 }, secs: 16, r: 0.95 },
  hut: { name: '집', tab: 'home', in: { log: 14, plank: 10, fibre: 20, nails: 12, rope: 4 }, secs: 20, r: 0, roof: 2.5 },
  tank: { name: '물통', tab: 'food', in: { plank: 8, log: 2, rope: 2 }, secs: 8, r: 0.6 },
  trough: { name: '홈통', tab: 'food', in: { plank: 2, stick: 4 }, secs: 4, r: 0 },
  gate: { name: '수문', tab: 'food', in: { gear: 1, pulley: 1, plank: 2, rope: 1 }, secs: 7, r: 0 },
  tilt: { name: '기울대', tab: 'food', in: { stick: 4, clay: 2, rope: 1 }, secs: 5, r: 0.2 },
  cans: { name: '깡통 종', tab: 'guard', in: { stick: 3, scrap: 2, rope: 1 }, secs: 4, r: 0.2 },
  pen: { name: '우리', tab: 'food', in: { stick: 14, log: 4, rope: 3 }, secs: 12, r: 2.6 },
  tewak: { name: '테왁', tab: 'work', in: { tewak: 1 }, secs: 1, r: 0, box: 8, wet: true },
  canoe: { name: '쪽배', tab: 'work', in: { stick: 16, leather: 5, resin: 3, rope: 3 }, secs: 14, r: 0, box: 8, wet: true },
  burrow: { name: '눈 움막', tab: 'home', in: { stick: 8 }, secs: 6, r: 0, roof: 1.2, snow: true },
};
/** Snow lies deep where the climate is colder than `deep`. What is built of it loses these shares of itself an hour: to a fire within `near` metres, to each degree above freezing, to rain; each degree of frost gives `frost` back, `most` at best. People hear of it at `warn`. */
export const SNOW = { /** the coldest it gets under packed snow, however hard the frost outside */ inside: 0, deep: -2, near: 2.6, fire: 0.12, thaw: 0.03, rain: 0.1, frost: 0.01, most: 0.08, warn: [0.7, 0.35] };
/** Water led to the fields. A barrel holds bottles; its tap, its rim and the spout of a catcher are at these heights above their ground, and a catcher within `near` metres runs into it. A trough is `short` to `long` metres, falls `fall` a metre, ends `high` above the ground where it can and `low` at least, clears a rise by `clears` and stands on legs up to `legs`. It wets plots within `wets` metres, drips this many bottles a day while it runs, lasts days of running, and is mended with these once less than `worn` is left. Below `freezes` degrees nothing runs. */
export const WAY = { holds: 40, outlet: 1, top: 1.3, spout: 1.42, rim: 0.5, near: 2.6, short: 0.8, long: 5, fall: 0.03, high: 0.9, low: 0.2, clears: 0.08, legs: 2.6, snaps: 0.5, wets: 1.3, drips: 0.5, lasts: 60, worn: 0.75, freezes: 0, mends: { tilt: 'rope' } as Record<string, string> };
/** Ropes between things: how far one reaches in metres, metres to a rope and seconds to tie one. `when` tells what can pull at each thing, `does` what can be done to each. `sense`: how near the soil is, how much rain and daylight, how full a barrel (and when it lets go), and hours a tripped line stays taut. Cans wake sleepers this near, a shaken scarecrow reaches this much farther, and a beam wears out after so many pulls. */
export const ROPES = { each: 5, secs: 2.4, when: { tilt: ['dry', 'rain', 'sun'], tank: ['full'], spikes: ['trip'], snare: ['caught'], trap: ['caught'], rack: ['done'], pen: ['empty'] } as Record<string, string[]>, does: { gate: ['open', 'shut'], cans: ['ring'], scarecrow: ['shake'], rack: ['cover'], signal: ['light'] } as Record<string, string[]>,
  /** What a line is made of: metres it reaches, pieces for each length, how fast it wears a beam, and whether it goes slack in the rain. */ cords: { rope: { reach: 14, n: 1, wears: 1, slack: false }, gut: { reach: 20, n: 2, wears: 0.5, slack: true } } as Record<string, { reach: number; n: number; wears: number; slack: boolean }>, reach: 20,
  /** A second condition a line can wait for, at the price of one more length; and those that would never or always hold beside the first. */ only: ['clear', 'rain', 'day', 'night'], clash: { rain: ['clear', 'rain'], sun: ['day', 'night'] } as Record<string, string[]>, sense: { soil: 4, rain: 0.1, sun: 0.5, full: 0.95, slack: 0.8, trip: 0.25 }, wakes: 45, shakes: 1.5, pulls: 120 };
/** Cooking left on a fire: places on it, portions in one, seconds to put on and take off, and how much longer each further portion takes. */
export const COOK = { spots: 3, most: 10, lay: 1.2, lift: 0.8, more: 0.3, reach: 3.6, /** portions that one of these holds */ holds: { pan: 4, pot: 2, gori: 3 } };
/** Boxes people keep things in: which kinds, and how long a name may be. */
export const STORE = { kinds: ['box', 'cache', 'canoe', 'panniers', 'sled', 'onggi1', 'onggi2', 'onggi3'], name: 12 };
/** The jar that a carried one stands as when it is put down, or nothing. */
export const standsAs = (k: string) => Object.keys(BUILDS).find((b) => BUILDS[b]!.jar && BUILDS[b]!.in[k]);
/** What ripens in a jar, into what, and in how many hours at full pace. `tell` says what is measured. What stands here never spoils in a jar: it turns into the next thing. */
export const FERMENT: Record<string, { to: string; hours: number; tell: string; /** likes the sun under an open lid */ sun?: boolean; /** half of it becomes this instead */ half?: string }> = {
  jang_r: { to: 'doen', half: 'gan', hours: 160, tell: '익은 정도', sun: true }, gochu_r: { to: 'gochu', hours: 110, tell: '익은 정도', sun: true }, mak_r: { to: 'makgeolli', hours: 64, tell: '익은 정도' },
  yuzu_r: { to: 'yuzu_c', hours: 72, tell: '익은 정도' }, jeot_r: { to: 'jeot', hours: 80, tell: '익은 정도' }, kimchi_r: { to: 'kimchi', hours: 60, tell: '익은 정도' }, kkak_r: { to: 'kkak', hours: 48, tell: '익은 정도' }, dong_r: { to: 'dong', hours: 48, tell: '익은 정도' }, yeol_r: { to: 'yeol', hours: 24, tell: '익은 정도' }, kimchi: { to: 'kimchi_o', hours: 220, tell: '묵은 정도' } };
/** Jars. Pace of ripening: `base` and `each` degree of the air, between `least` and `most`; buried it is always `deep`. Other food in one ages at `ages`, standing or buried. Seconds to bury one or dig it up, with a shovel and by hand. With its lid open: `sun` times the pace for what likes it, and rain harder than `wet` takes `rain` hours of its keeping each hour. On a terrace of stone (`shelf`: half its width and depth, and its height) sauces ripen `dais` times as fast. */
export const JAR = { sun: 2.2, wet: 0.1, rain: 4, dais: 1.25, shelf: [1.15, 0.62, 0.2], base: 0.4, each: 0.035, least: 0.12, most: 1.5, deep: 0.5, ages: { stands: 0.6, buried: 0.25 }, secs: { shovel: 6, hand: 15 } };
/** Two worn tools of a kind made into one: seconds, and the soundness gained on top. */
export const JOIN = { secs: 3, more: 0.05 };
/** Food of one kind shares a slot while its freshness differs by no more than this part of its life. */
export const FRESH = { apart: 0.25 };
/** A floor heated from below. Hours of fire that fill it, hours it stays warm in a house of logs (walls change that, `sites.ts`), degrees when full by the hearth and far from it and how many metres off those are, from what share on one sleeps better and by how much, and how close to its chimney nothing may stand. */
export const ONDOL = { fills: 4, stays: 10, near: [15, 2.2], far: [9, 3.4], cosy: 0.3, rest: 1.25, clear: 0.9 } as const;
export const FIRE = { start: 1.5, max: 14, warmth: 34, reach: 7.5, rain: 3, charcoalPerHour: 0.5, tinder: 2, /** what lowers the chance of a spark */ spark: { wind: 0.25, rain: 0.45, wet: 0.25, resin: 0.25, least: 0.08 } };
/** The sled, for what no back carries: kilos it bears; the share of the pace it leaves when empty and when full, drawn alone and by two, and on snow; metres its middle is further off the hands than a trunk's; the deepest water it is drawn through. */
export const SLED = { load: 80, one: [0.92, 0.7], two: [0.97, 0.9], snow: 0.97, /** how much further off than a trunk: whoever draws it alone, and how far apart the one before and the one behind are */ longer: { one: 1.45, two: 2.2 }, /** from its middle to whoever pushes */ behind: 1.75, wades: 0.5, /** behind a pony: metres from its middle to the pony's, the share of the pace lost when full, how near one has to stand to hitch it, metres at which the traces slip, seconds of hitching */ pony: { rope: 3.1, laden: 0.25, reach: 6, slips: 6.5, secs: 2 } } as const;
/** The canoe. Metres a second with one and with two at the paddles; radians a second it turns; how quickly it gathers way and runs out, a second; the share of its speed backwards; metres of water it needs; half its length where it touches, and half its width there. */
export const CANOE = { solo: 4.8, two: 7.2, turn: 1.5, gains: 0.9, slows: 0.4, back: 0.4, draft: 0.2, hull: 1.45, beam: 0.35, /** metres from its middle to each seat, the stern first */ seats: [-1.02, 0.7], /** where a led goat or two hens stand, and the dog then */ stock: -0.12, apart: 0.36, bow: 1.12, /** a strong wind holds it back */ gale: { from: 0.45, slows: 0.4 }, /** metres one steps out to, and the deepest water one stands in */ step: 4, wades: 1, /** from how far the dog jumps in */ calls: 9, /** how much further off the hands are than with a trunk: dragged alone, and between two */ longer: { one: 1.05, two: 1.7 } };
/** Drinking water made per hour of full sun, and how much a still or a cave pool holds. */
export const STILL = { perHour: 0.17, holds: 3 }, DRIP = { perHour: 0.3, holds: 4 };
/** Hours of rain that what lies open bears before it is wet, so that somebody can still come and cover it. */
export const SOAKS = 1.5;
/** Rain from this strength on stops what dries on an open rack; under its cover it dries at this share of the speed. */
export const RACK = { wet: 0.1, covered: 0.5 };
/** A beacon: hours it burns and until it can burn again, metres beasts keep from it, and what makes it ready for a rope. */
export const BEACON = { burns: 5, again: 40, keeps: 16, load: { resin: 1, flint: 1 } as Record<string, number> };
/** What dries on a rack, into what and in how many hours. `many`: so many small pieces hang where one large one would. */
export const DRYING: Record<string, { to: string; hours: number; many?: number }> = { hide: { to: 'leather', hours: 20 }, meat: { to: 'jerky', hours: 14 }, fish: { to: 'fish_d', hours: 12 }, gal_r: { to: 'gal', hours: 10 }, meju_r: { to: 'meju', hours: 36 }, nuruk_r: { to: 'nuruk', hours: 48 }, goguma: { to: 'goguma_d', hours: 16 }, seaweed: { to: 'miyeok_d', hours: 10, many: 6 }, gim_r: { to: 'gim', hours: 8, many: 6 }, jogi_s: { to: 'gulbi', hours: 30, many: 3 }, haesam: { to: 'haesam_d', hours: 24, many: 2 } };

/** Growing or lying things. `hand` needs nothing; `tool` needs a tool and takes the whole thing away. */
type Yield = [item: string, min: number, max: number, chance?: number];
export interface Prop { name: string; r: number; regrow: number; /** the seasons it shows in; all when left out */ season?: string[]; /** in place of the first thing it gives, now and then */ finer?: [to: string, chance: number]; hand?: { secs: number; gives: Yield[]; /** what it bears in one season, instead of the rest; `last`: only in so many last days of it, `once`: picked, it bears no more that year */ bears?: { in: string; gives: Yield[]; last?: number; once?: boolean } }; tool?: { kind: ToolKind; power?: number; secs: number; gives: Yield[] } }
export const PROPS: Record<string, Prop> = {
  pine: { name: '소나무', r: 0.35, regrow: 240, hand: { secs: 2.5, gives: [['stick', 2, 3], ['resin', 1, 1, 0.45]] }, tool: { kind: 'axe', secs: 7, gives: [['log', 2, 3], ['stick', 2, 4], ['resin', 1, 2, 0.6]] } },
  birch: { name: '자작나무', r: 0.28, regrow: 200, hand: { secs: 2.5, gives: [['stick', 2, 4], ['fibre', 1, 2]] }, tool: { kind: 'axe', secs: 6, gives: [['log', 2, 2], ['stick', 3, 5]] } },
  ginkgo: { name: '은행나무', r: 0.28, regrow: 260, hand: { secs: 2.5, gives: [['stick', 2, 3]], bears: { in: 'autumn', gives: [['eunhaeng', 5, 9]] } }, tool: { kind: 'axe', secs: 8, gives: [['log', 2, 3], ['stick', 2, 4]] } },
  oak: { name: '참나무', r: 0.28, regrow: 300, hand: { secs: 2.5, gives: [['stick', 2, 4], ['fibre', 1, 2]], bears: { in: 'autumn', gives: [['dotori', 6, 10], ['stick', 1, 2], ['fibre', 1, 2]] } }, tool: { kind: 'axe', secs: 9, gives: [['log', 3, 4], ['stick', 2, 4]] } },
  bamboo: { name: '대나무', r: 0.16, regrow: 120, hand: { secs: 2.2, gives: [['stick', 1, 3]], bears: { in: 'spring', gives: [['juksun', 1, 3]] } }, tool: { kind: 'axe', secs: 4, gives: [['bamboo', 3, 5]] } },
  kudzu: { name: '칡덩굴', r: 0, regrow: 200, hand: { secs: 1.8, gives: [['vine', 3, 5]] }, tool: { kind: 'dig', secs: 6, gives: [['chik', 1, 3], ['vine', 1, 2]] } },
  camellia: { name: '동백나무', r: 0.28, regrow: 200, hand: { secs: 2.2, gives: [['camellia', 3, 6], ['stick', 0, 1]], bears: { in: 'autumn', gives: [['dongbaek_s', 5, 9]] } }, tool: { kind: 'axe', secs: 7, gives: [['log', 1, 2], ['stick', 3, 5], ['camellia', 2, 4]] } },
  palm: { name: '야자나무', r: 0.28, regrow: 160, hand: { secs: 3, gives: [['coconut', 1, 2], ['fibre', 2, 3]] }, tool: { kind: 'axe', secs: 6, gives: [['log', 1, 2], ['fibre', 5, 8], ['coconut', 0, 2]] } },
  yuzu: { name: '유자나무', r: 0.28, regrow: 150, hand: { secs: 2.4, gives: [['stick', 1, 2]], bears: { in: 'autumn', last: 7, once: true, gives: [['yuzu', 3, 5]] } }, tool: { kind: 'axe', secs: 6, gives: [['log', 1, 2], ['stick', 3, 5]] } },
  willow: { name: '버드나무', r: 0.72, regrow: 220, hand: { secs: 2.5, gives: [['stick', 2, 4], ['fibre', 1, 2]] }, tool: { kind: 'axe', secs: 9, gives: [['log', 3, 4], ['stick', 4, 6], ['fibre', 1, 2]] } },
  mangrove: { name: '맹그로브', r: 0.5, regrow: 220, hand: { secs: 2.5, gives: [['stick', 2, 4]] }, tool: { kind: 'axe', secs: 8, gives: [['log', 2, 3], ['stick', 3, 5]] } },
  dead: { name: '죽은 나무', r: 0.25, regrow: 200, hand: { secs: 2, gives: [['stick', 3, 5]] }, tool: { kind: 'axe', secs: 5, gives: [['log', 1, 2], ['stick', 2, 4]] } },
  basalt: { name: '현무암', r: 0.95, regrow: 300, tool: { kind: 'pick', secs: 7, gives: [['stone', 6, 9]] } },
  /* somebody piled it up once: it does not grow back in a lifetime */
  drywall: { name: '현무암 돌담', r: 0.7, regrow: 9999, tool: { kind: 'pick', secs: 4, gives: [['stone', 5, 8]] } },
  boulder: { name: '바위', r: 0.95, regrow: 300, tool: { kind: 'pick', secs: 7, gives: [['stone', 6, 9], ['flint', 1, 2, 0.5]] } },
  coal: { name: '석탄층', r: 0.8, regrow: 400, tool: { kind: 'pick', secs: 8, gives: [['coal', 3, 5]] } },
  ore: { name: '철광맥', r: 0.8, regrow: 500, tool: { kind: 'pick', secs: 9, gives: [['ore', 2, 4], ['lead_ore', 1, 2, 0.5], ['stone', 1, 2]] } },
  glass: { name: '흑요석', r: 0.7, regrow: 500, tool: { kind: 'pick', secs: 8, gives: [['obsidian', 2, 3]] } },
  quartz: { name: '수정 광맥', r: 0.8, regrow: 600, tool: { kind: 'pick', secs: 11, gives: [['crystal', 2, 3], ['stone', 1, 2]] } },
  stones: { name: '돌무더기', r: 0, regrow: 72, hand: { secs: 1.2, gives: [['stone', 2, 3], ['flint', 1, 1, 0.55]] } },
  sticks: { name: '떨어진 가지', r: 0, regrow: 48, hand: { secs: 1, gives: [['stick', 2, 4]] } },
  drift: { name: '떠밀려온 나무', r: 0, regrow: 60, hand: { secs: 1.8, gives: [['stick', 3, 5], ['log', 1, 1, 0.3]] } },
  reed: { name: '갈대', r: 0, regrow: 60, hand: { secs: 1.5, gives: [['fibre', 3, 5], ['seed_b', 1, 2, 0.12]] } },
  berry: { name: '산딸기 덤불', r: 0, regrow: 90, hand: { secs: 1.8, gives: [['berry', 4, 7], ['fibre', 0, 2]] } },
  naeng: { name: '냉이', r: 0, regrow: 70, season: ['spring'], hand: { secs: 1.6, gives: [['naeng', 2, 4]] } },
  /** the same by the warm water of the resort isle, while all else lies under snow */ naeng_w: { name: '냉이', r: 0, regrow: 70, season: ['winter'], hand: { secs: 1.6, gives: [['naeng', 2, 4]] } }, dallae_w: { name: '달래', r: 0, regrow: 70, season: ['winter'], hand: { secs: 1.6, gives: [['dallae', 2, 4]] } },
  dallae: { name: '달래', r: 0, regrow: 70, season: ['spring', 'autumn'], hand: { secs: 1.6, gives: [['dallae', 2, 4]] } },
  deodeok: { name: '더덕 덩굴', r: 0, regrow: 300, season: ['spring', 'summer', 'autumn'], hand: { secs: 4, gives: [['deodeok', 1, 3], ['fibre', 0, 1]] } },
  sam: { name: '산삼', r: 0, regrow: 1344, season: ['spring', 'summer', 'autumn'], finer: ['sam_old', 0.15], hand: { secs: 10, gives: [['sam', 1, 1], ['seed_s', 1, 3, 0.7]] } },
  herb: { name: '쑥', r: 0, regrow: 90, hand: { secs: 1.2, gives: [['herb', 1, 3], ['sancho', 1, 3, 0.4], ['clover', 1, 1, 0.012]] } },
  moss: { name: '이끼 낀 돌', r: 0, regrow: 90, hand: { secs: 1.4, gives: [['moss', 2, 3]] } },
  mushroom: { name: '버섯', r: 0, regrow: 70, hand: { secs: 1.2, gives: [['mushroom', 2, 4]] } },
  clay: { name: '찰흙', r: 0, regrow: 120, hand: { secs: 2.6, gives: [['clay', 2, 4]] } },
  shell: { name: '조개', r: 0, regrow: 40, hand: { secs: 1, gives: [['shell', 1, 3], ['seaweed', 0, 1], ['pearl', 1, 1, 0.02]], /* laver grows on the cold rocks */ bears: { in: 'winter', gives: [['shell', 1, 2], ['gim_r', 2, 4], ['pearl', 1, 1, 0.02]] } } },
  weed: { name: '밀려온 미역', r: 0, regrow: 30, hand: { secs: 1, gives: [['seaweed', 2, 4]] } },
  persimmon: { name: '감나무', r: 0.3, regrow: 160, hand: { secs: 2.4, gives: [['persimmon', 4, 7]] }, tool: { kind: 'axe', secs: 6, gives: [['log', 1, 2], ['stick', 3, 5]] } },
  apple: { name: '사과나무', r: 0.3, regrow: 160, hand: { secs: 2.4, gives: [['apple', 3, 5], ['seed_a', 1, 1, 0.35]] }, tool: { kind: 'axe', secs: 6, gives: [['log', 1, 2], ['stick', 3, 5]] } },
  cabbage: { name: '묵은 밭의 양배추', r: 0, regrow: 120, hand: { secs: 1.6, gives: [['cabbage', 1, 1], ['seed_c', 1, 2, 0.6], ['seed_n', 1, 2, 0.35], ['seed_r', 1, 2, 0.35], ['seed_h', 1, 2, 0.25], ['byeo', 3, 6, 0.3], ['sesame', 2, 5, 0.25], ['goguma', 1, 2, 0.3], ['soy', 2, 4, 0.35]] } },
  mosip: { name: '모시풀', r: 0, regrow: 90, hand: { secs: 1.6, gives: [['mosip', 2, 4]] } },
  flax: { name: '삼', r: 0, regrow: 100, hand: { secs: 1.6, gives: [['flax', 2, 4], ['seed_f', 1, 2, 0.5]] } },
  nest: { name: '바닷새 둥지', r: 0, regrow: 96, hand: { secs: 1.6, gives: [['egg', 1, 3], ['feather', 2, 5]] } },
  haesong: { name: '곰솔', r: 0.34, regrow: 260, hand: { secs: 2.5, gives: [['stick', 2, 3], ['resin', 1, 1, 0.45]] }, tool: { kind: 'axe', secs: 7, gives: [['log', 2, 3], ['stick', 2, 4], ['resin', 1, 2, 0.6]] } },
};

export interface Region {
  id: string; name: string; at: [number, number][]; temp: number; swing: number;
  /** Chance of each prop per attempt; a chunk makes PROP_TRIES attempts. */
  props: Record<string, number>; mobs: Record<string, number>; damp: number; wind: number;
  /** Extra attempts per chunk that only plant trees: a real wood. */
  woods?: number;
}
/** Metres kept free of trees around the first landing: as far as the camera stands off, so none hides the player there. */
export const LANDING = 27;
/** How the land is laid for new islands. Saved ones keep the number they were made with, so their ground never moves. */
export const LAY = 4;
/** One in so many of these trees is a persimmon: it stands where the other tree did, so no saved camp finds a new tree in its way. */
export const PERSIMMON: Record<string, number> = { birch: 12, apple: 3 };
/** Small plants that stand where one in so many of another kind would: in which regions, from what height in metres, and from or up to what slope. The first that fits is taken. */
/** New rows go below the last one: the place of a row decides which plants it takes. `from` is the first `lay` it is for, `until` the last. */
export interface Swap { from?: number; until?: number; of: string; to: string; one: number; in: string[]; high?: number; steep?: number; flat?: number }
export const SWAPS: Swap[] = [
  { of: 'flax', to: 'mosip', one: 3, in: ['fallow'] }, { of: 'reed', to: 'mosip', one: 10, in: ['palm', 'marsh'] }, { of: 'reed', to: 'flax', one: 14, in: ['coast', 'forest'], flat: 0.5 },
  { of: 'birch', to: 'ginkgo', one: 14, in: ['coast', 'fallow'] },
  { of: 'stones', to: 'sam', one: 90, in: ['ridge', 'forest'], high: 34, steep: 0.5, flat: 1.1 }, { of: 'moss', to: 'sam', one: 90, in: ['ridge', 'forest'], high: 34, steep: 0.5, flat: 1.1 },
  { of: 'mushroom', to: 'deodeok', one: 5, in: ['forest'] }, { of: 'moss', to: 'deodeok', one: 6, in: ['forest'] },
  { of: 'reed', to: 'naeng', one: 5, in: ['coast', 'forest', 'fallow'], high: 3, flat: 0.35 }, { of: 'reed', to: 'dallae', one: 8, in: ['coast', 'forest', 'fallow'], high: 3, flat: 0.35 }, { of: 'herb', to: 'dallae', one: 8, in: ['coast', 'forest', 'fallow'], high: 3, flat: 0.35 },
  /* islands that were there before these plants get a few in place of others that are as thick, so nothing stands where nothing stood */
  { until: 3, of: 'birch', to: 'oak', one: 10, in: ['forest', 'coast'] }, { until: 3, of: 'birch', to: 'bamboo', one: 16, in: ['coast'] }, { until: 3, of: 'berry', to: 'kudzu', one: 7, in: ['coast', 'forest'] }, { until: 3, of: 'birch', to: 'camellia', one: 14, in: ['coast'] },
  { from: 4, of: 'birch', to: 'oak', one: 1, in: ['forest', 'coast', 'fallow'] }, { from: 4, of: 'berry', to: 'kudzu', one: 7, in: ['coast', 'forest'] },
  /* the nests are what the isle of the nests is for, so the reef keeps about one in four */ { from: 4, of: 'nest', to: 'shell', one: 2, in: ['reef'] }, { from: 4, of: 'nest', to: 'weed', one: 2, in: ['reef'] },
];
/** The road between two rows of ginkgos: how long it is, how far each row stands from its middle and the trees from each other; how far from the first landing it may lie; the steepest ground it takes. Metres. */
export const AVENUE = { long: 98, side: 4.7, every: 7, from: 70, to: 460, steep: 0.24, clear: 30 };
/** Streams run from beside these lakes and from these heights down to the sea; metres. `fall` is the climb a stream gathers before it drops over a ledge. */
export const RIVERS = { lakes: [9, 4, 5], heights: [[470, -330], [-60, -400], [-420, -210]] as [number, number][], from: 2.4, to: 5.2, grows: 700, deep: 1.5, below: 0.7, fall: 3.6, clear: 34, shortest: 160 };
/** Ledges of bare rock: height of one, how steep the riser is, and how much of each region is cut this way. */
export const LEDGES = { high: 10, riser: 0.15, share: { ridge: 1, summit: 0.6, forest: 0.85, coast: 0.35 } as Record<string, number> };

export const REGIONS: Region[] = [
  { id: 'coast', name: '표류 해안', at: [[0, 700], [-250, 640], [260, 660]], temp: 17, swing: 5, damp: 0.4, wind: 1, props: { birch: 0.13, pine: 0.05, sticks: 0.09, stones: 0.1, reed: 0.11, berry: 0.06, herb: 0.03, boulder: 0.04, dead: 0.02 }, mobs: { rabbit: 4, deer: 1, crab: 3, fox: 0.5 } },
  { id: 'palm', name: '야자 곶', at: [[640, 470], [760, 250]], temp: 27, swing: 4, damp: 0.25, wind: 0.8, props: { palm: 0.26, sticks: 0.05, stones: 0.06, reed: 0.12, boulder: 0.04, berry: 0.02 }, mobs: { boar: 2, crab: 4, rabbit: 1 } },
  { id: 'marsh', name: '안개 습지', at: [[-640, 440], [-760, 220]], temp: 20, swing: 3, damp: 0.8, wind: 0.3, props: { mangrove: 0.24, reed: 0.24, moss: 0.08, herb: 0.08, clay: 0.08, mushroom: 0.05, sticks: 0.06, dead: 0.05 }, mobs: { croc: 3, rabbit: 1, crab: 1 } },
  { id: 'forest', name: '깊은 숲', woods: 150, at: [[-60, 230], [-330, 60], [240, 180], [-620, -130]], temp: 11, swing: 6, damp: 0.5, wind: 0.5, props: { pine: 0.42, birch: 0.09, dead: 0.04, sticks: 0.08, mushroom: 0.05, berry: 0.05, moss: 0.04, stones: 0.04, boulder: 0.03, herb: 0.02 }, mobs: { deer: 4, wolf: 2, rabbit: 3, bear: 0.35, fox: 0.8 } },
  { id: 'ridge', name: '잿빛 등성이', at: [[600, -120], [470, -380]], temp: 15, swing: 10, damp: 0.15, wind: 1.3, props: { boulder: 0.17, stones: 0.14, coal: 0.05, ore: 0.045, glass: 0.022, dead: 0.06, reed: 0.03 }, mobs: { goat: 3, wolf: 1.4 } },
  { id: 'summit', name: '눈마루', at: [[-20, -210], [-250, -330]], temp: -4, swing: 5, damp: 0.4, wind: 1.6, props: { boulder: 0.12, pine: 0.05, dead: 0.03, stones: 0.05, ore: 0.03, moss: 0.02 }, mobs: { goat: 3, wolf: 2, /* comes of itself */ tiger: 0 } },
  { id: 'ice', name: '유빙 해안', at: [[0, -700], [-420, -620], [380, -680]], temp: -11, swing: 4, damp: 0.5, wind: 1.4, props: { boulder: 0.07, stones: 0.04, dead: 0.025, pine: 0.02, coal: 0.012 }, mobs: { seal: 5, bear: 0.8, wolf: 0.8 } },
  /* The isles lie where ISLES says, not around a middle. */
  { id: 'reef', name: '숨은여', at: [], temp: 16, swing: 4, damp: 0.5, wind: 1.3, props: { boulder: 0.16, stones: 0.12, nest: 0.07, herb: 0.02 }, mobs: { crab: 6, seal: 3 } },
  { id: 'fallow', name: '묵정섬', at: [], temp: 15, swing: 5, damp: 0.35, wind: 0.9, props: { apple: 0.05, birch: 0.05, reed: 0.15, berry: 0.05, herb: 0.05, cabbage: 0.055, flax: 0.075, sticks: 0.04, stones: 0.05, boulder: 0.02 }, mobs: { rabbit: 3 } },
  /* Since lay 4. With no middle of their own they change nothing on an older island; new ones go below these, for the land keeps them by their number. */
  { id: 'village', name: '마을섬', at: [], temp: 15, swing: 5, damp: 0.45, wind: 1, props: { pine: 0.1, reed: 0.15, herb: 0.05, berry: 0.04, cabbage: 0.006, sticks: 0.06, stones: 0.06, boulder: 0.03 }, mobs: { crab: 4, rabbit: 2 } },
  { id: 'resort', name: '리조트섬', at: [], temp: 17, swing: 4, damp: 0.5, wind: 0.9, props: { pine: 0.14, reed: 0.15, berry: 0.03, sticks: 0.06, stones: 0.06, boulder: 0.05 }, mobs: { croc: 0.6, crab: 4, rabbit: 1 } },
  { id: 'camellia', name: '동백섬', at: [], temp: 17, swing: 4, damp: 0.5, wind: 0.9, woods: 40, props: { pine: 0.16, berry: 0.06, herb: 0.06, reed: 0.06, sticks: 0.07, stones: 0.05, boulder: 0.05, mushroom: 0.03 }, mobs: { rabbit: 3, crab: 2 } },
  { id: 'crag', name: '바위섬', at: [], temp: 15, swing: 4, damp: 0.5, wind: 1.4, props: { boulder: 0.18, stones: 0.1, nest: 0.06, pine: 0.03, reed: 0.05, herb: 0.02 }, mobs: { crab: 3, seal: 2 } },
];
/** What a region became for islands laid from `from` on; those saved before keep the row above. Each names the whole of a field it changes. */
export const BECAME: { from: number; id: string; is: Partial<Omit<Region, 'id' | 'at'>> }[] = [
  { from: 4, id: 'palm', is: { name: '솔바람곶', temp: 16, swing: 5, props: { pine: 0.2, reed: 0.3, sticks: 0.05, stones: 0.06, boulder: 0.05, berry: 0.03 } } },
  { from: 4, id: 'marsh', is: { name: '갈대늪', temp: 15, props: { willow: 0.12, reed: 0.49, moss: 0.08, herb: 0.05, clay: 0.088, mushroom: 0.03, sticks: 0.04, dead: 0.03 }, mobs: { snake: 2.5, otter: 2, crane: 2, boar: 1, rabbit: 1, crab: 1 } } },
  FALLOW_BECAME,
  /* seals lie on an isle of their own */ { from: 4, id: 'reef', is: { mobs: { crab: 6 } } },
];
/** The regions as an island of this `lay` has them, in the order of REGIONS. */
export const regionsOf = (lay: number): Region[] => REGIONS.map((g) => BECAME.reduce((r, b) => (b.id === g.id && lay >= b.from ? { ...r, ...b.is } : r), g));
/** The willow marsh, from island `lay` on: pools of still fresh water `[x, z, radius]`, all at height `level`, from `shoal` to `deep` metres deep, with islets rising `isle` metres out of them where the noise is over `islets`. The land between them lies `base` metres high; a willow stands in up to `wades` metres of water, `share` of all tries. */
export const MARSH = { lay: 4, meres: [[-655, 448, 58], [-742, 262, 46], [-586, 366, 34]] as [number, number, number][], level: 2, shoal: 0.22, deep: 0.8, isle: 0.55, islets: 0.1, base: 2.45, wades: 0.72, share: 0.13, reeds: 0.12 };
/** The shore of the camellia isle. Black rock lies in reefs from `deep` to `high` metres about the sea, a try every `gap` metres where the noise is over `reef`, but none in the cove where one lands (`x, z` from the middle of the isle, radius). A low wall follows the slope at `wall` metres, broken where the noise is under `built`. */
export const CAPE = { lay: 4, gap: 2.6, deep: -1.7, high: 1.9, reef: 0.2, cove: [-110, 10, 48] as [number, number, number], wall: 5.2, step: 2, built: -0.02, steep: 0.62 };
/** The isles off the shore: the middle, the mean radius, how high the shore stands and how much the ground rolls.
 * `bar` is a way of sand to the main island that only low water lays bare: where it begins, half its width, its height, and how far it bends. `moat` is how deep the sea is made between it and the main island, so that no tide lets one wade there. Metres. What else an isle's ground needs is in `SHAPES` (`shapes.ts`).
 * `from` and `until` are the first and the last `lay` that has it: an isle is never changed or taken out, it gets an `until` and a new row stands beside it. */
export interface Isle { id: string; /** its own animals, in place of those of its region */ mobs?: Record<string, number>; /** its region, when that is not called the same */ region?: string; name?: string; from?: number; until?: number; x: number; z: number; r: number; rise: number; rolls: number; bar?: { x: number; z: number; wide: number; top: number; bend: number }; moat?: number }
export const ISLES: Isle[] = [
  { id: 'reef', x: -160, z: 1168, r: 74, rise: 1.4, rolls: 5, bar: { x: -120, z: 700, wide: 8, top: -0.45, bend: 26 } },
  { id: 'fallow', until: 3, x: -1312, z: 104, r: 128, rise: 1.6, rolls: 8 },
  { id: 'fallow', from: 4, x: -1285, z: 104, r: 204, rise: 1.6, rolls: 10, moat: 6.5 },
  { id: 'village', from: 4, x: -830, z: 1090, r: 180, rise: 1.8, rolls: 7, bar: { x: -350, z: 470, wide: 9, top: -0.45, bend: 20 } },
  { id: 'resort', from: 4, x: 1270, z: 260, r: 185, rise: 2.4, rolls: 12, moat: 5.5 },
  { id: 'camellia', from: 4, x: 760, z: 1180, r: 150, rise: 3, rolls: 16, moat: 5.5 },
  { id: 'wrecks', region: 'crag', from: 4, x: 1290, z: -560, r: 50, rise: 3, rolls: 8, mobs: { crab: 3 } },
  { id: 'seals', region: 'crag', from: 4, x: -760, z: -1230, r: 60, rise: 3, rolls: 9, mobs: { seal: 8, crab: 1 } },
  { id: 'nests', region: 'crag', from: 4, x: 330, z: 1330, r: 38, rise: 3.2, rolls: 5, mobs: { crab: 2 } },
];
/** The isles an island of this `lay` has. */
export const islesOf = (lay: number): Isle[] => ISLES.filter((o) => lay >= (o.from ?? 1) && lay <= (o.until ?? Infinity));
/** The large shapes of the land, metres. `hills` rise between valley floors and `spurs` run down from them, by region; `bluff` is how high the shore stands where it breaks off. */
export const RELIEF = {
  hills: { coast: 32, palm: 26, marsh: 0, forest: 46, ridge: 16, summit: 0, ice: 30, reef: 0, fallow: 0 } as Record<string, number>, spurs: { coast: 9, palm: 6, marsh: 0, forest: 13, ridge: 0, summit: 0, ice: 9, reef: 0, fallow: 0 } as Record<string, number>, bluff: { coast: 11, palm: 9, marsh: 0, forest: 16, ridge: 10, summit: 0, ice: 20, reef: 0, fallow: 0 } as Record<string, number>,
  /** Heights one can steer by: x, z, radius, height, and how deep the hollow on top is. */
  peaks: [[660, 330, 125, 62, 20], [-330, 590, 95, 40, 0], [80, 480, 70, 30, 0], [60, 60, 100, 52, 0], [-520, 60, 110, 58, 0], [-170, -690, 105, 46, 0], [330, -640, 85, 38, 0], [-690, 320, 46, 13, 0], [-590, 470, 38, 10, 0]] as [number, number, number, number, number][],
  /** Kept low: the first beach and the way inland from it; x, z, radius. */
  calm: [[-30, 735, 105], [30, 680, 60]] as [number, number, number][], /** how much of the relief reaches into a reed field */ field: 0.12, /** how much of the old ledges is kept, now that the hills are steeper */ ledges: 0.5 };
/** Kinds of woodland, in the order they pass into one another. `upTo` is where the noise that lays them out ends each; `woods` are extra tries that only plant trees. */
export interface Stand { /** the first and the last `lay` it is for */ from?: number; until?: number; /** only where `SPOTS` (`shapes.ts`) calls the ground this; `upTo` is not asked then */ spot?: string; in: string; upTo: number; woods: number; size: number; props: Record<string, number> }
export const STANDS: Stand[] = [
  { in: 'forest', upTo: -0.2, woods: 8, size: 0.9, props: { birch: 0.03, pine: 0.02, berry: 0.13, herb: 0.08, reed: 0.05, sticks: 0.05, stones: 0.04, boulder: 0.02 } },
  { in: 'forest', upTo: -0.05, woods: 120, size: 1, props: { birch: 0.46, pine: 0.04, berry: 0.07, herb: 0.04, sticks: 0.09, moss: 0.02, stones: 0.03, boulder: 0.02 } },
  { in: 'forest', upTo: 0.12, woods: 150, size: 1, props: { pine: 0.5, birch: 0.05, dead: 0.03, sticks: 0.08, mushroom: 0.05, moss: 0.04, stones: 0.04, boulder: 0.03 } },
  { in: 'forest', upTo: 0.26, woods: 60, size: 1.65, props: { pine: 0.3, dead: 0.03, mushroom: 0.12, moss: 0.1, sticks: 0.1, herb: 0.03, boulder: 0.05 } },
  { in: 'forest', upTo: 9, woods: 90, size: 1.15, props: { dead: 0.34, pine: 0.03, sticks: 0.16, stones: 0.06, boulder: 0.05, mushroom: 0.03, coal: 0.006 } },
  { in: 'coast', upTo: 0.1, woods: 0, size: 1, props: { birch: 0.1, pine: 0.03, sticks: 0.09, stones: 0.1, reed: 0.11, berry: 0.07, herb: 0.04, boulder: 0.04, dead: 0.02 } },
  { in: 'coast', upTo: 0.24, woods: 45, size: 1, props: { birch: 0.3, pine: 0.08, sticks: 0.09, stones: 0.07, berry: 0.07, herb: 0.03, boulder: 0.05, dead: 0.02 } },
  { in: 'coast', upTo: 9, woods: 80, size: 1.25, props: { pine: 0.42, birch: 0.05, sticks: 0.09, mushroom: 0.04, moss: 0.03, boulder: 0.07, dead: 0.03 } },
  { until: 3, in: 'palm', upTo: 0.08, woods: 0, size: 1, props: { palm: 0.2, sticks: 0.05, stones: 0.06, reed: 0.12, boulder: 0.05, berry: 0.02 } },
  { until: 3, in: 'palm', upTo: 9, woods: 70, size: 1.15, props: { palm: 0.5, sticks: 0.07, stones: 0.04, reed: 0.06, boulder: 0.05, mushroom: 0.02 } },
  { in: 'ice', upTo: 0.12, woods: 0, size: 1, props: { boulder: 0.08, stones: 0.04, dead: 0.025, pine: 0.015, coal: 0.012 } },
  { in: 'ice', upTo: 9, woods: 40, size: 0.85, props: { pine: 0.22, dead: 0.09, boulder: 0.07, stones: 0.04, coal: 0.012 } },
  { from: 4, in: 'camellia', spot: 'path', upTo: 9, woods: 0, size: 1, props: { herb: 0.05, sticks: 0.05 } },
  { from: 4, in: 'camellia', spot: 'orchard', upTo: 9, woods: 0, size: 1, props: { reed: 0.14, stones: 0.05, herb: 0.05 } },
  { from: 4, in: 'camellia', spot: 'bamboo', upTo: 9, woods: 0, size: 1, props: { sticks: 0.08, mushroom: 0.03 } },
  { from: 4, in: 'camellia', spot: 'valley', upTo: 9, woods: 0, size: 1, props: { sticks: 0.05, moss: 0.04, herb: 0.04, mushroom: 0.03, stones: 0.02 } },
  ...FALLOW_STANDS, ...CRAG_STANDS,
  { from: 4, in: 'palm', upTo: 0.08, woods: 0, size: 1, props: { pine: 0.12, reed: 0.42, sticks: 0.05, stones: 0.06, boulder: 0.05, berry: 0.03 } },
  { from: 4, in: 'palm', upTo: 9, woods: 60, size: 1.1, props: { pine: 0.42, reed: 0.28, sticks: 0.07, stones: 0.04, boulder: 0.05, mushroom: 0.02 } },
];
export const PROP_TRIES = 125, MAX_WOODS = 150;

export interface Mob { name: string; hp: number; walk: number; run: number; hurt: number; size: number; mind: 'prey' | 'hunter' | 'temper' | 'ambush' | 'crab' | 'thief' | /** fears nobody until it is struck */ 'mild' | /** keeps off from whoever walks up to it, and nothing hurts it */ 'shy' | /** a cat, which has its own ways (`cats.ts`) */ 'stray'; /** steals up on people first (`tiger.ts`) */ stalks?: boolean; /** lord of a lair: fears no fire, never flees */ lord?: boolean; /** gets over a dry-stone wall */ vaults?: boolean; sees: number; gives: Yield[]; /** how it charges: from how near, how fast and for how long; how well it turns, in radians a second; harm next to a plain bite; seconds dazed once it misses, and between charges */ rush?: { from: number; speed: number; secs: number; turn: number; hurt: number; daze: number; every: number } }
export const MOBS: Record<string, Mob> = {
  crab: { name: '게', hp: 4, walk: 0.7, run: 2, hurt: 0, size: 0.4, mind: 'crab', sees: 5, gives: [['crab', 1, 1], ['shell', 0, 1]] },
  rabbit: { name: '토끼', hp: 8, walk: 1, run: 6.6, hurt: 0, size: 0.45, mind: 'prey', sees: 11, gives: [['meat', 1, 1], ['hide', 0, 1], ['gut', 0, 1], ['bone', 1, 1]] },
  deer: { name: '사슴', hp: 42, walk: 1.2, run: 8, hurt: 0, size: 1, mind: 'prey', sees: 19, gives: [['meat', 4, 6], ['hide', 2, 2], ['gut', 2, 3], ['bone', 2, 4], ['fat', 1, 1]] },
  goat: { name: '산양', hp: 38, walk: 1.1, run: 6.6, hurt: 8, size: 0.85, mind: 'prey', sees: 14, gives: [['meat', 3, 4], ['fur', 1, 1], ['hide', 1, 1], ['gut', 1, 2], ['bone', 2, 3]] },
  boar: { name: '멧돼지', hp: 60, walk: 1.2, run: 6.2, hurt: 15, size: 0.9, mind: 'temper', sees: 13, rush: { from: 12, speed: 9.6, secs: 1.8, turn: 0.7, hurt: 1.25, daze: 1.9, every: 4.5 }, gives: [['meat', 5, 6], ['hide', 2, 2], ['fat', 2, 3], ['bone', 2, 3], ['gut', 1, 2]] },
  wolf: { name: '늑대', hp: 52, walk: 1.6, run: 6.4, hurt: 13, size: 0.85, mind: 'hunter', vaults: true, sees: 26, rush: { from: 7.5, speed: 10.5, secs: 0.85, turn: 1.1, hurt: 1, daze: 0.8, every: 3.5 }, gives: [['meat', 2, 3], ['fur', 1, 2], ['bone', 2, 2], ['gut', 1, 2]] },
  bear: { name: '곰', hp: 300, walk: 1.2, run: 6.5, hurt: 34, size: 1.5, mind: 'temper', vaults: true, sees: 18, rush: { from: 11, speed: 9, secs: 1.8, turn: 0.8, hurt: 1.15, daze: 1.6, every: 6 }, gives: [['meat', 9, 12], ['fur', 4, 5], ['fat', 4, 6], ['bone', 4, 5], ['gut', 3, 4]] },
  croc: { name: '악어', hp: 85, walk: 0.6, run: 5.2, hurt: 26, size: 1.2, mind: 'ambush', sees: 11, rush: { from: 6.5, speed: 8.5, secs: 1, turn: 0.6, hurt: 1.2, daze: 1.4, every: 6 }, gives: [['meat', 4, 6], ['hide', 3, 4], ['bone', 2, 3], ['fat', 1, 2]] },
  fox: { name: '여우', hp: 18, walk: 1.5, run: 7.2, hurt: 0, size: 0.5, mind: 'thief', sees: 12, gives: [['meat', 1, 1], ['fur', 1, 1], ['bone', 1, 1]] },
  white_wolf: { name: '흰 늑대', hp: 215, walk: 1.7, run: 6.9, hurt: 26, size: 1.05, mind: 'hunter', vaults: true, lord: true, sees: 24, rush: { from: 9, speed: 11.5, secs: 1, turn: 1.3, hurt: 1.1, daze: 1, every: 3 }, gives: [['white_pelt', 1, 1], ['meat', 3, 4], ['bone', 3, 3], ['gut', 3, 4]] },
  old_bear: { name: '늙은 곰', hp: 560, walk: 1.2, run: 6.1, hurt: 42, size: 1.8, mind: 'temper', vaults: true, lord: true, sees: 20, rush: { from: 13, speed: 9.6, secs: 2, turn: 0.9, hurt: 1.2, daze: 1.6, every: 5 }, gives: [['claw', 1, 1], ['meat', 12, 15], ['fur', 6, 7], ['fat', 6, 8], ['bone', 5, 6]] },
  snake: { name: '구렁이', hp: 26, walk: 0.6, run: 3.4, hurt: 9, size: 0.6, mind: 'ambush', sees: 6, gives: [['meat', 1, 2], ['hide', 1, 1], ['gut', 1, 1]] },
  otter: { name: '수달', hp: 16, walk: 1.1, run: 5, hurt: 0, size: 0.5, mind: 'prey', sees: 12, gives: [['meat', 1, 1], ['fur', 1, 2], ['bone', 1, 1]] },
  crane: { name: '두루미', hp: 12, walk: 0.7, run: 8.5, hurt: 0, size: 0.8, mind: 'prey', sees: 15, gives: [['meat', 1, 2], ['feather', 4, 6], ['bone', 1, 1]] },
  imugi: { name: '이무기', hp: 300, walk: 0.9, run: 5.2, hurt: 36, size: 1.7, mind: 'ambush', lord: true, sees: 15, rush: { from: 8, speed: 9, secs: 1.1, turn: 0.8, hurt: 1.2, daze: 1.5, every: 5 }, gives: [['scale', 1, 1], ['meat', 7, 9], ['hide', 4, 5], ['bone', 3, 4], ['fat', 2, 3]] },
  old_croc: { name: '늙은 악어', hp: 260, walk: 0.7, run: 5.4, hurt: 36, size: 1.6, mind: 'ambush', lord: true, sees: 14, rush: { from: 8, speed: 9, secs: 1.2, turn: 0.7, hurt: 1.2, daze: 1.4, every: 5 }, gives: [['scale', 1, 1], ['meat', 7, 9], ['hide', 4, 5], ['fat', 3, 4]] },
  tiger: { name: '호랑이', hp: 340, walk: 1.5, run: 7.2, hurt: 38, size: 1.2, mind: 'hunter', lord: true, stalks: true, sees: 40, rush: { from: 10, speed: 12, secs: 1.1, turn: 1.2, hurt: 1.2, daze: 1.2, every: 4 }, gives: [['tiger_pelt', 1, 1], ['meat', 8, 10], ['fat', 2, 3], ['bone', 5, 6], ['gut', 3, 4]] },
  nanny: { name: '염소', hp: 34, walk: 1.1, run: 6, hurt: 0, size: 0.75, mind: 'mild', sees: 6, gives: [['meat', 3, 4], ['hide', 1, 1], ['hair', 1, 2], ['bone', 2, 3], ['gut', 1, 2]] },
  hen: { name: '닭', hp: 6, walk: 0.9, run: 4.6, hurt: 0, size: 0.35, mind: 'mild', sees: 4, gives: [['meat', 1, 1], ['feather', 2, 4], ['bone', 1, 1]] },
  pony: { name: '유마 조랑말', hp: 60, walk: 1.1, run: 8.6, hurt: 0, size: 1.1, mind: 'shy', sees: 18, gives: [] },
  pony_chestnut: { name: '적다 조랑말', hp: 60, walk: 1.1, run: 8.6, hurt: 0, size: 1.1, mind: 'shy', sees: 18, gives: [] },
  pony_black: { name: '가라 조랑말', hp: 60, walk: 1.1, run: 8.6, hurt: 0, size: 1.1, mind: 'shy', sees: 18, gives: [] },
  pony_pied: { name: '월라 조랑말', hp: 60, walk: 1.1, run: 8.6, hurt: 0, size: 1.1, mind: 'shy', sees: 18, gives: [] },
  cat_cheese: { name: '치즈 고양이', hp: 10, walk: 0.75, run: 6.6, hurt: 0, size: 0.4, mind: 'stray', sees: 9, gives: [] },
  cat_mackerel: { name: '고등어 고양이', hp: 10, walk: 0.75, run: 6.6, hurt: 0, size: 0.4, mind: 'stray', sees: 9, gives: [] },
  cat_calico: { name: '삼색 고양이', hp: 10, walk: 0.75, run: 6.6, hurt: 0, size: 0.4, mind: 'stray', sees: 9, gives: [] },
  cat_tuxedo: { name: '턱시도 고양이', hp: 10, walk: 0.75, run: 6.6, hurt: 0, size: 0.4, mind: 'stray', sees: 9, gives: [] },
  cat_kitten: { name: '새끼 고양이', hp: 10, walk: 0.75, run: 6.6, hurt: 0, size: 0.4, mind: 'stray', sees: 9, gives: [] },
  seal: { name: '물범', hp: 36, walk: 0.5, run: 2.1, hurt: 0, size: 0.9, mind: 'prey', sees: 9, gives: [['meat', 3, 4], ['fur', 2, 2], ['fat', 3, 5], ['gut', 1, 2]] },
};
/** Beasts of the farm. How many run wild on the isle, feed and bottles of water a day, how many one person leads and with what, and the hours of good feeding for each thing they give. */
export interface Livestock { wild: number; feed: number; water: number; lead: number; cord?: string; milk?: { hours: number; n: number }; hair?: { hours: number; n: number }; egg?: number; dung: number; /** lives in the reeds of the main island, one to a field and one of each coat, has no young, and is ridden (`pony.ts`) */ steed?: boolean }
const STEED: Livestock = { wild: 1, feed: 3, water: 2, lead: 1, cord: 'rope', dung: 30, steed: true };
export const STOCK: Record<string, Livestock> = {
  nanny: { wild: 3, feed: 2, water: 1, lead: 1, cord: 'rope', milk: { hours: 20, n: 2 }, hair: { hours: 96, n: 2 }, dung: 40 },
  hen: { wild: 4, feed: 0.5, water: 0.25, lead: 2, egg: 20, dung: 90 },
  pony: STEED, pony_chestnut: STEED, pony_black: STEED, pony_pied: STEED,
};
/** The pen: what it holds of each thing, metres from its middle to the fence, water an hour of full rain brings and from how near a trough fills it, and what each food is worth in the manger. Young come after `brood` hours of two well fed together, begin at the size `small` and are grown in `grows`. `again`: hours until another wild one shows itself. A led beast keeps `behind` its leader and is lost beyond `lost` metres. */
export const PEN = { heads: 6, feed: 24, water: 12, eggs: 12, dung: 6, r: 2.6, rain: 1.5, spill: 0.9, brood: 96, small: 0.5, grows: 48, again: 72, behind: 1.3, /** the open middle of its floor: metres before the centre and across, clear of manger, tub and nest */ free: [0.35, 1.2], lost: 24, reach: 4.2,
  eats: { fibre: 0.5, seaweed: 0.5, berry: 0.4, barley: 0.5, seed_b: 0.2, mushroom: 0.5, potato: 1.5, apple: 1.5, cabbage: 4, napa: 4, radish: 3, pumpkin: 5 } as Record<string, number> };
/** The pony. What wins it over, how often, and hours between; metres at which people on foot startle it, and the share of them left once it is almost won; metres from a beast of prey at which it runs, and to a pen it runs into. Metres a second at a gallop alone and with two, and at a walk; radians a second it turns at a stand and at full speed; how quickly it gathers and loses speed, a second. Seconds of galloping in it, seconds to get its wind back standing and walking, and the share it needs to gallop again. Half its width, the deepest water it wades, metres from its middle to each seat (the reins first), the slots and kilos of its baskets and the share of its speed a full load costs. */
export const PONY = { likes: ['apple', 'cabbage'], feeds: 3, gap: 12, shy: { walk: 9, run: 18 }, won: 0.35, fears: 24, pen: 120, gallop: 9, trot: 4.2, turn: [3.4, 1.7], gains: 1.6, slows: 2.4, /** the dog behind a rider: speed grows from `from` metres by `gain` a metre up to `top`, which brings her to 3.5 m behind a gallop */ heel: { from: 1.25, gain: 4, top: 11.5, near: 2.1 }, wind: 100, rests: { stand: 40, walk: 160 }, again: 0.25, body: 0.45, wades: 0.7, seat: -0.03, slots: 12, load: 40, laden: 0.2, secs: { saddle: 2.6, baskets: 2 } };
/** The golden retriever that waits in the reeds. It befriends whoever shares food, and nothing can hurt it.
 *  Hours for `full`, `find` and `pet`; metres for the rest. */
export const DOG = { likes: { meat_c: 20, meat: 16, fish_c: 18, fish: 14, jerky: 14, fish_d: 12, gulbi: 14, razor: 4, razor_c: 6, mussel: 4, mussel_c: 6, octopus: 14, octopus_c: 18, muneo: 16, muneo_c: 20, sora_c: 8, jeonbok_c: 18, can: 16, crab_c: 12, egg_c: 8, soup: 20, skewer: 18, saute: 20, hotpot: 22, braise: 20 } as Record<string, number>, full: 30, /** half its width */ body: 0.22, notices: 24, shy: 2.4, near: 2.6, run: 7.6, walk: 2.6, /** a romp ahead through the reeds: how long, and how long until the next, in seconds */ romp: { secs: 7, every: 75 }, warns: 28, warmth: 5, calms: 0.6, findEvery: 7, pet: 3, petEvery: 1.5, /** beside someone's hand: how far before them she sits, and stands when she lies down across them, in metres; seconds of each; pats within `again` seconds count as one go, and at the `rolls`th she turns over; seconds she is merry afterwards */ hand: { front: 0.98, across: 0.78, secs: { pet: 3.4, belly: 4.8, feed: 2.1 }, again: 14, rolls: 3, merry: 2.9 }, finds: [['bone', 2, 1, 2], ['flint', 2, 1, 3], ['cloth', 2, 1, 2], ['nails', 2, 3, 6], ['can', 1, 1, 1], ['obsidian', 0.8, 1, 1], ['letter', 0.6, 1, 1], ['pearl', 0.4, 1, 1]] as [string, number, number, number][],
  /** what she can be sent after, and what smells of it */ scents: { game: ['meat', 'hide', 'fur', 'gut', 'fat', 'bone', 'jerky', 'meat_c'], herb: ['herb'], berry: ['berry'], mushroom: ['mushroom'], moss: ['moss'], deodeok: ['deodeok'], nest: ['egg', 'feather'], goods: ['letter', 'cloth', 'rope', 'scrap', 'can'] } as Record<string, string[]>,
  /** metres she smells each from */ nose: { game: 160, plant: 140, goods: 220 }, /** wild ginseng, which she noses out by herself: metres from which, seconds between sniffs, and how far beside it she stops */ root: { smells: 45, every: 3, off: 11 }, /** hours of food a search takes */ seeks: 3, /** metres behind at which she waits for you, and at which she gives up */ waits: 11, gives: 70, /** how near a beast she stops, and how long she points, in seconds */ stops: 15, points: 25, /** seconds without getting nearer before the trail is lost */ tries: 12,
  /** metres she guards when told to stay; how near a beast is when she wakes people, how far off they hear her, and hours until she does so again */ guards: 26, wakes: 24, hears: 40, again: 2, /** the largest beast she can carry, and how far off she goes for it or takes up its blood */ mouth: 0.5, fetches: 60 };
/** A beast held up by a trunk or a wall this many seconds turns aside by `turn` radians for a while. */
export const ASIDE = { after: 0.3, turn: 1.3, lasts: 0.9 };
export const SPAWN = { pool: 0.75, near: 95, far: 160, drop: 230, perPlayer: 9, everySecs: 3 };

/** Water: what a bottle of it weighs without the bottle; seconds to boil a vessel and for each bottle in it; what a rain catcher holds and gathers in a quarter of an hour of full rain. */
export const WATER = { kg: 0.5, /** seconds to pour bottles into a vessel: to begin with, and for each */ pour: [1, 0.4] as const, rain: { holds: 20, fills: 0.35 } };
/** Loot rolls: [item, weight, min, max]. */
export const LOOT: Record<string, { rolls: [number, number]; of: [string, number, number, number][] }> = {
  crate: { rolls: [2, 4], of: [['cloth', 5, 1, 3], ['nails', 5, 4, 10], ['can', 3, 1, 2], ['bottle', 3, 1, 2], ['rope', 4, 1, 2], ['scrap', 3, 1, 2], ['bandage', 2, 1, 2], ['biscuit', 2, 1, 3], ['noodles', 2, 1, 2], ['coffee', 1.5, 1, 3], ['bullet', 0.5, 2, 5]] },
  barrel: { rolls: [1, 3], of: [['fat', 3, 1, 3], ['scrap', 4, 1, 3], ['can', 2, 1, 2], ['water', 2, 1, 2], ['sail', 2, 1, 1]] },
  /** What lay in the old ship under the sand. */ sunk: { rolls: [2, 3], of: [['iron', 4, 1, 2], ['nails', 3, 4, 9], ['lead', 2, 1, 2], ['jar1', 2, 1, 1], ['bottle', 2, 1, 2], ['rope', 2, 1, 2], ['pearl', 0.6, 1, 1], ['gear', 0.3, 1, 1]] },
  net: { rolls: [1, 2], of: [['rope', 6, 1, 3], ['fish', 2, 1, 2], ['seaweed', 3, 1, 3]] },
  resort: { rolls: [3, 4], of: [['cloth', 5, 2, 4], ['nails', 5, 6, 14], ['scrap', 4, 2, 3], ['can', 4, 1, 3]] },
  suitcase: { rolls: [2, 3], of: [['cloth', 6, 2, 4], ['wool_hat', 2, 1, 1], ['lighter', 1, 1, 1], ['matches', 1.5, 1, 1], ['boots', 1, 1, 1], ['bandage', 2, 1, 2], ['sweater', 1, 1, 1], ['gloves', 1.2, 1, 1], ['choco', 2, 1, 3], ['leaves', 1.5, 1, 3], ['antiseptic', 1, 1, 1], ['pistol', 0.15, 1, 1]] },
  bottle: { rolls: [1, 1], of: [['bottle', 5, 1, 1], ['letter', 3, 1, 1]] },
  driftwood: { rolls: [1, 1], of: [['stick', 5, 3, 5], ['log', 3, 1, 1], ['plank', 3, 1, 3]] },
  /** What the ferry lost overboard, and what lies on the bottom when the great tide draws back. */
  cargo: { rolls: [3, 5], of: [['cloth', 4, 2, 5], ['nails', 4, 8, 18], ['salt', 4, 2, 5], ['seed_b', 3, 6, 12], ['seed_p', 2.5, 3, 6], ['seed_c', 1.5, 2, 4], ['seed_f', 1.5, 2, 4], ['seed_h', 1.5, 2, 4], ['seed_n', 1.5, 2, 4], ['seed_r', 1.5, 2, 4], ['byeo', 2, 4, 8], ['sesame', 1.5, 4, 8], ['goguma', 1.5, 2, 4], ['soy', 1.5, 3, 6], ['potato', 2, 4, 8], ['iron', 2, 1, 3], ['coffee', 2.5, 2, 5], ['leaves', 2, 2, 5], ['can', 3, 2, 4], ['bread', 1.5, 2, 4], ['bandage', 2, 2, 4], ['iron_arrow', 1.5, 4, 8], ['striker', 1, 1, 1], ['lantern', 0.8, 1, 1], ['bottle', 1.5, 2, 4], ['knapsack', 0.3, 1, 1], ['bk_craft', 0.4, 1, 1], ['bk_cook', 0.4, 1, 1], ['bk_farm', 0.4, 1, 1], ['bk_farm2', 0.2, 1, 1], ['bk_craft2', 0.2, 1, 1], ['bk_fish2', 0.2, 1, 1]] },
  /** What the farmer of the isle left behind. */
  farm: { rolls: [4, 6], of: [['seed_c', 4, 4, 8], ['seed_f', 4, 4, 8], ['seed_a', 2.5, 1, 3], ['seed_h', 3, 3, 6], ['seed_n', 3, 3, 6], ['seed_r', 3, 3, 6], ['byeo', 4, 6, 12], ['sesame', 3, 6, 12], ['goguma', 3, 3, 6], ['soy', 3, 4, 8], ['rope', 3, 2, 4], ['nails', 2, 6, 14], ['cloth', 2, 2, 4], ['bottle', 2, 2, 3], ['compost', 2, 2, 5], ['salt', 2, 2, 4], ['barley', 2, 10, 20], ['bk_farm', 0.8, 1, 1], ['bk_farm2', 0.5, 1, 1]] },
  /** What the village left: crockery and kitchen things, gear for the sea, seed kept for a spring that nobody saw. No tins and hardly any metal. */
  homeware: { rolls: [2, 4], of: [['jar1', 2.5, 1, 1], ['jar2', 0.8, 1, 1], ['bottle', 5, 1, 3], ['cloth', 3, 1, 2], ['salt', 3, 1, 4], ['pot', 0.5, 1, 1], ['pan', 0.5, 1, 1], ['hanji', 2, 1, 3], ['leaves', 1, 1, 2], ['matches', 0.8, 1, 1]] },
  tackle: { rolls: [3, 4], of: [['rope', 5, 1, 3], ['bait', 4, 4, 10], ['sail', 2, 1, 1], ['salt', 3, 2, 5], ['bottle', 2, 1, 2], ['nails', 1, 3, 6], ['bk_fish', 0.6, 1, 1], ['bk_fish2', 0.2, 1, 1]] },
  seedbox: { rolls: [3, 4], of: [['seed_b', 3, 4, 8], ['seed_c', 2, 2, 4], ['seed_h', 2.5, 2, 5], ['seed_n', 2.5, 2, 5], ['seed_r', 2.5, 2, 5], ['byeo', 2, 4, 8], ['sesame', 2, 4, 8], ['soy', 2.5, 3, 6], ['goguma', 1.5, 1, 3], ['compost', 1.5, 1, 3], ['bk_farm', 0.6, 1, 1]] },
  shell: { rolls: [2, 3], of: [['shell', 5, 3, 6], ['crab', 2, 1, 2], ['seaweed', 2, 2, 4], ['pearl', 0.7, 1, 1]] },
  boat: { rolls: [6, 8], of: [['can', 5, 2, 3], ['water', 4, 1, 3], ['bandage', 3, 2, 3], ['rope', 3, 2, 3], ['sail', 3, 1, 2], ['striker', 1.5, 1, 1], ['lantern', 1, 1, 1], ['seed_p', 2, 2, 4], ['seed_b', 2, 4, 8], ['potato', 3, 3, 6], ['letter', 1.5, 1, 1], ['coat', 0.8, 1, 1], ['round', 0.8, 1, 3], ['biscuit', 4, 3, 6], ['choco', 2, 1, 3], ['bullet', 1, 3, 6], ['pistol', 0.3, 1, 1], ['knapsack', 0.5, 1, 1]] },
  treasure: { rolls: [4, 6], of: [['pearl', 5, 1, 4], ['iron', 4, 1, 3], ['star', 1, 1, 1], ['cloth', 3, 3, 6], ['iron_knife', 1, 1, 1], ['iron_axe', 0.8, 1, 1], ['glass_spear', 1, 1, 1], ['nails', 3, 10, 20], ['clover', 0.8, 1, 1], ['seed_p', 2, 3, 5], ['can', 3, 2, 3], ['rifle', 0.5, 1, 1], ['round', 1.5, 2, 4], ['bk_fire3', 0.25, 1, 1], ['bk_forage3', 0.25, 1, 1], ['bk_hunt3', 0.25, 1, 1], ['bk_fish3', 0.25, 1, 1], ['bk_cook3', 0.25, 1, 1], ['bk_craft3', 0.25, 1, 1], ['bk_farm3', 0.25, 1, 1], ['bk_gun3', 0.25, 1, 1]] },
  meteor: { rolls: [2, 2], of: [['star', 3, 1, 2], ['obsidian', 2, 2, 4], ['ore', 1, 2, 3]] },
  cave: { rolls: [3, 5], of: [['obsidian', 3, 1, 2], ['bone', 4, 2, 4], ['moss', 3, 2, 4], ['coal', 3, 2, 4], ['pearl', 1, 1, 2], ['letter', 1.2, 1, 1], ['iron_arrow', 1.5, 3, 6], ['torch', 3, 1, 2], ['mushroom', 3, 2, 5]] },
  sailcloth: { rolls: [1, 1], of: [['sail', 1, 1, 2]] },
  wreck: { rolls: [4, 6], of: [['sail', 4, 1, 2], ['nails', 5, 6, 14], ['plank', 5, 2, 4], ['rope', 4, 1, 3], ['bottle', 4, 1, 2], ['can', 4, 1, 2], ['scrap', 3, 1, 3], ['bandage', 2, 1, 2], ['jerrycan', 1.2, 1, 1]] },
  cabin: { rolls: [4, 7], of: [['jerrycan', 1, 1, 1], ['can', 5, 1, 3], ['cloth', 4, 1, 3], ['bandage', 3, 1, 2], ['coat', 1, 1, 1], ['nails', 3, 4, 10], ['lighter', 1, 1, 1], ['matches', 2, 1, 1], ['bottle', 3, 1, 2], ['iron_knife', 0.4, 1, 1], ['wool_hat', 1.5, 1, 1], ['coal', 2, 1, 3], ['potato', 3, 2, 5], ['seed_b', 2, 4, 8], ['salt', 2, 1, 3], ['iron_arrow', 1, 2, 5], ['round', 0.9, 1, 2], ['coffee', 2, 1, 3], ['leaves', 2, 1, 3], ['noodles', 2, 1, 3], ['peach', 2, 1, 2], ['hunting_knife', 0.6, 1, 1], ['gloves', 1, 1, 1], ['bullet', 0.8, 2, 6]] },
  /** What a kitchen kept, a box of tools held, and somebody who did not get far was carrying. */
  cupboard: { rolls: [3, 5], of: [['can', 4, 1, 3], ['peach', 3, 1, 2], ['noodles', 3, 1, 3], ['biscuit', 3, 1, 4], ['coffee', 3, 2, 4], ['leaves', 3, 2, 4], ['choco', 2, 1, 2], ['salt', 2, 1, 3], ['bottle', 2, 1, 2]] },
  engine: { rolls: [3, 5], of: [['gear', 4, 1, 2], ['pulley', 3, 1, 2], ['valve', 2.5, 1, 1], ['iron', 3, 1, 3], ['scrap', 3, 2, 4], ['nails', 3, 6, 14], ['rope', 2, 1, 2], ['fat', 2, 1, 2]] },
  toolbox: { rolls: [3, 4], of: [['jerrycan', 0.6, 1, 1], ['nails', 5, 8, 18], ['scrap', 4, 1, 3], ['rope', 3, 1, 2], ['hunting_knife', 1, 1, 1], ['iron_axe', 0.5, 1, 1], ['iron_pick', 0.4, 1, 1], ['machete', 0.7, 1, 1], ['gloves', 2, 1, 1], ['lighter', 0.8, 1, 1], ['fat', 2, 1, 2], ['bullet', 1, 3, 6]] },
  hiker: { rolls: [4, 6], of: [['choco', 3, 1, 3], ['biscuit', 3, 1, 3], ['noodles', 2, 1, 2], ['coffee', 2, 1, 3], ['bandage', 3, 1, 2], ['antiseptic', 2, 1, 2], ['water', 2, 1, 1], ['knapsack', 0.9, 1, 1], ['bullet', 1.6, 3, 8], ['round', 1, 1, 3], ['machete', 0.8, 1, 1], ['hunting_knife', 1, 1, 1], ['lighter', 1, 1, 1], ['letter', 1, 1, 1], ['wool_hat', 1, 1, 1], ['bk_fire2', 0.2, 1, 1], ['bk_forage2', 0.2, 1, 1], ['bk_hunt2', 0.2, 1, 1], ['bk_fish2', 0.2, 1, 1], ['bk_cook2', 0.2, 1, 1], ['bk_craft2', 0.2, 1, 1], ['bk_farm2', 0.2, 1, 1], ['bk_gun2', 0.2, 1, 1]] },
  shelf: { rolls: [1, 1], of: [['bk_fire', 1, 1, 1], ['bk_forage', 1, 1, 1], ['bk_hunt', 1, 1, 1], ['bk_fish', 1, 1, 1], ['bk_cook', 1, 1, 1], ['bk_craft', 1, 1, 1], ['bk_farm', 1, 1, 1], ['bk_gun', 0.7, 1, 1]] },
  /** The better books. An island holds a few of the second volume and one or two of the third from the start (`fill`). */
  shelf2: { rolls: [1, 1], of: [['bk_fire2', 1, 1, 1], ['bk_forage2', 1, 1, 1], ['bk_hunt2', 1, 1, 1], ['bk_fish2', 1, 1, 1], ['bk_cook2', 1, 1, 1], ['bk_craft2', 1, 1, 1], ['bk_farm2', 1, 1, 1], ['bk_gun2', 1, 1, 1]] },
  shelf3: { rolls: [1, 1], of: [['bk_fire3', 1, 1, 1], ['bk_forage3', 1, 1, 1], ['bk_hunt3', 1, 1, 1], ['bk_fish3', 1, 1, 1], ['bk_cook3', 1, 1, 1], ['bk_craft3', 1, 1, 1], ['bk_farm3', 1, 1, 1], ['bk_gun3', 1, 1, 1]] },
  tower: { rolls: [3, 5], of: [['fat', 4, 1, 3], ['scrap', 4, 1, 3], ['lantern', 1, 1, 1], ['can', 3, 1, 2], ['coat', 0.7, 1, 1], ['rope', 3, 1, 2], ['round', 0.8, 1, 2], ['coffee', 2, 1, 3], ['biscuit', 2, 1, 3], ['bullet', 1.2, 3, 6], ['pistol', 0.3, 1, 1]] },
  mine: { rolls: [3, 5], of: [['coal', 5, 2, 5], ['ore', 4, 1, 3], ['iron_pick', 0.5, 1, 1], ['scrap', 4, 1, 3], ['iron', 1.5, 1, 1]] },
};
/** The year in days: a season is 14 of them, near four hours of play when the nights are slept through. Winter is deepest at the turn of
 *  the year, where every story begins, and the higher `mild` the shorter it lasts: at 0 half the year, at 0.707 a quarter. `cold` is what it
 *  takes off the air at its worst and `first` the share of that in the first one; `heat` is what high summer adds while the sun stands above
 *  `high`. `regrow` is how much longer things take to grow back in winter, `warn` how many days ahead a newcomer is told. */
export const SEASON = { year: 56, mild: Math.SQRT1_2, warn: 3, cold: 18, first: 0.65, heat: 7, high: 0.4, regrow: 1.2, falls: 0.35 };
/** Lightning in a storm, seconds and metres. One falls `every` so many seconds, once it rains harder than `rain`, `far` from people and `clear` of what they built. Without any warning it `seeks` whoever stands in danger with this chance instead, but nobody twice within `again`: some twelve fall in a whole storm, so who stays in the open through all of it is struck in one of eight, and on a height or at sea in one of three. In danger is who is on the sea (water over `afloat`), stands `over` the land a `ridge` of `r` metres round, `under` a tree with a trunk this thick, or has no tree or house within `open`. It takes `hurt` life in its middle and at the end of its `reach`, the share `low` from who crouches, leaves `leaves` to who had more than `hale`, and lays them flat for `numb`. It runs down a tree within `draws` while fewer than so many struck `trees` stand. */
export const BOLTS = { every: [16, 42], rain: 0.7, far: [26, 120], clear: 14, seeks: { ridge: 0.03, sea: 0.03, tree: 0.02, open: 0.01 }, again: 600, afloat: 0.6, ridge: { r: 32, over: 4 }, under: 3, trunk: 0.25, open: 13, hurt: [55, 22], reach: 4.5, low: 0.5, leaves: 8, hale: 50, numb: 2, draws: 9, trees: 2 } as const;
/** How dark clouds gather: so many hours ahead of the rain they begin to come up, looked for in steps of `step`. */
export const BREW = { lead: 3, step: 0.25 };
/** How the land takes up rain. Water soaks in and runs together at `soak` and `fill` an hour in the heaviest rain, and goes again at `dry` and `drain`, at night and in still air only the share `least` of it. So many hours `back` of the sky are looked at, in steps of `step`. */
export const DAMP = { soak: 3, fill: 0.9, dry: 0.28, drain: 0.16, least: 0.45, back: 24, step: 0.5 };
export const TIDE = { height: 0.8, period: 12.4, /** so many points of `Land.shore`, the first ones, share `washPerTide` */ shore: 500, washPerTide: 26, washAfterStorm: 30, washStays: 26,
  /** The great tide, in hours: the day it first comes and how often, how long it is at its full either side of its lowest water and from when on it fades; how low and how high the sea then goes. */
  great: { first: 132, every: 144, full: 8, fades: 30, low: 2.6, high: 1.45, /** hours before the lowest water when people hear of it, when the sea has drawn back, and after it when it rises */ warns: 24, out: 3, back: 2.4, /** when the cargo is thrown up */ throws: 16, /** what lies on the bare bottom, and between which heights */ lays: 34, from: -2.2, to: -0.7 },
  /** Chests of cargo thrown up after a great tide and after a storm, how near to where people live, and how long they lie. */ cargo: { great: 5, storm: 3, near: 260, stays: 48 },
  /** What a great tide washes into the ship stranded on its isle, where (metres from the ship, across and along) and for how many hours it lies there: until the next one. */ hold: { lays: [['crate', -5.2, 2.2], ['barrel', -13.6, 0.4], ['sailcloth', -10.4, 7.2]] as [string, number, number][], stays: 144 } };

export interface Difficulty { name: string; drain: number; hurt: number; downSecs: number; aloneSecs: number; loses: number; ends: boolean; wolves: number; /** weight of dangerous events */ trouble: number; luck: number; spark: number; price: number; /** feats one may bring along */ feats: number; /** how much likelier a clumsy hand is to fail */ fail: number; /** brought along besides `NEW_KIT`: what, how many, and how worn */ kit?: [string, number, number?][] }
/** `loses` is the share of the pack left behind after a failed rescue; `ends` closes the record instead. */
/** How a gun behaves. */
export const gunOf = (k: string) => (k === 'pistol' ? FIGHT.pistol : FIGHT.gun);
export const DIFFICULTY: Record<string, Difficulty> = {
  easy: { name: '여행자', drain: 0.65, hurt: 0.6, downSecs: 120, aloneSecs: 6, loses: 0.15, ends: false, wolves: 0.5, trouble: 0.6, luck: 0.06, spark: 0.15, price: 0.9, feats: 3, fail: 0.6, kit: [['hunting_knife', 1, 0.35], ['matches', 1], ['biscuit', 2]] },
  normal: { name: '표류자', drain: 1, hurt: 1, downSecs: 75, aloneSecs: 6, loses: 0.5, ends: false, wolves: 1, trouble: 1, luck: 0.03, spark: 0, price: 1, feats: 2, fail: 1 },
  hard: { name: '조난자', drain: 1.35, hurt: 1.4, downSecs: 40, aloneSecs: 6, loses: 1, ends: true, wolves: 1.5, trouble: 1.4, luck: 0, spark: -0.05, price: 1.15, feats: 1, fail: 1.25 },
};

/** Change per game hour. */
/** Heat. It is felt once the air, with the share `cloth` of what the clothes warm, stands above `from` degrees; thin cloth, wet skin, wind and the shade of a roof take degrees off. At `span` degrees over it is at its worst: thirst and weariness an hour more, and the share of the breath that does not come back. It never hurts by itself. */
export const HEAT = { from: 28, cloth: 0.35, wet: 8, wind: 4, shade: 4, span: 9, thirst: 3.6, tire: 2.4, breath: 0.35, shows: 0.15 };
export const BODY = {
  food: 2.6, water: 3.9, rest: 3.4, runFood: 2, runWater: 3, runRest: 5, heatWater: 0.18,
  sleepRest: 13, sleepSlow: 0.55, /** thirst does not slow in sleep as hunger does */ sleepThirst: 1, comfort: 9, /** above this one opens the coat and throws off the cover: only the share `vent` of what clothes, walls and fire add beyond it is still felt */ cozy: 24, vent: 0.15, chill: 1.25, warmUp: 2.6, maxChill: 45, maxWarm: 60,
  wetCold: 9, windCold: 5, dry: 0.45, dryFire: 2.6, soak: 1.3,
  /** nobody sleeps with less than this left */ wakes: { water: 3, food: 1, warm: 8 }, healOk: 2.2, healSleep: 2, hurtCold: 14, hurtWater: 7, hurtFood: 3.5, hurtRest: 2.5,
  bleed: 9, infect: 3, poison: 4.5, infectAfter: 7, sprainHours: 30, poisonHours: 12, sleepRate: 30,
};
export const MOVE = { walk: 3.4, run: 5.7, swim: 1.5, wade: 0.7, sprain: 0.6, exhausted: 0.72, turn: 12 };
export const SIGHT = { base: 66, night: 0.6, fog: 0.5, storm: 0.7, perMetreUp: 0.55, max: 150, cell: 8 };
export const NEW_KIT: [string, number][] = [['bottle', 1], ['bandage', 1], ['can', 1]];

/** Fighting. `ready` is the wind-up before a bite and `free` the untouchable part of a roll, in seconds. */
export const FIGHT = {
  breath: 100, light: 9, heavy: 26, roll: 24, refill: 24, refillAfter: 0.7, heavyHurt: 1.8, sneakHurt: 2, critHurt: 1.7, crit: 0.08,
  ready: 0.6, rest: 1.5, free: 0.5, rollGap: 1.5, /** water up to the knee, in metres: from here on nobody rolls */ rollDepth: 0.35, /* a roll may reach the host this much early, or the page shows one that protects nobody */ rollEarly: 0.15, stagger: { light: 0.25, heavy: 1, club: 1.4 }, guardMax: 0.6,
  threatPerDay: 0.02, threatMax: 0.5, circle: 5.5, bleedPerSec: 0.9, bleedSecs: 14, bloodEvery: 2.6,
  /** A fierce beast that notices someone growls for `warn` seconds before it comes, and lets go of whoever walks `yields` metres back meanwhile without running, for `calm` seconds. `brace` is the crouch before each charge.
   *  `dares`: the share of its sight at which it picks a fight; smaller on the `first` day, growing by `grows` a day; the `wind` can hide no more of a person from their eyes than this. A shot or arrow aimed by eye starts at `eye` metres; `tall` is how high a body stands for its size. */
  /** Seconds a beast prowls around a house, on average, before it leaves whoever is inside alone. */ prowls: 14,
  warn: 1.3, yields: 2, calm: 9, brace: 0.55, dares: { hunter: 0.7, night: 0.45, temper: 0.85, ambush: 0.9, first: 0.6, grows: 0.2, wind: 0.85 }, eye: 1.55, tall: 1.35,
  /** A burning arrow: life a beast loses a second, the rain that puts it out, how deep water does, and how near and low it must pass a laid fire to light it. */
  fire: { perSec: 2.6, drowns: 0.75, wades: 0.35, r: 0.9, catches: 1.1 },
  arrow: { speed: 34, range: 42, hold: 24 }, spikes: { hurt: 14, r: 1.4, uses: 14 },
  /** The old hunting rifle: one round at a time. `sway` is how far it strays at worst, in radians, and `held` the share of that a full aim takes off;
   *  `loud` is how far it is heard, `scares` how near a hunter must be to run from it, `jam` the chance a worn-out one jams; the rest are seconds. */
  gun: { speed: 230, range: 95, sway: 0.17, held: 0.8, moving: 1.8, loud: 130, scares: 45, scared: 11, jam: 0.3, reload: 2.8, clear: 1.6, stagger: 1.6, ammo: 'round' },
  /** The pistol: quick and light, but it strays and carries less far. */
  pistol: { speed: 230, range: 48, sway: 0.23, held: 0.75, moving: 1.5, loud: 95, scares: 32, scared: 9, jam: 0.22, reload: 0.75, clear: 1.2, stagger: 0.7, ammo: 'bullet' },
};
/** Lairs: the place, its lord, and the hours until another takes it. */
/** Who lives in a lair, `from` or `until` the lay of the island. */
export const LAIRS: { at: string; /** where it lives on islands that have this place */ moved?: string; mob: string; /** its next hour is kept under this name, where two of them share a place */ rests?: string; from?: number; until?: number }[] = [{ at: 'den', mob: 'old_bear' }, { at: 'icecave', mob: 'white_wolf' }, { at: 'stilt', moved: 'spring', mob: 'old_croc' }, { at: 'stilt', mob: 'imugi', rests: 'imugi', from: 4 }];
/** Being hurt somewhere, 0 to 1 by part. A bite of `full` damage hurts a part as badly as can be; `off` is what the worst takes away and `heals`
 *  what an hour gives back, `bound` times that once it is bandaged. */
export interface PartInfo { name: string; tell: string; weight: number; slots: Slot[] }
export const PARTS_OF_BODY: Record<Part, PartInfo> = {
  head: { name: '머리', tell: '기운 소모 증가', weight: 0.6, slots: ['head'] }, body: { name: '몸통', tell: '숨 회복 느려짐', weight: 1.6, slots: ['body', 'under'] },
  armR: { name: '오른팔', tell: '공격력 감소, 조준 시 손 떨림', weight: 2, slots: ['hands', 'body'] }, armL: { name: '왼팔', tell: '조준 시 손 떨림', weight: 2, slots: ['hands', 'body'] },
  legR: { name: '오른다리', tell: '걸음 느려짐', weight: 1.9, slots: ['legs', 'feet'] }, legL: { name: '왼다리', tell: '걸음 느려짐', weight: 1.9, slots: ['legs', 'feet'] },
};
/** How many days the journal keeps. */
export const LOG = { days: 100 };
export const HURTS = { full: 40, least: 0.12, clothed: 0.12, warmest: 16, heals: 0.018, asleep: 2, bound: 3, off: { blow: 0.4, sway: 0.7, pace: 0.2, tire: 0.6, breath: 0.5 } };
/** The deep part of the caves (`deep.ts`). `at` is how far out on both axes each lies and `half` how much map it takes, `floor` its height and `warm` how much milder it is than a night outside. */
export const DEEP: { at: number; half: number; moved: number; floor: number; warm: number; crawl: number; lodes: number; reach: number; pool: number; pillar: { room: number; wide: number }; air: Record<string, number>; plans: Record<string, { rooms: [number, number, number][]; halls: [number, number, number][] }>; grows: Record<string, [string, number][]>; holds: [string, string][]; life: Record<string, [string, number]>; rest: number } = {
  at: 1442, half: 50, /** metres nearer to the middle where it all lay before the sea was made wider: whole chunks, so that nothing in it changes */ moved: 512, floor: 6, warm: 6, /** seconds to squeeze through the crack */ crawl: 1.4, /** lodes for each metre of a room's radius */ lodes: 0.75, reach: 1.9, /** water in a pool */ pool: 4, /** rooms from this radius on have pillars this thick */ pillar: { room: 8, wide: 0.95 },
  air: { cove: 13, den: 9, windcave: 7, icecave: -5 },
  plans: {
    cove: { rooms: [[2, 38, 4.5], [-5, 22, 7], [14, 13, 5], [-25, 12, 5.5], [-6, -3, 9], [17, -11, 6.5], [-22, -20, 6], [2, -31, 8.5]], halls: [[0, 1, 1.8], [1, 2, 1.6], [1, 3, 1.7], [1, 4, 2.2], [2, 5, 1.6], [4, 5, 1.8], [4, 6, 1.7], [6, 7, 1.8]] },
    den: { rooms: [[-30, 30, 4.5], [-14, 25, 6], [4, 31, 5], [-20, 5, 6.5], [6, 10, 8], [28, 18, 5.5], [22, -8, 6], [0, -24, 10]], halls: [[0, 1, 1.8], [1, 2, 1.7], [1, 3, 1.9], [2, 4, 1.8], [4, 5, 1.7], [4, 6, 2], [3, 7, 1.7], [6, 7, 2.1]] },
    windcave: { rooms: [[34, 6, 4.5], [18, 4, 6], [9, 22, 5.5], [2, -8, 8], [-14, 14, 6.5], [18, -26, 6], [-20, -18, 6.5], [-34, 2, 7.5]], halls: [[0, 1, 1.8], [1, 2, 1.7], [1, 3, 2], [2, 4, 1.7], [3, 5, 1.7], [3, 6, 1.9], [4, 7, 1.8], [6, 7, 1.8]] },
    icecave: { rooms: [[0, -38, 4.5], [4, -22, 6.5], [-16, -14, 6], [22, -12, 5.5], [2, 0, 9], [-24, 8, 5.5], [22, 14, 6.5], [-2, 28, 10]], halls: [[0, 1, 1.8], [1, 2, 1.7], [1, 3, 1.7], [1, 4, 2], [2, 5, 1.7], [3, 6, 1.7], [4, 7, 2.2], [5, 7, 1.8]] },
  },
  grows: {
    cove: [['shell', 4], ['boulder', 2], ['coal', 2], ['ore', 1.5], ['moss', 2], ['stones', 2]], den: [['mushroom', 4], ['moss', 3], ['boulder', 2], ['coal', 2], ['ore', 1.5], ['sticks', 1.5]],
    windcave: [['ore', 4], ['coal', 4], ['glass', 1.5], ['boulder', 2], ['stones', 1]], icecave: [['glass', 3], ['ore', 2.5], ['boulder', 2], ['stones', 2], ['coal', 1.5]],
  },
  /** What stands in the rooms, from the middle on to the deepest: the table it is filled from and its shape. */
  holds: [['cave', 'bundle'], ['mine', 'crate'], ['hiker', 'hiker'], ['cave', 'crate'], ['treasure', 'crate']],
  /** The beasts that keep to the rooms, and hours until others move in. */ life: { cove: ['crab', 6], windcave: ['wolf', 2], icecave: ['wolf', 1] }, rest: 72,
};
/** The three levels of the old mine (`mine.ts`). Spots by a wall are a room and the way to it from the middle, spots in a passage are its number and how far along it. */
export const MINE = {
  /** Where on the map each level lies, out at sea like the caves. */
  at: { mine1: [1232, -1442], mine2: [-1232, -1442], mine3: [1232, 1442] } as Record<string, [number, number]>,
  names: { mine1: '무너진 갱도', mine2: '물에 잠긴 갱도', mine3: '가장 깊은 갱도' } as Record<string, string>,
  air: { mine1: 10, mine2: 7, mine3: 13 } as Record<string, number>,
  plans: {
    mine1: { rooms: [[0, 38, 5.5], [0, 16, 5.5], [-25, 12, 6], [22, 6, 6.5], [0, -14, 6], [-25, -24, 7], [24, -28, 8]], halls: [[0, 1, 1.7], [1, 2, 1.6], [1, 3, 1.7], [2, 4, 1.6], [4, 5, 1.6], [3, 6, 1.8]] },
    mine2: { rooms: [[-34, 34, 5], [-12, 32, 6], [18, 32, 7], [36, 6, 5.5], [6, 4, 8.5], [-28, 4, 6], [-16, -28, 7.5], [20, -26, 8]], halls: [[0, 1, 1.7], [1, 2, 1.8], [2, 3, 1.7], [1, 5, 1.7], [2, 4, 1.8], [5, 4, 1.7], [4, 6, 1.8], [4, 7, 1.9]] },
    mine3: { rooms: [[0, 40, 5], [0, 22, 6], [-28, 10, 6.5], [28, 10, 6.5], [0, -4, 8], [0, -34, 7]], halls: [[0, 1, 1.7], [1, 2, 1.7], [1, 3, 1.7], [2, 4, 1.7], [3, 4, 1.7], [2, 5, 1.7], [3, 5, 1.7]] },
  } as Record<string, { rooms: [number, number, number][]; halls: [number, number, number][] }>,
  /** Rooms that lie lower than the rest, where the water stands. */ low: { mine2: [4, 6, 7] } as Record<string, number[]>, dip: 1.9,
  spots: {
    mine1: { hatch: [[1, 1.57]], lift: [[6, 2.5]], board: [[1, -2.4]] },
    mine2: { lift: [[1, 0.3]], wheel: [[2, 0.5]], sluice: [[0, 4.2], [3, 1.9], [5, 4.4]], steps: [[7, 2.6]], board: [[1, -1.2]] },
    mine3: { board: [[1, 0.9]] },
  } as Record<string, Record<string, [number, number][]>>,
  /** Passages that have fallen in, and passages with a door. */ falls: [[5, 0.45], [4, 0.45]] as [number, number][], doors: [[1, 0.5], [2, 0.5], [5, 0.42], [6, 0.42]] as [number, number][],
  fall: { logs: 2, loads: 3, secs: 5, bare: 12, prop: 5, hurt: 12, risk: 0.5, gives: [['stone', 2, 4], ['coal', 1, 2, 0.5], ['ore', 1, 1, 0.3]] as Yield[] },
  lift: { stones: 12, load: 3, ride: 4, wind: 20 }, climb: 2.6,
  /** Seconds the water takes to go down altogether, how high heavy rain fills it again and how much of it an hour of rain brings. */
  water: { secs: 36, turn: 4, brim: 0.12, seep: 0.3, rain: 0.05, heavy: 0.5, wades: 0.75 },
  /** Bad air: seconds one can hold out, the health a second costs after that, and how near the dog smells it. */
  bad: { hold: 9, hurt: 5, back: 3, smells: 5, door: 1.6, enter: 0, leave: 5, flame: 0.3 },
  grows: { mine1: [['coal', 5], ['ore', 2.5], ['boulder', 2], ['stones', 1.5]], mine2: [['ore', 6], ['coal', 2], ['boulder', 1], ['clay', 1.5]], mine3: [['ore', 3], ['coal', 2], ['glass', 2], ['boulder', 1.5]] } as Record<string, [string, number][]>,
  /** The deepest room holds nothing but crystal. */ crystal: { id: 'mine3', room: 4 },
  /** Level, room, table, shape and what is surely inside. */
  holds: [['mine1', 3, 'mine', 'cart'], ['mine1', 5, 'treasure', 'crate', ['gear', 2]], ['mine1', 5, 'engine', 'toolbox', ['pulley', 1]], ['mine2', 3, 'engine', 'toolbox', ['pulley', 1]], ['mine2', 6, 'engine', 'crate', ['gear', 2]], ['mine2', 7, 'mine', 'barrel'], ['mine3', 4, 'engine', 'crate', ['valve', 2]], ['mine3', 5, 'treasure', 'crate', ['pulley', 2]]] as [string, number, string, string, [string, number]?][],
};
/** The tiger of the heights. Hours between one sign and the next, and after it has gone off; metres from which it `comes`, at which it gives a person up (`loses`), is `seen` by one looking its way (within `eyes` radians), bares its teeth (`shows`), chases a runner, leaps, and keeps from a `fire`; seconds it bears being looked at (`stares`) and warns. */
export const TIGER = { at: 'summit', wait: 1.5, rests: 9, comes: 62, loses: 95, seen: 45, eyes: 0.8, shows: 16, chase: 26, leap: 8.5, fire: 20, stares: 4, warn: 0.9 };
export const LAIR = { again: 192, near: 85, out: 16 };

/** Fishing: seconds to a bite, seconds to answer it, and what may be on the hook [item, weight, min, max]. */
export const FISHING = { wait: [4, 11] as [number, number], answer: 1.2, bait: 0.5, /** how hard dead weight pulls */ junk: 0.15, /** share of the rubbish that still bites on bait */ clean: 0.5,
  of: [['fish', 62, 1, 1], ['seaweed', 12, 1, 3], ['stick', 5, 1, 2], ['bottle', 5, 1, 1], ['scrap', 4, 1, 1], ['cloth', 3.5, 1, 2], ['boots', 2.5, 1, 1], ['letter', 2, 1, 1], ['pearl', 1.4, 1, 1]] as [string, number, number, number][], rare: ['letter', 'pearl'],
  /** The struggle. `reel`: seconds of calm reeling for the lightest, and more for the strongest. `taut`: how fast the line tightens a second when reeling in calm, against a run with the rod leant away, against a run without, and when a run is left alone. `eases`: how fast it slackens. `flees`: how far the strongest takes the line back a second. Seconds of `rests` and `runs`. Slacker than `loose` for `shakes` seconds, or farther than `out`, it is gone. `skill`: how much a master softens the pull. */
  fight: { reel: [4, 7] as [number, number], taut: { calm: 0.34, held: 0.42, run: 1.15, drag: 0.22 }, eases: 0.7, flees: 0.12, rests: [1.6, 3.6] as [number, number], runs: [0.9, 2] as [number, number], loose: 0.04, shakes: 1.4, out: 1.4, skill: 0.35, /* strength lost a second, and what is always left */ tires: 0.016, spent: 0.3, most: 90 } };

/** Crops: hours to ripen with water, the coldest it grows at, and what a tended plot gives. */
export interface Crop { /** wants a flooded field */ paddy?: boolean; name: string; seed: string; hours: number; coldest: number; gives: Yield[]; /** it stays when reaped and bears again after so many hours */ again?: number; /** what it gives when it is pulled early, from this share of its growth on */ young?: { from: number; name: string; gives: Yield[] } }
/** What a plot gives that is pulled before it is ripe, or nothing. */
export const early = (c: Crop, n: number) => (c.young && n >= c.young.from && n < 1 ? c.young : undefined);
export const CROPS: Record<string, Crop> = {
  potato: { name: '감자', seed: 'potato', hours: 60, coldest: 3, gives: [['potato', 5, 8]] },
  barley: { name: '보리', seed: 'seed_b', hours: 80, coldest: 1, gives: [['barley', 9, 14], ['seed_b', 1, 3]] },
  pumpkin: { name: '호박', seed: 'seed_p', hours: 100, coldest: 8, gives: [['pumpkin', 2, 3], ['seed_p', 1, 2]] },
  cabbage: { name: '양배추', seed: 'seed_c', hours: 70, coldest: -4, gives: [['cabbage', 3, 5], ['seed_c', 1, 2]] },
  napa: { name: '배추', seed: 'seed_n', hours: 70, coldest: -4, gives: [['napa', 3, 4], ['seed_n', 1, 2]] },
  radish: { name: '무', seed: 'seed_r', hours: 55, coldest: -2, gives: [['radish', 4, 6], ['seed_r', 1, 2]], young: { from: 0.45, name: '열무', gives: [['yeolmu', 5, 7], ['seed_r', 1, 1]] } },
  chili: { name: '고추', seed: 'seed_h', hours: 90, coldest: 8, gives: [['chili', 9, 14], ['seed_h', 1, 3]] },
  soy: { name: '콩', seed: 'soy', hours: 75, coldest: 5, gives: [['soy', 12, 18]] },
  rice: { name: '벼', seed: 'byeo', hours: 120, coldest: 9, paddy: true, gives: [['byeo', 16, 24], ['fibre', 5, 9]] },
  goguma: { name: '고구마', seed: 'goguma', hours: 85, coldest: 8, gives: [['goguma', 6, 9]] },
  sesame: { name: '참깨', seed: 'sesame', hours: 80, coldest: 9, gives: [['sesame', 20, 30]] },
  insam: { name: '인삼', seed: 'seed_s', hours: 420, coldest: -12, gives: [['insam', 3, 5], ['seed_s', 1, 2]] },
  ramie: { name: '모시', seed: 'mosip', hours: 110, coldest: 7, again: 60, gives: [['mosip', 9, 13]] },
  flax: { name: '삼', seed: 'seed_f', hours: 90, coldest: 3, gives: [['flax', 8, 12], ['seed_f', 1, 2]] },
  apple: { name: '사과나무', seed: 'seed_a', hours: 220, coldest: 4, again: 100, gives: [['apple', 8, 12]] },
};
/** `perWater`: hours a bottle keeps the soil wet; it is worth another when `again` hours or fewer are left. */
export const FARM = { perWater: 24, again: 6, holds: 40, rain: 6, compost: 1.6, nibble: 0.012, scare: 16, /** a flooded field drinks more and holds more; rain fills it faster */ paddy: { perWater: 12, again: 36, holds: 60, rain: 9 } };
/** What grows crops. */
export const TILLED = new Set(['plot', 'paddy']);
/** How the soil under a crop takes water. */
export const soil = (o: { k: string }) => (o.k === 'paddy' ? FARM.paddy : FARM);
/** Drink. It wears off at `fades` an hour and is 1 when dead drunk. One feels warm, yet the cold takes `chill` more of the warmth and the hand strays `sway` more; from `sick` on the stomach turns. */
export const DRINK = { fades: 0.11, most: 1.5, shows: 0.15, chill: 0.6, sway: 1.1, sick: 1.05, /** degrees that it feels warmer than it is */ glow: 5 };

/** Doing a thing makes you better at it. `xp` is what each level needs. */
export const SKILLS = { wood: '벌목', mine: '채굴', forage: '채집', hunt: '사냥', fish: '낚시', cook: '요리', craft: '손재주', farm: '농사', fire: '불 피우기', bow: '활쏘기', gun: '사격' } as const;
export type Skill = keyof typeof SKILLS;
export const SKILL = { xp: [15, 45, 100, 190, 320], faster: 0.07, more: 0.08,
  /** Chance that an unpractised hand fails at a thing of common difficulty; each level takes `ease` of it away, so the last leaves none. */
  fail: { wood: 0.22, mine: 0.25, forage: 0.2, hunt: 0.25, fish: 0.3, cook: 0.28, craft: 0.22, farm: 0.25, fire: 0.3, bow: 0, gun: 0 } as Record<Skill, number>, ease: 0.2,
  /** Luck takes this share of itself off a failure; `waste` is the share of the materials a failure costs. */
  lucky: 0.3, waste: 0.5, /** seconds of work at which a recipe is of common difficulty, and its limits */ hard: { craft: 8, cook: 21, least: 0.3, most: 1.5, fix: 0.6 },
  /** how far an unpractised arrow strays, in radians */ sway: 0.13, /** a glancing blow */ glance: 0.45, /** plants and shells that a clumsy hand crushes */ frail: ['berry', 'herb', 'naeng', 'dallae', 'mushroom', 'nest', 'shell', 'clay'] };
/** The level of cooking a dish wants, by its plain name; what is not here anybody can make. A dish made once stays known. */
export const DISHES: Record<string, number> = { soup: 1, porridge: 1, skewer: 1, namul: 1, nuruk_r: 1, muk: 2, bap: 1, tteok: 2, bibim: 2, bapsang: 1, gimbap: 1, tofu: 1, jogi_s: 1, mak_r: 2, soju: 3, napa_s: 1, jeot_r: 1, kkak_r: 1, yeol_r: 1, dong_r: 1, stew: 2, bread: 2, saute: 2, fries: 2, kimchi_r: 2, meju_r: 2, hotpot: 3, braise: 3, cheese: 3, jang_r: 3, gochu_r: 3 };
/** Tricks that come by themselves with practice, in five groups. `need` is a skill and its level, or `all` for the levels of every skill together. */
export interface Perk { name: string; tell: string; icon: string; line: number; need: [Skill | 'all', number] }
export const LINES = ['불과 밥', '사냥', '손', '들과 바다', '몸'];
export const PERKS: Record<string, Perk> = {
  ember: { name: '뭉근한 불', tell: '땔감 지속 시간 20% 증가', icon: 'charcoal', line: 0, need: ['fire', 1] },
  savour: { name: '알뜰한 냄비', tell: '음식 포만감 15% 증가', icon: 'soup', line: 0, need: ['cook', 1] },
  dryhands: { name: '젖은 손으로도', tell: '젖어 있어도 점화 확률 유지', icon: 'drill', line: 0, need: ['fire', 2] },
  iron_gut: { name: '튼튼한 속', tell: '배탈 확률 절반', icon: 'can', line: 0, need: ['cook', 3] },
  stormfire: { name: '꺼지지 않는 불', tell: '직접 붙인 불이 비에 강해짐', icon: 'fire', line: 0, need: ['fire', 4] },
  soft: { name: '조용한 발', tell: '짐승의 감지 거리 20% 감소', icon: 'boots', line: 1, need: ['hunt', 1] },
  tracker: { name: '발자국 읽기', tell: '짐승 발자국 지속 시간 2배', icon: 'dog', line: 1, need: ['hunt', 2] },
  clean: { name: '깔끔한 손질', tell: '손질 속도 30% 증가, 실패 없음', icon: 'knife', line: 1, need: ['hunt', 3] },
  deep: { name: '깊은 상처', tell: '화살 출혈 시간 2배', icon: 'arrow', line: 1, need: ['bow', 2] },
  vital: { name: '급소', tell: '옆에서 쏠 때 급소 확률 증가', icon: 'bow', line: 1, need: ['bow', 4] },
  thrift: { name: '아껴 쓰기', tell: '도구 마모 25% 감소', icon: 'axe', line: 2, need: ['craft', 1] },
  strap: { name: '고쳐 멘 끈', tell: '짐 한도 5kg 증가', icon: 'frame', line: 2, need: ['craft', 2] },
  chopper: { name: '몸에 밴 도끼질', tell: '벌목과 채굴 시간 25% 감소', icon: 'log', line: 2, need: ['wood', 2] },
  salvage: { name: '남김없이', tell: '실패 시 재료 손실 감소, 분해 획득량 증가', icon: 'cloth', line: 2, need: ['craft', 3] },
  eye: { name: '장인의 눈', tell: '잘 만든 물건이 나올 확률 증가', icon: 'bench', line: 2, need: ['craft', 4] },
  keen: { name: '밝은 눈', tell: '채집 시 추가 획득 확률 증가', icon: 'berry', line: 3, need: ['forage', 1] },
  patient: { name: '낚시꾼의 손끝', tell: '입질 반응 시간 증가', icon: 'rod', line: 3, need: ['fish', 1] },
  healer: { name: '약초꾼', tell: '치료 속도 2배, 생명력 소량 회복', icon: 'herb', line: 3, need: ['forage', 3] },
  green: { name: '흙을 아는 손', tell: '밭 수확량 25% 증가', icon: 'potato', line: 3, need: ['farm', 2] },
  swimmer: { name: '바다 사람', tell: '헤엄 속도 30% 증가', icon: 'shell', line: 3, need: ['fish', 3] },
  hardy: { name: '추위에 익은 몸', tell: '체온 하락 15% 감소', icon: 'coat', line: 4, need: ['all', 3] },
  sleeper: { name: '깊은 잠', tell: '수면 회복 25% 증가', icon: 'leanto', line: 4, need: ['all', 6] },
  lungs: { name: '긴 숨', tell: '전투와 구르기의 숨 소모 감소', icon: 'feather', line: 4, need: ['all', 9] },
  mend: { name: '아무는 몸', tell: '생명력 회복 50% 증가', icon: 'bandage', line: 4, need: ['all', 13] },
  stand: { name: '버티는 힘', tell: '하루 한 번, 쓰러질 상처를 버팀', icon: 'claw', line: 4, need: ['all', 18] },
};
/** What each know-how is worth. */
/** Water one drinks from the hands at a lake. */
export const SIP = 26;
export const KNOW = { ember: 1.2, tracker: 2, savour: 1.15, iron_gut: 0.5, soft: 0.2, clean: 0.7, deep: 2, vital: 0.25, thrift: 0.75, strap: 5, chopper: 0.75, salvage: 0.15, eye: 0.12, keen: 0.3, patient: 0.8, healer: 0.5, heals: 8, green: 1.25, swimmer: 1.3, hardy: 0.85, sleeper: 1.25, lungs: 25, mend: 1.5, stand: { hp: 8, every: 24 } };
/** Hunting. The wind carries scent: beasts downwind of a person notice from `down` times as far, upwind ones from `up`. */
export const HUNT = { down: 1.45, up: 0.7, /** kilograms of raw meat and hides that make one smell as strongly as can be, and how much farther hunters notice then */ reek: 5, smell: 0.6, /** an arrow in the side: how square, how often it finds the lungs, how hard it is */ side: 0.7, lungs: 0.3, lungHurt: 1.9, lungBleed: 4, /** metres from which raw meat lures a hunter, and seconds it takes over a piece */ lure: 48, meal: 7, eating: 0.35, /** the share of its sight and smell that a wall leaves a beast */ walls: 0.5,
  stone: { range: 15, hurt: 9, stagger: 1.6 }, /** seconds to take each part, times the size of the beast */ part: { meat: 4, hide: 3.5, rest: 2 }, whole: 0.6 };
/** Books, by volume: hours to read one, how many times as fast its skill then grows, and the level from which it has nothing new to say.
 *  `step` is the shortest sitting in hours, `light` the daylight it takes, `near` how close a friend hears and a lamp helps, `alarm` how
 *  close a beast makes one drop the book. */
export const BOOK = { hours: [1, 2, 3], times: [2, 2.5, 3], upTo: [2, 4, 5], names: ['입문', '중급', '고급'], step: 0.5, light: 0.3, near: 4, alarm: 18, /** this close to the end counts for who sat down a little later, when the book is closed as read */ late: 0.05 };
/** How wet (0 to 1) somebody is before the sinew of a tool goes slack. */
export const SLACK = 0.4;
/** Which things in the pack a tab shows. */
export const RAW = ['meat', 'fish', 'snapper', 'razor', 'mussel', 'octopus', 'sora', 'seonggye', 'haesam', 'jeonbok', 'meongge', 'muneo', 'hide', 'fur', 'gut', 'crab'];
export const LUCK = { most: 0.25, fine: 0.08, perCraft: 0.04, superb: 0.25, quality: [1, 1.15, 1.3], lasts: [1, 1.4, 1.9] };

/** What lies in the world only for a while, or comes back by itself (`finds.ts`): where, what works it and how long that takes, how many times it gives, and the hours until it is gone (`stays`) or gives `again`. */
export interface Find { name: string; region: string; tool: ToolKind; act: string; busy: string; skill: Skill; secs: number; times: number; gives: Yield[]; stays?: number; again?: number; many?: number; /** metres from its middle to where one stands and works */ r: number; icon: string }
export const FINDS: Record<string, Find> = {
  struck: { name: '벼락 맞은 나무', region: 'forest', tool: 'axe', act: '베기', busy: 'chop', skill: 'wood', secs: 9, times: 1, gives: [['boltwood', 3, 5], ['charcoal', 2, 4], ['stick', 1, 3]], stays: 60, r: 0.4, icon: 'storm' },
  vent: { name: '김 나는 바위틈', region: 'ridge', tool: 'pick', act: '캐기', busy: 'mine', skill: 'mine', secs: 7, times: 1, gives: [['sulfur', 3, 5], ['stone', 1, 2]], again: 96, many: 6, r: 0.6, icon: 'vent' },
  whale: { name: '떠밀려 온 고래', region: 'ice', tool: 'knife', act: '수염과 고기 베기', busy: 'skin', skill: 'hunt', secs: 8, times: 4, gives: [['baleen', 1, 3], ['meat', 3, 5], ['fat', 2, 4], ['bone', 1, 2]], stays: 72, r: 2.4, icon: 'whale' },
};
/** Hours of smoke a piece of sulphur gives a fire, and how far off beasts and thieves then keep from it. */
export const FUME = { hours: 2, r: 24 };

/** Things that happen by themselves. `bad` ones wait for day three and are heard before they are seen. */
export interface Happening { say: string; icon: string; /** 0 for what never comes by chance */ weight: number; bad?: boolean; from?: number; night?: boolean }
export const EVENTS: Record<string, Happening> = {
  boat: { say: '바닷가로 구명정이 떠밀려 왔습니다', icon: 'boat', weight: 3 },
  shoal: { say: '해안으로 물고기 떼가 몰려왔습니다. 모래에 올라온 것은 손으로 주울 수 있습니다', icon: 'fish', weight: 2.5 },
  meteor: { say: '하늘에서 빛이 떨어졌습니다', icon: 'star', weight: 1.6, night: true },
  deer: { say: '가까이에 다친 사슴이 있습니다. 핏자국을 따라가십시오', icon: 'bleed', weight: 2 },
  crabs: { say: '게 떼가 뭍으로 올라옵니다', icon: 'crab', weight: 2 },
  fox: { say: '여우가 음식 냄새를 맡고 다가옵니다', icon: 'fox', weight: 2, from: 2 },
  wolves: { say: '늑대 울음이 점점 가까워집니다. 불가로 피하십시오', icon: 'wolf', weight: 2.4, bad: true, night: true, from: 3 },
  bear: { say: '곰이 고기 냄새를 맡고 다가옵니다', icon: 'bear', weight: 1.3, bad: true, from: 5 },
  cat: { say: '가까이에서 길고양이가 이쪽을 보고 있습니다', icon: 'cat', weight: 1.6 },
  whale: { say: '북쪽 유빙 해안에 고래가 떠밀려 왔습니다', icon: 'whale', weight: 1, from: 3 },
  struck: { say: '깊은 숲에서 벼락 맞은 나무가 연기를 피웁니다', icon: 'storm', weight: 0 },
};
export const EVENT = { every: [9, 17] as [number, number], first: 6, near: 55, far: 90, stays: 30, shoal: 6 };
/** A shoal chased to the beach. `r`: metres round it where rods feel it; `wait`: share of the waiting left; `many`: the most small fish on one line; `big`: how much oftener the great ones that hunt it bite; `strands`: heaps of fish on the sand, and the metres they lie apart; `lies`: hours they stay fit to pick up. */
export const SHOAL = { r: 45, wait: 0.4, many: 3, big: 2.5, strands: 5, spread: 12, lies: 10 };

/** The ferryman. Hours between visits, how long the boat stays, and how the price eases with trust. */
export const TRADER = { /** hours after the lamp is lit until he can first come */ first: 24, every: [60, 84] as [number, number], stays: 20, signal: 5, price: 1.35, least: 1.05, perDeal: 0.03, wants: 2, /** times the price of a dish while it is in season */ season: 1.5, slots: 12, reach: 4.5, /** marks of his book for one of `WORTH` */ marks: 10, /** the least a made thing is worth: times what goes in, and for each second of work and each hour of drying or ripening */ care: { goods: 1.2, sec: 0.05, hour: 0.03 }, /** marks of one kind sold on one visit at which the price would be nothing, and the least share he pays */ glut: { over: 2000, least: 0.4 }, /** marks a deal must move before he trusts one more for it */ counts: 100, arrives: [7, 11] as [number, number],
  stock: [['nails', 4, 10, 24], ['iron', 3, 1, 3], ['cloth', 4, 3, 8], ['salt', 4, 3, 8], ['seed_b', 3, 6, 12], ['seed_p', 3, 3, 6], ['potato', 3, 5, 10], ['bread', 3, 2, 5], ['can', 3, 2, 4], ['bandage', 3, 2, 5], ['tea', 2, 1, 2], ['lighter', 1.2, 1, 1], ['striker', 2, 1, 1], ['lantern', 1.2, 1, 1], ['iron_arrow', 2.5, 6, 12], ['iron_knife', 1, 1, 1], ['iron_axe', 0.8, 1, 1], ['iron_spear', 0.8, 1, 1], ['coat', 1, 1, 1], ['boots', 1, 1, 1], ['wool_hat', 1.5, 1, 1], ['clover', 0.5, 1, 1], ['letter', 1.5, 1, 1], ['star', 0.4, 1, 1], ['frame', 1, 1, 1], ['bottle', 2, 2, 4], ['round', 1.6, 2, 5], ['rifle', 0.25, 1, 1], ['pistol', 0.4, 1, 1], ['bullet', 1.8, 5, 12], ['coffee', 3, 2, 5], ['leaves', 3, 2, 5], ['choco', 2, 2, 4], ['noodles', 2, 2, 5], ['antiseptic', 1.5, 1, 2], ['hunting_knife', 0.8, 1, 1], ['machete', 0.6, 1, 1], ['seed_s', 0.7, 1, 3], ['byeo', 2, 6, 12], ['goguma', 2, 3, 6], ['rice', 2, 8, 16], ['knapsack', 0.4, 1, 1], ['bk_gun', 0.5, 1, 1], ['bk_craft', 0.7, 1, 1], ['bk_cook', 0.7, 1, 1], ['bk_farm', 0.7, 1, 1], ['bk_fire2', 0.35, 1, 1], ['bk_forage2', 0.35, 1, 1], ['bk_hunt2', 0.35, 1, 1], ['bk_fish2', 0.35, 1, 1], ['bk_cook2', 0.35, 1, 1], ['bk_craft2', 0.35, 1, 1], ['bk_farm2', 0.35, 1, 1], ['bk_gun2', 0.35, 1, 1]] as [string, number, number, number][],
  asks: ['soju', 'makgeolli', 'chamgi', 'dongbaek', 'sam', 'insam', 'deodeok', 'pearl', 'fur', 'leather', 'jerky', 'fish_d', 'mackerel', 'flounder', 'cod', 'salmon', 'eel', 'obsidian', 'feather', 'herb', 'iron', 'snapper', 'bread', 'pumpkin', 'coconut', 'resin', 'bone'] };
/** What a thing is worth in a trade. */
export const WORTH: Record<string, number> = {
  stick: 0.3, log: 2, slab: 2.4, hanji: 2.2, stone: 0.4, flint: 1, fibre: 0.2, resin: 1.5, clay: 1, shell: 0.5, feather: 0.8, coal: 2, ore: 3, lead_ore: 2, lead: 4, nitre: 2, powder: 2, obsidian: 5, charcoal: 0.8, salt: 2, compost: 1.5,
  pearl: 18, crystal: 16, gear: 12, pulley: 12, valve: 14, crystal_lamp: 52, sunglass: 30, pulley_bow: 48, clover: 40, letter: 14, star: 50, boltwood: 14, sulfur: 6, baleen: 16, white_pelt: 90, tiger_pelt: 130, claw: 90, scale: 90, charm: 120, seed_b: 0.8, seed_p: 2,
  peach: 6, biscuit: 3, choco: 5, noodles: 4, ramen: 9, coffee: 4, coffee_c: 9, leaves: 3, black_tea: 8, antiseptic: 9, pistol: 60, bullet: 4, hunting_knife: 22, matches: 7, machete: 28, knapsack: 45, gloves: 7,
  cloth: 3, sail: 9, nails: 0.6, scrap: 3, rope: 1.5, plank: 1.5, iron: 12, hide: 4, leather: 8, fur: 12, gut: 2, bone: 1, fat: 3,
  razor: 1, razor_c: 1.6, mussel: 0.8, mussel_c: 1.4, octopus: 5, octopus_c: 7, sora: 2, seonggye: 3, haesam: 5, jeonbok: 9, meongge: 3, muneo: 12, muneo_c: 15, sora_c: 3, jeonbok_c: 12, haesam_d: 10, bitchang: 14, tewak: 9, berry: 0.4, mushroom: 0.6, mushroom_c: 1, coconut: 2, seaweed: 0.3, miyeok_d: 0.6, egg: 1.2, egg_c: 2, crab: 1.5, crab_c: 3, fish: 2.5, fish_c: 4, meat: 3, meat_c: 5, jerky: 4, fish_d: 3.5, can: 6, soup: 8, skewer: 6, sancho: 1, fries: 9, saute: 9, hotpot: 9, braise: 9, pan: 28, pot: 52, snapper: 8, snapper_c: 11,
  chili: 0.8, napa: 3, radish: 2, seed_h: 1.5, seed_n: 1.2, seed_r: 1, napa_s: 4, jeot_r: 3.5, jeot: 8, kimchi_r: 4, kimchi: 9, kimchi_o: 12, kkak_r: 3, kkak: 7, yeolmu: 0.8, yeol_r: 2.5, yeol: 6, dong_r: 4, dong: 8, soy: 0.4, meju_r: 4, meju: 7, jang_r: 4, doen: 9, gan: 9, gochu_r: 6, gochu: 13, coil: 4, jar1: 10, jar2: 18, jar3: 34,
  camellia: 0.3, yuzu: 1.2, yuzu_r: 3, yuzu_c: 9, yuzu_tea: 10, cabbage: 3, persimmon: 0.6, gal_r: 4, gal: 6, dorongi: 9, jipsin: 4, seolpi: 24, apple: 1, flax: 0.8, hair: 1, milk: 6, cheese: 14, seed_c: 1, seed_f: 1, seed_a: 4, potato: 1, potato_c: 2, barley: 0.6, bread: 4, pumpkin: 5, porridge: 8, stew: 12, pine_tea: 5, bottle: 3, waterskin: 14, saddle: 34, panniers: 12, jerrycan: 20, water_s: 3, water_d: 3, water: 4,
  dotori: 0.2, dotori_f: 0.8, muk: 5, bamboo: 1.5, juksun: 1, juksun_c: 2, vine: 0.4, chik: 1.5, chik_tea: 6, dongbaek_s: 0.4, dongbaek: 12,
  mosip: 1, samsil: 1.2, mosisil: 2, sambe: 4, mosi: 8, eunhaeng: 0.3, eunhaeng_c: 3, naeng: 0.8, dallae: 0.8, deodeok: 3, deodeok_c: 5, namul: 7, byeo: 0.4, rice: 0.7, bap: 5, tteok: 6, bibim: 12, bapsang: 15, gimbap: 10, gim_r: 0.4, gim: 0.8, jogi_s: 4, gulbi: 9, tofu: 2.5, honey: 14, goguma: 1.2, goguma_c: 3, goguma_d: 2.5, sesame: 0.3, sesame_c: 0.5, chamgi: 14, nuruk_r: 4, nuruk: 7, mak_r: 4, makgeolli: 8, soju: 26, gori: 34, insam: 16, sam: 130, sam_old: 300, seed_s: 5,
  herb: 1.5, moss: 0.8, bandage: 2, dressing: 4, splint: 4, tea: 7, knife: 3, axe: 4, pick: 4, spear: 4, bow: 10, arrow: 1, iron_arrow: 3, rifle: 95, round: 9, bk_fire: 14, bk_forage: 14, bk_hunt: 14, bk_fish: 14, bk_cook: 14, bk_craft: 14, bk_farm: 14, bk_gun: 18, bk_fire2: 30, bk_fire3: 60, bk_forage2: 30, bk_forage3: 60, bk_hunt2: 30, bk_hunt3: 60, bk_fish2: 30, bk_fish3: 60, bk_cook2: 30, bk_cook3: 60, bk_craft2: 30, bk_craft3: 60, bk_farm2: 30, bk_farm3: 60, bk_gun2: 36, bk_gun3: 70, club: 3, shovel: 4, bait: 0.4, rod: 5, drill: 2, striker: 9, lighter: 16, torch: 2.5, lantern: 20,
  iron_knife: 24, iron_axe: 34, iron_pick: 42, iron_spear: 36, glass_spear: 16, star_axe: 130, star_spear: 130, pack: 8, frame: 14, palm_hat: 3, wool_hat: 9, fur_hat: 24, shirt: 2, sweater: 12, hide_vest: 26, wraps: 4, mitts: 18, raincoat: 24, coat: 40, fur_coat: 75, scale_vest: 130, white_cloak: 140, trousers: 2, hide_trousers: 32, boots: 10, fur_boots: 36,
};
/** Friends working side by side finish sooner. */
export const TOGETHER = { near: 4, faster: 0.65, mobHp: 0.35, /** above this much food or water a friend takes no more */ full: 96,
  /** Seconds to raise someone, and how they come round: in the open, or beside a fire or under a roof. While a friend has hold of them their time runs at `slower`. */
  raise: { secs: 5, open: { hp: 24, warm: 25 }, safe: { hp: 42, warm: 55 }, slower: 0.35 },
  /** Metres to the middle of what one drags, or to a friend dragged by the arms, and the distance at which hands lose it. */ rope: 1.45, arms: 1.05, slack: 5,
  /** Share of the pace left with a friend, with a trunk or carcass alone, and with two at it; rest lost per metre alone. Two keep `near` to `span` metres apart, stepping back at `step`; they bear it `lift` metres up. A trunk is `half` metres long either way. */
  load: { friend: 0.5, one: 0.4, two: 0.85, tires: 0.035, /** radians it swings round for each metre walked */ swing: 1.4, near: 2.1, span: 3.2, step: 1.4, lift: 0.72, half: 1.3 },
  /** Metres within which logs on the ground count for building, and hours a trunk lies. */ yard: 7, lies: 96,
  /** Pulling a friend up: metres an arm and a rope reach, the least height worth it, how steep a step must be, seconds. */ pull: { reach: 5, rope: 11, rise: 1.4, steep: 1.1, secs: 2.4 },
  /** A shout: metres at which game bolts and hunters turn, metres and seconds of flight, seconds between shouts. */ shout: { scares: 48, calls: 75, runs: 80, secs: 9, every: 2.5 },
  /** How long flight from one person dulls a beast to another, and what is left of its senses. */ drive: { secs: 12, sees: 0.35 },
  /** Eating at one fire within `secs` of each other makes a meal; what it does for `hours`. */ meal: { near: 4.5, secs: 45, hours: 6, heal: 1.5, tire: 0.7 },
  /** Degrees two close bodies give each other, and how cold it feels before they sit down to it. */ huddle: { near: 1.7, warmth: 6, sits: 11 },
  /** A watch by the fire: metres to the sleepers, how fast the night passes, metres at which a prowler stops that, what sleep gains and what sitting saves. */ watch: { near: 12, rate: 14, alarm: 32, rest: 1.25, tire: 0.4 } };
/** What two people have done together. `from` is how much of it is worth a line, `unit` how it is counted. */
export const BONDS: Record<string, { name: string; icon: string; from: number; unit: string }> = {
  raise: { name: '쓰러진 친구 일으키기', icon: 'help', from: 1, unit: '번' }, drag: { name: '쓰러진 친구 옮기기', icon: 'person', from: 5, unit: 'm' }, care: { name: '상처 치료', icon: 'bandage', from: 1, unit: '번' }, feed: { name: '먹여 주기', icon: 'soup', from: 1, unit: '번' },
  haul: { name: '맞들고 걷기', icon: 'log', from: 10, unit: 'm' }, pull: { name: '손잡아 끌어올리기', icon: 'pull', from: 1, unit: '번' }, work: { name: '힘 합쳐 일하기', icon: 'axe', from: 1, unit: '번' }, drive: { name: '몰이사냥', icon: 'spear', from: 1, unit: '번' },
  kimjang: { name: '함께 담근 김치', icon: 'cabbage', from: 1, unit: '번' }, meal: { name: '불가에서 함께 식사', icon: 'shared', from: 1, unit: '번' }, watch: { name: '불침번', icon: 'watch', from: 1, unit: '시간' }, read: { name: '함께 책 읽기', icon: 'book', from: 0.5, unit: '시간' },
};

/** Things worth having done. The number is how often; each gives a little for good. */
export const DEEDS: Record<string, { name: string; icon: string; n: number }> = {
  fire: { name: '첫 불 지피기', icon: 'fire', n: 1 }, days: { name: '7일 생존', icon: 'moon', n: 7 }, regions: { name: '일곱 지역 밟기', icon: 'map', n: 7 }, dog: { name: '보리와 친구 되기', icon: 'dog', n: 1 },
  fish: { name: '물고기 20마리 낚기', icon: 'fish', n: 20 }, hunt: { name: '짐승 15마리 사냥', icon: 'spear', n: 15 }, lords: { name: '세 우두머리 쓰러뜨리기', icon: 'claw', n: 3 }, dig: { name: '묻힌 상자 3개 파내기', icon: 'shovel', n: 3 },
  crop: { name: '밭에서 5번 수확', icon: 'potato', n: 5 }, deal: { name: '뱃사공과 5번 거래', icon: 'pearl', n: 5 }, house: { name: '내 집 짓기', icon: 'house', n: 1 }, star: { name: '별쇠 도구 들기', icon: 'star', n: 1 },
  sam: { name: '산삼 캐기', icon: 'sam', n: 1 },
  brew: { name: '첫 술 빚기', icon: 'makgeolli', n: 1 },
  notes: { name: '등대 켜는 법 알아내기', icon: 'letter', n: 1 }, lamp: { name: '북쪽 등대 다시 켜기', icon: 'tower', n: 1 }, home: { name: '집으로 가는 배 타기', icon: 'ferry', n: 1 },
};
/** Kilograms and share of breath each finished deed adds. */
export const DEED = { carry: 0.8, breath: 2 };

/** One step of the keeper's story: where it is (a place, and metres to its right and front), what the map says about it, and what is written there. */
export interface Beat extends Leaf { /** the note pinned beside the circle on the map */ map: [string, string?] }
/** Something the keeper or others left: where it is, a sheet to read, or a piece of the lamp picked up there. */
export interface Leaf { id: string; at: string; off: [number, number]; /** where it lies on islands that have this place instead, and metres to its right and front */ moved?: string; there?: [number, number]; /** only on islands that have this place */ only?: string; page?: string[]; part?: string }
/** In the order the map leads; the pieces can be found in any order. */
export const STORY: Beat[] = [
  { id: 'dog', at: '', off: [0, 0], map: ['갈대밭에 누군가 앉아 있습니다.', '먹을 것을 나눠 주면 다가올지도 모릅니다.'] },
  { id: 'fisher', at: 'fisher', off: [-1.7, 0.75], map: ['보리의 목줄에 적힌 곳입니다.', '어부의 집으로 가십시오.'], page: ['보리를 데려와 주신 분께.', '저는 북쪽 등대를 지키던 사람입니다. 다리를 다쳐 오늘 배를 타고 섬을 떠납니다. 그런데 보리가 천둥에 놀라 달아나, 떠날 시간이 되도록 찾지 못했습니다.', '보리를 만나셨다면 먹을 것을 나눠 주세요. 해 질 무렵이면 갈대밭에서 저를 기다릴 겁니다.', '섬을 나가려면 북쪽 등대를 켜야 합니다. 그 불이 켜져야 배가 옵니다. 숲속 사냥꾼의 집에 다음 쪽지를 두었습니다.'] },
  { id: 'hunter', at: 'hunter', off: [-1.7, 0.75], map: ['등대를 켜는 법이 적힌 쪽지가 있습니다.', '숲속 사냥꾼의 집으로 가십시오.'], page: ['등대가 꺼진 건 고장 때문이 아닙니다. 제가 껐습니다.', '지키는 사람 없이 켜 둔 등대는 언젠가 거짓말을 합니다. 그 빛을 믿고 온 배가 바위에 부딪히면 안 되니까요.', '그래서 렌즈를 빼 폐광에 숨겨 두었습니다. 다만 그곳에는 곰이 드나듭니다. 창과 불을 챙기고, 혼자라면 무리하지 마세요.', '불을 다시 켜려면 렌즈, 심지, 기름이 있어야 합니다.'] },
  { id: 'mine', at: 'mine', off: [1.5, 1.9], map: ['렌즈는 폐광에 있습니다.', '곰을 조심하십시오.'], part: 'lens' },
  { id: 'hut', at: 'hut', off: [-1.7, 0.75], map: ['심지는 눈마루 산장에 있습니다.', '따뜻한 옷이 필요합니다.'], part: 'wick', page: ['겨울이면 보리와 여기서 눈이 그치기를 기다렸습니다. 보리는 늘 문 쪽에 누웠습니다. 바람을 막아 주려고 그랬던 것 같습니다.', '새 심지를 말려서 여기 두었습니다. 가져가세요.', '기름은 고래 무덤에 있습니다. 마지막 배가 싣고 오던 통이 그쪽 바닷가로 떠밀려 갔습니다.'] },
  { id: 'bones', at: 'bones', off: [1.5, 4.6], map: ['기름통은 고래 무덤에 있습니다.', '북쪽 바닷가는 몹시 춥습니다.'], part: 'oil' },
  { id: 'north', at: 'north', off: [0, 3.2], map: ['북쪽 등대를 켜야 합니다.', '렌즈, 심지, 기름이 필요합니다.'], page: ['일지의 마지막 장.', '이 등대는 27년 동안 하루도 거르지 않고 켜졌습니다. 누가 보았는지는 모릅니다. 누군가는 보았기를 바랍니다.', '이 글을 읽는 분이 불을 켰다면, 이번에는 제가 바다 건너에서 그 빛을 보고 있을 겁니다.', '바로 배를 보내겠습니다. 보리에게 조금만 더 기다리라고 전해 주세요.'] },
  { id: 'ship', at: '', off: [0, 0], map: ['배가 왔습니다.', '등대 아래 바닷가의 작은 배에 오르십시오.'], page: ['등대지기가 배 위에서 손을 흔듭니다. 보리가 먼저 알아보고 꼬리를 칩니다.', '함께 집으로 돌아갈 수도, 섬에 남아 등대를 지킬 수도 있습니다. 남아도 배는 10일마다 다시 옵니다.'] },
];
/** What nobody has to read: the resort that never opened, and why palms and crocodiles live here. No map points to it. */
export const STRAYS: Leaf[] = [
  /* the handbill that tells of the isle where the resort stands by itself */ { id: 'flyer', at: 'light', off: [5, 6], only: 'spring', page: ['남쪽 나라 야자 섬 리조트', '야자수 300그루, 온천 수영장, 악어 공원. 내년 여름 대개장!!', '오시는 길: 본섬에서 동쪽으로 뱃길 30분', '(뒷면에 연필로 쓴 글)', '박 씨, 밀린 월급은 아무래도 못 받을 것 같습니다. 기계 부품은 상자에 넣어 그대로 두고 왔으니, 섬에 들르시거든 그거라도 챙겨 가십시오.', '그리고 악어 우리는 열어 놓고 왔습니다. 차마 굶길 수가 없더군요. 그러니 물가에서는 꼭 조심하십시오.'] },
  { id: 'sign', at: 'light', off: [5, 6], moved: 'spring', there: [7, 21], page: ['남쪽 나라 야자 곶 리조트', '야자수 300그루, 온천 수영장, 악어 공원', '내년 여름 대개장!!'] },
  { id: 'palms', at: 'light', off: [0, 3.6], moved: 'spring', there: [-19.5, 3], page: ['저 야자나무들은 배로 실어 와 심은 것입니다. 한 그루씩 뿌리를 싸매고 꼬박 2년 동안 날랐지요.', '다들 겨울을 못 넘길 거라고 했습니다. 실제로 첫해에 절반쯤 죽고 말았지요. 그런데 남은 것들은 의외로 잘 버티더군요.', '그러다 공사하던 사람들이 어느 날 점심을 먹다 말고 섬을 떠났습니다. 들리는 말로는 월급이 끊겼다고 하더군요. 그날 저녁까지도 솥에 국이 그대로 남아 있었습니다.', '요즘도 가끔 여기 와서 앉아 있다 갑니다. 결국 리조트는 문을 못 열었지만, 그늘 하나는 참 좋으니까요.'] },
  { id: 'crocs', at: 'stilt', off: [-1.7, 0.75], moved: 'spring', there: [-4, 22], page: ['물가에는 가까이 가지 마세요. 악어가 풀숲에 숨어 있으면 어지간해서는 안 보이거든요.', '원래 악어 공원에 있던 녀석들입니다. 떠나는 사람들이 차마 죽이지 못하고 우리를 열어 두고 갔지요. 아마 따뜻한 물을 찾아 여기까지 흘러든 모양입니다.', '처음 봤을 때는 고작 팔뚝만 했습니다. 그런데 이제 제일 큰 녀석은 제 키를 훌쩍 넘더군요.', '그렇다고 미워하지는 않습니다. 데려다 놓고 떠난 건 결국 사람이니까요. 다만 보리는 절대 이쪽으로 못 오게 합니다.'] },
];
/** The resort that never opened (`resort.ts`), in its own metres: x to its right, z out of its front. */
export const RESORT = {
  /** how high the terrace stands, how high the deepest floor of the pool lies, half the terrace, the level ground round it as x, z to x, z, and how far beyond it the old slope is whole again */
  high: 1.4, floor: 0.12, deck: { w: 13, d: 9 }, flat: [-15.5, -11.5, 27, 12] as const, rim: 11,
  /** risers of a stair, how deep each step is, and from where to where the two stairs lie: deep enough that one stride meets one riser */ steps: 4, tread: 0.56, front: [5.2, 9.4] as const, side: [1.2, 4.6] as const,
  /** circles that melt into the shape of the pool, its middle, from where to where its floor sinks, how far one steps out at the shallow end, where the rain gathers, and how far around that it is drawn */
  pool: { of: [[-5, 2.6, 3.5], [1.5, 1.9, 3.3], [-1.8, 3.9, 2.2]] as const, melt: 2.2, mid: [-1.8, 2.5] as const, shallow: -8, deep: -2.5, out: 0.35, puddle: [0.6, 2.4] as [number, number], along: 3.4 },
  rooms: { x: -12.6, z: -8.6, wide: 5, deep: 4.3, n: 3, high: 2.9, thick: 0.13, door: 1.1, stub: 0.6 }, shed: [5.2, -8.4, 9.9, -4.5] as const,
  pen: { x: 20.6, z: -0.5, r: 5.3, n: 18, gate: -1.1, gap: 0.16, wall: 1.05, mesh: 2.1 },
  pot: [8.3, -6.5] as const, sink: [6.4, -7.8] as const, bags: [11.5, -6.3] as const,
  planters: [[-11.3, 7], [11.4, 7.2], [3.9, -5.6]] as const, shades: [[7.3, 2.9], [11, -1], [-11, 2.2]] as const, chairs: [[9.1, 1.6, 2.2], [9.2, -2.2, 1.2], [-10.7, 4.5, 1.7], [-3.5, 7.9, 1.5]] as const,
  /** what was left behind: where, and in what */ holds: [[-11.9, -7.9, 'crate'], [-3.3, -7.9, 'toolbox'], [1.7, -7.8, 'crate'], [10.9, -4.6, 'crate']] as const,
  /** what the builders left in each of these where it has an isle of its own: enough for one of each thing that needs it, so that the mine is still worth the way */ parts: [[['iron', 2]], [['gear', 2], ['pulley', 1]], [['valve', 1], ['scrap', 3]], [['pulley', 1], ['valve', 1]]] as [string, number][][],
  /** the broken paving from the bath to the front steps: metres between stones along it and across, and the share that is gone at its start and its end */ path: { every: 1.22, half: 0.6, gone: [0.2, 0.5] as const },
  /** metres in front of its level ground, and around it, where no tree hides it */ view: [17, 5] as const,
  /** degrees kept by each room and by the roof of the kitchen: 0 where the roof has fallen in */ warm: { rooms: [7, 4, 0], shed: 2 },
  /** bottles of rain the pool holds, and how many an hour of hard rain brings */ rain: { holds: 24, fills: 4 },
  /** how far from the south lighthouse it may stand, how uneven the ground may be, how low, and what a metre away from it and a strange region weigh */ site: { from: 45, to: 150, rough: 12, dry: 2.2, near: 0.012, strange: 3 },
  /** the same on the isle that is its own, from the middle of that isle; and metres it keeps from the hot spring and from a planted palm */
  isle: { from: 0, to: 130, rough: 14, dry: 2.2, near: 0.004, strange: 3, spring: 62, palms: 3 },
  /** there the rows of palms lead from the bath to its front steps: metres from the last palms to its middle, how far to either side the way may bend (radians), what a radian weighs in metres of uneven ground, and how uneven that ground may be */ avenue: { from: 24, to: 42, bend: 0.36, turn: 4, rough: 8 },
};
/** Times of the story: seconds to read and to light the lamp; hours until a ship can come, the hour it comes in, how long until it returns; metres at which the mine's bear notices, and hours until another. */
export const TALE = { read: 1.6, light: 6, sail: 6, dawn: 6.3, again: 240, bear: 90, guards: 30, /** metres from which the boat is pointed out */ shown: 160 };
/** The pieces of the lamp by name. */
export const PARTS: Record<string, string> = { lens: '렌즈', wick: '심지', oil: '기름' };
/** Making a person on the beach: the hour, the side looked from, metres to the eye for the whole body and the head, the height of the middle, how far left of the choices one stands (share of half the picture). */
export const POSE = { hour: 9.2, turn: 0.35, pitch: 3, whole: 5.4, head: 1.5, middle: 0.98, aside: 0.36 };
/** The scripted scenes. Seconds from the start: when the ship breaks, when she is gone and the morning begins, the lightning as [second, how far], and seconds after waking until one stands up. Hours for the light of each. Metres: wave height, how deep a hull lies, how far out a ship anchors. */
export const FILM = { line: '항해 9일째 밤, 배가 부서졌습니다', storm: 21.4, breaks: 7.2, sinks: 13, bolts: [[2.3, 0.35], [5.1, 0.5], [7.1, 0], [10.2, 0.3]] as [number, number][], up: 9, dawn: 6.6, home: 6.9, swell: 1.7, draught: 1.5, sails: 72, anchor: 46 };
/** One of these is read while the game gets ready. Each holds for the rules above. */
export const TIPS = ['끓이지 않은 물은 배탈을 일으킵니다', '몸이 젖으면 추위를 더 탑니다', '마른 갈대는 좋은 불쏘시개입니다', '비와 바람 속에서는 불이 잘 붙지 않습니다', '날고기 냄새는 먼 맹수를 부릅니다', '바람을 안고 다가가면 짐승이 잘 알아채지 못합니다', '솜씨는 해 볼수록, 책을 읽을수록 늘어납니다', '함께 들면 통나무도 빨리 나릅니다', '김치는 더울수록 빨리 익고, 땅에 묻으면 오래갑니다', '장독 뚜껑은 볕이 좋을 때 열고, 비가 오면 덮으십시오', '썰물에 드러난 갯벌 구멍에 소금을 뿌리면 맛조개가 올라옵니다'];

/** A fish: the water it lives in, the regions (none: all), the hours it bites, how often, its length in centimetres, its look on the table. A `big` one is cut into fish with a knife; the rest count as `fish` by themselves. */
export interface Swimmer { name: string; water: 'sea' | 'fresh' | /** dug out of the bare flat */ 'mud' | /** taken off the rocks under the sea (`DIVE`) */ 'reef'; at?: string[]; when?: 'day' | 'night' | 'dusk'; /** the one season it comes in */ in?: 'spring' | 'summer' | 'autumn' | 'winter'; often: number; cm: [number, number]; kg: number; food: number; worth: number; big?: boolean }
export const FISH: Record<string, Swimmer> = {
  goby: { name: '망둑어', water: 'sea', often: 20, cm: [10, 24], kg: 0.2, food: 9, worth: 1.5 },
  mackerel: { name: '고등어', water: 'sea', at: ['coast', 'palm', 'ridge'], when: 'day', often: 26, cm: [22, 46], kg: 0.6, food: 13, worth: 3 },
  rockfish: { name: '우럭', water: 'sea', at: ['coast', 'ridge', 'marsh'], when: 'night', often: 24, cm: [18, 48], kg: 0.8, food: 13, worth: 3.5 },
  flounder: { name: '넙치', water: 'sea', at: ['coast', 'marsh'], often: 13, cm: [28, 78], kg: 1.2, food: 15, worth: 4.5 },
  mullet: { name: '숭어', water: 'sea', at: ['marsh', 'coast', 'palm'], when: 'day', often: 16, cm: [32, 80], kg: 1.1, food: 13, worth: 3 },
  parrotfish: { name: '파랑비늘돔', water: 'sea', at: ['palm'], often: 24, cm: [26, 62], kg: 1, food: 12, worth: 5 },
  barracuda: { name: '꼬치고기', water: 'sea', at: ['palm'], when: 'dusk', often: 26, cm: [45, 115], kg: 1.3, food: 14, worth: 4.5 },
  jogi: { name: '참조기', water: 'sea', at: ['coast', 'marsh', 'palm'], in: 'spring', often: 34, cm: [18, 36], kg: 0.3, food: 13, worth: 4 },
  herring: { name: '청어', water: 'sea', at: ['ice'], often: 30, cm: [20, 38], kg: 0.4, food: 14, worth: 2.5 },
  cod: { name: '대구', water: 'sea', at: ['ice', 'coast'], when: 'night', often: 13, cm: [48, 115], kg: 3.2, food: 24, worth: 9, big: true },
  yellowtail: { name: '방어', water: 'sea', at: ['coast', 'ridge', 'ice'], when: 'day', often: 8, cm: [55, 125], kg: 3.6, food: 28, worth: 11, big: true },
  snapper: { name: '참돔', water: 'sea', at: ['coast', 'palm', 'ridge'], often: 9, cm: [35, 95], kg: 2.2, food: 26, worth: 8, big: true },
  razor: { name: '맛조개', water: 'mud', often: 0, cm: [7, 15], kg: 0.08, food: 4, worth: 1 },
  octopus: { name: '낙지', water: 'mud', often: 0, cm: [28, 72], kg: 0.5, food: 9, worth: 5 },
  mussel: { name: '홍합', water: 'reef', often: 0, cm: [4, 14], kg: 0.06, food: 3, worth: 0.8 },
  sora: { name: '소라', water: 'reef', often: 0, cm: [5, 13], kg: 0.15, food: 6, worth: 2 },
  seonggye: { name: '성게', water: 'reef', often: 0, cm: [4, 9], kg: 0.1, food: 5, worth: 3 },
  haesam: { name: '해삼', water: 'reef', often: 0, cm: [12, 34], kg: 0.3, food: 7, worth: 5 },
  jeonbok: { name: '전복', water: 'reef', often: 0, cm: [8, 21], kg: 0.3, food: 10, worth: 9 },
  meongge: { name: '멍게', water: 'reef', often: 0, cm: [8, 18], kg: 0.25, food: 7, worth: 3 },
  muneo: { name: '문어', water: 'reef', often: 0, cm: [45, 120], kg: 2, food: 14, worth: 12 },
  crucian: { name: '붕어', water: 'fresh', often: 24, cm: [12, 36], kg: 0.4, food: 9, worth: 2 },
  carp: { name: '잉어', water: 'fresh', at: ['forest', 'marsh', 'coast'], when: 'day', often: 13, cm: [38, 98], kg: 2.4, food: 18, worth: 6, big: true },
  catfish: { name: '메기', water: 'fresh', when: 'night', often: 22, cm: [30, 95], kg: 1.2, food: 14, worth: 3.5 },
  trout: { name: '산천어', water: 'fresh', at: ['forest', 'ridge', 'summit', 'ice'], often: 24, cm: [15, 36], kg: 0.3, food: 13, worth: 4 },
  salmon: { name: '연어', water: 'fresh', at: ['forest', 'summit', 'ice'], when: 'dusk', often: 16, cm: [50, 105], kg: 3.4, food: 28, worth: 11, big: true },
  eel: { name: '뱀장어', water: 'fresh', at: ['marsh', 'forest', 'coast'], when: 'night', often: 12, cm: [38, 92], kg: 0.6, food: 18, worth: 6 },
};
for (const [k, f] of Object.entries(FISH)) if (!ITEMS[k]) { ITEMS[k] = { name: f.name, kg: f.kg, stack: 10, keeps: 24, eat: { food: f.food, sick: 0.35 }, ...(f.big ? {} : { as: 'fish' }) }; RAW.push(k); DOG.likes[k] = 14; WORTH[k] = f.worth; }
/** What lives in the bottom that falls dry. `falls`: each level the sea sinks past, with the heights where holes open then and how many patches near each shore people are on; `near`: how far from people a patch may lie, `steep`: the steepest ground that is still a flat.
 *  A patch is one octopus (`octo`: how often) or `beds` razor clams within `r` metres. Salt drives up those within `salt.r`: they come after `rises` seconds and stay for `stays`. Digging: seconds and the chance of getting it, with a shovel and with bare hands.
 *  `crabs`: how many run about by each patch, and how much oftener than elsewhere they come later. */
export const FLATS = { falls: [[-0.3, -0.72, -0.12, 14], [-1.3, -2.1, -0.8, 18]] as [number, number, number, number][], near: 260, steep: 0.34, /** how far above or below its band a hole may lie, metres */ off: 0.1, /** metres between patches, and how near people no crab comes out */ apart: 5, shy: 34, octo: 0.3, beds: [4, 6] as [number, number], r: 1.1, salt: { r: 2, secs: 1.2, rises: [0.3, 1.6] as [number, number], stays: [2.6, 5] as [number, number] }, grab: 0.35,
  dig: { clam: { tool: [3, 0.75], hand: [7, 0.45] }, octo: { tool: [6, 0.8], hand: [13, 0.35] } } as Record<string, Record<'tool' | 'hand', [number, number]>>, crabs: 1, often: 4 };
/** Metres from which a creature goes into the book of the island by being seen. */
export const SIGHTED = 20;
/** Diving (`dive.ts`). `grounds`: how many reefs lie off a shore and how many creatures cling to each, off the main island, the isle of the seals and any other isle; `more` makes a kind that many times as common there. `bare`: isles and regions whose shores have none, for mud and ice hold no rocks.
 *  `deep`: metres of water over a reef at half tide; `steep` the steepest bottom it lies on, `apart` metres between two, `wide` how far from its middle things cling. */
export const DIVE = { grounds: { main: { many: 34, holds: [2, 4] }, isle: { many: 5, holds: [2, 5] }, seals: { many: 14, holds: [4, 6], deep: [2, 3.4], more: { haesam: 3, jeonbok: 6 } } } as Record<string, { many: number; holds: [number, number]; /** in place of `deep` below */ deep?: [number, number]; more?: Record<string, number> }>, bare: ['village', 'marsh', 'ice'],
  deep: [1.3, 3.4] as [number, number], steep: 1.4, apart: 9, wide: 1.1, /** metres from which an abalone is seen to glint */ glints: 34, /** metres from its middle within which one goes under, and the deepest water one still stands in: there nothing takes breath */ reach: 2.4, stands: 1.25,
  /** each kind: between which depths, how common, seconds to take it with bare hands and with the iron, hours until another sits there, practice it gives, chance of a prick for bare hands, how many come off together, the seasons it is there in, hours its hole stays empty when it slips away from whoever lets go too soon */
  of: { mussel: { deep: [1.2, 1.9], often: 9, secs: 1.6, regrow: 72, learns: 1, bunch: [2, 4] }, sora: { deep: [1.2, 2.5], often: 10, secs: 1.5, regrow: 72, learns: 1 }, seonggye: { deep: [1.2, 3], often: 7, secs: 2, regrow: 72, learns: 1, pricks: 0.25 }, haesam: { deep: [1.9, 4], often: 4, secs: 2, regrow: 120, learns: 2 }, jeonbok: { deep: [1.9, 4], often: 2, secs: 6, pried: 2.5, regrow: 240, learns: 4 }, meongge: { deep: [1.9, 4], often: 4, secs: 2.5, regrow: 168, learns: 2, in: ['winter', 'spring'] }, muneo: { deep: [1.9, 4], often: 0, secs: 5, regrow: 240, learns: 6, flees: 72 } } as Record<string, { deep: [number, number]; often: number; secs: number; pried?: number; regrow: number; learns: number; pricks?: number; bunch?: [number, number]; in?: string[]; flees?: number }>,
  /** breath a second under water, the least to go under with, metres a second down and up, life lost by staying too long, how hard a prick is */ breath: 8, least: 30, sinks: 1.7, rises: 1.7, hurts: 6, prick: 2,
  /** share of the deep reefs with an octopus in a hole of the rock, and how far from the middle that is */ den: { often: 0.13, at: 1.05 }, /** share of the abalones with anemones beside them, and how hard these sting a bare hand */ nettle: { often: 0.25, stings: 3 },
  /** share of the breath that comes back while swimming with nothing to hold on to */ afloat: 0.35, /** the float: slots of its net, metres to hold on to it and to drop a catch into it, seconds to take it up */ float: { slots: 8, hold: 2.2, net: 12, secs: 1.5 },
  /** the least daylight and the strongest wind in which the bottom can be seen */ light: 0.35, wind: 0.7 };
