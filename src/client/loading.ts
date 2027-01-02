// What the loading screen says: which part of getting ready is under way, and how far along the whole is.
// A part that holds this thread lets nothing be written, so the bar creeps on by a transition, which the browser moves by itself.

/** The parts in their order: what is told, and the seconds each takes before this machine has been timed. */
export const STEPS = {
  files: ['그림과 모형을 불러오는 중입니다', 3], island: ['섬을 만드는 중입니다', 2], things: ['물건을 그리는 중입니다', 1.5], plan: ['풀과 나무를 심는 중입니다', 4], shaders: ['그래픽카드를 준비하는 중입니다', 9], light: ['마지막으로 빛을 비추는 중입니다', 2],
} as const satisfies Record<string, readonly [string, number]>;
export type Step = keyof typeof STEPS;
const KEY = 'mulmaru.start', TRYING = 'mulmaru.trying', ORDER = Object.keys(STEPS) as Step[];
/** Seconds each part took at the last start. */
export type Times = Partial<Record<Step, number>>;

/** Where a part begins and ends on the bar, 0 to 1, by how long each took last time. */
export function span(step: Step, times: Times): [from: number, to: number] {
  const secs = ORDER.map((s) => Math.max(0.1, times[s] ?? STEPS[s][1])), all = secs.reduce((a, b) => a + b, 0), i = ORDER.indexOf(step), from = secs.slice(0, i).reduce((a, b) => a + b, 0); return [from / all, (from + secs[i]!) / all];
}
/** What was written down at the last start, or null at the first. */
export function timesIn(text: string | null): Times | null { try { const t = JSON.parse(text ?? 'null') as unknown; if (!t || typeof t !== 'object') return null; return Object.fromEntries(ORDER.flatMap((s) => { const v = (t as Times)[s]; return typeof v === 'number' && v >= 0 && v < 3600 ? [[s, v]] : []; })); } catch { return null; } }

/** The line and the bar on the loading screen. */
export class Loading {
  private told: HTMLElement | null; private bar: HTMLElement | null; private old: Times | null; private now: Times = {}; private step: Step | null = null; private since = 0; /** it has failed, and what still runs must not write over that */ private over = false;
  /** The part in which the last start ended before the title came, or null. */ readonly stuck: string | null;
  constructor(private root: HTMLElement, private store: Storage = localStorage) { this.told = root.querySelector('.going span'); this.bar = root.querySelector('.going b'); this.stuck = store.getItem(TRYING); this.old = timesIn(store.getItem(KEY)); if (!this.old) root.classList.add('first'); }
  private to(share: number, secs: number) { if (this.bar) { this.bar.style.transitionDuration = `${secs}s`; this.bar.style.transform = `scaleX(${share.toFixed(4)})`; } }
  private close() { if (this.step) console.info(`start: ${this.step} ${(this.now[this.step] = (performance.now() - this.since) / 1000).toFixed(1)} s`); this.since = performance.now(); }
  /** Goes on to a part, once the screen has shown it. */
  async begin(step: Step) { if (this.over) return new Promise<void>(() => {}); this.close(); this.step = step; this.store.setItem(TRYING, step); const [a, b] = span(step, this.old ?? {}), secs = this.old?.[step] ?? STEPS[step][1]; if (this.told) this.told.textContent = STEPS[step][0]; this.to(a, 0.2); await shown(); /* it never quite arrives, for the part may take longer than last time */ this.to(a + (b - a) * 0.9, secs * 1.5); await shown(); }
  /** So many of a part are done. */
  count(n: number, of: number) { if (!this.step || !of || this.over) return; const [a, b] = span(this.step, this.old ?? {}); if (this.told) this.told.textContent = `${STEPS[this.step][0]}. ${n} / ${of}`; this.to(a + (b - a) * (n / of), 0.3); }
  /** The start has failed: says so and offers to try again. */
  failed(why: string, again: () => void, card = false) { this.over = true; this.root.classList.add('failed'); if (this.told) this.told.textContent = FAILED.told; const s = this.root.querySelector('.going small'); if (s) { s.textContent = card ? FAILED.card : FAILED.help; const w = document.createElement('code'), b = document.createElement('button'); w.textContent = `${this.step ?? ''}: ${why}`.slice(0, 300); b.textContent = FAILED.again; b.onclick = again; s.after(w, b); } }
  /** The app closes and opens again by another way to the graphics card. */
  another() { this.over = true; if (this.told) this.told.textContent = '그래픽카드를 다른 방식으로 다시 켜는 중입니다'; }
  /** All is ready; how long each part took is kept for the next start. */
  done() { this.close(); this.step = null; this.store.removeItem(TRYING); this.to(1, 0.2); this.store.setItem(KEY, JSON.stringify(this.now)); }
}
/** What is told when the game cannot be opened, and how to go on. */
export const FAILED = { told: '게임을 열지 못했습니다', help: '그래픽 드라이버를 최신으로 바꾼 뒤 다시 켜 주십시오. 그래도 같으면 아래 글을 보내 주십시오', card: '그래픽카드를 쓸 수 없습니다. 그래픽 드라이버를 최신으로 바꾸고 컴퓨터를 다시 켠 뒤 실행해 주십시오', again: '다시 시도' };
/** Waits until the page has drawn itself; a hidden page draws nothing, so not for long. */
const shown = () => new Promise<void>((ok) => { const t = setTimeout(ok, 120); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); ok(); }, 0)); });
