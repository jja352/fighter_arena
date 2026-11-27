import { SpecialAttackId } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private musicEnabled = false;
  private sfxVolume = 0.75;
  private musicVolume = 0.35;
  private musicInterval: number | null = null;
  private musicStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public configure(opts: {
    soundEnabled: boolean;
    musicEnabled: boolean;
    sfxVolume: number;
    musicVolume: number;
  }) {
    this.enabled = opts.soundEnabled;
    this.sfxVolume = opts.sfxVolume;
    this.musicVolume = opts.musicVolume;
    const shouldPlayMusic = opts.soundEnabled && opts.musicEnabled;
    if (shouldPlayMusic !== this.musicEnabled) {
      this.musicEnabled = shouldPlayMusic;
      if (this.musicEnabled) {
        this.startMusicLoop();
      } else {
        this.stopMusicLoop();
      }
    }
  }

  public unlock() {
    this.ensureContext();
    if (this.enabled && this.musicEnabled && this.musicInterval === null) {
      this.startMusicLoop();
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainLevel: number,
  ) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    const vol = Math.max(0.001, gainLevel * this.sfxVolume);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoiseBurst(duration: number, filterFreq: number, gainLevel: number) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;

    const gain = ctx.createGain();
    gain.gain.value = Math.max(0.001, gainLevel * this.sfxVolume);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  public playUiClick() {
    this.playTone(520, 780, 0.055, 'triangle', 0.13);
  }

  public playPunch() {
    this.playTone(250, 90, 0.09, 'triangle', 0.2);
    this.playNoiseBurst(0.07, 1500, 0.22);
  }

  public playHeavyPunch() {
    this.playTone(180, 52, 0.19, 'sawtooth', 0.3);
    this.playNoiseBurst(0.15, 900, 0.32);
  }

  public playKick() {
    this.playTone(320, 75, 0.13, 'triangle', 0.24);
    this.playNoiseBurst(0.11, 1800, 0.24);
  }

  public playHitImpact(heavy = false) {
    if (heavy) {
      this.playTone(135, 36, 0.24, 'square', 0.36);
      this.playNoiseBurst(0.17, 1200, 0.36);
    } else {
      this.playTone(195, 62, 0.11, 'square', 0.24);
      this.playNoiseBurst(0.08, 1700, 0.25);
    }
  }

  public playBlock(isParry = false) {
    if (isParry) {
      this.playTone(980, 1480, 0.18, 'triangle', 0.26);
      this.playTone(620, 920, 0.15, 'sine', 0.2);
    } else {
      this.playTone(720, 380, 0.1, 'square', 0.2);
      this.playTone(1040, 740, 0.08, 'sine', 0.14);
    }
  }

  public playDodge() {
    this.playNoiseBurst(0.14, 2400, 0.22);
    this.playTone(340, 190, 0.1, 'sine', 0.12);
  }

  public playJump() {
    this.playTone(190, 410, 0.11, 'sine', 0.14);
  }

  public playKnockdown() {
    this.playTone(110, 32, 0.28, 'sine', 0.36);
    this.playNoiseBurst(0.16, 450, 0.28);
  }

  public playSpecial(kind: SpecialAttackId) {
    if (
      kind === 'phantom-blades' ||
      kind === 'shadow-step-strike' ||
      kind === 'shinobi-eclipse'
    ) {
      this.playTone(720, 160, 0.28, 'sawtooth', 0.28);
      this.playNoiseBurst(0.22, 2600, 0.24);
    } else if (
      kind === 'seismic-slam' ||
      kind === 'airdrop-shockwave' ||
      kind === 'oni-cataclysm'
    ) {
      this.playTone(130, 30, 0.38, 'square', 0.4);
      this.playNoiseBurst(0.32, 550, 0.38);
    } else if (kind === 'crimson-cyclone' || kind === 'volt-overdrive') {
      this.playTone(260, 95, 0.35, 'sawtooth', 0.32);
      this.playNoiseBurst(0.3, 1200, 0.34);
    } else {
      this.playTone(540, 980, 0.22, 'triangle', 0.26);
      this.playNoiseBurst(0.2, 2200, 0.24);
    }
  }

  public playRoundStart() {
    // Dojo gong
    this.playTone(220, 195, 0.55, 'triangle', 0.32);
    this.playTone(330, 310, 0.45, 'sine', 0.2);
  }

  public playKO() {
    this.playTone(190, 42, 0.55, 'sawtooth', 0.42);
    this.playNoiseBurst(0.36, 950, 0.35);
  }

  public playVictory() {
    const notes = [440, 523.25, 659.25, 880];
    notes.forEach((n, idx) => {
      window.setTimeout(() => this.playTone(n, n * 1.01, 0.24, 'triangle', 0.22), idx * 120);
    });
  }

  public playDefeat() {
    const notes = [349.23, 311.13, 261.63, 196.0];
    notes.forEach((n, idx) => {
      window.setTimeout(() => this.playTone(n, n * 0.98, 0.24, 'sawtooth', 0.18), idx * 130);
    });
  }

  private startMusicLoop() {
    if (typeof window === 'undefined') return;
    if (this.musicInterval !== null) return;
    // Pentatonic Japanese-inspired combat bass pulse
    const notes = [110, 110, 130.81, 146.83, 164.81, 146.83, 130.81, 98];
    this.musicInterval = window.setInterval(() => {
      if (!this.enabled || !this.musicEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;
      const note = notes[this.musicStep % notes.length];
      this.musicStep++;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.24);

      const vol = Math.max(0.001, 0.15 * this.musicVolume);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.27);
    }, 280);
  }

  public stopMusicLoop() {
    if (this.musicInterval !== null) {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }
}

export const soundEngine = new SoundEngine();
