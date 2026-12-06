import { angleBetween, clamp, dist, resolveCircleRect } from '../../engine/math';
import { getEffectiveDamageMult } from '../beholder';
import { progression } from '../progression';
import {
  Enemy,
  FriendlyMinion,
  FriendlyMinionKind,
  ROOM_COLS,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  ROOM_ROWS,
  TILE_SIZE,
} from '../types';
import { damageEnemy } from './damage';
import { isNonBlockingFloorTile } from './pathfinding';
import { spawnPlayerProjectile } from './projectiles';
import { CombatContext } from './types';

let nextMinionId = 1;
const MAX_ACTIVE_MINIONS = 10;

function resolveMinionSpawnSpot(ctx: CombatContext, rawX: number, rawY: number): { x: number; y: number } {
  const minX = ROOM_OFFSET_X + 18;
  const maxX = ROOM_OFFSET_X + ROOM_INNER_W - 18;
  const minY = ROOM_OFFSET_Y + 18;
  const maxY = ROOM_OFFSET_Y + ROOM_INNER_H - 18;
  const cx = clamp(rawX, minX, maxX);
  const cy = clamp(rawY, minY, maxY);

  const checkWalkable = (wx: number, wy: number): boolean => {
    const col = Math.floor((wx - ROOM_OFFSET_X) / TILE_SIZE);
    const row = Math.floor((wy - ROOM_OFFSET_Y) / TILE_SIZE);
    if (col < 0 || col >= ROOM_COLS || row < 0 || row >= ROOM_ROWS) return false;
    return isNonBlockingFloorTile(ctx.room.tiles[row][col]);
  };

  if (checkWalkable(cx, cy)) return { x: cx, y: cy };

  for (let step = 12; step <= 48; step += 12) {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const nx = clamp(cx + Math.cos(a) * step, minX, maxX);
      const ny = clamp(cy + Math.sin(a) * step, minY, maxY);
      if (checkWalkable(nx, ny)) return { x: nx, y: ny };
    }
  }
  return { x: clamp(ctx.player.x, minX, maxX), y: clamp(ctx.player.y, minY, maxY) };
}

export function spawnFriendlyMinion(
  ctx: CombatContext,
  kind: FriendlyMinionKind,
  rawX: number,
  rawY: number,
  duration = 11.5,
): FriendlyMinion {
  const isDecoy = kind === 'mirage_decoy';
  if (isDecoy) {
    // Keep at most 1 Mirage Decoy active at a time so multi-dashing refreshes cleanly
    for (let i = ctx.minions.length - 1; i >= 0; i--) {
      if (ctx.minions[i].kind === 'mirage_decoy') {
        ctx.minions.splice(i, 1);
      }
    }
  } else if (ctx.minions.length >= MAX_ACTIVE_MINIONS) {
    ctx.minions.shift();
  }
  const pos = resolveMinionSpawnSpot(ctx, rawX, rawY);
  const fl = ctx.floor.level;
  const isRevenant = kind === 'revenant_knight';
  const isArcher = kind === 'bone_archer';

  const maxHp = isDecoy ? 24 : isRevenant ? 88 + fl * 18 : isArcher ? 32 + fl * 7 : 44 + fl * 10;
  const m: FriendlyMinion = {
    id: nextMinionId++,
    kind,
    x: pos.x,
    y: pos.y,
    vx: 0,
    vy: 0,
    radius: isRevenant ? 9.5 : isDecoy ? 8.5 : isArcher ? 7 : 7.5,
    hp: maxHp,
    maxHp,
    speed: isDecoy ? 0 : isRevenant ? 98 : isArcher ? 94 : 122,
    damage: isDecoy ? 10 : isRevenant ? 22 : isArcher ? 16 : 14,
    life: duration,
    maxLife: duration,
    attackCooldown: isArcher ? 0.35 : 0.25,
    contactCooldown: 0.15,
    hitFlash: 0,
    animTimer: ctx.rng.range(0, 2),
    facing: 1,
    swingTimer: 0,
    swingAngle: 0,
  };
  ctx.minions.push(m);

  if (!isDecoy) {
    progression.recordEvent({ type: 'minion_summoned' });
  }

  ctx.particles.spawnShockwave(
    pos.x,
    pos.y,
    isRevenant ? 28 : isDecoy ? 22 : 20,
    isRevenant ? '#78f5d6' : isDecoy ? '#c799ff' : '#c77dff',
    0.24,
  );
  ctx.particles.spawnBurst(pos.x, pos.y - 4, isRevenant ? 14 : 9, isDecoy ? '#78f5ff' : '#e8dec8', 18, 72, 0.14, 0.34, 2);
  ctx.particles.spawnBurst(pos.x, pos.y - 4, 6, '#d28aff', 14, 58, 0.12, 0.3, 2);
  return m;
}

export function damageFriendlyMinion(
  ctx: CombatContext,
  m: FriendlyMinion,
  amount: number,
  hitColor = '#e8dec8',
): void {
  if (m.hp <= 0) return;

  // Mirage Decoy (afterimage_lens): shatters when struck into a 6-bolt radial prism volley!
  if (m.kind === 'mirage_decoy') {
    m.hp = 0;
    const dmgMult = getEffectiveDamageMult(ctx.player);
    ctx.particles.spawnShockwave(m.x, m.y - 4, 34, '#c799ff', 0.24);
    ctx.particles.spawnBurst(m.x, m.y - 4, 14, '#78f5ff', 28, 95, 0.14, 0.34, 2);
    ctx.particles.spawnText(m.x, m.y - 16, 'MIRAGE BURST!', '#e0b8ff', 0.72);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.25;
      const bolt = spawnPlayerProjectile(
        ctx,
        m.x,
        m.y - 4,
        a,
        245,
        10 * dmgMult,
        '#d28aff',
        '#ffffff',
        0.78,
        'mirror',
        1,
        1,
        false,
        30,
      );
      bolt.radius = 3.4;
    }
    return;
  }

  m.hp -= amount;
  m.hitFlash = 0.16;
  ctx.particles.spawnBurst(m.x, m.y - 4, 5, hitColor, 18, 65, 0.12, 0.26, 2);
  if (m.hp <= 0) {
    ctx.particles.spawnBurst(m.x, m.y - 4, 12, '#e8dec8', 25, 90, 0.16, 0.4, 2, 120);
    ctx.particles.spawnBurst(m.x, m.y - 4, 7, '#c77dff', 18, 65, 0.14, 0.34, 2);
    ctx.particles.addDecal(ctx.room.decals, m.x, m.y, 'bone', '#7a7066', 6);
  }
}

/**
 * Selects whether a non-boss regular enemy should aggro onto a nearby frontline Friendly Undead Minion
 * (Skeleton Warrior / Revenant Knight) instead of the Beholder.
 */
export function findAggroTargetForEnemy(
  ctx: CombatContext,
  e: Enemy,
): { x: number; y: number; minion: FriendlyMinion | null } {
  const p = ctx.player;
  if (e.isBoss || e.isHero || ctx.minions.length === 0) {
    return { x: p.x, y: p.y, minion: null };
  }

  const dPlayer = dist(e.x, e.y, p.x, p.y);
  let best: FriendlyMinion | null = null;
  let bestScore = Infinity;

  for (const m of ctx.minions) {
    if (m.hp <= 0) continue;
    const dM = dist(e.x, e.y, m.x, m.y);
    // Frontline Warriors, Revenants & Mirage Decoys have high taunt weight; Archers still draw aggro if point-blank!
    const maxPull =
      m.kind === 'mirage_decoy' ? 150 : m.kind === 'revenant_knight' ? 135 : m.kind === 'skeleton_warrior' ? 115 : 54;
    const bias =
      m.kind === 'mirage_decoy' ? 0.55 : m.kind === 'revenant_knight' ? 0.65 : m.kind === 'skeleton_warrior' ? 0.8 : 1.05;
    if (dM <= maxPull && (dM * bias < dPlayer || dM <= 58)) {
      const score = dM * bias;
      if (score < bestScore) {
        bestScore = score;
        best = m;
      }
    }
  }

  return best ? { x: best.x, y: best.y, minion: best } : { x: p.x, y: p.y, minion: null };
}

function moveMinionWithCollision(ctx: CombatContext, m: FriendlyMinion, dt: number): void {
  m.x += m.vx * dt;
  m.y += m.vy * dt;

  const minX = ROOM_OFFSET_X + m.radius + 2;
  const maxX = ROOM_OFFSET_X + ROOM_INNER_W - m.radius - 2;
  const minY = ROOM_OFFSET_Y + m.radius + 2;
  const maxY = ROOM_OFFSET_Y + ROOM_INNER_H - m.radius - 2;
  m.x = clamp(m.x, minX, maxX);
  m.y = clamp(m.y, minY, maxY);

  for (let r = 0; r < ROOM_ROWS; r++) {
    for (let c = 0; c < ROOM_COLS; c++) {
      const tile = ctx.room.tiles[r][c];
      if (isNonBlockingFloorTile(tile)) continue;
      const rx = ROOM_OFFSET_X + c * TILE_SIZE;
      const ry = ROOM_OFFSET_Y + r * TILE_SIZE;
      const res = resolveCircleRect(m.x, m.y, m.radius, rx + 2, ry + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      if (res.collided) {
        m.x = res.x;
        m.y = res.y;
        if (res.nx !== 0) m.vx *= 0.25;
        if (res.ny !== 0) m.vy *= 0.25;
      }
    }
  }
}

export function updateFriendlyMinions(ctx: CombatContext, dt: number): void {
  if (ctx.minions.length === 0) return;

  const p = ctx.player;
  const dmgMult = getEffectiveDamageMult(p);

  for (let i = ctx.minions.length - 1; i >= 0; i--) {
    const m = ctx.minions[i];
    m.life -= dt;
    m.animTimer += dt;
    m.hitFlash = Math.max(0, m.hitFlash - dt);
    m.swingTimer = Math.max(0, m.swingTimer - dt);
    m.attackCooldown = Math.max(0, m.attackCooldown - dt);
    m.contactCooldown = Math.max(0, m.contactCooldown - dt);

    if (m.hp <= 0 || m.life <= 0) {
      if (m.hp > 0) {
        // Gentle soul fade on natural duration expiry
        ctx.particles.spawnBurst(m.x, m.y - 4, 8, '#c77dff', 14, 52, 0.14, 0.34, 2);
      }
      ctx.minions.splice(i, 1);
      continue;
    }

    // Find nearest valid live enemy
    let target: Enemy | null = null;
    let bestD = Infinity;
    for (const e of ctx.room.enemies) {
      if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
      const d = dist(m.x, m.y, e.x, e.y);
      if (d < bestD) {
        bestD = d;
        target = e;
      }
    }

    // Gentle separation between sibling minions so undead fan out cleanly
    let sepX = 0;
    let sepY = 0;
    for (const other of ctx.minions) {
      if (other.id === m.id || other.hp <= 0) continue;
      const dx = m.x - other.x;
      const dy = m.y - other.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.1 && d < m.radius + other.radius + 5) {
        const push = (m.radius + other.radius + 5 - d) * 6;
        sepX += (dx / d) * push;
        sepY += (dy / d) * push;
      }
    }

    if (m.kind === 'mirage_decoy') {
      // Stationary shimmering holographic decoy: gently draws enemy fire & explodes on contact/bullet impact!
      m.vx = 0;
      m.vy = 0;
    } else if (m.kind === 'bone_archer') {
      // Spectral Bone Archer: shadows Beholder at safe midrange & fires bone-violet arrows!
      const dPlayer = dist(m.x, m.y, p.x, p.y);
      let desiredVx = sepX;
      let desiredVy = sepY;
      if (target && bestD < 62) {
        // Kite away from rushing enemies
        const away = angleBetween(target.x, target.y, m.x, m.y);
        desiredVx += Math.cos(away) * m.speed;
        desiredVy += Math.sin(away) * m.speed;
      } else if (dPlayer > 68) {
        const toP = angleBetween(m.x, m.y, p.x, p.y);
        desiredVx += Math.cos(toP) * m.speed;
        desiredVy += Math.sin(toP) * m.speed;
      } else if (dPlayer < 32) {
        const awayP = angleBetween(p.x, p.y, m.x, m.y);
        desiredVx += Math.cos(awayP) * m.speed * 0.65;
        desiredVy += Math.sin(awayP) * m.speed * 0.65;
      }
      m.vx += (desiredVx - m.vx) * Math.min(1, dt * 8);
      m.vy += (desiredVy - m.vy) * Math.min(1, dt * 8);

      if (target) {
        m.facing = target.x >= m.x ? 1 : -1;
        if (m.attackCooldown <= 0 && bestD <= 265) {
          m.attackCooldown = 0.85;
          const aimA = angleBetween(m.x, m.y, target.x, target.y);
          m.swingAngle = aimA;
          m.swingTimer = 0.18;
          const arrow = spawnPlayerProjectile(
            ctx,
            m.x + Math.cos(aimA) * 6,
            m.y - 4 + Math.sin(aimA) * 6,
            aimA,
            255,
            m.damage * dmgMult,
            '#e8dec8',
            '#d28aff',
            1.25,
            'ossuary',
            1,
            0,
            false,
            35,
          );
          arrow.radius = 3.5;
          ctx.particles.spawnDirected(m.x, m.y - 4, aimA, 0.35, 4, '#d28aff', 18, 55, 0.1, 0.22, 1.5);
        }
      } else if (Math.abs(m.vx) > 8) {
        m.facing = m.vx >= 0 ? 1 : -1;
      }
    } else {
      // Melee Vanguard: Risen Skeleton Warrior & Armored Revenant Knight
      if (target) {
        const toT = angleBetween(m.x, m.y, target.x, target.y);
        m.facing = target.x >= m.x ? 1 : -1;
        const reach = m.radius + target.radius + (m.kind === 'revenant_knight' ? 12 : 7);
        if (bestD > reach - 3) {
          m.vx += (Math.cos(toT) * m.speed + sepX - m.vx) * Math.min(1, dt * 9);
          m.vy += (Math.sin(toT) * m.speed + sepY - m.vy) * Math.min(1, dt * 9);
        } else {
          m.vx *= 0.82;
          m.vy *= 0.82;
        }

        if (m.attackCooldown <= 0 && bestD <= reach + 4) {
          m.swingAngle = toT;
          m.swingTimer = 0.22;
          if (m.kind === 'revenant_knight') {
            // Heavy Cleaving Violet-Bone Greatsword Arc + Hex!
            m.attackCooldown = 0.78;
            ctx.particles.spawnShockwave(
              m.x + Math.cos(toT) * 10,
              m.y - 4 + Math.sin(toT) * 10,
              26,
              '#78f5d6',
              0.2,
            );
            for (const foe of ctx.room.enemies) {
              if (foe.hp <= 0 || foe.spawnTimer > 0 || foe.submergeTimer > 0) continue;
              if (dist(m.x + Math.cos(toT) * 10, m.y + Math.sin(toT) * 10, foe.x, foe.y) <= 26 + foe.radius) {
                foe.hexTimer = Math.max(foe.hexTimer, 3.0);
                damageEnemy(ctx, foe, m.damage * dmgMult, '#78f5d6', toT, 95, 'ossuary');
              }
            }
          } else {
            // Fast Risen Skeleton Warrior sword slash + Lacerate Bleed!
            m.attackCooldown = 0.58;
            target.bleedTimer = Math.max(target.bleedTimer, 2.5);
            target.bleedDps = Math.max(target.bleedDps, 4 * dmgMult);
            damageEnemy(ctx, target, m.damage * dmgMult, '#e8dec8', toT, 65, 'ossuary');
            ctx.particles.spawnDirected(m.x, m.y - 4, toT, 0.7, 5, '#fff4d6', 24, 72, 0.1, 0.22, 1.5);
          }
        }
      } else {
        // Escort Beholder formation when room is calm
        const orbitA = p.bobPhase * 0.5 + m.id * 2.1;
        const formX = p.x + Math.cos(orbitA) * 34;
        const formY = p.y + Math.sin(orbitA) * 26;
        const dForm = dist(m.x, m.y, formX, formY);
        if (dForm > 8) {
          const toF = angleBetween(m.x, m.y, formX, formY);
          m.vx += (Math.cos(toF) * m.speed * 0.85 + sepX - m.vx) * Math.min(1, dt * 7);
          m.vy += (Math.sin(toF) * m.speed * 0.85 + sepY - m.vy) * Math.min(1, dt * 7);
          m.facing = Math.cos(toF) >= 0 ? 1 : -1;
        } else {
          m.vx *= 0.82;
          m.vy *= 0.82;
        }
      }
    }

    moveMinionWithCollision(ctx, m, dt);

    // Enemy melee contact clash against frontline minions (rate-limited per minion so tanks endure!)
    if (m.contactCooldown <= 0 && m.hp > 0) {
      for (const e of ctx.room.enemies) {
        if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0 || e.charmedTimer > 0) continue;
        if (dist(m.x, m.y, e.x, e.y) <= m.radius + e.radius + 1) {
          m.contactCooldown = 0.52;
          const contactDmg = e.isBoss ? 18 : 10 + ctx.floor.level * 2;
          damageFriendlyMinion(ctx, m, contactDmg, '#e8dec8');
          break;
        }
      }
    }
  }
}
