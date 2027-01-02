// Updates for the Windows app. The game itself is one archive, and only what changed in it is fetched from GitHub Releases:
// its head names every file by its hash, and files the running version has too are taken from there. It is kept beside the saves and `boot.ts` opens the newest one. The installed folder is never changed.
import { createHash } from 'node:crypto';
import { closeSync, existsSync, fstatSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const VERSION = /^\d{1,5}\.\d{1,5}\.\d{1,5}$/, FILE = /^(\d+\.\d+\.\d+)\.asar$/, MAX = 300e6, WAIT = { note: 15_000, game: 20 * 60_000 };
/** What `latest.json` of a release says. */
export interface Latest { version: string; /** the Electron it was made for */ electron: string; sha256: string; size: number }
/** A newer version; `ready` when it opens at the next start, otherwise the whole app has to be fetched by hand. */
export interface Fresh { version: string; ready: boolean }
type Get = (url: string, init: { signal: AbortSignal; headers?: Record<string, string> }) => Promise<Response>;

/** Electron's fs takes an .asar for a folder; this handles it as the plain file it is. */
function plain<T>(f: () => T): T { const p = process as { noAsar?: boolean }, was = p.noAsar; p.noAsar = true; try { return f(); } finally { p.noAsar = was; } }
const said = (dir: string, name: string) => { try { return readFileSync(join(dir, name), 'utf8'); } catch { return ''; } };

/** True when version `a` comes after `b`. */
export function newer(a: string, b: string): boolean { const p = a.split('.').map(Number), q = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (p[i] !== q[i]) return p[i]! > q[i]!; return false; }

/** The archive to open in place of the installed version `own`, or null. One that did not get as far as `settled` last time is given up. */
export function pick(dir: string, own: string): string | null {
  return plain(() => {
    if (!existsSync(dir)) return null; const failed = said(dir, 'trying'); if (failed) { writeFileSync(join(dir, 'bad'), failed); rmSync(join(dir, 'trying')); }
    const bad = said(dir, 'bad'), all = readdirSync(dir).map((f) => FILE.exec(f)?.[1]).filter((v) => v !== undefined), best = all.filter((v) => v !== bad && newer(v, own)).sort((a, b) => (newer(a, b) ? -1 : 1))[0];
    for (const v of all) if (v !== best) try { rmSync(join(dir, `${v}.asar`)); } catch { /* still held; next time */ }
    if (!best) return null; writeFileSync(join(dir, 'trying'), best); return join(dir, `${best}.asar`);
  });
}
/** The running version has opened its window, so it is a good one. */
export function settled(dir: string, version: string): void { if (said(dir, 'trying') === version) rmSync(join(dir, 'trying')); }

/** A file in an archive: where it lies and its hash. */
interface Piece { at: number; size: number; hash: string }
/** Reads the head of an archive: the first 16 bytes say how long it is, the files follow right after it. */
function pieces(head: Buffer): Piece[] {
  const out: Piece[] = [], from = 8 + head.readUInt32LE(4); type Node = { files?: Record<string, Node>; size?: number; offset?: string; integrity?: { hash: string } };
  const walk = (n: Node) => { for (const f of Object.values(n.files ?? {})) if (f.files) walk(f); else if (f.size && f.offset !== undefined) out.push({ at: from + Number(f.offset), size: f.size, hash: f.integrity?.hash ?? '' }); }; walk(JSON.parse(head.toString('utf8', 16, 16 + head.readUInt32LE(12))) as Node); return out.sort((a, b) => a.at - b.at);
}
/** Puts the archive at `url` together out of the one at `own` and the parts that changed. Null when that would save nothing or the other side does not hand out parts. */
export async function patch(url: string, size: number, own: string, get: Get, signal: AbortSignal): Promise<Buffer | null> {
  const some = async (a: number, b: number) => { const r = await get(url, { signal, headers: { Range: `bytes=${a}-${b - 1}` } }); if (r.status !== 206) { await r.body?.cancel(); return null; } const d = Buffer.from(await r.arrayBuffer()); if (d.length !== b - a) throw new Error('a part is short'); return d; };
  const fd = plain(() => openSync(own, 'r')); try {
    const mine = (a: number, n: number) => { const d = Buffer.alloc(n); if (readSync(fd, d, 0, n, a) !== n) throw new Error('the own archive is short'); return d; }, had = new Map(pieces(mine(0, Math.min(fstatSync(fd).size, 8 + mine(0, 8).readUInt32LE(4)))).filter((p) => p.hash).map((p) => [`${p.hash}${p.size}`, p.at]));
    const first = await some(0, 16); if (!first) return null; const end = 8 + first.readUInt32LE(4); if (end > size) throw new Error('the head is not right'); const head = await some(0, end); if (!head) return null;
    const all = Buffer.alloc(size), gaps: [number, number][] = []; head.copy(all); let to = end; const miss = (a: number, b: number) => { const l = gaps.at(-1); if (l && a - l[1] < 65536) l[1] = b; else if (b > a) gaps.push([a, b]); };
    for (const p of pieces(head)) { if (p.at + p.size > size) throw new Error('the head is not right'); if (p.at > to) miss(to, p.at); const at = had.get(`${p.hash}${p.size}`); if (at === undefined) miss(p.at, p.at + p.size); else mine(at, p.size).copy(all, p.at); to = Math.max(to, p.at + p.size); } if (to < size) miss(to, size);
    if (gaps.reduce((s, [a, b]) => s + b - a, 0) > size * 0.8) return null; for (const [a, b] of gaps) { const d = await some(a, b); if (!d) return null; d.copy(all, a); } return all;
  } finally { closeSync(fd); }
}

/** Asks `base` (a repository's releases page) for a newer version than the running one and keeps it for the next start. */
export async function look({ base, dir, version, electron, get, own }: { /** the archive that is running */ own?: string; base: string; dir: string; version: string; electron: string; get: Get }): Promise<Fresh | null> {
  const note = await get(`${base}/latest/download/latest.json`, { signal: AbortSignal.timeout(WAIT.note) }); if (!note.ok) return null; const l = (await note.json()) as Latest;
  // The version becomes a file name, so nothing but numbers may pass.
  if (!VERSION.test(l.version) || !/^[0-9a-f]{64}$/.test(l.sha256) || !(l.size > 0 && l.size < MAX)) throw new Error('latest.json is not right');
  if (!newer(l.version, version) || said(dir, 'bad') === l.version) return null; if (l.electron !== electron) return { version: l.version, ready: false };
  const to = join(dir, `${l.version}.asar`), part = join(dir, 'part'); if (plain(() => existsSync(to))) return { version: l.version, ready: true };
  const url = `${base}/download/v${l.version}/app.asar`, signal = AbortSignal.timeout(WAIT.game), right = (b: Buffer) => b.length === l.size && createHash('sha256').update(b).digest('hex') === l.sha256;
  let all = own ? await patch(url, l.size, own, get, signal).catch((e: unknown) => { console.warn('the whole update is fetched', e); return null; }) : null;
  if (!all || !right(all)) { const got = await get(url, { signal }); if (!got.ok) throw new Error(`app.asar: ${got.status}`); all = Buffer.from(await got.arrayBuffer()); if (!right(all)) throw new Error('app.asar arrived broken'); }
  mkdirSync(dir, { recursive: true }); writeFileSync(part, all); plain(() => renameSync(part, to)); return { version: l.version, ready: true };
}
