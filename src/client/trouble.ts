// What went wrong with the graphics card, told on the screen with its reason until the player has read it. Nothing is made good behind their back.
import { desktop } from '../net/link.ts';

/** What each part of the picture is called when it cannot be drawn. */
export const PARTS: Record<string, string> = { ground: '땅', water: '물' };
/** One fault: what does not work, the card's own words, and a button besides the one that closes it. */
export interface Trouble { told: string; why: string; /** what the player can do */ help: string; act?: [name: string, run: () => void] }
/** What is told when the card refused to draw some parts. */
export function refusal(names: readonly string[], why: string): Trouble { const known = [...new Set(names.flatMap((n) => PARTS[n] ?? []))], rest = names.filter((n) => !PARTS[n]).length, all = [...known, ...(rest ? [`${known.length ? '그 밖의 ' : '화면의 '}${rest}곳`] : [])].join(', '); return { told: names.every((n) => n === 'late') ? '그래픽카드가 아직 준비하지 못해 비어 보이는 곳이 있습니다' : `그래픽카드가 거절해 그리지 못한 곳이 있습니다: ${all}`, why, help: '그래픽 드라이버를 최신으로 바꾼 뒤 다시 켜 주십시오. 그래도 같으면 아래 글을 보내 주십시오' }; }
/** What is told when the app runs by another way than the usual one. */
export const detour = (way: number, why: string, run: () => void): Trouble => ({ told: `보통 방식으로 켜지지 않아 다른 그래픽 방식(${way}번)으로 켰습니다`, why: why || '이유가 적혀 있지 않습니다', help: '화면이 느리거나 빠진 곳이 있을 수 있습니다. 그래픽 드라이버를 바꾸셨으면 보통 방식으로 다시 켜 주십시오', act: ['보통 방식으로 다시 켜기', run] });

const open = new Map<string, HTMLElement>();
/** Shows a fault, or says the one of the same `key` anew. */
export function tell(key: string, t: Trouble) {
  const box = document.createElement('section'), had = open.get(key), put = (tag: string, text: string) => { const e = document.createElement(tag); e.textContent = text; box.append(e); return e; }; box.className = 'fault';
  put('b', t.told); put('p', t.help); put('code', t.why.slice(0, 400)); const row = document.createElement('div'), button = (name: string, run: () => void) => { const b = document.createElement('button'); b.textContent = name; b.onclick = run; row.append(b); }; box.append(row);
  button('닫기', () => { box.remove(); open.delete(key); }); if (t.act) button(...t.act);
  if (had) had.replaceWith(box); else document.body.append(box); open.set(key, box); console.warn(`told: ${t.told}. ${t.why}`);
}
/** Tells by which way the app runs, if it is not the usual one. */
export async function tellWay() { const w = await desktop?.way?.(); if (w?.way) tell('way', detour(w.way, w.why, () => desktop!.usual!())); }
