// Updates for the Windows app. The game itself is one archive of some 15 MB, so only that is fetched from GitHub Releases;
// it is kept beside the saves and `boot.ts` opens the newest one. The installed folder is never changed.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const VERSION = /^\d{1,5}\.\d{1,5}\.\d{1,5}$/, FILE = /^(\d+\.\d+\.\d+)\.asar$/, MAX = 300e6, WAIT = { note: 15_000, game: 20 * 60_000 };
/** What `latest.json` of a release says. */
export interface Latest { version: string; /** the Electron it was made for */ electron: string; sha256: string; size: number }
/** A newer version; `ready` when it opens at the next start, otherwise the whole app has to be fetched by hand. */
export interface Fresh { version: string; ready: boolean }
type Get = (url: string, init: { signal: AbortSignal }) => Promise<Response>;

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

/** Asks `base` (a repository's releases page) for a newer version than the running one and keeps it for the next start. */
export async function look({ base, dir, version, electron, get }: { base: string; dir: string; version: string; electron: string; get: Get }): Promise<Fresh | null> {
  const note = await get(`${base}/latest/download/latest.json`, { signal: AbortSignal.timeout(WAIT.note) }); if (!note.ok) return null; const l = (await note.json()) as Latest;
  // The version becomes a file name, so nothing but numbers may pass.
  if (!VERSION.test(l.version) || !/^[0-9a-f]{64}$/.test(l.sha256) || !(l.size > 0 && l.size < MAX)) throw new Error('latest.json is not right');
  if (!newer(l.version, version) || said(dir, 'bad') === l.version) return null; if (l.electron !== electron) return { version: l.version, ready: false };
  const to = join(dir, `${l.version}.asar`), part = join(dir, 'part'); if (plain(() => existsSync(to))) return { version: l.version, ready: true };
  const got = await get(`${base}/download/v${l.version}/app.asar`, { signal: AbortSignal.timeout(WAIT.game) }); if (!got.ok) throw new Error(`app.asar: ${got.status}`);
  const all = Buffer.from(await got.arrayBuffer()); if (all.length !== l.size || createHash('sha256').update(all).digest('hex') !== l.sha256) throw new Error('app.asar arrived broken');
  mkdirSync(dir, { recursive: true }); writeFileSync(part, all); plain(() => renameSync(part, to)); return { version: l.version, ready: true };
}
