import { ChordEvent, ComposedTrack, NoteEvent } from '../types';

/** Helper: converts (bar 0-indexed, stepInBar 0..15) to absolute section step. */
function at(bar: number, step: number): number {
  return bar * 16 + step;
}

/**
 * Generates an organic plucked ostinato across per-bar chord note pools.
 * Each pool = [lowRoot, fifth, octRoot, third, colorTone(9th/7th/high5th)].
 */
function buildPoolPattern(
  barPools: number[][],
  pattern: number[],
  velPattern: number[],
  dur = 2,
): NoteEvent[] {
  const out: NoteEvent[] = [];
  for (let bar = 0; bar < barPools.length; bar++) {
    const pool = barPools[bar];
    for (let s = 0; s < 16; s++) {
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
// TRACK #2: DEPTH I — THE INKED CATACOMBS ("CATACOMBS OF BONE")
// Key: E Minor / E Harmonic Minor / E Phrygian (bII F)
// Tempo: 104 BPM | 44 Bars | ~1 min 42 sec seamless loop
// Adaptive Intensity:
//   - CALM (Exploration): Hypnotic Sacrificial-style nylon guitar riff, hollow
//     bone-marimba & woodblock catacomb pulse, cello/violin/accordion themes.
//   - COMBAT (Active Rooms): Seamlessly layers pitched war-timpani, field snare,
//     double-time harpsichord counter-arpeggios & dark brass horn punches!
// =========================================================================

// Iconic Floor 1 "Sacrificial"-inspired syncopated 16th-note fingerpicking riff!
// Accenting the haunted minor 9th/3rd tension on steps 3, 6, 11, 14!
const CATACOMB_GUITAR_PAT = [0, 1, 3, 4, 1, 2, 3, 1, 0, 1, 3, 4, 2, 3, 1, 2];
const CATACOMB_GUITAR_VEL = [
  0.9, 0.56, 0.76, 0.84, 0.54, 0.7, 0.78, 0.52,
  0.86, 0.58, 0.78, 0.86, 0.62, 0.74, 0.56, 0.64,
];

// Hollow Bone-Marimba interlocking syncopated ossuary pattern (subtle Brutal Orchestra vibe!)
const BONE_MARIMBA_PAT = [-1, -1, 2, -1, -1, 3, -1, 1, -1, -1, 4, -1, 2, -1, 3, -1];
const BONE_MARIMBA_VEL = [
  0, 0, 0.62, 0, 0, 0.68, 0, 0.52,
  0, 0, 0.72, 0, 0.58, 0, 0.64, 0,
];

// Aggressive double-time Harpsichord counter-arpeggios (enters cleanly in Combat or March/Finale!)
const HARPSI_COUNTER_PAT = [2, 3, 4, 3, 2, 4, 3, 1, 2, 3, 4, 3, 4, 2, 3, 4];
const HARPSI_COUNTER_VEL = [
  0.64, 0.48, 0.72, 0.5, 0.6, 0.74, 0.54, 0.46,
  0.66, 0.5, 0.76, 0.54, 0.7, 0.52, 0.62, 0.68,
];

// Intro 4-bar pools: Em(add9) -> Cmaj7 -> Am9 -> B7
const INTRO_POOLS: number[][] = [
  [52, 59, 64, 67, 66], // Em(add9): E3 B3 E4 G4 F#4 (haunting Isaac signature rub!)
  [48, 55, 60, 64, 59], // Cmaj7:    C3 G3 C4 E4 B3
  [45, 52, 57, 60, 59], // Am9:      A2 E3 A3 C4 B3
  [47, 54, 59, 63, 66], // B7:       B2 F#3 B3 D#4 F#4
];

// Theme A 8-bar harmonic progression: Em -> C -> Am -> B7 -> Em -> F (Phrygian bII!) -> Am/C -> B7(b9)
const THEME_A_POOLS: number[][] = [
  [52, 59, 64, 67, 66], // 0: Em(add9)
  [48, 55, 60, 64, 67], // 1: C
  [45, 52, 57, 60, 64], // 2: Am
  [47, 54, 59, 63, 66], // 3: B7
  [52, 59, 64, 67, 66], // 4: Em(add9)
  [53, 60, 65, 69, 67], // 5: F (dark Phrygian bII ossuary turn!)
  [48, 57, 60, 64, 69], // 6: Am/C
  [47, 54, 60, 63, 66], // 7: B7(b9) (C4 + D#4 eerie augmented 2nd!)
];

// Driving Contrabass groove across Theme A (tight syncopated bassline!)
const THEME_A_BASS: NoteEvent[] = [
  // Bar 0: Em
  { step: at(0, 0), midi: 40, dur: 3, vel: 0.9 },
  { step: at(0, 4), midi: 40, dur: 2, vel: 0.72 },
  { step: at(0, 6), midi: 47, dur: 2, vel: 0.74 },
  { step: at(0, 8), midi: 40, dur: 3, vel: 0.84 },
  { step: at(0, 12), midi: 43, dur: 2, vel: 0.76 },
  { step: at(0, 14), midi: 42, dur: 2, vel: 0.72 },
  // Bar 1: C
  { step: at(1, 0), midi: 36, dur: 3, vel: 0.88 },
  { step: at(1, 4), midi: 36, dur: 2, vel: 0.7 },
  { step: at(1, 6), midi: 43, dur: 2, vel: 0.72 },
  { step: at(1, 8), midi: 36, dur: 3, vel: 0.82 },
  { step: at(1, 12), midi: 40, dur: 2, vel: 0.74 },
  { step: at(1, 14), midi: 38, dur: 2, vel: 0.7 },
  // Bar 2: Am
  { step: at(2, 0), midi: 33, dur: 3, vel: 0.88 },
  { step: at(2, 4), midi: 33, dur: 2, vel: 0.7 },
  { step: at(2, 6), midi: 40, dur: 2, vel: 0.72 },
  { step: at(2, 8), midi: 33, dur: 3, vel: 0.82 },
  { step: at(2, 12), midi: 36, dur: 2, vel: 0.76 },
  { step: at(2, 14), midi: 40, dur: 2, vel: 0.72 },
  // Bar 3: B7
  { step: at(3, 0), midi: 35, dur: 3, vel: 0.9 },
  { step: at(3, 4), midi: 35, dur: 2, vel: 0.74 },
  { step: at(3, 6), midi: 42, dur: 2, vel: 0.76 },
  { step: at(3, 8), midi: 35, dur: 2, vel: 0.82 },
  { step: at(3, 10), midi: 39, dur: 2, vel: 0.78 }, // D#2
  { step: at(3, 12), midi: 42, dur: 2, vel: 0.8 },
  { step: at(3, 14), midi: 47, dur: 2, vel: 0.82 },
  // Bar 4: Em
  { step: at(4, 0), midi: 40, dur: 3, vel: 0.92 },
  { step: at(4, 4), midi: 40, dur: 2, vel: 0.74 },
  { step: at(4, 6), midi: 47, dur: 2, vel: 0.76 },
  { step: at(4, 8), midi: 40, dur: 4, vel: 0.84 },
  { step: at(4, 12), midi: 43, dur: 2, vel: 0.78 },
  { step: at(4, 14), midi: 40, dur: 2, vel: 0.72 },
  // Bar 5: F (Phrygian bII dread slide!)
  { step: at(5, 0), midi: 41, dur: 3, vel: 0.92 },
  { step: at(5, 4), midi: 41, dur: 2, vel: 0.76 },
  { step: at(5, 6), midi: 48, dur: 2, vel: 0.78 },
  { step: at(5, 8), midi: 41, dur: 3, vel: 0.86 },
  { step: at(5, 12), midi: 45, dur: 2, vel: 0.76 },
  { step: at(5, 14), midi: 41, dur: 2, vel: 0.72 },
  // Bar 6: Am/C
  { step: at(6, 0), midi: 36, dur: 3, vel: 0.88 },
  { step: at(6, 4), midi: 36, dur: 2, vel: 0.72 },
  { step: at(6, 6), midi: 45, dur: 2, vel: 0.76 },
  { step: at(6, 8), midi: 36, dur: 3, vel: 0.82 },
  { step: at(6, 12), midi: 40, dur: 2, vel: 0.76 },
  { step: at(6, 14), midi: 36, dur: 2, vel: 0.7 },
  // Bar 7: B7(b9) turnaround
  { step: at(7, 0), midi: 35, dur: 3, vel: 0.92 },
  { step: at(7, 4), midi: 35, dur: 2, vel: 0.76 },
  { step: at(7, 6), midi: 42, dur: 2, vel: 0.78 },
  { step: at(7, 8), midi: 35, dur: 2, vel: 0.84 },
  { step: at(7, 10), midi: 36, dur: 2, vel: 0.8 }, // C2 b9 pull!
  { step: at(7, 12), midi: 39, dur: 2, vel: 0.84 }, // D#2
  { step: at(7, 14), midi: 42, dur: 2, vel: 0.82 },
];

// Brooding Catacombs Leitmotif (Cello register in A1; lifts an octave into Violin in A2!)
const THEME_A_CELLO_LEAD: NoteEvent[] = [
  // Bar 0 (Em): E4 -> G4 -> F#4 -> E4 -> B3
  { step: at(0, 0), midi: 64, dur: 4, vel: 0.84 },
  { step: at(0, 4), midi: 67, dur: 2, vel: 0.8 },
  { step: at(0, 6), midi: 66, dur: 4, vel: 0.86 },
  { step: at(0, 10), midi: 64, dur: 3, vel: 0.78 },
  { step: at(0, 13), midi: 59, dur: 3, vel: 0.76 },
  // Bar 1 (C): C4 -> E4 -> G4(hold) -> F#4 -> E4
  { step: at(1, 0), midi: 60, dur: 2, vel: 0.78 },
  { step: at(1, 2), midi: 64, dur: 2, vel: 0.82 },
  { step: at(1, 4), midi: 67, dur: 6, vel: 0.88 },
  { step: at(1, 10), midi: 66, dur: 3, vel: 0.8 },
  { step: at(1, 13), midi: 64, dur: 3, vel: 0.78 },
  // Bar 2 (Am): A3 -> C4 -> E4(hold) -> D4 -> C4
  { step: at(2, 0), midi: 57, dur: 2, vel: 0.78 },
  { step: at(2, 2), midi: 60, dur: 2, vel: 0.8 },
  { step: at(2, 4), midi: 64, dur: 6, vel: 0.86 },
  { step: at(2, 10), midi: 62, dur: 3, vel: 0.78 },
  { step: at(2, 13), midi: 60, dur: 3, vel: 0.76 },
  // Bar 3 (B7): B3(hold) -> D#4 -> F#4 -> G4 -> F#4
  { step: at(3, 0), midi: 59, dur: 6, vel: 0.84 },
  { step: at(3, 6), midi: 63, dur: 2, vel: 0.82 },
  { step: at(3, 8), midi: 66, dur: 4, vel: 0.88 },
  { step: at(3, 12), midi: 67, dur: 2, vel: 0.84 },
  { step: at(3, 14), midi: 66, dur: 2, vel: 0.8 },
  // Bar 4 (Em): G4(hold) -> F#4 -> E4 -> B3
  { step: at(4, 0), midi: 67, dur: 6, vel: 0.88 },
  { step: at(4, 6), midi: 66, dur: 2, vel: 0.8 },
  { step: at(4, 8), midi: 64, dur: 4, vel: 0.84 },
  { step: at(4, 12), midi: 59, dur: 4, vel: 0.78 },
  // Bar 5 (F Phrygian bII!): F4(hold) -> A4 -> G4 -> F4 -> E4
  { step: at(5, 0), midi: 65, dur: 6, vel: 0.92 },
  { step: at(5, 6), midi: 69, dur: 2, vel: 0.86 },
  { step: at(5, 8), midi: 67, dur: 3, vel: 0.84 },
  { step: at(5, 11), midi: 65, dur: 2, vel: 0.8 },
  { step: at(5, 13), midi: 64, dur: 3, vel: 0.78 },
  // Bar 6 (Am/C): C4 -> E4 -> A4(hold) -> G4 -> E4
  { step: at(6, 0), midi: 60, dur: 2, vel: 0.78 },
  { step: at(6, 2), midi: 64, dur: 2, vel: 0.82 },
  { step: at(6, 4), midi: 69, dur: 6, vel: 0.9 },
  { step: at(6, 10), midi: 67, dur: 3, vel: 0.82 },
  { step: at(6, 13), midi: 64, dur: 3, vel: 0.78 },
  // Bar 7 (B7b9): D#4(hold) -> C4 -> B3(hold)
  { step: at(7, 0), midi: 63, dur: 6, vel: 0.88 },
  { step: at(7, 6), midi: 60, dur: 2, vel: 0.82 },
  { step: at(7, 8), midi: 59, dur: 8, vel: 0.84 },
];

// Combat-mode dark Brass Horn accents punctuating the 8-bar Theme A progression!
const THEME_A_COMBAT_HORN: NoteEvent[] = [
  { step: at(0, 0), midi: 52, dur: 6, vel: 0.76 },
  { step: at(1, 0), midi: 55, dur: 6, vel: 0.74 },
  { step: at(2, 0), midi: 57, dur: 6, vel: 0.76 },
  { step: at(3, 0), midi: 59, dur: 4, vel: 0.78 },
  { step: at(3, 8), midi: 63, dur: 6, vel: 0.82 }, // D#4 punch!
  { step: at(4, 0), midi: 64, dur: 6, vel: 0.82 },
  { step: at(5, 0), midi: 65, dur: 6, vel: 0.86 }, // F4 Phrygian bark!
  { step: at(6, 0), midi: 60, dur: 6, vel: 0.78 },
  { step: at(7, 0), midi: 59, dur: 4, vel: 0.82 },
  { step: at(7, 8), midi: 63, dur: 4, vel: 0.84 },
  { step: at(7, 12), midi: 66, dur: 4, vel: 0.86 },
];

// Section B ("Crypt of Whispers") harmonic pools: Am -> Fmaj7 -> Dm -> E7 -> Cmaj7 -> G/B -> F#°7 -> B7
const CRYPT_B_POOLS: number[][] = [
  [45, 52, 57, 60, 64], // 0: Am
  [41, 48, 53, 57, 64], // 1: Fmaj7
  [50, 57, 62, 65, 69], // 2: Dm
  [52, 56, 59, 64, 68], // 3: E7 (G# major 3rd tension!)
  [48, 55, 60, 64, 71], // 4: Cmaj7
  [47, 55, 59, 62, 67], // 5: G/B
  [42, 48, 54, 57, 63], // 6: F#°7 (diminished gothic crawl!)
  [47, 54, 59, 63, 66], // 7: B7
];

const CRYPT_B_CHORDS: ChordEvent[] = [
  { step: at(0, 0), notes: [45, 52, 57, 60], dur: 16, vel: 0.54, voice: 'pipeOrgan' },
  { step: at(1, 0), notes: [41, 48, 53, 57], dur: 16, vel: 0.54, voice: 'pipeOrgan' },
  { step: at(2, 0), notes: [50, 57, 62, 65], dur: 16, vel: 0.58, voice: 'pipeOrgan' },
  { step: at(3, 0), notes: [52, 56, 59, 64], dur: 16, vel: 0.64, voice: 'pipeOrgan' },
  { step: at(4, 0), notes: [48, 55, 60, 64], dur: 16, vel: 0.56, voice: 'choir' },
  { step: at(5, 0), notes: [47, 55, 59, 62], dur: 16, vel: 0.56, voice: 'choir' },
  { step: at(6, 0), notes: [42, 48, 54, 57], dur: 16, vel: 0.64, voice: 'pipeOrgan' },
  { step: at(7, 0), notes: [47, 54, 59, 63], dur: 16, vel: 0.68, voice: 'pipeOrgan' },
  // Surreal blooms breathing through the haunted crypt
  { step: at(3, 2), notes: [64, 68, 71], dur: 14, vel: 0.44, voice: 'bloomSynth', pan: -0.34 },
  { step: at(6, 2), notes: [60, 63, 66], dur: 14, vel: 0.48, voice: 'bloomSynth', pan: 0.34 },
];

export const FLOOR1_TRACK: ComposedTrack = {
  id: 'floor1',
  title: 'CATACOMBS OF BONE',
  subtitle: 'Depth I: The Inked Catacombs — Adaptive Baroque Crawl',
  bpm: 104,
  stepsPerBar: 16,
  swing: 0.025,
  arrangement: ['intro', 'grooveA1', 'marchA2', 'cryptB', 'wellC', 'finale'],
  loopStartIndex: 0,
  sections: {
    // =========================================================================
    // I. TORCHLIT CORRIDORS (Bars 1-4 | ~9.2s)
    // Immediate hypnotic Nylon Guitar riff + hollow Bone-Marimba + Pizzicato heartbeat
    // =========================================================================
    intro: {
      id: 'intro',
      label: 'I. TORCHLIT CORRIDORS',
      bars: 4,
      timpaniRoots: [40, 36, 33, 35],
      chords: [
        { step: at(0, 0), notes: [52, 59, 64], dur: 16, vel: 0.28, voice: 'choir' },
        { step: at(2, 0), notes: [45, 52, 60], dur: 16, vel: 0.32, voice: 'choir' },
        { step: at(3, 0), notes: [47, 54, 63], dur: 16, vel: 0.38, voice: 'choir' },
      ],
      layers: [
        {
          voice: 'nylonGuitar',
          pan: -0.24,
          notes: buildPoolPattern(INTRO_POOLS, CATACOMB_GUITAR_PAT, CATACOMB_GUITAR_VEL, 2),
        },
        {
          voice: 'boneMarimba',
          pan: 0.3,
          notes: buildPoolPattern(INTRO_POOLS, BONE_MARIMBA_PAT, BONE_MARIMBA_VEL, 2),
        },
        // Taut pizzicato bass heartbeat introducing the catacomb crawl
        {
          voice: 'pizzicato',
          pan: 0.08,
          notes: [
            { step: at(0, 0), midi: 40, dur: 4, vel: 0.8 },
            { step: at(0, 8), midi: 40, dur: 4, vel: 0.72 },
            { step: at(0, 12), midi: 47, dur: 4, vel: 0.68 },
            { step: at(1, 0), midi: 36, dur: 4, vel: 0.8 },
            { step: at(1, 8), midi: 36, dur: 4, vel: 0.72 },
            { step: at(1, 12), midi: 43, dur: 4, vel: 0.68 },
            { step: at(2, 0), midi: 33, dur: 4, vel: 0.8 },
            { step: at(2, 8), midi: 33, dur: 4, vel: 0.72 },
            { step: at(2, 12), midi: 40, dur: 4, vel: 0.68 },
            { step: at(3, 0), midi: 35, dur: 4, vel: 0.84 },
            { step: at(3, 8), midi: 39, dur: 4, vel: 0.78 },
            { step: at(3, 12), midi: 42, dur: 4, vel: 0.82 },
          ],
        },
        // Adaptive Combat Harpsichord flicker right from the start during fights!
        {
          voice: 'harpsichord',
          pan: 0.34,
          minIntensity: 0.3,
          notes: buildPoolPattern(INTRO_POOLS, HARPSI_COUNTER_PAT, HARPSI_COUNTER_VEL, 2),
        },
      ],
      drums:
        'F...w...f..w..w.' +
        'F...w...f..w.fw.' +
        'F...w...f..w..w.' +
        'F...w..fW.w.f.w.',
      drumsMinIntensity: 0,
      drumsGain: 0.68,
      combatDrums:
        'T..h..t.s..h.t.h' +
        'T..h..t.s..h.t.h' +
        'T..h..t.s..h.t.h' +
        'T..h..t.S.ttS.s.',
      combatDrumsGain: 0.78,
    },

    // =========================================================================
    // II. THE OSSUARY GROOVE (Bars 5-12 | 8 bars | ~18.5s)
    // Driving Contrabass + Guitar + Bone-Marimba + Brooding Cello Lead
    // =========================================================================
    grooveA1: {
      id: 'grooveA1',
      label: 'II. THE OSSUARY GROOVE',
      bars: 8,
      timpaniRoots: [40, 36, 33, 35, 40, 41, 36, 35],
      chords: [
        { step: at(0, 0), notes: [52, 59, 64], dur: 16, vel: 0.32, voice: 'choir' },
        { step: at(1, 0), notes: [48, 55, 60], dur: 16, vel: 0.32, voice: 'choir' },
        { step: at(2, 0), notes: [45, 52, 57], dur: 16, vel: 0.34, voice: 'choir' },
        { step: at(3, 0), notes: [47, 54, 63], dur: 16, vel: 0.38, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [52, 59, 64], dur: 16, vel: 0.36, voice: 'choir' },
        { step: at(5, 0), notes: [53, 60, 65], dur: 16, vel: 0.42, voice: 'choir' },
        { step: at(6, 0), notes: [48, 57, 60], dur: 16, vel: 0.38, voice: 'choir' },
        { step: at(7, 0), notes: [47, 54, 60, 63], dur: 16, vel: 0.44, voice: 'pipeOrgan' },
      ],
      layers: [
        {
          voice: 'nylonGuitar',
          pan: -0.28,
          notes: buildPoolPattern(THEME_A_POOLS, CATACOMB_GUITAR_PAT, CATACOMB_GUITAR_VEL, 2),
        },
        {
          voice: 'boneMarimba',
          pan: 0.3,
          notes: buildPoolPattern(THEME_A_POOLS, BONE_MARIMBA_PAT, BONE_MARIMBA_VEL, 2),
        },
        {
          voice: 'contrabass',
          pan: 0,
          notes: THEME_A_BASS,
        },
        {
          voice: 'cello',
          pan: -0.1,
          notes: THEME_A_CELLO_LEAD,
        },
        // Subtle ghostly celesta echoes on key bar turns
        {
          voice: 'celesta',
          pan: 0.38,
          notes: [
            { step: at(1, 12), midi: 79, dur: 4, vel: 0.5 },
            { step: at(3, 8), midi: 78, dur: 4, vel: 0.54 },
            { step: at(5, 6), midi: 81, dur: 4, vel: 0.56 },
            { step: at(7, 8), midi: 75, dur: 4, vel: 0.56 },
            { step: at(7, 12), midi: 78, dur: 4, vel: 0.58 },
          ],
        },
        // Adaptive Combat Layers: Harpsichord counter-arps + Dark Brass Horn punches!
        {
          voice: 'harpsichord',
          pan: 0.34,
          minIntensity: 0.25,
          notes: buildPoolPattern(THEME_A_POOLS, HARPSI_COUNTER_PAT, HARPSI_COUNTER_VEL, 2),
        },
        {
          voice: 'horn',
          pan: 0.16,
          minIntensity: 0.45,
          notes: THEME_A_COMBAT_HORN,
        },
      ],
      drums:
        'F..w..f.F..w.fw.' +
        'F..w..f.F..w.f.w' +
        'F..w..f.F..w.fw.' +
        'F..w..f.F.wW.fw.' +
        'F..w..f.F..w.fw.' +
        'F..w..f.F..w.f.w' +
        'F..w..f.F..w.fw.' +
        'F..w..f.W.fwW.ff',
      drumsMinIntensity: 0,
      drumsGain: 0.72,
      combatDrums:
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T..hS..hT.t.S..h' +
        'T..hS..hT.t.S.tS' +
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T..hS..hT.t.S..h' +
        'T..hS..hT.ttS.SS',
      combatDrumsGain: 0.86,
    },

    // =========================================================================
    // III. MARCH OF THE BONE-BOUND (Bars 13-20 | 8 bars | ~18.5s)
    // Pipe Organ swells + High Expressive Violin + Haunted Accordion grit + Harpsichord!
    // =========================================================================
    marchA2: {
      id: 'marchA2',
      label: 'III. MARCH OF THE BONE-BOUND',
      bars: 8,
      timpaniRoots: [40, 36, 33, 35, 40, 41, 36, 35],
      chords: [
        { step: at(0, 0), notes: [52, 59, 64, 67], dur: 16, vel: 0.56, voice: 'pipeOrgan' },
        { step: at(1, 0), notes: [48, 55, 60, 64], dur: 16, vel: 0.54, voice: 'pipeOrgan' },
        { step: at(2, 0), notes: [45, 52, 57, 60], dur: 16, vel: 0.56, voice: 'pipeOrgan' },
        { step: at(3, 0), notes: [47, 54, 59, 63], dur: 16, vel: 0.62, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [52, 59, 64, 67], dur: 16, vel: 0.6, voice: 'pipeOrgan' },
        { step: at(5, 0), notes: [53, 60, 65, 69], dur: 16, vel: 0.66, voice: 'pipeOrgan' },
        { step: at(6, 0), notes: [48, 57, 60, 64], dur: 16, vel: 0.6, voice: 'pipeOrgan' },
        { step: at(7, 0), notes: [47, 54, 60, 63], dur: 16, vel: 0.68, voice: 'pipeOrgan' },
      ],
      layers: [
        {
          voice: 'nylonGuitar',
          pan: -0.32,
          notes: buildPoolPattern(THEME_A_POOLS, CATACOMB_GUITAR_PAT, CATACOMB_GUITAR_VEL, 2),
        },
        {
          voice: 'harpsichord',
          pan: 0.34,
          notes: buildPoolPattern(THEME_A_POOLS, HARPSI_COUNTER_PAT, HARPSI_COUNTER_VEL, 2),
        },
        {
          voice: 'contrabass',
          pan: 0,
          notes: THEME_A_BASS,
        },
        // Soaring Bowed Violin taking the Catacombs Theme up an octave!
        {
          voice: 'violin',
          pan: -0.14,
          notes: [
            // Bars 0-3: singing high statement
            { step: at(0, 0), midi: 76, dur: 4, vel: 0.88 }, // E5
            { step: at(0, 4), midi: 79, dur: 2, vel: 0.84 }, // G5
            { step: at(0, 6), midi: 78, dur: 4, vel: 0.88 }, // F#5
            { step: at(0, 10), midi: 76, dur: 3, vel: 0.82 },
            { step: at(0, 13), midi: 71, dur: 3, vel: 0.78 }, // B4
            { step: at(1, 0), midi: 72, dur: 2, vel: 0.8 },
            { step: at(1, 2), midi: 76, dur: 2, vel: 0.84 },
            { step: at(1, 4), midi: 79, dur: 6, vel: 0.9 }, // G5
            { step: at(1, 10), midi: 78, dur: 3, vel: 0.84 },
            { step: at(1, 13), midi: 76, dur: 3, vel: 0.8 },
            { step: at(2, 0), midi: 69, dur: 2, vel: 0.78 },
            { step: at(2, 2), midi: 72, dur: 2, vel: 0.82 },
            { step: at(2, 4), midi: 76, dur: 6, vel: 0.88 },
            { step: at(2, 10), midi: 74, dur: 3, vel: 0.82 },
            { step: at(2, 13), midi: 72, dur: 3, vel: 0.78 },
            { step: at(3, 0), midi: 71, dur: 6, vel: 0.86 }, // B4
            { step: at(3, 6), midi: 75, dur: 2, vel: 0.86 }, // D#5
            { step: at(3, 8), midi: 78, dur: 4, vel: 0.9 }, // F#5
            { step: at(3, 12), midi: 81, dur: 2, vel: 0.9 }, // A5
            { step: at(3, 14), midi: 79, dur: 2, vel: 0.86 }, // G5
            // Bars 4-7: climbs higher into urgent baroque cry!
            { step: at(4, 0), midi: 83, dur: 6, vel: 0.92 }, // B5
            { step: at(4, 6), midi: 81, dur: 2, vel: 0.84 },
            { step: at(4, 8), midi: 79, dur: 4, vel: 0.88 },
            { step: at(4, 12), midi: 76, dur: 4, vel: 0.82 },
            { step: at(5, 0), midi: 77, dur: 4, vel: 0.92 }, // F5 Phrygian bite!
            { step: at(5, 4), midi: 81, dur: 4, vel: 0.92 }, // A5
            { step: at(5, 8), midi: 84, dur: 4, vel: 0.94 }, // C6 high peak!
            { step: at(5, 12), midi: 81, dur: 4, vel: 0.86 },
            { step: at(6, 0), midi: 81, dur: 6, vel: 0.9 },
            { step: at(6, 6), midi: 79, dur: 2, vel: 0.84 },
            { step: at(6, 8), midi: 76, dur: 4, vel: 0.84 },
            { step: at(6, 12), midi: 72, dur: 4, vel: 0.8 },
            { step: at(7, 0), midi: 75, dur: 6, vel: 0.9 }, // D#5
            { step: at(7, 6), midi: 78, dur: 2, vel: 0.86 }, // F#5
            { step: at(7, 8), midi: 76, dur: 8, vel: 0.88 }, // E5 resolve -> Crypt B!
          ],
        },
        // Warm Cello countermelody weaving a third/sixth below Violin
        {
          voice: 'cello',
          pan: 0.2,
          notes: [
            { step: at(0, 0), midi: 55, dur: 8, vel: 0.76 },
            { step: at(0, 8), midi: 59, dur: 8, vel: 0.78 },
            { step: at(1, 0), midi: 60, dur: 8, vel: 0.78 },
            { step: at(1, 8), midi: 55, dur: 8, vel: 0.74 },
            { step: at(2, 0), midi: 57, dur: 8, vel: 0.78 },
            { step: at(2, 8), midi: 60, dur: 8, vel: 0.78 },
            { step: at(3, 0), midi: 54, dur: 8, vel: 0.78 },
            { step: at(3, 8), midi: 63, dur: 8, vel: 0.82 },
            { step: at(4, 0), midi: 64, dur: 8, vel: 0.82 },
            { step: at(4, 8), midi: 59, dur: 8, vel: 0.78 },
            { step: at(5, 0), midi: 60, dur: 8, vel: 0.82 },
            { step: at(5, 8), midi: 65, dur: 8, vel: 0.84 },
            { step: at(6, 0), midi: 60, dur: 8, vel: 0.8 },
            { step: at(6, 8), midi: 57, dur: 8, vel: 0.76 },
            { step: at(7, 0), midi: 59, dur: 8, vel: 0.82 },
            { step: at(7, 8), midi: 63, dur: 8, vel: 0.84 },
          ],
        },
        // Haunted Accordion sneaking into the chromatic hooks (bars 3, 5, 7!)
        {
          voice: 'accordion',
          pan: 0.26,
          notes: [
            { step: at(3, 6), midi: 63, dur: 2, vel: 0.72 },
            { step: at(3, 8), midi: 66, dur: 4, vel: 0.76 },
            { step: at(3, 12), midi: 69, dur: 4, vel: 0.76 },
            { step: at(5, 0), midi: 65, dur: 4, vel: 0.78 },
            { step: at(5, 4), midi: 69, dur: 4, vel: 0.76 },
            { step: at(5, 8), midi: 72, dur: 4, vel: 0.78 },
            { step: at(5, 12), midi: 69, dur: 4, vel: 0.74 },
            { step: at(7, 0), midi: 63, dur: 6, vel: 0.78 },
            { step: at(7, 6), midi: 60, dur: 2, vel: 0.74 },
            { step: at(7, 8), midi: 66, dur: 8, vel: 0.8 },
          ],
        },
        // Combat Brass Horn punches
        {
          voice: 'horn',
          pan: 0.14,
          minIntensity: 0.35,
          notes: THEME_A_COMBAT_HORN,
        },
      ],
      drums:
        'F..w.f.wF..w.fw.' +
        'F..w.f.wF.tw.f.w' +
        'F..w.f.wF..w.fw.' +
        'F..w.f.wT.t.W.f.' +
        'F..w.f.wF..w.fw.' +
        'F..w.f.wF.tw.f.w' +
        'F..w.f.wF..w.fw.' +
        'F..w.f.wT.t.W.ff',
      drumsMinIntensity: 0,
      drumsGain: 0.76,
      combatDrums:
        'T.h.S..fT.thS.fh' +
        'T.h.S..fT..hS.fH' +
        'T.h.S..fT.thS.fh' +
        'T.h.S..fT.ttS.tS' +
        'T.h.S..fT.thS.fh' +
        'T.h.S..fT..hS.fH' +
        'T.h.S..fT.thS.fh' +
        'T.h.S.t.T.ttS.SS',
      combatDrumsGain: 0.9,
    },

    // =========================================================================
    // IV. CRYPT OF WHISPERS (Bars 21-28 | 8 bars | ~18.5s)
    // Dramatic B-section modulation: Am -> Fmaj7 -> Dm -> E7 -> Cmaj7 -> G/B -> F#°7 -> B7
    // Galloping Lute + Spooky Pizzicato stabs + Accordion & Violin folk-baroque dialogue!
    // =========================================================================
    cryptB: {
      id: 'cryptB',
      label: 'IV. CRYPT OF WHISPERS',
      bars: 8,
      timpaniRoots: [33, 41, 38, 40, 36, 35, 42, 35],
      chords: CRYPT_B_CHORDS,
      layers: [
        // Galloping medieval Lute 16ths
        {
          voice: 'lute',
          pan: -0.3,
          notes: buildPoolPattern(
            CRYPT_B_POOLS,
            [0, 2, 3, 2, 1, 3, 4, 3, 0, 2, 3, 4, 3, 2, 1, 2],
            [0.86, 0.58, 0.74, 0.56, 0.76, 0.6, 0.84, 0.58, 0.84, 0.58, 0.74, 0.82, 0.62, 0.58, 0.68, 0.56],
            2,
          ),
        },
        // Spooky rhythmic Pizzicato stabs on off-beats!
        {
          voice: 'pizzicato',
          pan: 0.32,
          notes: buildPoolPattern(
            CRYPT_B_POOLS,
            [-1, -1, 3, -1, 2, -1, 4, -1, -1, -1, 3, -1, 2, -1, 1, -1],
            [0, 0, 0.74, 0, 0.66, 0, 0.78, 0, 0, 0, 0.74, 0, 0.68, 0, 0.62, 0],
            2,
          ),
        },
        // Walking Contrabass line across the dark modulation
        {
          voice: 'contrabass',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 33, dur: 6, vel: 0.88 },
            { step: at(0, 6), midi: 40, dur: 2, vel: 0.7 },
            { step: at(0, 8), midi: 33, dur: 4, vel: 0.8 },
            { step: at(0, 12), midi: 43, dur: 4, vel: 0.74 },
            { step: at(1, 0), midi: 41, dur: 6, vel: 0.88 },
            { step: at(1, 6), midi: 48, dur: 2, vel: 0.72 },
            { step: at(1, 8), midi: 41, dur: 4, vel: 0.82 },
            { step: at(1, 12), midi: 40, dur: 4, vel: 0.76 },
            { step: at(2, 0), midi: 38, dur: 6, vel: 0.88 },
            { step: at(2, 6), midi: 45, dur: 2, vel: 0.72 },
            { step: at(2, 8), midi: 38, dur: 4, vel: 0.82 },
            { step: at(2, 12), midi: 41, dur: 4, vel: 0.76 },
            { step: at(3, 0), midi: 40, dur: 4, vel: 0.9 },
            { step: at(3, 4), midi: 44, dur: 4, vel: 0.8 }, // G#2!
            { step: at(3, 8), midi: 47, dur: 4, vel: 0.84 },
            { step: at(3, 12), midi: 40, dur: 4, vel: 0.82 },
            { step: at(4, 0), midi: 36, dur: 6, vel: 0.88 },
            { step: at(4, 6), midi: 43, dur: 2, vel: 0.72 },
            { step: at(4, 8), midi: 36, dur: 4, vel: 0.8 },
            { step: at(4, 12), midi: 40, dur: 4, vel: 0.76 },
            { step: at(5, 0), midi: 35, dur: 6, vel: 0.86 },
            { step: at(5, 6), midi: 43, dur: 2, vel: 0.72 },
            { step: at(5, 8), midi: 35, dur: 4, vel: 0.8 },
            { step: at(5, 12), midi: 38, dur: 4, vel: 0.76 },
            { step: at(6, 0), midi: 42, dur: 4, vel: 0.9 }, // F#2
            { step: at(6, 4), midi: 45, dur: 4, vel: 0.82 },
            { step: at(6, 8), midi: 48, dur: 4, vel: 0.86 }, // Tritone C3!
            { step: at(6, 12), midi: 42, dur: 4, vel: 0.84 },
            { step: at(7, 0), midi: 35, dur: 4, vel: 0.92 },
            { step: at(7, 4), midi: 39, dur: 4, vel: 0.84 }, // D#2
            { step: at(7, 8), midi: 42, dur: 4, vel: 0.86 },
            { step: at(7, 12), midi: 47, dur: 4, vel: 0.88 },
          ],
        },
        // Haunted Accordion leading Bars 0-1 & 4-5 with quirky dark folk cadence!
        {
          voice: 'accordion',
          pan: 0.24,
          notes: [
            // Bar 0 (Am): E5 -> C5 -> A4 -> B4 -> C5
            { step: at(0, 0), midi: 76, dur: 4, vel: 0.86 },
            { step: at(0, 4), midi: 72, dur: 4, vel: 0.82 },
            { step: at(0, 8), midi: 69, dur: 3, vel: 0.78 },
            { step: at(0, 11), midi: 71, dur: 2, vel: 0.78 },
            { step: at(0, 13), midi: 72, dur: 3, vel: 0.82 },
            // Bar 1 (Fmaj7): E5 -> C5 -> A4 -> G4 -> F4
            { step: at(1, 0), midi: 76, dur: 6, vel: 0.86 },
            { step: at(1, 6), midi: 72, dur: 2, vel: 0.78 },
            { step: at(1, 8), midi: 69, dur: 4, vel: 0.8 },
            { step: at(1, 12), midi: 65, dur: 4, vel: 0.78 },
            // Bar 4 (Cmaj7): G5 -> F#5 -> G5 -> E5 -> C5 (chromatic wink!)
            { step: at(4, 0), midi: 79, dur: 4, vel: 0.86 },
            { step: at(4, 4), midi: 78, dur: 2, vel: 0.8 },
            { step: at(4, 6), midi: 79, dur: 2, vel: 0.84 },
            { step: at(4, 8), midi: 76, dur: 4, vel: 0.82 },
            { step: at(4, 12), midi: 72, dur: 4, vel: 0.78 },
            // Bar 5 (G/B): D5 -> G5 -> F#5 -> D5 -> B4
            { step: at(5, 0), midi: 74, dur: 4, vel: 0.84 },
            { step: at(5, 4), midi: 79, dur: 4, vel: 0.86 },
            { step: at(5, 8), midi: 78, dur: 4, vel: 0.82 },
            { step: at(5, 12), midi: 71, dur: 4, vel: 0.78 },
          ],
        },
        // Expressive Violin answering Bars 2-3 (Dm -> E7) & Bars 6-7 (F#°7 -> B7)!
        {
          voice: 'violin',
          pan: -0.2,
          notes: [
            // Bar 2 (Dm): F5 -> A5 -> G5 -> F5 -> E5
            { step: at(2, 0), midi: 77, dur: 4, vel: 0.88 },
            { step: at(2, 4), midi: 81, dur: 4, vel: 0.92 },
            { step: at(2, 8), midi: 79, dur: 3, vel: 0.86 },
            { step: at(2, 11), midi: 77, dur: 2, vel: 0.82 },
            { step: at(2, 13), midi: 76, dur: 3, vel: 0.84 },
            // Bar 3 (E7): G#5 -> F5 -> E5 -> D5 -> B4 (exotic harmonic-minor pull!)
            { step: at(3, 0), midi: 80, dur: 6, vel: 0.94 },
            { step: at(3, 6), midi: 77, dur: 2, vel: 0.86 },
            { step: at(3, 8), midi: 76, dur: 3, vel: 0.86 },
            { step: at(3, 11), midi: 74, dur: 2, vel: 0.82 },
            { step: at(3, 13), midi: 71, dur: 3, vel: 0.84 },
            // Bar 6 (F#°7): C6 -> A5 -> F#5 -> D#5 dramatic diminished cascade!
            { step: at(6, 0), midi: 84, dur: 4, vel: 0.94 },
            { step: at(6, 4), midi: 81, dur: 4, vel: 0.9 },
            { step: at(6, 8), midi: 78, dur: 4, vel: 0.88 },
            { step: at(6, 12), midi: 75, dur: 4, vel: 0.9 },
            // Bar 7 (B7): F#5 -> A5 -> B5 held right before the hush of the Inked Well!
            { step: at(7, 0), midi: 78, dur: 4, vel: 0.88 },
            { step: at(7, 4), midi: 81, dur: 4, vel: 0.9 },
            { step: at(7, 8), midi: 83, dur: 8, vel: 0.92 },
          ],
        },
        // Adaptive Combat Harpsichord shimmer
        {
          voice: 'harpsichord',
          pan: 0.36,
          minIntensity: 0.3,
          notes: buildPoolPattern(CRYPT_B_POOLS, HARPSI_COUNTER_PAT, HARPSI_COUNTER_VEL, 2),
        },
      ],
      drums:
        'F..w..f.F..w.fw.' +
        'F..w..f.F..w.f.w' +
        'F..w..f.F..w.fw.' +
        'F..w..f.W.w.f.W.' +
        'F..w..f.F..w.fw.' +
        'F..w..f.F..w.f.w' +
        'F..w.f..F.w.f.w.' +
        'F..w..f.W.fwC...',
      drumsMinIntensity: 0,
      drumsGain: 0.78,
      combatDrums:
        'T..hS..fT.t.S.fh' +
        'T..hS..fT..tS.fh' +
        'T..hS..fT.t.S.fh' +
        'T..hS..fT.ttS.W.' +
        'T..hS..fT.t.S.fh' +
        'T..hS..fT..tS.fh' +
        'T..hS.t.T.t.S.t.' +
        'T.t.S.t.T.ttS.C.',
      combatDrumsGain: 0.9,
    },

    // =========================================================================
    // V. THE INKED WELL — SUBTERRANEAN BREAKDOWN (Bars 29-36 | 8 bars | ~18.5s)
    // Repentant-inspired atmospheric drop: echoing Celesta drips, hollow Bone-Marimba
    // 3-over-4 polyrhythm, spectral Choir, Bloom Synths, lone Bell Toll -> gradual rebuild!
    // =========================================================================
    wellC: {
      id: 'wellC',
      label: 'V. THE INKED WELL',
      bars: 8,
      timpaniRoots: [40, 41, 37, 35, 33, 41, 42, 35],
      chords: [
        { step: at(0, 0), notes: [52, 59, 64, 66], dur: 16, vel: 0.48, voice: 'choir' }, // Em(add9)
        { step: at(1, 0), notes: [53, 60, 64, 71], dur: 16, vel: 0.5, voice: 'choir' }, // Fmaj7(#11) eerie glow!
        { step: at(2, 0), notes: [49, 55, 58, 64], dur: 16, vel: 0.5, voice: 'choir' }, // C#°7
        { step: at(3, 0), notes: [47, 52, 59, 67], dur: 16, vel: 0.52, voice: 'choir' }, // Em/B
        { step: at(4, 0), notes: [45, 52, 57, 60], dur: 16, vel: 0.52, voice: 'choir' }, // Am
        { step: at(5, 0), notes: [53, 60, 65, 69], dur: 16, vel: 0.54, voice: 'choir' }, // F
        { step: at(6, 0), notes: [42, 48, 54, 57], dur: 16, vel: 0.6, voice: 'pipeOrgan' }, // F#°7 rebuild!
        { step: at(7, 0), notes: [47, 54, 59, 64], dur: 8, vel: 0.62, voice: 'pipeOrgan' }, // B7sus4
        { step: at(7, 8), notes: [47, 54, 59, 63], dur: 8, vel: 0.72, voice: 'pipeOrgan' }, // B7!
        // Strange drifting subterranean blooms
        { step: at(1, 2), notes: [65, 71, 76], dur: 14, vel: 0.46, voice: 'bloomSynth', pan: -0.36 },
        { step: at(4, 2), notes: [60, 64, 71], dur: 14, vel: 0.48, voice: 'bloomSynth', pan: 0.36 },
      ],
      layers: [
        // Hypnotic 3-step-spaced Bone-Marimba subterranean drip ostinato (bars 0-5)
        {
          voice: 'boneMarimba',
          pan: 0.32,
          notes: [
            // Bar 0 (Em9)
            { step: at(0, 0), midi: 64, dur: 2, vel: 0.62 },
            { step: at(0, 3), midi: 66, dur: 2, vel: 0.58 },
            { step: at(0, 6), midi: 67, dur: 2, vel: 0.64 },
            { step: at(0, 9), midi: 71, dur: 2, vel: 0.6 },
            { step: at(0, 12), midi: 67, dur: 2, vel: 0.58 },
            // Bar 1 (Fmaj7#11)
            { step: at(1, 0), midi: 65, dur: 2, vel: 0.64 },
            { step: at(1, 3), midi: 69, dur: 2, vel: 0.6 },
            { step: at(1, 6), midi: 71, dur: 2, vel: 0.66 },
            { step: at(1, 9), midi: 69, dur: 2, vel: 0.58 },
            { step: at(1, 12), midi: 65, dur: 2, vel: 0.58 },
            // Bar 2 (C#°7)
            { step: at(2, 0), midi: 61, dur: 2, vel: 0.64 },
            { step: at(2, 3), midi: 64, dur: 2, vel: 0.6 },
            { step: at(2, 6), midi: 67, dur: 2, vel: 0.64 },
            { step: at(2, 9), midi: 70, dur: 2, vel: 0.62 },
            { step: at(2, 12), midi: 67, dur: 2, vel: 0.58 },
            // Bar 3 (Em/B)
            { step: at(3, 0), midi: 59, dur: 2, vel: 0.62 },
            { step: at(3, 3), midi: 64, dur: 2, vel: 0.6 },
            { step: at(3, 6), midi: 67, dur: 2, vel: 0.64 },
            { step: at(3, 9), midi: 66, dur: 2, vel: 0.6 },
            { step: at(3, 12), midi: 64, dur: 2, vel: 0.58 },
            // Bar 4 (Am)
            { step: at(4, 0), midi: 57, dur: 2, vel: 0.64 },
            { step: at(4, 3), midi: 60, dur: 2, vel: 0.6 },
            { step: at(4, 6), midi: 64, dur: 2, vel: 0.66 },
            { step: at(4, 9), midi: 69, dur: 2, vel: 0.64 },
            { step: at(4, 12), midi: 64, dur: 2, vel: 0.6 },
            // Bar 5 (F)
            { step: at(5, 0), midi: 60, dur: 2, vel: 0.66 },
            { step: at(5, 3), midi: 65, dur: 2, vel: 0.64 },
            { step: at(5, 6), midi: 69, dur: 2, vel: 0.68 },
            { step: at(5, 9), midi: 65, dur: 2, vel: 0.62 },
            { step: at(5, 12), midi: 60, dur: 2, vel: 0.6 },
            // Bars 6-7: tightening 8th-note rise into Finale!
            { step: at(6, 0), midi: 60, dur: 2, vel: 0.68 },
            { step: at(6, 4), midi: 63, dur: 2, vel: 0.7 },
            { step: at(6, 8), midi: 66, dur: 2, vel: 0.74 },
            { step: at(6, 12), midi: 69, dur: 2, vel: 0.76 },
            { step: at(7, 0), midi: 71, dur: 2, vel: 0.78 },
            { step: at(7, 4), midi: 72, dur: 2, vel: 0.78 },
            { step: at(7, 8), midi: 75, dur: 2, vel: 0.82 },
            { step: at(7, 12), midi: 78, dur: 2, vel: 0.86 },
          ],
        },
        // Sparse melancholic Nylon Guitar returning to full 16ths on Bars 6-7!
        {
          voice: 'nylonGuitar',
          pan: -0.26,
          notes: [
            { step: at(0, 0), midi: 52, dur: 6, vel: 0.72 },
            { step: at(0, 8), midi: 59, dur: 6, vel: 0.64 },
            { step: at(1, 0), midi: 53, dur: 6, vel: 0.74 },
            { step: at(1, 8), midi: 60, dur: 6, vel: 0.64 },
            { step: at(2, 0), midi: 49, dur: 6, vel: 0.74 },
            { step: at(2, 8), midi: 55, dur: 6, vel: 0.66 },
            { step: at(3, 0), midi: 47, dur: 6, vel: 0.76 },
            { step: at(3, 8), midi: 59, dur: 6, vel: 0.68 },
            { step: at(4, 0), midi: 45, dur: 6, vel: 0.76 },
            { step: at(4, 6), midi: 52, dur: 4, vel: 0.66 },
            { step: at(4, 10), midi: 60, dur: 6, vel: 0.68 },
            { step: at(5, 0), midi: 53, dur: 6, vel: 0.78 },
            { step: at(5, 6), midi: 60, dur: 4, vel: 0.68 },
            { step: at(5, 10), midi: 65, dur: 6, vel: 0.7 },
            // Bars 6-7: driving fingerpick ramps right back in!
            ...buildPoolPattern(
              [
                [42, 48, 54, 57, 63],
                [47, 54, 59, 63, 66],
              ],
              CATACOMB_GUITAR_PAT,
              CATACOMB_GUITAR_VEL,
              2,
            ).map((n) => ({ ...n, step: n.step + at(6, 0) })),
          ],
        },
        // Crystalline echoing Celesta water-drops falling into the abyss
        {
          voice: 'celesta',
          pan: -0.34,
          notes: [
            { step: at(0, 2), midi: 76, dur: 5, vel: 0.64 },
            { step: at(0, 10), midi: 78, dur: 5, vel: 0.6 },
            { step: at(1, 2), midi: 83, dur: 5, vel: 0.68 },
            { step: at(1, 10), midi: 77, dur: 5, vel: 0.62 },
            { step: at(2, 2), midi: 79, dur: 5, vel: 0.66 },
            { step: at(2, 10), midi: 73, dur: 5, vel: 0.62 },
            { step: at(3, 2), midi: 76, dur: 5, vel: 0.68 },
            { step: at(3, 10), midi: 71, dur: 6, vel: 0.64 },
            { step: at(4, 2), midi: 81, dur: 5, vel: 0.68 },
            { step: at(4, 10), midi: 76, dur: 5, vel: 0.64 },
            { step: at(5, 2), midi: 81, dur: 5, vel: 0.7 },
            { step: at(5, 10), midi: 77, dur: 5, vel: 0.66 },
            { step: at(6, 4), midi: 78, dur: 4, vel: 0.72 },
            { step: at(6, 12), midi: 81, dur: 4, vel: 0.76 },
            { step: at(7, 4), midi: 83, dur: 4, vel: 0.78 },
            { step: at(7, 12), midi: 87, dur: 4, vel: 0.82 },
          ],
        },
        // Deep mournful Cello rising slowly out of the dark across Bars 4-7!
        {
          voice: 'cello',
          pan: 0.1,
          notes: [
            { step: at(0, 0), midi: 40, dur: 16, vel: 0.58 },
            { step: at(1, 0), midi: 41, dur: 16, vel: 0.6 },
            { step: at(2, 0), midi: 37, dur: 16, vel: 0.62 },
            { step: at(3, 0), midi: 35, dur: 16, vel: 0.64 },
            { step: at(4, 0), midi: 57, dur: 8, vel: 0.72 }, // A3
            { step: at(4, 8), midi: 60, dur: 8, vel: 0.74 }, // C4
            { step: at(5, 0), midi: 65, dur: 8, vel: 0.78 }, // F4
            { step: at(5, 8), midi: 64, dur: 8, vel: 0.76 }, // E4
            { step: at(6, 0), midi: 63, dur: 8, vel: 0.8 }, // D#4
            { step: at(6, 8), midi: 66, dur: 8, vel: 0.84 }, // F#4
            { step: at(7, 0), midi: 59, dur: 8, vel: 0.82 }, // B3
            { step: at(7, 8), midi: 63, dur: 8, vel: 0.88 }, // D#4 -> launches Finale!
          ],
        },
      ],
      // Lone Cathedral Bell Toll on Bar 29, soft bone-clave heartbeat returning on Bar 33, swell on Bar 36!
      drums:
        'B...............' +
        '................' +
        '................' +
        '................' +
        'F...w.......w...' +
        'F...w...f...w.w.' +
        'F..w..f.F..w.fw.' +
        'F.w.F.w.T.t.C.TT',
      drumsMinIntensity: 0,
      drumsGain: 0.72,
      combatDrums:
        'T...............' +
        '........t.......' +
        'T...............' +
        '........t...s...' +
        'T...h...t...s...' +
        'T...h.t.s..h.t..' +
        'T..hS..hT.t.S.hh' +
        'T.t.S.t.T.ttS.SS',
      combatDrumsGain: 0.8,
    },

    // =========================================================================
    // VI. CATACOMB FINALE & SEAMLESS TURNAROUND (Bars 37-44 | 8 bars | ~18.5s)
    // Full-ensemble triumph peaking on B5 -> C6 -> B5, then stripping back gracefully on
    // Bar 44 (B7) to solo Nylon Guitar + Bone-Marimba + Celesta landing right on Bar 1 Em!
    // =========================================================================
    finale: {
      id: 'finale',
      label: 'VI. CATACOMB FINALE',
      bars: 8,
      timpaniRoots: [40, 36, 33, 35, 40, 41, 36, 35],
      chords: [
        { step: at(0, 0), notes: [52, 59, 64, 67], dur: 16, vel: 0.68, voice: 'pipeOrgan' },
        { step: at(0, 0), notes: [52, 59, 64, 67], dur: 16, vel: 0.44, voice: 'choir' },
        { step: at(1, 0), notes: [48, 55, 60, 64], dur: 16, vel: 0.66, voice: 'pipeOrgan' },
        { step: at(2, 0), notes: [45, 52, 57, 60], dur: 16, vel: 0.66, voice: 'pipeOrgan' },
        { step: at(3, 0), notes: [47, 54, 59, 63], dur: 16, vel: 0.72, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [52, 59, 64, 67], dur: 16, vel: 0.72, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [52, 59, 64, 67], dur: 16, vel: 0.48, voice: 'choir' },
        { step: at(5, 0), notes: [53, 60, 65, 69], dur: 16, vel: 0.74, voice: 'pipeOrgan' },
        { step: at(5, 0), notes: [53, 60, 65, 69], dur: 16, vel: 0.5, voice: 'choir' },
        { step: at(6, 0), notes: [48, 57, 60, 64], dur: 16, vel: 0.68, voice: 'pipeOrgan' },
        // Bar 44 (B7): eases open after beat 2 so solo guitar + marimba loop straight into Bar 1!
        { step: at(7, 0), notes: [47, 54, 59, 63], dur: 9, vel: 0.62, voice: 'pipeOrgan' },
      ],
      layers: [
        // Nylon Guitar full ostinato (Bars 0-6) + tight seamless dominant turnaround on Bar 7!
        {
          voice: 'nylonGuitar',
          pan: -0.28,
          notes: [
            ...buildPoolPattern(THEME_A_POOLS.slice(0, 7), CATACOMB_GUITAR_PAT, CATACOMB_GUITAR_VEL, 2),
            // Bar 7 (B7): crisp fingerpicked turnaround resolving directly to Bar 1 E3!
            { step: at(7, 0), midi: 47, dur: 3, vel: 0.86 },
            { step: at(7, 3), midi: 54, dur: 2, vel: 0.72 },
            { step: at(7, 5), midi: 59, dur: 2, vel: 0.76 },
            { step: at(7, 7), midi: 63, dur: 2, vel: 0.8 },
            { step: at(7, 9), midi: 66, dur: 2, vel: 0.78 },
            { step: at(7, 11), midi: 63, dur: 2, vel: 0.72 },
            { step: at(7, 13), midi: 59, dur: 2, vel: 0.68 },
            { step: at(7, 15), midi: 54, dur: 1, vel: 0.62 },
          ],
        },
        // Harpsichord interlocking sparkle across peak Bars 0-6
        {
          voice: 'harpsichord',
          pan: 0.34,
          notes: buildPoolPattern(THEME_A_POOLS.slice(0, 7), HARPSI_COUNTER_PAT, HARPSI_COUNTER_VEL, 2),
        },
        // Bone-Marimba carrying the catacomb heartbeat right across the Bar 44 -> Bar 1 seam!
        {
          voice: 'boneMarimba',
          pan: 0.28,
          notes: buildPoolPattern(THEME_A_POOLS, BONE_MARIMBA_PAT, BONE_MARIMBA_VEL, 2),
        },
        // Contrabass foundation tapering gracefully on Bar 44 beat 3
        {
          voice: 'contrabass',
          pan: 0,
          notes: [
            ...THEME_A_BASS.filter((n) => n.step < at(7, 0)),
            { step: at(7, 0), midi: 35, dur: 10, vel: 0.86 },
          ],
        },
        // Soaring Violin Finale Theme peaking at B5 -> C6 -> B5!
        {
          voice: 'violin',
          pan: -0.14,
          notes: [
            { step: at(0, 0), midi: 76, dur: 4, vel: 0.92 },
            { step: at(0, 4), midi: 79, dur: 2, vel: 0.88 },
            { step: at(0, 6), midi: 78, dur: 4, vel: 0.92 },
            { step: at(0, 10), midi: 76, dur: 3, vel: 0.86 },
            { step: at(0, 13), midi: 71, dur: 3, vel: 0.82 },
            { step: at(1, 0), midi: 72, dur: 2, vel: 0.84 },
            { step: at(1, 2), midi: 76, dur: 2, vel: 0.88 },
            { step: at(1, 4), midi: 79, dur: 6, vel: 0.94 },
            { step: at(1, 10), midi: 81, dur: 3, vel: 0.88 },
            { step: at(1, 13), midi: 79, dur: 3, vel: 0.84 },
            { step: at(2, 0), midi: 76, dur: 4, vel: 0.88 },
            { step: at(2, 4), midi: 81, dur: 6, vel: 0.92 },
            { step: at(2, 10), midi: 79, dur: 3, vel: 0.86 },
            { step: at(2, 13), midi: 76, dur: 3, vel: 0.84 },
            { step: at(3, 0), midi: 75, dur: 6, vel: 0.9 },
            { step: at(3, 6), midi: 78, dur: 2, vel: 0.88 },
            { step: at(3, 8), midi: 83, dur: 8, vel: 0.94 }, // B5
            { step: at(4, 0), midi: 83, dur: 6, vel: 0.96 }, // B5 triumphant sustain
            { step: at(4, 6), midi: 81, dur: 2, vel: 0.88 },
            { step: at(4, 8), midi: 79, dur: 4, vel: 0.9 },
            { step: at(4, 12), midi: 76, dur: 4, vel: 0.86 },
            { step: at(5, 0), midi: 84, dur: 6, vel: 0.98 }, // C6 Phrygian climax!
            { step: at(5, 6), midi: 83, dur: 2, vel: 0.9 },
            { step: at(5, 8), midi: 81, dur: 4, vel: 0.92 },
            { step: at(5, 12), midi: 77, dur: 4, vel: 0.88 },
            { step: at(6, 0), midi: 81, dur: 4, vel: 0.92 },
            { step: at(6, 4), midi: 79, dur: 4, vel: 0.88 },
            { step: at(6, 8), midi: 76, dur: 4, vel: 0.86 },
            { step: at(6, 12), midi: 72, dur: 4, vel: 0.84 },
            { step: at(7, 0), midi: 75, dur: 8, vel: 0.86 }, // D#5 releases cleanly on beat 3!
          ],
        },
        // Cello driving heroic low harmony
        {
          voice: 'cello',
          pan: 0.2,
          notes: [
            { step: at(0, 0), midi: 64, dur: 8, vel: 0.8 },
            { step: at(0, 8), midi: 59, dur: 8, vel: 0.78 },
            { step: at(1, 0), midi: 60, dur: 8, vel: 0.8 },
            { step: at(1, 8), midi: 64, dur: 8, vel: 0.8 },
            { step: at(2, 0), midi: 57, dur: 8, vel: 0.8 },
            { step: at(2, 8), midi: 60, dur: 8, vel: 0.8 },
            { step: at(3, 0), midi: 59, dur: 8, vel: 0.82 },
            { step: at(3, 8), midi: 63, dur: 8, vel: 0.84 },
            { step: at(4, 0), midi: 64, dur: 8, vel: 0.84 },
            { step: at(4, 8), midi: 67, dur: 8, vel: 0.84 },
            { step: at(5, 0), midi: 65, dur: 8, vel: 0.86 },
            { step: at(5, 8), midi: 69, dur: 8, vel: 0.86 },
            { step: at(6, 0), midi: 64, dur: 8, vel: 0.84 },
            { step: at(6, 8), midi: 60, dur: 8, vel: 0.82 },
            { step: at(7, 0), midi: 59, dur: 9, vel: 0.78 },
          ],
        },
        // Solo Celesta seamless bridge-back motif on Bar 44 beats 2-4 -> drops straight into Bar 1 Em!
        {
          voice: 'celesta',
          pan: -0.3,
          notes: [
            { step: at(7, 8), midi: 75, dur: 3, vel: 0.72 }, // D#5
            { step: at(7, 10), midi: 78, dur: 2, vel: 0.7 }, // F#5
            { step: at(7, 12), midi: 76, dur: 2, vel: 0.68 }, // E5
            { step: at(7, 14), midi: 71, dur: 2, vel: 0.7 }, // B4 -> resolves cleanly to Bar 1 Em!
          ],
        },
        // Adaptive Combat Brass Horn roar
        {
          voice: 'horn',
          pan: 0.14,
          minIntensity: 0.3,
          notes: THEME_A_COMBAT_HORN.filter((n) => n.step < at(7, 8)),
        },
      ],
      drums:
        'F..w.f.wF..w.fw.' +
        'F..w.f.wF.tw.f.w' +
        'F..w.f.wF..w.fw.' +
        'F..w.f.wT.t.W.f.' +
        'F..w.f.wF..w.fw.' +
        'F..w.f.wF.tw.f.w' +
        'F..w.f.wT.t.W.f.' +
        'B.......w...w.f.',
      drumsMinIntensity: 0,
      drumsGain: 0.8,
      combatDrums:
        'T.h.S..fT.thS.fh' +
        'T.h.S..fT..hS.fH' +
        'T.h.S..fT.thS.fh' +
        'T.h.S..fT.ttS.tS' +
        'T.h.S..fT.thS.fh' +
        'T.h.S..fT..hS.fH' +
        'T.h.S.t.T.ttS.tS' +
        'T.......t.......',
      combatDrumsGain: 0.92,
    },
  },
};
