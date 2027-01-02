// Ways to reach the graphics card. Chromium refuses some cards and drivers, and on some computers the process that
// speaks to the card cannot start inside its sandbox; then the page gets neither WebGPU nor WebGL. The way that worked is kept beside the saves.
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

/** Chromium's switches for each way, the first being the usual one: then plainer drawing of the window, then the graphics process outside its sandbox (the window opens no page but the game's own), and last WebGL over the driver's OpenGL instead of Direct3D. */
export const WAYS: readonly (readonly (readonly [name: string, value?: string])[])[] = [[], ...[[], [['disable-gpu-sandbox']], [['disable-gpu-sandbox'], ['use-angle', 'gl'], ['ignore-gpu-blocklist']]].map((more) => [['disable-direct-composition'], ['disable-features', 'SkiaGraphite'], ...more] as [string, string?][])];
/** What came of asking for another way: the app opens `again`, `none` is left, or the start failed of something `other` than the graphics card. */
export type Another = 'again' | 'none' | 'other';
/** The way written down in `file`, or the usual one. */
export function wayIn(file: string): number { try { const n = Number(readFileSync(file, 'utf8').split('\n')[0] || NaN); return Number.isInteger(n) && n > 0 && n < WAYS.length ? n : 0; } catch { return 0; } }
/** Why the ways before the one in `file` failed, in the words of the card. */
export function whyIn(file: string): string { try { return readFileSync(file, 'utf8').split('\n').slice(1).join('\n'); } catch { return ''; } }
/** The way `now` has failed for `why`: writes down the next and says true, or forgets them all after the last, so that a new driver is met with the usual one. */
export function nextWay(file: string, now: number, why = ''): boolean { if (now + 1 < WAYS.length) { writeFileSync(file, [now + 1, whyIn(file), `${now}: ${why}`].filter((q) => q !== '').join('\n')); return true; } if (existsSync(file)) rmSync(file); return false; }
