// How a model of the packed file turns back into corners. It knows nothing of three.js, for it also runs beside the game (`unpack-aside.ts`).

/** A model in the file: its name, seed, whether it is the plain one for far away, its corners and indices, its box, the numbers its stuffs and its cards are made of, and the bytes it takes. */
export type Entry = [name: string, seed: number, far: 0 | 1, corners: number, indices: number, box: number[], stuffs: number[], cards: number[], zipped: number];
/* Places are kept to a 65535th of the shape's size, directions folded onto a square, colours as half floats: none of it can be seen. What tells a stuff or a bark (`tone.w`, `uv`) is kept exactly, for the shaders ask for thresholds there: the few numbers that occur are in a list, and a corner holds which. */
export const Q = 65535, sign = (v: number) => (v < 0 ? -1 : 1);
/** How many numbers stand for a corner: 3 places, 2 directions, 3 colours, its stuff and 2 of its card. */
export const ROWS = 11, /** how many such numbers stand for a triangle's corner */ long = (n: number) => (n > Q ? 2 : 1), sizeOf = ([, , , n, t]: Entry) => (n * ROWS + t * long(n)) * 2;
function row(from: Uint8Array, at: number, n: number): Uint16Array<ArrayBuffer> { const v = new Uint16Array(n); let was = 0; for (let i = 0; i < n; i++) { const z = from[at + i]! | (from[at + n + i]! << 8); was = (was + ((z >> 1) ^ -(z & 1))) & 0xffff; v[i] = was; } return v; }
/** A half float as the number it stands for. */
const whole = (h: number) => { const e = (h >> 10) & 31, f = h & 1023, v = e ? (1 + f / 1024) * 2 ** (e - 15) : f * 2 ** -24; return h & 0x8000 ? -v : v; };
/** The corners of a shape: places, directions, colours with the stuff, cards, and its triangles. */
export interface Corners { p: Float32Array<ArrayBuffer>; d: Float32Array<ArrayBuffer>; c: Float32Array<ArrayBuffer>; u: Float32Array<ArrayBuffer>; idx: Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer> }
/** Reads one shape out of its unzipped bytes. */
export function corners([, , , n, t, box, stuffs, cards]: Entry, from: Uint8Array): Corners {
  const at = (k: number) => row(from, k * n * 2, n), X = at(0), Y = at(1), Z = at(2), A = at(3), B = at(4), R = at(5), G = at(6), H = at(7), S = at(8), U = at(9), V = at(10), p = new Float32Array(n * 3), d = new Float32Array(n * 3), c = new Float32Array(n * 4), u = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const a = i * 3, q = i * 4; p[a] = box[0]! + X[i]! / Q * box[3]!; p[a + 1] = box[1]! + Y[i]! / Q * box[4]!; p[a + 2] = box[2]! + Z[i]! / Q * box[5]!; c[q] = whole(R[i]!); c[q + 1] = whole(G[i]!); c[q + 2] = whole(H[i]!); c[q + 3] = stuffs[S[i]!]!; u[i * 2] = cards[U[i]!]!; u[i * 2 + 1] = cards[V[i]!]!;
    let x = ((A[i]! << 16) >> 16) / 32767, y = ((B[i]! << 16) >> 16) / 32767; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const was = x; x = (1 - Math.abs(y)) * sign(x); y = (1 - Math.abs(was)) * sign(y); } const l = Math.hypot(x, y, z); d[a] = x / l; d[a + 1] = y / l; d[a + 2] = z / l;
  }
  const low = row(from, ROWS * n * 2, t); if (long(n) === 1) return { p, d, c, u, idx: low }; const high = row(from, (ROWS * n + t) * 2, t); return { p, d, c, u, idx: Uint32Array.from(low, (v, i) => v + high[i]! * 65536) };
}
