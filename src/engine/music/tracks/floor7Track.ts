import { ChordEvent, ComposedTrack, NoteEvent } from '../types';

/** Helper: converts (bar 0-indexed, stepInBar 0..17 in celestial 9/8 meter) to absolute section step. */
function at(bar: number, step: number): number {
  return bar * 18 + step;
}

/**
 * Generates an orbiting 18-step (9/8 = 6 + 6 + 6 or 4 + 4 + 4 + 6) arpeggio across per-bar chord pools.
 * Pool = [root, fifth, ninth/oct, third, highLydian/color].
 */
function build98Pattern(
  barPools: number[][],
  pattern: number[],
  velPattern: number[],
  dur = 2,
): NoteEvent[] {
  const out: NoteEvent[] = [];
  for (let bar = 0; bar < barPools.length; bar++) {
    const pool = barPools[bar];
    for (let s = 0; s < 18; s++) {
      const idx = pattern[s];
      if (idx < 0) continue;
      out.push({
        step: at(bar, s),
        midi: pool[idx % pool.length],
        dur,
        vel: velPattern[s] ?? 0.68,
      });
    }
  }
  return out;
}

// =========================================================================
// TRACK #8: DEPTH VII — THE ASTRAL OBSERVATORY ("ORRERY OF THE VOID")
// Key: C Minor / Eb Lydian with Chromatic Mediants (Emaj7, Bmaj7, F#m9!)
// Meter: Celestial Rotating 9/8 (18 steps/bar = 6+6+6 & 4+4+4+6) | 114 BPM | 40 Bars (~1:35 loop)
// Sonic Identity (Vangelis-meets-Interstellar Cosmic Planetarium Synth-Baroque!):
//   - Lush Analog CS-80 Cosmic Pad, Sequenced Starlight Pulsar Arp, Deep Gravity Void-Sub,
//     Astral Starlight Pulse ('Z'), Concert Harp orbits, Yearning Brass Horn, Celestial Violin,
//     Pipe Organ Interstellar Climax & Event-Horizon Theremin!
// =========================================================================

// Rotating 9/8 (6 + 6 + 6) Pulsar Starlight Sequencer pattern (3 planetary revolutions/bar!)
const PULSAR_98_PAT = [0, 1, 2, 3, 4, 2, 0, 2, 3, 4, 3, 1, 0, 1, 3, 4, 2, 3];
const PULSAR_98_VEL = [
  0.84, 0.56, 0.68, 0.74, 0.86, 0.58,
  0.8, 0.6, 0.72, 0.88, 0.62, 0.54,
  0.82, 0.58, 0.7, 0.84, 0.64, 0.56,
];

// Silvery Concert Harp counter-orbit shimmering on every 3rd step (6 points per bar!)
const HARP_ORBIT_PAT = [0, -1, -1, 3, -1, -1, 4, -1, -1, 2, -1, -1, 4, -1, -1, 3, -1, -1];
const HARP_ORBIT_VEL = [0.76, 0, 0, 0.66, 0, 0, 0.8, 0, 0, 0.64, 0, 0, 0.78, 0, 0, 0.68, 0, 0];

// Asymmetric 4 + 4 + 4 + 6 gravity-slingshot Clavinet/Pulsar pattern for IV. Event Horizon!
const HORIZON_SLING_PAT = [0, 2, 4, 2, 1, 3, 4, 3, 0, 3, 4, 2, 1, 2, 3, 4, 3, 2];
const HORIZON_SLING_VEL = [
  0.88, 0.58, 0.82, 0.56, 0.86, 0.62, 0.84, 0.58,
  0.88, 0.64, 0.86, 0.6, 0.84, 0.62, 0.76, 0.9, 0.68, 0.6,
];

// Intro 4-bar pools: Cm9 -> Abmaj7#11 -> Ebmaj7#11 -> G7sus4
const INTRO_POOLS: number[][] = [
  [60, 67, 62, 63, 74], // 0: Cm9 (C4 G4 D4 Eb4 D5)
  [56, 63, 67, 62, 74], // 1: Abmaj7#11 (Ab3 Eb4 G4 D4(#11!) D5)
  [63, 70, 62, 69, 74], // 2: Ebmaj7#11 (Eb4 Bb4 D4 A4(#11!) D5)
  [55, 62, 67, 60, 74], // 3: G7sus4
];

// Main 8-bar Cosmic Chromatic-Mediant progression:
// Cm9 -> Abmaj7#11 -> Emaj7 (cosmic shift!) -> G7sus4 -> Cm9 -> Bmaj7 (nebula glow!) -> Fm9 -> G7
const ORBIT_A_POOLS: number[][] = [
  [60, 67, 62, 63, 74], // 0: Cm9
  [56, 63, 67, 62, 74], // 1: Abmaj7#11
  [52, 59, 63, 68, 75], // 2: Emaj7 (breathtaking chromatic mediant!)
  [55, 62, 67, 60, 74], // 3: G7sus4
  [60, 67, 62, 63, 74], // 4: Cm9
  [59, 66, 70, 63, 75], // 5: Bmaj7 (cosmic nebula flash!)
  [53, 60, 67, 68, 75], // 6: Fm9
  [55, 62, 67, 71, 74], // 7: G7
];

// Deep Gravity-Well Void-Sub anchors across the 8-bar Cosmic Orbit
const ORBIT_A_SUB: NoteEvent[] = [
  { step: at(0, 0), midi: 36, dur: 12, vel: 0.9 },
  { step: at(0, 12), midi: 43, dur: 6, vel: 0.74 },
  { step: at(1, 0), midi: 44, dur: 12, vel: 0.9 },
  { step: at(1, 12), midi: 39, dur: 6, vel: 0.74 },
  { step: at(2, 0), midi: 40, dur: 12, vel: 0.92 }, // E2 chromatic mediant!
  { step: at(2, 12), midi: 47, dur: 6, vel: 0.76 },
  { step: at(3, 0), midi: 43, dur: 12, vel: 0.9 },
  { step: at(3, 12), midi: 38, dur: 6, vel: 0.78 },
  { step: at(4, 0), midi: 36, dur: 12, vel: 0.92 },
  { step: at(4, 12), midi: 39, dur: 6, vel: 0.76 },
  { step: at(5, 0), midi: 35, dur: 12, vel: 0.94 }, // B1 cosmic bass drop!
  { step: at(5, 12), midi: 42, dur: 6, vel: 0.78 },
  { step: at(6, 0), midi: 41, dur: 12, vel: 0.9 },
  { step: at(6, 12), midi: 36, dur: 6, vel: 0.76 },
  { step: at(7, 0), midi: 43, dur: 12, vel: 0.92 },
  { step: at(7, 12), midi: 38, dur: 6, vel: 0.82 },
];

// Yearning Celestial Observatory Theme (Analog Brass Horn in II; Soaring Violin + Horn in III & VI!)
const ORBIT_A_MELODY: NoteEvent[] = [
  // Bar 0 (Cm9): G4 -> D5(hold) -> Eb5 -> G5
  { step: at(0, 0), midi: 67, dur: 6, vel: 0.82 },
  { step: at(0, 6), midi: 74, dur: 6, vel: 0.9 },
  { step: at(0, 12), midi: 75, dur: 3, vel: 0.86 },
  { step: at(0, 15), midi: 79, dur: 3, vel: 0.88 },
  // Bar 1 (Abmaj7#11): G5(hold) -> D5(#11 radiance!) -> C5 -> Bb4
  { step: at(1, 0), midi: 79, dur: 6, vel: 0.9 },
  { step: at(1, 6), midi: 74, dur: 6, vel: 0.88 },
  { step: at(1, 12), midi: 72, dur: 3, vel: 0.82 },
  { step: at(1, 15), midi: 70, dur: 3, vel: 0.8 },
  // Bar 2 (Emaj7 dimensional shift!): B4 -> D#5 -> G#5(hold) -> F#5!
  { step: at(2, 0), midi: 71, dur: 3, vel: 0.84 },
  { step: at(2, 3), midi: 75, dur: 3, vel: 0.86 },
  { step: at(2, 6), midi: 80, dur: 8, vel: 0.94 }, // G#5!
  { step: at(2, 14), midi: 78, dur: 4, vel: 0.86 },
  // Bar 3 (G7sus4): G5(hold) -> F5 -> D5
  { step: at(3, 0), midi: 79, dur: 8, vel: 0.88 },
  { step: at(3, 8), midi: 77, dur: 4, vel: 0.84 },
  { step: at(3, 12), midi: 74, dur: 6, vel: 0.84 },
  // Bar 4 (Cm9): Eb5 -> G5 -> D6(hold!) -> C6 -> Bb5
  { step: at(4, 0), midi: 75, dur: 3, vel: 0.86 },
  { step: at(4, 3), midi: 79, dur: 3, vel: 0.9 },
  { step: at(4, 6), midi: 86, dur: 6, vel: 0.94 }, // D6 starlight crest!
  { step: at(4, 12), midi: 84, dur: 3, vel: 0.88 },
  { step: at(4, 15), midi: 82, dur: 3, vel: 0.86 },
  // Bar 5 (Bmaj7 nebula glow!): A#5(hold) -> F#5 -> D#5 -> F#5!
  { step: at(5, 0), midi: 82, dur: 6, vel: 0.94 }, // A#5!
  { step: at(5, 6), midi: 78, dur: 6, vel: 0.88 },
  { step: at(5, 12), midi: 75, dur: 3, vel: 0.84 },
  { step: at(5, 15), midi: 78, dur: 3, vel: 0.86 },
  // Bar 6 (Fm9): G5(hold) -> Eb5 -> C5 -> G5
  { step: at(6, 0), midi: 79, dur: 6, vel: 0.9 },
  { step: at(6, 6), midi: 75, dur: 6, vel: 0.86 },
  { step: at(6, 12), midi: 72, dur: 3, vel: 0.82 },
  { step: at(6, 15), midi: 79, dur: 3, vel: 0.88 },
  // Bar 7 (G7): F5 -> D5 -> B4 -> D5 -> G5!
  { step: at(7, 0), midi: 77, dur: 6, vel: 0.88 },
  { step: at(7, 6), midi: 74, dur: 4, vel: 0.86 },
  { step: at(7, 10), midi: 71, dur: 4, vel: 0.84 },
  { step: at(7, 14), midi: 74, dur: 4, vel: 0.88 },
];

// Section IV ("Event Horizon") Tritone-Leap Black-Hole Bridge:
// F#m9 -> Dmaj7#11 -> Bm9 -> C#7 -> Am9 -> Fmaj7#11 -> Ebmaj7#11 -> G7(b9)
const HORIZON_POOLS: number[][] = [
  [54, 61, 68, 69, 73], // 0: F#m9 (alien tritone warp from Cm!)
  [50, 57, 61, 68, 73], // 1: Dmaj7#11
  [59, 66, 61, 62, 73], // 2: Bm9
  [49, 56, 61, 65, 68], // 3: C#7
  [57, 64, 59, 60, 71], // 4: Am9
  [53, 60, 64, 71, 76], // 5: Fmaj7#11
  [51, 58, 62, 69, 74], // 6: Ebmaj7#11
  [55, 62, 68, 71, 74], // 7: G7(b9)
];

const HORIZON_CHORDS: ChordEvent[] = [
  { step: at(0, 0), notes: [54, 61, 66, 68], dur: 18, vel: 0.64, voice: 'cosmicPad' },
  { step: at(1, 0), notes: [50, 57, 61, 68], dur: 18, vel: 0.64, voice: 'cosmicPad' },
  { step: at(2, 0), notes: [59, 66, 61, 62], dur: 18, vel: 0.66, voice: 'cosmicPad' },
  { step: at(3, 0), notes: [49, 56, 61, 65], dur: 18, vel: 0.68, voice: 'cosmicPad' },
  { step: at(4, 0), notes: [57, 64, 59, 60], dur: 18, vel: 0.68, voice: 'cosmicPad' },
  { step: at(5, 0), notes: [53, 60, 64, 71], dur: 18, vel: 0.7, voice: 'cosmicPad' },
  { step: at(6, 0), notes: [51, 58, 62, 69], dur: 18, vel: 0.72, voice: 'cosmicPad' },
  { step: at(7, 0), notes: [55, 62, 68, 71], dur: 18, vel: 0.76, voice: 'cosmicPad' },
  { step: at(3, 0), notes: [61, 65, 68], dur: 18, vel: 0.48, voice: 'choir' },
  { step: at(7, 0), notes: [62, 68, 71], dur: 18, vel: 0.56, voice: 'choir' },
];

export const FLOOR7_TRACK: ComposedTrack = {
  id: 'floor7',
  title: 'ORRERY OF THE VOID',
  subtitle: 'Depth VII: Astral Observatory — 9/8 Cosmic Synth-Baroque Odyssey',
  bpm: 114,
  stepsPerBar: 18, // Rotating Celestial 9/8 (6 + 6 + 6 & 4 + 4 + 4 + 6)!
  swing: 0,
  arrangement: ['firstLight', 'orbit', 'constellation', 'horizon', 'stars', 'supermassive'],
  loopStartIndex: 0,
  sections: {
    // =========================================================================
    // I. FIRST LIGHT OF THE ORRERY (Bars 1-4 | 4 bars | ~9.5s)
    // Rotating 9/8 Pulsar Starlight Arp + Lush Analog Cosmic Pad + Void-Sub Gravity Pedal + Astral Pulse!
    // =========================================================================
    firstLight: {
      id: 'firstLight',
      label: 'I. FIRST LIGHT OF THE ORRERY',
      bars: 4,
      timpaniRoots: [36, 44, 39, 43],
      chords: [
        { step: at(0, 0), notes: [48, 55, 62, 63], dur: 18, vel: 0.56, voice: 'cosmicPad' },
        { step: at(1, 0), notes: [44, 51, 55, 62], dur: 18, vel: 0.58, voice: 'cosmicPad' },
        { step: at(2, 0), notes: [51, 58, 62, 69], dur: 18, vel: 0.6, voice: 'cosmicPad' },
        { step: at(3, 0), notes: [43, 50, 55, 60], dur: 18, vel: 0.62, voice: 'cosmicPad' },
      ],
      layers: [
        {
          voice: 'pulsarArp',
          pan: -0.26,
          notes: build98Pattern(INTRO_POOLS, PULSAR_98_PAT, PULSAR_98_VEL, 2),
        },
        {
          voice: 'voidSub',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 36, dur: 16, vel: 0.84 },
            { step: at(1, 0), midi: 44, dur: 16, vel: 0.84 },
            { step: at(2, 0), midi: 39, dur: 16, vel: 0.86 },
            { step: at(3, 0), midi: 43, dur: 16, vel: 0.88 },
          ],
        },
        // Twinkling high starlight Ice-Chimes drifting stereo right
        {
          voice: 'iceChime',
          pan: 0.36,
          notes: [
            { step: at(0, 6), midi: 86, dur: 6, vel: 0.56 },
            { step: at(1, 6), midi: 86, dur: 6, vel: 0.58 },
            { step: at(2, 6), midi: 81, dur: 6, vel: 0.6 },
            { step: at(3, 6), midi: 79, dur: 6, vel: 0.62 },
            { step: at(3, 12), midi: 86, dur: 6, vel: 0.64 },
          ],
        },
        // Adaptive Combat Tesla star-arcs right from the start
        {
          voice: 'teslaCoil',
          pan: 0.34,
          minIntensity: 0.3,
          notes: build98Pattern(INTRO_POOLS, HARP_ORBIT_PAT, HARP_ORBIT_VEL, 2),
        },
      ],
      drums:
        'Z.....k.....k..h..' +
        '......k.....k..h..' +
        'Z.....k.....k..h..' +
        '......k..h..k..h..',
      drumsMinIntensity: 0,
      drumsGain: 0.72,
      combatDrums:
        'T..h..s..t..s..h..' +
        'T..h..S..t..s.th..' +
        'T..h..S..t..S..h..' +
        'T..t..S.tt..S.SS..',
      combatDrumsGain: 0.82,
    },

    // =========================================================================
    // II. ORBIT OF THE SEVEN RINGS (Bars 5-12 | 8 bars | ~18.9s)
    // Chromatic Mediant Cosmic Journey: Cm9 -> Abmaj7#11 -> Emaj7 -> G7sus4 -> Cm9 -> Bmaj7 -> Fm9 -> G7!
    // Yearning Brass Horn & Cello Theme over rotating Pulsar Arp, Concert Harp & Void-Sub!
    // =========================================================================
    orbit: {
      id: 'orbit',
      label: 'II. ORBIT OF THE SEVEN RINGS',
      bars: 8,
      timpaniRoots: [36, 44, 40, 43, 36, 35, 41, 43],
      chords: [
        { step: at(0, 0), notes: [48, 55, 62, 63], dur: 18, vel: 0.54, voice: 'cosmicPad' },
        { step: at(1, 0), notes: [44, 51, 55, 62], dur: 18, vel: 0.54, voice: 'cosmicPad' },
        { step: at(2, 0), notes: [52, 59, 63, 68], dur: 18, vel: 0.6, voice: 'cosmicPad' }, // Emaj7 glow!
        { step: at(3, 0), notes: [43, 50, 55, 60], dur: 18, vel: 0.56, voice: 'cosmicPad' },
        { step: at(4, 0), notes: [48, 55, 62, 63], dur: 18, vel: 0.58, voice: 'cosmicPad' },
        { step: at(5, 0), notes: [47, 54, 58, 63], dur: 18, vel: 0.62, voice: 'cosmicPad' }, // Bmaj7 nebula!
        { step: at(6, 0), notes: [53, 60, 67, 68], dur: 18, vel: 0.58, voice: 'cosmicPad' },
        { step: at(7, 0), notes: [43, 50, 55, 59], dur: 18, vel: 0.62, voice: 'cosmicPad' },
      ],
      layers: [
        {
          voice: 'pulsarArp',
          pan: -0.32,
          notes: build98Pattern(ORBIT_A_POOLS, PULSAR_98_PAT, PULSAR_98_VEL, 2),
        },
        {
          voice: 'concertHarp',
          pan: 0.34,
          notes: build98Pattern(ORBIT_A_POOLS, HARP_ORBIT_PAT, HARP_ORBIT_VEL, 3),
        },
        {
          voice: 'voidSub',
          pan: 0,
          notes: ORBIT_A_SUB,
        },
        // Majestic yearning Brass Horn introducing the Astral Observatory Theme!
        {
          voice: 'horn',
          pan: 0.12,
          notes: ORBIT_A_MELODY,
        },
        // Warm Cello doubling lower octave on Bars 4-7
        {
          voice: 'cello',
          pan: -0.18,
          notes: ORBIT_A_MELODY.filter((n) => n.step >= at(4, 0)).map((n) => ({
            ...n,
            midi: n.midi - 12,
            vel: (n.vel ?? 0.85) * 0.85,
          })),
        },
        // Combat layers: crackling star-arc Tesla Coil!
        {
          voice: 'teslaCoil',
          pan: 0.36,
          minIntensity: 0.3,
          notes: build98Pattern(ORBIT_A_POOLS, HARP_ORBIT_PAT, HARP_ORBIT_VEL, 2),
        },
      ],
      drums:
        'Z.....k.....k..h..' +
        'F.....k.....k..h..' +
        'Z.....k.....k..h..' +
        'F.....k..h..k.fh..' +
        'Z.....k.....k..h..' +
        'F.....k.....k..h..' +
        'Z.....k.....k..h..' +
        'F.....k..h..k.ff..',
      drumsMinIntensity: 0,
      drumsGain: 0.74,
      combatDrums:
        'T..h..S..t..S..h..' +
        'T..h..S..t..S.th..' +
        'T..h..S..t..S..h..' +
        'T..t..S.tt..S.SS..' +
        'T..h..S..t..S..h..' +
        'T..h..S..t..S.th..' +
        'T..h..S..t..S..h..' +
        'T.tt..S.tt..S.SS..',
      combatDrumsGain: 0.88,
    },

    // =========================================================================
    // III. CONSTELLATION OF EYES (Bars 13-20 | 8 bars | ~18.9s)
    // Celestial Choir + Cosmic Pad + Soaring Violin + War-Trombone planetary depth + Ice-Chime stars!
    // =========================================================================
    constellation: {
      id: 'constellation',
      label: 'III. CONSTELLATION OF EYES',
      bars: 8,
      timpaniRoots: [36, 44, 40, 43, 36, 35, 41, 43],
      chords: [
        { step: at(0, 0), notes: [48, 55, 62, 63], dur: 18, vel: 0.58, voice: 'cosmicPad' },
        { step: at(0, 0), notes: [60, 63, 67, 74], dur: 18, vel: 0.46, voice: 'choir' },
        { step: at(1, 0), notes: [44, 51, 55, 62], dur: 18, vel: 0.58, voice: 'cosmicPad' },
        { step: at(2, 0), notes: [52, 59, 63, 68], dur: 18, vel: 0.64, voice: 'cosmicPad' },
        { step: at(2, 0), notes: [64, 68, 71, 75], dur: 18, vel: 0.5, voice: 'choir' },
        { step: at(3, 0), notes: [43, 50, 55, 60], dur: 18, vel: 0.6, voice: 'cosmicPad' },
        { step: at(4, 0), notes: [48, 55, 62, 63], dur: 18, vel: 0.62, voice: 'cosmicPad' },
        { step: at(4, 0), notes: [60, 67, 74, 75], dur: 18, vel: 0.5, voice: 'choir' },
        { step: at(5, 0), notes: [47, 54, 58, 63], dur: 18, vel: 0.66, voice: 'cosmicPad' },
        { step: at(5, 0), notes: [63, 66, 70, 75], dur: 18, vel: 0.52, voice: 'choir' },
        { step: at(6, 0), notes: [53, 60, 67, 68], dur: 18, vel: 0.62, voice: 'cosmicPad' },
        { step: at(7, 0), notes: [43, 50, 55, 59], dur: 18, vel: 0.66, voice: 'cosmicPad' },
      ],
      layers: [
        {
          voice: 'pulsarArp',
          pan: -0.34,
          notes: build98Pattern(ORBIT_A_POOLS, PULSAR_98_PAT, PULSAR_98_VEL, 2),
        },
        {
          voice: 'concertHarp',
          pan: 0.34,
          notes: build98Pattern(ORBIT_A_POOLS, HARP_ORBIT_PAT, HARP_ORBIT_VEL, 3),
        },
        {
          voice: 'voidSub',
          pan: 0,
          notes: ORBIT_A_SUB,
        },
        // Soaring Violin lifting the cosmic theme sky-high!
        {
          voice: 'violin',
          pan: -0.14,
          notes: ORBIT_A_MELODY,
        },
        // Deep majestic War-Trombone anchoring the chromatic-mediant planetary turns!
        {
          voice: 'warTrombone',
          pan: 0.18,
          notes: [
            { step: at(0, 0), midi: 48, dur: 12, vel: 0.78 },
            { step: at(1, 0), midi: 56, dur: 12, vel: 0.78 },
            { step: at(2, 0), midi: 52, dur: 12, vel: 0.84 },
            { step: at(3, 0), midi: 55, dur: 12, vel: 0.8 },
            { step: at(4, 0), midi: 60, dur: 12, vel: 0.84 },
            { step: at(5, 0), midi: 59, dur: 12, vel: 0.86 },
            { step: at(6, 0), midi: 53, dur: 12, vel: 0.82 },
            { step: at(7, 0), midi: 55, dur: 18, vel: 0.86 },
          ],
        },
        // Sparkling constellation Ice-Chimes
        {
          voice: 'iceChime',
          pan: 0.38,
          notes: [
            { step: at(0, 12), midi: 86, dur: 6, vel: 0.58 },
            { step: at(2, 6), midi: 87, dur: 6, vel: 0.64 },
            { step: at(4, 6), midi: 91, dur: 6, vel: 0.66 }, // G6 starlight!
            { step: at(5, 6), midi: 90, dur: 6, vel: 0.66 },
            { step: at(7, 12), midi: 86, dur: 6, vel: 0.64 },
          ],
        },
      ],
      drums:
        'Z.....k.....k..h..' +
        'F.....k.....k..h..' +
        'Z.....k.....k..h..' +
        'F.....k..h..k.fh..' +
        'Z.....k.....k..h..' +
        'F.....k.....k..h..' +
        'Z.....k.....k..h..' +
        'F.....k..h..C.....',
      drumsMinIntensity: 0,
      drumsGain: 0.78,
      combatDrums:
        'T..h..S..t..S..h..' +
        'T..h..S..t..S.th..' +
        'T..h..S..t..S..h..' +
        'T..t..S.tt..S.SS..' +
        'T..h..S..t..S..h..' +
        'T..h..S..t..S.th..' +
        'T..h..S..t..S..h..' +
        'T.tt..S.tt..S.SS..',
      combatDrumsGain: 0.9,
    },

    // =========================================================================
    // IV. EVENT HORIZON (Bars 21-28 | 8 bars | ~18.9s)
    // Alien Tritone Singularity Warp: F#m9 -> Dmaj7#11 -> Bm9 -> C#7 -> Am9 -> Fmaj7#11 -> Ebmaj7#11 -> G7b9!
    // Urgent 4+4+4+6 gravity-slingshot Pulsar + Clavinet + Cosmic Theremin radiation!
    // =========================================================================
    horizon: {
      id: 'horizon',
      label: 'IV. EVENT HORIZON',
      bars: 8,
      timpaniRoots: [42, 38, 35, 37, 33, 41, 39, 43],
      chords: HORIZON_CHORDS,
      layers: [
        {
          voice: 'pulsarArp',
          pan: -0.34,
          notes: build98Pattern(HORIZON_POOLS, HORIZON_SLING_PAT, HORIZON_SLING_VEL, 2),
        },
        {
          voice: 'clavinet',
          pan: 0.34,
          notes: build98Pattern(
            HORIZON_POOLS,
            [0, -1, 4, -1, 1, -1, 3, -1, 0, -1, 4, -1, 2, -1, 3, -1, 4, -1],
            [0.82, 0, 0.72, 0, 0.78, 0, 0.7, 0, 0.84, 0, 0.76, 0, 0.74, 0, 0.76, 0, 0.82, 0],
            2,
          ),
        },
        // Pulsing 4+4+4+6 Void-Sub gravity pull!
        {
          voice: 'voidSub',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 42, dur: 8, vel: 0.94 },
            { step: at(0, 8), midi: 42, dur: 4, vel: 0.84 },
            { step: at(0, 12), midi: 49, dur: 6, vel: 0.86 },
            { step: at(1, 0), midi: 38, dur: 8, vel: 0.92 },
            { step: at(1, 8), midi: 38, dur: 4, vel: 0.82 },
            { step: at(1, 12), midi: 45, dur: 6, vel: 0.84 },
            { step: at(2, 0), midi: 35, dur: 8, vel: 0.92 },
            { step: at(2, 8), midi: 35, dur: 4, vel: 0.82 },
            { step: at(2, 12), midi: 42, dur: 6, vel: 0.84 },
            { step: at(3, 0), midi: 37, dur: 8, vel: 0.94 },
            { step: at(3, 8), midi: 41, dur: 4, vel: 0.86 },
            { step: at(3, 12), midi: 44, dur: 6, vel: 0.88 },
            { step: at(4, 0), midi: 33, dur: 8, vel: 0.94 },
            { step: at(4, 8), midi: 33, dur: 4, vel: 0.84 },
            { step: at(4, 12), midi: 40, dur: 6, vel: 0.86 },
            { step: at(5, 0), midi: 41, dur: 8, vel: 0.94 },
            { step: at(5, 8), midi: 41, dur: 4, vel: 0.84 },
            { step: at(5, 12), midi: 45, dur: 6, vel: 0.86 },
            { step: at(6, 0), midi: 39, dur: 8, vel: 0.94 },
            { step: at(6, 8), midi: 39, dur: 4, vel: 0.84 },
            { step: at(6, 12), midi: 46, dur: 6, vel: 0.88 },
            { step: at(7, 0), midi: 43, dur: 8, vel: 0.96 },
            { step: at(7, 8), midi: 44, dur: 4, vel: 0.9 }, // Ab2 b9 pull!
            { step: at(7, 12), midi: 47, dur: 6, vel: 0.94 },
          ],
        },
        // Cosmic Radiation Theremin & Slashing Violin trading gravity-well phrases!
        {
          voice: 'theremin',
          pan: 0.22,
          notes: [
            { step: at(0, 0), midi: 78, dur: 8, vel: 0.88 },
            { step: at(0, 8), midi: 80, dur: 4, vel: 0.86 },
            { step: at(0, 12), midi: 81, dur: 6, vel: 0.9 },
            { step: at(1, 0), midi: 80, dur: 8, vel: 0.9 }, // G#5 (#11!)
            { step: at(1, 8), midi: 78, dur: 4, vel: 0.86 },
            { step: at(1, 12), midi: 73, dur: 6, vel: 0.84 },
            { step: at(4, 0), midi: 83, dur: 8, vel: 0.92 },
            { step: at(4, 8), midi: 81, dur: 4, vel: 0.88 },
            { step: at(4, 12), midi: 76, dur: 6, vel: 0.86 },
            { step: at(5, 0), midi: 83, dur: 8, vel: 0.92 }, // B5 (#11!)
            { step: at(5, 8), midi: 81, dur: 4, vel: 0.88 },
            { step: at(5, 12), midi: 79, dur: 6, vel: 0.86 },
          ],
        },
        {
          voice: 'violin',
          pan: -0.2,
          notes: [
            { step: at(2, 0), midi: 74, dur: 4, vel: 0.9 },
            { step: at(2, 4), midi: 78, dur: 4, vel: 0.92 },
            { step: at(2, 8), midi: 81, dur: 4, vel: 0.94 },
            { step: at(2, 12), midi: 85, dur: 6, vel: 0.94 },
            { step: at(3, 0), midi: 83, dur: 4, vel: 0.92 },
            { step: at(3, 4), midi: 80, dur: 4, vel: 0.92 },
            { step: at(3, 8), midi: 77, dur: 4, vel: 0.9 },
            { step: at(3, 12), midi: 80, dur: 6, vel: 0.94 },
            { step: at(6, 0), midi: 81, dur: 4, vel: 0.94 }, // A5 (#11!)
            { step: at(6, 4), midi: 82, dur: 4, vel: 0.94 },
            { step: at(6, 8), midi: 86, dur: 4, vel: 0.96 },
            { step: at(6, 12), midi: 87, dur: 6, vel: 0.96 }, // Eb6!
            { step: at(7, 0), midi: 86, dur: 6, vel: 0.94 },
            { step: at(7, 6), midi: 83, dur: 6, vel: 0.92 },
            { step: at(7, 12), midi: 80, dur: 6, vel: 0.92 }, // Ab5 plunges into Zero-G!
          ],
        },
      ],
      drums:
        'Z...k...k...k..h..' +
        'F...k...A...k..h..' +
        'Z...k...k...k..h..' +
        'F...k...A...k.ff..' +
        'Z...k...k...k..h..' +
        'F...k...A...k..h..' +
        'Z...k...A...k..h..' +
        'F...A...k...C..P..',
      drumsMinIntensity: 0,
      drumsGain: 0.84,
      combatDrums:
        'T...S...T...S..h..' +
        'T..tS...T..tS.th..' +
        'T...S...T...S..h..' +
        'T..tS..tT..tS.SS..' +
        'T...S...T...S..h..' +
        'T..tS...T..tS.th..' +
        'T..tS..tT..tS..h..' +
        'T.ttS.ttT.ttS.SS..',
      combatDrumsGain: 0.94,
    },

    // =========================================================================
    // V. BETWEEN THE STARS (Bars 29-32 | 4 bars | ~9.5s)
    // Zero-gravity floating wonder: Cosmic Pad + Glass Harp + Celesta + Starfield Ice-Chimes -> Swell!
    // =========================================================================
    stars: {
      id: 'stars',
      label: 'V. BETWEEN THE STARS',
      bars: 4,
      timpaniRoots: [44, 40, 36, 43],
      chords: [
        { step: at(0, 0), notes: [56, 63, 67, 74], dur: 18, vel: 0.58, voice: 'glassHarp' }, // Abmaj7#11
        { step: at(1, 0), notes: [52, 59, 63, 70], dur: 18, vel: 0.58, voice: 'glassHarp' }, // Emaj7#11!
        { step: at(2, 0), notes: [48, 55, 62, 63], dur: 18, vel: 0.62, voice: 'cosmicPad' }, // Cm9
        { step: at(3, 0), notes: [43, 50, 55, 60], dur: 9, vel: 0.66, voice: 'pipeOrgan' }, // G7sus4 Interstellar lift!
        { step: at(3, 9), notes: [43, 50, 55, 59], dur: 9, vel: 0.74, voice: 'pipeOrgan' }, // G7!
      ],
      layers: [
        // Fragile solo Celesta floating between constellations
        {
          voice: 'celesta',
          pan: -0.26,
          notes: [
            { step: at(0, 0), midi: 86, dur: 6, vel: 0.68 },
            { step: at(0, 6), midi: 79, dur: 6, vel: 0.64 },
            { step: at(0, 12), midi: 75, dur: 6, vel: 0.62 },
            { step: at(1, 0), midi: 82, dur: 6, vel: 0.7 }, // A#5 (#11!)
            { step: at(1, 6), midi: 80, dur: 6, vel: 0.66 },
            { step: at(1, 12), midi: 75, dur: 6, vel: 0.64 },
            { step: at(2, 0), midi: 79, dur: 6, vel: 0.7 },
            { step: at(2, 6), midi: 86, dur: 6, vel: 0.74 },
            { step: at(2, 12), midi: 84, dur: 6, vel: 0.72 },
            { step: at(3, 0), midi: 86, dur: 9, vel: 0.76 },
            { step: at(3, 9), midi: 83, dur: 9, vel: 0.8 },
          ],
        },
        // Twinkling high starfield Ice-Chimes
        {
          voice: 'iceChime',
          pan: 0.36,
          notes: [
            { step: at(0, 3), midi: 91, dur: 6, vel: 0.56 },
            { step: at(1, 3), midi: 87, dur: 6, vel: 0.58 },
            { step: at(2, 3), midi: 91, dur: 6, vel: 0.62 },
            { step: at(3, 3), midi: 91, dur: 6, vel: 0.68 },
            { step: at(3, 12), midi: 95, dur: 6, vel: 0.72 }, // B6 supernova glint!
          ],
        },
        // Deep Void-Sub swelling into the Supermassive Finale!
        {
          voice: 'voidSub',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 44, dur: 18, vel: 0.76 },
            { step: at(1, 0), midi: 40, dur: 18, vel: 0.78 },
            { step: at(2, 0), midi: 36, dur: 18, vel: 0.84 },
            { step: at(3, 0), midi: 43, dur: 18, vel: 0.92 },
          ],
        },
      ],
      drums:
        'Z.................' +
        '..................' +
        'Z...........k.....' +
        '......t..T..C..TT.',
      drumsMinIntensity: 0,
      drumsGain: 0.78,
      combatDrums:
        'T.................' +
        '............t.....' +
        'T.....h.....s.....' +
        'T..t..S.tt..S.SS..',
      combatDrumsGain: 0.82,
    },

    // =========================================================================
    // VI. SUPERMASSIVE FINALE & ORBITAL RESET (Bars 33-40 | 8 bars | ~18.9s)
    // Interstellar-style Pipe Organ + Cosmic Pad + Choir + Violin + Horn + Pulsar Arp apotheosis,
    // dissolving cleanly on Bar 40 back into solo 9/8 Pulsar Starlight revolving into Bar 1!
    // =========================================================================
    supermassive: {
      id: 'supermassive',
      label: 'VI. SUPERMASSIVE FINALE',
      bars: 8,
      timpaniRoots: [36, 44, 40, 43, 36, 35, 43, 36],
      chords: [
        { step: at(0, 0), notes: [48, 55, 62, 63], dur: 18, vel: 0.74, voice: 'pipeOrgan' },
        { step: at(0, 0), notes: [60, 63, 67, 74], dur: 18, vel: 0.56, voice: 'choir' },
        { step: at(1, 0), notes: [44, 51, 55, 62], dur: 18, vel: 0.74, voice: 'pipeOrgan' },
        { step: at(2, 0), notes: [52, 59, 63, 68], dur: 18, vel: 0.76, voice: 'pipeOrgan' },
        { step: at(2, 0), notes: [64, 68, 71, 75], dur: 18, vel: 0.6, voice: 'choir' },
        { step: at(3, 0), notes: [43, 50, 55, 60], dur: 18, vel: 0.74, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [48, 55, 62, 63], dur: 18, vel: 0.78, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [60, 67, 74, 75], dur: 18, vel: 0.62, voice: 'choir' },
        { step: at(5, 0), notes: [47, 54, 58, 63], dur: 18, vel: 0.78, voice: 'pipeOrgan' },
        { step: at(6, 0), notes: [43, 50, 55, 59], dur: 18, vel: 0.8, voice: 'pipeOrgan' },
        { step: at(6, 0), notes: [59, 62, 67, 74], dur: 18, vel: 0.64, voice: 'choir' },
        // Bar 40 (Bar 7): lush Cm9 Cosmic Pad orbiting straight into Bar 1!
        { step: at(7, 0), notes: [48, 55, 62, 63], dur: 18, vel: 0.58, voice: 'cosmicPad' },
      ],
      layers: [
        // Rotating 9/8 Pulsar Arp carries seamlessly across Bar 40 -> Bar 1!
        {
          voice: 'pulsarArp',
          pan: -0.3,
          notes: build98Pattern(
            [...ORBIT_A_POOLS.slice(0, 6), ORBIT_A_POOLS[7], INTRO_POOLS[0]],
            PULSAR_98_PAT,
            PULSAR_98_VEL,
            2,
          ),
        },
        // Silvery Concert Harp across climax Bars 0-6
        {
          voice: 'concertHarp',
          pan: 0.34,
          notes: build98Pattern(
            [...ORBIT_A_POOLS.slice(0, 6), ORBIT_A_POOLS[7]],
            HARP_ORBIT_PAT,
            HARP_ORBIT_VEL,
            3,
          ),
        },
        {
          voice: 'voidSub',
          pan: 0,
          notes: [
            ...ORBIT_A_SUB.filter((n) => n.step < at(6, 0)),
            { step: at(6, 0), midi: 43, dur: 12, vel: 0.96 },
            { step: at(6, 12), midi: 38, dur: 6, vel: 0.88 },
            { step: at(7, 0), midi: 36, dur: 16, vel: 0.84 },
          ],
        },
        // Soaring Violin + Brass Horn apotheosis peaking at G6 -> Eb6 -> D6 -> C6!
        {
          voice: 'violin',
          pan: -0.14,
          notes: [
            ...ORBIT_A_MELODY.filter((n) => n.step < at(6, 0)),
            { step: at(6, 0), midi: 86, dur: 6, vel: 0.96 }, // D6
            { step: at(6, 6), midi: 83, dur: 6, vel: 0.94 }, // B5
            { step: at(6, 12), midi: 91, dur: 6, vel: 0.98 }, // G6 supernova zenith!
            { step: at(7, 0), midi: 84, dur: 10, vel: 0.84 }, // C6 resolves tenderly into starlight!
          ],
        },
        {
          voice: 'horn',
          pan: 0.16,
          notes: [
            { step: at(0, 0), midi: 60, dur: 12, vel: 0.88 },
            { step: at(0, 12), midi: 67, dur: 6, vel: 0.86 },
            { step: at(1, 0), midi: 68, dur: 12, vel: 0.88 },
            { step: at(1, 12), midi: 62, dur: 6, vel: 0.86 },
            { step: at(2, 0), midi: 64, dur: 12, vel: 0.92 },
            { step: at(2, 12), midi: 71, dur: 6, vel: 0.9 },
            { step: at(3, 0), midi: 67, dur: 18, vel: 0.88 },
            { step: at(4, 0), midi: 72, dur: 12, vel: 0.92 },
            { step: at(4, 12), midi: 74, dur: 6, vel: 0.92 },
            { step: at(5, 0), midi: 70, dur: 12, vel: 0.94 },
            { step: at(5, 12), midi: 66, dur: 6, vel: 0.88 },
            { step: at(6, 0), midi: 74, dur: 12, vel: 0.96 },
            { step: at(6, 12), midi: 71, dur: 6, vel: 0.94 },
            { step: at(7, 0), midi: 72, dur: 10, vel: 0.82 },
          ],
        },
        // Shimmering Ice-Chime bridge-back on Bar 40
        {
          voice: 'iceChime',
          pan: 0.36,
          notes: [
            { step: at(7, 6), midi: 86, dur: 6, vel: 0.6 },
            { step: at(7, 12), midi: 79, dur: 6, vel: 0.56 },
          ],
        },
      ],
      drums:
        'Z.....k.....k..h..' +
        'F.....k.....k..h..' +
        'Z.....k.....k..h..' +
        'F.....k..h..k.fh..' +
        'Z.....k.....k..h..' +
        'F.....k.....k..h..' +
        'Z.....k..h..C..f..' +
        'Z.....k.....k..h..',
      drumsMinIntensity: 0,
      drumsGain: 0.84,
      combatDrums:
        'T..h..S..t..S..h..' +
        'T..h..S..t..S.th..' +
        'T..h..S..t..S..h..' +
        'T..t..S.tt..S.SS..' +
        'T..h..S..t..S..h..' +
        'T..h..S..t..S.th..' +
        'T.tt..S.tt..S.SS..' +
        'T...........' + '......',
      combatDrumsGain: 0.94,
    },
  },
};
