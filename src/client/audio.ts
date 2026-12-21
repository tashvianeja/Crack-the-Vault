/**
 * Every sound in the game is generated here with the Web Audio API: no audio
 * files, nothing to license. The context is created on the player's first tap
 * or key press (browsers, iOS especially, block audio before that).
 */
import type { WorldId } from '@/lib/shared/types';
import type { Settings } from './save/store';

export type Sfx =
  | 'type'
  | 'send'
  | 'receive'
  | 'blocked'
  | 'key'
  | 'dial'
  | 'denied'
  | 'open'
  | 'star'
  | 'coin'
  | 'select'
  | 'hint'
  | 'badge'
  | 'phase'
  | 'lost';

interface Ambient {
  stop(): void;
}

/** Low drone root per client, in Hz. Each world sits on its own note. */
const WORLD_ROOT: Record<WorldId, number> = { 1: 55, 2: 49, 3: 46.25, 4: 41.2, 5: 43.65, 6: 51.91 };
const WORLD_CUTOFF: Record<WorldId, number> = { 1: 520, 2: 420, 3: 360, 4: 640, 5: 300, 6: 560 };

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambient: Ambient | null = null;
  private scene: { world: WorldId; boss: boolean } | null = null;
  private settings: Settings = { sound: true, music: 0.5, sfx: 0.8, motion: 'system' };
  private lastType = 0;

  /** Call from a user gesture. Safe to call many times. */
  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.musicBus = this.ctx.createGain();
      this.sfxBus = this.ctx.createGain();
      this.musicBus.connect(this.master);
      this.sfxBus.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.makeNoise();
      this.applyLevels();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.refreshAmbient();
  }

  get unlocked(): boolean {
    return this.ctx !== null;
  }

  configure(settings: Settings): void {
    this.settings = settings;
    this.applyLevels();
    this.refreshAmbient();
  }

  /** Which ambient layer should play. Null stops the music (title, menus keep a quieter bed). */
  setScene(scene: { world: WorldId; boss: boolean } | null): void {
    const same = scene && this.scene && scene.world === this.scene.world && scene.boss === this.scene.boss;
    if (same || (!scene && !this.scene)) return;
    this.scene = scene;
    this.stopAmbient();
    this.refreshAmbient();
  }

  /** Pause everything while the tab is hidden. */
  setHidden(hidden: boolean): void {
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  play(name: Sfx): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || !this.settings.sound || this.settings.sfx === 0) return;
    const t = ctx.currentTime + 0.005;
    switch (name) {
      case 'type': {
        if (t - this.lastType < 0.035) return;
        this.lastType = t;
        this.noise(t, 0.018, 2400 + Math.random() * 1600, 0.12, 'bandpass');
        break;
      }
      case 'send':
        this.tone(t, 520, 0.06, 'triangle', 0.18);
        this.tone(t + 0.05, 780, 0.08, 'triangle', 0.14);
        break;
      case 'receive':
        this.tone(t, 990, 0.05, 'sine', 0.12);
        this.tone(t + 0.06, 660, 0.09, 'sine', 0.1);
        break;
      case 'blocked':
        this.tone(t, 140, 0.22, 'square', 0.12, 600);
        this.noise(t, 0.12, 300, 0.2, 'lowpass');
        break;
      case 'key':
        this.tone(t, 1180 + Math.random() * 60, 0.05, 'square', 0.07, 3000);
        break;
      case 'dial':
        this.noise(t, 0.012, 5200, 0.18, 'highpass');
        break;
      case 'denied':
        this.tone(t, 110, 0.32, 'sawtooth', 0.2, 900);
        this.tone(t, 116, 0.32, 'sawtooth', 0.16, 900);
        this.tone(t + 0.34, 98, 0.22, 'sawtooth', 0.14, 700);
        break;
      case 'open': {
        // Bolts releasing, then a low rumble as the door swings.
        for (let i = 0; i < 6; i += 1) this.noise(t + i * 0.09, 0.02, 3800, 0.2, 'highpass');
        this.noise(t + 0.6, 1.6, 180, 0.55, 'lowpass', 0.25);
        this.tone(t + 0.6, 46, 1.6, 'sine', 0.35, undefined, 0.3);
        break;
      }
      case 'star':
        this.tone(t, 1320, 0.25, 'sine', 0.16);
        this.tone(t + 0.02, 1980, 0.18, 'sine', 0.06);
        break;
      case 'coin':
        this.tone(t, 1560, 0.05, 'triangle', 0.12);
        this.tone(t + 0.06, 2080, 0.09, 'triangle', 0.1);
        break;
      case 'select':
        this.tone(t, 760, 0.04, 'triangle', 0.1);
        break;
      case 'hint':
        this.tone(t, 620, 0.12, 'sine', 0.12);
        this.tone(t + 0.1, 930, 0.16, 'sine', 0.1);
        break;
      case 'badge':
        [880, 1109, 1319, 1760].forEach((f, i) => this.tone(t + i * 0.08, f, 0.22, 'sine', 0.1));
        break;
      case 'phase':
        this.tone(t, 220, 0.6, 'sawtooth', 0.1, 1200, 0.1);
        this.tone(t + 0.15, 330, 0.6, 'sawtooth', 0.08, 1400, 0.1);
        break;
      case 'lost':
        // The line drops: a falling carrier, a burst of static, then silence.
        this.tone(t, 880, 0.18, 'sine', 0.12);
        this.tone(t + 0.16, 440, 0.22, 'square', 0.08, 1600);
        this.noise(t + 0.3, 0.5, 1800, 0.22, 'bandpass', 0.2);
        this.tone(t + 0.3, 90, 0.6, 'sawtooth', 0.1, 500, 0.25);
        break;
    }
  }

  private applyLevels(): void {
    if (!this.ctx || !this.master || !this.musicBus || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.settings.sound ? 1 : 0, now, 0.05);
    this.musicBus.gain.setTargetAtTime(this.settings.music * 0.22, now, 0.2);
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx * 0.9, now, 0.05);
  }

  private refreshAmbient(): void {
    const wanted = Boolean(this.ctx && this.scene && this.settings.sound && this.settings.music > 0);
    if (wanted && !this.ambient && this.scene) this.ambient = this.startAmbient(this.scene.world, this.scene.boss);
    if (!wanted) this.stopAmbient();
  }

  private stopAmbient(): void {
    this.ambient?.stop();
    this.ambient = null;
  }

  /** A dark synth drone: detuned saws through a slowly breathing low-pass, a faint high shimmer, a tense pulse on bosses. */
  private startAmbient(world: WorldId, boss: boolean): Ambient {
    const ctx = this.ctx!;
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(this.musicBus!);
    const now = ctx.currentTime;
    out.gain.linearRampToValueAtTime(1, now + 2.5);

    const root = WORLD_ROOT[world];
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = WORLD_CUTOFF[world];
    filter.Q.value = 3;
    filter.connect(out);

    const sources: OscillatorNode[] = [];
    const osc = (freq: number, type: OscillatorType, gain: number, dest: AudioNode, detune = 0) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.detune.value = detune;
      const g = ctx.createGain();
      g.gain.value = gain;
      o.connect(g).connect(dest);
      o.start();
      sources.push(o);
      return { o, g };
    };

    osc(root, 'sawtooth', 0.32, filter, -6);
    osc(root, 'sawtooth', 0.32, filter, 7);
    osc(root * 1.5, 'sine', 0.22, filter, 3);
    osc(root / 2, 'sine', 0.5, out);

    // The filter breathes once every ~20 seconds.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = WORLD_CUTOFF[world] * 0.45;
    lfo.connect(lfoDepth).connect(filter.frequency);
    lfo.start();
    sources.push(lfo);

    // Shimmer, with a slow tremolo.
    const shimmer = osc(root * 8, 'sine', 0.025, out);
    const trem = ctx.createOscillator();
    trem.frequency.value = 0.13;
    const tremDepth = ctx.createGain();
    tremDepth.gain.value = 0.02;
    trem.connect(tremDepth).connect(shimmer.g.gain);
    trem.start();
    sources.push(trem);

    if (boss) {
      // A minor second against the octave, pulsing like a slow heartbeat.
      const pulse = ctx.createGain();
      pulse.gain.value = 0.0;
      pulse.connect(out);
      osc(root * 2, 'triangle', 0.18, pulse);
      osc(root * 2 * 1.0595, 'triangle', 0.14, pulse);
      const beat = ctx.createOscillator();
      beat.frequency.value = 1.4;
      const beatDepth = ctx.createGain();
      beatDepth.gain.value = 0.5;
      beat.connect(beatDepth).connect(pulse.gain);
      beat.start();
      sources.push(beat);
    }

    return {
      stop: () => {
        const t = ctx.currentTime;
        out.gain.cancelScheduledValues(t);
        out.gain.setValueAtTime(out.gain.value, t);
        out.gain.linearRampToValueAtTime(0, t + 0.8);
        for (const s of sources) s.stop(t + 0.9);
        setTimeout(() => out.disconnect(), 1200);
      },
    };
  }

  private makeNoise(): AudioBuffer {
    const ctx = this.ctx!;
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private tone(
    start: number,
    freq: number,
    duration: number,
    type: OscillatorType,
    gain: number,
    lowpass?: number,
    attack = 0.004,
  ): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    let node: AudioNode = o;
    if (lowpass) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lowpass;
      node = node.connect(f);
    }
    node.connect(g).connect(this.sfxBus!);
    o.start(start);
    o.stop(start + duration + 0.05);
  }

  private noise(
    start: number,
    duration: number,
    freq: number,
    gain: number,
    type: BiquadFilterType,
    attack = 0.002,
  ): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    src.connect(f).connect(g).connect(this.sfxBus!);
    src.start(start, Math.random() * 0.5);
    src.stop(start + duration + 0.05);
  }
}

export const audio = new AudioEngine();
