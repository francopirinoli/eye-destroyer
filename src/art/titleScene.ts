import { CENTRAL_LENSES, EYE_DEFINITIONS } from '../content/eyes';
import { VARIANT_BY_ID } from '../content/variants';
import { BeholderVariantId, EyeId } from '../game/types';
import { drawVariantCentralEye, getBeholderArt, VARIANT_VISUALS } from './beholderArt';
import { getEnemyAtlas } from './enemiesArt';
import { getBiome } from './palette';
import { bayerThreshold, getBiomeTileset } from './tileset';
import { drawXanathosTentacles } from './vfx';

const INK = '#0b0812';

const VARIANT_CROWN_EYES: Record<BeholderVariantId, EyeId[]> = {
  oculus: ['amber', 'cinder', 'rime', 'tempest', 'void', 'sovereign', 'bile', 'mirror'],
  cindermaw: ['cinder', 'cinder', 'mortar', 'amber', 'cinder', 'nova', 'sovereign', 'cinder'],
  oracle: ['hive', 'enthrall', 'sovereign', 'ossuary', 'hive', 'chronos', 'enthrall', 'bile'],
  prism_weaver: ['mirror', 'rime', 'mirror', 'halo', 'rime', 'mirror', 'amber', 'rime'],
  specter: ['wraith', 'leech', 'void', 'hex', 'ossuary', 'wraith', 'leech', 'gravity'],
  chronarch: ['chronos', 'gravity', 'amber', 'tempest', 'chronos', 'halo', 'gravity', 'sovereign'],
  mimic_maw: ['midas', 'sovereign', 'midas', 'abyss_maw', 'sovereign', 'midas', 'cinder_mine', 'amber'],
  mycelia: ['spore', 'parasite', 'hive', 'bile', 'spore', 'parasite', 'thorn', 'spore'],
  unblinking: ['prism_lance', 'echo_orb', 'seraph', 'quasar', 'echo_orb', 'prism_lance', 'vortex_chain', 'chronos'],
};

function drawDisc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  const rx = Math.round(cx);
  const ry = Math.round(cy);
  const rad = Math.max(1, Math.round(r));
  ctx.fillStyle = color;
  for (let dy = -rad; dy <= rad; dy++) {
    for (let dx = -rad; dx <= rad; dx++) {
      if (dx * dx + dy * dy <= rad * rad + 0.4) {
        ctx.fillRect(rx + dx, ry + dy, 1, 1);
      }
    }
  }
}

/**
 * Full-Bleed 320x180 1:1 Pixel-Art Main Menu Backdrop:
 * Gothic Abyssal Throne Hall with flickering wall sconces, swaying crimson banners,
 * Xanathos's looming shadowy silhouette in the deep distance, drifting dungeon embers,
 * and the selected Beholder floating live on the right with a cursor-tracking Central Eye.
 */
export class FullscreenTitleScene {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private variantId: BeholderVariantId;
  private showHeroBeholder: boolean;
  private startTime = performance.now();
  private lookX = -0.35;
  private lookY = 0;

  private onPointerMove = (e: PointerEvent): void => {
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    const heroScreenX = w * 0.72;
    const heroScreenY = h * 0.54;
    const dx = e.clientX - heroScreenX;
    const dy = e.clientY - heroScreenY;
    const d = Math.hypot(dx, dy) || 1;
    const mag = Math.min(1, d / 260);
    this.lookX = (dx / d) * mag;
    this.lookY = (dy / d) * mag;
  };

  constructor(canvas: HTMLCanvasElement, variantId: BeholderVariantId, showHeroBeholder = true) {
    this.canvas = canvas;
    this.canvas.width = 320;
    this.canvas.height = 180;
    this.ctx = canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
    this.variantId = variantId;
    this.showHeroBeholder = showHeroBeholder;

    window.addEventListener('pointermove', this.onPointerMove);
    this.start();
  }

  setVariant(variantId: BeholderVariantId): void {
    this.variantId = variantId;
  }

  setShowHeroBeholder(show: boolean): void {
    this.showHeroBeholder = show;
  }

  private start(): void {
    const tick = (now: number) => {
      const t = Math.max(0, (now - this.startTime) / 1000);
      this.draw(t);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('pointermove', this.onPointerMove);
  }

  private draw(t: number): void {
    const ctx = this.ctx;
    const W = 320;
    const H = 180;
    const biome8 = getBiome(8, this.variantId);
    const tileset8 = getBiomeTileset(8, this.variantId);
    const enemyArt = getEnemyAtlas();
    const clothDark = biome8.clothDark ?? '#6e1624';
    const clothMid = biome8.clothMid ?? '#a82334';

    // 1. Deep dark-fantasy abyssal chamber gradient + subtle brick texture (themed per Beholder!)
    ctx.fillStyle = biome8.ink;
    ctx.fillRect(0, 0, W, H);

    // Dithered upper dome glow behind the distant throne
    for (let y = 0; y < 132; y += 2) {
      for (let x = 0; x < W; x += 2) {
        const d = Math.hypot((x - 224) / 155, (y - 66) / 96);
        if (d < 1) {
          const v = 1 - d;
          if (bayerThreshold(x >> 1, y >> 1) < v * 0.56) {
            ctx.fillStyle = v > 0.55 ? biome8.wallDark : biome8.shadow;
            ctx.fillRect(x, y, 2, 2);
          }
        }
      }
    }

    // Backstone ashlar masonry blocks
    ctx.fillStyle = biome8.shadow;
    for (let by = 8; by < 132; by += 12) {
      ctx.fillRect(0, by, W, 1);
      const stagger = ((by / 12) % 2) * 12;
      for (let bx = stagger; bx < W; bx += 24) {
        ctx.fillRect(bx, by, 1, 12);
      }
    }

    // Distant gothic lancet arches across the upper back wall
    const archXs = [24, 92, 160, 228, 296];
    for (const ax of archXs) {
      ctx.fillStyle = biome8.ink;
      ctx.fillRect(ax - 14, 18, 28, 96);
      ctx.fillRect(ax - 11, 12, 22, 8);
      ctx.fillRect(ax - 6, 8, 12, 6);
      // Faint stained-glass shimmer inside arches matching the Beholder's Throne color scheme
      ctx.fillStyle = biome8.floorDark;
      ctx.fillRect(ax - 10, 22, 20, 86);
      ctx.fillStyle = biome8.wallDark;
      ctx.fillRect(ax - 1, 14, 2, 92);
      ctx.fillRect(ax - 10, 48, 20, 2);
      ctx.fillRect(ax - 10, 78, 20, 2);
    }

    // 2. Distant Raised Throne Dais & Xanathos's Shadowed Usurper Silhouette (with writhing tentacles!)
    const throneX = 228;
    const throneY = 122;
    // Stepped throne stairs
    ctx.fillStyle = biome8.ink;
    ctx.fillRect(throneX - 46, throneY - 12, 92, 14);
    ctx.fillStyle = biome8.wallDark;
    ctx.fillRect(throneX - 44, throneY - 12, 88, 2);
    ctx.fillStyle = biome8.shadow;
    ctx.fillRect(throneX - 36, throneY - 22, 72, 10);
    ctx.fillStyle = biome8.wallMid;
    ctx.fillRect(throneX - 34, throneY - 22, 68, 2);
    // Tall jagged obsidian throne backrest behind Xanathos
    ctx.fillStyle = biome8.ink;
    ctx.fillRect(throneX - 24, throneY - 82, 48, 60);
    ctx.fillRect(throneX - 18, throneY - 92, 10, 12);
    ctx.fillRect(throneX - 4, throneY - 98, 8, 18);
    ctx.fillRect(throneX + 8, throneY - 92, 10, 12);
    ctx.fillStyle = biome8.wallLight;
    ctx.fillRect(throneX - 22, throneY - 80, 2, 56);
    ctx.fillRect(throneX + 20, throneY - 80, 2, 56);
    ctx.fillStyle = biome8.accentMid;
    ctx.fillRect(throneX - 2, throneY - 94, 4, 10);

    // Looming Xanathos background silhouette with full writhing tentacles!
    const xanFrames = enemyArt.bosses.boss_xanathos_flesh;
    const xanSpr = xanFrames[Math.floor(Math.max(0, t) * 2.4) % xanFrames.length];
    const xanHover = Math.round(Math.sin(t * 1.9) * 2);
    const xanX = throneX - Math.floor(xanSpr.width / 2);
    const xanY = throneY - 76 + xanHover;
    const xanCenterY = xanY + Math.floor(xanSpr.height / 2) - 2;
    ctx.save();
    ctx.globalAlpha = this.showHeroBeholder ? 0.34 : 0.56;
    drawXanathosTentacles(ctx, throneX, xanCenterY, t, 1, 'back', 0.84, 0);
    ctx.drawImage(xanSpr, xanX, xanY);
    drawXanathosTentacles(ctx, throneX, xanCenterY, t, 1, 'front', 0.84, 0);
    ctx.restore();
    // Piercing crimson-gold usurper eye glint cutting through the shadow!
    const glare = Math.sin(t * 3.5) > -0.2;
    ctx.fillStyle = glare ? '#ff3849' : '#a81e2c';
    ctx.fillRect(throneX - 5, xanY + 25, 10, 3);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(throneX - 2, xanY + 26, 4, 2);
    ctx.fillStyle = '#09050f';
    ctx.fillRect(throneX, xanY + 26, 1, 2);

    // 3. Perspective Stone Flagstone Floor & Royal Variant-Themed Carpet Runner (y = 124..180)
    ctx.fillStyle = biome8.floorDark;
    ctx.fillRect(0, 124, W, H - 124);
    ctx.fillStyle = biome8.wallDark;
    ctx.fillRect(0, 124, W, 2);
    // Horizontal receding stone mortar lines
    const floorRows = [131, 140, 151, 164];
    ctx.fillStyle = biome8.ink;
    for (const fy of floorRows) {
      ctx.fillRect(0, fy, W, 1);
    }
    // Perspective vertical stone joints radiating softly from center-right
    for (let i = -8; i <= 8; i++) {
      const topX = throneX + i * 26;
      const botX = throneX + i * 44;
      ctx.strokeStyle = biome8.floorCrack;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(topX, 125);
      ctx.lineTo(botX, H);
      ctx.stroke();
    }
    // Royal carpet strip flowing down from the throne
    ctx.fillStyle = clothDark;
    ctx.beginPath();
    ctx.moveTo(throneX - 24, 124);
    ctx.lineTo(throneX + 24, 124);
    ctx.lineTo(throneX + 46, H);
    ctx.lineTo(throneX - 46, H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = biome8.accentMid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(throneX - 22, 124);
    ctx.lineTo(throneX - 43, H);
    ctx.moveTo(throneX + 22, 124);
    ctx.lineTo(throneX + 43, H);
    ctx.stroke();

    // 4. Midground Fluted Gothic Stone Pillars, Hanging Imperial Banners & Flickering Sconces
    const pillarXs = [14, 134, 294];
    const sconceFrame = tileset8.sconces[Math.floor(t * 8.5) % tileset8.sconces.length];
    for (let idx = 0; idx < pillarXs.length; idx++) {
      const px = pillarXs[idx];
      ctx.fillStyle = biome8.ink;
      ctx.fillRect(px - 10, 0, 20, 134);
      ctx.fillStyle = biome8.wallDark;
      ctx.fillRect(px - 8, 0, 16, 132);
      ctx.fillStyle = biome8.wallMid;
      ctx.fillRect(px - 6, 0, 4, 130);
      ctx.fillStyle = biome8.wallLight;
      ctx.fillRect(px - 5, 0, 1, 130);
      // Pillar base plinth
      ctx.fillStyle = biome8.wallMid;
      ctx.fillRect(px - 11, 124, 22, 10);
      ctx.fillStyle = biome8.wallTrim;
      ctx.fillRect(px - 10, 124, 20, 2);

      // Hanging tattered imperial banner on outer columns (colored to active Beholder!)
      if (idx !== 1) {
        const sway = Math.round(Math.sin(t * 2.2 + idx * 1.7));
        const bx = idx === 0 ? px + 14 : px - 26;
        ctx.fillStyle = biome8.ink;
        ctx.fillRect(bx - 1, 14, 14, 52);
        ctx.fillStyle = biome8.accentBright;
        ctx.fillRect(bx - 2, 13, 16, 2);
        ctx.fillStyle = clothDark;
        ctx.fillRect(bx, 15, 12, 46);
        ctx.fillStyle = clothMid;
        ctx.fillRect(bx + 2, 15, 8, 42);
        // Embroidered eye sigil on banner
        ctx.fillStyle = biome8.accentBright;
        ctx.fillRect(bx + 4, 26, 4, 1);
        ctx.fillRect(bx + 3, 27, 6, 3);
        ctx.fillRect(bx + 4, 30, 4, 1);
        ctx.fillStyle = biome8.ink;
        ctx.fillRect(bx + 5, 27, 2, 3);
        // Fluttering bottom swallowtail tips
        ctx.fillStyle = clothDark;
        ctx.fillRect(bx + sway, 61, 4, 6);
        ctx.fillRect(bx + 8 + sway, 61, 4, 6);
      }

      // Live flickering 1:1 iron wall sconce + Bayer-dithered torch halo!
      const sx = px - 7;
      const sy = 50;
      ctx.drawImage(sconceFrame, sx, sy);
      ctx.fillStyle = Math.floor(t * 10 + idx) % 2 === 0 ? biome8.torchMid : biome8.torchOuter;
      for (let dy = -16; dy <= 16; dy += 2) {
        for (let dx = -16; dx <= 16; dx += 2) {
          const d = Math.hypot(dx, dy) / 16;
          if (d < 1 && bayerThreshold((px + dx) >> 1, (sy + 6 + dy) >> 1) < (1 - d) * 0.28) {
            ctx.fillRect(px + dx, sy + 6 + dy, 1, 1);
          }
        }
      }
    }

    // 5. Foreground Hero Beholder (Right Stage — live writhing stalks & cursor-tracking eye!)
    if (this.showHeroBeholder) {
      this.drawHeroBeholder(ctx, 228, 102, t);
    }

    // 6. Floating Atmospheric Dungeon Embers & Arcane Dust Motes
    const variant = VARIANT_BY_ID[this.variantId];
    for (let i = 0; i < 28; i++) {
      const speed = 7 + (i % 5) * 3;
      const mx = Math.round(((i * 37 + Math.sin(t * (0.7 + (i % 3) * 0.3) + i) * 10) % W + W) % W);
      const my = Math.round(((H - ((t * speed + i * 23) % H)) % H + H) % H);
      ctx.fillStyle = i % 4 === 0 ? biome8.torchCore : i % 3 === 0 ? variant.accentColor : biome8.moteColor;
      ctx.fillRect(mx, my, i % 5 === 0 ? 2 : 1, 1);
    }
  }

  private drawHeroBeholder(ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number): void {
    const art = getBeholderArt();
    const variant = VARIANT_BY_ID[this.variantId];
    const vVis = VARIANT_VISUALS[this.variantId];
    const lensCol = CENTRAL_LENSES[variant.startingLens].color;

    // Subtle Bayer-dithered aura halo behind the floating Beholder
    ctx.fillStyle = variant.accentColor;
    for (let y = cy - 42; y <= cy + 42; y += 2) {
      for (let x = cx - 48; x <= cx + 48; x += 2) {
        const d = Math.hypot((x - cx) / 48, (y - cy) / 42);
        if (d < 1 && bayerThreshold(x >> 1, y >> 1) < (1 - d) * 0.34) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    const hoverY = Math.round(Math.sin(t * 2.6) * 3);
    const bodyCx = cx;
    const bodyCy = cy + hoverY;

    // Grounded elliptical shadow on the carpet
    ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
    ctx.fillRect(cx - 18, 142, 36, 5);
    ctx.fillRect(cx - 13, 141, 26, 7);

    if (this.variantId === 'specter') {
      for (let i = 0; i < 4; i++) {
        const a = t * 2.5 + (i * Math.PI) / 2;
        const rx = Math.round(cx + Math.cos(a) * 18);
        const ry = Math.round(144 + Math.sin(a) * 3);
        ctx.fillStyle = '#45cfa5';
        ctx.fillRect(rx - 1, ry - 1, 3, 2);
        ctx.fillStyle = '#ecfff8';
        ctx.fillRect(rx, ry - 1, 1, 1);
      }
    }

    const crownEyes = VARIANT_CROWN_EYES[this.variantId];
    const closedCup = art.eyeCupClosedByVariant[this.variantId] ?? art.eyeCupClosed;
    const stalkAngles = [-2.55, -2.18, -1.78, -1.36, -0.96, -0.58, 0.16, 2.98];

    const drawStalk = (idx: number) => {
      const baseA = stalkAngles[idx];
      const sway = Math.sin(t * 2.4 + idx * 1.15) * 0.18;
      const a = baseA + sway;
      const reach = idx < 6 ? 29 : 26;
      const x0 = bodyCx + Math.cos(baseA) * 12;
      const y0 = bodyCy - 2 + Math.sin(baseA) * 11;
      const x1 = bodyCx + Math.cos(a + 0.16) * (reach * 0.65);
      const y1 = bodyCy - 4 + Math.sin(a + 0.16) * (reach * 0.65);
      const x2 = bodyCx + Math.cos(a - 0.08) * reach;
      const y2 = bodyCy - 4 + Math.sin(a - 0.08) * reach;

      for (let s = 0; s <= 6; s++) {
        const u = s / 6;
        const inv = 1 - u;
        const sx = inv * inv * x0 + 2 * inv * u * x1 + u * u * x2;
        const sy = inv * inv * y0 + 2 * inv * u * y1 + u * u * y2;
        drawDisc(ctx, sx, sy, 2.4 - u * 0.8 + 1, INK);
      }
      for (let s = 0; s <= 6; s++) {
        const u = s / 6;
        const inv = 1 - u;
        const sx = inv * inv * x0 + 2 * inv * u * x1 + u * u * x2;
        const sy = inv * inv * y0 + 2 * inv * u * y1 + u * u * y2;
        drawDisc(ctx, sx, sy, 2.4 - u * 0.8, s % 2 === 0 ? vVis.stalkDark : vVis.stalkMid);
        if (s > 0 && s < 6 && s % 2 === 1) {
          ctx.fillStyle = vVis.stalkHighlight;
          ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, 1, 1);
        }
      }

      const eyeId = crownEyes[idx];
      const blinkWave = (t * 0.72 + idx * 0.43) % 3.8;
      const cup = blinkWave > 3.65 ? closedCup : art.eyeCups[eyeId];
      ctx.drawImage(cup, Math.round(x2) - 4, Math.round(y2) - 4);
      if (idx < variant.startingEyes.length && Math.sin(t * 6.5 + idx) > 0.45) {
        ctx.fillStyle = EYE_DEFINITIONS[eyeId].coreColor;
        ctx.fillRect(Math.round(x2), Math.round(y2) - 6, 1, 1);
      }
    };

    // Back 6 stalks
    for (let i = 0; i < 6; i++) drawStalk(i);

    // Sculpted 34x34 variant body
    const variantBodies = art.bodiesByVariant[this.variantId] ?? art.bodies;
    const bx = bodyCx - 17;
    const by = bodyCy - 17;
    if (this.variantId === 'specter') {
      ctx.save();
      ctx.globalAlpha = 0.9 + 0.06 * Math.sin(t * 4);
      ctx.drawImage(variantBodies.idle, bx, by);
      ctx.restore();
    } else {
      ctx.drawImage(variantBodies.idle, bx, by);
    }

    // Cursor-tracking Central Eye
    const blinking = (t % 4.6) > 4.44;
    drawVariantCentralEye(
      ctx,
      this.variantId,
      bx + 17,
      by + 13,
      Math.round(this.lookX * 2.5),
      Math.round(this.lookY * 1.5),
      lensCol,
      false,
      blinking,
      false,
      false,
      false,
      t,
    );

    if (variant.boneArmor > 0) {
      ctx.fillStyle = INK;
      ctx.fillRect(bx + 3, by + 13, 4, 8);
      ctx.fillRect(bx + 27, by + 13, 4, 8);
      ctx.fillStyle = '#e8dec8';
      ctx.fillRect(bx + 4, by + 14, 2, 6);
      ctx.fillRect(bx + 28, by + 14, 2, 6);
    }
    if (variant.startingRelics.includes('third_eye_crown')) {
      const crY = by - 3 + Math.round(Math.sin(t * 5));
      ctx.fillStyle = INK;
      ctx.fillRect(bx + 10, crY + 2, 14, 5);
      ctx.fillRect(bx + 15, crY, 4, 3);
      ctx.fillStyle = '#e8b63d';
      ctx.fillRect(bx + 11, crY + 3, 12, 3);
      ctx.fillRect(bx + 11, crY + 1, 2, 3);
      ctx.fillRect(bx + 16, crY + 1, 2, 4);
      ctx.fillRect(bx + 21, crY + 1, 2, 3);
      ctx.fillStyle = '#5ce1ff';
      ctx.fillRect(bx + 16, crY + 3, 2, 2);
    }

    // Front 2 flanking stalks
    drawStalk(6);
    drawStalk(7);

    // Lineage orbiting micro-flair around Hero Beholder on Main Menu!
    if (this.variantId === 'prism_weaver') {
      for (let i = 0; i < 3; i++) {
        const a = t * 2.2 + (i * Math.PI * 2) / 3;
        const sx = Math.round(bodyCx + Math.cos(a) * 20);
        const sy = Math.round(bodyCy + Math.sin(a) * 10);
        ctx.fillStyle = INK;
        ctx.fillRect(sx - 1, sy - 2, 3, 4);
        ctx.fillStyle = i % 2 === 0 ? '#7ce8ff' : '#d4b3ff';
        ctx.fillRect(sx, sy - 1, 1, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx, sy - 1, 1, 1);
      }
    } else if (this.variantId === 'chronarch') {
      for (let i = 0; i < 4; i++) {
        const a = t * 1.5 + (i * Math.PI) / 2;
        const gx = Math.round(bodyCx + Math.cos(a) * 21);
        const gy = Math.round(bodyCy + Math.sin(a) * 11);
        ctx.fillStyle = i % 2 === 0 ? '#ffe382' : '#5ee6d0';
        ctx.fillRect(gx, gy, 2, 2);
      }
    } else if (this.variantId === 'mimic_maw') {
      for (let i = 0; i < 4; i++) {
        const a = t * 2.0 + (i * Math.PI) / 2;
        const gx = Math.round(bodyCx + Math.cos(a) * 21);
        const gy = Math.round(bodyCy + Math.sin(a) * 10);
        ctx.fillStyle = '#ffd54f';
        ctx.fillRect(gx, gy, 2, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(gx, gy, 1, 1);
      }
    } else if (this.variantId === 'mycelia') {
      for (let i = 0; i < 5; i++) {
        const a = t * 1.6 + (i * Math.PI * 2) / 5;
        const sx = Math.round(bodyCx + Math.cos(a) * 22);
        const sy = Math.round(bodyCy - 2 + Math.sin(a * 1.3) * 11);
        ctx.fillStyle = i % 2 === 0 ? '#b8ff57' : '#f580d8';
        ctx.fillRect(sx, sy, 2, 2);
      }
    } else if (this.variantId === 'unblinking') {
      ctx.save();
      ctx.strokeStyle = '#ffe382';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(bodyCx, bodyCy - 1, 22, t * 1.8, t * 1.8 + Math.PI * 1.5);
      ctx.stroke();
      ctx.strokeStyle = '#9ce8ff';
      ctx.beginPath();
      ctx.arc(bodyCx, bodyCy - 1, 25, -t * 1.3, -t * 1.3 + Math.PI * 1.2);
      ctx.stroke();
      ctx.restore();
    }
  }
}
