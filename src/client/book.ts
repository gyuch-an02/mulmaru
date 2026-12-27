// The full screens behind the Tab key: body, clothes, pack, making, building, know-how. Each is a page of one book,
// laid out as survival games do: what there is on the left, the thing itself in the middle, what it needs or does on the right.
import { esc } from './words.ts';
import { count, has, inside, joins, weight, type Bag, type Stack } from '../sim/bag.ts';
import { BONDS, BUILDS, DEEDS, DOG, FIRE, HOTBAR, ITEMS, LINES, PARTS_OF_BODY, PERKS, RECIPES, REGIONS, MOBS, SECONDS_PER_HOUR, SKILL, SKILLS, type Item, type Part, type Recipe, type Skill, type Slot } from '../sim/data.ts';
import { ABOUT } from './about.ts';
import { smells } from '../sim/dog.ts';
import { rests, simmers } from '../sim/hearth.ts';
import { carry, knows, level, quick, reached, scent, scraps, skillFor, slip, spoils } from '../sim/skills.ts';
import { FEATS, TRAITS, WORKS } from '../sim/person.ts';
import { clamp } from '../sim/rng.ts';
import { brushed, icon, thing } from './icons.ts';
import type { View } from './ui.ts';

export type PageId = 'self' | 'wear' | 'bag' | 'make' | 'build' | 'know' | 'days' | 'map';
export const PAGES: [PageId, string, string][] = [['self', 'person', '몸 상태'], ['wear', 'coat', '옷'], ['bag', 'bag', '가방'], ['make', 'axe', '만들기'], ['build', 'house', '짓기'], ['know', 'hand', '솜씨'], ['days', 'letter', '일지'], ['map', 'flag', '지도']];
/** The parts of the pack. */
const CATS: [string, string, string][] = [['all', 'bag', '모두'], ['fire', 'fire', '불 피우기'], ['food', 'food', '먹을 것'], ['care', 'bandage', '치료'], ['wear', 'coat', '옷'], ['tool', 'axe', '도구'], ['stuff', 'log', '재료']];
export const GROUPS: [string, string, string][] = [['basic', 'rope', '기본'], ['tool', 'axe', '도구'], ['food', 'soup', '음식'], ['care', 'bandage', '치료'], ['wear', 'coat', '옷']];
/** The same row of tabs for buildings, so the page keeps its shape from one to the other. */
export const SITES: [string, string, string][] = [['home', 'fire', '불과 잠자리'], ['work', 'bench', '작업과 보관'], ['food', 'plot', '물과 먹을 것'], ['guard', 'signal', '방어와 신호']];
const PLACES: [Slot, string, string][] = [['head', 'wool_hat', '머리'], ['body', 'coat', '겉옷'], ['under', 'sweater', '속옷'], ['hands', 'mitts', '손'], ['legs', 'trousers', '다리'], ['feet', 'boots', '발'], ['back', 'frame', '등']];
const SKILLICON: Record<Skill, string> = { wood: 'axe', mine: 'pick', forage: 'berry', hunt: 'spear', fish: 'rod', cook: 'stew', craft: 'bench', farm: 'barley', fire: 'fire', bow: 'bow', gun: 'rifle' };
const TOOLS: Record<string, [string, string]> = { knife: ['knife', '칼'], axe: ['axe', '도끼'], pick: ['pick', '곡괭이'], fire: ['drill', '불피우개'], dig: ['shovel', '삽'] }, NEAR: Record<string, [string, string]> = { fire: ['fire', '타오르는 불'], bench: ['bench', '작업대'], kiln: ['kiln', '가마'] };
const ILLS: Record<string, [string, string]> = { bleed: ['출혈', '붕대로 지혈'], sprain: ['삔 발목', '부목을 대면 빨리 회복'], infect: ['덧난 상처', '이끼 붕대나 톱풀 차로 치료'], poison: ['배탈', '톱풀 차나 충분한 휴식 필요'] };
export const FINE = ['', '잘 만든 ', '빼어난 '];

/** Which part of the pack a thing belongs to. */
export function partOf(k: string): string { const it: Item = ITEMS[k]!, t = it.tool?.kind; return it.book ? 'stuff' : it.eat || it.holds ? 'food' : it.cures ? 'care' : it.wear ? 'wear' : t === 'fire' || it.fuel ? 'fire' : it.tool || it.tip !== undefined || k === 'round' ? 'tool' : 'stuff'; }
/** How sound a thing is, 0 to 1: its wear, or how fresh it is. */
export const soundness = (s: Stack, hour: number) => (s.d !== undefined ? s.d : s.t !== undefined && ITEMS[s.k]!.keeps ? clamp((s.t - hour) / ITEMS[s.k]!.keeps!) : 1);

/** A day in the journal: its number and what was counted in it. */
export interface Day { day: number; n: Record<string, number> }
/** Everything a page is drawn from. */
export interface Leaf { v: View; hour: number; diff: string; page: PageId; cat: string; group: string; pick: string; times: number; perk: string; spot: { src: 'bag' | 'wear'; i: number; slot: Slot }; known: Set<string>; /** the drawing of a day */ picture(day: number): { url: string; line: string } | undefined; near(at: Recipe['at']): boolean; doll: string; why: string; air: { temp: number; wind: number }; days: Day[]; dayAt: number; part: string }
export interface Making { key: string; k: string; in: Record<string, number>; r?: Recipe }

/** Whether a thing belongs under a heading of the pack: what both feeds and heals is under both. */
export const isIn = (k: string, cat: string): boolean => partOf(k) === cat || (cat === 'food' && !!ITEMS[k]!.eat) || (cat === 'care' && !!ITEMS[k]!.cures);
/** What can be made or built, as far as its materials have been seen. */
export function makings(l: Pick<Leaf, 'page' | 'group' | 'known'>): Making[] { const all: Making[] = l.page === 'build' ? Object.entries(BUILDS).filter(([, b]) => b.tab === l.group).map(([k, b]) => ({ key: `b${k}`, k, in: b.in })) : RECIPES.map((r, i) => ({ key: `r${i}`, k: r.out, in: r.in, r })).filter((x) => x.r.group === l.group || ((l.group === 'food' || l.group === 'care') && isIn(x.k, l.group))); return all.filter((x) => Object.keys(x.in).some((q) => l.known.has(q)) || l.known.has(x.k)); }
/** The material that tells a way of making something from the other ways in the list, or nothing when there is only one. */
export const byWhat = (list: Making[], x: Making): string | undefined => { const twins = list.filter((q) => q !== x && q.k === x.k); return twins.length ? Object.keys(x.in).find((k) => twins.every((q) => !(k in q.in))) : undefined; };
export const most = (l: Pick<Leaf, 'v'>, need: Record<string, number>) => Math.min(20, ...Object.entries(need).map(([k, n]) => Math.floor(own(l, k) / n)));
/** How many more of `need` the pack is good for once the makings under way have taken theirs. */
export const spare = (b: Bag, under: readonly Recipe[], need: Record<string, number>) => Math.min(20, ...Object.entries(need).map(([k, n]) => Math.max(0, Math.floor((count(b, k) - under.reduce((s, r) => s + (r.in[k] ?? 0), 0)) / n))));
/** How many there are to work with; for building, logs on the ground close by count too. */
const own = (l: Pick<Leaf, 'v'>, k: string, build = false) => count(l.v.me.bag, k) + (build && k === 'log' ? l.v.me.logs : 0);
export const ready = (l: Pick<Leaf, 'v' | 'near'>, x: { in: Record<string, number>; r?: Recipe }) => (x.r ? has(l.v.me.bag, x.in) : Object.entries(x.in).every(([k, n]) => own(l, k, true) >= n)) && (!x.r || (l.near(x.r.at) && (!x.r.tool || l.v.me.bag.some((s) => s && ITEMS[s.k]!.tool?.kind === x.r!.tool))));

/** A stretch of game hours in words: `2시간 30분`. */
export const hours = (n: number, fine = false) => { const m = Math.round(n * 60), h = Math.floor(m / 60), q = m % 60; return !h ? `${q}분` : q < (fine ? 1 : 5) ? `${h}시간` : `${h}시간 ${q}분`; };
const pct = (v: number) => `${Math.round(v * 100)}%`, signed = (n: number, unit = '') => `${n > 0 ? '+' : ''}${n}${unit}`, bar = (v: number, cls = '') => `<u class="${cls}"><i style="width:${clamp(v) * 100}%"></i></u>`;
/** What a thing does, as pictures with a number and a word each. */
export function effects(it: Item): [string, string, string][] {
  const q: [string, string, string][] = [], e = it.eat, w = it.wear; if (e) { if (e.food) q.push(['food', signed(e.food), '배고픔']); if (e.water) q.push(['thirst', signed(e.water), '목마름']); if (e.warm) q.push(['warm', signed(e.warm), '체온']); if (e.rest) q.push(['rest', signed(e.rest), '기운']); if (e.sick) q.push(['poison', pct(e.sick), '배탈 날 확률']); }
  for (const c of it.cures ?? []) q.push([c, '', `${ILLS[c]?.[0] ?? '상처'} 치료`]); if (w) { if (w.warm) q.push(['warm', signed(w.warm, '도'), '따뜻함']); if (w.dry) q.push(['rain', pct(w.dry), '비 막이']); if (w.guard) q.push(['hp', pct(w.guard), '막아냄']); if (w.carry) q.push(['heavy', `+${w.carry}kg`, '더 드는 무게']); if (w.speed) q.push(['boots', `+${pct(w.speed)}`, '이동 속도']); if (w.quiet) q.push(['feather', pct(w.quiet), '조용함']); }
  if (it.tool && it.tool.hurt > 6) q.push(['spear', String(it.tool.hurt), '세기']); if (it.tip) q.push(['spear', `+${it.tip}`, '화살 세기']); if (it.lasts) q.push(['arrow', `${it.lasts}발`, '쏠 수 있는 횟수']); if (it.book) q.push([SKILLICON[it.book], '+', `${SKILLS[it.book]} 솜씨`]); if (it.fuel) q.push(['fire', it.fuel < 1 ? `${Math.round(it.fuel * 60)}분` : `${it.fuel}시간`, '타는 시간']); if (it.luck) q.push(['clover', '+', '행운']); return q;
}
const chips = (l: [string, string, string][]) => (l.length ? `<div class="chips">${l.map(([ic, v, t]) => `<span data-name="${t}">${icon(ic)}${v}</span>`).join('')}</div>` : '');
/** How sound a thing is, as a bar along the foot of its square. */
const gauge = (w: number) => `<u class="life${w < 0.25 ? ' low' : ''}"><i style="width:${w > 0 ? Math.max(6, w * 100) : 0}%"></i></u>`;
/** One square of the pack: how many, how sound, how heavy. */
/** What is in a vessel, a drop and how many bottles, brown when it is not clean. */
export const content = (s: Stack) => (s.v ? `<i class="full${s.w === 'water' ? '' : ' foul'}">${icon('thirst')}${s.v}</i>` : '');
function cell(l: Leaf, s: Stack | null | undefined, i: number, on: boolean): string {
  if (!s) return `<div class="cell${i < HOTBAR && i >= 0 ? ' quick' : ''}" data-src="bag" data-i="${i}"></div>`; const it = ITEMS[s.k]!, w = soundness(s, l.hour), worn = s.d !== undefined || (s.t !== undefined && !!it.keeps);
  return `<div class="cell${on ? ' on' : ''}${i < HOTBAR ? ' quick' : ''}${s.q ? ` q${s.q}` : ''}${it.rare ? ' rare' : ''}" data-src="bag" data-i="${i}">${thing(s.k)}${s.n > 1 ? `<b>${s.n}</b>` : ''}${content(s)}<small><span></span><span>${weight([s]).toFixed(1)}</span></small>${worn ? gauge(w) : ''}</div>`;
}
/** The thing itself, large, with all that can be done with it. */
function closeUp(l: Leaf, s: Stack | null | undefined, src: 'bag' | 'wear'): string {
  if (!s) return '<div class="near"></div>'; const it = ITEMS[s.k]!, full = inside(s), w = soundness(s, l.hour), left = s.t !== undefined && it.keeps ? s.t - l.hour : null, fix = it.tool?.fix ?? it.wear?.fix, joined = src === 'bag' ? joins(l.v.me.bag, l.spot.i) : null, bits = scraps(s, l.v.me), use = src === 'wear' ? '벗기' : it.wear ? '입기' : full.eat ? ((full.eat.water ?? 0) > (full.eat.food ?? 0) ? '마시기' : '먹기') : it.cures ? '치료하기' : it.book || s.k === 'letter' ? '읽기' : l.spot.i === l.v.me.sel ? '' : '손에 들기', into = [...new Set([...RECIPES.filter((r) => s.k in r.in).map((r) => r.out), ...Object.entries(BUILDS).filter(([, b]) => s.k in b.in).map(([k]) => k)])].slice(0, 9);
  return `<div class="near"><h3 class="${s.q || it.rare ? 'fine' : ''}">${FINE[s.q ?? 0]}${it.name}</h3><p class="tell">${left !== null ? (left < 0 ? '<span class="bad">상함. 먹으면 배탈</span>' : left < 24 ? `${Math.ceil(left)}시간 뒤 상함` : `${Math.floor(left / 24)}일 이상 보관`) : s.d !== undefined && s.d < 0.25 ? `<span class="bad">곧 ${it.lasts ? '부러짐' : '망가짐. 수리 필요'}</span>` : ''}</p><div class="big">${thing(s.k)}</div><p class="about">${ABOUT[s.k] ?? ''}</p>
    <div class="facts">${s.d !== undefined || left !== null ? `<span>상태 ${pct(w)}</span>` : ''}<span class="kg">${brushed('heavy')}${weight([s]).toFixed(1)}kg</span>${s.n > 1 ? `<span>${s.n}개</span>` : ''}${it.holds ? `<span>${s.v ? full.name : '비어 있음'} ${s.v ?? 0}/${it.holds}</span>` : ''}</div>${chips(effects(full))}${into.length ? `<div class="into"><em>쓰임</em>${into.map((k) => `<span data-name="${(ITEMS[k] ?? BUILDS[k])!.name}">${thing(k)}</span>`).join('')}</div>` : ''}
    <div class="acts">${use ? `<button data-act="use">${use}</button>` : ''}${fix && s.d !== undefined && s.d < 0.95 ? `<button data-act="fix" class="${count(l.v.me.bag, fix) ? '' : 'cold'}" data-name="${ITEMS[fix]!.name} 1개 사용">${it.wear ? '수선하기' : '고치기'}${thing(fix)}</button>` : ''}${joined ? `<button data-act="join" data-name="${it.name} 1개를 더 써서 내구도 ${pct(joined.d)}">합쳐 고치기</button>` : ''}${src === 'bag' && it.tool?.kind === 'knife' && l.v.me.look.beard !== 'none' ? '<button data-act="shave">수염 깎기</button>' : ''}${s.v && src === 'bag' ? `${s.w === 'water_d' ? `<button data-act="boil" class="${l.near('fire') ? '' : 'cold'}">끓이기</button>` : ''}<button data-act="spill">비우기</button>` : ''}${bits && src === 'bag' ? `<button data-act="tear" data-name="${ITEMS[bits[0]]!.name} ${bits[1]}개 획득, 이 물건은 사라짐">분해하기${thing(bits[0])}</button>${s.n > 1 ? `<button data-act="tearall" data-name="${ITEMS[bits[0]]!.name} ${bits[1] * s.n}개 획득">모두 분해하기</button>` : ''}` : ''}${src === 'bag' ? `<button data-act="drop">내려놓기</button>` : ''}</div></div>`;
}
/** How part of a stack is taken. */
export const HOLD = () => `<span class="how"><span>${brushed('mouse_r')}<b>1개 집기</b></span><span><kbd>Shift</kbd>${brushed('mouse_r')}<b>10개씩 집기</b></span></span>`;
const doll = (l: Leaf) => `<div class="doll">${l.doll ? `<img src="${l.doll}" alt="" draggable="false">` : ''}</div>`;
const life = (l: Leaf) => { const v = l.v.me.body.hp / 100; return `<div class="hpbar ${v < 0.25 ? 'low' : ''}" data-tip="hp">${brushed('help')}${bar(v)}<b>${pct(v)}</b></div>`; };

const LIMBS: [Part, string][] = [['head', 'M50 5c8 0 12 7 12 15s-5 15-12 15-12-7-12-15 4-15 12-15Z'], ['body', 'M35 41c7-3 23-3 30 0l4 7-3 26 3 31c-11 5-27 5-38 0l3-31-3-26Z'], ['armR', 'M30 43c-6 2-8 8-9 15l-4 27-6 24c-1 5 5 7 7 3l9-25 6-26Z'], ['armL', 'M70 43c6 2 8 8 9 15l4 27 6 24c1 5-5 7-7 3l-9-25-6-26Z'], ['legR', 'M31 109c5 3 12 4 17 4l-2 38-2 45c-1 4-10 5-12 1l-1-45Z'], ['legL', 'M69 109c-5 3-12 4-17 4l2 38 2 45c1 4 10 5 12 1l1-45Z']];
/** Where it hurts, on a body facing the reader, and what that does. */
function sores(m: Pick<Leaf['v']['me'], 'hurts' | 'bound' | 'bag'>, ills: string[], picked = '', use = 'cure'): string {
  const list = (Object.entries(m.hurts) as [Part, number][]).filter(([, v]) => v > 0.005).sort((a, b) => b[1] - a[1]), part = (LIMBS.find(([k]) => k === picked) ?? [list.find(([k]) => !m.bound.includes(k))?.[0] ?? list[0]?.[0]])[0], v = part ? m.hurts[part] ?? 0 : 0, sore = v > 0.005, bound = !!part && m.bound.includes(part), helps = (it: Item) => !it.eat && !!it.cures?.some((c) => (c === 'bleed' ? sore && !bound : ills.includes(c) && (c === 'sprain' ? part === 'legL' || part === 'legR' : sore))), seen = new Set<string>(), cures = m.bag.map((s, i) => [s, i] as const).filter(([s]) => s && helps(ITEMS[s.k]!) && !seen.has(s.k) && seen.add(s.k));
  return `<div class="sores"><svg viewBox="0 0 100 202">${LIMBS.map(([k, d]) => { const v = m.hurts[k] ?? 0, on = m.bound.includes(k); return `<path d="${d}" data-part="${k}" class="${v > 0.005 ? 'hurt' : ''} ${on ? 'bound' : ''} ${k === part ? 'on' : ''}" style="--v:${v.toFixed(2)}" data-name="${PARTS_OF_BODY[k].name}${v > 0.005 ? ` ${pct(v)}. ${PARTS_OF_BODY[k].tell}` : ''}"/>`; }).join('')}</svg>
    <div>${part ? `<p><b>${PARTS_OF_BODY[part].name}${sore ? ` <span>${pct(v)}</span>` : ''}</b>${sore ? PARTS_OF_BODY[part].tell : '다치지 않음'}${bound ? '. 붕대 감음, 회복 빨라짐' : ''}</p>${cures.map(([s, i]) => `<button data-${use}="${i}" data-at="${part}">${thing(s!.k)}<span>${ITEMS[s!.k]!.name}</span><b>${s!.n}</b></button>`).join('')}${sore && !bound && !cures.length ? `<p class="lack">${thing('bandage')}붕대 필요</p>` : ''}${list.length > 1 ? '<p class="more">그림에서 다친 곳 고르기</p>' : ''}` : ills.length ? '' : '<p>다친 곳 없음</p>'}</div></div>`;
}
/** Who the player was before the island, as pictures. */
const past = (m: Leaf['v']['me']) => { const w = WORKS[m.made.work]!, l: [string, string, string][] = [[w.icon, w.name, m.made.work === 'none' ? '' : w.tell], ...m.made.traits.map((k): [string, string, string] => [TRAITS[k]!.icon, TRAITS[k]!.name, TRAITS[k]!.tell]), ...m.made.feats.map((k): [string, string, string] => [FEATS[k]!.icon, FEATS[k]!.name, FEATS[k]!.tell])]; return `<div class="past">${l.map(([ic, n, t]) => `<span data-name="${n}${t ? `. ${t}` : ''}">${icon(ic)}</span>`).join('')}</div>`; };
function selfPage(l: Leaf): string {
  const m = l.v.me, b = m.body, warm = Object.values(m.wear).reduce((s, w) => s + (w ? ITEMS[w.k]!.wear!.warm : 0), 0), ills = Object.entries(m.wounds).filter(([, v]) => v > 0).map(([k]) => k), row = (k: string, name: string, v: number) => `<div class="need-row ${v < 25 ? 'low' : ''}" data-tip="${k}">${icon(k)}<span>${name}</span>${bar(v / 100)}<b>${Math.round(v)}%</b></div>`, deg = (n: number) => `<b class="${n < 0 ? 'bad' : ''}">${signed(Math.round(n))}도</b>`;
  return `<section class="pane">${row('warm', '체온', b.warm)}${row('rest', '기운', b.rest)}${row('thirst', '목마름', b.water)}${row('food', '배고픔', b.food)}
    <div class="air"><div>${icon('sun')}<span>기온</span>${deg(l.air.temp)}</div><div>${icon('storm')}<span>바람</span>${deg(-l.air.wind)}</div><div>${icon('coat')}<span>옷</span>${deg(warm)}</div><div>${icon('wet')}<span>젖음</span><b class="${m.wet > 0.3 ? 'bad' : ''}">${pct(m.wet)}</b></div><div class="sum">${icon('warm')}<span>체감 온도</span>${deg(m.feels)}</div></div><p class="why">${l.why}</p>${past(m)}${l.v.pl.map((p) => [p.name, bonds(p.bond)] as const).filter(([, b]) => b).map(([n, b]) => `<h4>${n.replace(/[&<>"]/g, '')}님과 함께한 일</h4><div class="deeds">${b}</div>`).join('')}</section>
    <section class="mid">${doll(l)}${life(l)}</section>
    <section class="pane right"><h4>상처와 병</h4>${sores(m, ills, l.part)}${ills.length ? ills.map((k) => { const cure = m.bag.findIndex((s) => s && ITEMS[s.k]!.cures?.includes(k as never)); return `<div class="ill">${icon(k)}<p><b>${ILLS[k]?.[0]}</b>${ILLS[k]?.[1]}</p>${cure >= 0 ? `<button data-cure="${cure}" data-name="${ITEMS[m.bag[cure]!.k]!.name}">${thing(m.bag[cure]!.k)}</button>` : ''}</div>`; }).join('') : ''}
    <h4>달성한 업적</h4><div class="deeds">${Object.entries(DEEDS).map(([k, d]) => { const n = m.deeds[k] ?? 0; return `<div class="slot ${n >= d.n ? 'done' : 'none'}" data-name="${d.name}${n < d.n && d.n > 1 ? ` ${n}/${d.n}` : ''}">${icon(d.icon)}</div>`; }).join('')}</div></section>`;
}
/** What two have done together, most telling first. */
const bonds = (b: Record<string, number>) => Object.entries(BONDS).filter(([k, d]) => (b[k] ?? 0) >= d.from).map(([k, d]) => `<div class="slot done" data-name="${d.name} ${b[k]}${d.unit}">${icon(d.icon)}</div>`).join('');
/** A friend's body, as close as one's own: what ails them and what in the pack would help. */
export function matePage(v: View, p: View['pl'][number], part = ''): string {
  const row = (k: string, name: string, n: number) => `<div class="need-row ${n < 25 ? 'low' : ''}">${icon(k)}<span>${name}</span>${bar(n / 100)}<b>${n}%</b></div>`, [warm, rest, water, food] = p.body4 as [number, number, number, number], bag = v.me.bag, eats = bag.map((s, i) => [s, i] as const).filter(([s]) => s && ITEMS[s.k]!.eat), done = bonds(p.bond);
  return `<div class="side mate"><div class="head"><h3>${p.name.replace(/[&<>"]/g, '')}</h3></div>${row('hp', '생명력', p.hp)}${row('warm', '체온', warm)}${row('rest', '기운', rest)}${row('thirst', '목마름', water)}${row('food', '배고픔', food)}${done ? `<h4>함께한 일</h4><div class="deeds">${done}</div>` : ''}</div>
  <div class="side mate"><h4>상처와 병</h4>${sores({ hurts: p.hurts, bound: p.bound, bag }, p.wounds, part, 'care')}${p.wounds.map((k) => { const cure = bag.findIndex((s) => s && ITEMS[s.k]!.cures?.includes(k as never)); return `<div class="ill">${icon(k)}<p><b>${ILLS[k]?.[0]}</b>${ILLS[k]?.[1]}</p>${cure >= 0 ? `<button data-care="${cure}" data-name="${ITEMS[bag[cure]!.k]!.name}">${thing(bag[cure]!.k)}</button>` : ''}</div>`; }).join('')}
  <h4>먹여 주기</h4>${eats.length ? `<div class="grid feed">${eats.map(([s, i]) => `<div class="slot" data-care="${i}" data-src="bag" data-i="${i}">${thing(s!.k)}${s!.n > 1 ? `<b>${s!.n}</b>` : ''}</div>`).join('')}</div>` : '<p class="empty">먹을 것 없음</p>'}</div>`;
}
function wearPage(l: Leaf): string {
  const m = l.v.me, w = Object.values(m.wear).filter((s): s is Stack => !!s).map((s) => ITEMS[s.k]!.wear!), sum = (f: (x: NonNullable<Item['wear']>) => number | undefined) => w.reduce((s, x) => s + (f(x) ?? 0), 0), spot = l.spot.slot, on = l.spot.src === 'wear' ? m.wear[spot] : m.bag[l.spot.i], spare = m.bag.map((s, i) => [s, i] as const).filter(([s]) => s && ITEMS[s.k]!.wear?.slot === spot);
  const put = (from: number, to: number) => PLACES.slice(from, to).map(([k, ic, name]) => { const s = m.wear[k]; return `<div class="cell ${s ? '' : 'none'} ${spot === k ? 'on' : ''}" data-wear="${k}" data-name="${name}${s ? `. ${ITEMS[s.k]!.name}` : ''}">${s ? thing(s.k) : icon(ic)}<small><span></span><span>${s ? '' : name}</span></small>${s?.d !== undefined ? gauge(s.d) : ''}</div>`; }).join('');
  return `<section class="pane"><div class="spares">${spare.map(([s, i]) => cell(l, s, i, l.spot.src === 'bag' && l.spot.i === i)).join('') || '<p class="empty">갈아입을 옷 없음</p>'}</div>
    <div class="air"><div>${icon('warm')}<span>따뜻함</span><b>${signed(Math.round(sum((x) => x.warm) * 10) / 10)}도</b></div><div>${icon('rain')}<span>비 막이</span><b>${pct(Math.min(0.85, sum((x) => x.dry)))}</b></div><div>${icon('hp')}<span>막아냄</span><b>${pct(sum((x) => x.guard))}</b></div><div>${icon('boots')}<span>이동 속도</span><b>+${pct(sum((x) => x.speed))}</b></div><div>${icon('feather')}<span>조용함</span><b>${pct(sum((x) => x.quiet))}</b></div></div></section>
    <section class="mid dressed"><div class="places">${put(0, 4)}</div>${doll(l)}<div class="places">${put(4, 7)}</div></section>${closeUp(l, on, l.spot.src)}`;
}
function bagPage(l: Leaf): string {
  const m = l.v.me, all = m.bag.map((s, i) => [s, i] as const), list = l.cat === 'all' ? all : all.filter(([s]) => s && isIn(s.k, l.cat)), kg = weight(list.map(([s]) => s)), reek = scent(m.bag);
  return `<nav class="cats">${CATS.map(([k, ic, name]) => `<button data-cat="${k}" class="${k === l.cat ? 'on' : ''}" data-name="${name}">${brushed(ic)}</button>`).join('')}</nav>
    <section class="pack"><h4>${CATS.find(([k]) => k === l.cat)![2]}<span class="kg">${brushed('heavy')}${kg.toFixed(1)}kg</span></h4><div class="cells">${list.map(([s, i]) => cell(l, s, i, l.spot.src === 'bag' && l.spot.i === i)).join('')}${l.cat === 'all' ? '' : '<div class="cell void"></div>'.repeat(Math.max(0, 36 - list.length))}</div><div class="foot"><button data-sort>정리하기</button>${HOLD()}${reek > 0.15 ? `<span class="${reek > 0.6 ? 'bad' : ''}" data-name="날고기와 생가죽 냄새가 먼 맹수를 부름">${icon('meat')}냄새 ${pct(reek)}</span>` : ''}</div></section>${closeUp(l, m.bag[l.spot.i], 'bag')}`;
}
function makePage(l: Leaf): string {
  const list = makings(l), x = list.find((q) => q.key === l.pick), m = l.v.me, it = x && (l.page === 'build' ? BUILDS[x.k]! : ITEMS[x.k]!), fails = x?.r ? spoils(m, x.r, l.diff) : 0, line = (ok: boolean, ic: string, text: string) => `<div class="req ${ok ? '' : 'short'}">${thing(ic)}<span>${text}</span></div>`;
  return `<nav class="cats">${(l.page === 'make' ? GROUPS : SITES).map(([k, ic, name]) => `<button data-tab="${k}" class="${k === l.group ? 'on' : ''}" data-name="${name}">${brushed(ic)}</button>`).join('')}</nav>
    <section class="plans">${list.map((q) => `<button class="plan ${q.key === l.pick ? 'on' : ''} ${ready(l, q) ? '' : 'cold'}" data-make="${q.key}">${thing(q.k)}<span>${(l.page === 'build' ? BUILDS[q.k]! : ITEMS[q.k]!).name}${(q.r?.n ?? 1) > 1 ? ` ×${q.r!.n}` : ''}</span>${((k) => (k ? `<i class="by" data-name="${ITEMS[k]!.name}">${thing(k)}</i>` : ''))(byWhat(list, q))}</button>`).join('') || '<p class="empty">재료를 모으면 제작법 공개</p>'}</section>
    ${x ? `<section class="show"><h3>${it!.name}${(x.r?.n ?? 1) * (x.r ? l.times : 1) > 1 ? ` ×${(x.r?.n ?? 1) * l.times}` : ''}</h3><div class="big">${thing(x.k)}</div><p class="about">${ABOUT[x.k] ?? ''}</p>${l.page === 'make' ? chips(effects(ITEMS[x.k]!)) : ''}</section><section class="reqs"><h4>필요한 것</h4>${Object.entries(x.in).map(([k, n]) => { const c = own(l, k, !x.r), lie = c - count(m.bag, k), all = n * (x.r ? l.times : 1); return line(c >= all, k, `${Math.min(c, 99)}/${all} ${ITEMS[k]!.name}${lie ? ` (바닥 ${lie})` : ''}`); }).join('')}${x.r?.tool ? line(m.bag.some((s) => s && ITEMS[s.k]!.tool?.kind === x.r!.tool), ...TOOLS[x.r.tool]!) : ''}${x.r?.at ? line(l.near(x.r.at), ...NEAR[x.r.at]!) : ''}
      <p class="odds">걸리는 시간 <b>${hours((x.r ? (rests(x.r) ? simmers(x.r, l.times) : x.r.secs * l.times) : BUILDS[x.k]!.secs) * quick(m, x.r ? skillFor(x.r) : 'craft') / SECONDS_PER_HOUR)}</b></p>${fails > 0.005 ? `<p class="odds">성공 확률 <b>${pct(1 - fails)}</b></p>` : ''}<div class="do">${x.r && most(l, x.in) > 1 ? `<span class="times"><button data-n="-1">−</button><b>${l.times}</b><button data-n="1">+</button></span>` : ''}<button data-go class="${ready(l, x) ? '' : 'cold'}">${l.page === 'build' ? '지을 곳 고르기' : x.r && rests(x.r) ? '불에 올리기' : '만들기'}</button></div></section>` : ''}`;
}
function knowPage(l: Leaf): string {
  const m = l.v.me, k = l.perk, p = PERKS[k]!, need = `${p.need[0] === 'all' ? '모든 솜씨를 더해' : SKILLS[p.need[0]]} ${p.need[1]}단계`;
  return `<section class="pane trades">${(Object.keys(SKILLS) as Skill[]).map((s) => { const n = level(m, s), a = SKILL.xp[n - 1] ?? 0, b = SKILL.xp[n], f = b ? ((m.skill[s] ?? 0) - a) / (b - a) : 1; return `<div data-name="${SKILL.fail[s] ? `실패할 확률 ${pct(slip(m, s, l.diff))}` : '단계가 오를수록 명중률 증가'}">${icon(SKILLICON[s])}<span>${SKILLS[s]}</span><em>${SKILL.xp.map((_, i) => `<i style="--f:${i < n ? 1 : i === n ? f : 0}"></i>`).join('')}</em></div>`; }).join('')}<p class="tell">직접 해 보기와 책 읽기로 상승</p></section>
    <section class="tree"><h4>익힌 요령<span><b>${m.perks.length}</b> / ${Object.keys(PERKS).length}</span></h4><div class="lines">${LINES.map((name, i) => `<div class="line"><h5>${name}</h5>${Object.entries(PERKS).filter(([, q]) => q.line === i).map(([q, d]) => { return `<button class="perk ${knows(m, q) ? 'known' : 'shut'} ${q === k ? 'on' : ''}" data-perk="${q}" data-name="${d.name}">${icon(d.icon)}</button>`; }).join('')}</div>`).join('')}</div>
    <div class="lore"><div><h3>${p.name}</h3><p>${p.tell}</p><p class="tell">${knows(m, k) ? '익힘' : `${need}에 저절로 익힘. 지금 ${reached(m, k)}단계`}</p></div></div></section>`;
}

/** What a day is told by: the counts shown as marks. */
const COUNTS: [string, string, string, (n: number) => string][] = [['km', 'boots', '걸은 거리', (n) => `${n.toFixed(1)}km`], ['box', 'open', '열어 본 상자', (n) => `${n}곳`], ['made', 'bench', '만든 물건', (n) => `${n}개`], ['kill', 'spear', '사냥', (n) => `${n}마리`], ['fish', 'fish', '낚은 물고기', (n) => `${n}마리`], ['read', 'book', '읽은 책', (n) => `${n}권`]];
/** What happened, a line for each kind of thing. */
const TOLD: [string, string, string, (k: string) => string | undefined, boolean][] = [['to', 'flag', '처음 간 곳', (k) => REGIONS.find((r) => r.id === k)?.name, false], ['built', 'house', '지은 것', (k) => BUILDS[k]?.name, true], ['kill', 'spear', '잡은 짐승', (k) => MOBS[k]?.name, true], ['hurt', 'bleed', '나를 다치게 한 짐승', (k) => MOBS[k]?.name, true]];
function daysPage(l: Leaf): string {
  const list = [...l.days].reverse(), d = list.find((q) => q.day === l.dayAt) ?? list[0], today = Math.floor(l.hour / 24) + 1; if (!d) return '<section class="pane"><p class="empty">아직 적힌 것 없음</p></section>'; const pic = l.picture(d.day), far = Math.max(1, ...list.map((q) => q.n.km ?? 0)), sum = (k: string) => list.reduce((s, q) => s + (q.n[k] ?? 0), 0), big = (n: Record<string, number>) => COUNTS.map(([k, ic, name, f]) => `<div class="${n[k] ? '' : 'none'}">${icon(ic)}<b>${f(n[k] ?? 0)}</b><span>${name}</span></div>`).join('');
  const lines = TOLD.map(([k, ic, name, of, many]) => { const w = Object.entries(d.n).filter(([q]) => q.startsWith(`${k}:`)).map(([q, n]) => { const t = of(q.slice(k.length + 1)); return t && `${t}${many && n > 1 ? ` ${n}` : ''}`; }).filter(Boolean); return w.length ? `<p>${icon(ic)}<b>${name}</b><span>${w.join(', ')}</span></p>` : ''; }).join('') + (d.n.fell ? `<p>${icon('help')}<b>쓰러짐</b><span>${d.n.fell}번</span></p>` : '');
  return `<section class="dates">${list.map((q) => `<button data-day="${q.day}" class="${q === d ? 'on' : ''}"><b>${q.day}일</b>${bar((q.n.km ?? 0) / far)}<span>${['fell', 'hurt', 'kill', 'to', 'built'].filter((k) => q.n[k] || Object.keys(q.n).some((n) => n.startsWith(`${k}:`))).slice(0, 3).map((k) => icon({ fell: 'help', hurt: 'bleed', kill: 'spear', to: 'flag', built: 'house' }[k]!)).join('')}</span></button>`).join('')}</section>
    <section class="drawn"><h3>${d.day}일${d.day === today ? '<em>오늘</em>' : ''}</h3>${pic ? `<figure><img src="${pic.url}" alt=""><figcaption>${esc(pic.line)}</figcaption></figure>` : `<figure class="bare"><figcaption>${d.day === today ? '아직 그린 것 없음' : '그린 것 없음'}</figcaption></figure>`}<div class="so-far"><b>지금까지</b>${COUNTS.map(([k, ic, name, f]) => `<span data-name="${name}">${icon(ic)}${f(sum(k))}</span>`).join('')}</div></section>
    <section class="day-of"><div class="counts">${big(d.n)}</div><div class="told">${lines || '<p class="empty">조용한 하루</p>'}</div></section>`;
}
/** What the sheet for lighting a fire is drawn from. */
export interface Hearth { fuel: number; chance: number; wind: number; rain: number; wet: number; resin: number; tool: number; pitch: boolean; ember: number; lit: boolean; /** fuel picked to go in, by kind */ add: Record<string, number> }
/** What can burn in a pack, but for tinder and books, one entry a kind. */
export const burnable = (bag: Bag) => [...new Set(bag.flatMap((s) => (s && ITEMS[s.k]!.fuel && !ITEMS[s.k]!.book && s.k !== 'fibre' ? [s.k] : [])))];
/** Hours the picked fuel burns. */
const heat = (f: Pick<Hearth, 'add' | 'ember'>) => Object.entries(f.add).reduce((s, [k, n]) => s + ITEMS[k]!.fuel! * f.ember * n, 0);
/** Whether one more of `k` can be picked. */
export const another = (bag: Bag, f: Hearth, k: string) => (f.add[k] ?? 0) < count(bag, k) && f.fuel + heat(f) + ITEMS[k]!.fuel! * f.ember <= FIRE.max + 1e-6;
/** The fuel at hand to pick from. Nothing leaves the pack before it is confirmed. */
function pile(v: View, f: Hearth) {
  const bag = v.me.bag, more = heat(f), w = (n: number) => clamp(n / FIRE.max) * 100;
  return `<div><h4>땔감<span>${hours(f.fuel + more)} / ${FIRE.max}시간</span></h4><u class="burn"><i style="width:${w(f.fuel)}%"></i><i class="more" style="width:${w(more)}%"></i></u><div class="fuels">${burnable(bag).map((k) => { const n = f.add[k] ?? 0; return `<div class="${n ? 'on' : ''}"><button data-fuel="${k}" class="${another(bag, f, k) ? '' : 'cold'}">${thing(k)}<span>${ITEMS[k]!.name} ${count(bag, k)}</span><b>+${hours(ITEMS[k]!.fuel! * f.ember)}</b></button><button data-less="${k}" class="${n ? '' : 'cold'}">−</button><em>${n}</em><button data-fuel="${k}" class="${another(bag, f, k) ? '' : 'cold'}">+</button></div>`; }).join('') || '<p class="empty">넣을 땔감 없음</p>'}</div></div>`;
}
/** Laying and lighting a fire: what strikes the spark, what feeds it, and what the odds are made of. */
export function hearthPage(v: View, f: Hearth): string {
  const more = heat(f), bag = v.me.bag, tools = bag.map((s, i) => [s, i] as const).filter(([s]) => s && ITEMS[s.k]!.tool?.kind === 'fire'), tinder = count(bag, 'fibre'), pitch = count(bag, 'resin'), why = (ic: string, name: string, n: number) => (Math.abs(n) >= 0.005 ? `<div>${icon(ic)}<span>${name}</span><b class="${n < 0 ? 'bad' : ''}">${n > 0 ? '+' : '−'}${pct(Math.abs(n))}</b></div>` : ''), can = tools.length > 0 && tinder >= FIRE.tinder && f.fuel + more > 0;
  if (f.lit) return `<div class="hearth feed">${pile(v, f)}<div class="odd"><h3>땔감 넣기</h3><strong>${hours(f.fuel + more, true)}</strong><span>${more ? `지금 ${hours(f.fuel, true)}, 넣으면 +${hours(more)}` : '남은 시간'}</span><button data-kindle class="${more ? '' : 'cold'}">넣기<kbd>E</kbd></button></div></div>`;
  return `<div class="hearth"><div><h4>불씨</h4><div class="cells">${tools.map(([s, i]) => `<div class="cell ${i === f.tool ? 'on' : ''}" data-tool="${i}" data-name="${ITEMS[s!.k]!.name}">${thing(s!.k)}<small><span>${s!.d === undefined ? '' : pct(s!.d)}</span></small></div>`).join('') || `<p class="lack">${thing('drill')}불피우개 필요</p>`}</div>
    <h4>부싯깃</h4><div class="req ${tinder < FIRE.tinder ? 'short' : ''}">${thing('fibre')}<span>${ITEMS.fibre!.name} ${tinder}/${FIRE.tinder}</span></div>${pitch ? `<button class="toggle ${f.pitch ? 'on' : ''}" data-pitch>${thing('resin')}<span>송진 넣기</span><b>${pitch}</b></button>` : ''}</div>
    <div class="odd"><h3>불 피우기</h3><strong class="${f.chance < 0.4 ? 'bad' : ''}">${tools.length ? pct(f.chance) : '0%'}</strong><span>붙을 확률</span><div class="air">${why('storm', '바람', -f.wind)}${why('rain', '비와 안개', -f.rain)}${why('wet', '젖은 손', -f.wet)}${why('fire', '송진', f.resin) || ''}${f.wind + f.rain + f.wet + f.resin < 0.005 ? '<p>방해하는 것 없음</p>' : ''}</div><button data-kindle class="${can ? '' : 'cold'}">불 붙이기<kbd>E</kbd></button></div>
    ${pile(v, f)}</div>`;
}
/** What the dog can be sent after: its mark and its name. */
export const SCENTS: Record<string, [string, string]> = { game: ['meat', '사냥감'], herb: ['herb', '톱풀'], berry: ['berry', '산딸기'], mushroom: ['mushroom', '버섯'], moss: ['moss', '이끼'], nest: ['egg', '새 둥지'], goods: ['letter', '묻히거나 버려진 물건'] };
/** The dog: how full she is, what to feed her and what to have her find. */
export function dogPage(v: View): string {
  const bag = v.me.bag, left = v.dog.full * DOG.full, foods = Object.keys(DOG.likes).filter((k) => count(bag, k)).sort((a, b) => DOG.likes[a]! - DOG.likes[b]!), w = (n: number) => clamp(n / DOG.full) * 100;
  return `<div class="hearth pup"><div class="odd"><h3>보리</h3>${icon('dog')}<h4>포만감<span class="${left ? '' : 'bad'}">${left ? hours(left) : '배고픔'}</span></h4><u class="burn"><i style="width:${w(left)}%"></i></u></div>
    <div><h4>먹이</h4><div class="fuels">${foods.map((k) => `<div><button data-feed="${k}">${thing(k)}<span>${ITEMS[k]!.name} ${count(bag, k)}</span><b>+${hours(Math.min(DOG.likes[k]!, DOG.full - left))}</b></button></div>`).join('') || '<p class="empty">줄 먹이 없음</p>'}</div></div>
    <div><h4>냄새 맡기기</h4><div class="fuels">${Object.entries(SCENTS).map(([k, [ic, name]]) => { const by = smells(bag, k); return `<div><button data-seek="${k}" class="${by && left ? '' : 'cold'}" data-name="${by ? '' : `${DOG.scents[k]!.map((q) => ITEMS[q]!.name).slice(0, 3).join(', ')} 필요`}">${thing(by ?? ic)}<span>${name}</span></button></div>`; }).join('')}</div></div></div>`;
}
/** The row over every page: its name, the load carried, and the way to the other pages. */
export function head(l: Pick<Leaf, 'v' | 'page'>): string { const m = l.v.me, lift = carry(m), kg = weight(m.bag); return `<header><div class="ttl"><h2>${PAGES.find(([k]) => k === l.page)![2]}</h2><div class="load ${kg > lift.free ? 'over' : ''}" data-name="${lift.free}kg 초과 시 느려짐">${brushed('heavy')}<u><i style="width:${Math.min(100, kg / lift.max * 100)}%"></i><s style="left:${lift.free / lift.max * 100}%"></s></u><span>${kg.toFixed(1)} / ${lift.free}kg</span></div></div><nav class="pages">${PAGES.map(([k, ic, name]) => `<button data-page="${k}" class="${k === l.page ? 'on' : ''}" data-name="${name}">${brushed(ic)}</button>`).join('')}</nav><button class="shut-book" data-close>닫기<kbd>${l.page === 'map' ? 'M' : 'Tab'}</kbd></button></header>`; }
/** The whole book, open at one page. */
export function draw(l: Leaf): string { return `${head(l)}<main class="p-${l.page}">${{ self: selfPage, wear: wearPage, bag: bagPage, make: makePage, build: makePage, know: knowPage, days: daysPage, map: () => '' }[l.page](l)}</main>`; }
