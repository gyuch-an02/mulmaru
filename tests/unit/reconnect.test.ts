import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { BACK, playTogether, type Link } from '../../src/net/link.ts';

/** A line that the test answers or cuts. */
class Line { static all: Line[] = []; static OPEN = 1; readyState = 1; onopen?: () => void; onmessage?: (m: { data: string }) => void; onclose?: () => void; constructor(readonly url: string) { Line.all.push(this); } send() {} close() { this.onclose?.(); } say(e: object) { this.onmessage?.({ data: JSON.stringify(e) }); } }
let heard: Record<string, unknown>[], link: Link; const last = () => Line.all.at(-1)!;
/** The host stays away for `ms`: every new line fails at once. */
const away = (ms: number) => { for (let t = 0; t < ms; t += 1000) { const n = Line.all.length; vi.advanceTimersByTime(1000); if (Line.all.length > n) last().onclose?.(); } };
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('WebSocket', Line); vi.stubGlobal('location', { protocol: 'http:', host: 'here' }); vi.stubGlobal('localStorage', { getItem: () => 'k'.repeat(32), setItem() {} }); Line.all = []; heard = []; link = playTogether({ code: 'BCDF' }, '나래', (e) => heard.push(e)); last().say({ e: 'room', code: 'BCDF' }); });
afterEach(() => { link.close(); vi.useRealTimers(); vi.unstubAllGlobals(); });
const refused = () => heard.some((e) => e.e === 'refused');

it('a_guest_waits_ten_minutes_for_the_host', () => { last().onclose!(); away(BACK.ms - 10_000); expect(refused()).toBe(false); away(20_000); expect(heard.at(-1)).toEqual({ e: 'refused', why: 'gone' }); });
it('coming_back_starts_the_wait_anew', () => { last().onclose!(); away(BACK.ms - 10_000); vi.advanceTimersByTime(BACK.every); last().say({ e: 'room', code: 'BCDF' }); last().onclose!(); away(BACK.ms - 10_000); expect(refused()).toBe(false); });
it('a_seat_the_host_still_holds_is_tried_again', () => { last().onclose!(); vi.advanceTimersByTime(BACK.every); const n = Line.all.length; last().say({ e: 'refused', why: 'twice' }); expect(refused()).toBe(false); vi.advanceTimersByTime(BACK.every); expect(Line.all.length).toBe(n + 1); });
it('leaving_ends_the_tries', () => { last().onclose!(); link.close(); const n = Line.all.length; vi.advanceTimersByTime(60_000); expect(Line.all.length).toBe(n); });
it('who_never_got_in_gives_up_soon', () => { link.close(); heard.length = 0; link = playTogether({ code: 'BCDF' }, '나래', (e) => heard.push(e)); last().onclose!(); away(60_000); expect(refused()).toBe(true); });
