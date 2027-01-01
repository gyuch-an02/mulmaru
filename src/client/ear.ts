// Where a sound comes from, for two ears.
/** How far to one side a sound may go, and metres within which it stays near the middle: what lies at the feet is heard with both ears. */
export const EAR = { most: 0.7, near: 5 };
/** Which side of the picture something is on, -1 left to 1 right. `dx`, `dz`: from the listener; `turn`: the camera's. */
export function sideOf(dx: number, dz: number, turn: number): number { const d = Math.hypot(dx, dz); return d ? ((dx * Math.cos(turn) - dz * Math.sin(turn)) / Math.max(d, EAR.near)) * EAR.most : 0; }
/** The voice of a beast that threatens. */
export const threat = (k: string) => ({ bear: 'bear', old_bear: 'bear', boar: 'boar', croc: 'croc', old_croc: 'croc', wolf: 'growl', white_wolf: 'growl', tiger: 'roar', snake: 'snake', imugi: 'snake' })[k] ?? '';
