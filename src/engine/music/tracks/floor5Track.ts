import { ChordEvent, ComposedTrack, NoteEvent } from '../types';

/** Helper: converts (bar 0-indexed, stepInBar 0..11 in 3/4 Glacial Waltz) to absolute section step. */
function at(bar: number, step: number): number {
  return bar * 12 + step;
}

/**
 * Generates a sweeping 12-step (3/4 = 4 + 4 + 4: ONE-two-three) concert harp / waltz pattern
 * across per-bar chord pools: [root, fifth, octRoot, third, ninth/highFifth].
 */
function build34Pattern(
  barPools: number[][],
  pattern: number[],
  velPattern: number[],
  dur = 2,
): NoteEvent[] {
  const out: NoteEvent[] = [];
  for (let bar = 0; bar < barPools.length; bar++) {
    const pool = barPools[bar];
    for (let s = 0; s < 12; s++) {
      const idx = pattern[s];
      if (idx < 0) continue;
      out.push({
        step: at(bar, s),
        midi: pool[idx % pool.length],
        dur,
        vel: velPattern[s] ?? 0.65,
      });
    }
  }
  return out;
}

// =========================================================================
// TRACK #6: DEPTH V — THE HOARFROST SANCTUM ("CATHEDRAL OF PERMAFROST")
// Key: B Minor / B Melodic-Dorian (with frosty Phrygian Cmaj7 & A# harmonic pull!)
// Meter: Crisp Gliding 3/4 Glacial Ice-Waltz (12 steps/bar: ONE-two-three) | 112 BPM | 60 Bars (~1:36 loop)
// Sonic Identity (Ethereal, Freezing, Refracted Ice-Crystal Cathedral!):
//   - Silvery Concert Harp sweeps, Razor-Crisp Glacial Ice-Chimes, Pitch-Tuned Arctic Wind,
//     Shattering Ice Shards ('I'), Winter Frost Shimmer ('V'), Glass Harp, Sweeping Violin,
//     Romantic Cello counterpoint & Frozen Glass Choir!
// =========================================================================

// Sweeping 3/4 Concert Harp arpeggio (gliding up on Beat 1->2->3 like skating on blue ice!)
const HARP_WALTZ_PAT = [0, -1, 1, -1, 2, -1, 3, -1, 4, -1, 3, 2];
const HARP_WALTZ_VEL = [0.84, 0, 0.64, 0, 0.72, 0, 0.68, 0, 0.78, 0, 0.62, 0.56];

// Classic crisp 3/4 Pizzicato Waltz accompaniment (ONE - two - three!)
const PIZZ_WALTZ_PAT = [0, -1, -1, -1, 2, -1, -1, -1, 3, -1, -1, -1];
const PIZZ_WALTZ_VEL = [0.82, 0, 0, 0, 0.64, 0, 0, 0, 0.6, 0, 0, 0];

// Frantic 16th-note Blizzard Harpsichord snow-squall spirals (Combat / Blizzard B-section!)
const SNOW_SQUALL_PAT = [0, 2, 3, 4, 3, 2, 1, 3, 4, 3, 2, 1];
const SNOW_SQUALL_VEL = [0.72, 0.52, 0.64, 0.76, 0.58, 0.54, 0.68, 0.56, 0.78, 0.6, 0.54, 0.5];

// Intro 8-bar pools: Bm9 -> Gmaj7 -> Em9 -> F#7sus4 -> Bm9 -> Gmaj7 -> Em9 -> F#7
const FROST_INTRO_POOLS: number[][] = [
  [59, 66, 71, 74, 73], // 0: Bm9 (B3 F#4 B4 D5 C#5)
  [55, 62, 67, 71, 78], // 1: Gmaj7 (G3 D4 G4 B4 F#5)
  [52, 59, 64, 67, 78], // 2: Em9
  [54, 61, 66, 71, 73], // 3: F#7sus4
  [59, 66, 71, 74, 73], // 4: Bm9
  [55, 62, 67, 71, 78], // 5: Gmaj7
  [52, 59, 64, 67, 74], // 6: Em7
  [54, 61, 66, 70, 73], // 7: F#7 (A#4 icy leading tone!)
];

// Main 8-bar Glacial Waltz progression:
// Bm9 -> Gmaj7 -> Em9 -> F#7 -> Bm9 -> Cmaj7 (frosty Phrygian bII!) -> Em/G -> F#7(b9)
const WALTZ_A_POOLS: number[][] = [
  [59, 66, 71, 74, 73], // 0: Bm9
  [55, 62, 67, 71, 78], // 1: Gmaj7
  [52, 59, 64, 67, 78], // 2: Em9
  [54, 61, 66, 70, 73], // 3: F#7
  [59, 66, 71, 74, 73], // 4: Bm9
  [60, 67, 71, 76, 79], // 5: Cmaj7 (shimmering frozen bII!)
  [55, 64, 67, 71, 76], // 6: Em/G
  [54, 61, 67, 70, 73], // 7: F#7(b9)
];

// Graceful 3/4 Contrabass waltz foundation (ONE on 0, light lift on 8!)
const WALTZ_A_BASS: NoteEvent[] = [
  { step: at(0, 0), midi: 47, dur: 6, vel: 0.84 },
  { step: at(0, 8), midi: 42, dur: 4, vel: 0.64 },
  { step: at(1, 0), midi: 43, dur: 6, vel: 0.84 },
  { step: at(1, 8), midi: 38, dur: 4, vel: 0.64 },
  { step: at(2, 0), midi: 40, dur: 6, vel: 0.84 },
  { step: at(2, 8), midi: 47, dur: 4, vel: 0.66 },
  { step: at(3, 0), midi: 42, dur: 6, vel: 0.86 },
  { step: at(3, 8), midi: 46, dur: 4, vel: 0.7 }, // A#2!
  { step: at(4, 0), midi: 47, dur: 6, vel: 0.86 },
  { step: at(4, 8), midi: 42, dur: 4, vel: 0.66 },
  { step: at(5, 0), midi: 48, dur: 6, vel: 0.88 }, // C3 frosty bII!
  { step: at(5, 8), midi: 43, dur: 4, vel: 0.68 },
  { step: at(6, 0), midi: 43, dur: 6, vel: 0.84 },
  { step: at(6, 8), midi: 40, dur: 4, vel: 0.66 },
  { step: at(7, 0), midi: 42, dur: 6, vel: 0.88 },
  { step: at(7, 8), midi: 46, dur: 4, vel: 0.72 },
];

// Haunting, delicate 3/4 Hoarfrost Waltz Theme (Ice-Chime & Celesta in II; Sweeping Violin in III & VI!)
const WALTZ_A_MELODY: NoteEvent[] = [
  // Bar 0 (Bm9): F#5 -> D5 -> B4 -> C#5
  { step: at(0, 0), midi: 78, dur: 6, vel: 0.86 },
  { step: at(0, 6), midi: 74, dur: 2, vel: 0.76 },
  { step: at(0, 8), midi: 71, dur: 2, vel: 0.74 },
  { step: at(0, 10), midi: 73, dur: 2, vel: 0.78 },
  // Bar 1 (Gmaj7): D5(hold) -> B4 -> F#5
  { step: at(1, 0), midi: 74, dur: 6, vel: 0.86 },
  { step: at(1, 6), midi: 71, dur: 2, vel: 0.74 },
  { step: at(1, 8), midi: 78, dur: 4, vel: 0.88 },
  // Bar 2 (Em9): G5 -> F#5 -> E5 -> B4
  { step: at(2, 0), midi: 79, dur: 4, vel: 0.88 },
  { step: at(2, 4), midi: 78, dur: 4, vel: 0.84 },
  { step: at(2, 8), midi: 76, dur: 2, vel: 0.8 },
  { step: at(2, 10), midi: 71, dur: 2, vel: 0.76 },
  // Bar 3 (F#7): C#5(hold) -> A#4 -> F#5
  { step: at(3, 0), midi: 73, dur: 6, vel: 0.86 },
  { step: at(3, 6), midi: 70, dur: 2, vel: 0.8 },
  { step: at(3, 8), midi: 78, dur: 4, vel: 0.88 },
  // Bar 4 (Bm9): B5 -> A5 -> F#5 -> D5
  { step: at(4, 0), midi: 83, dur: 4, vel: 0.92 }, // B5 crystalline gleam!
  { step: at(4, 4), midi: 81, dur: 4, vel: 0.86 },
  { step: at(4, 8), midi: 78, dur: 2, vel: 0.84 },
  { step: at(4, 10), midi: 74, dur: 2, vel: 0.78 },
  // Bar 5 (Cmaj7 frosty bII!): G5(hold) -> E5 -> C6 -> B5!
  { step: at(5, 0), midi: 79, dur: 4, vel: 0.9 },
  { step: at(5, 4), midi: 76, dur: 2, vel: 0.82 },
  { step: at(5, 6), midi: 84, dur: 4, vel: 0.94 }, // C6 frost flash!
  { step: at(5, 10), midi: 83, dur: 2, vel: 0.88 },
  // Bar 6 (Em/G): B5 -> G5 -> E5 -> D5
  { step: at(6, 0), midi: 83, dur: 4, vel: 0.88 },
  { step: at(6, 4), midi: 79, dur: 4, vel: 0.84 },
  { step: at(6, 8), midi: 76, dur: 2, vel: 0.8 },
  { step: at(6, 10), midi: 74, dur: 2, vel: 0.78 },
  // Bar 7 (F#7b9): C#5 -> E5 -> G5 -> F#5!
  { step: at(7, 0), midi: 73, dur: 4, vel: 0.88 },
  { step: at(7, 4), midi: 76, dur: 2, vel: 0.84 },
  { step: at(7, 6), midi: 79, dur: 2, vel: 0.86 },
  { step: at(7, 8), midi: 78, dur: 4, vel: 0.9 },
];

// Section IV ("Blizzard of Shards") 12-bar swirling whiteout storm progression:
// Em -> Cmaj7 -> Am9 -> B7 -> Gmaj7 -> F#m7 -> C#°7 -> F#7 -> Gmaj7 -> Em -> C#°7 -> F#7
const BLIZZARD_POOLS: number[][] = [
  [52, 59, 64, 67, 76], // 0: Em
  [48, 55, 60, 64, 71], // 1: Cmaj7
  [45, 52, 57, 60, 71], // 2: Am9
  [47, 54, 59, 63, 66], // 3: B7
  [55, 62, 67, 71, 78], // 4: Gmaj7
  [54, 61, 66, 69, 73], // 5: F#m7
  [49, 55, 58, 64, 67], // 6: C#°7 (glacial ice-crack diminished!)
  [54, 61, 66, 70, 73], // 7: F#7
  [55, 62, 67, 71, 78], // 8: Gmaj7
  [52, 59, 64, 67, 74], // 9: Em7
  [49, 55, 58, 64, 70], // 10: C#°7
  [54, 61, 66, 70, 76], // 11: F#7
];

const BLIZZARD_CHORDS: ChordEvent[] = [
  { step: at(0, 0), notes: [52, 59, 64, 67], dur: 24, vel: 0.62, voice: 'arcticWind', pan: -0.35 },
  { step: at(2, 0), notes: [45, 52, 57, 60], dur: 24, vel: 0.65, voice: 'arcticWind', pan: 0.35 },
  { step: at(4, 0), notes: [55, 62, 67, 71], dur: 24, vel: 0.66, voice: 'choir' },
  { step: at(6, 0), notes: [49, 55, 58, 64], dur: 12, vel: 0.64, voice: 'choir' },
  { step: at(7, 0), notes: [54, 61, 66, 70], dur: 12, vel: 0.68, voice: 'choir' },
  { step: at(8, 0), notes: [55, 62, 67, 71], dur: 24, vel: 0.68, voice: 'arcticWind', pan: -0.28 },
  { step: at(10, 0), notes: [49, 55, 58, 64], dur: 12, vel: 0.68, voice: 'choir' },
  { step: at(11, 0), notes: [54, 61, 66, 70], dur: 12, vel: 0.72, voice: 'choir' },
];

export const FLOOR5_TRACK: ComposedTrack = {
  id: 'floor5',
  title: 'CATHEDRAL OF PERMAFROST',
  subtitle: 'Depth V: Hoarfrost Sanctum — 3/4 B Minor Glacial Ice-Waltz',
  bpm: 112,
  stepsPerBar: 12, // Crisp gliding 3/4 Glacial Waltz (ONE-two-three)!
  swing: 0,
  arrangement: ['frost', 'waltz', 'prism', 'blizzard', 'reliquary', 'apotheosis'],
  loopStartIndex: 0,
  sections: {
    // =========================================================================
    // I. FROST ON THE GLASS (Bars 1-8 | 8 bars | ~12.9s)
    // Howling Arctic Wind + Silvery Concert Harp 3/4 sweeps + Razor-Crisp Ice-Chimes
    // =========================================================================
    frost: {
      id: 'frost',
      label: 'I. FROST ON THE GLASS',
      bars: 8,
      timpaniRoots: [47, 43, 40, 42, 47, 43, 40, 42],
      chords: [
        { step: at(0, 0), notes: [59, 66, 71], dur: 24, vel: 0.56, voice: 'arcticWind', pan: -0.3 },
        { step: at(2, 0), notes: [52, 59, 64], dur: 24, vel: 0.56, voice: 'arcticWind', pan: 0.3 },
        { step: at(4, 0), notes: [59, 66, 71, 74], dur: 24, vel: 0.54, voice: 'glassHarp' },
        { step: at(6, 0), notes: [52, 59, 64, 67], dur: 12, vel: 0.54, voice: 'glassHarp' },
        { step: at(7, 0), notes: [54, 61, 66, 70], dur: 12, vel: 0.58, voice: 'glassHarp' },
      ],
      layers: [
        // Luminous silvery Concert Harp gliding through the 3/4 waltz!
        {
          voice: 'concertHarp',
          pan: -0.26,
          notes: build34Pattern(FROST_INTRO_POOLS, HARP_WALTZ_PAT, HARP_WALTZ_VEL, 3),
        },
        // High prism Ice-Chime crystals sparkling over the frozen nave
        {
          voice: 'iceChime',
          pan: 0.34,
          notes: [
            { step: at(0, 0), midi: 83, dur: 6, vel: 0.68 },
            { step: at(0, 8), midi: 78, dur: 4, vel: 0.6 },
            { step: at(1, 0), midi: 86, dur: 6, vel: 0.7 },
            { step: at(1, 8), midi: 83, dur: 4, vel: 0.62 },
            { step: at(2, 0), midi: 88, dur: 6, vel: 0.7 },
            { step: at(2, 8), midi: 86, dur: 4, vel: 0.62 },
            { step: at(3, 0), midi: 85, dur: 8, vel: 0.68 },
            { step: at(4, 0), midi: 83, dur: 6, vel: 0.72 },
            { step: at(4, 8), midi: 85, dur: 4, vel: 0.66 },
            { step: at(5, 0), midi: 86, dur: 6, vel: 0.74 },
            { step: at(5, 8), midi: 90, dur: 4, vel: 0.72 }, // F#6 icicle glint!
            { step: at(6, 0), midi: 88, dur: 6, vel: 0.72 },
            { step: at(6, 8), midi: 83, dur: 4, vel: 0.66 },
            { step: at(7, 0), midi: 82, dur: 6, vel: 0.74 }, // A#5!
            { step: at(7, 8), midi: 85, dur: 4, vel: 0.76 },
          ],
        },
        // Gentle Contrabass entering on Bars 4-7
        {
          voice: 'contrabass',
          pan: 0,
          notes: [
            { step: at(4, 0), midi: 47, dur: 8, vel: 0.74 },
            { step: at(5, 0), midi: 43, dur: 8, vel: 0.74 },
            { step: at(6, 0), midi: 40, dur: 8, vel: 0.76 },
            { step: at(7, 0), midi: 42, dur: 8, vel: 0.8 },
          ],
        },
        // Adaptive Combat Harpsichord snow-squall right from the start!
        {
          voice: 'harpsichord',
          pan: 0.36,
          minIntensity: 0.3,
          notes: build34Pattern(FROST_INTRO_POOLS, SNOW_SQUALL_PAT, SNOW_SQUALL_VEL, 2),
        },
      ],
      drums:
        'I...V...V...' +
        '....V...V...' +
        '....V...V...' +
        'I...V...V...' +
        'F...V...V...' +
        'F...V...V...' +
        'F...V...V...' +
        'I...V...V.f.',
      drumsMinIntensity: 0,
      drumsGain: 0.68,
      combatDrums:
        'T...s...s...' +
        'T...s...s.t.' +
        'T...s...s...' +
        'T..tS...S.t.' +
        'T...S...S...' +
        'T..hS...S.t.' +
        'T...S...S...' +
        'T.t.S.t.S.SS',
      combatDrumsGain: 0.8,
    },

    // =========================================================================
    // II. WALTZ OF THE RIME SPECTER (Bars 9-16 | 8 bars | ~12.9s)
    // Graceful 3/4 Concert Harp + Pizzicato waltz under crystalline Ice-Chime & Celesta duet!
    // =========================================================================
    waltz: {
      id: 'waltz',
      label: 'II. WALTZ OF THE RIME SPECTER',
      bars: 8,
      timpaniRoots: [47, 43, 40, 42, 47, 48, 43, 42],
      chords: [
        { step: at(0, 0), notes: [59, 66, 71], dur: 12, vel: 0.42, voice: 'glassHarp' },
        { step: at(1, 0), notes: [55, 62, 67], dur: 12, vel: 0.42, voice: 'glassHarp' },
        { step: at(2, 0), notes: [52, 59, 64], dur: 12, vel: 0.44, voice: 'glassHarp' },
        { step: at(3, 0), notes: [54, 61, 70], dur: 12, vel: 0.46, voice: 'glassHarp' },
        { step: at(4, 0), notes: [59, 66, 71], dur: 12, vel: 0.46, voice: 'glassHarp' },
        { step: at(5, 0), notes: [60, 67, 71], dur: 12, vel: 0.5, voice: 'glassHarp' },
        { step: at(6, 0), notes: [55, 64, 67], dur: 12, vel: 0.46, voice: 'glassHarp' },
        { step: at(7, 0), notes: [54, 61, 70], dur: 12, vel: 0.5, voice: 'glassHarp' },
      ],
      layers: [
        {
          voice: 'concertHarp',
          pan: -0.28,
          notes: build34Pattern(WALTZ_A_POOLS, HARP_WALTZ_PAT, HARP_WALTZ_VEL, 3),
        },
        {
          voice: 'pizzicato',
          pan: 0.24,
          notes: build34Pattern(WALTZ_A_POOLS, PIZZ_WALTZ_PAT, PIZZ_WALTZ_VEL, 2),
        },
        {
          voice: 'contrabass',
          pan: 0,
          notes: WALTZ_A_BASS,
        },
        // Sparkling Ice-Chime + warm Celesta doubling the haunting Glacial Waltz theme!
        {
          voice: 'iceChime',
          pan: 0.16,
          notes: WALTZ_A_MELODY,
        },
        {
          voice: 'celesta',
          pan: -0.16,
          notes: WALTZ_A_MELODY.map((n) => ({ ...n, vel: (n.vel ?? 0.8) * 0.72 })),
        },
        // Combat layers: Snow-squall Harpsichord + soaring Violin echo!
        {
          voice: 'harpsichord',
          pan: 0.36,
          minIntensity: 0.25,
          notes: build34Pattern(WALTZ_A_POOLS, SNOW_SQUALL_PAT, SNOW_SQUALL_VEL, 2),
        },
        {
          voice: 'violin',
          pan: -0.18,
          minIntensity: 0.4,
          notes: WALTZ_A_MELODY,
        },
      ],
      drums:
        'F...V...V...' +
        'F...V...V...' +
        'F...V...V...' +
        'I...V...V.f.' +
        'F...V...V...' +
        'I...V...V...' +
        'F...V...V...' +
        'I...V...V.ff',
      drumsMinIntensity: 0,
      drumsGain: 0.72,
      combatDrums:
        'T..hS...S...' +
        'T..hS...S.t.' +
        'T..hS...S...' +
        'T.t.S...S.t.' +
        'T..hS...S...' +
        'T..hS...S.t.' +
        'T..hS...S...' +
        'T.t.S.t.S.SS',
      combatDrumsGain: 0.88,
    },

    // =========================================================================
    // III. THE PRISM NAVE (Bars 17-24 | 8 bars | ~12.9s)
    // Sweeping Violin takes the Frozen Waltz + Romantic Cello counterpoint + Glass Choir halo!
    // =========================================================================
    prism: {
      id: 'prism',
      label: 'III. THE PRISM NAVE',
      bars: 8,
      timpaniRoots: [47, 43, 40, 42, 47, 48, 43, 42],
      chords: [
        { step: at(0, 0), notes: [59, 66, 71, 74], dur: 12, vel: 0.54, voice: 'choir' },
        { step: at(1, 0), notes: [55, 62, 67, 71], dur: 12, vel: 0.54, voice: 'choir' },
        { step: at(2, 0), notes: [52, 59, 64, 67], dur: 12, vel: 0.56, voice: 'choir' },
        { step: at(3, 0), notes: [54, 61, 66, 70], dur: 12, vel: 0.6, voice: 'choir' },
        { step: at(4, 0), notes: [59, 66, 71, 74], dur: 12, vel: 0.58, voice: 'choir' },
        { step: at(5, 0), notes: [60, 67, 71, 76], dur: 12, vel: 0.64, voice: 'choir' },
        { step: at(6, 0), notes: [55, 64, 67, 71], dur: 12, vel: 0.58, voice: 'choir' },
        { step: at(7, 0), notes: [54, 61, 67, 70], dur: 12, vel: 0.64, voice: 'choir' },
        { step: at(0, 0), notes: [71, 78, 83], dur: 24, vel: 0.44, voice: 'arcticWind', pan: 0.32 },
        { step: at(4, 0), notes: [71, 76, 83], dur: 24, vel: 0.48, voice: 'arcticWind', pan: -0.32 },
      ],
      layers: [
        {
          voice: 'concertHarp',
          pan: -0.32,
          notes: build34Pattern(WALTZ_A_POOLS, HARP_WALTZ_PAT, HARP_WALTZ_VEL, 3),
        },
        {
          voice: 'contrabass',
          pan: 0,
          notes: WALTZ_A_BASS,
        },
        // Soaring Violin sweeping gracefully across the frozen cathedral nave!
        {
          voice: 'violin',
          pan: -0.14,
          notes: WALTZ_A_MELODY,
        },
        // Romantic, expressive Cello countermelody gliding below Violin!
        {
          voice: 'cello',
          pan: 0.22,
          notes: [
            { step: at(0, 0), midi: 62, dur: 8, vel: 0.78 }, // D4
            { step: at(0, 8), midi: 66, dur: 4, vel: 0.76 }, // F#4
            { step: at(1, 0), midi: 67, dur: 8, vel: 0.8 }, // G4
            { step: at(1, 8), midi: 62, dur: 4, vel: 0.74 },
            { step: at(2, 0), midi: 64, dur: 8, vel: 0.8 }, // E4
            { step: at(2, 8), midi: 59, dur: 4, vel: 0.74 },
            { step: at(3, 0), midi: 61, dur: 6, vel: 0.8 }, // C#4
            { step: at(3, 6), midi: 64, dur: 2, vel: 0.76 },
            { step: at(3, 8), midi: 66, dur: 4, vel: 0.82 },
            { step: at(4, 0), midi: 62, dur: 8, vel: 0.82 },
            { step: at(4, 8), midi: 66, dur: 4, vel: 0.8 },
            { step: at(5, 0), midi: 67, dur: 8, vel: 0.86 }, // Cmaj7 bII warmth!
            { step: at(5, 8), midi: 71, dur: 4, vel: 0.84 },
            { step: at(6, 0), midi: 67, dur: 8, vel: 0.82 },
            { step: at(6, 8), midi: 64, dur: 4, vel: 0.78 },
            { step: at(7, 0), midi: 66, dur: 6, vel: 0.84 },
            { step: at(7, 6), midi: 64, dur: 2, vel: 0.8 },
            { step: at(7, 8), midi: 61, dur: 4, vel: 0.82 },
          ],
        },
        // Delicate high Ice-Chime accents refracting on beat 1 & 3
        {
          voice: 'iceChime',
          pan: 0.36,
          notes: [
            { step: at(0, 8), midi: 86, dur: 4, vel: 0.62 },
            { step: at(1, 8), midi: 90, dur: 4, vel: 0.66 },
            { step: at(3, 8), midi: 85, dur: 4, vel: 0.66 },
            { step: at(5, 6), midi: 91, dur: 6, vel: 0.7 }, // G6 frost sparkle!
            { step: at(7, 8), midi: 82, dur: 4, vel: 0.68 },
          ],
        },
        // Combat Brass Horn majesty
        {
          voice: 'horn',
          pan: 0.16,
          minIntensity: 0.35,
          notes: [
            { step: at(0, 0), midi: 59, dur: 8, vel: 0.8 },
            { step: at(1, 0), midi: 62, dur: 8, vel: 0.8 },
            { step: at(2, 0), midi: 64, dur: 8, vel: 0.82 },
            { step: at(3, 0), midi: 66, dur: 8, vel: 0.84 },
            { step: at(4, 0), midi: 71, dur: 8, vel: 0.86 },
            { step: at(5, 0), midi: 72, dur: 8, vel: 0.88 },
            { step: at(6, 0), midi: 67, dur: 8, vel: 0.84 },
            { step: at(7, 0), midi: 66, dur: 12, vel: 0.88 },
          ],
        },
      ],
      drums:
        'F...V...V...' +
        'F...V...V...' +
        'F...V...V...' +
        'I...V...V.f.' +
        'F...V...V...' +
        'I...V...V...' +
        'F...V...V...' +
        'I...V...C...',
      drumsMinIntensity: 0,
      drumsGain: 0.76,
      combatDrums:
        'T..hS...S...' +
        'T..hS...S.t.' +
        'T..hS...S...' +
        'T.t.S...S.t.' +
        'T..hS...S...' +
        'T..hS...S.t.' +
        'T..hS...S...' +
        'T.t.S.t.S.SS',
      combatDrumsGain: 0.9,
    },

    // =========================================================================
    // IV. BLIZZARD OF SHARDS (Bars 25-36 | 12 bars | ~19.3s)
    // Fierce swirling 3/4 Whiteout Storm! Frantic Harpsichord snow-squall spirals,
    // slashing Violin & shattering Ice Shards ('I') over howling Arctic Wind!
    // =========================================================================
    blizzard: {
      id: 'blizzard',
      label: 'IV. BLIZZARD OF SHARDS',
      bars: 12,
      timpaniRoots: [40, 48, 45, 47, 43, 42, 37, 42, 43, 40, 37, 42],
      chords: BLIZZARD_CHORDS,
      layers: [
        // Swirling 16th-note Harpsichord snow-squall!
        {
          voice: 'harpsichord',
          pan: 0.34,
          notes: build34Pattern(BLIZZARD_POOLS, SNOW_SQUALL_PAT, SNOW_SQUALL_VEL, 2),
        },
        // Concert Harp driving left-panned storm chords
        {
          voice: 'concertHarp',
          pan: -0.34,
          notes: build34Pattern(BLIZZARD_POOLS, HARP_WALTZ_PAT, HARP_WALTZ_VEL, 2),
        },
        // Driving 3/4 storm Contrabass
        {
          voice: 'contrabass',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 40, dur: 4, vel: 0.9 },
            { step: at(0, 4), midi: 47, dur: 4, vel: 0.76 },
            { step: at(0, 8), midi: 40, dur: 4, vel: 0.82 },
            { step: at(1, 0), midi: 48, dur: 4, vel: 0.9 },
            { step: at(1, 4), midi: 43, dur: 4, vel: 0.76 },
            { step: at(1, 8), midi: 48, dur: 4, vel: 0.82 },
            { step: at(2, 0), midi: 45, dur: 4, vel: 0.9 },
            { step: at(2, 4), midi: 40, dur: 4, vel: 0.76 },
            { step: at(2, 8), midi: 45, dur: 4, vel: 0.82 },
            { step: at(3, 0), midi: 47, dur: 4, vel: 0.92 },
            { step: at(3, 4), midi: 39, dur: 4, vel: 0.82 }, // D#2!
            { step: at(3, 8), midi: 42, dur: 4, vel: 0.84 },
            { step: at(4, 0), midi: 43, dur: 4, vel: 0.9 },
            { step: at(4, 4), midi: 38, dur: 4, vel: 0.78 },
            { step: at(4, 8), midi: 43, dur: 4, vel: 0.82 },
            { step: at(5, 0), midi: 42, dur: 4, vel: 0.9 },
            { step: at(5, 4), midi: 37, dur: 4, vel: 0.78 },
            { step: at(5, 8), midi: 42, dur: 4, vel: 0.82 },
            { step: at(6, 0), midi: 37, dur: 4, vel: 0.94 }, // C#2 diminished!
            { step: at(6, 4), midi: 43, dur: 4, vel: 0.86 }, // Tritone G2!
            { step: at(6, 8), midi: 40, dur: 4, vel: 0.84 },
            { step: at(7, 0), midi: 42, dur: 4, vel: 0.94 },
            { step: at(7, 4), midi: 46, dur: 4, vel: 0.86 },
            { step: at(7, 8), midi: 42, dur: 4, vel: 0.86 },
            { step: at(8, 0), midi: 43, dur: 4, vel: 0.92 },
            { step: at(8, 4), midi: 47, dur: 4, vel: 0.8 },
            { step: at(8, 8), midi: 43, dur: 4, vel: 0.84 },
            { step: at(9, 0), midi: 40, dur: 4, vel: 0.92 },
            { step: at(9, 4), midi: 43, dur: 4, vel: 0.8 },
            { step: at(9, 8), midi: 40, dur: 4, vel: 0.84 },
            { step: at(10, 0), midi: 37, dur: 4, vel: 0.94 },
            { step: at(10, 4), midi: 43, dur: 4, vel: 0.88 },
            { step: at(10, 8), midi: 46, dur: 4, vel: 0.88 },
            { step: at(11, 0), midi: 42, dur: 6, vel: 0.96 },
            { step: at(11, 6), midi: 46, dur: 6, vel: 0.92 },
          ],
        },
        // Urgent slashing Violin flying through the blizzard!
        {
          voice: 'violin',
          pan: -0.18,
          notes: [
            { step: at(0, 0), midi: 76, dur: 4, vel: 0.9 },
            { step: at(0, 4), midi: 79, dur: 4, vel: 0.92 },
            { step: at(0, 8), midi: 83, dur: 4, vel: 0.94 },
            { step: at(1, 0), midi: 84, dur: 6, vel: 0.94 },
            { step: at(1, 6), midi: 83, dur: 2, vel: 0.86 },
            { step: at(1, 8), midi: 79, dur: 4, vel: 0.88 },
            { step: at(2, 0), midi: 81, dur: 4, vel: 0.92 },
            { step: at(2, 4), midi: 79, dur: 4, vel: 0.88 },
            { step: at(2, 8), midi: 76, dur: 4, vel: 0.86 },
            { step: at(3, 0), midi: 75, dur: 6, vel: 0.92 }, // D#5!
            { step: at(3, 6), midi: 78, dur: 2, vel: 0.88 },
            { step: at(3, 8), midi: 83, dur: 4, vel: 0.94 },
            { step: at(4, 0), midi: 86, dur: 6, vel: 0.94 }, // D6!
            { step: at(4, 6), midi: 83, dur: 2, vel: 0.88 },
            { step: at(4, 8), midi: 79, dur: 4, vel: 0.88 },
            { step: at(5, 0), midi: 81, dur: 6, vel: 0.92 }, // A5
            { step: at(5, 6), midi: 78, dur: 2, vel: 0.86 },
            { step: at(5, 8), midi: 73, dur: 4, vel: 0.86 },
            { step: at(6, 0), midi: 79, dur: 4, vel: 0.94 }, // G5
            { step: at(6, 4), midi: 76, dur: 4, vel: 0.9 },
            { step: at(6, 8), midi: 73, dur: 4, vel: 0.9 },
            { step: at(7, 0), midi: 78, dur: 6, vel: 0.92 },
            { step: at(7, 6), midi: 82, dur: 6, vel: 0.94 }, // A#5!
            { step: at(8, 0), midi: 83, dur: 4, vel: 0.94 },
            { step: at(8, 4), midi: 86, dur: 4, vel: 0.96 },
            { step: at(8, 8), midi: 90, dur: 4, vel: 0.96 }, // F#6 blizzard zenith!
            { step: at(9, 0), midi: 88, dur: 6, vel: 0.94 }, // E6
            { step: at(9, 6), midi: 86, dur: 2, vel: 0.88 },
            { step: at(9, 8), midi: 83, dur: 4, vel: 0.9 },
            { step: at(10, 0), midi: 85, dur: 4, vel: 0.94 }, // C#6
            { step: at(10, 4), midi: 82, dur: 4, vel: 0.92 }, // A#5
            { step: at(10, 8), midi: 79, dur: 4, vel: 0.9 }, // G5
            { step: at(11, 0), midi: 78, dur: 12, vel: 0.92 }, // F#5 drops into frozen stillness!
          ],
        },
        // Refracted Ice-Chime flashes on storm accents
        {
          voice: 'iceChime',
          pan: 0.28,
          notes: [
            { step: at(0, 0), midi: 88, dur: 4, vel: 0.68 },
            { step: at(3, 0), midi: 87, dur: 4, vel: 0.72 },
            { step: at(6, 0), midi: 91, dur: 4, vel: 0.74 },
            { step: at(8, 0), midi: 90, dur: 4, vel: 0.74 },
            { step: at(10, 0), midi: 85, dur: 4, vel: 0.76 },
            { step: at(11, 0), midi: 90, dur: 8, vel: 0.78 },
          ],
        },
      ],
      drums:
        'I...V...V...' +
        'F...V...V...' +
        'F...V...V...' +
        'I...V...V.f.' +
        'I...V...V...' +
        'F...V...V...' +
        'I...V...I...' +
        'F...V...V.f.' +
        'I...V...V...' +
        'F...V...V...' +
        'I...I...I...' +
        'F...V...C...',
      drumsMinIntensity: 0,
      drumsGain: 0.82,
      combatDrums:
        'T..hS...S...' +
        'T..hS...S.t.' +
        'T..hS...S...' +
        'T.t.S...S.t.' +
        'T..hS...S...' +
        'T..hS...S.t.' +
        'T.t.S.t.S.t.' +
        'T.t.S...S.SS' +
        'T..hS...S...' +
        'T..hS...S.t.' +
        'T.t.S.t.S.t.' +
        'T.t.S.t.S.SS',
      combatDrumsGain: 0.92,
    },

    // =========================================================================
    // V. THE FROZEN RELIQUARY (Bars 37-44 | 8 bars | ~12.9s)
    // Sudden crystalline tomb stillness: Lone Cathedral Bell Toll + Glass Harp shimmer
    // + Fragile Ice-Chime music-box + Arctic Wind sigh + Warm Cello lifting into the Finale!
    // =========================================================================
    reliquary: {
      id: 'reliquary',
      label: 'V. THE FROZEN RELIQUARY',
      bars: 8,
      timpaniRoots: [43, 42, 40, 38, 48, 47, 37, 42],
      chords: [
        { step: at(0, 0), notes: [55, 62, 66, 73], dur: 12, vel: 0.58, voice: 'glassHarp' }, // Gmaj7#11 luminous ice!
        { step: at(1, 0), notes: [54, 61, 66, 69], dur: 12, vel: 0.56, voice: 'glassHarp' }, // F#m7
        { step: at(2, 0), notes: [52, 59, 64, 66], dur: 12, vel: 0.56, voice: 'glassHarp' }, // Em9
        { step: at(3, 0), notes: [50, 57, 61, 66], dur: 12, vel: 0.58, voice: 'glassHarp' }, // Dmaj7
        { step: at(4, 0), notes: [48, 55, 59, 64], dur: 12, vel: 0.58, voice: 'glassHarp' }, // Cmaj7
        { step: at(5, 0), notes: [50, 59, 66, 71], dur: 12, vel: 0.6, voice: 'choir' }, // Bm/D
        { step: at(6, 0), notes: [49, 55, 59, 64], dur: 12, vel: 0.62, voice: 'choir' }, // C#ø7
        { step: at(7, 0), notes: [54, 61, 66, 70], dur: 12, vel: 0.68, voice: 'choir' }, // F#7 launch!
        { step: at(0, 0), notes: [66, 73, 78], dur: 24, vel: 0.48, voice: 'arcticWind', pan: -0.36 },
        { step: at(4, 0), notes: [64, 71, 76], dur: 24, vel: 0.5, voice: 'arcticWind', pan: 0.36 },
      ],
      layers: [
        // Fragile solo Ice-Chime music-box dripping softly inside the reliquary
        {
          voice: 'iceChime',
          pan: 0.3,
          notes: [
            { step: at(0, 0), midi: 85, dur: 6, vel: 0.64 }, // C#6 (#11 sparkle!)
            { step: at(0, 8), midi: 83, dur: 4, vel: 0.58 },
            { step: at(1, 0), midi: 81, dur: 6, vel: 0.62 },
            { step: at(1, 8), midi: 78, dur: 4, vel: 0.58 },
            { step: at(2, 0), midi: 79, dur: 6, vel: 0.64 },
            { step: at(2, 8), midi: 78, dur: 4, vel: 0.58 },
            { step: at(3, 0), midi: 78, dur: 6, vel: 0.64 },
            { step: at(3, 8), midi: 74, dur: 4, vel: 0.6 },
            { step: at(4, 0), midi: 76, dur: 6, vel: 0.66 },
            { step: at(4, 8), midi: 79, dur: 4, vel: 0.64 },
            { step: at(5, 0), midi: 83, dur: 6, vel: 0.7 },
            { step: at(5, 8), midi: 78, dur: 4, vel: 0.66 },
            { step: at(6, 0), midi: 79, dur: 6, vel: 0.72 },
            { step: at(6, 8), midi: 83, dur: 4, vel: 0.72 },
            { step: at(7, 0), midi: 85, dur: 6, vel: 0.76 },
            { step: at(7, 8), midi: 82, dur: 4, vel: 0.78 },
          ],
        },
        // Warm melancholic Cello rising slowly out of the frost across Bars 4-7!
        {
          voice: 'cello',
          pan: -0.14,
          notes: [
            { step: at(0, 0), midi: 43, dur: 12, vel: 0.58 },
            { step: at(1, 0), midi: 42, dur: 12, vel: 0.58 },
            { step: at(2, 0), midi: 40, dur: 12, vel: 0.6 },
            { step: at(3, 0), midi: 38, dur: 12, vel: 0.62 },
            { step: at(4, 0), midi: 60, dur: 8, vel: 0.72 },
            { step: at(4, 8), midi: 64, dur: 4, vel: 0.74 },
            { step: at(5, 0), midi: 66, dur: 8, vel: 0.78 },
            { step: at(5, 8), midi: 62, dur: 4, vel: 0.76 },
            { step: at(6, 0), midi: 64, dur: 8, vel: 0.8 },
            { step: at(6, 8), midi: 67, dur: 4, vel: 0.82 },
            { step: at(7, 0), midi: 66, dur: 6, vel: 0.84 },
            { step: at(7, 6), midi: 70, dur: 6, vel: 0.88 },
          ],
        },
        // Concert Harp waking back up softly on Bars 6-7
        {
          voice: 'concertHarp',
          pan: -0.28,
          notes: build34Pattern(
            [
              [49, 55, 59, 64, 67],
              [54, 61, 66, 70, 73],
            ],
            HARP_WALTZ_PAT,
            HARP_WALTZ_VEL,
            3,
          ).map((n) => ({ ...n, step: n.step + at(6, 0) })),
        },
      ],
      drums:
        'B...........' +
        '............' +
        '....V.......' +
        '............' +
        'I...........' +
        '....V...V...' +
        'F...V...V...' +
        'I...V...C.TT',
      drumsMinIntensity: 0,
      drumsGain: 0.7,
      combatDrums:
        'T...........' +
        '........t...' +
        'T...........' +
        '........s...' +
        'T...s.......' +
        'T...s...t...' +
        'T..hS...S...' +
        'T.t.S.t.S.SS',
      combatDrumsGain: 0.78,
    },

    // =========================================================================
    // VI. APOTHEOSIS OF ICE & FROST DISSOLVE (Bars 45-60 | 16 bars | ~25.7s)
    // 12 bars of breathtaking, snow-swept 3/4 cathedral waltz climax, followed by
    // 4 bars (Bars 57-60) dissolving effortlessly into I. Frost on the Glass!
    // =========================================================================
    apotheosis: {
      id: 'apotheosis',
      label: 'VI. APOTHEOSIS OF ICE',
      bars: 16,
      timpaniRoots: [47, 43, 40, 42, 47, 48, 43, 42, 47, 40, 43, 42, 47, 43, 42, 47],
      chords: [
        { step: at(0, 0), notes: [59, 66, 71, 74], dur: 12, vel: 0.66, voice: 'choir' },
        { step: at(1, 0), notes: [55, 62, 67, 71], dur: 12, vel: 0.66, voice: 'choir' },
        { step: at(2, 0), notes: [52, 59, 64, 67], dur: 12, vel: 0.66, voice: 'choir' },
        { step: at(3, 0), notes: [54, 61, 66, 70], dur: 12, vel: 0.7, voice: 'choir' },
        { step: at(4, 0), notes: [59, 66, 71, 74], dur: 12, vel: 0.68, voice: 'choir' },
        { step: at(5, 0), notes: [60, 67, 71, 76], dur: 12, vel: 0.72, voice: 'choir' },
        { step: at(6, 0), notes: [55, 64, 67, 71], dur: 12, vel: 0.68, voice: 'choir' },
        { step: at(7, 0), notes: [54, 61, 67, 70], dur: 12, vel: 0.72, voice: 'choir' },
        { step: at(8, 0), notes: [59, 66, 71, 74], dur: 12, vel: 0.7, voice: 'choir' },
        { step: at(9, 0), notes: [52, 59, 64, 67], dur: 12, vel: 0.68, voice: 'choir' },
        { step: at(10, 0), notes: [55, 62, 67, 71], dur: 12, vel: 0.7, voice: 'choir' },
        { step: at(11, 0), notes: [54, 61, 66, 70], dur: 12, vel: 0.72, voice: 'choir' },
        // Bars 12-15 (Bars 57-60): Frost Dissolve right back to Bar 1's Bm9 Arctic Wind!
        { step: at(12, 0), notes: [59, 66, 71, 74], dur: 24, vel: 0.56, voice: 'glassHarp' },
        { step: at(14, 0), notes: [54, 61, 66, 71], dur: 12, vel: 0.52, voice: 'glassHarp' },
        { step: at(15, 0), notes: [59, 66, 71], dur: 12, vel: 0.54, voice: 'arcticWind', pan: -0.24 },
      ],
      layers: [
        // Silvery Concert Harp glides across ALL 16 bars straight into Bar 1!
        {
          voice: 'concertHarp',
          pan: -0.28,
          notes: build34Pattern(
            [
              ...WALTZ_A_POOLS,
              [59, 66, 71, 74, 73], // Bar 8: Bm9
              [52, 59, 64, 67, 78], // Bar 9: Em9
              [55, 62, 67, 71, 78], // Bar 10: Gmaj7
              [54, 61, 66, 70, 73], // Bar 11: F#7
              [59, 66, 71, 74, 73], // Bar 12: Bm9 dissolve
              [55, 62, 67, 71, 78], // Bar 13: Gmaj7
              [54, 61, 66, 71, 73], // Bar 14: F#m7/B
              [59, 66, 71, 74, 73], // Bar 15: Bm9 -> seamless Bar 1!
            ],
            HARP_WALTZ_PAT,
            HARP_WALTZ_VEL,
            3,
          ),
        },
        // Contrabass foundation (Bars 0-12, releasing on Bars 13-15 for icy lightness!)
        {
          voice: 'contrabass',
          pan: 0,
          notes: [
            ...WALTZ_A_BASS,
            { step: at(8, 0), midi: 47, dur: 6, vel: 0.9 },
            { step: at(8, 8), midi: 42, dur: 4, vel: 0.72 },
            { step: at(9, 0), midi: 40, dur: 6, vel: 0.9 },
            { step: at(9, 8), midi: 47, dur: 4, vel: 0.72 },
            { step: at(10, 0), midi: 43, dur: 6, vel: 0.92 },
            { step: at(10, 8), midi: 38, dur: 4, vel: 0.74 },
            { step: at(11, 0), midi: 42, dur: 6, vel: 0.94 },
            { step: at(11, 8), midi: 46, dur: 4, vel: 0.78 },
            { step: at(12, 0), midi: 47, dur: 12, vel: 0.78 },
          ],
        },
        // Soaring Violin Finale Theme peaking at D6 -> C6 -> B5 -> F#5!
        {
          voice: 'violin',
          pan: -0.14,
          notes: [
            ...WALTZ_A_MELODY,
            // Bars 8-12: sweeping grand coda!
            { step: at(8, 0), midi: 83, dur: 6, vel: 0.94 }, // B5
            { step: at(8, 6), midi: 85, dur: 2, vel: 0.9 }, // C#6
            { step: at(8, 8), midi: 86, dur: 4, vel: 0.96 }, // D6 zenith!
            { step: at(9, 0), midi: 88, dur: 6, vel: 0.96 }, // E6!
            { step: at(9, 6), midi: 86, dur: 2, vel: 0.9 },
            { step: at(9, 8), midi: 83, dur: 4, vel: 0.92 },
            { step: at(10, 0), midi: 86, dur: 6, vel: 0.94 }, // D6
            { step: at(10, 6), midi: 83, dur: 2, vel: 0.88 },
            { step: at(10, 8), midi: 79, dur: 4, vel: 0.88 },
            { step: at(11, 0), midi: 82, dur: 6, vel: 0.92 }, // A#5!
            { step: at(11, 6), midi: 85, dur: 6, vel: 0.94 }, // C#6!
            { step: at(12, 0), midi: 83, dur: 12, vel: 0.84 }, // B5 tenderly resolves!
          ],
        },
        // Cello soaring romantic harmony underneath Bars 0-12
        {
          voice: 'cello',
          pan: 0.2,
          notes: [
            { step: at(0, 0), midi: 62, dur: 12, vel: 0.82 },
            { step: at(1, 0), midi: 67, dur: 12, vel: 0.84 },
            { step: at(2, 0), midi: 64, dur: 12, vel: 0.82 },
            { step: at(3, 0), midi: 66, dur: 12, vel: 0.84 },
            { step: at(4, 0), midi: 62, dur: 12, vel: 0.84 },
            { step: at(5, 0), midi: 67, dur: 12, vel: 0.86 },
            { step: at(6, 0), midi: 64, dur: 12, vel: 0.84 },
            { step: at(7, 0), midi: 66, dur: 12, vel: 0.86 },
            { step: at(8, 0), midi: 71, dur: 12, vel: 0.88 },
            { step: at(9, 0), midi: 67, dur: 12, vel: 0.86 },
            { step: at(10, 0), midi: 62, dur: 12, vel: 0.86 },
            { step: at(11, 0), midi: 66, dur: 12, vel: 0.88 },
            { step: at(12, 0), midi: 59, dur: 12, vel: 0.78 },
          ],
        },
        // Sparkling Ice-Chime carrying the dissolve on Bars 12-15 right back to Bar 1!
        {
          voice: 'iceChime',
          pan: 0.34,
          notes: [
            { step: at(0, 8), midi: 90, dur: 4, vel: 0.66 },
            { step: at(4, 8), midi: 86, dur: 4, vel: 0.68 },
            { step: at(8, 8), midi: 90, dur: 4, vel: 0.72 },
            { step: at(12, 0), midi: 83, dur: 6, vel: 0.7 },
            { step: at(12, 8), midi: 78, dur: 4, vel: 0.64 },
            { step: at(13, 0), midi: 86, dur: 6, vel: 0.68 },
            { step: at(13, 8), midi: 83, dur: 4, vel: 0.62 },
            { step: at(14, 0), midi: 85, dur: 6, vel: 0.66 },
            { step: at(14, 8), midi: 81, dur: 4, vel: 0.6 },
            { step: at(15, 0), midi: 83, dur: 8, vel: 0.64 }, // Glides cleanly into Bar 1 B5!
          ],
        },
        // Adaptive Combat Harpsichord snow-squall across peak Bars 0-11
        {
          voice: 'harpsichord',
          pan: 0.36,
          minIntensity: 0.3,
          notes: build34Pattern(
            [
              ...WALTZ_A_POOLS,
              [59, 66, 71, 74, 73],
              [52, 59, 64, 67, 78],
              [55, 62, 67, 71, 78],
              [54, 61, 66, 70, 73],
            ],
            SNOW_SQUALL_PAT,
            SNOW_SQUALL_VEL,
            2,
          ),
        },
      ],
      drums:
        'I...V...V...' +
        'F...V...V...' +
        'F...V...V...' +
        'I...V...V.f.' +
        'F...V...V...' +
        'I...V...V...' +
        'F...V...V...' +
        'I...V...V.f.' +
        'I...V...V...' +
        'F...V...V...' +
        'I...V...V...' +
        'I...V...C...' +
        'B...V...V...' +
        '....V...V...' +
        '....V...V...' +
        '....V.......',
      drumsMinIntensity: 0,
      drumsGain: 0.8,
      combatDrums:
        'T..hS...S...' +
        'T..hS...S.t.' +
        'T..hS...S...' +
        'T.t.S...S.t.' +
        'T..hS...S...' +
        'T..hS...S.t.' +
        'T..hS...S...' +
        'T.t.S.t.S.SS' +
        'T..hS...S...' +
        'T..hS...S.t.' +
        'T.t.S.t.S.t.' +
        'T.t.S.t.S.SS' +
        'T...........' +
        '........t...' +
        '............' +
        '............',
      combatDrumsGain: 0.92,
    },
  },
};
