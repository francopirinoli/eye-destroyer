// Studio Procedural Dark-Fantasy Soundtrack Sequencer & Adaptive Synth Engine
// Supports multi-section 1-2 minute seamlessly looping compositions (DarkFantasySynth + tape warmth)
// while keeping legacy placeholder loops active for tracks not yet overhauled.

import { ResolvedAudioQuality } from '../game/settings';
import { createTapeWarmthCurve, DarkFantasySynth } from './music/synth';
import { BLACK_LOCH_TRACK } from './music/tracks/blackLochTrack';
import { BOSS_TRACK } from './music/tracks/bossTrack';
import { FINAL_BOSS_TRACK } from './music/tracks/finalBossTrack';
import { FLOOR1_TRACK } from './music/tracks/floor1Track';
import { FLOOR2_TRACK } from './music/tracks/floor2Track';
import { FLOOR3_TRACK } from './music/tracks/floor3Track';
import { FLOOR4_TRACK } from './music/tracks/floor4Track';
import { FLOOR5_TRACK } from './music/tracks/floor5Track';
import { FLOOR6_TRACK } from './music/tracks/floor6Track';
import { FLOOR7_TRACK } from './music/tracks/floor7Track';
import { HERO_PARTY_TRACK } from './music/tracks/heroPartyTrack';
import { MINDFLAYER_DEEP_TRACK } from './music/tracks/mindflayerDeepTrack';
import { THRONE_TRACK } from './music/tracks/throneTrack';
import { TITLE_TRACK } from './music/tracks/titleTrack';
import {
  ALL_MUSIC_TRACK_IDS,
  ChordEvent,
  ComposedTrack,
  DrumHitCode,
  MusicPlaybackInfo,
  MusicTrackId,
  NoteEvent,
  RoomAudioMood,
  SongSection,
  SynthVoiceId,
  TRACK_ROLES,
  TRACK_TITLES,
} from './music/types';

export { ALL_MUSIC_TRACK_IDS, TRACK_ROLES, TRACK_TITLES };
export type { ComposedTrack, MusicPlaybackInfo, MusicTrackId, RoomAudioMood };

export const COMPOSED_TRACKS: Partial<Record<MusicTrackId, ComposedTrack>> = {
  title: TITLE_TRACK,
  floor1: FLOOR1_TRACK,
  floor2: FLOOR2_TRACK,
  floor3: FLOOR3_TRACK,
  floor4: FLOOR4_TRACK,
  floor5: FLOOR5_TRACK,
  floor6: FLOOR6_TRACK,
  floor7: FLOOR7_TRACK,
  throne: THRONE_TRACK,
  boss: BOSS_TRACK,
  final_boss: FINAL_BOSS_TRACK,
  hero_party: HERO_PARTY_TRACK,
  black_loch: BLACK_LOCH_TRACK,
  mindflayer_deep: MINDFLAYER_DEEP_TRACK,
};

interface IndexedLayerNote {
  voice: SynthVoiceId;
  pan: number;
  minIntensity: number;
  note: NoteEvent;
}

interface IndexedSection {
  section: SongSection;
  startStep: number;
  startBar: number;
  lengthSteps: number;
  notesByStep: Map<number, IndexedLayerNote[]>;
  chordsByStep: Map<number, ChordEvent[]>;
}

interface IndexedTrack {
  track: ComposedTrack;
  entries: IndexedSection[];
  totalSteps: number;
  totalBars: number;
  loopStartStep: number;
}

const INDEXED_CACHE = new Map<MusicTrackId, IndexedTrack>();

function getIndexedTrack(track: ComposedTrack): IndexedTrack {
  const cached = INDEXED_CACHE.get(track.id);
  if (cached && cached.track === track) return cached;

  const entries: IndexedSection[] = [];
  let cursorStep = 0;
  let cursorBar = 0;

  for (const secId of track.arrangement) {
    const section = track.sections[secId];
    if (!section) continue;
    const lengthSteps = section.bars * track.stepsPerBar;
    const notesByStep = new Map<number, IndexedLayerNote[]>();
    const chordsByStep = new Map<number, ChordEvent[]>();

    for (const layer of section.layers) {
      const layerPan = layer.pan ?? 0;
      const layerMinInt = layer.minIntensity ?? 0;
      for (const note of layer.notes) {
        let bucket = notesByStep.get(note.step);
        if (!bucket) {
          bucket = [];
          notesByStep.set(note.step, bucket);
        }
        bucket.push({
          voice: note.voice ?? layer.voice,
          pan: note.pan ?? layerPan,
          minIntensity: layerMinInt,
          note,
        });
      }
    }

    if (section.chords) {
      for (const chord of section.chords) {
        let bucket = chordsByStep.get(chord.step);
        if (!bucket) {
          bucket = [];
          chordsByStep.set(chord.step, bucket);
        }
        bucket.push(chord);
      }
    }

    entries.push({
      section,
      startStep: cursorStep,
      startBar: cursorBar,
      lengthSteps,
      notesByStep,
      chordsByStep,
    });
    cursorStep += lengthSteps;
    cursorBar += section.bars;
  }

  const loopIdx = Math.max(0, Math.min(entries.length - 1, track.loopStartIndex ?? 0));
  const indexed: IndexedTrack = {
    track,
    entries,
    totalSteps: Math.max(1, cursorStep),
    totalBars: Math.max(1, cursorBar),
    loopStartStep: entries[loopIdx]?.startStep ?? 0,
  };
  INDEXED_CACHE.set(track.id, indexed);
  return indexed;
}

function locateComposedStep(indexed: IndexedTrack, globalStep: number): {
  arrIdx: number;
  entry: IndexedSection;
  stepInSection: number;
  barInSection: number;
  globalBar: number;
} {
  const clamped = ((globalStep % indexed.totalSteps) + indexed.totalSteps) % indexed.totalSteps;
  for (let i = 0; i < indexed.entries.length; i++) {
    const entry = indexed.entries[i];
    if (clamped >= entry.startStep && clamped < entry.startStep + entry.lengthSteps) {
      const stepInSection = clamped - entry.startStep;
      const barInSection = Math.floor(stepInSection / indexed.track.stepsPerBar);
      return {
        arrIdx: i,
        entry,
        stepInSection,
        barInSection,
        globalBar: entry.startBar + barInSection,
      };
    }
  }
  const fallback = indexed.entries[0];
  return { arrIdx: 0, entry: fallback, stepInSection: 0, barInSection: 0, globalBar: 0 };
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface TrackDefinition {
  bpm: number;
  steps: number; // 16th-note steps per loop (32 or 64)
  // Chord pads triggered every 16 steps (once per bar)
  chords: number[][];
  padVoice: 'organ' | 'choir';
  // Bassline: 1 note per 2 steps (8th notes) or null for rest
  bass: (number | null)[];
  // Plucky arpeggio: 16th notes (length = steps) or null
  arp: (number | null)[];
  arpVoice: 'harpsichord' | 'bell';
  // Top lead melody: 8th notes (length = steps / 2) or null
  lead: (number | null)[];
  leadVoice: 'bell' | 'horn' | 'harpsichord';
  // Combat percussion pattern per 16th step: 'T'=timpani, 'S'=snare, 'H'=shaker, 'A'=anvil, '.'=rest
  drums: string;
}

// Hand-crafted medieval / dungeon-synth progressions & melodies!
const TRACKS: Record<MusicTrackId, TrackDefinition> = {
  // TITLE SCREEN — Solemn D Phrygian cathedral drone & distant crystalline bell motif (66 BPM)
  title: {
    bpm: 66,
    steps: 32,
    padVoice: 'choir',
    chords: [
      [50, 57, 62, 65], // Dm
      [51, 58, 63, 67], // Eb (dark Phrygian bII)
    ],
    bass: [38, null, null, null, 38, null, 45, null, 39, null, null, null, 38, null, 33, null],
    arpVoice: 'bell',
    arp: [
      62, null, null, 69, null, null, 65, null, 63, null, null, 62, null, null, 57, null,
      63, null, null, 70, null, null, 67, null, 65, null, null, 63, null, null, 62, null,
    ],
    leadVoice: 'bell',
    lead: [74, null, null, 77, 75, null, 74, null, 75, null, 79, null, 77, null, 74, null],
    drums: 'T.......H.......T.......H.......',
  },

  // FLOOR 1: OSSUARY CRYPTS — Classic D Harmonic Minor medieval dungeon-synth harpsichord & pipe organ (98 BPM)
  floor1: {
    bpm: 98,
    steps: 64,
    padVoice: 'organ',
    chords: [
      [50, 57, 62, 65], // Dm
      [46, 53, 58, 62], // Bb
      [43, 50, 55, 58], // Gm
      [45, 52, 57, 61], // A7 (leading C#!)
    ],
    bass: [
      38, null, 38, 45, 38, null, 41, 45,
      34, null, 34, 41, 34, null, 38, 41,
      31, null, 31, 38, 31, null, 34, 38,
      33, null, 33, 40, 33, 37, 40, 45,
    ],
    arpVoice: 'harpsichord',
    arp: [
      62, 65, 69, 65, 62, 65, 69, 74, 69, 65, 62, 65, 69, 65, 62, 57,
      58, 62, 65, 62, 58, 62, 65, 70, 65, 62, 58, 62, 65, 62, 58, 53,
      55, 58, 62, 58, 55, 58, 62, 67, 62, 58, 55, 58, 62, 58, 55, 50,
      57, 61, 64, 61, 57, 61, 64, 69, 64, 61, 64, 69, 73, 69, 64, 61,
    ],
    leadVoice: 'bell',
    lead: [
      74, null, 77, null, 76, 74, 69, null,
      70, null, 74, null, 70, 69, 65, null,
      67, null, 70, null, 74, 70, 67, 65,
      64, null, 69, null, 73, null, 76, null,
    ],
    drums: 'T..H..T.S...H.T.T..H..T.S..H.T.H' + 'T..H..T.S...H.T.T..H.TT.S.H.S.H.',
  },

  // FLOOR 2: SUNKEN CISTERNS — Eerie echoing E Dorian / Aeolian subterranean water-celesta & choir (86 BPM)
  floor2: {
    bpm: 86,
    steps: 64,
    padVoice: 'choir',
    chords: [
      [52, 59, 64, 67], // Em
      [48, 55, 59, 64], // Cmaj7
      [45, 52, 57, 60], // Am
      [47, 54, 59, 63], // B7 (D# eerie pull!)
    ],
    bass: [
      40, null, null, 47, 40, null, 43, null,
      36, null, null, 43, 36, null, 40, null,
      33, null, null, 40, 33, null, 36, null,
      35, null, null, 42, 35, null, 39, 42,
    ],
    arpVoice: 'bell',
    arp: [
      64, null, 67, 71, null, 76, null, 71, 67, null, 64, null, 71, null, 67, null,
      60, null, 64, 67, null, 71, null, 67, 64, null, 60, null, 67, null, 64, null,
      57, null, 60, 64, null, 69, null, 64, 60, null, 57, null, 64, null, 60, null,
      59, null, 63, 66, null, 71, null, 66, 63, null, 59, null, 66, null, 63, null,
    ],
    leadVoice: 'horn',
    lead: [
      null, null, 76, null, 74, 71, 67, null,
      71, null, 72, null, 71, null, 67, null,
      69, null, 72, null, 76, 72, 69, null,
      71, null, 75, null, 78, null, 75, null,
    ],
    drums: 'T.....H.T...S...T...H...T..HS...' + 'T.....H.T...S..HT...H.T.S...T.H.',
  },

  // FLOOR 3: ALCHEMIST'S CRUCIBLE — Tense F# Phrygian Dominant clockwork brass, harpsichord & anvil ticks (112 BPM)
  floor3: {
    bpm: 112,
    steps: 64,
    padVoice: 'organ',
    chords: [
      [54, 58, 61, 66], // F# major (exotic Phrygian Dominant I)
      [55, 59, 62, 67], // G major (bII tension!)
      [52, 55, 59, 64], // Em (bvii)
      [54, 58, 61, 67], // F#7b9 occult cadence
    ],
    bass: [
      42, 42, null, 49, 42, null, 43, 42,
      43, 43, null, 50, 43, null, 42, 40,
      40, 40, null, 47, 40, null, 43, 42,
      42, 42, 43, 42, 49, null, 46, 42,
    ],
    arpVoice: 'harpsichord',
    arp: [
      66, 67, 70, 73, 70, 67, 66, 61, 66, 67, 70, 73, 76, 73, 70, 67,
      67, 71, 74, 71, 67, 71, 74, 79, 74, 71, 67, 66, 67, 71, 67, 62,
      64, 67, 71, 67, 64, 67, 71, 76, 71, 67, 64, 62, 64, 67, 70, 67,
      66, 70, 73, 70, 66, 67, 70, 73, 78, 73, 70, 67, 66, 61, 58, 61,
    ],
    leadVoice: 'horn',
    lead: [
      78, null, 79, 78, 73, null, 70, 73,
      79, null, 74, null, 71, 74, 79, null,
      76, null, 79, 76, 74, 71, 67, null,
      70, 73, 78, null, 79, 78, 73, null,
    ],
    drums: 'T.A.S.A.T.A.S.AHT.A.S.A.TTASS.A.' + 'T.A.S.A.T.A.S.AHT.A.S.ATT.A.S.AA',
  },

  // FLOOR 4: THE ASHEN FORGE — Pounding C Minor / Locrian War-Timpani, Metallic Anvil Strikes & Brass Horn (118 BPM)
  floor4: {
    bpm: 118,
    steps: 64,
    padVoice: 'organ',
    chords: [
      [48, 55, 60, 63], // Cm
      [49, 55, 61, 65], // Db / Locrian tritone heat!
      [46, 53, 58, 62], // Bb
      [43, 50, 55, 59], // G7 furnace cadence
    ],
    bass: [
      36, 36, null, 43, 36, 37, 36, null,
      37, 37, null, 43, 37, 36, 34, null,
      34, 34, null, 41, 34, 36, 37, null,
      31, 31, 38, 31, 35, 38, 43, 38,
    ],
    arpVoice: 'harpsichord',
    arp: [
      60, 63, 66, 67, 63, 60, 55, 60, 60, 63, 66, 67, 72, 67, 66, 63,
      61, 65, 67, 73, 67, 65, 61, 55, 61, 65, 67, 72, 70, 67, 65, 61,
      58, 62, 65, 70, 65, 62, 58, 53, 58, 62, 65, 70, 74, 70, 65, 62,
      55, 59, 62, 67, 62, 59, 55, 50, 55, 59, 62, 67, 71, 67, 62, 59,
    ],
    leadVoice: 'horn',
    lead: [
      72, null, 67, 66, 67, null, 63, null,
      73, null, 72, 67, 65, null, 61, null,
      70, null, 74, 72, 70, 67, 65, null,
      67, null, 71, null, 74, 72, 71, null,
    ],
    drums: 'T.A.S..AT.T.S.A.T.A.S..ATT.AS.A.' + 'T.A.S..AT.T.S.A.T.AAS.T.T.A.S.AA',
  },

  // FLOOR 5: THE HOARFROST SANCTUM — Crystalline A Dorian / Aeolian Celesta Bells & Glassy Choir Pads (92 BPM)
  floor5: {
    bpm: 92,
    steps: 64,
    padVoice: 'choir',
    chords: [
      [57, 64, 69, 72], // Am9 crystalline shimmer
      [53, 60, 65, 69], // Fmaj7
      [55, 62, 67, 71], // Gmaj7 (bright Dorian gleam)
      [52, 59, 64, 68], // E7 solemn cathedral pull
    ],
    bass: [
      45, null, null, 52, 45, null, 48, null,
      41, null, null, 48, 41, null, 45, null,
      43, null, null, 50, 43, null, 47, null,
      40, null, null, 47, 40, null, 44, 47,
    ],
    arpVoice: 'bell',
    arp: [
      69, 72, 76, 81, 76, 72, 69, null, 72, 76, 81, 84, 81, 76, 72, null,
      65, 69, 72, 77, 72, 69, 65, null, 69, 72, 77, 81, 77, 72, 69, null,
      67, 71, 74, 79, 74, 71, 67, null, 71, 74, 79, 83, 79, 74, 71, null,
      64, 68, 71, 76, 71, 68, 64, null, 68, 71, 76, 80, 76, 71, 68, null,
    ],
    leadVoice: 'bell',
    lead: [
      81, null, 84, null, 83, 81, 76, null,
      77, null, 81, null, 76, null, 72, null,
      79, null, 83, 81, 79, 74, 71, null,
      76, null, 80, null, 83, null, 80, null,
    ],
    drums: 'T.....H.T...S...T..H..H.T...S..H' + 'T.....H.T...S..HT...H.T.S...T.H.',
  },

  // FLOOR 6: THE MYCELIAL ABYSS — G Phrygian pulsing synth bass, eerie choir, hypnotic bell polyrhythms & hollow tribal percussion (104 BPM)
  floor6: {
    bpm: 104,
    steps: 64,
    padVoice: 'choir',
    chords: [
      [55, 62, 67, 70], // Gm
      [56, 63, 68, 72], // Abmaj7 (Phrygian bII bioluminescent tension!)
      [53, 60, 65, 68], // Fm
      [56, 62, 67, 70], // Gm/Ab subterranean pulse
    ],
    bass: [
      43, 43, null, 44, 43, null, 50, 44,
      44, 44, null, 51, 44, null, 43, 41,
      41, 41, null, 48, 41, null, 44, 43,
      44, null, 43, 44, 50, null, 46, 44,
    ],
    arpVoice: 'bell',
    arp: [
      67, null, 70, 74, null, 75, 74, null, 70, null, 67, 70, null, 74, 70, null,
      68, null, 72, 75, null, 79, 75, null, 72, null, 68, 72, null, 75, 72, null,
      65, null, 68, 72, null, 75, 72, null, 68, null, 65, 68, null, 72, 68, null,
      67, null, 68, 70, null, 74, 75, null, 74, null, 70, 68, null, 67, 62, null,
    ],
    leadVoice: 'horn',
    lead: [
      79, null, 80, 79, 74, null, 70, null,
      80, null, 75, null, 72, 75, 79, null,
      77, null, 80, 77, 75, 72, 68, null,
      74, null, 75, 74, 70, null, 67, null,
    ],
    drums: 'T..T..H.T.H.S.H.T..T.HH.T.S.T.H.' + 'T..T..H.T.H.S.HTT..T.TH.S.T.S.H.',
  },

  // FLOOR 7: THE ASTRAL OBSERVATORY — E Lydian / Harmonic Minor Shimmering Orrery Arpeggios, Cathedral Organ & Cosmic Choir (108 BPM)
  floor7: {
    bpm: 108,
    steps: 64,
    padVoice: 'organ',
    chords: [
      [52, 59, 64, 67], // Em9 cosmic base
      [54, 61, 66, 70], // F#maj / Lydian shimmer!
      [48, 55, 60, 66], // Cmaj7#11 (celestial Lydian suspension!)
      [59, 63, 66, 71], // B7 starry cadence
    ],
    bass: [
      40, null, 47, 40, 43, null, 47, 52,
      42, null, 49, 42, 46, null, 49, 54,
      36, null, 43, 36, 42, null, 47, 43,
      35, null, 42, 35, 39, 42, 47, 51,
    ],
    arpVoice: 'bell',
    arp: [
      76, 79, 83, 88, 83, 79, 76, 71, 76, 79, 83, 86, 83, 79, 76, 71,
      78, 82, 85, 90, 85, 82, 78, 73, 78, 82, 85, 88, 85, 82, 78, 73,
      72, 76, 79, 84, 83, 79, 76, 72, 72, 78, 79, 84, 86, 84, 79, 76,
      71, 75, 78, 83, 78, 75, 71, 66, 75, 78, 83, 87, 83, 78, 75, 71,
    ],
    leadVoice: 'bell',
    lead: [
      88, null, 86, 83, 79, null, 76, null,
      85, null, 82, null, 78, 82, 85, null,
      84, null, 83, 79, 78, null, 76, null,
      83, null, 87, null, 90, null, 87, null,
    ],
    drums: 'T..H.ST.T..H.S.HT..H.ST.T.H.S.H.' + 'T..H.ST.T..H.S.HT.TH.ST.TT.HS.HH',
  },

  // FINALE: THRONE OF THE FIRST EYE — Apocalyptic C Harmonic Minor Gothic Cathedral Organ & Doom Timpani (120 BPM)
  throne: {
    bpm: 120,
    steps: 64,
    padVoice: 'organ',
    chords: [
      [48, 55, 60, 63], // Cm
      [44, 51, 56, 60], // Ab
      [41, 48, 53, 56], // Fm
      [43, 50, 55, 59], // G7
    ],
    bass: [
      36, 36, 43, 36, 39, 36, 43, 48,
      32, 32, 39, 32, 36, 32, 39, 44,
      29, 29, 36, 29, 32, 29, 36, 41,
      31, 31, 38, 31, 35, 38, 43, 47,
    ],
    arpVoice: 'harpsichord',
    arp: [
      60, 63, 67, 72, 67, 63, 60, 67, 60, 63, 67, 72, 75, 72, 67, 63,
      56, 60, 63, 68, 63, 60, 56, 63, 56, 60, 63, 68, 72, 68, 63, 60,
      53, 56, 60, 65, 60, 56, 53, 60, 53, 56, 60, 65, 68, 65, 60, 56,
      55, 59, 62, 67, 62, 59, 55, 62, 55, 59, 62, 67, 71, 67, 62, 59,
    ],
    leadVoice: 'horn',
    lead: [
      72, null, 75, 74, 72, null, 67, null,
      68, null, 72, 75, 74, null, 72, null,
      77, null, 75, 72, 68, null, 72, 75,
      74, null, 71, null, 79, 77, 74, 71,
    ],
    drums: 'T..HS.T.T.H.S.HTT..HS.T.TT.HS.SS' + 'T..HS.T.T.H.S.HTT.T.S.T.T.S.S.SS',
  },

  // BOSS BATTLE — Relentless C# Harmonic Minor Baroque Metal / Dungeon Boss Theme (134 BPM)
  boss: {
    bpm: 134,
    steps: 64,
    padVoice: 'organ',
    chords: [
      [49, 56, 61, 64], // C#m
      [45, 52, 57, 61], // A
      [42, 49, 54, 57], // F#m
      [44, 51, 56, 60], // G#7
    ],
    bass: [
      37, 37, 44, 37, 37, 40, 44, 49,
      33, 33, 40, 33, 33, 37, 40, 45,
      30, 30, 37, 30, 30, 33, 37, 42,
      32, 32, 39, 32, 36, 39, 44, 48,
    ],
    arpVoice: 'harpsichord',
    arp: [
      61, 64, 68, 73, 68, 64, 61, 68, 61, 64, 68, 73, 76, 73, 68, 64,
      57, 61, 64, 69, 64, 61, 57, 64, 57, 61, 64, 69, 73, 69, 64, 61,
      54, 57, 61, 66, 61, 57, 54, 61, 54, 57, 61, 66, 69, 66, 61, 57,
      56, 60, 63, 68, 63, 60, 56, 63, 60, 63, 68, 72, 75, 72, 68, 63,
    ],
    leadVoice: 'horn',
    lead: [
      73, 76, 80, null, 76, 73, 68, 73,
      81, null, 80, 76, 73, null, 69, null,
      78, 76, 73, 69, 66, null, 73, 76,
      75, null, 72, 75, 80, null, 84, 80,
    ],
    drums: 'T.H.S.HTT.H.S.H.T.H.S.HTT.T.S.SS' + 'T.H.S.HTT.H.S.H.T.TTS.H.T.S.SSSS',
  },

  // FINAL BOSS: XANATHOS — Thunderous C Harmonic Minor / Phrygian Dominant Cathedral Organ, Frantic Harpsichord & War Drums (132 BPM)
  final_boss: {
    bpm: 132,
    steps: 64,
    padVoice: 'organ',
    chords: [
      [48, 55, 60, 63], // Cm
      [49, 55, 61, 65], // Db (imperial Phrygian dread!)
      [44, 51, 56, 60], // Ab
      [43, 50, 55, 59], // G7 apocalyptic resolution
    ],
    bass: [
      36, 36, 43, 36, 39, 43, 48, 43,
      37, 37, 44, 37, 41, 44, 49, 44,
      32, 32, 39, 32, 36, 39, 44, 39,
      31, 31, 38, 31, 35, 38, 43, 47,
    ],
    arpVoice: 'harpsichord',
    arp: [
      60, 63, 67, 72, 75, 72, 67, 63, 60, 67, 72, 75, 79, 75, 72, 67,
      61, 65, 68, 73, 77, 73, 68, 65, 61, 68, 73, 77, 80, 77, 73, 68,
      56, 60, 63, 68, 72, 68, 63, 60, 56, 63, 68, 72, 75, 72, 68, 63,
      55, 59, 62, 67, 71, 67, 62, 59, 62, 67, 71, 74, 79, 74, 71, 67,
    ],
    leadVoice: 'horn',
    lead: [
      72, 75, 79, null, 80, 79, 75, 72,
      73, null, 80, 77, 73, null, 72, null,
      75, 79, 80, null, 84, 80, 79, 75,
      74, null, 71, 74, 79, null, 83, 79,
    ],
    drums: 'T.A.S.HTT.A.S.H.T.A.S.HTT.A.S.SS' + 'T.A.S.HTT.A.S.H.T.TTS.A.T.S.SSSS',
  },

  // 4-HERO ADVENTURING PARTY — Spirited G Dorian Heroic-Dark RPG Duel Fanfare (128 BPM)
  hero_party: {
    bpm: 128,
    steps: 64,
    padVoice: 'organ',
    chords: [
      [43, 50, 55, 58], // Gm
      [41, 48, 53, 57], // F
      [48, 55, 60, 64], // C (bright Dorian IV!)
      [45, 50, 57, 62], // Dsus4 -> D
    ],
    bass: [
      43, 43, 50, 43, 46, 43, 50, 55,
      41, 41, 48, 41, 45, 41, 48, 53,
      36, 36, 43, 36, 40, 36, 43, 48,
      38, 38, 45, 38, 42, 45, 50, 45,
    ],
    arpVoice: 'harpsichord',
    arp: [
      67, 70, 74, 70, 67, 74, 79, 74, 67, 70, 74, 70, 67, 62, 67, 70,
      65, 69, 72, 69, 65, 72, 77, 72, 65, 69, 72, 69, 65, 60, 65, 69,
      60, 64, 67, 64, 60, 67, 72, 67, 64, 67, 72, 76, 72, 67, 64, 60,
      62, 67, 69, 67, 62, 66, 69, 74, 69, 66, 62, 66, 69, 74, 78, 74,
    ],
    leadVoice: 'horn',
    lead: [
      74, null, 79, 77, 74, 70, 74, null,
      72, null, 77, 74, 72, 69, 72, null,
      76, null, 79, 81, 79, 76, 72, 74,
      74, null, 78, null, 81, null, 78, null,
    ],
    drums: 'T..HS.T.T.H.S.H.T..HS.T.TT.HS.S.' + 'T..HS.T.T.H.S.H.T.H.S.T.T.S.S.SS',
  },

  // SECRET FLOOR C: THE BLACK LOCH (legacy fallback; composed track BLACK_LOCH_TRACK plays by default)
  black_loch: {
    bpm: 84,
    steps: 32,
    padVoice: 'choir',
    chords: [
      [50, 57, 62, 65],
      [46, 53, 57, 62],
    ],
    bass: [38, null, 45, null, 38, null, 41, null, 34, null, 41, null, 39, null, 38, null],
    arpVoice: 'bell',
    arp: [
      62, null, 65, null, 69, null, 65, null, 62, null, 64, null, 69, null, 64, null,
      58, null, 62, null, 65, null, 62, null, 63, null, 67, null, 70, null, 67, null,
    ],
    leadVoice: 'bell',
    lead: [69, null, 77, 76, 74, null, 69, null, 75, null, 74, null, 70, null, 69, null],
    drums: 'T.....H.T...S...T.....H.T...S...',
  },

  // SECRET FLOOR B: THE MIND-FLAYER DEEP (legacy fallback; composed track MINDFLAYER_DEEP_TRACK plays by default)
  mindflayer_deep: {
    bpm: 92,
    steps: 32,
    padVoice: 'choir',
    chords: [
      [54, 60, 66, 69],
      [55, 62, 66, 71],
    ],
    bass: [42, null, 48, null, 42, null, 45, null, 43, null, 42, null, 40, null, 37, null],
    arpVoice: 'bell',
    arp: [
      66, null, 72, null, 69, null, 66, null, 67, null, 71, null, 74, null, 71, null,
      64, null, 71, null, 67, null, 64, null, 66, null, 70, null, 73, null, 70, null,
    ],
    leadVoice: 'horn',
    lead: [78, null, 79, 84, 83, null, 79, null, 82, null, 79, null, 78, null, 76, null],
    drums: 'T..H..T.S...H...T..H..T.S...H...',
  },
};

export class DungeonSynthMusic {
  private ctx: AudioContext | null = null;
  private dryBus: GainNode | null = null;
  private wetBus: GainNode | null = null;
  private tapeWarmth: WaveShaperNode | null = null;
  private busFilter: BiquadFilterNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private synth: DarkFantasySynth | null = null;

  private trackId: MusicTrackId = 'title';
  private enabled = true;
  private masterMuted = false;
  private volumeScale = 0.75; // 0..1 user Music Volume setting
  private playing = false;
  private stepIndex = 0;
  private lastScheduledStep = 0;
  private nextStepTime = 0;
  private schedulerHandle: number | null = null;
  private schedulerWorker: Worker | null = null;
  private quality: ResolvedAudioQuality = 'balanced';

  // Dynamic adaptive layers!
  private combatIntensity = 0; // 0 = calm exploration, 1 = fierce combat
  private targetIntensity = 0;
  private bossEnraged = false; // Boss Phase 2/3 slight tempo adrenaline!
  private mood: RoomAudioMood = 'normal';
  private muffled = false;

  attach(
    ctx: AudioContext,
    masterDest: AudioNode,
    reverbInput: AudioNode,
    reverbOutput: AudioNode,
    noiseBuffer: AudioBuffer,
    quality: ResolvedAudioQuality = 'balanced',
  ): void {
    if (this.ctx === ctx) return;
    this.ctx = ctx;
    this.noiseBuffer = noiseBuffer;
    this.quality = quality;

    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = this.enabled && !this.masterMuted ? 0.62 * this.volumeScale : 0;

    this.busFilter = ctx.createBiquadFilter();
    this.busFilter.type = 'lowpass';
    this.busFilter.frequency.value = 16000;
    this.busFilter.Q.value = 0.7;

    this.tapeWarmth = ctx.createWaveShaper();
    this.tapeWarmth.curve = createTapeWarmthCurve();
    // Avoid 2x FIR oversampling cost on balanced/low tiers (zero audible loss in dungeon mix!)
    this.tapeWarmth.oversample = quality === 'high' ? '2x' : 'none';

    this.dryBus = ctx.createGain();
    this.dryBus.gain.value = quality === 'low' ? 0.88 : 0.76;

    this.wetBus = ctx.createGain();
    this.wetBus.gain.value = quality === 'low' ? 0.0001 : 0.56;

    this.dryBus.connect(this.tapeWarmth);
    this.wetBus.connect(reverbInput);
    reverbOutput.connect(this.tapeWarmth);
    this.tapeWarmth.connect(this.busFilter);
    this.busFilter.connect(this.musicGain);
    this.musicGain.connect(masterDest);

    this.synth = new DarkFantasySynth(ctx, this.dryBus, this.wetBus, noiseBuffer, quality);
    this.startScheduler();
  }

  setQuality(quality: ResolvedAudioQuality): void {
    this.quality = quality;
    if (this.tapeWarmth) {
      this.tapeWarmth.oversample = quality === 'high' ? '2x' : 'none';
    }
    if (this.ctx && this.dryBus && this.wetBus) {
      const now = this.ctx.currentTime;
      this.dryBus.gain.setTargetAtTime(quality === 'low' ? 0.88 : 0.76, now, 0.04);
      this.wetBus.gain.setTargetAtTime(quality === 'low' ? 0.0001 : 0.56, now, 0.04);
    }
    this.synth?.setQuality(quality);
  }

  getQuality(): ResolvedAudioQuality {
    return this.quality;
  }

  getPluckCacheSize(): number {
    return this.synth?.getPluckCacheSize() ?? 0;
  }

  private startScheduler(): void {
    if (this.playing || !this.ctx) return;
    this.playing = true;
    this.nextStepTime = this.ctx.currentTime + 0.08;
    if (this.schedulerHandle !== null) {
      window.clearInterval(this.schedulerHandle);
      this.schedulerHandle = null;
    }
    if (this.schedulerWorker) {
      this.schedulerWorker.terminate();
      this.schedulerWorker = null;
    }
    // Drive the audio lookahead clock from a tiny off-main-thread Web Worker so heavy frames or
    // browser timer throttling NEVER starve note scheduling and cause music skipping!
    try {
      if (typeof Worker !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
        const blob = new Blob(['setInterval(() => postMessage(0), 40);'], { type: 'application/javascript' });
        const url = URL.createObjectURL(blob);
        const worker = new Worker(url);
        URL.revokeObjectURL(url);
        worker.onmessage = () => this.tick();
        this.schedulerWorker = worker;
        return;
      }
    } catch {
      // Fall back cleanly to standard window interval if sandboxed CSP blocks Blob workers
    }
    this.schedulerHandle = window.setInterval(() => this.tick(), 40);
  }

  getTrackId(): MusicTrackId {
    return this.trackId;
  }

  getTrackTitle(): string {
    return COMPOSED_TRACKS[this.trackId]?.title ?? TRACK_TITLES[this.trackId];
  }

  isComposedTrack(id: MusicTrackId): boolean {
    return Boolean(COMPOSED_TRACKS[id]);
  }

  getComposedSections(id: MusicTrackId): { id: string; label: string; bars: number; startBar: number }[] {
    const composed = COMPOSED_TRACKS[id];
    if (!composed) return [];
    const indexed = getIndexedTrack(composed);
    return indexed.entries.map((entry) => ({
      id: entry.section.id,
      label: entry.section.label,
      bars: entry.section.bars,
      startBar: entry.startBar + 1,
    }));
  }

  jumpToSection(sectionIdx: number): void {
    const composed = COMPOSED_TRACKS[this.trackId];
    if (!composed) return;
    const indexed = getIndexedTrack(composed);
    if (indexed.entries.length === 0) return;
    const clampedIdx = Math.max(0, Math.min(indexed.entries.length - 1, sectionIdx));
    const targetStep = indexed.entries[clampedIdx].startStep;
    this.stepIndex = targetStep;
    this.lastScheduledStep = targetStep;
    if (this.ctx) {
      this.nextStepTime = this.ctx.currentTime + 0.05;
    }
  }

  restartTrack(): void {
    this.stepIndex = 0;
    this.lastScheduledStep = 0;
    if (this.ctx) {
      this.nextStepTime = this.ctx.currentTime + 0.05;
    }
  }

  getPlaybackInfo(): MusicPlaybackInfo {
    const isPlaying = Boolean(
      this.ctx && this.ctx.state === 'running' && this.enabled && !this.masterMuted && this.playing,
    );
    const composed = COMPOSED_TRACKS[this.trackId];
    if (composed) {
      const indexed = getIndexedTrack(composed);
      const effBpm =
        composed.bpm + ((this.trackId === 'boss' || this.trackId === 'final_boss') && this.bossEnraged ? 9 : 0);
      const stepDur = 60 / effBpm / 4;
      const loc = locateComposedStep(indexed, this.lastScheduledStep);
      return {
        trackId: this.trackId,
        title: composed.title,
        subtitle: composed.subtitle,
        isComposed: true,
        isPlaying,
        bpm: effBpm,
        sectionIndex: loc.arrIdx,
        sectionLabel: loc.entry.section.label,
        currentBar: loc.globalBar + 1,
        totalBars: indexed.totalBars,
        elapsedSec: this.lastScheduledStep * stepDur,
        totalSec: indexed.totalSteps * stepDur,
        combatIntensity: this.combatIntensity,
      };
    }

    const legacy = TRACKS[this.trackId];
    const effBpm =
      legacy.bpm + ((this.trackId === 'boss' || this.trackId === 'final_boss') && this.bossEnraged ? 9 : 0);
    const stepDur = 60 / effBpm / 4;
    const safeStep = this.lastScheduledStep % legacy.steps;
    return {
      trackId: this.trackId,
      title: TRACK_TITLES[this.trackId],
      subtitle: 'Legacy Placeholder Loop (Pending Overhaul)',
      isComposed: false,
      isPlaying,
      bpm: effBpm,
      sectionIndex: 0,
      sectionLabel: 'PLACEHOLDER LOOP',
      currentBar: Math.floor(safeStep / 16) + 1,
      totalBars: Math.max(1, Math.floor(legacy.steps / 16)),
      elapsedSec: safeStep * stepDur,
      totalSec: legacy.steps * stepDur,
      combatIntensity: this.combatIntensity,
    };
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.syncOutputGain();
  }

  setMasterMuted(muted: boolean): void {
    this.masterMuted = muted;
    this.syncOutputGain();
  }

  toggleEnabled(): boolean {
    this.enabled = !this.enabled;
    this.syncOutputGain();
    return this.enabled;
  }

  setVolume(vol01: number): void {
    this.volumeScale = Math.max(0, Math.min(1, vol01));
    this.syncOutputGain();
  }

  private syncOutputGain(): void {
    if (!this.ctx || !this.musicGain) return;
    const target = this.enabled && !this.masterMuted ? Math.max(0.0001, 0.62 * this.volumeScale) : 0.0001;
    this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
  }

  setState(track: MusicTrackId, inCombat: boolean, mood: RoomAudioMood = 'normal', bossEnraged = false): boolean {
    let changed = false;
    if (track !== this.trackId) {
      this.trackId = track;
      this.stepIndex = 0;
      this.lastScheduledStep = 0;
      changed = true;
      if (this.ctx) {
        // Gentle cross-fade dip when transitioning between dungeon floors or boss themes!
        const now = this.ctx.currentTime;
        const targetGain = Math.max(0.0001, 0.62 * this.volumeScale);
        if (this.musicGain && this.enabled && !this.masterMuted) {
          this.musicGain.gain.cancelScheduledValues(now);
          this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, now);
          this.musicGain.gain.linearRampToValueAtTime(Math.max(0.0001, targetGain * 0.18), now + 0.09);
          this.musicGain.gain.linearRampToValueAtTime(targetGain, now + 0.42);
        }
        this.nextStepTime = Math.max(this.nextStepTime, now + 0.1);
      }
      const nextComposed = COMPOSED_TRACKS[track];
      if (nextComposed && this.synth) {
        this.synth.setDelayTempo(nextComposed.bpm);
      }
    }
    this.targetIntensity =
      track === 'boss' || track === 'final_boss' || track === 'hero_party' ? 1 : inCombat ? 1 : 0;
    this.mood = mood;
    this.bossEnraged = bossEnraged;
    this.syncFilter();
    return changed;
  }

  setMuffled(muffled: boolean): void {
    if (this.muffled === muffled) return;
    this.muffled = muffled;
    this.syncFilter();
  }

  private syncFilter(): void {
    if (!this.ctx || !this.busFilter) return;
    const cutoff = this.muffled
      ? 680
      : this.mood === 'sanctum'
        ? 4200
        : this.mood === 'pact'
          ? 2800
          : 15500;
    this.busFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.12);
  }

  private tick(): void {
    if (!this.ctx || !this.playing || this.ctx.state !== 'running') return;
    if (!this.enabled || this.masterMuted) {
      // Keep clock caught up silently so resuming never bursts stale notes
      this.nextStepTime = this.ctx.currentTime + 0.06;
      return;
    }

    // Smoothly approach target combat intensity
    this.combatIntensity += (this.targetIntensity - this.combatIntensity) * 0.12;

    const now = this.ctx.currentTime;
    // Recover cleanly if tab was backgrounded
    if (this.nextStepTime < now - 0.35) {
      this.nextStepTime = now + 0.06;
    }

    // Generous 0.30s hardware audio lookahead absorbs main-thread frame spikes cleanly on low-end devices!
    const lookAhead = 0.3;
    const composed = COMPOSED_TRACKS[this.trackId];

    if (composed && this.synth) {
      const indexed = getIndexedTrack(composed);
      const effBpm =
        composed.bpm + ((this.trackId === 'boss' || this.trackId === 'final_boss') && this.bossEnraged ? 9 : 0);
      const stepDur = 60 / effBpm / 4; // 16th-note duration

      while (this.nextStepTime < now + lookAhead) {
        this.lastScheduledStep = this.stepIndex;
        this.scheduleComposedStep(composed, indexed, this.stepIndex, this.nextStepTime, stepDur);
        this.nextStepTime += stepDur;
        this.stepIndex += 1;
        if (this.stepIndex >= indexed.totalSteps) {
          this.stepIndex = indexed.loopStartStep;
        }
      }
      return;
    }

    while (this.nextStepTime < now + lookAhead) {
      this.lastScheduledStep = this.stepIndex;
      this.scheduleStep(this.stepIndex, this.nextStepTime);
      const track = TRACKS[this.trackId];
      const effBpm =
        track.bpm + ((this.trackId === 'boss' || this.trackId === 'final_boss') && this.bossEnraged ? 9 : 0);
      const stepDur = 60 / effBpm / 4; // 16th-note duration
      this.nextStepTime += stepDur;
      this.stepIndex = (this.stepIndex + 1) % track.steps;
    }
  }

  private scheduleComposedStep(
    track: ComposedTrack,
    indexed: IndexedTrack,
    globalStep: number,
    time: number,
    stepDur: number,
  ): void {
    if (!this.synth) return;
    const loc = locateComposedStep(indexed, globalStep);
    const { entry, stepInSection, barInSection } = loc;
    const section = entry.section;

    const swingOff = stepInSection % 2 === 1 && track.swing ? stepDur * track.swing : 0;
    const t = time + swingOff;

    // 1. Harmonic Chords (Cathedral Pipe Organ, Dual-Formant Choir, Accordion, Bloom Synth, Cello)
    const chords = entry.chordsByStep.get(stepInSection);
    if (chords) {
      for (const ch of chords) {
        this.synth.playChord(ch.voice, ch.notes, t, ch.dur * stepDur, ch.vel ?? 0.6, ch.pan ?? 0);
      }
      if (this.mood === 'pact' && stepInSection % track.stepsPerBar === 0 && chords[0]?.notes.length) {
        this.synth.playNote('celesta', chords[0].notes[0] + 18, t + stepDur * 2, stepDur * 6, 0.35, 0.2);
      }
    }

    // 2. Melodic & Ostinato Instrumental Layers (Nylon Guitar, Lute, Harpsichord, Violin, Cello, Accordion, Celesta, Contrabass...)
    const layerNotes = entry.notesByStep.get(stepInSection);
    if (layerNotes) {
      for (const item of layerNotes) {
        if (item.minIntensity > 0 && this.combatIntensity < item.minIntensity) {
          continue;
        }
        const dynScale =
          item.minIntensity > 0
            ? Math.min(
                1,
                0.35 + 0.65 * ((this.combatIntensity - item.minIntensity) / Math.max(0.15, 1 - item.minIntensity)),
              )
            : 1;
        this.synth.playNote(
          item.voice,
          item.note.midi,
          t,
          item.note.dur * stepDur,
          (item.note.vel ?? 0.75) * dynScale,
          item.pan,
        );
      }
    }

    // 3. Pitched Orchestral & Chamber Percussion (Exploration pulse + optional Adaptive Combat layer!)
    const roots = section.timpaniRoots;
    const rootMidi = roots && roots.length > 0 ? roots[barInSection % roots.length] : 38;

    if (section.drums && stepInSection < section.drums.length) {
      const code = section.drums[stepInSection];
      const minInt = section.drumsMinIntensity ?? 0.15;
      if (code && code !== '.' && (minInt <= 0 || this.combatIntensity >= minInt)) {
        const intensityScale = minInt <= 0 ? 1 : Math.min(1, 0.35 + 0.65 * this.combatIntensity);
        const gainScale = (section.drumsGain ?? 0.85) * intensityScale;
        this.synth.playDrum(code as DrumHitCode, t, gainScale, rootMidi);
      }
    }

    if (section.combatDrums && stepInSection < section.combatDrums.length && this.combatIntensity >= 0.15) {
      const cCode = section.combatDrums[stepInSection];
      if (cCode && cCode !== '.') {
        const cGain = (section.combatDrumsGain ?? 0.88) * Math.min(1, 0.25 + 0.75 * this.combatIntensity);
        this.synth.playDrum(cCode as DrumHitCode, t, cGain, rootMidi);
      }
    }
  }

  private scheduleStep(step: number, time: number): void {
    const track = TRACKS[this.trackId];
    const effBpm =
      track.bpm + ((this.trackId === 'boss' || this.trackId === 'final_boss') && this.bossEnraged ? 9 : 0);
    const stepDur = 60 / effBpm / 4;
    const intense = this.combatIntensity;

    // 1. Bar-Start Cathedral Organ / Ghostly Choir Chord Pad (every 16 steps = 1 full bar)
    if (step % 16 === 0) {
      const barIdx = Math.floor(step / 16) % track.chords.length;
      const chord = track.chords[barIdx];
      const barDur = stepDur * 16;
      if (track.padVoice === 'choir') {
        this.playChoirPad(chord, time, barDur, 0.14);
      } else {
        this.playOrganChord(chord, time, barDur, 0.13 + intense * 0.04);
      }
      // Subtle eldritch tritone bell overtone inside Pact Shrine!
      if (this.mood === 'pact') {
        this.playBell(chord[0] + 18, time + stepDur * 2, stepDur * 8, 0.08);
      }
    }

    // 2. Deep Contrabass / Synth Bass (every 2 steps = 8th note)
    if (step % 2 === 0) {
      const bNote = track.bass[(step / 2) % track.bass.length];
      if (bNote !== null) {
        const bassVol = (this.trackId === 'title' ? 0.18 : 0.16 + intense * 0.11);
        this.playBass(bNote, time, stepDur * 1.85, bassVol, intense > 0.45);
      }
    }

    // 3. Arpeggiator (Harpsichord Lute / Water-Bell Celesta, every 16th step)
    const arpNote = track.arp[step % track.arp.length];
    if (arpNote !== null) {
      // During quiet exploration on Floors 1-4, thin out off-beat 16ths slightly for spacious atmosphere!
      const sparseSkip =
        intense < 0.3 &&
        this.trackId !== 'title' &&
        step % 2 === 1 &&
        (step % 4 === 3);
      if (!sparseSkip) {
        if (track.arpVoice === 'bell') {
          this.playBell(arpNote, time, stepDur * 3.8, 0.095 + intense * 0.03);
        } else {
          this.playHarpsichord(arpNote, time, stepDur * 1.6, 0.09 + intense * 0.045);
        }
      }
    }

    // 4. Lead Melody (every 2 steps = 8th note; blooms prominently in combat or bars 3-4 of exploration!)
    if (step % 2 === 0) {
      const leadNote = track.lead[(step / 2) % track.lead.length];
      const allowLead =
        this.trackId === 'boss' ||
        this.trackId === 'hero_party' ||
        this.trackId === 'title' ||
        intense > 0.35 ||
        step >= 32;
      if (leadNote !== null && allowLead) {
        const lVol = 0.12 + intense * 0.05;
        if (track.leadVoice === 'bell') {
          this.playBell(leadNote, time, stepDur * 4.5, lVol);
        } else if (track.leadVoice === 'horn') {
          this.playHornLead(leadNote, time, stepDur * 2.4, lVol);
        } else {
          this.playHarpsichord(leadNote, time, stepDur * 2.1, lVol * 1.1);
        }
      }
    }

    // 5. Adaptive Dungeon Percussion Layer (Timpani, Snare, Bone-Shaker, Alchemist Anvil!)
    if (intense > 0.15 && this.trackId !== 'title') {
      const ch = track.drums[step % track.drums.length];
      if (ch && ch !== '.') {
        this.playDrum(ch as 'T' | 'S' | 'H' | 'A', time, intense);
      }
    }
  }

  // --- DUNGEON-SYNTH INSTRUMENT VOICES ---

  private playOrganChord(midiNotes: number[], time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.dryBus || !this.wetBus) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920, time);
    filter.frequency.linearRampToValueAtTime(1450, time + dur * 0.35);
    filter.frequency.linearRampToValueAtTime(760, time + dur);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol / midiNotes.length, time + 0.12);
    env.gain.setValueAtTime((vol / midiNotes.length) * 0.9, time + dur - 0.15);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.08);

    filter.connect(env);
    env.connect(this.dryBus);
    env.connect(this.wetBus);

    for (let i = 0; i < midiNotes.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = i === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(midiNotes[i]), time);
      osc.detune.setValueAtTime((i - 1.5) * 4, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.1);
    }
  }

  private playChoirPad(midiNotes: number[], time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.dryBus || !this.wetBus) return;
    const formant = this.ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(680, time);
    formant.frequency.linearRampToValueAtTime(940, time + dur * 0.5);
    formant.frequency.linearRampToValueAtTime(620, time + dur);
    formant.Q.value = 1.6;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol / midiNotes.length, time + 0.35);
    env.gain.setValueAtTime((vol / midiNotes.length) * 0.85, time + dur - 0.3);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.15);

    formant.connect(env);
    env.connect(this.wetBus);
    env.connect(this.dryBus);

    for (let i = 0; i < midiNotes.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToFreq(midiNotes[i]), time);
      osc.detune.setValueAtTime((i % 2 === 0 ? -6 : 6), time);
      osc.connect(formant);
      osc.start(time);
      osc.stop(time + dur + 0.2);
    }
  }

  private playHarpsichord(midi: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.dryBus || !this.wetBus) return;
    const freq = midiToFreq(midi);
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(freq * 2, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3400, time);
    filter.frequency.exponentialRampToValueAtTime(520, time + Math.min(0.22, dur));
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.28;

    osc.connect(filter);
    osc2.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.dryBus);
    gain.connect(this.wetBus);

    osc.start(time);
    osc2.start(time);
    osc.stop(time + dur + 0.02);
    osc2.stop(time + dur + 0.02);
  }

  private playBell(midi: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.dryBus || !this.wetBus) return;
    const freq = midiToFreq(midi);
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);

    // Classic crystalline bell partial (~2.756x ratio)
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2.756, time);

    const g1 = this.ctx.createGain();
    g1.gain.setValueAtTime(0.0001, time);
    g1.gain.linearRampToValueAtTime(vol, time + 0.008);
    g1.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.0001, time);
    g2.gain.linearRampToValueAtTime(vol * 0.24, time + 0.005);
    g2.gain.exponentialRampToValueAtTime(0.0001, time + dur * 0.42);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(this.dryBus);
    g1.connect(this.wetBus);
    g2.connect(this.wetBus);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.03);
    osc2.stop(time + dur * 0.45 + 0.02);
  }

  private playHornLead(midi: number, time: number, dur: number, vol: number): void {
    if (!this.ctx || !this.dryBus || !this.wetBus) return;
    const freq = midiToFreq(midi);
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, time);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq, time);
    osc2.detune.setValueAtTime(7, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(380, time);
    filter.frequency.exponentialRampToValueAtTime(1950, time + Math.min(0.09, dur * 0.35));
    filter.frequency.exponentialRampToValueAtTime(880, time + dur);
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.04);
    gain.gain.setValueAtTime(vol * 0.85, time + dur * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.dryBus);
    gain.connect(this.wetBus);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.03);
    osc2.stop(time + dur + 0.03);
  }

  private playBass(midi: number, time: number, dur: number, vol: number, drive: boolean): void {
    if (!this.ctx || !this.dryBus) return;
    const freq = midiToFreq(midi);
    const osc = this.ctx.createOscillator();
    osc.type = drive ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(drive ? 520 : 280, time);
    filter.frequency.exponentialRampToValueAtTime(140, time + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.dryBus);

    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playDrum(kind: 'T' | 'S' | 'H' | 'A', time: number, intensity: number): void {
    if (!this.ctx || !this.dryBus || !this.wetBus || !this.noiseBuffer) return;

    if (kind === 'T') {
      // Deep Resonant Dungeon Timpani / War Drum
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(108, time);
      osc.frequency.exponentialRampToValueAtTime(44, time + 0.16);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(0.24 * intensity, time + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.2);
      osc.connect(gain);
      gain.connect(this.dryBus);
      gain.connect(this.wetBus);
      osc.start(time);
      osc.stop(time + 0.22);
    } else if (kind === 'S') {
      // Crisp Medieval Field Snare (body + filtered noise rattle)
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(1650, time);
      flt.Q.value = 0.9;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.14 * intensity, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
      src.connect(flt);
      flt.connect(gain);
      gain.connect(this.dryBus);
      gain.connect(this.wetBus);
      src.start(time, Math.random() * 0.5, 0.13);
    } else if (kind === 'H') {
      // Delicate Bone-Shaker / Tambourine Tick
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'highpass';
      flt.frequency.setValueAtTime(5800, time);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.065 * intensity, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
      src.connect(flt);
      flt.connect(gain);
      gain.connect(this.dryBus);
      src.start(time, Math.random() * 0.8, 0.06);
    } else if (kind === 'A') {
      // Floor 3 Alchemist's Crucible Metallic Clockwork Anvil Ping!
      for (const f of [1460, 2295]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, time);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.055 * intensity, time);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);
        osc.connect(gain);
        gain.connect(this.wetBus);
        osc.start(time);
        osc.stop(time + 0.1);
      }
    }
  }
}
