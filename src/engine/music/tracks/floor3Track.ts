import { ChordEvent, ComposedTrack, NoteEvent } from '../types';

/** Helper: converts (bar 0-indexed, stepInBar 0..13 in asymmetric 7/8 meter) to absolute section step. */
function at(bar: number, step: number): number {
  return bar * 14 + step;
}

/**
 * Generates an eccentric 14-step (7/8 = 4 + 4 + 6) clockwork pattern across per-bar chord pools.
 * Pool = [root, b2Or3rd, third, fifth, highColor].
 */
function build78Pattern(
  barPools: number[][],
  pattern: number[],
  velPattern: number[],
  dur = 2,
): NoteEvent[] {
  const out: NoteEvent[] = [];
  for (let bar = 0; bar < barPools.length; bar++) {
    const pool = barPools[bar];
    for (let s = 0; s < 14; s++) {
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
// TRACK #4: DEPTH III — ALCHEMIST'S CRUCIBLE ("BRASS & BRIMSTONE")
// Key: G Phrygian Dominant (G Ab B C D Eb F — exotic augmented-2nd Ab <-> B!)
//      + C Harmonic Minor in IV. Conduit Overload!
// Meter: Asymmetric 7/8 Clockwork (14 steps/bar = 4 + 4 + 6) | 118 BPM | 52 Bars (~1:33 loop)
// Sonic Identity (Zero Nylon Guitar, Zero Pipe Organ — Mad Victorian Brass Lab!):
//   - Biting metallic Clavinet, bouncing Oompah Tuba, crackling FM Tesla Coil,
//     Watchmaker Clockwork Ticks ('K'/'k'), Pressurized Steam Pistons ('P'),
//     Brass Anvils ('A'), Haunted Accordion, Brass Horn & bubbling acid Water-Drops!
// =========================================================================

// Snappy 7/8 Clavinet gear-tooth riff (grouped 4 + 4 + 6: ONE-two | THREE-four | FIVE-six-seven!)
const CLAV_78_PAT = [0, -1, 2, 1, 3, -1, 2, 4, 0, 2, 3, 4, 2, 1];
const CLAV_78_VEL = [0.9, 0, 0.72, 0.64, 0.84, 0, 0.68, 0.8, 0.88, 0.64, 0.76, 0.86, 0.68, 0.62];

// Sparkling Tesla Coil off-beat arc-conduit sparks (4 + 4 + 6 electric stabs!)
const TESLA_SPARK_PAT = [-1, -1, 4, -1, -1, -1, 3, -1, -1, 4, -1, 3, -1, 2];
const TESLA_SPARK_VEL = [0, 0, 0.72, 0, 0, 0, 0.66, 0, 0, 0.78, 0, 0.7, 0, 0.62];

// Harpsichord frantic laboratory counter-pattern (Combat / Retorts)
const LAB_HARPSI_PAT = [4, 3, 2, 3, 4, 2, 1, 2, 4, 3, 2, 4, 3, 2];
const LAB_HARPSI_VEL = [0.66, 0.48, 0.6, 0.52, 0.7, 0.54, 0.48, 0.56, 0.68, 0.5, 0.62, 0.74, 0.56, 0.52];

// Intro 6-bar G Phrygian Dominant pools: G -> Ab -> G -> Ab -> Fm/Ab -> G
const INTRO_POOLS: number[][] = [
  [55, 56, 59, 62, 67], // 0: G (Hijaz: G Ab B D G!)
  [56, 60, 63, 67, 68], // 1: Abmaj7 (bII exotic clash!)
  [55, 56, 59, 62, 67], // 2: G
  [56, 60, 63, 67, 68], // 3: Abmaj7
  [53, 56, 60, 63, 68], // 4: Fm7
  [55, 59, 62, 65, 68], // 5: G7(b9) tension snap!
];

// Main 8-bar Alchemist progression: G -> Ab -> Fm -> G -> Cm -> Ab -> F#°7 -> G
const LAB_A_POOLS: number[][] = [
  [55, 56, 59, 62, 67], // 0: G (Phrygian Dominant I)
  [56, 60, 63, 67, 68], // 1: Ab (bII!)
  [53, 56, 60, 63, 65], // 2: Fm (bvii)
  [55, 59, 62, 65, 67], // 3: G7
  [48, 55, 60, 63, 67], // 4: Cm (iv)
  [56, 60, 63, 67, 68], // 5: Ab
  [54, 57, 60, 63, 69], // 6: F#°7 (mad-scientist diminished twist!)
  [55, 59, 62, 65, 68], // 7: G7(b9)
];

// Bouncing Victorian Oompah Tuba in 7/8 (root on 0, fifth on 4, root-fifth-walk on 8-10-12!)
const LAB_A_TUBA: NoteEvent[] = [
  // Bar 0: G
  { step: at(0, 0), midi: 43, dur: 2, vel: 0.92 },
  { step: at(0, 4), midi: 38, dur: 2, vel: 0.78 },
  { step: at(0, 8), midi: 43, dur: 2, vel: 0.86 },
  { step: at(0, 10), midi: 44, dur: 2, vel: 0.76 }, // Ab2 wink!
  { step: at(0, 12), midi: 43, dur: 2, vel: 0.8 },
  // Bar 1: Ab
  { step: at(1, 0), midi: 44, dur: 2, vel: 0.92 },
  { step: at(1, 4), midi: 39, dur: 2, vel: 0.78 },
  { step: at(1, 8), midi: 44, dur: 2, vel: 0.86 },
  { step: at(1, 10), midi: 43, dur: 2, vel: 0.74 },
  { step: at(1, 12), midi: 39, dur: 2, vel: 0.78 },
  // Bar 2: Fm
  { step: at(2, 0), midi: 41, dur: 2, vel: 0.9 },
  { step: at(2, 4), midi: 36, dur: 2, vel: 0.76 },
  { step: at(2, 8), midi: 41, dur: 2, vel: 0.84 },
  { step: at(2, 10), midi: 44, dur: 2, vel: 0.76 },
  { step: at(2, 12), midi: 41, dur: 2, vel: 0.78 },
  // Bar 3: G7
  { step: at(3, 0), midi: 43, dur: 2, vel: 0.92 },
  { step: at(3, 4), midi: 47, dur: 2, vel: 0.8 }, // B2!
  { step: at(3, 8), midi: 38, dur: 2, vel: 0.84 },
  { step: at(3, 10), midi: 41, dur: 2, vel: 0.8 },
  { step: at(3, 12), midi: 43, dur: 2, vel: 0.84 },
  // Bar 4: Cm
  { step: at(4, 0), midi: 36, dur: 2, vel: 0.94 },
  { step: at(4, 4), midi: 43, dur: 2, vel: 0.8 },
  { step: at(4, 8), midi: 36, dur: 2, vel: 0.88 },
  { step: at(4, 10), midi: 39, dur: 2, vel: 0.8 },
  { step: at(4, 12), midi: 43, dur: 2, vel: 0.82 },
  // Bar 5: Ab
  { step: at(5, 0), midi: 44, dur: 2, vel: 0.92 },
  { step: at(5, 4), midi: 39, dur: 2, vel: 0.78 },
  { step: at(5, 8), midi: 44, dur: 2, vel: 0.86 },
  { step: at(5, 10), midi: 48, dur: 2, vel: 0.8 },
  { step: at(5, 12), midi: 44, dur: 2, vel: 0.8 },
  // Bar 6: F#°7
  { step: at(6, 0), midi: 42, dur: 2, vel: 0.92 },
  { step: at(6, 4), midi: 45, dur: 2, vel: 0.82 },
  { step: at(6, 8), midi: 48, dur: 2, vel: 0.88 }, // Tritone C3!
  { step: at(6, 10), midi: 45, dur: 2, vel: 0.8 },
  { step: at(6, 12), midi: 42, dur: 2, vel: 0.82 },
  // Bar 7: G7(b9) snap
  { step: at(7, 0), midi: 43, dur: 2, vel: 0.94 },
  { step: at(7, 4), midi: 38, dur: 2, vel: 0.82 },
  { step: at(7, 8), midi: 43, dur: 2, vel: 0.88 },
  { step: at(7, 10), midi: 44, dur: 2, vel: 0.82 },
  { step: at(7, 12), midi: 47, dur: 2, vel: 0.86 },
];

// Quirky Balkan-Occult Alchemist Leitmotif (Accordion & Bass Clarinet trading in Movement II; Brass Horn in Movement III!)
const LAB_A_MELODY: NoteEvent[] = [
  // Bar 0 (G): G4 -> B4 -> C5 -> D5 -> B4 -> Ab4 (instant Phrygian Dominant hook!)
  { step: at(0, 0), midi: 67, dur: 2, vel: 0.86 },
  { step: at(0, 2), midi: 71, dur: 2, vel: 0.88 },
  { step: at(0, 4), midi: 72, dur: 2, vel: 0.86 },
  { step: at(0, 6), midi: 74, dur: 2, vel: 0.9 },
  { step: at(0, 8), midi: 71, dur: 3, vel: 0.84 },
  { step: at(0, 11), midi: 68, dur: 3, vel: 0.86 },
  // Bar 1 (Ab): C5 -> Eb5 -> D5 -> C5 -> Ab4
  { step: at(1, 0), midi: 72, dur: 4, vel: 0.88 },
  { step: at(1, 4), midi: 75, dur: 4, vel: 0.92 },
  { step: at(1, 8), midi: 74, dur: 2, vel: 0.84 },
  { step: at(1, 10), midi: 72, dur: 2, vel: 0.82 },
  { step: at(1, 12), midi: 68, dur: 2, vel: 0.8 },
  // Bar 2 (Fm): F4 -> Ab4 -> C5 -> Bb4 -> Ab4 -> G4
  { step: at(2, 0), midi: 65, dur: 2, vel: 0.82 },
  { step: at(2, 2), midi: 68, dur: 2, vel: 0.84 },
  { step: at(2, 4), midi: 72, dur: 4, vel: 0.88 },
  { step: at(2, 8), midi: 70, dur: 2, vel: 0.82 },
  { step: at(2, 10), midi: 68, dur: 2, vel: 0.8 },
  { step: at(2, 12), midi: 67, dur: 2, vel: 0.82 },
  // Bar 3 (G7): B4(hold) -> Ab4 -> G4 -> D5!
  { step: at(3, 0), midi: 71, dur: 4, vel: 0.9 },
  { step: at(3, 4), midi: 68, dur: 2, vel: 0.84 },
  { step: at(3, 6), midi: 67, dur: 2, vel: 0.82 },
  { step: at(3, 8), midi: 74, dur: 6, vel: 0.92 },
  // Bar 4 (Cm): Eb5 -> D5 -> C5 -> G4 -> C5 -> Eb5
  { step: at(4, 0), midi: 75, dur: 2, vel: 0.9 },
  { step: at(4, 2), midi: 74, dur: 2, vel: 0.84 },
  { step: at(4, 4), midi: 72, dur: 4, vel: 0.88 },
  { step: at(4, 8), midi: 67, dur: 2, vel: 0.8 },
  { step: at(4, 10), midi: 72, dur: 2, vel: 0.86 },
  { step: at(4, 12), midi: 75, dur: 2, vel: 0.9 },
  // Bar 5 (Ab): F5 -> Eb5 -> C5 -> Ab4 -> Eb5
  { step: at(5, 0), midi: 77, dur: 4, vel: 0.92 },
  { step: at(5, 4), midi: 75, dur: 2, vel: 0.86 },
  { step: at(5, 6), midi: 72, dur: 2, vel: 0.84 },
  { step: at(5, 8), midi: 68, dur: 3, vel: 0.84 },
  { step: at(5, 11), midi: 75, dur: 3, vel: 0.88 },
  // Bar 6 (F#°7): Eb5 -> C5 -> A4 -> F#4 -> C5 (eccentric diminished arpeggio!)
  { step: at(6, 0), midi: 75, dur: 2, vel: 0.9 },
  { step: at(6, 2), midi: 72, dur: 2, vel: 0.86 },
  { step: at(6, 4), midi: 69, dur: 2, vel: 0.86 },
  { step: at(6, 6), midi: 66, dur: 2, vel: 0.88 },
  { step: at(6, 8), midi: 72, dur: 3, vel: 0.9 },
  { step: at(6, 11), midi: 69, dur: 3, vel: 0.86 },
  // Bar 7 (G7b9): B4 -> D5 -> F5 -> Ab5 -> G5!
  { step: at(7, 0), midi: 71, dur: 2, vel: 0.88 },
  { step: at(7, 2), midi: 74, dur: 2, vel: 0.88 },
  { step: at(7, 4), midi: 77, dur: 4, vel: 0.92 },
  { step: at(7, 8), midi: 80, dur: 3, vel: 0.94 }, // Ab5 Hijaz peak!
  { step: at(7, 11), midi: 79, dur: 3, vel: 0.9 }, // G5 snap!
];

// Section IV ("Conduit Overload") 10-bar C Harmonic Minor / Diminished Workshop Bridge!
const OVERLOAD_POOLS: number[][] = [
  [48, 55, 60, 63, 67], // 0: Cm
  [47, 55, 59, 62, 65], // 1: G7/B
  [46, 55, 60, 63, 67], // 2: Cm/Bb
  [45, 54, 57, 60, 63], // 3: F#°7/A
  [56, 60, 63, 67, 72], // 4: Abmaj7
  [55, 59, 62, 65, 71], // 5: G7
  [51, 58, 63, 67, 70], // 6: Eb
  [50, 54, 60, 63, 66], // 7: D7(b9)
  [49, 55, 58, 64, 67], // 8: C#°7
  [50, 54, 57, 60, 66], // 9: D7 -> plunges into The Philosopher's Still!
];

const OVERLOAD_CHORDS: ChordEvent[] = [
  { step: at(0, 0), notes: [48, 55, 60, 63], dur: 14, vel: 0.56, voice: 'accordion' },
  { step: at(1, 0), notes: [47, 55, 59, 65], dur: 14, vel: 0.56, voice: 'accordion' },
  { step: at(2, 0), notes: [46, 55, 60, 63], dur: 14, vel: 0.58, voice: 'accordion' },
  { step: at(3, 0), notes: [45, 54, 57, 63], dur: 14, vel: 0.62, voice: 'accordion' },
  { step: at(4, 0), notes: [56, 60, 63, 67], dur: 14, vel: 0.58, voice: 'choir' },
  { step: at(5, 0), notes: [55, 59, 62, 65], dur: 14, vel: 0.62, voice: 'choir' },
  { step: at(6, 0), notes: [51, 58, 63, 67], dur: 14, vel: 0.6, voice: 'choir' },
  { step: at(7, 0), notes: [50, 54, 60, 63], dur: 14, vel: 0.64, voice: 'bloomSynth', pan: -0.32 },
  { step: at(8, 0), notes: [49, 55, 58, 64], dur: 14, vel: 0.66, voice: 'choir' },
  { step: at(9, 0), notes: [50, 54, 57, 60], dur: 14, vel: 0.68, voice: 'bloomSynth', pan: 0.32 },
];

export const FLOOR3_TRACK: ComposedTrack = {
  id: 'floor3',
  title: 'BRASS & BRIMSTONE',
  subtitle: "Depth III: Alchemist's Crucible — 7/8 Clockwork Brass & Tesla Lab",
  bpm: 118,
  stepsPerBar: 14, // Eccentric asymmetric 7/8 (4 + 4 + 6) clockwork gears!
  swing: 0,
  arrangement: ['intro', 'transmuter', 'retorts', 'overload', 'still', 'magnum'],
  loopStartIndex: 0,
  sections: {
    // =========================================================================
    // I. WINDING THE GEARWORK (Bars 1-6 | 6 bars | ~10.7s)
    // Watchmaker ticks ('K'/'k'), Steam Pistons ('P'), Brass Anvils ('A'),
    // Biting Clavinet 7/8 riff & bouncing Oompah Tuba winding up the crucible!
    // =========================================================================
    intro: {
      id: 'intro',
      label: 'I. WINDING THE GEARWORK',
      bars: 6,
      timpaniRoots: [43, 44, 43, 44, 41, 43],
      layers: [
        // Snappy Clavinet enters right on Bar 1 with the eccentric 7/8 Hijaz gear riff!
        {
          voice: 'clavinet',
          pan: -0.26,
          notes: build78Pattern(INTRO_POOLS, CLAV_78_PAT, CLAV_78_VEL, 2),
        },
        // Bouncing Victorian Tuba enters on Bar 3 to lock in the brass machine!
        {
          voice: 'tuba',
          pan: 0.04,
          notes: [
            { step: at(2, 0), midi: 43, dur: 2, vel: 0.88 },
            { step: at(2, 4), midi: 38, dur: 2, vel: 0.76 },
            { step: at(2, 8), midi: 43, dur: 2, vel: 0.84 },
            { step: at(2, 12), midi: 44, dur: 2, vel: 0.78 },
            { step: at(3, 0), midi: 44, dur: 2, vel: 0.88 },
            { step: at(3, 4), midi: 39, dur: 2, vel: 0.76 },
            { step: at(3, 8), midi: 44, dur: 2, vel: 0.84 },
            { step: at(3, 12), midi: 39, dur: 2, vel: 0.78 },
            { step: at(4, 0), midi: 41, dur: 2, vel: 0.9 },
            { step: at(4, 4), midi: 36, dur: 2, vel: 0.78 },
            { step: at(4, 8), midi: 41, dur: 2, vel: 0.86 },
            { step: at(4, 12), midi: 44, dur: 2, vel: 0.82 },
            { step: at(5, 0), midi: 43, dur: 2, vel: 0.92 },
            { step: at(5, 4), midi: 47, dur: 2, vel: 0.82 },
            { step: at(5, 8), midi: 38, dur: 2, vel: 0.86 },
            { step: at(5, 10), midi: 41, dur: 2, vel: 0.84 },
            { step: at(5, 12), midi: 43, dur: 2, vel: 0.88 },
          ],
        },
        // Occasional Tesla Coil sparks flickering in the background (Bars 4-5)
        {
          voice: 'teslaCoil',
          pan: 0.34,
          notes: [
            { step: at(3, 8), midi: 75, dur: 2, vel: 0.62 },
            { step: at(4, 8), midi: 72, dur: 2, vel: 0.66 },
            { step: at(5, 4), midi: 74, dur: 2, vel: 0.7 },
            { step: at(5, 8), midi: 77, dur: 2, vel: 0.74 },
            { step: at(5, 11), midi: 80, dur: 3, vel: 0.78 },
          ],
        },
      ],
      drums:
        'K.k.K.k.K.k.k.' +
        'K.k.A.k.K.k.P.' +
        'K.k.A.k.K.k.k.' +
        'K.k.A.k.K.k.P.' +
        'K.k.A.k.K.k.A.' +
        'K.k.A.k.K.A.P.',
      drumsMinIntensity: 0,
      drumsGain: 0.78,
      combatDrums:
        'T...s...T..t..' +
        'T...S...T..tP.' +
        'T...S...T.t.s.' +
        'T...S...T.t.S.' +
        'T...S...T.t.S.' +
        'T.t.S.t.T.tSS.',
      combatDrumsGain: 0.82,
    },

    // =========================================================================
    // II. THE MAD TRANSMUTER (Bars 7-14 | 8 bars | ~14.2s)
    // Haunted Accordion & Woody Bass Clarinet trade the mischievous G Phrygian Dominant hook
    // over bouncing 7/8 Tuba, biting Clavinet & Watchmaker Anvil gears!
    // =========================================================================
    transmuter: {
      id: 'transmuter',
      label: 'II. THE MAD TRANSMUTER',
      bars: 8,
      timpaniRoots: [43, 44, 41, 43, 36, 44, 42, 43],
      layers: [
        {
          voice: 'clavinet',
          pan: -0.3,
          notes: build78Pattern(LAB_A_POOLS, CLAV_78_PAT, CLAV_78_VEL, 2),
        },
        {
          voice: 'tuba',
          pan: 0,
          notes: LAB_A_TUBA,
        },
        // Haunted Musette Accordion plays Bars 0-1 & 4-7!
        {
          voice: 'accordion',
          pan: 0.22,
          notes: LAB_A_MELODY.filter((n) => n.step < at(2, 0) || n.step >= at(4, 0)),
        },
        // Woody Bass Clarinet answers slyly in Bars 2-3 & doubles low harmony in Bars 6-7!
        {
          voice: 'bassClarinet',
          pan: -0.18,
          notes: [
            ...LAB_A_MELODY.filter((n) => n.step >= at(2, 0) && n.step < at(4, 0)),
            { step: at(6, 0), midi: 63, dur: 4, vel: 0.76 },
            { step: at(6, 4), midi: 60, dur: 4, vel: 0.76 },
            { step: at(6, 8), midi: 57, dur: 6, vel: 0.78 },
            { step: at(7, 0), midi: 59, dur: 4, vel: 0.8 },
            { step: at(7, 4), midi: 62, dur: 4, vel: 0.82 },
            { step: at(7, 8), midi: 68, dur: 6, vel: 0.84 },
          ],
        },
        // Adaptive Combat Layers: Crackling Tesla Sparks + Harpsichord frenzy!
        {
          voice: 'teslaCoil',
          pan: 0.34,
          minIntensity: 0.25,
          notes: build78Pattern(LAB_A_POOLS, TESLA_SPARK_PAT, TESLA_SPARK_VEL, 2),
        },
        {
          voice: 'harpsichord',
          pan: 0.32,
          minIntensity: 0.4,
          notes: build78Pattern(LAB_A_POOLS, LAB_HARPSI_PAT, LAB_HARPSI_VEL, 2),
        },
      ],
      drums:
        'K.k.A.k.K.k.k.' +
        'K.k.A.k.K.k.P.' +
        'K.k.A.k.K.k.k.' +
        'K.k.A.k.K.A.P.' +
        'K.k.A.k.K.k.k.' +
        'K.k.A.k.K.k.P.' +
        'K.k.A.k.K.k.A.' +
        'K.k.A.k.K.A.P.',
      drumsMinIntensity: 0,
      drumsGain: 0.8,
      combatDrums:
        'T.h.S.h.T.t.s.' +
        'T.h.S.h.T.t.S.' +
        'T.h.S.h.T.t.s.' +
        'T.h.S.h.T.tSS.' +
        'T.h.S.h.T.t.s.' +
        'T.h.S.h.T.t.S.' +
        'T.h.S.h.T.t.S.' +
        'T.t.S.t.T.tSS.',
      combatDrumsGain: 0.88,
    },

    // =========================================================================
    // III. VOLATILE RETORTS (Bars 15-22 | 8 bars | ~14.2s)
    // Swaggering Brass Horn takes the melody + Crackling Tesla Coil counter-sparks + Harpsichord!
    // =========================================================================
    retorts: {
      id: 'retorts',
      label: 'III. VOLATILE RETORTS',
      bars: 8,
      timpaniRoots: [43, 44, 41, 43, 36, 44, 42, 43],
      chords: [
        { step: at(0, 0), notes: [55, 59, 62], dur: 14, vel: 0.44, voice: 'accordion' },
        { step: at(1, 0), notes: [56, 60, 63], dur: 14, vel: 0.44, voice: 'accordion' },
        { step: at(2, 0), notes: [53, 56, 60], dur: 14, vel: 0.46, voice: 'accordion' },
        { step: at(3, 0), notes: [55, 59, 65], dur: 14, vel: 0.5, voice: 'accordion' },
        { step: at(4, 0), notes: [48, 55, 60, 63], dur: 14, vel: 0.5, voice: 'accordion' },
        { step: at(5, 0), notes: [56, 60, 63, 67], dur: 14, vel: 0.5, voice: 'accordion' },
        { step: at(6, 0), notes: [54, 57, 60, 63], dur: 14, vel: 0.54, voice: 'accordion' },
        { step: at(7, 0), notes: [55, 59, 62, 68], dur: 14, vel: 0.58, voice: 'accordion' },
      ],
      layers: [
        {
          voice: 'clavinet',
          pan: -0.32,
          notes: build78Pattern(LAB_A_POOLS, CLAV_78_PAT, CLAV_78_VEL, 2),
        },
        {
          voice: 'harpsichord',
          pan: 0.34,
          notes: build78Pattern(LAB_A_POOLS, LAB_HARPSI_PAT, LAB_HARPSI_VEL, 2),
        },
        {
          voice: 'tuba',
          pan: 0,
          notes: LAB_A_TUBA,
        },
        // Bold Brass Horn swaggering through the Alchemist theme!
        {
          voice: 'horn',
          pan: -0.12,
          notes: LAB_A_MELODY,
        },
        // Crackling Tesla Coil firing electric sparks on every off-beat!
        {
          voice: 'teslaCoil',
          pan: 0.28,
          notes: build78Pattern(LAB_A_POOLS, TESLA_SPARK_PAT, TESLA_SPARK_VEL, 2),
        },
        // Combat Violin screeching high octave harmonies!
        {
          voice: 'violin',
          pan: 0.18,
          minIntensity: 0.35,
          notes: LAB_A_MELODY.filter((_, idx) => idx % 2 === 0).map((n) => ({
            ...n,
            midi: n.midi + 12,
            vel: (n.vel ?? 0.8) * 0.88,
          })),
        },
      ],
      drums:
        'F.k.A.k.K.k.P.' +
        'F.k.A.k.K.A.k.' +
        'F.k.A.k.K.k.P.' +
        'F.k.A.k.K.A.P.' +
        'F.k.A.k.K.k.P.' +
        'F.k.A.k.K.A.k.' +
        'F.k.A.k.K.k.A.' +
        'F.k.A.k.K.A.P.',
      drumsMinIntensity: 0,
      drumsGain: 0.84,
      combatDrums:
        'T.h.S.h.T.t.S.' +
        'T.h.S.h.T.t.s.' +
        'T.h.S.h.T.t.S.' +
        'T.t.S.h.T.tSS.' +
        'T.h.S.h.T.t.S.' +
        'T.h.S.h.T.t.s.' +
        'T.h.S.h.T.t.S.' +
        'T.t.S.t.T.tSS.',
      combatDrumsGain: 0.92,
    },

    // =========================================================================
    // IV. CONDUIT OVERLOAD (Bars 23-32 | 10 bars | ~17.8s)
    // Manic C Harmonic Minor / Diminished Workshop Bridge!
    // Tesla Coil & Violin duel jagged electric arcs over descending Tuba bass & Bone-Marimba gears!
    // =========================================================================
    overload: {
      id: 'overload',
      label: 'IV. CONDUIT OVERLOAD',
      bars: 10,
      timpaniRoots: [36, 47, 46, 45, 44, 43, 39, 38, 37, 38],
      chords: OVERLOAD_CHORDS,
      layers: [
        {
          voice: 'clavinet',
          pan: -0.32,
          notes: build78Pattern(OVERLOAD_POOLS, CLAV_78_PAT, CLAV_78_VEL, 2),
        },
        {
          voice: 'boneMarimba',
          pan: 0.34,
          notes: build78Pattern(
            OVERLOAD_POOLS,
            [-1, 2, -1, 4, -1, 3, -1, 2, -1, 4, -1, 3, -1, 1],
            [0, 0.66, 0, 0.74, 0, 0.68, 0, 0.64, 0, 0.78, 0, 0.72, 0, 0.62],
            2,
          ),
        },
        // Chromatically descending mad-science Tuba bassline (C -> B -> Bb -> A -> Ab -> G -> Eb -> D -> C# -> D!)
        {
          voice: 'tuba',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 48, dur: 3, vel: 0.92 },
            { step: at(0, 4), midi: 43, dur: 2, vel: 0.8 },
            { step: at(0, 8), midi: 48, dur: 3, vel: 0.88 },
            { step: at(0, 12), midi: 47, dur: 2, vel: 0.82 },
            { step: at(1, 0), midi: 47, dur: 3, vel: 0.92 },
            { step: at(1, 4), midi: 43, dur: 2, vel: 0.8 },
            { step: at(1, 8), midi: 47, dur: 3, vel: 0.88 },
            { step: at(1, 12), midi: 46, dur: 2, vel: 0.82 },
            { step: at(2, 0), midi: 46, dur: 3, vel: 0.92 },
            { step: at(2, 4), midi: 43, dur: 2, vel: 0.8 },
            { step: at(2, 8), midi: 46, dur: 3, vel: 0.88 },
            { step: at(2, 12), midi: 45, dur: 2, vel: 0.82 },
            { step: at(3, 0), midi: 45, dur: 3, vel: 0.94 },
            { step: at(3, 4), midi: 42, dur: 2, vel: 0.84 },
            { step: at(3, 8), midi: 45, dur: 3, vel: 0.88 },
            { step: at(3, 12), midi: 44, dur: 2, vel: 0.84 },
            { step: at(4, 0), midi: 44, dur: 3, vel: 0.94 },
            { step: at(4, 4), midi: 39, dur: 2, vel: 0.82 },
            { step: at(4, 8), midi: 44, dur: 3, vel: 0.88 },
            { step: at(4, 12), midi: 43, dur: 2, vel: 0.84 },
            { step: at(5, 0), midi: 43, dur: 3, vel: 0.94 },
            { step: at(5, 4), midi: 38, dur: 2, vel: 0.84 },
            { step: at(5, 8), midi: 43, dur: 3, vel: 0.9 },
            { step: at(5, 12), midi: 41, dur: 2, vel: 0.84 },
            { step: at(6, 0), midi: 39, dur: 3, vel: 0.92 },
            { step: at(6, 4), midi: 46, dur: 2, vel: 0.82 },
            { step: at(6, 8), midi: 39, dur: 3, vel: 0.88 },
            { step: at(6, 12), midi: 38, dur: 2, vel: 0.82 },
            { step: at(7, 0), midi: 38, dur: 3, vel: 0.94 },
            { step: at(7, 4), midi: 42, dur: 2, vel: 0.84 },
            { step: at(7, 8), midi: 45, dur: 3, vel: 0.88 },
            { step: at(7, 12), midi: 38, dur: 2, vel: 0.84 },
            { step: at(8, 0), midi: 37, dur: 3, vel: 0.94 }, // C#2 overload!
            { step: at(8, 4), midi: 43, dur: 2, vel: 0.86 }, // Tritone G2!
            { step: at(8, 8), midi: 40, dur: 3, vel: 0.88 },
            { step: at(8, 12), midi: 37, dur: 2, vel: 0.86 },
            { step: at(9, 0), midi: 38, dur: 4, vel: 0.96 },
            { step: at(9, 4), midi: 42, dur: 4, vel: 0.88 },
            { step: at(9, 8), midi: 45, dur: 6, vel: 0.92 },
          ],
        },
        // Crackling Tesla Coil firing jagged electric phrases (Bars 0-1, 4-5, 8-9!)
        {
          voice: 'teslaCoil',
          pan: 0.24,
          notes: [
            // Bars 0-1 (Cm -> G7/B)
            { step: at(0, 0), midi: 72, dur: 2, vel: 0.88 },
            { step: at(0, 2), midi: 75, dur: 2, vel: 0.84 },
            { step: at(0, 4), midi: 79, dur: 4, vel: 0.9 },
            { step: at(0, 8), midi: 75, dur: 2, vel: 0.84 },
            { step: at(0, 10), midi: 74, dur: 2, vel: 0.82 },
            { step: at(0, 12), midi: 72, dur: 2, vel: 0.84 },
            { step: at(1, 0), midi: 71, dur: 2, vel: 0.88 },
            { step: at(1, 2), midi: 74, dur: 2, vel: 0.86 },
            { step: at(1, 4), midi: 77, dur: 4, vel: 0.92 },
            { step: at(1, 8), midi: 74, dur: 3, vel: 0.86 },
            { step: at(1, 11), midi: 71, dur: 3, vel: 0.84 },
            // Bars 4-5 (Abmaj7 -> G7)
            { step: at(4, 0), midi: 80, dur: 4, vel: 0.9 },
            { step: at(4, 4), midi: 79, dur: 2, vel: 0.86 },
            { step: at(4, 6), midi: 75, dur: 2, vel: 0.84 },
            { step: at(4, 8), midi: 72, dur: 6, vel: 0.88 },
            { step: at(5, 0), midi: 71, dur: 2, vel: 0.88 },
            { step: at(5, 2), midi: 74, dur: 2, vel: 0.88 },
            { step: at(5, 4), midi: 79, dur: 4, vel: 0.92 },
            { step: at(5, 8), midi: 77, dur: 3, vel: 0.88 },
            { step: at(5, 11), midi: 74, dur: 3, vel: 0.86 },
            // Bars 8-9 (C#°7 -> D7 peak arc before power-down!)
            { step: at(8, 0), midi: 79, dur: 2, vel: 0.92 },
            { step: at(8, 2), midi: 76, dur: 2, vel: 0.88 },
            { step: at(8, 4), midi: 73, dur: 2, vel: 0.88 },
            { step: at(8, 6), midi: 70, dur: 2, vel: 0.86 },
            { step: at(8, 8), midi: 76, dur: 3, vel: 0.9 },
            { step: at(8, 11), midi: 79, dur: 3, vel: 0.92 },
            { step: at(9, 0), midi: 78, dur: 4, vel: 0.94 }, // F#5!
            { step: at(9, 4), midi: 81, dur: 4, vel: 0.94 }, // A5!
            { step: at(9, 8), midi: 84, dur: 6, vel: 0.96 }, // C6 electric flash!
          ],
        },
        // Bowed Violin answering wildly on Bars 2-3 & 6-7!
        {
          voice: 'violin',
          pan: -0.22,
          notes: [
            // Bars 2-3 (Cm/Bb -> F#°7/A)
            { step: at(2, 0), midi: 79, dur: 4, vel: 0.9 },
            { step: at(2, 4), midi: 82, dur: 4, vel: 0.92 },
            { step: at(2, 8), midi: 79, dur: 3, vel: 0.86 },
            { step: at(2, 11), midi: 75, dur: 3, vel: 0.84 },
            { step: at(3, 0), midi: 78, dur: 2, vel: 0.92 }, // F#5!
            { step: at(3, 2), midi: 81, dur: 2, vel: 0.9 },
            { step: at(3, 4), midi: 84, dur: 4, vel: 0.94 },
            { step: at(3, 8), midi: 81, dur: 3, vel: 0.88 },
            { step: at(3, 11), midi: 78, dur: 3, vel: 0.88 },
            // Bars 6-7 (Eb -> D7b9 exotic bite!)
            { step: at(6, 0), midi: 79, dur: 4, vel: 0.9 },
            { step: at(6, 4), midi: 82, dur: 4, vel: 0.92 },
            { step: at(6, 8), midi: 79, dur: 3, vel: 0.86 },
            { step: at(6, 11), midi: 75, dur: 3, vel: 0.86 },
            { step: at(7, 0), midi: 78, dur: 4, vel: 0.94 }, // F#5
            { step: at(7, 4), midi: 75, dur: 2, vel: 0.88 }, // Eb5 b9 clash!
            { step: at(7, 6), midi: 74, dur: 2, vel: 0.86 },
            { step: at(7, 8), midi: 78, dur: 6, vel: 0.92 },
          ],
        },
      ],
      drums:
        'F.k.A.k.K.k.P.' +
        'F.k.A.k.K.A.k.' +
        'F.k.A.k.K.k.P.' +
        'F.k.A.k.K.A.P.' +
        'F.k.A.k.K.k.P.' +
        'F.k.A.k.K.A.k.' +
        'F.k.A.k.K.k.P.' +
        'F.k.A.k.K.A.k.' +
        'F.k.A.A.K.k.A.' +
        'F.A.P.A.K.C.P.',
      drumsMinIntensity: 0,
      drumsGain: 0.86,
      combatDrums:
        'T.h.S.h.T.t.S.' +
        'T.h.S.h.T.t.s.' +
        'T.h.S.h.T.t.S.' +
        'T.t.S.h.T.tSS.' +
        'T.h.S.h.T.t.S.' +
        'T.h.S.h.T.t.s.' +
        'T.h.S.h.T.t.S.' +
        'T.t.S.h.T.tSS.' +
        'T.t.S.t.T.t.S.' +
        'T.t.S.t.T.tSS.',
      combatDrumsGain: 0.94,
    },

    // =========================================================================
    // V. THE PHILOSOPHER'S STILL (Bars 33-40 | 8 bars | ~14.2s)
    // Eerie simmering breakdown: bubbling acid Water-Drops + Clockwork escapement ticks
    // + Glass Harp + low Bass Clarinet occult incantation -> re-pressurizing steam build!
    // =========================================================================
    still: {
      id: 'still',
      label: "V. THE PHILOSOPHER'S STILL",
      bars: 8,
      timpaniRoots: [39, 38, 43, 42, 36, 44, 38, 43],
      chords: [
        { step: at(0, 0), notes: [51, 58, 63, 67], dur: 14, vel: 0.48, voice: 'glassHarp' }, // Eb
        { step: at(1, 0), notes: [50, 54, 60, 63], dur: 14, vel: 0.5, voice: 'glassHarp' }, // D7b9
        { step: at(2, 0), notes: [55, 58, 62, 67], dur: 14, vel: 0.48, voice: 'glassHarp' }, // Gm
        { step: at(3, 0), notes: [54, 57, 60, 63], dur: 14, vel: 0.52, voice: 'glassHarp' }, // F#°7
        { step: at(4, 0), notes: [48, 55, 60, 63], dur: 14, vel: 0.5, voice: 'choir' }, // Cm
        { step: at(5, 0), notes: [56, 60, 63, 67], dur: 14, vel: 0.52, voice: 'choir' }, // Ab
        { step: at(6, 0), notes: [50, 57, 62, 65], dur: 14, vel: 0.56, voice: 'choir' }, // Dm/D7sus4
        { step: at(7, 0), notes: [55, 59, 62, 68], dur: 14, vel: 0.66, voice: 'accordion' }, // G7b9 launch!
        { step: at(1, 2), notes: [63, 66, 72], dur: 12, vel: 0.44, voice: 'bloomSynth', pan: -0.35 },
        { step: at(5, 2), notes: [63, 67, 72], dur: 12, vel: 0.48, voice: 'bloomSynth', pan: 0.35 },
      ],
      layers: [
        // Simmering bubbling alchemical flasks (Water-Drops in eccentric 7/8 bubbles!)
        {
          voice: 'waterDrop',
          pan: 0.34,
          notes: [
            { step: at(0, 2), midi: 75, dur: 3, vel: 0.56 },
            { step: at(0, 8), midi: 70, dur: 3, vel: 0.52 },
            { step: at(1, 2), midi: 78, dur: 3, vel: 0.58 },
            { step: at(1, 8), midi: 75, dur: 3, vel: 0.54 },
            { step: at(2, 2), midi: 74, dur: 3, vel: 0.56 },
            { step: at(2, 8), midi: 70, dur: 3, vel: 0.52 },
            { step: at(3, 2), midi: 75, dur: 3, vel: 0.58 },
            { step: at(3, 8), midi: 72, dur: 3, vel: 0.56 },
            { step: at(4, 2), midi: 79, dur: 3, vel: 0.6 },
            { step: at(4, 8), midi: 75, dur: 3, vel: 0.56 },
            { step: at(5, 2), midi: 80, dur: 3, vel: 0.62 },
            { step: at(5, 8), midi: 75, dur: 3, vel: 0.58 },
          ],
        },
        // Low sneaky Bass Clarinet muttering an occult formula across the still
        {
          voice: 'bassClarinet',
          pan: -0.14,
          notes: [
            { step: at(0, 0), midi: 58, dur: 6, vel: 0.74 },
            { step: at(0, 8), midi: 63, dur: 6, vel: 0.76 },
            { step: at(1, 0), midi: 66, dur: 6, vel: 0.78 },
            { step: at(1, 8), midi: 63, dur: 6, vel: 0.74 },
            { step: at(2, 0), midi: 62, dur: 6, vel: 0.76 },
            { step: at(2, 8), midi: 58, dur: 6, vel: 0.74 },
            { step: at(3, 0), midi: 57, dur: 6, vel: 0.78 },
            { step: at(3, 8), midi: 63, dur: 6, vel: 0.8 },
            { step: at(4, 0), midi: 60, dur: 4, vel: 0.78 },
            { step: at(4, 4), midi: 63, dur: 4, vel: 0.8 },
            { step: at(4, 8), midi: 67, dur: 6, vel: 0.82 },
            { step: at(5, 0), midi: 68, dur: 6, vel: 0.84 },
            { step: at(5, 8), midi: 67, dur: 6, vel: 0.82 },
            { step: at(6, 0), midi: 66, dur: 6, vel: 0.84 },
            { step: at(6, 8), midi: 69, dur: 6, vel: 0.86 },
            { step: at(7, 0), midi: 71, dur: 6, vel: 0.88 },
            { step: at(7, 8), midi: 74, dur: 6, vel: 0.9 },
          ],
        },
        // Clavinet gears gradually waking back up on Bars 6-7!
        {
          voice: 'clavinet',
          pan: -0.3,
          notes: build78Pattern(
            [
              [50, 54, 57, 60, 66],
              [55, 56, 59, 62, 68],
            ],
            CLAV_78_PAT,
            CLAV_78_VEL,
            2,
          ).map((n) => ({ ...n, step: n.step + at(6, 0) })),
        },
        // Delicate Celesta crystal glassware pings
        {
          voice: 'celesta',
          pan: -0.34,
          notes: [
            { step: at(0, 4), midi: 79, dur: 4, vel: 0.56 },
            { step: at(1, 4), midi: 78, dur: 4, vel: 0.58 },
            { step: at(2, 4), midi: 79, dur: 4, vel: 0.56 },
            { step: at(3, 4), midi: 81, dur: 4, vel: 0.6 },
            { step: at(4, 4), midi: 84, dur: 4, vel: 0.62 },
            { step: at(5, 4), midi: 80, dur: 4, vel: 0.62 },
            { step: at(6, 4), midi: 81, dur: 4, vel: 0.66 },
            { step: at(7, 4), midi: 83, dur: 4, vel: 0.72 },
            { step: at(7, 10), midi: 86, dur: 4, vel: 0.76 },
          ],
        },
      ],
      drums:
        'K...k...K...k.' +
        'K...k...K...k.' +
        'K...k...K...k.' +
        'K...k...K.k.P.' +
        'K.k.k...K.k.k.' +
        'K.k.A...K.k.P.' +
        'K.k.A.k.K.k.A.' +
        'K.A.K.A.C.P.TT',
      drumsMinIntensity: 0,
      drumsGain: 0.74,
      combatDrums:
        'T.............' +
        '........t.....' +
        'T.............' +
        '........t..s..' +
        'T...h...t..s..' +
        'T...s...T..t..' +
        'T.h.S.h.T.t.S.' +
        'T.t.S.t.T.tSS.',
      combatDrumsGain: 0.82,
    },

    // =========================================================================
    // VI. MAGNUM OPUS & CLOCKWORK RESET (Bars 41-52 | 12 bars | ~21.4s)
    // Glorious 8-bar full-laboratory brass/Tesla/Accordion/Clavinet/Tuba climax,
    // followed by a 4-bar mechanical wind-down (Bars 49-52) clicking seamlessly back to Bar 1!
    // =========================================================================
    magnum: {
      id: 'magnum',
      label: 'VI. MAGNUM OPUS',
      bars: 12,
      timpaniRoots: [43, 44, 41, 43, 36, 44, 42, 43, 44, 43, 44, 43],
      chords: [
        { step: at(0, 0), notes: [55, 59, 62, 67], dur: 14, vel: 0.62, voice: 'accordion' },
        { step: at(1, 0), notes: [56, 60, 63, 68], dur: 14, vel: 0.62, voice: 'accordion' },
        { step: at(2, 0), notes: [53, 56, 60, 65], dur: 14, vel: 0.62, voice: 'accordion' },
        { step: at(3, 0), notes: [55, 59, 62, 68], dur: 14, vel: 0.66, voice: 'accordion' },
        { step: at(4, 0), notes: [48, 55, 60, 63], dur: 14, vel: 0.66, voice: 'choir' },
        { step: at(5, 0), notes: [56, 60, 63, 67], dur: 14, vel: 0.68, voice: 'choir' },
        { step: at(6, 0), notes: [54, 57, 60, 63], dur: 14, vel: 0.7, voice: 'choir' },
        { step: at(7, 0), notes: [55, 59, 62, 67], dur: 14, vel: 0.72, voice: 'choir' },
        { step: at(8, 0), notes: [56, 60, 63, 68], dur: 14, vel: 0.56, voice: 'accordion' },
        { step: at(9, 0), notes: [55, 59, 62, 67], dur: 14, vel: 0.52, voice: 'accordion' },
      ],
      layers: [
        // Clavinet drives all 12 bars — staying locked across the Bar 52 -> Bar 1 seam!
        {
          voice: 'clavinet',
          pan: -0.28,
          notes: build78Pattern(
            [
              ...LAB_A_POOLS,
              [56, 60, 63, 67, 68], // Bar 8: Ab
              [55, 56, 59, 62, 67], // Bar 9: G
              [56, 60, 63, 67, 68], // Bar 10: Ab
              [55, 56, 59, 62, 67], // Bar 11: G -> seamless snap into Bar 1!
            ],
            CLAV_78_PAT,
            CLAV_78_VEL,
            2,
          ),
        },
        // Harpsichord frenzy across peak Bars 0-8
        {
          voice: 'harpsichord',
          pan: 0.34,
          notes: build78Pattern(
            [...LAB_A_POOLS, [56, 60, 63, 67, 68]],
            LAB_HARPSI_PAT,
            LAB_HARPSI_VEL,
            2,
          ),
        },
        // Bouncing Tuba tapering cleanly on Bars 10-11 so Bar 1's solo Clavinet + Clockwork shines!
        {
          voice: 'tuba',
          pan: 0,
          notes: [
            ...LAB_A_TUBA,
            // Bar 8: Ab
            { step: at(8, 0), midi: 44, dur: 2, vel: 0.9 },
            { step: at(8, 4), midi: 39, dur: 2, vel: 0.78 },
            { step: at(8, 8), midi: 44, dur: 2, vel: 0.84 },
            { step: at(8, 12), midi: 43, dur: 2, vel: 0.8 },
            // Bar 9: G
            { step: at(9, 0), midi: 43, dur: 2, vel: 0.88 },
            { step: at(9, 4), midi: 38, dur: 2, vel: 0.76 },
            { step: at(9, 8), midi: 43, dur: 4, vel: 0.82 },
            // Bar 10: Ab soft exit
            { step: at(10, 0), midi: 44, dur: 4, vel: 0.72 },
            { step: at(10, 8), midi: 43, dur: 4, vel: 0.68 },
          ],
        },
        // Roaring Brass Horn carrying the grand Alchemist theme (Bars 0-7) + final cadence (Bars 8-9)!
        {
          voice: 'horn',
          pan: -0.14,
          notes: [
            ...LAB_A_MELODY,
            { step: at(8, 0), midi: 75, dur: 4, vel: 0.9 },
            { step: at(8, 4), midi: 72, dur: 4, vel: 0.86 },
            { step: at(8, 8), midi: 68, dur: 6, vel: 0.84 },
            { step: at(9, 0), midi: 71, dur: 4, vel: 0.86 },
            { step: at(9, 4), midi: 74, dur: 4, vel: 0.84 },
            { step: at(9, 8), midi: 67, dur: 6, vel: 0.8 },
          ],
        },
        // High Violin + Tesla Coil fireworks during peak Bars 0-8!
        {
          voice: 'violin',
          pan: 0.16,
          notes: [
            { step: at(0, 0), midi: 79, dur: 4, vel: 0.92 },
            { step: at(0, 4), midi: 83, dur: 4, vel: 0.94 },
            { step: at(0, 8), midi: 80, dur: 6, vel: 0.9 },
            { step: at(1, 0), midi: 84, dur: 4, vel: 0.94 },
            { step: at(1, 4), midi: 87, dur: 4, vel: 0.96 }, // Eb6!
            { step: at(1, 8), midi: 84, dur: 6, vel: 0.9 },
            { step: at(2, 0), midi: 80, dur: 4, vel: 0.9 },
            { step: at(2, 4), midi: 84, dur: 4, vel: 0.92 },
            { step: at(2, 8), midi: 79, dur: 6, vel: 0.88 },
            { step: at(3, 0), midi: 83, dur: 4, vel: 0.92 },
            { step: at(3, 4), midi: 80, dur: 4, vel: 0.9 },
            { step: at(3, 8), midi: 86, dur: 6, vel: 0.94 }, // D6!
            { step: at(4, 0), midi: 87, dur: 4, vel: 0.96 }, // Eb6!
            { step: at(4, 4), midi: 84, dur: 4, vel: 0.92 },
            { step: at(4, 8), midi: 79, dur: 6, vel: 0.9 },
            { step: at(5, 0), midi: 84, dur: 4, vel: 0.94 },
            { step: at(5, 4), midi: 80, dur: 4, vel: 0.92 },
            { step: at(5, 8), midi: 87, dur: 6, vel: 0.96 },
            { step: at(6, 0), midi: 87, dur: 2, vel: 0.94 },
            { step: at(6, 2), midi: 84, dur: 2, vel: 0.92 },
            { step: at(6, 4), midi: 81, dur: 2, vel: 0.9 },
            { step: at(6, 6), midi: 78, dur: 2, vel: 0.9 },
            { step: at(6, 8), midi: 81, dur: 6, vel: 0.92 },
            { step: at(7, 0), midi: 83, dur: 4, vel: 0.94 },
            { step: at(7, 4), midi: 86, dur: 4, vel: 0.96 },
            { step: at(7, 8), midi: 80, dur: 3, vel: 0.94 },
            { step: at(7, 11), midi: 79, dur: 3, vel: 0.92 },
            { step: at(8, 0), midi: 80, dur: 8, vel: 0.86 },
            { step: at(9, 0), midi: 79, dur: 8, vel: 0.8 },
          ],
        },
        {
          voice: 'teslaCoil',
          pan: 0.3,
          notes: build78Pattern(LAB_A_POOLS, TESLA_SPARK_PAT, TESLA_SPARK_VEL, 2),
        },
      ],
      drums:
        'F.k.A.k.K.k.P.' +
        'F.k.A.k.K.A.k.' +
        'F.k.A.k.K.k.P.' +
        'F.k.A.k.K.A.P.' +
        'F.k.A.k.K.k.P.' +
        'F.k.A.k.K.A.k.' +
        'F.k.A.k.K.k.A.' +
        'F.k.A.k.K.A.P.' +
        'F.k.A.k.K.k.P.' +
        'K.k.A.k.K.k.P.' +
        'K.k.A.k.K.k.k.' +
        'K.k.K.k.K.k.P.',
      drumsMinIntensity: 0,
      drumsGain: 0.86,
      combatDrums:
        'T.h.S.h.T.t.S.' +
        'T.h.S.h.T.t.s.' +
        'T.h.S.h.T.t.S.' +
        'T.t.S.h.T.tSS.' +
        'T.h.S.h.T.t.S.' +
        'T.h.S.h.T.t.s.' +
        'T.h.S.h.T.t.S.' +
        'T.t.S.t.T.tSS.' +
        'T.h.S.h.T.t.s.' +
        'T...s...T..t..' +
        'T.......t.....' +
        '..............',
      combatDrumsGain: 0.92,
    },
  },
};
