// The full screens behind the Tab key: body, clothes, pack, making, building, know-how. Each is a page of one book,
// laid out as survival games do: what there is on the left, the thing itself in the middle, what it needs or does on the right.
import { count, has, weight, type Stack } from '../sim/bag.ts';
import { BONDS, BUILDS, DEEDS, HOTBAR, ITEMS, LINES, PARTS_OF_BODY, PERKS, RECIPES, SKILL, SKILLS, type Item, type Part, type Recipe, type Skill, type Slot } from '../sim/data.ts';
import { bars, carry, knows, level, levels, points, scent, scraps, slip, spoils } from '../sim/skills.ts';
import { FEATS, TRAITS, WORKS } from '../sim/person.ts';
import { clamp } from '../sim/rng.ts';
import { brushed, icon } from './icons.ts';
import type { View } from './ui.ts';

export type PageId = 'self' | 'wear' | 'bag' | 'make' | 'build' | 'know' | 'map';
export const PAGES: [PageId, string, string][] = [['self', 'person', '몸 상태'], ['wear', 'coat', '옷'], ['bag', 'bag', '가방'], ['make', 'axe', '만들기'], ['build', 'house', '짓기'], ['know', 'hand', '솜씨'], ['map', 'flag', '지도']];
/** The parts of the pack. */
const CATS: [string, string, string][] = [['all', 'bag', '모두'], ['fire', 'fire', '불 피우기'], ['food', 'food', '먹을 것'], ['care', 'bandage', '치료'], ['wear', 'coat', '옷'], ['tool', 'axe', '도구'], ['stuff', 'log', '재료']];
export const GROUPS: [string, string, string][] = [['basic', 'rope', '기본'], ['tool', 'axe', '도구'], ['food', 'soup', '음식'], ['care', 'bandage', '치료'], ['wear', 'coat', '옷']];
const PLACES: [Slot, string, string][] = [['head', 'wool_hat', '머리'], ['body', 'coat', '겉옷'], ['under', 'sweater', '속옷'], ['hands', 'mitts', '손'], ['legs', 'trousers', '다리'], ['feet', 'boots', '발'], ['back', 'frame', '등']];
const SKILLICON: Record<Skill, string> = { wood: 'axe', mine: 'pick', forage: 'berry', hunt: 'spear', fish: 'rod', cook: 'stew', craft: 'bench', farm: 'barley', fire: 'fire', bow: 'bow', gun: 'rifle' };
const TOOLS: Record<string, [string, string]> = { knife: ['knife', '칼'], axe: ['axe', '도끼'], pick: ['pick', '곡괭이'], fire: ['drill', '불피우개'], dig: ['shovel', '삽'] }, NEAR: Record<string, [string, string]> = { fire: ['fire', '타오르는 불'], bench: ['bench', '작업대'], kiln: ['kiln', '가마'] };
const ILLS: Record<string, [string, string]> = { bleed: ['출혈', '붕대로 지혈'], sprain: ['삔 발목', '부목을 대면 빨리 회복'], infect: ['덧난 상처', '이끼 붕대나 톱풀 차로 치료'], poison: ['배탈', '톱풀 차나 충분한 휴식 필요'] };
export const FINE = ['', '잘 만든 ', '빼어난 '];

/** Which part of the pack a thing belongs to. */
export function partOf(k: string): string { const it: Item = ITEMS[k]!, t = it.tool?.kind; return it.book ? 'stuff' : it.eat ? 'food' : it.cures ? 'care' : it.wear ? 'wear' : t === 'fire' || it.fuel ? 'fire' : it.tool || it.tip !== undefined || k === 'round' ? 'tool' : 'stuff'; }
/** How sound a thing is, 0 to 1: its wear, or how fresh it is. */
export const soundness = (s: Stack, hour: number) => (s.d !== undefined ? s.d : s.t !== undefined && ITEMS[s.k]!.keeps ? clamp((s.t - hour) / ITEMS[s.k]!.keeps!) : 1);

/** Everything a page is drawn from. */
export interface Leaf { v: View; hour: number; diff: string; page: PageId; cat: string; group: string; pick: string; times: number; perk: string; spot: { src: 'bag' | 'wear'; i: number; slot: Slot }; known: Set<string>; near(at: Recipe['at']): boolean; doll: string; why: string; air: { temp: number; wind: number } }
export interface Making { key: string; k: string; in: Record<string, number>; r?: Recipe }

/** What can be made or built, as far as its materials have been seen. */
export function makings(l: Pick<Leaf, 'page' | 'group' | 'known'>): Making[] { const all: Making[] = l.page === 'build' ? Object.entries(BUILDS).map(([k, b]) => ({ key: `b${k}`, k, in: b.in })) : RECIPES.map((r, i) => ({ key: `r${i}`, k: r.out, in: r.in, r })).filter((x) => x.r.group === l.group); return all.filter((x) => Object.keys(x.in).some((q) => l.known.has(q)) || l.known.has(x.k)); }
export const most = (l: Pick<Leaf, 'v'>, need: Record<string, number>) => Math.min(20, ...Object.entries(need).map(([k, n]) => Math.floor(own(l, k) / n)));
/** How many there are to work with; for building, logs on the ground close by count too. */
const own = (l: Pick<Leaf, 'v'>, k: string, build = false) => count(l.v.me.bag, k) + (build && k === 'log' ? l.v.me.logs : 0);
export const ready = (l: Pick<Leaf, 'v' | 'near'>, x: { in: Record<string, number>; r?: Recipe }) => (x.r ? has(l.v.me.bag, x.in) : Object.entries(x.in).every(([k, n]) => own(l, k, true) >= n)) && (!x.r || (l.near(x.r.at) && (!x.r.tool || l.v.me.bag.some((s) => s && ITEMS[s.k]!.tool?.kind === x.r!.tool))));

const pct = (v: number) => `${Math.round(v * 100)}%`, signed = (n: number, unit = '') => `${n > 0 ? '+' : ''}${n}${unit}`, bar = (v: number, cls = '') => `<u class="${cls}"><i style="width:${clamp(v) * 100}%"></i></u>`;
/** What a thing does, as pictures with a number and a word each. */
export function effects(it: Item): [string, string, string][] {
  const q: [string, string, string][] = [], e = it.eat, w = it.wear; if (e) { if (e.food) q.push(['food', signed(e.food), '배고픔']); if (e.water) q.push(['thirst', signed(e.water), '목마름']); if (e.warm) q.push(['warm', signed(e.warm), '체온']); if (e.rest) q.push(['rest', signed(e.rest), '기운']); if (e.sick) q.push(['poison', pct(e.sick), '배탈 날 확률']); }
  for (const c of it.cures ?? []) q.push([c, '', `${ILLS[c]?.[0] ?? '상처'} 치료`]); if (w) { if (w.warm) q.push(['warm', signed(w.warm, '도'), '따뜻함']); if (w.dry) q.push(['rain', pct(w.dry), '비 막이']); if (w.guard) q.push(['hp', pct(w.guard), '막아냄']); if (w.carry) q.push(['heavy', `+${w.carry}kg`, '더 드는 무게']); if (w.quiet) q.push(['boots', pct(w.quiet), '조용함']); }
  if (it.tool && it.tool.hurt > 6) q.push(['spear', String(it.tool.hurt), '세기']); if (it.tip) q.push(['spear', `+${it.tip}`, '화살 세기']); if (it.book) q.push([SKILLICON[it.book], '+', `${SKILLS[it.book]} 솜씨`]); if (it.fuel) q.push(['fire', it.fuel < 1 ? `${Math.round(it.fuel * 60)}분` : `${it.fuel}시간`, '타는 시간']); if (it.luck) q.push(['clover', '+', '행운']); return q;
}
const chips = (l: [string, string, string][]) => (l.length ? `<div class="chips">${l.map(([ic, v, t]) => `<span data-name="${t}">${icon(ic)}${v}</span>`).join('')}</div>` : '');
/** One square of the pack: how many, how sound, how heavy. */
function cell(l: Leaf, s: Stack | null | undefined, i: number, on: boolean): string {
  if (!s) return `<div class="cell${i < HOTBAR && i >= 0 ? ' quick' : ''}" data-src="bag" data-i="${i}"></div>`; const it = ITEMS[s.k]!, w = soundness(s, l.hour), worn = s.d !== undefined || (s.t !== undefined && !!it.keeps);
  return `<div class="cell${on ? ' on' : ''}${i < HOTBAR ? ' quick' : ''}${s.q ? ` q${s.q}` : ''}${it.rare ? ' rare' : ''}" data-src="bag" data-i="${i}">${icon(s.k)}${s.n > 1 ? `<b>${s.n}</b>` : ''}<small><span class="${w < 0.25 ? 'bad' : ''}">${worn ? pct(w) : ''}</span><span>${(it.kg * s.n).toFixed(1)}</span></small></div>`;
}
/** The thing itself, large, with all that can be done with it. */
function closeUp(l: Leaf, s: Stack | null | undefined, src: 'bag' | 'wear'): string {
  if (!s) return '<div class="near"></div>'; const it = ITEMS[s.k]!, w = soundness(s, l.hour), left = s.t !== undefined && it.keeps ? s.t - l.hour : null, fix = it.tool?.fix ?? it.wear?.fix, bits = scraps(s, l.v.me), use = src === 'wear' ? '벗기' : it.wear ? '입기' : it.eat ? ((it.eat.water ?? 0) > (it.eat.food ?? 0) ? '마시기' : '먹기') : it.cures ? '치료하기' : it.book || s.k === 'letter' ? '읽기' : l.spot.i === l.v.me.sel ? '' : '손에 들기', into = [...new Set([...RECIPES.filter((r) => s.k in r.in).map((r) => r.out), ...Object.entries(BUILDS).filter(([, b]) => s.k in b.in).map(([k]) => k)])].slice(0, 9);
  return `<div class="near"><h3 class="${s.q || it.rare ? 'fine' : ''}">${FINE[s.q ?? 0]}${it.name}</h3><p class="tell">${left !== null ? (left < 0 ? '<span class="bad">상함. 먹으면 배탈</span>' : left < 24 ? `${Math.ceil(left)}시간 뒤 상함` : `${Math.floor(left / 24)}일 이상 보관`) : s.d !== undefined && s.d < 0.25 ? '<span class="bad">곧 망가짐. 수리 필요</span>' : ''}</p><div class="big">${icon(s.k)}</div>
    <div class="facts">${s.d !== undefined || left !== null ? `<span>상태 ${pct(w)}</span>` : ''}<span>무게 ${(it.kg * s.n).toFixed(1)}kg</span>${s.n > 1 ? `<span>${s.n}개</span>` : ''}</div>${chips(effects(it))}${into.length ? `<div class="into"><em>쓰임</em>${into.map((k) => `<span data-name="${(ITEMS[k] ?? BUILDS[k])!.name}">${icon(k)}</span>`).join('')}</div>` : ''}
    <div class="acts">${use ? `<button data-act="use">${use}</button>` : ''}${fix && s.d !== undefined && s.d < 0.95 && src === 'bag' ? `<button data-act="fix" class="${count(l.v.me.bag, fix) ? '' : 'cold'}" data-name="${ITEMS[fix]!.name} 1개 사용">고치기${icon(fix)}</button>` : ''}${bits && src === 'bag' ? `<button data-act="tear" data-name="${ITEMS[bits[0]]!.name} ${bits[1]}개 획득, 이 물건은 사라짐">뜯기${icon(bits[0])}</button>` : ''}${src === 'bag' ? `<button data-act="drop">내려놓기</button>${s.n > 1 ? '<button data-act="half">절반만</button>' : ''}` : ''}</div></div>`;
}
const doll = (l: Leaf) => `<div class="doll">${l.doll ? `<img src="${l.doll}" alt="" draggable="false">` : ''}</div>`;
const life = (l: Leaf) => { const v = l.v.me.body.hp / 100; return `<div class="hpbar ${v < 0.25 ? 'low' : ''}" data-tip="hp">${brushed('help')}${bar(v)}<b>${pct(v)}</b></div>`; };

const LIMBS: [Part, string][] = [['head', 'M50 5c8 0 12 7 12 15s-5 15-12 15-12-7-12-15 4-15 12-15Z'], ['body', 'M35 41c7-3 23-3 30 0l4 7-3 26 3 31c-11 5-27 5-38 0l3-31-3-26Z'], ['armR', 'M30 43c-6 2-8 8-9 15l-4 27-6 24c-1 5 5 7 7 3l9-25 6-26Z'], ['armL', 'M70 43c6 2 8 8 9 15l4 27 6 24c1 5-5 7-7 3l-9-25-6-26Z'], ['legR', 'M31 109c5 3 12 4 17 4l-2 38-2 45c-1 4-10 5-12 1l-1-45Z'], ['legL', 'M69 109c-5 3-12 4-17 4l2 38 2 45c1 4 10 5 12 1l1-45Z']];
/** Where it hurts, on a body facing the reader, and what that does. */
function sores(m: Pick<Leaf['v']['me'], 'hurts' | 'bound' | 'bag'>, wound: boolean, use = 'cure'): string {
  const list = (Object.entries(m.hurts) as [Part, number][]).filter(([, v]) => v > 0.005).sort((a, b) => b[1] - a[1]), cure = m.bag.findIndex((s) => s && ITEMS[s.k]!.cures?.includes('bleed')), open = list.some(([k]) => !m.bound.includes(k));
  return `<div class="sores"><svg viewBox="0 0 100 202">${LIMBS.map(([k, d]) => { const v = m.hurts[k] ?? 0, on = m.bound.includes(k); return `<path d="${d}" class="${v > 0.005 ? 'hurt' : ''} ${on ? 'bound' : ''}" style="--v:${v.toFixed(2)}" data-name="${PARTS_OF_BODY[k].name}${v > 0.005 ? ` ${pct(v)}. ${PARTS_OF_BODY[k].tell}` : ''}"/>`; }).join('')}</svg>
    <div>${list.length ? list.slice(0, 4).map(([k, v]) => `<p><b>${PARTS_OF_BODY[k].name} <span>${pct(v)}</span></b>${m.bound.includes(k) ? '붕대 감음' : PARTS_OF_BODY[k].tell}</p>`).join('') + (open && cure >= 0 ? `<button data-${use}="${cure}" data-name="가장 심한 부위에 사용">${icon(m.bag[cure]!.k)}붕대 감기</button>` : '') : wound ? '' : '<p>다친 곳 없음</p>'}</div></div>`;
}
/** Who the player was before the island, as pictures. */
const past = (m: Leaf['v']['me']) => { const w = WORKS[m.made.work]!, l: [string, string, string][] = [[w.icon, w.name, m.made.work === 'none' ? '' : w.tell], ...m.made.traits.map((k): [string, string, string] => [TRAITS[k]!.icon, TRAITS[k]!.name, TRAITS[k]!.tell]), ...m.made.feats.map((k): [string, string, string] => [FEATS[k]!.icon, FEATS[k]!.name, FEATS[k]!.tell])]; return `<div class="past">${l.map(([ic, n, t]) => `<span data-name="${n}${t ? `. ${t}` : ''}">${icon(ic)}</span>`).join('')}</div>`; };
function selfPage(l: Leaf): string {
  const m = l.v.me, b = m.body, warm = Object.values(m.wear).reduce((s, w) => s + (w ? ITEMS[w.k]!.wear!.warm : 0), 0), ills = Object.entries(m.wounds).filter(([, v]) => v > 0).map(([k]) => k), row = (k: string, name: string, v: number) => `<div class="need-row ${v < 25 ? 'low' : ''}" data-tip="${k}">${icon(k)}<span>${name}</span>${bar(v / 100)}<b>${Math.round(v)}%</b></div>`, deg = (n: number) => `<b class="${n < 0 ? 'bad' : ''}">${signed(Math.round(n))}도</b>`;
  return `<section class="pane">${row('warm', '체온', b.warm)}${row('rest', '기운', b.rest)}${row('thirst', '목마름', b.water)}${row('food', '배고픔', b.food)}
    <div class="air"><div>${icon('sun')}<span>기온</span>${deg(l.air.temp)}</div><div>${icon('storm')}<span>바람</span>${deg(-l.air.wind)}</div><div>${icon('coat')}<span>옷</span>${deg(warm)}</div><div>${icon('wet')}<span>젖음</span><b class="${m.wet > 0.3 ? 'bad' : ''}">${pct(m.wet)}</b></div><div class="sum">${icon('warm')}<span>체감 온도</span>${deg(m.feels)}</div></div><p class="why">${l.why}</p>${past(m)}${l.v.pl.map((p) => [p.name, bonds(p.bond)] as const).filter(([, b]) => b).map(([n, b]) => `<h4>${n.replace(/[&<>"]/g, '')}님과 함께한 일</h4><div class="deeds">${b}</div>`).join('')}</section>
    <section class="mid">${doll(l)}${life(l)}</section>
    <section class="pane right"><h4>상처와 병</h4>${sores(m, ills.length > 0)}${ills.length ? ills.map((k) => { const cure = m.bag.findIndex((s) => s && ITEMS[s.k]!.cures?.includes(k as never)); return `<div class="ill">${icon(k)}<p><b>${ILLS[k]?.[0]}</b>${ILLS[k]?.[1]}</p>${cure >= 0 ? `<button data-cure="${cure}" data-name="${ITEMS[m.bag[cure]!.k]!.name}">${icon(m.bag[cure]!.k)}</button>` : ''}</div>`; }).join('') : ''}
    <h4>해낸 일</h4><div class="deeds">${Object.entries(DEEDS).map(([k, d]) => { const n = m.deeds[k] ?? 0; return `<div class="slot ${n >= d.n ? 'done' : 'none'}" data-name="${d.name}${n < d.n && d.n > 1 ? ` ${n}/${d.n}` : ''}">${icon(d.icon)}</div>`; }).join('')}</div></section>`;
}
/** What two have done together, most telling first. */
const bonds = (b: Record<string, number>) => Object.entries(BONDS).filter(([k, d]) => (b[k] ?? 0) >= d.from).map(([k, d]) => `<div class="slot done" data-name="${d.name} ${b[k]}${d.unit}">${icon(d.icon)}</div>`).join('');
/** A friend's body, as close as one's own: what ails them and what in the pack would help. */
export function matePage(v: View, p: View['pl'][number]): string {
  const row = (k: string, name: string, n: number) => `<div class="need-row ${n < 25 ? 'low' : ''}">${icon(k)}<span>${name}</span>${bar(n / 100)}<b>${n}%</b></div>`, [warm, rest, water, food] = p.body4 as [number, number, number, number], bag = v.me.bag, eats = bag.map((s, i) => [s, i] as const).filter(([s]) => s && ITEMS[s.k]!.eat), done = bonds(p.bond);
  return `<div class="side mate"><div class="head"><h3>${p.name.replace(/[&<>"]/g, '')}</h3></div>${row('hp', '생명력', p.hp)}${row('warm', '체온', warm)}${row('rest', '기운', rest)}${row('thirst', '목마름', water)}${row('food', '배고픔', food)}${done ? `<h4>함께한 일</h4><div class="deeds">${done}</div>` : ''}</div>
  <div class="side mate"><h4>상처와 병</h4>${sores({ hurts: p.hurts, bound: p.bound, bag }, p.wounds.length > 0, 'care')}${p.wounds.map((k) => { const cure = bag.findIndex((s) => s && ITEMS[s.k]!.cures?.includes(k as never)); return `<div class="ill">${icon(k)}<p><b>${ILLS[k]?.[0]}</b>${ILLS[k]?.[1]}</p>${cure >= 0 ? `<button data-care="${cure}" data-name="${ITEMS[bag[cure]!.k]!.name}">${icon(bag[cure]!.k)}</button>` : ''}</div>`; }).join('')}
  <h4>먹여 주기</h4>${eats.length ? `<div class="grid feed">${eats.map(([s, i]) => `<div class="slot" data-care="${i}" data-src="bag" data-i="${i}">${icon(s!.k)}${s!.n > 1 ? `<b>${s!.n}</b>` : ''}</div>`).join('')}</div>` : '<p class="empty">먹을 것 없음</p>'}</div>`;
}
function wearPage(l: Leaf): string {
  const m = l.v.me, w = Object.values(m.wear).filter((s): s is Stack => !!s).map((s) => ITEMS[s.k]!.wear!), sum = (f: (x: NonNullable<Item['wear']>) => number | undefined) => w.reduce((s, x) => s + (f(x) ?? 0), 0), spot = l.spot.slot, on = l.spot.src === 'wear' ? m.wear[spot] : m.bag[l.spot.i], spare = m.bag.map((s, i) => [s, i] as const).filter(([s]) => s && ITEMS[s.k]!.wear?.slot === spot);
  const put = (from: number, to: number) => PLACES.slice(from, to).map(([k, ic, name]) => { const s = m.wear[k]; return `<div class="cell ${s ? '' : 'none'} ${spot === k ? 'on' : ''}" data-wear="${k}" data-name="${name}${s ? `. ${ITEMS[s.k]!.name}` : ''}">${icon(s?.k ?? ic)}<small><span>${s?.d !== undefined ? pct(s.d) : ''}</span><span>${s ? '' : name}</span></small></div>`; }).join('');
  return `<section class="pane"><h4>갈아입을 것<span>${PLACES.find(([k]) => k === spot)![2]}</span></h4><div class="spares">${spare.map(([s, i]) => cell(l, s, i, l.spot.src === 'bag' && l.spot.i === i)).join('') || '<p class="empty">갈아입을 옷 없음</p>'}</div>
    <div class="air"><div>${icon('warm')}<span>따뜻함</span><b>${signed(Math.round(sum((x) => x.warm) * 10) / 10)}도</b></div><div>${icon('rain')}<span>비 막이</span><b>${pct(Math.min(0.85, sum((x) => x.dry)))}</b></div><div>${icon('hp')}<span>막아냄</span><b>${pct(sum((x) => x.guard))}</b></div><div>${icon('boots')}<span>조용함</span><b>${pct(sum((x) => x.quiet))}</b></div></div></section>
    <section class="mid dressed"><div class="places">${put(0, 4)}</div>${doll(l)}<div class="places">${put(4, 7)}</div></section>${closeUp(l, on, l.spot.src)}`;
}
function bagPage(l: Leaf): string {
  const m = l.v.me, all = m.bag.map((s, i) => [s, i] as const), list = l.cat === 'all' ? all : all.filter(([s]) => s && partOf(s.k) === l.cat), kg = weight(list.map(([s]) => s)), reek = scent(m.bag);
  return `<nav class="cats">${CATS.map(([k, ic, name]) => `<button data-cat="${k}" class="${k === l.cat ? 'on' : ''}" data-name="${name}">${brushed(ic)}</button>`).join('')}</nav>
    <section class="pack"><h4>${CATS.find(([k]) => k === l.cat)![2]}<span>${kg.toFixed(1)}kg</span></h4><div class="cells">${list.map(([s, i]) => cell(l, s, i, l.spot.src === 'bag' && l.spot.i === i)).join('')}${l.cat === 'all' ? '' : '<div class="cell void"></div>'.repeat(Math.max(0, 36 - list.length))}</div><div class="foot"><button data-sort>정리하기</button>${reek > 0.15 ? `<span class="${reek > 0.6 ? 'bad' : ''}" data-name="날고기와 생가죽 냄새가 먼 맹수를 부름">${icon('meat')}냄새 ${pct(reek)}</span>` : ''}</div></section>${closeUp(l, m.bag[l.spot.i], 'bag')}`;
}
function makePage(l: Leaf): string {
  const list = makings(l), x = list.find((q) => q.key === l.pick), m = l.v.me, it = x && (l.page === 'build' ? BUILDS[x.k]! : ITEMS[x.k]!), fails = x?.r ? spoils(m, x.r, l.diff) : 0, line = (ok: boolean, ic: string, text: string) => `<div class="req ${ok ? '' : 'short'}">${icon(ic)}<span>${text}</span></div>`;
  return `${l.page === 'make' ? `<nav class="cats">${GROUPS.map(([k, ic, name]) => `<button data-tab="${k}" class="${k === l.group ? 'on' : ''}" data-name="${name}">${brushed(ic)}</button>`).join('')}</nav>` : ''}
    <section class="plans">${list.map((q) => `<button class="plan ${q.key === l.pick ? 'on' : ''} ${ready(l, q) ? '' : 'cold'}" data-make="${q.key}">${icon(q.k)}<span>${(l.page === 'build' ? BUILDS[q.k]! : ITEMS[q.k]!).name}${(q.r?.n ?? 1) > 1 ? ` ×${q.r!.n}` : ''}</span></button>`).join('') || '<p class="empty">재료를 모으면 제작법 공개</p>'}</section>
    ${x ? `<section class="show"><h3>${it!.name}</h3><div class="big">${icon(x.k)}</div>${l.page === 'make' ? chips(effects(ITEMS[x.k]!)) : ''}</section><section class="reqs"><h4>필요한 것</h4>${Object.entries(x.in).map(([k, n]) => { const c = own(l, k, !x.r), lie = c - count(m.bag, k); return line(c >= n, k, `${Math.min(c, 99)}/${n} ${ITEMS[k]!.name}${lie ? ` (바닥 ${lie})` : ''}`); }).join('')}${x.r?.tool ? line(m.bag.some((s) => s && ITEMS[s.k]!.tool?.kind === x.r!.tool), ...TOOLS[x.r.tool]!) : ''}${x.r?.at ? line(l.near(x.r.at), ...NEAR[x.r.at]!) : ''}
      ${fails > 0.005 ? `<p class="odds">성공 확률 <b>${pct(1 - fails)}</b></p>` : ''}<div class="do">${x.r && most(l, x.in) > 1 ? `<span class="times"><button data-n="-1">−</button><b>${l.times}</b><button data-n="1">+</button></span>` : ''}<button data-go class="${ready(l, x) ? '' : 'cold'}">${l.page === 'build' ? '지을 곳 고르기' : '만들기'}</button></div></section>` : ''}`;
}
const BARRED: Record<string, string> = { before: '앞 단계 먼저 필요', skill: '', points: '점수 부족' };
function knowPage(l: Leaf): string {
  const m = l.v.me, k = l.perk, p = PERKS[k]!, why = bars(m, k), need = `${p.need[0] === 'all' ? '모든 솜씨를 더해' : SKILLS[p.need[0]]} ${p.need[1]}단계`;
  return `<section class="pane trades">${(Object.keys(SKILLS) as Skill[]).map((s) => { const n = level(m, s), a = SKILL.xp[n - 1] ?? 0, b = SKILL.xp[n], f = b ? ((m.skill[s] ?? 0) - a) / (b - a) : 1; return `<div data-name="${SKILL.fail[s] ? `실패할 확률 ${pct(slip(m, s, l.diff))}` : '단계가 오를수록 명중률 증가'}">${icon(SKILLICON[s])}<span>${SKILLS[s]}</span><em>${SKILL.xp.map((_, i) => `<i style="--f:${i < n ? 1 : i === n ? f : 0}"></i>`).join('')}</em></div>`; }).join('')}</section>
    <section class="tree"><h4>익힌 요령<span>쓸 수 있는 점수 <b>${points(m)}</b></span></h4><div class="lines">${LINES.map((name, i) => `<div class="line"><h5>${name}</h5>${Object.entries(PERKS).filter(([, q]) => q.line === i).map(([q, d]) => { const w = bars(m, q); return `<button class="perk ${w === 'known' ? 'known' : w ? 'shut' : 'open'} ${q === k ? 'on' : ''}" data-perk="${q}" data-name="${d.name}">${icon(d.icon)}</button>`; }).join('')}</div>`).join('')}</div>
    <div class="lore"><div><h3>${p.name}</h3><p>${p.tell}</p><p class="tell ${why === 'skill' ? 'bad' : ''}">${knows(m, k) ? '익힘' : `${need}, 점수 ${p.cost}`}</p></div>${why === 'known' ? '' : `<button data-learn class="${why ? 'cold' : ''}" data-name="${why ? BARRED[why] || `${need} 필요. 지금 ${p.need[0] === 'all' ? levels(m) : level(m, p.need[0])}단계` : '한 번 배우면 되돌릴 수 없음'}">배우기</button>`}</div></section>`;
}

/** The row over every page: its name, the load carried, and the way to the other pages. */
export function head(l: Pick<Leaf, 'v' | 'page'>): string { const m = l.v.me, lift = carry(m), kg = weight(m.bag); return `<header><div class="ttl"><h2>${PAGES.find(([k]) => k === l.page)![2]}</h2><div class="load ${kg > lift.free ? 'over' : ''}" data-name="${lift.free}kg 초과 시 느려짐"><u><i style="width:${Math.min(100, kg / lift.max * 100)}%"></i><s style="left:${lift.free / lift.max * 100}%"></s></u><span>${kg.toFixed(1)} / ${lift.free}kg</span></div></div><nav class="pages">${PAGES.map(([k, ic, name]) => `<button data-page="${k}" class="${k === l.page ? 'on' : ''}" data-name="${name}">${brushed(ic)}</button>`).join('')}</nav><button class="shut-book" data-close>닫기<kbd>${l.page === 'map' ? 'M' : 'Tab'}</kbd></button></header>`; }
/** The whole book, open at one page. */
export function draw(l: Leaf): string { return `${head(l)}<main class="p-${l.page}">${{ self: selfPage, wear: wearPage, bag: bagPage, make: makePage, build: makePage, know: knowPage, map: () => '' }[l.page](l)}</main>`; }
