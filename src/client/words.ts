/** A name with the particle that fits its last sound: `josa('도끼', '이가')` is 도끼가, `josa('칼', '을를')` is 칼을. The one for a closed syllable comes first. */
export const josa = (word: string, pair: '이가' | '을를' | '과와'): string => word + pair[(word.charCodeAt(word.length - 1) - 0xac00) % 28 ? 0 : 1];
