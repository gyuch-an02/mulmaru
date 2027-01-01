// Who one is before the island: the work done till then, traits that help and hinder, and feats kept from islands before.
// Rules in design/gdd/people.md.
import { DIFFICULTY, SKILLS, type Skill } from './data.ts';

/** What a person can be better or worse at. Shares multiply; `carry` (kg) and `luck` add up. */
export type Trait = 'cold' | 'food' | 'water' | 'tire' | 'heal' | 'hurt' | 'notice' | 'learn' | 'sway' | 'sick' | 'speed' | 'breath' | 'wear' | 'spark' | 'carry' | 'luck';
type Effects = Partial<Record<Trait, number>>;
/** `pts` are points: what helps costs them, what hinders gives them. Two traits of one `pair` shut each other out. */
export interface Quality { name: string; tell: string; icon: string; pts: number; pair: string; fx: Effects }
export const TRAITS: Record<string, Quality> = {
  tough: { name: '튼튼한 몸', tell: '받는 피해 감소, 짐 한도 4kg 증가', icon: 'hp', pts: -4, pair: 'body', fx: { hurt: 0.8, carry: 4 } },
  quick: { name: '빠른 배움', tell: '솜씨 배우는 속도 30% 증가', icon: 'bk_craft', pts: -4, pair: 'learn', fx: { learn: 1.3 } },
  warmth: { name: '추위에 강함', tell: '체온 하락 20% 감소', icon: 'warm', pts: -3, pair: 'cold', fx: { cold: 0.8 } },
  lean: { name: '소식가', tell: '배고픔 25% 감소', icon: 'food', pts: -3, pair: 'food', fx: { food: 0.75 } },
  swift: { name: '빠른 발', tell: '이동 속도 6% 증가', icon: 'boots', pts: -3, pair: 'speed', fx: { speed: 1.06 } },
  lucky: { name: '행운', tell: '좋은 물건 발견 확률 증가', icon: 'clover', pts: -2, pair: 'luck', fx: { luck: 0.04 } },
  hush: { name: '조용한 발', tell: '짐승의 감지 거리 20% 감소', icon: 'feather', pts: -2, pair: 'noise', fx: { notice: 0.8 } },
  steady: { name: '침착한 손', tell: '조준 오차 30% 감소', icon: 'bow', pts: -2, pair: 'aim', fx: { sway: 0.7 } },
  wakeful: { name: '적은 잠', tell: '기운 소모 25% 감소', icon: 'rest', pts: -2, pair: 'sleep', fx: { tire: 0.75 } },
  frail: { name: '약한 몸', tell: '받는 피해 25% 증가', icon: 'hp', pts: 4, pair: 'body', fx: { hurt: 1.25 } },
  slow: { name: '더딘 배움', tell: '솜씨 배우는 속도 25% 감소', icon: 'bk_craft', pts: 4, pair: 'learn', fx: { learn: 0.75 } },
  chilly: { name: '추위에 약함', tell: '체온 하락 25% 증가', icon: 'warm', pts: 3, pair: 'cold', fx: { cold: 1.25 } },
  hungry: { name: '대식가', tell: '배고픔 30% 증가', icon: 'food', pts: 3, pair: 'food', fx: { food: 1.3 } },
  scars: { name: '더딘 회복', tell: '생명력 회복 40% 감소', icon: 'bandage', pts: 3, pair: 'heal', fx: { heal: 0.6 } },
  thirsty: { name: '잦은 갈증', tell: '갈증 30% 증가', icon: 'thirst', pts: 2, pair: 'water', fx: { water: 1.3 } },
  loud: { name: '덜렁이', tell: '짐승의 감지 거리 30% 증가', icon: 'dog', pts: 2, pair: 'noise', fx: { notice: 1.3 } },
  sleepy: { name: '많은 잠', tell: '기운 소모 30% 증가', icon: 'rest', pts: 2, pair: 'sleep', fx: { tire: 1.3 } },
  queasy: { name: '예민한 속', tell: '배탈 확률 60% 증가', icon: 'poison', pts: 2, pair: 'gut', fx: { sick: 1.6 } },
};
/** The work done before; it leaves practice in the hands. */
export interface Work { name: string; tell: string; icon: string; pts: number; skill: Partial<Record<Skill, number>>; fx: Effects }
export const WORKS: Record<string, Work> = {
  none: { name: '평범한 사람', tell: '재주 없음, 특성 점수 4점', icon: 'person', pts: 4, skill: {}, fx: {} },
  sailor: { name: '뱃사람', tell: '낚시 2단계, 손재주 1단계로 시작', icon: 'rod', pts: 1, skill: { fish: 45, craft: 15 }, fx: {} },
  logger: { name: '나무꾼', tell: '벌목 2단계로 시작, 짐 한도 3kg 증가', icon: 'axe', pts: 1, skill: { wood: 45 }, fx: { carry: 3 } },
  hunter: { name: '사냥꾼', tell: '사냥 2단계, 사격 2단계로 시작', icon: 'rifle', pts: 0, skill: { hunt: 45, gun: 45 }, fx: {} },
  cook: { name: '요리사', tell: '요리 2단계, 불 피우기 1단계로 시작', icon: 'soup', pts: 1, skill: { cook: 45, fire: 15 }, fx: {} },
  nurse: { name: '간호사', tell: '채집 1단계로 시작, 회복 15% 증가', icon: 'bandage', pts: 1, skill: { forage: 15 }, fx: { heal: 1.15 } },
  joiner: { name: '목수', tell: '손재주 3단계로 시작', icon: 'bench', pts: 0, skill: { craft: 100 }, fx: {} },
};
/** Feats are earned by all one has done on every island, and a few can be taken along to the next. `by` names what is counted. */
export interface Feat { name: string; tell: string; icon: string; by: string; n: number; count: string; fx: Effects }
export const FEATS: Record<string, Feat> = {
  fire: { name: '인간 라이터', tell: '점화 확률 15% 증가', icon: 'fire', by: 'fire', n: 40, count: '불을 {n}번 피우기', fx: { spark: 1.15 } },
  cold: { name: '북극곰', tell: '체온 하락 12% 감소', icon: 'coat', by: 'cold', n: 48, count: '영하에서 {n}시간 지내기', fx: { cold: 0.88 } },
  days: { name: '인간승리', tell: '배고픔 10% 감소', icon: 'moon', by: 'hours', n: 480, count: '섬에서 {n}시간 살아남기', fx: { food: 0.9 } },
  walk: { name: '뚜벅이', tell: '기운 소모 10% 감소', icon: 'boots', by: 'km', n: 60, count: '{n}km 걷기', fx: { tire: 0.9 } },
  hunt: { name: '포식자', tell: '짐승의 감지 거리 12% 감소', icon: 'spear', by: 'kill', n: 40, count: '짐승 {n}마리 잡기', fx: { notice: 0.88 } },
  shot: { name: '명사수', tell: '조준 오차 20% 감소', icon: 'arrow', by: 'shot', n: 30, count: '화살이나 총으로 {n}번 맞히기', fx: { sway: 0.8 } },
  fish: { name: '강태공', tell: '숨 15% 증가', icon: 'fish', by: 'fish', n: 50, count: '물고기 {n}마리 낚기', fx: { breath: 1.15 } },
  cook: { name: '수쉐프', tell: '생명력 회복 20% 증가', icon: 'soup', by: 'cook', n: 50, count: '음식을 {n}번 만들기', fx: { heal: 1.2 } },
  craft: { name: '금손', tell: '도구 마모 15% 감소', icon: 'bench', by: 'craft', n: 80, count: '물건을 {n}번 만들기', fx: { wear: 0.85 } },
  sam: { name: '심마니', tell: '행운 4% 증가', icon: 'sam', by: 'sam', n: 3, count: '산삼을 {n}뿌리 캐기', fx: { luck: 0.04 } },
  read: { name: '독서광', tell: '솜씨 배우는 속도 15% 증가', icon: 'bk_fire', by: 'read', n: 6, count: '책을 {n}권 읽기', fx: { learn: 1.15 } },
};
/** Who a player chose to be. */
export interface Made { work: string; traits: string[]; feats: string[] }
export const PLAIN: Made = { work: 'none', traits: [], feats: [] };
/** Points left over; below zero the choice does not stand. */
export const left = (m: Made) => (WORKS[m.work]?.pts ?? 0) + m.traits.reduce((s, k) => s + (TRAITS[k]?.pts ?? 0), 0);
/** Makes a choice from the outside safe: only what exists, once each, no opposites, no more feats than the difficulty allows, and paid for. */
export function chosen(raw: unknown, diff: string): Made {
  const q = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, list = (v: unknown, of: object) => (Array.isArray(v) ? [...new Set(v.slice(0, 40).map(String))].filter((k) => Object.hasOwn(of, k)) : []), pairs = new Set<string>();
  const m: Made = { work: typeof q.work === 'string' && Object.hasOwn(WORKS, q.work) ? q.work : 'none', traits: list(q.traits, TRAITS).filter((k) => { const p = TRAITS[k]!.pair; if (pairs.has(p)) return false; pairs.add(p); return true; }), feats: list(q.feats, FEATS).slice(0, DIFFICULTY[diff]?.feats ?? 0) };
  return left(m) < 0 ? { ...m, traits: [] } : m;
}
type Being = { made?: Made };
const parts = (p: Being): Effects[] => (p.made ? [WORKS[p.made.work]?.fx ?? {}, ...p.made.traits.map((k) => TRAITS[k]?.fx ?? {}), ...p.made.feats.map((k) => FEATS[k]?.fx ?? {})] : []);
/** The share by which a person differs at something: 1 is anybody. */
export const share = (p: Being, k: Exclude<Trait, 'carry' | 'luck'>) => parts(p).reduce((v, f) => v * (f[k] ?? 1), 1);
/** What a person has on top at something counted in amounts. */
export const extra = (p: Being, k: 'carry' | 'luck') => parts(p).reduce((v, f) => v + (f[k] ?? 0), 0);
/** The practice someone starts out with. */
export const practiceOf = (m: Made) => ({ ...(WORKS[m.work]?.skill ?? {}) }) as Partial<Record<keyof typeof SKILLS, number>>;
/** True once a feat has been earned. */
export const earned = (k: string, total: Record<string, number>) => (total[FEATS[k]!.by] ?? 0) >= FEATS[k]!.n;
/** Adds what was done since the last look to the lifetime totals. `last` holds the counts already added, by island and person. */
export function addUp(book: { total: Record<string, number>; last: Record<string, Record<string, number>> }, isle: string, now: Record<string, number>): string[] {
  const was = book.last[isle] ?? {}, most = { ...was }, had = Object.keys(FEATS).filter((k) => earned(k, book.total)); for (const [k, v] of Object.entries(now)) if (v > (was[k] ?? 0)) { book.total[k] = (book.total[k] ?? 0) + v - (was[k] ?? 0); most[k] = v; }
  delete book.last[isle]; book.last[isle] = most; for (const k of Object.keys(book.last).slice(0, -12)) delete book.last[k]; return Object.keys(FEATS).filter((k) => earned(k, book.total) && !had.includes(k));
}
