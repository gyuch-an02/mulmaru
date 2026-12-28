// The music: what fits the moment, short pieces made from a tune of their own, and the quiet between them.
import { clamp, lerp } from '../sim/rng.ts';

/** The pieces written here are not good enough to be heard yet: until better ones come nothing plays, and the menu does not offer their volume. */
export const PLAYS: boolean = false;
export type Mood = 'day' | 'dawn' | 'night' | 'storm' | 'danger';
export type Voice = 'pluck' | 'flute' | 'bow' | 'drum';
/** One note: when and how long in beats, its pitch, how loud, and what plays it. */
export interface Note { at: number; len: number; hz: number; vol: number; voice: Voice }
interface Tune {
  /** pitch of the lowest chord, steps of the scale in semitones, beats a minute */ root: number; scale: number[]; bpm: number;
  /** bars in a piece; seconds of quiet after it, from and to */ bars: number; rest: [number, number];
  /** the step of the scale each bar stands on */ chords: number[];
  /** the voice of the tune, how loud, and the rhythms it may take: when and how long */ lead: Voice; vol: number; beats: [number, number][][];
  /** how loud the held notes below are, and the drum: when and how loud */ bow: number; drum?: [number, number][];
}
/** The pieces for each mood. */
export const TUNES: Record<Mood, Tune> = {
  day: { root: 98, scale: [0, 2, 4, 7, 9], bpm: 66, bars: 16, rest: [70, 150], chords: [0, 4, 3, 0, 0, 2, 3, 0], lead: 'pluck', vol: 0.075, beats: [[[0, 1], [1, 1], [2, 2]], [[0, 1.5], [1.5, 0.5], [2, 1], [3, 1]], [[0, 2], [2.5, 0.5], [3, 1]]], bow: 0.012 },
  dawn: { root: 98, scale: [0, 2, 4, 7, 9], bpm: 56, bars: 8, rest: [60, 90], chords: [0, 3, 4, 0], lead: 'flute', vol: 0.05, beats: [[[0, 3], [3, 1]], [[0, 1], [1, 3]], [[0, 2], [2, 1], [3, 1]]], bow: 0.022 },
  night: { root: 73.4, scale: [0, 3, 5, 7, 10], bpm: 50, bars: 12, rest: [80, 170], chords: [0, 0, 3, 0, 2, 3, 4, 0], lead: 'pluck', vol: 0.06, beats: [[[0, 2], [2.5, 1.5]], [[1, 1], [2, 2]], [[0, 4]]], bow: 0.018 },
  storm: { root: 82.4, scale: [0, 2, 3, 5, 7, 8, 10], bpm: 72, bars: 16, rest: [20, 50], chords: [0, 0, 5, 4, 0, 3, 5, 0], lead: 'bow', vol: 0.04, beats: [[[0, 3], [3, 1]], [[0, 2], [2, 2]], [[0, 4]]], bow: 0.026, drum: [[0, 0.12], [2.5, 0.07]] },
  danger: { root: 98, scale: [0, 1, 3, 5, 7, 8, 10], bpm: 112, bars: 8, rest: [0, 0], chords: [0, 0, 1, 0, 0, 0, 5, 1], lead: 'bow', vol: 0.036, beats: [[[0, 0.5], [0.5, 0.5], [1.5, 0.5], [2, 1.5]], [[0, 0.5], [1, 0.5], [1.5, 0.5], [2.5, 1]]], bow: 0.02, drum: [[0, 0.14], [1.5, 0.08], [2, 0.11], [3.5, 0.06]] },
};
/** Seconds: how long danger is still felt after the last sign of it, the quiet after it, how fast a piece makes way for danger, for weather, and after danger. */
export const TURN = { linger: 7, after: 25, startle: 0.35, yield: 3, relief: 4 };

/** The highest note of a tune; above it the tune goes on an octave lower. */
const TOP = 1100;

/** What the moment is like. Hours are the island's clock. */
export function moodOf(now: { danger: boolean; storm: boolean; hour: number }): Mood {
  const h = ((now.hour % 24) + 24) % 24; return now.danger ? 'danger' : now.storm ? 'storm' : h >= 5 && h < 7.5 ? 'dawn' : h >= 7.5 && h < 19 ? 'day' : 'night';
}

/** Writes a piece, bar by bar of four beats: a tune, the same again, another, and the first once more, each line coming to rest. */
export function compose(mood: Mood, rand: () => number): Note[][] {
  const t = TUNES[mood], of = <V>(a: readonly V[]) => a[Math.min(a.length - 1, Math.floor(rand() * a.length))]!, n = t.scale.length, hz = (step: number, up = 0) => t.root * 2 ** (up + Math.floor(step / n) + t.scale[((step % n) + n) % n]! / 12);
  const motif = () => { let d = of([0, 2, n - 1]); return of(t.beats).map(([at, len], i) => { if (i) d = clamp(d + of([-2, -1, -1, 1, 1, 2]), -2, n + 2); return { at, len, d }; }); }, a = motif(), b = motif(), high = t.lead === 'bow' ? 1 : 2;
  return Array.from({ length: t.bars }, (_, i) => {
    const line = Math.floor(i / 4), chord = t.chords[i % t.chords.length]!, ends = i % 4 === 3, last = i === t.bars - 1, out: Note[] = [];
    const tune = line % 4 === 2 ? b : a; for (const q of ends && mood !== 'danger' ? [{ at: 0, len: 4, d: last ? 0 : of([0, 2]) }] : tune) out.push({ at: q.at, len: q.len, hz: ((f) => (f > TOP ? f / 2 : f))(hz(chord + q.d, high)), vol: t.vol * lerp(0.8, 1, rand()) * (q.at ? 0.85 : 1), voice: t.lead });
    // Held notes below, the fifth coming in a little after the first; a plucked tune also gets its low string.
    out.push({ at: 0, len: 4, hz: hz(chord), vol: t.bow, voice: 'bow' }, { at: 0.5, len: 3.5, hz: hz(chord) * 1.5, vol: t.bow * 0.55, voice: 'bow' });
    if (t.lead === 'pluck') out.push({ at: 0, len: 4, hz: hz(chord, 1), vol: t.vol * 0.7, voice: 'pluck' });
    for (const [at, vol] of last && mood !== 'danger' ? [] : t.drum ?? []) out.push({ at, len: 1, hz: 62, vol, voice: 'drum' });
    return out;
  });
}

/** What to do now: fade out what sounds within so many seconds, and play this bar from that moment on. */
export interface Cue { fade?: number; bar?: Note[]; at?: number; beat?: number }
/** Decides which piece plays when. Times are the sound card's, in seconds. */
export class Score {
  mood: Mood = 'day'; private piece: Note[][] = []; private next: number; private last = -Infinity;
  constructor(private rand: () => number, now = 0) { this.next = now + 12; }
  step(want: Mood, now: number): Cue | null {
    if (want === 'danger') this.last = now; else if (this.mood === 'danger' && now - this.last < TURN.linger) want = 'danger';
    let fade: number | undefined;
    if (want !== this.mood) {
      const was = this.mood, on = this.piece.length > 0; this.mood = want;
      if (want === 'danger') { fade = TURN.startle; this.piece = []; this.next = now; }
      else if (was === 'danger') { fade = TURN.relief; this.piece = []; this.next = now + TURN.after; }
      else if (want === 'storm' || was === 'storm') { fade = TURN.yield; this.piece = []; this.next = now + TURN.yield + 2; }
      // Day and night let a piece come to its end; the next begins soon, for the light has changed.
      else if (!on) this.next = Math.min(this.next, now + 6);
    }
    // a hitch or a hidden window: go on from now instead of catching up
    if (now > this.next + 1) this.next = now;
    if (now < this.next - 0.3) return fade === undefined ? null : { fade };
    if (!this.piece.length) { this.piece = compose(this.mood, this.rand); this.of = this.mood; }
    const t = TUNES[this.of], beat = 60 / t.bpm, at = Math.max(now, this.next), bar = this.piece.shift()!; this.next = at + beat * 4; if (!this.piece.length) this.next += lerp(t.rest[0], t.rest[1], this.rand());
    return { fade, bar, at, beat };
  }
  /** the mood the piece now playing was written for */ private of: Mood = 'day';
}
