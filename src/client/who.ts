// Before a new island: what one did till then, what helps and hinders, and the feats brought along. Rules in design/gdd/people.md.
import { DIFFICULTY } from '../sim/data.ts';
import { chosen, earned, FEATS, left, TRAITS, WORKS, type Made } from '../sim/person.ts';

const MADE = 'mulmaru.made', BOOK = 'mulmaru.feats', read = <T>(k: string, or: T): T => { try { return { ...or, ...(JSON.parse(localStorage.getItem(k) ?? '{}') as T) }; } catch { return or; } };
/** All that was ever done on this computer, over every island. */
export const totals = () => read(BOOK, { total: {} as Record<string, number>, last: {} as Record<string, Record<string, number>> });
export const keepTotals = (b: ReturnType<typeof totals>) => localStorage.setItem(BOOK, JSON.stringify(b));
const signed = (n: number) => (n > 0 ? `+${n}` : String(n)), whole = (n: number) => Math.floor(n + 1e-6);
/** What a feat asks for, with its number. */
export const asks = (k: string) => FEATS[k]!.count.replace('{n}', String(FEATS[k]!.n));

/** Draws the choice into `el` and calls `done` with it. The last one made is offered again. */
export function choose(el: HTMLElement, diff: string, done: (m: Made) => void, back: () => void) {
  const { total } = totals(), most = DIFFICULTY[diff]!.feats, m = chosen(read(MADE, {}), diff); m.feats = m.feats.filter((k) => earned(k, total)); let tell = WORKS[m.work]!.tell;
  const row = (kind: string, k: string, name: string, pts: number, on: boolean, off = false) => `<button data-${kind}="${k}" class="${on ? 'on' : ''}${off ? ' off' : ''}" aria-pressed="${on}"><span>${name}</span>${pts ? `<b class="${pts > 0 ? 'plus' : 'minus'}">${signed(pts)}</b>` : ''}</button>`;
  const traits = (good: boolean) => Object.entries(TRAITS).filter(([, t]) => t.pts < 0 === good).map(([k, t]) => row('trait', k, t.name, t.pts, m.traits.includes(k), m.traits.some((o) => o !== k && TRAITS[o]!.pair === t.pair))).join('');
  const draw = () => {
    const l = left(m); el.innerHTML = `<header><h2>섬에 오기 전</h2><p class="${l < 0 ? 'short' : ''}">남은 점수 <b>${l}</b></p></header>
      <section><h4>하던 일</h4>${Object.entries(WORKS).map(([k, w]) => row('work', k, w.name, w.pts, m.work === k)).join('')}</section>
      <section><h4>장점</h4>${traits(true)}</section><section><h4>단점</h4>${traits(false)}</section>
      <section class="feats"><h4>지난 섬에서 얻은 업적<span>${m.feats.length} / ${most}</span></h4>${Object.entries(FEATS).map(([k, f]) => { const got = earned(k, total), n = total[f.by] ?? 0; return `<button data-feat="${k}" class="${m.feats.includes(k) ? 'on' : ''}${got ? '' : ' shut'}" aria-pressed="${m.feats.includes(k)}"><span>${f.name}${got ? '' : `<u><i style="width:${Math.min(100, n / f.n * 100)}%"></i></u>`}</span></button>`; }).join('')}</section>
      <footer><p>${tell}</p><button data-back class="back">뒤로</button><button data-start class="${l < 0 ? 'cold' : ''}">시작하기</button></footer>`;
  };
  const about = (t: HTMLElement | null) => { const d = t?.dataset; if (!d) return ''; if (d.work) return WORKS[d.work]!.tell; if (d.trait) return TRAITS[d.trait]!.tell; if (d.feat) { const f = FEATS[d.feat]!; return `${f.tell}${earned(d.feat, total) ? '' : `. ${asks(d.feat)}, 지금 ${whole(total[f.by] ?? 0)}`}`; } return ''; };
  const over = (e: Event) => { const s = about((e.target as HTMLElement).closest('button')); if (s) { tell = s; el.querySelector('footer p')!.textContent = s; } }; el.onpointerover = over; el.addEventListener('focusin', over);
  el.onclick = (e) => {
    const t = (e.target as HTMLElement).closest('button'), d = t?.dataset; if (!d) return; e.stopPropagation(); tell = about(t) || tell;
    if ('back' in d) return back(); if ('start' in d) { if (left(m) < 0) { tell = '점수 부족. 단점을 더하거나 장점 빼기'; draw(); return; } localStorage.setItem(MADE, JSON.stringify(m)); return done(m); }
    if (d.work) m.work = d.work; if (d.trait) m.traits = m.traits.includes(d.trait) ? m.traits.filter((k) => k !== d.trait) : [...m.traits.filter((k) => TRAITS[k]!.pair !== TRAITS[d.trait!]!.pair), d.trait];
    if (d.feat && earned(d.feat, total)) m.feats = m.feats.includes(d.feat) ? m.feats.filter((k) => k !== d.feat) : [...m.feats, d.feat].slice(-most); draw();
  }; draw();
}
