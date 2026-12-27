// Every sound is made here from noise and tones: the air of a place, footsteps, tools, animals, and a few sparse notes.
import { audioContext } from '../hook.ts';
import { clamp } from '../sim/rng.ts';

export interface Air { shore: number; brook?: number; wind: number; rain: number; day: number; fire: number; region: string; under: boolean; fog: number }
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];

export class Sound {
  private ac: AudioContext | null = null; private out!: GainNode; private noise!: AudioBuffer; private bed: Record<string, { g: GainNode; f: BiquadFilterNode }> = {}; private wet!: GainNode; private next = 0; private song = 0; private songNext = 0; private _vol = 0.7; private crackle = 0;
  /** Browsers let sound start only after a key or a click. */
  wake() { if (this.ac) { void this.ac.resume(); return; } const ac = (this.ac = audioContext()), lim = ac.createDynamicsCompressor(); this.out = ac.createGain(); this.out.gain.value = this._vol; this.out.connect(lim).connect(ac.destination); this.noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const len = ac.sampleRate * 2.6, ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < len; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; } const rev = ac.createConvolver(); rev.buffer = ir; this.wet = ac.createGain(); this.wet.gain.value = 0.5; this.wet.connect(rev).connect(this.out);
    for (const [k, type, f, q] of [['sea', 'lowpass', 480, 0.4], ['wind', 'bandpass', 420, 0.7], ['rain', 'highpass', 1900, 0.3], ['leaf', 'bandpass', 2600, 0.5], ['brook', 'bandpass', 900, 0.45]] as const) { const s = ac.createBufferSource(), g = ac.createGain(), b = ac.createBiquadFilter(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = 0.8 + Math.random() * 0.2; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.out); s.start(0, Math.random() * 2); this.bed[k] = { g, f: b }; } }
  get vol() { return this._vol; } set vol(v: number) { this._vol = v; if (this.ac) this.out.gain.setTargetAtTime(v, this.ac.currentTime, 0.1); }
  private hiss(at: number, secs: number, type: BiquadFilterType, f: number, vol: number, to = f, q = 1) { const ac = this.ac!, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, at); b.frequency.exponentialRampToValueAtTime(Math.max(30, to), at + secs); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + secs); s.connect(b).connect(g).connect(this.out); s.start(at, Math.random() * 2.5); s.stop(at + secs + 0.05); }
  private tone(at: number, secs: number, f: number, vol: number, to = f, type: OscillatorType = 'sine', room = 0, rise = 0.008) { const ac = this.ac!, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(to, at + secs); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + rise); g.gain.exponentialRampToValueAtTime(0.0001, at + secs); o.connect(g).connect(this.out); if (room) { const w = ac.createGain(); w.gain.value = room; g.connect(w).connect(this.wet); } o.start(at); o.stop(at + secs + 0.05); }
  private pluck(at: number, f: number, vol: number) { this.tone(at, 2.6, f, vol, f, 'sine', 0.9, 0.012); this.tone(at, 1.1, f * 2, vol * 0.25, f * 2, 'sine', 0.6, 0.01); this.tone(at, 0.25, f * 4.02, vol * 0.08, f * 4, 'triangle'); }
  /** A single sound, `far` 0 near to 1 barely heard. */
  play(k: string, far = 0) {
    const ac = this.ac; if (!ac || far >= 1) return; const t = ac.currentTime + 0.005, v = (1 - far) ** 1.6, r = 0.9 + Math.random() * 0.2;
    switch (k) {
      case 'sand': this.hiss(t, 0.13, 'lowpass', 900 * r, 0.09 * v, 300); break;
      case 'grass': this.hiss(t, 0.12, 'bandpass', 2400 * r, 0.05 * v, 1300, 0.7); this.hiss(t, 0.08, 'lowpass', 260, 0.08 * v); break;
      case 'reeds': this.hiss(t, 0.26, 'bandpass', 3400 * r, 0.075 * v, 2000, 0.6); break;
      case 'rock': this.hiss(t, 0.06, 'bandpass', 1500 * r, 0.1 * v, 700, 1.2); this.tone(t, 0.05, 190 * r, 0.05 * v, 110); break;
      case 'snow': this.hiss(t, 0.17, 'bandpass', 1300 * r, 0.11 * v, 700, 2.2); break;
      case 'board': this.tone(t, 0.09, 150 * r, 0.13 * v, 95, 'triangle'); this.hiss(t, 0.05, 'lowpass', 700, 0.05 * v); break;
      case 'water': this.hiss(t, 0.3, 'bandpass', 700 * r, 0.13 * v, 1500, 0.8); break;
      case 'chop': this.hiss(t, 0.09, 'bandpass', 950 * r, 0.42 * v, 380, 0.9); this.tone(t, 0.12, 170 * r, 0.3 * v, 85, 'triangle'); break;
      case 'mine': this.tone(t, 0.32, 1850 * r, 0.07 * v, 1700, 'triangle', 0.3); this.hiss(t, 0.07, 'highpass', 1500, 0.22 * v); this.tone(t, 0.06, 240, 0.18 * v, 120); break;
      case 'pick': case 'pet': this.hiss(t, 0.14, 'bandpass', 2100 * r, 0.08 * v, 1200, 0.7); break;
      case 'work': this.tone(t, 0.06, 330 * r, 0.1 * v, 200, 'triangle'); this.hiss(t + 0.05, 0.1, 'bandpass', 1700 * r, 0.06 * v, 900); break;
      case 'fall': this.hiss(t, 1.1, 'lowpass', 1500, 0.2 * v, 200); this.tone(t + 0.75, 0.4, 90, 0.42 * v, 42, 'triangle'); break;
      case 'got': this.tone(t, 0.1, 520, 0.05, 780, 'sine', 0.2); break;
      case 'wood': this.tone(t, 0.08, 210 * r, 0.16, 120, 'triangle'); this.hiss(t + 0.04, 0.12, 'highpass', 1800, 0.05); break;
      case 'ignite': this.hiss(t, 0.9, 'lowpass', 500, 0.3 * v, 1500); break;
      case 'eat': this.hiss(t, 0.09, 'bandpass', 1100 * r, 0.14 * v, 600, 1.4); break;
      case 'drink': this.tone(t, 0.09, 330 * r, 0.1 * v, 520); break;
      case 'done': this.pluck(t, 392, 0.09); this.pluck(t + 0.11, 523, 0.09); break;
      case 'no': this.tone(t, 0.1, 190, 0.09, 150, 'triangle'); break;
      case 'click': this.hiss(t, 0.03, 'bandpass', 2300, 0.06, 1500, 2); break;
      case 'page': this.hiss(t, 0.2, 'bandpass', 1900, 0.08, 4200, 0.6); break;
      case 'swing': this.hiss(t, 0.19, 'bandpass', 700, 0.13 * v, 2100, 1.4); break;
      case 'bow': this.tone(t, 0.16, 240, 0.15 * v, 130, 'triangle'); this.hiss(t, 0.22, 'highpass', 2600, 0.07 * v); break;
      case 'shot': this.hiss(t, 0.09, 'highpass', 1200, 0.6 * v); this.hiss(t, 0.5, 'lowpass', 2600, 0.75 * v, 160); this.tone(t, 0.3, 120, 0.6 * v, 34, 'triangle', 0.6); for (const d of [0.32, 0.7]) this.hiss(t + d, 0.9, 'lowpass', 700, 0.16 * v, 90); break;
      case 'reload': for (const [d, f] of [[0, 1500], [0.13, 900], [1.1, 1900], [1.7, 1100]] as const) { this.hiss(t + d, 0.05, 'bandpass', f * r, 0.2 * v, f * 0.6, 2.5); this.tone(t + d, 0.04, f / 5, 0.07 * v, f / 8, 'triangle'); } break;
      case 'jam': this.hiss(t, 0.04, 'bandpass', 2400, 0.25, 1600, 3); this.tone(t, 0.05, 420, 0.1, 260, 'triangle'); break;
      case 'struck': this.tone(t, 0.12, 130, 0.3 * v, 60, 'triangle'); this.hiss(t, 0.08, 'lowpass', 900, 0.2 * v); break;
      case 'crit': this.tone(t, 0.2, 95, 0.5 * v, 38, 'triangle'); this.hiss(t, 0.12, 'bandpass', 1600, 0.35 * v, 500, 1.2); break;
      case 'bell': [659, 880].forEach((f, i) => this.pluck(t + i * 0.16, f, 0.07)); break;
      case 'horn': for (const d of [0, 1.1]) { this.tone(t + d, 0.95, 174, 0.13 * v, 170, 'sawtooth', 0.8, 0.12); this.tone(t + d, 0.95, 261, 0.06 * v, 258, 'triangle', 0.8, 0.12); } break;
      case 'bite': this.tone(t, 0.25, 105, 0.5, 45, 'triangle'); this.hiss(t, 0.16, 'lowpass', 1300, 0.35); break;
      case 'bark': for (const d of [0, 0.23]) { this.tone(t + d, 0.13, 430 * r, 0.2 * v, 215, 'sawtooth', 0.3); this.hiss(t + d, 0.11, 'bandpass', 950, 0.24 * v, 520, 1.5); } break;
      case 'yip': this.tone(t, 0.12, 620 * r, 0.12 * v, 930, 'triangle', 0.3); this.tone(t + 0.15, 0.1, 700, 0.1 * v, 520, 'triangle', 0.3); break;
      case 'shout': this.tone(t, 0.42, 300 * r, 0.09 * v, 400 * r, 'sawtooth', 0.7, 0.05); this.hiss(t, 0.4, 'bandpass', 850, 0.1 * v, 1200, 5); this.hiss(t + 0.02, 0.38, 'bandpass', 2300, 0.05 * v, 1900, 6); break;
      case 'whistle': this.tone(t, 0.22, 1500, 0.08, 2100, 'sine', 0.6); this.tone(t + 0.27, 0.3, 2100, 0.08, 1600, 'sine', 0.6); break;
      case 'howl': this.tone(t, 1.0, 300, 0.09 * v, 520, 'triangle', 1, 0.3); this.tone(t + 0.9, 1.9, 520, 0.09 * v, 330, 'triangle', 1, 0.1); break;
      case 'growl': for (let i = 0; i < 7; i++) this.tone(t + i * 0.055, 0.07, 78 + Math.random() * 25, 0.17 * v, 62, 'sawtooth'); break;
      case 'splash': this.hiss(t, 0.6, 'bandpass', 500, 0.28 * v, 2400, 0.6); break;
      case 'thunder': this.hiss(t, 0.25, 'lowpass', 2400, 0.4 * v, 400); this.hiss(t + 0.1, 3.4, 'lowpass', 260, 0.75 * v, 45); break;
      case 'friend': [392, 494, 587, 784, 988].forEach((f, i) => this.pluck(t + i * 0.17, f, 0.12)); break;
      case 'place': [294, 440, 587].forEach((f, i) => this.pluck(t + i * 0.26, f, 0.08)); break;
      case 'down': this.tone(t, 2.4, 147, 0.22, 73, 'triangle', 1); break;
      case 'beat': this.tone(t, 0.13, 62, 0.4, 42); this.tone(t + 0.2, 0.13, 56, 0.3, 40); break;
      case 'gull': for (let i = 0; i < 3; i++) this.tone(t + i * 0.27, 0.22, 1250 * r, 0.03 * v, 820, 'triangle', 0.8, 0.04); break;
      case 'bird': { const f = 2300 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) this.tone(t + i * 0.12, 0.08, f * (1 + (i % 2) * 0.15), 0.02 * v, f * 1.2, 'sine', 0.7); break; }
      case 'cricket': for (let i = 0; i < 4; i++) this.tone(t + i * 0.055, 0.035, 4300 + Math.random() * 60, 0.013 * v, 4300, 'sine'); break;
      case 'frog': this.tone(t, 0.17, 210 * r, 0.05 * v, 165, 'sawtooth', 0.5); break;
    }
  }
  /** Follows where the player stands. Called every frame. */
  air(a: Air, time: number) {
    const ac = this.ac; if (!ac) return; const now = ac.currentTime, set = (k: string, v: number, f?: number) => { this.bed[k]!.g.gain.setTargetAtTime(v, now, 0.6); if (f) this.bed[k]!.f.frequency.setTargetAtTime(f, now, 0.6); }, gust = 0.7 + 0.3 * Math.sin(time * 0.31) * Math.sin(time * 0.17 + 1), hush = a.under ? 0.4 : 1;
    set('sea', a.shore * (0.13 + 0.09 * Math.sin(time * 0.7) * Math.sin(time * 0.23)) * hush, 420 + 160 * Math.sin(time * 0.7)); set('wind', a.wind * 0.17 * gust * hush, 300 + a.wind * 420 * gust); set('rain', a.rain * (a.under ? 0.05 : 0.13), a.under ? 700 : 1900); set('brook', (a.brook ?? 0) ** 1.5 * 0.1 * hush, 850 + 160 * Math.sin(time * 1.9) * Math.sin(time * 0.83)); set('leaf', a.wind * (a.region === 'forest' || a.region === 'coast' ? 0.022 : 0.006) * gust * hush);
    if (a.fire > 0 && time > this.crackle) { this.crackle = time + 0.05 + Math.random() ** 2 * 0.5; this.hiss(now, 0.02 + Math.random() * 0.04, 'highpass', 1200 + Math.random() * 3000, 0.11 * a.fire * Math.random(), 1500); }
    if (time > this.next) { this.next = time + 1.6 + Math.random() * 5; if (a.rain < 0.3) { if (a.day > 0.5) this.play(a.shore > 0.4 && Math.random() < 0.6 ? 'gull' : a.region === 'summit' || a.region === 'ice' || a.region === 'ridge' ? '' : 'bird', Math.random() * 0.6); else if (a.region === 'marsh') this.play('frog', Math.random() * 0.6); else if (a.region !== 'summit' && a.region !== 'ice') { this.next = time + 0.5 + Math.random(); this.play('cricket', Math.random() * 0.6); } } }
    // A handful of notes now and then, more of them when the light is low.
    if (time > this.songNext) { if (this.song <= 0) { this.song = 9 + Math.floor(Math.random() * 9); this.songNext = time + 45 + Math.random() * 80; } else { this.song--; const night = a.day < 0.5, root = night ? 146.8 : 196, n = SCALE[clamp(Math.floor(Math.random() * SCALE.length), 0, night ? 6 : 9)]!; this.pluck(now + 0.02, root * 2 ** (n / 12), 0.05 + Math.random() * 0.03); if (Math.random() < 0.35) this.pluck(now + 0.03, root / 2 * 2 ** (SCALE[Math.floor(Math.random() * 4)]! / 12), 0.05); this.songNext = time + [0.45, 0.9, 0.9, 1.8, 2.7][Math.floor(Math.random() * 5)]!; } }
  }
}
