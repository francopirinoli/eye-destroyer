import { getGuildRankMeta } from '../../content/heroParties';
import { angleBetween, clamp, dist } from '../../engine/math';
import {
  Enemy,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
} from '../types';
import { hitPlayer } from './damage';
import {
  getGroundedChaseAngle,
  hasClearGroundedPath,
  hasClearProjectileLOS,
  steerGroundedLocal,
} from './pathfinding';
import { fireEnemyBolt } from './projectiles';
import { CombatContext } from './types';

function detonateWizardMeteor(ctx: CombatContext, mx: number, my: number): void {
  const blastR = 34;
  ctx.sound.playBombExplode();
  ctx.shake = Math.max(ctx.shake, 4.5);
  ctx.particles.spawnShockwave(mx, my, blastR + 4, '#ff7338', 0.3);
  ctx.particles.spawnBurst(mx, my, 20, '#ff8533', 30, 125, 0.2, 0.5, 3);
  ctx.particles.spawnBurst(mx, my, 10, '#fff099', 15, 75, 0.16, 0.38, 2);
  ctx.particles.addDecal(ctx.room.decals, mx, my, 'scorch', '#261016', 16);
  for (let k = 0; k < 6; k++) {
    fireEnemyBolt(ctx, mx, my, (k / 6) * Math.PI * 2 + 0.3, 98, '#ff7b38', '#fff4b8', 3.5);
  }
  if (dist(mx, my, ctx.player.x, ctx.player.y) <= blastR) {
    hitPlayer(ctx, 1);
  }
}

export function updateHeroAI(
  ctx: CombatContext,
  h: Enemy,
  toPlayerAng: number,
  dToPlayer: number,
  speedMult: number,
  dt: number,
): void {
  const hs = h.heroState;
  if (!hs) return;
  const lv = clamp(h.floorLevel, 1, 8);
  const rank = getGuildRankMeta(lv).rank;
  const hard = Boolean(ctx.floor.hardMode);
  const hasOathBanner = ctx.room.enemies.some((o) => o.kind === 'guild_banner' && o.hp > 0);
  hs.oathBuffActive = hasOathBanner;

  const blindWobble = h.blindTimer > 0 ? Math.sin(h.animTimer * 12) * 1.4 : 0;
  const hasteBoost = h.hasteTimer > 0 ? 1.32 : 1.0;
  const oathSpdBoost = hasOathBanner ? 1.2 : 1.0;
  const cadence = (1 + (lv - 1) * 0.085) * (hard ? 1.14 : 1) * hasteBoost;
  const bulletScale = (1 + (lv - 1) * 0.05) * (hard ? 1.08 : 1);
  const spd = h.speed * speedMult * (hs.enraged ? 1.38 : 1) * hasteBoost * oathSpdBoost;

  hs.radiantShieldTimer = Math.max(0, hs.radiantShieldTimer - dt);
  if ((hs.bulwarkTimer ?? 0) > 0) {
    hs.bulwarkTimer = Math.max(0, (hs.bulwarkTimer ?? 0) - dt);
  }
  if (hs.vanishTimer > 0) {
    hs.vanishTimer = Math.max(0, hs.vanishTimer - dt);
  }
  if (hs.action === 'idle') {
    h.attackCooldown -= dt * speedMult * cadence;
  }

  const allies = ctx.room.enemies.filter((o) => o.isHero && o.hp > 0 && o.id !== h.id);

  // =========================================================================
  // 1. VANGUARD FIGHTER: Body-blocks + Shield Charge + Rank 2+ BULWARK TAUNT!
  // =========================================================================
  if (h.kind === 'hero_fighter') {
    if (hs.action === 'bulwark_taunt') {
      // Plants tower shield toward player (-75% frontal dmg, 1.55x Flank Crit from behind!)
      h.vx *= 0.72;
      h.vy *= 0.72;
      hs.bulwarkTimer = Math.max(hs.bulwarkTimer ?? 0, 0.15);
      // Slowly tracks player so player can Dash/flank cleanly behind the shield arc!
      const curA = hs.bulwarkAngle ?? toPlayerAng;
      const diffA = Math.atan2(Math.sin(toPlayerAng - curA), Math.cos(toPlayerAng - curA));
      hs.bulwarkAngle = curA + clamp(diffA, -1.05 * dt, 1.05 * dt);
      hs.actionTimer -= dt;
      if (Math.floor((hs.actionTimer + dt) / 0.85) !== Math.floor(hs.actionTimer / 0.85)) {
        fireEnemyBolt(ctx, h.x, h.y, hs.bulwarkAngle, 146 * bulletScale, '#9cd0ff', '#ffffff', 4);
      }
      if (hs.actionTimer <= 0) {
        hs.action = 'idle';
        hs.bulwarkTimer = 0;
        h.attackCooldown = Math.max(1.8, 2.8 - lv * 0.12);
      }
      return;
    }
    if (hs.action === 'charge_windup') {
      h.vx *= 0.78;
      h.vy *= 0.78;
      hs.actionTimer -= dt;
      if (hs.actionTimer <= 0) {
        hs.action = 'charge';
        hs.actionTimer = 0.42;
        hs.maxActionTimer = 0.42;
        const chargeSpd = 230 + lv * 18;
        h.vx = Math.cos(hs.aimAngle) * chargeSpd;
        h.vy = Math.sin(hs.aimAngle) * chargeSpd;
        ctx.particles.spawnShockwave(h.x, h.y, 26, '#8ac6ff', 0.22);
      }
      return;
    }
    if (hs.action === 'charge') {
      hs.actionTimer -= dt;
      if (Math.random() < 0.45) {
        ctx.particles.spawnBurst(h.x, h.y + 4, 1, '#9cd0ff', 10, 35, 0.12, 0.26, 2);
      }
      if (hs.actionTimer <= 0) {
        hs.action = 'idle';
        h.attackCooldown = Math.max(1.9, 3.1 - lv * 0.22);
        for (let k = -1; k <= 1; k++) {
          fireEnemyBolt(ctx, h.x, h.y, toPlayerAng + k * 0.28, 138 * bulletScale, '#9cd0ff', '#ffffff', 4);
        }
      }
      return;
    }

    const vip = allies.find((a) => a.heroState?.role === 'backline') ?? null;
    let moveAng: number;
    if (vip && dToPlayer > 78) {
      const guardX = vip.x + (ctx.player.x - vip.x) * 0.48;
      const guardY = vip.y + (ctx.player.y - vip.y) * 0.48;
      moveAng = getGroundedChaseAngle(ctx.room, h, guardX, guardY);
    } else {
      moveAng = getGroundedChaseAngle(ctx.room, h, ctx.player.x, ctx.player.y);
    }
    h.vx += (Math.cos(moveAng + blindWobble) * spd - h.vx) * Math.min(1, dt * 5.5);
    h.vy += (Math.sin(moveAng + blindWobble) * spd - h.vy) * Math.min(1, dt * 5.5);

    if (
      h.attackCooldown <= 0 &&
      dToPlayer < 210 &&
      hasClearGroundedPath(ctx.room, h.x, h.y, ctx.player.x, ctx.player.y, h.radius)
    ) {
      hs.subTick++;
      if (rank >= 2 && hs.subTick % 2 === 0) {
        hs.action = 'bulwark_taunt';
        hs.actionTimer = 2.6;
        hs.maxActionTimer = 2.6;
        hs.bulwarkTimer = 2.6;
        hs.bulwarkAngle = toPlayerAng;
        ctx.sound.playShieldBlock(true);
        ctx.particles.spawnShockwave(h.x, h.y, 32, '#78b4ff', 0.26);
        ctx.particles.spawnText(h.x, h.y - 20, 'BULWARK TAUNT!', '#9cd0ff', 0.85);
      } else {
        hs.action = 'charge_windup';
        hs.actionTimer = 0.52;
        hs.maxActionTimer = 0.52;
        hs.aimAngle = toPlayerAng + blindWobble;
        hs.targetX = clamp(ctx.player.x, ROOM_OFFSET_X + 20, ROOM_OFFSET_X + ROOM_INNER_W - 20);
        hs.targetY = clamp(ctx.player.y, ROOM_OFFSET_Y + 20, ROOM_OFFSET_Y + ROOM_INNER_H - 20);
        ctx.sound.playBossTelegraph('charge');
        ctx.particles.spawnText(h.x, h.y - 18, 'SHIELD CHARGE!', '#8ac6ff', 0.65);
      }
    }
    return;
  }

  // =========================================================================
  // 2. BLOOD BERSERKER BARBARIAN: Relentless axe cleaves + <50% HP BLOOD RAGE!
  // =========================================================================
  if (h.kind === 'hero_barbarian') {
    if (!hs.enraged && h.hp / h.maxHp < 0.5) {
      hs.enraged = true;
      ctx.shake = Math.max(ctx.shake, 4);
      ctx.sound.playHeroCue('rage');
      ctx.particles.spawnShockwave(h.x, h.y, 44, '#ff4252', 0.3);
      ctx.particles.spawnBurst(h.x, h.y, 16, '#ff4252', 30, 110, 0.2, 0.48, 2);
      ctx.particles.spawnText(h.x, h.y - 20, 'BLOOD RAGE!', '#ff5966', 1.0);
    }

    if (hs.action === 'rage_leap') {
      hs.actionTimer -= dt;
      if (hs.actionTimer <= 0) {
        hs.action = 'idle';
        h.attackCooldown = hs.enraged ? 1.45 : 2.15;
        const arcs = hs.enraged || lv >= 3 ? 5 : 3;
        const col = hs.enraged ? '#ff4252' : '#e6a15c';
        for (let i = 0; i < arcs; i++) {
          const off = (i - (arcs - 1) / 2) * 0.24;
          fireEnemyBolt(ctx, h.x, h.y, toPlayerAng + off, 148 * bulletScale, col, '#fff2cc', 4.5);
        }
        ctx.particles.spawnShockwave(h.x, h.y, 32, col, 0.22);
      }
      return;
    }

    const chaseAng = getGroundedChaseAngle(ctx.room, h, ctx.player.x, ctx.player.y);
    h.vx += (Math.cos(chaseAng + blindWobble) * spd - h.vx) * Math.min(1, dt * 6);
    h.vy += (Math.sin(chaseAng + blindWobble) * spd - h.vy) * Math.min(1, dt * 6);

    if (
      h.attackCooldown <= 0 &&
      dToPlayer < 165 &&
      hasClearGroundedPath(ctx.room, h.x, h.y, ctx.player.x, ctx.player.y, h.radius)
    ) {
      hs.action = 'rage_leap';
      hs.actionTimer = 0.32;
      hs.maxActionTimer = 0.32;
      const leapSpd = (hs.enraged ? 235 : 185) + lv * 12;
      h.vx = Math.cos(toPlayerAng + blindWobble) * leapSpd;
      h.vy = Math.sin(toPlayerAng + blindWobble) * leapSpd;
      ctx.particles.spawnText(h.x, h.y - 18, hs.enraged ? 'FRENZY CLEAVE!' : 'AXE LEAP!', '#ff7366', 0.6);
    }
    return;
  }

  // =========================================================================
  // 3. ARCANE WIZARD: Meteor Circles + Magic Missiles + Rank 2+ ARCANE HASTE TETHER!
  // =========================================================================
  if (h.kind === 'hero_wizard') {
    if (hs.action === 'haste_tether') {
      h.vx *= 0.82;
      h.vy *= 0.82;
      const target = ctx.room.enemies.find((o) => o.id === hs.hasteTargetId && o.hp > 0);
      if (!target) {
        hs.action = 'idle';
        hs.hasteTargetId = undefined;
        h.attackCooldown = 1.4;
        return;
      }
      target.hasteTimer = Math.max(target.hasteTimer, 2.4);
      hs.actionTimer -= dt;
      if (hs.actionTimer <= 0) {
        target.hasteTimer = Math.max(target.hasteTimer, 4.2);
        ctx.particles.spawnShockwave(target.x, target.y, 26, '#c77dff', 0.24);
        ctx.particles.spawnText(target.x, target.y - 20, 'HASTED!', '#d8a6ff', 0.75);
        hs.action = 'idle';
        hs.hasteTargetId = undefined;
        h.attackCooldown = Math.max(1.7, 2.5 - lv * 0.1);
      }
      return;
    }
    if (hs.action === 'meteor_cast') {
      h.vx *= 0.82;
      h.vy *= 0.82;
      hs.actionTimer -= dt;
      if (hs.actionTimer <= 0) {
        detonateWizardMeteor(ctx, hs.targetX, hs.targetY);
        if (hs.targetX2 !== undefined && hs.targetY2 !== undefined) {
          detonateWizardMeteor(ctx, hs.targetX2, hs.targetY2);
        }
        hs.targetX2 = undefined;
        hs.targetY2 = undefined;
        hs.action = 'idle';
        h.attackCooldown = Math.max(1.8, 2.7 - lv * 0.18);
      }
      return;
    }

    const hasLos = hasClearProjectileLOS(ctx.room, h.x, h.y, ctx.player.x, ctx.player.y);
    let moveAng: number;
    if (dToPlayer > 185 || !hasLos) {
      moveAng = getGroundedChaseAngle(ctx.room, h, ctx.player.x, ctx.player.y);
    } else {
      const desired = dToPlayer < 115 ? toPlayerAng + Math.PI : toPlayerAng + Math.PI * 0.5;
      moveAng = steerGroundedLocal(ctx.room, h, desired + blindWobble);
    }
    h.vx += (Math.cos(moveAng) * spd - h.vx) * Math.min(1, dt * 4.5);
    h.vy += (Math.sin(moveAng) * spd - h.vy) * Math.min(1, dt * 4.5);

    if (h.attackCooldown <= 0) {
      hs.subTick++;
      const hasteCandidate =
        rank >= 2 && hs.subTick % 3 === 0
          ? allies.find((a) => a.heroState?.role === 'frontline' && a.hasteTimer < 1.2) ?? allies[0]
          : undefined;
      if (hasteCandidate) {
        hs.action = 'haste_tether';
        hs.actionTimer = 1.85;
        hs.maxActionTimer = 1.85;
        hs.hasteTargetId = hasteCandidate.id;
        hasteCandidate.hasteTimer = Math.max(hasteCandidate.hasteTimer, 3.0);
        ctx.sound.playHeroCue('heal');
        ctx.particles.spawnText(h.x, h.y - 20, 'ARCANE HASTE!', '#c77dff', 0.8);
      } else if (hs.subTick % 2 === 1 || !hasLos) {
        hs.action = 'meteor_cast';
        hs.actionTimer = 0.95;
        hs.maxActionTimer = 0.95;
        hs.targetX = clamp(ctx.player.x + ctx.player.vx * 0.25, ROOM_OFFSET_X + 32, ROOM_OFFSET_X + ROOM_INNER_W - 32);
        hs.targetY = clamp(ctx.player.y + ctx.player.vy * 0.25, ROOM_OFFSET_Y + 32, ROOM_OFFSET_Y + ROOM_INNER_H - 32);
        if (lv >= 3) {
          hs.targetX2 = clamp(hs.targetX + ctx.rng.range(-64, 64), ROOM_OFFSET_X + 36, ROOM_OFFSET_X + ROOM_INNER_W - 36);
          hs.targetY2 = clamp(hs.targetY + ctx.rng.range(-48, 48), ROOM_OFFSET_Y + 36, ROOM_OFFSET_Y + ROOM_INNER_H - 36);
        } else {
          hs.targetX2 = undefined;
          hs.targetY2 = undefined;
        }
        ctx.sound.playHeroCue('meteor');
        ctx.particles.spawnText(h.x, h.y - 18, lv >= 3 ? 'TWIN METEOR!' : 'FIREBALL!', '#ff8c42', 0.75);
      } else {
        const count = lv >= 3 ? 4 : 3;
        for (let k = 0; k < count; k++) {
          const off = (k - (count - 1) / 2) * 0.18;
          fireEnemyBolt(ctx, h.x, h.y, toPlayerAng + off + blindWobble, 146 * bulletScale, '#9c7dff', '#ffffff', 4);
        }
        h.attackCooldown = Math.max(1.5, 2.2 - lv * 0.14);
      }
    }
    return;
  }

  // =========================================================================
  // 4. SUN CLERIC: Healing Beam + Radiant Wards + Rank 3+ (Tier V+) REVIVE CHANNEL!
  // =========================================================================
  if (h.kind === 'hero_cleric') {
    if (hs.action === 'revive_channel') {
      h.vx *= 0.8;
      h.vy *= 0.8;
      const fallen = ctx.room.enemies.find((o) => o.id === hs.reviveTargetId && o.isHero && o.hp <= 0);
      if (!fallen) {
        hs.action = 'idle';
        hs.reviveTargetId = undefined;
        h.attackCooldown = 1.6;
        return;
      }
      hs.actionTimer -= dt;
      if (Math.random() < 0.35) {
        ctx.particles.spawnBurst(fallen.x, fallen.y, 2, '#fff29c', 12, 42, 0.16, 0.38, 2);
      }
      if (hs.actionTimer <= 0) {
        fallen.hp = Math.max(1, Math.round(fallen.maxHp * 0.5));
        fallen.recentDamageTaken = 0;
        fallen.spawnTimer = 0.25;
        fallen.hitFlash = 0;
        if (fallen.heroState) {
          fallen.heroState.revivedOnce = true;
          fallen.heroState.action = 'idle';
          fallen.heroState.radiantShieldTimer = 2.6;
        }
        ctx.sound.playPickup(true);
        ctx.shake = Math.max(ctx.shake, 4.5);
        ctx.particles.spawnShockwave(fallen.x, fallen.y, 48, '#ffe873', 0.34);
        ctx.particles.spawnBurst(fallen.x, fallen.y, 20, '#fff29c', 25, 110, 0.2, 0.5, 2.5);
        ctx.particles.spawnText(fallen.x, fallen.y - 24, `${fallen.heroState?.shortTag ?? 'HERO'} REVIVED!`, '#fff29c', 1.15);
        hs.action = 'idle';
        hs.reviveTargetId = undefined;
        h.attackCooldown = 3.2;
      }
      return;
    }
    if (hs.action === 'heal_channel') {
      h.vx *= 0.84;
      h.vy *= 0.84;
      const target = ctx.room.enemies.find((o) => o.id === hs.healTargetId && o.hp > 0);
      if (!target) {
        hs.action = 'idle';
        hs.healTargetId = undefined;
        h.attackCooldown = 1.4;
        return;
      }
      const prevTick = Math.floor(hs.actionTimer / 0.42);
      hs.actionTimer -= dt;
      const curTick = Math.floor(hs.actionTimer / 0.42);
      if (curTick !== prevTick) {
        const healAmt = 10 + lv * 5;
        target.hp = Math.min(target.maxHp, target.hp + healAmt);
        if (target.heroState) {
          target.heroState.radiantShieldTimer = Math.max(target.heroState.radiantShieldTimer, 3.6);
        }
        ctx.particles.spawnText(target.x, target.y - 18, `+${healAmt} HP`, '#ffe873', 0.65);
        ctx.particles.spawnBurst(target.x, target.y, 5, '#ffe873', 15, 55, 0.15, 0.35, 2);
      }
      if (hs.actionTimer <= 0) {
        if (lv >= 3) {
          const pulseAmt = 8 + lv * 3;
          for (const ally of ctx.room.enemies) {
            if (ally.isHero && ally.hp > 0) {
              ally.hp = Math.min(ally.maxHp, ally.hp + pulseAmt);
              if (ally.heroState) ally.heroState.radiantShieldTimer = Math.max(ally.heroState.radiantShieldTimer, 3.2);
              ctx.particles.spawnShockwave(ally.x, ally.y, 24, '#ffe873', 0.22);
            }
          }
          ctx.particles.spawnText(h.x, h.y - 20, 'MASS HEAL!', '#fff29c', 0.8);
        }
        hs.action = 'idle';
        hs.healTargetId = undefined;
        h.attackCooldown = Math.max(2.0, 3.0 - lv * 0.2);
      }
      return;
    }

    const desired =
      dToPlayer < 105 ? toPlayerAng + Math.PI : dToPlayer > 175 ? toPlayerAng : toPlayerAng - Math.PI * 0.48;
    const moveAng =
      dToPlayer > 175
        ? getGroundedChaseAngle(ctx.room, h, ctx.player.x, ctx.player.y)
        : steerGroundedLocal(ctx.room, h, desired + blindWobble);
    h.vx += (Math.cos(moveAng) * spd - h.vx) * Math.min(1, dt * 4.5);
    h.vy += (Math.sin(moveAng) * spd - h.vy) * Math.min(1, dt * 4.5);

    if (h.attackCooldown <= 0) {
      // Rank 3+ (Tier V–VIII): Prioritize resurrecting a fallen Guildmate if one lies in the room!
      const fallenAlly =
        rank >= 3
          ? ctx.room.enemies.find((o) => o.isHero && o.id !== h.id && o.hp <= 0 && !o.heroState?.revivedOnce)
          : undefined;
      if (fallenAlly) {
        hs.action = 'revive_channel';
        hs.actionTimer = 3.5;
        hs.maxActionTimer = 3.5;
        hs.reviveTargetId = fallenAlly.id;
        ctx.sound.playHeroCue('heal');
        ctx.particles.spawnShockwave(h.x, h.y, 34, '#fff29c', 0.28);
        ctx.particles.spawnText(h.x, h.y - 22, `REVIVING ${fallenAlly.heroState?.shortTag ?? 'ALLY'}!`, '#fff29c', 1.0);
        return;
      }
      const healCandidates = [...allies, h].filter((a) => a.hp > 0 && a.hp / a.maxHp < 0.88);
      healCandidates.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
      const wounded = healCandidates[0];
      if (wounded) {
        hs.action = 'heal_channel';
        hs.actionTimer = 1.55;
        hs.maxActionTimer = 1.55;
        hs.healTargetId = wounded.id;
        ctx.sound.playHeroCue('heal');
        ctx.particles.spawnText(h.x, h.y - 18, 'HEALING LIGHT!', '#ffe873', 0.75);
      } else {
        const bolts = lv >= 3 ? 3 : 1;
        for (let k = 0; k < bolts; k++) {
          const off = (k - (bolts - 1) / 2) * 0.22;
          fireEnemyBolt(ctx, h.x, h.y, toPlayerAng + off + blindWobble, 134 * bulletScale, '#ffe066', '#ffffff', 4);
        }
        const tank = allies.find((a) => a.heroState?.role === 'frontline');
        if (tank?.heroState) {
          tank.heroState.radiantShieldTimer = 3.5;
          ctx.particles.spawnShockwave(tank.x, tank.y, 20, '#ffe873', 0.2);
        }
        h.attackCooldown = 1.9;
      }
    }
    return;
  }

  // =========================================================================
  // 5. SHADOW ROGUE: Smoke Bomb Vanish Flank + Rapid 3-to-5 Dagger Fans!
  // =========================================================================
  if (h.kind === 'hero_rogue') {
    if (hs.action === 'smoke_vanish') {
      const toFlank = getGroundedChaseAngle(ctx.room, h, hs.targetX, hs.targetY);
      h.vx = Math.cos(toFlank) * 235;
      h.vy = Math.sin(toFlank) * 235;
      hs.actionTimer -= dt;
      if (hs.actionTimer <= 0 || dist(h.x, h.y, hs.targetX, hs.targetY) < 18) {
        hs.action = 'idle';
        hs.vanishTimer = 0;
        h.vx *= 0.25;
        h.vy *= 0.25;
        ctx.particles.spawnBurst(h.x, h.y, 10, '#62dba0', 25, 80, 0.16, 0.34, 2);
        const daggers = lv >= 3 ? 5 : 3;
        const freshAng = angleBetween(h.x, h.y, ctx.player.x, ctx.player.y);
        for (let k = 0; k < daggers; k++) {
          const off = (k - (daggers - 1) / 2) * 0.16;
          fireEnemyBolt(ctx, h.x, h.y, freshAng + off + blindWobble, 178 * bulletScale, '#7dffb3', '#ffffff', 3.5);
        }
        h.attackCooldown = Math.max(1.8, 2.9 - lv * 0.2);
      }
      return;
    }

    let moveAng: number;
    if (dToPlayer > 125) {
      moveAng = getGroundedChaseAngle(ctx.room, h, ctx.player.x, ctx.player.y);
    } else {
      const strafe = toPlayerAng + Math.PI * 0.38 * (hs.subTick % 2 === 0 ? 1 : -1);
      const desired = dToPlayer < 65 ? toPlayerAng + Math.PI : strafe;
      moveAng = steerGroundedLocal(ctx.room, h, desired + blindWobble);
    }
    h.vx += (Math.cos(moveAng) * spd - h.vx) * Math.min(1, dt * 6.5);
    h.vy += (Math.sin(moveAng) * spd - h.vy) * Math.min(1, dt * 6.5);

    if (h.attackCooldown <= 0) {
      hs.subTick++;
      hs.action = 'smoke_vanish';
      hs.actionTimer = 0.56;
      hs.maxActionTimer = 0.56;
      hs.vanishTimer = 0.58;
      const flankAng = toPlayerAng + (hs.subTick % 2 === 0 ? 1.85 : -1.85);
      hs.targetX = clamp(ctx.player.x + Math.cos(flankAng) * 82, ROOM_OFFSET_X + 26, ROOM_OFFSET_X + ROOM_INNER_W - 26);
      hs.targetY = clamp(ctx.player.y + Math.sin(flankAng) * 82, ROOM_OFFSET_Y + 26, ROOM_OFFSET_Y + ROOM_INNER_H - 26);
      ctx.sound.playHeroCue('smoke');
      ctx.particles.spawnBurst(h.x, h.y, 16, '#878f9c', 25, 90, 0.24, 0.52, 3);
      ctx.particles.spawnText(h.x, h.y - 18, 'SMOKE BOMB!', '#a8f0c8', 0.65);
    }
    return;
  }

  // =========================================================================
  // 6. WILDWOOD RANGER: Smooth Kiting + Crisp Sightline-Telegraphed Snipe Arrow!
  // =========================================================================
  if (h.kind === 'hero_ranger') {
    if (hs.action === 'snipe_aim') {
      h.vx *= 0.8;
      h.vy *= 0.8;
      if (hs.actionTimer > hs.maxActionTimer * 0.4) {
        hs.aimAngle = toPlayerAng + blindWobble;
      }
      hs.actionTimer -= dt;
      if (hs.actionTimer <= 0) {
        const snipeSpd = (265 + lv * 18) * bulletScale;
        ctx.sound.playHeroCue('snipe');
        fireEnemyBolt(ctx, h.x, h.y, hs.aimAngle, snipeSpd, '#b8ff57', '#ffffff', 4);
        if (lv >= 3) {
          fireEnemyBolt(ctx, h.x, h.y, hs.aimAngle - 0.08, snipeSpd * 0.96, '#ffe873', '#ffffff', 3.5);
          fireEnemyBolt(ctx, h.x, h.y, hs.aimAngle + 0.08, snipeSpd * 0.96, '#ffe873', '#ffffff', 3.5);
        }
        // Rank 3+ (Tier V–VIII): Wildwood Ranger scatters steel Caltrop Snare Traps onto the floor!
        if (rank >= 3) {
          const existingCaltrops = ctx.pools.filter((pl) => pl.kind === 'caltrop').length;
          if (existingCaltrops < 3) {
            const tx = clamp(h.x + Math.cos(hs.aimAngle) * 44, ROOM_OFFSET_X + 26, ROOM_OFFSET_X + ROOM_INNER_W - 26);
            const ty = clamp(h.y + Math.sin(hs.aimAngle) * 44, ROOM_OFFSET_Y + 26, ROOM_OFFSET_Y + ROOM_INNER_H - 26);
            ctx.pools.push({
              x: tx,
              y: ty,
              radius: 20,
              kind: 'caltrop',
              life: 7.5,
              maxLife: 7.5,
              damagePerSec: 1,
              fromPlayer: false,
              tickTimer: 0.25,
            });
            ctx.particles.spawnBurst(tx, ty, 7, '#cfd8e6', 20, 65, 0.14, 0.3, 2);
            ctx.particles.spawnText(tx, ty - 14, 'CALTROPS!', '#d8e3f0', 0.7);
          }
        }
        ctx.particles.spawnBurst(h.x, h.y, 6, '#c7ff73', 20, 70, 0.12, 0.25, 2);
        hs.action = 'idle';
        h.attackCooldown = Math.max(1.55, 2.35 - lv * 0.16);
      }
      return;
    }

    const hasLos = hasClearProjectileLOS(ctx.room, h.x, h.y, ctx.player.x, ctx.player.y);
    let moveAng: number;
    if (dToPlayer > 205 || !hasLos) {
      moveAng = getGroundedChaseAngle(ctx.room, h, ctx.player.x, ctx.player.y);
    } else {
      const kiteAng = dToPlayer < 130 ? toPlayerAng + Math.PI : toPlayerAng + Math.PI * 0.52;
      moveAng = steerGroundedLocal(ctx.room, h, kiteAng + blindWobble);
    }
    h.vx += (Math.cos(moveAng) * spd - h.vx) * Math.min(1, dt * 5);
    h.vy += (Math.sin(moveAng) * spd - h.vy) * Math.min(1, dt * 5);

    if (h.attackCooldown <= 0 && hasLos) {
      hs.action = 'snipe_aim';
      hs.actionTimer = 0.62;
      hs.maxActionTimer = 0.62;
      hs.aimAngle = toPlayerAng + blindWobble;
      ctx.particles.spawnText(h.x, h.y - 18, 'SNIPE!', '#c7ff73', 0.55);
    }
  }
}
