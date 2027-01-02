// Unpacks models in a thread of its own, so that the game goes on while one arrives.
import { unzlibSync } from 'three/addons/libs/fflate.module.js';
import { corners, type Entry } from './unpack.ts';

const here = self as unknown as { onmessage: (m: MessageEvent<[number, Entry, Uint8Array]>) => void; postMessage(m: unknown, give: ArrayBuffer[]): void };
here.onmessage = ({ data: [n, e, z] }) => { const c = corners(e, unzlibSync(z)); here.postMessage([n, c], [c.p, c.d, c.c, c.u, c.idx].map((a) => a.buffer)); };
