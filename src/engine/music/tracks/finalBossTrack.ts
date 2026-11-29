import { ChordEvent, ComposedTrack, NoteEvent } from '../types';

/** Helper: converts (bar 0-indexed, stepInBar 0..15) to absolute section step. */
function at(bar: number, step: number): number {
  return bar * 16 + step;
}

/**
 * Builds a 16-step symphonic-metal ostinato across per-bar chord pools.
 * Pool = [root, b2OrFifth, third, fifth, highPeak].
 */
function build16(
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
        vel: velPattern[s] ?? 0.78,
      });
    }
  }
  return out;
}

// =========================================================================
// TRACK #11: FINAL BOSS — XANATHOS & INTRO CUTSCENE ("APOTHEOSIS OF THE FIRST EYE")
// Key: D Minor / D Harmonic Minor / D Phrygian (Eb) / D Locrian (Ab tritone)
// Tempo: 136 BPM (+9 BPM = 145 BPM in Xanathos Phase 2/3!) | 64 Bars (~1:53 seamless loop)
// Intro Cutscene Sync (22.4s):
//   - Bars 1-4  (0:00 - 0:07): Throne Room Beat 1 -> Xanathos crashes through ceiling at ~5.8s!
//   - Bars 5-12 (0:07 - 0:21): Full Duel erupts at ~7.0s -> Death Beam at ~12.3s -> Chasm Fall!
// Full-Circle Leitmotif Clash:
//   - Xanathos's monstrous Dies-Irae / Tritone Opera Choir & War-Trombone theme
//   - vs. The Player's Title Screen Beholder Leitmotif reborn in blazing rebellion (III & VI)!
// =========================================================================

const CHUG_PAT = [0, 0, -1, 0, 1, 0, -1, 2, 0, 0, -1, 0, 3, 2, 1, 0];
const CHUG_VEL = [
  0.94, 0.72, 0, 0.76, 0.9, 0.7, 0, 0.88,
  0.92, 0.72, 0, 0.78, 0.94, 0.82, 0.84, 0.76,
];

const FURY_ARP_PAT = [0, 2, 3, 4, 3, 2, 3, 4, 0, 2, 3, 4, 4, 3, 2, 3];
const FURY_ARP_VEL = [
  0.84, 0.62, 0.72, 0.88, 0.66, 0.6, 0.7, 0.86,
  0.84, 0.64, 0.74, 0.9, 0.86, 0.66, 0.62, 0.74,
];

// Movement II ("Tyranny of Xanathos") 12-bar Imperial Assault Pools:
// Dm -> Eb -> Gm -> A7 -> Dm -> Ab°7(tritone beam!) -> Bb -> A7 -> Gm -> Eb -> C#°7 -> A7
const TYRANNY_POOLS: number[][] = [
  [50, 51, 53, 57, 62], // 0: Dm
  [51, 55, 58, 63, 67], // 1: Eb (imperial Phrygian bII)
  [43, 46, 50, 55, 58], // 2: Gm
  [45, 49, 52, 57, 61], // 3: A7
  [50, 51, 53, 57, 62], // 4: Dm
  [44, 50, 53, 59, 62], // 5: Ab°7 (Death-Beam tritone slam at ~12.3s!)
  [46, 50, 53, 58, 62], // 6: Bb
  [45, 49, 52, 57, 61], // 7: A7
  [43, 46, 50, 55, 58], // 8: Gm
  [51, 55, 58, 63, 67], // 9: Eb
  [49, 55, 58, 64, 67], // 10: C#°7
  [45, 49, 52, 57, 61], // 11: A7
];

// Movement III ("Gaze of the Usurped") 12-bar Rebellion Pools (Full-Circle Title Screen Leitmotif!):
// Dm -> Bb -> Gm -> A7 -> Dm -> Eb -> Gm/Bb -> A7 -> Bb -> C -> Dm -> A7
const REBELLION_POOLS: number[][] = [
  [50, 57, 62, 65, 69], // 0: Dm
  [46, 53, 58, 62, 65], // 1: Bb
  [43, 50, 55, 58, 62], // 2: Gm
  [45, 52, 57, 61, 64], // 3: A7
  [50, 57, 62, 65, 69], // 4: Dm
  [51, 58, 63, 67, 70], // 5: Eb
  [46, 55, 58, 62, 67], // 6: Gm/Bb
  [45, 52, 58, 61, 64], // 7: A7(b9)
  [46, 53, 58, 62, 65], // 8: Bb
  [48, 55, 60, 64, 67], // 9: C (heroic modal lift!)
  [50, 57, 62, 65, 69], // 10: Dm
  [45, 52, 57, 61, 64], // 11: A7
];

// Movement IV ("Shattered Reality") 12-bar Cosmic Nightmare Pools:
// Bbm -> Gb -> Ebm -> F7 -> Bbm -> B(bII!) -> E°7 -> F7 -> Gm -> Eb -> C#°7 -> A7
const ASTRAL_POOLS: number[][] = [
  [46, 53, 58, 61, 65], // 0: Bbm
  [42, 49, 54, 58, 61], // 1: Gb
  [51, 54, 58, 63, 66], // 2: Ebm
  [53, 57, 60, 65, 69], // 3: F7
  [46, 53, 58, 61, 65], // 4: Bbm
  [47, 54, 59, 63, 66], // 5: B (alien cosmic bII!)
  [52, 58, 61, 67, 70], // 6: E°7
  [53, 57, 60, 65, 69], // 7: F7
  [43, 50, 55, 58, 62], // 8: Gm
  [51, 58, 63, 67, 70], // 9: Eb
  [49, 55, 58, 64, 67], // 10: C#°7
  [45, 52, 57, 61, 64], // 11: A7
];

// The Player's Title Screen Beholder Leitmotif reborn in heroic Rebellion (Bars 17-28 & Finale!)
const HEROIC_TITLE_LEITMOTIF: NoteEvent[] = [
  // Bars 0-3: A4->D5->F5->E5 | D5->Bb4->A4->G4->F4 | G4->Bb4->D5->C5->Bb4 | A4->E4->A4->C#5->E5
  { step: at(0, 0), midi: 69, dur: 2, vel: 0.92 },
  { step: at(0, 2), midi: 74, dur: 6, vel: 0.96 },
  { step: at(0, 8), midi: 77, dur: 4, vel: 0.94 },
  { step: at(0, 12), midi: 76, dur: 4, vel: 0.92 },
  { step: at(1, 0), midi: 74, dur: 6, vel: 0.94 },
  { step: at(1, 6), midi: 70, dur: 2, vel: 0.88 },
  { step: at(1, 8), midi: 69, dur: 3, vel: 0.9 },
  { step: at(1, 11), midi: 67, dur: 2, vel: 0.86 },
  { step: at(1, 13), midi: 65, dur: 3, vel: 0.9 },
  { step: at(2, 0), midi: 67, dur: 2, vel: 0.9 },
  { step: at(2, 2), midi: 70, dur: 2, vel: 0.92 },
  { step: at(2, 4), midi: 74, dur: 6, vel: 0.96 },
  { step: at(2, 10), midi: 72, dur: 3, vel: 0.9 },
  { step: at(2, 13), midi: 70, dur: 3, vel: 0.88 },
  { step: at(3, 0), midi: 69, dur: 6, vel: 0.94 },
  { step: at(3, 6), midi: 64, dur: 2, vel: 0.86 },
  { step: at(3, 8), midi: 69, dur: 2, vel: 0.9 },
  { step: at(3, 10), midi: 73, dur: 3, vel: 0.94 },
  { step: at(3, 13), midi: 76, dur: 3, vel: 0.96 },
  // Bars 4-7: F5->E5->D5->A4 | Eb5->G5->F5->Eb5->D5 | Bb4->D5->G5->F5->D5 | C#5->E5->A5!
  { step: at(4, 0), midi: 77, dur: 6, vel: 0.96 },
  { step: at(4, 6), midi: 76, dur: 2, vel: 0.9 },
  { step: at(4, 8), midi: 74, dur: 4, vel: 0.94 },
  { step: at(4, 12), midi: 69, dur: 4, vel: 0.9 },
  { step: at(5, 0), midi: 75, dur: 6, vel: 0.98 },
  { step: at(5, 6), midi: 79, dur: 2, vel: 0.94 },
  { step: at(5, 8), midi: 77, dur: 3, vel: 0.92 },
  { step: at(5, 11), midi: 75, dur: 2, vel: 0.9 },
  { step: at(5, 13), midi: 74, dur: 3, vel: 0.9 },
  { step: at(6, 0), midi: 70, dur: 2, vel: 0.9 },
  { step: at(6, 2), midi: 74, dur: 2, vel: 0.92 },
  { step: at(6, 4), midi: 79, dur: 6, vel: 0.96 },
  { step: at(6, 10), midi: 77, dur: 3, vel: 0.92 },
  { step: at(6, 13), midi: 74, dur: 3, vel: 0.9 },
  { step: at(7, 0), midi: 73, dur: 6, vel: 0.96 },
  { step: at(7, 6), midi: 76, dur: 2, vel: 0.94 },
  { step: at(7, 8), midi: 81, dur: 8, vel: 0.98 },
  // Bars 8-11: Blazing triumphant Bb -> C -> Dm -> A7 extension!
  { step: at(8, 0), midi: 82, dur: 6, vel: 0.98 }, // Bb5!
  { step: at(8, 6), midi: 81, dur: 2, vel: 0.94 },
  { step: at(8, 8), midi: 77, dur: 8, vel: 0.94 },
  { step: at(9, 0), midi: 84, dur: 6, vel: 0.98 }, // C6!
  { step: at(9, 6), midi: 82, dur: 2, vel: 0.94 },
  { step: at(9, 8), midi: 79, dur: 8, vel: 0.94 },
  { step: at(10, 0), midi: 86, dur: 8, vel: 1.0 }, // D6 defiant roar!
  { step: at(10, 8), midi: 81, dur: 8, vel: 0.96 },
  { step: at(11, 0), midi: 85, dur: 8, vel: 0.98 }, // C#6!
  { step: at(11, 8), midi: 81, dur: 8, vel: 0.96 },
];

export const FINAL_BOSS_TRACK: ComposedTrack = {
  id: 'final_boss',
  title: 'APOTHEOSIS OF THE FIRST EYE',
  subtitle: 'Final Boss: Xanathos & Intro Cutscene — D Minor Operatic Cosmic-Metal Suite',
  bpm: 136,
  stepsPerBar: 16,
  swing: 0,
  arrangement: ['opening', 'tyranny', 'rebellion', 'astral', 'judgment', 'apotheosis'],
  loopStartIndex: 0,
  sections: {
    // =========================================================================
    // I. THE FIRST EYE OPENS (Bars 1-4 | 4 bars | ~7.1s — Synced to Intro Beat 1 -> Xanathos Crash!)
    // Tolling Cathedral Bells + Thunderous Opera Choir + Pipe Organ + Hammering Grand Piano!
    // =========================================================================
    opening: {
      id: 'opening',
      label: 'I. THE FIRST EYE OPENS',
      bars: 4,
      timpaniRoots: [38, 39, 44, 45],
      chords: [
        { step: at(0, 0), notes: [50, 57, 62, 65], dur: 16, vel: 0.84, voice: 'pipeOrgan' },
        { step: at(0, 0), notes: [50, 57, 62, 65], dur: 16, vel: 0.82, voice: 'operaChoir' },
        { step: at(1, 0), notes: [51, 58, 63, 67], dur: 16, vel: 0.86, voice: 'pipeOrgan' },
        { step: at(1, 0), notes: [51, 58, 63, 67], dur: 16, vel: 0.84, voice: 'operaChoir' },
        { step: at(2, 0), notes: [44, 50, 53, 59], dur: 16, vel: 0.88, voice: 'pipeOrgan' }, // Ab°7 terror!
        { step: at(2, 0), notes: [56, 62, 65, 71], dur: 16, vel: 0.86, voice: 'operaChoir' },
        { step: at(3, 0), notes: [45, 52, 57, 61], dur: 16, vel: 0.92, voice: 'pipeOrgan' },
        { step: at(3, 0), notes: [57, 61, 64, 69], dur: 16, vel: 0.9, voice: 'operaChoir' },
      ],
      layers: [
        // Hammering Cathedral Grand Piano doom arpeggios
        {
          voice: 'grandPiano',
          pan: -0.26,
          notes: build16(
            [
              [50, 57, 62, 65, 69],
              [51, 58, 63, 67, 70],
              [44, 50, 53, 59, 65],
              [45, 52, 57, 61, 64],
            ],
            FURY_ARP_PAT,
            FURY_ARP_VEL,
            2,
          ),
        },
        // Thunderous War-Trombone & Void-Sub foundation
        {
          voice: 'warTrombone',
          pan: 0.18,
          notes: [
            { step: at(0, 0), midi: 50, dur: 12, vel: 0.94 },
            { step: at(0, 12), midi: 57, dur: 4, vel: 0.9 },
            { step: at(1, 0), midi: 51, dur: 12, vel: 0.96 },
            { step: at(1, 12), midi: 58, dur: 4, vel: 0.92 },
            { step: at(2, 0), midi: 56, dur: 12, vel: 0.98 }, // Tritone Ab3!
            { step: at(2, 12), midi: 50, dur: 4, vel: 0.94 },
            { step: at(3, 0), midi: 45, dur: 8, vel: 0.98 },
            { step: at(3, 8), midi: 49, dur: 4, vel: 0.96 },
            { step: at(3, 12), midi: 52, dur: 4, vel: 1.0 },
          ],
        },
        {
          voice: 'forgeDrone',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 38, dur: 16, vel: 0.96 },
            { step: at(1, 0), midi: 39, dur: 16, vel: 0.96 },
            { step: at(2, 0), midi: 44, dur: 16, vel: 0.98 },
            { step: at(3, 0), midi: 45, dur: 16, vel: 1.0 },
          ],
        },
      ],
      drums:
        'B...T...M...T...' +
        'B...T...M...T.t.' +
        'B...T...M.M.T.t.' +
        'Z.G.S.G.TTTTSSSS',
      drumsMinIntensity: 0,
      drumsGain: 0.94,
      combatDrums:
        'C...G...S...G...' +
        'G...G...S...G.G.' +
        'C...G...S...G.G.' +
        'G.G.S.G.G.G.S.SS',
      combatDrumsGain: 0.88,
    },

    // =========================================================================
    // II. TYRANNY OF XANATHOS (Bars 5-16 | 12 bars | ~21.2s — Synced to Intro Duel & Death Beam!)
    // Monstrous Opera Choir stabs + Imperial Trumpet & War-Trombone Tyrant Motif + Shred Guitar!
    // =========================================================================
    tyranny: {
      id: 'tyranny',
      label: 'II. TYRANNY OF XANATHOS',
      bars: 12,
      timpaniRoots: [38, 39, 43, 45, 38, 44, 46, 45, 43, 39, 37, 45],
      chords: [
        // Percussive "O Fortuna"-style marcato Opera Choir stabs on Beats 1 & 3!
        { step: at(0, 0), notes: [50, 57, 62, 65], dur: 6, vel: 0.86, voice: 'operaChoir' },
        { step: at(0, 8), notes: [50, 57, 62, 65], dur: 6, vel: 0.82, voice: 'operaChoir' },
        { step: at(1, 0), notes: [51, 58, 63, 67], dur: 6, vel: 0.88, voice: 'operaChoir' },
        { step: at(1, 8), notes: [51, 58, 63, 67], dur: 6, vel: 0.84, voice: 'operaChoir' },
        { step: at(2, 0), notes: [55, 58, 62, 67], dur: 16, vel: 0.78, voice: 'operaChoir' },
        { step: at(3, 0), notes: [57, 61, 64, 69], dur: 16, vel: 0.84, voice: 'operaChoir' },
        { step: at(4, 0), notes: [50, 57, 62, 65], dur: 6, vel: 0.88, voice: 'operaChoir' },
        { step: at(4, 8), notes: [50, 57, 62, 65], dur: 6, vel: 0.84, voice: 'operaChoir' },
        // Bar 5 (~12.3s = Intro Death Beam!): MASSIVE Ab°7 tritone Pipe Organ + Opera Choir scream!
        { step: at(5, 0), notes: [44, 50, 53, 59], dur: 16, vel: 0.92, voice: 'pipeOrgan' },
        { step: at(5, 0), notes: [56, 62, 65, 71], dur: 16, vel: 0.92, voice: 'operaChoir' },
        { step: at(6, 0), notes: [46, 53, 58, 62], dur: 16, vel: 0.82, voice: 'pipeOrgan' },
        { step: at(7, 0), notes: [45, 52, 57, 61], dur: 16, vel: 0.86, voice: 'pipeOrgan' },
        { step: at(8, 0), notes: [55, 58, 62, 67], dur: 16, vel: 0.8, voice: 'operaChoir' },
        { step: at(9, 0), notes: [51, 58, 63, 67], dur: 16, vel: 0.84, voice: 'operaChoir' },
        { step: at(10, 0), notes: [49, 55, 58, 64], dur: 16, vel: 0.88, voice: 'pipeOrgan' },
        { step: at(11, 0), notes: [45, 52, 57, 61], dur: 16, vel: 0.92, voice: 'operaChoir' },
      ],
      layers: [
        {
          voice: 'shredGuitar',
          pan: -0.36,
          notes: build16(TYRANNY_POOLS, CHUG_PAT, CHUG_VEL, 1),
        },
        {
          voice: 'stringEnsemble',
          pan: 0.34,
          notes: build16(TYRANNY_POOLS.map((p) => p.map((n) => n + 12)), FURY_ARP_PAT, FURY_ARP_VEL, 1),
        },
        {
          voice: 'forgeDrone',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 38, dur: 16, vel: 0.96 },
            { step: at(1, 0), midi: 39, dur: 16, vel: 0.96 },
            { step: at(2, 0), midi: 43, dur: 16, vel: 0.94 },
            { step: at(3, 0), midi: 45, dur: 16, vel: 0.96 },
            { step: at(4, 0), midi: 38, dur: 16, vel: 0.96 },
            { step: at(5, 0), midi: 44, dur: 16, vel: 1.0 },
            { step: at(6, 0), midi: 46, dur: 16, vel: 0.96 },
            { step: at(7, 0), midi: 45, dur: 16, vel: 0.98 },
            { step: at(8, 0), midi: 43, dur: 16, vel: 0.94 },
            { step: at(9, 0), midi: 39, dur: 16, vel: 0.96 },
            { step: at(10, 0), midi: 37, dur: 16, vel: 0.98 },
            { step: at(11, 0), midi: 45, dur: 16, vel: 1.0 },
          ],
        },
        // Xanathos's Monstrous Imperial Trumpet Theme (Dies-Irae & Tritone dread!)
        {
          voice: 'imperialTrumpet',
          pan: 0.16,
          notes: [
            { step: at(0, 0), midi: 74, dur: 6, vel: 0.94 }, // D5
            { step: at(0, 6), midi: 75, dur: 2, vel: 0.92 }, // Eb5
            { step: at(0, 8), midi: 74, dur: 4, vel: 0.92 },
            { step: at(0, 12), midi: 69, dur: 4, vel: 0.88 },
            { step: at(1, 0), midi: 75, dur: 6, vel: 0.96 }, // Eb5
            { step: at(1, 6), midi: 79, dur: 2, vel: 0.94 }, // G5
            { step: at(1, 8), midi: 75, dur: 8, vel: 0.92 },
            { step: at(2, 0), midi: 74, dur: 4, vel: 0.92 },
            { step: at(2, 4), midi: 79, dur: 4, vel: 0.94 },
            { step: at(2, 8), midi: 82, dur: 8, vel: 0.96 }, // Bb5
            { step: at(3, 0), midi: 81, dur: 8, vel: 0.96 }, // A5
            { step: at(3, 8), midi: 73, dur: 8, vel: 0.94 }, // C#5!
            { step: at(4, 0), midi: 74, dur: 6, vel: 0.96 },
            { step: at(4, 6), midi: 77, dur: 2, vel: 0.94 },
            { step: at(4, 8), midi: 81, dur: 8, vel: 0.98 }, // A5
            { step: at(5, 0), midi: 80, dur: 8, vel: 1.0 }, // Ab5 DEATH BEAM TRITONE!
            { step: at(5, 8), midi: 77, dur: 4, vel: 0.94 },
            { step: at(5, 12), midi: 74, dur: 4, vel: 0.94 },
            { step: at(6, 0), midi: 82, dur: 8, vel: 0.96 },
            { step: at(6, 8), midi: 77, dur: 8, vel: 0.92 },
            { step: at(7, 0), midi: 76, dur: 8, vel: 0.96 },
            { step: at(7, 8), midi: 81, dur: 8, vel: 0.98 },
            { step: at(8, 0), midi: 82, dur: 6, vel: 0.96 },
            { step: at(8, 6), midi: 79, dur: 2, vel: 0.92 },
            { step: at(8, 8), midi: 74, dur: 8, vel: 0.92 },
            { step: at(9, 0), midi: 87, dur: 6, vel: 0.98 }, // Eb6!
            { step: at(9, 6), midi: 82, dur: 2, vel: 0.94 },
            { step: at(9, 8), midi: 79, dur: 8, vel: 0.94 },
            { step: at(10, 0), midi: 85, dur: 6, vel: 0.98 }, // C#6!
            { step: at(10, 6), midi: 82, dur: 2, vel: 0.94 },
            { step: at(10, 8), midi: 79, dur: 8, vel: 0.94 },
            { step: at(11, 0), midi: 81, dur: 8, vel: 0.98 },
            { step: at(11, 8), midi: 85, dur: 8, vel: 1.0 },
          ],
        },
      ],
      drums:
        'C.G.S.GGG.G.S.G.' +
        'G.G.S.GGG.G.S.GG' +
        'G.G.S.GGG.G.S.G.' +
        'G.G.S.GGT.t.S.SS' +
        'C.G.S.GGG.G.S.G.' +
        'Z.G.M.GGG.G.M.GG' +
        'G.G.S.GGG.G.S.G.' +
        'G.G.S.GGT.ttS.SS' +
        'C.G.S.GGG.G.S.G.' +
        'G.G.S.GGG.G.S.GG' +
        'M.G.S.GGG.G.S.G.' +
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
    // III. GAZE OF THE USURPED — HEROIC REBELLION (Bars 17-28 | 12 bars | ~21.2s)
    // THE PLAYER'S TITLE SCREEN LEITMOTIF REBORN IN BLAZING FULL-SYMPHONIC REBELLION!
    // =========================================================================
    rebellion: {
      id: 'rebellion',
      label: 'III. GAZE OF THE USURPED',
      bars: 12,
      timpaniRoots: [38, 34, 43, 45, 38, 39, 34, 45, 34, 36, 38, 45],
      chords: [
        { step: at(0, 0), notes: [50, 57, 62, 65], dur: 16, vel: 0.72, voice: 'stringEnsemble' },
        { step: at(1, 0), notes: [46, 53, 58, 62], dur: 16, vel: 0.72, voice: 'stringEnsemble' },
        { step: at(2, 0), notes: [43, 50, 55, 58], dur: 16, vel: 0.74, voice: 'stringEnsemble' },
        { step: at(3, 0), notes: [45, 52, 57, 61], dur: 16, vel: 0.78, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [50, 57, 62, 65], dur: 16, vel: 0.76, voice: 'stringEnsemble' },
        { step: at(5, 0), notes: [51, 58, 63, 67], dur: 16, vel: 0.8, voice: 'operaChoir' },
        { step: at(6, 0), notes: [46, 55, 58, 62], dur: 16, vel: 0.76, voice: 'stringEnsemble' },
        { step: at(7, 0), notes: [45, 52, 58, 61], dur: 16, vel: 0.82, voice: 'pipeOrgan' },
        { step: at(8, 0), notes: [46, 53, 58, 62], dur: 16, vel: 0.8, voice: 'operaChoir' },
        { step: at(9, 0), notes: [48, 55, 60, 64], dur: 16, vel: 0.84, voice: 'operaChoir' }, // Heroic C major lift!
        { step: at(10, 0), notes: [50, 57, 62, 65], dur: 16, vel: 0.86, voice: 'pipeOrgan' },
        { step: at(11, 0), notes: [45, 52, 57, 61], dur: 16, vel: 0.88, voice: 'operaChoir' },
      ],
      layers: [
        {
          voice: 'harpsichord',
          pan: 0.36,
          notes: build16(REBELLION_POOLS, FURY_ARP_PAT, FURY_ARP_VEL, 2),
        },
        {
          voice: 'shredGuitar',
          pan: -0.36,
          notes: build16(REBELLION_POOLS, CHUG_PAT, CHUG_VEL, 1),
        },
        {
          voice: 'forgeDrone',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 38, dur: 16, vel: 0.94 },
            { step: at(1, 0), midi: 34, dur: 16, vel: 0.94 },
            { step: at(2, 0), midi: 43, dur: 16, vel: 0.94 },
            { step: at(3, 0), midi: 45, dur: 16, vel: 0.96 },
            { step: at(4, 0), midi: 38, dur: 16, vel: 0.96 },
            { step: at(5, 0), midi: 39, dur: 16, vel: 0.96 },
            { step: at(6, 0), midi: 34, dur: 16, vel: 0.94 },
            { step: at(7, 0), midi: 45, dur: 16, vel: 0.98 },
            { step: at(8, 0), midi: 34, dur: 16, vel: 0.96 },
            { step: at(9, 0), midi: 36, dur: 16, vel: 0.98 },
            { step: at(10, 0), midi: 38, dur: 16, vel: 1.0 },
            { step: at(11, 0), midi: 45, dur: 16, vel: 1.0 },
          ],
        },
        // Soaring Violin + Imperial Trumpet singing the reborn Title Screen Beholder Leitmotif!
        {
          voice: 'violin',
          pan: -0.14,
          notes: HEROIC_TITLE_LEITMOTIF,
        },
        {
          voice: 'imperialTrumpet',
          pan: 0.16,
          notes: HEROIC_TITLE_LEITMOTIF.map((n) => ({ ...n, vel: (n.vel ?? 0.9) * 0.9 })),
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
        'G.G.S.GGT.ttC.SS',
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
    // IV. SHATTERED REALITY — COSMIC NIGHTMARE PHASE (Bars 29-40 | 12 bars | ~21.2s)
    // Xanathos tears space open: Cosmic Pads + Astral Pulses ('Z') + Grand Piano + Shred Guitar + Theremin!
    // =========================================================================
    astral: {
      id: 'astral',
      label: 'IV. SHATTERED REALITY',
      bars: 12,
      timpaniRoots: [34, 42, 39, 41, 34, 35, 40, 41, 43, 39, 37, 45],
      chords: [
        { step: at(0, 0), notes: [46, 53, 58, 61], dur: 16, vel: 0.72, voice: 'cosmicPad' },
        { step: at(1, 0), notes: [42, 49, 54, 58], dur: 16, vel: 0.72, voice: 'cosmicPad' },
        { step: at(2, 0), notes: [51, 54, 58, 63], dur: 16, vel: 0.74, voice: 'cosmicPad' },
        { step: at(3, 0), notes: [53, 57, 60, 65], dur: 16, vel: 0.78, voice: 'operaChoir' },
        { step: at(4, 0), notes: [46, 53, 58, 61], dur: 16, vel: 0.76, voice: 'cosmicPad' },
        { step: at(5, 0), notes: [47, 54, 59, 63], dur: 16, vel: 0.82, voice: 'cosmicPad' }, // Alien B major bII!
        { step: at(6, 0), notes: [52, 58, 61, 67], dur: 16, vel: 0.82, voice: 'operaChoir' }, // E°7!
        { step: at(7, 0), notes: [53, 57, 60, 65], dur: 16, vel: 0.84, voice: 'operaChoir' },
        { step: at(8, 0), notes: [43, 50, 55, 58], dur: 16, vel: 0.78, voice: 'cosmicPad' },
        { step: at(9, 0), notes: [51, 58, 63, 67], dur: 16, vel: 0.8, voice: 'cosmicPad' },
        { step: at(10, 0), notes: [49, 55, 58, 64], dur: 16, vel: 0.86, voice: 'operaChoir' },
        { step: at(11, 0), notes: [45, 52, 57, 61], dur: 16, vel: 0.9, voice: 'operaChoir' },
      ],
      layers: [
        {
          voice: 'grandPiano',
          pan: -0.34,
          notes: build16(ASTRAL_POOLS.map((p) => p.map((n) => n + 12)), FURY_ARP_PAT, FURY_ARP_VEL, 2),
        },
        {
          voice: 'pulsarArp',
          pan: 0.36,
          notes: build16(ASTRAL_POOLS.map((p) => p.map((n) => n + 12)), FURY_ARP_PAT, FURY_ARP_VEL, 2),
        },
        {
          voice: 'voidSub',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 34, dur: 16, vel: 0.96 },
            { step: at(1, 0), midi: 42, dur: 16, vel: 0.94 },
            { step: at(2, 0), midi: 39, dur: 16, vel: 0.94 },
            { step: at(3, 0), midi: 41, dur: 16, vel: 0.96 },
            { step: at(4, 0), midi: 34, dur: 16, vel: 0.96 },
            { step: at(5, 0), midi: 35, dur: 16, vel: 0.98 },
            { step: at(6, 0), midi: 40, dur: 16, vel: 0.98 },
            { step: at(7, 0), midi: 41, dur: 16, vel: 0.98 },
            { step: at(8, 0), midi: 43, dur: 16, vel: 0.96 },
            { step: at(9, 0), midi: 39, dur: 16, vel: 0.96 },
            { step: at(10, 0), midi: 37, dur: 16, vel: 0.98 },
            { step: at(11, 0), midi: 45, dur: 16, vel: 1.0 },
          ],
        },
        // Shred Guitar & Cosmic Theremin trading eldritch reality-rending solos!
        {
          voice: 'shredGuitar',
          pan: -0.18,
          notes: [
            { step: at(0, 0), midi: 70, dur: 4, vel: 0.94 },
            { step: at(0, 4), midi: 73, dur: 4, vel: 0.94 },
            { step: at(0, 8), midi: 77, dur: 8, vel: 0.96 },
            { step: at(1, 0), midi: 78, dur: 6, vel: 0.96 },
            { step: at(1, 6), midi: 77, dur: 2, vel: 0.9 },
            { step: at(1, 8), midi: 73, dur: 8, vel: 0.92 },
            { step: at(2, 0), midi: 75, dur: 4, vel: 0.94 },
            { step: at(2, 4), midi: 78, dur: 4, vel: 0.96 },
            { step: at(2, 8), midi: 82, dur: 8, vel: 0.98 },
            { step: at(3, 0), midi: 81, dur: 8, vel: 0.96 },
            { step: at(3, 8), midi: 77, dur: 8, vel: 0.94 },
            { step: at(8, 0), midi: 79, dur: 4, vel: 0.94 },
            { step: at(8, 4), midi: 82, dur: 4, vel: 0.96 },
            { step: at(8, 8), midi: 86, dur: 8, vel: 0.98 },
            { step: at(9, 0), midi: 87, dur: 8, vel: 0.98 },
            { step: at(9, 8), midi: 82, dur: 8, vel: 0.94 },
            { step: at(10, 0), midi: 85, dur: 4, vel: 0.98 },
            { step: at(10, 4), midi: 82, dur: 4, vel: 0.96 },
            { step: at(10, 8), midi: 79, dur: 4, vel: 0.94 },
            { step: at(10, 12), midi: 76, dur: 4, vel: 0.94 },
            { step: at(11, 0), midi: 81, dur: 16, vel: 0.98 },
          ],
        },
        {
          voice: 'theremin',
          pan: 0.22,
          notes: [
            { step: at(4, 0), midi: 82, dur: 8, vel: 0.88 },
            { step: at(4, 8), midi: 85, dur: 8, vel: 0.92 },
            { step: at(5, 0), midi: 83, dur: 8, vel: 0.94 }, // B5 alien beam!
            { step: at(5, 8), midi: 87, dur: 8, vel: 0.94 },
            { step: at(6, 0), midi: 88, dur: 8, vel: 0.96 },
            { step: at(6, 8), midi: 82, dur: 8, vel: 0.92 },
            { step: at(7, 0), midi: 81, dur: 16, vel: 0.94 },
          ],
        },
      ],
      drums:
        'Z.G.S.GGG.G.S.G.' +
        'G.G.S.GGG.G.S.GG' +
        'Z.G.S.GGG.G.S.G.' +
        'G.G.S.GGT.t.S.SS' +
        'Z.G.S.GGG.G.S.G.' +
        'G.G.M.GGG.G.M.GG' +
        'Z.G.S.GGG.G.S.G.' +
        'G.G.S.GGT.ttS.SS' +
        'Z.G.S.GGG.G.S.G.' +
        'G.G.S.GGG.G.S.GG' +
        'Z.G.M.GGG.G.S.G.' +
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
    // V. THE FINAL JUDGMENT (Bars 41-48 | 8 bars | ~14.1s)
    // Breath-catching Tragic Opera Interlude: Tolling Bells + Hammering Grand Piano
    // + Weeping Violin/Cello + Swelling Opera Choir -> Nuclear Crescendo on Bar 48!
    // =========================================================================
    judgment: {
      id: 'judgment',
      label: 'V. THE FINAL JUDGMENT',
      bars: 8,
      timpaniRoots: [39, 37, 38, 45, 34, 44, 38, 45],
      chords: [
        { step: at(0, 0), notes: [51, 58, 62, 67], dur: 16, vel: 0.64, voice: 'stringEnsemble' },
        { step: at(1, 0), notes: [49, 55, 58, 64], dur: 16, vel: 0.66, voice: 'stringEnsemble' },
        { step: at(2, 0), notes: [45, 50, 57, 65], dur: 16, vel: 0.68, voice: 'operaChoir' },
        { step: at(3, 0), notes: [45, 52, 57, 61], dur: 16, vel: 0.74, voice: 'operaChoir' },
        { step: at(4, 0), notes: [46, 53, 58, 62], dur: 16, vel: 0.76, voice: 'operaChoir' },
        { step: at(5, 0), notes: [44, 50, 53, 59], dur: 16, vel: 0.82, voice: 'operaChoir' },
        { step: at(6, 0), notes: [45, 50, 57, 65], dur: 16, vel: 0.86, voice: 'pipeOrgan' },
        { step: at(7, 0), notes: [45, 52, 57, 62], dur: 8, vel: 0.88, voice: 'pipeOrgan' },
        { step: at(7, 8), notes: [45, 52, 57, 61], dur: 8, vel: 0.96, voice: 'operaChoir' },
      ],
      layers: [
        // Dramatic solo Grand Piano arpeggios rising into hammering octaves on Bars 6-7
        {
          voice: 'grandPiano',
          pan: -0.22,
          notes: [
            { step: at(0, 0), midi: 51, dur: 6, vel: 0.84 },
            { step: at(0, 4), midi: 58, dur: 4, vel: 0.72 },
            { step: at(0, 8), midi: 62, dur: 4, vel: 0.76 },
            { step: at(0, 12), midi: 67, dur: 4, vel: 0.76 },
            { step: at(1, 0), midi: 49, dur: 6, vel: 0.84 },
            { step: at(1, 4), midi: 55, dur: 4, vel: 0.74 },
            { step: at(1, 8), midi: 58, dur: 4, vel: 0.78 },
            { step: at(1, 12), midi: 64, dur: 4, vel: 0.78 },
            { step: at(2, 0), midi: 45, dur: 6, vel: 0.86 },
            { step: at(2, 4), midi: 50, dur: 4, vel: 0.76 },
            { step: at(2, 8), midi: 57, dur: 4, vel: 0.8 },
            { step: at(2, 12), midi: 65, dur: 4, vel: 0.82 },
            { step: at(3, 0), midi: 45, dur: 6, vel: 0.88 },
            { step: at(3, 4), midi: 52, dur: 4, vel: 0.78 },
            { step: at(3, 8), midi: 57, dur: 4, vel: 0.84 },
            { step: at(3, 12), midi: 61, dur: 4, vel: 0.86 },
            { step: at(4, 0), midi: 46, dur: 4, vel: 0.9 },
            { step: at(4, 4), midi: 53, dur: 4, vel: 0.84 },
            { step: at(4, 8), midi: 58, dur: 4, vel: 0.88 },
            { step: at(4, 12), midi: 62, dur: 4, vel: 0.9 },
            { step: at(5, 0), midi: 44, dur: 4, vel: 0.92 },
            { step: at(5, 4), midi: 50, dur: 4, vel: 0.88 },
            { step: at(5, 8), midi: 56, dur: 4, vel: 0.92 },
            { step: at(5, 12), midi: 62, dur: 4, vel: 0.94 },
            { step: at(6, 0), midi: 50, dur: 4, vel: 0.94 },
            { step: at(6, 4), midi: 57, dur: 4, vel: 0.92 },
            { step: at(6, 8), midi: 62, dur: 4, vel: 0.96 },
            { step: at(6, 12), midi: 69, dur: 4, vel: 0.98 },
            { step: at(7, 0), midi: 45, dur: 2, vel: 0.96 },
            { step: at(7, 2), midi: 52, dur: 2, vel: 0.96 },
            { step: at(7, 4), midi: 57, dur: 2, vel: 0.96 },
            { step: at(7, 6), midi: 61, dur: 2, vel: 0.98 },
            { step: at(7, 8), midi: 64, dur: 2, vel: 0.98 },
            { step: at(7, 10), midi: 69, dur: 2, vel: 0.98 },
            { step: at(7, 12), midi: 73, dur: 4, vel: 1.0 },
          ],
        },
        // Weeping Violin & Cello rising toward Apotheosis!
        {
          voice: 'violin',
          pan: 0.14,
          notes: [
            { step: at(0, 0), midi: 79, dur: 8, vel: 0.86 },
            { step: at(0, 8), midi: 75, dur: 8, vel: 0.84 },
            { step: at(1, 0), midi: 79, dur: 8, vel: 0.88 },
            { step: at(1, 8), midi: 73, dur: 8, vel: 0.86 },
            { step: at(2, 0), midi: 74, dur: 8, vel: 0.9 },
            { step: at(2, 8), midi: 77, dur: 8, vel: 0.9 },
            { step: at(3, 0), midi: 76, dur: 8, vel: 0.92 },
            { step: at(3, 8), midi: 81, dur: 8, vel: 0.94 },
            { step: at(4, 0), midi: 82, dur: 8, vel: 0.94 },
            { step: at(4, 8), midi: 77, dur: 8, vel: 0.92 },
            { step: at(5, 0), midi: 80, dur: 8, vel: 0.96 },
            { step: at(5, 8), midi: 83, dur: 8, vel: 0.96 },
            { step: at(6, 0), midi: 86, dur: 16, vel: 0.98 }, // D6!
            { step: at(7, 0), midi: 85, dur: 8, vel: 0.98 },
            { step: at(7, 8), midi: 88, dur: 8, vel: 1.0 }, // E6 launches VI. Apotheosis!
          ],
        },
        {
          voice: 'cello',
          pan: -0.14,
          notes: [
            { step: at(0, 0), midi: 51, dur: 16, vel: 0.76 },
            { step: at(1, 0), midi: 49, dur: 16, vel: 0.78 },
            { step: at(2, 0), midi: 50, dur: 16, vel: 0.82 },
            { step: at(3, 0), midi: 45, dur: 16, vel: 0.86 },
            { step: at(4, 0), midi: 46, dur: 16, vel: 0.88 },
            { step: at(5, 0), midi: 44, dur: 16, vel: 0.9 },
            { step: at(6, 0), midi: 50, dur: 16, vel: 0.92 },
            { step: at(7, 0), midi: 45, dur: 16, vel: 0.96 },
          ],
        },
      ],
      drums:
        'B...............' +
        '........T.......' +
        'B.......T.......' +
        '........T.t.T...' +
        'B...T...M...T...' +
        'T...T...M.M.T.t.' +
        'G.G.S.G.G.G.S.G.' +
        'GGGGSSSSCCCCSSSS',
      drumsMinIntensity: 0,
      drumsGain: 0.9,
      combatDrums:
        'T...............' +
        '........t.......' +
        'T.......t.......' +
        '........T.t.S...' +
        'T...t...S...t...' +
        'T...t...S.t.S.t.' +
        'T.h.S.h.T.h.S.h.' +
        'T.t.S.t.T.ttS.SS',
      combatDrumsGain: 0.86,
    },

    // =========================================================================
    // VI. APOTHEOSIS OF THE FIRST EYE (Bars 49-64 | 16 bars | ~28.2s)
    // ULTIMATE 16-BAR GRAND FINALE: All motifs collide — Xanathos's Opera Choir & Pipe Organ
    // vs. The Beholder's soaring Title Leitmotif peaking at F6 -> E6 -> D6, slamming back to Bar 1!
    // =========================================================================
    apotheosis: {
      id: 'apotheosis',
      label: 'VI. APOTHEOSIS OF THE FIRST EYE',
      bars: 16,
      timpaniRoots: [38, 34, 43, 45, 38, 39, 34, 45, 38, 39, 44, 46, 43, 39, 37, 45],
      chords: [
        { step: at(0, 0), notes: [50, 57, 62, 65], dur: 16, vel: 0.84, voice: 'pipeOrgan' },
        { step: at(0, 0), notes: [50, 57, 62, 65], dur: 16, vel: 0.78, voice: 'operaChoir' },
        { step: at(1, 0), notes: [46, 53, 58, 62], dur: 16, vel: 0.82, voice: 'pipeOrgan' },
        { step: at(2, 0), notes: [43, 50, 55, 58], dur: 16, vel: 0.82, voice: 'pipeOrgan' },
        { step: at(3, 0), notes: [45, 52, 57, 61], dur: 16, vel: 0.86, voice: 'operaChoir' },
        { step: at(4, 0), notes: [50, 57, 62, 65], dur: 16, vel: 0.84, voice: 'pipeOrgan' },
        { step: at(4, 0), notes: [50, 57, 62, 65], dur: 16, vel: 0.78, voice: 'cosmicPad' },
        { step: at(5, 0), notes: [51, 58, 63, 67], dur: 16, vel: 0.86, voice: 'operaChoir' },
        { step: at(6, 0), notes: [46, 55, 58, 62], dur: 16, vel: 0.84, voice: 'pipeOrgan' },
        { step: at(7, 0), notes: [45, 52, 58, 61], dur: 16, vel: 0.88, voice: 'operaChoir' },
        { step: at(8, 0), notes: [50, 57, 62, 65], dur: 16, vel: 0.88, voice: 'pipeOrgan' },
        { step: at(8, 0), notes: [62, 65, 69, 74], dur: 16, vel: 0.82, voice: 'operaChoir' },
        { step: at(9, 0), notes: [51, 58, 63, 67], dur: 16, vel: 0.88, voice: 'pipeOrgan' },
        { step: at(10, 0), notes: [44, 50, 53, 59], dur: 16, vel: 0.9, voice: 'operaChoir' },
        { step: at(11, 0), notes: [46, 53, 58, 62], dur: 16, vel: 0.88, voice: 'pipeOrgan' },
        { step: at(12, 0), notes: [43, 50, 55, 58], dur: 16, vel: 0.88, voice: 'cosmicPad' },
        { step: at(13, 0), notes: [51, 58, 63, 67], dur: 16, vel: 0.9, voice: 'operaChoir' },
        { step: at(14, 0), notes: [49, 55, 58, 64], dur: 16, vel: 0.92, voice: 'pipeOrgan' },
        { step: at(15, 0), notes: [45, 52, 57, 61], dur: 16, vel: 0.96, voice: 'operaChoir' },
      ],
      layers: [
        {
          voice: 'shredGuitar',
          pan: -0.36,
          notes: build16(
            [
              ...REBELLION_POOLS.slice(0, 8),
              TYRANNY_POOLS[0],
              TYRANNY_POOLS[1],
              TYRANNY_POOLS[5], // Ab°7
              TYRANNY_POOLS[6], // Bb
              TYRANNY_POOLS[2], // Gm
              TYRANNY_POOLS[1], // Eb
              TYRANNY_POOLS[10], // C#°7
              TYRANNY_POOLS[11], // A7 -> slams into Bar 1 Dm!
            ],
            CHUG_PAT,
            CHUG_VEL,
            1,
          ),
        },
        {
          voice: 'harpsichord',
          pan: 0.36,
          notes: build16(
            [
              ...REBELLION_POOLS.slice(0, 8),
              TYRANNY_POOLS[0],
              TYRANNY_POOLS[1],
              TYRANNY_POOLS[5],
              TYRANNY_POOLS[6],
              TYRANNY_POOLS[2],
              TYRANNY_POOLS[1],
              TYRANNY_POOLS[10],
              TYRANNY_POOLS[11],
            ].map((p) => p.map((n) => n + 12)),
            FURY_ARP_PAT,
            FURY_ARP_VEL,
            2,
          ),
        },
        {
          voice: 'forgeDrone',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 38, dur: 16, vel: 0.98 },
            { step: at(1, 0), midi: 34, dur: 16, vel: 0.96 },
            { step: at(2, 0), midi: 43, dur: 16, vel: 0.96 },
            { step: at(3, 0), midi: 45, dur: 16, vel: 0.98 },
            { step: at(4, 0), midi: 38, dur: 16, vel: 0.98 },
            { step: at(5, 0), midi: 39, dur: 16, vel: 0.98 },
            { step: at(6, 0), midi: 34, dur: 16, vel: 0.96 },
            { step: at(7, 0), midi: 45, dur: 16, vel: 1.0 },
            { step: at(8, 0), midi: 38, dur: 16, vel: 1.0 },
            { step: at(9, 0), midi: 39, dur: 16, vel: 1.0 },
            { step: at(10, 0), midi: 44, dur: 16, vel: 1.0 },
            { step: at(11, 0), midi: 46, dur: 16, vel: 0.98 },
            { step: at(12, 0), midi: 43, dur: 16, vel: 0.98 },
            { step: at(13, 0), midi: 39, dur: 16, vel: 1.0 },
            { step: at(14, 0), midi: 37, dur: 16, vel: 1.0 },
            { step: at(15, 0), midi: 45, dur: 16, vel: 1.0 },
          ],
        },
        // Bars 0-7: Heroic Title Leitmotif at maximum octave fury! Bars 8-15: Apotheosis zenith peaking on F6 -> E6 -> D6!
        {
          voice: 'violin',
          pan: -0.14,
          notes: [
            ...HEROIC_TITLE_LEITMOTIF.slice(0, 36),
            { step: at(8, 0), midi: 86, dur: 6, vel: 0.98 }, // D6
            { step: at(8, 6), midi: 89, dur: 2, vel: 0.98 }, // F6!
            { step: at(8, 8), midi: 88, dur: 8, vel: 0.98 }, // E6
            { step: at(9, 0), midi: 87, dur: 6, vel: 1.0 }, // Eb6!
            { step: at(9, 6), midi: 86, dur: 2, vel: 0.96 },
            { step: at(9, 8), midi: 82, dur: 8, vel: 0.96 },
            { step: at(10, 0), midi: 86, dur: 6, vel: 1.0 },
            { step: at(10, 6), midi: 83, dur: 2, vel: 0.96 },
            { step: at(10, 8), midi: 80, dur: 8, vel: 0.96 }, // Ab5!
            { step: at(11, 0), midi: 82, dur: 8, vel: 0.98 },
            { step: at(11, 8), midi: 86, dur: 8, vel: 0.98 },
            { step: at(12, 0), midi: 86, dur: 6, vel: 0.98 },
            { step: at(12, 6), midi: 82, dur: 2, vel: 0.96 },
            { step: at(12, 8), midi: 79, dur: 8, vel: 0.96 },
            { step: at(13, 0), midi: 87, dur: 8, vel: 1.0 }, // Eb6
            { step: at(13, 8), midi: 86, dur: 8, vel: 0.98 },
            { step: at(14, 0), midi: 85, dur: 8, vel: 1.0 }, // C#6!
            { step: at(14, 8), midi: 88, dur: 8, vel: 1.0 }, // E6!
            { step: at(15, 0), midi: 89, dur: 8, vel: 1.0 }, // F6 APOTHEOSIS PEAK!
            { step: at(15, 8), midi: 85, dur: 8, vel: 1.0 }, // C#6 -> resolves straight into Bar 1 D!
          ],
        },
        {
          voice: 'imperialTrumpet',
          pan: 0.16,
          notes: [
            ...HEROIC_TITLE_LEITMOTIF.slice(0, 36),
            { step: at(8, 0), midi: 74, dur: 8, vel: 0.98 },
            { step: at(8, 8), midi: 81, dur: 8, vel: 0.98 },
            { step: at(9, 0), midi: 82, dur: 8, vel: 0.98 },
            { step: at(9, 8), midi: 79, dur: 8, vel: 0.96 },
            { step: at(10, 0), midi: 80, dur: 8, vel: 1.0 },
            { step: at(10, 8), midi: 74, dur: 8, vel: 0.96 },
            { step: at(11, 0), midi: 77, dur: 8, vel: 0.96 },
            { step: at(11, 8), midi: 82, dur: 8, vel: 0.98 },
            { step: at(12, 0), midi: 79, dur: 8, vel: 0.96 },
            { step: at(12, 8), midi: 82, dur: 8, vel: 0.98 },
            { step: at(13, 0), midi: 87, dur: 16, vel: 1.0 },
            { step: at(14, 0), midi: 85, dur: 16, vel: 1.0 },
            { step: at(15, 0), midi: 81, dur: 8, vel: 1.0 },
            { step: at(15, 8), midi: 85, dur: 8, vel: 1.0 },
          ],
        },
      ],
      drums:
        'C.G.S.GGG.G.S.G.' +
        'G.G.S.GGG.G.S.GG' +
        'G.G.S.GGG.G.S.G.' +
        'G.G.S.GGT.t.S.SS' +
        'Z.G.S.GGG.G.S.G.' +
        'G.G.S.GGG.G.S.GG' +
        'G.G.S.GGG.G.S.G.' +
        'G.G.S.GGT.ttS.SS' +
        'C.G.M.GGG.G.S.G.' +
        'G.G.S.GGG.G.S.GG' +
        'Z.G.M.GGG.G.M.G.' +
        'G.G.S.GGT.t.S.SS' +
        'C.G.S.GGG.G.S.G.' +
        'G.G.M.GGG.G.S.GG' +
        'Z.G.M.GGG.G.M.G.' +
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
        'T.h.S.h.T.t.S.SS' +
        'T.h.S.h.T.h.S.h.' +
        'T.h.S.h.T.h.S.hh' +
        'T.h.S.h.T.h.S.h.' +
        'T.t.S.t.T.ttS.SS',
      combatDrumsGain: 0.92,
    },
  },
};
