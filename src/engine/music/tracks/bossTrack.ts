import { ChordEvent, ComposedTrack, NoteEvent } from '../types';

/** Helper: converts (bar 0-indexed, stepInBar 0..15) to absolute section step. */
function at(bar: number, step: number): number {
  return bar * 16 + step;
}

/**
 * Generates a blistering 16th-note neoclassical shred / palm-mute pattern across per-bar note pools.
 * Pool = [root, b2Or3rd, third, fifth, highPeak].
 */
function buildBossPattern(
  barPools: number[][],
  pattern: number[],
  velPattern: number[],
  dur = 1,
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
        vel: velPattern[s] ?? 0.78,
      });
    }
  }
  return out;
}

// =========================================================================
// TRACK #10: FLOOR BOSS ENCOUNTER ("WRATH OF THE SOVEREIGN")
// Key: C# Harmonic Minor / C# Phrygian-Metal (C# D/D# E F# G# A B/B#)
// Tempo: 142 BPM (+9 BPM = 151 BPM on Phase 2 Enrage!) | 56 Bars (~1:35 seamless loop)
// Sonic Identity (Binding of Isaac: Wrath of the Lamb-meets-Castlevania Neoclassical Boss Metal!):
//   - Overdriven Neoclassical Shred Guitar (palm-mute chugs + screaming solos),
//     Double-Bass Boss Kick ('G'), Blistering Baroque Harpsichord Shred Duel,
//     Imperial Trumpet & Violin Boss Anthem, War-Trombone, Pipe Organ & Gothic Choir!
// =========================================================================

// Relentless galloping palm-muted Metal Riff pattern (dur = 1 -> triggers tight palm-mute!)
const GALLOP_CHUG_PAT = [0, 0, -1, 0, 1, 0, 0, 2, 0, 0, -1, 0, 3, 2, 1, 0];
const GALLOP_CHUG_VEL = [
  0.94, 0.72, 0, 0.76, 0.9, 0.7, 0.74, 0.88,
  0.92, 0.72, 0, 0.78, 0.94, 0.82, 0.84, 0.74,
];

// Lightning neoclassical 16th-note Harpsichord sweep pattern!
const NEO_HARPSI_PAT = [0, 2, 3, 4, 3, 2, 3, 4, 0, 2, 3, 4, 4, 3, 2, 3];
const NEO_HARPSI_VEL = [
  0.76, 0.58, 0.68, 0.84, 0.62, 0.56, 0.66, 0.82,
  0.78, 0.6, 0.7, 0.86, 0.84, 0.64, 0.58, 0.7,
];

// Intro 4-bar pools (low power-chord chug register): C#m -> D(bII) -> C#m -> G#7
const SLAM_CHUG_POOLS: number[][] = [
  [49, 50, 52, 56, 61], // 0: C#m Phrygian chug (C#3 D3 E3 G#3 C#4)
  [50, 52, 54, 57, 62], // 1: D bII metal slam!
  [49, 50, 52, 56, 61], // 2: C#m
  [44, 48, 51, 54, 56], // 3: G#7
];

// Main 8-bar Boss Barrage pools: C#m -> A -> F#m -> G#7 -> C#m -> D(bII) -> F#m/A -> G#7(b9)
const BARRAGE_CHUG_POOLS: number[][] = [
  [49, 50, 52, 56, 61], // 0: C#m
  [45, 49, 52, 57, 61], // 1: A
  [42, 45, 49, 54, 57], // 2: F#m
  [44, 48, 51, 56, 60], // 3: G#7
  [49, 50, 52, 56, 61], // 4: C#m
  [50, 54, 57, 62, 66], // 5: D (Phrygian metal crunch!)
  [45, 49, 54, 57, 61], // 6: F#m/A
  [44, 45, 48, 51, 56], // 7: G#7(b9)
];

const BARRAGE_HARPSI_POOLS: number[][] = BARRAGE_CHUG_POOLS.map((p) => p.map((n) => n + 12));

// Driving Forge-Drone sub-bass across the 8-bar Boss Barrage
const BARRAGE_BASS: NoteEvent[] = [
  { step: at(0, 0), midi: 37, dur: 2, vel: 0.96 },
  { step: at(0, 4), midi: 37, dur: 2, vel: 0.84 },
  { step: at(0, 6), midi: 38, dur: 2, vel: 0.86 }, // D2 Phrygian snarl!
  { step: at(0, 8), midi: 37, dur: 4, vel: 0.92 },
  { step: at(0, 12), midi: 44, dur: 4, vel: 0.86 },
  { step: at(1, 0), midi: 33, dur: 4, vel: 0.94 },
  { step: at(1, 4), midi: 33, dur: 4, vel: 0.84 },
  { step: at(1, 8), midi: 33, dur: 4, vel: 0.9 },
  { step: at(1, 12), midi: 40, dur: 4, vel: 0.84 },
  { step: at(2, 0), midi: 42, dur: 4, vel: 0.94 },
  { step: at(2, 4), midi: 42, dur: 4, vel: 0.84 },
  { step: at(2, 8), midi: 42, dur: 4, vel: 0.9 },
  { step: at(2, 12), midi: 45, dur: 4, vel: 0.86 },
  { step: at(3, 0), midi: 44, dur: 4, vel: 0.96 },
  { step: at(3, 4), midi: 44, dur: 4, vel: 0.88 },
  { step: at(3, 8), midi: 48, dur: 4, vel: 0.92 }, // B#2!
  { step: at(3, 12), midi: 44, dur: 4, vel: 0.9 },
  { step: at(4, 0), midi: 37, dur: 4, vel: 0.96 },
  { step: at(4, 4), midi: 37, dur: 4, vel: 0.86 },
  { step: at(4, 8), midi: 37, dur: 4, vel: 0.92 },
  { step: at(4, 12), midi: 40, dur: 4, vel: 0.86 },
  { step: at(5, 0), midi: 38, dur: 4, vel: 0.96 }, // D2 slam!
  { step: at(5, 4), midi: 38, dur: 4, vel: 0.88 },
  { step: at(5, 8), midi: 38, dur: 4, vel: 0.92 },
  { step: at(5, 12), midi: 42, dur: 4, vel: 0.86 },
  { step: at(6, 0), midi: 45, dur: 4, vel: 0.94 },
  { step: at(6, 4), midi: 42, dur: 4, vel: 0.86 },
  { step: at(6, 8), midi: 45, dur: 4, vel: 0.9 },
  { step: at(6, 12), midi: 42, dur: 4, vel: 0.86 },
  { step: at(7, 0), midi: 44, dur: 4, vel: 0.98 },
  { step: at(7, 4), midi: 45, dur: 4, vel: 0.92 }, // A2 b9!
  { step: at(7, 8), midi: 48, dur: 4, vel: 0.94 }, // B#2!
  { step: at(7, 12), midi: 44, dur: 4, vel: 0.94 },
];

// Searing Shred Guitar Main Boss Riff (Bars 5-12)
const BARRAGE_LEAD: NoteEvent[] = [
  // Bar 0 (C#m): C#5 -> E5 -> G#5 -> F#5 -> E5 -> D#5 -> C#5
  { step: at(0, 0), midi: 73, dur: 4, vel: 0.92 },
  { step: at(0, 4), midi: 76, dur: 2, vel: 0.88 },
  { step: at(0, 6), midi: 80, dur: 4, vel: 0.96 },
  { step: at(0, 10), midi: 78, dur: 2, vel: 0.88 },
  { step: at(0, 12), midi: 76, dur: 2, vel: 0.88 },
  { step: at(0, 14), midi: 75, dur: 2, vel: 0.86 },
  // Bar 1 (A): E5(hold) -> C#5 -> A4 -> E5
  { step: at(1, 0), midi: 76, dur: 6, vel: 0.92 },
  { step: at(1, 6), midi: 73, dur: 2, vel: 0.86 },
  { step: at(1, 8), midi: 69, dur: 4, vel: 0.88 },
  { step: at(1, 12), midi: 76, dur: 4, vel: 0.9 },
  // Bar 2 (F#m): F#5 -> A5 -> G#5 -> F#5 -> E5 -> C#5
  { step: at(2, 0), midi: 78, dur: 4, vel: 0.94 },
  { step: at(2, 4), midi: 81, dur: 4, vel: 0.96 },
  { step: at(2, 8), midi: 80, dur: 2, vel: 0.88 },
  { step: at(2, 10), midi: 78, dur: 2, vel: 0.88 },
  { step: at(2, 12), midi: 76, dur: 2, vel: 0.86 },
  { step: at(2, 14), midi: 73, dur: 2, vel: 0.86 },
  // Bar 3 (G#7): D#5(hold) -> C5(B#4) -> D#5 -> G#5!
  { step: at(3, 0), midi: 75, dur: 6, vel: 0.94 },
  { step: at(3, 6), midi: 72, dur: 2, vel: 0.9 },
  { step: at(3, 8), midi: 75, dur: 4, vel: 0.92 },
  { step: at(3, 12), midi: 80, dur: 4, vel: 0.96 },
  // Bar 4 (C#m): G#5(hold) -> A5 -> G#5 -> E5
  { step: at(4, 0), midi: 80, dur: 6, vel: 0.96 },
  { step: at(4, 6), midi: 81, dur: 2, vel: 0.92 },
  { step: at(4, 8), midi: 80, dur: 4, vel: 0.92 },
  { step: at(4, 12), midi: 76, dur: 4, vel: 0.9 },
  // Bar 5 (D Phrygian bII!): F#5 -> A5 -> D6(hold!) -> C#6 -> A5!
  { step: at(5, 0), midi: 78, dur: 2, vel: 0.92 },
  { step: at(5, 2), midi: 81, dur: 2, vel: 0.94 },
  { step: at(5, 4), midi: 86, dur: 6, vel: 0.98 }, // D6 searing bend!
  { step: at(5, 10), midi: 85, dur: 3, vel: 0.94 },
  { step: at(5, 13), midi: 81, dur: 3, vel: 0.9 },
  // Bar 6 (F#m/A): C#6 -> A5 -> F#5 -> A5
  { step: at(6, 0), midi: 85, dur: 4, vel: 0.96 },
  { step: at(6, 4), midi: 81, dur: 4, vel: 0.92 },
  { step: at(6, 8), midi: 78, dur: 4, vel: 0.92 },
  { step: at(6, 12), midi: 81, dur: 4, vel: 0.94 },
  // Bar 7 (G#7b9): G#5 -> F#5 -> E5 -> D#5 -> C5(B#4)!
  { step: at(7, 0), midi: 80, dur: 4, vel: 0.96 },
  { step: at(7, 4), midi: 78, dur: 4, vel: 0.92 },
  { step: at(7, 8), midi: 75, dur: 4, vel: 0.94 },
  { step: at(7, 12), midi: 72, dur: 4, vel: 0.96 },
];

// Section III ("Chorus of Blades") 12-bar Heroic-Terrifying Boss Anthem Pools:
// C#m -> E -> A -> G#7 -> F#m -> D -> G#7sus4 -> G#7 -> A -> B -> C#m -> G#7
const CHORUS_POOLS: number[][] = [
  [49, 52, 56, 61, 64], // 0: C#m
  [52, 56, 59, 64, 68], // 1: E
  [45, 49, 52, 57, 61], // 2: A
  [44, 48, 51, 56, 60], // 3: G#7
  [42, 45, 49, 54, 57], // 4: F#m
  [50, 54, 57, 62, 66], // 5: D
  [44, 49, 51, 56, 61], // 6: G#7sus4
  [44, 48, 51, 56, 60], // 7: G#7
  [45, 49, 52, 57, 61], // 8: A
  [47, 51, 54, 59, 63], // 9: B
  [49, 52, 56, 61, 64], // 10: C#m
  [44, 48, 51, 56, 60], // 11: G#7
];

// Section IV ("Harpsichord Shred Duel") 12-bar Bach-Metal Pools:
// F#m -> D -> Bm -> C#7 -> F#m -> G(bII) -> C°7 -> C#7 -> A -> F#m -> D#ø7 -> G#7
const DUEL_POOLS: number[][] = [
  [54, 57, 61, 66, 69], // 0: F#m
  [50, 54, 57, 62, 66], // 1: D
  [59, 62, 66, 71, 74], // 2: Bm
  [49, 53, 56, 61, 65], // 3: C#7
  [54, 57, 61, 66, 69], // 4: F#m
  [55, 59, 62, 67, 71], // 5: G (Phrygian metal!)
  [48, 54, 57, 63, 66], // 6: C°7
  [49, 53, 56, 61, 65], // 7: C#7
  [57, 61, 64, 69, 73], // 8: A
  [54, 57, 61, 66, 69], // 9: F#m
  [51, 57, 61, 66, 69], // 10: D#ø7
  [56, 60, 63, 68, 72], // 11: G#7
];

export const BOSS_TRACK: ComposedTrack = {
  id: 'boss',
  title: 'WRATH OF THE SOVEREIGN',
  subtitle: 'Floor Boss Encounter — 142 BPM Neoclassical Shred-Metal Boss Anthem',
  bpm: 142,
  stepsPerBar: 16,
  swing: 0,
  arrangement: ['slam', 'barrage', 'chorus', 'duel', 'phaseTwo', 'wrath'],
  loopStartIndex: 0,
  sections: {
    // =========================================================================
    // I. THE DOORS SLAM SHUT (Bars 1-4 | 4 bars | ~6.8s)
    // Zero-mercy boss impact: Pipe Organ & War-Trombone power slams + palm-muted Shred Guitar + Double-Kick!
    // =========================================================================
    slam: {
      id: 'slam',
      label: 'I. THE DOORS SLAM SHUT',
      bars: 4,
      timpaniRoots: [37, 38, 37, 44],
      chords: [
        { step: at(0, 0), notes: [49, 56, 61, 64], dur: 16, vel: 0.78, voice: 'pipeOrgan' },
        { step: at(1, 0), notes: [50, 57, 62, 66], dur: 16, vel: 0.8, voice: 'pipeOrgan' },
        { step: at(2, 0), notes: [49, 56, 61, 64], dur: 16, vel: 0.78, voice: 'pipeOrgan' },
        { step: at(3, 0), notes: [44, 51, 56, 60], dur: 16, vel: 0.84, voice: 'pipeOrgan' },
      ],
      layers: [
        {
          voice: 'shredGuitar',
          pan: -0.34,
          notes: buildBossPattern(SLAM_CHUG_POOLS, GALLOP_CHUG_PAT, GALLOP_CHUG_VEL, 1),
        },
        {
          voice: 'harpsichord',
          pan: 0.36,
          notes: buildBossPattern(SLAM_CHUG_POOLS.map((p) => p.map((n) => n + 12)), NEO_HARPSI_PAT, NEO_HARPSI_VEL, 2),
        },
        {
          voice: 'forgeDrone',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 37, dur: 14, vel: 0.96 },
            { step: at(1, 0), midi: 38, dur: 14, vel: 0.96 },
            { step: at(2, 0), midi: 37, dur: 14, vel: 0.96 },
            { step: at(3, 0), midi: 44, dur: 8, vel: 0.98 },
            { step: at(3, 8), midi: 48, dur: 8, vel: 0.98 },
          ],
        },
        {
          voice: 'warTrombone',
          pan: 0.16,
          notes: [
            { step: at(0, 0), midi: 49, dur: 8, vel: 0.92 },
            { step: at(0, 8), midi: 56, dur: 8, vel: 0.9 },
            { step: at(1, 0), midi: 50, dur: 8, vel: 0.94 },
            { step: at(1, 8), midi: 57, dur: 8, vel: 0.9 },
            { step: at(2, 0), midi: 49, dur: 8, vel: 0.92 },
            { step: at(2, 8), midi: 52, dur: 8, vel: 0.9 },
            { step: at(3, 0), midi: 56, dur: 8, vel: 0.96 },
            { step: at(3, 8), midi: 60, dur: 8, vel: 0.98 },
          ],
        },
      ],
      drums:
        'C.G.S.G.G.G.S.G.' +
        'G.G.S.G.G.G.S.GG' +
        'G.G.S.G.G.G.S.G.' +
        'G.G.S.GGTTTTSSSS',
      drumsMinIntensity: 0,
      drumsGain: 0.92,
      combatDrums:
        'T.h.S.h.T.h.S.h.' +
        'T.h.S.h.T.h.S.hh' +
        'T.h.S.h.T.h.S.h.' +
        'T.h.S.hhT.t.S.SS',
      combatDrumsGain: 0.84,
    },

    // =========================================================================
    // II. BARRAGE OF THE SOVEREIGN (Bars 5-12 | 8 bars | ~13.5s)
    // Blistering Shred Guitar lead + Palm-Muted chugs + Baroque Harpsichord + Double-Kick!
    // =========================================================================
    barrage: {
      id: 'barrage',
      label: 'II. BARRAGE OF THE SOVEREIGN',
      bars: 8,
      timpaniRoots: [37, 33, 42, 44, 37, 38, 45, 44],
      chords: [
        { step: at(0, 0), notes: [49, 56, 61], dur: 16, vel: 0.56, voice: 'stringEnsemble' },
        { step: at(1, 0), notes: [45, 52, 57], dur: 16, vel: 0.56, voice: 'stringEnsemble' },
        { step: at(2, 0), notes: [42, 49, 54], dur: 16, vel: 0.58, voice: 'stringEnsemble' },
        { step: at(3, 0), notes: [44, 51, 60], dur: 16, vel: 0.64, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [49, 56, 61], dur: 16, vel: 0.6, voice: 'stringEnsemble' },
        { step: at(5, 0), notes: [50, 57, 62], dur: 16, vel: 0.66, voice: 'pipeOrgan' },
        { step: at(6, 0), notes: [45, 54, 57], dur: 16, vel: 0.62, voice: 'stringEnsemble' },
        { step: at(7, 0), notes: [44, 51, 56, 60], dur: 16, vel: 0.7, voice: 'pipeOrgan' },
      ],
      layers: [
        // Left-panned palm-muted rhythm guitar
        {
          voice: 'shredGuitar',
          pan: -0.36,
          notes: buildBossPattern(BARRAGE_CHUG_POOLS, GALLOP_CHUG_PAT, GALLOP_CHUG_VEL, 1),
        },
        // Right-panned baroque Harpsichord shred!
        {
          voice: 'harpsichord',
          pan: 0.36,
          notes: buildBossPattern(BARRAGE_HARPSI_POOLS, NEO_HARPSI_PAT, NEO_HARPSI_VEL, 2),
        },
        {
          voice: 'forgeDrone',
          pan: 0,
          notes: BARRAGE_BASS,
        },
        // Center-right searing Shred Guitar Lead!
        {
          voice: 'shredGuitar',
          pan: 0.14,
          notes: BARRAGE_LEAD,
        },
      ],
      drums:
        'C.G.S.GGG.G.S.G.' +
        'G.G.S.GGG.G.S.GG' +
        'G.G.S.GGG.G.S.G.' +
        'G.G.S.GGT.t.S.SS' +
        'C.G.S.GGG.G.S.G.' +
        'G.G.S.GGG.G.S.GG' +
        'G.G.S.GGG.G.S.G.' +
        'G.G.S.GGT.ttS.SS',
      drumsMinIntensity: 0,
      drumsGain: 0.92,
      combatDrums:
        'T.h.S.h.T.h.S.h.' +
        'T.h.S.h.T.h.S.hh' +
        'T.h.S.h.T.h.S.h.' +
        'T.h.S.h.T.t.S.SS' +
        'T.h.S.h.T.h.S.h.' +
        'T.h.S.h.T.h.S.hh' +
        'T.h.S.h.T.h.S.h.' +
        'T.t.S.t.T.ttS.SS',
      combatDrumsGain: 0.85,
    },

    // =========================================================================
    // III. CHORUS OF BLADES (Bars 13-24 | 12 bars | ~20.3s)
    // Soaring Heroic-Terrifying Boss Anthem: Imperial Trumpet + Violin + Gothic Choir + Pipe Organ!
    // =========================================================================
    chorus: {
      id: 'chorus',
      label: 'III. CHORUS OF BLADES',
      bars: 12,
      timpaniRoots: [37, 40, 33, 44, 42, 38, 44, 44, 33, 35, 37, 44],
      chords: [
        { step: at(0, 0), notes: [49, 56, 61, 64], dur: 16, vel: 0.72, voice: 'pipeOrgan' },
        { step: at(0, 0), notes: [61, 64, 68, 73], dur: 16, vel: 0.56, voice: 'choir' },
        { step: at(1, 0), notes: [52, 59, 64, 68], dur: 16, vel: 0.72, voice: 'pipeOrgan' },
        { step: at(2, 0), notes: [45, 52, 57, 61], dur: 16, vel: 0.72, voice: 'pipeOrgan' },
        { step: at(3, 0), notes: [44, 51, 56, 60], dur: 16, vel: 0.76, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [42, 49, 54, 57], dur: 16, vel: 0.74, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [57, 61, 66, 69], dur: 16, vel: 0.58, voice: 'choir' },
        { step: at(5, 0), notes: [50, 57, 62, 66], dur: 16, vel: 0.76, voice: 'pipeOrgan' },
        { step: at(6, 0), notes: [44, 49, 56, 61], dur: 16, vel: 0.74, voice: 'pipeOrgan' },
        { step: at(7, 0), notes: [44, 51, 56, 60], dur: 16, vel: 0.8, voice: 'pipeOrgan' },
        { step: at(8, 0), notes: [45, 52, 57, 61], dur: 16, vel: 0.76, voice: 'choir' },
        { step: at(9, 0), notes: [47, 54, 59, 63], dur: 16, vel: 0.78, voice: 'choir' },
        { step: at(10, 0), notes: [49, 56, 61, 64], dur: 16, vel: 0.8, voice: 'pipeOrgan' },
        { step: at(11, 0), notes: [44, 51, 56, 60], dur: 16, vel: 0.82, voice: 'pipeOrgan' },
      ],
      layers: [
        {
          voice: 'shredGuitar',
          pan: -0.34,
          notes: buildBossPattern(CHORUS_POOLS, GALLOP_CHUG_PAT, GALLOP_CHUG_VEL, 1),
        },
        {
          voice: 'forgeDrone',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 37, dur: 16, vel: 0.94 },
            { step: at(1, 0), midi: 40, dur: 16, vel: 0.94 },
            { step: at(2, 0), midi: 33, dur: 16, vel: 0.94 },
            { step: at(3, 0), midi: 44, dur: 16, vel: 0.96 },
            { step: at(4, 0), midi: 42, dur: 16, vel: 0.94 },
            { step: at(5, 0), midi: 38, dur: 16, vel: 0.96 },
            { step: at(6, 0), midi: 44, dur: 16, vel: 0.94 },
            { step: at(7, 0), midi: 44, dur: 8, vel: 0.96 },
            { step: at(7, 8), midi: 48, dur: 8, vel: 0.96 },
            { step: at(8, 0), midi: 33, dur: 16, vel: 0.96 },
            { step: at(9, 0), midi: 35, dur: 16, vel: 0.96 },
            { step: at(10, 0), midi: 37, dur: 16, vel: 0.98 },
            { step: at(11, 0), midi: 44, dur: 16, vel: 0.98 },
          ],
        },
        // Piercing Imperial Trumpet & Violin belting the unforgettable Boss Chorus!
        {
          voice: 'imperialTrumpet',
          pan: 0.16,
          notes: [
            { step: at(0, 0), midi: 73, dur: 6, vel: 0.94 },
            { step: at(0, 6), midi: 76, dur: 2, vel: 0.9 },
            { step: at(0, 8), midi: 80, dur: 8, vel: 0.96 },
            { step: at(1, 0), midi: 83, dur: 6, vel: 0.96 },
            { step: at(1, 6), midi: 80, dur: 2, vel: 0.92 },
            { step: at(1, 8), midi: 76, dur: 8, vel: 0.92 },
            { step: at(2, 0), midi: 81, dur: 6, vel: 0.96 },
            { step: at(2, 6), midi: 80, dur: 2, vel: 0.92 },
            { step: at(2, 8), midi: 76, dur: 8, vel: 0.92 },
            { step: at(3, 0), midi: 75, dur: 8, vel: 0.94 },
            { step: at(3, 8), midi: 80, dur: 8, vel: 0.96 },
            { step: at(4, 0), midi: 78, dur: 6, vel: 0.94 },
            { step: at(4, 6), midi: 81, dur: 2, vel: 0.94 },
            { step: at(4, 8), midi: 85, dur: 8, vel: 0.98 }, // C#6!
            { step: at(5, 0), midi: 86, dur: 6, vel: 0.98 }, // D6 Phrygian peak!
            { step: at(5, 6), midi: 85, dur: 2, vel: 0.94 },
            { step: at(5, 8), midi: 81, dur: 8, vel: 0.94 },
            { step: at(6, 0), midi: 80, dur: 8, vel: 0.96 },
            { step: at(6, 8), midi: 78, dur: 8, vel: 0.92 },
            { step: at(7, 0), midi: 80, dur: 8, vel: 0.96 },
            { step: at(7, 8), midi: 84, dur: 8, vel: 0.98 }, // B#5!
            { step: at(8, 0), midi: 85, dur: 6, vel: 0.96 },
            { step: at(8, 6), midi: 81, dur: 2, vel: 0.92 },
            { step: at(8, 8), midi: 76, dur: 8, vel: 0.92 },
            { step: at(9, 0), midi: 83, dur: 6, vel: 0.96 },
            { step: at(9, 6), midi: 78, dur: 2, vel: 0.92 },
            { step: at(9, 8), midi: 75, dur: 8, vel: 0.92 },
            { step: at(10, 0), midi: 76, dur: 6, vel: 0.96 },
            { step: at(10, 6), midi: 80, dur: 2, vel: 0.94 },
            { step: at(10, 8), midi: 85, dur: 8, vel: 0.98 },
            { step: at(11, 0), midi: 84, dur: 8, vel: 0.96 },
            { step: at(11, 8), midi: 80, dur: 8, vel: 0.96 },
          ],
        },
        {
          voice: 'violin',
          pan: -0.18,
          notes: [
            { step: at(0, 0), midi: 85, dur: 8, vel: 0.9 },
            { step: at(0, 8), midi: 80, dur: 8, vel: 0.88 },
            { step: at(1, 0), midi: 83, dur: 8, vel: 0.9 },
            { step: at(1, 8), midi: 88, dur: 8, vel: 0.94 }, // E6!
            { step: at(2, 0), midi: 85, dur: 8, vel: 0.92 },
            { step: at(2, 8), midi: 81, dur: 8, vel: 0.9 },
            { step: at(3, 0), midi: 80, dur: 8, vel: 0.92 },
            { step: at(3, 8), midi: 84, dur: 8, vel: 0.94 },
            { step: at(4, 0), midi: 85, dur: 8, vel: 0.92 },
            { step: at(4, 8), midi: 81, dur: 8, vel: 0.9 },
            { step: at(5, 0), midi: 86, dur: 8, vel: 0.96 },
            { step: at(5, 8), midi: 81, dur: 8, vel: 0.92 },
            { step: at(6, 0), midi: 80, dur: 8, vel: 0.92 },
            { step: at(6, 8), midi: 85, dur: 8, vel: 0.94 },
            { step: at(7, 0), midi: 84, dur: 16, vel: 0.96 },
            { step: at(8, 0), midi: 81, dur: 8, vel: 0.92 },
            { step: at(8, 8), midi: 85, dur: 8, vel: 0.94 },
            { step: at(9, 0), midi: 83, dur: 8, vel: 0.94 },
            { step: at(9, 8), midi: 87, dur: 8, vel: 0.96 }, // D#6!
            { step: at(10, 0), midi: 88, dur: 16, vel: 0.98 }, // E6!
            { step: at(11, 0), midi: 87, dur: 8, vel: 0.96 },
            { step: at(11, 8), midi: 84, dur: 8, vel: 0.94 },
          ],
        },
      ],
      drums:
        'C.G.S.GGG.G.S.G.' +
        'G.G.S.GGG.G.S.GG' +
        'G.G.S.GGG.G.S.G.' +
        'G.G.S.GGT.t.S.SS' +
        'C.G.S.GGG.G.S.G.' +
        'G.G.S.GGG.G.S.GG' +
        'G.G.S.GGG.G.S.G.' +
        'G.G.S.GGT.ttS.SS' +
        'C.G.S.GGG.G.S.G.' +
        'G.G.S.GGG.G.S.GG' +
        'C.G.S.GGG.G.S.G.' +
        'G.G.S.GGT.ttS.SS',
      drumsMinIntensity: 0,
      drumsGain: 0.94,
      combatDrums:
        'T.h.S.h.T.h.S.h.' +
        'T.h.S.h.T.h.S.hh' +
        'T.h.S.h.T.h.S.h.' +
        'T.h.S.h.T.t.S.SS' +
        'T.h.S.h.T.h.S.h.' +
        'T.h.S.h.T.h.S.hh' +
        'T.h.S.h.T.h.S.h.' +
        'T.t.S.t.T.ttS.SS' +
        'T.h.S.h.T.h.S.h.' +
        'T.h.S.h.T.h.S.hh' +
        'T.h.S.h.T.h.S.h.' +
        'T.t.S.t.T.ttS.SS',
      combatDrumsGain: 0.88,
    },

    // =========================================================================
    // IV. HARPSICHORD SHRED DUEL (Bars 25-36 | 12 bars | ~20.3s)
    // Wild Bach-meets-Metal Duel: Shred Guitar & Harpsichord trade 2-bar sweeping arpeggios!
    // =========================================================================
    duel: {
      id: 'duel',
      label: 'IV. HARPSICHORD SHRED DUEL',
      bars: 12,
      timpaniRoots: [42, 38, 35, 37, 42, 43, 36, 37, 33, 42, 39, 44],
      chords: [
        { step: at(0, 0), notes: [42, 49, 54, 57], dur: 16, vel: 0.6, voice: 'stringEnsemble' },
        { step: at(1, 0), notes: [50, 57, 62, 66], dur: 16, vel: 0.6, voice: 'stringEnsemble' },
        { step: at(2, 0), notes: [47, 54, 59, 62], dur: 16, vel: 0.62, voice: 'stringEnsemble' },
        { step: at(3, 0), notes: [49, 53, 56, 61], dur: 16, vel: 0.66, voice: 'stringEnsemble' },
        { step: at(4, 0), notes: [42, 49, 54, 57], dur: 16, vel: 0.64, voice: 'stringEnsemble' },
        { step: at(5, 0), notes: [55, 59, 62, 67], dur: 16, vel: 0.68, voice: 'pipeOrgan' },
        { step: at(6, 0), notes: [48, 54, 57, 63], dur: 16, vel: 0.7, voice: 'pipeOrgan' },
        { step: at(7, 0), notes: [49, 53, 56, 61], dur: 16, vel: 0.72, voice: 'pipeOrgan' },
        { step: at(8, 0), notes: [45, 52, 57, 61], dur: 16, vel: 0.68, voice: 'stringEnsemble' },
        { step: at(9, 0), notes: [42, 49, 54, 57], dur: 16, vel: 0.68, voice: 'stringEnsemble' },
        { step: at(10, 0), notes: [51, 57, 61, 66], dur: 16, vel: 0.72, voice: 'choir' },
        { step: at(11, 0), notes: [44, 51, 56, 60], dur: 16, vel: 0.78, voice: 'pipeOrgan' },
      ],
      layers: [
        {
          voice: 'forgeDrone',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 42, dur: 16, vel: 0.94 },
            { step: at(1, 0), midi: 38, dur: 16, vel: 0.94 },
            { step: at(2, 0), midi: 35, dur: 16, vel: 0.94 },
            { step: at(3, 0), midi: 37, dur: 16, vel: 0.96 },
            { step: at(4, 0), midi: 42, dur: 16, vel: 0.94 },
            { step: at(5, 0), midi: 43, dur: 16, vel: 0.96 }, // G2 metal!
            { step: at(6, 0), midi: 36, dur: 16, vel: 0.96 }, // C°7!
            { step: at(7, 0), midi: 37, dur: 16, vel: 0.98 },
            { step: at(8, 0), midi: 33, dur: 16, vel: 0.94 },
            { step: at(9, 0), midi: 42, dur: 16, vel: 0.94 },
            { step: at(10, 0), midi: 39, dur: 16, vel: 0.96 },
            { step: at(11, 0), midi: 44, dur: 16, vel: 0.98 },
          ],
        },
        // SHRED GUITAR SOLO (Bars 0-1, 4-5, 8-11 — trading lightning runs with Harpsichord!)
        {
          voice: 'shredGuitar',
          pan: -0.26,
          notes: [
            ...buildBossPattern(DUEL_POOLS.slice(0, 2).map((p) => p.map((n) => n + 12)), NEO_HARPSI_PAT, NEO_HARPSI_VEL, 2),
            ...buildBossPattern(DUEL_POOLS.slice(4, 6).map((p) => p.map((n) => n + 12)), NEO_HARPSI_PAT, NEO_HARPSI_VEL, 2).map((n) => ({
              ...n,
              step: n.step + at(4, 0),
            })),
            // Climax unison shred Bars 8-11!
            ...buildBossPattern(DUEL_POOLS.slice(8, 12).map((p) => p.map((n) => n + 12)), NEO_HARPSI_PAT, NEO_HARPSI_VEL, 2).map((n) => ({
              ...n,
              step: n.step + at(8, 0),
            })),
          ],
        },
        // BAROQUE HARPSICHORD ANSWER (Bars 2-3, 6-7, and harmonized unison Bars 8-11!)
        {
          voice: 'harpsichord',
          pan: 0.3,
          notes: [
            ...buildBossPattern(DUEL_POOLS.slice(2, 4).map((p) => p.map((n) => n + 12)), NEO_HARPSI_PAT, NEO_HARPSI_VEL, 2).map((n) => ({
              ...n,
              step: n.step + at(2, 0),
            })),
            ...buildBossPattern(DUEL_POOLS.slice(6, 8).map((p) => p.map((n) => n + 12)), NEO_HARPSI_PAT, NEO_HARPSI_VEL, 2).map((n) => ({
              ...n,
              step: n.step + at(6, 0),
            })),
            ...buildBossPattern(DUEL_POOLS.slice(8, 12), NEO_HARPSI_PAT, NEO_HARPSI_VEL, 2).map((n) => ({
              ...n,
              step: n.step + at(8, 0),
            })),
          ],
        },
      ],
      drums:
        'C.G.S.GGG.G.S.G.' +
        'G.G.S.GGG.G.S.GG' +
        'C.G.S.GGG.G.S.G.' +
        'G.G.S.GGT.t.S.SS' +
        'C.G.S.GGG.G.S.G.' +
        'G.G.S.GGG.G.S.GG' +
        'C.G.S.GGG.G.S.G.' +
        'G.G.S.GGT.ttS.SS' +
        'C.G.S.GGG.G.S.G.' +
        'G.G.S.GGG.G.S.GG' +
        'G.G.S.GGG.G.S.G.' +
        'G.G.S.GGT.ttC.SS',
      drumsMinIntensity: 0,
      drumsGain: 0.92,
      combatDrums:
        'T.h.S.h.T.h.S.h.' +
        'T.h.S.h.T.h.S.hh' +
        'T.h.S.h.T.h.S.h.' +
        'T.h.S.h.T.t.S.SS' +
        'T.h.S.h.T.h.S.h.' +
        'T.h.S.h.T.h.S.hh' +
        'T.h.S.h.T.h.S.h.' +
        'T.t.S.t.T.ttS.SS' +
        'T.h.S.h.T.h.S.h.' +
        'T.h.S.h.T.h.S.hh' +
        'T.h.S.h.T.h.S.h.' +
        'T.t.S.t.T.ttS.SS',
      combatDrumsGain: 0.88,
    },

    // =========================================================================
    // V. PHASE TWO AWAKENING — HALF-TIME BREAKDOWN (Bars 37-44 | 8 bars | ~13.5s)
    // Colossal half-time boss telegraph: Cathedral Bells, War-Trombone & Shred Guitar slabs,
    // chanting Choir, building into a frantic snare/double-kick launch on Bar 44!
    // =========================================================================
    phaseTwo: {
      id: 'phaseTwo',
      label: 'V. PHASE TWO AWAKENING',
      bars: 8,
      timpaniRoots: [33, 42, 38, 44, 37, 43, 33, 44],
      chords: [
        { step: at(0, 0), notes: [45, 52, 57, 61], dur: 16, vel: 0.68, voice: 'choir' },
        { step: at(1, 0), notes: [42, 49, 54, 57], dur: 16, vel: 0.68, voice: 'choir' },
        { step: at(2, 0), notes: [50, 57, 62, 66], dur: 16, vel: 0.72, voice: 'choir' },
        { step: at(3, 0), notes: [44, 51, 56, 60], dur: 16, vel: 0.76, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [49, 56, 61, 64], dur: 16, vel: 0.74, voice: 'choir' },
        { step: at(5, 0), notes: [43, 49, 52, 58], dur: 16, vel: 0.76, voice: 'choir' }, // G°7!
        { step: at(6, 0), notes: [45, 52, 57, 61], dur: 16, vel: 0.78, voice: 'pipeOrgan' },
        { step: at(7, 0), notes: [44, 51, 56, 60], dur: 16, vel: 0.84, voice: 'pipeOrgan' },
      ],
      layers: [
        // Heavy half-time War-Trombone & Shred Guitar breakdown slabs!
        {
          voice: 'warTrombone',
          pan: -0.2,
          notes: [
            { step: at(0, 0), midi: 45, dur: 12, vel: 0.94 },
            { step: at(1, 0), midi: 42, dur: 12, vel: 0.94 },
            { step: at(2, 0), midi: 50, dur: 12, vel: 0.96 },
            { step: at(3, 0), midi: 44, dur: 8, vel: 0.96 },
            { step: at(3, 8), midi: 48, dur: 8, vel: 0.98 },
            { step: at(4, 0), midi: 49, dur: 12, vel: 0.96 },
            { step: at(5, 0), midi: 43, dur: 12, vel: 0.96 },
            { step: at(6, 0), midi: 45, dur: 12, vel: 0.98 },
            { step: at(7, 0), midi: 44, dur: 8, vel: 0.98 },
            { step: at(7, 8), midi: 51, dur: 8, vel: 0.98 },
          ],
        },
        {
          voice: 'shredGuitar',
          pan: 0.24,
          notes: [
            { step: at(0, 0), midi: 45, dur: 2, vel: 0.94 },
            { step: at(0, 3), midi: 45, dur: 2, vel: 0.9 },
            { step: at(0, 8), midi: 52, dur: 4, vel: 0.92 },
            { step: at(1, 0), midi: 42, dur: 2, vel: 0.94 },
            { step: at(1, 3), midi: 42, dur: 2, vel: 0.9 },
            { step: at(1, 8), midi: 49, dur: 4, vel: 0.92 },
            { step: at(2, 0), midi: 50, dur: 2, vel: 0.96 },
            { step: at(2, 3), midi: 50, dur: 2, vel: 0.92 },
            { step: at(2, 8), midi: 57, dur: 4, vel: 0.94 },
            { step: at(3, 0), midi: 44, dur: 4, vel: 0.96 },
            { step: at(3, 8), midi: 48, dur: 4, vel: 0.96 },
            { step: at(4, 0), midi: 49, dur: 2, vel: 0.96 },
            { step: at(4, 3), midi: 49, dur: 2, vel: 0.92 },
            { step: at(4, 8), midi: 56, dur: 4, vel: 0.94 },
            { step: at(5, 0), midi: 43, dur: 2, vel: 0.96 },
            { step: at(5, 3), midi: 43, dur: 2, vel: 0.92 },
            { step: at(5, 8), midi: 49, dur: 4, vel: 0.94 },
            { step: at(6, 0), midi: 45, dur: 2, vel: 0.96 },
            { step: at(6, 4), midi: 45, dur: 2, vel: 0.94 },
            { step: at(6, 8), midi: 52, dur: 2, vel: 0.96 },
            { step: at(6, 12), midi: 57, dur: 2, vel: 0.96 },
            // Bar 7: furious climbing 16th-note launch!
            { step: at(7, 0), midi: 56, dur: 2, vel: 0.96 },
            { step: at(7, 2), midi: 60, dur: 2, vel: 0.96 },
            { step: at(7, 4), midi: 63, dur: 2, vel: 0.96 },
            { step: at(7, 6), midi: 68, dur: 2, vel: 0.98 },
            { step: at(7, 8), midi: 72, dur: 2, vel: 0.98 },
            { step: at(7, 10), midi: 75, dur: 2, vel: 0.98 },
            { step: at(7, 12), midi: 80, dur: 4, vel: 1.0 },
          ],
        },
        {
          voice: 'forgeDrone',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 33, dur: 16, vel: 0.94 },
            { step: at(1, 0), midi: 42, dur: 16, vel: 0.94 },
            { step: at(2, 0), midi: 38, dur: 16, vel: 0.96 },
            { step: at(3, 0), midi: 44, dur: 16, vel: 0.96 },
            { step: at(4, 0), midi: 37, dur: 16, vel: 0.96 },
            { step: at(5, 0), midi: 43, dur: 16, vel: 0.96 },
            { step: at(6, 0), midi: 33, dur: 16, vel: 0.96 },
            { step: at(7, 0), midi: 44, dur: 16, vel: 0.98 },
          ],
        },
      ],
      drums:
        'B..G....S.......' +
        'G..G....S...G.G.' +
        'B..G....S.......' +
        'G..G....S.t.S.S.' +
        'B..G....S.......' +
        'G..G....S...G.G.' +
        'G.G.S.G.G.G.S.G.' +
        'GGGGSSSSGGGGSSSS',
      drumsMinIntensity: 0,
      drumsGain: 0.94,
      combatDrums:
        'T.......S.......' +
        'T..t....S...t...' +
        'T.......S.......' +
        'T..t....S.t.S.S.' +
        'T.......S.......' +
        'T..t....S...t...' +
        'T.h.S.h.T.h.S.h.' +
        'T.t.S.t.C.t.S.SS',
      combatDrumsGain: 0.88,
    },

    // =========================================================================
    // VI. WRATH UNLEASHED & SEAMLESS SLAM RESET (Bars 45-56 | 12 bars | ~20.3s)
    // Full-throttle boss climax uniting Shred Guitar, Violin, Imperial Trumpet, Choir,
    // Pipe Organ & Harpsichord — ending Bar 56 on a razor-sharp G#7 drum fill right into Bar 1!
    // =========================================================================
    wrath: {
      id: 'wrath',
      label: 'VI. WRATH UNLEASHED',
      bars: 12,
      timpaniRoots: [37, 33, 42, 44, 37, 38, 43, 44, 33, 38, 44, 44],
      chords: [
        { step: at(0, 0), notes: [49, 56, 61, 64], dur: 16, vel: 0.78, voice: 'pipeOrgan' },
        { step: at(0, 0), notes: [61, 64, 68, 73], dur: 16, vel: 0.62, voice: 'choir' },
        { step: at(1, 0), notes: [45, 52, 57, 61], dur: 16, vel: 0.76, voice: 'pipeOrgan' },
        { step: at(2, 0), notes: [42, 49, 54, 57], dur: 16, vel: 0.76, voice: 'pipeOrgan' },
        { step: at(3, 0), notes: [44, 51, 56, 60], dur: 16, vel: 0.8, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [49, 56, 61, 64], dur: 16, vel: 0.8, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [61, 64, 68, 73], dur: 16, vel: 0.64, voice: 'choir' },
        { step: at(5, 0), notes: [50, 57, 62, 66], dur: 16, vel: 0.82, voice: 'pipeOrgan' },
        { step: at(6, 0), notes: [43, 49, 52, 58], dur: 16, vel: 0.8, voice: 'pipeOrgan' },
        { step: at(7, 0), notes: [44, 51, 56, 60], dur: 16, vel: 0.84, voice: 'pipeOrgan' },
        { step: at(8, 0), notes: [45, 52, 57, 61], dur: 16, vel: 0.8, voice: 'choir' },
        { step: at(9, 0), notes: [50, 57, 62, 66], dur: 16, vel: 0.82, voice: 'choir' },
        { step: at(10, 0), notes: [44, 51, 56, 60], dur: 16, vel: 0.84, voice: 'pipeOrgan' },
        { step: at(11, 0), notes: [44, 51, 56, 60], dur: 16, vel: 0.86, voice: 'pipeOrgan' },
      ],
      layers: [
        {
          voice: 'shredGuitar',
          pan: -0.36,
          notes: buildBossPattern(
            [
              ...BARRAGE_CHUG_POOLS.slice(0, 6),
              [43, 49, 52, 58, 61], // G°7
              BARRAGE_CHUG_POOLS[7], // G#7
              BARRAGE_CHUG_POOLS[1], // A
              BARRAGE_CHUG_POOLS[5], // D
              BARRAGE_CHUG_POOLS[3], // G#7
              BARRAGE_CHUG_POOLS[7], // G#7 turnaround -> Bar 1 C#m!
            ],
            GALLOP_CHUG_PAT,
            GALLOP_CHUG_VEL,
            1,
          ),
        },
        {
          voice: 'harpsichord',
          pan: 0.36,
          notes: buildBossPattern(
            [
              ...BARRAGE_HARPSI_POOLS.slice(0, 6),
              [55, 61, 64, 70, 73],
              BARRAGE_HARPSI_POOLS[7],
              BARRAGE_HARPSI_POOLS[1],
              BARRAGE_HARPSI_POOLS[5],
              BARRAGE_HARPSI_POOLS[3],
              BARRAGE_HARPSI_POOLS[7],
            ],
            NEO_HARPSI_PAT,
            NEO_HARPSI_VEL,
            2,
          ),
        },
        {
          voice: 'forgeDrone',
          pan: 0,
          notes: [
            ...BARRAGE_BASS.filter((n) => n.step < at(6, 0)),
            { step: at(6, 0), midi: 43, dur: 16, vel: 0.96 },
            { step: at(7, 0), midi: 44, dur: 16, vel: 0.98 },
            { step: at(8, 0), midi: 33, dur: 16, vel: 0.96 },
            { step: at(9, 0), midi: 38, dur: 16, vel: 0.98 },
            { step: at(10, 0), midi: 44, dur: 16, vel: 0.98 },
            { step: at(11, 0), midi: 44, dur: 8, vel: 1.0 },
            { step: at(11, 8), midi: 48, dur: 8, vel: 1.0 },
          ],
        },
        // Screaming Shred Guitar + Imperial Trumpet climax peak!
        {
          voice: 'shredGuitar',
          pan: 0.14,
          notes: [
            ...BARRAGE_LEAD,
            { step: at(8, 0), midi: 81, dur: 6, vel: 0.96 },
            { step: at(8, 6), midi: 85, dur: 2, vel: 0.94 },
            { step: at(8, 8), midi: 88, dur: 8, vel: 0.98 }, // E6 screaming shred!
            { step: at(9, 0), midi: 86, dur: 6, vel: 0.98 }, // D6!
            { step: at(9, 6), midi: 85, dur: 2, vel: 0.94 },
            { step: at(9, 8), midi: 81, dur: 8, vel: 0.94 },
            { step: at(10, 0), midi: 80, dur: 8, vel: 0.96 },
            { step: at(10, 8), midi: 84, dur: 8, vel: 0.98 },
            // Bar 11 (Bar 56): blistering ascending G#7 sweep straight into Bar 1 C#m!
            { step: at(11, 0), midi: 68, dur: 2, vel: 0.94 },
            { step: at(11, 2), midi: 72, dur: 2, vel: 0.94 },
            { step: at(11, 4), midi: 75, dur: 2, vel: 0.96 },
            { step: at(11, 6), midi: 78, dur: 2, vel: 0.96 },
            { step: at(11, 8), midi: 80, dur: 2, vel: 0.98 },
            { step: at(11, 10), midi: 84, dur: 2, vel: 0.98 },
            { step: at(11, 12), midi: 87, dur: 4, vel: 1.0 }, // D#6 -> resolves onto Bar 1 C#m!
          ],
        },
        {
          voice: 'imperialTrumpet',
          pan: -0.16,
          notes: [
            { step: at(0, 0), midi: 73, dur: 8, vel: 0.94 },
            { step: at(0, 8), midi: 80, dur: 8, vel: 0.96 },
            { step: at(1, 0), midi: 81, dur: 8, vel: 0.94 },
            { step: at(1, 8), midi: 76, dur: 8, vel: 0.92 },
            { step: at(2, 0), midi: 78, dur: 8, vel: 0.94 },
            { step: at(2, 8), midi: 81, dur: 8, vel: 0.94 },
            { step: at(3, 0), midi: 80, dur: 8, vel: 0.96 },
            { step: at(3, 8), midi: 84, dur: 8, vel: 0.98 },
            { step: at(4, 0), midi: 85, dur: 8, vel: 0.98 },
            { step: at(4, 8), midi: 80, dur: 8, vel: 0.94 },
            { step: at(5, 0), midi: 86, dur: 8, vel: 0.98 },
            { step: at(5, 8), midi: 81, dur: 8, vel: 0.94 },
            { step: at(6, 0), midi: 82, dur: 8, vel: 0.96 },
            { step: at(6, 8), midi: 79, dur: 8, vel: 0.94 },
            { step: at(7, 0), midi: 80, dur: 16, vel: 0.98 },
            { step: at(8, 0), midi: 81, dur: 16, vel: 0.96 },
            { step: at(9, 0), midi: 86, dur: 16, vel: 0.98 },
            { step: at(10, 0), midi: 84, dur: 16, vel: 0.98 },
            { step: at(11, 0), midi: 80, dur: 12, vel: 0.98 },
          ],
        },
      ],
      drums:
        'C.G.S.GGG.G.S.G.' +
        'G.G.S.GGG.G.S.GG' +
        'G.G.S.GGG.G.S.G.' +
        'G.G.S.GGT.t.S.SS' +
        'C.G.S.GGG.G.S.G.' +
        'G.G.S.GGG.G.S.GG' +
        'G.G.S.GGG.G.S.G.' +
        'G.G.S.GGT.ttS.SS' +
        'C.G.S.GGG.G.S.G.' +
        'G.G.S.GGG.G.S.GG' +
        'C.G.S.GGG.G.S.G.' +
        'G.G.S.S.T.t.S.SS',
      drumsMinIntensity: 0,
      drumsGain: 0.96,
      combatDrums:
        'T.h.S.h.T.h.S.h.' +
        'T.h.S.h.T.h.S.hh' +
        'T.h.S.h.T.h.S.h.' +
        'T.h.S.h.T.t.S.SS' +
        'T.h.S.h.T.h.S.h.' +
        'T.h.S.h.T.h.S.hh' +
        'T.h.S.h.T.h.S.h.' +
        'T.t.S.t.T.ttS.SS' +
        'T.h.S.h.T.h.S.h.' +
        'T.h.S.h.T.h.S.hh' +
        'T.h.S.h.T.h.S.h.' +
        'T.t.S.t.T.ttS.SS',
      combatDrumsGain: 0.92,
    },
  },
};
