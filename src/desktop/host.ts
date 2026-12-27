// The server inside the Windows app. It gives the page to this computer only; when someone hosts or reopens a room
// it also listens on the home network, where a friend's app finds the room by its code.
import { createSocket, type Socket } from 'node:dgram';
import { createReadStream, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import type { Duplex } from 'node:stream';
import type { Saved } from '../net/isles.ts';
import { attachCoop, CODE } from '../net/server.ts';

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.webp': 'image/webp', '.webm': 'video/webm', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json' };
const ASK = /^mulmaru find ([A-Z]{4})$/, HERE = /^mulmaru here ([A-Z]{4}) (\d{1,5})$/, FIND = { tries: 5, every: 350 };
export interface HostOptions { /** the built page */ pages: string; saves: string; /** the page's own port, on this computer only */ port: number; /** the port friends use, for the game and for finding it */ lanPort: number; /** which network card to open; a check keeps to 127.0.0.1 */ bind?: string }
export interface Host { url: string; openLan(): Promise<string[]>; find(code: string): Promise<string | null>; rooms(key: string): Saved[]; drop(code: string): boolean; close(): Promise<void> }

/** This computer's addresses on the home network, and where each network hears everyone. */
export function networks(): { address: string; all: string }[] { return Object.values(networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => { const m = n!.netmask.split('.').map(Number); return { address: n!.address, all: n!.address.split('.').map((q, i) => (Number(q) | (~m[i]! & 255))).join('.') }; }); }
/** True when a page may talk to this server: one it served itself, or the game's own page on the friend's computer. */
export function welcome(origin: string | undefined, host: string | undefined): boolean { if (!origin) return true; try { const u = new URL(origin); return u.protocol === 'http:' && (u.hostname === '127.0.0.1' || u.host === host); } catch { return false; } }

/** Starts the server; nothing is open to the network until `openLan`. */
export async function startHost({ pages, saves, port, lanPort, bind = '0.0.0.0' }: HostOptions): Promise<Host> {
  const serve = (req: IncomingMessage, res: ServerResponse) => {
    let path: string; try { path = normalize(decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)); } catch { res.writeHead(400).end(); return; } const file = join(pages, path === sep ? 'index.html' : path);
    if (!file.startsWith(normalize(pages) + sep) || (req.method !== 'GET' && req.method !== 'HEAD')) { res.writeHead(404).end(); return; } let size: number; try { const s = statSync(file); if (!s.isFile()) throw 0; size = s.size; } catch { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'content-length': size, 'x-content-type-options': 'nosniff' }); if (req.method === 'HEAD') res.end(); else createReadStream(file).on('error', () => res.destroy()).pipe(res);
  };
  const listen = (s: Server, p: number, on: string) => new Promise<number>((ok, no) => { s.once('error', no); s.listen(p, on, () => { s.off('error', no); ok((s.address() as { port: number }).port); }); });
  const rooms = createServer(), coop = attachCoop(rooms, saves), door = () => createServer(serve).on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => { if (welcome(req.headers.origin, req.headers.host)) rooms.emit('upgrade', req, socket, head); else socket.destroy(); });
  const own = door(), at = await listen(own, port, '127.0.0.1'); let shut = false, lan: Server | null = null, ear: Socket | null = null, opening: Promise<string[]> | null = null;
  const openLan = () => (opening ??= (async () => {
    const s = door(), p = await listen(s, lanPort, bind); lan = s; const e = createSocket({ type: 'udp4', reuseAddr: false }); e.on('message', (m, from) => { const code = ASK.exec(m.toString('latin1'))?.[1]; if (code && coop.has(code)) e.send(`mulmaru here ${code} ${p}`, from.port, from.address); }); e.on('error', () => e.close());
    await new Promise<void>((ok) => { e.once('error', () => ok()); e.bind(p, bind, () => { ear = e; ok(); }); }); return networks().map((n) => (p === 47322 ? n.address : `${n.address}:${p}`));
  })().catch((e: unknown) => { opening = null; throw e; }));
  return {
    url: `http://127.0.0.1:${at}/`, openLan, rooms: coop.list, drop: coop.drop,
    find: async (raw) => {
      const code = raw.toUpperCase(); if (!CODE.test(code)) return null; if (coop.has(code)) { await openLan(); return `127.0.0.1:${at}`; }
      const s = createSocket('udp4'); try { return await new Promise<string | null>((ok) => { s.on('error', () => ok(null)); s.on('message', (m, from) => { const h = HERE.exec(m.toString('latin1')); if (h && h[1] === code && Number(h[2]) < 65536) ok(`${from.address}:${h[2]}`); });
        s.bind(0, bind, () => { s.setBroadcast(true); const to = bind === '127.0.0.1' ? ['127.0.0.1'] : ['255.255.255.255', ...networks().map((n) => n.all)]; let n = 0; const ask = () => { if (n++ >= FIND.tries) { ok(null); return; } for (const a of to) s.send(`mulmaru find ${code}`, lanPort, a, () => { /* a card that is down says nothing */ }); setTimeout(() => { try { ask(); } catch { ok(null); } }, FIND.every); }; ask(); }); }); } finally { s.close(); }
    },
    close: async () => { if (shut) return; shut = true; coop.stop(); ear?.close(); for (const s of [own, lan]) if (s) { s.closeAllConnections(); await new Promise((ok) => s.close(ok)); } },
  };
}
