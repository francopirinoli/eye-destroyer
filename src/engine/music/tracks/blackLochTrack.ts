import { ChordEvent, ComposedTrack, NoteEvent } from '../types';

/** Helper: converts (bar 0-indexed, stepInBar 0..11 in 6/8 meter) to absolute section step. */
function at(bar: number, step: number): number {
  return bar * 12 + step;
}

function buildPattern(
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
// SECRET TRACK A (v6.0): THE BLACK LOCH — "DEPTHS OF THE BLACK LOCH"
// Key: D Dorian -> D Phrygian (darkening as S'gothra's trench deepens!)
// Meter: Swaying 6/8 Abyssal Underwater Waltz (12 steps/bar) | 84 BPM | 40 Bars
// Sonic Palette: Glass Harp caustics, echoing Water Drops, Concert Harp ripples,
//   nocturnal Bass Clarinet melody, deep Cello & Contrabass undertow, sunken Choir,
//   Submerged Cistern Gong ('D') & resonant Frame Drum ('F'/'f') currents!
// =========================================================================

const LOCH_RIPPLE_PAT = [0, 2, 1, 3, 2, 4, 3, 2, 1, 4, 3, 2];
const LOCH_RIPPLE_VEL = [0.82, 0.56, 0.64, 0.76, 0.58, 0.84, 0.72, 0.54, 0.62, 0.8, 0.6, 0.52];

const BUBBLE_PAT = [4, -1, -1, -1, 3, -1, 2, -1, -1, 4, -1, 3];
const BUBBLE_VEL = [0.64, 0, 0, 0, 0.52, 0, 0.46, 0, 0, 0.58, 0, 0.48];

const MAELSTROM_PAT = [0, 1, 3, 2, 4, 3, 0, 2, 4, 3, 2, 1];
const MAELSTROM_VEL = [0.9, 0.64, 0.78, 0.7, 0.88, 0.66, 0.86, 0.62, 0.84, 0.72, 0.64, 0.58];

// I. Sunken Jetty (6 bars): Dm9 -> G/D -> Dm9 -> Bbmaj7 -> Gm9 -> A7sus4
const JETTY_POOLS: number[][] = [
  [50, 57, 62, 64, 69], // Dm9 (D3 A3 D4 E4 A4)
  [50, 55, 59, 62, 67], // G/D (radiant Dorian B3!)
  [50, 57, 62, 65, 69], // Dm
  [46, 53, 57, 62, 65], // Bbmaj7
  [43, 50, 55, 57, 62], // Gm9
  [45, 52, 57, 62, 64], // A7sus4
];

// II. Bioluminescent Shoals (8 bars): Dm9 -> Bbmaj7 -> G(add9) -> A7 -> Dm9 -> C(add9) -> Bbmaj7 -> Eb/D (Phrygian shadow!)
const SHOALS_POOLS: number[][] = [
  [50, 57, 62, 64, 69], // 0: Dm9
  [46, 53, 57, 62, 65], // 1: Bbmaj7
  [43, 50, 55, 59, 64], // 2: G(add9) — bright Dorian B3!
  [45, 52, 57, 61, 64], // 3: A7
  [50, 57, 62, 65, 69], // 4: Dm
  [48, 55, 60, 62, 67], // 5: C(add9)
  [46, 53, 57, 62, 65], // 6: Bbmaj7
  [50, 55, 58, 63, 67], // 7: Eb/D (Phrygian bII Eb4 shiver!)
];

const SHOALS_BASS: NoteEvent[] = [
  { step: at(0, 0), midi: 38, dur: 6, vel: 0.86 },
  { step: at(0, 6), midi: 38, dur: 4, vel: 0.7 },
  { step: at(0, 10), midi: 45, dur: 2, vel: 0.64 },
  { step: at(1, 0), midi: 34, dur: 6, vel: 0.84 },
  { step: at(1, 6), midi: 34, dur: 4, vel: 0.68 },
  { step: at(1, 10), midi: 41, dur: 2, vel: 0.62 },
  { step: at(2, 0), midi: 43, dur: 6, vel: 0.86 },
  { step: at(2, 6), midi: 43, dur: 4, vel: 0.72 },
  { step: at(2, 10), midi: 40, dur: 2, vel: 0.64 },
  { step: at(3, 0), midi: 45, dur: 6, vel: 0.88 },
  { step: at(3, 6), midi: 43, dur: 3, vel: 0.72 },
  { step: at(3, 9), midi: 40, dur: 3, vel: 0.7 },
  { step: at(4, 0), midi: 38, dur: 6, vel: 0.88 },
  { step: at(4, 6), midi: 38, dur: 4, vel: 0.72 },
  { step: at(4, 10), midi: 41, dur: 2, vel: 0.66 },
  { step: at(5, 0), midi: 36, dur: 6, vel: 0.86 },
  { step: at(5, 6), midi: 43, dur: 4, vel: 0.72 },
  { step: at(5, 10), midi: 40, dur: 2, vel: 0.66 },
  { step: at(6, 0), midi: 34, dur: 6, vel: 0.86 },
  { step: at(6, 6), midi: 41, dur: 4, vel: 0.74 },
  { step: at(6, 10), midi: 38, dur: 2, vel: 0.66 },
  { step: at(7, 0), midi: 39, dur: 6, vel: 0.9 }, // Eb2 Phrygian tension!
  { step: at(7, 6), midi: 38, dur: 6, vel: 0.82 },
];

const SHOALS_CLARINET: NoteEvent[] = [
  // Bar 0 (Dm9): A4 -> F5 -> E5 -> D5
  { step: at(0, 0), midi: 69, dur: 3, vel: 0.8 },
  { step: at(0, 3), midi: 77, dur: 4, vel: 0.9 },
  { step: at(0, 7), midi: 76, dur: 2, vel: 0.82 },
  { step: at(0, 9), midi: 74, dur: 3, vel: 0.84 },
  // Bar 1 (Bbmaj7): F5 -> D5 -> C5 -> A4
  { step: at(1, 0), midi: 77, dur: 5, vel: 0.86 },
  { step: at(1, 5), midi: 74, dur: 1, vel: 0.74 },
  { step: at(1, 6), midi: 72, dur: 3, vel: 0.82 },
  { step: at(1, 9), midi: 69, dur: 3, vel: 0.78 },
  // Bar 2 (Gadd9 — Dorian B4!): B4 -> D5 -> G5 -> F#5? No, E5 -> D5!
  { step: at(2, 0), midi: 71, dur: 3, vel: 0.84 },
  { step: at(2, 3), midi: 74, dur: 3, vel: 0.86 },
  { step: at(2, 6), midi: 79, dur: 4, vel: 0.92 },
  { step: at(2, 10), midi: 76, dur: 2, vel: 0.82 },
  // Bar 3 (A7): E5 -> C#5 -> E5 -> G5
  { step: at(3, 0), midi: 76, dur: 5, vel: 0.88 },
  { step: at(3, 5), midi: 73, dur: 4, vel: 0.82 },
  { step: at(3, 9), midi: 76, dur: 3, vel: 0.84 },
  // Bar 4 (Dm): A4 -> D5 -> F5 -> A5 -> G5
  { step: at(4, 0), midi: 69, dur: 2, vel: 0.8 },
  { step: at(4, 2), midi: 74, dur: 1, vel: 0.76 },
  { step: at(4, 3), midi: 77, dur: 4, vel: 0.9 },
  { step: at(4, 7), midi: 81, dur: 3, vel: 0.94 },
  { step: at(4, 10), midi: 79, dur: 2, vel: 0.84 },
  // Bar 5 (Cadd9): G5 -> E5 -> D5 -> C5
  { step: at(5, 0), midi: 79, dur: 5, vel: 0.88 },
  { step: at(5, 5), midi: 76, dur: 2, vel: 0.8 },
  { step: at(5, 7), midi: 74, dur: 2, vel: 0.78 },
  { step: at(5, 9), midi: 72, dur: 3, vel: 0.82 },
  // Bar 6 (Bbmaj7): D5 -> F5 -> E5 -> D5
  { step: at(6, 0), midi: 74, dur: 3, vel: 0.84 },
  { step: at(6, 3), midi: 77, dur: 4, vel: 0.88 },
  { step: at(6, 7), midi: 76, dur: 2, vel: 0.8 },
  { step: at(6, 9), midi: 74, dur: 3, vel: 0.82 },
  // Bar 7 (Eb/D Phrygian chill!): Eb5(hold) -> D5 -> Bb4
  { step: at(7, 0), midi: 75, dur: 6, vel: 0.92 },
  { step: at(7, 6), midi: 74, dur: 3, vel: 0.86 },
  { step: at(7, 9), midi: 70, dur: 3, vel: 0.8 },
];

// III. The Aboleth's Trench (8 bars): Deep D Phrygian suspense (Dm -> Eb -> Cm -> Dm -> Gm -> Eb -> F#dim7 -> A7b9)
const TRENCH_POOLS: number[][] = [
  [50, 57, 62, 65, 69], // Dm
  [51, 58, 63, 67, 70], // Eb (Phrygian bII!)
  [48, 55, 60, 63, 67], // Cm
  [50, 57, 62, 65, 69], // Dm
  [43, 50, 55, 58, 62], // Gm
  [51, 58, 63, 67, 70], // Eb
  [54, 57, 60, 63, 69], // F#dim7 eerie abyssal glare!
  [45, 52, 57, 58, 64], // A7b9
];

const TRENCH_CELLO: NoteEvent[] = [
  { step: at(0, 0), midi: 50, dur: 6, vel: 0.86 },
  { step: at(0, 6), midi: 57, dur: 6, vel: 0.78 },
  { step: at(1, 0), midi: 51, dur: 6, vel: 0.9 },
  { step: at(1, 6), midi: 58, dur: 6, vel: 0.82 },
  { step: at(2, 0), midi: 48, dur: 6, vel: 0.84 },
  { step: at(2, 6), midi: 55, dur: 6, vel: 0.78 },
  { step: at(3, 0), midi: 50, dur: 9, vel: 0.88 },
  { step: at(3, 9), midi: 53, dur: 3, vel: 0.78 },
  { step: at(4, 0), midi: 43, dur: 6, vel: 0.88 },
  { step: at(4, 6), midi: 50, dur: 6, vel: 0.8 },
  { step: at(5, 0), midi: 51, dur: 6, vel: 0.92 },
  { step: at(5, 6), midi: 55, dur: 6, vel: 0.82 },
  { step: at(6, 0), midi: 54, dur: 6, vel: 0.9 },
  { step: at(6, 6), midi: 51, dur: 6, vel: 0.84 },
  { step: at(7, 0), midi: 45, dur: 6, vel: 0.92 },
  { step: at(7, 6), midi: 49, dur: 6, vel: 0.88 },
];

// IV. Maelstrom Surge (8 bars): Churning D Phrygian vortex climax!
const MAELSTROM_CHORDS: ChordEvent[] = [
  { step: at(0, 0), notes: [50, 57, 62, 65], dur: 12, vel: 0.62, voice: 'choir' },
  { step: at(1, 0), notes: [51, 58, 63, 67], dur: 12, vel: 0.66, voice: 'choir' },
  { step: at(2, 0), notes: [48, 55, 60, 63], dur: 12, vel: 0.62, voice: 'choir' },
  { step: at(3, 0), notes: [50, 57, 62, 65], dur: 12, vel: 0.64, voice: 'choir' },
  { step: at(4, 0), notes: [46, 53, 58, 62], dur: 12, vel: 0.68, voice: 'choir' },
  { step: at(5, 0), notes: [48, 55, 60, 63], dur: 12, vel: 0.66, voice: 'choir' },
  { step: at(6, 0), notes: [51, 58, 63, 67], dur: 12, vel: 0.72, voice: 'choir' },
  { step: at(7, 0), notes: [45, 52, 57, 61], dur: 12, vel: 0.74, voice: 'choir' },
];

const JETTY_CHORDS: ChordEvent[] = [
  { step: at(0, 0), notes: [50, 57, 62, 64], dur: 12, vel: 0.52, voice: 'glassHarp' },
  { step: at(1, 0), notes: [50, 55, 59, 62], dur: 12, vel: 0.54, voice: 'glassHarp' },
  { step: at(2, 0), notes: [50, 57, 62, 65], dur: 12, vel: 0.52, voice: 'glassHarp' },
  { step: at(3, 0), notes: [46, 53, 57, 62], dur: 12, vel: 0.54, voice: 'glassHarp' },
  { step: at(4, 0), notes: [43, 50, 55, 57], dur: 12, vel: 0.54, voice: 'glassHarp' },
  { step: at(5, 0), notes: [45, 52, 57, 62], dur: 12, vel: 0.56, voice: 'glassHarp' },
];

const SHOALS_CHORDS: ChordEvent[] = [
  { step: at(0, 0), notes: [50, 57, 62, 64], dur: 12, vel: 0.5, voice: 'cello' },
  { step: at(1, 0), notes: [46, 53, 57, 62], dur: 12, vel: 0.5, voice: 'cello' },
  { step: at(2, 0), notes: [43, 50, 55, 59], dur: 12, vel: 0.54, voice: 'cello' },
  { step: at(3, 0), notes: [45, 52, 57, 61], dur: 12, vel: 0.52, voice: 'cello' },
  { step: at(4, 0), notes: [50, 57, 62, 65], dur: 12, vel: 0.52, voice: 'cello' },
  { step: at(5, 0), notes: [48, 55, 60, 62], dur: 12, vel: 0.52, voice: 'cello' },
  { step: at(6, 0), notes: [46, 53, 57, 62], dur: 12, vel: 0.52, voice: 'cello' },
  { step: at(7, 0), notes: [50, 55, 58, 63], dur: 12, vel: 0.56, voice: 'cello' },
];

export const BLACK_LOCH_TRACK: ComposedTrack = {
  id: 'black_loch',
  title: 'DEPTHS OF THE BLACK LOCH',
  subtitle: 'Secret Floor · 6/8 D Dorian & Phrygian Abyssal Lake Waltz',
  bpm: 84,
  stepsPerBar: 12,
  swing: 0.04,
  arrangement: ['jetty', 'shoals', 'trench', 'maelstrom', 'shoals'],
  loopStartIndex: 1,
  sections: {
    jetty: {
      id: 'jetty',
      label: 'I. Sunken Jetty',
      bars: 6,
      timpaniRoots: [38, 38, 38, 34, 43, 45],
      chords: JETTY_CHORDS,
      layers: [
        { voice: 'concertHarp', pan: -0.25, notes: buildPattern(JETTY_POOLS, LOCH_RIPPLE_PAT, LOCH_RIPPLE_VEL, 2) },
        { voice: 'waterDrop', pan: 0.35, notes: buildPattern(JETTY_POOLS, BUBBLE_PAT, BUBBLE_VEL, 2) },
      ],
      drums: 'D.....f.....' + '......f..h..' + 'D.....f.....' + '......f..h..' + 'D.....f.....' + 'F.....f..h..',
      drumsMinIntensity: 0,
      drumsGain: 0.45,
      combatDrums: 'F..f..F..h..'.repeat(6),
      combatDrumsGain: 0.65,
    },
    shoals: {
      id: 'shoals',
      label: 'II. Bioluminescent Shoals',
      bars: 8,
      timpaniRoots: [38, 34, 43, 45, 38, 36, 34, 39],
      chords: SHOALS_CHORDS,
      layers: [
        { voice: 'contrabass', pan: 0, notes: SHOALS_BASS },
        { voice: 'concertHarp', pan: -0.3, notes: buildPattern(SHOALS_POOLS, LOCH_RIPPLE_PAT, LOCH_RIPPLE_VEL, 2) },
        { voice: 'waterDrop', pan: 0.4, notes: buildPattern(SHOALS_POOLS, BUBBLE_PAT, BUBBLE_VEL, 2) },
        { voice: 'bassClarinet', pan: 0.12, notes: SHOALS_CLARINET },
      ],
      drums: 'D..f..F..h..'.repeat(4) + 'D..f..F.fh..' + 'F..f..t..h..' + 'D..f..F..h..' + 'F..f..T..h..',
      drumsMinIntensity: 0,
      drumsGain: 0.55,
      combatDrums: 'T..h..S..h.h'.repeat(8),
      combatDrumsGain: 0.72,
    },
    trench: {
      id: 'trench',
      label: "III. The Aboleth's Trench",
      bars: 8,
      timpaniRoots: [38, 39, 36, 38, 43, 39, 42, 45],
      chords: [
        { step: at(0, 0), notes: [50, 57, 62, 65], dur: 24, vel: 0.48, voice: 'choir' },
        { step: at(2, 0), notes: [48, 55, 60, 63], dur: 24, vel: 0.5, voice: 'choir' },
        { step: at(4, 0), notes: [43, 50, 55, 58], dur: 24, vel: 0.54, voice: 'choir' },
        { step: at(6, 0), notes: [54, 57, 60, 63], dur: 12, vel: 0.58, voice: 'choir' },
        { step: at(7, 0), notes: [45, 52, 57, 58], dur: 12, vel: 0.62, voice: 'choir' },
      ],
      layers: [
        { voice: 'cello', pan: -0.15, notes: TRENCH_CELLO },
        { voice: 'glassHarp', pan: 0.28, notes: buildPattern(TRENCH_POOLS, LOCH_RIPPLE_PAT, LOCH_RIPPLE_VEL, 2) },
        { voice: 'waterDrop', pan: -0.38, notes: buildPattern(TRENCH_POOLS, BUBBLE_PAT, BUBBLE_VEL, 2) },
        { voice: 'celesta', pan: 0.2, minIntensity: 0.25, notes: buildPattern(TRENCH_POOLS, BUBBLE_PAT, BUBBLE_VEL, 3) },
      ],
      drums: 'D.....f..h..' + '......f..D..' + 'F.....f..h..' + '......f..t..' + 'D.....f..h..' + 'F.....f..h..' + 'D..f..F..h..' + 'T..f..T..S..',
      drumsMinIntensity: 0,
      drumsGain: 0.58,
      combatDrums: 'T..f.hS..t.h'.repeat(8),
      combatDrumsGain: 0.78,
    },
    maelstrom: {
      id: 'maelstrom',
      label: 'IV. Maelstrom Surge',
      bars: 8,
      timpaniRoots: [38, 39, 36, 38, 34, 36, 39, 45],
      chords: MAELSTROM_CHORDS,
      layers: [
        { voice: 'contrabass', pan: 0, notes: SHOALS_BASS },
        { voice: 'concertHarp', pan: -0.32, notes: buildPattern(TRENCH_POOLS, MAELSTROM_PAT, MAELSTROM_VEL, 2) },
        { voice: 'bassClarinet', pan: 0.14, notes: SHOALS_CLARINET },
        { voice: 'pizzicato', pan: 0.34, minIntensity: 0.15, notes: buildPattern(TRENCH_POOLS, MAELSTROM_PAT, MAELSTROM_VEL, 1) },
      ],
      drums: 'D..f.hT..f.h' + 'F..f.hS..t.h' + 'D..f.hT..f.h' + 'F..f.hS..t.h' + 'D..f.hT..f.h' + 'F..f.hS..t.h' + 'D..t.hT..S.h' + 'T.fT.fS.TS.C',
      drumsMinIntensity: 0,
      drumsGain: 0.74,
      combatDrums: 'G..h.tS..G.h'.repeat(8),
      combatDrumsGain: 0.85,
    },
  },
};
