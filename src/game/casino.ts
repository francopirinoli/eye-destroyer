import { spawnEnemy } from '../content/enemies';
import { EYE_DEFINITIONS } from '../content/eyes';
import { RELIC_BY_ID } from '../content/relics';
import { TreasuryMilestone } from '../content/treasury';
import { clamp } from '../engine/math';
import { reportWheelProgression } from './beholder';
import { CombatContext, showBanner } from './combat/types';
import { spawnBomb } from './combat/projectiles';
import {
  makePedestal,
  makePickup,
  pickArcadeRelicFromPool,
  pickEyeFromPool,
  pickFoodRelicFromPool,
  pickRelicFromPool,
  pickScrollFromPool,
  syncRoomDoorStates,
} from './dungeon';
import { progression } from './progression';
import {
  AltarMachine,
  PendingSlotSpin,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  SlotSpinTier,
  SlotSymbol,
} from './types';

export interface SlotSpinOutcome {
  paid: boolean;
  reels: [SlotSymbol, SlotSymbol, SlotSymbol];
  tier: SlotSpinTier;
  headline: string;
  color: string;
}

export const SLOT_SPIN_DURATION = 1.45;
export const SLOT_REEL_LOCK_THRESHOLDS: readonly [number, number, number] = [0.92, 0.48, 0.08];

const SLOT_SYMBOLS: SlotSymbol[] = ['tooth', 'heart', 'key', 'skull', 'eye', 'crown'];

/**
 * Starts a Casino Ocular Slot Machine spin: deducts Teeth and rolls the reels,
 * but holds ALL loot/effects in `machine.pendingSlotSpin` until all 3 reels finish locking in!
 */
export function spinOcularSlot(ctx: CombatContext, machine: AltarMachine): SlotSpinOutcome {
  const p = ctx.player;
  const cost = machine.costTeeth ?? 5;
  if (machine.pendingSlotSpin || (machine.spinTimer ?? 0) > 0) {
    return {
      paid: false,
      reels: machine.lastReels ?? ['tooth', 'eye', 'crown'],
      tier: 'miss',
      headline: 'REELS SPINNING...',
      color: '#ffd54f',
    };
  }
  if (p.teeth < cost) {
    ctx.sound.playHit(false);
    ctx.particles.spawnText(machine.x, machine.y - 22, `NEED ${cost} TEETH`, '#ff7878', 0.85);
    return {
      paid: false,
      reels: machine.lastReels ?? ['tooth', 'eye', 'crown'],
      tier: 'miss',
      headline: `NEED ${cost}T`,
      color: '#ff7878',
    };
  }

  p.teeth -= cost;
  machine.cooldown = SLOT_SPIN_DURATION + 0.18;
  machine.spinDuration = SLOT_SPIN_DURATION;
  machine.spinTimer = SLOT_SPIN_DURATION;
  machine.usesLeft = Math.max(0, machine.usesLeft - 1);
  machine.playsUsed = (machine.playsUsed ?? 0) + 1;
  ctx.sound.playAltarUse('reroll');

  const luckBonus = clamp(p.stats.luck * 0.015, 0, 0.12);
  const roll = ctx.rng.next();

  let reels: [SlotSymbol, SlotSymbol, SlotSymbol];
  let tier: SlotSpinTier;
  let headline: string;
  let color: string;

  if (roll < 0.06 + luckBonus * 0.45) {
    reels = ['crown', 'crown', 'crown'];
    tier = 'jackpot';
    headline = 'TRIPLE CROWN JACKPOT!';
    color = '#ffe066';
  } else if (roll < 0.13 + luckBonus * 0.45) {
    reels = ['heart', 'crown', 'heart'];
    tier = 'feast_win';
    headline = 'UNDERDARK FEAST PLATTER!';
    color = '#ffae5c';
  } else if (roll < 0.22 + luckBonus * 0.55) {
    reels = ['eye', 'eye', 'eye'];
    tier = 'eye_win';
    headline = 'TRIPLE EYE: SCROLL + CHARGE!';
    color = '#c77dff';
  } else if (roll < 0.36 + luckBonus * 0.7) {
    reels = ['tooth', 'tooth', 'tooth'];
    tier = 'teeth_win';
    headline = 'TRIPLE TEETH: +15T!';
    color = '#ffd54f';
  } else if (roll < 0.47 + luckBonus * 0.7) {
    reels = ['heart', 'heart', 'heart'];
    tier = 'heart_win';
    headline = 'TRIPLE HEART: +2 HEARTS + ARMOR!';
    color = '#ff6b8b';
  } else if (roll < 0.57 + luckBonus * 0.7) {
    reels = ['key', 'key', 'key'];
    tier = 'key_win';
    headline = 'TRIPLE KEY: +2 KEYS + BOMB!';
    color = '#ffe98c';
  } else if (roll < 0.81) {
    const sym = ctx.rng.pick<SlotSymbol>(['tooth', 'heart', 'key', 'eye']);
    const other = ctx.rng.pick(SLOT_SYMBOLS.filter((s) => s !== sym));
    reels = [sym, sym, other];
    tier = 'pair';
    color = '#9be8ff';
    headline =
      sym === 'tooth'
        ? 'PAIR: +5 TEETH!'
        : sym === 'heart'
          ? 'PAIR: +HALF HEART!'
          : sym === 'key'
            ? 'PAIR: +1 KEY & BOMB!'
            : 'PAIR: +1 CHARGE!';
  } else if (roll < 0.91) {
    reels = ['skull', 'skull', 'skull'];
    tier = 'skull_trap';
    color = '#ff596c';
    headline = 'TRIPLE SKULL BOOBY-PRIZE!';
  } else {
    reels = ['skull', 'tooth', 'eye'];
    tier = 'miss';
    headline = 'HOUSE EDGE, MAJESTY!';
    color = '#a89eb8';
  }

  machine.lastReels = reels;
  machine.pendingSlotSpin = { reels, tier, headline, color, locksPlayed: 0 };
  ctx.particles.spawnText(machine.x, machine.y - 46, 'SPINNING...', '#ffe066', 0.65);
  return { paid: true, reels, tier, headline, color };
}

/** Pays out the stored `pendingSlotSpin` strictly AFTER all 3 reels finish spinning and locking! */
export function resolvePendingSlotSpin(ctx: CombatContext, machine: AltarMachine): PendingSlotSpin | null {
  const pending = machine.pendingSlotSpin;
  if (!pending) return null;
  machine.pendingSlotSpin = null;
  machine.spinTimer = 0;

  const dropY = clamp(machine.y + 28, ROOM_OFFSET_Y + 24, ROOM_OFFSET_Y + ROOM_INNER_H - 18);
  let finalHeadline = pending.headline;

  // Track Casino / Arcade win toward Astral Die secret unlock!
  if (
    pending.tier === 'jackpot' ||
    pending.tier === 'feast_win' ||
    pending.tier === 'eye_win' ||
    pending.tier === 'teeth_win' ||
    pending.tier === 'heart_win' ||
    pending.tier === 'key_win'
  ) {
    progression.recordEvent({ type: 'casino_arcade_win' });
  }

  switch (pending.tier) {
    case 'jackpot': {
      const isEye = ctx.rng.chance(0.45);
      const itemId = isEye
        ? pickEyeFromPool(ctx.rng, ctx.lootPool, true)
        : pickRelicFromPool(ctx.rng, ctx.lootPool, false);
      ctx.room.pedestals.push(
        makePedestal(machine.x, dropY + 12, isEye ? 'eye' : 'relic', itemId, undefined, undefined, ctx.rng),
      );
      ctx.sound.playPickup(true);
      ctx.shake = Math.max(ctx.shake, 5);
      ctx.particles.spawnShockwave(machine.x, machine.y, 65, '#ffe066', 0.4);
      ctx.particles.spawnBurst(machine.x, machine.y, 26, '#ffe880', 35, 130, 0.25, 0.6, 3);
      showBanner(ctx, 'JACKPOT! TRIPLE CROWN!', 'THE GILDED GULLET PAYS OUT BIG!', '#ffe066', 2.8);
      break;
    }
    case 'feast_win': {
      const feastId = pickFoodRelicFromPool(ctx.rng, ctx.lootPool);
      const fName = RELIC_BY_ID[feastId]?.name ?? feastId;
      ctx.room.pedestals.push(makePedestal(machine.x, dropY + 12, 'relic', feastId, undefined, undefined, ctx.rng));
      ctx.sound.playPickup(true);
      ctx.shake = Math.max(ctx.shake, 3.5);
      ctx.particles.spawnShockwave(machine.x, machine.y, 54, '#ffae5c', 0.36);
      ctx.particles.spawnBurst(machine.x, machine.y, 20, '#ffae5c', 30, 115, 0.22, 0.55, 2);
      showBanner(ctx, 'SLOTS: UNDERDARK FEAST!', `${fName.toUpperCase()} DISPENSED!`, '#ffae5c', 2.7, 'relic', feastId);
      break;
    }
    case 'eye_win': {
      ctx.room.pickups.push(
        makePickup('scroll', machine.x - 14, dropY, -16, 22, undefined, pickScrollFromPool(ctx.rng), ctx.rng),
        makePickup('charge_mote', machine.x + 14, dropY, 16, 22, undefined, undefined, ctx.rng),
        makePickup('tooth_pile', machine.x, dropY + 8, 0, 26, undefined, undefined, ctx.rng),
      );
      ctx.sound.playPickup(true);
      ctx.particles.spawnShockwave(machine.x, machine.y, 44, '#c77dff', 0.3);
      break;
    }
    case 'teeth_win': {
      for (let i = 0; i < 3; i++) {
        ctx.room.pickups.push(
          makePickup('tooth_pile', machine.x + (i - 1) * 14, dropY, (i - 1) * 28, 28, undefined, undefined, ctx.rng),
        );
      }
      ctx.sound.playPickup(true);
      ctx.particles.spawnBurst(machine.x, machine.y, 18, '#ffd54f', 30, 110, 0.2, 0.45, 2);
      break;
    }
    case 'heart_win': {
      ctx.room.pickups.push(
        makePickup('red_heart', machine.x - 14, dropY, -18, 24, undefined, undefined, ctx.rng),
        makePickup('astral_heart', machine.x + 14, dropY, 18, 24, undefined, undefined, ctx.rng),
        makePickup('bone_armor', machine.x, dropY + 6, 0, 26, undefined, undefined, ctx.rng),
      );
      ctx.sound.playPickup(true);
      ctx.particles.spawnShockwave(machine.x, machine.y, 40, '#ff6b8b', 0.28);
      break;
    }
    case 'key_win': {
      ctx.room.pickups.push(
        makePickup('key', machine.x - 14, dropY, -20, 24, undefined, undefined, ctx.rng),
        makePickup('key', machine.x + 14, dropY, 20, 24, undefined, undefined, ctx.rng),
        makePickup('bomb', machine.x, dropY + 4, 0, 26, undefined, undefined, ctx.rng),
      );
      ctx.sound.playPickup(true);
      ctx.particles.spawnBurst(machine.x, machine.y, 14, '#ffe98c', 26, 95, 0.18, 0.4, 2);
      break;
    }
    case 'pair': {
      const sym = pending.reels[0];
      if (sym === 'tooth') {
        ctx.room.pickups.push(makePickup('tooth_pile', machine.x, dropY, 0, 26, undefined, undefined, ctx.rng));
      } else if (sym === 'heart') {
        ctx.room.pickups.push(makePickup('half_heart', machine.x, dropY, 0, 24, undefined, undefined, ctx.rng));
      } else if (sym === 'key') {
        ctx.room.pickups.push(
          makePickup('key', machine.x - 10, dropY, -14, 24, undefined, undefined, ctx.rng),
          makePickup('bomb', machine.x + 10, dropY, 14, 24, undefined, undefined, ctx.rng),
        );
      } else {
        ctx.room.pickups.push(makePickup('charge_mote', machine.x, dropY, 0, 24, undefined, undefined, ctx.rng));
      }
      ctx.sound.playPickup(false);
      break;
    }
    case 'skull_trap': {
      if (ctx.rng.chance(0.6)) {
        finalHeadline = 'TRIPLE SKULL! LIVE BOMB!';
        spawnBomb(ctx, machine.x, dropY, false, 0, 34);
      } else {
        finalHeadline = 'TRIPLE SKULL! ANGRY MIMIC!';
        const mimic = spawnEnemy('chest_mimic', machine.x, dropY + 10, Math.max(1, ctx.floor.level - 1), 'none', ctx.rng);
        mimic.name = 'Slot Mimic';
        mimic.maxHp = Math.round(mimic.maxHp * 0.6);
        mimic.hp = mimic.maxHp;
        mimic.spawnTimer = 0.45;
        ctx.room.enemies.push(mimic);
        ctx.room.cleared = false;
        ctx.room.clearRewardGiven = true;
        syncRoomDoorStates(ctx.room, ctx.floor.rooms);
      }
      ctx.sound.playHit(true);
      ctx.particles.spawnShockwave(machine.x, machine.y, 40, '#ff4757', 0.28);
      break;
    }
    case 'miss': {
      ctx.sound.playHit(false);
      break;
    }
  }

  ctx.particles.spawnText(machine.x, machine.y - 46, finalHeadline, pending.color, 1.05);
  return pending;
}

/** Ticks active Slot Machine reel animations, playing staggered reel-stop clacks and paying out strictly at spin end! */
export function tickSlotMachines(ctx: CombatContext, dt: number): void {
  for (const m of ctx.room.machines) {
    if (m.kind !== 'slot_machine') continue;
    if ((m.spinTimer ?? 0) > 0) {
      m.spinTimer = Math.max(0, (m.spinTimer ?? 0) - dt);
      if (m.pendingSlotSpin) {
        while (
          m.pendingSlotSpin.locksPlayed < 3 &&
          m.spinTimer <= SLOT_REEL_LOCK_THRESHOLDS[m.pendingSlotSpin.locksPlayed]
        ) {
          const rIdx = m.pendingSlotSpin.locksPlayed;
          m.pendingSlotSpin.locksPlayed += 1;
          ctx.sound.playUiClick();
          ctx.particles.spawnBurst(m.x - 11 + rIdx * 11, m.y - 31, 4, '#ffe066', 14, 48, 0.1, 0.22, 1.5);
        }
      }
      if (m.spinTimer <= 0 && m.pendingSlotSpin) {
        resolvePendingSlotSpin(ctx, m);
      }
    } else if (m.pendingSlotSpin) {
      resolvePendingSlotSpin(ctx, m);
    }
  }
}

export const SHELL_GAME_ROUND_COSTS: readonly [number, number, number] = [10, 14, 20];

export function getShellGameRoundConfig(round: number): {
  round: number;
  costTeeth: number;
  swaps: number;
  swapSpeed: number;
  allowTripleOrbit: boolean;
  allowFeint: boolean;
  difficultyLabel: string;
} {
  const r = clamp(Math.floor(round), 1, 3);
  if (r === 1) {
    return {
      round: 1,
      costTeeth: SHELL_GAME_ROUND_COSTS[0],
      swaps: 7,
      swapSpeed: 2.75,
      allowTripleOrbit: false,
      allowFeint: false,
      difficultyLabel: 'ROUND 1/3 · WARM-UP',
    };
  }
  if (r === 2) {
    return {
      round: 2,
      costTeeth: SHELL_GAME_ROUND_COSTS[1],
      swaps: 10,
      swapSpeed: 3.75,
      allowTripleOrbit: true,
      allowFeint: false,
      difficultyLabel: 'ROUND 2/3 · SLEIGHT OF HAND',
    };
  }
  return {
    round: 3,
    costTeeth: SHELL_GAME_ROUND_COSTS[2],
    swaps: 13,
    swapSpeed: 4.95,
    allowTripleOrbit: true,
    allowFeint: true,
    difficultyLabel: 'ROUND 3/3 · HIGH-STAKES FINALE',
  };
}

/** Resolves Three-Skull Shell Game outcome with 6-tier escalating prize variety & auto-bumping next-round wager. */
export function resolveShellGameResult(
  ctx: CombatContext,
  machine: AltarMachine,
  won: boolean,
  roundNumber?: number,
): { headline: string; detail: string; color: string; prizeKind?: string } {
  const round = clamp(roundNumber ?? Math.max(1, machine.playsUsed ?? 1), 1, 3);
  // Escalate wager for the next round (10T -> 14T -> 20T)
  if (machine.usesLeft > 0) {
    const nextIdx = clamp(round, 0, SHELL_GAME_ROUND_COSTS.length - 1);
    machine.costTeeth = SHELL_GAME_ROUND_COSTS[nextIdx];
  }

  const dropY = clamp(machine.y + 30, ROOM_OFFSET_Y + 24, ROOM_OFFSET_Y + ROOM_INNER_H - 18);
  if (!won) {
    const lostWager = SHELL_GAME_ROUND_COSTS[round - 1] ?? (machine.costTeeth ?? 10);
    ctx.sound.playHit(false);
    ctx.particles.spawnText(machine.x, machine.y - 22, 'GRISK KEEPS THE POT!', '#ff7878', 0.95);
    return {
      headline: 'EMPTY SKULL!',
      detail: `Sly-Tooth Grisk cackles and pockets your ${lostWager} Gold Teeth.${machine.usesLeft <= 0 ? ' Table closed!' : ''}`,
      color: '#ff7878',
      prizeKind: 'loss',
    };
  }

  ctx.sound.playPickup(true);
  ctx.particles.spawnShockwave(machine.x, machine.y, 58, '#ffe066', 0.36);
  ctx.particles.spawnBurst(machine.x, machine.y, 20, '#6ef0d4', 28, 105, 0.2, 0.5, 2);

  progression.recordEvent({ type: 'casino_arcade_win' });

  // 6-tier varied prize pool weighted higher on Round 2 & Round 3!
  const pool: ('tooth_jackpot' | 'feast_platter' | 'vitality_pack' | 'smuggler_stash' | 'relic_prize' | 'ocular_stalk')[] =
    round === 1
      ? ['tooth_jackpot', 'tooth_jackpot', 'vitality_pack', 'smuggler_stash', 'feast_platter', 'relic_prize']
      : round === 2
        ? ['tooth_jackpot', 'feast_platter', 'vitality_pack', 'smuggler_stash', 'relic_prize', 'ocular_stalk']
        : ['feast_platter', 'relic_prize', 'relic_prize', 'ocular_stalk', 'ocular_stalk', 'tooth_jackpot'];
  const prizeKind = ctx.rng.pick(pool);

  if (prizeKind === 'ocular_stalk') {
    const eyeId = pickEyeFromPool(ctx.rng, ctx.lootPool, true);
    const eName = EYE_DEFINITIONS[eyeId].name;
    const bonusTeeth = 10 + round * 3;
    ctx.player.teeth += bonusTeeth;
    progression.recordEvent({ type: 'teeth_updated', teeth: ctx.player.teeth });
    ctx.room.pedestals.push(makePedestal(machine.x, dropY + 8, 'eye', eyeId, undefined, undefined, ctx.rng));
    showBanner(ctx, 'PEARL EYE JACKPOT!', `+${bonusTeeth}T & ${eName.toUpperCase()} STALK!`, EYE_DEFINITIONS[eyeId].color, 2.9, 'eye', eyeId);
    return {
      headline: 'PEARL EYE! OCULAR STALK!',
      detail: `Round ${round} win: +${bonusTeeth}T AND ${eName} appeared on a pedestal!`,
      color: EYE_DEFINITIONS[eyeId].color,
      prizeKind,
    };
  }

  if (prizeKind === 'relic_prize') {
    const relicId = pickRelicFromPool(ctx.rng, ctx.lootPool, false);
    const rName = RELIC_BY_ID[relicId]?.name ?? relicId;
    const bonusTeeth = 12 + round * 3;
    ctx.player.teeth += bonusTeeth;
    progression.recordEvent({ type: 'teeth_updated', teeth: ctx.player.teeth });
    ctx.room.pedestals.push(makePedestal(machine.x, dropY + 8, 'relic', relicId, undefined, undefined, ctx.rng));
    showBanner(ctx, 'PEARL EYE FOUND!', `+${bonusTeeth}T & RELIC: ${rName.toUpperCase()}!`, '#ffe066', 2.8, 'relic', relicId);
    return {
      headline: 'PEARL EYE! RELIC PRIZE!',
      detail: `Round ${round} win: +${bonusTeeth}T AND ${rName} spawned on a pedestal!`,
      color: '#ffe066',
      prizeKind,
    };
  }

  if (prizeKind === 'feast_platter') {
    const feastId = pickFoodRelicFromPool(ctx.rng, ctx.lootPool);
    const fName = RELIC_BY_ID[feastId]?.name ?? feastId;
    const bonusTeeth = 10 + round * 2;
    ctx.player.teeth += bonusTeeth;
    progression.recordEvent({ type: 'teeth_updated', teeth: ctx.player.teeth });
    ctx.room.pedestals.push(makePedestal(machine.x, dropY + 8, 'relic', feastId, undefined, undefined, ctx.rng));
    showBanner(ctx, 'PEARL EYE FEAST!', `+${bonusTeeth}T & ${fName.toUpperCase()} (+1 HEART)!`, '#ffae5c', 2.8, 'relic', feastId);
    return {
      headline: 'PEARL EYE! UNDERDARK FEAST!',
      detail: `Round ${round} win: +${bonusTeeth}T AND ${fName} (+1 Max Blood Heart)!`,
      color: '#ffae5c',
      prizeKind,
    };
  }

  if (prizeKind === 'vitality_pack') {
    const bonusTeeth = 12 + round * 2;
    ctx.player.teeth += bonusTeeth;
    progression.recordEvent({ type: 'teeth_updated', teeth: ctx.player.teeth });
    ctx.room.pickups.push(
      makePickup('red_heart', machine.x - 16, dropY, -18, 20, undefined, undefined, ctx.rng),
      makePickup('astral_heart', machine.x, dropY + 6, 0, 24, undefined, undefined, ctx.rng),
      makePickup('bone_armor', machine.x + 16, dropY, 18, 20, undefined, undefined, ctx.rng),
    );
    showBanner(ctx, 'PEARL EYE VITALITY!', `+${bonusTeeth}T, HEARTS & BONE ARMOR!`, '#ff6b8b', 2.6);
    return {
      headline: 'PEARL EYE! VITALITY CACHE!',
      detail: `Round ${round} win: +${bonusTeeth}T plus Blood Heart, Astral Heart & Bone Armor!`,
      color: '#ff6b8b',
      prizeKind,
    };
  }

  if (prizeKind === 'smuggler_stash') {
    const bonusTeeth = 14 + round * 3;
    ctx.player.teeth += bonusTeeth;
    progression.recordEvent({ type: 'teeth_updated', teeth: ctx.player.teeth });
    ctx.room.pickups.push(
      makePickup('scroll', machine.x - 16, dropY, -16, 22, undefined, pickScrollFromPool(ctx.rng), ctx.rng),
      makePickup('key', machine.x, dropY + 4, 0, 24, undefined, undefined, ctx.rng),
      makePickup('bomb', machine.x + 16, dropY, 16, 22, undefined, undefined, ctx.rng),
    );
    showBanner(ctx, 'PEARL EYE STASH!', `+${bonusTeeth}T, SCROLL, KEY & BOMB!`, '#6ef0d4', 2.6);
    return {
      headline: 'PEARL EYE! SMUGGLER STASH!',
      detail: `Round ${round} win: +${bonusTeeth}T plus a Scroll, Key & Bomb on the carpet!`,
      color: '#6ef0d4',
      prizeKind,
    };
  }

  // tooth_jackpot
  const jackpotTeeth = round === 1 ? 20 : round === 2 ? 28 : 38;
  ctx.player.teeth += jackpotTeeth;
  progression.recordEvent({ type: 'teeth_updated', teeth: ctx.player.teeth });
  ctx.room.pickups.push(
    makePickup('scroll', machine.x, dropY, 0, 22, undefined, pickScrollFromPool(ctx.rng), ctx.rng),
  );
  showBanner(ctx, 'PEARL EYE JACKPOT!', `+${jackpotTeeth} GOLD TEETH & BONUS SCROLL!`, '#ffe066', 2.6);
  return {
    headline: `PEARL EYE! +${jackpotTeeth}T JACKPOT!`,
    detail: `Round ${round} win: Grisk forks over +${jackpotTeeth} Gold Teeth and a bonus Scroll!`,
    color: '#ffe066',
    prizeKind,
  };
}

export interface FortuneWheelWedge {
  id:
    | 'ascend_eye'
    | 'teeth_jackpot'
    | 'bone_bastion'
    | 'guild_seal'
    | 'mystery_relic'
    | 'scroll_bundle'
    | 'feast_platter'
    | 'sticky_curse';
  label: string;
  shortLabel: string;
  color: string;
  desc: string;
}

export const FORTUNE_WHEEL_WEDGES: FortuneWheelWedge[] = [
  { id: 'ascend_eye', label: 'ASCEND AN EYE', shortLabel: '+1 TIER', color: '#ffaa33', desc: 'Upgrades a random equipped Eye Stalk +1 Tier!' },
  { id: 'teeth_jackpot', label: 'GILDED JACKPOT', shortLabel: '+30 TEETH', color: '#ffe066', desc: 'Instant payout of +30 Gold Teeth!' },
  { id: 'bone_bastion', label: 'BONE BASTION', shortLabel: '+2 ARMOR', color: '#7cd9eb', desc: 'Grants +2 Bone Armor & +1 Astral Heart!' },
  { id: 'guild_seal', label: 'GUILD BOUNTY SEAL', shortLabel: 'SEAL +1', color: '#78b4ff', desc: 'Awards +1 Forged Guild Bounty Seal (+10T)!' },
  { id: 'mystery_relic', label: 'MYSTERY RELIC', shortLabel: 'RELIC', color: '#c77dff', desc: 'Spawns a free Ocular Relic pedestal in the Casino!' },
  { id: 'scroll_bundle', label: 'SMUGGLER BUNDLE', shortLabel: '2 SCROLLS', color: '#6ef0d4', desc: 'Drops 2 Scrolls, 1 Key & 1 Bomb!' },
  { id: 'feast_platter', label: 'FEAST PLATTER', shortLabel: '+1 HEART', color: '#ff8a5c', desc: 'Spawns a free Underdark Feast (+1 Max Blood Heart) pedestal!' },
  { id: 'sticky_curse', label: 'STICKY TEETH!', shortLabel: 'BOOBY!', color: '#9c7352', desc: 'Comedic trap! Spawns a live Bomb & refunds 8 Gold Teeth!' },
];

/** Applies the landed Wheel of Black Loch outcome! */
export function resolveFortuneWheel(
  ctx: CombatContext,
  machine: AltarMachine,
  wedgeIndex: number,
): { wedge: FortuneWheelWedge; resultText: string } {
  const wedge = FORTUNE_WHEEL_WEDGES[((wedgeIndex % FORTUNE_WHEEL_WEDGES.length) + FORTUNE_WHEEL_WEDGES.length) % FORTUNE_WHEEL_WEDGES.length];
  const p = ctx.player;
  const dropY = clamp(machine.y + 30, ROOM_OFFSET_Y + 24, ROOM_OFFSET_Y + ROOM_INNER_H - 18);
  let resultText = wedge.desc;

  if (wedge.id !== 'sticky_curse') {
    progression.recordEvent({ type: 'casino_arcade_win' });
  }

  switch (wedge.id) {
    case 'ascend_eye': {
      const upgradable = p.slots.filter((s): s is NonNullable<typeof s> => s !== null && s.tier < 3);
      if (upgradable.length > 0) {
        const target = ctx.rng.pick(upgradable);
        target.tier = Math.min(3, target.tier + 1) as 1 | 2 | 3;
        target.graftFlash = 1.4;
        reportWheelProgression(p);
        const def = EYE_DEFINITIONS[target.id];
        resultText = `${def.tierNames[target.tier - 1]} ascended to Tier ${target.tier}!`;
        ctx.sound.playAltarUse('fusion');
        showBanner(ctx, `WHEEL: ${def.tierNames[target.tier - 1].toUpperCase()}!`, `ASCENDED TO TIER ${target.tier}!`, def.color, 2.8, 'eye', target.id);
      } else {
        p.teeth += 28;
        resultText = 'All eyes already Tier III — paid out +28 Gold Teeth instead!';
        ctx.sound.playPickup(true);
      }
      break;
    }
    case 'teeth_jackpot': {
      p.teeth += 30;
      progression.recordEvent({ type: 'teeth_updated', teeth: p.teeth });
      ctx.sound.playPickup(true);
      ctx.particles.spawnShockwave(machine.x, machine.y, 64, '#ffe066', 0.4);
      showBanner(ctx, 'WHEEL OF BLACK LOCH!', '+30 GOLD TEETH JACKPOT!', '#ffe066', 2.6);
      break;
    }
    case 'bone_bastion': {
      p.boneArmor = Math.min(6, p.boneArmor + 2);
      p.astralHp = Math.min(12, p.astralHp + 2);
      ctx.sound.playPickup(true);
      showBanner(ctx, 'BONE BASTION!', '+2 BONE ARMOR & +1 ASTRAL HEART!', '#7cd9eb', 2.5);
      break;
    }
    case 'guild_seal': {
      p.guildSeals = (p.guildSeals ?? 0) + 1;
      p.teeth += 10;
      progression.recordEvent({ type: 'teeth_updated', teeth: p.teeth });
      ctx.sound.playPickup(true);
      resultText = `Claimed Forged Guild Bounty Seal #${p.guildSeals} (+10 Gold Teeth)!`;
      showBanner(ctx, 'GUILD BOUNTY SEAL!', `SEALS CARRIED: ${p.guildSeals} (+10T)`, '#78b4ff', 2.8);
      break;
    }
    case 'mystery_relic': {
      const relicId = pickRelicFromPool(ctx.rng, ctx.lootPool, false);
      const rName = RELIC_BY_ID[relicId]?.name ?? relicId;
      ctx.room.pedestals.push(makePedestal(machine.x, dropY + 8, 'relic', relicId, undefined, undefined, ctx.rng));
      ctx.sound.playPickup(true);
      resultText = `Relic pedestal conjured: ${rName}!`;
      showBanner(ctx, 'MYSTERY RELIC!', `${rName.toUpperCase()} APPEARED!`, '#c77dff', 2.8, 'relic', relicId);
      break;
    }
    case 'scroll_bundle': {
      ctx.room.pickups.push(
        makePickup('scroll', machine.x - 16, dropY, -22, 20, undefined, pickScrollFromPool(ctx.rng), ctx.rng),
        makePickup('scroll', machine.x + 16, dropY, 22, 20, undefined, pickScrollFromPool(ctx.rng), ctx.rng),
        makePickup('key', machine.x - 8, dropY + 10, -10, 28, undefined, undefined, ctx.rng),
        makePickup('bomb', machine.x + 8, dropY + 10, 10, 28, undefined, undefined, ctx.rng),
      );
      ctx.sound.playPickup(true);
      showBanner(ctx, 'SMUGGLER BUNDLE!', '2 SCROLLS, 1 KEY & 1 BOMB!', '#6ef0d4', 2.5);
      break;
    }
    case 'feast_platter': {
      const feastId = pickFoodRelicFromPool(ctx.rng, ctx.lootPool);
      const fName = RELIC_BY_ID[feastId]?.name ?? feastId;
      ctx.room.pedestals.push(makePedestal(machine.x, dropY + 8, 'relic', feastId, undefined, undefined, ctx.rng));
      ctx.room.pickups.push(makePickup('half_heart', machine.x, dropY + 24, 0, 18, undefined, undefined, ctx.rng));
      ctx.sound.playPickup(true);
      ctx.particles.spawnShockwave(machine.x, machine.y, 54, '#ff8a5c', 0.36);
      resultText = `Underdark Feast conjured: ${fName} (+1 Max Blood Heart)!`;
      showBanner(ctx, 'WHEEL: FEAST PLATTER!', `${fName.toUpperCase()} SERVED!`, '#ff8a5c', 2.8, 'relic', feastId);
      break;
    }
    case 'sticky_curse': {
      p.teeth += 8;
      p.stickyTeethRooms = Math.max(p.stickyTeethRooms ?? 0, 3);
      spawnBomb(ctx, machine.x, dropY, false, 0, 32);
      ctx.sound.playHit(true);
      showBanner(ctx, 'CURSE OF STICKY TEETH!', 'DODGE THAT BOMB! (+8T REFUND)', '#ff9c4d', 2.5);
      break;
    }
  }

  return { wedge, resultText };
}

export type ArcadePrizeId =
  | 'supply_pack'
  | 'aegis_pack'
  | 'feast_box'
  | 'eye_capsule'
  | 'guild_seal'
  | 'tier_catalyst'
  | 'arcade_relic';

export interface ArcadePrizeDef {
  id: ArcadePrizeId;
  name: string;
  costTickets: number;
  desc: string;
  color: string;
}

export const ARCADE_PRIZES: ArcadePrizeDef[] = [
  { id: 'supply_pack', name: 'SMUGGLER PACK', costTickets: 10, desc: 'Drops 1 Scroll, 1 Key & 1 Bomb!', color: '#7cd9eb' },
  { id: 'aegis_pack', name: 'ASTRAL AEGIS', costTickets: 14, desc: 'Instant +1 Astral Heart & +1 Bone Armor!', color: '#6ef0d4' },
  { id: 'feast_box', name: 'UNDERDARK FEAST', costTickets: 18, desc: 'Spawns a +1 Max Blood Heart Feast Relic on a Pedestal!', color: '#ffae5c' },
  { id: 'eye_capsule', name: 'OCULAR CAPSULE', costTickets: 24, desc: 'Dispenses a random Ocular Stalk on a Pedestal!', color: '#d699ff' },
  { id: 'guild_seal', name: 'FORGED GUILD SEAL', costTickets: 25, desc: '+1 Guild Bounty Seal (+5T) toward the Guildhall!', color: '#78b4ff' },
  { id: 'tier_catalyst', name: 'TIER CATALYST', costTickets: 28, desc: 'Ascends a random equipped Eye Stalk by +1 Tier (or spawns Relic)!', color: '#ffaa33' },
  { id: 'arcade_relic', name: 'ARCADE RELIC', costTickets: 30, desc: 'Spawns 1 of 4 Exclusive Sunken Arcade Relics on a Pedestal!', color: '#ffd54f' },
];

export type ArcadeRank = 'BRONZE' | 'SILVER' | 'GOLD' | 'S-RANK';

/** Computes harmonized Arcade rank & awards tickets + physical Gold/S-Rank prize-chute drops! */
export function awardArcadeCabinetResult(
  ctx: CombatContext,
  machine: AltarMachine,
  rawTickets: number,
): { ticketsAwarded: number; rank: ArcadeRank; chuteBonusText: string | null } {
  const ticketsAwarded = clamp(Math.round(rawTickets), 2, 28);
  ctx.player.arcadeTickets = (ctx.player.arcadeTickets ?? 0) + ticketsAwarded;

  let rank: ArcadeRank = 'BRONZE';
  let rankColor = '#d4a66a';
  let chuteBonusText: string | null = null;
  const dropY = clamp(machine.y + 30, ROOM_OFFSET_Y + 26, ROOM_OFFSET_Y + ROOM_INNER_H - 18);

  if (ticketsAwarded >= 22) {
    rank = 'S-RANK';
    rankColor = '#ffe066';
    if (ctx.rng.chance(0.55)) {
      ctx.room.pickups.push(
        makePickup('scroll', machine.x - 14, dropY, -16, 20, undefined, pickScrollFromPool(ctx.rng), ctx.rng),
        makePickup('astral_heart', machine.x + 14, dropY, 16, 20, undefined, undefined, ctx.rng),
      );
      chuteBonusText = 'S-RANK CHUTE: SCROLL + ASTRAL HEART!';
    } else {
      ctx.room.pickups.push(
        makePickup('tooth_pile', machine.x - 14, dropY, -16, 20, undefined, undefined, ctx.rng),
        makePickup('bone_armor', machine.x + 14, dropY, 16, 20, undefined, undefined, ctx.rng),
      );
      chuteBonusText = 'S-RANK CHUTE: TEETH + BONE ARMOR!';
    }
    ctx.sound.playPickup(true);
    ctx.particles.spawnShockwave(machine.x, machine.y, 52, '#ffe066', 0.36);
    showBanner(ctx, `S-RANK! +${ticketsAwarded} TICKETS!`, chuteBonusText, '#ffe066', 2.6);
  } else if (ticketsAwarded >= 14) {
    rank = 'GOLD';
    rankColor = '#ffd54f';
    const roll = ctx.rng.next();
    if (roll < 0.28) {
      ctx.room.pickups.push(makePickup('scroll', machine.x, dropY, 0, 22, undefined, pickScrollFromPool(ctx.rng), ctx.rng));
      chuteBonusText = 'GOLD CHUTE: BONUS SCROLL!';
    } else if (roll < 0.56) {
      ctx.room.pickups.push(makePickup('tooth_pile', machine.x, dropY, 0, 22, undefined, undefined, ctx.rng));
      chuteBonusText = 'GOLD CHUTE: BONUS TEETH!';
    } else if (roll < 0.78) {
      ctx.room.pickups.push(makePickup(ctx.rng.chance(0.5) ? 'key' : 'bomb', machine.x, dropY, 0, 22, undefined, undefined, ctx.rng));
      chuteBonusText = 'GOLD CHUTE: BONUS SUPPLY!';
    } else {
      ctx.room.pickups.push(makePickup('red_heart', machine.x, dropY, 0, 22, undefined, undefined, ctx.rng));
      chuteBonusText = 'GOLD CHUTE: BLOOD HEART!';
    }
    ctx.sound.playPickup(true);
    ctx.particles.spawnBurst(machine.x, machine.y, 14, '#ffd54f', 24, 92, 0.18, 0.42, 2);
  } else if (ticketsAwarded >= 8) {
    rank = 'SILVER';
    rankColor = '#7cd9eb';
  }

  if (ticketsAwarded >= 8) {
    progression.recordEvent({ type: 'casino_arcade_win' });
  }

  ctx.particles.spawnText(
    machine.x,
    machine.y - 24,
    `${rank}: +${ticketsAwarded} TIX!`,
    rankColor,
    1.1,
  );
  return { ticketsAwarded, rank, chuteBonusText };
}

/** Redeems Sunken Arcade Tickets at Old Tink-Spindle's Prize Counter! */
export function redeemArcadePrize(
  ctx: CombatContext,
  machine: AltarMachine,
  prizeId: ArcadePrizeId,
): { ok: boolean; message: string; color: string } {
  const prize = ARCADE_PRIZES.find((pr) => pr.id === prizeId);
  if (!prize) return { ok: false, message: 'Unknown prize', color: '#ff7878' };
  const p = ctx.player;
  if ((p.arcadeTickets ?? 0) < prize.costTickets) {
    ctx.sound.playHit(false);
    return { ok: false, message: `Need ${prize.costTickets} Tickets!`, color: '#ff7878' };
  }

  p.arcadeTickets -= prize.costTickets;
  const dropX = clamp(machine.x - 16, ROOM_OFFSET_X + 32, ROOM_OFFSET_X + ROOM_INNER_W - 32);
  const dropY = clamp(machine.y + 34, ROOM_OFFSET_Y + 32, ROOM_OFFSET_Y + ROOM_INNER_H - 22);
  const pedX = ROOM_OFFSET_X + ROOM_INNER_W / 2;
  const pedY = ROOM_OFFSET_Y + ROOM_INNER_H / 2 - 44;
  ctx.sound.playPickup(true);

  if (prizeId === 'supply_pack') {
    ctx.room.pickups.push(
      makePickup('scroll', dropX - 16, dropY, -18, 16, undefined, pickScrollFromPool(ctx.rng), ctx.rng),
      makePickup('key', dropX, dropY, 0, 20, undefined, undefined, ctx.rng),
      makePickup('bomb', dropX + 16, dropY, 18, 16, undefined, undefined, ctx.rng),
    );
    showBanner(ctx, 'PRIZE CLAIMED!', 'SCROLL, KEY & BOMB DROPPED!', prize.color, 2.3);
    return { ok: true, message: 'Dropped Scroll, Key & Bomb beside the counter!', color: prize.color };
  }

  if (prizeId === 'aegis_pack') {
    p.astralHp = Math.min(12, p.astralHp + 2);
    p.boneArmor = Math.min(6, p.boneArmor + 1);
    ctx.particles.spawnShockwave(p.x, p.y - 4, 48, '#6ef0d4', 0.3);
    showBanner(ctx, 'ASTRAL AEGIS!', '+1 ASTRAL HEART & +1 BONE ARMOR!', prize.color, 2.3);
    return { ok: true, message: 'Granted +1 Astral Heart & +1 Bone Armor!', color: prize.color };
  }

  if (prizeId === 'feast_box') {
    const feastId = pickFoodRelicFromPool(ctx.rng, ctx.lootPool);
    const def = RELIC_BY_ID[feastId];
    ctx.room.pedestals.push(makePedestal(pedX - 42, pedY, 'relic', feastId, undefined, undefined, ctx.rng));
    ctx.particles.spawnShockwave(pedX - 42, pedY, 52, '#ffae5c', 0.34);
    showBanner(ctx, 'UNDERDARK FEAST!', `${(def?.name ?? feastId).toUpperCase()} DISPENSED!`, '#ffae5c', 2.7, 'relic', feastId);
    return { ok: true, message: `${def?.name ?? feastId} (+1 Max Blood Heart) spawned on a pedestal!`, color: '#ffae5c' };
  }

  if (prizeId === 'eye_capsule') {
    const eyeId = pickEyeFromPool(ctx.rng, ctx.lootPool, true);
    const def = EYE_DEFINITIONS[eyeId];
    ctx.room.pedestals.push(makePedestal(pedX + 42, pedY, 'eye', eyeId, undefined, undefined, ctx.rng));
    ctx.particles.spawnShockwave(pedX + 42, pedY, 54, def.color, 0.36);
    showBanner(ctx, 'OCULAR CAPSULE!', `${def.name.toUpperCase()} STALK UNBOXED!`, def.color, 2.8, 'eye', eyeId);
    return { ok: true, message: `${def.name} Eye Stalk spawned on a pedestal!`, color: def.color };
  }

  if (prizeId === 'guild_seal') {
    p.guildSeals = (p.guildSeals ?? 0) + 1;
    p.teeth += 5;
    progression.recordEvent({ type: 'teeth_updated', teeth: p.teeth });
    ctx.particles.spawnShockwave(p.x, p.y - 4, 56, '#78b4ff', 0.34);
    showBanner(ctx, 'FORGED GUILD SEAL!', `GUILD BOUNTY SEALS: ${p.guildSeals} (+5T)`, prize.color, 2.6);
    return { ok: true, message: `Forged Guild Bounty Seal #${p.guildSeals} (+5T) acquired!`, color: prize.color };
  }

  if (prizeId === 'tier_catalyst') {
    const upgradable = p.slots.filter((s): s is NonNullable<typeof s> => s !== null && s.tier < 3);
    if (upgradable.length > 0) {
      const target = ctx.rng.pick(upgradable);
      target.tier = Math.min(3, target.tier + 1) as 1 | 2 | 3;
      target.graftFlash = 1.4;
      reportWheelProgression(p);
      const def = EYE_DEFINITIONS[target.id];
      ctx.sound.playAltarUse('fusion');
      ctx.particles.spawnShockwave(p.x, p.y - 4, 58, def.color, 0.36);
      showBanner(ctx, 'TIER CATALYST!', `${def.tierNames[target.tier - 1].toUpperCase()} -> TIER ${target.tier}!`, def.color, 2.8, 'eye', target.id);
      return { ok: true, message: `${def.tierNames[target.tier - 1]} ascended to Tier ${target.tier}!`, color: def.color };
    }
    const relicId = pickRelicFromPool(ctx.rng, ctx.lootPool, false);
    const def = RELIC_BY_ID[relicId];
    ctx.room.pedestals.push(makePedestal(pedX, pedY, 'relic', relicId, undefined, undefined, ctx.rng));
    return { ok: true, message: `All eyes already Tier III — spawned ${def?.name ?? relicId} instead!`, color: '#ffaa33' };
  }

  // Exclusive Sunken Arcade Relic Pedestal!
  const relicId = pickArcadeRelicFromPool(ctx.rng, ctx.lootPool);
  const def = RELIC_BY_ID[relicId];
  ctx.room.pedestals.push(makePedestal(pedX, pedY, 'relic', relicId, undefined, undefined, ctx.rng));
  ctx.particles.spawnShockwave(pedX, pedY, 58, def?.color ?? '#ffd54f', 0.38);
  showBanner(ctx, 'ARCADE GRAND PRIZE!', `${(def?.name ?? relicId).toUpperCase()} SPAWNED!`, def?.color ?? '#ffd54f', 2.9, 'relic', relicId);
  return { ok: true, message: `${def?.name ?? relicId} spawned on a pedestal!`, color: def?.color ?? '#ffd54f' };
}

/** Deposits Teeth into the persistent cross-run Spire Treasury Donation Coffer (0..999T) with Isaac-style jam chance! */
export function depositToDonationCoffer(
  ctx: CombatContext,
  machine: AltarMachine,
  requestedAmount: number,
  skipJamForTest = false,
): {
  ok: boolean;
  deposited: number;
  totalDonated: number;
  jammedNow: boolean;
  blessingGranted: boolean;
  newlyReached: TreasuryMilestone[];
  message: string;
} {
  const p = ctx.player;
  const curTotal = progression.getTreasuryDonated();

  // At 999T (Gilded Spire Crown), the Coffer becomes a free Astral Heart Blessing Shrine once per floor!
  if (curTotal >= 999) {
    if (machine.jammed) {
      return {
        ok: false,
        deposited: 0,
        totalDonated: curTotal,
        jammedNow: false,
        blessingGranted: false,
        newlyReached: [],
        message: 'Gilded Spire Blessing already claimed on this Tier!',
      };
    }
    machine.jammed = true;
    p.astralHp = Math.min(12, p.astralHp + 2);
    ctx.sound.playPickup(true);
    ctx.particles.spawnShockwave(machine.x, machine.y, 54, '#fff2a6', 0.35);
    showBanner(ctx, 'GILDED SPIRE BLESSING!', '+1 FREE ASTRAL HEART FROM YOUR 999T VAULT!', '#fff2a6', 2.6);
    return {
      ok: true,
      deposited: 0,
      totalDonated: curTotal,
      jammedNow: false,
      blessingGranted: true,
      newlyReached: [],
      message: 'Vault full (999T)! Granted +1 Free Astral Heart!',
    };
  }

  if (machine.jammed) {
    ctx.sound.playHit(false);
    return {
      ok: false,
      deposited: 0,
      totalDonated: curTotal,
      jammedNow: true,
      blessingGranted: false,
      newlyReached: [],
      message: 'The Coffer slot jammed on this Tier! Try again on the next Tier.',
    };
  }

  const remainingRoom = Math.max(0, 999 - curTotal);
  const actual = Math.min(requestedAmount, p.teeth, remainingRoom);
  if (actual <= 0) {
    ctx.sound.playHit(false);
    return {
      ok: false,
      deposited: 0,
      totalDonated: curTotal,
      jammedNow: false,
      blessingGranted: false,
      newlyReached: [],
      message: `Need at least ${Math.min(requestedAmount, remainingRoom)} Gold Teeth!`,
    };
  }

  p.teeth -= actual;
  const res = progression.donateToTreasury(actual);
  machine.depositsThisFloor = (machine.depositsThisFloor ?? 0) + res.added;
  ctx.sound.playPickup(res.newlyReached.length > 0);
  ctx.particles.spawnBurst(machine.x, machine.y - 6, 10, '#ffe066', 20, 75, 0.16, 0.36, 2);

  if (res.newlyReached.length > 0) {
    const top = res.newlyReached[res.newlyReached.length - 1];
    ctx.particles.spawnShockwave(machine.x, machine.y, 68, top.color, 0.42);
    showBanner(ctx, `TREASURY ${top.threshold}T UNLOCKED!`, `${top.name.toUpperCase()} — ${top.shortDesc}`, top.color, 3.4);
  }

  // Isaac-style gentle jam check only after 25T banked in a single floor (keeps donations thrilling across runs!)
  let jammedNow = false;
  if (!skipJamForTest && res.total < 999 && (machine.depositsThisFloor ?? 0) >= 25) {
    const jamChance = Math.min(0.35, 0.12 + ((machine.depositsThisFloor ?? 25) - 25) * 0.008);
    if (ctx.rng.chance(jamChance)) {
      machine.jammed = true;
      jammedNow = true;
      ctx.particles.spawnText(machine.x, machine.y - 24, 'COFFER JAMMED!', '#ff9c4d', 1.0);
    }
  }

  return {
    ok: true,
    deposited: res.added,
    totalDonated: res.total,
    jammedNow,
    blessingGranted: false,
    newlyReached: res.newlyReached,
    message: jammedNow
      ? `Banked +${res.added}T (${res.total}/999T) — Coin chute jammed until next Tier!`
      : `Banked +${res.added}T into the Spire Treasury (${res.total}/999T)!`,
  };
}
