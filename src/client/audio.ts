// Sounds are made here from noise and tones: the air of a place, footsteps, tools, and a few sparse notes. Animals are recordings (`voices.ts`, and `cats.ts` for the cats).
import { audioContext } from '../hook.ts';
import { clamp } from '../sim/rng.ts';
import { broke } from './trouble.ts';
import { EAR } from './ear.ts';
import { CATS } from './cats.ts';
import { VOICES } from './voices.ts';
import { moodOf, PLAYS, Score, type Cue, type Mood, type Note } from './music.ts';

export interface Air { shore: number; brook?: number; wind: number; rain: number; day: number; fire: number; region: string; under: boolean; fog: number; /** what the music should fit; told from the light and the rain when left out */ mood?: Mood; /** which side the sea, the brook and the fire are on, -1 left to 1 right */ sides?: { shore: number; brook: number; fire: number }; /** under the rock, where only water drips */ deep?: boolean }
/** What has a volume of its own. */
export type Part = 'music' | 'fx' | 'nature';
export type Mix = Record<Part, number>;
/** How loud a cry is, which all lie equally loud in the file. */
const CRY: Record<string, number> = { cluck: 0.45, bleat: 0.6, bark: 1, yip: 0.4, growl: 1.1, bear: 1.5, boar: 1, croc: 1.4, howl: 0.8, deer: 0.6, gull: 0.3, frog: 0.35, whinny: 0.8, nicker: 0.45, snort: 0.4, hoof: 0.45, gallop: 0.6, meow: 0.42, mew: 0.3, purr: 0.5 };
/** Sounds of the island itself; everything else counts as effects. */
const NATURE = new Set(['gull', 'deer', 'bird', 'cricket', 'frog', 'thunder', 'bolt']);
/** Where sounds are let in: straight, and into the echo. */
interface Way { dry: AudioNode; wet: AudioNode }

export class Sound {
  private ac: AudioContext | null = null; private out!: GainNode; private noise!: AudioBuffer; private bed: Record<string, { g: GainNode; f: BiquadFilterNode; p: StereoPannerNode }> = {}; private parts!: Record<Part, { dry: GainNode; wet: GainNode }>; private to!: Way; private next = 0; private score: Score | null = null; private piece: { dry: GainNode; wet: GainNode } | null = null; private _mix: Mix = { music: 1, fx: 1, nature: 1 }; private _vol = 0.7; private crackle = 0;
  /** Browsers let sound start only after a key or a click. */
  wake() { if (this.ac && this.ac.state !== 'closed') { if (this.ac.state !== 'running') void this.ac.resume(); return; } const ac = (this.ac = audioContext()), lim = ac.createDynamicsCompressor(); if (ac.state !== 'running') void ac.resume(); this.out = ac.createGain(); this.out.gain.value = this._vol; this.out.connect(lim).connect(ac.destination); const fetched = (at: URL, to: (b: AudioBuffer) => void) => void fetch(at).then((q) => q.arrayBuffer()).then((q) => ac.decodeAudioData(q)).then(to).catch((e: unknown) => broke('sound', e)); fetched(new URL('../../assets/voices.webm', import.meta.url), (q) => { this.voices = q; }); fetched(new URL('../../assets/cats.webm', import.meta.url), (q) => { this.cats = q; }); this.noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const len = ac.sampleRate * 2.6, ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < len; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; } const rev = ac.createConvolver(); rev.buffer = ir; const echo = ac.createGain(); echo.gain.value = 0.5; echo.connect(rev).connect(this.out);
    const part = (k: Part) => { const dry = ac.createGain(), wet = ac.createGain(); dry.gain.value = wet.gain.value = this._mix[k]; dry.connect(this.out); wet.connect(echo); return { dry, wet }; }; this.parts = { music: part('music'), fx: part('fx'), nature: part('nature') }; this.to = this.parts.fx; this.score = new Score(Math.random, ac.currentTime);
    for (const [k, type, f, q] of [['sea', 'lowpass', 480, 0.4], ['wind', 'bandpass', 420, 0.7], ['rain', 'highpass', 1900, 0.3], ['leaf', 'bandpass', 2600, 0.5], ['brook', 'bandpass', 900, 0.45]] as const) { const s = ac.createBufferSource(), g = ac.createGain(), b = ac.createBiquadFilter(), p = ac.createStereoPanner(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = 0.8 + Math.random() * 0.2; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(p).connect(this.parts.nature.dry); s.start(0, Math.random() * 2); this.bed[k] = { g, f: b, p }; } }
  get vol() { return this._vol; } set vol(v: number) { this._vol = v; if (this.ac) this.out.gain.setTargetAtTime(v, this.ac.currentTime, 0.1); }
  /** How loud each part is, from 0 to 1. */
  get mix() { return this._mix; } set mix(m: Mix) { this._mix = { ...m }; if (this.ac) for (const k of Object.keys(this.parts) as Part[]) for (const g of Object.values(this.parts[k])) g.gain.setTargetAtTime(m[k], this.ac.currentTime, 0.1); }
  /** Lets sounds into a part, from one side. */
  private way(k: Part, side = 0): Way { const { dry, wet } = this.parts[k]; if (Math.abs(side) < 0.03) return { dry, wet }; const p = this.ac!.createStereoPanner(), g = this.ac!.createGain(); p.pan.value = clamp(side, -1, 1); /* the middle of a panner is quieter than no panner */ g.gain.value = Math.SQRT2; p.connect(g).connect(dry); return { dry: p, wet }; }
  private hiss(at: number, secs: number, type: BiquadFilterType, f: number, vol: number, to = f, q = 1, attack = 0.006) { const ac = this.ac!, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, at); b.frequency.exponentialRampToValueAtTime(Math.max(30, to), at + secs); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + secs); s.connect(b).connect(g).connect(this.to.dry); s.start(at, Math.random() * Math.max(0, this.noise.duration - secs)); s.stop(at + secs + 0.05); }
  private tone(at: number, secs: number, f: number, vol: number, to = f, type: OscillatorType = 'sine', room = 0, rise = 0.008) { const ac = this.ac!, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(to, at + secs); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + rise); g.gain.exponentialRampToValueAtTime(0.0001, at + secs); o.connect(g).connect(this.to.dry); if (room) { const w = ac.createGain(); w.gain.value = room; g.connect(w).connect(this.to.wet); } o.start(at); o.stop(at + secs + 0.05); }
  private pluck(at: number, f: number, vol: number) { this.tone(at, 2.6, f, vol, f, 'sine', 0.9, 0.012); this.tone(at, 1.1, f * 2, vol * 0.25, f * 2, 'sine', 0.6, 0.01); this.tone(at, 0.25, f * 4.02, vol * 0.08, f * 4, 'triangle'); }
  /** A held note: string bowed softly, or a wooden flute. */
  private held(at: number, secs: number, f: number, vol: number, flute: boolean) {
    const ac = this.ac!, g = ac.createGain(), b = ac.createBiquadFilter(), w = ac.createGain(), rise = Math.min(flute ? 0.12 : 0.7, secs * 0.4), end = at + secs, tail = flute ? 0.35 : 0.9; b.type = 'lowpass'; b.frequency.value = flute ? f * 5 : Math.min(1500, f * 6); w.gain.value = flute ? 0.9 : 0.6;
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + rise); g.gain.setValueAtTime(vol, Math.max(at + rise, end - 0.1)); g.gain.exponentialRampToValueAtTime(0.0001, end + tail); b.connect(g); g.connect(this.to.dry); g.connect(w).connect(this.to.wet);
    for (const [type, by, v] of flute ? [['sine', 1, 1], ['triangle', 2.003, 0.13]] as const : [['triangle', 0.9985, 1], ['sawtooth', 1.0025, 0.32]] as const) { const o = ac.createOscillator(), q = ac.createGain(); o.type = type; o.frequency.value = f * by; q.gain.value = v; if (flute) { const wave = ac.createOscillator(), deep = ac.createGain(); wave.frequency.value = 4.8; deep.gain.setValueAtTime(0, at); deep.gain.linearRampToValueAtTime(f * by * 0.006, at + Math.max(0.5, secs * 0.6)); wave.connect(deep).connect(o.frequency); wave.start(at); wave.stop(end + tail); } o.connect(q).connect(b); o.start(at); o.stop(end + tail + 0.05); }
    if (flute) this.hiss(at, Math.min(secs, 0.9), 'bandpass', f * 2, vol * 0.25, f * 2, 3, 0.05);
  }
  private note(n: Note, from: number, beat: number) { const at = from + n.at * beat, secs = n.len * beat; if (n.voice === 'pluck') this.pluck(at, n.hz, n.vol); else if (n.voice === 'drum') { this.tone(at, 0.5, n.hz * 1.3, n.vol, n.hz * 0.6, 'sine', 0.35); /* the skin, which small speakers can still play */ this.tone(at, 0.2, n.hz * 3.4, n.vol * 0.4, n.hz * 2.2, 'triangle', 0.3); this.hiss(at, 0.12, 'lowpass', 900, n.vol * 0.7, 200); } else this.held(at, secs, n.hz, n.vol, n.voice === 'flute'); }
  /** Plays what the score asks for. Each piece has a tap of its own, so it can be turned off while notes still ring. */
  private perform(c: Cue) {
    const ac = this.ac!; if (c.fade !== undefined && this.piece) { const old = this.piece; for (const g of [old.dry, old.wet]) g.gain.setTargetAtTime(0, ac.currentTime, c.fade / 3); setTimeout(() => { old.dry.disconnect(); old.wet.disconnect(); }, (c.fade + 8) * 1000); this.piece = null; }
    if (!c.bar) return; if (!this.piece) { this.piece = { dry: ac.createGain(), wet: ac.createGain() }; this.piece.dry.connect(this.parts.music.dry); this.piece.wet.connect(this.parts.music.wet); }
    this.to = this.piece; for (const n of c.bar) this.note(n, c.at!, c.beat!); this.to = this.parts.fx;
  }
  private voices: AudioBuffer | null = null; private cats: AudioBuffer | null = null; private said: Record<string, number> = {};
  /** An animal is heard, never twice running with the same cry. From afar it is duller and rings longer. */
  private cry(k: string, t: number, v: number, r: number) {
    const from = k in CATS ? this.cats : this.voices, l = (CATS[k] ?? VOICES[k])!, last = this.said[k], i = last === undefined ? Math.floor(Math.random() * l.length) : (last + 1 + Math.floor(Math.random() * (l.length - 1))) % l.length, [at, secs] = l[i]!; this.said[k] = i; if (!from) return true;
    const ac = this.ac!, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), w = ac.createGain(); s.buffer = from; s.playbackRate.value = 0.96 + (r - 0.9) * 0.4; f.type = 'lowpass'; f.frequency.value = 1200 + 12000 * v; g.gain.value = CRY[k]! * v; w.gain.value = 0.15 + (1 - v) * 0.6; s.connect(f).connect(g); g.connect(this.to.dry); g.connect(w).connect(this.to.wet); s.start(t, at, secs); return true;
  }
  /** A single sound, `far` 0 near to 1 barely heard. */
  private foley(k: string, t: number, v: number, r: number) {
    if (k in VOICES || k in CATS) return this.cry(k, t, v, r);
    const air = (at: number, length: number, hz: number, end: number, level: number, q = 0.8) =>
      this.hiss(t + at, length, 'bandpass', hz * r, level * v, end * r, q);
    const hit = (at: number, length: number, hz: number, end: number, level: number) =>
      this.tone(t + at, length, hz * r, level * v, end * r, 'sine', 0, 0.003);
    const drops = (count: number, spread: number, level: number) => {
      for (let i = 0; i < count; i++) {
        const hz = 320 + Math.random() * 1120, at = (i + Math.random()) * spread / count;
        hit(at, 0.04 + Math.random() * 0.06, hz, hz * 1.65, level * (1 - i / count));
      }
    };
    switch (k) {
      case 'light':
        air(0, 0.21, 950, 5500, 0.11); air(0.063, 0.09, 4300, 2900, 0.14); hit(0.067, 0.06, 2380, 2030, 0.024); break;
      case 'ignite':
        air(0, 0.24, 3700, 700, 0.13); air(0.04, 0.78, 430, 1100, 0.32, 0.45); air(0.13, 0.94, 290, 110, 0.29);
        for (let i = 0; i < 9; i++) air(0.1 + Math.random() * 0.73, 0.044, 3400, 920, 0.05 + Math.random() * 0.08);
        break;
      case 'splash':
        air(0, 0.52, 360, 1300, 0.34, 0.45); air(0.065, 0.58, 2300, 510, 0.17); drops(15, 0.53, 0.034); break;
      case 'water':
        air(0, 0.26, 550, 1700, 0.17); air(0.064, 0.25, 2100, 550, 0.078); drops(5, 0.23, 0.021); break;
      case 'pour':
        air(0, 0.72, 870, 1850, 0.13); air(0.13, 0.67, 1450, 750, 0.09); drops(18, 0.62, 0.028); break;
      case 'page':
        air(0, 0.12, 4100, 2600, 0.054); air(0.047, 0.33, 1280, 5400, 0.115);
        air(0.118, 0.24, 3600, 870, 0.077); air(0.206, 0.15, 860, 340, 0.14); hit(0.207, 0.08, 183, 97, 0.028); break;
      case 'work': case 'build':
        air(0, 0.22, 1050, 2680, 0.077);
        for (const at of k === 'build' ? [0.1] : [0.092, 0.263]) {
          const base = k === 'build' ? 155 : 315 + at * 200;
          air(at, 0.093, 2890, 450, 0.16); hit(at, 0.17, base, base * 0.72, 0.12); hit(at, 0.074, base * 2.46, base * 2, 0.043);
        }
        break;
      case 'boil':
        air(0, 1.18, 440, 840, 0.14, 0.52); air(0.21, 0.94, 1900, 3300, 0.047);
        for (let i = 0; i < 17; i++) {
          const hz = 140 + Math.random() * 375, at = (i + Math.random()) * 0.055;
          hit(at, 0.068, hz, hz * 1.54, 0.011 + Math.random() * 0.017);
          air(at, 0.083, 870, 1950, 0.038);
        }
        break;
      case 'metal':
        air(0, 0.12, 4100, 1200, 0.16); hit(0, 0.14, 345, 258, 0.07);
        hit(0, 0.43, 1610, 1590, 0.039); hit(0, 0.21, 2730, 2715, 0.02); break;
      case 'drink':
        air(0, 0.27, 1060, 550, 0.09); hit(0.06, 0.14, 275, 138, 0.058);
        hit(0.145, 0.11, 165, 315, 0.055); drops(3, 0.12, 0.013); break;
      case 'eat':
        air(0, 0.13, 1380, 440, 0.16); air(0.11, 0.15, 920, 530, 0.095);
        for (let i = 0; i < 6; i++) air(Math.random() * 0.081, 0.045, 3200, 1160, 0.066);
        break;
      case 'pet':
        air(0, 0.45, 740, 2140, 0.086); air(0.24, 0.48, 1650, 480, 0.069); break;
      case 'toss':
        air(0, 0.16, 900, 2600, 0.07); for (let i = 0; i < 9; i++) air(0.3 + Math.random() * 0.22, 0.05, 1500, 420, 0.1); hit(0.34, 0.09, 120, 60, 0.05); break;
      case 'sow':
        for (let i = 0; i < 7; i++) air(Math.random() * 0.32, 0.063, 2400, 720, 0.072);
        break;
      case 'equip':
        air(0, 0.42, 765, 2850, 0.1); air(0.12, 0.26, 1660, 490, 0.11);
        hit(0.2, 0.053, 970, 690, 0.034); air(0.21, 0.072, 2500, 950, 0.077); break;
      case 'sleep': case 'wake': case 'sit': case 'roll': {
        const speed = k === 'roll' ? 0.47 : k === 'sit' ? 0.69 : 1;
        air(0, 0.52 * speed, 530, 1870, 0.107);
        air(0.18 * speed, 0.6 * speed, 1460, 370, 0.094);
        if (k !== 'wake') hit(0.24 * speed, 0.21, 108, 52, k === 'roll' ? 0.13 : 0.069);
        if (k === 'sleep' || k === 'wake') air(0.4, 1.1, k === 'sleep' ? 930 : 520, k === 'sleep' ? 440 : 1320, 0.063);
        break;
      }
      case 'cook':
        air(0, 0.91, 3800, 2750, 0.066); drops(8, 0.49, 0.015);
        for (let i = 0; i < 10; i++) air(Math.random() * 0.53, 0.056, 5100, 2100, 0.043);
        break;
      case 'dig':
        hit(0, 0.13, 161, 62, 0.076); air(0, 0.33, 750, 2450, 0.19); air(0.14, 0.29, 2400, 750, 0.1); break;
      case 'treat': case 'skin':
        air(0, 0.38, 890, 3560, 0.104); air(0.145, 0.26, 2780, 590, 0.098); break;
      case 'cast':
        air(0, 0.45, 420, 4600, 0.145); air(0.08, 0.45, 4700, 1200, 0.049); air(0.43, 0.21, 700, 2400, 0.16); hit(0.43, 0.123, 366, 890, 0.056); break;
      case 'reel':
        for (let i = 0; i < 8; i++) air(i * 0.043, 0.048, 2700, 920, 0.12, 2);
        break;
      default: return false;
    }
    return true;
  }
  /** Plays one sound. `far`: 0 near to 1 out of hearing; `side`: -1 left to 1 right. */
  play(k: string, far = 0, side = 0) {
    const ac = this.ac; if (!ac || far >= 1) return; this.to = k === 'chime' && PLAYS ? this.parts.music : this.way(NATURE.has(k) ? 'nature' : 'fx', side); this.one(k, ac, far); this.to = this.parts.fx;
  }
  private one(k: string, ac: AudioContext, far: number) {
    const t = ac.currentTime + 0.005, v = (1 - far) ** 1.6, r = 0.9 + Math.random() * 0.2;
    if (this.foley(k, t, v, r)) return;
    switch (k) {
      case 'sand': case 'grass': case 'reeds': case 'rock': case 'snow': case 'board': {
        // A cushioned heel, followed by a longer brush as the foot rolls forward.
        const [hz, scuff, level] = ({
          sand: [410, 1250, 0.058], grass: [355, 1750, 0.039], reeds: [355, 2200, 0.046],
          rock: [590, 1020, 0.043], snow: [460, 1650, 0.063], board: [380, 820, 0.042],
        } as const)[k];
        this.hiss(t, 0.23, 'lowpass', hz * r, v * 0.105, 160, 0.42, 0.032);
        this.hiss(t + 0.054, 0.29, 'bandpass', scuff * r, level * v, 460, 0.6, 0.051);
        if (k === 'board') this.tone(t, 0.21, 122 * r, v * 0.037, 83, 'sine', 0, 0.026);
        break;
      }
      case 'chop': this.hiss(t, 0.09, 'bandpass', 950 * r, 0.42 * v, 380, 0.9); this.tone(t, 0.12, 170 * r, 0.3 * v, 85, 'triangle'); break;
      case 'mine': { /* the weight of the head going in, the crack of the stone, the grit it grinds, a short bite of steel, and crumbs falling after */
        this.tone(t, 0.12, 150 * r, 0.2 * v, 62, 'sine', 0, 0.003); this.tone(t, 0.05, 360 * r, 0.2 * v, 150, 'triangle', 0, 0.002); this.hiss(t, 0.06, 'bandpass', 1900 * r, 1.3 * v, 750, 0.7, 0.002); this.hiss(t + 0.006, 0.2, 'bandpass', 620 * r, 1.5 * v, 260, 0.6, 0.004); this.tone(t, 0.07, 2350 * r, 0.02 * v, 2200, 'triangle');
        for (let i = 0; i < 6; i++) { const at = t + 0.11 + Math.random() * 0.3; this.hiss(at, 0.03, 'bandpass', 900 + Math.random() * 1500, (0.5 - i * 0.05) * v, 600, 1.6, 0.002); } break; }
      case 'pick': this.hiss(t, 0.14, 'bandpass', 2100 * r, 0.08 * v, 1200, 0.7); break;
      case 'fall': this.hiss(t, 1.1, 'lowpass', 1500, 0.2 * v, 200); this.tone(t + 0.75, 0.4, 90, 0.42 * v, 42, 'triangle'); break;
      case 'got': this.tone(t, 0.1, 520, 0.05, 780, 'sine', 0.2); break;
      case 'wood': this.tone(t, 0.08, 210 * r, 0.16, 120, 'triangle'); this.hiss(t + 0.04, 0.12, 'highpass', 1800, 0.05); break;

      case 'done': this.pluck(t, 392, 0.09); this.pluck(t + 0.11, 523, 0.09); break;
      case 'no': this.tone(t, 0.1, 190, 0.09, 150, 'triangle'); break;
      case 'click': this.hiss(t, 0.03, 'bandpass', 2300, 0.06, 1500, 2); break;
      case 'cans': for (let i = 0; i < 9; i++) { const d = i * 0.085 + Math.random() * 0.05, f = [620, 840, 1130, 760][i % 4]! * r, l = v * (1 - i * 0.08); this.tone(t + d, 0.16, f, 0.09 * l, f * 0.94, 'triangle', 0.25); this.tone(t + d, 0.07, f * 2.76, 0.045 * l, f * 2.7, 'square', 0.2); this.hiss(t + d, 0.03, 'bandpass', 3100, 0.13 * l, 2300, 2); } break;
      case 'swing': this.hiss(t, 0.19, 'bandpass', 700, 0.13 * v, 2100, 1.4); break;
      case 'bow': this.tone(t, 0.16, 240, 0.15 * v, 130, 'triangle'); this.hiss(t, 0.22, 'highpass', 2600, 0.07 * v); break;
      case 'shot': this.hiss(t, 0.09, 'highpass', 1200, 0.6 * v); this.hiss(t, 0.5, 'lowpass', 2600, 0.75 * v, 160); this.tone(t, 0.3, 120, 0.6 * v, 34, 'triangle', 0.6); for (const d of [0.32, 0.7]) this.hiss(t + d, 0.9, 'lowpass', 700, 0.16 * v, 90); break;
      case 'reload': for (const [d, f] of [[0, 1500], [0.13, 900], [1.1, 1900], [1.7, 1100]] as const) { this.hiss(t + d, 0.05, 'bandpass', f * r, 0.2 * v, f * 0.6, 2.5); this.tone(t + d, 0.04, f / 5, 0.07 * v, f / 8, 'triangle'); } break;
      case 'jam': this.hiss(t, 0.04, 'bandpass', 2400, 0.25, 1600, 3); this.tone(t, 0.05, 420, 0.1, 260, 'triangle'); break;
      case 'struck': this.tone(t, 0.12, 130, 0.3 * v, 60, 'triangle'); this.hiss(t, 0.08, 'lowpass', 900, 0.2 * v); break;
      case 'pierce': this.hiss(t, 0.05, 'highpass', 2600, 0.3 * v); this.tone(t, 0.09, 240, 0.4 * v, 90, 'triangle'); /* the shaft hums */ this.tone(t + 0.02, 0.32, 172, 0.1 * v, 160, 'sawtooth'); this.hiss(t + 0.03, 0.16, 'lowpass', 700, 0.3 * v, 240); break;
      case 'crit': this.tone(t, 0.2, 95, 0.5 * v, 38, 'triangle'); this.hiss(t, 0.12, 'bandpass', 1600, 0.35 * v, 500, 1.2); break;
      case 'chime': for (const [i, f] of [294, 440, 392].entries()) this.pluck(t + i * 0.3, f, 0.075); break;
      case 'bell': [659, 880].forEach((f, i) => this.pluck(t + i * 0.16, f, 0.07)); break;
      case 'horn': for (const d of [0, 1.1]) { this.tone(t + d, 0.95, 174, 0.13 * v, 170, 'sawtooth', 0.8, 0.12); this.tone(t + d, 0.95, 261, 0.06 * v, 258, 'triangle', 0.8, 0.12); } break;
      case 'bite': this.tone(t, 0.25, 105, 0.5, 45, 'triangle'); this.hiss(t, 0.16, 'lowpass', 1300, 0.35); break;
      case 'pant': for (let i = 0; i < 8; i++) { const a = t + i * 0.17; this.hiss(a, 0.09, 'bandpass', i % 2 ? 1500 : 2300, (i % 2 ? 0.05 : 0.035) * v, i % 2 ? 1000 : 2700, 1.4); } break;
      case 'shout': this.tone(t, 0.42, 300 * r, 0.09 * v, 400 * r, 'sawtooth', 0.7, 0.05); this.hiss(t, 0.4, 'bandpass', 850, 0.1 * v, 1200, 5); this.hiss(t + 0.02, 0.38, 'bandpass', 2300, 0.05 * v, 1900, 6); break;
      case 'whistle': this.tone(t, 0.22, 1500, 0.08, 2100, 'sine', 0.6); this.tone(t + 0.27, 0.3, 2100, 0.08, 1600, 'sine', 0.6); break;
      /* a big cat: a swell of low breath with a torn edge, falling off, then a grunt */
      case 'roar': for (const [d, l, f, q] of [[0, 1.5, 92, 1], [1.62, 0.5, 78, 0.55]] as const) { this.tone(t + d, l, f, 0.34 * v * q, f * 0.55, 'sawtooth', 0.8, 0.18); this.tone(t + d + 0.03, l * 0.9, f * 1.52, 0.16 * v * q, f * 0.8, 'sawtooth', 0.8, 0.2); this.hiss(t + d, l, 'bandpass', 420, 0.5 * v * q, 190, 1.2); this.hiss(t + d + 0.1, l * 0.7, 'bandpass', 1150, 0.13 * v * q, 600, 2); } break;
      case 'snake': this.hiss(t, 1.1, 'highpass', 3800, 0.16 * v, 5200, 0.8); this.hiss(t + 0.15, 0.7, 'bandpass', 6500, 0.09 * v, 4800, 1.5); break;
      case 'crane': for (const [d, l] of [[0, 0.5], [0.62, 0.34], [1.02, 0.3]] as const) for (let i = 0; i < l / 0.035; i++) this.tone(t + d + i * 0.035, 0.036, (i % 2 ? 690 : 655) * r * (1 + 0.12 * Math.sin(i / (l / 0.035) * Math.PI)), 0.05 * v, 640 * r, 'sawtooth', 0.55); break;
      /* lightning close by: a whip crack that tears, then the roll */
      case 'bolt': this.hiss(t, 0.07, 'highpass', 2600, 1.1 * v, 5200, 0.7, 0.001); for (let i = 0; i < 9; i++) this.hiss(t + 0.05 + i * 0.045 + Math.random() * 0.03, 0.05, 'bandpass', 900 + Math.random() * 2600, (0.6 - i * 0.05) * v, 500, 1.2, 0.001); this.hiss(t + 0.03, 0.9, 'lowpass', 900, 1.1 * v, 90); this.hiss(t + 0.3, 4.2, 'lowpass', 300, 0.85 * v, 40); this.tone(t, 0.5, 70, 0.6 * v, 32, 'triangle'); break;
      case 'thunder': this.hiss(t, 0.25, 'lowpass', 2400, 0.4 * v, 400); this.hiss(t + 0.1, 3.4, 'lowpass', 260, 0.75 * v, 45); break;
      case 'friend': [392, 494, 587, 784, 988].forEach((f, i) => this.pluck(t + i * 0.17, f, 0.12)); break;
      case 'place': [294, 440, 587].forEach((f, i) => this.pluck(t + i * 0.26, f, 0.08)); break;
      case 'down': this.tone(t, 2.4, 147, 0.22, 73, 'triangle', 1); break;
      case 'beat': this.tone(t, 0.13, 62, 0.4, 42); this.tone(t + 0.2, 0.13, 56, 0.3, 40); break;
      case 'bird': { const f = 2300 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) this.tone(t + i * 0.12, 0.08, f * (1 + (i % 2) * 0.15), 0.02 * v, f * 1.2, 'sine', 0.7); break; }
      case 'cricket': for (let i = 0; i < 4; i++) this.tone(t + i * 0.055, 0.035, 4300 + Math.random() * 60, 0.013 * v, 4300, 'sine'); break;
    }
  }
  /** Follows where the player stands. Called every frame. */
  /** Now and then a drop falls, under the rock. */ private drip(time: number) { if (time > this.next) { this.next = time + 1.5 + Math.random() * 5; this.play('drink', 0.55 + Math.random() * 0.35); } }
  air(a: Air, time: number) {
    const ac = this.ac; if (!ac) return; const now = ac.currentTime, set = (k: string, v: number, f?: number) => { this.bed[k]!.g.gain.setTargetAtTime(v, now, 0.6); if (f) this.bed[k]!.f.frequency.setTargetAtTime(f, now, 0.6); }, from = a.sides ?? { shore: 0, brook: 0, fire: 0 }, any = () => (Math.random() * 2 - 1) * EAR.most, gust = 0.7 + 0.3 * Math.sin(time * 0.31) * Math.sin(time * 0.17 + 1), hush = a.under ? 0.4 : 1;
    set('sea', a.shore * (0.13 + 0.09 * Math.sin(time * 0.7) * Math.sin(time * 0.23)) * hush, 420 + 160 * Math.sin(time * 0.7)); set('wind', a.wind * 0.17 * gust * hush, 300 + a.wind * 420 * gust); set('rain', a.rain * (a.under ? 0.05 : 0.13), a.under ? 700 : 1900); set('brook', (a.brook ?? 0) ** 1.5 * 0.1 * hush, 850 + 160 * Math.sin(time * 1.9) * Math.sin(time * 0.83)); set('leaf', a.wind * (a.region === 'forest' || a.region === 'coast' ? 0.022 : 0.006) * gust * hush);
    this.bed.sea!.p.pan.setTargetAtTime(from.shore * 0.6 /* the sea is wide */, now, 0.4); this.bed.brook!.p.pan.setTargetAtTime(from.brook, now, 0.4);
    if (a.fire > 0 && time > this.crackle) { this.crackle = time + 0.05 + Math.random() ** 2 * 0.5; this.to = this.way('nature', from.fire); this.hiss(now, 0.02 + Math.random() * 0.04, 'highpass', 1200 + Math.random() * 3000, 0.11 * a.fire * Math.random(), 1500); this.to = this.parts.fx; }
    if (a.deep) this.drip(time); else if (time > this.next) { this.next = time + 1.6 + Math.random() * 5; if (a.rain < 0.3) { if (a.day > 0.5) this.play(a.shore > 0.4 && Math.random() < 0.6 ? 'gull' : a.region === 'summit' || a.region === 'ice' || a.region === 'ridge' ? '' : 'bird', Math.random() * 0.6, any()); else if ((a.region === 'forest' || a.region === 'coast') && Math.random() < 0.12) this.play('deer', 0.45 + Math.random() * 0.4, any()); else if (a.region === 'marsh') this.play('frog', Math.random() * 0.6, any()); else if (a.region !== 'summit' && a.region !== 'ice') { this.next = time + 0.5 + Math.random(); this.play('cricket', Math.random() * 0.6, any()); } } }
    if (!PLAYS) return; const cue = this.score!.step(a.mood ?? moodOf({ danger: false, storm: a.rain > 0.8, hour: a.day > 0.5 ? 12 : 0 }), now); if (cue) this.perform(cue);
  }
}
