import { CENTRAL_LENSES, EYE_DEFINITIONS } from '../content/eyes';
import { VARIANT_BY_ID } from '../content/variants';
import { BeholderVariantId, EyeId } from '../game/types';
import { drawVariantCentralEye, getBeholderArt, VARIANT_VISUALS } from './beholderArt';
import { bayerThreshold } from './tileset';

const INK = '#0b0812';

const VARIANT_CROWN_EYES: Record<BeholderVariantId, EyeId[]> = {
  oculus: ['amber', 'cinder', 'rime', 'tempest', 'void', 'sovereign', 'bile', 'mirror'],
  cindermaw: ['cinder', 'mortar', 'amber', 'nova', 'cinder', 'leech', 'sovereign', 'cinder'],
  oracle: ['hive', 'enthrall', 'sovereign', 'ossuary', 'hive', 'tempest', 'enthrall', 'bile'],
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
 * Animated 1:1 Pixel-Art Beholder Centerpiece Renderer for the Main Menu!
 * Showcases each Beholder lineage's unique silhouette, skin palette, horns/blindfold/facets/skull,
 * starting visual relics, variant-colored writhing eye-stalks, and cursor-tracking Central Eye!
 */
export class TitleBeholderStage {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private variantId: BeholderVariantId;
  private startTime = performance.now();
  private roarTimer = 0;
  private lookX = 0;
  private lookY = 0;

  private onPointerMove = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const d = Math.hypot(dx, dy) || 1;
    const mag = Math.min(1, d / 220);
    this.lookX = (dx / d) * mag;
    this.lookY = (dy / d) * mag;
  };

  constructor(canvas: HTMLCanvasElement, variantId: BeholderVariantId) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
    this.variantId = variantId;

    window.addEventListener('pointermove', this.onPointerMove);
    this.start();
  }

  setVariant(variantId: BeholderVariantId, triggerRoar = true): void {
    this.variantId = variantId;
    if (triggerRoar) this.roarTimer = 0.55;
  }

  private start(): void {
    const tick = (now: number) => {
      const t = Math.max(0, (now - this.startTime) / 1000);
      if (this.roarTimer > 0) this.roarTimer = Math.max(0, this.roarTimer - 0.016);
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
    const W = this.canvas.width; // 128
    const H = this.canvas.height; // 78
    const cx = Math.floor(W / 2);
    const cy = Math.floor(H / 2) + 4;
    const art = getBeholderArt();
    const variant = VARIANT_BY_ID[this.variantId];
    const vVis = VARIANT_VISUALS[this.variantId];
    const lensCol = CENTRAL_LENSES[variant.startingLens].color;

    // 1. Deep dark-fantasy stone chamber tinted subtly to lineage mood
    const bgFill =
      this.variantId === 'cindermaw'
        ? '#140a0d'
        : this.variantId === 'oracle'
          ? '#091413'
          : this.variantId === 'prism_weaver'
            ? '#0a1021'
            : this.variantId === 'specter'
              ? '#110b1c'
              : this.variantId === 'chronarch'
                ? '#081217'
                : this.variantId === 'mimic_maw'
                  ? '#170f08'
                  : this.variantId === 'mycelia'
                    ? '#110a1a'
                    : this.variantId === 'unblinking'
                      ? '#0a081c'
                      : '#0e0b16';
    const brickFill =
      this.variantId === 'cindermaw'
        ? '#241216'
        : this.variantId === 'oracle'
          ? '#122623'
          : this.variantId === 'prism_weaver'
            ? '#13203d'
            : this.variantId === 'specter'
              ? '#1e1430'
              : this.variantId === 'chronarch'
                ? '#132730'
                : this.variantId === 'mimic_maw'
                  ? '#2b1b0e'
                  : this.variantId === 'mycelia'
                    ? '#211430'
                    : this.variantId === 'unblinking'
                      ? '#171236'
                      : '#171224';

    ctx.fillStyle = bgFill;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = brickFill;
    for (let by = 4; by < H; by += 10) {
      ctx.fillRect(0, by, W, 1);
      const offset = (by / 10) % 2 === 0 ? 0 : 9;
      for (let bx = offset; bx < W; bx += 18) {
        ctx.fillRect(bx, by, 1, 10);
      }
    }

    // 2. Glowing ordered-dither arcane moon halo tinted to selected Beholder Variant!
    ctx.fillStyle = variant.accentColor;
    for (let y = 4; y < H - 4; y++) {
      for (let x = 14; x < W - 14; x++) {
        const d = Math.hypot((x - cx) / 48, (y - (cy - 2)) / 32);
        if (d < 1 && bayerThreshold(x, y) < (1 - d) * 0.36) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    // 3. Variant-themed ambient motes (embers / emerald runes / crystal glints / ghost wisps)
    for (let i = 0; i < 14; i++) {
      const ex = Math.round(14 + ((i * 29 + Math.sin(t * 1.4 + i) * 6) % (W - 28)));
      const speed = this.variantId === 'cindermaw' ? 16 : this.variantId === 'specter' ? 9 : 11;
      const ey = Math.round(((H - ((t * (speed + (i % 4) * 3) + i * 19) % H)) + H) % H);
      ctx.fillStyle = i % 3 === 0 ? '#fff5c4' : variant.accentColor;
      ctx.fillRect(ex, ey, this.variantId === 'prism_weaver' && i % 4 === 0 ? 2 : 1, 1);
    }

    const hoverY = Math.round(Math.sin(t * 2.8) * 2.2);
    const bodyCx = cx;
    const bodyCy = cy + hoverY;

    // Grounded elliptical shadow + Pale Specter Aether Float levitation runes!
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(cx - 16, H - 10, 32, 4);
    ctx.fillRect(cx - 12, H - 11, 24, 6);
    if (this.variantId === 'specter') {
      for (let i = 0; i < 4; i++) {
        const a = t * 2.6 + (i * Math.PI) / 2;
        const rx = Math.round(cx + Math.cos(a) * 16);
        const ry = Math.round(H - 8 + Math.sin(a) * 3);
        ctx.fillStyle = '#45cfa5';
        ctx.fillRect(rx - 1, ry - 1, 3, 2);
        ctx.fillStyle = '#ecfff8';
        ctx.fillRect(rx, ry - 1, 1, 1);
      }
    }

    const crownEyes = VARIANT_CROWN_EYES[this.variantId];
    const closedCup = art.eyeCupClosedByVariant[this.variantId] ?? art.eyeCupClosed;

    // 8 balanced classic Beholder crown stalk angles arching up & outward
    const stalkAngles = [-2.55, -2.18, -1.78, -1.36, -0.96, -0.58, 0.16, 2.98];

    const drawStalk = (idx: number) => {
      const baseA = stalkAngles[idx];
      const sway = Math.sin(t * 2.6 + idx * 1.15) * 0.18;
      const a = baseA + sway;
      const reach = idx < 6 ? 27 : 25;
      const x0 = bodyCx + Math.cos(baseA) * 12;
      const y0 = bodyCy - 2 + Math.sin(baseA) * 11;
      const x1 = bodyCx + Math.cos(a + 0.16) * (reach * 0.65);
      const y1 = bodyCy - 4 + Math.sin(a + 0.16) * (reach * 0.65);
      const x2 = bodyCx + Math.cos(a - 0.08) * reach;
      const y2 = bodyCy - 4 + Math.sin(a - 0.08) * reach;

      // Dark ink outline pass
      for (let s = 0; s <= 6; s++) {
        const u = s / 6;
        const inv = 1 - u;
        const sx = inv * inv * x0 + 2 * inv * u * x1 + u * u * x2;
        const sy = inv * inv * y0 + 2 * inv * u * y1 + u * u * y2;
        drawDisc(ctx, sx, sy, 2.4 - u * 0.8 + 1, INK);
      }
      // Segmented variant-colored stalk pass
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

      // Jewel-like 9x9 eye-cup sprite at stalk tip (blinks occasionally!)
      const eyeId = crownEyes[idx];
      const blinkWave = (t * 0.75 + idx * 0.41) % 3.6;
      const cup = blinkWave > 3.45 ? closedCup : art.eyeCups[eyeId];
      const tipX = Math.round(x2) - 4;
      const tipY = Math.round(y2) - 4;
      ctx.drawImage(cup, tipX, tipY);

      if (idx < variant.startingEyes.length && Math.sin(t * 7 + idx) > 0.45) {
        ctx.fillStyle = EYE_DEFINITIONS[eyeId].coreColor;
        ctx.fillRect(Math.round(x2), Math.round(y2) - 6, 1, 1);
      }
    };

    // Draw back 6 crown tentacles behind body
    for (let i = 0; i < 6; i++) drawStalk(i);

    // Draw sculpted 34x34 Variant-Specific Beholder body!
    const variantBodies = art.bodiesByVariant[this.variantId] ?? art.bodies;
    const bodySpr = this.roarTimer > 0 ? variantBodies.roar : variantBodies.idle;
    const bx = bodyCx - 17;
    const by = bodyCy - 17;

    if (this.variantId === 'specter') {
      ctx.save();
      ctx.globalAlpha = 0.9 + 0.06 * Math.sin(t * 4);
      ctx.drawImage(bodySpr, bx, by);
      ctx.restore();
    } else {
      ctx.drawImage(bodySpr, bx, by);
    }

    // Shared Variant-Specific Central Eye (classic / magma slit / blindfold / crystal diamond / spectral flame)!
    const eyeCx = bx + 17;
    const eyeCy = by + 13;
    const blinking = this.roarTimer <= 0 && (t % 4.4) > 4.24;
    const ox = Math.round(this.lookX * 2.4);
    const oy = Math.round(this.lookY * 1.4);

    drawVariantCentralEye(
      ctx,
      this.variantId,
      eyeCx,
      eyeCy,
      ox,
      oy,
      lensCol,
      this.roarTimer > 0.25,
      blinking,
      this.roarTimer > 0,
      false,
      false,
      t,
    );

    // Show signature starting gear on the Main Menu portrait so it matches in-game!
    if (variant.boneArmor > 0) {
      // Cindermaw's starting Bone Armor cheek plates
      ctx.fillStyle = INK;
      ctx.fillRect(bx + 3, by + 13, 4, 8);
      ctx.fillRect(bx + 27, by + 13, 4, 8);
      ctx.fillStyle = '#e8dec8';
      ctx.fillRect(bx + 4, by + 14, 2, 6);
      ctx.fillRect(bx + 28, by + 14, 2, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx + 4, by + 14, 1, 4);
    }
    if (variant.startingRelics.includes('third_eye_crown')) {
      // Blind Oracle's starting golden Third-Eye Crown floating above brow!
      const crY = by - 3 + Math.round(Math.sin(t * 5) * 1);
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

    // Draw lower side flanking tentacles in front of jaw
    drawStalk(6);
    drawStalk(7);

    // Bespoke orbiting lineage flair inside Character Select medallion!
    if (this.variantId === 'prism_weaver') {
      for (let i = 0; i < 3; i++) {
        const a = t * 2.4 + (i * Math.PI * 2) / 3;
        const sx = Math.round(bodyCx + Math.cos(a) * 19);
        const sy = Math.round(bodyCy + Math.sin(a) * 9);
        ctx.fillStyle = INK;
        ctx.fillRect(sx - 1, sy - 2, 3, 4);
        ctx.fillStyle = i % 2 === 0 ? '#7ce8ff' : '#d4b3ff';
        ctx.fillRect(sx, sy - 1, 1, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx, sy - 1, 1, 1);
      }
    } else if (this.variantId === 'chronarch') {
      // Orbiting antique-brass clockwork ticks around Chronarch!
      for (let i = 0; i < 4; i++) {
        const a = t * 1.6 + (i * Math.PI) / 2;
        const gx = Math.round(bodyCx + Math.cos(a) * 19);
        const gy = Math.round(bodyCy + Math.sin(a) * 10);
        ctx.fillStyle = i % 2 === 0 ? '#ffe382' : '#5ee6d0';
        ctx.fillRect(gx, gy, 2, 2);
      }
    } else if (this.variantId === 'mimic_maw') {
      // Orbiting gleaming gold tooth-coins glittering around Mimic-Maw!
      for (let i = 0; i < 4; i++) {
        const a = t * 2.1 + (i * Math.PI) / 2;
        const gx = Math.round(bodyCx + Math.cos(a) * 19);
        const gy = Math.round(bodyCy + Math.sin(a) * 9);
        ctx.fillStyle = INK;
        ctx.fillRect(gx - 1, gy - 1, 4, 4);
        ctx.fillStyle = '#ffd54f';
        ctx.fillRect(gx, gy, 2, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(gx, gy, 1, 1);
      }
    } else if (this.variantId === 'mycelia') {
      // Drifting bioluminescent chartreuse & magenta spores circling Mycelia!
      for (let i = 0; i < 5; i++) {
        const a = t * 1.7 + (i * Math.PI * 2) / 5;
        const sx = Math.round(bodyCx + Math.cos(a) * 20);
        const sy = Math.round(bodyCy - 2 + Math.sin(a * 1.3) * 11);
        ctx.fillStyle = i % 2 === 0 ? '#b8ff57' : '#f580d8';
        ctx.fillRect(sx, sy, 2, 2);
      }
    } else if (this.variantId === 'unblinking') {
      // Concentric rotating biblical Ophanim golden rings around The Unblinking!
      ctx.save();
      ctx.strokeStyle = '#ffe382';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(bodyCx, bodyCy - 1, 21, t * 1.9, t * 1.9 + Math.PI * 1.45);
      ctx.stroke();
      ctx.strokeStyle = '#9ce8ff';
      ctx.beginPath();
      ctx.arc(bodyCx, bodyCy - 1, 24, -t * 1.4, -t * 1.4 + Math.PI * 1.2);
      ctx.stroke();
      ctx.restore();
    }

    // Ornate carved corner brackets matching variant accent
    ctx.fillStyle = variant.accentColor;
    ctx.fillRect(2, 2, 5, 1);
    ctx.fillRect(2, 2, 1, 5);
    ctx.fillRect(W - 7, 2, 5, 1);
    ctx.fillRect(W - 3, 2, 1, 5);
    ctx.fillRect(2, H - 3, 5, 1);
    ctx.fillRect(2, H - 7, 1, 5);
    ctx.fillRect(W - 7, H - 3, 5, 1);
    ctx.fillRect(W - 3, H - 7, 1, 5);
  }
}
