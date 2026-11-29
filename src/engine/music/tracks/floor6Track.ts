import { ChordEvent, ComposedTrack, NoteEvent } from '../types';

/** Helper: converts (bar 0-indexed, stepInBar 0..15) to absolute section step. */
function at(bar: number, step: number): number {
  return bar * 16 + step;
}

/**
 * Generates an organic polyrhythmic pattern across per-bar chord note pools.
 * Pool = [root, b2Or3rd, third, tritoneOr5th, highColor].
 */
function buildSporePattern(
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
        vel: velPattern[s] ?? 0.68,
      });
    }
  }
  return out;
}

// =========================================================================
// TRACK #7: DEPTH VI — THE MYCELIAL ABYSS ("ROOTS OF THE SPORES")
// Key: A Phrygian / Psychedelic Hungarian Minor (A Bb C D# E F G/G#)
// Meter: Swung Polyrhythmic Subterranean Trance (4/4, swing: 0.08) | 98 BPM | 40 Bars (~1:38 loop)
// Sonic Identity (Hallucinogenic Bioluminescent Fungal Acid-Tribal Trance!):
//   - Interlocking stereo Kalimba 3-over-4 polyrhythms, Elastic Squelchy Acid Spore-Bass,
//     Wavering Psychedelic Theremin siren, Talking Log-Drums ('O'), Mushroom Bongos ('o'),
//     Breathing Bloom Synths, Woody Bass Clarinet, Bone-Marimba & Spore Water-Drops!
// =========================================================================

// Left Kalimba: hypnotic 3-step polyrhythmic cycle (0, 3, 6, 9, 12, 15!)
const KALIMBA_L_PAT = [0, -1, -1, 2, -1, -1, 3, -1, -1, 4, -1, -1, 2, -1, -1, 1];
const KALIMBA_L_VEL = [0.86, 0, 0, 0.72, 0, 0, 0.8, 0, 0, 0.84, 0, 0, 0.7, 0, 0, 0.66];

// Right Kalimba: interlocking off-beat echo weaving between Left Kalimba's gaps!
const KALIMBA_R_PAT = [-1, -1, 4, -1, 1, -1, -1, 3, -1, -1, 2, -1, -1, 4, 3, -1];
const KALIMBA_R_VEL = [0, 0, 0.72, 0, 0.64, 0, 0, 0.76, 0, 0, 0.68, 0, 0, 0.8, 0.66, 0];

// Frantic Combat Bone-Marimba spore-swarm polyrhythm!
const SWARM_MARIMBA_PAT = [0, 3, 2, 4, 1, 3, 4, 2, 0, 4, 3, 2, 4, 1, 3, 2];
const SWARM_MARIMBA_VEL = [
  0.74, 0.56, 0.68, 0.8, 0.58, 0.66, 0.78, 0.54,
  0.76, 0.82, 0.62, 0.58, 0.8, 0.56, 0.7, 0.6,
];

// Intro 4-bar pools: Am -> Bbmaj7 -> Am(add#4) -> E7(b9)
const INTRO_POOLS: number[][] = [
  [57, 60, 64, 67, 69], // 0: Am7
  [58, 62, 65, 69, 70], // 1: Bbmaj7 (Phrygian bII glow!)
  [57, 60, 63, 64, 69], // 2: Am(#4 / D# psychedelic glint!)
  [52, 56, 58, 64, 68], // 3: E7(b9)
];

// Main 8-bar Mycelial progression: Am -> Bbmaj7 -> Dm/F -> E7b9 -> Am -> D#°7 -> Fmaj7 -> E7
const MYCELIAL_A_POOLS: number[][] = [
  [57, 60, 64, 67, 69], // 0: Am7
  [58, 62, 65, 69, 70], // 1: Bbmaj7
  [53, 57, 62, 65, 69], // 2: Dm/F
  [52, 56, 58, 64, 68], // 3: E7(b9)
  [57, 60, 63, 64, 69], // 4: Am(Hungarian D#!)
  [51, 57, 60, 63, 69], // 5: D#°7 (alien psychedelic tritone!)
  [53, 57, 60, 64, 69], // 6: Fmaj7
  [52, 56, 59, 64, 68], // 7: E7
];

// Elastic, bouncy, squelchy acid Spore-Bass groove across the 8-bar Mycelial progression!
const SPORE_A_BASS: NoteEvent[] = [
  // Bar 0: Am
  { step: at(0, 0), midi: 33, dur: 3, vel: 0.92 },
  { step: at(0, 3), midi: 33, dur: 2, vel: 0.74 },
  { step: at(0, 6), midi: 40, dur: 2, vel: 0.82 },
  { step: at(0, 8), midi: 33, dur: 3, vel: 0.86 },
  { step: at(0, 11), midi: 34, dur: 2, vel: 0.8 }, // Bb1 rubbery slide!
  { step: at(0, 14), midi: 33, dur: 2, vel: 0.76 },
  // Bar 1: Bbmaj7
  { step: at(1, 0), midi: 34, dur: 3, vel: 0.92 },
  { step: at(1, 3), midi: 34, dur: 2, vel: 0.74 },
  { step: at(1, 6), midi: 41, dur: 2, vel: 0.82 },
  { step: at(1, 8), midi: 34, dur: 3, vel: 0.86 },
  { step: at(1, 11), midi: 38, dur: 2, vel: 0.78 },
  { step: at(1, 14), midi: 34, dur: 2, vel: 0.74 },
  // Bar 2: Dm/F
  { step: at(2, 0), midi: 41, dur: 3, vel: 0.9 },
  { step: at(2, 3), midi: 38, dur: 2, vel: 0.76 },
  { step: at(2, 6), midi: 45, dur: 2, vel: 0.82 },
  { step: at(2, 8), midi: 41, dur: 3, vel: 0.84 },
  { step: at(2, 11), midi: 38, dur: 2, vel: 0.78 },
  { step: at(2, 14), midi: 41, dur: 2, vel: 0.76 },
  // Bar 3: E7b9
  { step: at(3, 0), midi: 40, dur: 3, vel: 0.92 },
  { step: at(3, 3), midi: 40, dur: 2, vel: 0.78 },
  { step: at(3, 6), midi: 44, dur: 2, vel: 0.84 }, // G#2!
  { step: at(3, 8), midi: 40, dur: 3, vel: 0.88 },
  { step: at(3, 11), midi: 41, dur: 2, vel: 0.82 }, // F2 b9!
  { step: at(3, 14), midi: 40, dur: 2, vel: 0.8 },
  // Bar 4: Am (Hungarian)
  { step: at(4, 0), midi: 33, dur: 3, vel: 0.94 },
  { step: at(4, 3), midi: 33, dur: 2, vel: 0.76 },
  { step: at(4, 6), midi: 39, dur: 2, vel: 0.86 }, // D#2 psychedelic squelch!
  { step: at(4, 8), midi: 40, dur: 3, vel: 0.88 },
  { step: at(4, 11), midi: 36, dur: 2, vel: 0.78 },
  { step: at(4, 14), midi: 33, dur: 2, vel: 0.78 },
  // Bar 5: D#°7
  { step: at(5, 0), midi: 39, dur: 3, vel: 0.94 },
  { step: at(5, 3), midi: 39, dur: 2, vel: 0.78 },
  { step: at(5, 6), midi: 45, dur: 2, vel: 0.86 },
  { step: at(5, 8), midi: 39, dur: 3, vel: 0.88 },
  { step: at(5, 11), midi: 42, dur: 2, vel: 0.82 },
  { step: at(5, 14), midi: 39, dur: 2, vel: 0.78 },
  // Bar 6: Fmaj7
  { step: at(6, 0), midi: 41, dur: 3, vel: 0.92 },
  { step: at(6, 3), midi: 41, dur: 2, vel: 0.76 },
  { step: at(6, 6), midi: 45, dur: 2, vel: 0.84 },
  { step: at(6, 8), midi: 41, dur: 3, vel: 0.86 },
  { step: at(6, 11), midi: 40, dur: 2, vel: 0.8 },
  { step: at(6, 14), midi: 38, dur: 2, vel: 0.78 },
  // Bar 7: E7
  { step: at(7, 0), midi: 40, dur: 3, vel: 0.94 },
  { step: at(7, 3), midi: 40, dur: 2, vel: 0.8 },
  { step: at(7, 6), midi: 44, dur: 2, vel: 0.86 },
  { step: at(7, 8), midi: 40, dur: 2, vel: 0.88 },
  { step: at(7, 10), midi: 41, dur: 2, vel: 0.84 },
  { step: at(7, 12), midi: 44, dur: 2, vel: 0.86 },
  { step: at(7, 14), midi: 47, dur: 2, vel: 0.88 },
];

// Hallucinogenic wavering Theremin & Bass Clarinet Mycelial Leitmotif!
const MYCELIAL_LEAD_A: NoteEvent[] = [
  // Bar 0 (Am): E5 -> F5 -> D#5 -> E5 -> C5 (instant psychedelic Hungarian-Phrygian chill!)
  { step: at(0, 0), midi: 76, dur: 4, vel: 0.84 },
  { step: at(0, 4), midi: 77, dur: 2, vel: 0.82 },
  { step: at(0, 6), midi: 75, dur: 4, vel: 0.88 }, // D#5 eerie shimmer!
  { step: at(0, 10), midi: 76, dur: 3, vel: 0.84 },
  { step: at(0, 13), midi: 72, dur: 3, vel: 0.78 },
  // Bar 1 (Bbmaj7): D5(hold) -> Bb4 -> A4 -> F4
  { step: at(1, 0), midi: 74, dur: 6, vel: 0.86 },
  { step: at(1, 6), midi: 70, dur: 4, vel: 0.8 },
  { step: at(1, 10), midi: 69, dur: 3, vel: 0.78 },
  { step: at(1, 13), midi: 65, dur: 3, vel: 0.76 },
  // Bar 2 (Dm/F): A4 -> D5 -> F5(hold) -> E5 -> D5
  { step: at(2, 0), midi: 69, dur: 3, vel: 0.8 },
  { step: at(2, 3), midi: 74, dur: 3, vel: 0.84 },
  { step: at(2, 6), midi: 77, dur: 4, vel: 0.88 },
  { step: at(2, 10), midi: 76, dur: 3, vel: 0.82 },
  { step: at(2, 13), midi: 74, dur: 3, vel: 0.8 },
  // Bar 3 (E7b9): F5 -> E5 -> D5 -> B4 -> G#4 -> E5
  { step: at(3, 0), midi: 77, dur: 3, vel: 0.88 },
  { step: at(3, 3), midi: 76, dur: 3, vel: 0.84 },
  { step: at(3, 6), midi: 74, dur: 2, vel: 0.8 },
  { step: at(3, 8), midi: 71, dur: 2, vel: 0.78 },
  { step: at(3, 10), midi: 68, dur: 3, vel: 0.82 },
  { step: at(3, 13), midi: 76, dur: 3, vel: 0.86 },
  // Bar 4 (Am Hungarian): A5(hold) -> G#5 -> E5 -> D#5 -> E5
  { step: at(4, 0), midi: 81, dur: 5, vel: 0.92 },
  { step: at(4, 5), midi: 80, dur: 3, vel: 0.86 },
  { step: at(4, 8), midi: 76, dur: 3, vel: 0.84 },
  { step: at(4, 11), midi: 75, dur: 2, vel: 0.86 },
  { step: at(4, 13), midi: 76, dur: 3, vel: 0.84 },
  // Bar 5 (D#°7 alien tritone!): A5 -> F#5 -> D#5 -> C5
  { step: at(5, 0), midi: 81, dur: 4, vel: 0.92 },
  { step: at(5, 4), midi: 78, dur: 4, vel: 0.88 },
  { step: at(5, 8), midi: 75, dur: 4, vel: 0.88 },
  { step: at(5, 12), midi: 72, dur: 4, vel: 0.84 },
  // Bar 6 (Fmaj7): E5 -> C5 -> A4 -> C5 -> E5
  { step: at(6, 0), midi: 76, dur: 4, vel: 0.86 },
  { step: at(6, 4), midi: 72, dur: 4, vel: 0.82 },
  { step: at(6, 8), midi: 69, dur: 3, vel: 0.8 },
  { step: at(6, 11), midi: 72, dur: 2, vel: 0.82 },
  { step: at(6, 13), midi: 76, dur: 3, vel: 0.86 },
  // Bar 7 (E7): G#5(hold) -> F5 -> E5!
  { step: at(7, 0), midi: 80, dur: 6, vel: 0.92 },
  { step: at(7, 6), midi: 77, dur: 4, vel: 0.86 },
  { step: at(7, 10), midi: 76, dur: 6, vel: 0.84 },
];

// Section IV ("The Hive-Mind Trance") Gamelan-Psychedelic Bridge:
// Dm -> Ebmaj7 -> C#°7 -> Dm -> Bbmaj7 -> A7(b9) -> D#°7 -> E7
const HIVEMIND_POOLS: number[][] = [
  [50, 57, 62, 65, 69], // 0: Dm
  [51, 58, 62, 67, 70], // 1: Ebmaj7
  [49, 55, 58, 64, 67], // 2: C#°7
  [50, 57, 62, 65, 69], // 3: Dm
  [58, 62, 65, 69, 74], // 4: Bbmaj7
  [57, 61, 64, 67, 70], // 5: A7(b9)
  [51, 57, 60, 63, 69], // 6: D#°7
  [52, 56, 59, 64, 68], // 7: E7
];

const HIVEMIND_CHORDS: ChordEvent[] = [
  { step: at(0, 0), notes: [50, 57, 62, 65], dur: 16, vel: 0.5, voice: 'choir' },
  { step: at(1, 0), notes: [51, 58, 62, 67], dur: 16, vel: 0.54, voice: 'bloomSynth', pan: -0.34 },
  { step: at(2, 0), notes: [49, 55, 58, 64], dur: 16, vel: 0.56, voice: 'choir' },
  { step: at(3, 0), notes: [50, 57, 62, 65], dur: 16, vel: 0.52, voice: 'choir' },
  { step: at(4, 0), notes: [58, 62, 65, 69], dur: 16, vel: 0.56, voice: 'bloomSynth', pan: 0.34 },
  { step: at(5, 0), notes: [57, 61, 64, 70], dur: 16, vel: 0.58, voice: 'accordion' },
  { step: at(6, 0), notes: [51, 57, 60, 63], dur: 16, vel: 0.62, voice: 'choir' },
  { step: at(7, 0), notes: [52, 56, 59, 64], dur: 16, vel: 0.66, voice: 'choir' },
];

export const FLOOR6_TRACK: ComposedTrack = {
  id: 'floor6',
  title: 'ROOTS OF THE SPORES',
  subtitle: 'Depth VI: Mycelial Abyss — Swung Psychedelic Fungal Polyrhythm',
  bpm: 98,
  stepsPerBar: 16,
  swing: 0.08, // Lush, bouncing organic subterranean swing!
  arrangement: ['sporefall', 'pulse', 'canopy', 'hivemind', 'drift', 'overgrowth'],
  loopStartIndex: 0,
  sections: {
    // =========================================================================
    // I. SPOREFALL (Bars 1-4 | 4 bars | ~9.8s)
    // Stereo interlocking Kalimba 3-over-4 polyrhythms + Mushroom Hand-Drums + waking Spore-Bass
    // =========================================================================
    sporefall: {
      id: 'sporefall',
      label: 'I. SPOREFALL',
      bars: 4,
      timpaniRoots: [33, 34, 33, 40],
      chords: [
        { step: at(0, 0), notes: [57, 60, 64], dur: 16, vel: 0.38, voice: 'bloomSynth', pan: -0.3 },
        { step: at(2, 0), notes: [57, 63, 64], dur: 16, vel: 0.42, voice: 'bloomSynth', pan: 0.3 },
        { step: at(3, 0), notes: [52, 56, 58, 64], dur: 16, vel: 0.46, voice: 'choir' },
      ],
      layers: [
        {
          voice: 'kalimba',
          pan: -0.34,
          notes: buildSporePattern(INTRO_POOLS, KALIMBA_L_PAT, KALIMBA_L_VEL, 3),
        },
        {
          voice: 'kalimba',
          pan: 0.34,
          notes: buildSporePattern(INTRO_POOLS, KALIMBA_R_PAT, KALIMBA_R_VEL, 3),
        },
        // Rubbery Spore-Bass waking up from Bar 2 onward!
        {
          voice: 'sporeBass',
          pan: 0,
          notes: [
            { step: at(1, 0), midi: 34, dur: 4, vel: 0.82 },
            { step: at(1, 8), midi: 34, dur: 4, vel: 0.78 },
            { step: at(2, 0), midi: 33, dur: 3, vel: 0.88 },
            { step: at(2, 6), midi: 39, dur: 2, vel: 0.82 }, // D#2!
            { step: at(2, 8), midi: 40, dur: 4, vel: 0.84 },
            { step: at(3, 0), midi: 40, dur: 3, vel: 0.9 },
            { step: at(3, 6), midi: 41, dur: 2, vel: 0.84 },
            { step: at(3, 8), midi: 44, dur: 4, vel: 0.86 },
            { step: at(3, 12), midi: 40, dur: 4, vel: 0.88 },
          ],
        },
        // Adaptive Combat Bone-Marimba swarm right away during fights
        {
          voice: 'boneMarimba',
          pan: 0.24,
          minIntensity: 0.3,
          notes: buildSporePattern(INTRO_POOLS, SWARM_MARIMBA_PAT, SWARM_MARIMBA_VEL, 2),
        },
      ],
      drums:
        'O..o..h.O.o.w.o.' +
        'O..o..h.O.o.w.oh' +
        'O..o..h.O.o.w.o.' +
        'O..o.hW.O.ooW.o.',
      drumsMinIntensity: 0,
      drumsGain: 0.78,
      combatDrums:
        'T..h..t.S..h.t.h' +
        'T..h..t.S..h.t.H' +
        'T..h..t.S..h.t.h' +
        'T..t..S.T.ttS.SS',
      combatDrumsGain: 0.82,
    },

    // =========================================================================
    // II. MYCELIAL PULSE (Bars 5-12 | 8 bars | ~19.6s)
    // Elastic Spore-Bass trance + stereo Kalimbas + Woody Bass Clarinet & eerie Theremin!
    // =========================================================================
    pulse: {
      id: 'pulse',
      label: 'II. MYCELIAL PULSE',
      bars: 8,
      timpaniRoots: [33, 34, 41, 40, 33, 39, 41, 40],
      chords: [
        { step: at(0, 0), notes: [57, 60, 64], dur: 16, vel: 0.34, voice: 'choir' },
        { step: at(1, 0), notes: [58, 62, 65], dur: 16, vel: 0.36, voice: 'choir' },
        { step: at(4, 0), notes: [57, 60, 63, 64], dur: 16, vel: 0.42, voice: 'bloomSynth', pan: -0.32 },
        { step: at(5, 0), notes: [51, 57, 60, 63], dur: 16, vel: 0.44, voice: 'bloomSynth', pan: 0.32 },
      ],
      layers: [
        {
          voice: 'kalimba',
          pan: -0.36,
          notes: buildSporePattern(MYCELIAL_A_POOLS, KALIMBA_L_PAT, KALIMBA_L_VEL, 3),
        },
        {
          voice: 'kalimba',
          pan: 0.36,
          notes: buildSporePattern(MYCELIAL_A_POOLS, KALIMBA_R_PAT, KALIMBA_R_VEL, 3),
        },
        {
          voice: 'sporeBass',
          pan: 0,
          notes: SPORE_A_BASS,
        },
        // Woody Bass Clarinet sings Bars 0-3 (octave lower for warm subterranean body!)
        {
          voice: 'bassClarinet',
          pan: -0.14,
          notes: MYCELIAL_LEAD_A.filter((n) => n.step < at(4, 0)).map((n) => ({
            ...n,
            midi: n.midi - 12,
          })),
        },
        // Hallucinogenic wavering Theremin takes Bars 4-7 (soaring alien spore-siren!)
        {
          voice: 'theremin',
          pan: 0.18,
          notes: MYCELIAL_LEAD_A.filter((n) => n.step >= at(4, 0)),
        },
        // Adaptive Combat Layers: Bone-Marimba Swarm + Bio-Electric Tesla Sparks!
        {
          voice: 'boneMarimba',
          pan: 0.28,
          minIntensity: 0.25,
          notes: buildSporePattern(MYCELIAL_A_POOLS, SWARM_MARIMBA_PAT, SWARM_MARIMBA_VEL, 2),
        },
        {
          voice: 'teslaCoil',
          pan: -0.32,
          minIntensity: 0.45,
          notes: [
            { step: at(0, 6), midi: 75, dur: 2, vel: 0.64 },
            { step: at(1, 10), midi: 77, dur: 2, vel: 0.64 },
            { step: at(3, 6), midi: 80, dur: 2, vel: 0.68 },
            { step: at(5, 4), midi: 78, dur: 2, vel: 0.7 },
            { step: at(5, 10), midi: 75, dur: 2, vel: 0.68 },
            { step: at(7, 8), midi: 80, dur: 4, vel: 0.72 },
          ],
        },
      ],
      drums:
        'O..o..h.O.o.w.o.' +
        'O..o..h.O.o.w.oh' +
        'O..o..h.O.o.w.o.' +
        'O..o.hW.O.ooW.o.' +
        'O..o..h.O.o.w.o.' +
        'O..o..h.O.o.w.oh' +
        'O..o..h.O.o.w.o.' +
        'O.oo.hW.O.ooW.oo',
      drumsMinIntensity: 0,
      drumsGain: 0.82,
      combatDrums:
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T..hS..hT.t.S..h' +
        'T..hS..hT.t.S.tS' +
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T..hS..hT.t.S..h' +
        'T.t.S.t.T.ttS.SS',
      combatDrumsGain: 0.88,
    },

    // =========================================================================
    // III. BIOLUMINESCENT CANOPY (Bars 13-20 | 8 bars | ~19.6s)
    // Glowing psychedelic Bloom Synths + Full Theremin Lead + Bass Clarinet counter-voice + Water-Drop spores!
    // =========================================================================
    canopy: {
      id: 'canopy',
      label: 'III. BIOLUMINESCENT CANOPY',
      bars: 8,
      timpaniRoots: [33, 34, 41, 40, 33, 39, 41, 40],
      chords: [
        { step: at(0, 0), notes: [57, 60, 64, 67], dur: 16, vel: 0.52, voice: 'bloomSynth', pan: -0.3 },
        { step: at(1, 0), notes: [58, 62, 65, 69], dur: 16, vel: 0.54, voice: 'bloomSynth', pan: 0.3 },
        { step: at(2, 0), notes: [53, 57, 62, 65], dur: 16, vel: 0.52, voice: 'bloomSynth', pan: -0.25 },
        { step: at(3, 0), notes: [52, 56, 58, 64], dur: 16, vel: 0.56, voice: 'bloomSynth', pan: 0.25 },
        { step: at(4, 0), notes: [57, 60, 63, 64], dur: 16, vel: 0.58, voice: 'bloomSynth', pan: -0.32 },
        { step: at(5, 0), notes: [51, 57, 60, 63], dur: 16, vel: 0.6, voice: 'bloomSynth', pan: 0.32 },
        { step: at(6, 0), notes: [53, 57, 60, 64], dur: 16, vel: 0.58, voice: 'choir' },
        { step: at(7, 0), notes: [52, 56, 59, 64], dur: 16, vel: 0.62, voice: 'choir' },
      ],
      layers: [
        {
          voice: 'kalimba',
          pan: -0.38,
          notes: buildSporePattern(MYCELIAL_A_POOLS, KALIMBA_L_PAT, KALIMBA_L_VEL, 3),
        },
        {
          voice: 'boneMarimba',
          pan: 0.38,
          notes: buildSporePattern(MYCELIAL_A_POOLS, KALIMBA_R_PAT, KALIMBA_R_VEL, 2),
        },
        {
          voice: 'sporeBass',
          pan: 0,
          notes: SPORE_A_BASS,
        },
        // Full wavering psychedelic Theremin singing across the glowing canopy!
        {
          voice: 'theremin',
          pan: 0.14,
          notes: MYCELIAL_LEAD_A,
        },
        // Warm woody Bass Clarinet weaving dark counter-phrases underneath
        {
          voice: 'bassClarinet',
          pan: -0.2,
          notes: [
            { step: at(0, 0), midi: 57, dur: 8, vel: 0.76 },
            { step: at(0, 8), midi: 60, dur: 8, vel: 0.76 },
            { step: at(1, 0), midi: 58, dur: 8, vel: 0.78 },
            { step: at(1, 8), midi: 62, dur: 8, vel: 0.76 },
            { step: at(2, 0), midi: 62, dur: 8, vel: 0.78 },
            { step: at(2, 8), midi: 57, dur: 8, vel: 0.74 },
            { step: at(3, 0), midi: 56, dur: 8, vel: 0.8 },
            { step: at(3, 8), midi: 59, dur: 8, vel: 0.8 },
            { step: at(4, 0), midi: 60, dur: 8, vel: 0.8 },
            { step: at(4, 8), midi: 63, dur: 8, vel: 0.82 }, // D#4!
            { step: at(5, 0), midi: 63, dur: 8, vel: 0.82 },
            { step: at(5, 8), midi: 60, dur: 8, vel: 0.8 },
            { step: at(6, 0), midi: 60, dur: 8, vel: 0.8 },
            { step: at(6, 8), midi: 64, dur: 8, vel: 0.82 },
            { step: at(7, 0), midi: 64, dur: 8, vel: 0.82 },
            { step: at(7, 8), midi: 68, dur: 8, vel: 0.84 },
          ],
        },
        // Popping glowing spore Water-Drops scattered across the ceiling
        {
          voice: 'waterDrop',
          pan: 0.42,
          notes: [
            { step: at(0, 12), midi: 81, dur: 3, vel: 0.56 },
            { step: at(1, 12), midi: 82, dur: 3, vel: 0.58 },
            { step: at(3, 12), midi: 80, dur: 3, vel: 0.6 },
            { step: at(4, 12), midi: 87, dur: 3, vel: 0.62 },
            { step: at(6, 12), midi: 84, dur: 3, vel: 0.6 },
          ],
        },
      ],
      drums:
        'O..o..h.O.o.w.o.' +
        'O..o..h.O.o.w.oh' +
        'O..o..h.O.o.w.o.' +
        'O..o.hW.O.ooW.o.' +
        'O..o..h.O.o.w.o.' +
        'O..o..h.O.o.w.oh' +
        'O..o..h.O.o.w.o.' +
        'O.oo.hW.O.ooC.oo',
      drumsMinIntensity: 0,
      drumsGain: 0.84,
      combatDrums:
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T..hS..hT.t.S..h' +
        'T..hS..hT.t.S.tS' +
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T..hS..hT.t.S..h' +
        'T.t.S.t.T.ttS.SS',
      combatDrumsGain: 0.9,
    },

    // =========================================================================
    // IV. THE HIVE-MIND TRANCE (Bars 21-28 | 8 bars | ~19.6s)
    // Weird Gamelan-Psychedelic Ritual Bridge: Dm -> Ebmaj7 -> C#°7 -> Dm -> Bbmaj7 -> A7b9 -> D#°7 -> E7!
    // Swarming Kalimba + Bone-Marimba + Haunted Accordion & Theremin call-and-response!
    // =========================================================================
    hivemind: {
      id: 'hivemind',
      label: 'IV. THE HIVE-MIND TRANCE',
      bars: 8,
      timpaniRoots: [38, 39, 37, 38, 34, 33, 39, 40],
      chords: HIVEMIND_CHORDS,
      layers: [
        {
          voice: 'kalimba',
          pan: -0.34,
          notes: buildSporePattern(HIVEMIND_POOLS, KALIMBA_L_PAT, KALIMBA_L_VEL, 3),
        },
        {
          voice: 'boneMarimba',
          pan: 0.34,
          notes: buildSporePattern(HIVEMIND_POOLS, SWARM_MARIMBA_PAT, SWARM_MARIMBA_VEL, 2),
        },
        // Hypnotic creeping Spore-Bass walking across the weird Gamelan harmony
        {
          voice: 'sporeBass',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 38, dur: 4, vel: 0.92 },
            { step: at(0, 6), midi: 45, dur: 2, vel: 0.82 },
            { step: at(0, 8), midi: 38, dur: 4, vel: 0.86 },
            { step: at(0, 12), midi: 39, dur: 4, vel: 0.84 },
            { step: at(1, 0), midi: 39, dur: 4, vel: 0.94 },
            { step: at(1, 6), midi: 46, dur: 2, vel: 0.84 },
            { step: at(1, 8), midi: 39, dur: 4, vel: 0.88 },
            { step: at(1, 12), midi: 37, dur: 4, vel: 0.86 },
            { step: at(2, 0), midi: 37, dur: 4, vel: 0.94 },
            { step: at(2, 6), midi: 43, dur: 2, vel: 0.86 }, // Tritone G2!
            { step: at(2, 8), midi: 37, dur: 4, vel: 0.88 },
            { step: at(2, 12), midi: 40, dur: 4, vel: 0.86 },
            { step: at(3, 0), midi: 38, dur: 4, vel: 0.92 },
            { step: at(3, 6), midi: 45, dur: 2, vel: 0.84 },
            { step: at(3, 8), midi: 38, dur: 4, vel: 0.86 },
            { step: at(3, 12), midi: 36, dur: 4, vel: 0.82 },
            { step: at(4, 0), midi: 34, dur: 4, vel: 0.92 },
            { step: at(4, 6), midi: 41, dur: 2, vel: 0.82 },
            { step: at(4, 8), midi: 34, dur: 4, vel: 0.86 },
            { step: at(4, 12), midi: 34, dur: 4, vel: 0.84 },
            { step: at(5, 0), midi: 33, dur: 4, vel: 0.94 },
            { step: at(5, 6), midi: 37, dur: 2, vel: 0.84 },
            { step: at(5, 8), midi: 40, dur: 4, vel: 0.88 },
            { step: at(5, 12), midi: 34, dur: 4, vel: 0.86 }, // Bb1 b9!
            { step: at(6, 0), midi: 39, dur: 4, vel: 0.94 }, // D#2!
            { step: at(6, 6), midi: 45, dur: 2, vel: 0.88 },
            { step: at(6, 8), midi: 39, dur: 4, vel: 0.9 },
            { step: at(6, 12), midi: 42, dur: 4, vel: 0.88 },
            { step: at(7, 0), midi: 40, dur: 4, vel: 0.96 },
            { step: at(7, 4), midi: 44, dur: 4, vel: 0.88 },
            { step: at(7, 8), midi: 47, dur: 8, vel: 0.92 },
          ],
        },
        // Quirky Haunted Accordion leading Bars 0-1 & 4-5!
        {
          voice: 'accordion',
          pan: -0.22,
          notes: [
            { step: at(0, 0), midi: 74, dur: 4, vel: 0.84 },
            { step: at(0, 4), midi: 77, dur: 4, vel: 0.86 },
            { step: at(0, 8), midi: 76, dur: 4, vel: 0.82 },
            { step: at(0, 12), midi: 74, dur: 4, vel: 0.8 },
            { step: at(1, 0), midi: 75, dur: 6, vel: 0.88 }, // Eb5 bII!
            { step: at(1, 6), midi: 79, dur: 4, vel: 0.88 },
            { step: at(1, 10), midi: 74, dur: 6, vel: 0.84 },
            { step: at(4, 0), midi: 74, dur: 4, vel: 0.86 },
            { step: at(4, 4), midi: 77, dur: 4, vel: 0.88 },
            { step: at(4, 8), midi: 81, dur: 4, vel: 0.9 },
            { step: at(4, 12), midi: 77, dur: 4, vel: 0.84 },
            { step: at(5, 0), midi: 73, dur: 4, vel: 0.88 }, // C#5
            { step: at(5, 4), midi: 70, dur: 4, vel: 0.86 }, // Bb4 b9!
            { step: at(5, 8), midi: 76, dur: 8, vel: 0.88 },
          ],
        },
        // Eerie Theremin answering Bars 2-3 & 6-7!
        {
          voice: 'theremin',
          pan: 0.24,
          notes: [
            { step: at(2, 0), midi: 79, dur: 4, vel: 0.88 },
            { step: at(2, 4), midi: 76, dur: 4, vel: 0.86 },
            { step: at(2, 8), midi: 73, dur: 4, vel: 0.86 },
            { step: at(2, 12), midi: 70, dur: 4, vel: 0.84 },
            { step: at(3, 0), midi: 74, dur: 8, vel: 0.9 },
            { step: at(3, 8), midi: 77, dur: 8, vel: 0.88 },
            { step: at(6, 0), midi: 81, dur: 4, vel: 0.92 },
            { step: at(6, 4), midi: 78, dur: 4, vel: 0.9 },
            { step: at(6, 8), midi: 75, dur: 4, vel: 0.88 },
            { step: at(6, 12), midi: 72, dur: 4, vel: 0.86 },
            { step: at(7, 0), midi: 76, dur: 6, vel: 0.92 },
            { step: at(7, 6), midi: 80, dur: 10, vel: 0.94 }, // G#5 dissolves into Hallucination Drift!
          ],
        },
      ],
      drums:
        'O.oo.hW.O.oo.hW.' +
        'O.oo.hW.O.oo.hoh' +
        'O.oo.hW.O.oo.hW.' +
        'O.oo.hW.O.ooW.oo' +
        'O.oo.hW.O.oo.hW.' +
        'O.oo.hW.O.oo.hoh' +
        'O.oo.hW.O.oo.hW.' +
        'O.oo.hW.O.ooC.oo',
      drumsMinIntensity: 0,
      drumsGain: 0.86,
      combatDrums:
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T..hS..hT.t.S..h' +
        'T.t.S.t.T.ttS.SS' +
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T.t.S.t.T.t.S.t.' +
        'T.t.S.t.T.ttS.SS',
      combatDrumsGain: 0.92,
    },

    // =========================================================================
    // V. HALLUCINATION DRIFT (Bars 29-32 | 4 bars | ~9.8s)
    // Weightless toxic neon dreamscape: Subterranean Gong + Glass Harp + Bloom Synths
    // + Floating solo Theremin + Spore Water-Drops -> tribal drum buildup on Bar 32!
    // =========================================================================
    drift: {
      id: 'drift',
      label: 'V. HALLUCINATION DRIFT',
      bars: 4,
      timpaniRoots: [34, 33, 41, 40],
      chords: [
        { step: at(0, 0), notes: [58, 62, 65, 76], dur: 16, vel: 0.56, voice: 'glassHarp' }, // Bbmaj7#11 hallucinogenic!
        { step: at(1, 0), notes: [57, 60, 64, 71], dur: 16, vel: 0.54, voice: 'glassHarp' }, // Am9
        { step: at(2, 0), notes: [53, 57, 60, 71], dur: 16, vel: 0.58, voice: 'glassHarp' }, // Fmaj7#11
        { step: at(3, 0), notes: [52, 57, 59, 64], dur: 8, vel: 0.6, voice: 'choir' }, // E7sus4
        { step: at(3, 8), notes: [52, 56, 59, 64], dur: 8, vel: 0.68, voice: 'choir' }, // E7 resolve!
        { step: at(0, 2), notes: [65, 69, 76], dur: 14, vel: 0.5, voice: 'bloomSynth', pan: -0.36 },
        { step: at(2, 2), notes: [60, 64, 71], dur: 14, vel: 0.52, voice: 'bloomSynth', pan: 0.36 },
      ],
      layers: [
        // Floating solo Theremin whisper drifting through glowing spores
        {
          voice: 'theremin',
          pan: 0,
          notes: [
            { step: at(0, 2), midi: 81, dur: 6, vel: 0.72 },
            { step: at(0, 8), midi: 76, dur: 8, vel: 0.68 },
            { step: at(1, 2), midi: 75, dur: 6, vel: 0.72 }, // D#5!
            { step: at(1, 8), midi: 76, dur: 8, vel: 0.7 },
            { step: at(2, 2), midi: 83, dur: 6, vel: 0.76 }, // B5 (#11!)
            { step: at(2, 8), midi: 81, dur: 8, vel: 0.74 },
            { step: at(3, 0), midi: 80, dur: 8, vel: 0.8 },
            { step: at(3, 8), midi: 83, dur: 8, vel: 0.86 },
          ],
        },
        // Popping Water-Drop spores echoing across stereo cavern
        {
          voice: 'waterDrop',
          pan: 0.36,
          notes: [
            { step: at(0, 0), midi: 74, dur: 4, vel: 0.62 },
            { step: at(0, 6), midi: 77, dur: 4, vel: 0.58 },
            { step: at(0, 12), midi: 76, dur: 4, vel: 0.58 },
            { step: at(1, 0), midi: 72, dur: 4, vel: 0.62 },
            { step: at(1, 6), midi: 76, dur: 4, vel: 0.58 },
            { step: at(1, 12), midi: 71, dur: 4, vel: 0.58 },
            { step: at(2, 0), midi: 72, dur: 4, vel: 0.64 },
            { step: at(2, 6), midi: 77, dur: 4, vel: 0.62 },
            { step: at(2, 12), midi: 79, dur: 4, vel: 0.62 },
          ],
        },
        // Deep sustained Spore-Bass rising smoothly into Overgrowth!
        {
          voice: 'sporeBass',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 34, dur: 14, vel: 0.74 },
            { step: at(1, 0), midi: 33, dur: 14, vel: 0.76 },
            { step: at(2, 0), midi: 41, dur: 14, vel: 0.8 },
            { step: at(3, 0), midi: 40, dur: 8, vel: 0.86 },
            { step: at(3, 8), midi: 44, dur: 8, vel: 0.92 },
          ],
        },
      ],
      drums:
        'D...............' +
        '........o...w...' +
        'O...o...O...o.w.' +
        'O.ooO.ooC.ooO.OO',
      drumsMinIntensity: 0,
      drumsGain: 0.78,
      combatDrums:
        'T...............' +
        '........t.......' +
        'T...h...t...s...' +
        'T.t.S.t.T.ttS.SS',
      combatDrumsGain: 0.82,
    },

    // =========================================================================
    // VI. OVERGROWTH & REBIRTH (Bars 33-40 | 8 bars | ~19.6s)
    // Full-ecosystem bioluminescent trance climax, stripping back gracefully on Bar 40
    // to solo interlocking stereo Kalimbas + Talking Hand-Drums flowing straight into Bar 1!
    // =========================================================================
    overgrowth: {
      id: 'overgrowth',
      label: 'VI. OVERGROWTH & REBIRTH',
      bars: 8,
      timpaniRoots: [33, 34, 41, 39, 38, 34, 40, 33],
      chords: [
        { step: at(0, 0), notes: [57, 60, 64, 67], dur: 16, vel: 0.64, voice: 'bloomSynth', pan: -0.3 },
        { step: at(0, 0), notes: [57, 60, 64, 67], dur: 16, vel: 0.48, voice: 'choir' },
        { step: at(1, 0), notes: [58, 62, 65, 69], dur: 16, vel: 0.64, voice: 'bloomSynth', pan: 0.3 },
        { step: at(2, 0), notes: [53, 57, 60, 64], dur: 16, vel: 0.66, voice: 'choir' },
        { step: at(3, 0), notes: [51, 57, 60, 63], dur: 16, vel: 0.68, voice: 'bloomSynth', pan: -0.32 },
        { step: at(4, 0), notes: [50, 57, 62, 65], dur: 16, vel: 0.66, voice: 'choir' },
        { step: at(5, 0), notes: [58, 62, 65, 69], dur: 16, vel: 0.68, voice: 'bloomSynth', pan: 0.32 },
        { step: at(6, 0), notes: [52, 56, 58, 64], dur: 16, vel: 0.72, voice: 'choir' },
        // Bar 40 (Bar 7): gentle Am bloom fading into Bar 1's solo Kalimba sporefall!
        { step: at(7, 0), notes: [57, 60, 64], dur: 9, vel: 0.48, voice: 'bloomSynth', pan: 0 },
      ],
      layers: [
        // Stereo interlocking Kalimbas carry straight across the Bar 40 -> Bar 1 loop seam!
        {
          voice: 'kalimba',
          pan: -0.36,
          notes: buildSporePattern(
            [
              ...MYCELIAL_A_POOLS.slice(0, 2),
              [53, 57, 60, 64, 69], // Bar 2: Fmaj7
              [51, 57, 60, 63, 69], // Bar 3: D#°7
              [50, 57, 62, 65, 69], // Bar 4: Dm
              [58, 62, 65, 69, 70], // Bar 5: Bbmaj7
              [52, 56, 58, 64, 68], // Bar 6: E7b9
              [57, 60, 64, 67, 69], // Bar 7: Am -> seamless Bar 1!
            ],
            KALIMBA_L_PAT,
            KALIMBA_L_VEL,
            3,
          ),
        },
        {
          voice: 'kalimba',
          pan: 0.36,
          notes: buildSporePattern(
            [
              ...MYCELIAL_A_POOLS.slice(0, 2),
              [53, 57, 60, 64, 69],
              [51, 57, 60, 63, 69],
              [50, 57, 62, 65, 69],
              [58, 62, 65, 69, 70],
              [52, 56, 58, 64, 68],
              [57, 60, 64, 67, 69],
            ],
            KALIMBA_R_PAT,
            KALIMBA_R_VEL,
            3,
          ),
        },
        // Swarming Bone-Marimba through climax Bars 0-6
        {
          voice: 'boneMarimba',
          pan: 0.24,
          notes: buildSporePattern(
            [
              ...MYCELIAL_A_POOLS.slice(0, 2),
              [53, 57, 60, 64, 69],
              [51, 57, 60, 63, 69],
              [50, 57, 62, 65, 69],
              [58, 62, 65, 69, 70],
              [52, 56, 58, 64, 68],
            ],
            SWARM_MARIMBA_PAT,
            SWARM_MARIMBA_VEL,
            2,
          ),
        },
        // Elastic Spore-Bass driving Bars 0-6, resolving cleanly on Bar 7 Beat 1!
        {
          voice: 'sporeBass',
          pan: 0,
          notes: [
            ...SPORE_A_BASS.filter((n) => n.step < at(2, 0)),
            { step: at(2, 0), midi: 41, dur: 4, vel: 0.92 },
            { step: at(2, 6), midi: 45, dur: 2, vel: 0.84 },
            { step: at(2, 8), midi: 41, dur: 4, vel: 0.88 },
            { step: at(2, 12), midi: 40, dur: 4, vel: 0.84 },
            { step: at(3, 0), midi: 39, dur: 4, vel: 0.94 },
            { step: at(3, 6), midi: 45, dur: 2, vel: 0.88 },
            { step: at(3, 8), midi: 39, dur: 4, vel: 0.9 },
            { step: at(3, 12), midi: 42, dur: 4, vel: 0.86 },
            { step: at(4, 0), midi: 38, dur: 4, vel: 0.94 },
            { step: at(4, 6), midi: 45, dur: 2, vel: 0.84 },
            { step: at(4, 8), midi: 38, dur: 4, vel: 0.88 },
            { step: at(4, 12), midi: 36, dur: 4, vel: 0.84 },
            { step: at(5, 0), midi: 34, dur: 4, vel: 0.94 },
            { step: at(5, 6), midi: 41, dur: 2, vel: 0.86 },
            { step: at(5, 8), midi: 34, dur: 4, vel: 0.9 },
            { step: at(5, 12), midi: 38, dur: 4, vel: 0.86 },
            { step: at(6, 0), midi: 40, dur: 4, vel: 0.96 },
            { step: at(6, 4), midi: 41, dur: 4, vel: 0.9 },
            { step: at(6, 8), midi: 44, dur: 4, vel: 0.92 },
            { step: at(6, 12), midi: 47, dur: 4, vel: 0.94 },
            { step: at(7, 0), midi: 33, dur: 8, vel: 0.86 }, // Clean A1 resolve before Bar 1!
          ],
        },
        // Soaring Psychedelic Theremin peaking at C6 -> Bb5 -> A5!
        {
          voice: 'theremin',
          pan: 0.14,
          notes: [
            { step: at(0, 0), midi: 81, dur: 4, vel: 0.92 }, // A5
            { step: at(0, 4), midi: 84, dur: 4, vel: 0.94 }, // C6
            { step: at(0, 8), midi: 83, dur: 4, vel: 0.9 },
            { step: at(0, 12), midi: 81, dur: 4, vel: 0.88 },
            { step: at(1, 0), midi: 82, dur: 6, vel: 0.96 }, // Bb5 glowing peak!
            { step: at(1, 6), midi: 81, dur: 2, vel: 0.88 },
            { step: at(1, 8), midi: 77, dur: 8, vel: 0.9 },
            { step: at(2, 0), midi: 81, dur: 4, vel: 0.92 },
            { step: at(2, 4), midi: 84, dur: 4, vel: 0.96 }, // C6
            { step: at(2, 8), midi: 81, dur: 4, vel: 0.9 },
            { step: at(2, 12), midi: 76, dur: 4, vel: 0.88 },
            { step: at(3, 0), midi: 81, dur: 4, vel: 0.94 },
            { step: at(3, 4), midi: 78, dur: 4, vel: 0.92 },
            { step: at(3, 8), midi: 75, dur: 8, vel: 0.92 }, // D#5!
            { step: at(4, 0), midi: 77, dur: 6, vel: 0.92 },
            { step: at(4, 6), midi: 81, dur: 4, vel: 0.94 },
            { step: at(4, 10), midi: 77, dur: 6, vel: 0.9 },
            { step: at(5, 0), midi: 82, dur: 6, vel: 0.96 }, // Bb5!
            { step: at(5, 6), midi: 81, dur: 4, vel: 0.92 },
            { step: at(5, 10), midi: 77, dur: 6, vel: 0.9 },
            { step: at(6, 0), midi: 80, dur: 6, vel: 0.96 }, // G#5!
            { step: at(6, 6), midi: 77, dur: 4, vel: 0.92 },
            { step: at(6, 10), midi: 83, dur: 6, vel: 0.94 }, // B5!
            { step: at(7, 0), midi: 81, dur: 8, vel: 0.82 }, // A5 dissolves smoothly!
          ],
        },
        // Warm woody Bass Clarinet supporting climax Bars 0-6
        {
          voice: 'bassClarinet',
          pan: -0.2,
          notes: [
            { step: at(0, 0), midi: 64, dur: 8, vel: 0.82 },
            { step: at(0, 8), midi: 69, dur: 8, vel: 0.84 },
            { step: at(1, 0), midi: 70, dur: 8, vel: 0.86 },
            { step: at(1, 8), midi: 65, dur: 8, vel: 0.82 },
            { step: at(2, 0), midi: 64, dur: 8, vel: 0.84 },
            { step: at(2, 8), midi: 69, dur: 8, vel: 0.84 },
            { step: at(3, 0), midi: 63, dur: 8, vel: 0.86 },
            { step: at(3, 8), midi: 69, dur: 8, vel: 0.86 },
            { step: at(4, 0), midi: 65, dur: 8, vel: 0.86 },
            { step: at(4, 8), midi: 62, dur: 8, vel: 0.84 },
            { step: at(5, 0), midi: 65, dur: 8, vel: 0.88 },
            { step: at(5, 8), midi: 70, dur: 8, vel: 0.88 },
            { step: at(6, 0), midi: 68, dur: 8, vel: 0.9 },
            { step: at(6, 8), midi: 64, dur: 8, vel: 0.86 },
            { step: at(7, 0), midi: 69, dur: 8, vel: 0.78 },
          ],
        },
      ],
      drums:
        'O.oo.hW.O.oo.hW.' +
        'O.oo.hW.O.oo.hoh' +
        'O.oo.hW.O.oo.hW.' +
        'O.oo.hW.O.ooW.oo' +
        'O.oo.hW.O.oo.hW.' +
        'O.oo.hW.O.oo.hoh' +
        'O.oo.hW.O.ooW.oo' +
        'D..o..h.O.o.w.o.',
      drumsMinIntensity: 0,
      drumsGain: 0.86,
      combatDrums:
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T..hS..hT.t.S..h' +
        'T.t.S.t.T.ttS.SS' +
        'T..hS..hT.t.S..h' +
        'T..hS..hT..tS.hh' +
        'T.t.S.t.T.ttS.SS' +
        'T.......t.......',
      combatDrumsGain: 0.92,
    },
  },
};
