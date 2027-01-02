// Where a sound comes from, for two ears.
/** How far to one side a sound may go, and metres within which it stays near the middle: what lies at the feet is heard with both ears. */
export const EAR = { most: 0.7, near: 5 };
/** Which side of the picture something is on, -1 left to 1 right. `dx`, `dz`: from the listener; `turn`: the camera's. */
export function sideOf(dx: number, dz: number, turn: number): number { const d = Math.hypot(dx, dz); return d ? ((dx * Math.cos(turn) - dz * Math.sin(turn)) / Math.max(d, EAR.near)) * EAR.most : 0; }
/** The voice of a beast that threatens. */
export const threat = (k: string) => ({ bear: 'bear', old_bear: 'bear', boar: 'boar', croc: 'croc', old_croc: 'croc', wolf: 'growl', white_wolf: 'growl', tiger: 'roar', snake: 'snake', imugi: 'snake' })[k] ?? '';
/** A cat is heard: metres within which it mews at somebody and purrs beside them, seconds between two mews, and seconds of one piece of purring. */
export const PUSS = { mews: 26, purrs: 2.4, every: [9, 26] as [number, number], piece: 2.7 };
/** A cat that looks at somebody may mew; one that stalks, runs or has its mouth full does not. */
export const mews = (mode: string, d: number) => d < PUSS.mews && ['sit', 'loaf', 'wash', 'walk'].includes(mode);
/** It purrs while it rests and somebody keeps quiet close by. `still`: that one stands, sits or creeps. */
export const purrs = (mode: string, d: number, still: boolean) => still && d < PUSS.purrs && ['sit', 'loaf', 'curl', 'flop'].includes(mode);
