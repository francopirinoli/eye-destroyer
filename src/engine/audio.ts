import {
  AudioQualityPreference,
  ResolvedAudioQuality,
  resolveAudioQuality,
} from '../game/settings';
import {
  ALL_MUSIC_TRACK_IDS,
  DungeonSynthMusic,
  MusicPlaybackInfo,
  MusicTrackId,
  RoomAudioMood,
  TRACK_ROLES,
  TRACK_TITLES,
} from './music';

export { ALL_MUSIC_TRACK_IDS, TRACK_ROLES, TRACK_TITLES };
export type { MusicPlaybackInfo, MusicTrackId, RoomAudioMood };

// High-Quality Layered Web Audio Sound Engine + Adaptive Dungeon-Synth Mastering Bus
// Features: DynamicsCompressor limiter, procedural stereo Cathedral Hall & Stone Vault reverbs,
// reusable noise buffers (zero GC churn), pitch-jittered multi-layer SFX, and 7 dynamic soundtracks!

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sfxDry: GainNode | null = null;
  private sfxWet: GainNode | null = null;
  private musicReverbIn: GainNode | null = null;
  private musicReverbOut: GainNode | null = null;
  private chamberSendGain: GainNode | null = null;
  private hallConvolver: ConvolverNode | null = null;
  private hallSendGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private music = new DungeonSynthMusic();

  private muted = false;
  private masterVolume = 0.8;
  private sfxVolume = 0.85;
  private audioQualityPref: AudioQualityPreference = 'auto';
  private resolvedAudioQuality: ResolvedAudioQuality = resolveAudioQuality('auto');
  private activeSfxVoices = 0;
  private lastPlayed = new Map<string, number>();

  /**
   * Ultra-lightweight Stereo Stone Chamber Reverb (cross-fed 2-tap delay + warm lowpass damping).
   * Delivers rich dungeon acoustics at ~5% of the CPU cost of a stereo FFT ConvolverNode!
   */
  private buildChamberReverb(
    ctx: AudioContext,
    input: AudioNode,
    output: AudioNode,
    delayASec = 0.047,
    delayBSec = 0.073,
    feedback = 0.44,
    cutoffHz = 1850,
  ): void {
    const dA = ctx.createDelay(0.4);
    const dB = ctx.createDelay(0.4);
    dA.delayTime.value = delayASec;
    dB.delayTime.value = delayBSec;

    const lpA = ctx.createBiquadFilter();
    lpA.type = 'lowpass';
    lpA.frequency.value = cutoffHz;
    const lpB = ctx.createBiquadFilter();
    lpB.type = 'lowpass';
    lpB.frequency.value = cutoffHz * 0.85;

    const fbA = ctx.createGain();
    fbA.gain.value = feedback;
    const fbB = ctx.createGain();
    fbB.gain.value = feedback * 0.94;

    const panA = ctx.createStereoPanner();
    panA.pan.value = -0.58;
    const panB = ctx.createStereoPanner();
    panB.pan.value = 0.58;

    input.connect(dA);
    input.connect(dB);
    dA.connect(lpA);
    dB.connect(lpB);
    lpA.connect(panA);
    lpB.connect(panB);
    panA.connect(output);
    panB.connect(output);
    // Cross-feedback builds smooth stereo stone reflections without FFT overhead
    lpA.connect(fbA);
    fbA.connect(dB);
    lpB.connect(fbB);
    fbB.connect(dA);
  }

  private buildImpulseResponse(ctx: AudioContext, durationSec: number, decay: number, darkCutoff = 0.45): AudioBuffer {
    const rate = ctx.sampleRate;
    const len = Math.max(1, Math.floor(rate * durationSec));
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const white = Math.random() * 2 - 1;
        // One-pole low-pass inside impulse so reflections sound like warm stone, not bright hiss!
        lp = lp + darkCutoff * (white - lp);
        data[i] = lp * env * 0.72;
      }
    }
    return buf;
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private ensureContext(): AudioContext | null {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // Master Glue Compressor so 8 simultaneous eyes + explosions + organ music NEVER clip!
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 14;
      this.compressor.ratio.value = 5;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.56 * this.masterVolume;

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      // Pre-baked noise & adaptive quality stereo reverb routing!
      // Balanced/Low use zero ConvolverNodes (featherweight 2-tap cross-fed chamber reverb);
      // High lazily creates the stereo Cathedral Hall Convolver ONLY when explicitly enabled.
      this.noiseBuffer = this.buildNoiseBuffer(this.ctx);

      this.musicReverbIn = this.ctx.createGain();
      this.musicReverbOut = this.ctx.createGain();
      this.chamberSendGain = this.ctx.createGain();
      this.chamberSendGain.gain.value = this.resolvedAudioQuality === 'balanced' ? 0.72 : 0;
      this.musicReverbIn.connect(this.chamberSendGain);
      this.buildChamberReverb(this.ctx, this.chamberSendGain, this.musicReverbOut, 0.053, 0.083, 0.48, 1750);

      if (this.resolvedAudioQuality === 'high') {
        this.ensureHallConvolver(this.ctx);
      }

      this.sfxDry = this.ctx.createGain();
      this.sfxDry.gain.value = 0.84 * this.sfxVolume;
      this.sfxDry.connect(this.masterGain);

      this.sfxWet = this.ctx.createGain();
      this.sfxWet.gain.value = this.resolvedAudioQuality === 'low' ? 0 : 0.24 * this.sfxVolume;
      this.buildChamberReverb(this.ctx, this.sfxWet, this.masterGain, 0.031, 0.049, 0.34, 2400);

      this.music.attach(
        this.ctx,
        this.masterGain,
        this.musicReverbIn,
        this.musicReverbOut,
        this.noiseBuffer,
        this.resolvedAudioQuality,
      );
      this.music.setMasterMuted(this.muted);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private ensureHallConvolver(ctx: AudioContext): void {
    if (this.hallConvolver || !this.musicReverbIn || !this.musicReverbOut) return;
    this.hallConvolver = ctx.createConvolver();
    this.hallConvolver.buffer = this.buildImpulseResponse(ctx, 1.85, 2.7, 0.34);
    this.hallSendGain = ctx.createGain();
    this.hallSendGain.gain.value = this.resolvedAudioQuality === 'high' ? 1 : 0;
    this.musicReverbIn.connect(this.hallSendGain);
    this.hallSendGain.connect(this.hallConvolver);
    this.hallConvolver.connect(this.musicReverbOut);
  }

  setAudioQuality(pref: AudioQualityPreference): void {
    this.audioQualityPref = pref;
    const next = resolveAudioQuality(pref);
    this.resolvedAudioQuality = next;
    this.music.setQuality(next);
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (next === 'high') {
      this.ensureHallConvolver(this.ctx);
    }
    if (this.hallSendGain) {
      this.hallSendGain.gain.setTargetAtTime(next === 'high' ? 1 : 0, now, 0.04);
    }
    if (this.chamberSendGain) {
      this.chamberSendGain.gain.setTargetAtTime(next === 'balanced' ? 0.72 : 0, now, 0.04);
    }
    if (this.sfxWet) {
      this.sfxWet.gain.setTargetAtTime(next === 'low' ? 0 : 0.24 * this.sfxVolume, now, 0.04);
    }
  }

  getAudioQualityInfo(): { pref: AudioQualityPreference; resolved: ResolvedAudioQuality; pluckCacheSize: number } {
    return {
      pref: this.audioQualityPref,
      resolved: this.resolvedAudioQuality,
      pluckCacheSize: this.music.getPluckCacheSize(),
    };
  }

  private getSfxVoiceCap(): number {
    return this.resolvedAudioQuality === 'high' ? 14 : this.resolvedAudioQuality === 'balanced' ? 10 : 6;
  }

  unlock(): void {
    this.ensureContext();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.music.setMasterMuted(this.muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.56 * this.masterVolume, this.ctx.currentTime, 0.025);
    }
    return this.muted;
  }

  applyVolumes(masterPct: number, musicPct: number, sfxPct: number): void {
    this.masterVolume = Math.max(0, Math.min(1, masterPct / 100));
    this.sfxVolume = Math.max(0, Math.min(1, sfxPct / 100));
    this.music.setVolume(Math.max(0, Math.min(1, musicPct / 100)));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.56 * this.masterVolume, this.ctx.currentTime, 0.03);
    }
    if (this.ctx && this.sfxDry && this.sfxWet) {
      this.sfxDry.gain.setTargetAtTime(0.84 * this.sfxVolume, this.ctx.currentTime, 0.03);
      this.sfxWet.gain.setTargetAtTime(
        this.resolvedAudioQuality === 'low' ? 0 : 0.24 * this.sfxVolume,
        this.ctx.currentTime,
        0.03,
      );
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMusic(): boolean {
    this.ensureContext();
    return this.music.toggleEnabled();
  }

  isMusicEnabled(): boolean {
    return this.music.isEnabled() && !this.muted;
  }

  getTrackId(): MusicTrackId {
    return this.music.getTrackId();
  }

  getTrackTitle(): string {
    return this.music.getTrackTitle();
  }

  setMusicState(track: MusicTrackId, inCombat: boolean, mood: RoomAudioMood = 'normal', bossEnraged = false): boolean {
    return this.music.setState(track, inCombat, mood, bossEnraged);
  }

  setMusicMuffled(muffled: boolean): void {
    this.music.setMuffled(muffled);
  }

  setMusicEnabled(enabled: boolean): void {
    this.ensureContext();
    this.music.setEnabled(enabled);
  }

  isComposedTrack(id: MusicTrackId): boolean {
    return this.music.isComposedTrack(id);
  }

  getComposedSections(id: MusicTrackId): { id: string; label: string; bars: number; startBar: number }[] {
    return this.music.getComposedSections(id);
  }

  jumpToMusicSection(sectionIndex: number): void {
    this.ensureContext();
    this.music.jumpToSection(sectionIndex);
  }

  restartMusic(): void {
    this.ensureContext();
    this.music.restartTrack();
  }

  getMusicPlaybackInfo(): MusicPlaybackInfo {
    return this.music.getPlaybackInfo();
  }

  setMusicPreview(track: MusicTrackId, inCombat: boolean): void {
    this.ensureContext();
    this.music.setEnabled(true);
    this.music.setMuffled(false);
    this.music.setState(track, inCombat, 'normal', false);
  }

  private throttle(key: string, minGapMs: number): boolean {
    const now = performance.now();
    const prev = this.lastPlayed.get(key) ?? 0;
    if (now - prev < minGapMs) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  private jitter(freq: number, pct = 0.045): number {
    return freq * (1 + (Math.random() * 2 - 1) * pct);
  }

  private tone(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number,
    delay = 0,
    reverbSend = 0.35,
    filterHz = 0,
  ): void {
    if (this.muted) return;
    if (this.activeSfxVoices >= this.getSfxVoiceCap()) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxDry || !this.sfxWet) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(28, startFreq), now);
    if (Math.abs(endFreq - startFreq) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(28, endFreq), now + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.008, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    if (filterHz > 0 && this.resolvedAudioQuality !== 'low') {
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(filterHz, now);
      osc.connect(flt);
      flt.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(this.sfxDry);
    if (reverbSend > 0.2 && this.resolvedAudioQuality !== 'low') {
      gain.connect(this.sfxWet);
    }

    this.activeSfxVoices++;
    osc.onended = () => {
      this.activeSfxVoices = Math.max(0, this.activeSfxVoices - 1);
    };
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noise(
    duration: number,
    volume: number,
    filterFreq = 1200,
    filterType: BiquadFilterType = 'bandpass',
    delay = 0,
    q = 1.0,
    reverbSend = 0.3,
  ): void {
    if (this.muted) return;
    if (this.activeSfxVoices >= this.getSfxVoiceCap()) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxDry || !this.sfxWet || !this.noiseBuffer) return;

    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.006, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxDry);
    if (reverbSend > 0.2 && this.resolvedAudioQuality !== 'low') {
      gain.connect(this.sfxWet);
    }

    this.activeSfxVoices++;
    src.onended = () => {
      this.activeSfxVoices = Math.max(0, this.activeSfxVoices - 1);
    };
    const offset = Math.random() * Math.max(0.05, 1.8 - duration);
    src.start(now, offset, duration + 0.02);
  }

  // =========================================================================
  // 12 LAYERED EYE-RAY SIGNATURES (Pitch-jittered & distinct sonic textures!)
  // =========================================================================
  playEyeFire(eyeId: string): void {
    if (!this.throttle(`fire_${eyeId}`, 52)) return;
    switch (eyeId) {
      case 'amber':
        this.tone('triangle', this.jitter(560), 215, 0.085, 0.2, 0, 0.25);
        this.tone('sine', this.jitter(1120), 640, 0.05, 0.09, 0.006, 0.35);
        break;
      case 'cinder':
        this.noise(0.11, 0.19, this.jitter(720), 'bandpass', 0, 0.9, 0.4);
        this.tone('sawtooth', this.jitter(230), 115, 0.1, 0.12, 0, 0.2, 950);
        this.noise(0.04, 0.09, 3200, 'highpass', 0.02, 1.0, 0.2);
        break;
      case 'rime':
        this.tone('sine', this.jitter(1340), 760, 0.11, 0.17, 0, 0.55);
        this.tone('triangle', this.jitter(2680), 1480, 0.075, 0.09, 0.014, 0.65);
        this.noise(0.06, 0.07, 4600, 'highpass', 0, 1.2, 0.45);
        break;
      case 'bile':
        this.tone('sine', this.jitter(195), 420, 0.12, 0.2, 0, 0.3);
        this.tone('triangle', this.jitter(310), 160, 0.09, 0.1, 0.03, 0.3);
        this.noise(0.09, 0.12, 1150, 'bandpass', 0.01, 2.2, 0.3);
        break;
      case 'tempest':
        this.tone('sawtooth', this.jitter(1650), 280, 0.095, 0.17, 0, 0.5, 3600);
        this.noise(0.065, 0.18, 2900, 'highpass', 0, 1.1, 0.5);
        this.tone('square', this.jitter(920), 420, 0.05, 0.08, 0.02, 0.3, 2400);
        break;
      case 'void':
        this.tone('sawtooth', this.jitter(175), 48, 0.3, 0.26, 0, 0.65, 820);
        this.tone('sine', this.jitter(520), 86, 0.26, 0.18, 0.01, 0.65);
        this.noise(0.2, 0.14, 480, 'bandpass', 0.02, 1.6, 0.55);
        break;
      case 'ossuary':
        this.tone('square', this.jitter(360), 125, 0.11, 0.13, 0, 0.35, 1100);
        this.noise(0.06, 0.15, 1850, 'bandpass', 0, 2.0, 0.35);
        break;
      case 'sovereign':
        this.tone('sine', this.jitter(130), 65, 0.16, 0.24, 0, 0.4);
        this.tone('triangle', this.jitter(440), 780, 0.13, 0.18, 0, 0.6);
        this.tone('sine', this.jitter(1210), 960, 0.15, 0.09, 0.015, 0.7);
        break;
      case 'enthrall':
        this.tone('sine', this.jitter(520), 860, 0.18, 0.16, 0, 0.65);
        this.tone('sine', this.jitter(527), 868, 0.18, 0.13, 0.02, 0.65);
        this.tone('triangle', this.jitter(780), 420, 0.16, 0.09, 0.04, 0.6);
        break;
      case 'leech':
        this.tone('sawtooth', this.jitter(155), 255, 0.12, 0.13, 0, 0.35, 760);
        this.tone('sine', this.jitter(310), 210, 0.1, 0.11, 0.02, 0.35);
        break;
      case 'hive':
        this.tone('triangle', this.jitter(720), 410, 0.085, 0.14, 0, 0.3);
        this.tone('sawtooth', this.jitter(340), 510, 0.08, 0.09, 0.02, 0.3, 1400);
        break;
      case 'mirror':
        this.tone('sine', this.jitter(1640), 1040, 0.08, 0.17, 0, 0.7);
        this.tone('triangle', this.jitter(2460), 1820, 0.06, 0.1, 0.015, 0.75);
        break;
      case 'nova':
        // Whirring solar saw-disc whoosh!
        this.tone('sawtooth', this.jitter(380), 820, 0.12, 0.15, 0, 0.5, 2200);
        this.tone('triangle', this.jitter(760), 480, 0.14, 0.12, 0.02, 0.55);
        this.noise(0.08, 0.12, 1800, 'bandpass', 0, 1.4, 0.45);
        break;
      case 'gravity':
        // Deep resonant sub-bass black-hole warp!
        this.tone('sine', this.jitter(160), 52, 0.28, 0.24, 0, 0.7);
        this.tone('triangle', this.jitter(310), 108, 0.22, 0.14, 0.02, 0.65);
        break;
      case 'thorn':
        // Crisp snapping briar scatter burst!
        this.noise(0.065, 0.2, this.jitter(2600), 'bandpass', 0, 1.8, 0.3);
        this.tone('square', this.jitter(440), 150, 0.06, 0.12, 0, 0.25, 1600);
        break;
      case 'mortar':
        // Heavy hollow volcanic mortar thump!
        this.tone('sine', this.jitter(145), 48, 0.18, 0.26, 0, 0.45);
        this.noise(0.11, 0.18, 520, 'lowpass', 0, 0.9, 0.4);
        break;
      case 'chronos':
        // Crystalline clockwork chime tick!
        this.tone('sine', this.jitter(1180), 880, 0.14, 0.15, 0, 0.75);
        this.tone('triangle', this.jitter(1760), 1320, 0.11, 0.1, 0.025, 0.8);
        break;
      case 'wraith':
        // Eerie hollow spectral whisper!
        this.tone('sine', this.jitter(680), 420, 0.16, 0.15, 0, 0.75);
        this.noise(0.12, 0.1, 1650, 'bandpass', 0.01, 2.8, 0.7);
        break;
      case 'hex':
        // Wicked sharp dark-sigil zip!
        this.tone('sawtooth', this.jitter(940), 290, 0.09, 0.14, 0, 0.45, 2400);
        this.tone('sine', this.jitter(620), 920, 0.08, 0.1, 0.01, 0.55);
        break;
      case 'halo':
        // Celestial bell chime summoning orbital sentinel!
        this.tone('sine', this.jitter(880), 1320, 0.16, 0.16, 0, 0.8);
        this.tone('triangle', this.jitter(1320), 1760, 0.14, 0.1, 0.02, 0.85);
        break;
      case 'midas':
        // Crisp metallic gold coin ping & chime!
        this.tone('sine', this.jitter(1760), 2340, 0.09, 0.15, 0, 0.65);
        this.tone('triangle', this.jitter(2640), 1980, 0.075, 0.1, 0.014, 0.7);
        break;
      case 'spore':
        // Soft hollow fungal puff pop!
        this.tone('sine', this.jitter(240), 480, 0.12, 0.18, 0, 0.35);
        this.noise(0.08, 0.13, 1450, 'bandpass', 0.01, 2.0, 0.4);
        break;
      case 'parasite':
        // Wet chittering brood larva hiss!
        this.tone('sawtooth', this.jitter(420), 680, 0.09, 0.12, 0, 0.3, 1600);
        this.tone('triangle', this.jitter(640), 340, 0.08, 0.1, 0.025, 0.3);
        break;
      case 'prism_lance':
        // Razor hyper-prism crystal laser rail crack!
        this.tone('sawtooth', this.jitter(1920), 640, 0.14, 0.17, 0, 0.7, 4200);
        this.tone('sine', this.jitter(2880), 1440, 0.11, 0.12, 0.012, 0.75);
        this.noise(0.06, 0.12, 3600, 'highpass', 0, 1.2, 0.5);
        break;
      case 'echo_orb':
        // Dual shimmering temporal echo ping!
        this.tone('sine', this.jitter(740), 1110, 0.12, 0.15, 0, 0.7);
        this.tone('sine', this.jitter(740), 1110, 0.11, 0.08, 0.06, 0.8);
        break;
      case 'quasar':
        // Sweeping neon plasma crescent whoosh!
        this.tone('sawtooth', this.jitter(290), 760, 0.12, 0.16, 0, 0.45, 2100);
        this.noise(0.09, 0.16, 1950, 'bandpass', 0, 1.3, 0.45);
        break;
      case 'cinder_mine':
        // Mechanical iron mine clank + ember hiss!
        this.tone('square', this.jitter(220), 95, 0.11, 0.15, 0, 0.3, 900);
        this.noise(0.08, 0.14, 1100, 'bandpass', 0.01, 1.4, 0.35);
        break;
      case 'vortex_chain':
        // Metallic harpoon zip & ghostly chain rattle!
        this.tone('sawtooth', this.jitter(1120), 440, 0.1, 0.14, 0, 0.5, 2800);
        this.noise(0.075, 0.15, 2800, 'bandpass', 0.01, 2.4, 0.45);
        break;
      case 'seraph':
        // Radiant heavenly chord pillar strike!
        this.tone('sine', this.jitter(660), 1320, 0.2, 0.17, 0, 0.8);
        this.tone('triangle', this.jitter(990), 1980, 0.18, 0.12, 0.015, 0.85);
        this.noise(0.08, 0.11, 3200, 'highpass', 0, 1.0, 0.6);
        break;
      case 'abyss_maw':
        // Snapping abyssal jaws crunch!
        this.tone('sawtooth', this.jitter(190), 68, 0.13, 0.21, 0, 0.35, 780);
        this.noise(0.065, 0.19, 1350, 'bandpass', 0.015, 1.5, 0.3);
        break;
      case 'mimic_pupil':
        this.tone('square', this.jitter(520), 960, 0.09, 0.14, 0, 0.45, 2200);
        this.tone('triangle', this.jitter(1040), 420, 0.09, 0.11, 0.02, 0.5);
        break;
      case 'blink_iris':
        this.tone('sine', this.jitter(1420), 260, 0.13, 0.17, 0, 0.65);
        this.tone('triangle', this.jitter(320), 1680, 0.09, 0.1, 0.03, 0.6);
        break;
      case 'dice_eye':
        this.tone('triangle', this.jitter(880), 1320, 0.06, 0.15, 0, 0.4);
        this.tone('triangle', this.jitter(1180), 1760, 0.06, 0.12, 0.035, 0.5);
        break;
      case 'symbiote_lash':
        this.tone('sawtooth', this.jitter(310), 840, 0.11, 0.15, 0, 0.4, 1800);
        this.noise(0.06, 0.13, 1900, 'bandpass', 0, 1.6, 0.35);
        break;
      case 'mirror_twin':
        this.tone('sine', this.jitter(1320), 1980, 0.08, 0.14, 0, 0.65);
        this.tone('sine', this.jitter(1328), 1990, 0.08, 0.1, 0.02, 0.7);
        break;
      case 'blood_tax':
        this.tone('sawtooth', this.jitter(165), 340, 0.14, 0.16, 0, 0.45, 1100);
        this.tone('sine', this.jitter(440), 220, 0.14, 0.12, 0.015, 0.5);
        break;
      case 'fractal_prism':
        this.tone('triangle', this.jitter(1120), 1680, 0.11, 0.14, 0, 0.7);
        this.tone('sine', this.jitter(2240), 1480, 0.09, 0.09, 0.02, 0.75);
        break;
      case 'psionic_inversion':
        this.tone('sine', this.jitter(460), 1240, 0.16, 0.16, 0, 0.75);
        this.tone('sine', this.jitter(920), 380, 0.15, 0.12, 0.02, 0.75);
        break;
      case 'clockwork_pendulum':
        this.tone('sine', this.jitter(980), 740, 0.16, 0.16, 0, 0.7);
        this.tone('triangle', this.jitter(1960), 1480, 0.1, 0.09, 0.015, 0.75);
        break;
      case 'abyssal_ink':
        this.tone('sine', this.jitter(220), 420, 0.12, 0.18, 0, 0.45);
        this.noise(0.08, 0.14, 920, 'bandpass', 0.01, 1.8, 0.4);
        break;
      default:
        this.tone('triangle', this.jitter(460), 200, 0.08, 0.18);
    }
  }

  // =========================================================================
  // COMBAT IMPACTS, SHIELDS, KILLS & CENTRAL EYE LENSES
  // =========================================================================
  playHit(heavy = false, isCrit = false): void {
    if (!this.throttle('hit', 34)) return;
    this.tone('triangle', this.jitter(heavy ? 155 : 230), 62, heavy ? 0.095 : 0.06, heavy ? 0.22 : 0.14, 0, 0.2);
    this.noise(heavy ? 0.055 : 0.032, heavy ? 0.14 : 0.08, heavy ? 1150 : 1850, 'bandpass', 0, 1.3, 0.2);
    if (isCrit) {
      this.tone('sine', this.jitter(1280), 1920, 0.11, 0.15, 0.005, 0.6);
    }
  }

  playShieldBlock(reflected = false): void {
    if (!this.throttle('shield', 55)) return;
    // Resonant steel kite-shield clang!
    this.tone('triangle', this.jitter(920), 610, 0.14, 0.19, 0, 0.65);
    this.tone('square', this.jitter(1540), 1180, 0.09, 0.1, 0, 0.55, 2400);
    this.noise(0.05, 0.12, 3100, 'bandpass', 0, 2.5, 0.5);
    if (reflected) {
      this.tone('sine', 1840, 2480, 0.11, 0.13, 0.025, 0.7);
    }
  }

  playKill(major = false): void {
    if (!this.throttle('kill', major ? 20 : 42)) return;
    if (major) {
      // Boss or Adventurer Hero defeated — massive reverberant dark-fantasy impact!
      this.tone('sawtooth', 140, 36, 0.42, 0.28, 0, 0.75, 580);
      this.tone('triangle', 290, 145, 0.34, 0.2, 0.04, 0.75);
      this.noise(0.34, 0.26, 420, 'lowpass', 0, 0.8, 0.7);
    } else {
      this.noise(0.11, 0.2, this.jitter(580), 'lowpass', 0, 0.9, 0.35);
      this.tone('sawtooth', this.jitter(225), 58, 0.14, 0.18, 0, 0.3, 980);
      this.tone('sine', this.jitter(360), 110, 0.09, 0.1, 0.015, 0.25);
    }
  }

  playPlayerHurt(brokeBone = false): void {
    this.tone('sawtooth', 185, 52, 0.28, 0.3, 0, 0.45, 720);
    this.noise(0.18, 0.24, 380, 'lowpass', 0, 0.9, 0.4);
    if (brokeBone) {
      // Crisp bone-carapace shatter crunch!
      this.noise(0.14, 0.24, 2100, 'bandpass', 0.01, 1.8, 0.55);
      this.tone('square', 640, 220, 0.12, 0.15, 0.02, 0.4, 1800);
    }
  }

  playCentralEye(
    lensId:
      | 'antimagic'
      | 'gorgon'
      | 'prism'
      | 'cataclysm'
      | 'necrotic_legion'
      | 'chronostasis'
      | 'avarice_maw'
      | 'bloom_rift'
      | 'paradox_collapse'
      | 'mirror_clone'
      | 'blood_eclipse'
      | 'tectonic_gaze' = 'antimagic',
  ): void {
    if (lensId === 'gorgon') {
      // Deep stony petrification rumble + crystal freeze snap!
      this.tone('sawtooth', 135, 52, 0.36, 0.26, 0, 0.6, 520);
      this.noise(0.28, 0.22, 680, 'bandpass', 0.02, 1.4, 0.55);
      this.tone('triangle', 980, 1480, 0.18, 0.16, 0.05, 0.7);
    } else if (lensId === 'prism') {
      // Shimmering harmonic prism laser roar!
      this.tone('sawtooth', 260, 780, 0.3, 0.22, 0, 0.65, 2200);
      this.tone('sine', 520, 1560, 0.32, 0.18, 0.03, 0.75);
      this.tone('triangle', 780, 1170, 0.28, 0.15, 0.06, 0.75);
    } else if (lensId === 'cataclysm') {
      // Pyroclasm Nova: volcanic magma detonation + roaring ember sub-bass!
      this.tone('sawtooth', 120, 34, 0.48, 0.32, 0, 0.65, 480);
      this.noise(0.38, 0.3, 460, 'lowpass', 0, 0.85, 0.6);
      this.tone('triangle', 340, 110, 0.26, 0.2, 0.02, 0.5);
      this.noise(0.2, 0.16, 2200, 'bandpass', 0.04, 1.2, 0.45);
    } else if (lensId === 'necrotic_legion') {
      // Gravecaller's Gaze: dark necromantic organ swell + eerie rattling bone summons!
      this.tone('sawtooth', 146.83, 110, 0.44, 0.24, 0, 0.75, 580);
      this.tone('triangle', 220, 261.63, 0.36, 0.18, 0.04, 0.85);
      this.tone('sine', 329.63, 440, 0.34, 0.14, 0.08, 0.85);
      this.noise(0.14, 0.16, 2200, 'bandpass', 0.03, 1.8, 0.55);
      this.noise(0.1, 0.12, 3100, 'bandpass', 0.11, 2.2, 0.5);
    } else if (lensId === 'chronostasis') {
      // Chrono Singularity: dramatic descending sub-bass Time-Stop warp + brass clock chime!
      this.tone('sawtooth', 280, 42, 0.55, 0.28, 0, 0.8, 720);
      this.tone('sine', 560, 84, 0.48, 0.22, 0.02, 0.85);
      this.tone('triangle', 1320, 1315, 0.32, 0.16, 0.12, 0.9);
      this.tone('sine', 1980, 1975, 0.24, 0.1, 0.18, 0.9);
    } else if (lensId === 'avarice_maw') {
      // Devouring Vault: metallic vault-slam suction + cascading gold coin chimes!
      this.tone('sawtooth', 175, 390, 0.24, 0.22, 0, 0.55, 1100);
      this.tone('sine', 1480, 2220, 0.18, 0.18, 0.04, 0.75);
      this.tone('triangle', 1975, 2960, 0.22, 0.14, 0.1, 0.8);
      this.noise(0.18, 0.14, 3400, 'highpass', 0.02, 1.3, 0.6);
    } else if (lensId === 'bloom_rift') {
      // Fungal Overgrowth: resonant spore puff bloom + organic wet harmonic swell!
      this.noise(0.28, 0.24, 720, 'bandpass', 0, 1.2, 0.65);
      this.tone('triangle', 210, 460, 0.34, 0.22, 0, 0.75);
      this.tone('sine', 420, 680, 0.32, 0.16, 0.06, 0.8);
    } else if (lensId === 'paradox_collapse') {
      // Ophanim Overdrive: angelic brass celestial choir chord + mechanical wheel spin!
      this.tone('sawtooth', 293.66, 587.33, 0.34, 0.22, 0, 0.75, 1900);
      this.tone('triangle', 440, 880, 0.38, 0.18, 0.04, 0.85);
      this.tone('sine', 659.25, 1318.5, 0.4, 0.16, 0.08, 0.9);
    } else if (lensId === 'mirror_clone') {
      // Astral Doppelganger: crystalline twin mirror shimmer!
      this.tone('sine', 880, 1760, 0.24, 0.18, 0, 0.85);
      this.tone('sine', 1320, 660, 0.28, 0.16, 0.04, 0.85);
      this.noise(0.14, 0.12, 3600, 'highpass', 0, 1.4, 0.7);
    } else if (lensId === 'blood_eclipse') {
      // Sanguine Eclipse: ominous dark choral sub-pulse + crimson siphon sweep!
      this.tone('sawtooth', 146.83, 73.42, 0.44, 0.28, 0, 0.75, 620);
      this.tone('triangle', 220, 311.13, 0.36, 0.2, 0.05, 0.8);
      this.noise(0.26, 0.18, 920, 'bandpass', 0.02, 1.5, 0.65);
    } else if (lensId === 'tectonic_gaze') {
      // Tectonic Rupture: seismic earthquake fissure crack + volcanic geyser rumble!
      this.tone('sawtooth', 105, 32, 0.5, 0.32, 0, 0.6, 420);
      this.noise(0.42, 0.32, 340, 'lowpass', 0, 0.9, 0.6);
      this.noise(0.18, 0.22, 1950, 'bandpass', 0.03, 1.8, 0.5);
    } else {
      // Antimagic Cone: majestic sweeping golden dispel chord!
      this.tone('sine', 220, 660, 0.26, 0.24, 0, 0.65);
      this.tone('triangle', 330, 880, 0.32, 0.18, 0.04, 0.7);
      this.tone('sine', 660, 1320, 0.28, 0.13, 0.08, 0.75);
      this.noise(0.24, 0.14, 1850, 'bandpass', 0, 1.5, 0.55);
    }
  }

  // =========================================================================
  // PICKUPS, SHRINES, SCROLLS, DOORS & BOMBS
  // =========================================================================
  playPickup(major = false): void {
    if (major) {
      // Lush baroque harp/bell relic & eye fanfare!
      const notes = [392, 493.88, 587.33, 783.99, 987.77];
      notes.forEach((f, idx) => {
        this.tone('triangle', f, f * 1.005, idx === 4 ? 0.36 : 0.13, 0.2, idx * 0.065, 0.75);
        this.tone('sine', f * 2, f * 2, 0.1, 0.07, idx * 0.065, 0.8);
      });
    } else {
      this.tone('sine', this.jitter(680), 1040, 0.095, 0.18, 0, 0.45);
      this.tone('triangle', this.jitter(1020), 1360, 0.08, 0.09, 0.02, 0.5);
    }
  }

  playScrollCast(): void {
    // Crisp parchment snap + ascending mystical chime!
    this.noise(0.14, 0.16, 2600, 'bandpass', 0, 1.6, 0.5);
    this.tone('sine', 523.25, 783.99, 0.18, 0.18, 0.03, 0.75);
    this.tone('triangle', 659.25, 1046.5, 0.22, 0.16, 0.08, 0.8);
    this.tone('sine', 1318.5, 1567.9, 0.24, 0.12, 0.14, 0.85);
  }

  playAltarUse(kind: 'reroll' | 'fusion' | 'blood_bowl'): void {
    if (kind === 'blood_bowl') {
      // Dark sizzling blood offering + eerie chord
      this.noise(0.22, 0.18, 1450, 'bandpass', 0, 1.2, 0.55);
      this.tone('sawtooth', 165, 110, 0.28, 0.2, 0, 0.6, 650);
      this.tone('sine', 311, 246, 0.26, 0.14, 0.06, 0.65);
    } else if (kind === 'fusion') {
      // Gleaming anvil fusion chord!
      this.tone('triangle', 440, 880, 0.22, 0.2, 0, 0.75);
      this.tone('sine', 659.25, 1318.5, 0.26, 0.18, 0.05, 0.8);
      this.tone('triangle', 1760, 1760, 0.28, 0.12, 0.09, 0.85);
    } else {
      // Arcane Crucible swirl chime
      this.tone('sine', 392, 587.33, 0.16, 0.18, 0, 0.7);
      this.tone('triangle', 587.33, 783.99, 0.2, 0.16, 0.07, 0.75);
    }
  }

  playDoorOpen(): void {
    // Heavy stone portcullis grinding open with metallic clank!
    this.tone('triangle', 128, 68, 0.26, 0.24, 0, 0.55);
    this.noise(0.24, 0.18, 340, 'lowpass', 0, 0.9, 0.5);
    this.tone('square', 420, 290, 0.06, 0.08, 0.16, 0.45, 1200);
  }

  playBombExplode(): void {
    // Deep subterranean chest-thumping detonation + debris crackle!
    this.tone('sine', 125, 28, 0.42, 0.34, 0, 0.5);
    this.tone('sawtooth', 98, 32, 0.34, 0.24, 0, 0.6, 380);
    this.noise(0.42, 0.36, 260, 'lowpass', 0, 0.8, 0.65);
    this.noise(0.22, 0.18, 1650, 'bandpass', 0.02, 1.1, 0.5);
  }

  playSynergyProc(): void {
    if (!this.throttle('syn', 95)) return;
    this.tone('sine', 740, 1320, 0.14, 0.2, 0, 0.65);
    this.tone('triangle', 555, 1110, 0.16, 0.15, 0.035, 0.7);
  }

  playDash(isBlink = false): void {
    if (!this.throttle('dash', 70)) return;
    if (isBlink) {
      // Spectral Phase Blink-Dash: crisp ethereal warp shimmer + high crystalline snap
      this.tone('sine', this.jitter(980), 340, 0.14, 0.18, 0, 0.65);
      this.tone('triangle', this.jitter(420), 1360, 0.13, 0.13, 0.04, 0.7);
      this.noise(0.11, 0.14, 2800, 'highpass', 0, 1.4, 0.55);
    } else {
      // Crisp tactical glide whoosh: pressurized air burst + soft low-hover pitch drop
      this.noise(0.13, 0.2, this.jitter(1150), 'bandpass', 0, 1.1, 0.35);
      this.tone('triangle', this.jitter(390), 155, 0.11, 0.15, 0, 0.3);
      this.noise(0.07, 0.09, 2600, 'highpass', 0.02, 1.2, 0.25);
    }
  }

  playUrnBreak(): void {
    if (!this.throttle('urn', 40)) return;
    this.noise(0.09, 0.2, this.jitter(1950), 'bandpass', 0, 1.6, 0.45);
    this.tone('square', this.jitter(440), 175, 0.06, 0.11, 0, 0.35, 1500);
  }

  playTurretFire(): void {
    if (!this.throttle('turret', 120)) return;
    this.tone('sawtooth', this.jitter(360), 140, 0.11, 0.14, 0, 0.45, 1200);
    this.tone('sine', this.jitter(720), 320, 0.08, 0.08, 0.01, 0.5);
  }

  // =========================================================================
  // BOSS & 4-HERO PARTY DRAMATIC AUDIO CUES
  // =========================================================================
  playBossIntro(): void {
    // Iconic deep brass cathedral war-horn blast!
    this.tone('sawtooth', 98, 92.5, 0.68, 0.26, 0, 0.8, 640);
    this.tone('sawtooth', 146.83, 138.6, 0.62, 0.19, 0.08, 0.8, 860);
    this.tone('triangle', 196, 185, 0.56, 0.14, 0.14, 0.8);
    this.noise(0.46, 0.22, 260, 'lowpass', 0, 0.8, 0.65);
  }

  playPhaseTransition(): void {
    this.tone('sawtooth', 110, 165, 0.5, 0.26, 0, 0.8, 980);
    this.tone('triangle', 220, 330, 0.45, 0.2, 0.06, 0.85);
    this.noise(0.38, 0.24, 520, 'bandpass', 0.02, 1.0, 0.7);
  }

  playBossTelegraph(kind: 'charge' | 'slam' | 'laser' | 'blink' | 'mimic'): void {
    if (!this.throttle(`bt_${kind}`, 120)) return;
    if (kind === 'charge') {
      this.tone('sawtooth', 190, 420, 0.24, 0.16, 0, 0.45, 1200);
    } else if (kind === 'slam') {
      this.tone('sine', 160, 520, 0.32, 0.2, 0, 0.5);
      this.noise(0.22, 0.12, 650, 'bandpass', 0, 1.2, 0.45);
    } else if (kind === 'laser') {
      this.tone('sine', 420, 1480, 0.38, 0.18, 0, 0.65);
      this.tone('triangle', 840, 1960, 0.32, 0.11, 0.05, 0.7);
    } else if (kind === 'blink') {
      this.tone('sine', 960, 360, 0.18, 0.16, 0, 0.65);
      this.tone('sine', 360, 1240, 0.16, 0.14, 0.12, 0.7);
    } else {
      this.tone('triangle', 320, 880, 0.26, 0.17, 0, 0.7);
      this.tone('sine', 640, 440, 0.22, 0.13, 0.08, 0.7);
    }
  }

  playHeroCue(kind: 'heal' | 'meteor' | 'smoke' | 'snipe' | 'rage' | 'silence'): void {
    if (!this.throttle(`hc_${kind}`, 90)) return;
    if (kind === 'heal') {
      // Shimmering Cleric angelic golden bell chord!
      this.tone('sine', 880, 880, 0.26, 0.14, 0, 0.85);
      this.tone('sine', 1108.7, 1108.7, 0.26, 0.11, 0.05, 0.85);
      this.tone('triangle', 1318.5, 1318.5, 0.3, 0.1, 0.1, 0.9);
    } else if (kind === 'meteor') {
      // Wizard fiery ignition swell!
      this.noise(0.28, 0.17, 780, 'bandpass', 0, 1.1, 0.6);
      this.tone('sawtooth', 220, 440, 0.26, 0.14, 0, 0.6, 1100);
    } else if (kind === 'smoke') {
      // Crisp Rogue smoke-bomb poof!
      this.noise(0.18, 0.22, 1100, 'lowpass', 0, 0.9, 0.45);
      this.tone('sine', 240, 95, 0.12, 0.12, 0, 0.35);
    } else if (kind === 'snipe') {
      // Taut Ranger bowstring snap + whistling arrow!
      this.tone('triangle', 520, 180, 0.08, 0.18, 0, 0.4);
      this.noise(0.11, 0.15, 3400, 'bandpass', 0.01, 2.2, 0.5);
    } else if (kind === 'rage') {
      // Fierce Barbarian war-cry growl!
      this.tone('sawtooth', 165, 92, 0.36, 0.24, 0, 0.6, 680);
      this.tone('square', 247, 138, 0.28, 0.13, 0.04, 0.5, 820);
    } else if (kind === 'silence') {
      // Crisp Antimagic dispel ring!
      this.tone('sine', 1320, 440, 0.22, 0.18, 0, 0.75);
      this.tone('triangle', 880, 293, 0.2, 0.13, 0.03, 0.75);
    }
  }

  // =========================================================================
  // UI CLICKS & VICTORY / DEFEAT STINGERS
  // =========================================================================
  playUiClick(): void {
    this.tone('triangle', 580, 420, 0.045, 0.13, 0, 0.25);
  }

  playWheelSwap(): void {
    this.tone('triangle', 460, 690, 0.085, 0.16, 0, 0.45);
    this.tone('sine', 920, 1160, 0.075, 0.11, 0.03, 0.55);
  }

  playVictoryFanfare(): void {
    // Dark-baroque organ & brass ascension cadence (Dm -> Bb -> C -> D major Picardy Third!)
    const prog = [
      { notes: [293.66, 349.23, 440], t: 0, d: 0.26 },
      { notes: [233.08, 349.23, 466.16], t: 0.26, d: 0.26 },
      { notes: [261.63, 392, 523.25], t: 0.52, d: 0.26 },
      { notes: [293.66, 440, 587.33, 739.99], t: 0.78, d: 0.95 },
    ];
    for (const chord of prog) {
      for (const f of chord.notes) {
        this.tone('triangle', f, f, chord.d, 0.16, chord.t, 0.85);
        this.tone('sawtooth', f * 0.5, f * 0.5, chord.d, 0.08, chord.t, 0.8, 900);
      }
    }
  }

  playDefeatToll(): void {
    // Mournful slow descending cathedral funeral bell toll
    const notes = [293.66, 261.63, 233.08, 146.83];
    notes.forEach((f, idx) => {
      this.tone('sine', f, f * 0.99, idx === 3 ? 1.15 : 0.32, 0.2, idx * 0.28, 0.9);
      this.tone('sine', f * 2.756, f * 2.74, 0.22, 0.055, idx * 0.28, 0.9);
    });
  }
}
