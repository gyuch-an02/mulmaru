// Which of the things in reach the hands turn to.

/** Something in reach: its name, how far it is (less comes first), how far the mouse is from it in shares of its size, and whether it is company. */
export interface Reached { key: string; s: number; off: number; /** a friend or the dog: they stand about anywhere, so whatever else is there comes first */ shy?: number }
/** What the mouse lies on comes first, then what is nearest, then company. What was chosen a moment ago is kept while another is hardly nearer. */
export function pick<T extends Reached>(all: readonly T[], was = ''): T | null {
  const at = all.filter((q) => q.off < 1).sort((a, b) => a.off - b.off)[0]; if (at) return at;
  const rank = (q: T) => q.s + (q.shy ?? 0) - (q.key === was ? 0.35 : 0); return [...all].sort((a, b) => rank(a) - rank(b))[0] ?? null;
}
