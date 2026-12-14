import { ChordEvent, ComposedTrack, NoteEvent } from '../types';

/** Helper: converts (bar 0-indexed, stepInBar 0..11 in 12/8 alien compound meter) to absolute section step. */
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
// SECRET TRACK B (v6.0): THE MIND-FLAYER DEEP — "CHOIR OF THE ELDER BRAIN"
// Key: F# Locrian / F# Phrygian Dominant (alien tritone C5 & eerie bII G4!)
// Meter: Hypnotic 12/8 Psionic Pulse (12 steps/bar) | 92 BPM | 40 Bars
// Sonic Palette: Wavering alien Theremin lead, dissonant Opera Choir & Cosmic Pad,
//   throbbing Void Sub neural heartbeat, Pulsar Arp synapse firings, Celesta brine chimes,
//   Astral Z-pulses & eerie Woodblock synapse ticks!
// =========================================================================

const SYNAPSE_PAT = [0, 3, 1, 4, 2, 0, 3, 4, 1, 2, 4, 3];
const SYNAPSE_VEL = [0.78, 0.56, 0.64, 0.82, 0.58, 0.72, 0.66, 0.84, 0.6, 0.68, 0.8, 0.54];

const CHIME_PAT = [4, -1, -1, 3, -1, -1, -1, 4, -1, 2, -1, -1];
const CHIME_VEL = [0.64, 0, 0, 0.54, 0, 0, 0, 0.68, 0, 0.5, 0, 0];

// F# Locrian / Alien Psionic pools: F#dim7 -> Gmaj7#11 -> Em9 -> Cmaj7b5 -> F#m(b5) -> G -> A#dim -> C#7b9
const VAT_POOLS: number[][] = [
  [54, 60, 63, 66, 72], // 0: F#dim7 (F#3 C4 D#4 F#4 C5 — iconic tritone!)
  [55, 61, 66, 71, 74], // 1: Gmaj7#11 (Phrygian bII shimmer!)
  [52, 59, 64, 66, 71], // 2: Em9
  [48, 54, 59, 64, 66], // 3: Cmaj7#11
  [54, 60, 64, 67, 72], // 4: F#m7b5
  [55, 62, 66, 71, 74], // 5: Gmaj7
];

const HIVE_POOLS: number[][] = [
  [54, 60, 66, 69, 72], // 0: F#dim
  [55, 62, 66, 71, 74], // 1: Gmaj7
  [52, 59, 64, 67, 71], // 2: Em
  [54, 61, 66, 70, 73], // 3: F#7 (Phrygian Dominant A#!)
  [55, 60, 64, 67, 72], // 4: C/G
  [54, 60, 63, 66, 72], // 5: F#dim7
  [50, 57, 62, 66, 69], // 6: Dmaj
  [49, 55, 61, 65, 68], // 7: C#7b5
];

// Neural Heartbeat Void-Sub Bass (12/8 double-thump like a giant Elder Brain pulsing in brine!)
const BRAIN_SUB_BASS: NoteEvent[] = [
  { step: at(0, 0), midi: 42, dur: 4, vel: 0.9 },
  { step: at(0, 4), midi: 42, dur: 2, vel: 0.68 },
  { step: at(0, 8), midi: 48, dur: 4, vel: 0.78 }, // Tritone C3!
  { step: at(1, 0), midi: 43, dur: 4, vel: 0.88 },
  { step: at(1, 4), midi: 43, dur: 2, vel: 0.66 },
  { step: at(1, 8), midi: 42, dur: 4, vel: 0.76 },
  { step: at(2, 0), midi: 40, dur: 4, vel: 0.86 },
  { step: at(2, 4), midi: 40, dur: 2, vel: 0.66 },
  { step: at(2, 8), midi: 47, dur: 4, vel: 0.74 },
  { step: at(3, 0), midi: 42, dur: 6, vel: 0.9 },
  { step: at(3, 6), midi: 46, dur: 6, vel: 0.82 }, // A#2!
  { step: at(4, 0), midi: 43, dur: 4, vel: 0.88 },
  { step: at(4, 4), midi: 43, dur: 2, vel: 0.68 },
  { step: at(4, 8), midi: 48, dur: 4, vel: 0.8 },
  { step: at(5, 0), midi: 42, dur: 4, vel: 0.9 },
  { step: at(5, 4), midi: 48, dur: 4, vel: 0.82 },
  { step: at(5, 8), midi: 45, dur: 4, vel: 0.78 },
  { step: at(6, 0), midi: 38, dur: 6, vel: 0.88 },
  { step: at(6, 6), midi: 42, dur: 6, vel: 0.8 },
  { step: at(7, 0), midi: 37, dur: 4, vel: 0.92 },
  { step: at(7, 4), midi: 43, dur: 4, vel: 0.84 },
  { step: at(7, 8), midi: 41, dur: 4, vel: 0.86 },
];

// Eerie Wavering Alien Theremin Lead (slow gliding tritone & half-step psychic motifs!)
const THEREMIN_LEAD: NoteEvent[] = [
  // Bar 0 (F#dim): F#5 -> G5 -> C6(tritone!) -> B5
  { step: at(0, 0), midi: 78, dur: 4, vel: 0.78 },
  { step: at(0, 4), midi: 79, dur: 2, vel: 0.84 },
  { step: at(0, 6), midi: 84, dur: 4, vel: 0.9 },
  { step: at(0, 10), midi: 83, dur: 2, vel: 0.76 },
  // Bar 1 (Gmaj7): B5 -> A5 -> G5 -> F#5
  { step: at(1, 0), midi: 83, dur: 5, vel: 0.84 },
  { step: at(1, 5), midi: 81, dur: 2, vel: 0.76 },
  { step: at(1, 7), midi: 79, dur: 2, vel: 0.78 },
  { step: at(1, 9), midi: 78, dur: 3, vel: 0.8 },
  // Bar 2 (Em): G5 -> B5 -> E5 -> F#5
  { step: at(2, 0), midi: 79, dur: 4, vel: 0.8 },
  { step: at(2, 4), midi: 83, dur: 4, vel: 0.86 },
  { step: at(2, 8), midi: 76, dur: 4, vel: 0.76 },
  // Bar 3 (F#7): A#5 (exotic Phrygian Dominant!) -> G5 -> F#5
  { step: at(3, 0), midi: 82, dur: 6, vel: 0.9 },
  { step: at(3, 6), midi: 79, dur: 3, vel: 0.82 },
  { step: at(3, 9), midi: 78, dur: 3, vel: 0.8 },
  // Bar 4 (C/G): C6 -> B5 -> G5 -> E5
  { step: at(4, 0), midi: 84, dur: 5, vel: 0.88 },
  { step: at(4, 5), midi: 83, dur: 2, vel: 0.8 },
  { step: at(4, 7), midi: 79, dur: 3, vel: 0.78 },
  { step: at(4, 10), midi: 76, dur: 2, vel: 0.74 },
  // Bar 5 (F#dim7): F#5 -> A5 -> C6 -> Eb6!
  { step: at(5, 0), midi: 78, dur: 3, vel: 0.82 },
  { step: at(5, 3), midi: 81, dur: 3, vel: 0.86 },
  { step: at(5, 6), midi: 84, dur: 3, vel: 0.9 },
  { step: at(5, 9), midi: 87, dur: 3, vel: 0.92 },
  // Bar 6 (Dmaj): D6 -> A5 -> F#5
  { step: at(6, 0), midi: 86, dur: 6, vel: 0.88 },
  { step: at(6, 6), midi: 81, dur: 3, vel: 0.82 },
  { step: at(6, 9), midi: 78, dur: 3, vel: 0.8 },
  // Bar 7 (C#7b5): G5 -> F5(E#5) -> G5 -> F#5
  { step: at(7, 0), midi: 79, dur: 5, vel: 0.88 },
  { step: at(7, 5), midi: 77, dur: 4, vel: 0.84 },
  { step: at(7, 9), midi: 79, dur: 3, vel: 0.82 },
];

const HIVE_CHOIR_CHORDS: ChordEvent[] = [
  { step: at(0, 0), notes: [54, 60, 66, 69], dur: 12, vel: 0.56, voice: 'operaChoir' },
  { step: at(1, 0), notes: [55, 62, 66, 71], dur: 12, vel: 0.58, voice: 'operaChoir' },
  { step: at(2, 0), notes: [52, 59, 64, 67], dur: 12, vel: 0.54, voice: 'operaChoir' },
  { step: at(3, 0), notes: [54, 61, 66, 70], dur: 12, vel: 0.62, voice: 'operaChoir' },
  { step: at(4, 0), notes: [55, 60, 64, 67], dur: 12, vel: 0.58, voice: 'operaChoir' },
  { step: at(5, 0), notes: [54, 60, 63, 66], dur: 12, vel: 0.62, voice: 'operaChoir' },
  { step: at(6, 0), notes: [50, 57, 62, 66], dur: 12, vel: 0.6, voice: 'operaChoir' },
  { step: at(7, 0), notes: [49, 55, 61, 65], dur: 12, vel: 0.66, voice: 'operaChoir' },
];

const VAT_PAD_CHORDS: ChordEvent[] = [
  { step: at(0, 0), notes: [54, 60, 66, 72], dur: 12, vel: 0.52, voice: 'cosmicPad' },
  { step: at(1, 0), notes: [55, 61, 66, 71], dur: 12, vel: 0.54, voice: 'cosmicPad' },
  { step: at(2, 0), notes: [52, 59, 64, 66], dur: 12, vel: 0.5, voice: 'cosmicPad' },
  { step: at(3, 0), notes: [48, 54, 59, 64], dur: 12, vel: 0.54, voice: 'cosmicPad' },
  { step: at(4, 0), notes: [54, 60, 64, 67], dur: 12, vel: 0.54, voice: 'cosmicPad' },
  { step: at(5, 0), notes: [55, 62, 66, 71], dur: 12, vel: 0.56, voice: 'cosmicPad' },
];

export const MINDFLAYER_DEEP_TRACK: ComposedTrack = {
  id: 'mindflayer_deep',
  title: 'CHOIR OF THE ELDER BRAIN',
  subtitle: 'Secret Floor · 12/8 F# Locrian Alien Illithid Psionic Choir',
  bpm: 92,
  stepsPerBar: 12,
  swing: 0.02,
  arrangement: ['vat', 'synapse', 'spiral', 'overdrive', 'synapse'],
  loopStartIndex: 1,
  sections: {
    vat: {
      id: 'vat',
      label: 'I. Brine Vat Awakening',
      bars: 6,
      timpaniRoots: [42, 43, 40, 36, 42, 43],
      chords: VAT_PAD_CHORDS,
      layers: [
        { voice: 'celesta', pan: 0.32, notes: buildPattern(VAT_POOLS, CHIME_PAT, CHIME_VEL, 3) },
        { voice: 'waterDrop', pan: -0.35, notes: buildPattern(VAT_POOLS, CHIME_PAT, CHIME_VEL, 2) },
      ],
      drums: 'Z.....w.....' + '......w..k..' + 'Z.....w.....' + '......w..k..' + 'Z.....w.....' + 'D.....w..k..',
      drumsMinIntensity: 0,
      drumsGain: 0.48,
      combatDrums: 'T...w.t...w.'.repeat(6),
      combatDrumsGain: 0.68,
    },
    synapse: {
      id: 'synapse',
      label: 'II. Synapse Resonance',
      bars: 8,
      timpaniRoots: [42, 43, 40, 42, 43, 42, 38, 37],
      chords: HIVE_CHOIR_CHORDS,
      layers: [
        { voice: 'voidSub', pan: 0, notes: BRAIN_SUB_BASS },
        { voice: 'pulsarArp', pan: -0.34, notes: buildPattern(HIVE_POOLS, SYNAPSE_PAT, SYNAPSE_VEL, 1) },
        { voice: 'celesta', pan: 0.36, notes: buildPattern(HIVE_POOLS, CHIME_PAT, CHIME_VEL, 2) },
        { voice: 'theremin', pan: 0.12, notes: THEREMIN_LEAD },
      ],
      drums: 'Z..w..W..k..'.repeat(4) + 'Z..w..T..k..' + 'W..w..Z..k..' + 'Z..w..W..k..' + 'T..w..S..k..',
      drumsMinIntensity: 0,
      drumsGain: 0.56,
      combatDrums: 'T..k.wS..t.w'.repeat(8),
      combatDrumsGain: 0.76,
    },
    spiral: {
      id: 'spiral',
      label: 'III. Hive-Mind Spiral',
      bars: 8,
      timpaniRoots: [42, 43, 40, 42, 43, 42, 38, 37],
      chords: [
        { step: at(0, 0), notes: [54, 60, 66, 72], dur: 24, vel: 0.54, voice: 'cosmicPad' },
        { step: at(2, 0), notes: [52, 59, 64, 71], dur: 24, vel: 0.54, voice: 'cosmicPad' },
        { step: at(4, 0), notes: [55, 60, 64, 72], dur: 24, vel: 0.58, voice: 'cosmicPad' },
        { step: at(6, 0), notes: [50, 57, 62, 66], dur: 12, vel: 0.58, voice: 'cosmicPad' },
        { step: at(7, 0), notes: [49, 55, 61, 65], dur: 12, vel: 0.64, voice: 'cosmicPad' },
      ],
      layers: [
        { voice: 'voidSub', pan: 0, notes: BRAIN_SUB_BASS },
        { voice: 'pulsarArp', pan: -0.35, notes: buildPattern(HIVE_POOLS, SYNAPSE_PAT, SYNAPSE_VEL, 1) },
        { voice: 'glassHarp', pan: 0.3, notes: buildPattern(HIVE_POOLS, CHIME_PAT, CHIME_VEL, 3) },
        { voice: 'theremin', pan: -0.1, minIntensity: 0.2, notes: THEREMIN_LEAD },
      ],
      drums: 'Z..w..t..w..' + 'D..w..k..w..' + 'Z..w..t..w..' + 'W..k..S..w..' + 'Z..w..t..w..' + 'D..w..k..w..' + 'Z..t..W..k..' + 'T..t..S..Z..',
      drumsMinIntensity: 0,
      drumsGain: 0.6,
      combatDrums: 'G..w.kS..G.w'.repeat(8),
      combatDrumsGain: 0.8,
    },
    overdrive: {
      id: 'overdrive',
      label: 'IV. Elder Brain Overdrive',
      bars: 8,
      timpaniRoots: [42, 43, 40, 42, 43, 42, 38, 37],
      chords: HIVE_CHOIR_CHORDS,
      layers: [
        { voice: 'voidSub', pan: 0, notes: BRAIN_SUB_BASS },
        { voice: 'pulsarArp', pan: -0.38, notes: buildPattern(HIVE_POOLS, SYNAPSE_PAT, SYNAPSE_VEL, 1) },
        { voice: 'theremin', pan: 0.14, notes: THEREMIN_LEAD },
        { voice: 'celesta', pan: 0.36, minIntensity: 0.1, notes: buildPattern(HIVE_POOLS, SYNAPSE_PAT, SYNAPSE_VEL, 1) },
      ],
      drums: 'Z..w.kT..w.k' + 'G..w.kS..t.w' + 'Z..w.kT..w.k' + 'G..w.kS..t.w' + 'Z..w.kT..w.k' + 'G..w.kS..t.w' + 'Z..t.kT..S.w' + 'G.wT.wS.TS.C',
      drumsMinIntensity: 0,
      drumsGain: 0.74,
      combatDrums: 'G..k.tS..G.k'.repeat(8),
      combatDrumsGain: 0.86,
    },
  },
};
