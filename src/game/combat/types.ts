import { SoundEngine } from '../../engine/audio';
import { ParticleSystem } from '../../engine/particles';
import { SeededRNG } from '../../engine/rng';
import { LootPoolState } from '../dungeon';
import {
  AltarMachine,
  BeamEffect,
  FloorData,
  FriendlyMinion,
  GroundPool,
  LiveBomb,
  Pedestal,
  PlayerState,
  Projectile,
  RoomData,
  RoomNpc,
  SecretFloorId,
  TentacleRig,
} from '../types';

export interface CombatBanner {
  title: string;
  subtitle: string;
  color: string;
  timer: number;
  maxTimer: number;
  iconType?: 'eye' | 'relic' | 'lens';
  iconId?: string;
}

export interface CombatContext {
  player: PlayerState;
  tentacles: TentacleRig[];
  floor: FloorData;
  room: RoomData;
  projectiles: Projectile[];
  beams: BeamEffect[];
  pools: GroundPool[];
  bombs: LiveBomb[];
  minions: FriendlyMinion[];
  particles: ParticleSystem;
  sound: SoundEngine;
  rng: SeededRNG;
  lootPool: LootPoolState;
  hitStop: number;
  shake: number;
  banner: CombatBanner | null;
  kills: number;
  onPlayerDied: () => void;
  onVictory: () => void;
  onDescendFloor: () => void;
  onEnterPactRoom: () => void;
  onEnterSecretFloor?: (secretId: SecretFloorId) => void;
  onTeleportBlink: () => void;
  onRequestEyeSwap?: (pedestal: Pedestal) => void;
  onRequestAltarReroll?: (machine: AltarMachine) => void;
  onTalkNpc?: (npc: RoomNpc) => void;
  onOpenShellGame?: (machine: AltarMachine) => void;
  onOpenFortuneWheel?: (machine: AltarMachine) => void;
  onOpenArcadeCabinet?: (machine: AltarMachine) => void;
  onOpenPrizeCounter?: (machine: AltarMachine) => void;
  onOpenDonationCoffer?: (machine: AltarMachine) => void;
}

export function showBanner(
  ctx: CombatContext,
  title: string,
  subtitle: string,
  color = '#ffe599',
  duration = 2.4,
  iconType?: 'eye' | 'relic' | 'lens',
  iconId?: string,
): void {
  ctx.banner = { title, subtitle, color, timer: duration, maxTimer: duration, iconType, iconId };
}
