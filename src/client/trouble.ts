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

/** What three.js says of the shaders that failed. The card first says only that a part "is invalid due to a previous error"; the fault itself (the line of the shader) comes a moment later, and that is the reason worth telling. */
export class Reasons {
  private fault = new Map<number, string>(); private after = new Map<number, string>(); private loose = '';
  /** Takes one error of three.js. Returns the number of the material whose reason it made clearer, -1 when it names none, or undefined when it is about something else. */
  hear(message: string): number | undefined {
    const line = /\[renderPipeline_.*?_(\d+) \/ \w+ error\]([^]*)/.exec(message); if (line) { const id = Number(line[1]); if (!this.fault.has(id)) this.fault.set(id, line[2]!.trim()); return id; }
    const fell = /pipeline creation failed \(renderPipeline_.*?_(\d+)\): ([^]*)/.exec(message); if (fell) { this.after.set(Number(fell[1]), fell[2]!); return Number(fell[1]); }
    if (!/Shader Error|Uncaptured WebGPU/.test(message) || /due to a previous error/.test(message)) return undefined; this.loose ||= message.replace(/\s+/g, ' '); return -1;
  }
  /** Why these materials were refused, the faults themselves first, each once. */
  why(ids: readonly number[]): string { const faults = ids.flatMap((i) => this.fault.get(i) ?? []), after = ids.flatMap((i) => this.after.get(i) ?? []); return [...new Set(faults.length ? faults : [...(this.loose ? [this.loose] : []), ...after])].join('\n'); }
}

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

/** What can fail beside the play, which would otherwise only be missing: what is told of it, and what the player can do. */
export const FAULTS: Record<string, [told: string, help: string]> = {
  lan: ['친구가 들어올 통로를 열지 못했습니다', '다른 프로그램이 통로를 쓰고 있거나 방화벽이 막았을 수 있습니다. 게임을 완전히 끝낸 뒤 다시 켜 주십시오. 지금은 혼자만 놀 수 있습니다'],
  sound: ['동물의 소리를 읽지 못해 들리지 않습니다', '다시 켜 주십시오. 그래도 같으면 아래 글을 보내 주십시오'],
  stock: ['미리 만들어 둔 모형을 읽지 못해 새로 만들고 있습니다', '모습은 같지만 켜는 시간이 길어집니다. 계속 그러면 게임을 다시 받아 주십시오'],
  photos: ['물건 사진을 읽지 못해 새로 찍고 있습니다', '모습은 같지만 켜는 시간이 길어집니다. 계속 그러면 게임을 다시 받아 주십시오'],
  journal: ['일지의 그림을 읽거나 저장하지 못했습니다', '저장 공간이 가득 찼을 수 있습니다. 섬의 기록은 그대로입니다'],
};
/** Tells one of `FAULTS` with the reason the computer gave. */
export function broke(k: string, e: unknown) { const [told, help] = FAULTS[k]!; tell(k, { told, help, why: e instanceof Error ? `${e.name}: ${e.message}` : String(e) }); }
