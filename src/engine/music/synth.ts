import { ResolvedAudioQuality } from '../../game/settings';
import { DrumHitCode, SynthVoiceId } from './types';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const PAN_LANES = [-0.65, -0.32, 0, 0.32, 0.65] as const;
const PLUCK_ANCHOR_MIDIS = [48, 60, 72] as const;

/**
 * Studio-Grade Procedural Dark-Fantasy Web Audio Synthesizer
 * - Cached Karplus-Strong plucked acoustic strings (Nylon Guitar, Medieval Lute, Harpsichord)
 * - Expressive vibrato Bowed Violin & Cello with wooden body resonances
 * - Drawbar Cathedral Pipe Organ & Haunted Reedy Pump-Organ / Accordion (Brutal Orchestra vibe)
 * - Crystalline Celesta / Music Box, Dual-Formant Choir, Strange Blooming Synth & Pitched Timpani
 * - Stereo panning, subtle warm tape saturation, stereo ping-pong echo & cathedral hall reverb!
 */
export class DarkFantasySynth {
  private ctx: AudioContext;
  private dryBus: AudioNode;
  private wetBus: AudioNode;
  private delaySend: GainNode;
  private noiseBuffer: AudioBuffer;
  private pluckCache = new Map<string, AudioBuffer>();
  private ampDriveCurve: Float32Array<ArrayBuffer>;
  private quality: ResolvedAudioQuality = 'balanced';
  // Pre-wired stereo pan lanes eliminate 3-4 AudioNode allocations on EVERY single note!
  private dryLanes: GainNode[] = [];
  private wetLanes: GainNode[] = [];
  private echoLanes: GainNode[] = [];
  private activeVoiceEnds: number[] = [];

  constructor(
    ctx: AudioContext,
    dryBus: AudioNode,
    wetBus: AudioNode,
    noiseBuffer: AudioBuffer,
    quality: ResolvedAudioQuality = 'balanced',
  ) {
    this.ctx = ctx;
    this.dryBus = dryBus;
    this.wetBus = wetBus;
    this.noiseBuffer = noiseBuffer;
    this.quality = quality;

    // Pre-baked warm tube-amp overdrive curve for neoclassical boss shred guitar!
    const n = 512;
    this.ampDriveCurve = new Float32Array(new ArrayBuffer(n * 4));
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      this.ampDriveCurve[i] = Math.tanh(x * 4.2) / Math.tanh(4.2);
    }

    // Warm dark-fantasy stereo ping-pong tape delay (fed selectively by celesta, guitar harmonics, blooms)
    this.delaySend = ctx.createGain();
    this.delaySend.gain.value = quality === 'low' ? 0 : 0.24;

    const delayL = ctx.createDelay(1.2);
    const delayR = ctx.createDelay(1.2);
    delayL.delayTime.value = 0.34;
    delayR.delayTime.value = 0.49;

    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.value = 0.28;
    fbR.gain.value = 0.26;

    const dampL = ctx.createBiquadFilter();
    dampL.type = 'lowpass';
    dampL.frequency.value = 2100;
    const dampR = ctx.createBiquadFilter();
    dampR.type = 'lowpass';
    dampR.frequency.value = 1850;

    const panL = this.createPanner(-0.55);
    const panR = this.createPanner(0.55);

    this.delaySend.connect(delayL);
    delayL.connect(dampL);
    dampL.connect(panL);
    panL.connect(dryBus);
    panL.connect(wetBus);

    dampL.connect(fbL);
    fbL.connect(delayR);
    delayR.connect(dampR);
    dampR.connect(panR);
    panR.connect(dryBus);
    panR.connect(wetBus);

    dampR.connect(fbR);
    fbR.connect(delayL);

    // Pre-build 5 shared stereo pan lanes (zero per-note StereoPannerNode or send-GainNode churn!)
    for (const panPos of PAN_LANES) {
      const pDry = this.createPanner(panPos);
      const inDry = ctx.createGain();
      inDry.gain.value = 0.88;
      inDry.connect(pDry);
      pDry.connect(this.dryBus);
      const dryWetBleed = ctx.createGain();
      dryWetBleed.gain.value = 0.36;
      pDry.connect(dryWetBleed);
      dryWetBleed.connect(this.wetBus);
      this.dryLanes.push(inDry);

      const pWet = this.createPanner(panPos);
      const inWet = ctx.createGain();
      inWet.gain.value = 0.78;
      inWet.connect(pWet);
      pWet.connect(this.dryBus);
      const wetSend = ctx.createGain();
      wetSend.gain.value = 0.68;
      pWet.connect(wetSend);
      wetSend.connect(this.wetBus);
      this.wetLanes.push(inWet);

      const pEcho = this.createPanner(panPos);
      const inEcho = ctx.createGain();
      inEcho.gain.value = 0.82;
      inEcho.connect(pEcho);
      pEcho.connect(this.dryBus);
      const echoWet = ctx.createGain();
      echoWet.gain.value = 0.62;
      pEcho.connect(echoWet);
      echoWet.connect(this.wetBus);
      const echoDel = ctx.createGain();
      echoDel.gain.value = 0.28;
      pEcho.connect(echoDel);
      echoDel.connect(this.delaySend);
      this.echoLanes.push(inEcho);
    }

    // Pre-warm the 3 octave anchors for each plucked string voice once (zero mid-song stutter!)
    this.prewarmPluckBuffers();
  }

  setQuality(quality: ResolvedAudioQuality): void {
    this.quality = quality;
    if (this.delaySend) {
      this.delaySend.gain.setTargetAtTime(quality === 'low' ? 0 : 0.24, this.ctx.currentTime, 0.04);
    }
  }

  getQuality(): ResolvedAudioQuality {
    return this.quality;
  }

  getPluckCacheSize(): number {
    return this.pluckCache.size;
  }

  private prewarmPluckBuffers(): void {
    const kinds: ('nylonGuitar' | 'lute' | 'harpsichord')[] = ['nylonGuitar', 'lute', 'harpsichord'];
    for (const k of kinds) {
      for (const anchor of PLUCK_ANCHOR_MIDIS) {
        this.getKarplusPluckAnchorBuffer(k, anchor);
      }
    }
  }

  private pruneVoiceBudget(now: number): number {
    let write = 0;
    for (let i = 0; i < this.activeVoiceEnds.length; i++) {
      if (this.activeVoiceEnds[i] > now) {
        this.activeVoiceEnds[write++] = this.activeVoiceEnds[i];
      }
    }
    this.activeVoiceEnds.length = write;
    return write;
  }

  private allowNoteVoice(time: number, dur: number, vel: number): boolean {
    const cap = this.quality === 'high' ? 32 : this.quality === 'balanced' ? 22 : 13;
    const active = this.pruneVoiceBudget(this.ctx.currentTime);
    if (active >= cap && vel < 0.48) return false;
    if (active >= cap + 6) return false;
    this.activeVoiceEnds.push(time + Math.min(2.5, Math.max(0.12, dur)));
    return true;
  }

  setDelayTempo(bpm: number): void {
    const beat = 60 / Math.max(50, Math.min(180, bpm));
    void beat;
  }

  private createPanner(pan: number): StereoPannerNode {
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    return p;
  }

  private panToLaneIndex(pan: number): number {
    if (pan <= -0.48) return 0;
    if (pan <= -0.15) return 1;
    if (pan < 0.15) return 2;
    if (pan < 0.48) return 3;
    return 4;
  }

  /**
   * Zero-allocation stereo bus router: connects voice output directly into a pre-wired
   * stereo pan lane (dry, lush wet, or stereo echo) instead of spawning 3-4 AudioNodes per note.
   */
  private route(node: AudioNode, pan: number, _dryGain: number, wetGain: number, delayGain = 0): void {
    const idx = this.panToLaneIndex(pan);
    if (delayGain >= 0.1 && this.quality !== 'low') {
      node.connect(this.echoLanes[idx]);
    } else if (wetGain >= 0.45 && this.quality !== 'low') {
      node.connect(this.wetLanes[idx]);
    } else {
      node.connect(this.dryLanes[idx]);
    }
  }

  /**
   * Pre-baked 3-Octave Karplus-Strong physical-modeling plucked string buffer!
   * Resampled cleanly via playbackRate (zero mid-song 84k-sample synthesis hitches, 90% less RAM!).
   */
  private getKarplusPluckAnchorBuffer(
    kind: 'nylonGuitar' | 'lute' | 'harpsichord',
    anchorMidi: number,
  ): AudioBuffer {
    const key = `${kind}:${anchorMidi}`;
    const existing = this.pluckCache.get(key);
    if (existing) return existing;

    const rate = this.ctx.sampleRate;
    const freq = midiToFreq(anchorMidi);
    const durSec = kind === 'harpsichord' ? 0.95 : kind === 'lute' ? 1.2 : 1.45;
    const len = Math.floor(rate * durSec);
    const buf = this.ctx.createBuffer(1, len, rate);
    const out = buf.getChannelData(0);

    const period = Math.max(8, Math.round(rate / freq));
    const ring = new Float32Array(period);

    let lp = 0;
    const initAlpha = kind === 'harpsichord' ? 0.82 : kind === 'lute' ? 0.56 : 0.36;
    for (let i = 0; i < period; i++) {
      const white = Math.random() * 2 - 1;
      lp = lp + initAlpha * (white - lp);
      const posEnv = Math.sin((i / period) * Math.PI);
      ring[i] = (lp * 0.78 + white * (kind === 'harpsichord' ? 0.22 : 0.05)) * (0.5 + 0.5 * posEnv);
    }

    const baseDecay = kind === 'harpsichord' ? 0.9935 : kind === 'lute' ? 0.9952 : 0.9966;
    const brightness = kind === 'harpsichord' ? 0.72 : kind === 'lute' ? 0.54 : 0.42;
    let idx = 0;
    let prev = ring[period - 1];
    for (let i = 0; i < len; i++) {
      const cur = ring[idx];
      out[i] = cur;
      const filtered = cur * brightness + prev * (1 - brightness);
      ring[idx] = filtered * baseDecay;
      prev = cur;
      idx++;
      if (idx >= period) idx = 0;
    }

    const fadeSamples = Math.min(2000, Math.floor(len * 0.1));
    for (let i = 0; i < fadeSamples; i++) {
      out[len - 1 - i] *= i / fadeSamples;
    }

    this.pluckCache.set(key, buf);
    return buf;
  }

  private getKarplusPluckSample(
    kind: 'nylonGuitar' | 'lute' | 'harpsichord',
    midi: number,
  ): { buffer: AudioBuffer; playbackRate: number } {
    let bestAnchor: number = PLUCK_ANCHOR_MIDIS[1];
    let bestDist = Infinity;
    for (const anchor of PLUCK_ANCHOR_MIDIS) {
      const d = Math.abs(midi - anchor);
      if (d < bestDist) {
        bestDist = d;
        bestAnchor = anchor;
      }
    }
    const buffer = this.getKarplusPluckAnchorBuffer(kind, bestAnchor);
    const playbackRate = Math.pow(2, (midi - bestAnchor) / 12);
    return { buffer, playbackRate };
  }

  playNote(
    voice: SynthVoiceId,
    midi: number,
    time: number,
    dur: number,
    vel = 0.75,
    pan = 0,
  ): void {
    const v = Math.max(0.02, Math.min(1.2, vel));
    if (!this.allowNoteVoice(time, dur, v)) return;
    switch (voice) {
      case 'nylonGuitar':
      case 'lute':
      case 'harpsichord':
        this.playPluckedString(voice, midi, time, dur, v, pan);
        break;
      case 'celesta':
        this.playCelesta(midi, time, dur, v, pan);
        break;
      case 'boneMarimba':
        this.playBoneMarimba(midi, time, dur, v, pan);
        break;
      case 'pizzicato':
        this.playPizzicato(midi, time, dur, v, pan);
        break;
      case 'glassHarp':
        this.playGlassHarp(midi, time, dur, v, pan);
        break;
      case 'bassClarinet':
        this.playBassClarinet(midi, time, dur, v, pan);
        break;
      case 'waterDrop':
        this.playWaterDrop(midi, time, dur, v, pan);
        break;
      case 'clavinet':
        this.playClavinet(midi, time, dur, v, pan);
        break;
      case 'tuba':
        this.playTuba(midi, time, dur, v, pan);
        break;
      case 'teslaCoil':
        this.playTeslaCoil(midi, time, dur, v, pan);
        break;
      case 'forgeDrone':
        this.playForgeDrone(midi, time, dur, v, pan);
        break;
      case 'hurdyGurdy':
        this.playHurdyGurdy(midi, time, dur, v, pan);
        break;
      case 'warTrombone':
        this.playWarTrombone(midi, time, dur, v, pan);
        break;
      case 'concertHarp':
        this.playConcertHarp(midi, time, dur, v, pan);
        break;
      case 'iceChime':
        this.playIceChime(midi, time, dur, v, pan);
        break;
      case 'arcticWind':
        this.playArcticWind([midi], time, dur, v, pan);
        break;
      case 'kalimba':
        this.playKalimba(midi, time, dur, v, pan);
        break;
      case 'sporeBass':
        this.playSporeBass(midi, time, dur, v, pan);
        break;
      case 'theremin':
        this.playTheremin(midi, time, dur, v, pan);
        break;
      case 'cosmicPad':
        this.playCosmicPad([midi], time, dur, v * 0.65, pan);
        break;
      case 'pulsarArp':
        this.playPulsarArp(midi, time, dur, v, pan);
        break;
      case 'voidSub':
        this.playVoidSub(midi, time, dur, v, pan);
        break;
      case 'grandPiano':
        this.playGrandPiano(midi, time, dur, v, pan);
        break;
      case 'stringEnsemble':
        this.playStringEnsemble([midi], time, dur, v * 0.72, pan);
        break;
      case 'imperialTrumpet':
        this.playImperialTrumpet(midi, time, dur, v, pan);
        break;
      case 'shredGuitar':
        this.playShredGuitar(midi, time, dur, v, pan);
        break;
      case 'operaChoir':
        this.playOperaChoir([midi], time, dur, v * 0.72, pan);
        break;
      case 'tinWhistle':
        this.playTinWhistle(midi, time, dur, v, pan);
        break;
      case 'mandolin':
        this.playMandolin(midi, time, dur, v, pan);
        break;
      case 'frenchHorn':
        this.playFrenchHorn(midi, time, dur, v, pan);
        break;
      case 'violin':
      case 'cello':
        this.playBowedString(voice, midi, time, dur, v, pan);
        break;
      case 'accordion':
        this.playAccordion(midi, time, dur, v, pan);
        break;
      case 'pipeOrgan':
        this.playPipeOrganChord([midi], time, dur, v * 0.55, pan);
        break;
      case 'choir':
        this.playChoirChord([midi], time, dur, v * 0.55, pan);
        break;
      case 'contrabass':
        this.playContrabass(midi, time, dur, v, pan);
        break;
      case 'bloomSynth':
        this.playBloomSynth([midi], time, dur, v, pan);
        break;
      case 'horn':
        this.playBrassHorn(midi, time, dur, v, pan);
        break;
      case 'bellToll':
        this.playCathedralBellToll(midi, time, dur, v, pan);
        break;
    }
  }

  playChord(
    voice:
      | 'pipeOrgan'
      | 'choir'
      | 'accordion'
      | 'bloomSynth'
      | 'cello'
      | 'glassHarp'
      | 'arcticWind'
      | 'cosmicPad'
      | 'stringEnsemble'
      | 'operaChoir',
    notes: number[],
    time: number,
    dur: number,
    vel = 0.65,
    pan = 0,
  ): void {
    if (notes.length === 0) return;
    if (voice === 'pipeOrgan') {
      this.playPipeOrganChord(notes, time, dur, vel, pan);
    } else if (voice === 'choir') {
      this.playChoirChord(notes, time, dur, vel, pan);
    } else if (voice === 'operaChoir') {
      this.playOperaChoir(notes, time, dur, vel, pan);
    } else if (voice === 'bloomSynth') {
      this.playBloomSynth(notes, time, dur, vel, pan);
    } else if (voice === 'arcticWind') {
      this.playArcticWind(notes, time, dur, vel, pan);
    } else if (voice === 'cosmicPad') {
      this.playCosmicPad(notes, time, dur, vel, pan);
    } else if (voice === 'stringEnsemble') {
      this.playStringEnsemble(notes, time, dur, vel, pan);
    } else if (voice === 'glassHarp') {
      const perVel = (vel * 0.82) / Math.sqrt(notes.length);
      for (let i = 0; i < notes.length; i++) {
        this.playGlassHarp(notes[i], time + i * 0.025, dur, perVel, pan + (i - 1.5) * 0.16);
      }
    } else if (voice === 'accordion') {
      const perVel = (vel * 0.85) / Math.sqrt(notes.length);
      for (let i = 0; i < notes.length; i++) {
        this.playAccordion(notes[i], time + i * 0.006, dur, perVel, pan + (i - 1.5) * 0.08);
      }
    } else {
      const perVel = (vel * 0.8) / Math.sqrt(notes.length);
      for (let i = 0; i < notes.length; i++) {
        this.playBowedString('cello', notes[i], time + i * 0.01, dur, perVel, pan + (i - 1.5) * 0.12);
      }
    }
  }

  private playPluckedString(
    kind: 'nylonGuitar' | 'lute' | 'harpsichord',
    midi: number,
    time: number,
    dur: number,
    vel: number,
    pan: number,
  ): void {
    const { buffer: buf, playbackRate } = this.getKarplusPluckSample(kind, midi);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(playbackRate, time);
    // Tiny organic micro-detune (±3 cents) so repeated ostinatos breathe like human hands!
    src.detune.value = (Math.random() - 0.5) * 6;

    const tone = this.ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.setValueAtTime(
      kind === 'harpsichord' ? 4600 : kind === 'lute' ? 3200 : 2400 + vel * 900,
      time,
    );
    tone.frequency.exponentialRampToValueAtTime(
      kind === 'harpsichord' ? 1400 : 720,
      time + Math.min(dur * 1.4, 0.9),
    );

    const env = this.ctx.createGain();
    const peak = vel * (kind === 'harpsichord' ? 0.24 : kind === 'lute' ? 0.34 : 0.42);
    const scaledBufDur = buf.duration / Math.max(0.25, playbackRate);
    const holdDur = Math.max(0.16, Math.min(scaledBufDur - 0.04, dur * 1.65));
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.004);
    env.gain.setValueAtTime(peak * 0.82, time + Math.min(holdDur * 0.55, 0.14));
    env.gain.exponentialRampToValueAtTime(0.0001, time + holdDur);

    if (this.quality !== 'low') {
      const body = this.ctx.createBiquadFilter();
      body.type = 'peaking';
      body.frequency.value = kind === 'harpsichord' ? 1900 : kind === 'lute' ? 680 : 250;
      body.Q.value = 1.4;
      body.gain.value = kind === 'harpsichord' ? 3.5 : 4.5;
      src.connect(body);
      body.connect(tone);
    } else {
      src.connect(tone);
    }
    tone.connect(env);

    this.route(
      env,
      pan,
      0.86,
      kind === 'harpsichord' ? 0.38 : 0.44,
      kind === 'nylonGuitar' ? 0.14 : 0.08,
    );

    src.start(time);
    src.stop(time + holdDur + 0.03);
  }

  private playCelesta(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const hold = Math.max(0.45, Math.min(2.6, dur * 2.2));
    const mix = this.ctx.createGain();
    mix.gain.value = 1;

    // Pure tine fundamental + shimmering octave + bell partial (2.756x)
    const partials: [number, number, number][] = [
      [1, vel * 0.19, hold],
      [2, vel * 0.065, hold * 0.65],
      [2.756, vel * 0.032, hold * 0.32],
    ];
    for (const [ratio, amp, pDur] of partials) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, time);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(amp, time + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, time + pDur);
      osc.connect(g);
      g.connect(mix);
      osc.start(time);
      osc.stop(time + pDur + 0.02);
    }

    // Subtle wooden music-box hammer click transient
    const click = this.ctx.createBufferSource();
    click.buffer = this.noiseBuffer;
    const cf = this.ctx.createBiquadFilter();
    cf.type = 'bandpass';
    cf.frequency.value = Math.min(6200, freq * 3.5);
    cf.Q.value = 3.0;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(vel * 0.035, time);
    cg.gain.exponentialRampToValueAtTime(0.0001, time + 0.018);
    click.connect(cf);
    cf.connect(cg);
    cg.connect(mix);
    click.start(time, Math.random() * 0.4, 0.025);

    this.route(mix, pan, 0.62, 0.78, 0.42);
  }

  /**
   * Dark Hollow Bone-Marimba / Wooden Ossuary Xylophone (Brutal Orchestra chamber grit!)
   * Warm fundamental + woody 3.98x marimba overtone bar + muted felt-mallet knock.
   */
  private playBoneMarimba(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const hold = Math.max(0.18, Math.min(0.65, dur * 1.45));
    const mix = this.ctx.createGain();
    mix.gain.value = 1;

    const partials: [number, OscillatorType, number, number][] = [
      [1, 'sine', vel * 0.28, hold],
      [3.98, 'triangle', vel * 0.075, hold * 0.24],
    ];
    for (const [ratio, type, amp, pDur] of partials) {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * ratio, time);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(amp, time + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, time + pDur);
      osc.connect(g);
      g.connect(mix);
      osc.start(time);
      osc.stop(time + pDur + 0.02);
    }

    // Hollow wooden mallet knock
    const knock = this.ctx.createBufferSource();
    knock.buffer = this.noiseBuffer;
    const kf = this.ctx.createBiquadFilter();
    kf.type = 'bandpass';
    kf.frequency.value = Math.min(2800, Math.max(650, freq * 2.6));
    kf.Q.value = 3.6;
    const kg = this.ctx.createGain();
    kg.gain.setValueAtTime(vel * 0.075, time);
    kg.gain.exponentialRampToValueAtTime(0.0001, time + 0.022);
    knock.connect(kf);
    kf.connect(kg);
    kg.connect(mix);
    knock.start(time, Math.random() * 0.5, 0.03);

    this.route(mix, pan, 0.82, 0.56, 0.22);
  }

  /**
   * Dark Chamber Pizzicato Strings (taut plucked viola/cello body thump!)
   */
  private playPizzicato(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const hold = Math.max(0.16, Math.min(0.42, dur * 1.1));

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1750 + vel * 900, time);
    lp.frequency.exponentialRampToValueAtTime(340, time + hold);
    lp.Q.value = 1.2;

    const env = this.ctx.createGain();
    const peak = vel * 0.28;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, time + hold);

    for (const [type, det] of [['triangle', -4], ['sawtooth', 5]] as [OscillatorType, number][]) {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.setValueAtTime(det, time);
      const og = this.ctx.createGain();
      og.gain.value = type === 'triangle' ? 0.72 : 0.36;
      osc.connect(og);
      og.connect(lp);
      osc.start(time);
      osc.stop(time + hold + 0.03);
    }

    lp.connect(env);
    this.route(env, pan, 0.86, 0.48, 0.08);
  }

  /**
   * Singing Wet Glass Harp / Crystal Waterphone Bowls (luminous flooded-cistern shimmer!)
   */
  private playGlassHarp(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const attack = Math.min(0.24, dur * 0.34);
    const release = Math.min(0.75, Math.max(0.32, dur * 0.4));
    const total = dur + release;

    const mix = this.ctx.createGain();
    mix.gain.value = 1;

    // Twin detuned singing glass partials + gentle crystalline 2nd & 3rd harmonics
    const partials: [number, number, number][] = [
      [1.0, -3.5, vel * 0.14],
      [1.0, 3.8, vel * 0.13],
      [2.0, 2.0, vel * 0.042],
      [3.0, -4.0, vel * 0.016],
    ];
    for (const [mult, det, amp] of partials) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * mult, time);
      osc.detune.setValueAtTime(det, time);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(amp, time + attack);
      env.gain.setValueAtTime(amp * 0.88, time + Math.max(attack, dur - 0.06));
      env.gain.exponentialRampToValueAtTime(0.0001, time + total);

      osc.connect(env);
      env.connect(mix);
      osc.start(time);
      osc.stop(time + total + 0.03);
    }

    this.route(mix, pan, 0.44, 0.92, 0.46);
  }

  /**
   * Nocturnal Woody Bass Clarinet / Subterranean Reed (hollow odd-harmonic dark woodwind!)
   */
  private playBassClarinet(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const attack = Math.min(0.085, dur * 0.24);
    const release = Math.min(0.24, Math.max(0.1, dur * 0.22));
    const total = dur + release;

    // Warm hollow wooden clarinet bore resonance (odd harmonics filtered smoothly!)
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, time);
    lp.frequency.linearRampToValueAtTime(1420 + vel * 480, time + attack + dur * 0.28);
    lp.frequency.linearRampToValueAtTime(740, time + total);
    lp.Q.value = 1.15;

    const bore = this.ctx.createBiquadFilter();
    bore.type = 'peaking';
    bore.frequency.value = 520;
    bore.Q.value = 1.8;
    bore.gain.value = 4.2;

    const env = this.ctx.createGain();
    const peak = vel * 0.21;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + attack);
    env.gain.setValueAtTime(peak * 0.9, time + Math.max(attack, dur - 0.05));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    // Expressive late breath vibrato
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 4.6;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(0.0001, time);
    lfoGain.gain.linearRampToValueAtTime(9, time + Math.min(0.35, dur * 0.65));
    lfo.connect(lfoGain);

    // Clarinet acoustic physics: predominantly square (odd harmonics) + warm triangle body
    const sq = this.ctx.createOscillator();
    sq.type = 'square';
    sq.frequency.setValueAtTime(freq, time);
    lfoGain.connect(sq.detune);
    const sqG = this.ctx.createGain();
    sqG.gain.value = 0.56;
    sq.connect(sqG);
    sqG.connect(bore);

    const tri = this.ctx.createOscillator();
    tri.type = 'triangle';
    tri.frequency.setValueAtTime(freq, time);
    tri.detune.setValueAtTime(-3, time);
    lfoGain.connect(tri.detune);
    const triG = this.ctx.createGain();
    triG.gain.value = 0.62;
    tri.connect(triG);
    triG.connect(bore);

    // Soft breathy reed chiff at note onset
    const breath = this.ctx.createBufferSource();
    breath.buffer = this.noiseBuffer;
    const bf = this.ctx.createBiquadFilter();
    bf.type = 'bandpass';
    bf.frequency.value = 1800;
    bf.Q.value = 2.0;
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.0001, time);
    bg.gain.linearRampToValueAtTime(vel * 0.028, time + 0.015);
    bg.gain.exponentialRampToValueAtTime(0.0001, time + 0.075);
    breath.connect(bf);
    bf.connect(bg);
    bg.connect(env);
    breath.start(time, Math.random() * 0.5, 0.09);

    bore.connect(lp);
    lp.connect(env);
    this.route(env, pan, 0.74, 0.72, 0.16);

    sq.start(time);
    tri.start(time);
    lfo.start(time);
    sq.stop(time + total + 0.03);
    tri.stop(time + total + 0.03);
    lfo.stop(time + total + 0.03);
  }

  /**
   * Resonant Musical Cavern Water-Drop / Hydro-Kalimba (Minnaert upward bubble chirp!)
   */
  private playWaterDrop(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const hold = Math.max(0.24, Math.min(0.85, dur * 1.6));
    const mix = this.ctx.createGain();
    mix.gain.value = 1;

    // Characteristic upward bubble-cavity pitch chirp!
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.84, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.015, time + 0.022);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.065);

    const g1 = this.ctx.createGain();
    g1.gain.setValueAtTime(0.0001, time);
    g1.gain.linearRampToValueAtTime(vel * 0.24, time + 0.006);
    g1.gain.exponentialRampToValueAtTime(0.0001, time + hold);
    osc.connect(g1);
    g1.connect(mix);
    osc.start(time);
    osc.stop(time + hold + 0.03);

    // Tiny liquid octave shimmer
    const over = this.ctx.createOscillator();
    over.type = 'sine';
    over.frequency.setValueAtTime(freq * 2, time);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.0001, time);
    g2.gain.linearRampToValueAtTime(vel * 0.045, time + 0.008);
    g2.gain.exponentialRampToValueAtTime(0.0001, time + hold * 0.45);
    over.connect(g2);
    g2.connect(mix);
    over.start(time);
    over.stop(time + hold * 0.5 + 0.02);

    this.route(mix, pan, 0.52, 0.88, 0.56);
  }

  /**
   * Biting Brass-Strung Clavinet / Mechanical Clavichord (snappy Victorian/Brutal Orchestra grit!)
   */
  private playClavinet(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const hold = Math.max(0.1, Math.min(0.42, dur * 1.15));

    // Resonant metallic brass-string bark (sharp filter pluck + mid nasal peak!)
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(4200 + vel * 1800, time);
    lp.frequency.exponentialRampToValueAtTime(760, time + hold);
    lp.Q.value = 2.6;

    const nasal = this.ctx.createBiquadFilter();
    nasal.type = 'peaking';
    nasal.frequency.value = 1650;
    nasal.Q.value = 2.2;
    nasal.gain.value = 5.5;

    const env = this.ctx.createGain();
    const peak = vel * 0.25;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.003);
    env.gain.exponentialRampToValueAtTime(peak * 0.42, time + Math.min(0.055, hold * 0.45));
    env.gain.exponentialRampToValueAtTime(0.0001, time + hold);

    // Sawtooth + octave square tangent snap
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, time);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(freq * 2, time);
    const g2 = this.ctx.createGain();
    g2.gain.value = 0.26;

    osc1.connect(nasal);
    osc2.connect(g2);
    g2.connect(nasal);
    nasal.connect(lp);
    lp.connect(env);

    this.route(env, pan, 0.9, 0.36, 0.08);
    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + hold + 0.02);
    osc2.stop(time + hold + 0.02);
  }

  /**
   * Dark Victorian Oompah Tuba / Brass Sousaphone (bouncy fat low-brass puff!)
   */
  private playTuba(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const total = Math.max(0.14, dur + 0.07);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(160, time);
    lp.frequency.exponentialRampToValueAtTime(540 + vel * 240, time + Math.min(0.055, dur * 0.35));
    lp.frequency.exponentialRampToValueAtTime(190, time + total);
    lp.Q.value = 1.6;

    const env = this.ctx.createGain();
    const peak = vel * 0.36;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.024);
    env.gain.setValueAtTime(peak * 0.8, time + Math.max(0.04, dur * 0.65));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    const saw = this.ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.setValueAtTime(freq * 0.985, time);
    saw.frequency.exponentialRampToValueAtTime(freq, time + 0.025);

    const sub = this.ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(freq, time);
    const subG = this.ctx.createGain();
    subG.gain.value = 0.65;

    saw.connect(lp);
    sub.connect(subG);
    subG.connect(lp);
    lp.connect(env);

    this.route(env, pan, 0.92, 0.34, 0);
    saw.start(time);
    sub.start(time);
    saw.stop(time + total + 0.02);
    sub.stop(time + total + 0.02);
  }

  /**
   * Crackling Alchemical Tesla Coil / Arc-Conduit FM Lead (eccentric mad-scientist spark!)
   */
  private playTeslaCoil(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const total = dur + 0.09;

    // 2-op FM spark modulator (3x harmonic ratio -> crisp electric arc sizzle!)
    const mod = this.ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 3, time);
    const modGain = this.ctx.createGain();
    modGain.gain.setValueAtTime(freq * 1.4, time);
    modGain.gain.exponentialRampToValueAtTime(freq * 0.18, time + Math.min(0.18, dur));
    mod.connect(modGain);

    const car = this.ctx.createOscillator();
    car.type = 'sawtooth';
    car.frequency.setValueAtTime(freq, time);
    modGain.connect(car.frequency);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(Math.min(4800, freq * 2.4), time);
    bp.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 1.3), time + total);
    bp.Q.value = 1.8;

    const env = this.ctx.createGain();
    const peak = vel * 0.19;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.01);
    env.gain.setValueAtTime(peak * 0.78, time + Math.max(0.02, dur * 0.72));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    car.connect(bp);
    bp.connect(env);
    this.route(env, pan, 0.7, 0.62, 0.34);

    mod.start(time);
    car.start(time);
    mod.stop(time + total + 0.02);
    car.stop(time + total + 0.02);
  }

  /**
   * Overdriven Volcanic Magma Bass / Doom Forge-Drone (thick molten low-end grit!)
   */
  private playForgeDrone(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const total = dur + 0.1;

    // Warm dark furnace cabinet filter (thick low-mid growl without harsh fizz!)
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(640 + vel * 480, time);
    lp.frequency.exponentialRampToValueAtTime(220, time + Math.min(total, 0.55));
    lp.Q.value = 1.9;

    const env = this.ctx.createGain();
    const peak = vel * 0.34;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.012);
    env.gain.setValueAtTime(peak * 0.85, time + Math.max(0.03, dur * 0.72));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    // Twin detuned power-sawtooth + solid sub-sine anchor!
    for (const [type, mult, det, amp] of [
      ['sawtooth', 1, -8, 0.52],
      ['sawtooth', 1, 9, 0.48],
      ['sine', 0.5, 0, 0.58],
    ] as [OscillatorType, number, number, number][]) {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * mult, time);
      osc.detune.setValueAtTime(det, time);
      const og = this.ctx.createGain();
      og.gain.value = amp;
      osc.connect(og);
      og.connect(lp);
      osc.start(time);
      osc.stop(time + total + 0.02);
    }

    lp.connect(env);
    this.route(env, pan, 0.94, 0.28, 0);
  }

  /**
   * Grinding Medieval Hurdy-Gurdy / Iron Wheel-Fiddle (raspy wooden crank-string buzz!)
   */
  private playHurdyGurdy(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const attack = Math.min(0.05, dur * 0.2);
    const total = dur + 0.14;

    // Characteristic nasal hurdy-gurdy buzzing bridge formant (~920 Hz + 1850 Hz)
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(980, time);
    bp.Q.value = 1.3;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;

    const env = this.ctx.createGain();
    const peak = vel * 0.175;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + attack);
    env.gain.setValueAtTime(peak * 0.88, time + Math.max(attack, dur * 0.78));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    // Unison chanterelles with gritty beating + faint fifth sympathetic buzz!
    for (const [mult, det, amp] of [
      [1, -9, 0.52],
      [1, 10, 0.48],
      [1.498, 0, 0.14], // subtle medieval fifth wheel-buzz!
    ] as [number, number, number][]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * mult, time);
      osc.detune.setValueAtTime(det, time);
      const g = this.ctx.createGain();
      g.gain.value = amp;
      osc.connect(g);
      g.connect(bp);
      g.connect(lp);
      osc.start(time);
      osc.stop(time + total + 0.03);
    }

    const lpMix = this.ctx.createGain();
    lpMix.gain.value = 0.48;
    bp.connect(env);
    lp.connect(lpMix);
    lpMix.connect(env);

    this.route(env, pan, 0.78, 0.62, 0.12);
  }

  /**
   * Blaring Volcanic War-Trombone / Hellish Sackbut (heavy roaring low-mid brass!)
   */
  private playWarTrombone(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const total = dur + 0.16;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(220, time);
    lp.frequency.exponentialRampToValueAtTime(1650 + vel * 600, time + Math.min(0.11, dur * 0.35));
    lp.frequency.exponentialRampToValueAtTime(620, time + total);
    lp.Q.value = 1.5;

    const env = this.ctx.createGain();
    const peak = vel * 0.24;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.055);
    env.gain.setValueAtTime(peak * 0.88, time + Math.max(0.06, dur * 0.76));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    // Twin blaring brass saws with subtle menacing slide-in from below
    for (const [det, mult, amp] of [
      [-6, 1, 0.56],
      [7, 1, 0.52],
      [0, 0.5, 0.34],
    ] as [number, number, number][]) {
      const osc = this.ctx.createOscillator();
      osc.type = mult === 0.5 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq * mult * 0.988, time);
      osc.frequency.exponentialRampToValueAtTime(freq * mult, time + 0.045);
      osc.detune.setValueAtTime(det, time);
      const og = this.ctx.createGain();
      og.gain.value = amp;
      osc.connect(og);
      og.connect(lp);
      osc.start(time);
      osc.stop(time + total + 0.03);
    }

    lp.connect(env);
    this.route(env, pan, 0.8, 0.72, 0.14);
  }

  /**
   * Silvery Classical Concert Harp (luminous plucked strings gliding across glacial halls!)
   */
  private playConcertHarp(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const { buffer: buf, playbackRate } = this.getKarplusPluckSample('nylonGuitar', midi);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = playbackRate;
    src.detune.value = (Math.random() - 0.5) * 4;

    // Bright silvery concert-harp soundboard clarity (removes woody guitar mud, lifts airy sheen!)
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 180;

    const sheen = this.ctx.createBiquadFilter();
    sheen.type = 'peaking';
    sheen.frequency.value = 2600;
    sheen.Q.value = 1.1;
    sheen.gain.value = 4.2;

    const env = this.ctx.createGain();
    const hold = Math.max(0.45, Math.min(buf.duration - 0.04, dur * 2.4));
    const peak = vel * 0.34;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, time + hold);

    src.connect(hp);
    hp.connect(sheen);
    sheen.connect(env);

    // Delicate crystalline octave harmonic kiss on harp pluck
    const freq = midiToFreq(midi);
    const harm = this.ctx.createOscillator();
    harm.type = 'sine';
    harm.frequency.setValueAtTime(freq * 2, time);
    const hg = this.ctx.createGain();
    hg.gain.setValueAtTime(0.0001, time);
    hg.gain.linearRampToValueAtTime(vel * 0.055, time + 0.006);
    hg.gain.exponentialRampToValueAtTime(0.0001, time + Math.min(0.42, hold * 0.5));
    harm.connect(hg);
    hg.connect(env);

    this.route(env, pan, 0.72, 0.78, 0.28);
    src.start(time);
    src.stop(time + hold + 0.03);
    harm.start(time);
    harm.stop(time + Math.min(0.46, hold * 0.55) + 0.02);
  }

  /**
   * Razor-Crisp Glacial Ice-Chime / Prism Glockenspiel (frozen crystal shimmer!)
   */
  private playIceChime(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const hold = Math.max(0.55, Math.min(2.8, dur * 2.5));
    const mix = this.ctx.createGain();
    mix.gain.value = 1;

    const partials: [number, number, number][] = [
      [1.0, vel * 0.16, hold],
      [2.756, vel * 0.058, hold * 0.45],
      [5.404, vel * 0.024, hold * 0.2],
    ];
    for (const [ratio, amp, pDur] of partials) {
      if (freq * ratio > 14000) continue;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, time);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(amp, time + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, time + pDur);
      osc.connect(g);
      g.connect(mix);
      osc.start(time);
      osc.stop(time + pDur + 0.02);
    }

    this.route(mix, pan, 0.56, 0.9, 0.52);
  }

  /**
   * Pitch-Tuned Howling Sub-Zero Arctic Wind / Glacial Cathedral Breath
   */
  private playArcticWind(notes: number[], time: number, dur: number, vel: number, pan: number): void {
    const total = dur + 0.55;
    const mix = this.ctx.createGain();
    mix.gain.value = 1;

    // Resonant pitch-tuned glacial wind howling softly around chord tones!
    const anchorFreq = midiToFreq((notes[0] ?? 59) + 12);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(Math.max(360, anchorFreq * 0.9), time);
    bp.frequency.exponentialRampToValueAtTime(Math.min(3400, anchorFreq * 1.45), time + dur * 0.55);
    bp.frequency.exponentialRampToValueAtTime(Math.max(340, anchorFreq * 0.85), time + total);
    bp.Q.value = 4.8;

    const env = this.ctx.createGain();
    const peak = vel * 0.14;
    const attack = Math.min(0.65, dur * 0.4);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + attack);
    env.gain.setValueAtTime(peak * 0.82, time + Math.max(attack, dur * 0.72));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    src.connect(bp);
    bp.connect(env);
    env.connect(mix);

    // Whisper-soft frosty pure sine harmonic undertone so the wind feels musical
    for (let i = 0; i < Math.min(3, notes.length); i++) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(notes[i] + 12), time);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.0001, time);
      og.gain.linearRampToValueAtTime((vel * 0.036) / Math.max(1, notes.length), time + attack);
      og.gain.exponentialRampToValueAtTime(0.0001, time + total);
      osc.connect(og);
      og.connect(mix);
      osc.start(time);
      osc.stop(time + total + 0.03);
    }

    this.route(mix, pan, 0.28, 0.96, 0.36);
    src.start(time, Math.random() * 0.6, total + 0.04);
  }

  /**
   * Bioluminescent Wooden Kalimba / Thumb-Piano (warm hollow tine + tiny metallic sizzle!)
   */
  private playKalimba(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const hold = Math.max(0.28, Math.min(1.1, dur * 1.8));
    const mix = this.ctx.createGain();
    mix.gain.value = 1;

    // Warm hollow thumb-piano fundamental + characteristic 2.92x metal tine buzz
    const partials: [number, OscillatorType, number, number][] = [
      [1.0, 'sine', vel * 0.27, hold],
      [2.92, 'triangle', vel * 0.068, hold * 0.26],
      [5.4, 'sine', vel * 0.022, hold * 0.12],
    ];
    for (const [ratio, type, amp, pDur] of partials) {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * ratio, time);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(amp, time + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, time + pDur);
      osc.connect(g);
      g.connect(mix);
      osc.start(time);
      osc.stop(time + pDur + 0.02);
    }

    // Soft thumbnail pluck transient
    const click = this.ctx.createBufferSource();
    click.buffer = this.noiseBuffer;
    const cf = this.ctx.createBiquadFilter();
    cf.type = 'bandpass';
    cf.frequency.value = Math.min(3600, freq * 3.2);
    cf.Q.value = 2.8;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(vel * 0.055, time);
    cg.gain.exponentialRampToValueAtTime(0.0001, time + 0.016);
    click.connect(cf);
    cf.connect(cg);
    cg.connect(mix);
    click.start(time, Math.random() * 0.5, 0.022);

    this.route(mix, pan, 0.78, 0.62, 0.36);
  }

  /**
   * Elastic Squelchy Acid-Mycelium Sub-Bass (living resonant lowpass filter pulse!)
   */
  private playSporeBass(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const total = dur + 0.08;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(980 + vel * 580, time);
    lp.frequency.exponentialRampToValueAtTime(165, time + Math.min(0.24, total));
    lp.Q.value = 5.2;

    const env = this.ctx.createGain();
    const peak = vel * 0.34;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.01);
    env.gain.setValueAtTime(peak * 0.78, time + Math.max(0.03, dur * 0.65));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    const saw = this.ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.setValueAtTime(freq, time);

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, time);
    const subG = this.ctx.createGain();
    subG.gain.value = 0.68;

    saw.connect(lp);
    lp.connect(env);
    sub.connect(subG);
    subG.connect(env);

    this.route(env, pan, 0.94, 0.24, 0.08);
    saw.start(time);
    sub.start(time);
    saw.stop(time + total + 0.02);
    sub.stop(time + total + 0.02);
  }

  /**
   * Hallucinogenic Wavering Spore-Theremin (eerie swooping psychedelic bio-siren!)
   */
  private playTheremin(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const attack = Math.min(0.14, dur * 0.32);
    const release = Math.min(0.38, Math.max(0.16, dur * 0.3));
    const total = dur + release;

    const env = this.ctx.createGain();
    const peak = vel * 0.165;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + attack);
    env.gain.setValueAtTime(peak * 0.88, time + Math.max(attack, dur - 0.04));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    // Hypnotic 6.2 Hz ghostly theremin pitch-wobble!
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 6.2;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(0.0001, time);
    lfoGain.gain.linearRampToValueAtTime(18, time + Math.min(0.24, dur * 0.5));
    lfo.connect(lfoGain);

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq * 0.96, time);
    osc1.frequency.exponentialRampToValueAtTime(freq, time + Math.min(0.075, dur * 0.25));
    lfoGain.connect(osc1.detune);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 0.96, time);
    osc2.frequency.exponentialRampToValueAtTime(freq, time + Math.min(0.075, dur * 0.25));
    lfoGain.connect(osc2.detune);
    const g2 = this.ctx.createGain();
    g2.gain.value = 0.24;

    osc1.connect(env);
    osc2.connect(g2);
    g2.connect(env);

    this.route(env, pan, 0.56, 0.92, 0.48);
    osc1.start(time);
    osc2.start(time);
    lfo.start(time);
    osc1.stop(time + total + 0.03);
    osc2.stop(time + total + 0.03);
    lfo.stop(time + total + 0.03);
  }

  /**
   * Lush Analog CS-80 / Vangelis Cosmic Space Pad (sweeping velvet brass-strings!)
   */
  private playCosmicPad(notes: number[], time: number, dur: number, vel: number, pan: number): void {
    const attack = Math.min(0.6, dur * 0.35);
    const release = Math.min(0.95, Math.max(0.4, dur * 0.38));
    const total = dur + release;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, time);
    lp.frequency.exponentialRampToValueAtTime(2250, time + attack + dur * 0.3);
    lp.frequency.exponentialRampToValueAtTime(640, time + total);
    lp.Q.value = 1.6;

    const env = this.ctx.createGain();
    const perNote = (vel * 0.21) / Math.max(1, Math.sqrt(notes.length));
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(perNote, time + attack);
    env.gain.setValueAtTime(perNote * 0.9, time + Math.max(attack, dur - 0.12));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    for (let i = 0; i < notes.length; i++) {
      const freq = midiToFreq(notes[i]);
      for (const det of [-11, 11]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, time);
        osc.detune.setValueAtTime(det, time);
        osc.connect(lp);
        osc.start(time);
        osc.stop(time + total + 0.04);
      }
    }

    lp.connect(env);
    this.route(env, pan, 0.56, 0.94, 0.28);
  }

  /**
   * Sequenced Analog Starlight Pulsar Arp (crystalline 70s/80s space-synth pluck!)
   */
  private playPulsarArp(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const hold = Math.max(0.16, Math.min(0.55, dur * 1.35));

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3600 + vel * 1400, time);
    lp.frequency.exponentialRampToValueAtTime(520, time + hold);
    lp.Q.value = 3.2;

    const env = this.ctx.createGain();
    const peak = vel * 0.22;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, time + hold);

    const tri = this.ctx.createOscillator();
    tri.type = 'triangle';
    tri.frequency.setValueAtTime(freq, time);

    const sq = this.ctx.createOscillator();
    sq.type = 'square';
    sq.frequency.setValueAtTime(freq * 2, time);
    const sqG = this.ctx.createGain();
    sqG.gain.value = 0.22;

    tri.connect(lp);
    sq.connect(sqG);
    sqG.connect(lp);
    lp.connect(env);

    this.route(env, pan, 0.72, 0.74, 0.52);
    tri.start(time);
    sq.start(time);
    tri.stop(time + hold + 0.02);
    sq.stop(time + hold + 0.02);
  }

  /**
   * Deep Gravity-Well Void Sub-Bass (pure celestial weight!)
   */
  private playVoidSub(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const total = dur + 0.2;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;

    const env = this.ctx.createGain();
    const peak = vel * 0.36;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.035);
    env.gain.setValueAtTime(peak * 0.88, time + Math.max(0.06, dur * 0.78));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, time);

    const fifth = this.ctx.createOscillator();
    fifth.type = 'triangle';
    fifth.frequency.setValueAtTime(freq * 1.5, time);
    const fg = this.ctx.createGain();
    fg.gain.value = 0.16;

    sub.connect(env);
    fifth.connect(fg);
    fg.connect(lp);
    lp.connect(env);

    this.route(env, pan, 0.96, 0.22, 0);
    sub.start(time);
    fifth.start(time);
    sub.stop(time + total + 0.03);
    fifth.stop(time + total + 0.03);
  }

  /**
   * Haunted Cathedral Grand Piano (felt hammer attack + rich unison strings + stone-hall sustain!)
   */
  private playGrandPiano(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const hold = Math.max(0.28, Math.min(2.2, dur * 1.9));

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(5400, 1400 + vel * 3400), time);
    lp.frequency.exponentialRampToValueAtTime(Math.max(360, freq * 1.9), time + Math.min(0.65, hold));
    lp.Q.value = 0.9;

    const env = this.ctx.createGain();
    const peak = vel * 0.31;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.005);
    env.gain.exponentialRampToValueAtTime(peak * 0.45, time + Math.min(0.18, hold * 0.4));
    env.gain.exponentialRampToValueAtTime(0.0001, time + hold);

    // Unison detuned piano strings (triangle body + sawtooth brightness + subtle 2x harmonic)
    for (const [type, mult, det, amp] of [
      ['triangle', 1, -2.5, 0.62],
      ['sawtooth', 1, 2.8, 0.32],
      ['sine', 2, 0, 0.14],
    ] as [OscillatorType, number, number, number][]) {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * mult, time);
      osc.detune.setValueAtTime(det, time);
      const og = this.ctx.createGain();
      og.gain.value = amp;
      osc.connect(og);
      og.connect(lp);
      osc.start(time);
      osc.stop(time + hold + 0.03);
    }

    // Soft felt hammer knock transient
    const hammer = this.ctx.createBufferSource();
    hammer.buffer = this.noiseBuffer;
    const hf = this.ctx.createBiquadFilter();
    hf.type = 'bandpass';
    hf.frequency.value = Math.min(2600, Math.max(420, freq * 2.2));
    hf.Q.value = 1.6;
    const hg = this.ctx.createGain();
    hg.gain.setValueAtTime(vel * 0.06, time);
    hg.gain.exponentialRampToValueAtTime(0.0001, time + 0.018);
    hammer.connect(hf);
    hf.connect(hg);
    hg.connect(env);
    hammer.start(time, Math.random() * 0.5, 0.024);

    lp.connect(env);
    this.route(env, pan, 0.82, 0.68, 0.14);
  }

  /**
   * Lush Symphonic Dark String Section (spiccato urgency on short notes, grand orchestra on chords!)
   */
  private playStringEnsemble(notes: number[], time: number, dur: number, vel: number, pan: number): void {
    const shortSpiccato = dur < 0.35;
    const attack = shortSpiccato ? Math.min(0.025, dur * 0.25) : Math.min(0.24, dur * 0.32);
    const release = shortSpiccato ? 0.14 : Math.min(0.45, Math.max(0.2, dur * 0.3));
    const total = dur + release;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(shortSpiccato ? 2600 : 1400, time);
    lp.frequency.linearRampToValueAtTime(shortSpiccato ? 1300 : 2800, time + attack + dur * 0.35);
    lp.frequency.linearRampToValueAtTime(1100, time + total);
    lp.Q.value = 0.75;

    const body = this.ctx.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = 440;
    body.Q.value = 1.2;
    body.gain.value = 3.2;

    const env = this.ctx.createGain();
    const perNote = (vel * (shortSpiccato ? 0.24 : 0.21)) / Math.max(1, Math.sqrt(notes.length));
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(perNote, time + attack);
    env.gain.setValueAtTime(perNote * 0.88, time + Math.max(attack, dur - 0.03));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    for (let i = 0; i < notes.length; i++) {
      const f = midiToFreq(notes[i]);
      for (const det of [-12, 0, 12]) {
        const osc = this.ctx.createOscillator();
        osc.type = det === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f, time);
        osc.detune.setValueAtTime(det + (i - 1.5) * 2, time);
        osc.connect(body);
        osc.start(time);
        osc.stop(time + total + 0.03);
      }
    }

    body.connect(lp);
    lp.connect(env);
    this.route(env, pan, 0.72, 0.82, 0.08);
  }

  /**
   * Piercing Royal Imperial Trumpet (crisp heraldic gothic brass fanfare!)
   */
  private playImperialTrumpet(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const total = dur + 0.14;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(720, time);
    lp.frequency.exponentialRampToValueAtTime(3400 + vel * 900, time + Math.min(0.065, dur * 0.3));
    lp.frequency.exponentialRampToValueAtTime(1450, time + total);
    lp.Q.value = 1.3;

    const flare = this.ctx.createBiquadFilter();
    flare.type = 'peaking';
    flare.frequency.value = 1520;
    flare.Q.value = 1.8;
    flare.gain.value = 4.6;

    const env = this.ctx.createGain();
    const peak = vel * 0.21;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.025);
    env.gain.setValueAtTime(peak * 0.9, time + Math.max(0.03, dur * 0.76));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 5.4;
    const lg = this.ctx.createGain();
    lg.gain.setValueAtTime(0.0001, time);
    lg.gain.linearRampToValueAtTime(8, time + Math.min(0.3, dur * 0.6));
    lfo.connect(lg);

    for (const [type, det, amp] of [
      ['sawtooth', -4, 0.62],
      ['square', 5, 0.28],
    ] as [OscillatorType, number, number][]) {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.setValueAtTime(det, time);
      lg.connect(osc.detune);
      const og = this.ctx.createGain();
      og.gain.value = amp;
      osc.connect(og);
      og.connect(flare);
      osc.start(time);
      osc.stop(time + total + 0.03);
    }

    lfo.start(time);
    lfo.stop(time + total + 0.03);
    flare.connect(lp);
    lp.connect(env);
    this.route(env, pan, 0.78, 0.72, 0.14);
  }

  /**
   * Overdriven Neoclassical Boss Shred Guitar (warm tube-amp saturation + 4x12 cabinet bite!)
   */
  private playShredGuitar(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const palmMuted = dur < 0.16;
    const total = dur + (palmMuted ? 0.04 : 0.12);

    const drive = this.ctx.createWaveShaper();
    drive.curve = this.ampDriveCurve;

    // Classic guitar 4x12 speaker cabinet EQ (cuts harsh fizz above 3.4kHz, punches 1.1kHz bite!)
    const cab = this.ctx.createBiquadFilter();
    cab.type = 'lowpass';
    cab.frequency.setValueAtTime(palmMuted ? 1650 : 3250, time);
    cab.frequency.exponentialRampToValueAtTime(palmMuted ? 680 : 1850, time + total);
    cab.Q.value = 1.1;

    const bite = this.ctx.createBiquadFilter();
    bite.type = 'peaking';
    bite.frequency.value = 1150;
    bite.Q.value = 1.6;
    bite.gain.value = 5.2;

    const env = this.ctx.createGain();
    const peak = vel * (palmMuted ? 0.22 : 0.185);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.005);
    env.gain.setValueAtTime(peak * (palmMuted ? 0.55 : 0.88), time + Math.max(0.015, dur * 0.72));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    // Expressive shred vibrato on held solo notes!
    let lfo: OscillatorNode | null = null;
    let lfoGain: GainNode | null = null;
    if (!palmMuted && dur >= 0.25) {
      lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 6.0;
      lfoGain = this.ctx.createGain();
      lfoGain.gain.setValueAtTime(0.0001, time);
      lfoGain.gain.linearRampToValueAtTime(14, time + Math.min(0.24, dur * 0.55));
      lfo.connect(lfoGain);
      lfo.start(time);
      lfo.stop(time + total + 0.03);
    }

    // Twin detuned pickups (sawtooth + subtle power-fifth/square harmonic edge on low palm mutes!)
    for (const [type, mult, det, amp] of [
      ['sawtooth', 1, -5, 0.58],
      ['sawtooth', 1, 6, 0.52],
      ['triangle', midi < 56 ? 1.498 : 2, 0, midi < 56 ? 0.34 : 0.14],
    ] as [OscillatorType, number, number, number][]) {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * mult, time);
      osc.detune.setValueAtTime(det, time);
      if (lfoGain) lfoGain.connect(osc.detune);
      const og = this.ctx.createGain();
      og.gain.value = amp;
      osc.connect(og);
      og.connect(drive);
      osc.start(time);
      osc.stop(time + total + 0.03);
    }

    drive.connect(bite);
    bite.connect(cab);
    cab.connect(env);
    this.route(env, pan, 0.86, 0.44, palmMuted ? 0 : 0.18);
  }

  /**
   * Thunderous Multi-Octave Latin Boss Opera Choir ("O Fortuna / Bloodborne" dramatic AH! chorus)
   */
  private playOperaChoir(notes: number[], time: number, dur: number, vel: number, pan: number): void {
    const marcato = dur < 0.5;
    const attack = marcato ? 0.045 : Math.min(0.22, dur * 0.28);
    const release = marcato ? 0.22 : Math.min(0.48, Math.max(0.24, dur * 0.3));
    const total = dur + release;

    // Dramatic open "AH!" dual vocal formants (720 Hz & 1480 Hz) for massive cathedral projection!
    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(640, time);
    f1.frequency.linearRampToValueAtTime(780, time + attack + dur * 0.4);
    f1.Q.value = 2.0;

    const f2 = this.ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(1320, time);
    f2.frequency.linearRampToValueAtTime(1580, time + attack + dur * 0.4);
    f2.Q.value = 2.4;

    const env = this.ctx.createGain();
    const perNote = (vel * 0.29) / Math.max(1, Math.sqrt(notes.length));
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(perNote, time + attack);
    env.gain.setValueAtTime(perNote * 0.9, time + Math.max(attack, dur - 0.06));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    for (let i = 0; i < notes.length; i++) {
      const freq = midiToFreq(notes[i]);
      // Baritone + soprano choral stack (lowest note doubles sub-octave, highest doubles upper shimmer!)
      const layers: [number, number][] = [
        [1, -9],
        [1, 9],
      ];
      if (i === 0) layers.push([0.5, 0]);
      if (i === notes.length - 1 && notes[i] <= 74) layers.push([2, 4]);
      for (const [mult, det] of layers) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq * mult, time);
        osc.detune.setValueAtTime(det, time);
        const og = this.ctx.createGain();
        og.gain.value = mult === 1 ? 0.56 : 0.34;
        osc.connect(og);
        og.connect(f1);
        og.connect(f2);
        osc.start(time);
        osc.stop(time + total + 0.04);
      }
    }

    f1.connect(env);
    f2.connect(env);
    this.route(env, pan, 0.56, 0.95, 0.18);
  }

  /**
   * Nimble Celtic Tin Whistle / Irish Pennywhistle (breathy chiff attack + Irish grace-note scoop!)
   */
  private playTinWhistle(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const attack = Math.min(0.028, dur * 0.25);
    const release = Math.min(0.16, Math.max(0.07, dur * 0.28));
    const total = dur + release;

    const mix = this.ctx.createGain();
    mix.gain.value = 1;

    // Breathy woodwind chiff transient at note onset
    const chiff = this.ctx.createBufferSource();
    chiff.buffer = this.noiseBuffer;
    const cf = this.ctx.createBiquadFilter();
    cf.type = 'bandpass';
    cf.frequency.value = Math.min(5200, freq * 2.6);
    cf.Q.value = 2.8;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.0001, time);
    cg.gain.linearRampToValueAtTime(vel * 0.085, time + 0.008);
    cg.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
    chiff.connect(cf);
    cf.connect(cg);
    cg.connect(mix);
    chiff.start(time, Math.random() * 0.5, 0.06);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(6400, freq * 4.5), time);
    lp.Q.value = 0.7;

    const env = this.ctx.createGain();
    const peak = vel * 0.155;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + attack);
    env.gain.setValueAtTime(peak * 0.92, time + Math.max(attack, dur - 0.03));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    // Light Celtic vibrato on sustained whistle notes
    let lfoGain: GainNode | null = null;
    if (dur >= 0.24) {
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 5.8;
      lfoGain = this.ctx.createGain();
      lfoGain.gain.setValueAtTime(0.0001, time);
      lfoGain.gain.linearRampToValueAtTime(11, time + Math.min(0.22, dur * 0.55));
      lfo.connect(lfoGain);
      lfo.start(time);
      lfo.stop(time + total + 0.03);
    }

    // Pure flute sine + soft 2nd-harmonic brightness with quick Irish grace scoop
    for (const [type, mult, amp] of [
      ['sine', 1, 0.76],
      ['triangle', 2, 0.22],
      ['sine', 3, 0.07],
    ] as [OscillatorType, number, number][]) {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * mult * 0.976, time);
      osc.frequency.exponentialRampToValueAtTime(freq * mult, time + 0.018);
      if (lfoGain) lfoGain.connect(osc.detune);
      const og = this.ctx.createGain();
      og.gain.value = amp;
      osc.connect(og);
      og.connect(lp);
      osc.start(time);
      osc.stop(time + total + 0.03);
    }

    lp.connect(env);
    env.connect(mix);
    this.route(mix, pan, 0.78, 0.62, 0.26);
  }

  /**
   * Sparkling Double-Course Tavern Mandolin (twin detuned steel strings + snappy pick transient!)
   */
  private playMandolin(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const decay = Math.max(0.18, Math.min(0.62, dur * 1.45));

    const body = this.ctx.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = 1080;
    body.Q.value = 1.5;
    body.gain.value = 4.2;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(7200, freq * 7.5), time);
    lp.frequency.exponentialRampToValueAtTime(Math.max(950, freq * 2.1), time + decay);
    lp.Q.value = 0.85;

    const env = this.ctx.createGain();
    const peak = vel * 0.165;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.004);
    env.gain.exponentialRampToValueAtTime(peak * 0.24, time + decay * 0.45);
    env.gain.exponentialRampToValueAtTime(0.0001, time + decay);

    // Crisp plectrum pick transient
    const pick = this.ctx.createBufferSource();
    pick.buffer = this.noiseBuffer;
    const pf = this.ctx.createBiquadFilter();
    pf.type = 'bandpass';
    pf.frequency.value = 3900;
    pf.Q.value = 2.2;
    const pg = this.ctx.createGain();
    pg.gain.setValueAtTime(vel * 0.09, time);
    pg.gain.exponentialRampToValueAtTime(0.0001, time + 0.015);
    pick.connect(pf);
    pf.connect(pg);
    pg.connect(body);
    pick.start(time, Math.random() * 0.5, 0.02);

    // Double-course steel strings (slightly detuned unison pair + shimmering 2nd harmonic)
    for (const [type, mult, det, amp] of [
      ['triangle', 1, -4.5, 0.58],
      ['sawtooth', 1, 5.2, 0.36],
      ['triangle', 2, 2, 0.24],
    ] as [OscillatorType, number, number, number][]) {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * mult, time);
      osc.detune.setValueAtTime(det, time);
      const og = this.ctx.createGain();
      og.gain.value = amp;
      osc.connect(og);
      og.connect(lp);
      osc.start(time);
      osc.stop(time + decay + 0.03);
    }

    lp.connect(body);
    body.connect(env);
    this.route(env, pan, 0.86, 0.52, 0.2);
  }

  /**
   * Noble Heroic Paladin French Horn (warm golden bell resonance + stately brass swell!)
   */
  private playFrenchHorn(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const attack = Math.min(0.065, dur * 0.28);
    const release = Math.min(0.24, Math.max(0.1, dur * 0.26));
    const total = dur + release;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(760, time);
    lp.frequency.exponentialRampToValueAtTime(Math.min(2450, freq * 5.2), time + attack + 0.04);
    lp.frequency.exponentialRampToValueAtTime(Math.max(920, freq * 2.6), time + total);
    lp.Q.value = 1.05;

    const bell = this.ctx.createBiquadFilter();
    bell.type = 'peaking';
    bell.frequency.value = 580;
    bell.Q.value = 1.4;
    bell.gain.value = 5.0;

    const env = this.ctx.createGain();
    const peak = vel * 0.195;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + attack);
    env.gain.setValueAtTime(peak * 0.92, time + Math.max(attack, dur - 0.04));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    let lfoGain: GainNode | null = null;
    if (dur >= 0.3) {
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 4.6;
      lfoGain = this.ctx.createGain();
      lfoGain.gain.setValueAtTime(0.0001, time);
      lfoGain.gain.linearRampToValueAtTime(7.5, time + Math.min(0.26, dur * 0.55));
      lfo.connect(lfoGain);
      lfo.start(time);
      lfo.stop(time + total + 0.03);
    }

    for (const [type, mult, det, amp] of [
      ['sawtooth', 1, -4, 0.56],
      ['sawtooth', 1, 4.5, 0.48],
      ['triangle', 0.5, 0, 0.24],
    ] as [OscillatorType, number, number, number][]) {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * mult, time);
      osc.detune.setValueAtTime(det, time);
      if (lfoGain) lfoGain.connect(osc.detune);
      const og = this.ctx.createGain();
      og.gain.value = amp;
      osc.connect(og);
      og.connect(bell);
      osc.start(time);
      osc.stop(time + total + 0.03);
    }

    bell.connect(lp);
    lp.connect(env);
    this.route(env, pan, 0.74, 0.74, 0.16);
  }

  private playBowedString(
    kind: 'violin' | 'cello',
    midi: number,
    time: number,
    dur: number,
    vel: number,
    pan: number,
  ): void {
    const freq = midiToFreq(midi);
    const attack = Math.min(kind === 'cello' ? 0.16 : 0.11, dur * 0.32);
    const release = Math.min(0.28, Math.max(0.12, dur * 0.28));
    const total = dur + release;

    // Warm string body EQ (cuts harsh digital buzz while boosting wooden violin/cello singing formants!)
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(kind === 'cello' ? 1150 : 2550, time);
    lp.frequency.linearRampToValueAtTime(kind === 'cello' ? 1480 : 3200, time + attack + dur * 0.35);
    lp.frequency.linearRampToValueAtTime(kind === 'cello' ? 920 : 2100, time + total);
    lp.Q.value = 0.85;

    const formant = this.ctx.createBiquadFilter();
    formant.type = 'peaking';
    formant.frequency.value = kind === 'cello' ? 320 : 620;
    formant.Q.value = 1.6;
    formant.gain.value = 4.5;

    const env = this.ctx.createGain();
    const peak = vel * (kind === 'cello' ? 0.17 : 0.145);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + attack);
    env.gain.setValueAtTime(peak * 0.9, time + Math.max(attack, dur - 0.04));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    // Expressive delayed violinist vibrato (fades in naturally on held notes!)
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = kind === 'cello' ? 4.8 : 5.6;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(0.0001, time);
    lfoGain.gain.linearRampToValueAtTime(kind === 'cello' ? 7 : 11, time + Math.min(0.32, dur * 0.6));
    lfo.connect(lfoGain);

    // 3 chorus-detuned bowed oscillators
    const detunes = kind === 'cello' ? [-7, 0, 8] : [-10, 0, 11];
    for (let i = 0; i < detunes.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = i === 1 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.setValueAtTime(detunes[i], time);
      lfoGain.connect(osc.detune);
      osc.connect(formant);
      osc.start(time);
      osc.stop(time + total + 0.03);
    }

    lfo.start(time);
    lfo.stop(time + total + 0.03);

    formant.connect(lp);
    lp.connect(env);
    this.route(env, pan, 0.72, 0.72, kind === 'violin' ? 0.14 : 0.04);
  }

  /**
   * Haunted Reedy Pump-Organ / Musette Accordion (Brutal Orchestra Purgatory Cabaret feel!)
   */
  private playAccordion(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const attack = Math.min(0.055, dur * 0.25);
    const total = dur + 0.14;

    const nasal = this.ctx.createBiquadFilter();
    nasal.type = 'bandpass';
    nasal.frequency.setValueAtTime(1180, time);
    nasal.Q.value = 1.1;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2850;

    const env = this.ctx.createGain();
    const peak = vel * 0.16;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + attack);
    env.gain.linearRampToValueAtTime(peak * 0.92, time + dur * 0.75);
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    // Twin detuned free-reeds (+14 cents musette beating -> spooky vintage accordion shimmer!)
    for (const [det, mult] of [[-5, 1], [11, 1], [2, 2]] as [number, number][]) {
      const osc = this.ctx.createOscillator();
      osc.type = mult === 2 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq * mult, time);
      osc.detune.setValueAtTime(det, time);
      const og = this.ctx.createGain();
      og.gain.value = mult === 2 ? 0.28 : 0.52;
      osc.connect(og);
      og.connect(nasal);
      og.connect(lp);
      osc.start(time);
      osc.stop(time + total + 0.03);
    }

    const dryMerge = this.ctx.createGain();
    dryMerge.gain.value = 0.65;
    nasal.connect(env);
    lp.connect(dryMerge);
    dryMerge.connect(env);

    this.route(env, pan, 0.78, 0.62, 0.12);
  }

  private playPipeOrganChord(notes: number[], time: number, dur: number, vel: number, pan: number): void {
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(980, time);
    lp.frequency.linearRampToValueAtTime(1650, time + Math.min(0.6, dur * 0.35));
    lp.frequency.linearRampToValueAtTime(860, time + dur);
    lp.Q.value = 0.8;

    const env = this.ctx.createGain();
    const perNote = (vel * 0.22) / Math.max(1, Math.sqrt(notes.length));
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(perNote, time + 0.09);
    env.gain.setValueAtTime(perNote * 0.92, time + Math.max(0.12, dur - 0.14));
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.14);

    // Drawbar pipe organ ranks: 8' fundamental + 4' octave + subtle 16' pedal on lowest note!
    for (let i = 0; i < notes.length; i++) {
      const f = midiToFreq(notes[i]);
      const ranks: [number, OscillatorType, number][] = [
        [1, 'sawtooth', 0.55],
        [2, 'triangle', 0.26],
      ];
      if (i === 0) ranks.push([0.5, 'sine', 0.45]);
      for (const [mult, type, amp] of ranks) {
        const osc = this.ctx.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(f * mult, time);
        osc.detune.setValueAtTime((i - 1.5) * 3.5, time);
        const g = this.ctx.createGain();
        g.gain.value = amp;
        osc.connect(g);
        g.connect(lp);
        osc.start(time);
        osc.stop(time + dur + 0.18);
      }
    }

    lp.connect(env);
    this.route(env, pan, 0.72, 0.78, 0);
  }

  private playChoirChord(notes: number[], time: number, dur: number, vel: number, pan: number): void {
    // Dual parallel vocal vowel formants ("Ooh" -> "Aah" haunting gothic swell)
    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(340, time);
    f1.frequency.linearRampToValueAtTime(640, time + dur * 0.55);
    f1.frequency.linearRampToValueAtTime(380, time + dur);
    f1.Q.value = 2.6;

    const f2 = this.ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(840, time);
    f2.frequency.linearRampToValueAtTime(1260, time + dur * 0.55);
    f2.frequency.linearRampToValueAtTime(860, time + dur);
    f2.Q.value = 3.2;

    const env = this.ctx.createGain();
    const perNote = (vel * 0.26) / Math.max(1, Math.sqrt(notes.length));
    const attack = Math.min(0.42, dur * 0.35);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(perNote, time + attack);
    env.gain.setValueAtTime(perNote * 0.88, time + Math.max(attack, dur - 0.28));
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.25);

    for (let i = 0; i < notes.length; i++) {
      const freq = midiToFreq(notes[i]);
      for (const det of [-8, 8]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, time);
        osc.detune.setValueAtTime(det, time);
        osc.connect(f1);
        osc.connect(f2);
        osc.start(time);
        osc.stop(time + dur + 0.3);
      }
    }

    f1.connect(env);
    f2.connect(env);
    this.route(env, pan, 0.38, 0.95, 0.14);
  }

  private playContrabass(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const total = dur + 0.08;

    const sub = this.ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(freq, time);

    const grit = this.ctx.createOscillator();
    grit.type = 'sawtooth';
    grit.frequency.setValueAtTime(freq, time);

    const gritGain = this.ctx.createGain();
    gritGain.gain.value = 0.34;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420 + vel * 260, time);
    lp.frequency.exponentialRampToValueAtTime(140, time + Math.min(total, 0.45));

    const env = this.ctx.createGain();
    const peak = vel * 0.34;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.012);
    env.gain.setValueAtTime(peak * 0.72, time + Math.min(0.08, dur * 0.4));
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    sub.connect(lp);
    grit.connect(gritGain);
    gritGain.connect(lp);
    lp.connect(env);

    this.route(env, pan, 0.95, 0.16, 0);
    sub.start(time);
    grit.start(time);
    sub.stop(time + total + 0.02);
    grit.stop(time + total + 0.02);
  }

  /** Strange eldritch blooming synth swell (Brutal Orchestra surreal dark-ambient breath!) */
  private playBloomSynth(notes: number[], time: number, dur: number, vel: number, pan: number): void {
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(280, time);
    bp.frequency.exponentialRampToValueAtTime(1650, time + dur * 0.72);
    bp.frequency.exponentialRampToValueAtTime(420, time + dur + 0.3);
    bp.Q.value = 2.4;

    const env = this.ctx.createGain();
    const peak = (vel * 0.24) / Math.max(1, Math.sqrt(notes.length));
    // Reverse-swell bloom envelope peaking near 70% of duration!
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(peak, time + dur * 0.68);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.32);

    for (let i = 0; i < notes.length; i++) {
      const f = midiToFreq(notes[i]);
      const osc = this.ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f * 0.994, time);
      osc.frequency.linearRampToValueAtTime(f * 1.003, time + dur * 0.7);
      osc.connect(bp);
      osc.start(time);
      osc.stop(time + dur + 0.36);
    }

    bp.connect(env);
    this.route(env, pan, 0.32, 0.92, 0.48);
  }

  private playBrassHorn(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const total = dur + 0.12;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(360, time);
    lp.frequency.exponentialRampToValueAtTime(2150, time + Math.min(0.09, dur * 0.35));
    lp.frequency.exponentialRampToValueAtTime(840, time + total);
    lp.Q.value = 1.2;

    const env = this.ctx.createGain();
    const peak = vel * 0.2;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peak, time + 0.04);
    env.gain.setValueAtTime(peak * 0.85, time + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0001, time + total);

    for (const [type, det] of [['sawtooth', 0], ['triangle', 7]] as [OscillatorType, number][]) {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.setValueAtTime(det, time);
      osc.connect(lp);
      osc.start(time);
      osc.stop(time + total + 0.02);
    }

    lp.connect(env);
    this.route(env, pan, 0.78, 0.65, 0.1);
  }

  private playCathedralBellToll(midi: number, time: number, dur: number, vel: number, pan: number): void {
    const freq = midiToFreq(midi);
    const hold = Math.max(2.2, dur * 2.2);
    const mix = this.ctx.createGain();
    mix.gain.value = 1;

    // Authentic bronze church bell inharmonic partials (minor 3rd hum + 5th + octave!)
    const partials: [number, number, number][] = [
      [0.5, vel * 0.18, hold],
      [1.0, vel * 0.22, hold * 0.85],
      [1.189, vel * 0.11, hold * 0.55], // minor 3rd bell toll gloom!
      [2.0, vel * 0.09, hold * 0.45],
      [2.756, vel * 0.05, hold * 0.25],
    ];
    for (const [ratio, amp, pDur] of partials) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, time);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(amp, time + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, time + pDur);
      osc.connect(g);
      g.connect(mix);
      osc.start(time);
      osc.stop(time + pDur + 0.04);
    }

    this.route(mix, pan, 0.45, 0.95, 0.32);
  }

  playDrum(code: DrumHitCode, time: number, gainScale: number, rootMidi = 38): void {
    const gScale = Math.max(0.05, gainScale);

    if (code === 'T' || code === 't') {
      // Pitched Orchestral Timpani (Root on 'T', Fifth on 't'!)
      const targetFreq = midiToFreq(code === 'T' ? rootMidi : rootMidi + 7);
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(targetFreq * 1.45, time);
      osc.frequency.exponentialRampToValueAtTime(targetFreq, time + 0.09);

      const thump = this.ctx.createOscillator();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(targetFreq * 1.5, time);
      const tg = this.ctx.createGain();
      tg.gain.value = 0.28;

      const env = this.ctx.createGain();
      const peak = (code === 'T' ? 0.34 : 0.2) * gScale;
      const tail = code === 'T' ? 0.38 : 0.24;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(peak, time + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, time + tail);

      osc.connect(env);
      thump.connect(tg);
      tg.connect(env);
      this.route(env, code === 'T' ? -0.1 : 0.12, 0.85, 0.55, 0);
      osc.start(time);
      thump.start(time);
      osc.stop(time + tail + 0.03);
      thump.stop(time + tail + 0.03);
      return;
    }

    if (code === 'F' || code === 'f') {
      // Warm Medieval Frame Drum / Bodhran thud
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(code === 'F' ? 118 : 142, time);
      osc.frequency.exponentialRampToValueAtTime(code === 'F' ? 54 : 74, time + 0.11);
      const env = this.ctx.createGain();
      const peak = (code === 'F' ? 0.24 : 0.11) * gScale;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(peak, time + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.15);
      osc.connect(env);
      this.route(env, -0.06, 0.88, 0.36, 0);
      osc.start(time);
      osc.stop(time + 0.17);
      return;
    }

    if (code === 'W' || code === 'w') {
      // Hollow Eerie Woodblock / Bone Clave (iconic Brutal Orchestra dark percussive tick!)
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const f = code === 'W' ? 790 : 1040;
      osc.frequency.setValueAtTime(f, time);
      osc.frequency.exponentialRampToValueAtTime(f * 0.92, time + 0.045);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f * 1.1;
      bp.Q.value = 5.5;

      const env = this.ctx.createGain();
      const peak = (code === 'W' ? 0.17 : 0.085) * gScale;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(peak, time + 0.002);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);

      osc.connect(bp);
      bp.connect(env);
      this.route(env, code === 'W' ? 0.32 : -0.28, 0.72, 0.58, 0.18);
      osc.start(time);
      osc.stop(time + 0.07);
      return;
    }

    if (code === 'S' || code === 's') {
      // Medieval Field Snare / Brushed Ghost Snare
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = code === 'S' ? 1680 : 2400;
      flt.Q.value = 1.0;

      const env = this.ctx.createGain();
      const peak = (code === 'S' ? 0.16 : 0.065) * gScale;
      const tail = code === 'S' ? 0.13 : 0.075;
      env.gain.setValueAtTime(peak, time);
      env.gain.exponentialRampToValueAtTime(0.0001, time + tail);

      src.connect(flt);
      flt.connect(env);
      this.route(env, 0.08, 0.78, 0.48, 0);
      src.start(time, Math.random() * 0.5, tail + 0.03);
      return;
    }

    if (code === 'H' || code === 'h') {
      // Soft Shaker / Tambourine
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'highpass';
      flt.frequency.value = 5600;
      const env = this.ctx.createGain();
      const peak = (code === 'H' ? 0.068 : 0.032) * gScale;
      env.gain.setValueAtTime(peak, time);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.048);
      src.connect(flt);
      flt.connect(env);
      this.route(env, 0.24, 0.8, 0.25, 0);
      src.start(time, Math.random() * 0.7, 0.06);
      return;
    }

    if (code === 'C') {
      // Dark Reverse-to-Wash Cymbal Swell!
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(3400, time);
      flt.frequency.exponentialRampToValueAtTime(6200, time + 0.45);
      flt.Q.value = 0.75;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.11 * gScale, time + 0.18);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 1.35);
      src.connect(flt);
      flt.connect(env);
      this.route(env, 0, 0.4, 0.9, 0.2);
      src.start(time, Math.random() * 0.3, 1.4);
      return;
    }

    if (code === 'B') {
      this.playCathedralBellToll(rootMidi + 24, time, 2.6, 0.65 * gScale, 0);
      return;
    }

    if (code === 'D') {
      // Submerged Cistern Gong / Deep Aquatic Bronze Wash
      const baseFreq = midiToFreq(rootMidi + 12);
      const hold = 2.6;
      const mix = this.ctx.createGain();
      mix.gain.value = 1;

      const ratios: [number, number, number][] = [
        [0.5, 0.2 * gScale, hold],
        [1.0, 0.16 * gScale, hold * 0.85],
        [1.414, 0.09 * gScale, hold * 0.55],
        [2.13, 0.055 * gScale, hold * 0.4],
      ];
      for (const [r, amp, pDur] of ratios) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq * r, time);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * r * 0.985, time + pDur);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(amp, time + 0.045);
        g.gain.exponentialRampToValueAtTime(0.0001, time + pDur);
        osc.connect(g);
        g.connect(mix);
        osc.start(time);
        osc.stop(time + pDur + 0.04);
      }

      // Dark watery splash wash sweeping downward
      const wash = this.ctx.createBufferSource();
      wash.buffer = this.noiseBuffer;
      const wf = this.ctx.createBiquadFilter();
      wf.type = 'bandpass';
      wf.frequency.setValueAtTime(1150, time);
      wf.frequency.exponentialRampToValueAtTime(240, time + 1.6);
      wf.Q.value = 1.4;
      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(0.0001, time);
      wg.gain.linearRampToValueAtTime(0.095 * gScale, time + 0.08);
      wg.gain.exponentialRampToValueAtTime(0.0001, time + 1.7);
      wash.connect(wf);
      wf.connect(wg);
      wg.connect(mix);
      wash.start(time, Math.random() * 0.3, 1.75);

      this.route(mix, 0, 0.36, 0.96, 0.36);
      return;
    }

    if (code === 'A') {
      // Metallic Forge / Clockwork Anvil Ping
      for (const f of [1460, 2295]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, time);
        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.068 * gScale, time);
        env.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
        osc.connect(env);
        this.route(env, -0.22, 0.58, 0.76, 0.18);
        osc.start(time);
        osc.stop(time + 0.12);
      }
      return;
    }

    if (code === 'K' || code === 'k') {
      // Crisp Watchmaker Clockwork Escapement Tick ('K') / Tock ('k')
      const f = code === 'K' ? 2850 : 2120;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, time);
      osc.frequency.exponentialRampToValueAtTime(f * 0.78, time + 0.022);
      const env = this.ctx.createGain();
      const peak = (code === 'K' ? 0.12 : 0.075) * gScale;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(peak, time + 0.0015);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.032);
      osc.connect(env);
      this.route(env, code === 'K' ? 0.34 : -0.32, 0.86, 0.34, 0.12);
      osc.start(time);
      osc.stop(time + 0.04);
      return;
    }

    if (code === 'P') {
      // Pressurized Alchemical Steam Piston Hiss
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(4200, time);
      flt.frequency.exponentialRampToValueAtTime(1600, time + 0.16);
      flt.Q.value = 1.6;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.13 * gScale, time + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);
      src.connect(flt);
      flt.connect(env);
      this.route(env, 0.18, 0.78, 0.54, 0.12);
      src.start(time, Math.random() * 0.5, 0.2);
      return;
    }

    if (code === 'M') {
      // Colossal Forge Sledgehammer-on-Anvil Strike (heavy sub impact + ringing molten iron!)
      const mix = this.ctx.createGain();
      mix.gain.value = 1;

      // Iron ring inharmonic cluster
      const metalFreqs: [number, number, number][] = [
        [620, 0.14 * gScale, 0.42],
        [985, 0.11 * gScale, 0.36],
        [1540, 0.08 * gScale, 0.24],
        [2410, 0.055 * gScale, 0.16],
      ];
      for (const [f, amp, hold] of metalFreqs) {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, time);
        osc.frequency.exponentialRampToValueAtTime(f * 0.985, time + hold);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(amp, time + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, time + hold);
        osc.connect(g);
        g.connect(mix);
        osc.start(time);
        osc.stop(time + hold + 0.03);
      }

      // Massive sledgehammer low chest-thump!
      const thud = this.ctx.createOscillator();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(140, time);
      thud.frequency.exponentialRampToValueAtTime(44, time + 0.14);
      const tg = this.ctx.createGain();
      tg.gain.setValueAtTime(0.0001, time);
      tg.gain.linearRampToValueAtTime(0.32 * gScale, time + 0.004);
      tg.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
      thud.connect(tg);
      tg.connect(mix);
      thud.start(time);
      thud.stop(time + 0.24);

      this.route(mix, -0.14, 0.84, 0.78, 0.22);
      return;
    }

    if (code === 'X') {
      // Rattling Iron Chains / Heavy Furnace Scrape
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3200, time);
      bp.frequency.exponentialRampToValueAtTime(1900, time + 0.14);
      bp.Q.value = 3.2;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.14 * gScale, time + 0.008);
      env.gain.linearRampToValueAtTime(0.06 * gScale, time + 0.045);
      env.gain.linearRampToValueAtTime(0.11 * gScale, time + 0.075);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);

      src.connect(bp);
      bp.connect(env);
      this.route(env, 0.3, 0.74, 0.56, 0.16);
      src.start(time, Math.random() * 0.5, 0.18);
      return;
    }

    if (code === 'I') {
      // Shattering Ice Crystal / Refracted Prism Crack
      const mix = this.ctx.createGain();
      mix.gain.value = 1;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 4800;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.12 * gScale, time);
      ng.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);
      src.connect(hp);
      hp.connect(ng);
      ng.connect(mix);
      src.start(time, Math.random() * 0.6, 0.11);

      for (const [f, off, hold] of [
        [2960, 0, 0.24],
        [4186, 0.016, 0.2],
        [5274, 0.034, 0.16],
      ] as [number, number, number][]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, time + off);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, time + off);
        g.gain.linearRampToValueAtTime(0.055 * gScale, time + off + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, time + off + hold);
        osc.connect(g);
        g.connect(mix);
        osc.start(time + off);
        osc.stop(time + off + hold + 0.02);
      }

      this.route(mix, 0.26, 0.56, 0.88, 0.44);
      return;
    }

    if (code === 'V') {
      // Crisp Winter Frost Shimmer / Delicate Sleigh-Bell Waltz Accent
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 7400;
      bp.Q.value = 3.5;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.08 * gScale, time + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.095);
      src.connect(bp);
      bp.connect(env);
      this.route(env, -0.24, 0.62, 0.68, 0.24);
      src.start(time, Math.random() * 0.6, 0.11);
      return;
    }

    if (code === 'O') {
      // Deep Resonant Talking Log-Drum / Tribal Fungal Tom (warm upward pitch scoop!)
      const targetFreq = midiToFreq(Math.min(54, Math.max(38, rootMidi + 12)));
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(targetFreq * 0.82, time);
      osc.frequency.exponentialRampToValueAtTime(targetFreq * 1.08, time + 0.055);
      osc.frequency.exponentialRampToValueAtTime(targetFreq * 0.96, time + 0.22);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.32 * gScale, time + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);

      osc.connect(env);
      this.route(env, -0.18, 0.88, 0.48, 0.14);
      osc.start(time);
      osc.stop(time + 0.3);
      return;
    }

    if (code === 'o') {
      // Snappy High Organic Bongo / Hollow Mushroom-Cap Pop
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(325, time);
      osc.frequency.exponentialRampToValueAtTime(210, time + 0.075);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.22 * gScale, time + 0.003);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.1);

      osc.connect(env);
      this.route(env, 0.28, 0.84, 0.44, 0.18);
      osc.start(time);
      osc.stop(time + 0.12);
      return;
    }

    if (code === 'Z') {
      // Astral Starlight Chime Cascade & Deep Gravity-Well Boom!
      const mix = this.ctx.createGain();
      mix.gain.value = 1;

      const sub = this.ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(98, time);
      sub.frequency.exponentialRampToValueAtTime(36, time + 0.42);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.0001, time);
      sg.gain.linearRampToValueAtTime(0.28 * gScale, time + 0.015);
      sg.gain.exponentialRampToValueAtTime(0.0001, time + 0.55);
      sub.connect(sg);
      sg.connect(mix);
      sub.start(time);
      sub.stop(time + 0.58);

      for (const [f, off] of [
        [2093, 0],
        [2637, 0.045],
        [3136, 0.09],
        [4186, 0.135],
      ] as [number, number][]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, time + off);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, time + off);
        g.gain.linearRampToValueAtTime(0.045 * gScale, time + off + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, time + off + 0.52);
        osc.connect(g);
        g.connect(mix);
        osc.start(time + off);
        osc.stop(time + off + 0.55);
      }

      this.route(mix, 0, 0.5, 0.94, 0.55);
      return;
    }

    if (code === 'G') {
      // Punchy Double-Bass Boss Kick Drum (tight chest thump + crisp beater snap!)
      const mix = this.ctx.createGain();
      mix.gain.value = 1;

      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, time);
      osc.frequency.exponentialRampToValueAtTime(46, time + 0.065);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.38 * gScale, time + 0.003);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
      osc.connect(env);
      env.connect(mix);
      osc.start(time);
      osc.stop(time + 0.16);

      // Crisp beater attack click so double-kicks cut cleanly through dense boss guitars!
      const click = this.ctx.createBufferSource();
      click.buffer = this.noiseBuffer;
      const cf = this.ctx.createBiquadFilter();
      cf.type = 'bandpass';
      cf.frequency.value = 2800;
      cf.Q.value = 1.6;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.11 * gScale, time);
      cg.gain.exponentialRampToValueAtTime(0.0001, time + 0.018);
      click.connect(cf);
      cf.connect(cg);
      cg.connect(mix);
      click.start(time, Math.random() * 0.5, 0.025);

      this.route(mix, 0, 0.96, 0.2, 0);
      return;
    }

    if (code === 'R') {
      // Heroic Tavern Tambourine Jingle & Rhythm Clash (bright brass jingles + crisp hand-slap!)
      const mix = this.ctx.createGain();
      mix.gain.value = 1;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 6900;
      bp.Q.value = 2.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, time);
      ng.gain.linearRampToValueAtTime(0.145 * gScale, time + 0.004);
      ng.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(mix);
      src.start(time, Math.random() * 0.5, 0.15);

      // Tiny bright brass tambourine-disc jingles
      for (const [f, off] of [
        [4680, 0],
        [6240, 0.012],
      ] as [number, number][]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, time + off);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, time + off);
        g.gain.linearRampToValueAtTime(0.032 * gScale, time + off + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, time + off + 0.095);
        osc.connect(g);
        g.connect(mix);
        osc.start(time + off);
        osc.stop(time + off + 0.11);
      }

      this.route(mix, 0.28, 0.82, 0.5, 0.14);
    }
  }
}

/** Creates a subtle analog tape soft-clipper curve to warm up the digital Web Audio mix! */
export function createTapeWarmthCurve(): Float32Array<ArrayBuffer> {
  const n = 1024;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    // Gentle warm tanh saturation (transparent at normal levels, rounds off harsh peaks!)
    curve[i] = Math.tanh(x * 1.35) / Math.tanh(1.35);
  }
  return curve;
}
