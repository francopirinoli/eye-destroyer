import { ChordEvent, ComposedTrack, NoteEvent } from '../types';

/** Helper: converts (bar 0-indexed, stepInBar 0..19 in monolithic 5/4 meter) to absolute section step. */
function at(bar: number, step: number): number {
  return bar * 20 + step;
}

/**
 * Generates a heavy 20-step (5/4 = 4 + 4 + 4 + 4 + 4) volcanic foundry ostinato across per-bar note pools.
 * Pool = [root, b2OrFifth, tritoneOrThird, fifth, highAccent].
 */
function build54Pattern(
  barPools: number[][],
  pattern: number[],
  velPattern: number[],
  dur = 2,
): NoteEvent[] {
  const out: NoteEvent[] = [];
  for (let bar = 0; bar < barPools.length; bar++) {
    const pool = barPools[bar];
    for (let s = 0; s < 20; s++) {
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
// TRACK #5: DEPTH IV — THE ASHEN FORGE ("ANVIL OF CINDERS")
// Key: C Phrygian / C Locrian (C Db Eb F Gb G Ab Bb — molten b2 & b5 tritone!)
// Meter: Monolithic 5/4 Giant's Forge March (20 steps/bar) | 124 BPM | 40 Bars (~1:37 loop)
// Sonic Identity (Industrial-Baroque Doom Ritual — Heavy & Colossal!):
//   - Overdriven Magma Forge-Drone, Grinding Medieval Hurdy-Gurdy, Blaring War-Trombone,
//     Colossal Sledgehammer-on-Anvil ('M'), Rattling Iron Chains ('X'), Bellows Hiss ('P'),
//     Liturgical Choir of Cinders, Pipe Organ power-pedals & Bell Tolls!
// =========================================================================

// Crushing 5/4 Forge-Drone riff (Holst "Mars"-meets-volcanic doom groove across 20 steps!)
const FORGE_RIFF_PAT = [0, -1, -1, 0, 1, -1, 0, -1, 2, -1, -1, 0, 0, -1, 3, -1, 1, -1, 0, -1];
const FORGE_RIFF_VEL = [
  0.96, 0, 0, 0.74, 0.88, 0, 0.82, 0, 0.92, 0,
  0, 0.72, 0.94, 0, 0.86, 0, 0.88, 0, 0.8, 0,
];

// Metallic Clavinet ember-sparks flying off the anvil (enters in Sackbuts / Combat!)
const EMBER_SPARK_PAT = [-1, -1, 4, -1, -1, 3, -1, -1, 4, -1, 2, -1, -1, -1, 4, -1, 3, -1, -1, 4];
const EMBER_SPARK_VEL = [
  0, 0, 0.7, 0, 0, 0.62, 0, 0, 0.76, 0,
  0.64, 0, 0, 0, 0.74, 0, 0.68, 0, 0, 0.72,
];

// Intro 4-bar pools: C5 -> Db5 -> C5/Gb -> G7(b9)
const INTRO_POOLS: number[][] = [
  [36, 37, 42, 43, 48], // 0: C Locrian/Phrygian rumble (C2 Db2 Gb2 G2 C3)
  [37, 36, 43, 44, 49], // 1: Db molten grind
  [36, 37, 42, 43, 48], // 2: C rumble
  [31, 36, 37, 38, 43], // 3: G7b9 furnace drop
];

// Main 8-bar Forge progression: Cm -> Db -> Cm/G -> Gb°(b5) -> Fm -> Db -> Ab -> G7(b9)
const FORGE_A_POOLS: number[][] = [
  [36, 37, 42, 43, 48], // 0: Cm / C Phrygian
  [37, 36, 43, 44, 49], // 1: Db (molten bII)
  [36, 39, 42, 43, 48], // 2: Cm/G
  [42, 43, 36, 45, 48], // 3: Gb° tritone crush!
  [41, 44, 42, 48, 53], // 4: Fm
  [37, 41, 43, 44, 49], // 5: Db
  [32, 39, 41, 44, 48], // 6: Ab
  [31, 35, 37, 38, 43], // 7: G7(b9) furnace cadence!
];

// Sinister grinding Hurdy-Gurdy chant across the 8-bar Forge progression (5/4!)
const HURDY_THEME_A: NoteEvent[] = [
  // Bar 0 (Cm): C4(hold) -> Db4 -> C4 -> G3 -> Gb3
  { step: at(0, 0), midi: 60, dur: 6, vel: 0.88 },
  { step: at(0, 6), midi: 61, dur: 2, vel: 0.84 },
  { step: at(0, 8), midi: 60, dur: 4, vel: 0.86 },
  { step: at(0, 12), midi: 55, dur: 4, vel: 0.82 },
  { step: at(0, 16), midi: 54, dur: 4, vel: 0.86 }, // Tritone Gb3 grind!
  // Bar 1 (Db): F3 -> Ab3 -> Db4(hold) -> C4 -> Bb3
  { step: at(1, 0), midi: 53, dur: 4, vel: 0.82 },
  { step: at(1, 4), midi: 56, dur: 4, vel: 0.84 },
  { step: at(1, 8), midi: 61, dur: 6, vel: 0.9 },
  { step: at(1, 14), midi: 60, dur: 2, vel: 0.82 },
  { step: at(1, 16), midi: 58, dur: 4, vel: 0.8 },
  // Bar 2 (Cm/G): C4 -> Eb4 -> G4(hold) -> Gb4 -> Eb4
  { step: at(2, 0), midi: 60, dur: 4, vel: 0.86 },
  { step: at(2, 4), midi: 63, dur: 4, vel: 0.88 },
  { step: at(2, 8), midi: 67, dur: 6, vel: 0.92 },
  { step: at(2, 14), midi: 66, dur: 2, vel: 0.88 }, // Gb4!
  { step: at(2, 16), midi: 63, dur: 4, vel: 0.84 },
  // Bar 3 (Gb°): Gb4(hold) -> Eb4 -> C4 -> Gb3
  { step: at(3, 0), midi: 66, dur: 6, vel: 0.92 },
  { step: at(3, 6), midi: 63, dur: 2, vel: 0.84 },
  { step: at(3, 8), midi: 60, dur: 6, vel: 0.88 },
  { step: at(3, 14), midi: 54, dur: 6, vel: 0.86 },
  // Bar 4 (Fm): F4(hold) -> Ab4 -> G4 -> F4 -> Eb4
  { step: at(4, 0), midi: 65, dur: 6, vel: 0.9 },
  { step: at(4, 6), midi: 68, dur: 2, vel: 0.86 },
  { step: at(4, 8), midi: 67, dur: 4, vel: 0.86 },
  { step: at(4, 12), midi: 65, dur: 4, vel: 0.84 },
  { step: at(4, 16), midi: 63, dur: 4, vel: 0.82 },
  // Bar 5 (Db): Db4 -> F4 -> Ab4(hold) -> Gb4 -> F4
  { step: at(5, 0), midi: 61, dur: 4, vel: 0.86 },
  { step: at(5, 4), midi: 65, dur: 4, vel: 0.88 },
  { step: at(5, 8), midi: 68, dur: 6, vel: 0.92 },
  { step: at(5, 14), midi: 66, dur: 2, vel: 0.86 },
  { step: at(5, 16), midi: 65, dur: 4, vel: 0.84 },
  // Bar 6 (Ab): Eb4 -> Ab4 -> C5(hold) -> Bb4 -> Ab4
  { step: at(6, 0), midi: 63, dur: 4, vel: 0.86 },
  { step: at(6, 4), midi: 68, dur: 4, vel: 0.9 },
  { step: at(6, 8), midi: 72, dur: 6, vel: 0.94 },
  { step: at(6, 14), midi: 70, dur: 2, vel: 0.86 },
  { step: at(6, 16), midi: 68, dur: 4, vel: 0.86 },
  // Bar 7 (G7b9): G4(hold) -> Ab4 -> G4 -> F4 -> B3
  { step: at(7, 0), midi: 67, dur: 6, vel: 0.92 },
  { step: at(7, 6), midi: 68, dur: 2, vel: 0.9 }, // b9 clash!
  { step: at(7, 8), midi: 67, dur: 4, vel: 0.88 },
  { step: at(7, 12), midi: 65, dur: 4, vel: 0.86 },
  { step: at(7, 16), midi: 59, dur: 4, vel: 0.88 }, // Leading B3!
];

// Roaring War-Trombone Volcanic Brass Fanfare (Combat in II, Full Lead in III & VI!)
const TROMBONE_FANFARE: NoteEvent[] = [
  { step: at(0, 0), midi: 48, dur: 8, vel: 0.9 }, // C3
  { step: at(0, 8), midi: 55, dur: 4, vel: 0.86 }, // G3
  { step: at(0, 12), midi: 54, dur: 8, vel: 0.92 }, // Gb3 ominous tritone!
  { step: at(1, 0), midi: 49, dur: 8, vel: 0.92 }, // Db3
  { step: at(1, 8), midi: 56, dur: 4, vel: 0.88 }, // Ab3
  { step: at(1, 12), midi: 53, dur: 8, vel: 0.88 }, // F3
  { step: at(2, 0), midi: 55, dur: 8, vel: 0.92 }, // G3
  { step: at(2, 8), midi: 60, dur: 4, vel: 0.9 }, // C4
  { step: at(2, 12), midi: 58, dur: 8, vel: 0.88 }, // Bb3
  { step: at(3, 0), midi: 54, dur: 8, vel: 0.94 }, // Gb3
  { step: at(3, 8), midi: 60, dur: 4, vel: 0.92 }, // C4
  { step: at(3, 12), midi: 54, dur: 8, vel: 0.9 },
  { step: at(4, 0), midi: 53, dur: 8, vel: 0.92 }, // F3
  { step: at(4, 8), midi: 60, dur: 4, vel: 0.9 },
  { step: at(4, 12), midi: 56, dur: 8, vel: 0.9 }, // Ab3
  { step: at(5, 0), midi: 61, dur: 8, vel: 0.94 }, // Db4
  { step: at(5, 8), midi: 56, dur: 4, vel: 0.88 },
  { step: at(5, 12), midi: 53, dur: 8, vel: 0.88 },
  { step: at(6, 0), midi: 56, dur: 8, vel: 0.94 }, // Ab3
  { step: at(6, 8), midi: 63, dur: 4, vel: 0.94 }, // Eb4
  { step: at(6, 12), midi: 60, dur: 8, vel: 0.92 }, // C4
  { step: at(7, 0), midi: 55, dur: 6, vel: 0.94 }, // G3
  { step: at(7, 6), midi: 56, dur: 2, vel: 0.9 },
  { step: at(7, 8), midi: 59, dur: 6, vel: 0.94 }, // B3!
  { step: at(7, 14), midi: 62, dur: 6, vel: 0.96 }, // D4!
];

// Section IV ("Litany of Cinders") 8-bar Operatic Cathedral-of-Fire Chords:
// Ab -> Fm -> Db -> G7 -> Cm -> Bbm -> Abmaj7 -> G7sus4 -> G7
const LITANY_CHORDS: ChordEvent[] = [
  { step: at(0, 0), notes: [56, 60, 63, 68], dur: 20, vel: 0.62, voice: 'choir' },
  { step: at(1, 0), notes: [53, 56, 60, 65], dur: 20, vel: 0.62, voice: 'choir' },
  { step: at(2, 0), notes: [49, 53, 56, 61], dur: 20, vel: 0.64, voice: 'choir' },
  { step: at(3, 0), notes: [55, 59, 62, 68], dur: 20, vel: 0.68, voice: 'choir' },
  { step: at(4, 0), notes: [48, 55, 60, 63], dur: 20, vel: 0.66, voice: 'choir' },
  { step: at(5, 0), notes: [46, 53, 58, 61], dur: 20, vel: 0.66, voice: 'choir' },
  { step: at(6, 0), notes: [56, 60, 63, 67], dur: 20, vel: 0.7, voice: 'choir' },
  { step: at(7, 0), notes: [55, 60, 62, 67], dur: 10, vel: 0.68, voice: 'pipeOrgan' },
  { step: at(7, 10), notes: [55, 59, 62, 68], dur: 10, vel: 0.74, voice: 'pipeOrgan' },
  // Deep Pipe Organ reinforcement on Bars 0, 2, 4, 6
  { step: at(0, 0), notes: [44, 51, 56], dur: 20, vel: 0.56, voice: 'pipeOrgan' },
  { step: at(2, 0), notes: [49, 56, 61], dur: 20, vel: 0.58, voice: 'pipeOrgan' },
  { step: at(4, 0), notes: [48, 55, 60], dur: 20, vel: 0.6, voice: 'pipeOrgan' },
  { step: at(6, 0), notes: [44, 51, 56], dur: 20, vel: 0.62, voice: 'pipeOrgan' },
];

export const FLOOR4_TRACK: ComposedTrack = {
  id: 'floor4',
  title: 'ANVIL OF CINDERS',
  subtitle: 'Depth IV: The Ashen Forge — 5/4 Volcanic Industrial Doom Ritual',
  bpm: 124,
  stepsPerBar: 20, // Monolithic 5/4 Giant's Forge March!
  swing: 0,
  arrangement: ['intro', 'chaingang', 'sackbuts', 'litany', 'slag', 'crucible'],
  loopStartIndex: 0,
  sections: {
    // =========================================================================
    // I. STOKING THE FURNACE (Bars 1-4 | 4 bars | ~9.7s)
    // Colossal Sledgehammer Anvils ('M'), Rattling Chains ('X'), Furnace Bellows ('P'),
    // Overdriven Forge-Drone 5/4 riff & dark low Choir fifths!
    // =========================================================================
    intro: {
      id: 'intro',
      label: 'I. STOKING THE FURNACE',
      bars: 4,
      timpaniRoots: [36, 37, 36, 31],
      chords: [
        { step: at(0, 0), notes: [48, 55, 60], dur: 20, vel: 0.44, voice: 'choir' },
        { step: at(1, 0), notes: [49, 56, 61], dur: 20, vel: 0.48, voice: 'choir' },
        { step: at(2, 0), notes: [48, 54, 60], dur: 20, vel: 0.5, voice: 'choir' }, // Locrian Gb!
        { step: at(3, 0), notes: [43, 50, 55, 59], dur: 20, vel: 0.56, voice: 'pipeOrgan' },
      ],
      layers: [
        {
          voice: 'forgeDrone',
          pan: 0,
          notes: build54Pattern(INTRO_POOLS, FORGE_RIFF_PAT, FORGE_RIFF_VEL, 2),
        },
        // Ominous distant War-Trombone drone waking up on Bars 2-3
        {
          voice: 'warTrombone',
          pan: -0.18,
          notes: [
            { step: at(2, 0), midi: 48, dur: 12, vel: 0.78 },
            { step: at(2, 12), midi: 54, dur: 8, vel: 0.84 },
            { step: at(3, 0), midi: 55, dur: 10, vel: 0.86 },
            { step: at(3, 10), midi: 59, dur: 10, vel: 0.9 },
          ],
        },
        // Adaptive Combat ember sparks right away during fights
        {
          voice: 'clavinet',
          pan: 0.34,
          minIntensity: 0.3,
          notes: build54Pattern(INTRO_POOLS.map((p) => p.map((n) => n + 24)), EMBER_SPARK_PAT, EMBER_SPARK_VEL, 2),
        },
      ],
      drums:
        'M.......X...M...X.P.' +
        'M.......X...M...X.P.' +
        'M...X...M...X.P.M...' +
        'M...X...M.M.X.P.M.X.',
      drumsMinIntensity: 0,
      drumsGain: 0.88,
      combatDrums:
        'T..t..T.S...T.t.S...' +
        'T..t..T.S...T.t.S.t.' +
        'T..t..T.S...T.t.S...' +
        'T..t..T.S.ttT.t.S.SS',
      combatDrumsGain: 0.88,
    },

    // =========================================================================
    // II. THE IRON CHAIN-GANG (Bars 5-12 | 8 bars | ~19.4s)
    // Grinding Medieval Hurdy-Gurdy chants the dark C Phrygian/Locrian riff over
    // molten Forge-Drone, Sledgehammer Anvils & Iron Chains!
    // =========================================================================
    chaingang: {
      id: 'chaingang',
      label: 'II. THE IRON CHAIN-GANG',
      bars: 8,
      timpaniRoots: [36, 37, 36, 42, 41, 37, 32, 31],
      chords: [
        { step: at(0, 0), notes: [48, 55, 60], dur: 20, vel: 0.38, voice: 'choir' },
        { step: at(1, 0), notes: [49, 56, 61], dur: 20, vel: 0.4, voice: 'choir' },
        { step: at(2, 0), notes: [48, 55, 63], dur: 20, vel: 0.4, voice: 'choir' },
        { step: at(3, 0), notes: [48, 54, 60], dur: 20, vel: 0.46, voice: 'choir' },
        { step: at(4, 0), notes: [53, 56, 60], dur: 20, vel: 0.42, voice: 'choir' },
        { step: at(5, 0), notes: [49, 53, 56], dur: 20, vel: 0.42, voice: 'choir' },
        { step: at(6, 0), notes: [44, 51, 56], dur: 20, vel: 0.46, voice: 'choir' },
        { step: at(7, 0), notes: [43, 50, 55, 59], dur: 20, vel: 0.52, voice: 'pipeOrgan' },
      ],
      layers: [
        {
          voice: 'forgeDrone',
          pan: 0,
          notes: build54Pattern(FORGE_A_POOLS, FORGE_RIFF_PAT, FORGE_RIFF_VEL, 2),
        },
        // Grinding Hurdy-Gurdy crank-fiddle singing the sinister Forge Theme!
        {
          voice: 'hurdyGurdy',
          pan: 0.16,
          notes: HURDY_THEME_A,
        },
        // Adaptive Combat Layers: Roaring War-Trombone Fanfare + Metallic Ember Sparks!
        {
          voice: 'warTrombone',
          pan: -0.22,
          minIntensity: 0.28,
          notes: TROMBONE_FANFARE,
        },
        {
          voice: 'clavinet',
          pan: 0.34,
          minIntensity: 0.4,
          notes: build54Pattern(FORGE_A_POOLS.map((p) => p.map((n) => n + 24)), EMBER_SPARK_PAT, EMBER_SPARK_VEL, 2),
        },
      ],
      drums:
        'M...X...M...X.P.M.X.' +
        'M...X...M..XX.P.M...' +
        'M...X...M...X.P.M.X.' +
        'M...X...M.M.X.P.M.X.' +
        'M...X...M...X.P.M.X.' +
        'M...X...M..XX.P.M...' +
        'M...X...M...X.P.M.X.' +
        'M...X...M.M.X.P.M.MM',
      drumsMinIntensity: 0,
      drumsGain: 0.86,
      combatDrums:
        'T..t..T.S...T.t.S.h.' +
        'T..t..T.S..tT.t.S.hh' +
        'T..t..T.S...T.t.S.h.' +
        'T..t..T.S.ttT.t.S.SS' +
        'T..t..T.S...T.t.S.h.' +
        'T..t..T.S..tT.t.S.hh' +
        'T..t..T.S...T.t.S.h.' +
        'T..t..T.S.ttT.ttS.SS',
      combatDrumsGain: 0.92,
    },

    // =========================================================================
    // III. SACKBUTS OF BRIMSTONE (Bars 13-20 | 8 bars | ~19.4s)
    // Blaring War-Trombone & Brass Horn fanfare roaring over Pipe Organ power chords,
    // Hurdy-Gurdy grind & metallic Clavinet spark bursts!
    // =========================================================================
    sackbuts: {
      id: 'sackbuts',
      label: 'III. SACKBUTS OF BRIMSTONE',
      bars: 8,
      timpaniRoots: [36, 37, 36, 42, 41, 37, 32, 31],
      chords: [
        { step: at(0, 0), notes: [48, 55, 60, 63], dur: 20, vel: 0.62, voice: 'pipeOrgan' },
        { step: at(1, 0), notes: [49, 56, 61, 65], dur: 20, vel: 0.62, voice: 'pipeOrgan' },
        { step: at(2, 0), notes: [48, 55, 60, 63], dur: 20, vel: 0.64, voice: 'pipeOrgan' },
        { step: at(3, 0), notes: [48, 54, 60, 66], dur: 20, vel: 0.68, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [41, 48, 53, 56], dur: 20, vel: 0.64, voice: 'pipeOrgan' },
        { step: at(5, 0), notes: [49, 53, 56, 61], dur: 20, vel: 0.66, voice: 'pipeOrgan' },
        { step: at(6, 0), notes: [44, 51, 56, 60], dur: 20, vel: 0.68, voice: 'pipeOrgan' },
        { step: at(7, 0), notes: [43, 50, 55, 59], dur: 20, vel: 0.72, voice: 'pipeOrgan' },
      ],
      layers: [
        {
          voice: 'forgeDrone',
          pan: 0,
          notes: build54Pattern(FORGE_A_POOLS, FORGE_RIFF_PAT, FORGE_RIFF_VEL, 2),
        },
        {
          voice: 'warTrombone',
          pan: -0.2,
          notes: TROMBONE_FANFARE,
        },
        // High Brass Horn soaring an octave above the Sackbuts!
        {
          voice: 'horn',
          pan: 0.22,
          notes: [
            { step: at(0, 0), midi: 60, dur: 6, vel: 0.86 },
            { step: at(0, 8), midi: 67, dur: 4, vel: 0.88 },
            { step: at(0, 12), midi: 66, dur: 8, vel: 0.9 },
            { step: at(1, 0), midi: 61, dur: 6, vel: 0.88 },
            { step: at(1, 8), midi: 68, dur: 4, vel: 0.9 },
            { step: at(1, 12), midi: 65, dur: 8, vel: 0.88 },
            { step: at(2, 0), midi: 67, dur: 6, vel: 0.9 },
            { step: at(2, 8), midi: 72, dur: 4, vel: 0.92 },
            { step: at(2, 12), midi: 70, dur: 8, vel: 0.88 },
            { step: at(3, 0), midi: 66, dur: 6, vel: 0.92 },
            { step: at(3, 8), midi: 72, dur: 4, vel: 0.92 },
            { step: at(3, 12), midi: 66, dur: 8, vel: 0.9 },
            { step: at(4, 0), midi: 65, dur: 6, vel: 0.9 },
            { step: at(4, 8), midi: 72, dur: 4, vel: 0.92 },
            { step: at(4, 12), midi: 68, dur: 8, vel: 0.9 },
            { step: at(5, 0), midi: 73, dur: 6, vel: 0.94 }, // Db5!
            { step: at(5, 8), midi: 68, dur: 4, vel: 0.9 },
            { step: at(5, 12), midi: 65, dur: 8, vel: 0.88 },
            { step: at(6, 0), midi: 68, dur: 6, vel: 0.92 },
            { step: at(6, 8), midi: 75, dur: 4, vel: 0.94 }, // Eb5!
            { step: at(6, 12), midi: 72, dur: 8, vel: 0.92 },
            { step: at(7, 0), midi: 67, dur: 6, vel: 0.92 },
            { step: at(7, 6), midi: 68, dur: 2, vel: 0.9 },
            { step: at(7, 8), midi: 71, dur: 6, vel: 0.94 },
            { step: at(7, 14), midi: 74, dur: 6, vel: 0.96 },
          ],
        },
        {
          voice: 'hurdyGurdy',
          pan: 0.08,
          notes: HURDY_THEME_A.filter((_, i) => i % 2 === 0),
        },
        {
          voice: 'clavinet',
          pan: 0.34,
          notes: build54Pattern(FORGE_A_POOLS.map((p) => p.map((n) => n + 24)), EMBER_SPARK_PAT, EMBER_SPARK_VEL, 2),
        },
      ],
      drums:
        'M...X...M...X.P.M.X.' +
        'M...X...M..XX.P.M...' +
        'M...X...M...X.P.M.X.' +
        'M...X...M.M.X.P.M.X.' +
        'M...X...M...X.P.M.X.' +
        'M...X...M..XX.P.M...' +
        'M...X...M...X.P.M.X.' +
        'M...X...M.M.C.P.M.MM',
      drumsMinIntensity: 0,
      drumsGain: 0.9,
      combatDrums:
        'T..t..T.S...T.t.S.h.' +
        'T..t..T.S..tT.t.S.hh' +
        'T..t..T.S...T.t.S.h.' +
        'T..t..T.S.ttT.t.S.SS' +
        'T..t..T.S...T.t.S.h.' +
        'T..t..T.S..tT.t.S.hh' +
        'T..t..T.S...T.t.S.h.' +
        'T.tt..T.S.ttT.ttS.SS',
      combatDrumsGain: 0.94,
    },

    // =========================================================================
    // IV. LITANY OF CINDERS (Bars 21-28 | 8 bars | ~19.4s)
    // Tragic Cathedral-of-Fire B-section: Ab -> Fm -> Db -> G7 -> Cm -> Bbm -> Abmaj7 -> G7!
    // Liturgical Choir + Cathedral Bell Tolls + Lamenting Cello/Violin + War-Trombone answers!
    // =========================================================================
    litany: {
      id: 'litany',
      label: 'IV. LITANY OF CINDERS',
      bars: 8,
      timpaniRoots: [32, 41, 37, 31, 36, 34, 32, 31],
      chords: LITANY_CHORDS,
      layers: [
        // Slow monolithic Contrabass pedal grounding the fiery cathedral
        {
          voice: 'contrabass',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 32, dur: 12, vel: 0.88 },
            { step: at(0, 12), midi: 39, dur: 8, vel: 0.78 },
            { step: at(1, 0), midi: 41, dur: 12, vel: 0.88 },
            { step: at(1, 12), midi: 36, dur: 8, vel: 0.78 },
            { step: at(2, 0), midi: 37, dur: 12, vel: 0.9 },
            { step: at(2, 12), midi: 44, dur: 8, vel: 0.8 },
            { step: at(3, 0), midi: 31, dur: 10, vel: 0.92 },
            { step: at(3, 10), midi: 35, dur: 10, vel: 0.84 },
            { step: at(4, 0), midi: 36, dur: 12, vel: 0.9 },
            { step: at(4, 12), midi: 43, dur: 8, vel: 0.8 },
            { step: at(5, 0), midi: 34, dur: 12, vel: 0.9 },
            { step: at(5, 12), midi: 41, dur: 8, vel: 0.8 },
            { step: at(6, 0), midi: 32, dur: 12, vel: 0.92 },
            { step: at(6, 12), midi: 39, dur: 8, vel: 0.82 },
            { step: at(7, 0), midi: 31, dur: 10, vel: 0.92 },
            { step: at(7, 10), midi: 38, dur: 10, vel: 0.86 },
          ],
        },
        // Soaring tragic Violin chanting high above the flames
        {
          voice: 'violin',
          pan: -0.18,
          notes: [
            { step: at(0, 0), midi: 75, dur: 8, vel: 0.88 }, // Eb5
            { step: at(0, 8), midi: 80, dur: 6, vel: 0.92 }, // Ab5
            { step: at(0, 14), midi: 79, dur: 6, vel: 0.86 }, // G5
            { step: at(1, 0), midi: 77, dur: 8, vel: 0.9 }, // F5
            { step: at(1, 8), midi: 75, dur: 6, vel: 0.86 },
            { step: at(1, 14), midi: 72, dur: 6, vel: 0.84 },
            { step: at(2, 0), midi: 73, dur: 8, vel: 0.9 }, // Db5
            { step: at(2, 8), midi: 77, dur: 6, vel: 0.92 },
            { step: at(2, 14), midi: 75, dur: 6, vel: 0.86 },
            { step: at(3, 0), midi: 74, dur: 8, vel: 0.92 }, // D5
            { step: at(3, 8), midi: 71, dur: 12, vel: 0.9 }, // B4
            { step: at(4, 0), midi: 72, dur: 8, vel: 0.92 }, // C5
            { step: at(4, 8), midi: 75, dur: 6, vel: 0.94 }, // Eb5
            { step: at(4, 14), midi: 79, dur: 6, vel: 0.94 }, // G5
            { step: at(5, 0), midi: 77, dur: 8, vel: 0.92 }, // F5
            { step: at(5, 8), midi: 73, dur: 6, vel: 0.88 }, // Db5
            { step: at(5, 14), midi: 70, dur: 6, vel: 0.86 }, // Bb4
            { step: at(6, 0), midi: 72, dur: 8, vel: 0.92 }, // C5
            { step: at(6, 8), midi: 75, dur: 6, vel: 0.92 }, // Eb5
            { step: at(6, 14), midi: 79, dur: 6, vel: 0.94 }, // G5
            { step: at(7, 0), midi: 77, dur: 8, vel: 0.92 }, // F5
            { step: at(7, 8), midi: 74, dur: 12, vel: 0.9 }, // D5 -> fades into Cooling Slag!
          ],
        },
        // Warm mournful Cello counter-chant
        {
          voice: 'cello',
          pan: 0.22,
          notes: [
            { step: at(0, 0), midi: 60, dur: 12, vel: 0.78 },
            { step: at(0, 12), midi: 63, dur: 8, vel: 0.8 },
            { step: at(1, 0), midi: 60, dur: 12, vel: 0.78 },
            { step: at(1, 12), midi: 56, dur: 8, vel: 0.76 },
            { step: at(2, 0), midi: 56, dur: 12, vel: 0.8 },
            { step: at(2, 12), midi: 61, dur: 8, vel: 0.82 },
            { step: at(3, 0), midi: 59, dur: 12, vel: 0.82 },
            { step: at(3, 12), midi: 55, dur: 8, vel: 0.8 },
            { step: at(4, 0), midi: 60, dur: 12, vel: 0.82 },
            { step: at(4, 12), midi: 63, dur: 8, vel: 0.82 },
            { step: at(5, 0), midi: 61, dur: 12, vel: 0.82 },
            { step: at(5, 12), midi: 58, dur: 8, vel: 0.8 },
            { step: at(6, 0), midi: 60, dur: 12, vel: 0.84 },
            { step: at(6, 12), midi: 67, dur: 8, vel: 0.84 },
            { step: at(7, 0), midi: 62, dur: 10, vel: 0.84 },
            { step: at(7, 10), midi: 59, dur: 10, vel: 0.84 },
          ],
        },
        // Deep solemn War-Trombone punctuations on Bars 3 & 7
        {
          voice: 'warTrombone',
          pan: -0.1,
          notes: [
            { step: at(3, 0), midi: 55, dur: 10, vel: 0.84 },
            { step: at(3, 10), midi: 59, dur: 10, vel: 0.88 },
            { step: at(7, 0), midi: 55, dur: 10, vel: 0.88 },
            { step: at(7, 10), midi: 59, dur: 10, vel: 0.9 },
          ],
        },
      ],
      drums:
        'B...........M...X...' +
        '............M...X.P.' +
        'B...........M...X...' +
        '........M...M...X.P.' +
        'B...........M...X...' +
        '............M...X.P.' +
        'B...........M...X...' +
        '........M...M...C.P.',
      drumsMinIntensity: 0,
      drumsGain: 0.8,
      combatDrums:
        'T.......S...T.t.S...' +
        'T..t....S...T.t.S.h.' +
        'T.......S...T.t.S...' +
        'T..t..T.S.ttT.t.S.SS' +
        'T.......S...T.t.S...' +
        'T..t....S...T.t.S.h.' +
        'T.......S...T.t.S...' +
        'T..t..T.S.ttT.ttS.SS',
      combatDrumsGain: 0.86,
    },

    // =========================================================================
    // V. THE COOLING SLAG (Bars 29-32 | 4 bars | ~9.7s)
    // Smoldering volcanic haze: Steam Bellows ('P'), distant lonely Sledgehammer ('M'),
    // Bloom Synth heat-shimmer waves, Hurdy-Gurdy drone -> furious hammer buildup on Bar 32!
    // =========================================================================
    slag: {
      id: 'slag',
      label: 'V. THE COOLING SLAG',
      bars: 4,
      timpaniRoots: [37, 42, 36, 31],
      chords: [
        { step: at(0, 0), notes: [49, 56, 60, 65], dur: 20, vel: 0.56, voice: 'bloomSynth', pan: -0.34 }, // Dbmaj7 heat shimmer
        { step: at(1, 0), notes: [48, 54, 57, 63], dur: 20, vel: 0.58, voice: 'bloomSynth', pan: 0.34 }, // Gb°7
        { step: at(2, 0), notes: [43, 48, 55, 63], dur: 20, vel: 0.58, voice: 'choir' }, // Cm/G
        { step: at(3, 0), notes: [43, 50, 55, 59], dur: 20, vel: 0.7, voice: 'pipeOrgan' }, // G7 launch!
      ],
      layers: [
        // Grinding lone Hurdy-Gurdy drone rising out of the ashes
        {
          voice: 'hurdyGurdy',
          pan: 0.14,
          notes: [
            { step: at(0, 0), midi: 61, dur: 12, vel: 0.72 },
            { step: at(0, 12), midi: 60, dur: 8, vel: 0.68 },
            { step: at(1, 0), midi: 54, dur: 12, vel: 0.76 },
            { step: at(1, 12), midi: 60, dur: 8, vel: 0.74 },
            { step: at(2, 0), midi: 63, dur: 12, vel: 0.78 },
            { step: at(2, 12), midi: 67, dur: 8, vel: 0.82 },
            { step: at(3, 0), midi: 68, dur: 8, vel: 0.86 },
            { step: at(3, 8), midi: 67, dur: 6, vel: 0.88 },
            { step: at(3, 14), midi: 71, dur: 6, vel: 0.92 },
          ],
        },
        // Subterranean Forge-Drone waking back up across Bars 2-3!
        {
          voice: 'forgeDrone',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 37, dur: 16, vel: 0.72 },
            { step: at(1, 0), midi: 42, dur: 16, vel: 0.76 },
            { step: at(2, 0), midi: 36, dur: 8, vel: 0.84 },
            { step: at(2, 8), midi: 36, dur: 4, vel: 0.8 },
            { step: at(2, 12), midi: 43, dur: 8, vel: 0.86 },
            { step: at(3, 0), midi: 31, dur: 4, vel: 0.9 },
            { step: at(3, 4), midi: 31, dur: 4, vel: 0.9 },
            { step: at(3, 8), midi: 35, dur: 4, vel: 0.92 },
            { step: at(3, 12), midi: 38, dur: 4, vel: 0.94 },
            { step: at(3, 16), midi: 43, dur: 4, vel: 0.96 },
          ],
        },
        // Spooky high ember Celesta sparks drifting upward
        {
          voice: 'celesta',
          pan: -0.32,
          notes: [
            { step: at(0, 6), midi: 77, dur: 6, vel: 0.56 },
            { step: at(1, 6), midi: 78, dur: 6, vel: 0.58 },
            { step: at(2, 6), midi: 79, dur: 6, vel: 0.62 },
            { step: at(3, 6), midi: 83, dur: 6, vel: 0.7 },
          ],
        },
      ],
      drums:
        'D...........P.......' +
        'M...........X...P...' +
        'M.......X...M...X.P.' +
        'M...M...M.M.C.P.M.MM',
      drumsMinIntensity: 0,
      drumsGain: 0.84,
      combatDrums:
        'T...................' +
        'T...........t.......' +
        'T...t...T...S...t...' +
        'T.t.S.t.T.ttS.ttS.SS',
      combatDrumsGain: 0.86,
    },

    // =========================================================================
    // VI. CRUCIBLE OF DOOM & FURNACE RESET (Bars 33-40 | 8 bars | ~19.4s)
    // Unstoppable 5/4 full-ensemble doom apotheosis peaking on Bar 38-39, then
    // Bar 40 strips back cleanly to Forge-Drone + Iron Chains + Bellows slamming into Bar 1!
    // =========================================================================
    crucible: {
      id: 'crucible',
      label: 'VI. CRUCIBLE OF DOOM',
      bars: 8,
      timpaniRoots: [36, 37, 36, 42, 41, 37, 31, 36],
      chords: [
        { step: at(0, 0), notes: [48, 55, 60, 63], dur: 20, vel: 0.72, voice: 'pipeOrgan' },
        { step: at(0, 0), notes: [60, 63, 67, 72], dur: 20, vel: 0.56, voice: 'choir' },
        { step: at(1, 0), notes: [49, 56, 61, 65], dur: 20, vel: 0.72, voice: 'pipeOrgan' },
        { step: at(2, 0), notes: [48, 55, 60, 63], dur: 20, vel: 0.74, voice: 'pipeOrgan' },
        { step: at(3, 0), notes: [48, 54, 60, 66], dur: 20, vel: 0.76, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [41, 48, 53, 56], dur: 20, vel: 0.74, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [60, 65, 68, 72], dur: 20, vel: 0.58, voice: 'choir' },
        { step: at(5, 0), notes: [49, 53, 56, 61], dur: 20, vel: 0.76, voice: 'pipeOrgan' },
        { step: at(6, 0), notes: [43, 50, 55, 59], dur: 20, vel: 0.8, voice: 'pipeOrgan' },
        { step: at(6, 0), notes: [59, 62, 67, 74], dur: 20, vel: 0.62, voice: 'choir' },
        // Bar 40 (Bar 7): heavy C5 strike on Beats 1-2, then clears cleanly for Bar 1's slam!
        { step: at(7, 0), notes: [48, 55, 60], dur: 10, vel: 0.68, voice: 'pipeOrgan' },
      ],
      layers: [
        // Crushing Forge-Drone drives right across the Bar 40 -> Bar 1 seam!
        {
          voice: 'forgeDrone',
          pan: 0,
          notes: build54Pattern(
            [...FORGE_A_POOLS.slice(0, 6), FORGE_A_POOLS[7], INTRO_POOLS[0]],
            FORGE_RIFF_PAT,
            FORGE_RIFF_VEL,
            2,
          ),
        },
        // Roaring War-Trombone & Brass Horn apotheosis (Bars 0-6, resolving cleanly on Bar 7 Beat 1!)
        {
          voice: 'warTrombone',
          pan: -0.2,
          notes: [
            ...TROMBONE_FANFARE.filter((n) => n.step < at(6, 0)),
            { step: at(6, 0), midi: 55, dur: 6, vel: 0.96 },
            { step: at(6, 6), midi: 56, dur: 2, vel: 0.94 },
            { step: at(6, 8), midi: 59, dur: 6, vel: 0.96 },
            { step: at(6, 14), midi: 62, dur: 6, vel: 0.98 },
            { step: at(7, 0), midi: 48, dur: 10, vel: 0.94 }, // Final C3 resolve!
          ],
        },
        {
          voice: 'horn',
          pan: 0.22,
          notes: [
            { step: at(0, 0), midi: 72, dur: 8, vel: 0.94 },
            { step: at(0, 8), midi: 75, dur: 4, vel: 0.92 },
            { step: at(0, 12), midi: 78, dur: 8, vel: 0.94 }, // High Gb5!
            { step: at(1, 0), midi: 73, dur: 8, vel: 0.94 },
            { step: at(1, 8), midi: 77, dur: 4, vel: 0.92 },
            { step: at(1, 12), midi: 75, dur: 8, vel: 0.92 },
            { step: at(2, 0), midi: 79, dur: 8, vel: 0.96 }, // G5!
            { step: at(2, 8), midi: 80, dur: 4, vel: 0.94 },
            { step: at(2, 12), midi: 79, dur: 8, vel: 0.94 },
            { step: at(3, 0), midi: 78, dur: 8, vel: 0.96 },
            { step: at(3, 8), midi: 75, dur: 4, vel: 0.92 },
            { step: at(3, 12), midi: 72, dur: 8, vel: 0.92 },
            { step: at(4, 0), midi: 77, dur: 8, vel: 0.94 },
            { step: at(4, 8), midi: 80, dur: 4, vel: 0.96 }, // Ab5!
            { step: at(4, 12), midi: 79, dur: 8, vel: 0.94 },
            { step: at(5, 0), midi: 80, dur: 8, vel: 0.96 },
            { step: at(5, 8), midi: 77, dur: 4, vel: 0.94 },
            { step: at(5, 12), midi: 73, dur: 8, vel: 0.92 },
            { step: at(6, 0), midi: 74, dur: 8, vel: 0.96 },
            { step: at(6, 8), midi: 79, dur: 6, vel: 0.96 },
            { step: at(6, 14), midi: 83, dur: 6, vel: 0.98 }, // B5 peak!
            { step: at(7, 0), midi: 72, dur: 10, vel: 0.9 }, // C5 resolve!
          ],
        },
        {
          voice: 'hurdyGurdy',
          pan: 0.1,
          notes: HURDY_THEME_A.filter((n) => n.step < at(7, 0)),
        },
        {
          voice: 'clavinet',
          pan: 0.34,
          notes: build54Pattern(
            FORGE_A_POOLS.slice(0, 7).map((p) => p.map((n) => n + 24)),
            EMBER_SPARK_PAT,
            EMBER_SPARK_VEL,
            2,
          ),
        },
      ],
      drums:
        'M...X...M...X.P.M.X.' +
        'M...X...M..XX.P.M...' +
        'M...X...M...X.P.M.X.' +
        'M...X...M.M.X.P.M.X.' +
        'M...X...M...X.P.M.X.' +
        'M...X...M..XX.P.M...' +
        'M...X...M.M.X.P.M.MM' +
        'B.......X...M...X.P.',
      drumsMinIntensity: 0,
      drumsGain: 0.92,
      combatDrums:
        'T..t..T.S...T.t.S.h.' +
        'T..t..T.S..tT.t.S.hh' +
        'T..t..T.S...T.t.S.h.' +
        'T..t..T.S.ttT.t.S.SS' +
        'T..t..T.S...T.t.S.h.' +
        'T..t..T.S..tT.t.S.hh' +
        'T.tt..T.S.ttT.ttS.SS' +
        'T.......t...........',
      combatDrumsGain: 0.95,
    },
  },
};
