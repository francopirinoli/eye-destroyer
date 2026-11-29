import { ChordEvent, ComposedTrack, NoteEvent } from '../types';

/** Helper: converts (bar 0-indexed, stepInBar 0..15) to absolute section step. */
function at(bar: number, step: number): number {
  return bar * 16 + step;
}

/**
 * Generates an organic Danny-Baranowsky-style 16th-note baroque fingerpicking guitar ostinato
 * across a list of per-bar chord arpeggio note pools (each pool = [root, fifth, oct, third, highFifth]).
 */
function buildFingerpickOstinato(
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
      const midi = pool[idx % pool.length];
      out.push({
        step: at(bar, s),
        midi,
        dur,
        vel: velPattern[s] ?? 0.65,
      });
    }
  }
  return out;
}

// =========================================================================
// TRACK #1: TITLE SCREEN — "GAZE OF THE ABYSS"
// Key: D Minor / D Harmonic Minor / D Phrygian (bII Eb)
// Tempo: 92 BPM | 36 Bars | ~1 min 34 sec seamless loop
// Inspirations:
//   - Danny Baranowsky ("The Binding of Isaac", "Sacrificial", "Repentant"):
//     crystalline music-box celesta, syncopated nylon-guitar baroque ostinato,
//     soaring mournful vibrato violin & cello counterpoint.
//   - Publio Delgado ("Dreams of Purgatory" / Brutal Orchestra):
//     haunted reedy musette accordion, cathedral pipe organ, uncanny Phrygian bII
//     & diminished chromatic turns, hollow woodblocks & strange blooming synths.
// =========================================================================

// Shared baroque fingerpicking groove (16 steps/bar: hypnotic Sacrificial-meets-lute pulse!)
const GUITAR_GROOVE = [0, 2, 3, 2, 1, 3, 4, 3, 0, 2, 3, 2, 1, 4, 3, 2];
const GUITAR_VELS = [0.88, 0.56, 0.72, 0.52, 0.76, 0.54, 0.84, 0.56, 0.82, 0.55, 0.72, 0.54, 0.78, 0.64, 0.74, 0.52];

// Harpsichord interlocking baroque counter-pattern (syncopated sparkle opposite guitar!)
const HARPSI_GROOVE = [-1, 3, -1, 4, 2, -1, 4, 3, -1, 3, -1, 4, 3, -1, 2, 4];
const HARPSI_VELS = [0, 0.58, 0, 0.68, 0.52, 0, 0.72, 0.5, 0, 0.58, 0, 0.66, 0.55, 0, 0.54, 0.64];

// Theme A 8-bar harmonic pools: Dm -> Bb -> Gm -> A7 -> Dm -> Eb(bII) -> Gm/Bb -> A7(b9)
const THEME_A_POOLS: number[][] = [
  [50, 57, 62, 65, 69], // 0: Dm
  [46, 53, 58, 62, 65], // 1: Bb
  [43, 50, 55, 58, 62], // 2: Gm
  [45, 52, 57, 61, 64], // 3: A7
  [50, 57, 62, 65, 69], // 4: Dm
  [51, 58, 63, 67, 70], // 5: Eb (Phrygian bII!)
  [46, 55, 58, 62, 67], // 6: Gm/Bb
  [45, 52, 58, 61, 64], // 7: A7(b9)
];

const THEME_A_BASS: NoteEvent[] = [
  // Bar 0: Dm
  { step: at(0, 0), midi: 38, dur: 4, vel: 0.86 },
  { step: at(0, 6), midi: 45, dur: 2, vel: 0.64 },
  { step: at(0, 8), midi: 38, dur: 4, vel: 0.78 },
  { step: at(0, 12), midi: 41, dur: 2, vel: 0.68 },
  { step: at(0, 14), midi: 45, dur: 2, vel: 0.62 },
  // Bar 1: Bb
  { step: at(1, 0), midi: 34, dur: 4, vel: 0.84 },
  { step: at(1, 6), midi: 41, dur: 2, vel: 0.62 },
  { step: at(1, 8), midi: 34, dur: 4, vel: 0.76 },
  { step: at(1, 12), midi: 38, dur: 2, vel: 0.66 },
  { step: at(1, 14), midi: 41, dur: 2, vel: 0.6 },
  // Bar 2: Gm
  { step: at(2, 0), midi: 31, dur: 4, vel: 0.84 },
  { step: at(2, 6), midi: 38, dur: 2, vel: 0.62 },
  { step: at(2, 8), midi: 31, dur: 4, vel: 0.76 },
  { step: at(2, 12), midi: 34, dur: 2, vel: 0.68 },
  { step: at(2, 14), midi: 38, dur: 2, vel: 0.64 },
  // Bar 3: A7
  { step: at(3, 0), midi: 33, dur: 4, vel: 0.86 },
  { step: at(3, 6), midi: 40, dur: 2, vel: 0.64 },
  { step: at(3, 8), midi: 33, dur: 2, vel: 0.76 },
  { step: at(3, 10), midi: 37, dur: 2, vel: 0.7 },
  { step: at(3, 12), midi: 40, dur: 2, vel: 0.74 },
  { step: at(3, 14), midi: 45, dur: 2, vel: 0.78 },
  // Bar 4: Dm
  { step: at(4, 0), midi: 38, dur: 4, vel: 0.88 },
  { step: at(4, 6), midi: 45, dur: 2, vel: 0.65 },
  { step: at(4, 8), midi: 38, dur: 4, vel: 0.78 },
  { step: at(4, 12), midi: 41, dur: 4, vel: 0.72 },
  // Bar 5: Eb (Phrygian dark slide!)
  { step: at(5, 0), midi: 39, dur: 4, vel: 0.88 },
  { step: at(5, 6), midi: 46, dur: 2, vel: 0.68 },
  { step: at(5, 8), midi: 39, dur: 4, vel: 0.8 },
  { step: at(5, 12), midi: 43, dur: 2, vel: 0.68 },
  { step: at(5, 14), midi: 39, dur: 2, vel: 0.64 },
  // Bar 6: Gm/Bb
  { step: at(6, 0), midi: 34, dur: 4, vel: 0.84 },
  { step: at(6, 6), midi: 43, dur: 2, vel: 0.65 },
  { step: at(6, 8), midi: 34, dur: 4, vel: 0.76 },
  { step: at(6, 12), midi: 38, dur: 2, vel: 0.68 },
  { step: at(6, 14), midi: 34, dur: 2, vel: 0.62 },
  // Bar 7: A7(b9) turnaround
  { step: at(7, 0), midi: 33, dur: 4, vel: 0.88 },
  { step: at(7, 6), midi: 40, dur: 2, vel: 0.66 },
  { step: at(7, 8), midi: 33, dur: 2, vel: 0.8 },
  { step: at(7, 10), midi: 34, dur: 2, vel: 0.74 },
  { step: at(7, 12), midi: 37, dur: 2, vel: 0.78 },
  { step: at(7, 14), midi: 40, dur: 2, vel: 0.74 },
];

// Signature Beholder Leitmotif (played by Haunted Accordion in A1, and Violin + Cello counterpoint in A2!)
const THEME_A_MELODY: NoteEvent[] = [
  // Bar 0 (Dm): A4 -> D5(hold) F5 E5
  { step: at(0, 0), midi: 69, dur: 2, vel: 0.76 },
  { step: at(0, 2), midi: 74, dur: 6, vel: 0.88 },
  { step: at(0, 8), midi: 77, dur: 4, vel: 0.82 },
  { step: at(0, 12), midi: 76, dur: 4, vel: 0.78 },
  // Bar 1 (Bb): D5(hold) Bb4 A4 G4 F4
  { step: at(1, 0), midi: 74, dur: 6, vel: 0.84 },
  { step: at(1, 6), midi: 70, dur: 2, vel: 0.72 },
  { step: at(1, 8), midi: 69, dur: 3, vel: 0.76 },
  { step: at(1, 11), midi: 67, dur: 2, vel: 0.7 },
  { step: at(1, 13), midi: 65, dur: 3, vel: 0.74 },
  // Bar 2 (Gm): G4 Bb4 D5(hold) C5 Bb4
  { step: at(2, 0), midi: 67, dur: 2, vel: 0.76 },
  { step: at(2, 2), midi: 70, dur: 2, vel: 0.78 },
  { step: at(2, 4), midi: 74, dur: 6, vel: 0.86 },
  { step: at(2, 10), midi: 72, dur: 3, vel: 0.76 },
  { step: at(2, 13), midi: 70, dur: 3, vel: 0.74 },
  // Bar 3 (A7): A4(hold) E4 A4 C#5 E5
  { step: at(3, 0), midi: 69, dur: 6, vel: 0.84 },
  { step: at(3, 6), midi: 64, dur: 2, vel: 0.68 },
  { step: at(3, 8), midi: 69, dur: 2, vel: 0.76 },
  { step: at(3, 10), midi: 73, dur: 3, vel: 0.84 },
  { step: at(3, 13), midi: 76, dur: 3, vel: 0.82 },
  // Bar 4 (Dm): F5(hold) E5 D5 A4
  { step: at(4, 0), midi: 77, dur: 6, vel: 0.9 },
  { step: at(4, 6), midi: 76, dur: 2, vel: 0.78 },
  { step: at(4, 8), midi: 74, dur: 4, vel: 0.84 },
  { step: at(4, 12), midi: 69, dur: 4, vel: 0.76 },
  // Bar 5 (Eb Phrygian bII!): Eb5(hold) G5 F5 Eb5 D5
  { step: at(5, 0), midi: 75, dur: 6, vel: 0.92 },
  { step: at(5, 6), midi: 79, dur: 2, vel: 0.84 },
  { step: at(5, 8), midi: 77, dur: 3, vel: 0.82 },
  { step: at(5, 11), midi: 75, dur: 2, vel: 0.78 },
  { step: at(5, 13), midi: 74, dur: 3, vel: 0.76 },
  // Bar 6 (Gm/Bb): Bb4 D5 G5(hold) F5 D5
  { step: at(6, 0), midi: 70, dur: 2, vel: 0.76 },
  { step: at(6, 2), midi: 74, dur: 2, vel: 0.8 },
  { step: at(6, 4), midi: 79, dur: 6, vel: 0.88 },
  { step: at(6, 10), midi: 77, dur: 3, vel: 0.78 },
  { step: at(6, 13), midi: 74, dur: 3, vel: 0.76 },
  // Bar 7 (A7b9): C#5(hold) Bb4 A4(hold)
  { step: at(7, 0), midi: 73, dur: 6, vel: 0.88 },
  { step: at(7, 6), midi: 70, dur: 2, vel: 0.78 },
  { step: at(7, 8), midi: 69, dur: 8, vel: 0.82 },
];

// Independent sorrowful Cello countermelody weaving underneath Theme A2!
const THEME_A2_CELLO: NoteEvent[] = [
  { step: at(0, 0), midi: 53, dur: 8, vel: 0.72 }, // F3
  { step: at(0, 8), midi: 57, dur: 8, vel: 0.76 }, // A3
  { step: at(1, 0), midi: 58, dur: 6, vel: 0.74 }, // Bb3
  { step: at(1, 6), midi: 57, dur: 2, vel: 0.68 },
  { step: at(1, 8), midi: 53, dur: 8, vel: 0.72 }, // F3
  { step: at(2, 0), midi: 55, dur: 8, vel: 0.75 }, // G3
  { step: at(2, 8), midi: 58, dur: 4, vel: 0.76 }, // Bb3
  { step: at(2, 12), midi: 55, dur: 4, vel: 0.7 },
  { step: at(3, 0), midi: 52, dur: 6, vel: 0.74 }, // E3
  { step: at(3, 6), midi: 55, dur: 2, vel: 0.7 },
  { step: at(3, 8), midi: 57, dur: 4, vel: 0.76 }, // A3
  { step: at(3, 12), midi: 61, dur: 4, vel: 0.8 }, // C#4
  { step: at(4, 0), midi: 62, dur: 8, vel: 0.8 }, // D4
  { step: at(4, 8), midi: 57, dur: 8, vel: 0.74 }, // A3
  { step: at(5, 0), midi: 58, dur: 6, vel: 0.78 }, // Bb3
  { step: at(5, 6), midi: 63, dur: 4, vel: 0.82 }, // Eb4
  { step: at(5, 10), midi: 62, dur: 6, vel: 0.76 }, // D4
  { step: at(6, 0), midi: 58, dur: 8, vel: 0.76 }, // Bb3
  { step: at(6, 8), midi: 55, dur: 8, vel: 0.72 }, // G3
  { step: at(7, 0), midi: 57, dur: 6, vel: 0.78 }, // A3
  { step: at(7, 6), midi: 58, dur: 2, vel: 0.74 }, // Bb3
  { step: at(7, 8), midi: 55, dur: 4, vel: 0.72 }, // G3
  { step: at(7, 12), midi: 52, dur: 4, vel: 0.74 }, // E3
];

// Section B ("Court of the Eyeless") harmonic pools: Bbmaj7 -> Gm -> Eb -> D7(b9) -> Gm -> Dm/F -> Edim7 -> A7
const SECTION_B_POOLS: number[][] = [
  [46, 53, 57, 62, 65], // 0: Bbmaj7
  [43, 50, 55, 58, 62], // 1: Gm
  [51, 55, 58, 63, 67], // 2: Eb
  [50, 54, 60, 63, 66], // 3: D7(b9) — eerie augmented-2nd harmonic clash!
  [43, 50, 55, 58, 62], // 4: Gm
  [41, 50, 57, 62, 65], // 5: Dm/F
  [40, 46, 52, 55, 61], // 6: E°7 — dark gothic diminished climb
  [45, 52, 57, 61, 67], // 7: A7
];

const SECTION_B_CHORDS: ChordEvent[] = [
  { step: at(0, 0), notes: [46, 53, 57, 62], dur: 16, vel: 0.56, voice: 'pipeOrgan' },
  { step: at(1, 0), notes: [43, 50, 55, 58], dur: 16, vel: 0.56, voice: 'pipeOrgan' },
  { step: at(2, 0), notes: [51, 55, 58, 63], dur: 16, vel: 0.6, voice: 'pipeOrgan' },
  { step: at(3, 0), notes: [50, 54, 60, 63], dur: 16, vel: 0.64, voice: 'pipeOrgan' },
  { step: at(4, 0), notes: [43, 50, 55, 58], dur: 16, vel: 0.62, voice: 'pipeOrgan' },
  { step: at(5, 0), notes: [41, 50, 57, 62], dur: 16, vel: 0.62, voice: 'pipeOrgan' },
  { step: at(6, 0), notes: [40, 46, 52, 55], dur: 16, vel: 0.66, voice: 'choir' },
  { step: at(7, 0), notes: [45, 52, 57, 61], dur: 16, vel: 0.72, voice: 'pipeOrgan' },
  // Haunting choir rises across bars 4-7!
  { step: at(4, 0), notes: [55, 58, 62, 67], dur: 16, vel: 0.44, voice: 'choir' },
  { step: at(5, 0), notes: [53, 57, 62, 65], dur: 16, vel: 0.46, voice: 'choir' },
  { step: at(7, 0), notes: [57, 61, 64, 69], dur: 16, vel: 0.54, voice: 'choir' },
];

export const TITLE_TRACK: ComposedTrack = {
  id: 'title',
  title: 'GAZE OF THE ABYSS',
  subtitle: 'Main Title Theme — Dark Baroque & Purgatory Chamber',
  bpm: 92,
  stepsPerBar: 16,
  swing: 0.03,
  arrangement: ['intro', 'themeA1', 'themeA2', 'sectionB', 'bridge', 'climax'],
  loopStartIndex: 0,
  sections: {
    // =========================================================================
    // I. THE HOLLOW CATHEDRAL (Bars 1-4 | ~10.4s)
    // Sparse echoing Celesta music-box + intimate fingerpicked Nylon Guitar + distant Bell Toll
    // =========================================================================
    intro: {
      id: 'intro',
      label: 'I. THE HOLLOW CATHEDRAL',
      bars: 4,
      timpaniRoots: [38, 39, 31, 33],
      chords: [
        { step: at(0, 0), notes: [50, 57, 62], dur: 16, vel: 0.36, voice: 'choir' },
        { step: at(1, 0), notes: [51, 58, 63], dur: 16, vel: 0.38, voice: 'choir' },
        { step: at(2, 0), notes: [43, 50, 58], dur: 16, vel: 0.4, voice: 'choir' },
        { step: at(3, 0), notes: [45, 52, 61], dur: 16, vel: 0.44, voice: 'choir' },
        // Strange surreal bloom swell rising out of the shadow on bar 4!
        { step: at(3, 4), notes: [57, 64, 69], dur: 12, vel: 0.42, voice: 'bloomSynth', pan: 0.25 },
      ],
      layers: [
        // Intimate slow nylon guitar broken arpeggios
        {
          voice: 'nylonGuitar',
          pan: -0.24,
          notes: [
            // Bar 0: Dm
            { step: at(0, 0), midi: 50, dur: 4, vel: 0.78 },
            { step: at(0, 3), midi: 57, dur: 3, vel: 0.62 },
            { step: at(0, 6), midi: 65, dur: 3, vel: 0.68 },
            { step: at(0, 8), midi: 64, dur: 3, vel: 0.64 },
            { step: at(0, 11), midi: 62, dur: 3, vel: 0.62 },
            { step: at(0, 14), midi: 57, dur: 2, vel: 0.56 },
            // Bar 1: Eb Phrygian bII
            { step: at(1, 0), midi: 51, dur: 4, vel: 0.8 },
            { step: at(1, 3), midi: 58, dur: 3, vel: 0.64 },
            { step: at(1, 6), midi: 67, dur: 3, vel: 0.7 },
            { step: at(1, 8), midi: 65, dur: 3, vel: 0.65 },
            { step: at(1, 11), midi: 63, dur: 3, vel: 0.62 },
            { step: at(1, 14), midi: 58, dur: 2, vel: 0.56 },
            // Bar 2: Gm/D
            { step: at(2, 0), midi: 50, dur: 4, vel: 0.78 },
            { step: at(2, 3), midi: 55, dur: 3, vel: 0.64 },
            { step: at(2, 6), midi: 58, dur: 3, vel: 0.68 },
            { step: at(2, 8), midi: 62, dur: 3, vel: 0.7 },
            { step: at(2, 11), midi: 65, dur: 3, vel: 0.66 },
            { step: at(2, 14), midi: 62, dur: 2, vel: 0.58 },
            // Bar 3: A7
            { step: at(3, 0), midi: 45, dur: 4, vel: 0.82 },
            { step: at(3, 3), midi: 52, dur: 3, vel: 0.66 },
            { step: at(3, 6), midi: 57, dur: 3, vel: 0.7 },
            { step: at(3, 8), midi: 61, dur: 4, vel: 0.76 },
            { step: at(3, 12), midi: 64, dur: 2, vel: 0.7 },
            { step: at(3, 14), midi: 61, dur: 2, vel: 0.64 },
          ],
        },
        // Haunting high celesta / music-box opening theme (classic Isaac chill!)
        {
          voice: 'celesta',
          pan: 0.3,
          notes: [
            { step: at(0, 0), midi: 74, dur: 6, vel: 0.72 },
            { step: at(0, 6), midi: 77, dur: 3, vel: 0.68 },
            { step: at(0, 9), midi: 76, dur: 3, vel: 0.64 },
            { step: at(0, 12), midi: 74, dur: 4, vel: 0.68 },
            { step: at(1, 0), midi: 75, dur: 6, vel: 0.74 },
            { step: at(1, 6), midi: 79, dur: 3, vel: 0.7 },
            { step: at(1, 9), midi: 77, dur: 3, vel: 0.64 },
            { step: at(1, 12), midi: 75, dur: 4, vel: 0.66 },
            { step: at(2, 0), midi: 74, dur: 5, vel: 0.72 },
            { step: at(2, 6), midi: 70, dur: 3, vel: 0.66 },
            { step: at(2, 9), midi: 69, dur: 3, vel: 0.62 },
            { step: at(2, 12), midi: 67, dur: 4, vel: 0.64 },
            { step: at(3, 0), midi: 69, dur: 6, vel: 0.72 },
            { step: at(3, 8), midi: 73, dur: 6, vel: 0.78 },
          ],
        },
        // Deep subtle contrabass pedal anchoring the cathedral floor
        {
          voice: 'contrabass',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 38, dur: 14, vel: 0.64 },
            { step: at(1, 0), midi: 39, dur: 14, vel: 0.66 },
            { step: at(2, 0), midi: 31, dur: 14, vel: 0.64 },
            { step: at(3, 0), midi: 33, dur: 14, vel: 0.68 },
          ],
        },
      ],
      // Single lonely Cathedral Bell Toll on Bar 1 Beat 1, soft woodblock heartbeat in Bar 4
      drums:
        'B...............' +
        '................' +
        '................' +
        '........w...w.f.',
      drumsMinIntensity: 0,
      drumsGain: 0.65,
    },

    // =========================================================================
    // II. THE USURPED TYRANT (Bars 5-12 | 8 bars | ~20.9s)
    // Driving Nylon Guitar 16ths + Contrabass + Haunted Musette Accordion Leitmotif + Frame/Woodblock
    // =========================================================================
    themeA1: {
      id: 'themeA1',
      label: 'II. THE USURPED TYRANT',
      bars: 8,
      timpaniRoots: [38, 34, 31, 33, 38, 39, 34, 33],
      chords: [
        { step: at(0, 0), notes: [50, 57, 62], dur: 16, vel: 0.34, voice: 'choir' },
        { step: at(1, 0), notes: [46, 53, 58], dur: 16, vel: 0.34, voice: 'choir' },
        { step: at(2, 0), notes: [43, 50, 55], dur: 16, vel: 0.36, voice: 'choir' },
        { step: at(3, 0), notes: [45, 52, 61], dur: 16, vel: 0.38, voice: 'choir' },
        { step: at(4, 0), notes: [50, 57, 62], dur: 16, vel: 0.38, voice: 'choir' },
        { step: at(5, 0), notes: [51, 58, 63], dur: 16, vel: 0.42, voice: 'choir' },
        { step: at(6, 0), notes: [46, 55, 58], dur: 16, vel: 0.38, voice: 'choir' },
        { step: at(7, 0), notes: [45, 52, 58, 61], dur: 16, vel: 0.44, voice: 'pipeOrgan' },
      ],
      layers: [
        {
          voice: 'nylonGuitar',
          pan: -0.28,
          notes: buildFingerpickOstinato(THEME_A_POOLS, GUITAR_GROOVE, GUITAR_VELS, 2),
        },
        {
          voice: 'contrabass',
          pan: 0,
          notes: THEME_A_BASS,
        },
        // Haunted Musette Accordion singing the iconic Beholder Leitmotif!
        {
          voice: 'accordion',
          pan: 0.18,
          notes: THEME_A_MELODY,
        },
        // Delicate celesta harmonic sparkles punctuating phrase ends
        {
          voice: 'celesta',
          pan: 0.36,
          notes: [
            { step: at(1, 12), midi: 77, dur: 4, vel: 0.5 },
            { step: at(3, 12), midi: 81, dur: 4, vel: 0.56 },
            { step: at(5, 8), midi: 82, dur: 4, vel: 0.54 },
            { step: at(7, 8), midi: 76, dur: 4, vel: 0.52 },
            { step: at(7, 12), midi: 73, dur: 4, vel: 0.58 },
          ],
        },
      ],
      drums:
        'F...w..fF..w.f.w' +
        'F...w..fF..w.fw.' +
        'F...w..fF..w.f.w' +
        'F...w..fF.fwW.f.' +
        'F...w..fF..w.f.w' +
        'F...w..fF..w.fw.' +
        'F...w..fF..w.f.w' +
        'F...w..fT.t.W.ff',
      drumsMinIntensity: 0,
      drumsGain: 0.72,
    },

    // =========================================================================
    // III. STRINGS OF LAMENT (Bars 13-20 | 8 bars | ~20.9s)
    // Cathedral Pipe Organ swells + Soaring Vibrato Violin + Independent Cello Counterpoint + Harpsichord!
    // =========================================================================
    themeA2: {
      id: 'themeA2',
      label: 'III. STRINGS OF LAMENT',
      bars: 8,
      timpaniRoots: [38, 34, 31, 33, 38, 39, 34, 33],
      chords: [
        { step: at(0, 0), notes: [50, 57, 62, 65], dur: 16, vel: 0.58, voice: 'pipeOrgan' },
        { step: at(1, 0), notes: [46, 53, 58, 62], dur: 16, vel: 0.56, voice: 'pipeOrgan' },
        { step: at(2, 0), notes: [43, 50, 55, 58], dur: 16, vel: 0.58, voice: 'pipeOrgan' },
        { step: at(3, 0), notes: [45, 52, 57, 61], dur: 16, vel: 0.62, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [50, 57, 62, 65], dur: 16, vel: 0.62, voice: 'pipeOrgan' },
        { step: at(5, 0), notes: [51, 58, 63, 67], dur: 16, vel: 0.66, voice: 'pipeOrgan' },
        { step: at(6, 0), notes: [46, 55, 58, 62], dur: 16, vel: 0.62, voice: 'pipeOrgan' },
        { step: at(7, 0), notes: [45, 52, 58, 61], dur: 16, vel: 0.68, voice: 'pipeOrgan' },
      ],
      layers: [
        {
          voice: 'nylonGuitar',
          pan: -0.32,
          notes: buildFingerpickOstinato(THEME_A_POOLS, GUITAR_GROOVE, GUITAR_VELS, 2),
        },
        {
          voice: 'harpsichord',
          pan: 0.34,
          notes: buildFingerpickOstinato(THEME_A_POOLS, HARPSI_GROOVE, HARPSI_VELS, 2),
        },
        {
          voice: 'contrabass',
          pan: 0,
          notes: THEME_A_BASS,
        },
        // Soaring expressive Bowed Violin carrying the main theme with lyrical high-octave climax!
        {
          voice: 'violin',
          pan: -0.14,
          notes: [
            ...THEME_A_MELODY.slice(0, 19),
            // Second half (Bars 4-7) lifts higher in dramatic baroque intensity!
            { step: at(4, 0), midi: 81, dur: 6, vel: 0.88 }, // A5
            { step: at(4, 6), midi: 79, dur: 2, vel: 0.78 },
            { step: at(4, 8), midi: 77, dur: 4, vel: 0.84 },
            { step: at(4, 12), midi: 74, dur: 4, vel: 0.78 },
            { step: at(5, 0), midi: 75, dur: 4, vel: 0.88 }, // Eb5
            { step: at(5, 4), midi: 79, dur: 4, vel: 0.9 }, // G5
            { step: at(5, 8), midi: 82, dur: 4, vel: 0.92 }, // Bb5
            { step: at(5, 12), midi: 79, dur: 4, vel: 0.82 },
            { step: at(6, 0), midi: 79, dur: 6, vel: 0.88 }, // G5
            { step: at(6, 6), midi: 77, dur: 2, vel: 0.8 },
            { step: at(6, 8), midi: 74, dur: 4, vel: 0.82 },
            { step: at(6, 12), midi: 70, dur: 4, vel: 0.76 },
            { step: at(7, 0), midi: 73, dur: 6, vel: 0.88 }, // C#5
            { step: at(7, 6), midi: 76, dur: 2, vel: 0.84 },
            { step: at(7, 8), midi: 81, dur: 8, vel: 0.9 }, // A5 leading into Section B!
          ],
        },
        // Independent mournful Cello countermelody!
        {
          voice: 'cello',
          pan: 0.24,
          notes: THEME_A2_CELLO,
        },
      ],
      drums:
        'T..hS..fT.twS..h' +
        'T..hS..fT..wS.fh' +
        'T..hS..fT.twS..h' +
        'T..hS..fT.t.S.tS' +
        'T..hS..fT.twS..h' +
        'T..hS..fT..wS.fh' +
        'T..hS..fT.twS..h' +
        'T..hS..fT.ttS.SS',
      drumsMinIntensity: 0,
      drumsGain: 0.84,
    },

    // =========================================================================
    // IV. COURT OF THE EYELESS (Bars 21-28 | 8 bars | ~20.9s)
    // Dramatic Brutal-Orchestra-meets-Gothic modulation: Bbmaj7 -> Gm -> Eb -> D7(b9) -> Gm -> Dm/F -> E°7 -> A7
    // Accordion & Violin trade haunting chromatic call-and-response phrases!
    // =========================================================================
    sectionB: {
      id: 'sectionB',
      label: 'IV. COURT OF THE EYELESS',
      bars: 8,
      timpaniRoots: [34, 31, 39, 38, 31, 41, 40, 33],
      chords: SECTION_B_CHORDS,
      layers: [
        // Galloping medieval Lute arpeggios
        {
          voice: 'lute',
          pan: -0.3,
          notes: buildFingerpickOstinato(
            SECTION_B_POOLS,
            [0, 1, 2, 3, 4, 3, 2, 1, 0, 2, 3, 4, 3, 2, 1, 2],
            [0.86, 0.56, 0.7, 0.62, 0.8, 0.58, 0.68, 0.54, 0.84, 0.6, 0.72, 0.82, 0.62, 0.58, 0.68, 0.56],
            2,
          ),
        },
        // Deep driving contrabass walking across the dramatic progression
        {
          voice: 'contrabass',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 34, dur: 6, vel: 0.88 },
            { step: at(0, 6), midi: 41, dur: 2, vel: 0.68 },
            { step: at(0, 8), midi: 34, dur: 4, vel: 0.8 },
            { step: at(0, 12), midi: 33, dur: 4, vel: 0.74 },
            { step: at(1, 0), midi: 31, dur: 6, vel: 0.88 },
            { step: at(1, 6), midi: 38, dur: 2, vel: 0.68 },
            { step: at(1, 8), midi: 31, dur: 4, vel: 0.8 },
            { step: at(1, 12), midi: 34, dur: 4, vel: 0.74 },
            { step: at(2, 0), midi: 39, dur: 6, vel: 0.9 },
            { step: at(2, 6), midi: 46, dur: 2, vel: 0.72 },
            { step: at(2, 8), midi: 39, dur: 4, vel: 0.82 },
            { step: at(2, 12), midi: 39, dur: 4, vel: 0.76 },
            { step: at(3, 0), midi: 38, dur: 4, vel: 0.9 },
            { step: at(3, 4), midi: 42, dur: 4, vel: 0.78 }, // F#2!
            { step: at(3, 8), midi: 45, dur: 4, vel: 0.82 },
            { step: at(3, 12), midi: 38, dur: 4, vel: 0.84 },
            { step: at(4, 0), midi: 31, dur: 6, vel: 0.9 },
            { step: at(4, 6), midi: 38, dur: 2, vel: 0.7 },
            { step: at(4, 8), midi: 31, dur: 4, vel: 0.82 },
            { step: at(4, 12), midi: 34, dur: 4, vel: 0.78 },
            { step: at(5, 0), midi: 41, dur: 6, vel: 0.88 },
            { step: at(5, 6), midi: 45, dur: 2, vel: 0.7 },
            { step: at(5, 8), midi: 41, dur: 4, vel: 0.8 },
            { step: at(5, 12), midi: 38, dur: 4, vel: 0.78 },
            { step: at(6, 0), midi: 40, dur: 4, vel: 0.9 },
            { step: at(6, 4), midi: 43, dur: 4, vel: 0.82 },
            { step: at(6, 8), midi: 46, dur: 4, vel: 0.86 }, // Tritone Bb2!
            { step: at(6, 12), midi: 40, dur: 4, vel: 0.82 },
            { step: at(7, 0), midi: 33, dur: 4, vel: 0.92 },
            { step: at(7, 4), midi: 37, dur: 4, vel: 0.82 },
            { step: at(7, 8), midi: 40, dur: 4, vel: 0.86 },
            { step: at(7, 12), midi: 45, dur: 4, vel: 0.88 },
          ],
        },
        // Haunted Accordion (Bars 0-1, 4-5) trading quirky gothic melodies!
        {
          voice: 'accordion',
          pan: 0.24,
          notes: [
            // Bar 0 (Bbmaj7): F5 -> D5 -> A4 -> Bb4 -> C5
            { step: at(0, 0), midi: 77, dur: 4, vel: 0.86 },
            { step: at(0, 4), midi: 74, dur: 4, vel: 0.82 },
            { step: at(0, 8), midi: 69, dur: 3, vel: 0.78 },
            { step: at(0, 11), midi: 70, dur: 2, vel: 0.76 },
            { step: at(0, 13), midi: 72, dur: 3, vel: 0.8 },
            // Bar 1 (Gm): D5 -> Bb4 -> G4 -> A4 -> Bb4
            { step: at(1, 0), midi: 74, dur: 6, vel: 0.86 },
            { step: at(1, 6), midi: 70, dur: 2, vel: 0.74 },
            { step: at(1, 8), midi: 67, dur: 4, vel: 0.78 },
            { step: at(1, 12), midi: 70, dur: 4, vel: 0.8 },
            // Bar 4-5 (Gm -> Dm/F): chromatic cabaret answer
            { step: at(4, 0), midi: 79, dur: 4, vel: 0.88 },
            { step: at(4, 4), midi: 78, dur: 2, vel: 0.8 }, // F#5 eerie chromatic neighbor!
            { step: at(4, 6), midi: 79, dur: 2, vel: 0.84 },
            { step: at(4, 8), midi: 74, dur: 4, vel: 0.82 },
            { step: at(4, 12), midi: 70, dur: 4, vel: 0.78 },
            { step: at(5, 0), midi: 77, dur: 6, vel: 0.86 },
            { step: at(5, 6), midi: 76, dur: 2, vel: 0.78 },
            { step: at(5, 8), midi: 74, dur: 4, vel: 0.82 },
            { step: at(5, 12), midi: 69, dur: 4, vel: 0.78 },
          ],
        },
        // Expressive Violin answering (Bars 2-3 exotic Eb -> D7b9, and Bars 6-7 tragic E°7 -> A7 ascent!)
        {
          voice: 'violin',
          pan: -0.2,
          notes: [
            // Bar 2 (Eb): G5 -> Bb5 -> G5 -> Eb5
            { step: at(2, 0), midi: 79, dur: 4, vel: 0.88 },
            { step: at(2, 4), midi: 82, dur: 4, vel: 0.92 },
            { step: at(2, 8), midi: 79, dur: 4, vel: 0.86 },
            { step: at(2, 12), midi: 75, dur: 4, vel: 0.84 },
            // Bar 3 (D7b9): F#5 -> Eb5 -> D5 -> C5 -> A4 (iconic exotic dark-fantasy scale!)
            { step: at(3, 0), midi: 78, dur: 6, vel: 0.92 },
            { step: at(3, 6), midi: 75, dur: 2, vel: 0.84 },
            { step: at(3, 8), midi: 74, dur: 3, vel: 0.86 },
            { step: at(3, 11), midi: 72, dur: 2, vel: 0.8 },
            { step: at(3, 13), midi: 69, dur: 3, vel: 0.82 },
            // Bar 6 (E°7): Bb5 -> G5 -> E5 -> C#5 dramatic diminished descent
            { step: at(6, 0), midi: 82, dur: 4, vel: 0.92 },
            { step: at(6, 4), midi: 79, dur: 4, vel: 0.88 },
            { step: at(6, 8), midi: 76, dur: 4, vel: 0.88 },
            { step: at(6, 12), midi: 73, dur: 4, vel: 0.9 },
            // Bar 7 (A7): A5 held high and shimmering before the sudden hush!
            { step: at(7, 0), midi: 76, dur: 4, vel: 0.88 },
            { step: at(7, 4), midi: 79, dur: 4, vel: 0.9 },
            { step: at(7, 8), midi: 81, dur: 8, vel: 0.94 },
          ],
        },
        // Subtle strange blooming synth on Bar 3 (D7b9) and Bar 6 (E°7)
        {
          voice: 'bloomSynth',
          pan: 0.35,
          notes: [
            { step: at(3, 0), midi: 66, dur: 14, vel: 0.45 },
            { step: at(6, 0), midi: 67, dur: 14, vel: 0.5 },
          ],
        },
      ],
      drums:
        'T..wS..fT.twS.fh' +
        'T..wS..fT..wS.fh' +
        'T..wS..fT.twS.fh' +
        'T..wS..fT.t.S.W.' +
        'T..wS..fT.twS.fh' +
        'T..wS..fT..wS.fh' +
        'T..wS.f.T.t.S.t.' +
        'T.t.S.t.T.ttS.C.',
      drumsMinIntensity: 0,
      drumsGain: 0.88,
    },

    // =========================================================================
    // V. EYE OF THE ABYSS — HUSHED BREAKDOWN (Bars 29-32 | 4 bars | ~10.4s)
    // Sudden stillness: Spectral Choir, Strange Blooming Synth, Cathedral Bell Toll & Celesta Tears
    // =========================================================================
    bridge: {
      id: 'bridge',
      label: 'V. EYE OF THE ABYSS',
      bars: 4,
      timpaniRoots: [39, 37, 38, 33],
      chords: [
        { step: at(0, 0), notes: [51, 58, 62, 67], dur: 16, vel: 0.54, voice: 'choir' }, // Ebmaj7
        { step: at(1, 0), notes: [49, 55, 58, 64], dur: 16, vel: 0.56, voice: 'choir' }, // C#°7
        { step: at(2, 0), notes: [45, 50, 57, 65], dur: 16, vel: 0.58, voice: 'choir' }, // Dm/A
        { step: at(3, 0), notes: [45, 52, 57, 62], dur: 8, vel: 0.58, voice: 'pipeOrgan' }, // A7sus4
        { step: at(3, 8), notes: [45, 52, 57, 61], dur: 8, vel: 0.68, voice: 'pipeOrgan' }, // A7 resolve!
        // Strange atmospheric blooms drifting across stereo field
        { step: at(0, 2), notes: [63, 67, 74], dur: 14, vel: 0.48, voice: 'bloomSynth', pan: -0.35 },
        { step: at(2, 2), notes: [62, 65, 69], dur: 14, vel: 0.5, voice: 'bloomSynth', pan: 0.35 },
      ],
      layers: [
        // Sparse melancholic nylon guitar harmonics
        {
          voice: 'nylonGuitar',
          pan: -0.22,
          notes: [
            { step: at(0, 0), midi: 51, dur: 6, vel: 0.72 },
            { step: at(0, 6), midi: 58, dur: 4, vel: 0.6 },
            { step: at(0, 10), midi: 62, dur: 6, vel: 0.64 },
            { step: at(1, 0), midi: 49, dur: 6, vel: 0.72 },
            { step: at(1, 6), midi: 55, dur: 4, vel: 0.62 },
            { step: at(1, 10), midi: 64, dur: 6, vel: 0.66 },
            { step: at(2, 0), midi: 45, dur: 6, vel: 0.74 },
            { step: at(2, 6), midi: 57, dur: 4, vel: 0.64 },
            { step: at(2, 10), midi: 65, dur: 6, vel: 0.68 },
            { step: at(3, 0), midi: 45, dur: 4, vel: 0.76 },
            { step: at(3, 4), midi: 52, dur: 4, vel: 0.68 },
            { step: at(3, 8), midi: 57, dur: 4, vel: 0.74 },
            { step: at(3, 12), midi: 61, dur: 4, vel: 0.8 },
          ],
        },
        // Crystalline descending Celesta tears echoing in the void!
        {
          voice: 'celesta',
          pan: 0.34,
          notes: [
            { step: at(0, 2), midi: 82, dur: 4, vel: 0.68 },
            { step: at(0, 6), midi: 79, dur: 4, vel: 0.64 },
            { step: at(0, 10), midi: 75, dur: 6, vel: 0.62 },
            { step: at(1, 2), midi: 79, dur: 4, vel: 0.68 },
            { step: at(1, 6), midi: 76, dur: 4, vel: 0.64 },
            { step: at(1, 10), midi: 73, dur: 6, vel: 0.66 },
            { step: at(2, 2), midi: 77, dur: 4, vel: 0.7 },
            { step: at(2, 6), midi: 74, dur: 4, vel: 0.66 },
            { step: at(2, 10), midi: 69, dur: 6, vel: 0.64 },
            { step: at(3, 2), midi: 76, dur: 4, vel: 0.72 },
            { step: at(3, 8), midi: 73, dur: 4, vel: 0.76 },
            { step: at(3, 12), midi: 76, dur: 4, vel: 0.8 },
          ],
        },
        // Deep sustained cello drone building right into the final climax
        {
          voice: 'cello',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 39, dur: 16, vel: 0.62 },
            { step: at(1, 0), midi: 37, dur: 16, vel: 0.66 },
            { step: at(2, 0), midi: 38, dur: 16, vel: 0.72 },
            { step: at(3, 0), midi: 45, dur: 16, vel: 0.82 },
          ],
        },
      ],
      // Lone Bell Toll on Bar 29, ominous Timpani roll + Cymbal Swell launching the Climax!
      drums:
        'B...............' +
        '................' +
        '................' +
        '....t...T.t.C.TT',
      drumsMinIntensity: 0,
      drumsGain: 0.78,
    },

    // =========================================================================
    // VI. SOVEREIGN'S RESOLVE & SEAMLESS TURNAROUND (Bars 33-36 | 4 bars | ~10.4s)
    // Grand cathedral climax peaking on Bb5 -> A5, then gracefully stripping back on Bar 36
    // to solo Nylon Guitar + Celesta resolving seamlessly into Bar 1's D!
    // =========================================================================
    climax: {
      id: 'climax',
      label: "VI. SOVEREIGN'S RESOLVE",
      bars: 4,
      timpaniRoots: [38, 34, 39, 33],
      chords: [
        { step: at(0, 0), notes: [50, 57, 62, 65], dur: 16, vel: 0.74, voice: 'pipeOrgan' },
        { step: at(0, 0), notes: [50, 57, 62, 65], dur: 16, vel: 0.48, voice: 'choir' },
        { step: at(1, 0), notes: [46, 53, 58, 62], dur: 8, vel: 0.72, voice: 'pipeOrgan' }, // Bb
        { step: at(1, 8), notes: [43, 50, 55, 58], dur: 8, vel: 0.72, voice: 'pipeOrgan' }, // Gm
        { step: at(2, 0), notes: [51, 58, 63, 67], dur: 8, vel: 0.76, voice: 'pipeOrgan' }, // Eb
        { step: at(2, 8), notes: [49, 55, 58, 64], dur: 8, vel: 0.76, voice: 'pipeOrgan' }, // C#°7
        { step: at(2, 0), notes: [51, 58, 63, 67], dur: 16, vel: 0.52, voice: 'choir' },
        // Bar 36 (A7): swells on beats 1-2, then breathes open so solo turnaround flows cleanly into Intro!
        { step: at(3, 0), notes: [45, 52, 57, 61], dur: 10, vel: 0.64, voice: 'pipeOrgan' },
      ],
      layers: [
        // Full Nylon Guitar ostinato (Bars 0-2), softening into solo descending turnaround in Bar 3!
        {
          voice: 'nylonGuitar',
          pan: -0.28,
          notes: [
            ...buildFingerpickOstinato(
              [
                [50, 57, 62, 65, 69],
                [46, 53, 58, 62, 67],
                [51, 58, 63, 67, 70],
              ],
              GUITAR_GROOVE,
              GUITAR_VELS,
              2,
            ),
            // Bar 3 (A7): graceful descending acoustic turnaround right back to D3!
            { step: at(3, 0), midi: 45, dur: 4, vel: 0.82 },
            { step: at(3, 3), midi: 52, dur: 3, vel: 0.68 },
            { step: at(3, 6), midi: 57, dur: 3, vel: 0.72 },
            { step: at(3, 8), midi: 61, dur: 3, vel: 0.74 },
            { step: at(3, 10), midi: 64, dur: 2, vel: 0.68 },
            { step: at(3, 12), midi: 61, dur: 2, vel: 0.64 },
            { step: at(3, 14), midi: 57, dur: 2, vel: 0.58 },
          ],
        },
        // Harpsichord sparkle during peak bars 0-2
        {
          voice: 'harpsichord',
          pan: 0.34,
          notes: buildFingerpickOstinato(
            [
              [50, 57, 62, 65, 69],
              [46, 53, 58, 62, 67],
              [51, 58, 63, 67, 70],
            ],
            HARPSI_GROOVE,
            HARPSI_VELS,
            2,
          ),
        },
        // Contrabass foundation
        {
          voice: 'contrabass',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 38, dur: 6, vel: 0.92 },
            { step: at(0, 6), midi: 45, dur: 2, vel: 0.72 },
            { step: at(0, 8), midi: 38, dur: 8, vel: 0.86 },
            { step: at(1, 0), midi: 34, dur: 8, vel: 0.9 },
            { step: at(1, 8), midi: 31, dur: 8, vel: 0.9 },
            { step: at(2, 0), midi: 39, dur: 8, vel: 0.92 },
            { step: at(2, 8), midi: 37, dur: 8, vel: 0.9 },
            { step: at(3, 0), midi: 33, dur: 12, vel: 0.84 },
          ],
        },
        // Soaring Violin climax melody peaking at Bb5 -> A5 -> G5 -> F5 -> E5!
        {
          voice: 'violin',
          pan: -0.14,
          notes: [
            { step: at(0, 0), midi: 81, dur: 6, vel: 0.94 }, // A5
            { step: at(0, 6), midi: 77, dur: 2, vel: 0.86 },
            { step: at(0, 8), midi: 74, dur: 4, vel: 0.88 },
            { step: at(0, 12), midi: 77, dur: 4, vel: 0.88 },
            { step: at(1, 0), midi: 82, dur: 6, vel: 0.96 }, // Bb5 emotional peak!
            { step: at(1, 6), midi: 81, dur: 2, vel: 0.88 },
            { step: at(1, 8), midi: 79, dur: 8, vel: 0.92 }, // G5
            { step: at(2, 0), midi: 82, dur: 4, vel: 0.94 }, // Bb5
            { step: at(2, 4), midi: 79, dur: 4, vel: 0.9 }, // G5
            { step: at(2, 8), midi: 77, dur: 4, vel: 0.88 }, // F5
            { step: at(2, 12), midi: 76, dur: 4, vel: 0.88 }, // E5
            { step: at(3, 0), midi: 73, dur: 8, vel: 0.86 }, // C#5 fades cleanly on beat 3!
          ],
        },
        // Regal Brass Horn + Cello doubling the tragic climax line!
        {
          voice: 'cello',
          pan: 0.22,
          notes: [
            { step: at(0, 0), midi: 62, dur: 8, vel: 0.82 },
            { step: at(0, 8), midi: 65, dur: 8, vel: 0.82 },
            { step: at(1, 0), midi: 62, dur: 8, vel: 0.84 },
            { step: at(1, 8), midi: 58, dur: 8, vel: 0.84 },
            { step: at(2, 0), midi: 63, dur: 8, vel: 0.86 },
            { step: at(2, 8), midi: 61, dur: 8, vel: 0.86 },
            { step: at(3, 0), midi: 57, dur: 10, vel: 0.78 },
          ],
        },
        // Solo Celesta seamless bridge-back motif on Bar 36 beats 2-4 -> lands right on Bar 1 D5!
        {
          voice: 'celesta',
          pan: 0.3,
          notes: [
            { step: at(3, 8), midi: 73, dur: 3, vel: 0.72 }, // C#5
            { step: at(3, 10), midi: 69, dur: 2, vel: 0.66 }, // A4
            { step: at(3, 12), midi: 67, dur: 2, vel: 0.64 }, // G4
            { step: at(3, 14), midi: 64, dur: 2, vel: 0.68 }, // E4 -> resolves cleanly to D5 at Bar 1!
          ],
        },
      ],
      drums:
        'T..hS..fT.twS.fh' +
        'T..hS..fT.twS.fh' +
        'T..hS..fT.t.S.tS' +
        'B...............',
      drumsMinIntensity: 0,
      drumsGain: 0.9,
    },
  },
};
