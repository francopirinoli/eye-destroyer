import { ChordEvent, ComposedTrack, NoteEvent } from '../types';

/** Helper: converts (bar 0-indexed, stepInBar 0..11 in 6/8 meter) to absolute section step. */
function at(bar: number, step: number): number {
  return bar * 12 + step;
}

/**
 * Builds a 12-step (6/8 / 12/8 compound meter) undulating aquatic pattern across per-bar note pools.
 * Pool = [root, fifth, third/oct, color6thOr9th, highPeak].
 */
function build68Pattern(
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
// TRACK #3: DEPTH II — SUNKEN CISTERNS ("DROWNED AQUEDUCTS")
// Key: F# Dorian / F# Natural Minor (darkening to F# Phrygian in Undertow!)
// Meter: Swaying 6/8 Aquatic Barcarolle (12 steps/bar) | 88 BPM | 48 Bars (~1:38 loop)
// Sonic Identity (Zero Nylon Guitar, Zero Pipe Organ — completely unique!):
//   - Singing wet Glass Harp bowls, nocturnal woody Bass Clarinet lead,
//     Minnaert musical Water-Drops, Submerged Cistern Gong ('D'), Pizzicato tides,
//     Cello duet counterpoint, Celesta reflections & swirling 12/8 Undertow whirlpool!
// =========================================================================

// Swaying 6/8 "boat on subterranean water" rising-and-falling arpeggio (12 steps/bar!)
const WATER_SWAY_PAT = [0, 1, 2, 3, 2, 1, 0, 2, 3, 4, 3, 2];
const WATER_SWAY_VEL = [0.84, 0.56, 0.66, 0.78, 0.6, 0.52, 0.78, 0.6, 0.7, 0.86, 0.64, 0.56];

// Echoing off-beat Musical Water-Drop pattern (3-against-2 liquid sparkle across 6/8!)
const DROPLET_PAT = [4, -1, -1, 3, -1, 2, -1, 4, -1, -1, 3, -1];
const DROPLET_VEL = [0.68, 0, 0, 0.54, 0, 0.48, 0, 0.62, 0, 0, 0.52, 0];

// Churning 12/8 whirlpool triplet stabs for IV. The Undertow!
const WHIRLPOOL_PAT = [0, 2, 3, 1, 3, 4, 0, 3, 2, 4, 3, 1];
const WHIRLPOOL_VEL = [0.88, 0.6, 0.74, 0.82, 0.64, 0.8, 0.86, 0.62, 0.72, 0.9, 0.66, 0.58];

// Intro 6-bar pools: F#m9 -> B/F# -> F#m9 -> Dmaj7 -> Bm9 -> C#m7 (bittersweet F# Dorian shimmer!)
const INTRO_POOLS: number[][] = [
  [54, 61, 66, 68, 73], // 0: F#m9 (F#3 C#4 F#4 G#4 C#5)
  [54, 59, 63, 66, 71], // 1: B/F# (Dorian raised 6th D#4!)
  [54, 61, 66, 69, 73], // 2: F#m
  [50, 57, 61, 66, 69], // 3: Dmaj7
  [47, 54, 59, 61, 66], // 4: Bm9
  [49, 56, 61, 64, 68], // 5: C#m7
];

// Main Barcarolle 8-bar F# Dorian progression:
// F#m9 -> Dmaj7 -> Bm9 -> C#m7 -> F#m9 -> B(add9) (lush Dorian IV!) -> Dmaj7 -> C#7
const BARCAROLLE_POOLS: number[][] = [
  [54, 61, 66, 68, 73], // 0: F#m9
  [50, 57, 61, 66, 69], // 1: Dmaj7
  [47, 54, 59, 61, 66], // 2: Bm9
  [49, 56, 61, 64, 68], // 3: C#m7
  [54, 61, 66, 68, 73], // 4: F#m9
  [47, 54, 59, 63, 68], // 5: B(add9) — iconic radiant Dorian D#!
  [50, 57, 61, 66, 73], // 6: Dmaj7
  [49, 56, 61, 65, 68], // 7: C#7 (E# / F4 leading tone!)
];

// Swaying 6/8 Contrabass tide across the 8-bar Barcarolle
const BARCAROLLE_BASS: NoteEvent[] = [
  // Bar 0: F#m9
  { step: at(0, 0), midi: 42, dur: 6, vel: 0.86 },
  { step: at(0, 6), midi: 42, dur: 4, vel: 0.72 },
  { step: at(0, 10), midi: 49, dur: 2, vel: 0.66 },
  // Bar 1: Dmaj7
  { step: at(1, 0), midi: 38, dur: 6, vel: 0.84 },
  { step: at(1, 6), midi: 38, dur: 4, vel: 0.7 },
  { step: at(1, 10), midi: 45, dur: 2, vel: 0.64 },
  // Bar 2: Bm9
  { step: at(2, 0), midi: 35, dur: 6, vel: 0.84 },
  { step: at(2, 6), midi: 35, dur: 4, vel: 0.7 },
  { step: at(2, 10), midi: 42, dur: 2, vel: 0.66 },
  // Bar 3: C#m7
  { step: at(3, 0), midi: 37, dur: 6, vel: 0.86 },
  { step: at(3, 6), midi: 44, dur: 4, vel: 0.74 },
  { step: at(3, 10), midi: 40, dur: 2, vel: 0.68 },
  // Bar 4: F#m9
  { step: at(4, 0), midi: 42, dur: 6, vel: 0.88 },
  { step: at(4, 6), midi: 42, dur: 4, vel: 0.74 },
  { step: at(4, 10), midi: 45, dur: 2, vel: 0.68 },
  // Bar 5: B(add9) (Dorian IV!)
  { step: at(5, 0), midi: 47, dur: 6, vel: 0.88 },
  { step: at(5, 6), midi: 47, dur: 4, vel: 0.74 },
  { step: at(5, 10), midi: 44, dur: 2, vel: 0.68 },
  // Bar 6: Dmaj7
  { step: at(6, 0), midi: 38, dur: 6, vel: 0.86 },
  { step: at(6, 6), midi: 45, dur: 4, vel: 0.74 },
  { step: at(6, 10), midi: 42, dur: 2, vel: 0.68 },
  // Bar 7: C#7
  { step: at(7, 0), midi: 37, dur: 6, vel: 0.9 },
  { step: at(7, 6), midi: 41, dur: 3, vel: 0.78 }, // E#2!
  { step: at(7, 9), midi: 44, dur: 3, vel: 0.8 },
];

// Haunting Nocturnal Bass Clarinet Barcarolle Theme (expressive 6/8 lyrical arches!)
const BARCAROLLE_CLARINET: NoteEvent[] = [
  // Bar 0 (F#m9): C#4 -> A4 -> G#4 -> F#4
  { step: at(0, 0), midi: 61, dur: 3, vel: 0.78 },
  { step: at(0, 3), midi: 69, dur: 4, vel: 0.88 },
  { step: at(0, 7), midi: 68, dur: 2, vel: 0.8 },
  { step: at(0, 9), midi: 66, dur: 3, vel: 0.82 },
  // Bar 1 (Dmaj7): A4(hold) -> F#4 -> E4 -> C#4
  { step: at(1, 0), midi: 69, dur: 5, vel: 0.86 },
  { step: at(1, 5), midi: 66, dur: 1, vel: 0.72 },
  { step: at(1, 6), midi: 64, dur: 3, vel: 0.8 },
  { step: at(1, 9), midi: 61, dur: 3, vel: 0.76 },
  // Bar 2 (Bm9): D4 -> F#4 -> C#5 -> B4 -> A4
  { step: at(2, 0), midi: 62, dur: 2, vel: 0.78 },
  { step: at(2, 2), midi: 66, dur: 1, vel: 0.74 },
  { step: at(2, 3), midi: 73, dur: 4, vel: 0.9 },
  { step: at(2, 7), midi: 71, dur: 2, vel: 0.82 },
  { step: at(2, 9), midi: 69, dur: 3, vel: 0.8 },
  // Bar 3 (C#m7): G#4(hold) -> E4 -> G#4 -> B4
  { step: at(3, 0), midi: 68, dur: 6, vel: 0.86 },
  { step: at(3, 6), midi: 64, dur: 2, vel: 0.76 },
  { step: at(3, 8), midi: 68, dur: 2, vel: 0.8 },
  { step: at(3, 10), midi: 71, dur: 2, vel: 0.82 },
  // Bar 4 (F#m9): A4 -> C#5 -> B4 -> A4 -> G#4
  { step: at(4, 0), midi: 69, dur: 3, vel: 0.86 },
  { step: at(4, 3), midi: 73, dur: 4, vel: 0.92 },
  { step: at(4, 7), midi: 71, dur: 2, vel: 0.84 },
  { step: at(4, 9), midi: 69, dur: 2, vel: 0.8 },
  { step: at(4, 11), midi: 68, dur: 1, vel: 0.76 },
  // Bar 5 (Badd9 — luminous Dorian D#5!): F#4 -> B4 -> D#5(hold) -> C#5
  { step: at(5, 0), midi: 66, dur: 2, vel: 0.82 },
  { step: at(5, 2), midi: 71, dur: 1, vel: 0.78 },
  { step: at(5, 3), midi: 75, dur: 6, vel: 0.94 }, // D#5!
  { step: at(5, 9), midi: 73, dur: 3, vel: 0.86 },
  // Bar 6 (Dmaj7): A4 -> F#4 -> A4 -> C#5 -> B4
  { step: at(6, 0), midi: 69, dur: 3, vel: 0.84 },
  { step: at(6, 3), midi: 66, dur: 3, vel: 0.8 },
  { step: at(6, 6), midi: 69, dur: 2, vel: 0.82 },
  { step: at(6, 8), midi: 73, dur: 2, vel: 0.86 },
  { step: at(6, 10), midi: 71, dur: 2, vel: 0.82 },
  // Bar 7 (C#7): G#4(hold) -> F4(E#4) -> G#4
  { step: at(7, 0), midi: 68, dur: 6, vel: 0.88 },
  { step: at(7, 6), midi: 65, dur: 3, vel: 0.84 },
  { step: at(7, 9), midi: 68, dur: 3, vel: 0.82 },
];

// Combat-mode Dark Brass Horn Tide Swells for Barcarolle/Moss
const BARCAROLLE_COMBAT_HORN: NoteEvent[] = [
  { step: at(0, 0), midi: 54, dur: 6, vel: 0.78 },
  { step: at(1, 0), midi: 57, dur: 6, vel: 0.76 },
  { step: at(2, 0), midi: 59, dur: 6, vel: 0.78 },
  { step: at(3, 0), midi: 61, dur: 6, vel: 0.8 },
  { step: at(4, 0), midi: 66, dur: 6, vel: 0.84 },
  { step: at(5, 0), midi: 63, dur: 6, vel: 0.86 }, // Dorian D#4 horn gleam!
  { step: at(6, 0), midi: 61, dur: 6, vel: 0.8 },
  { step: at(7, 0), midi: 61, dur: 4, vel: 0.82 },
  { step: at(7, 6), midi: 65, dur: 6, vel: 0.88 },
];

// Section IV ("The Undertow") treacherous modal shift:
// F#m -> Gmaj7(bII!) -> Em/G -> C#7(b9) -> Bm -> G -> C°7 -> C#7
const UNDERTOW_POOLS: number[][] = [
  [54, 61, 66, 69, 73], // 0: F#m
  [55, 62, 66, 71, 74], // 1: Gmaj7 (dark Phrygian bII flood!)
  [52, 59, 64, 67, 71], // 2: Em
  [49, 55, 61, 65, 68], // 3: C#7(b9) (G + E# tritone vortex!)
  [47, 54, 59, 62, 66], // 4: Bm
  [55, 59, 62, 67, 71], // 5: G
  [48, 54, 57, 63, 66], // 6: C°7 (submerged diminished sinkhole!)
  [49, 56, 61, 65, 71], // 7: C#7
];

const UNDERTOW_CHORDS: ChordEvent[] = [
  { step: at(0, 0), notes: [54, 61, 66], dur: 12, vel: 0.46, voice: 'choir' },
  { step: at(1, 0), notes: [55, 62, 66, 71], dur: 12, vel: 0.54, voice: 'choir' },
  { step: at(2, 0), notes: [52, 59, 64, 67], dur: 12, vel: 0.5, voice: 'choir' },
  { step: at(3, 0), notes: [49, 55, 61, 65], dur: 12, vel: 0.58, voice: 'bloomSynth', pan: -0.3 },
  { step: at(4, 0), notes: [47, 54, 59, 62], dur: 12, vel: 0.52, voice: 'choir' },
  { step: at(5, 0), notes: [55, 59, 62, 67], dur: 12, vel: 0.54, voice: 'choir' },
  { step: at(6, 0), notes: [48, 54, 57, 63], dur: 12, vel: 0.62, voice: 'bloomSynth', pan: 0.3 },
  { step: at(7, 0), notes: [49, 56, 61, 65], dur: 12, vel: 0.6, voice: 'choir' },
];

export const FLOOR2_TRACK: ComposedTrack = {
  id: 'floor2',
  title: 'DROWNED AQUEDUCTS',
  subtitle: 'Depth II: Sunken Cisterns — 6/8 F# Dorian Aquatic Nocturne',
  bpm: 88,
  stepsPerBar: 12, // Authentic swaying 6/8 compound meter!
  swing: 0,
  arrangement: ['intro', 'barcarolle', 'moss', 'undertow', 'sanctuary', 'crest'],
  loopStartIndex: 0,
  sections: {
    // =========================================================================
    // I. DRIPPING VAULTS (Bars 1-6 | 6 bars | ~12.3s)
    // Submerged Gong + Singing Glass Harp veil + Echoing Water-Drops + Deep Contrabass pedal
    // =========================================================================
    intro: {
      id: 'intro',
      label: 'I. DRIPPING VAULTS',
      bars: 6,
      timpaniRoots: [42, 42, 42, 38, 35, 37],
      chords: [
        { step: at(0, 0), notes: [54, 61, 66, 68], dur: 12, vel: 0.56, voice: 'glassHarp' },
        { step: at(1, 0), notes: [54, 59, 63, 66], dur: 12, vel: 0.56, voice: 'glassHarp' },
        { step: at(2, 0), notes: [54, 61, 66, 69], dur: 12, vel: 0.58, voice: 'glassHarp' },
        { step: at(3, 0), notes: [50, 57, 61, 66], dur: 12, vel: 0.58, voice: 'glassHarp' },
        { step: at(4, 0), notes: [47, 54, 59, 61], dur: 12, vel: 0.6, voice: 'glassHarp' },
        { step: at(5, 0), notes: [49, 56, 61, 64], dur: 12, vel: 0.62, voice: 'glassHarp' },
        { step: at(4, 0), notes: [59, 66, 73], dur: 12, vel: 0.34, voice: 'choir' },
        { step: at(5, 0), notes: [61, 64, 68], dur: 12, vel: 0.4, voice: 'choir' },
      ],
      layers: [
        // Iconic cavern Water-Drop musical reflections!
        {
          voice: 'waterDrop',
          pan: 0.34,
          notes: build68Pattern(INTRO_POOLS, DROPLET_PAT, DROPLET_VEL, 3),
        },
        // Gentle swaying pizzicato entering on Bars 2-5
        {
          voice: 'pizzicato',
          pan: -0.26,
          notes: build68Pattern(INTRO_POOLS.slice(2), WATER_SWAY_PAT, WATER_SWAY_VEL, 2).map((n) => ({
            ...n,
            step: n.step + at(2, 0),
          })),
        },
        // Deep cistern Contrabass anchors
        {
          voice: 'contrabass',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 42, dur: 12, vel: 0.68 },
            { step: at(1, 0), midi: 42, dur: 12, vel: 0.66 },
            { step: at(2, 0), midi: 42, dur: 12, vel: 0.7 },
            { step: at(3, 0), midi: 38, dur: 12, vel: 0.7 },
            { step: at(4, 0), midi: 35, dur: 12, vel: 0.72 },
            { step: at(5, 0), midi: 37, dur: 12, vel: 0.76 },
          ],
        },
        // Sparse glassy celesta ripples
        {
          voice: 'celesta',
          pan: -0.34,
          notes: [
            { step: at(0, 6), midi: 78, dur: 6, vel: 0.56 },
            { step: at(1, 6), midi: 75, dur: 6, vel: 0.58 }, // Dorian D#5 gleam!
            { step: at(2, 6), midi: 73, dur: 6, vel: 0.56 },
            { step: at(3, 6), midi: 78, dur: 6, vel: 0.6 },
            { step: at(4, 6), midi: 73, dur: 6, vel: 0.6 },
            { step: at(5, 6), midi: 76, dur: 6, vel: 0.64 },
          ],
        },
      ],
      drums:
        'D...........' +
        '......w.....' +
        'F.....w..w..' +
        'F.....w..w..' +
        'F..w..f..w..' +
        'F..w..f.w.f.',
      drumsMinIntensity: 0,
      drumsGain: 0.68,
      combatDrums:
        'T.....t.....' +
        'T..h..t..h..' +
        'T..h..s..t..' +
        'T..h..s..t.h' +
        'T..h..S..t.h' +
        'T..t..S.ttS.',
      combatDrumsGain: 0.78,
    },

    // =========================================================================
    // II. THE FLOODED BARCAROLLE (Bars 7-14 | 8 bars | ~16.4s)
    // Woody nocturnal Bass Clarinet sings the F# Dorian melody over swaying 6/8 Pizzicato & Water-Drops!
    // =========================================================================
    barcarolle: {
      id: 'barcarolle',
      label: 'II. THE FLOODED BARCAROLLE',
      bars: 8,
      timpaniRoots: [42, 38, 35, 37, 42, 47, 38, 37],
      chords: [
        { step: at(0, 0), notes: [54, 61, 66], dur: 12, vel: 0.44, voice: 'glassHarp' },
        { step: at(1, 0), notes: [50, 57, 61], dur: 12, vel: 0.44, voice: 'glassHarp' },
        { step: at(2, 0), notes: [47, 54, 59], dur: 12, vel: 0.44, voice: 'glassHarp' },
        { step: at(3, 0), notes: [49, 56, 61], dur: 12, vel: 0.46, voice: 'glassHarp' },
        { step: at(4, 0), notes: [54, 61, 66, 68], dur: 12, vel: 0.48, voice: 'glassHarp' },
        { step: at(5, 0), notes: [47, 54, 59, 63], dur: 12, vel: 0.52, voice: 'glassHarp' },
        { step: at(6, 0), notes: [50, 57, 61, 66], dur: 12, vel: 0.48, voice: 'glassHarp' },
        { step: at(7, 0), notes: [49, 56, 61, 65], dur: 12, vel: 0.52, voice: 'glassHarp' },
      ],
      layers: [
        {
          voice: 'pizzicato',
          pan: -0.28,
          notes: build68Pattern(BARCAROLLE_POOLS, WATER_SWAY_PAT, WATER_SWAY_VEL, 2),
        },
        {
          voice: 'waterDrop',
          pan: 0.36,
          notes: build68Pattern(BARCAROLLE_POOLS, DROPLET_PAT, DROPLET_VEL, 3),
        },
        {
          voice: 'contrabass',
          pan: 0,
          notes: BARCAROLLE_BASS,
        },
        // Expressive woody Bass Clarinet carrying the main Sunken Cisterns melody!
        {
          voice: 'bassClarinet',
          pan: 0.1,
          notes: BARCAROLLE_CLARINET,
        },
        // Combat mode: Lute double-ripple + Dark Brass Horn swells!
        {
          voice: 'lute',
          pan: 0.3,
          minIntensity: 0.25,
          notes: build68Pattern(
            BARCAROLLE_POOLS,
            [2, 3, 4, 3, 2, 1, 2, 3, 4, 2, 3, 4],
            [0.64, 0.5, 0.72, 0.54, 0.62, 0.48, 0.66, 0.52, 0.76, 0.56, 0.64, 0.68],
            2,
          ),
        },
        {
          voice: 'horn',
          pan: -0.18,
          minIntensity: 0.42,
          notes: BARCAROLLE_COMBAT_HORN,
        },
      ],
      drums:
        'F..w..f..w..' +
        'F..w..f.w.w.' +
        'F..w..f..w..' +
        'F..w..W.wf..' +
        'F..w..f..w..' +
        'F..w..f.w.w.' +
        'F..w..f..w..' +
        'F..w..W.w.ff',
      drumsMinIntensity: 0,
      drumsGain: 0.7,
      combatDrums:
        'T..h..S..t.h' +
        'T..h.tS..t.h' +
        'T..h..S..t.h' +
        'T..t..S.ttS.' +
        'T..h..S..t.h' +
        'T..h.tS..t.h' +
        'T..h..S..t.h' +
        'T.tt..S.t.SS',
      combatDrumsGain: 0.86,
    },

    // =========================================================================
    // III. MOSS & MARBLE (Bars 15-22 | 8 bars | ~16.4s)
    // Lush Dorian expansion: Choir + Glass Harp + Bass Clarinet & Cello lyrical duet + Celesta ornaments!
    // =========================================================================
    moss: {
      id: 'moss',
      label: 'III. MOSS & MARBLE',
      bars: 8,
      timpaniRoots: [42, 38, 35, 37, 42, 47, 38, 37],
      chords: [
        { step: at(0, 0), notes: [54, 61, 66, 68], dur: 12, vel: 0.48, voice: 'choir' },
        { step: at(1, 0), notes: [50, 57, 61, 66], dur: 12, vel: 0.48, voice: 'choir' },
        { step: at(2, 0), notes: [47, 54, 59, 61], dur: 12, vel: 0.5, voice: 'choir' },
        { step: at(3, 0), notes: [49, 56, 61, 64], dur: 12, vel: 0.5, voice: 'choir' },
        { step: at(4, 0), notes: [54, 61, 66, 68], dur: 12, vel: 0.52, voice: 'choir' },
        { step: at(5, 0), notes: [47, 54, 59, 63], dur: 12, vel: 0.58, voice: 'choir' },
        { step: at(6, 0), notes: [50, 57, 61, 66], dur: 12, vel: 0.54, voice: 'choir' },
        { step: at(7, 0), notes: [49, 56, 61, 65], dur: 12, vel: 0.58, voice: 'choir' },
        // Shimmering glass-harp overtones on Bars 0, 2, 4, 5!
        { step: at(0, 0), notes: [66, 73, 76], dur: 12, vel: 0.46, voice: 'glassHarp', pan: -0.25 },
        { step: at(5, 0), notes: [63, 71, 75], dur: 12, vel: 0.54, voice: 'glassHarp', pan: 0.25 },
      ],
      layers: [
        {
          voice: 'pizzicato',
          pan: -0.32,
          notes: build68Pattern(BARCAROLLE_POOLS, WATER_SWAY_PAT, WATER_SWAY_VEL, 2),
        },
        {
          voice: 'waterDrop',
          pan: 0.38,
          notes: build68Pattern(BARCAROLLE_POOLS, DROPLET_PAT, DROPLET_VEL, 3),
        },
        {
          voice: 'contrabass',
          pan: 0,
          notes: BARCAROLLE_BASS,
        },
        {
          voice: 'bassClarinet',
          pan: 0.14,
          notes: BARCAROLLE_CLARINET,
        },
        // Singing Cello duet soaring an octave/third counterline against the Bass Clarinet!
        {
          voice: 'cello',
          pan: -0.2,
          notes: [
            { step: at(0, 0), midi: 57, dur: 6, vel: 0.78 }, // A3
            { step: at(0, 6), midi: 61, dur: 6, vel: 0.8 }, // C#4
            { step: at(1, 0), midi: 62, dur: 6, vel: 0.8 }, // D4
            { step: at(1, 6), midi: 57, dur: 6, vel: 0.76 },
            { step: at(2, 0), midi: 59, dur: 6, vel: 0.8 }, // B3
            { step: at(2, 6), midi: 66, dur: 6, vel: 0.84 }, // F#4
            { step: at(3, 0), midi: 64, dur: 6, vel: 0.82 }, // E4
            { step: at(3, 6), midi: 61, dur: 6, vel: 0.78 },
            { step: at(4, 0), midi: 66, dur: 6, vel: 0.84 }, // F#4
            { step: at(4, 6), midi: 64, dur: 6, vel: 0.8 },
            { step: at(5, 0), midi: 63, dur: 6, vel: 0.88 }, // D#4 Dorian highlight!
            { step: at(5, 6), midi: 68, dur: 6, vel: 0.86 }, // G#4
            { step: at(6, 0), midi: 66, dur: 6, vel: 0.84 },
            { step: at(6, 6), midi: 62, dur: 6, vel: 0.8 },
            { step: at(7, 0), midi: 61, dur: 6, vel: 0.84 },
            { step: at(7, 6), midi: 65, dur: 6, vel: 0.86 }, // E#4
          ],
        },
        // Shimmering high Celesta aquatic ornaments weaving above the duet!
        {
          voice: 'celesta',
          pan: 0.28,
          notes: [
            { step: at(0, 6), midi: 80, dur: 4, vel: 0.56 },
            { step: at(1, 3), midi: 78, dur: 4, vel: 0.56 },
            { step: at(1, 9), midi: 76, dur: 3, vel: 0.52 },
            { step: at(2, 6), midi: 81, dur: 4, vel: 0.6 },
            { step: at(3, 3), midi: 80, dur: 4, vel: 0.58 },
            { step: at(3, 9), midi: 76, dur: 3, vel: 0.54 },
            { step: at(4, 6), midi: 80, dur: 4, vel: 0.6 },
            { step: at(5, 3), midi: 83, dur: 4, vel: 0.64 },
            { step: at(5, 9), midi: 80, dur: 3, vel: 0.58 },
            { step: at(6, 6), midi: 78, dur: 4, vel: 0.58 },
            { step: at(7, 3), midi: 77, dur: 4, vel: 0.62 },
            { step: at(7, 9), midi: 80, dur: 3, vel: 0.64 },
          ],
        },
        {
          voice: 'horn',
          pan: -0.16,
          minIntensity: 0.35,
          notes: BARCAROLLE_COMBAT_HORN,
        },
      ],
      drums:
        'F..w.hf..w..' +
        'F..w.hf.w.w.' +
        'F..w.hf..w..' +
        'F..w.hW.wf..' +
        'F..w.hf..w..' +
        'F..w.hf.w.w.' +
        'F..w.hf..w..' +
        'F..w..W.w.C.',
      drumsMinIntensity: 0,
      drumsGain: 0.74,
      combatDrums:
        'T..h.tS..t.h' +
        'T.th..S..t.h' +
        'T..h.tS..t.h' +
        'T..t..S.ttS.' +
        'T..h.tS..t.h' +
        'T.th..S..t.h' +
        'T..h.tS..t.h' +
        'T.tt..S.t.SS',
      combatDrumsGain: 0.88,
    },

    // =========================================================================
    // IV. THE UNDERTOW (Bars 23-30 | 8 bars | ~16.4s)
    // Sudden dark modal plunge into churning F# Phrygian (G bII) & C°7 whirlpool!
    // Relentless 12/8 Pizzicato + Bone-Marimba vortex, eerie Accordion & Violin swells, Submerged Gong!
    // =========================================================================
    undertow: {
      id: 'undertow',
      label: 'IV. THE UNDERTOW',
      bars: 8,
      timpaniRoots: [42, 43, 40, 37, 35, 43, 36, 37],
      chords: UNDERTOW_CHORDS,
      layers: [
        // Churning 12/8 whirlpool Pizzicato triplets!
        {
          voice: 'pizzicato',
          pan: -0.3,
          notes: build68Pattern(UNDERTOW_POOLS, WHIRLPOOL_PAT, WHIRLPOOL_VEL, 2),
        },
        // Hollow Bone-Marimba interlocking triplet current opposite Pizzicato
        {
          voice: 'boneMarimba',
          pan: 0.32,
          notes: build68Pattern(
            UNDERTOW_POOLS,
            [-1, 3, -1, 4, -1, 2, -1, 4, -1, 3, -1, 2],
            [0, 0.66, 0, 0.74, 0, 0.6, 0, 0.76, 0, 0.68, 0, 0.62],
            2,
          ),
        },
        // Heavy dragging Contrabass undertow
        {
          voice: 'contrabass',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 42, dur: 6, vel: 0.92 },
            { step: at(0, 6), midi: 42, dur: 3, vel: 0.8 },
            { step: at(0, 9), midi: 43, dur: 3, vel: 0.84 }, // creeping bII G2!
            { step: at(1, 0), midi: 43, dur: 6, vel: 0.94 },
            { step: at(1, 6), midi: 43, dur: 3, vel: 0.82 },
            { step: at(1, 9), midi: 42, dur: 3, vel: 0.8 },
            { step: at(2, 0), midi: 40, dur: 6, vel: 0.9 },
            { step: at(2, 6), midi: 43, dur: 3, vel: 0.82 },
            { step: at(2, 9), midi: 40, dur: 3, vel: 0.8 },
            { step: at(3, 0), midi: 37, dur: 6, vel: 0.94 },
            { step: at(3, 6), midi: 41, dur: 3, vel: 0.84 },
            { step: at(3, 9), midi: 43, dur: 3, vel: 0.86 }, // tritone pull!
            { step: at(4, 0), midi: 35, dur: 6, vel: 0.9 },
            { step: at(4, 6), midi: 42, dur: 3, vel: 0.8 },
            { step: at(4, 9), midi: 38, dur: 3, vel: 0.8 },
            { step: at(5, 0), midi: 43, dur: 6, vel: 0.92 },
            { step: at(5, 6), midi: 38, dur: 3, vel: 0.82 },
            { step: at(5, 9), midi: 43, dur: 3, vel: 0.82 },
            { step: at(6, 0), midi: 36, dur: 6, vel: 0.94 }, // C2 sinkhole!
            { step: at(6, 6), midi: 42, dur: 3, vel: 0.86 }, // Tritone F#2!
            { step: at(6, 9), midi: 39, dur: 3, vel: 0.84 },
            { step: at(7, 0), midi: 37, dur: 6, vel: 0.94 },
            { step: at(7, 6), midi: 41, dur: 3, vel: 0.86 },
            { step: at(7, 9), midi: 44, dur: 3, vel: 0.86 },
          ],
        },
        // Haunted Accordion & Violin trading eerie dissonant whirlpool arcs!
        {
          voice: 'accordion',
          pan: 0.24,
          notes: [
            // Bar 0 (F#m) -> Bar 1 (Gmaj7 bII eerie slide!)
            { step: at(0, 0), midi: 66, dur: 6, vel: 0.84 },
            { step: at(0, 6), midi: 73, dur: 3, vel: 0.86 },
            { step: at(0, 9), midi: 71, dur: 3, vel: 0.82 },
            { step: at(1, 0), midi: 71, dur: 6, vel: 0.88 },
            { step: at(1, 6), midi: 74, dur: 3, vel: 0.9 },
            { step: at(1, 9), midi: 71, dur: 3, vel: 0.84 },
            // Bar 4 (Bm) -> Bar 5 (G)
            { step: at(4, 0), midi: 74, dur: 6, vel: 0.86 },
            { step: at(4, 6), midi: 73, dur: 3, vel: 0.82 },
            { step: at(4, 9), midi: 71, dur: 3, vel: 0.82 },
            { step: at(5, 0), midi: 71, dur: 6, vel: 0.88 },
            { step: at(5, 6), midi: 67, dur: 6, vel: 0.84 },
          ],
        },
        {
          voice: 'violin',
          pan: -0.2,
          notes: [
            // Bar 2 (Em) -> Bar 3 (C#7b9 chromatic slash!)
            { step: at(2, 0), midi: 79, dur: 6, vel: 0.9 }, // G5
            { step: at(2, 6), midi: 76, dur: 3, vel: 0.84 },
            { step: at(2, 9), midi: 74, dur: 3, vel: 0.84 },
            { step: at(3, 0), midi: 77, dur: 6, vel: 0.92 }, // E#5
            { step: at(3, 6), midi: 79, dur: 3, vel: 0.92 }, // G5 b9 clash!
            { step: at(3, 9), midi: 77, dur: 3, vel: 0.88 },
            // Bar 6 (C°7) -> Bar 7 (C#7 peak before the submerged drop!)
            { step: at(6, 0), midi: 81, dur: 3, vel: 0.92 }, // A5
            { step: at(6, 3), midi: 78, dur: 3, vel: 0.9 }, // F#5
            { step: at(6, 6), midi: 75, dur: 3, vel: 0.88 }, // D#5
            { step: at(6, 9), midi: 72, dur: 3, vel: 0.88 }, // C5
            { step: at(7, 0), midi: 73, dur: 6, vel: 0.9 }, // C#5
            { step: at(7, 6), midi: 77, dur: 6, vel: 0.92 }, // E#5 -> sinks into Sunken Sanctuary!
          ],
        },
      ],
      drums:
        'D..w..F..w..' +
        'F..w..F.w.W.' +
        'F..w..F..w..' +
        'F..w..W.wf..' +
        'D..w..F..w..' +
        'F..w..F.w.W.' +
        'F.w.F.w.F.w.' +
        'F..w..W.w.C.',
      drumsMinIntensity: 0,
      drumsGain: 0.8,
      combatDrums:
        'T..t..S..t.h' +
        'T..t..S.tt.h' +
        'T..t..S..t.h' +
        'T.tt..S.t.SS' +
        'T..t..S..t.h' +
        'T..t..S.tt.h' +
        'T.t.S.t.T.t.' +
        'T.tt..S.t.SS',
      combatDrumsGain: 0.92,
    },

    // =========================================================================
    // V. SUNKEN SANCTUARY (Bars 31-38 | 8 bars | ~16.4s)
    // Weightless underwater chamber: Submerged Gong + Glass Harp cathedral shimmer
    // + Water-Drop canon + Fragile Celesta melody + Warm Bass Clarinet echoes!
    // =========================================================================
    sanctuary: {
      id: 'sanctuary',
      label: 'V. SUNKEN SANCTUARY',
      bars: 8,
      timpaniRoots: [38, 35, 44, 37, 42, 40, 38, 37],
      chords: [
        { step: at(0, 0), notes: [50, 57, 61, 68], dur: 12, vel: 0.62, voice: 'glassHarp' }, // Dmaj7#11 (luminous Lydian!)
        { step: at(1, 0), notes: [47, 54, 59, 61], dur: 12, vel: 0.6, voice: 'glassHarp' }, // Bm9
        { step: at(2, 0), notes: [44, 50, 54, 59], dur: 12, vel: 0.58, voice: 'glassHarp' }, // G#ø7
        { step: at(3, 0), notes: [49, 56, 61, 65], dur: 12, vel: 0.62, voice: 'glassHarp' }, // C#7
        { step: at(4, 0), notes: [54, 61, 66, 68], dur: 12, vel: 0.64, voice: 'glassHarp' }, // F#m9
        { step: at(5, 0), notes: [52, 59, 63, 68], dur: 12, vel: 0.64, voice: 'glassHarp' }, // Emaj7
        { step: at(6, 0), notes: [50, 57, 61, 66], dur: 12, vel: 0.64, voice: 'choir' }, // Dmaj7 swell!
        { step: at(7, 0), notes: [49, 56, 61, 66], dur: 6, vel: 0.66, voice: 'choir' }, // C#7sus4
        { step: at(7, 6), notes: [49, 56, 61, 65], dur: 6, vel: 0.72, voice: 'choir' }, // C#7 resolve!
        { step: at(1, 0), notes: [61, 66, 71], dur: 12, vel: 0.44, voice: 'bloomSynth', pan: -0.38 },
        { step: at(5, 0), notes: [63, 68, 75], dur: 12, vel: 0.48, voice: 'bloomSynth', pan: 0.38 },
      ],
      layers: [
        // Fragile echoing Water-Drop canon across left & right stereo space
        {
          voice: 'waterDrop',
          pan: 0.36,
          notes: [
            { step: at(0, 0), midi: 73, dur: 4, vel: 0.64 },
            { step: at(0, 6), midi: 68, dur: 4, vel: 0.58 },
            { step: at(1, 0), midi: 71, dur: 4, vel: 0.64 },
            { step: at(1, 6), midi: 66, dur: 4, vel: 0.58 },
            { step: at(2, 0), midi: 71, dur: 4, vel: 0.62 },
            { step: at(2, 6), midi: 68, dur: 4, vel: 0.58 },
            { step: at(3, 0), midi: 68, dur: 4, vel: 0.64 },
            { step: at(3, 6), midi: 65, dur: 4, vel: 0.6 },
            { step: at(4, 0), midi: 73, dur: 4, vel: 0.66 },
            { step: at(4, 6), midi: 69, dur: 4, vel: 0.62 },
            { step: at(5, 0), midi: 75, dur: 4, vel: 0.68 },
            { step: at(5, 6), midi: 71, dur: 4, vel: 0.62 },
            { step: at(6, 0), midi: 73, dur: 3, vel: 0.68 },
            { step: at(6, 4), midi: 78, dur: 3, vel: 0.7 },
            { step: at(6, 8), midi: 73, dur: 3, vel: 0.66 },
            { step: at(7, 0), midi: 73, dur: 3, vel: 0.72 },
            { step: at(7, 4), midi: 77, dur: 3, vel: 0.74 },
            { step: at(7, 8), midi: 80, dur: 4, vel: 0.78 },
          ],
        },
        // Delicate solo Celesta lament drifting over the sunken altar
        {
          voice: 'celesta',
          pan: -0.32,
          notes: [
            { step: at(0, 3), midi: 80, dur: 5, vel: 0.68 }, // G#5 (#11 radiance!)
            { step: at(0, 9), midi: 78, dur: 3, vel: 0.64 },
            { step: at(1, 3), midi: 73, dur: 5, vel: 0.66 },
            { step: at(1, 9), midi: 71, dur: 3, vel: 0.62 },
            { step: at(2, 3), midi: 74, dur: 5, vel: 0.68 },
            { step: at(2, 9), midi: 71, dur: 3, vel: 0.64 },
            { step: at(3, 3), midi: 73, dur: 6, vel: 0.7 },
            { step: at(4, 3), midi: 81, dur: 5, vel: 0.72 },
            { step: at(4, 9), midi: 78, dur: 3, vel: 0.68 },
            { step: at(5, 3), midi: 80, dur: 5, vel: 0.72 },
            { step: at(5, 9), midi: 75, dur: 3, vel: 0.68 },
            { step: at(6, 3), midi: 78, dur: 5, vel: 0.74 },
            { step: at(6, 9), midi: 81, dur: 3, vel: 0.72 },
            { step: at(7, 3), midi: 80, dur: 9, vel: 0.78 },
          ],
        },
        // Warm low Bass Clarinet echoing answers on Bars 1, 3, 5, 6-7!
        {
          voice: 'bassClarinet',
          pan: 0.08,
          notes: [
            { step: at(1, 6), midi: 59, dur: 6, vel: 0.72 },
            { step: at(3, 6), midi: 61, dur: 6, vel: 0.74 },
            { step: at(4, 0), midi: 66, dur: 6, vel: 0.78 },
            { step: at(5, 6), midi: 63, dur: 6, vel: 0.78 },
            { step: at(6, 0), midi: 62, dur: 6, vel: 0.8 },
            { step: at(6, 6), midi: 66, dur: 6, vel: 0.82 },
            { step: at(7, 0), midi: 68, dur: 6, vel: 0.84 },
            { step: at(7, 6), midi: 73, dur: 6, vel: 0.88 }, // Climbs cleanly into Aqueduct Crest!
          ],
        },
        // Deep sustained Cello bass foundation swelling on Bars 6-7
        {
          voice: 'cello',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 38, dur: 12, vel: 0.58 },
            { step: at(1, 0), midi: 35, dur: 12, vel: 0.58 },
            { step: at(2, 0), midi: 44, dur: 12, vel: 0.6 },
            { step: at(3, 0), midi: 37, dur: 12, vel: 0.62 },
            { step: at(4, 0), midi: 42, dur: 12, vel: 0.66 },
            { step: at(5, 0), midi: 40, dur: 12, vel: 0.68 },
            { step: at(6, 0), midi: 50, dur: 12, vel: 0.76 },
            { step: at(7, 0), midi: 49, dur: 12, vel: 0.84 },
          ],
        },
      ],
      drums:
        'D...........' +
        '............' +
        '......w.....' +
        '............' +
        'D...........' +
        '......w.....' +
        'F..w..f..w..' +
        'F.w.T.t.C.TT',
      drumsMinIntensity: 0,
      drumsGain: 0.72,
      combatDrums:
        'T...........' +
        '......t.....' +
        'T...........' +
        '......t..s..' +
        'T.....t.....' +
        'T..h..s..t..' +
        'T..h..S..t.h' +
        'T.tt..S.t.SS',
      combatDrumsGain: 0.8,
    },

    // =========================================================================
    // VI. AQUEDUCT CREST & SEAMLESS DISSOLUTION (Bars 39-48 | 10 bars | ~20.5s)
    // Majestic 6/8 F# Dorian climax (Bars 39-46), then 2-bar liquid dissolution
    // (Bars 47-48: F#m9 -> C#m7/F#) dissolving straight back into I. Dripping Vaults!
    // =========================================================================
    crest: {
      id: 'crest',
      label: 'VI. AQUEDUCT CREST',
      bars: 10,
      timpaniRoots: [42, 47, 38, 37, 42, 43, 35, 37, 42, 42],
      chords: [
        { step: at(0, 0), notes: [54, 61, 66, 68], dur: 12, vel: 0.64, voice: 'choir' },
        { step: at(0, 0), notes: [66, 73, 76], dur: 12, vel: 0.52, voice: 'glassHarp' },
        { step: at(1, 0), notes: [47, 54, 59, 63], dur: 12, vel: 0.66, voice: 'choir' }, // Radiant Dorian B!
        { step: at(2, 0), notes: [50, 57, 61, 66], dur: 12, vel: 0.64, voice: 'choir' },
        { step: at(3, 0), notes: [49, 56, 61, 65], dur: 12, vel: 0.68, voice: 'choir' },
        { step: at(4, 0), notes: [54, 61, 66, 68], dur: 12, vel: 0.68, voice: 'choir' },
        { step: at(4, 0), notes: [66, 73, 76], dur: 12, vel: 0.56, voice: 'glassHarp' },
        { step: at(5, 0), notes: [55, 62, 66, 71], dur: 12, vel: 0.7, voice: 'choir' }, // Dramatic Gmaj7 bII crest!
        { step: at(6, 0), notes: [47, 54, 59, 61], dur: 12, vel: 0.64, voice: 'choir' },
        { step: at(7, 0), notes: [49, 56, 61, 65], dur: 12, vel: 0.66, voice: 'choir' },
        // Bars 8-9 (Bars 47-48): ethereal dissolution back into Dripping Vaults' F# pedal!
        { step: at(8, 0), notes: [54, 61, 66, 68], dur: 12, vel: 0.56, voice: 'glassHarp' },
        { step: at(9, 0), notes: [54, 61, 64, 68], dur: 12, vel: 0.52, voice: 'glassHarp' },
      ],
      layers: [
        // Swaying 6/8 Pizzicato through climax Bars 0-7
        {
          voice: 'pizzicato',
          pan: -0.3,
          notes: build68Pattern(
            [
              [54, 61, 66, 68, 73],
              [47, 54, 59, 63, 68],
              [50, 57, 61, 66, 69],
              [49, 56, 61, 65, 68],
              [54, 61, 66, 68, 73],
              [55, 62, 66, 71, 74],
              [47, 54, 59, 61, 66],
              [49, 56, 61, 65, 68],
            ],
            WATER_SWAY_PAT,
            WATER_SWAY_VEL,
            2,
          ),
        },
        // Musical Water-Drops rippling all the way across Bar 48 into Bar 1!
        {
          voice: 'waterDrop',
          pan: 0.36,
          notes: build68Pattern(
            [
              [54, 61, 66, 68, 73],
              [47, 54, 59, 63, 68],
              [50, 57, 61, 66, 69],
              [49, 56, 61, 65, 68],
              [54, 61, 66, 68, 73],
              [55, 62, 66, 71, 74],
              [47, 54, 59, 61, 66],
              [49, 56, 61, 65, 68],
              [54, 61, 66, 68, 73],
              [54, 61, 64, 68, 73],
            ],
            DROPLET_PAT,
            DROPLET_VEL,
            3,
          ),
        },
        // Contrabass tide settling onto the F#2 pedal in Bars 8-9
        {
          voice: 'contrabass',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 42, dur: 6, vel: 0.92 },
            { step: at(0, 6), midi: 42, dur: 6, vel: 0.82 },
            { step: at(1, 0), midi: 47, dur: 6, vel: 0.9 },
            { step: at(1, 6), midi: 47, dur: 6, vel: 0.82 },
            { step: at(2, 0), midi: 38, dur: 6, vel: 0.9 },
            { step: at(2, 6), midi: 45, dur: 6, vel: 0.82 },
            { step: at(3, 0), midi: 37, dur: 6, vel: 0.92 },
            { step: at(3, 6), midi: 41, dur: 6, vel: 0.84 },
            { step: at(4, 0), midi: 42, dur: 6, vel: 0.94 },
            { step: at(4, 6), midi: 42, dur: 6, vel: 0.84 },
            { step: at(5, 0), midi: 43, dur: 6, vel: 0.94 }, // G2 crest!
            { step: at(5, 6), midi: 43, dur: 6, vel: 0.84 },
            { step: at(6, 0), midi: 35, dur: 6, vel: 0.9 },
            { step: at(6, 6), midi: 42, dur: 6, vel: 0.82 },
            { step: at(7, 0), midi: 37, dur: 6, vel: 0.92 },
            { step: at(7, 6), midi: 41, dur: 6, vel: 0.84 },
            { step: at(8, 0), midi: 42, dur: 12, vel: 0.78 },
            { step: at(9, 0), midi: 42, dur: 12, vel: 0.7 },
          ],
        },
        // Soaring Violin crest peaking on B5 -> C#6 -> B5 -> A5 -> G#5!
        {
          voice: 'violin',
          pan: -0.14,
          notes: [
            { step: at(0, 0), midi: 78, dur: 6, vel: 0.92 }, // F#5
            { step: at(0, 6), midi: 81, dur: 3, vel: 0.88 }, // A5
            { step: at(0, 9), midi: 80, dur: 3, vel: 0.86 }, // G#5
            { step: at(1, 0), midi: 83, dur: 6, vel: 0.96 }, // B5 radiant peak!
            { step: at(1, 6), midi: 80, dur: 3, vel: 0.88 },
            { step: at(1, 9), midi: 75, dur: 3, vel: 0.86 }, // D#5!
            { step: at(2, 0), midi: 78, dur: 6, vel: 0.92 },
            { step: at(2, 6), midi: 81, dur: 3, vel: 0.9 },
            { step: at(2, 9), midi: 78, dur: 3, vel: 0.86 },
            { step: at(3, 0), midi: 77, dur: 6, vel: 0.9 }, // E#5
            { step: at(3, 6), midi: 80, dur: 6, vel: 0.92 }, // G#5
            { step: at(4, 0), midi: 81, dur: 6, vel: 0.94 }, // A5
            { step: at(4, 6), midi: 85, dur: 6, vel: 0.96 }, // C#6!
            { step: at(5, 0), midi: 83, dur: 6, vel: 0.98 }, // B5 over Gmaj7 bII!
            { step: at(5, 6), midi: 79, dur: 3, vel: 0.9 }, // G5
            { step: at(5, 9), midi: 78, dur: 3, vel: 0.88 }, // F#5
            { step: at(6, 0), midi: 74, dur: 6, vel: 0.9 }, // D5
            { step: at(6, 6), midi: 78, dur: 3, vel: 0.88 },
            { step: at(6, 9), midi: 73, dur: 3, vel: 0.86 },
            { step: at(7, 0), midi: 77, dur: 6, vel: 0.88 }, // E#5
            { step: at(7, 6), midi: 80, dur: 6, vel: 0.86 }, // G#5
            { step: at(8, 0), midi: 78, dur: 10, vel: 0.78 }, // F#5 fades tenderly into water!
          ],
        },
        // Warm Bass Clarinet & Cello supporting the crest, tapering gently on Bar 47!
        {
          voice: 'bassClarinet',
          pan: 0.16,
          notes: [
            { step: at(0, 0), midi: 66, dur: 6, vel: 0.82 },
            { step: at(0, 6), midi: 69, dur: 6, vel: 0.82 },
            { step: at(1, 0), midi: 71, dur: 6, vel: 0.86 },
            { step: at(1, 6), midi: 68, dur: 6, vel: 0.82 },
            { step: at(2, 0), midi: 66, dur: 6, vel: 0.82 },
            { step: at(2, 6), midi: 69, dur: 6, vel: 0.82 },
            { step: at(3, 0), midi: 68, dur: 6, vel: 0.84 },
            { step: at(3, 6), midi: 65, dur: 6, vel: 0.84 },
            { step: at(4, 0), midi: 69, dur: 6, vel: 0.86 },
            { step: at(4, 6), midi: 73, dur: 6, vel: 0.88 },
            { step: at(5, 0), midi: 71, dur: 6, vel: 0.88 },
            { step: at(5, 6), midi: 67, dur: 6, vel: 0.84 },
            { step: at(6, 0), midi: 66, dur: 6, vel: 0.84 },
            { step: at(6, 6), midi: 62, dur: 6, vel: 0.8 },
            { step: at(7, 0), midi: 65, dur: 6, vel: 0.84 },
            { step: at(7, 6), midi: 68, dur: 6, vel: 0.82 },
            { step: at(8, 0), midi: 66, dur: 9, vel: 0.72 },
          ],
        },
        // Solo Celesta seamless bridge-back reflection on Bars 8-9 -> lands seamlessly on Bar 1!
        {
          voice: 'celesta',
          pan: -0.34,
          notes: [
            { step: at(8, 6), midi: 80, dur: 5, vel: 0.62 },
            { step: at(9, 0), midi: 76, dur: 5, vel: 0.58 },
            { step: at(9, 6), midi: 73, dur: 6, vel: 0.6 }, // Resolves effortlessly into Bar 1 F#m9!
          ],
        },
        // Combat Brass Horn majesty across Bars 0-7
        {
          voice: 'horn',
          pan: -0.18,
          minIntensity: 0.3,
          notes: [
            { step: at(0, 0), midi: 54, dur: 6, vel: 0.82 },
            { step: at(1, 0), midi: 59, dur: 6, vel: 0.86 },
            { step: at(2, 0), midi: 57, dur: 6, vel: 0.82 },
            { step: at(3, 0), midi: 61, dur: 6, vel: 0.84 },
            { step: at(4, 0), midi: 66, dur: 6, vel: 0.88 },
            { step: at(5, 0), midi: 67, dur: 6, vel: 0.9 },
            { step: at(6, 0), midi: 62, dur: 6, vel: 0.84 },
            { step: at(7, 0), midi: 65, dur: 6, vel: 0.86 },
          ],
        },
      ],
      drums:
        'D..w.hf..w..' +
        'F..w.hf.w.w.' +
        'F..w.hf..w..' +
        'F..w.hW.wf..' +
        'D..w.hf..w..' +
        'F..w.hf.w.w.' +
        'F..w.hf..w..' +
        'F..w..W.w.f.' +
        'D...........' +
        '......w.....',
      drumsMinIntensity: 0,
      drumsGain: 0.78,
      combatDrums:
        'T..h.tS..t.h' +
        'T.th..S..t.h' +
        'T..h.tS..t.h' +
        'T..t..S.ttS.' +
        'T..h.tS..t.h' +
        'T.th..S..t.h' +
        'T..h.tS..t.h' +
        'T.tt..S.t.SS' +
        'T...........' +
        '......t.....',
      combatDrumsGain: 0.9,
    },
  },
};
