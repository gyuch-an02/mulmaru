// The islands this computer can go on with: the ones played alone live in the browser's storage, the ones played
// together live on the computer that hosts them, and here only what is needed to list them.

/** One line of the list. `key` is an island played alone, `code` one played together. */
export interface Isle { key?: string; code?: string; /** 0 when nothing but the code is known */ day: number; diff: string; /** when it was last played, in ms */ at: number; seed?: number; lay?: number; /** the others who play there */ with: string[]; /** this computer hosts it */ here?: boolean; /** one's own person is already there */ mine?: boolean; /** the address the player typed to reach it */ host?: string; /** why it cannot be read */ broken?: string }
/** What a host tells about a room it keeps. */
export interface Saved { code: string; day: number; diff: string; at: number; with: string[]; mine: boolean; /** why its file cannot be read */ broken?: string }

// The first island was saved under the bare name, before there could be several. It stays there.
const ALONE = 'mulmaru.save', ROOM = 'mulmaru.room.', ROOMS = 'mulmaru.rooms', MOST = 20;
const read = <T>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') as T | null; } catch { return null; } };
/** The day an hour of the world falls on, counted from 1. */
export const dayOf = (hour: number) => Math.floor(hour / 24) + 1;

/** A name for a new island played alone. */
export function newKey(now = Date.now()): string { let n = now; while (localStorage.getItem(`${ALONE}.${n.toString(36)}`) !== null) n++; return `${ALONE}.${n.toString(36)}`; }
/** Writes an island down with the time beside it. ponytail: the browser keeps about 5 MB, some fifty islands; move them to files in the app if that fills up. */
export const keepAlone = (key: string, text: string, now = Date.now()) => localStorage.setItem(key, `{"at":${now},${text.slice(1)}`);

/** Rooms this computer has been in, where one's person is already known. */
export const beenIn = () => read<string[]>(ROOMS) ?? [];
/** Remembers a room for the list; what is not told stays as it was. */
export function keepRoom(code: string, about: Partial<Isle> = {}) { const been = beenIn(), all = [...been.filter((c) => c !== code), code]; for (const c of all.splice(0, Math.max(0, all.length - MOST))) localStorage.removeItem(ROOM + c); localStorage.setItem(ROOMS, JSON.stringify(all)); localStorage.setItem(ROOM + code, JSON.stringify({ ...read<object>(ROOM + code), ...about })); }

/** Takes an island off this computer's list. A room hosted here is deleted by the host itself. */
export function forget(i: Isle) { if (i.key) localStorage.removeItem(i.key); if (i.code) { localStorage.removeItem(ROOM + i.code); localStorage.setItem(ROOMS, JSON.stringify(beenIn().filter((c) => c !== i.code))); } }

/** Every island to go on with, the last played first. `saved` are the rooms this computer hosts. */
export function isles(saved: Saved[] = []): Isle[] {
  const out: Isle[] = [], been = beenIn();
  for (let n = 0; n < localStorage.length; n++) { const key = localStorage.key(n)!; if (key !== ALONE && !key.startsWith(`${ALONE}.`)) continue; let d: { at?: number; hour: number; diff: string; seed: number; lay?: number }; try { d = JSON.parse(localStorage.getItem(key)!) as typeof d; if (!Number.isFinite(d?.hour)) throw new Error('the hour is missing'); } catch (e) { /* listed all the same, or it would seem to have vanished */ console.error(`island ${key} cannot be read`, e); out.push({ key, day: 0, diff: '', at: 0, with: [], broken: String(e) }); continue; } out.push({ key, day: dayOf(d.hour), diff: d.diff, at: d.at ?? 0, seed: d.seed, lay: d.lay ?? 1, with: [] }); }
  for (const code of new Set([...been, ...saved.map((s) => s.code)])) { const here = saved.find((s) => s.code === code); out.push({ day: 0, diff: '', at: 0, with: [], mine: true, ...read<Partial<Isle>>(ROOM + code), ...here, here: !!here, code }); }
  return out.sort((a, b) => b.at - a.at);
}
