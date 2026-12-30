// The sheet beside a barrel, a beam or a fence: how the water stands, and which rope leads where.
import { ITEMS, ROPES, WAY } from '../sim/data.ts';
import { count } from '../sim/bag.ts';
import { called } from '../sim/sites.ts';
import { cordOf, pieces, seconds, unfit, type Tie } from '../sim/water.ts';
import { icon, thing } from './icons.ts';
import type { View } from './ui.ts';

/** What the sheet shows, found on the island and on the screen. */
export interface Lines { k: string; tie?: Tie; at: [number, number]; /** plots a beam feels */ plots: number; water?: { n: number; raw: boolean; plots: number; drips: number; pens: number; days: number }; to: { id: number; k: string; does: string[]; far: number; at: [number, number]; /** other ropes that lead there */ more: number }[] }
/** What is picked on it: when, and the thing and its work as `id:do`. */
export interface Picked { id: number; when: string; to: string; only?: string; of: string }
export const WHENS: Record<string, [icon: string, text: string, ends: string]> = { dry: ['clay', '흙이 마르면', '흙이 젖으면'], rain: ['catcher', '비가 오면', '비가 그치면'], sun: ['sunglass', '해가 뜨면', '해가 지면'], full: ['tank', '물통이 차면', '물이 줄면'], trip: ['rope', '줄이 당겨지면', ''], caught: ['meat', '무언가 잡히면', '꺼내면'], done: ['leather', '다 마르면', '걷으면'], empty: ['pen', '먹이나 물이 떨어지면', '다시 채우면'] };
/** Second conditions, and when they no longer hold. */
export const ONLYS: Record<string, [icon: string, text: string, ends: string]> = { clear: ['cloud', '비 안 올 때', '비가 오면'], rain: ['rain', '비 올 때', '비가 그치면'], day: ['sun', '낮에만', '해가 지면'], night: ['moon', '밤에만', '날이 밝으면'] };
export const DOES: Record<string, [icon: string, text: string, back: string]> = { open: ['gate', '수문 열기', '저절로 닫힘'], shut: ['gate', '수문 닫기', '저절로 열림'], ring: ['cans', '깡통 울리기', ''], shake: ['scarecrow', '허수아비 흔들기', '저절로 멈춤'], cover: ['rack', '건조대 덮기', '저절로 걷힘'], light: ['signal', '봉화 올리기', ''] };
/** What the cans tell when they ring. */
export const RUNG: Record<string, string> = { trip: '울타리에 무언가 걸렸습니다', dry: '밭의 흙이 말랐습니다', rain: '비가 내리기 시작했습니다', sun: '날이 밝았습니다', full: '물통이 가득 찼습니다', snare: '올가미에 토끼가 걸렸습니다', trap: '통발에 물고기가 들었습니다', done: '건조대에서 다 말랐습니다', empty: '우리에 먹이나 물이 떨어졌습니다' };
/** The stuff that reaches so far: rope if it does. */
export const reaching = (l: Lines, to: string, of: string) => { const d = l.to.find((q) => to.startsWith(`${q.id}:`))?.far ?? 0; return d > ROPES.cords[of]!.reach ? Object.keys(ROPES.cords).find((k) => d <= ROPES.cords[k]!.reach) ?? of : of; };
/** What is picked when the sheet opens: the rope that is there, else the nearest work. */
export const firstPick = (id: number, l: Lines): Picked => { const to = l.tie ? `${l.tie.to}:${l.tie.do}` : l.to[0] ? `${l.to[0].id}:${l.to[0].does[0]}` : ''; return { id, when: l.tie?.when ?? ROPES.when[l.k]![0]!, to, only: l.tie?.only, of: l.tie ? cordOf(l.tie) : reaching(l, to, 'rope') }; };
/** Pieces of `of` the picked line still needs, or gives back when below 0. */
export const lacking = (l: Lines, p: Picked, of = p.of): number => { const t = l.to.find((q) => p.to.startsWith(`${q.id}:`)), old = l.tie && cordOf(l.tie) === of && l.to.find((q) => q.id === l.tie!.to); return (t ? pieces(t.far, { of, only: p.only }) : 0) - (old ? pieces(old.far, l.tie) : 0); };
/** Why the picked line cannot be tied, whatever is in the bag. */
export const bars = (l: Lines, p: Picked) => { const t = l.to.find((q) => p.to.startsWith(`${q.id}:`)); return t ? unfit(t.far, p) : null; };
/** Whether the picked line is the one that is tied already. */
export const same = (l: Lines, p: Picked) => !!l.tie && p.when === l.tie.when && p.only === l.tie.only && p.of === cordOf(l.tie) && p.to === `${l.tie.to}:${l.tie.do}`;
const tell = (n: number) => (n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);

export function ropePage(v: View, l: Lines, p: Picked, w: number, h: number, zoom: number): string {
  const on = l.to.find((q) => p.to.startsWith(`${q.id}:`)), work = p.to.split(':')[1] ?? '', pt = ([x, y]: [number, number]) => [Math.round(x / zoom), Math.round(y / zoom)] as const, [ax, ay] = pt(l.at), W = w / zoom, H = h / zoom, /* it stays on its side while the choice changes */ left = ax > W * 0.52, bar = bars(l, p), short = !!bar || lacking(l, p) > count(v.me.bag, p.of), kept = same(l, p), row = (a: string, b: string, c = '') => `<p class="row ${c}"><span>${a}</span><b>${b}</b></p>`, inside = (x: number, y: number) => x > 40 && x < W - 40 && y > 30 && y < H - 40;
  const marks = l.to.map((q) => { const [x, y] = pt(q.at); return inside(x, y) ? `<button class="at${q === on ? ' on' : ''}" data-line="${q.id}:${q === on ? work : q.does[0]}" style="left:${x}px;top:${Math.max(60, y - 62)}px"><i>${thing(q.k)}</i>${called(q.k)}</button>` : ''; }).join(''), wire = on ? `<path class="on" d="M${ax} ${ay}L${pt(on.at).join(' ')}"/><circle cx="${pt(on.at)[0]}" cy="${pt(on.at)[1]}" r="4"/>` : '';
  const T = l.water, stats = T ? `${row('남은 물', `${Math.floor(T.n)}/${WAY.holds}병`)}${T.raw && T.n ? row('마시려면', '끓여야 함', 'bad') : ''}${T.plots + T.pens + T.drips ? `${T.plots || !T.pens ? row('밭에 가는 물', `하루 ${tell(T.plots)}병`) : ''}${T.pens ? row('우리에 가는 물', `하루 ${tell(T.pens)}병`) : ''}${T.drips ? row('홈통에서 새는 물', `하루 ${tell(T.drips)}병`) : ''}${row('비 없이 버티는 날', `${tell(T.days)}일`, T.days < 2 ? 'bad' : 'good')}` : row('물이 가는 밭과 우리', '없음')}` : '';
  const ends = WHENS[p.when]?.[2], back = DOES[work]?.[2], many = new Map<string, number>(); l.to.forEach((q) => many.set(q.k, (many.get(q.k) ?? 0) + 1));
  return `<div class="yard ropes"><svg><circle cx="${ax}" cy="${ay}" r="4"/>${wire}</svg>${marks}<aside class="${left ? 'left' : ''}"><h3>${called(l.k)}</h3>${stats}<h4>언제</h4>${ROPES.when[l.k]!.map((k) => `<button class="pick${k === p.when ? ' on' : ''}" data-when="${k}">${thing(WHENS[k]![0])}${WHENS[k]![1]}${k === 'dry' ? `<em>둘레 밭 ${l.plots}곳</em>` : ''}</button>`).join('')}<div class="whens">${seconds(p.when).map((k) => `<button class="${k === p.only ? 'on' : ''}" data-only="${k}">${icon(ONLYS[k]![0])}${ONLYS[k]![1]}</button>`).join('')}</div>
    <h4>무엇을</h4>${l.to.length ? l.to.flatMap((q) => q.does.map((d) => `<button class="pick${p.to === `${q.id}:${d}` ? ' on' : ''}" data-line="${q.id}:${d}">${thing(DOES[d]![0])}${DOES[d]![1]}${many.get(q.k)! > 1 || q.more ? `<em>${q.more ? `다른 줄 ${q.more}` : `${Math.round(q.far)}m`}</em>` : ''}</button>`)).join('') : `<p class="law">${ROPES.reach}m 안에 수문, 깡통 종, 허수아비, 건조대, 봉화가 있어야 묶을 수 있습니다</p>`}
    ${on ? `<p class="law">${back ? `${[ends, p.only && ONLYS[p.only]![2]].filter(Boolean).join(', 또는 ')} ${back}` : work === 'ring' ? '한 번 울리고, 가까이 자는 사람을 깨움' : '미리 채비한 봉화에 불이 붙고, 맹수가 물러남'}</p>
    <h4>무엇으로</h4><div class="cords">${Object.entries(ROPES.cords).map(([k, c]) => { const need = lacking(l, p, k), have = count(v.me.bag, k); return `<button class="${k === p.of ? 'on' : ''}${on.far > c.reach ? ' cold' : ''}" data-cord="${k}" data-name="${c.reach}m까지 닿음${c.slack ? ', 비 맞으면 늘어짐, 기울대가 덜 닳음' : ', 비에 강함'}">${thing(k)}<span>${ITEMS[k]!.name}<em class="${need > have ? 'short' : ''}">${need > 0 ? `${Math.min(99, have)}/${need}` : need < 0 ? `+${-need}` : c.reach + 'm'}</em></span></button>`; }).join('')}</div>${bar || p.of === 'gut' ? `<p class="law${bar ? ' bad' : ''}">${bar === 'far' ? `${ITEMS[p.of]!.name}은 ${ROPES.cords[p.of]!.reach}m까지만 닿음` : '힘줄은 비에 젖으면 늘어져 당기지 못함'}</p>` : ''}` : ''}
    ${on && !kept ? `<button data-tether class="${short ? 'cold' : ''}">묶기<kbd>E</kbd></button>` : l.tie ? '<button data-untie>풀기</button>' : ''}</aside></div>`;
}
