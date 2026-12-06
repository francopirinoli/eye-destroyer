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
  pickRelicFromPool,
  pickScrollFromPool,
  syncRoomDoorStates,
} from './dungeon';
import { progression } from './progression';
import {
  AltarMachine,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  SlotSymbol,
} from './types';

export interface SlotSpinOutcome {
  paid: boolean;
  reels: [SlotSymbol, SlotSymbol, SlotSymbol];
  tier: 'jackpot' | 'eye_win' | 'teeth_win' | 'heart_win' | 'key_win' | 'pair' | 'skull_trap' | 'miss';
  headline: string;
  color: string;
}

const SLOT_SYMBOLS: SlotSymbol[] = ['tooth', 'heart', 'key', 'skull', 'eye', 'crown'];

/** Spins the Casino Ocular Slot Machine (5T): animated reels + weighted Underdark payouts & funny skull traps! */
export function spinOcularSlot(ctx: CombatContext, machine: AltarMachine): SlotSpinOutcome {
  const p = ctx.player;
  const cost = machine.costTeeth ?? 5;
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
  machine.cooldown = 0.72;
  machine.spinTimer = 0.68;
  machine.usesLeft = Math.max(0, machine.usesLeft - 1);
  ctx.sound.playAltarUse('reroll');

  const luckBonus = clamp(p.stats.luck * 0.015, 0, 0.12);
  const roll = ctx.rng.next();
  const dropY = clamp(machine.y + 28, ROOM_OFFSET_Y + 24, ROOM_OFFSET_Y + ROOM_INNER_H - 18);

  let reels: [SlotSymbol, SlotSymbol, SlotSymbol];
  let tier: SlotSpinOutcome['tier'];
  let headline: string;
  let color: string;

  if (roll < 0.055 + luckBonus * 0.4) {
    // JACKPOT: 3x Crown -> Free Eye or Relic Pedestal!
    reels = ['crown', 'crown', 'crown'];
    tier = 'jackpot';
    headline = 'TRIPLE CROWN JACKPOT!';
    color = '#ffe066';
    const isEye = ctx.rng.chance(0.45);
    const itemId = isEye ? pickEyeFromPool(ctx.rng, ctx.lootPool, true) : pickRelicFromPool(ctx.rng, ctx.lootPool, false);
    ctx.room.pedestals.push(makePedestal(machine.x, dropY + 12, isEye ? 'eye' : 'relic', itemId, undefined, undefined, ctx.rng));
    ctx.sound.playPickup(true);
    ctx.shake = Math.max(ctx.shake, 5);
    ctx.particles.spawnShockwave(machine.x, machine.y, 65, '#ffe066', 0.4);
    ctx.particles.spawnBurst(machine.x, machine.y, 26, '#ffe880', 35, 130, 0.25, 0.6, 3);
    showBanner(ctx, 'JACKPOT! TRIPLE CROWN!', 'THE GILDED GULLET PAYS OUT BIG!', '#ffe066', 2.8);
  } else if (roll < 0.135 + luckBonus * 0.6) {
    // 3x Eye -> Random Scroll + Charge Mote + 5T!
    reels = ['eye', 'eye', 'eye'];
    tier = 'eye_win';
    headline = 'TRIPLE EYE: SCROLL + CHARGE!';
    color = '#c77dff';
    ctx.room.pickups.push(
      makePickup('scroll', machine.x - 14, dropY, -16, 22, undefined, pickScrollFromPool(ctx.rng), ctx.rng),
      makePickup('charge_mote', machine.x + 14, dropY, 16, 22, undefined, undefined, ctx.rng),
      makePickup('tooth_pile', machine.x, dropY + 8, 0, 26, undefined, undefined, ctx.rng),
    );
    ctx.sound.playPickup(true);
    ctx.particles.spawnShockwave(machine.x, machine.y, 44, '#c77dff', 0.3);
  } else if (roll < 0.275 + luckBonus) {
    // 3x Tooth -> 15 Gold Teeth!
    reels = ['tooth', 'tooth', 'tooth'];
    tier = 'teeth_win';
    headline = 'TRIPLE TEETH: +15T!';
    color = '#ffd54f';
    for (let i = 0; i < 3; i++) {
      ctx.room.pickups.push(
        makePickup('tooth_pile', machine.x + (i - 1) * 14, dropY, (i - 1) * 28, 28, undefined, undefined, ctx.rng),
      );
    }
    ctx.sound.playPickup(true);
    ctx.particles.spawnBurst(machine.x, machine.y, 18, '#ffd54f', 30, 110, 0.2, 0.45, 2);
  } else if (roll < 0.395 + luckBonus) {
    // 3x Heart -> Red Heart + Astral Heart!
    reels = ['heart', 'heart', 'heart'];
    tier = 'heart_win';
    headline = 'TRIPLE HEART: +2 HEARTS!';
    color = '#ff6b8b';
    ctx.room.pickups.push(
      makePickup('red_heart', machine.x - 12, dropY, -18, 24, undefined, undefined, ctx.rng),
      makePickup('astral_heart', machine.x + 12, dropY, 18, 24, undefined, undefined, ctx.rng),
    );
    ctx.sound.playPickup(true);
  } else if (roll < 0.495 + luckBonus) {
    // 3x Key -> 2 Keys + 1 Bomb!
    reels = ['key', 'key', 'key'];
    tier = 'key_win';
    headline = 'TRIPLE KEY: +2 KEYS + BOMB!';
    color = '#ffe98c';
    ctx.room.pickups.push(
      makePickup('key', machine.x - 14, dropY, -20, 24, undefined, undefined, ctx.rng),
      makePickup('key', machine.x + 14, dropY, 20, 24, undefined, undefined, ctx.rng),
      makePickup('bomb', machine.x, dropY + 4, 0, 26, undefined, undefined, ctx.rng),
    );
    ctx.sound.playPickup(true);
  } else if (roll < 0.80) {
    // 2-of-a-kind small prize!
    const sym = ctx.rng.pick<SlotSymbol>(['tooth', 'heart', 'key', 'eye']);
    const other = ctx.rng.pick(SLOT_SYMBOLS.filter((s) => s !== sym));
    reels = [sym, sym, other];
    tier = 'pair';
    color = '#9be8ff';
    if (sym === 'tooth') {
      headline = 'PAIR: +4 TEETH!';
      for (let t = 0; t < 4; t++) {
        ctx.room.pickups.push(makePickup('tooth', machine.x, dropY, ctx.rng.range(-30, 30), 26, undefined, undefined, ctx.rng));
      }
    } else if (sym === 'heart') {
      headline = 'PAIR: +HALF HEART!';
      ctx.room.pickups.push(makePickup('half_heart', machine.x, dropY, 0, 24, undefined, undefined, ctx.rng));
    } else if (sym === 'key') {
      headline = 'PAIR: +1 KEY!';
      ctx.room.pickups.push(makePickup('key', machine.x, dropY, 0, 24, undefined, undefined, ctx.rng));
    } else {
      headline = 'PAIR: +1 CHARGE!';
      ctx.room.pickups.push(makePickup('charge_mote', machine.x, dropY, 0, 24, undefined, undefined, ctx.rng));
    }
  } else if (roll < 0.90) {
    // 3x Skull -> Comedic Booby-Prize (Live Bomb OR tiny angry Mini-Mimic!)
    reels = ['skull', 'skull', 'skull'];
    tier = 'skull_trap';
    color = '#ff596c';
    if (ctx.rng.chance(0.55)) {
      headline = 'TRIPLE SKULL! LIVE BOMB!';
      spawnBomb(ctx, machine.x, dropY, false, 0, 34);
    } else {
      headline = 'TRIPLE SKULL! ANGRY MIMIC!';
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
  } else {
    // House wins!
    reels = ['skull', 'tooth', 'eye'];
    tier = 'miss';
    headline = 'HOUSE EDGE, MAJESTY!';
    color = '#a89eb8';
  }

  machine.lastReels = reels;
  ctx.particles.spawnText(machine.x, machine.y - 24, headline, color, 1.05);
  return { paid: true, reels, tier, headline, color };
}

/** Resolves Three-Skull Shell Game outcome after the player clicks one of the 3 shuffled skulls. */
export function resolveShellGameResult(
  ctx: CombatContext,
  machine: AltarMachine,
  won: boolean,
): { headline: string; detail: string; color: string } {
  const dropY = clamp(machine.y + 30, ROOM_OFFSET_Y + 24, ROOM_OFFSET_Y + ROOM_INNER_H - 18);
  if (!won) {
    ctx.sound.playHit(false);
    ctx.particles.spawnText(machine.x, machine.y - 22, 'GRISK KEEPS THE POT!', '#ff7878', 0.95);
    return {
      headline: 'EMPTY SKULL!',
      detail: 'Sly-Tooth Grisk cackles and pockets your 10 Gold Teeth.',
      color: '#ff7878',
    };
  }

  ctx.sound.playPickup(true);
  ctx.particles.spawnShockwave(machine.x, machine.y, 58, '#ffe066', 0.36);
  ctx.particles.spawnBurst(machine.x, machine.y, 20, '#6ef0d4', 28, 105, 0.2, 0.5, 2);

  // 28% chance for Relic Pedestal + 15T; otherwise 25T + Random Scroll!
  if (ctx.rng.chance(0.28)) {
    const relicId = pickRelicFromPool(ctx.rng, ctx.lootPool, false);
    const rName = RELIC_BY_ID[relicId]?.name ?? relicId;
    ctx.player.teeth += 15;
    progression.recordEvent({ type: 'teeth_updated', teeth: ctx.player.teeth });
    ctx.room.pedestals.push(makePedestal(machine.x, dropY + 8, 'relic', relicId, undefined, undefined, ctx.rng));
    showBanner(ctx, 'PEARL EYE FOUND!', `+15T & BONUS RELIC: ${rName.toUpperCase()}!`, '#ffe066', 2.8, 'relic', relicId);
    return {
      headline: 'PEARL EYE FOUND! GRAND PRIZE!',
      detail: `You won +15 Gold Teeth AND spawned ${rName} on a pedestal!`,
      color: '#ffe066',
    };
  }

  ctx.player.teeth += 25;
  progression.recordEvent({ type: 'teeth_updated', teeth: ctx.player.teeth });
  ctx.room.pickups.push(
    makePickup('scroll', machine.x, dropY, 0, 22, undefined, pickScrollFromPool(ctx.rng), ctx.rng),
  );
  showBanner(ctx, 'PEARL EYE FOUND!', '+25 GOLD TEETH & BONUS SCROLL!', '#6ef0d4', 2.6);
  return {
    headline: 'PEARL EYE FOUND!',
    detail: 'You won +25 Gold Teeth and Grisk tossed a bonus Scroll onto the carpet!',
    color: '#6ef0d4',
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
    | 'blood_toll'
    | 'sticky_curse';
  label: string;
  shortLabel: string;
  color: string;
  desc: string;
}

export const FORTUNE_WHEEL_WEDGES: FortuneWheelWedge[] = [
  { id: 'ascend_eye', label: 'ASCEND AN EYE', shortLabel: '+1 TIER', color: '#ffaa33', desc: 'Upgrades a random equipped Eye Stalk +1 Tier!' },
  { id: 'teeth_jackpot', label: 'GILDED JACKPOT', shortLabel: '+35 TEETH', color: '#ffe066', desc: 'Instant payout of +35 Gold Teeth!' },
  { id: 'bone_bastion', label: 'BONE BASTION', shortLabel: '+2 ARMOR', color: '#7cd9eb', desc: 'Grants +2 Bone Armor & +1 Astral Heart!' },
  { id: 'guild_seal', label: 'GUILD BOUNTY SEAL', shortLabel: 'SEAL +1', color: '#78b4ff', desc: 'Awards +1 Forged Guild Bounty Seal (+10T)!' },
  { id: 'mystery_relic', label: 'MYSTERY RELIC', shortLabel: 'RELIC', color: '#c77dff', desc: 'Spawns a free Ocular Relic pedestal in the Casino!' },
  { id: 'scroll_bundle', label: 'SMUGGLER BUNDLE', shortLabel: '2 SCROLLS', color: '#6ef0d4', desc: 'Drops 2 Scrolls, 1 Key & 1 Bomb!' },
  { id: 'blood_toll', label: 'BLOOD TOLL', shortLabel: 'BLOOD->20T', color: '#ff596c', desc: 'Costs 1/2 Heart (safe at 1 HP) to mint +20 Gold Teeth!' },
  { id: 'sticky_curse', label: 'STICKY TEETH!', shortLabel: 'BOOBY!', color: '#9c7352', desc: 'Comedic trap! Spawns a live Bomb & refunds 6 Gold Teeth!' },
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
      p.teeth += 35;
      progression.recordEvent({ type: 'teeth_updated', teeth: p.teeth });
      ctx.sound.playPickup(true);
      ctx.particles.spawnShockwave(machine.x, machine.y, 64, '#ffe066', 0.4);
      showBanner(ctx, 'WHEEL OF BLACK LOCH!', '+35 GOLD TEETH JACKPOT!', '#ffe066', 2.6);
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
    case 'blood_toll': {
      if (p.redHp > 1) p.redHp -= 1;
      p.teeth += 20;
      progression.recordEvent({ type: 'teeth_updated', teeth: p.teeth });
      ctx.sound.playAltarUse('blood_bowl');
      ctx.particles.spawnBurst(p.x, p.y, 12, '#ff4d6d', 25, 85, 0.16, 0.36, 2);
      break;
    }
    case 'sticky_curse': {
      p.teeth += 6;
      p.stickyTeethRooms = Math.max(p.stickyTeethRooms ?? 0, 3);
      spawnBomb(ctx, machine.x, dropY, false, 0, 32);
      ctx.sound.playHit(true);
      showBanner(ctx, 'CURSE OF STICKY TEETH!', 'DODGE THAT BOMB! (+6T REFUND)', '#ff9c4d', 2.5);
      break;
    }
  }

  return { wedge, resultText };
}

export type ArcadePrizeId = 'supply_pack' | 'aegis_pack' | 'guild_seal' | 'arcade_relic';

export interface ArcadePrizeDef {
  id: ArcadePrizeId;
  name: string;
  costTickets: number;
  desc: string;
  color: string;
}

export const ARCADE_PRIZES: ArcadePrizeDef[] = [
  { id: 'supply_pack', name: 'SMUGGLER PACK', costTickets: 12, desc: 'Drops 1 Scroll, 1 Key & 1 Bomb!', color: '#7cd9eb' },
  { id: 'aegis_pack', name: 'ASTRAL AEGIS', costTickets: 15, desc: 'Instant +1 Astral Heart & +1 Bone Armor!', color: '#6ef0d4' },
  { id: 'guild_seal', name: 'FORGED GUILD SEAL', costTickets: 25, desc: '+1 Adventurers’ Guild Bounty Seal (Secret Floor A key!)', color: '#78b4ff' },
  { id: 'arcade_relic', name: 'ARCADE RELIC', costTickets: 30, desc: 'Spawns 1 of 4 Exclusive Sunken Arcade Relics on a Pedestal!', color: '#ffd54f' },
];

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

  if (prizeId === 'guild_seal') {
    p.guildSeals = (p.guildSeals ?? 0) + 1;
    ctx.particles.spawnShockwave(p.x, p.y - 4, 56, '#78b4ff', 0.34);
    showBanner(ctx, 'FORGED GUILD SEAL!', `GUILD BOUNTY SEALS: ${p.guildSeals}`, prize.color, 2.6);
    return { ok: true, message: `Forged Guild Bounty Seal #${p.guildSeals} acquired!`, color: prize.color };
  }

  // Exclusive Sunken Arcade Relic Pedestal!
  const relicId = pickArcadeRelicFromPool(ctx.rng, ctx.lootPool);
  const def = RELIC_BY_ID[relicId];
  const pedX = ROOM_OFFSET_X + ROOM_INNER_W / 2;
  const pedY = ROOM_OFFSET_Y + ROOM_INNER_H / 2 - 44;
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
