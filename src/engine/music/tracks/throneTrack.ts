import { ChordEvent, ComposedTrack, NoteEvent } from '../types';

/** Helper: converts (bar 0-indexed, stepInBar 0..15) to absolute section step. */
function at(bar: number, step: number): number {
  return bar * 16 + step;
}

/**
 * Builds a 16-step Gothic Baroque pattern across per-bar chord pools.
 * Pool = [lowRoot, fifth, octRoot, third, highColor].
 */
function build16Pattern(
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
        vel: velPattern[s] ?? 0.72,
      });
    }
  }
  return out;
}

// =========================================================================
// TRACK #9: DEPTH VIII — THRONE OF THE FIRST EYE ("CITADEL OF PARANOIA")
// Key: F Minor / F Harmonic Minor / Neapolitan Gb & Paranoid B°7
// Tempo: 116 BPM | 48 Bars | ~1 min 39 sec seamless loop
// Sonic Identity (Bloodborne-meets-Castlevania Gothic Imperial Requiem!):
//   - Hammering Haunted Grand Piano, Shivering Symphonic String Ensemble,
//     Piercing Royal Imperial Trumpet, Cathedral Pipe Organ, Gothic Choir,
//     Baroque Harpsichord Fugue, Tolling Bells — plus an emotional F-Minor
//     callback to the Title Screen Beholder Leitmotif in Movement V!
// =========================================================================

// Urgent Gothic Grand Piano arpeggio ostinato (hammering bass thumb on 0 & 8, darting paranoid upper chord!)
const PIANO_GOTHIC_PAT = [0, 2, 3, 4, 2, 3, 4, 3, 0, 2, 3, 4, 3, 2, 4, 3];
const PIANO_GOTHIC_VEL = [
  0.94, 0.62, 0.74, 0.82, 0.64, 0.7, 0.84, 0.6,
  0.9, 0.64, 0.76, 0.86, 0.68, 0.62, 0.8, 0.66,
];

// Shivering Spiccato String Ensemble pulse (paranoid rhythmic bow thrusts!)
const SPICCATO_PAT = [0, -1, 0, 2, 0, -1, 3, 2, 0, -1, 0, 2, 3, -1, 4, 2];
const SPICCATO_VEL = [
  0.86, 0, 0.66, 0.76, 0.8, 0, 0.78, 0.64,
  0.86, 0, 0.68, 0.78, 0.82, 0, 0.84, 0.68,
];

// Intro 4-bar pools: Fm -> Db -> B°7 -> C7
const GATES_POOLS: number[][] = [
  [53, 60, 65, 68, 72], // 0: Fm
  [49, 56, 61, 65, 68], // 1: Db
  [47, 53, 56, 62, 65], // 2: B°7 (paranoid diminished!)
  [48, 55, 60, 64, 67], // 3: C7
];

// Main 8-bar Imperial Citadel progression: Fm -> Db -> Bbm -> C7 -> Fm -> Gb(Neapolitan!) -> B°7 -> C7(b9)
const CITADEL_A_POOLS: number[][] = [
  [53, 60, 65, 68, 72], // 0: Fm
  [49, 56, 61, 65, 68], // 1: Db
  [46, 53, 58, 61, 65], // 2: Bbm
  [48, 55, 60, 64, 67], // 3: C7
  [53, 60, 65, 68, 72], // 4: Fm
  [54, 61, 66, 70, 73], // 5: Gb (tragic imperial Neapolitan bII!)
  [47, 53, 56, 62, 68], // 6: B°7 (unhinged paranoia!)
  [48, 55, 61, 64, 67], // 7: C7(b9)
];

// Hammering low Grand Piano & Contrabass imperial octaves across Citadel A
const CITADEL_A_BASS: NoteEvent[] = [
  { step: at(0, 0), midi: 41, dur: 4, vel: 0.94 },
  { step: at(0, 6), midi: 48, dur: 2, vel: 0.78 },
  { step: at(0, 8), midi: 41, dur: 4, vel: 0.88 },
  { step: at(0, 12), midi: 44, dur: 2, vel: 0.8 },
  { step: at(0, 14), midi: 43, dur: 2, vel: 0.76 },
  { step: at(1, 0), midi: 37, dur: 4, vel: 0.92 },
  { step: at(1, 6), midi: 44, dur: 2, vel: 0.76 },
  { step: at(1, 8), midi: 37, dur: 4, vel: 0.86 },
  { step: at(1, 12), midi: 41, dur: 4, vel: 0.78 },
  { step: at(2, 0), midi: 46, dur: 4, vel: 0.92 },
  { step: at(2, 6), midi: 41, dur: 2, vel: 0.78 },
  { step: at(2, 8), midi: 46, dur: 4, vel: 0.86 },
  { step: at(2, 12), midi: 44, dur: 4, vel: 0.78 },
  { step: at(3, 0), midi: 36, dur: 4, vel: 0.94 },
  { step: at(3, 6), midi: 43, dur: 2, vel: 0.8 },
  { step: at(3, 8), midi: 36, dur: 2, vel: 0.88 },
  { step: at(3, 10), midi: 40, dur: 2, vel: 0.84 },
  { step: at(3, 12), midi: 43, dur: 2, vel: 0.86 },
  { step: at(3, 14), midi: 48, dur: 2, vel: 0.88 },
  { step: at(4, 0), midi: 41, dur: 4, vel: 0.96 },
  { step: at(4, 6), midi: 48, dur: 2, vel: 0.8 },
  { step: at(4, 8), midi: 41, dur: 4, vel: 0.88 },
  { step: at(4, 12), midi: 44, dur: 4, vel: 0.82 },
  { step: at(5, 0), midi: 42, dur: 4, vel: 0.96 }, // Gb2 Neapolitan drop!
  { step: at(5, 6), midi: 49, dur: 2, vel: 0.82 },
  { step: at(5, 8), midi: 42, dur: 4, vel: 0.88 },
  { step: at(5, 12), midi: 46, dur: 4, vel: 0.82 },
  { step: at(6, 0), midi: 47, dur: 4, vel: 0.96 }, // B2 diminished!
  { step: at(6, 4), midi: 44, dur: 4, vel: 0.86 },
  { step: at(6, 8), midi: 41, dur: 4, vel: 0.88 },
  { step: at(6, 12), midi: 38, dur: 4, vel: 0.86 },
  { step: at(7, 0), midi: 36, dur: 4, vel: 0.96 },
  { step: at(7, 4), midi: 37, dur: 4, vel: 0.88 }, // Db2 b9!
  { step: at(7, 8), midi: 40, dur: 4, vel: 0.9 }, // E2!
  { step: at(7, 12), midi: 43, dur: 4, vel: 0.92 },
];

// Paranoid Darting Baroque Violin Theme (Movement II) & Imperial Fanfare Counterpart (Movement III)
const PARANOID_VIOLIN_A: NoteEvent[] = [
  // Bar 0 (Fm): F5 -> Ab5 -> G5 -> F5 -> E5 -> F5 -> C5
  { step: at(0, 0), midi: 77, dur: 3, vel: 0.88 },
  { step: at(0, 3), midi: 80, dur: 3, vel: 0.9 },
  { step: at(0, 6), midi: 79, dur: 2, vel: 0.84 },
  { step: at(0, 8), midi: 77, dur: 2, vel: 0.86 },
  { step: at(0, 10), midi: 76, dur: 2, vel: 0.84 }, // E5 sharp stab!
  { step: at(0, 12), midi: 77, dur: 2, vel: 0.86 },
  { step: at(0, 14), midi: 72, dur: 2, vel: 0.8 },
  // Bar 1 (Db): Db5 -> F5 -> Ab5(hold) -> G5 -> F5
  { step: at(1, 0), midi: 73, dur: 2, vel: 0.82 },
  { step: at(1, 2), midi: 77, dur: 2, vel: 0.86 },
  { step: at(1, 4), midi: 80, dur: 6, vel: 0.92 },
  { step: at(1, 10), midi: 79, dur: 3, vel: 0.84 },
  { step: at(1, 13), midi: 77, dur: 3, vel: 0.82 },
  // Bar 2 (Bbm): Bb5 -> Ab5 -> F5 -> Db5 -> Bb4
  { step: at(2, 0), midi: 82, dur: 4, vel: 0.92 },
  { step: at(2, 4), midi: 80, dur: 4, vel: 0.88 },
  { step: at(2, 8), midi: 77, dur: 4, vel: 0.86 },
  { step: at(2, 12), midi: 73, dur: 2, vel: 0.82 },
  { step: at(2, 14), midi: 70, dur: 2, vel: 0.8 },
  // Bar 3 (C7): C5 -> E5 -> G5(hold) -> Bb5 -> G5
  { step: at(3, 0), midi: 72, dur: 2, vel: 0.84 },
  { step: at(3, 2), midi: 76, dur: 2, vel: 0.88 },
  { step: at(3, 4), midi: 79, dur: 6, vel: 0.92 },
  { step: at(3, 10), midi: 82, dur: 3, vel: 0.9 },
  { step: at(3, 13), midi: 79, dur: 3, vel: 0.86 },
  // Bar 4 (Fm): Ab5(hold) -> G5 -> F5 -> C5
  { step: at(4, 0), midi: 80, dur: 6, vel: 0.94 },
  { step: at(4, 6), midi: 79, dur: 2, vel: 0.86 },
  { step: at(4, 8), midi: 77, dur: 4, vel: 0.9 },
  { step: at(4, 12), midi: 72, dur: 4, vel: 0.84 },
  // Bar 5 (Gb Neapolitan!): Gb5(hold) -> Bb5 -> Ab5 -> Gb5 -> F5
  { step: at(5, 0), midi: 78, dur: 6, vel: 0.94 },
  { step: at(5, 6), midi: 82, dur: 2, vel: 0.9 },
  { step: at(5, 8), midi: 80, dur: 3, vel: 0.88 },
  { step: at(5, 11), midi: 78, dur: 2, vel: 0.86 },
  { step: at(5, 13), midi: 77, dur: 3, vel: 0.86 },
  // Bar 6 (B°7 paranoia!): B5 -> Ab5 -> F5 -> D5 -> Ab5!
  { step: at(6, 0), midi: 83, dur: 3, vel: 0.96 },
  { step: at(6, 3), midi: 80, dur: 3, vel: 0.92 },
  { step: at(6, 6), midi: 77, dur: 2, vel: 0.88 },
  { step: at(6, 8), midi: 74, dur: 4, vel: 0.9 },
  { step: at(6, 12), midi: 80, dur: 4, vel: 0.92 },
  // Bar 7 (C7b9): G5 -> E5 -> Db5 -> C5(hold)!
  { step: at(7, 0), midi: 79, dur: 4, vel: 0.94 },
  { step: at(7, 4), midi: 76, dur: 4, vel: 0.9 },
  { step: at(7, 8), midi: 73, dur: 4, vel: 0.9 }, // Db5 b9 bite!
  { step: at(7, 12), midi: 72, dur: 4, vel: 0.92 },
];

// Piercing Imperial Trumpet Royal Fanfare (Combat in II, Full Lead in III & VI!)
const IMPERIAL_TRUMPET_A: NoteEvent[] = [
  { step: at(0, 0), midi: 65, dur: 6, vel: 0.9 },
  { step: at(0, 6), midi: 72, dur: 2, vel: 0.86 },
  { step: at(0, 8), midi: 72, dur: 6, vel: 0.92 },
  { step: at(0, 14), midi: 75, dur: 2, vel: 0.88 },
  { step: at(1, 0), midi: 73, dur: 8, vel: 0.92 },
  { step: at(1, 8), midi: 68, dur: 8, vel: 0.86 },
  { step: at(2, 0), midi: 70, dur: 6, vel: 0.9 },
  { step: at(2, 6), midi: 73, dur: 2, vel: 0.88 },
  { step: at(2, 8), midi: 77, dur: 8, vel: 0.94 },
  { step: at(3, 0), midi: 76, dur: 6, vel: 0.92 }, // E5!
  { step: at(3, 6), midi: 79, dur: 2, vel: 0.9 },
  { step: at(3, 8), midi: 79, dur: 8, vel: 0.94 },
  { step: at(4, 0), midi: 77, dur: 6, vel: 0.94 },
  { step: at(4, 6), midi: 80, dur: 2, vel: 0.92 },
  { step: at(4, 8), midi: 84, dur: 8, vel: 0.96 }, // C6 royal herald!
  { step: at(5, 0), midi: 82, dur: 6, vel: 0.96 }, // Bb5 over Gb!
  { step: at(5, 6), midi: 78, dur: 2, vel: 0.9 },
  { step: at(5, 8), midi: 78, dur: 8, vel: 0.92 },
  { step: at(6, 0), midi: 80, dur: 6, vel: 0.94 },
  { step: at(6, 6), midi: 74, dur: 2, vel: 0.9 },
  { step: at(6, 8), midi: 83, dur: 8, vel: 0.96 }, // B5 paranoid peak!
  { step: at(7, 0), midi: 84, dur: 6, vel: 0.98 }, // C6!
  { step: at(7, 6), midi: 79, dur: 2, vel: 0.92 },
  { step: at(7, 8), midi: 76, dur: 8, vel: 0.94 }, // E5!
];

// Section IV ("Fugue of a Thousand Eyes") 12-bar Baroque Counterpoint Pools:
// Bbm -> C7/Bb -> Fm/Ab -> Gø7 -> C7 -> Fm -> Db -> B°7 -> Cm/G -> Ab -> D°7 -> C7
const FUGUE_POOLS: number[][] = [
  [46, 53, 58, 61, 65], // 0: Bbm
  [46, 52, 55, 60, 64], // 1: C7/Bb
  [44, 53, 60, 65, 68], // 2: Fm/Ab
  [43, 49, 53, 58, 65], // 3: Gø7
  [48, 55, 60, 64, 67], // 4: C7
  [53, 60, 65, 68, 72], // 5: Fm
  [49, 56, 61, 65, 68], // 6: Db
  [47, 53, 56, 62, 68], // 7: B°7
  [43, 48, 55, 63, 67], // 8: Cm/G
  [44, 51, 56, 60, 68], // 9: Ab
  [50, 56, 59, 65, 68], // 10: D°7
  [48, 55, 60, 64, 70], // 11: C7
];

export const THRONE_TRACK: ComposedTrack = {
  id: 'throne',
  title: 'CITADEL OF PARANOIA',
  subtitle: 'Depth VIII: Throne of the First Eye — F Minor Gothic Imperial Requiem',
  bpm: 116,
  stepsPerBar: 16,
  swing: 0,
  arrangement: ['gates', 'corridors', 'crown', 'fugue', 'memory', 'reclaim'],
  loopStartIndex: 0,
  sections: {
    // =========================================================================
    // I. GATES OF THE USURPER (Bars 1-4 | 4 bars | ~8.3s)
    // Tolling Cathedral Bells + Hammering Grand Piano Octaves + Shivering String Ensemble + Trumpet Herald!
    // =========================================================================
    gates: {
      id: 'gates',
      label: 'I. GATES OF THE USURPER',
      bars: 4,
      timpaniRoots: [41, 37, 47, 36],
      chords: [
        { step: at(0, 0), notes: [53, 60, 65, 68], dur: 16, vel: 0.62, voice: 'stringEnsemble' },
        { step: at(1, 0), notes: [49, 56, 61, 65], dur: 16, vel: 0.64, voice: 'stringEnsemble' },
        { step: at(2, 0), notes: [47, 53, 56, 62], dur: 16, vel: 0.68, voice: 'stringEnsemble' },
        { step: at(3, 0), notes: [48, 55, 60, 64], dur: 16, vel: 0.72, voice: 'pipeOrgan' },
      ],
      layers: [
        // Hammering Haunted Grand Piano Gothic Arpeggios
        {
          voice: 'grandPiano',
          pan: -0.22,
          notes: build16Pattern(GATES_POOLS, PIANO_GOTHIC_PAT, PIANO_GOTHIC_VEL, 2),
        },
        // Thunderous low Piano Octaves announcing the Throne Citadel!
        {
          voice: 'grandPiano',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 41, dur: 8, vel: 0.96 },
            { step: at(0, 8), midi: 41, dur: 8, vel: 0.88 },
            { step: at(1, 0), midi: 37, dur: 8, vel: 0.94 },
            { step: at(1, 8), midi: 37, dur: 8, vel: 0.88 },
            { step: at(2, 0), midi: 47, dur: 8, vel: 0.96 },
            { step: at(2, 8), midi: 41, dur: 8, vel: 0.9 },
            { step: at(3, 0), midi: 36, dur: 8, vel: 0.96 },
            { step: at(3, 8), midi: 40, dur: 4, vel: 0.9 },
            { step: at(3, 12), midi: 43, dur: 4, vel: 0.94 },
          ],
        },
        // Distant Imperial Trumpet herald on Bars 2-3!
        {
          voice: 'imperialTrumpet',
          pan: 0.2,
          notes: [
            { step: at(2, 0), midi: 74, dur: 6, vel: 0.82 },
            { step: at(2, 6), midi: 80, dur: 2, vel: 0.84 },
            { step: at(2, 8), midi: 77, dur: 8, vel: 0.86 },
            { step: at(3, 0), midi: 76, dur: 8, vel: 0.88 },
            { step: at(3, 8), midi: 79, dur: 8, vel: 0.92 },
          ],
        },
      ],
      drums:
        'B...............' +
        '........T...f...' +
        'B.......T...f...' +
        'T...t...T.t.S.SS',
      drumsMinIntensity: 0,
      drumsGain: 0.82,
      combatDrums:
        'T..h..t.S..h.t.h' +
        'T..h..t.S..h.t.h' +
        'T..h..t.S..h.t.h' +
        'T.t.S.t.T.ttS.SS',
      combatDrumsGain: 0.86,
    },

    // =========================================================================
    // II. PARANOID CORRIDORS (Bars 5-12 | 8 bars | ~16.6s)
    // Haunted Grand Piano + Spiccato String Ensemble + Harpsichord + Darting Paranoid Violin!
    // =========================================================================
    corridors: {
      id: 'corridors',
      label: 'II. PARANOID CORRIDORS',
      bars: 8,
      timpaniRoots: [41, 37, 46, 36, 41, 42, 47, 36],
      chords: [
        { step: at(0, 0), notes: [53, 60, 65], dur: 16, vel: 0.44, voice: 'stringEnsemble' },
        { step: at(1, 0), notes: [49, 56, 61], dur: 16, vel: 0.44, voice: 'stringEnsemble' },
        { step: at(2, 0), notes: [46, 53, 58], dur: 16, vel: 0.46, voice: 'stringEnsemble' },
        { step: at(3, 0), notes: [48, 55, 64], dur: 16, vel: 0.5, voice: 'stringEnsemble' },
        { step: at(4, 0), notes: [53, 60, 65], dur: 16, vel: 0.48, voice: 'stringEnsemble' },
        { step: at(5, 0), notes: [54, 61, 66], dur: 16, vel: 0.52, voice: 'stringEnsemble' },
        { step: at(6, 0), notes: [47, 53, 62], dur: 16, vel: 0.54, voice: 'choir' },
        { step: at(7, 0), notes: [48, 55, 61, 64], dur: 16, vel: 0.58, voice: 'pipeOrgan' },
      ],
      layers: [
        {
          voice: 'grandPiano',
          pan: -0.26,
          notes: build16Pattern(CITADEL_A_POOLS, PIANO_GOTHIC_PAT, PIANO_GOTHIC_VEL, 2),
        },
        {
          voice: 'stringEnsemble',
          pan: 0.28,
          notes: build16Pattern(CITADEL_A_POOLS, SPICCATO_PAT, SPICCATO_VEL, 1),
        },
        {
          voice: 'contrabass',
          pan: 0,
          notes: CITADEL_A_BASS,
        },
        // Tense, darting-eyes Paranoid Baroque Violin lead!
        {
          voice: 'violin',
          pan: -0.14,
          notes: PARANOID_VIOLIN_A,
        },
        // Adaptive Combat Layers: Piercing Imperial Trumpet fanfare + War-Trombone weight!
        {
          voice: 'imperialTrumpet',
          pan: 0.22,
          minIntensity: 0.3,
          notes: IMPERIAL_TRUMPET_A,
        },
        {
          voice: 'harpsichord',
          pan: 0.36,
          minIntensity: 0.45,
          notes: build16Pattern(CITADEL_A_POOLS, PIANO_GOTHIC_PAT, PIANO_GOTHIC_VEL, 2),
        },
      ],
      drums:
        'F..k..f.F..k.fk.' +
        'F..k..f.F..k.f.k' +
        'F..k..f.F..k.fk.' +
        'F..k..f.T.t.S.f.' +
        'F..k..f.F..k.fk.' +
        'F..k..f.F..k.f.k' +
        'F..k..f.F..k.fk.' +
        'F..k..f.T.ttS.SS',
      drumsMinIntensity: 0,
      drumsGain: 0.78,
      combatDrums:
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T..hS..hT.t.S..h' +
        'T.t.S.t.T.t.S.tS' +
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T..hS..hT.t.S..h' +
        'T.t.S.t.T.ttS.SS',
      combatDrumsGain: 0.9,
    },

    // =========================================================================
    // III. THE STOLEN CROWN (Bars 13-20 | 8 bars | ~16.6s)
    // Full Regal Cathedral Pipe Organ + Gothic Choir + Piercing Imperial Trumpet Fanfare!
    // =========================================================================
    crown: {
      id: 'crown',
      label: 'III. THE STOLEN CROWN',
      bars: 8,
      timpaniRoots: [41, 37, 46, 36, 41, 42, 47, 36],
      chords: [
        { step: at(0, 0), notes: [53, 60, 65, 68], dur: 16, vel: 0.68, voice: 'pipeOrgan' },
        { step: at(0, 0), notes: [60, 65, 68, 72], dur: 16, vel: 0.5, voice: 'choir' },
        { step: at(1, 0), notes: [49, 56, 61, 65], dur: 16, vel: 0.68, voice: 'pipeOrgan' },
        { step: at(2, 0), notes: [46, 53, 58, 61], dur: 16, vel: 0.68, voice: 'pipeOrgan' },
        { step: at(3, 0), notes: [48, 55, 60, 64], dur: 16, vel: 0.72, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [53, 60, 65, 68], dur: 16, vel: 0.72, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [60, 65, 68, 72], dur: 16, vel: 0.54, voice: 'choir' },
        { step: at(5, 0), notes: [54, 61, 66, 70], dur: 16, vel: 0.74, voice: 'pipeOrgan' },
        { step: at(6, 0), notes: [47, 53, 56, 62], dur: 16, vel: 0.74, voice: 'pipeOrgan' },
        { step: at(6, 0), notes: [59, 62, 65, 68], dur: 16, vel: 0.56, voice: 'choir' },
        { step: at(7, 0), notes: [48, 55, 61, 64], dur: 16, vel: 0.78, voice: 'pipeOrgan' },
      ],
      layers: [
        {
          voice: 'grandPiano',
          pan: -0.28,
          notes: build16Pattern(CITADEL_A_POOLS, PIANO_GOTHIC_PAT, PIANO_GOTHIC_VEL, 2),
        },
        {
          voice: 'stringEnsemble',
          pan: 0.3,
          notes: build16Pattern(CITADEL_A_POOLS, SPICCATO_PAT, SPICCATO_VEL, 1),
        },
        {
          voice: 'contrabass',
          pan: 0,
          notes: CITADEL_A_BASS,
        },
        // Piercing Imperial Trumpet stating the regal Citadel Fanfare!
        {
          voice: 'imperialTrumpet',
          pan: 0.16,
          notes: IMPERIAL_TRUMPET_A,
        },
        // Menacing War-Trombone answering underneath on Bar turns!
        {
          voice: 'warTrombone',
          pan: -0.2,
          notes: [
            { step: at(0, 0), midi: 53, dur: 8, vel: 0.84 },
            { step: at(1, 0), midi: 49, dur: 8, vel: 0.84 },
            { step: at(2, 0), midi: 58, dur: 8, vel: 0.86 },
            { step: at(3, 0), midi: 48, dur: 8, vel: 0.88 },
            { step: at(3, 8), midi: 52, dur: 8, vel: 0.9 },
            { step: at(4, 0), midi: 53, dur: 8, vel: 0.88 },
            { step: at(5, 0), midi: 54, dur: 8, vel: 0.92 },
            { step: at(6, 0), midi: 59, dur: 8, vel: 0.92 },
            { step: at(7, 0), midi: 48, dur: 8, vel: 0.94 },
            { step: at(7, 8), midi: 55, dur: 8, vel: 0.94 },
          ],
        },
      ],
      drums:
        'B..k..f.T..k.fk.' +
        'T..k..f.F..k.f.k' +
        'T..k..f.F..k.fk.' +
        'T..k..f.T.t.S.f.' +
        'B..k..f.T..k.fk.' +
        'T..k..f.F..k.f.k' +
        'T..k..f.F..k.fk.' +
        'T..k..f.T.t.C.SS',
      drumsMinIntensity: 0,
      drumsGain: 0.84,
      combatDrums:
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T..hS..hT.t.S..h' +
        'T.t.S.t.T.t.S.tS' +
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T..hS..hT.t.S..h' +
        'T.t.S.t.T.ttS.SS',
      combatDrumsGain: 0.92,
    },

    // =========================================================================
    // IV. FUGUE OF A THOUSAND EYES (Bars 21-32 | 12 bars | ~24.8s)
    // Unhinged Baroque Counterpoint Fugue: Harpsichord, Grand Piano, Violin & Cello
    // chasing each other in Bach-meets-paranoia imitation over Dies-Irae Choir!
    // =========================================================================
    fugue: {
      id: 'fugue',
      label: 'IV. FUGUE OF A THOUSAND EYES',
      bars: 12,
      timpaniRoots: [46, 46, 44, 43, 36, 41, 37, 47, 43, 44, 38, 36],
      chords: [
        { step: at(0, 0), notes: [46, 53, 58, 61], dur: 16, vel: 0.56, voice: 'choir' },
        { step: at(1, 0), notes: [46, 52, 55, 60], dur: 16, vel: 0.58, voice: 'choir' },
        { step: at(2, 0), notes: [44, 53, 60, 65], dur: 16, vel: 0.58, voice: 'choir' },
        { step: at(3, 0), notes: [43, 49, 53, 58], dur: 16, vel: 0.62, voice: 'choir' },
        { step: at(4, 0), notes: [48, 55, 60, 64], dur: 16, vel: 0.64, voice: 'pipeOrgan' },
        { step: at(5, 0), notes: [53, 60, 65, 68], dur: 16, vel: 0.64, voice: 'pipeOrgan' },
        { step: at(6, 0), notes: [49, 56, 61, 65], dur: 16, vel: 0.64, voice: 'pipeOrgan' },
        { step: at(7, 0), notes: [47, 53, 56, 62], dur: 16, vel: 0.68, voice: 'pipeOrgan' },
        { step: at(8, 0), notes: [43, 48, 55, 63], dur: 16, vel: 0.66, voice: 'stringEnsemble' },
        { step: at(9, 0), notes: [44, 51, 56, 60], dur: 16, vel: 0.66, voice: 'stringEnsemble' },
        { step: at(10, 0), notes: [50, 56, 59, 65], dur: 16, vel: 0.7, voice: 'choir' },
        { step: at(11, 0), notes: [48, 55, 60, 64], dur: 16, vel: 0.74, voice: 'pipeOrgan' },
      ],
      layers: [
        // Crisp Baroque Harpsichord spinning relentless 16th-note fugal counterpoint!
        {
          voice: 'harpsichord',
          pan: 0.34,
          notes: build16Pattern(FUGUE_POOLS, PIANO_GOTHIC_PAT, PIANO_GOTHIC_VEL, 2),
        },
        // Hammering Grand Piano driving left-panned Baroque bass & chord hits
        {
          voice: 'grandPiano',
          pan: -0.32,
          notes: build16Pattern(FUGUE_POOLS, SPICCATO_PAT, SPICCATO_VEL, 2),
        },
        // Walking Baroque Contrabass across the 12-bar fugal sequence
        {
          voice: 'contrabass',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 46, dur: 8, vel: 0.9 },
            { step: at(0, 8), midi: 46, dur: 8, vel: 0.84 },
            { step: at(1, 0), midi: 46, dur: 8, vel: 0.9 },
            { step: at(1, 8), midi: 40, dur: 8, vel: 0.84 },
            { step: at(2, 0), midi: 44, dur: 8, vel: 0.9 },
            { step: at(2, 8), midi: 41, dur: 8, vel: 0.84 },
            { step: at(3, 0), midi: 43, dur: 8, vel: 0.92 },
            { step: at(3, 8), midi: 37, dur: 8, vel: 0.86 },
            { step: at(4, 0), midi: 36, dur: 8, vel: 0.94 },
            { step: at(4, 8), midi: 40, dur: 8, vel: 0.88 },
            { step: at(5, 0), midi: 41, dur: 8, vel: 0.92 },
            { step: at(5, 8), midi: 44, dur: 8, vel: 0.86 },
            { step: at(6, 0), midi: 37, dur: 8, vel: 0.92 },
            { step: at(6, 8), midi: 41, dur: 8, vel: 0.86 },
            { step: at(7, 0), midi: 47, dur: 8, vel: 0.94 },
            { step: at(7, 8), midi: 44, dur: 8, vel: 0.88 },
            { step: at(8, 0), midi: 43, dur: 8, vel: 0.92 },
            { step: at(8, 8), midi: 36, dur: 8, vel: 0.86 },
            { step: at(9, 0), midi: 44, dur: 8, vel: 0.92 },
            { step: at(9, 8), midi: 39, dur: 8, vel: 0.86 },
            { step: at(10, 0), midi: 38, dur: 8, vel: 0.94 },
            { step: at(10, 8), midi: 44, dur: 8, vel: 0.88 },
            { step: at(11, 0), midi: 36, dur: 8, vel: 0.96 },
            { step: at(11, 8), midi: 43, dur: 8, vel: 0.92 },
          ],
        },
        // Violin Fugue Subject (Bars 0-3, 6-11) imitated by Cello!
        {
          voice: 'violin',
          pan: -0.18,
          notes: [
            // Subject 1 (Bbm -> C7/Bb -> Fm/Ab -> Gø7)
            { step: at(0, 0), midi: 82, dur: 2, vel: 0.9 },
            { step: at(0, 2), midi: 80, dur: 2, vel: 0.86 },
            { step: at(0, 4), midi: 77, dur: 4, vel: 0.9 },
            { step: at(0, 8), midi: 73, dur: 4, vel: 0.86 },
            { step: at(0, 12), midi: 77, dur: 4, vel: 0.88 },
            { step: at(1, 0), midi: 76, dur: 2, vel: 0.9 },
            { step: at(1, 2), midi: 79, dur: 2, vel: 0.88 },
            { step: at(1, 4), midi: 82, dur: 4, vel: 0.92 },
            { step: at(1, 8), midi: 79, dur: 4, vel: 0.88 },
            { step: at(1, 12), midi: 76, dur: 4, vel: 0.86 },
            { step: at(2, 0), midi: 77, dur: 2, vel: 0.9 },
            { step: at(2, 2), midi: 80, dur: 2, vel: 0.9 },
            { step: at(2, 4), midi: 84, dur: 4, vel: 0.94 },
            { step: at(2, 8), midi: 80, dur: 4, vel: 0.88 },
            { step: at(2, 12), midi: 77, dur: 4, vel: 0.86 },
            { step: at(3, 0), midi: 79, dur: 4, vel: 0.92 },
            { step: at(3, 4), midi: 77, dur: 4, vel: 0.88 },
            { step: at(3, 8), midi: 73, dur: 4, vel: 0.88 },
            { step: at(3, 12), midi: 70, dur: 4, vel: 0.86 },
            // Stretto Climax (Bars 6-11)
            { step: at(6, 0), midi: 80, dur: 4, vel: 0.92 },
            { step: at(6, 4), midi: 85, dur: 4, vel: 0.96 }, // Db6!
            { step: at(6, 8), midi: 84, dur: 4, vel: 0.92 },
            { step: at(6, 12), midi: 80, dur: 4, vel: 0.88 },
            { step: at(7, 0), midi: 83, dur: 4, vel: 0.96 }, // B5!
            { step: at(7, 4), midi: 80, dur: 4, vel: 0.92 },
            { step: at(7, 8), midi: 77, dur: 4, vel: 0.9 },
            { step: at(7, 12), midi: 74, dur: 4, vel: 0.9 },
            { step: at(8, 0), midi: 75, dur: 4, vel: 0.9 },
            { step: at(8, 4), midi: 79, dur: 4, vel: 0.92 },
            { step: at(8, 8), midi: 84, dur: 8, vel: 0.94 },
            { step: at(9, 0), midi: 84, dur: 4, vel: 0.94 },
            { step: at(9, 4), midi: 80, dur: 4, vel: 0.9 },
            { step: at(9, 8), midi: 75, dur: 8, vel: 0.88 },
            { step: at(10, 0), midi: 83, dur: 4, vel: 0.96 },
            { step: at(10, 4), midi: 80, dur: 4, vel: 0.92 },
            { step: at(10, 8), midi: 77, dur: 4, vel: 0.92 },
            { step: at(10, 12), midi: 74, dur: 4, vel: 0.92 },
            { step: at(11, 0), midi: 76, dur: 6, vel: 0.94 },
            { step: at(11, 6), midi: 79, dur: 4, vel: 0.94 },
            { step: at(11, 10), midi: 84, dur: 6, vel: 0.94 }, // C6 dissolves into Memory of the Throne!
          ],
        },
        // Cello Fugal Answer chasing Violin at 1-bar delay!
        {
          voice: 'cello',
          pan: 0.22,
          notes: [
            { step: at(1, 0), midi: 70, dur: 4, vel: 0.82 },
            { step: at(1, 4), midi: 64, dur: 4, vel: 0.82 },
            { step: at(1, 8), midi: 67, dur: 8, vel: 0.84 },
            { step: at(2, 0), midi: 68, dur: 4, vel: 0.84 },
            { step: at(2, 4), midi: 65, dur: 4, vel: 0.82 },
            { step: at(2, 8), midi: 60, dur: 8, vel: 0.82 },
            { step: at(4, 0), midi: 60, dur: 2, vel: 0.86 },
            { step: at(4, 2), midi: 64, dur: 2, vel: 0.86 },
            { step: at(4, 4), midi: 67, dur: 4, vel: 0.88 },
            { step: at(4, 8), midi: 70, dur: 4, vel: 0.88 },
            { step: at(4, 12), midi: 67, dur: 4, vel: 0.86 },
            { step: at(5, 0), midi: 68, dur: 2, vel: 0.88 },
            { step: at(5, 2), midi: 65, dur: 2, vel: 0.86 },
            { step: at(5, 4), midi: 60, dur: 4, vel: 0.88 },
            { step: at(5, 8), midi: 65, dur: 4, vel: 0.88 },
            { step: at(5, 12), midi: 68, dur: 4, vel: 0.88 },
            { step: at(8, 0), midi: 63, dur: 8, vel: 0.86 },
            { step: at(8, 8), midi: 67, dur: 8, vel: 0.86 },
            { step: at(9, 0), midi: 68, dur: 8, vel: 0.86 },
            { step: at(9, 8), midi: 63, dur: 8, vel: 0.84 },
            { step: at(10, 0), midi: 62, dur: 8, vel: 0.88 },
            { step: at(10, 8), midi: 65, dur: 8, vel: 0.88 },
            { step: at(11, 0), midi: 64, dur: 8, vel: 0.9 },
            { step: at(11, 8), midi: 67, dur: 8, vel: 0.9 },
          ],
        },
      ],
      drums:
        'T..k..f.F..k.fk.' +
        'T..k..f.F..k.f.k' +
        'T..k..f.F..k.fk.' +
        'T..k..f.T.t.S.f.' +
        'T..k..f.F..k.fk.' +
        'T..k..f.F..k.f.k' +
        'T..k..f.F..k.fk.' +
        'T..k..f.T.t.S.f.' +
        'T..k..f.F..k.fk.' +
        'T..k..f.F..k.f.k' +
        'T..k..f.T.t.S.f.' +
        'T..k..f.T.ttC.SS',
      drumsMinIntensity: 0,
      drumsGain: 0.84,
      combatDrums:
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T..hS..hT.t.S..h' +
        'T.t.S.t.T.t.S.tS' +
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T..hS..hT.t.S..h' +
        'T.t.S.t.T.t.S.tS' +
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T.t.S.t.T.t.S.tS' +
        'T.t.S.t.T.ttS.SS',
      combatDrumsGain: 0.92,
    },

    // =========================================================================
    // V. MEMORY OF THE THRONE — EMOTIONAL TITLE CALLBACK (Bars 33-40 | 8 bars | ~16.6s)
    // Poignant hush: Solo Haunted Grand Piano + Celesta + Cello quote a transposed F-Minor
    // echo of Track #1's Beholder Leitmotif ("this was YOUR kingdom!"), swelling into fury on Bar 40!
    // =========================================================================
    memory: {
      id: 'memory',
      label: 'V. MEMORY OF THE THRONE',
      bars: 8,
      timpaniRoots: [37, 46, 41, 36, 42, 40, 41, 36],
      chords: [
        { step: at(0, 0), notes: [49, 56, 60, 65], dur: 16, vel: 0.5, voice: 'choir' }, // Dbmaj7
        { step: at(1, 0), notes: [46, 53, 58, 60], dur: 16, vel: 0.5, voice: 'choir' }, // Bbm9
        { step: at(2, 0), notes: [48, 53, 60, 68], dur: 16, vel: 0.52, voice: 'stringEnsemble' }, // Fm/C
        { step: at(3, 0), notes: [48, 55, 60, 64], dur: 16, vel: 0.56, voice: 'stringEnsemble' }, // C7
        { step: at(4, 0), notes: [54, 61, 65, 70], dur: 16, vel: 0.58, voice: 'choir' }, // Gbmaj7!
        { step: at(5, 0), notes: [52, 58, 61, 67], dur: 16, vel: 0.6, voice: 'choir' }, // E°7!
        { step: at(6, 0), notes: [48, 53, 60, 68], dur: 16, vel: 0.66, voice: 'pipeOrgan' }, // Fm/C surge!
        { step: at(7, 0), notes: [48, 55, 60, 65], dur: 8, vel: 0.7, voice: 'pipeOrgan' }, // C7sus4
        { step: at(7, 8), notes: [48, 55, 60, 64], dur: 8, vel: 0.78, voice: 'pipeOrgan' }, // C7 resolve!
      ],
      layers: [
        // Tender, heartbreaking Haunted Grand Piano arpeggios
        {
          voice: 'grandPiano',
          pan: -0.22,
          notes: [
            { step: at(0, 0), midi: 49, dur: 6, vel: 0.78 },
            { step: at(0, 4), midi: 56, dur: 4, vel: 0.66 },
            { step: at(0, 8), midi: 60, dur: 4, vel: 0.7 },
            { step: at(0, 12), midi: 65, dur: 4, vel: 0.68 },
            { step: at(1, 0), midi: 46, dur: 6, vel: 0.78 },
            { step: at(1, 4), midi: 53, dur: 4, vel: 0.66 },
            { step: at(1, 8), midi: 58, dur: 4, vel: 0.7 },
            { step: at(1, 12), midi: 61, dur: 4, vel: 0.68 },
            { step: at(2, 0), midi: 48, dur: 6, vel: 0.8 },
            { step: at(2, 4), midi: 53, dur: 4, vel: 0.68 },
            { step: at(2, 8), midi: 60, dur: 4, vel: 0.72 },
            { step: at(2, 12), midi: 68, dur: 4, vel: 0.72 },
            { step: at(3, 0), midi: 48, dur: 6, vel: 0.82 },
            { step: at(3, 4), midi: 55, dur: 4, vel: 0.7 },
            { step: at(3, 8), midi: 60, dur: 4, vel: 0.74 },
            { step: at(3, 12), midi: 64, dur: 4, vel: 0.78 },
            { step: at(4, 0), midi: 54, dur: 6, vel: 0.84 },
            { step: at(4, 4), midi: 61, dur: 4, vel: 0.72 },
            { step: at(4, 8), midi: 65, dur: 4, vel: 0.76 },
            { step: at(4, 12), midi: 70, dur: 4, vel: 0.76 },
            { step: at(5, 0), midi: 52, dur: 6, vel: 0.84 },
            { step: at(5, 4), midi: 58, dur: 4, vel: 0.74 },
            { step: at(5, 8), midi: 61, dur: 4, vel: 0.78 },
            { step: at(5, 12), midi: 67, dur: 4, vel: 0.78 },
            // Bars 6-7: hammering octaves return to launch VI. Reclaim the Citadel!
            { step: at(6, 0), midi: 48, dur: 4, vel: 0.88 },
            { step: at(6, 4), midi: 53, dur: 4, vel: 0.84 },
            { step: at(6, 8), midi: 60, dur: 4, vel: 0.88 },
            { step: at(6, 12), midi: 68, dur: 4, vel: 0.9 },
            { step: at(7, 0), midi: 48, dur: 4, vel: 0.92 },
            { step: at(7, 4), midi: 55, dur: 4, vel: 0.88 },
            { step: at(7, 8), midi: 60, dur: 4, vel: 0.92 },
            { step: at(7, 12), midi: 64, dur: 4, vel: 0.96 },
          ],
        },
        // ICONIC CALLBACK: Transposed F-Minor echo of Track #1's Title Screen Beholder Leitmotif on Celesta!
        {
          voice: 'celesta',
          pan: 0.28,
          notes: [
            // Bar 0-1: C5 -> F5(hold) Ab5 G5 | F5(hold) Db5 C5 Bb4 Ab4
            { step: at(0, 0), midi: 72, dur: 2, vel: 0.74 },
            { step: at(0, 2), midi: 77, dur: 6, vel: 0.84 },
            { step: at(0, 8), midi: 80, dur: 4, vel: 0.8 },
            { step: at(0, 12), midi: 79, dur: 4, vel: 0.76 },
            { step: at(1, 0), midi: 77, dur: 6, vel: 0.82 },
            { step: at(1, 6), midi: 73, dur: 2, vel: 0.72 },
            { step: at(1, 8), midi: 72, dur: 3, vel: 0.76 },
            { step: at(1, 11), midi: 70, dur: 2, vel: 0.7 },
            { step: at(1, 13), midi: 68, dur: 3, vel: 0.74 },
            // Bar 2-3: Bb4 Db5 F5(hold) Eb5 Db5 | C5(hold) G4 C5 E5 G5
            { step: at(2, 0), midi: 70, dur: 2, vel: 0.76 },
            { step: at(2, 2), midi: 73, dur: 2, vel: 0.78 },
            { step: at(2, 4), midi: 77, dur: 6, vel: 0.86 },
            { step: at(2, 10), midi: 75, dur: 3, vel: 0.78 },
            { step: at(2, 13), midi: 73, dur: 3, vel: 0.76 },
            { step: at(3, 0), midi: 72, dur: 6, vel: 0.82 },
            { step: at(3, 6), midi: 67, dur: 2, vel: 0.7 },
            { step: at(3, 8), midi: 72, dur: 2, vel: 0.78 },
            { step: at(3, 10), midi: 76, dur: 3, vel: 0.84 },
            { step: at(3, 13), midi: 79, dur: 3, vel: 0.84 },
          ],
        },
        // Soaring Violin takes over the Title Callback in Bars 4-7 with fierce rising vengeance!
        {
          voice: 'violin',
          pan: -0.14,
          notes: [
            { step: at(4, 0), midi: 78, dur: 6, vel: 0.88 }, // Gb5 Neapolitan cry!
            { step: at(4, 6), midi: 82, dur: 2, vel: 0.86 },
            { step: at(4, 8), midi: 80, dur: 4, vel: 0.88 },
            { step: at(4, 12), midi: 78, dur: 4, vel: 0.86 },
            { step: at(5, 0), midi: 79, dur: 6, vel: 0.9 },
            { step: at(5, 6), midi: 76, dur: 2, vel: 0.86 },
            { step: at(5, 8), midi: 73, dur: 4, vel: 0.86 },
            { step: at(5, 12), midi: 76, dur: 4, vel: 0.88 },
            { step: at(6, 0), midi: 77, dur: 6, vel: 0.92 },
            { step: at(6, 6), midi: 80, dur: 2, vel: 0.9 },
            { step: at(6, 8), midi: 84, dur: 8, vel: 0.94 }, // C6 resolve!
            { step: at(7, 0), midi: 82, dur: 4, vel: 0.92 },
            { step: at(7, 4), midi: 79, dur: 4, vel: 0.92 },
            { step: at(7, 8), midi: 83, dur: 4, vel: 0.94 },
            { step: at(7, 12), midi: 84, dur: 4, vel: 0.98 }, // Launches VI. Reclaim the Citadel!
          ],
        },
        // Deep mournful Cello anchoring the emotional bridge
        {
          voice: 'cello',
          pan: 0.14,
          notes: [
            { step: at(0, 0), midi: 49, dur: 16, vel: 0.68 },
            { step: at(1, 0), midi: 46, dur: 16, vel: 0.68 },
            { step: at(2, 0), midi: 48, dur: 16, vel: 0.72 },
            { step: at(3, 0), midi: 48, dur: 16, vel: 0.76 },
            { step: at(4, 0), midi: 54, dur: 16, vel: 0.8 },
            { step: at(5, 0), midi: 52, dur: 16, vel: 0.82 },
            { step: at(6, 0), midi: 53, dur: 16, vel: 0.86 },
            { step: at(7, 0), midi: 48, dur: 16, vel: 0.9 },
          ],
        },
      ],
      drums:
        'B...............' +
        '................' +
        '................' +
        '........t.......' +
        'B...............' +
        '........t...f...' +
        'T...t...T...S...' +
        'T.t.S.t.C.t.T.TT',
      drumsMinIntensity: 0,
      drumsGain: 0.8,
      combatDrums:
        'T...............' +
        '........t.......' +
        'T...............' +
        '........t...s...' +
        'T...h...t...s...' +
        'T...s...T..tS...' +
        'T..hS..hT.t.S.hh' +
        'T.t.S.t.T.ttS.SS',
      combatDrumsGain: 0.84,
    },

    // =========================================================================
    // VI. RECLAIM THE CITADEL & BELL RESET (Bars 41-48 | 8 bars | ~16.6s)
    // Grand orchestral requiem apotheosis, resolving powerfully on Bar 48 into
    // tolling Cathedral Bell + solo hammering Grand Piano flowing straight into Bar 1!
    // =========================================================================
    reclaim: {
      id: 'reclaim',
      label: 'VI. RECLAIM THE CITADEL',
      bars: 8,
      timpaniRoots: [41, 37, 42, 47, 46, 37, 36, 41],
      chords: [
        { step: at(0, 0), notes: [53, 60, 65, 68], dur: 16, vel: 0.76, voice: 'pipeOrgan' },
        { step: at(0, 0), notes: [60, 65, 68, 72], dur: 16, vel: 0.6, voice: 'choir' },
        { step: at(1, 0), notes: [49, 56, 61, 65], dur: 16, vel: 0.74, voice: 'pipeOrgan' },
        { step: at(2, 0), notes: [54, 61, 66, 70], dur: 16, vel: 0.78, voice: 'pipeOrgan' },
        { step: at(2, 0), notes: [61, 66, 70, 73], dur: 16, vel: 0.6, voice: 'choir' },
        { step: at(3, 0), notes: [47, 53, 56, 62], dur: 16, vel: 0.78, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [46, 53, 58, 61], dur: 16, vel: 0.76, voice: 'pipeOrgan' },
        { step: at(5, 0), notes: [49, 56, 61, 65], dur: 16, vel: 0.78, voice: 'pipeOrgan' },
        { step: at(6, 0), notes: [48, 55, 61, 64], dur: 16, vel: 0.82, voice: 'pipeOrgan' },
        { step: at(6, 0), notes: [60, 64, 67, 73], dur: 16, vel: 0.66, voice: 'choir' },
        // Bar 48 (Bar 7): Grand Fm resolve on Beats 1-2, easing cleanly for Bar 1's Bell & Piano!
        { step: at(7, 0), notes: [53, 60, 65, 68], dur: 10, vel: 0.7, voice: 'stringEnsemble' },
      ],
      layers: [
        // Hammering Haunted Grand Piano drives across all 8 bars straight into Bar 1!
        {
          voice: 'grandPiano',
          pan: -0.26,
          notes: build16Pattern(
            [
              CITADEL_A_POOLS[0],
              CITADEL_A_POOLS[1],
              CITADEL_A_POOLS[5], // Gb
              CITADEL_A_POOLS[6], // B°7
              CITADEL_A_POOLS[2], // Bbm
              CITADEL_A_POOLS[1], // Db
              CITADEL_A_POOLS[7], // C7b9
              GATES_POOLS[0], // Fm -> seamless Bar 1!
            ],
            PIANO_GOTHIC_PAT,
            PIANO_GOTHIC_VEL,
            2,
          ),
        },
        {
          voice: 'stringEnsemble',
          pan: 0.3,
          notes: build16Pattern(
            [
              CITADEL_A_POOLS[0],
              CITADEL_A_POOLS[1],
              CITADEL_A_POOLS[5],
              CITADEL_A_POOLS[6],
              CITADEL_A_POOLS[2],
              CITADEL_A_POOLS[1],
              CITADEL_A_POOLS[7],
            ],
            SPICCATO_PAT,
            SPICCATO_VEL,
            1,
          ),
        },
        {
          voice: 'contrabass',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 41, dur: 8, vel: 0.94 },
            { step: at(0, 8), midi: 41, dur: 8, vel: 0.88 },
            { step: at(1, 0), midi: 37, dur: 8, vel: 0.92 },
            { step: at(1, 8), midi: 37, dur: 8, vel: 0.88 },
            { step: at(2, 0), midi: 42, dur: 8, vel: 0.96 },
            { step: at(2, 8), midi: 42, dur: 8, vel: 0.9 },
            { step: at(3, 0), midi: 47, dur: 8, vel: 0.96 },
            { step: at(3, 8), midi: 41, dur: 8, vel: 0.9 },
            { step: at(4, 0), midi: 46, dur: 8, vel: 0.94 },
            { step: at(4, 8), midi: 41, dur: 8, vel: 0.88 },
            { step: at(5, 0), midi: 37, dur: 8, vel: 0.94 },
            { step: at(5, 8), midi: 44, dur: 8, vel: 0.9 },
            { step: at(6, 0), midi: 36, dur: 8, vel: 0.98 },
            { step: at(6, 8), midi: 40, dur: 4, vel: 0.92 },
            { step: at(6, 12), midi: 43, dur: 4, vel: 0.94 },
            { step: at(7, 0), midi: 41, dur: 10, vel: 0.92 },
          ],
        },
        // Piercing Imperial Trumpet & Soaring Violin Requiem Apotheosis!
        {
          voice: 'imperialTrumpet',
          pan: 0.18,
          notes: [
            { step: at(0, 0), midi: 77, dur: 6, vel: 0.94 },
            { step: at(0, 6), midi: 80, dur: 2, vel: 0.92 },
            { step: at(0, 8), midi: 84, dur: 8, vel: 0.96 },
            { step: at(1, 0), midi: 85, dur: 8, vel: 0.96 }, // Db6!
            { step: at(1, 8), midi: 80, dur: 8, vel: 0.92 },
            { step: at(2, 0), midi: 82, dur: 6, vel: 0.96 }, // Bb5 over Gb!
            { step: at(2, 6), midi: 78, dur: 2, vel: 0.92 },
            { step: at(2, 8), midi: 78, dur: 8, vel: 0.94 },
            { step: at(3, 0), midi: 83, dur: 8, vel: 0.98 }, // B5!
            { step: at(3, 8), midi: 80, dur: 8, vel: 0.94 },
            { step: at(4, 0), midi: 82, dur: 6, vel: 0.96 },
            { step: at(4, 6), midi: 80, dur: 2, vel: 0.92 },
            { step: at(4, 8), midi: 77, dur: 8, vel: 0.94 },
            { step: at(5, 0), midi: 80, dur: 8, vel: 0.96 },
            { step: at(5, 8), midi: 85, dur: 8, vel: 0.98 },
            { step: at(6, 0), midi: 84, dur: 8, vel: 0.98 }, // C6!
            { step: at(6, 8), midi: 79, dur: 4, vel: 0.94 },
            { step: at(6, 12), midi: 76, dur: 4, vel: 0.94 },
            { step: at(7, 0), midi: 77, dur: 10, vel: 0.9 }, // F5 resolve!
          ],
        },
        {
          voice: 'violin',
          pan: -0.16,
          notes: [
            { step: at(0, 0), midi: 77, dur: 8, vel: 0.92 },
            { step: at(0, 8), midi: 80, dur: 8, vel: 0.92 },
            { step: at(1, 0), midi: 80, dur: 8, vel: 0.92 },
            { step: at(1, 8), midi: 77, dur: 8, vel: 0.9 },
            { step: at(2, 0), midi: 78, dur: 8, vel: 0.94 },
            { step: at(2, 8), midi: 82, dur: 8, vel: 0.94 },
            { step: at(3, 0), midi: 83, dur: 8, vel: 0.96 },
            { step: at(3, 8), midi: 77, dur: 8, vel: 0.92 },
            { step: at(4, 0), midi: 77, dur: 8, vel: 0.92 },
            { step: at(4, 8), midi: 82, dur: 8, vel: 0.94 },
            { step: at(5, 0), midi: 85, dur: 8, vel: 0.96 },
            { step: at(5, 8), midi: 80, dur: 8, vel: 0.94 },
            { step: at(6, 0), midi: 84, dur: 8, vel: 0.96 },
            { step: at(6, 8), midi: 88, dur: 8, vel: 0.98 }, // E6 climactic scream!
            { step: at(7, 0), midi: 89, dur: 10, vel: 0.88 }, // F6 resolves cleanly!
          ],
        },
      ],
      drums:
        'B..k..f.T..k.fk.' +
        'T..k..f.F..k.f.k' +
        'B..k..f.T..k.fk.' +
        'T..k..f.T.t.S.f.' +
        'B..k..f.T..k.fk.' +
        'T..k..f.F..k.f.k' +
        'T..k..f.T.ttS.SS' +
        'B.......t.......',
      drumsMinIntensity: 0,
      drumsGain: 0.88,
      combatDrums:
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T..hS..hT.t.S..h' +
        'T.t.S.t.T.t.S.tS' +
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T.t.S.t.T.ttS.SS' +
        'T...............',
      combatDrumsGain: 0.95,
    },
  },
};
