import { ComposedTrack, NoteEvent } from '../types';

/** Helper: converts (bar 0-indexed, stepInBar 0..11) to absolute section step in 12/8 compound gallop. */
function at(bar: number, step: number): number {
  return bar * 12 + step;
}

/**
 * Builds a 12-step Celtic-tavern 12/8 triplet gallop pattern across per-bar chord pools.
 * Pool = [root, third, fifth, octave, highPeak].
 */
function build12(
  barPools: number[][],
  pattern: number[],
  velPattern: number[],
  dur = 1,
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
        vel: velPattern[s] ?? 0.78,
      });
    }
  }
  return out;
}

// =========================================================================
// TRACK #12: 4-HERO ADVENTURING PARTY ("BLADES OF THE GUILD")
// Key: E Major / E Mixolydian -> C# Dorian (Rogue) -> A Lydian (Cleric/Wizard) -> E Major!
// Meter: 12/8 Swashbuckling Heroic Celtic-JRPG Gallop (stepsPerBar: 12)
// Tempo: 120 BPM (160 dotted-quarter jig beats/min!) | 64 Bars (1:36 exact seamless loop)
// Concept:
//   The ONLY sunlit, radiant Major/Mixolydian heroic adventure theme in the entire OST!
//   A classic 4-Hero D&D Party kicks down your Beholder lair door — each hero gets a
//   spotlight (Paladin French Horn, Rogue Tin Whistle & Fiddle, Cleric Choir & Harp,
//   Wizard Harpsichord & Celesta) before all four unite in a joyous tavern-battle finale!
// =========================================================================

// Sparkling 12/8 Mandolin triplet strum: 1-2-3, 2-2-3, 3-2-3, 4-2-3
const MANDO_JIG_PAT = [0, 2, 3, 4, 2, 3, 0, 2, 3, 4, 3, 2];
const MANDO_JIG_VEL = [0.88, 0.58, 0.66, 0.84, 0.56, 0.68, 0.86, 0.58, 0.66, 0.88, 0.62, 0.7];

// Bouncing medieval Lute strum (gallop pulse on beats 1, 1-and, 2, 3, 3-and, 4)
const LUTE_GALLOP_PAT = [0, -1, 2, 3, -1, 2, 0, -1, 2, 3, 2, 1];
const LUTE_GALLOP_VEL = [0.86, 0, 0.64, 0.82, 0, 0.66, 0.84, 0, 0.64, 0.84, 0.62, 0.68];

// Walking tavern Contrabass gallop (Root - - 5th - Root - 5th - Leading)
const BASS_GALLOP_PAT = [0, -1, 0, 2, -1, 0, 0, -1, 2, 1, -1, 2];
const BASS_GALLOP_VEL = [0.92, 0, 0.7, 0.84, 0, 0.72, 0.9, 0, 0.78, 0.82, 0, 0.76];

// Movement II ("Charge of the Paladin") 16-bar Radiant E Mixolydian / E Major Pools:
// E -> D -> A -> B7 | E -> D -> C#m -> B7 | A -> B -> G#m -> C#m | F#m -> A -> B -> B7
const PALADIN_POOLS: number[][] = [
  [52, 56, 59, 64, 68], // 0: E
  [50, 54, 57, 62, 66], // 1: D (heroic Mixolydian bVII!)
  [45, 49, 52, 57, 61], // 2: A
  [47, 51, 54, 59, 63], // 3: B7
  [52, 56, 59, 64, 68], // 4: E
  [50, 54, 57, 62, 66], // 5: D
  [49, 52, 56, 61, 64], // 6: C#m
  [47, 51, 54, 59, 63], // 7: B7
  [45, 49, 52, 57, 61], // 8: A
  [47, 51, 54, 59, 63], // 9: B
  [44, 47, 51, 56, 59], // 10: G#m
  [49, 52, 56, 61, 64], // 11: C#m
  [42, 45, 49, 54, 57], // 12: F#m
  [45, 49, 52, 57, 61], // 13: A
  [47, 51, 54, 59, 63], // 14: B
  [47, 51, 54, 59, 63], // 15: B7
];

const PALADIN_BASS_POOLS: number[][] = [
  [40, 44, 47], // E
  [38, 42, 45], // D
  [45, 49, 52], // A
  [47, 51, 54], // B
  [40, 44, 47], // E
  [38, 42, 45], // D
  [37, 40, 44], // C#m
  [47, 42, 47], // B
  [45, 49, 52], // A
  [47, 51, 54], // B
  [44, 47, 51], // G#m
  [37, 40, 44], // C#m
  [42, 45, 49], // F#m
  [45, 49, 52], // A
  [47, 51, 54], // B
  [47, 44, 42], // B -> walking down into C#m!
];

// Movement III ("The Rogue's Jig") 16-bar Nimble C# Dorian / Swashbuckling Tavern Pools:
// C#m -> B -> A -> G#7 | C#m -> E -> F# -> G#7 | A -> B -> C#m -> F# | A -> F#m -> G#7 -> B7
const ROGUE_POOLS: number[][] = [
  [49, 52, 56, 61, 64], // 0: C#m
  [47, 51, 54, 59, 63], // 1: B
  [45, 49, 52, 57, 61], // 2: A
  [44, 48, 51, 56, 60], // 3: G#7
  [49, 52, 56, 61, 64], // 4: C#m
  [52, 56, 59, 64, 68], // 5: E
  [42, 46, 49, 54, 58], // 6: F# (bright Dorian IV major!)
  [44, 48, 51, 56, 60], // 7: G#7
  [45, 49, 52, 57, 61], // 8: A
  [47, 51, 54, 59, 63], // 9: B
  [49, 52, 56, 61, 64], // 10: C#m
  [42, 46, 49, 54, 58], // 11: F#
  [45, 49, 52, 57, 61], // 12: A
  [42, 45, 49, 54, 57], // 13: F#m
  [44, 48, 51, 56, 60], // 14: G#7
  [47, 51, 54, 59, 63], // 15: B7
];

const ROGUE_BASS_POOLS: number[][] = [
  [37, 40, 44],
  [47, 42, 47],
  [45, 49, 52],
  [44, 48, 51],
  [37, 40, 44],
  [40, 44, 47],
  [42, 46, 49],
  [44, 48, 51],
  [45, 49, 52],
  [47, 51, 54],
  [37, 40, 44],
  [42, 46, 49],
  [45, 49, 52],
  [42, 45, 49],
  [44, 48, 51],
  [47, 44, 42],
];

// Movement IV ("Cleric's Hymn & Wizard's Arcana") 12-bar Radiant A Lydian -> Mario/JRPG C->D->E Lift!
// Amaj7 -> B/A -> G#m7 -> C#m7 | F#m7 -> G#m7 -> Amaj7 -> B7 | C -> D -> E -> B7
const ARCANA_POOLS: number[][] = [
  [57, 61, 64, 68, 73], // 0: Amaj7
  [57, 59, 63, 66, 71], // 1: B/A (shimmering Lydian #4!)
  [56, 59, 63, 66, 71], // 2: G#m7
  [61, 64, 68, 71, 76], // 3: C#m7
  [54, 57, 61, 64, 69], // 4: F#m7
  [56, 59, 63, 66, 71], // 5: G#m7
  [57, 61, 64, 68, 73], // 6: Amaj7
  [59, 63, 66, 69, 75], // 7: B7
  [60, 64, 67, 72, 76], // 8: C (classic JRPG heroic bVI lift!)
  [62, 66, 69, 74, 78], // 9: D (bVII!)
  [64, 68, 71, 76, 80], // 10: E (triumphant arrival!)
  [59, 63, 66, 71, 75], // 11: B7 -> launches All-Four Finale!
];

// Iconic Swashbuckling Heroic Guild Main Theme (E Mixolydian / E Major — 16 bars)
const GUILD_ANTHEM_LEAD: NoteEvent[] = [
  // Bars 0-3: E -> D -> A -> B7 (Heroic soaring horn/whistle call!)
  { step: at(0, 0), midi: 76, dur: 3, vel: 0.94 }, // E5
  { step: at(0, 3), midi: 78, dur: 2, vel: 0.88 }, // F#5
  { step: at(0, 5), midi: 80, dur: 1, vel: 0.9 }, // G#5
  { step: at(0, 6), midi: 83, dur: 4, vel: 0.96 }, // B5!
  { step: at(0, 10), midi: 80, dur: 2, vel: 0.88 },
  { step: at(1, 0), midi: 81, dur: 3, vel: 0.94 }, // A5
  { step: at(1, 3), midi: 78, dur: 3, vel: 0.9 }, // F#5
  { step: at(1, 6), midi: 74, dur: 4, vel: 0.94 }, // D5 (Mixolydian swagger!)
  { step: at(1, 10), midi: 76, dur: 2, vel: 0.88 },
  { step: at(2, 0), midi: 73, dur: 3, vel: 0.92 }, // C#5
  { step: at(2, 3), midi: 76, dur: 3, vel: 0.92 }, // E5
  { step: at(2, 6), midi: 81, dur: 4, vel: 0.96 }, // A5
  { step: at(2, 10), midi: 80, dur: 2, vel: 0.9 },
  { step: at(3, 0), midi: 78, dur: 6, vel: 0.94 }, // F#5
  { step: at(3, 6), midi: 75, dur: 3, vel: 0.9 }, // D#5
  { step: at(3, 9), midi: 78, dur: 3, vel: 0.92 }, // F#5 pickup
  // Bars 4-7: E -> D -> C#m -> B7 (Higher triumphant answer!)
  { step: at(4, 0), midi: 80, dur: 3, vel: 0.96 }, // G#5
  { step: at(4, 3), midi: 83, dur: 3, vel: 0.96 }, // B5
  { step: at(4, 6), midi: 88, dur: 4, vel: 1.0 }, // E6!
  { step: at(4, 10), midi: 83, dur: 2, vel: 0.92 },
  { step: at(5, 0), midi: 86, dur: 3, vel: 0.98 }, // D6!
  { step: at(5, 3), midi: 81, dur: 3, vel: 0.94 }, // A5
  { step: at(5, 6), midi: 78, dur: 4, vel: 0.92 }, // F#5
  { step: at(5, 10), midi: 81, dur: 2, vel: 0.9 },
  { step: at(6, 0), midi: 80, dur: 3, vel: 0.94 }, // G#5
  { step: at(6, 3), midi: 85, dur: 3, vel: 0.96 }, // C#6
  { step: at(6, 6), midi: 83, dur: 4, vel: 0.94 }, // B5
  { step: at(6, 10), midi: 80, dur: 2, vel: 0.9 },
  { step: at(7, 0), midi: 78, dur: 9, vel: 0.96 }, // F#5
  { step: at(7, 9), midi: 76, dur: 3, vel: 0.88 },
  // Bars 8-11: A -> B -> G#m -> C#m (Swashbuckling adventure bridge!)
  { step: at(8, 0), midi: 81, dur: 3, vel: 0.94 },
  { step: at(8, 3), midi: 80, dur: 3, vel: 0.92 },
  { step: at(8, 6), midi: 76, dur: 4, vel: 0.92 },
  { step: at(8, 10), midi: 81, dur: 2, vel: 0.9 },
  { step: at(9, 0), midi: 83, dur: 3, vel: 0.96 },
  { step: at(9, 3), midi: 81, dur: 3, vel: 0.92 },
  { step: at(9, 6), midi: 78, dur: 4, vel: 0.92 },
  { step: at(9, 10), midi: 83, dur: 2, vel: 0.94 },
  { step: at(10, 0), midi: 80, dur: 3, vel: 0.94 },
  { step: at(10, 3), midi: 83, dur: 3, vel: 0.96 },
  { step: at(10, 6), midi: 87, dur: 4, vel: 0.98 }, // D#6!
  { step: at(10, 10), midi: 83, dur: 2, vel: 0.92 },
  { step: at(11, 0), midi: 85, dur: 6, vel: 0.98 }, // C#6!
  { step: at(11, 6), midi: 80, dur: 6, vel: 0.92 },
  // Bars 12-15: F#m -> A -> B -> B7 (Galloping tavern cadence!)
  { step: at(12, 0), midi: 81, dur: 3, vel: 0.94 },
  { step: at(12, 3), midi: 78, dur: 3, vel: 0.9 },
  { step: at(12, 6), midi: 73, dur: 3, vel: 0.9 },
  { step: at(12, 9), midi: 78, dur: 3, vel: 0.92 },
  { step: at(13, 0), midi: 81, dur: 3, vel: 0.96 },
  { step: at(13, 3), midi: 85, dur: 3, vel: 0.96 },
  { step: at(13, 6), midi: 88, dur: 6, vel: 0.98 }, // E6!
  { step: at(14, 0), midi: 87, dur: 3, vel: 0.98 }, // D#6!
  { step: at(14, 3), midi: 83, dur: 3, vel: 0.94 },
  { step: at(14, 6), midi: 78, dur: 6, vel: 0.94 },
  { step: at(15, 0), midi: 83, dur: 3, vel: 0.96 },
  { step: at(15, 3), midi: 85, dur: 3, vel: 0.96 },
  { step: at(15, 6), midi: 87, dur: 6, vel: 0.98 }, // D#6 resolves straight into E6!
];

export const HERO_PARTY_TRACK: ComposedTrack = {
  id: 'hero_party',
  title: 'BLADES OF THE GUILD',
  subtitle: '4-Hero Adventuring Party — E Mixolydian 12/8 Celtic-JRPG Tavern Battle Suite',
  bpm: 120,
  stepsPerBar: 12,
  swing: 0,
  arrangement: ['fanfare', 'paladin', 'rogue', 'arcana', 'guild'],
  loopStartIndex: 0,
  sections: {
    // =========================================================================
    // I. TAVERN DOOR KICKED IN (Bars 1-4 | 4 bars | 6.0s)
    // Radiant Paladin French Horn + Imperial Trumpet Fanfare over snare roll & tambourine!
    // =========================================================================
    fanfare: {
      id: 'fanfare',
      label: 'I. TAVERN DOOR KICKED IN',
      bars: 4,
      timpaniRoots: [40, 38, 45, 47],
      chords: [
        { step: at(0, 0), notes: [52, 56, 59, 64], dur: 12, vel: 0.72, voice: 'accordion' },
        { step: at(1, 0), notes: [50, 54, 57, 62], dur: 12, vel: 0.74, voice: 'accordion' },
        { step: at(2, 0), notes: [57, 61, 64, 69], dur: 12, vel: 0.76, voice: 'stringEnsemble' },
        { step: at(3, 0), notes: [59, 63, 66, 71], dur: 12, vel: 0.82, voice: 'stringEnsemble' },
      ],
      layers: [
        // Noble Paladin French Horn leading the charge!
        {
          voice: 'frenchHorn',
          pan: -0.18,
          notes: [
            { step: at(0, 0), midi: 64, dur: 3, vel: 0.96 }, // E4
            { step: at(0, 3), midi: 64, dur: 2, vel: 0.88 },
            { step: at(0, 5), midi: 68, dur: 1, vel: 0.92 }, // G#4
            { step: at(0, 6), midi: 71, dur: 6, vel: 0.98 }, // B4!
            { step: at(1, 0), midi: 69, dur: 3, vel: 0.96 }, // A4
            { step: at(1, 3), midi: 66, dur: 3, vel: 0.92 }, // F#4
            { step: at(1, 6), midi: 62, dur: 6, vel: 0.96 }, // D4!
            { step: at(2, 0), midi: 64, dur: 3, vel: 0.94 }, // E4
            { step: at(2, 3), midi: 69, dur: 3, vel: 0.96 }, // A4
            { step: at(2, 6), midi: 73, dur: 6, vel: 0.98 }, // C#5!
            { step: at(3, 0), midi: 71, dur: 6, vel: 0.98 }, // B4!
            { step: at(3, 6), midi: 75, dur: 6, vel: 1.0 }, // D#5 fanfare peak!
          ],
        },
        // Bright Imperial Trumpet harmonizing a glorious 3rd/octave above!
        {
          voice: 'imperialTrumpet',
          pan: 0.2,
          notes: [
            { step: at(0, 0), midi: 76, dur: 3, vel: 0.9 },
            { step: at(0, 3), midi: 76, dur: 2, vel: 0.84 },
            { step: at(0, 5), midi: 80, dur: 1, vel: 0.88 },
            { step: at(0, 6), midi: 83, dur: 6, vel: 0.94 },
            { step: at(1, 0), midi: 81, dur: 3, vel: 0.92 },
            { step: at(1, 3), midi: 78, dur: 3, vel: 0.88 },
            { step: at(1, 6), midi: 74, dur: 6, vel: 0.92 },
            { step: at(2, 0), midi: 76, dur: 3, vel: 0.92 },
            { step: at(2, 3), midi: 81, dur: 3, vel: 0.94 },
            { step: at(2, 6), midi: 85, dur: 6, vel: 0.96 },
            { step: at(3, 0), midi: 83, dur: 6, vel: 0.96 },
            { step: at(3, 6), midi: 87, dur: 6, vel: 0.98 },
          ],
        },
        // Sparkling Mandolin flourish
        {
          voice: 'mandolin',
          pan: 0.34,
          notes: build12(PALADIN_POOLS.slice(0, 4), MANDO_JIG_PAT, MANDO_JIG_VEL, 1),
        },
        {
          voice: 'contrabass',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 40, dur: 12, vel: 0.94 },
            { step: at(1, 0), midi: 38, dur: 12, vel: 0.94 },
            { step: at(2, 0), midi: 45, dur: 12, vel: 0.94 },
            { step: at(3, 0), midi: 47, dur: 12, vel: 0.96 },
          ],
        },
      ],
      drums:
        'C..R..S..R..' +
        'F..R..S..R..' +
        'F..R..S..R..' +
        'T.sS.sSSSSSS',
      drumsMinIntensity: 0,
      drumsGain: 0.92,
      combatDrums:
        'T..f..S..f..' +
        'T..f..S..f..' +
        'T..f..S..f..' +
        'T.tS.tT.tSSS',
      combatDrumsGain: 0.84,
    },

    // =========================================================================
    // II. CHARGE OF THE PALADIN (Bars 5-20 | 16 bars | 24.0s)
    // Radiant E Mixolydian 12/8 Gallop: Paladin French Horn & Rogue Tin Whistle
    // trade heroic calls over Mandolin, Lute, Accordion, Bodhran & Tambourine!
    // =========================================================================
    paladin: {
      id: 'paladin',
      label: 'II. CHARGE OF THE PALADIN',
      bars: 16,
      timpaniRoots: [40, 38, 45, 47, 40, 38, 37, 47, 45, 47, 44, 37, 42, 45, 47, 47],
      chords: [
        { step: at(0, 0), notes: [52, 56, 59, 64], dur: 12, vel: 0.62, voice: 'accordion' },
        { step: at(1, 0), notes: [50, 54, 57, 62], dur: 12, vel: 0.62, voice: 'accordion' },
        { step: at(2, 0), notes: [45, 52, 57, 61], dur: 12, vel: 0.62, voice: 'accordion' },
        { step: at(3, 0), notes: [47, 54, 59, 63], dur: 12, vel: 0.66, voice: 'accordion' },
        { step: at(4, 0), notes: [52, 56, 59, 64], dur: 12, vel: 0.64, voice: 'stringEnsemble' },
        { step: at(5, 0), notes: [50, 54, 57, 62], dur: 12, vel: 0.64, voice: 'stringEnsemble' },
        { step: at(6, 0), notes: [49, 56, 61, 64], dur: 12, vel: 0.66, voice: 'stringEnsemble' },
        { step: at(7, 0), notes: [47, 54, 59, 63], dur: 12, vel: 0.68, voice: 'accordion' },
        { step: at(8, 0), notes: [45, 52, 57, 61], dur: 12, vel: 0.66, voice: 'stringEnsemble' },
        { step: at(9, 0), notes: [47, 54, 59, 63], dur: 12, vel: 0.68, voice: 'stringEnsemble' },
        { step: at(10, 0), notes: [44, 51, 56, 59], dur: 12, vel: 0.68, voice: 'stringEnsemble' },
        { step: at(11, 0), notes: [49, 56, 61, 64], dur: 12, vel: 0.68, voice: 'stringEnsemble' },
        { step: at(12, 0), notes: [42, 49, 54, 57], dur: 12, vel: 0.68, voice: 'accordion' },
        { step: at(13, 0), notes: [45, 52, 57, 61], dur: 12, vel: 0.7, voice: 'accordion' },
        { step: at(14, 0), notes: [47, 54, 59, 63], dur: 12, vel: 0.72, voice: 'stringEnsemble' },
        { step: at(15, 0), notes: [47, 54, 59, 63], dur: 12, vel: 0.76, voice: 'stringEnsemble' },
      ],
      layers: [
        {
          voice: 'mandolin',
          pan: 0.38,
          notes: build12(PALADIN_POOLS, MANDO_JIG_PAT, MANDO_JIG_VEL, 1),
        },
        {
          voice: 'lute',
          pan: -0.38,
          notes: build12(PALADIN_POOLS, LUTE_GALLOP_PAT, LUTE_GALLOP_VEL, 2),
        },
        {
          voice: 'contrabass',
          pan: 0,
          notes: build12(PALADIN_BASS_POOLS, BASS_GALLOP_PAT, BASS_GALLOP_VEL, 2),
        },
        // Noble Paladin French Horn singing the Guild Anthem (rich tenor octave!)
        {
          voice: 'frenchHorn',
          pan: -0.16,
          notes: GUILD_ANTHEM_LEAD.map((n) => ({ ...n, midi: n.midi - 12, vel: (n.vel ?? 0.92) * 0.96 })),
        },
        // Bright Celtic Tin Whistle soaring an octave above on Bars 4-15!
        {
          voice: 'tinWhistle',
          pan: 0.16,
          notes: GUILD_ANTHEM_LEAD.filter((n) => n.step >= at(4, 0)).map((n) => ({
            ...n,
            vel: (n.vel ?? 0.9) * 0.88,
          })),
        },
      ],
      drums:
        'C.fR.fS.fR.f' +
        'F.fR.fS.fR.f' +
        'F.fR.fS.fR.f' +
        'F.fR.fS.sS.s' +
        'C.fR.fS.fR.f' +
        'F.fR.fS.fR.f' +
        'F.fR.fS.fR.f' +
        'F.fR.fT.tS.s' +
        'C.fR.fS.fR.f' +
        'F.fR.fS.fR.f' +
        'F.fR.fS.fR.f' +
        'F.fR.fS.sS.s' +
        'C.fR.fS.fR.f' +
        'F.fR.fS.fR.f' +
        'F.fR.fS.fR.f' +
        'T.fR.sT.tSSS',
      drumsMinIntensity: 0,
      drumsGain: 0.92,
      combatDrums:
        'T..H..S..H..' +
        'T..H..S..H.h' +
        'T..H..S..H..' +
        'T..H..S.sS.s' +
        'T..H..S..H..' +
        'T..H..S..H.h' +
        'T..H..S..H..' +
        'T..H..T.tS.s' +
        'T..H..S..H..' +
        'T..H..S..H.h' +
        'T..H..S..H..' +
        'T..H..S.sS.s' +
        'T..H..S..H..' +
        'T..H..S..H.h' +
        'T..H..S..H..' +
        'T.tH.tT.tSSS',
      combatDrumsGain: 0.82,
    },

    // =========================================================================
    // III. THE ROGUE'S JIG (Bars 21-36 | 16 bars | 24.0s)
    // Cheeky C# Dorian Irish Battle-Jig: Blistering Fiddle (Violin) & Tin Whistle
    // trading rapid 12/8 reels over Mandolin, Pizzicato, Woodblock & Tambourine!
    // =========================================================================
    rogue: {
      id: 'rogue',
      label: 'III. THE ROGUE\'S JIG',
      bars: 16,
      timpaniRoots: [37, 47, 45, 44, 37, 40, 42, 44, 45, 47, 37, 42, 45, 42, 44, 47],
      chords: [
        { step: at(0, 0), notes: [49, 52, 56, 61], dur: 12, vel: 0.56, voice: 'accordion' },
        { step: at(1, 0), notes: [47, 51, 54, 59], dur: 12, vel: 0.56, voice: 'accordion' },
        { step: at(2, 0), notes: [45, 49, 52, 57], dur: 12, vel: 0.56, voice: 'accordion' },
        { step: at(3, 0), notes: [44, 48, 51, 56], dur: 12, vel: 0.62, voice: 'accordion' },
        { step: at(4, 0), notes: [49, 52, 56, 61], dur: 12, vel: 0.58, voice: 'accordion' },
        { step: at(5, 0), notes: [52, 56, 59, 64], dur: 12, vel: 0.6, voice: 'accordion' },
        { step: at(6, 0), notes: [42, 46, 49, 54], dur: 12, vel: 0.62, voice: 'accordion' }, // Dorian F# major sparkle!
        { step: at(7, 0), notes: [44, 48, 51, 56], dur: 12, vel: 0.64, voice: 'accordion' },
        { step: at(8, 0), notes: [45, 49, 52, 57], dur: 12, vel: 0.6, voice: 'stringEnsemble' },
        { step: at(9, 0), notes: [47, 51, 54, 59], dur: 12, vel: 0.62, voice: 'stringEnsemble' },
        { step: at(10, 0), notes: [49, 52, 56, 61], dur: 12, vel: 0.64, voice: 'stringEnsemble' },
        { step: at(11, 0), notes: [42, 46, 49, 54], dur: 12, vel: 0.64, voice: 'stringEnsemble' },
        { step: at(12, 0), notes: [45, 49, 52, 57], dur: 12, vel: 0.64, voice: 'accordion' },
        { step: at(13, 0), notes: [42, 45, 49, 54], dur: 12, vel: 0.64, voice: 'accordion' },
        { step: at(14, 0), notes: [44, 48, 51, 56], dur: 12, vel: 0.68, voice: 'accordion' },
        { step: at(15, 0), notes: [47, 51, 54, 59], dur: 12, vel: 0.72, voice: 'accordion' },
      ],
      layers: [
        {
          voice: 'mandolin',
          pan: 0.38,
          notes: build12(ROGUE_POOLS, MANDO_JIG_PAT, MANDO_JIG_VEL, 1),
        },
        {
          voice: 'pizzicato',
          pan: -0.36,
          notes: build12(ROGUE_POOLS, LUTE_GALLOP_PAT, LUTE_GALLOP_VEL, 1),
        },
        {
          voice: 'contrabass',
          pan: 0,
          notes: build12(ROGUE_BASS_POOLS, BASS_GALLOP_PAT, BASS_GALLOP_VEL, 2),
        },
        // Rogue's nimble Celtic Tin Whistle jig reel (Bars 0-7 & Bar 12-15 unison!)
        {
          voice: 'tinWhistle',
          pan: 0.2,
          notes: [
            // Bar 0 (C#m): C#5-E5-G#5 | B5-G#5-E5 | F#5-G#5-F#5 | E5-D#5-C#5
            { step: at(0, 0), midi: 73, dur: 1, vel: 0.9 },
            { step: at(0, 1), midi: 76, dur: 1, vel: 0.82 },
            { step: at(0, 2), midi: 80, dur: 1, vel: 0.88 },
            { step: at(0, 3), midi: 83, dur: 1, vel: 0.94 },
            { step: at(0, 4), midi: 80, dur: 1, vel: 0.84 },
            { step: at(0, 5), midi: 76, dur: 1, vel: 0.84 },
            { step: at(0, 6), midi: 78, dur: 1, vel: 0.9 },
            { step: at(0, 7), midi: 80, dur: 1, vel: 0.84 },
            { step: at(0, 8), midi: 78, dur: 1, vel: 0.84 },
            { step: at(0, 9), midi: 76, dur: 1, vel: 0.88 },
            { step: at(0, 10), midi: 75, dur: 1, vel: 0.82 },
            { step: at(0, 11), midi: 73, dur: 1, vel: 0.84 },
            // Bar 1 (B): B4-D#5-F#5 | B5-F#5-D#5 | E5-F#5-D#5 | B4---
            { step: at(1, 0), midi: 71, dur: 1, vel: 0.9 },
            { step: at(1, 1), midi: 75, dur: 1, vel: 0.82 },
            { step: at(1, 2), midi: 78, dur: 1, vel: 0.88 },
            { step: at(1, 3), midi: 83, dur: 2, vel: 0.94 },
            { step: at(1, 5), midi: 78, dur: 1, vel: 0.84 },
            { step: at(1, 6), midi: 76, dur: 1, vel: 0.88 },
            { step: at(1, 7), midi: 78, dur: 1, vel: 0.84 },
            { step: at(1, 8), midi: 75, dur: 1, vel: 0.84 },
            { step: at(1, 9), midi: 71, dur: 3, vel: 0.88 },
            // Bar 2 (A): A4-C#5-E5 | A5-G#5-F#5 | E5-C#5-E5 | A5---
            { step: at(2, 0), midi: 69, dur: 1, vel: 0.9 },
            { step: at(2, 1), midi: 73, dur: 1, vel: 0.84 },
            { step: at(2, 2), midi: 76, dur: 1, vel: 0.88 },
            { step: at(2, 3), midi: 81, dur: 1, vel: 0.94 },
            { step: at(2, 4), midi: 80, dur: 1, vel: 0.86 },
            { step: at(2, 5), midi: 78, dur: 1, vel: 0.86 },
            { step: at(2, 6), midi: 76, dur: 2, vel: 0.9 },
            { step: at(2, 8), midi: 73, dur: 1, vel: 0.84 },
            { step: at(2, 9), midi: 81, dur: 3, vel: 0.94 },
            // Bar 3 (G#7): G#5-F#5-D#5 | C5-D#5-G#5 | B5---
            { step: at(3, 0), midi: 80, dur: 2, vel: 0.94 },
            { step: at(3, 2), midi: 78, dur: 1, vel: 0.86 },
            { step: at(3, 3), midi: 75, dur: 2, vel: 0.9 },
            { step: at(3, 5), midi: 72, dur: 1, vel: 0.86 }, // B#4/C5 leading tone!
            { step: at(3, 6), midi: 75, dur: 3, vel: 0.92 },
            { step: at(3, 9), midi: 80, dur: 3, vel: 0.94 },
            // Bars 4-7: Higher dancing jig phrase!
            { step: at(4, 0), midi: 85, dur: 2, vel: 0.96 }, // C#6
            { step: at(4, 2), midi: 83, dur: 1, vel: 0.88 },
            { step: at(4, 3), midi: 80, dur: 1, vel: 0.92 },
            { step: at(4, 4), midi: 83, dur: 1, vel: 0.88 },
            { step: at(4, 5), midi: 85, dur: 1, vel: 0.9 },
            { step: at(4, 6), midi: 88, dur: 3, vel: 0.98 }, // E6!
            { step: at(4, 9), midi: 85, dur: 2, vel: 0.9 },
            { step: at(4, 11), midi: 83, dur: 1, vel: 0.86 },
            { step: at(5, 0), midi: 80, dur: 1, vel: 0.92 },
            { step: at(5, 1), midi: 83, dur: 1, vel: 0.88 },
            { step: at(5, 2), midi: 88, dur: 1, vel: 0.94 },
            { step: at(5, 3), midi: 87, dur: 2, vel: 0.94 },
            { step: at(5, 5), midi: 83, dur: 1, vel: 0.88 },
            { step: at(5, 6), midi: 80, dur: 3, vel: 0.92 },
            { step: at(5, 9), midi: 76, dur: 3, vel: 0.9 },
            { step: at(6, 0), midi: 78, dur: 1, vel: 0.92 }, // F#5 Dorian sparkle!
            { step: at(6, 1), midi: 82, dur: 1, vel: 0.9 }, // A#5!
            { step: at(6, 2), midi: 85, dur: 1, vel: 0.94 },
            { step: at(6, 3), midi: 82, dur: 2, vel: 0.92 },
            { step: at(6, 5), midi: 78, dur: 1, vel: 0.88 },
            { step: at(6, 6), midi: 85, dur: 3, vel: 0.96 },
            { step: at(6, 9), midi: 82, dur: 3, vel: 0.92 },
            { step: at(7, 0), midi: 80, dur: 6, vel: 0.96 },
            { step: at(7, 6), midi: 75, dur: 3, vel: 0.9 },
            { step: at(7, 9), midi: 80, dur: 3, vel: 0.94 },
            // Bars 12-15: Whistle rejoins Fiddle in exuberant duet!
            { step: at(12, 0), midi: 81, dur: 3, vel: 0.94 },
            { step: at(12, 3), midi: 85, dur: 3, vel: 0.96 },
            { step: at(12, 6), midi: 88, dur: 3, vel: 0.98 },
            { step: at(12, 9), midi: 85, dur: 3, vel: 0.94 },
            { step: at(13, 0), midi: 81, dur: 3, vel: 0.94 },
            { step: at(13, 3), midi: 78, dur: 3, vel: 0.92 },
            { step: at(13, 6), midi: 81, dur: 3, vel: 0.94 },
            { step: at(13, 9), midi: 85, dur: 3, vel: 0.94 },
            { step: at(14, 0), midi: 84, dur: 3, vel: 0.96 }, // B#5/C6
            { step: at(14, 3), midi: 80, dur: 3, vel: 0.94 },
            { step: at(14, 6), midi: 84, dur: 3, vel: 0.96 },
            { step: at(14, 9), midi: 87, dur: 3, vel: 0.98 },
            { step: at(15, 0), midi: 83, dur: 6, vel: 0.96 },
            { step: at(15, 6), midi: 87, dur: 6, vel: 0.98 },
          ],
        },
        // Blistering Tavern Fiddle (Violin) answering on Bars 8-15!
        {
          voice: 'violin',
          pan: -0.2,
          notes: [
            { step: at(8, 0), midi: 76, dur: 1, vel: 0.92 },
            { step: at(8, 1), midi: 81, dur: 1, vel: 0.9 },
            { step: at(8, 2), midi: 85, dur: 1, vel: 0.94 },
            { step: at(8, 3), midi: 81, dur: 2, vel: 0.92 },
            { step: at(8, 5), midi: 76, dur: 1, vel: 0.88 },
            { step: at(8, 6), midi: 81, dur: 3, vel: 0.94 },
            { step: at(8, 9), midi: 80, dur: 3, vel: 0.92 },
            { step: at(9, 0), midi: 78, dur: 1, vel: 0.92 },
            { step: at(9, 1), midi: 83, dur: 1, vel: 0.92 },
            { step: at(9, 2), midi: 87, dur: 1, vel: 0.96 },
            { step: at(9, 3), midi: 83, dur: 2, vel: 0.94 },
            { step: at(9, 5), midi: 78, dur: 1, vel: 0.88 },
            { step: at(9, 6), midi: 83, dur: 3, vel: 0.96 },
            { step: at(9, 9), midi: 87, dur: 3, vel: 0.96 },
            { step: at(10, 0), midi: 85, dur: 2, vel: 0.98 },
            { step: at(10, 2), midi: 83, dur: 1, vel: 0.9 },
            { step: at(10, 3), midi: 80, dur: 2, vel: 0.94 },
            { step: at(10, 5), midi: 83, dur: 1, vel: 0.9 },
            { step: at(10, 6), midi: 85, dur: 3, vel: 0.96 },
            { step: at(10, 9), midi: 88, dur: 3, vel: 0.98 },
            { step: at(11, 0), midi: 85, dur: 2, vel: 0.96 },
            { step: at(11, 2), midi: 82, dur: 1, vel: 0.92 },
            { step: at(11, 3), midi: 78, dur: 3, vel: 0.94 },
            { step: at(11, 6), midi: 82, dur: 3, vel: 0.96 },
            { step: at(11, 9), midi: 85, dur: 3, vel: 0.96 },
            // Bars 12-15 harmony a 3rd below Tin Whistle!
            { step: at(12, 0), midi: 76, dur: 3, vel: 0.9 },
            { step: at(12, 3), midi: 81, dur: 3, vel: 0.92 },
            { step: at(12, 6), midi: 85, dur: 3, vel: 0.94 },
            { step: at(12, 9), midi: 81, dur: 3, vel: 0.9 },
            { step: at(13, 0), midi: 78, dur: 3, vel: 0.9 },
            { step: at(13, 3), midi: 73, dur: 3, vel: 0.88 },
            { step: at(13, 6), midi: 78, dur: 3, vel: 0.9 },
            { step: at(13, 9), midi: 81, dur: 3, vel: 0.92 },
            { step: at(14, 0), midi: 80, dur: 3, vel: 0.94 },
            { step: at(14, 3), midi: 75, dur: 3, vel: 0.9 },
            { step: at(14, 6), midi: 80, dur: 3, vel: 0.94 },
            { step: at(14, 9), midi: 84, dur: 3, vel: 0.96 },
            { step: at(15, 0), midi: 78, dur: 6, vel: 0.94 },
            { step: at(15, 6), midi: 83, dur: 6, vel: 0.96 },
          ],
        },
      ],
      drums:
        'F.wR.wS.wR.w' +
        'F.wR.wS.wR.W' +
        'F.wR.wS.wR.w' +
        'F.wR.wS.W.SS' +
        'C.wR.wS.wR.w' +
        'F.wR.wS.wR.W' +
        'F.wR.wS.wR.w' +
        'F.wR.wT.t.SS' +
        'C.wR.wS.wR.w' +
        'F.wR.wS.wR.W' +
        'F.wR.wS.wR.w' +
        'F.wR.wS.W.SS' +
        'C.wR.wS.wR.w' +
        'F.wR.wS.wR.W' +
        'F.wR.wS.wR.w' +
        'T.wR.wT.tSSS',
      drumsMinIntensity: 0,
      drumsGain: 0.9,
      combatDrums:
        'T..W..S..W..' +
        'T..W..S..W.w' +
        'T..W..S..W..' +
        'T..W..S.sS.s' +
        'T..W..S..W..' +
        'T..W..S..W.w' +
        'T..W..S..W..' +
        'T..W..T.tS.s' +
        'T..W..S..W..' +
        'T..W..S..W.w' +
        'T..W..S..W..' +
        'T..W..S.sS.s' +
        'T..W..S..W..' +
        'T..W..S..W.w' +
        'T..W..S..W..' +
        'T.tW.tT.tSSS',
      combatDrumsGain: 0.8,
    },

    // =========================================================================
    // IV. CLERIC'S HYMN & WIZARD'S ARCANA (Bars 37-48 | 12 bars | 18.0s)
    // Radiant A Lydian magical interlude: Cleric Choir + Concert Harp + Wizard Celesta
    // & Harpsichord runes -> exhilarating JRPG C -> D -> E heroic key-lift into Finale!
    // =========================================================================
    arcana: {
      id: 'arcana',
      label: 'IV. CLERIC\'S HYMN & WIZARD\'S ARCANA',
      bars: 12,
      timpaniRoots: [45, 45, 44, 37, 42, 44, 45, 47, 48, 50, 52, 47],
      chords: [
        { step: at(0, 0), notes: [57, 61, 64, 68], dur: 12, vel: 0.68, voice: 'choir' },
        { step: at(1, 0), notes: [57, 59, 63, 66], dur: 12, vel: 0.7, voice: 'choir' }, // B/A Lydian glow!
        { step: at(2, 0), notes: [56, 59, 63, 66], dur: 12, vel: 0.68, voice: 'stringEnsemble' },
        { step: at(3, 0), notes: [61, 64, 68, 71], dur: 12, vel: 0.7, voice: 'stringEnsemble' },
        { step: at(4, 0), notes: [54, 57, 61, 64], dur: 12, vel: 0.7, voice: 'choir' },
        { step: at(5, 0), notes: [56, 59, 63, 66], dur: 12, vel: 0.72, voice: 'choir' },
        { step: at(6, 0), notes: [57, 61, 64, 68], dur: 12, vel: 0.74, voice: 'choir' },
        { step: at(7, 0), notes: [59, 63, 66, 71], dur: 12, vel: 0.78, voice: 'pipeOrgan' },
        { step: at(8, 0), notes: [60, 64, 67, 72], dur: 12, vel: 0.82, voice: 'choir' }, // C major heroic lift!
        { step: at(9, 0), notes: [62, 66, 69, 74], dur: 12, vel: 0.86, voice: 'choir' }, // D major!
        { step: at(10, 0), notes: [64, 68, 71, 76], dur: 12, vel: 0.9, voice: 'pipeOrgan' }, // E major!
        { step: at(11, 0), notes: [59, 63, 66, 71], dur: 12, vel: 0.92, voice: 'operaChoir' }, // B7 launch!
      ],
      layers: [
        // Cleric's shimmering Concert Harp arpeggios
        {
          voice: 'concertHarp',
          pan: -0.34,
          notes: build12(ARCANA_POOLS, MANDO_JIG_PAT, MANDO_JIG_VEL, 3),
        },
        // Wizard's sparkling arcane Celesta runes!
        {
          voice: 'celesta',
          pan: 0.34,
          notes: build12(
            ARCANA_POOLS.map((p) => p.map((n) => n + 12)),
            [0, -1, 2, 3, -1, 4, 2, -1, 3, 4, -1, 2],
            [0.84, 0, 0.66, 0.82, 0, 0.72, 0.8, 0, 0.68, 0.86, 0, 0.7],
            2,
          ),
        },
        // Wizard's arcane Harpsichord counter-sparkles on Bars 4-11
        {
          voice: 'harpsichord',
          pan: 0.24,
          notes: build12(ARCANA_POOLS.slice(4), MANDO_JIG_PAT, MANDO_JIG_VEL, 1).map((n) => ({
            ...n,
            step: n.step + at(4, 0),
            vel: (n.vel ?? 0.75) * 0.78,
          })),
        },
        // Noble Paladin French Horn + Cleric Hymn rising into C -> D -> E triumph!
        {
          voice: 'frenchHorn',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 68, dur: 6, vel: 0.86 }, // G#4
            { step: at(0, 6), midi: 69, dur: 6, vel: 0.88 }, // A4
            { step: at(1, 0), midi: 71, dur: 6, vel: 0.9 }, // B4
            { step: at(1, 6), midi: 75, dur: 6, vel: 0.92 }, // D#5 Lydian glow!
            { step: at(2, 0), midi: 71, dur: 6, vel: 0.88 },
            { step: at(2, 6), midi: 68, dur: 6, vel: 0.86 },
            { step: at(3, 0), midi: 73, dur: 12, vel: 0.9 }, // C#5
            { step: at(4, 0), midi: 69, dur: 6, vel: 0.88 },
            { step: at(4, 6), midi: 73, dur: 6, vel: 0.9 },
            { step: at(5, 0), midi: 75, dur: 6, vel: 0.92 },
            { step: at(5, 6), midi: 71, dur: 6, vel: 0.9 },
            { step: at(6, 0), midi: 73, dur: 6, vel: 0.92 },
            { step: at(6, 6), midi: 76, dur: 6, vel: 0.94 },
            { step: at(7, 0), midi: 75, dur: 12, vel: 0.94 },
            // Bars 8-11: C -> D -> E -> B7 glorious JRPG key-lift!
            { step: at(8, 0), midi: 72, dur: 6, vel: 0.96 }, // C5
            { step: at(8, 6), midi: 76, dur: 6, vel: 0.96 }, // E5
            { step: at(9, 0), midi: 74, dur: 6, vel: 0.98 }, // D5
            { step: at(9, 6), midi: 78, dur: 6, vel: 0.98 }, // F#5
            { step: at(10, 0), midi: 76, dur: 6, vel: 1.0 }, // E5
            { step: at(10, 6), midi: 80, dur: 6, vel: 1.0 }, // G#5!
            { step: at(11, 0), midi: 78, dur: 6, vel: 1.0 }, // F#5
            { step: at(11, 6), midi: 83, dur: 6, vel: 1.0 }, // B5 -> launches Finale!
          ],
        },
        {
          voice: 'contrabass',
          pan: 0,
          notes: [
            { step: at(0, 0), midi: 45, dur: 12, vel: 0.84 },
            { step: at(1, 0), midi: 45, dur: 12, vel: 0.84 },
            { step: at(2, 0), midi: 44, dur: 12, vel: 0.84 },
            { step: at(3, 0), midi: 37, dur: 12, vel: 0.86 },
            { step: at(4, 0), midi: 42, dur: 12, vel: 0.86 },
            { step: at(5, 0), midi: 44, dur: 12, vel: 0.88 },
            { step: at(6, 0), midi: 45, dur: 12, vel: 0.9 },
            { step: at(7, 0), midi: 47, dur: 12, vel: 0.92 },
            { step: at(8, 0), midi: 48, dur: 12, vel: 0.96 },
            { step: at(9, 0), midi: 50, dur: 12, vel: 0.98 },
            { step: at(10, 0), midi: 52, dur: 12, vel: 1.0 },
            { step: at(11, 0), midi: 47, dur: 12, vel: 1.0 },
          ],
        },
      ],
      drums:
        'B.....R.....' +
        '......R.....' +
        'B.....R.....' +
        '......R.s...' +
        'B..R..T..R..' +
        'F..R..T..R..' +
        'F..R..S..R..' +
        'T..R..S.sS.s' +
        'C.fR.fS.fR.f' +
        'C.fR.fS.fR.f' +
        'C.fR.fS.fR.f' +
        'T.tS.tSSSSSS',
      drumsMinIntensity: 0,
      drumsGain: 0.88,
      combatDrums:
        'T.....H.....' +
        '......H.....' +
        'T.....H.....' +
        '......H.s...' +
        'T..H..t..H..' +
        'T..H..t..H..' +
        'T..H..S..H..' +
        'T..H..S.sS.s' +
        'T..H..S..H..' +
        'T..H..S..H..' +
        'T..H..S..H..' +
        'T.tS.tT.tSSS',
      combatDrumsGain: 0.8,
    },

    // =========================================================================
    // V. BLADES OF THE GUILD — ALL FOUR UNITED! (Bars 49-64 | 16 bars | 24.0s)
    // FULL 4-HERO UNISON FINALE: Paladin (French Horn + Trumpet), Rogue (Tin Whistle
    // + Fiddle), Cleric/Bard (Choir + Mandolin + Accordion), Wizard (Celesta + Harp)
    // blazing together in E Mixolydian / E Major -> slams seamlessly back into Bar 1!
    // =========================================================================
    guild: {
      id: 'guild',
      label: 'V. BLADES OF THE GUILD',
      bars: 16,
      timpaniRoots: [40, 38, 45, 47, 40, 38, 37, 47, 45, 47, 44, 37, 42, 45, 47, 47],
      chords: [
        { step: at(0, 0), notes: [52, 56, 59, 64], dur: 12, vel: 0.72, voice: 'stringEnsemble' },
        { step: at(0, 0), notes: [52, 56, 59, 64], dur: 12, vel: 0.64, voice: 'choir' },
        { step: at(1, 0), notes: [50, 54, 57, 62], dur: 12, vel: 0.72, voice: 'stringEnsemble' },
        { step: at(2, 0), notes: [45, 52, 57, 61], dur: 12, vel: 0.72, voice: 'stringEnsemble' },
        { step: at(3, 0), notes: [47, 54, 59, 63], dur: 12, vel: 0.76, voice: 'choir' },
        { step: at(4, 0), notes: [52, 56, 59, 64], dur: 12, vel: 0.76, voice: 'stringEnsemble' },
        { step: at(4, 0), notes: [64, 68, 71, 76], dur: 12, vel: 0.68, voice: 'choir' },
        { step: at(5, 0), notes: [50, 54, 57, 62], dur: 12, vel: 0.74, voice: 'accordion' },
        { step: at(6, 0), notes: [49, 56, 61, 64], dur: 12, vel: 0.76, voice: 'stringEnsemble' },
        { step: at(7, 0), notes: [47, 54, 59, 63], dur: 12, vel: 0.8, voice: 'choir' },
        { step: at(8, 0), notes: [45, 52, 57, 61], dur: 12, vel: 0.76, voice: 'stringEnsemble' },
        { step: at(9, 0), notes: [47, 54, 59, 63], dur: 12, vel: 0.78, voice: 'stringEnsemble' },
        { step: at(10, 0), notes: [44, 51, 56, 59], dur: 12, vel: 0.78, voice: 'choir' },
        { step: at(11, 0), notes: [49, 56, 61, 64], dur: 12, vel: 0.8, voice: 'stringEnsemble' },
        { step: at(12, 0), notes: [42, 49, 54, 57], dur: 12, vel: 0.78, voice: 'accordion' },
        { step: at(13, 0), notes: [45, 52, 57, 61], dur: 12, vel: 0.82, voice: 'choir' },
        { step: at(14, 0), notes: [47, 54, 59, 63], dur: 12, vel: 0.86, voice: 'pipeOrgan' },
        { step: at(15, 0), notes: [47, 54, 59, 63], dur: 12, vel: 0.9, voice: 'choir' },
      ],
      layers: [
        {
          voice: 'mandolin',
          pan: 0.4,
          notes: build12(PALADIN_POOLS, MANDO_JIG_PAT, MANDO_JIG_VEL, 1),
        },
        {
          voice: 'lute',
          pan: -0.4,
          notes: build12(PALADIN_POOLS, LUTE_GALLOP_PAT, LUTE_GALLOP_VEL, 2),
        },
        {
          voice: 'celesta',
          pan: 0.3,
          notes: build12(
            PALADIN_POOLS.map((p) => p.map((n) => n + 12)),
            [0, -1, -1, 3, -1, -1, 4, -1, -1, 3, -1, 2],
            [0.82, 0, 0, 0.78, 0, 0, 0.86, 0, 0, 0.8, 0, 0.72],
            2,
          ),
        },
        {
          voice: 'contrabass',
          pan: 0,
          notes: build12(PALADIN_BASS_POOLS, BASS_GALLOP_PAT, BASS_GALLOP_VEL, 2),
        },
        // Paladin French Horn + Imperial Trumpet carrying the triumphant Guild Anthem!
        {
          voice: 'frenchHorn',
          pan: -0.2,
          notes: GUILD_ANTHEM_LEAD.map((n) => ({ ...n, midi: n.midi - 12, vel: (n.vel ?? 0.94) * 0.98 })),
        },
        {
          voice: 'imperialTrumpet',
          pan: 0.2,
          notes: GUILD_ANTHEM_LEAD.map((n) => ({ ...n, vel: (n.vel ?? 0.94) * 0.86 })),
        },
        // Rogue's Celtic Tin Whistle & Fiddle soaring with an exhilarating finale flourish on Bars 8-15!
        {
          voice: 'tinWhistle',
          pan: 0.14,
          notes: [
            ...GUILD_ANTHEM_LEAD.filter((n) => n.step < at(8, 0)).map((n) => ({
              ...n,
              vel: (n.vel ?? 0.9) * 0.84,
            })),
            // Bars 8-15 celebratory upper counter-reel peaking at G#6 -> F#6 -> E6!
            { step: at(8, 0), midi: 85, dur: 3, vel: 0.92 },
            { step: at(8, 3), midi: 81, dur: 3, vel: 0.9 },
            { step: at(8, 6), midi: 88, dur: 6, vel: 0.96 },
            { step: at(9, 0), midi: 87, dur: 3, vel: 0.94 },
            { step: at(9, 3), midi: 83, dur: 3, vel: 0.92 },
            { step: at(9, 6), midi: 90, dur: 6, vel: 0.98 }, // F#6!
            { step: at(10, 0), midi: 92, dur: 6, vel: 1.0 }, // G#6 celebratory peak!
            { step: at(10, 6), midi: 87, dur: 6, vel: 0.94 },
            { step: at(11, 0), midi: 88, dur: 6, vel: 0.96 }, // E6!
            { step: at(11, 6), midi: 85, dur: 6, vel: 0.92 },
            { step: at(12, 0), midi: 85, dur: 3, vel: 0.94 },
            { step: at(12, 3), midi: 81, dur: 3, vel: 0.92 },
            { step: at(12, 6), midi: 78, dur: 6, vel: 0.92 },
            { step: at(13, 0), midi: 81, dur: 3, vel: 0.94 },
            { step: at(13, 3), midi: 85, dur: 3, vel: 0.96 },
            { step: at(13, 6), midi: 88, dur: 6, vel: 0.98 },
            { step: at(14, 0), midi: 90, dur: 6, vel: 0.98 }, // F#6!
            { step: at(14, 6), midi: 87, dur: 6, vel: 0.96 },
            { step: at(15, 0), midi: 87, dur: 3, vel: 0.96 },
            { step: at(15, 3), midi: 88, dur: 3, vel: 0.98 },
            { step: at(15, 6), midi: 90, dur: 3, vel: 0.98 },
            { step: at(15, 9), midi: 87, dur: 3, vel: 1.0 }, // D#6 -> resolves straight into Bar 1 E!
          ],
        },
        {
          voice: 'violin',
          pan: -0.14,
          notes: GUILD_ANTHEM_LEAD.map((n) => ({ ...n, vel: (n.vel ?? 0.92) * 0.84 })),
        },
      ],
      drums:
        'C.fR.fS.fR.f' +
        'F.fR.fS.fR.f' +
        'F.fR.fS.fR.f' +
        'F.fR.fS.sS.s' +
        'C.fR.fS.fR.f' +
        'F.fR.fS.fR.f' +
        'F.fR.fS.fR.f' +
        'F.fR.fT.tS.s' +
        'C.fR.fS.fR.f' +
        'F.fR.fS.fR.f' +
        'C.fR.fS.fR.f' +
        'F.fR.fS.sS.s' +
        'C.fR.fS.fR.f' +
        'F.fR.fS.fR.f' +
        'C.fR.fS.fR.f' +
        'T.tS.sT.tSSS',
      drumsMinIntensity: 0,
      drumsGain: 0.94,
      combatDrums:
        'T..H..S..H..' +
        'T..H..S..H.h' +
        'T..H..S..H..' +
        'T..H..S.sS.s' +
        'T..H..S..H..' +
        'T..H..S..H.h' +
        'T..H..S..H..' +
        'T..H..T.tS.s' +
        'T..H..S..H..' +
        'T..H..S..H.h' +
        'T..H..S..H..' +
        'T..H..S.sS.s' +
        'T..H..S..H..' +
        'T..H..S..H.h' +
        'T..H..S..H..' +
        'T.tH.tT.tSSS',
      combatDrumsGain: 0.86,
    },
  },
};
