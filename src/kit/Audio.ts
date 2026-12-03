import { saveManager } from './Save';

const MAX_VOICES = 24;

export type BiomeAudioId = 0 | 1 | 2 | 3;

interface MusicState {
  biome: BiomeAudioId;
  intensity: number; // 0 = cannon calm, 0.5 = flight, 1.0 = high speed
  paused: boolean;
}

class SoundKitImpl {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private activeVoices = 0;
  private soundMuted = false;
  private musicMuted = false;
  private adMuted = false;
  private hapticsEnabled = true;

  // Step sequencer state
  private musicState: MusicState = { biome: 0, intensity: 0, paused: false };
  private seqTimer: number | null = null;
  private nextStepTime = 0;
  private stepIndex = 0;
  private musicPlaying = false;

  constructor() {
    if (typeof window !== 'undefined') {
      const save = saveManager.load();
      this.soundMuted = save.soundMuted;
      this.musicMuted = save.musicMuted;
      this.hapticsEnabled = save.hapticsEnabled;

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.applyMuteState(true);
        } else {
          this.applyMuteState(false);
        }
      });
    }
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 12;
      this.compressor.ratio.value = 8;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.15;
      this.compressor.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.compressor);

      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 16000;
      this.musicFilter.connect(this.compressor);

      this.musicGain = this.ctx.createGain();
      this.musicGain.connect(this.musicFilter);

      // Pre-create reusable 1.5s white noise buffer
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 1.5);
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.applyMuteState(document.hidden);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  setSoundMuted(muted: boolean): void {
    this.soundMuted = muted;
    const s = saveManager.load();
    saveManager.save({ ...s, soundMuted: muted });
    this.applyMuteState(typeof document !== 'undefined' ? document.hidden : false);
  }

  setMusicMuted(muted: boolean): void {
    this.musicMuted = muted;
    const s = saveManager.load();
    saveManager.save({ ...s, musicMuted: muted });
    this.applyMuteState(typeof document !== 'undefined' ? document.hidden : false);
  }

  setHapticsEnabled(enabled: boolean): void {
    this.hapticsEnabled = enabled;
    const s = saveManager.load();
    saveManager.save({ ...s, hapticsEnabled: enabled });
  }

  isSoundMuted(): boolean {
    return this.soundMuted;
  }

  isMusicMuted(): boolean {
    return this.musicMuted;
  }

  isHapticsEnabled(): boolean {
    return this.hapticsEnabled;
  }

  setAdMuted(muted: boolean): void {
    this.adMuted = muted;
    this.applyMuteState(typeof document !== 'undefined' ? document.hidden : false);
  }

  private applyMuteState(hidden: boolean): void {
    if (!this.ctx || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const muteAll = hidden || this.adMuted;
    this.sfxGain.gain.setTargetAtTime(muteAll || this.soundMuted ? 0 : 0.85, now, 0.02);
    // Music is ~ -18 dB under SFX (0.125)
    this.musicGain.gain.setTargetAtTime(muteAll || this.musicMuted ? 0 : 0.125, now, 0.05);
  }

  vibrate(ms = 15): void {
    if (!this.hapticsEnabled || typeof navigator === 'undefined') return;
    try {
      navigator.vibrate?.(Math.min(30, Math.max(10, ms)));
    } catch {
      // ignore
    }
  }

  private canSpawnVoice(): boolean {
    return Boolean(this.ctx && this.sfxGain && !this.soundMuted && !this.adMuted && this.activeVoices < MAX_VOICES);
  }

  private trackVoice(durationSec: number): void {
    this.activeVoices += 1;
    setTimeout(() => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    }, Math.ceil(durationSec * 1000) + 20);
  }

  private randPitch(base: number): number {
    return base * (0.94 + Math.random() * 0.12); // +/- 6%
  }

  // --- SFX ---

  playUiClick(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const f = this.randPitch(680);
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(f * 1.4, t + 0.05);
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.065);
    this.trackVoice(0.07);
  }

  playAimTick(angleNorm: number): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const f = this.randPitch(340 + angleNorm * 420);
    osc.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.045);
    this.trackVoice(0.05);
  }

  playPowerBlip(powerNorm: number): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    const f = this.randPitch(280 + powerNorm * 520);
    osc.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.045);
    this.trackVoice(0.05);
  }

  playFuseHiss(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3500;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    src.connect(hp).connect(g).connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.26);
    this.trackVoice(0.26);
  }

  playPerfectChime(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const t = this.ctx.currentTime;
    notes.forEach((n, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(this.randPitch(n), t + idx * 0.04);
      g.gain.setValueAtTime(0.22, t + idx * 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.04 + 0.28);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t + idx * 0.04);
      osc.stop(t + idx * 0.04 + 0.3);
      this.trackVoice(0.35);
    });
  }

  playCannonBoom(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    // Low sine punch
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.randPitch(160), t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.35);
    og.gain.setValueAtTime(0.75, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    osc.connect(og).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.4);
    this.trackVoice(0.4);

    // Noise burst
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, t);
      lp.frequency.exponentialRampToValueAtTime(180, t + 0.4);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.55, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      src.connect(lp).connect(ng).connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.44);
      this.trackVoice(0.45);
    }
    this.vibrate(25);
  }

  playWhoosh(speedNorm: number): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.5;
    bp.frequency.setValueAtTime(300 + speedNorm * 900, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08 + speedNorm * 0.1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(bp).connect(g).connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.19);
    this.trackVoice(0.2);
  }

  playBoostRocket(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(this.randPitch(160), t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.25);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.3);
    this.trackVoice(0.3);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, t);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.32, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      src.connect(bp).connect(ng).connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.32);
      this.trackVoice(0.32);
    }
    this.vibrate(18);
  }

  playBoing(variant = 0): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = [190, 230, 270][variant % 3] ?? 210;
    const f = this.randPitch(base);
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(f * 2.5, t + 0.12);
    osc.frequency.exponentialRampToValueAtTime(f * 1.4, t + 0.28);
    g.gain.setValueAtTime(0.38, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.34);
    this.trackVoice(0.34);
    this.vibrate(15);
  }

  playMushroomSquish(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const f = this.randPitch(320);
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.08);
    osc.frequency.exponentialRampToValueAtTime(f * 1.6, t + 0.22);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.25);
    this.trackVoice(0.25);
    this.vibrate(12);
  }

  playBalloonPop(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.randPitch(600), t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.07);
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.09);
    this.trackVoice(0.1);
  }

  playTntExplosion(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.randPitch(140), t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.45);
    og.gain.setValueAtTime(0.85, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    osc.connect(og).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.5);
    this.trackVoice(0.5);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, t);
      lp.frequency.exponentialRampToValueAtTime(140, t + 0.5);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.7, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
      src.connect(lp).connect(ng).connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.54);
      this.trackVoice(0.55);
    }
    this.vibrate(30);
  }

  playCoinChing(chainCount = 0): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const step = Math.min(10, chainCount);
    const f = this.randPitch(880 * Math.pow(1.06, step));
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.setValueAtTime(f * 1.33, t + 0.05);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.19);
    this.trackVoice(0.2);
  }

  playRingWhooshDing(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.randPitch(520), t);
    osc.frequency.exponentialRampToValueAtTime(1040, t + 0.15);
    g.gain.setValueAtTime(0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.26);
    this.trackVoice(0.26);
    this.vibrate(14);
  }

  playMudSplat(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(this.randPitch(190), t);
    osc.frequency.exponentialRampToValueAtTime(65, t + 0.16);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.19);
    this.trackVoice(0.2);
  }

  playLandingThud(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.randPitch(120), t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.15);
    this.trackVoice(0.15);
  }

  playDizzyWobble(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(380, t);
    lfo.frequency.value = 9;
    lfoGain.gain.value = 60;
    lfo.connect(lfoGain).connect(osc.frequency);
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    osc.connect(g).connect(this.sfxGain);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 0.46);
    lfo.stop(t + 0.46);
    this.trackVoice(0.46);
  }

  playPurchaseKaChing(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [987.77, 1318.51].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(this.randPitch(f), t + idx * 0.08);
      g.gain.setValueAtTime(0.28, t + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.08 + 0.22);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t + idx * 0.08);
      osc.stop(t + idx * 0.08 + 0.24);
      this.trackVoice(0.32);
    });
  }

  playFanfare(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + idx * 0.09);
      g.gain.setValueAtTime(0.26, t + idx * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.09 + 0.35);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t + idx * 0.09);
      osc.stop(t + idx * 0.09 + 0.38);
      this.trackVoice(0.45);
    });
  }

  playNewBestJingle(): void {
    this.playFanfare();
    this.playCheeringCrowd();
  }

  playCheeringCrowd(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, t);
    bp.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, t);
    g.gain.linearRampToValueAtTime(0.24, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    src.connect(bp).connect(g).connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.92);
    this.trackVoice(0.92);
  }

  // --- Dynamic Music Sequencer ---

  setMusicState(biome: BiomeAudioId, intensity: number, paused: boolean): void {
    this.musicState.biome = biome;
    this.musicState.intensity = Math.max(0, Math.min(1, intensity));
    this.musicState.paused = paused;
    if (this.ctx && this.musicFilter) {
      const targetFreq = paused ? 480 : 16000;
      this.musicFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.12);
    }
  }

  startMusic(): void {
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.stepIndex = 0;
    if (this.ctx) {
      this.nextStepTime = this.ctx.currentTime + 0.05;
    }
    this.seqTimer = window.setInterval(() => this.scheduleMusic(), 50);
  }

  stopMusic(): void {
    this.musicPlaying = false;
    if (this.seqTimer !== null) {
      clearInterval(this.seqTimer);
      this.seqTimer = null;
    }
  }

  private scheduleMusic(): void {
    if (!this.ctx || !this.musicGain || this.musicMuted || this.adMuted) return;
    if (this.ctx.state !== 'running') return;

    const bpms = [116, 122, 128, 110];
    const bpm = bpms[this.musicState.biome] ?? 116;
    const stepDur = 60 / bpm / 2; // 8th notes

    if (this.nextStepTime < this.ctx.currentTime) {
      this.nextStepTime = this.ctx.currentTime + 0.02;
    }

    while (this.nextStepTime < this.ctx.currentTime + 0.15) {
      this.playMusicStep(this.stepIndex, this.nextStepTime);
      this.nextStepTime += stepDur;
      this.stepIndex = (this.stepIndex + 1) % 16;
    }
  }

  private playMusicStep(step: number, time: number): void {
    if (!this.ctx || !this.musicGain) return;
    const scales: number[][] = [
      [261.63, 293.66, 329.63, 392.0, 440.0, 523.25], // Meadow (C major pentatonic)
      [293.66, 329.63, 392.0, 440.0, 493.88, 587.33], // Desert (D pentatonic)
      [349.23, 392.0, 440.0, 523.25, 587.33, 698.46], // Candy (F pentatonic)
      [220.0, 261.63, 293.66, 329.63, 392.0, 440.0]   // Moon (A minor pentatonic)
    ];
    const scale = scales[this.musicState.biome] ?? scales[0]!;
    const intensity = this.musicState.intensity;

    // Pad on step 0 and 8 (always on, calm)
    if (step === 0 || step === 8) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime((scale[0] ?? 261.63) * 0.5, time);
      g.gain.setValueAtTime(0.25, time);
      g.gain.exponentialRampToValueAtTime(0.01, time + 0.9);
      osc.connect(g).connect(this.musicGain);
      osc.start(time);
      osc.stop(time + 0.95);
    }

    // Drums + Bass fade in during flight (intensity > 0.2)
    if (intensity > 0.2) {
      if (step % 4 === 0) {
        // Kick
        const kick = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(120, time);
        kick.frequency.exponentialRampToValueAtTime(42, time + 0.12);
        kg.gain.setValueAtTime(0.55 * intensity, time);
        kg.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
        kick.connect(kg).connect(this.musicGain);
        kick.start(time);
        kick.stop(time + 0.15);
      }

      if (step % 2 === 1 && this.noiseBuffer) {
        // Hat
        const hat = this.ctx.createBufferSource();
        hat.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 6000;
        const hg = this.ctx.createGain();
        hg.gain.setValueAtTime(0.14 * intensity, time);
        hg.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
        hat.connect(hp).connect(hg).connect(this.musicGain);
        hat.start(time);
        hat.stop(time + 0.045);
      }

      if (step % 2 === 0) {
        // Bass
        const bass = this.ctx.createOscillator();
        const bg = this.ctx.createGain();
        bass.type = 'triangle';
        const note = scale[(step / 2) % 3] ?? 261.63;
        bass.frequency.setValueAtTime(note * 0.5, time);
        bg.gain.setValueAtTime(0.32 * intensity, time);
        bg.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
        bass.connect(bg).connect(this.musicGain);
        bass.start(time);
        bass.stop(time + 0.2);
      }
    }

    // Extra lead layer at high speed (intensity > 0.65)
    if (intensity > 0.65 && (step % 3 === 0 || step === 14)) {
      const lead = this.ctx.createOscillator();
      const lg = this.ctx.createGain();
      lead.type = 'triangle';
      const idx = (step * 2 + this.musicState.biome) % scale.length;
      lead.frequency.setValueAtTime(scale[idx] ?? 440, time);
      lg.gain.setValueAtTime(0.28 * intensity, time);
      lg.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
      lead.connect(lg).connect(this.musicGain);
      lead.start(time);
      lead.stop(time + 0.16);
    }
  }
}

export const soundKit = new SoundKitImpl();

