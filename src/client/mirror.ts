// Making one's own person before a new island: body, face, hair, beard and shirt, with the person standing on the beach beside
// the choices. Rules in design/gdd/people.md.
import { GROOMED, islandLook, TROUSERS, TIPS, FABRIC, anyone, BEARDS, CUTS, DYES, FACES, FEATURES, STRANDS, strandsOf, IRISES, looks, SEATS, SHIRTS, SKINS, TALL, type Look } from '../sim/look.ts';
import { icon } from './icons.ts';

/** The person in the scene behind the choices. */
export interface Model { /** Shows this look, from this side, near the head or whole. */ show(look: Look, turn: number, head: boolean): void; hide(): void; /** A small picture of the head from a side. */ shot(look: Look, close: boolean, turn?: number): Promise<string> }
const KEPT = 'mulmaru.look', TABS: [id: string, name: string, icon: string, head: boolean][] = [['body', '몸', 'person', false], ['face', '얼굴', 'face', true], ['hair', '머리', 'comb', true], ['beard', '수염', 'beard', true], ['wear', '옷', 'shirt', false]];
/** What each style is called. */
export const HAIR: Record<string, string> = { none: '민머리', m_sangtu: '상투', m_chonggak: '총각 댕기머리', m_buzz: '반삭', m_sports: '스포츠머리', m_dandy: '댄디컷', m_gail: '가일컷', m_comma: '쉼표머리', m_perm: '히피펌', m_leaf: '리프컷', m_wolf: '울프컷', m_long: '장발', m_bun: '묶은 머리', f_daenggi: '댕기머리', f_jjok: '쪽머리', f_eonjun: '얹은머리', f_pixie: '숏컷', f_blunt: '일자 단발', f_bob: '시스루 단발', f_hush: '허쉬컷', f_long: '긴 생머리', f_wave: '웨이브', f_ponytail: '포니테일', f_bun: '똥머리', f_twins: '양갈래' }, BEARD: Record<string, string> = { none: '없음', stubble: '까칠한 수염', short: '짧은 수염', lip: '콧수염', chin: '턱수염', full: '긴 수염' };
/** Styles whose beauty is at the back: photographed from there. */
const BEHIND = new Set(['m_chonggak', 'f_daenggi', 'f_jjok', 'f_eonjun', 'f_ponytail']);
const shots = new Map<string, string>();
/** The look chosen last on this computer, or none. */
const kept = (): unknown => { try { return JSON.parse(localStorage.getItem(KEPT) ?? 'null'); } catch { return null; } };

type Head = [id: string, name: string, on: boolean, look: Look, cold?: boolean];
/** Small pictures to choose from. `named` writes the name under each. */
const heads = (k: string, list: Head[], named = false) => `<div class="heads${named ? ' named' : ''}">${list.map(([id, name, on, look, cold]) => { const key = JSON.stringify(look), had = shots.get(k + key); return `<button data-${k}="${id}" class="${on ? 'on' : ''}${cold ? ' cold' : ''}" aria-pressed="${on}" aria-label="${name}" title="${cold ? '머리가 더 길어야 합니다' : name}" data-look='${key}'><i>${had ? `<img src="${had}" alt="">` : ''}</i>${named ? `<span>${name}</span>` : ''}</button>`; }).join('')}</div>`;
/** All cuts of this sex by kind, each as a picture of this very person. `can` tells which are to be had. */
/** Whether the fringe hangs or is combed back, for hair that has one. */
export const fringe = (l: Look) => (GROOMED.includes(l.hair) ? `<h4>앞머리</h4><div class="look-options">${([[0, '내림'], [1, '넘김']] as const).map(([v, n]) => `<button data-swept="${v}" class="${!!l.swept === !!v ? 'on' : ''}" aria-pressed="${!!l.swept === !!v}">${n}</button>`).join('')}</div>` : '');
export function cutHeads(l: Look, can: (hair: string) => boolean = () => true): string {
  return CUTS[l.sex].map(([group, list]) => `<h4>${group}</h4>${heads('hair', list.map((h): Head => [h, HAIR[h]!, h === l.hair, looks({ ...l, hair: h, tall: TALL.m, heavy: 0, strong: 0 }), !can(h)]), true)}`).join('');
}
/** Takes the missing small pictures in `el` one after another for as long as `going`. */
export async function develop(el: HTMLElement, shot: Model['shot'], going: () => boolean) {
  for (const b of el.querySelectorAll<HTMLElement>('.heads button:not(:has(img))')) { const look = b.dataset.look!, k = Object.keys(b.dataset).find((q) => q !== 'look')!, key = k + look, l = JSON.parse(look) as Look, u = shots.get(key) ?? await shot(l, k !== 'hair', k === 'hair' && BEHIND.has(l.hair) ? 2.5 : undefined); shots.set(key, u); if (shots.size > 160) shots.delete(shots.keys().next().value!); if (!going()) return; b.querySelector('i')!.innerHTML = `<img src="${u}" alt="">`; }
}
/** Draws the choice into `el` and calls `done` with the look. The last one made is offered again. */
export function mirror(el: HTMLElement, model: Model, done: (l: Look) => void, back: () => void) {
  let l = looks(kept()), tab = 'body', turn = 0.35, preview = 0, near = false, round = 0; const other: Partial<Record<Look['sex'], Look>> = {};
  const show = () => model.show(islandLook(l, preview * 24), turn, near), slide = (k: string, name: string, low: string, high: string, v: number, min = -1, max = 1, step = 0.05, unit = '') => `<label class="slide"><b>${name}</b><i>${low}</i><input type="range" data-slide="${k}" min="${min}" max="${max}" step="${step}" value="${v}" aria-label="${name}"><i>${high}</i>${unit ? `<output>${v}${unit}</output>` : ''}</label>`;
  const dots = (k: string, name: string, list: string[], on: number) => `<h4>${name}</h4><div class="dots">${list.map((c, i) => `<button data-${k}="${i}" class="${i === on ? 'on' : ''}" aria-pressed="${i === on}" aria-label="${name} ${i + 1}" style="--c:${c}" title="${c === 'transparent' ? '없음' : name+' '+(i+1)}" data-clear="${c === 'transparent'}"></button>`).join('')}</div>`;
  const choices = (key: string, labels: string[], selected: number) =>
    '<div class="look-options">' + labels.map((s,i) => `<button data-${key}="${i}" class="${selected === i ? 'on' : ''}" aria-pressed="${selected === i}">${s}</button>`).join('') + '</div>';
  const PAGE: Record<string, () => string> = {
    body: () => `<h4>성별</h4><div class="two">${([['f', '여자'], ['m', '남자']] as const).map(([k, n]) => `<button data-sex="${k}" class="${l.sex === k ? 'on' : ''}" aria-pressed="${l.sex === k}">${n}</button>`).join('')}</div><h4>체형</h4>${slide('tall', '키', '', '', l.tall, TALL.min, TALL.max, 1, 'cm')}${slide('heavy', '몸집', '마름', '통통함', l.heavy)}${slide('strong', '근육', '적음', '많음', l.strong)}${dots('skin', '피부색', SKINS.map((s) => s[0]), l.skin)}`,
    face: () => `${heads('face', FACES.map((f, i) => [String(i), `얼굴 ${i + 1}`, looks({ ...l, face: f }).face === l.face || JSON.stringify(looks({ ...l, face: f }).face) === JSON.stringify(l.face), looks({ ...l, face: f, tall: TALL.m, heavy: 0, strong: 0, beard: 'none' })]))}${dots('eyes', '눈 색', IRISES.map((s) => s[0]), l.eyes)}
      <details><summary>세부 조정</summary>${FEATURES.map((f) => `<h4>${f.part}</h4>${f.list.map(([k, n, lo, hi]) => slide(k, n, lo, hi, l.face[k] ?? 0)).join('')}`).join('')}</details>`,
    hair: () => `${cutHeads(l)}${fringe(l)}${strandsOf(l.hair, l.swept).map(([k, n, lo, hi]) => slide(k, n, lo, hi, l.strand?.[k] ?? 0)).join('')}${dots('dye', '머리색', DYES, l.dye)}${dots('tips', '끝머리 색', TIPS, l.tips)}`,
    beard: () => heads('beard', BEARDS.map((b) => [b, BEARD[b]!, l.beard === b, looks({ ...l, beard: b, tall: TALL.m, heavy: 0, strong: 0 })])),
    wear: () => `${dots('shirt', '셔츠 색', SHIRTS.map((s) => s[0]), l.shirt)}${dots('pants', '바지 색', FABRIC.concat(TROUSERS.slice(1).map(t => t[0])), l.legs ? FABRIC.length + l.legs - 1 : l.pants)}${dots('boots', '운동화 색', FABRIC, l.boots)}`,
  };
  const draw = (focus = '') => {
    const at = focus.startsWith('[data-tab') ? 0 : el.querySelector('.page')?.scrollTop ?? 0; const expanded = el.querySelector('details')?.open && !focus.startsWith('[data-tab'); el.innerHTML = `<div class="stand"><div class="future"><div class="future-title">섬에서 달라지는 모습<button data-natural="${Number(!l.natural)}" aria-pressed="${l.natural}">${l.natural ? "켜짐" : "꺼짐"}</button></div>${l.natural ? choices("preview", ["처음", "3일 후", "7일 후", "21일 후"], [0,3,7,21].indexOf(preview)) : ""}<small>${l.natural ? "시간이 흐른 모습을 미리 봅니다. 처음 모습으로 시작합니다." : "처음 꾸민 모습을 유지합니다."}</small></div><p>끌면 돌아가고, 휠로 확대합니다</p></div><aside><header><h2>내 모습</h2><button data-any>${icon('dice')}<span>무작위</span></button></header><nav>${TABS.filter(([k]) => k !== 'beard' || l.sex === 'm').map(([k, n, ic]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}" aria-pressed="${k === tab}">${icon(ic)}<span>${n}</span></button>`).join('')}</nav><div class="page">${PAGE[tab]!()}</div><footer><button data-back class="back">뒤로</button><button data-next>다음</button></footer></aside>`;
    if (expanded && el.querySelector('details')) el.querySelector('details')!.open = true; el.querySelector('.page')!.scrollTop = at; if (focus) el.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true }); show(); { const mine = ++round; void develop(el, model.shot, () => mine === round); }
  };
  const leave = () => { round++; el.onclick = el.oninput = el.onpointerdown = el.onpointermove = el.onwheel = null; };
  el.oninput = (e) => { const t = e.target as HTMLInputElement, k = t.dataset.slide; if (!k) return; const v = Number(t.value); l = looks(k === 'tall' || k === 'heavy' || k === 'strong' ? { ...l, [k]: v } : STRANDS.some(([s]) => s === k) ? { ...l, strand: { ...l.strand, [k]: v } } : { ...l, face: { ...l.face, [k]: v } }); const o = t.parentElement!.querySelector('output'); if (o) o.textContent = `${v}cm`; show(); };
  el.onpointerdown = (e) => { const s = (e.target as HTMLElement).closest('.stand'); if (s && !(e.target as HTMLElement).closest('.future')) s.setPointerCapture(e.pointerId); };
  el.onpointermove = (e) => { if (e.buttons & 1 && (e.target as HTMLElement).closest('.stand')) { turn += e.movementX * 0.011; show(); } };
  el.onwheel = (e) => { if ((e.target as HTMLElement).closest('.stand')) { near = e.deltaY < 0; show(); } };
  el.onclick = (e) => {
    const b = (e.target as HTMLElement).closest('button'), d = b?.dataset; if (!d) return; e.stopPropagation(); const [k, v] = Object.entries(d).find(([q]) => q !== 'look')!;
    if (k === 'back' || k === 'next') { leave(); localStorage.setItem(KEPT, JSON.stringify(l)); return k === 'back' ? back() : done(l); }
    if (k === 'preview') { preview = [0,3,7,21][Number(v)] ?? 0; draw(); return; }
    if (k === 'swept') l = looks({ ...l, swept: v === '1' });
    if (k === 'natural') { l = { ...l, natural: !l.natural }; preview = 0; draw(); return; }
    if (k === 'tab') { tab = v!; near = TABS.find((t) => t[0] === tab)![3]; }
    if (k === 'any') { l = { ...anyone(Math.random), natural: l.natural }; preview = 0; } if (k === 'sex' && v !== l.sex) { other[l.sex] = l; l = other[v as Look['sex']] ?? looks({ ...SEATS[v === 'f' ? 1 : 0]!, skin: l.skin, dye: l.dye, eyes: l.eyes, shirt: l.shirt, legs: l.legs, pack: l.pack, pants: l.pants, boots: l.boots, tips: l.tips, natural: l.natural, heavy: l.heavy, strong: l.strong }); }
    if (k === 'hair' || k === 'beard') l = looks({ ...l, [k]: v }); if (k === 'face') l = looks({ ...l, face: FACES[Number(v)] }); if (['skin', 'dye', 'eyes', 'shirt', 'tips', 'pants', 'boots'].includes(k)) l = looks({ ...l, [k]: Number(v) });
    if (k === 'pants') l.legs = Math.max(0, Number(v) - FABRIC.length + 1); if (!l.natural || k === 'hair' || k === 'beard') preview = 0; if (tab === 'beard' && l.sex === 'f') tab = 'hair'; draw(`[data-${k}="${v}"]`);
  }; draw();
}
