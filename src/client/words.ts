/** A name with the particle that fits its last sound: `josa('도끼', '이가')` is 도끼가, `josa('칼', '을를')` is 칼을. The one for a closed syllable comes first. */
export const josa = (word: string, pair: '이가' | '을를' | '과와'): string => word + pair[(word.charCodeAt(word.length - 1) - 0xac00) % 28 ? 0 : 1];
/** What a dial shows while one eats: it fills with the bites, from `base` by `gain`, and never below what the body has. */
export const filling = (now: number, base: number, gain: number, k: number) => Math.min(100, Math.max(now, base + Math.max(0, gain) * k));
/** Text of a player, made safe to stand in a page. */
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
