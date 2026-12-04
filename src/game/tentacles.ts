import { BeholderArtBank, VARIANT_VISUALS } from '../art/beholderArt';
import { EYE_DEFINITIONS } from '../content/eyes';
import { angleBetween, clamp, dist, lerp, lerpAngle, wrapAngle } from '../engine/math';
import { Enemy, EquippedEye, PlayerState, ROOM_INNER_H, ROOM_INNER_W, ROOM_OFFSET_X, ROOM_OFFSET_Y, TentacleRig } from './types';

const NODES_PER_TENTACLE = 6;
const INK = '#0b0812';

// 8 socket angles around the Beholder's circular crown (0 = Top, clockwise)
export const SLOT_ANGLES = [
  -Math.PI / 2,        // 0: Top
  -Math.PI / 4,        // 1: Top-Right
  0,                   // 2: Right
  Math.PI / 4,         // 3: Bottom-Right
  Math.PI / 2,         // 4: Bottom
  (3 * Math.PI) / 4,   // 5: Bottom-Left
  Math.PI,             // 6: Left
  (-3 * Math.PI) / 4,  // 7: Top-Left
];

export const SLOT_NAMES = [
  'TOP CROWN',
  'UPPER RIGHT',
  'RIGHT FLANK',
  'LOWER RIGHT',
  'BOTTOM GUARD',
  'LOWER LEFT',
  'LEFT FLANK',
  'UPPER LEFT',
];

// Per-slot organic rim attachment offsets around the Beholder's sculpted body center (px, py - 7.5).
// Roots tuck 1.5–2px behind the silhouette so every lineage (including narrow Prism-Weaver & Specter)
// attaches seamlessly while keeping the Central Eye and gaping mouth 100% unobstructed!
const SLOT_ANCHOR_OFFSETS: readonly [number, number][] = [
  [0, -11.5],     // 0: Top Crown
  [8.8, -8.8],    // 1: Upper Right
  [11.8, -1.2],   // 2: Right Flank
  [10.0, 5.8],    // 3: Lower Right (clear of jaw corner)
  [0, 10.6],      // 4: Bottom Guard (tucked behind chin, zero gap & zero mouth overlap)
  [-10.0, 5.8],   // 5: Lower Left (clear of jaw corner)
  [-11.8, -1.2],  // 6: Left Flank
  [-8.8, -8.8],   // 7: Upper Left
];

export function createTentacleRigs(startX: number, startY: number): TentacleRig[] {
  const rigs: TentacleRig[] = [];
  const cy = startY - 7.5;
  for (let i = 0; i < 8; i++) {
    const baseAngle = SLOT_ANGLES[i];
    const [offX, offY] = SLOT_ANCHOR_OFFSETS[i];
    const ax = startX + offX;
    const ay = cy + offY;
    const nodes = [];
    for (let n = 0; n < NODES_PER_TENTACLE; n++) {
      const r = n * 2.4;
      const nx = ax + Math.cos(baseAngle) * r;
      const ny = ay + Math.sin(baseAngle) * r;
      nodes.push({ x: nx, y: ny, px: nx, py: ny });
    }
    rigs.push({
      slotIndex: i,
      nodes,
      baseAngle,
      aimAngle: baseAngle,
      phase: i * 1.17 + 0.3,
      recoilOffset: 0,
      unfurlProgress: i === 0 ? 1 : 0,
    });
  }
  return rigs;
}

export function snapTentaclesToPlayer(rigs: TentacleRig[], x: number, y: number): void {
  const cy = y - 7.5;
  for (let i = 0; i < rigs.length; i++) {
    const rig = rigs[i];
    const [offX, offY] = SLOT_ANCHOR_OFFSETS[i];
    const ax = x + offX;
    const ay = cy + offY;
    for (let n = 0; n < rig.nodes.length; n++) {
      const r = n * 2.2;
      const nx = ax + Math.cos(rig.baseAngle) * r;
      const ny = ay + Math.sin(rig.baseAngle) * r;
      rig.nodes[n].x = nx;
      rig.nodes[n].y = ny;
      rig.nodes[n].px = nx;
      rig.nodes[n].py = ny;
    }
  }
}

export function updateTentacles(
  rigs: TentacleRig[],
  player: PlayerState,
  enemies: Enemy[],
  time: number,
  dt: number,
  isFiring: boolean,
): void {
  const hoverY = Math.sin(player.bobPhase) * 2.0;
  const centerX = player.x;
  const centerY = player.y - 7.5 + hoverY;
  const prismOverdrive = player.centralActiveTimer > 0 && player.centralLens === 'prism';
  const antimagicOpen = player.centralActiveTimer > 0 && player.centralLens === 'antimagic';
  const spinAngle = player.revolvingAperture ? (player.ophanimSpinAngle ?? 0) : 0;

  // For The Unblinking, track which equipped stalk is currently aligned inside the Golden Aperture!
  let focusedSlot: number | null = null;
  if (player.revolvingAperture) {
    let bestDelta = 0.62;
    for (let s = 0; s < 8; s++) {
      if (!player.slots[s]) continue;
      const d = Math.abs(wrapAngle(SLOT_ANGLES[s] + spinAngle - player.aimAngle));
      if (d <= bestDelta) {
        bestDelta = d;
        focusedSlot = s;
      }
    }
    player.apertureFocusedSlot = focusedSlot;
  }

  for (let i = 0; i < rigs.length; i++) {
    const rig = rigs[i];
    const eq: EquippedEye | null = player.slots[i];
    const effBaseAngle = player.revolvingAperture ? wrapAngle(SLOT_ANGLES[i] + spinAngle) : rig.baseAngle;

    const targetUnfurl = eq ? 1 : 0;
    rig.unfurlProgress = lerp(rig.unfurlProgress, targetUnfurl, Math.min(1, dt * 8.5));

    if (eq) {
      eq.recoil = Math.max(0, eq.recoil - dt * 6.0);
      eq.graftFlash = Math.max(0, eq.graftFlash - dt * 2.5);
      rig.recoilOffset = eq.recoil * 4.5;
    } else {
      rig.recoilOffset = 0;
    }

    let desiredAim = player.aimAngle;
    if (eq) {
      const def = EYE_DEFINITIONS[eq.id];
      const isRearSlot = i === 3 || i === 4 || i === 5;
      // Mycelia Symbiotic Overgrowth: ALL 8 stalks gain 360° autonomous auto-targeting across the chamber!
      const autoTrack360 = player.fungalColony;
      if (!prismOverdrive && (autoTrack360 || def.autoTrackRear || isRearSlot) && enemies.length > 0) {
        let bestEnemy: Enemy | null = null;
        let bestDist = autoTrack360 ? 280 : 175;
        for (const e of enemies) {
          if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
          const d = dist(centerX, centerY, e.x, e.y);
          if (d < bestDist) {
            if (
              autoTrack360 ||
              def.autoTrackRear ||
              Math.abs(wrapAngle(angleBetween(centerX, centerY, e.x, e.y) - effBaseAngle)) < 1.35
            ) {
              bestDist = d;
              bestEnemy = e;
            }
          }
        }
        if (bestEnemy) {
          desiredAim = angleBetween(centerX, centerY, bestEnemy.x, bestEnemy.y);
          eq.autoTargetId = bestEnemy.id;
        } else {
          eq.autoTargetId = null;
        }
      } else {
        eq.autoTargetId = null;
      }

      if (antimagicOpen) {
        const diff = wrapAngle(effBaseAngle - player.centralAimAngle);
        if (Math.abs(diff) < 0.7) {
          desiredAim = player.centralAimAngle + (diff >= 0 ? 0.44 : -0.44);
        }
      } else if (prismOverdrive) {
        desiredAim = player.centralAimAngle;
      }

      const turnRate = autoTrack360 ? 18 : isFiring ? 13 : 8;
      rig.aimAngle = lerpAngle(rig.aimAngle, desiredAim, Math.min(1, dt * turnRate));
    } else {
      rig.aimAngle = effBaseAngle;
    }

    // Socket anchors sit organically around the outer rim of the 34x34 Beholder body!
    const [offX, offY] = SLOT_ANCHOR_OFFSETS[i];
    const anchorX = player.revolvingAperture ? centerX + Math.cos(effBaseAngle) * 12.2 : centerX + offX;
    const anchorY = player.revolvingAperture ? centerY + Math.sin(effBaseAngle) * 11.4 : centerY + offY;

    // Refined authentic Beholder proportions (~16-18px sleek stalks vs ~30px body diameter!)
    const totalLength = eq ? 6.5 + (isFiring ? 12.2 : 10.8) * rig.unfurlProgress : 4.8;
    const segLen = totalLength / (NODES_PER_TENTACLE - 1);

    const reachDist = Math.max(4.0, totalLength - rig.recoilOffset);
    const curlWave = Math.sin(time * 3.8 + rig.phase) * (eq ? 2.4 : 0.9);
    const curlWave2 = Math.cos(time * 2.3 + rig.phase * 1.6) * (eq ? 1.4 : 0.5);

    const perpBaseX = -Math.sin(effBaseAngle);
    const perpBaseY = Math.cos(effBaseAngle);

    // Graceful S-curve control point arcing outward from body rim
    const c1x =
      anchorX +
      Math.cos(effBaseAngle) * (totalLength * 0.68) +
      perpBaseX * curlWave -
      player.vx * 0.036;
    const c1y =
      anchorY +
      Math.sin(effBaseAngle) * (totalLength * 0.68) +
      perpBaseY * curlWave -
      player.vy * 0.036;

    let tipTargetX: number;
    let tipTargetY: number;

    if (eq) {
      // Clamp visual stalk bend relative to socket baseAngle so opposite-side stalks curve
      // gracefully around the rim instead of ever folding back across the Beholder's mouth/face!
      const rawDelta = wrapAngle(rig.aimAngle - effBaseAngle);
      const maxBend = prismOverdrive ? 1.25 : isFiring ? 0.98 : 0.72;
      const clampedDelta = clamp(rawDelta, -maxBend, maxBend);
      const visualDir = effBaseAngle + clampedDelta;

      tipTargetX =
        anchorX +
        Math.cos(visualDir) * reachDist +
        perpBaseX * (curlWave2 * 0.5) -
        player.vx * 0.045;
      tipTargetY =
        anchorY +
        Math.sin(visualDir) * reachDist +
        perpBaseY * (curlWave2 * 0.5) -
        player.vy * 0.045;
    } else {
      tipTargetX =
        anchorX +
        Math.cos(effBaseAngle) * totalLength +
        perpBaseX * curlWave -
        player.vx * 0.03;
      tipTargetY =
        anchorY +
        Math.sin(effBaseAngle) * totalLength +
        perpBaseY * curlWave -
        player.vy * 0.03;
    }

    rig.nodes[0].x = anchorX;
    rig.nodes[0].y = anchorY;

    const stiffness = Math.min(1, dt * 21);
    for (let n = 1; n < NODES_PER_TENTACLE; n++) {
      const t = n / (NODES_PER_TENTACLE - 1);
      const inv = 1 - t;
      const idealX = inv * inv * anchorX + 2 * inv * t * c1x + t * t * tipTargetX;
      const idealY = inv * inv * anchorY + 2 * inv * t * c1y + t * t * tipTargetY;

      const midBelly = Math.sin(t * Math.PI);
      const wiggle = Math.sin(time * 5.0 + rig.phase - t * 3.0) * midBelly * (eq ? 1.4 : 0.5);

      const targetX = idealX + perpBaseX * wiggle;
      const targetY = idealY + perpBaseY * wiggle;

      const node = rig.nodes[n];
      const lag = clamp(stiffness * (1.18 - t * 0.35), 0.14, 0.92);
      node.x = lerp(node.x, targetX, lag);
      node.y = lerp(node.y, targetY, lag);
    }

    // Keep stalk nodes outside the Beholder's spherical silhouette & maintain smooth segment lengths
    const minBodyClearR = 12.2;
    for (let iter = 0; iter < 2; iter++) {
      rig.nodes[0].x = anchorX;
      rig.nodes[0].y = anchorY;
      for (let n = 1; n < NODES_PER_TENTACLE; n++) {
        const prev = rig.nodes[n - 1];
        const curr = rig.nodes[n];

        const bx = curr.x - centerX;
        const by = curr.y - centerY;
        const bd = Math.hypot(bx, by) || 0.001;
        const needR = minBodyClearR + (n === NODES_PER_TENTACLE - 1 ? 1.5 : 0);
        if (bd < needR) {
          curr.x = centerX + (bx / bd) * needR;
          curr.y = centerY + (by / bd) * needR;
        }

        const dx = curr.x - prev.x;
        const dy = curr.y - prev.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const clampedD = clamp(d, segLen * 0.7, segLen * 1.12);
        if (Math.abs(clampedD - d) > 0.01) {
          curr.x = prev.x + (dx / d) * clampedD;
          curr.y = prev.y + (dy / d) * clampedD;
        }
      }
    }

    // Softly constrain outer tentacle nodes inside room walls so stalks curl naturally along stone
    // instead of clipping inside walls when strafing flush along edges!
    const wallMinX = ROOM_OFFSET_X + 4;
    const wallMaxX = ROOM_OFFSET_X + ROOM_INNER_W - 4;
    const wallMinY = ROOM_OFFSET_Y + 4;
    const wallMaxY = ROOM_OFFSET_Y + ROOM_INNER_H - 4;
    for (let n = 1; n < NODES_PER_TENTACLE; n++) {
      rig.nodes[n].x = clamp(rig.nodes[n].x, wallMinX, wallMaxX);
      rig.nodes[n].y = clamp(rig.nodes[n].y, wallMinY, wallMaxY);
    }
  }
}

export function getTentacleTip(rig: TentacleRig): { x: number; y: number } {
  const tip = rig.nodes[rig.nodes.length - 1];
  return { x: tip.x, y: tip.y };
}

function drawPixelDisc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  const ir = Math.round(r);
  ctx.fillStyle = color;
  if (ir <= 0) {
    ctx.fillRect(ix, iy, 1, 1);
    return;
  }
  if (ir === 1) {
    ctx.fillRect(ix - 1, iy, 3, 1);
    ctx.fillRect(ix, iy - 1, 1, 3);
    return;
  }
  for (let dy = -ir; dy <= ir; dy++) {
    const span = Math.floor(Math.sqrt(ir * ir - dy * dy + 0.25));
    ctx.fillRect(ix - span, iy + dy, span * 2 + 1, 1);
  }
}

export function renderTentaclesLayer(
  ctx: CanvasRenderingContext2D,
  rigs: TentacleRig[],
  player: PlayerState,
  beholderArt: BeholderArtBank,
  time: number,
  isFiring: boolean,
  backHalf: boolean,
): void {
  const vVis = VARIANT_VISUALS[player.variantId];
  const closedCup = beholderArt.eyeCupClosedByVariant[player.variantId] ?? beholderArt.eyeCupClosed;

  // Render all 8 stalk roots & limbs behind the sculpted Beholder body so the Central Eye and gaping
  // mouth are NEVER occluded by the lower or side tentacle roots!
  if (!backHalf) return;

  for (let i = 0; i < rigs.length; i++) {
    const rig = rigs[i];
    const eq = player.slots[i];

    // Dense interpolated pixel samples along the sleek tapered stalk
    const samples: { x: number; y: number; r: number }[] = [];
    for (let n = 0; n < rig.nodes.length - 1; n++) {
      const a = rig.nodes[n];
      const b = rig.nodes[n + 1];
      const steps = 3;
      for (let s = 0; s < steps; s++) {
        const f = s / steps;
        const t = (n + f) / (rig.nodes.length - 1);
        // Sleek, proportionate taper: ~2.3px radius at muscular root -> ~1.05px slender neck!
        const radius = eq ? lerp(2.25, 1.05, t) : lerp(1.85, 0.9, t);
        samples.push({
          x: lerp(a.x, b.x, f),
          y: lerp(a.y, b.y, f),
          r: radius,
        });
      }
    }
    const last = rig.nodes[rig.nodes.length - 1];
    samples.push({ x: last.x, y: last.y, r: eq ? 1.1 : 0.9 });

    // Pass 1: Crisp 1px Deep Ink Silhouette
    for (const pt of samples) {
      drawPixelDisc(ctx, pt.x, pt.y, pt.r + 1, INK);
    }

    // Pass 2: Shaded Variant-Specific Stalk with subtle alternating scale-rings!
    for (let s = 0; s < samples.length; s++) {
      const pt = samples[s];
      const isRing = s % 3 === 1;
      const bodyColor =
        eq && eq.graftFlash > 0.2
          ? '#fff3b0'
          : isRing
            ? vVis.stalkDark
            : vVis.stalkMid;
      drawPixelDisc(ctx, pt.x, pt.y, pt.r, bodyColor);
    }

    // Pass 3: Bespoke per-lineage stalk spine highlights (brass clockwork nodes, molten veins, prism glints!)
    if (player.variantId === 'chronarch') {
      for (let s = 2; s < samples.length - 1; s += 3) {
        const pt = samples[s];
        ctx.fillStyle = s % 6 === 2 ? '#ffe382' : '#5ee6d0';
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 1, 1);
      }
    } else {
      ctx.fillStyle = vVis.stalkHighlight;
      for (let s = 1; s < samples.length - 1; s += 2) {
        const pt = samples[s];
        ctx.fillRect(Math.round(pt.x - pt.r * 0.4), Math.round(pt.y - pt.r * 0.45), 1, 1);
      }
    }

    // Pass 4: Compact Jewel-Like 9x9 Recessed Eye Cup (with staggered organic blinking!)
    if (eq) {
      const def = EYE_DEFINITIONS[eq.id];
      const tx = Math.round(last.x);
      const ty = Math.round(last.y);

      // Subtle glowing halo when Tier II/III, freshly grafted, or Unblinking Golden Aperture focused!
      const isApertureFocus = player.revolvingAperture && player.apertureFocusedSlot === i;
      if (eq.tier > 1 || eq.graftFlash > 0.05 || isApertureFocus) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 9 + i);
        ctx.save();
        ctx.globalAlpha = isApertureFocus
          ? 0.58 + pulse * 0.25
          : eq.graftFlash > 0.05
            ? 0.7
            : 0.2 + pulse * 0.16 + (eq.tier - 1) * 0.1;
        drawPixelDisc(ctx, tx, ty, isApertureFocus ? 6.0 : 4.5 + eq.tier * 0.6, isApertureFocus ? '#ffe382' : def.color);
        ctx.restore();
      }

      // Occasional independent idle stalk blink so all 8 eyes feel organically alive (The Unblinking NEVER blinks!)
      const stalkBlinkCycle = (time + i * 1.37) % 5.4;
      const stalkBlinking =
        player.variantId !== 'unblinking' && !isFiring && eq.recoil <= 0.05 && stalkBlinkCycle > 5.26;

      const cupSprite = stalkBlinking ? closedCup : beholderArt.eyeCups[eq.id];
      ctx.drawImage(cupSprite, tx - 4, ty - 4);

      // Directional pixel pupil nudge inside the eye cup!
      if (!stalkBlinking) {
        const lookX = Math.round(Math.cos(rig.aimAngle) * 1.15);
        const lookY = Math.round(Math.sin(rig.aimAngle) * 1.15);
        ctx.fillStyle = def.coreColor;
        ctx.fillRect(tx + lookX, ty + lookY, 1, 1);
      }

      // Subtle golden tier sparkle pixel beside upgraded Tier II/III stalks
      if (eq.tier >= 2) {
        ctx.fillStyle = eq.tier === 3 ? '#fff5a8' : '#e8b948';
        ctx.fillRect(tx - 4, ty - 5, 2, 1);
        if (eq.tier === 3) ctx.fillRect(tx + 3, ty - 5, 2, 1);
      }
    } else {
      // Neat curled vestigial bud matching Beholder lineage palette
      drawPixelDisc(ctx, last.x, last.y, 1.5, INK);
      ctx.fillStyle = vVis.budFill;
      ctx.fillRect(Math.round(last.x) - 1, Math.round(last.y) - 1, 2, 2);
      ctx.fillStyle = vVis.budHighlight;
      ctx.fillRect(Math.round(last.x) - 1, Math.round(last.y) - 1, 1, 1);
    }
  }
}
