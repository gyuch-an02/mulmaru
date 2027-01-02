// Buildings of picked materials on the screen: the page of the book they are planned on, and the marks and the sheet around a
// shelter that is worked on where it stands.
import { BUILDS, ITEMS, SECONDS_PER_HOUR } from '../sim/data.ts';
import { count, type Bag } from '../sim/bag.ts';
import { quick } from '../sim/skills.ts';
import { called, grown, looks, needs, partsOf, REBUILD, SITES, swap, worth, type Place, type Worth } from '../sim/sites.ts';
import type { View } from './ui.ts';
import { ABOUT } from './about.ts';
import { bars, hours, type Bar, type Leaf, type Making } from './book.ts';
import { thing } from './icons.ts';

type Gauge = [icon: string, word: string, of: (w: Worth) => number, say: (n: number) => string];
const pct = (n: number) => `${Math.round(n * 100)}%`, deg = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n * 10) / 10}도`, SHUT: Gauge = ['fox', '작은 짐승', (w) => (w.shut ? 1 : 0), (n) => (n ? '못 들어옴' : '들어옴')];
const HOME: Gauge[] = [['warm', '따뜻함', (w) => w.warm, deg], ['breath', '바람 막이', (w) => 1 - w.draught, pct], ['brolly', '비 막이', (w) => 1 - w.leak, pct], ['rest', '잠 회복', (w) => w.rest, pct], ['log', '장작 수명', (w) => w.fuel, pct], ['fire', '화덕 온기', (w) => w.heat, deg], ['ember', '바닥 온기', (w) => w.stays, (n) => (n ? `${n}시간` : '없음')]];
const SOON = (word: string, ic: string): Gauge => [ic, word, (w) => 1 / w.hours, pct];
export const GAUGES: Record<string, Gauge[]> = {
  leanto: HOME, burrow: HOME, hut: [...HOME, SHUT], bedroll: [['warm', '따뜻함', (w) => w.warm, deg], ['rest', '잠 회복', (w) => w.rest, pct], ['brolly', '비 막이', (w) => -w.leak, pct]],
  canoe: [['swift', '빠르기', (w) => w.pace, pct], ['bag', '싣는 칸', (w) => w.slots, (n) => `${n}칸`]],
  box: [['bag', '넣는 칸', (w) => w.slots, (n) => `${n}칸`], ['bear', '짐승', (w) => (w.shut ? 1 : 0), (n) => (n ? '못 엶' : '엶')]], catcher: [['water', '담는 양', (w) => w.holds, (n) => `${n}병`], ['rain', '모으는 속도', (w) => w.fills, pct]],
  rack: [['hide', '한 번에', (w) => w.more, (n) => `${n}개`], SOON('마르는 속도', 'sun')], snare: [SOON('잡히는 속도', 'meat')], trap: [SOON('잡히는 속도', 'fish'), ['bag', '더 잡힘', (w) => w.more, (n) => `+${n}`]],
  trough: [['water', '버티는 날', (w) => w.uses, (n) => `${n}일`]], spikes: [['edge', '세기', (w) => w.hurt, String], ['lasts', '버티는 횟수', (w) => w.uses, (n) => `${n}회`]], scarecrow: [['scarecrow', '쫓는 거리', (w) => w.range, (n) => `${n}m`]],
};
/** The numbers of a building against another: what is green is better than there. */
const against = (k: string, was: Worth, now: Worth) => bars(GAUGES[k]!.map(([ic, word, of, say]): Bar => [ic, word, of(was), of(now), say(of(now))]));
/** How many there are to build with: logs on the ground close by count too. */
const stock = (v: View, q: string) => count(v.me.bag, q) + (q === 'log' ? v.me.logs : 0);
/** The first of these that is missing. */
export const short = (v: View, need: Record<string, number>) => Object.keys(need).find((q) => stock(v, q) < need[q]!);
/** What a building is planned of until one picks: what is usual, or what there is enough of instead. */
export const usualSite = (k: string, bag?: Bag, logs = 0, known?: ReadonlySet<string>): string[] => SITES[k]!.plain.map((q, i) => { const of = SITES[k]!.seats[i]!.of, enough = (m: string) => count(bag!, m) + (m === 'log' ? logs : 0) >= of[m]!.n; return q === '0' || !bag || enough(q) ? q : Object.keys(of).find((m) => m !== 'slab' && enough(m)) ?? /* what may be left out is never asked for */ (SITES[k]!.seats[i]!.free ? '0' : /* nor is what nobody has seen yet, while there is something else */ !known || known.has(q) ? q : Object.keys(of).find((m) => known.has(m)) ?? q); });
/** Whether a place has to be filled, beside its name. */
export const must = (S: { free?: boolean }) => `<span>${S.free ? '선택' : '필수'}</span>`;
/** The materials for one place in a row; `on` is what is there now and costs nothing. */
const choices = (v: View, S: Place, now: string, known: Set<string>, on?: string) => `<div class="bits">${S.free ? `<button data-bit="0" class="none${now === '0' ? ' on' : ''}" data-name="${on && on !== '0' ? '떼어 내기' : '넣지 않음'}"></button>` : ''}${Object.entries(S.of).filter(([q]) => known.has(q) || q === on || stock(v, q)).map(([q, b]) => { const c = stock(v, q); return `<button data-bit="${q}" class="${q === now ? 'on' : ''}${c < b.n && q !== on ? ' short' : ''}" data-name="${ITEMS[q]!.name}. ${b.tell}">${thing(q)}<b>${q === on ? '지금' : `${Math.min(c, 99)}/${b.n}`}</b></button>`; }).join('')}</div>${S.apart && now !== '0' ? `<p class="trait">${S.of[now]!.tell}</p>` : ''}`;
const pile = (l: Record<string, number>, v?: View) => Object.entries(l).map(([q, n]) => `<span class="${v && stock(v, q) < n ? 'short' : ''}" data-name="${ITEMS[q]!.name}">${thing(q)}${v ? `${Math.min(stock(v, q), 99)}/` : ''}${n}</span>`).join('');

/** The page a building is planned on: its materials lie around its picture. */
export function sitePage(l: Leaf, x: Making, needs: string, foot: string): string {
  const k = x.k, S = SITES[k]!, of = x.of!, seat = Math.min(l.seat, S.seats.length - 1), P = S.seats[seat]!, W = 320, H = 330;
  return `<section class="show mixed"><h3>${called(k, of)}</h3>${S.law ? `<p class="law">${S.law}</p>` : ''}<div class="table"><svg viewBox="0 0 ${W} ${H}">${S.seats.map(({ spot: [a, b, c, d] }, i) => `<path class="${i === seat ? 'on' : ''}" d="M${a * W} ${b * H}L${c * W} ${d * H}"/><circle cx="${c * W}" cy="${d * H}" r="3"/>`).join('')}</svg><div class="huge">${thing(looks(k, of))}</div>${S.seats.map((s, i) => `<button class="at${s.free ? ' free' : ''}${i === seat ? ' on' : ''}${of[i] !== '0' && stock(l.v, of[i]!) < s.of[of[i]!]!.n ? ' short' : ''}" data-seat="${i}" style="left:${s.spot[0] * 100}%;top:${s.spot[1] * 100}%"><i>${of[i] === '0' ? '<em>+</em>' : thing(of[i]!)}</i>${s.name}</button>`).join('')}</div><p class="about">${ABOUT[k] ?? ''}</p></section>
    <section class="reqs laid">${needs}<h4>${P.name}${must(P)}</h4>${choices(l.v, P, of[seat]!, l.known)}<div class="still">${P.apart ? '' : against(k, worth(k), worth(k, of))}${foot}</div></section>`;
}

/** A shelter that stands, as its sheet needs it: its parts, where each lies on the screen, and whether it has room to become a house. */
export interface Standing { k: string; of?: string[]; at: [number, number][]; room: boolean }
/** Where the squares go: out from the middle of the building, clear of one another and of the sheet, which lies on the side the building is not on. */
export function around(at: readonly [number, number][], w: number, h: number): { tags: [number, number][]; left: boolean } {
  const n = at.length, cx = at.reduce((s, p) => s + p[0], 0) / n, cy = at.reduce((s, p) => s + p[1], 0) / n, gap = 116, out = at.map(([x, y], i): [number, number] => { const a = Math.hypot(x - cx, y - cy) > 6 ? Math.atan2(y - cy, x - cx) : i * 2.4, d = Math.max(200, Math.hypot(x - cx, y - cy) + 120); return [cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8]; }), left = cx > w * 0.54, x0 = left ? 410 : 60, x1 = left ? w - 60 : w - 410;
  for (let t = 0; t < 40; t++) for (let i = 0; i < n; i++) { const p = out[i]!; for (let j = 0; j < n; j++) if (j !== i) { const q = out[j]!, dx = p[0] - q[0] || 0.1, dy = p[1] - q[1] || 0.1, d = Math.hypot(dx, dy); if (d < gap) { p[0] += dx / d * (gap - d) / 2; p[1] += dy / d * (gap - d) / 2; } } p[0] = Math.min(Math.max(p[0], x0), x1); p[1] = Math.min(Math.max(p[1], 60), h - 90); }
  return { tags: out.map(([x, y]) => [Math.round(x), Math.round(y)]), left };
}
/** The change that is planned for the place `seat` of a shelter. */
export const planned = (s: Standing, seat: number, to: string | null) => { const was = partsOf(s), of = was.map((q, i) => (i === seat && to !== null ? to : q)); return { was, of, ...swap(s.k, was, of) }; };
/** What a lean-to still needs to become a house, or nothing when it has no walls. */
export const toGrow = (s: Standing) => { const to = s.k === 'leanto' ? grown(partsOf(s)) : null; return to && { of: to, ...swap('leanto', partsOf(s), to, 'hut') }; };
/** The marks on a standing shelter and the sheet beside it. */
export function yardPage(v: View, s: Standing, pick: number, to: string | null, known: Set<string>, w: number, h: number, zoom: number): string {
  s = { ...s, at: s.at.map(([x, y]) => [x / zoom, y / zoom]) }; w /= zoom; h /= zoom;
  const S = SITES[s.k]!, seat = Math.min(pick, S.seats.length - 1), P = S.seats[seat]!, { was, of, need, back } = planned(s, seat, to), changed = of[seat] !== was[seat], { tags, left } = around(s.at, w, h), time = (secs: number) => `<p class="odds">걸리는 시간 <b>${hours(secs * quick(v.me, 'craft') / SECONDS_PER_HOUR)}</b></p>`, next = toGrow(s);
  return `<div class="yard"><svg>${tags.map(([x, y], i) => `<path class="${i === seat ? 'on' : ''}" d="M${s.at[i]![0]} ${s.at[i]![1]}L${x} ${y}"/><circle cx="${s.at[i]![0]}" cy="${s.at[i]![1]}" r="4"/>`).join('')}</svg>${S.seats.map((q, i) => { const k = i === seat ? of[i]! : was[i]!; return `<button class="at${q.free ? ' free' : ''}${i === seat ? ' on' : ''}" data-seat="${i}" style="left:${tags[i]![0]}px;top:${tags[i]![1]}px"><i>${k === '0' ? '<em>+</em>' : thing(k)}</i>${q.name}</button>`; }).join('')}
    <aside class="${left ? 'left' : ''}"><h3>${called(s.k, of)}</h3>${S.law ? `<p class="law">${S.law}</p>` : ''}<h4>${P.name}${must(P)}</h4>${choices(v, P, of[seat]!, known, was[seat])}${P.apart ? '' : against(s.k, worth(s.k, was), worth(s.k, of))}${changed ? `${P.of[of[seat]!]?.also ? `<h4>드는 재료</h4><div class="pile">${pile(need, v)}</div>` : ''}${Object.keys(back).length ? `<h4>돌려받는 재료</h4><div class="pile">${pile(back)}</div>` : ''}${time(REBUILD.part)}<button data-fit class="${short(v, need) ? 'cold' : ''}">${of[seat] === '0' ? '떼어 내기' : was[seat] === '0' ? '달기' : '바꾸기'}<kbd>E</kbd></button>` : ''}
    ${s.k !== 'leanto' ? '' : `<div class="grow"><h4>집으로 키우기</h4>${next ? `<div class="pile">${pile(next.need, v)}</div>${s.room ? `${time(REBUILD.grow * worth('hut', next.of).secs)}<button data-grow class="${short(v, next.need) ? 'cold' : ''}">${called('hut', next.of)} 짓기</button>` : '<p class="law">둘레의 나무와 물건을 치워야 자리가 납니다</p>'}` : '<p class="law">옆막이를 세우면 이 자리에서 집으로 키울 수 있습니다</p>'}</div>`}</aside></div>`;
}
/** Seconds it takes to put up a `k` of these parts. */
export const buildSecs = (k: string, of?: string[]) => BUILDS[k]!.secs * (SITES[k] ? worth(k, of).secs : 1);
/** All that goes into it. */
export const buildNeeds = needs;
