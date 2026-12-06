import { SoundEngine } from '../../engine/audio';
import { ParticleSystem } from '../../engine/particles';
import { SeededRNG } from '../../engine/rng';
import { LootPoolState } from '../dungeon';
import {
  BeamEffect,
  FloorData,
  FriendlyMinion,
  GroundPool,
  LiveBomb,
  Pedestal,
  PlayerState,
  Projectile,
  RoomData,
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
  onTeleportBlink: () => void;
  onRequestEyeSwap?: (pedestal: Pedestal) => void;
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
