// Buildings whose materials one picks. A shelter goes on growing where it stands: its roof, walls, floor, door and hearth are
// changed one at a time, and a lean-to with walls becomes a house. Rules in design/gdd/items-and-crafting.md.
import { BUILDS, FARM, FIGHT, ONDOL, SNOW, WATER, WAY } from './data.ts';
import { clamp, lerp } from './rng.ts';
import type { Obj } from './sim.ts';

/** What a material does in a building. */
export interface Stuff {
  /** How many go in. */ n: number; /** what goes in besides */ also?: Record<string, number>; /** its character in a word or two */ tell: string;
  // Added: degrees, share of the wind let in, share of the rain let in, degrees while the hearth burns, bottles held, slots, one more at a time, metres.
  /** hours a heated floor stays warm */ stays?: number;
  warm?: number; draught?: number; leak?: number; heat?: number; holds?: number; slots?: number; more?: number; range?: number;
  // Multiplied: sleep, how long a fire inside lasts, rain caught, hours of waiting, blow, uses, seconds of building.
  rest?: number; fuel?: number; fills?: number; hours?: number; hurt?: number; uses?: number; secs?: number; /** how fast a canoe goes */ pace?: number;
  /** nothing small slips in, and no beast opens it */ shut?: boolean;
}
export interface Place { name: string; /** stands beside the building as a thing of its own, and does not change how it looks */ apart?: boolean; /** may be left out */ free?: boolean; of: Record<string, Stuff>; /** where its square lies beside the picture, and the point of the picture it belongs to, in shares */ spot: [number, number, number, number]; /** the same on the building as it stands: right, up, forward, in metres */ at?: [number, number, number] }
export interface Site { seats: Place[]; /** what it is made of when nobody picks, and what old saves hold */ plain: string[]; /** goes in every time */ with?: Record<string, number>; law: string; /** what it is before any material counts */ base?: Omit<Stuff, 'n' | 'tell'>; call?(p: readonly string[]): string }

const N = [0.5, 0.06, 0.5, 0.3], W = [0.08, 0.46, 0.3, 0.56], E = [0.92, 0.36, 0.7, 0.4], SW = [0.2, 0.86, 0.42, 0.7], SE = [0.8, 0.86, 0.58, 0.66], NW = [0.14, 0.14, 0.38, 0.42], NE = [0.88, 0.1, 0.72, 0.22] as const;
const spot = (q: readonly number[]) => [...q] as Place['spot'];
const WALLS: Record<string, string> = { log: '귀틀집', plank: '판잣집', stone: '돌집', clay: '흙집' };

export const SITES: Record<string, Site> = {
  leanto: { law: '지붕부터 얹고, 옆과 바닥은 나중에 채워도 됨', plain: ['fibre', '0', '0'], with: { stick: 12, rope: 2 }, base: { warm: 2, draught: 0.45 },
    seats: [
      { name: '지붕', spot: spot(N), at: [0, 1.6, 0.2], of: { fibre: { n: 14, tell: '흔하고 포근함, 비가 조금 샘', warm: 4, leak: 0.1 }, sail: { n: 3, tell: '비가 안 샘, 얇음', warm: 2 }, leather: { n: 6, tell: '비가 안 샘, 따뜻함', warm: 5, draught: -0.05 }, plank: { n: 8, tell: '바람에 안 날아감', warm: 3, leak: 0.04, draught: -0.1 } } },
      { name: '옆막이', free: true, spot: spot(W), at: [-1.5, 0.7, 0], of: { plank: { n: 6, tell: '금방 세움', warm: 1, draught: -0.25 }, log: { n: 5, tell: '두꺼움', warm: 2, draught: -0.25 }, stone: { n: 12, tell: '바람이 못 뚫음, 차가움', warm: 0.5, draught: -0.35, fuel: 1.15 }, clay: { n: 8, tell: '틈이 없고 포근함', warm: 2.5, draught: -0.3 } } },
      { name: '바닥', free: true, spot: spot(SE), at: [0.4, 0.15, 0.9], of: { plank: { n: 5, tell: '마른 자리', warm: 0.5, rest: 1.08 }, moss: { n: 10, tell: '푹신함', warm: 1, rest: 1.12 }, fur: { n: 3, tell: '아주 푹신함', warm: 2.5, rest: 1.2 }, white_pelt: { n: 1, tell: '아주 포근함', warm: 4, rest: 1.35 }, tiger_pelt: { n: 1, tell: '가장 포근함', warm: 5, rest: 1.4 } } },
    ], call: () => '기댄 움막' },
  hut: { law: '벽은 바람을, 지붕은 비를, 문은 여우를 막음', plain: ['fibre', 'log', 'plank', '0', '0', '0'], with: { nails: 12, rope: 4 }, base: { warm: 2, draught: 0.5 },
    seats: [
      { name: '지붕', spot: spot(N), at: [0, 2.8, 0.6], of: { fibre: { n: 20, tell: '흔하고 포근함, 비가 조금 샘', warm: 3, leak: 0.06 }, sail: { n: 6, tell: '비가 안 샘, 얇음', warm: 1 }, leather: { n: 12, tell: '비가 안 샘, 따뜻함', warm: 4, draught: -0.05 }, plank: { n: 16, tell: '바람에 안 날아감', warm: 2.5, leak: 0.02, draught: -0.05 } } },
      { name: '벽', spot: spot(W), at: [-1.4, 1.1, 1.8], of: { plank: { n: 18, tell: '금방 세움, 외풍이 듦', warm: 2.5, draught: -0.2, secs: 0.7, stays: -2 }, log: { n: 14, tell: '두꺼움', warm: 4, draught: -0.3 }, stone: { n: 26, tell: '바람이 못 뚫고 불기를 품음, 차가움', warm: 2.5, draught: -0.4, fuel: 1.3, secs: 1.3, stays: 3 }, clay: { n: 22, tell: '틈이 없고 아주 포근함', warm: 5.5, draught: -0.35, secs: 1.2, stays: 2 } } },
      { name: '바닥', free: true, spot: spot(SW), at: [0, 0.1, 2.1], of: { plank: { n: 10, tell: '마른 자리', warm: 1, rest: 1.08 }, moss: { n: 20, tell: '푹신함', warm: 1.5, rest: 1.12 }, fur: { n: 6, tell: '아주 푹신함', warm: 3, rest: 1.2 }, white_pelt: { n: 2, tell: '아주 포근함', warm: 5, rest: 1.35 }, slab: { n: 8, tell: '불이 꺼져도 따뜻함, 데워지면 잠 회복 25% 증가', warm: 0.5, stays: ONDOL.stays }, tiger_pelt: { n: 1, tell: '가장 포근함', warm: 6, rest: 1.4 } } },
      { name: '문', free: true, spot: spot(SE), at: [0.75, 1.1, 1.9], of: { plank: { n: 5, tell: '여우가 못 들어옴', warm: 0.5, draught: -0.15, shut: true }, leather: { n: 3, tell: '드리운 가죽', warm: 1, draught: -0.1 }, fur: { n: 2, tell: '드리운 털가죽', warm: 1.5, draught: -0.12 }, hanji: { n: 4, tell: '창까지 바름, 불빛이 비침, 여우가 들어옴', warm: 1.5, draught: -0.18 }, scale: { n: 1, tell: '비늘을 덧댄 문, 바람도 못 듦', warm: 1.5, draught: -0.25, shut: true } } },
      { name: '화덕', free: true, spot: spot(E), at: [1.7, 2.7, 0.9], of: { stone: { n: 16, tell: '장작이 오래감', fuel: 1.3 }, clay: { n: 12, tell: '불을 피우면 집이 훈훈함', heat: 4 } } },
      { name: '장독대', free: true, apart: true, spot: spot(NE), at: [3.95, 0.4, 0.3], of: { stone: { n: 12, also: { clay: 3 }, tell: '집 옆에 섬, 옹기의 장이 잘 익음' } } },
    ], call: ([, w]) => WALLS[w!]! },
  burrow: { law: '아무리 추워도 안은 0도. 날이 풀리거나 가까이에 불이 있으면 녹음', plain: ['0'], with: { stick: 8 }, base: { warm: 6, draught: 0.3 },
    seats: [{ name: '깔개', free: true, spot: spot(SE), at: [0, 0.15, 0.4], of: { fibre: { n: 6, tell: '냉기를 막음', warm: 1 }, moss: { n: 5, tell: '푹신함', warm: 1, rest: 1.12 }, fur: { n: 2, tell: '아주 푹신함', warm: 2.5, rest: 1.2 } } }] },
  bedroll: { law: '속은 푹신함을, 덮개는 따뜻함을 정함', plain: ['fibre', 'cloth'],
    seats: [{ name: '속', spot: spot(NW), of: { fibre: { n: 16, tell: '바스락거림' }, moss: { n: 12, tell: '푹신함', warm: 0.5, rest: 1.08 }, feather: { n: 10, tell: '아주 푹신함', warm: 1.5, rest: 1.18 } } }, { name: '덮개', spot: spot(SE), of: { cloth: { n: 2, tell: '가벼움' }, sail: { n: 1, tell: '비를 가림', leak: -0.6 }, leather: { n: 2, tell: '바람을 막음', warm: 2, leak: -0.3 }, fur: { n: 2, tell: '아주 따뜻함', warm: 5 }, white_pelt: { n: 1, tell: '가장 따뜻함', warm: 9, rest: 1.08, leak: -0.2 } } }] },
  box: { law: '두꺼울수록 짐승이 못 열고, 이음새가 단단할수록 많이 들어감', plain: ['plank', 'rope'], base: { slots: 20 },
    seats: [{ name: '몸통', spot: spot(NW), of: { plank: { n: 5, tell: '널찍함' }, stick: { n: 14, tell: '흔함, 좁음', slots: -6 }, log: { n: 4, tell: '짐승이 못 엶', shut: true } } }, { name: '이음새', spot: spot(SE), of: { rope: { n: 1, tell: '흔함' }, nails: { n: 6, tell: '빈틈없음', slots: 4 }, star: { n: 1, tell: '짐승이 못 엶, 넉넉함', slots: 10, shut: true } } }] },
  catcher: { law: '천이 넓고 촘촘할수록 빗물이 많이 모임', plain: ['stick', 'sail'], with: { rope: 1 }, base: { holds: WATER.rain.holds },
    seats: [{ name: '받침', spot: spot(SW), of: { stick: { n: 4, tell: '가벼움' }, bone: { n: 4, tell: '단단함', holds: 4 }, plank: { n: 3, tell: '튼튼함', holds: 6 }, bamboo: { n: 3, tell: '홈을 타고 물이 모임', fills: 1.15 } } }, { name: '천', spot: spot(N), of: { sail: { n: 1, tell: '물이 안 샘' }, leather: { n: 3, tell: '깊게 처짐', holds: 8 }, scale: { n: 1, tell: '한 방울도 안 샘', holds: 16, fills: 1.2 }, cloth: { n: 4, tell: '물이 조금 샘', fills: 0.75, holds: -4 }, fibre: { n: 16, tell: '물이 많이 샘', fills: 0.5, holds: -8 } } }] },
  trough: { law: '물에 강할수록 오래 흐름', plain: ['plank'], with: { stick: 4 }, base: { uses: WAY.lasts },
    seats: [{ name: '물길', spot: spot(N), of: { plank: { n: 2, tell: '흔함, 오래 젖으면 갈라짐' }, bamboo: { n: 2, tell: '속이 빈 줄기, 물에 강함', uses: 1.5 } } }] },
  rack: { law: '틀이 튼튼하면 많이 널고, 줄이 가늘면 빨리 마름', plain: ['stick', 'rope'], base: { more: 3 },
    seats: [{ name: '틀', spot: spot(SW), of: { stick: { n: 6, tell: '가벼움' }, bone: { n: 5, tell: '단단함', more: 1 }, plank: { n: 4, tell: '튼튼함', more: 2 }, bamboo: { n: 3, tell: '곧고 길어 바람이 잘 통함', more: 1, hours: 0.9 } } }, { name: '줄', spot: spot(N), of: { rope: { n: 2, tell: '굵음' }, gut: { n: 4, tell: '가늘어 바람이 잘 통함', hours: 0.75 } } }] },
  snare: { law: '고리가 가늘수록 토끼가 못 알아챔', plain: ['stick', 'rope'],
    seats: [{ name: '말뚝', spot: spot(SW), of: { stick: { n: 2, tell: '흔함' }, bone: { n: 1, tell: '안 뽑힘', hours: 0.85 } } }, { name: '고리', spot: spot(E), of: { rope: { n: 1, tell: '굵음' }, gut: { n: 2, tell: '눈에 안 띔', hours: 0.7 }, baleen: { n: 1, tell: '튕겨 올라 단번에 조임', hours: 0.45 } } }] },
  trap: { law: '살이 단단할수록 많이 잡히고, 매듭이 가늘수록 빨리 듦', plain: ['stick', 'rope'],
    seats: [{ name: '살', spot: spot(NW), of: { stick: { n: 8, tell: '흔함' }, bone: { n: 7, tell: '물에 안 불음', more: 1 }, bamboo: { n: 4, tell: '가늘게 쪼개 촘촘함, 물에 강함', more: 1, hours: 0.85 } } }, { name: '매듭', spot: spot(SE), of: { rope: { n: 3, tell: '굵음' }, gut: { n: 5, tell: '눈에 안 띔', hours: 0.75 } } }] },
  canoe: { law: '뼈대가 가볍고 겉이 매끄러울수록 빠름', plain: ['stick', 'leather'], with: { resin: 3, rope: 3 }, base: { slots: 8 },
    seats: [{ name: '뼈대', spot: spot(NW), of: { stick: { n: 16, tell: '흔함' }, bone: { n: 12, tell: '단단함', slots: 1, pace: 1.04 }, plank: { n: 8, tell: '넉넉하지만 무거움', slots: 4, pace: 0.92 }, baleen: { n: 5, tell: '가볍고 물결 따라 휨', pace: 1.12 } } }, { name: '겉', spot: spot(SE), of: { leather: { n: 5, tell: '질김' }, sail: { n: 4, tell: '가벼움, 짐을 덜 실음', slots: -2, pace: 1.08 }, scale: { n: 3, tell: '물이 미끄러짐', slots: 2, pace: 1.15 } } }] },
  spikes: { law: '날카로울수록 깊이 찌르고, 질길수록 오래 버팀', plain: ['stick', 'rope'], base: { hurt: FIGHT.spikes.hurt, uses: FIGHT.spikes.uses },
    seats: [{ name: '가시', spot: spot(N), of: { stick: { n: 8, tell: '흔함' }, bone: { n: 8, tell: '단단함', hurt: 1.3, uses: 1.3 }, bamboo: { n: 4, tell: '비스듬히 깎아 날카로움, 잘 쪼개짐', hurt: 1.5, uses: 0.8 }, scrap: { n: 6, tell: '날카롭고 질김', hurt: 1.6, uses: 1.6 }, obsidian: { n: 6, tell: '아주 날카로움, 잘 깨짐', hurt: 2.4, uses: 0.6 }, claw: { n: 1, tell: '맹수도 물러섬', hurt: 2.2, uses: 2.5 } } }, { name: '묶는 것', spot: spot(SW), of: { rope: { n: 1, tell: '흔함' }, leather: { n: 1, tell: '질김', uses: 1.4 } } }] },
  scarecrow: { law: '사람처럼 보일수록 멀리서 피함', plain: ['fibre', 'cloth', '0'], with: { stick: 4 }, base: { range: FARM.scare },
    seats: [{ name: '몸', spot: spot(W), of: { fibre: { n: 8, tell: '바스락거림' }, moss: { n: 8, tell: '묵직함', range: 1 } } }, { name: '옷', spot: spot(SE), of: { cloth: { n: 1, tell: '펄럭임' }, leather: { n: 1, tell: '사람 냄새가 남', range: 4 }, fur: { n: 1, tell: '맹수 냄새가 남', range: 8 }, white_pelt: { n: 1, tell: '우두머리 냄새가 남', range: 16 }, tiger_pelt: { n: 1, tell: '산짐승이 모두 꺼림', range: 24 } } }, { name: '머리', free: true, spot: spot(N), of: { pumpkin: { n: 1, tell: '무서운 얼굴', range: 6 } } }] },
};

/** What a building is made of; one from before materials were picked is a plain one. */
export const partsOf = (o: { k: string; of?: readonly string[] }): readonly string[] => full(o.k, o.of) ?? SITES[o.k]?.plain ?? [];
/** Older camps know nothing of a place that was added since: it is empty. */
const full = (k: string, of?: readonly string[]) => { const n = SITES[k]?.seats.length ?? 0; return of && of.length < n ? [...of, ...Array<string>(n - of.length).fill('0')] : of; };
const shown = (k: string, of: readonly string[]) => of.filter((_, i) => !SITES[k]!.seats[i]?.apart).join('-');
/** Whether these can be the parts of a `k`: they come from a player's page. */
export const fits = (k: string, of: unknown): of is string[] => { const S = Object.hasOwn(SITES, k) ? SITES[k]! : null; return !!S && Array.isArray(of) && of.length === S.seats.length && S.seats.every((s, i) => (of[i] === '0' ? !!s.free : typeof of[i] === 'string' && Object.hasOwn(s.of, of[i]))); };
/** All that goes into a building of these parts. */
export function needs(k: string, of?: readonly string[]): Record<string, number> { const S = SITES[k]; if (!S) return BUILDS[k]!.in; const all: Record<string, number> = { ...S.with }; S.seats.forEach((s, i) => { const q = (of ?? S.plain)[i]!, m = s.of[q]; for (const [l, n] of m ? [[q, m.n] as const, ...Object.entries(m.also ?? {})] : []) all[l] = (all[l] ?? 0) + n; }); return all; }

export type Worth = Required<Omit<Stuff, 'n' | 'tell'>>;
const MORE = ['warm', 'draught', 'leak', 'heat', 'holds', 'slots', 'more', 'range', 'stays'] as const, TIMES = ['rest', 'fuel', 'fills', 'hours', 'hurt', 'uses', 'secs', 'pace'] as const, known = new Map<string, Worth>();
/** What a building of these parts comes to. */
export function worth(k: string, of?: readonly string[]): Worth {
  const S = SITES[k], p = of ?? S?.plain ?? [], key = `${k}~${p.join('-')}`, had = known.get(key); if (had) return had;
  const bits = [S?.base ?? {}, ...p.map((q, i) => S!.seats[i]?.of[q] ?? {})] as Partial<Stuff>[], w = { shut: bits.some((b) => b.shut) } as Worth;
  for (const f of MORE) w[f] = Math.round(bits.reduce((s, b) => s + (b[f] ?? 0), 0) * 100) / 100; for (const f of TIMES) w[f] = bits.reduce((s, b) => s * (b[f] ?? 1), 1);
  if (!heated({ k, of: p })) w.stays = 0; w.draught = Math.max(0, w.draught); w.hurt = Math.round(w.hurt); w.uses = Math.round(w.uses); known.set(key, w); return w;
}
/** The air that counts under the roof of a `k`: packed snow keeps the frost out, and what it is worth itself comes on top. */
export const airIn = (air: number, k?: string) => (k && BUILDS[k]?.snow ? Math.max(air, SNOW.inside - (SITES[k]?.base?.warm ?? 0)) : air);
/** The name of what a building looks like, for its shape and its picture: `hut__sail-log-plank-0-0`, or the plain name. */
export const looks = (k: string, of?: readonly string[]) => (!SITES[k] || !of || shown(k, of) === shown(k, SITES[k]!.plain) ? k : `${k}__${shown(k, of)}`);
/** Its kind and parts again from that name. */
export const read = (name: string): [string, readonly string[]] => { const [k, p] = name.split('__'); return [k!, p?.split('-') ?? SITES[k!]?.plain ?? []]; };
/** What people call a building of these parts. */
export const called = (k: string, of?: readonly string[]) => SITES[k]?.call?.(of ?? SITES[k]!.plain) ?? BUILDS[k]!.name;

/** What it takes to change `was` into `to`: what goes in, and what comes back whole. */
export function swap(k: string, was: readonly string[], to: readonly string[], next = k): { need: Record<string, number>; back: Record<string, number> } {
  const need = { ...needs(next, to) }, back = { ...needs(k, was) }; for (const q of Object.keys(need)) { const both = Math.min(need[q]!, back[q] ?? 0); need[q]! -= both; if (back[q]) back[q]! -= both; }
  for (const l of [need, back]) for (const q of Object.keys(l)) if (!l[q]) delete l[q]; return { need, back };
}
/** The house a lean-to grows into: its roof, walls and floor go on as they are. Nothing while it has no walls. */
export const grown = (of: readonly string[]): string[] | null => (of[1] === '0' ? null : [of[0]!, of[1]!, of[2]!, '0', '0', '0']);
/** Where the hearth of a house stands: right and forward of its middle, and how it is turned. */
export const HEARTH = { x: 1.62, z: 0.95, ry: -Math.PI / 2, seat: 4 };
/** The terrace for jars of a house: its seat, and where it may stand beside the house, the first that is free. */
export const YARD = { seat: 5, at: [[3.95, 0.3, Math.PI / 2], [-3.95, 1.7, Math.PI / 2], [0, -3.7, 0]] as [x: number, z: number, ry: number][] };
/** Where the chimney of a heated floor stands, outside the wall across from the hearth, and how high it is. */
export const FLUE = { x: -3.02, z: -0.95, y: 2.3 };
const FLOOR = 2;
/** Whether this is a house with a floor heated from below. */
export const heated = (o: { k: string; of?: readonly string[] }) => o.k === 'hut' && partsOf(o)[FLOOR] === 'slab';
/** Whether such a floor would have no fire to heat it. */
export const unfired = (o: { k: string; of?: readonly string[] }) => heated(o) && partsOf(o)[HEARTH.seat] === '0';
/** Degrees that a floor filled to `full` gives this many metres from the hearth. */
export const under = (full: number, d: number) => full * lerp(ONDOL.near[0], ONDOL.far[0], clamp((d - ONDOL.near[1]) / (ONDOL.far[1] - ONDOL.near[1])));
/** How full a floor is after `h` more hours, when the fire goes on for `fire` of them. */
export const warmed = (full: number, h: number, fire: number, stays: number) => { const on = Math.min(h, fire); return clamp(Math.min(1, full + on / ONDOL.fills) - (h - on) / stays); };
/** Seconds of work to change one part, and to make a lean-to into a house. */
export const REBUILD = { part: 7, grow: 16 };
