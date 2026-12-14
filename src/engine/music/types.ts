export type MusicTrackId =
  | 'title'
  | 'floor1'
  | 'floor2'
  | 'floor3'
  | 'floor4'
  | 'floor5'
  | 'floor6'
  | 'floor7'
  | 'throne'
  | 'boss'
  | 'final_boss'
  | 'hero_party'
  | 'black_loch'
  | 'mindflayer_deep';

export type RoomAudioMood = 'normal' | 'sanctum' | 'pact';

export const TRACK_TITLES: Record<MusicTrackId, string> = {
  title: 'GAZE OF THE ABYSS',
  floor1: 'CATACOMBS OF BONE',
  floor2: 'DROWNED AQUEDUCTS',
  floor3: 'BRASS & BRIMSTONE',
  floor4: 'ANVIL OF CINDERS',
  floor5: 'CATHEDRAL OF PERMAFROST',
  floor6: 'ROOTS OF THE SPORES',
  floor7: 'ORRERY OF THE VOID',
  throne: 'CITADEL OF PARANOIA',
  boss: 'WRATH OF THE SOVEREIGN',
  final_boss: 'APOTHEOSIS OF THE FIRST EYE',
  hero_party: 'BLADES OF THE GUILD',
  black_loch: 'DEPTHS OF THE BLACK LOCH',
  mindflayer_deep: 'CHOIR OF THE ELDER BRAIN',
};

export type SynthVoiceId =
  | 'nylonGuitar'
  | 'lute'
  | 'harpsichord'
  | 'celesta'
  | 'boneMarimba'
  | 'pizzicato'
  | 'glassHarp'
  | 'bassClarinet'
  | 'waterDrop'
  | 'clavinet'
  | 'tuba'
  | 'teslaCoil'
  | 'forgeDrone'
  | 'hurdyGurdy'
  | 'warTrombone'
  | 'concertHarp'
  | 'iceChime'
  | 'arcticWind'
  | 'kalimba'
  | 'sporeBass'
  | 'theremin'
  | 'cosmicPad'
  | 'pulsarArp'
  | 'voidSub'
  | 'grandPiano'
  | 'stringEnsemble'
  | 'imperialTrumpet'
  | 'shredGuitar'
  | 'operaChoir'
  | 'tinWhistle'
  | 'mandolin'
  | 'frenchHorn'
  | 'violin'
  | 'cello'
  | 'pipeOrgan'
  | 'accordion'
  | 'choir'
  | 'contrabass'
  | 'bloomSynth'
  | 'horn'
  | 'bellToll';

export type DrumHitCode =
  | 'T' // Loud pitched timpani (root)
  | 't' // Soft pitched timpani (fifth)
  | 'F' // Deep frame drum / bodhran accent
  | 'f' // Soft frame drum ghost
  | 'S' // Crisp field snare
  | 's' // Soft brushed snare
  | 'W' // Hollow woodblock / clave accent (Brutal Orchestra vibe!)
  | 'w' // Soft woodblock tick
  | 'H' // Shaker / tambourine accent
  | 'h' // Soft shaker
  | 'C' // Dark cymbal swell
  | 'A' // Alchemist / forge metallic anvil
  | 'B' // Distant cathedral bell toll
  | 'D' // Submerged cistern gong / deep aquatic resonance
  | 'K' // Crisp clockwork escapement tick
  | 'k' // Soft clockwork gear tock
  | 'P' // Pressurized alchemical steam piston hiss
  | 'M' // Colossal forge sledgehammer-on-anvil strike
  | 'X' // Rattling iron chains / furnace scrape
  | 'I' // Shattering ice crystal / prism crack
  | 'V' // Crisp winter frost shimmer / sleigh-chime
  | 'O' // Deep resonant talking log-drum / fungal tom
  | 'o' // Snappy high organic bongo / mushroom-cap pop
  | 'Z' // Astral starlight chime sweep & sub-gravity pulse
  | 'G' // Punchy double-bass boss kick drum
  | 'R'; // Heroic tavern tambourine jingle & rhythm clash

export interface NoteEvent {
  /** 16th-note step index within the section (0 .. bars * stepsPerBar - 1) */
  step: number;
  /** MIDI note number (60 = C4) */
  midi: number;
  /** Note length in 16th-note steps */
  dur: number;
  /** Dynamic velocity 0..1 */
  vel?: number;
  /** Optional voice override for expressive handoffs */
  voice?: SynthVoiceId;
  /** Optional stereo pan override (-1..+1) */
  pan?: number;
}

export interface ChordEvent {
  /** 16th-note step index within the section */
  step: number;
  /** MIDI chord tones */
  notes: number[];
  /** Hold length in 16th-note steps */
  dur: number;
  /** Dynamic velocity 0..1 */
  vel?: number;
  voice:
    | 'pipeOrgan'
    | 'choir'
    | 'accordion'
    | 'bloomSynth'
    | 'cello'
    | 'glassHarp'
    | 'arcticWind'
    | 'cosmicPad'
    | 'stringEnsemble'
    | 'operaChoir';
  pan?: number;
}

export interface SongLayer {
  voice: SynthVoiceId;
  pan?: number;
  /** Minimum combat intensity (0..1) to audibly enter; 0 = always heard */
  minIntensity?: number;
  notes: NoteEvent[];
}

export interface SongSection {
  id: string;
  label: string;
  bars: number;
  /** Pitched timpani root MIDI per bar (defaults to D2 = 38) */
  timpaniRoots?: number[];
  chords?: ChordEvent[];
  layers: SongLayer[];
  /** Percussion pattern string, length = bars * stepsPerBar ('.' = rest) */
  drums?: string;
  /** 0 = always play drums even on Title/exploration; >0 = scale with combat intensity */
  drumsMinIntensity?: number;
  /** Base percussion gain multiplier for subtle sections */
  drumsGain?: number;
  /** Optional adaptive combat percussion layered on top whenever combatIntensity >= 0.15 */
  combatDrums?: string;
  /** Gain multiplier for adaptive combatDrums layer */
  combatDrumsGain?: number;
}

export interface ComposedTrack {
  id: MusicTrackId;
  title: string;
  subtitle: string;
  bpm: number;
  stepsPerBar: number; // 16 for 4/4, 12 for 3/4 or 6/8 waltz
  /** Slight 16th-note swing ratio (0 = straight, 0.06 = subtle organic human feel) */
  swing?: number;
  /** Ordered sequence of section IDs forming the full 1-2 minute composition */
  arrangement: string[];
  /** Index inside `arrangement` to loop back to (0 = seamless full loop) */
  loopStartIndex?: number;
  sections: Record<string, SongSection>;
}

export const ALL_MUSIC_TRACK_IDS: MusicTrackId[] = [
  'title',
  'floor1',
  'floor2',
  'floor3',
  'floor4',
  'floor5',
  'floor6',
  'floor7',
  'throne',
  'boss',
  'final_boss',
  'hero_party',
  'black_loch',
  'mindflayer_deep',
];

export const TRACK_ROLES: Record<MusicTrackId, string> = {
  title: 'Title Screen',
  floor1: 'Depth I — The Inked Catacombs',
  floor2: 'Depth II — Sunken Cisterns',
  floor3: 'Depth III — Alchemist\'s Crucible',
  floor4: 'Depth IV — The Ashen Forge',
  floor5: 'Depth V — Hoarfrost Sanctum',
  floor6: 'Depth VI — Mycelial Abyss',
  floor7: 'Depth VII — Astral Observatory',
  throne: 'Depth VIII — Throne of the First Eye',
  boss: 'Floor Boss Encounter',
  final_boss: 'Final Boss — Xanathos',
  hero_party: '4-Hero Adventuring Party',
  black_loch: 'Secret — The Black Loch',
  mindflayer_deep: 'Secret — Mind-Flayer Deep',
};

export interface MusicPlaybackInfo {
  trackId: MusicTrackId;
  title: string;
  subtitle: string;
  isComposed: boolean;
  isPlaying: boolean;
  bpm: number;
  sectionIndex: number;
  sectionLabel: string;
  currentBar: number;
  totalBars: number;
  elapsedSec: number;
  totalSec: number;
  combatIntensity: number;
}
