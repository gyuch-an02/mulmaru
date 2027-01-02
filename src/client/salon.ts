// Cutting hair with a knife: a window of its own with the face as it would look, turned by dragging, and a picture for every cut.
// Rules in design/gdd/people.md.
import { trims, type Look } from '../sim/look.ts';
import { cutHeads, fringe, develop, type Model } from './mirror.ts';

/** Fills `el` with the choice. `face` photographs this look large from a side; `done` gets the cut and is called with nothing when it is left as it is. */
export function salon(el: HTMLElement, now: Look, face: (l: Look, turn: number) => Promise<string>, shot: Model['shot'], done: (l?: Look) => void) {
  let l = now, turn = 0.35, wanted = 0, drawing = false, open = true; const had = [now.hair, ...trims(now)], can = (hair: string) => had.includes(hair);
  /** Only the newest side is photographed: a fast hand asks for more than there is time for. */
  const show = async () => { wanted++; if (drawing) return; drawing = true; let seen = 0; while (open && seen !== wanted) { seen = wanted; const u = await face(l, turn), im = el.querySelector<HTMLImageElement>('.stand img'); if (!im || !open) { URL.revokeObjectURL(u); break; } const old = im.src; im.src = u; im.classList.add('on'); if (old) setTimeout(() => URL.revokeObjectURL(old), 200); } drawing = false; };
  const draw = () => {
    const at = el.querySelector('.page')?.scrollTop ?? 0, same = l.hair === now.hair && !!l.swept === !!now.swept;
    if (!el.querySelector('.stand')) el.innerHTML = '<div class="salon"><div class="stand"><img alt="" draggable="false"></div><aside><h3>머리 깎기</h3><div class="page"></div><footer><button data-leave>그대로 두기</button><button data-cut>깎기</button></footer></aside></div>';
    el.querySelector('.page')!.innerHTML = cutHeads(l, can) + fringe(l); el.querySelector('.page')!.scrollTop = at; el.querySelector<HTMLButtonElement>('[data-cut]')!.classList.toggle('cold', same); void show(); void develop(el, shot, () => open);
  };
  const leave = (cut?: Look) => { open = false; el.onclick = el.onpointerdown = el.onpointermove = null; done(cut); };
  el.onpointerdown = (e) => { const s = (e.target as HTMLElement).closest('.stand'); if (s) s.setPointerCapture(e.pointerId); };
  el.onpointermove = (e) => { if (e.buttons & 1 && (e.target as HTMLElement).closest('.stand')) { turn += e.movementX * 0.011; void show(); } };
  el.onclick = (e) => {
    const t = e.target as HTMLElement, b = t.closest('button'), d = b?.dataset; if (t === el || d?.leave !== undefined) return leave(); if (!d || b!.classList.contains('cold')) return;
    if (d.cut !== undefined) return leave(l); if (d.hair) l = { ...l, hair: d.hair }; if (d.swept) l = { ...l, swept: d.swept === '1' }; draw();
  }; draw(); return () => leave();
}
