import { drawVariantCentralEye, getBeholderArt, VARIANT_VISUALS } from '../art/beholderArt';
import { getEnemyAtlas } from '../art/enemiesArt';
import { getItemAtlas } from '../art/items';
import { getBiome } from '../art/palette';
import { drawPixelText } from '../art/pixelFont';
import { bayerThreshold, getBiomeTileset } from '../art/tileset';
import { drawStylizedBeam, drawXanathosTentacles } from '../art/vfx';
import { CENTRAL_LENSES, EYE_DEFINITIONS } from '../content/eyes';
import { VARIANT_BY_ID } from '../content/variants';
import { SoundEngine } from '../engine/audio';
import { clamp, lerp } from '../engine/math';
import { ParticleSystem } from '../engine/particles';
import {
  BeholderVariantId,
  EyeId,
  ROOM_COLS,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  ROOM_ROWS,
  TILE_SIZE,
  VIRTUAL_H,
  VIRTUAL_W,
  WALL_THICK_X,
  WALL_THICK_Y,
} from './types';

const INK = '#0b0812';
const TOTAL_DURATION = 22.4;

// Beat timestamps — generous linger times so every caption reads effortlessly!
const BEAT2_START = 5.4;
const XAN_LAND = 5.85;
const DUEL_START = 6.95;
const DUEL_END = 10.65;
const BEAT3_START = 11.2;
const LASER_FIRE = 12.25;
const LASER_END = 14.35;
const CHASM_OPEN = 14.55;
const SHAFT_START = 15.15;
const BEAT4_START = 17.6;
const IRIS_START = 21.45;

interface VariantCutsceneConfig {
  openingCaption: string;
  crownEyes: EyeId[];
  volleyColors: string[];
  propKind: 'hoard' | 'braziers' | 'runes' | 'prisms' | 'spectral' | 'clockwork';
  impactColor: string;
}

const VARIANT_CONFIG: Record<BeholderVariantId, VariantCutsceneConfig> = {
  oculus: {
    openingCaption: 'ONCE, THE HANGING SPIRE OF BLACK LOCH OBEYED YOUR GAZE...',
    crownEyes: ['cinder', 'rime', 'tempest', 'amber', 'void', 'sovereign', 'bile', 'mirror'],
    volleyColors: ['#f5b33d', '#ff5e33', '#70e8ff', '#c77dff', '#5ee86e'],
    propKind: 'hoard',
    impactColor: '#f5b33d',
  },
  cindermaw: {
    openingCaption: 'ONCE, YOUR PYRE-THRONE BURNED ABOVE BLACK LOCH...',
    crownEyes: ['mortar', 'nova', 'amber', 'cinder', 'bile', 'sovereign', 'nova', 'mortar'],
    volleyColors: ['#ff5e24', '#ff9933', '#ffe066', '#ff3d3d', '#ff7b29'],
    propKind: 'braziers',
    impactColor: '#ff7726',
  },
  oracle: {
    openingCaption: 'ONCE, YOUR BROOD RULED EVERY TIER OF BLACK LOCH...',
    crownEyes: ['enthrall', 'ossuary', 'hive', 'chronos', 'sovereign', 'tempest', 'bile', 'enthrall'],
    volleyColors: ['#7dff78', '#ffe066', '#ff6ec7', '#66f0d4', '#a3ff57'],
    propKind: 'runes',
    impactColor: '#66f0a8',
  },
  prism_weaver: {
    openingCaption: 'ONCE, YOUR CRYSTAL SPIRE LIT ALL OF BLACK LOCH...',
    crownEyes: ['halo', 'tempest', 'mirror', 'chronos', 'rime', 'amber', 'halo', 'tempest'],
    volleyColors: ['#70e8ff', '#b8f7ff', '#ffffff', '#63c5ff', '#ffe382'],
    propKind: 'prisms',
    impactColor: '#7ce8ff',
  },
  specter: {
    openingCaption: 'ONCE, BLACK LOCH TREMBLED AT YOUR PHANTOM SPIRE...',
    crownEyes: ['wraith', 'hex', 'void', 'gravity', 'leech', 'ossuary', 'wraith', 'hex'],
    volleyColors: ['#c77dff', '#ff4757', '#63f0d2', '#e03474', '#9c8cff'],
    propKind: 'spectral',
    impactColor: '#d28aff',
  },
  chronarch: {
    openingCaption: 'ONCE, TIME ITSELF BENT TO YOUR HANGING SPIRE...',
    crownEyes: ['chronos', 'gravity', 'amber', 'halo', 'tempest', 'sovereign', 'chronos', 'gravity'],
    volleyColors: ['#5ee6d0', '#ffe382', '#7a6bff', '#ffffff', '#63f0d2'],
    propKind: 'clockwork',
    impactColor: '#5ee6d0',
  },
  mimic_maw: {
    openingCaption: 'ONCE, EVERY HOARD IN BLACK LOCH BELONGED TO YOUR MAW...',
    crownEyes: ['midas', 'sovereign', 'cinder_mine', 'abyss_maw', 'midas', 'sovereign', 'amber', 'nova'],
    volleyColors: ['#ffd54f', '#ffe885', '#ff596c', '#fff4a8', '#ff9c38'],
    propKind: 'hoard',
    impactColor: '#ffd54f',
  },
  mycelia: {
    openingCaption: 'ONCE, YOUR SPORE-COLONY CROWNED THE HANGING SPIRE...',
    crownEyes: ['spore', 'parasite', 'hive', 'bile', 'thorn', 'spore', 'parasite', 'enthrall'],
    volleyColors: ['#b8ff57', '#f580d8', '#62f576', '#e8ffc2', '#d44cb0'],
    propKind: 'runes',
    impactColor: '#b8ff57',
  },
  unblinking: {
    openingCaption: 'ONCE, YOUR OPHANIM WHEELS CROWNED ALL OF BLACK LOCH...',
    crownEyes: ['prism_lance', 'echo_orb', 'seraph', 'quasar', 'vortex_chain', 'chronos', 'prism_lance', 'echo_orb'],
    volleyColors: ['#ffe382', '#9ce8ff', '#ffffff', '#c77dff', '#ff70e0'],
    propKind: 'prisms',
    impactColor: '#ffe382',
  },
};

interface FlyingOrb {
  eyeId: EyeId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bounces: number;
}

interface CutsceneBolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
}

interface MiniBeamFlash {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

interface CrownPhysics {
  detached: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
}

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
 * Dynamic 4-Beat Skippable Intro Cutscene rendered directly on the 640x360 pixel canvas
 * using 100% real in-game sprites, variant-themed Depth VIII Throne tilesets, Xanathos's
 * writhing boss tentacles, beams, particles, and Web Audio cues.
 */
export class IntroCutscene {
  private variantId: BeholderVariantId;
  private sound: SoundEngine;
  private particles = new ParticleSystem();
  private time = 0;
  private shake = 0;
  private flashAlpha = 0;
  private finished = false;
  private onComplete: () => void;

  // Dynamic beat triggers (fire once per timestamp)
  private firedCues = new Set<string>();
  private severedStalks = new Set<number>();
  private flyingOrbs: FlyingOrb[] = [];
  private bolts: CutsceneBolt[] = [];
  private miniBeams: MiniBeamFlash[] = [];
  private crown: CrownPhysics = { detached: false, x: 320, y: 158, vx: 0, vy: 0, rot: 0 };

  // Keep the variant's actual starting stalks intact at the end of the severing gag!
  private survivingIndices: number[];
  private severOrder: number[];

  constructor(variantId: BeholderVariantId, sound: SoundEngine, onComplete: () => void) {
    this.variantId = variantId;
    this.sound = sound;
    this.onComplete = onComplete;

    const variant = VARIANT_BY_ID[variantId];
    const keepCount = Math.max(1, variant.startingEyes.length);
    this.survivingIndices = keepCount >= 2 ? [2, 4] : [3];
    this.severOrder = [0, 7, 1, 6, 5, 2, 4, 3].filter((idx) => !this.survivingIndices.includes(idx));
  }

  isFinished(): boolean {
    return this.finished;
  }

  skip(): void {
    if (this.finished) return;
    this.finished = true;
    this.sound.playUiClick();
    this.onComplete();
  }

  private cueOnce(id: string, fn: () => void): void {
    if (this.firedCues.has(id)) return;
    this.firedCues.add(id);
    fn();
  }

  update(dt: number): void {
    if (this.finished) return;
    const prevT = this.time;
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 18);
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.6);
    this.particles.update(dt);

    const cfg = VARIANT_CONFIG[this.variantId];
    const variant = VARIANT_BY_ID[this.variantId];

    // --- BEAT 1: IMPERIAL REIGN (0.0s .. 5.4s) ---
    if (this.time >= 1.05) {
      this.cueOnce('crown_gleam', () => {
        this.sound.playPickup(true);
        this.particles.spawnBurst(320, 150, 12, '#ffe880', 18, 65, 0.28, 0.65, 2);
      });
    }
    if (this.time >= 2.75) {
      this.cueOnce('throne_flex', () => {
        this.particles.spawnShockwave(320, 180, 52, variant.accentColor, 0.42);
        this.particles.spawnBurst(320, 178, 14, variant.accentColor, 22, 78, 0.25, 0.6, 2);
      });
    }

    // --- BEAT 2: XANATHOS ARRIVAL & THRONE DUEL (5.4s .. 11.2s) ---
    if (this.time >= BEAT2_START) {
      this.cueOnce('rumble', () => {
        this.sound.playBossIntro();
        this.shake = 5.5;
        this.flashAlpha = 0.55;
      });
    }
    if (this.time >= XAN_LAND) {
      this.cueOnce('xan_crash', () => {
        this.sound.playBombExplode();
        this.shake = 10;
        this.flashAlpha = 0.45;
        this.particles.spawnShockwave(444, 178, 108, '#ff3849', 0.52);
        this.particles.spawnBurst(444, 178, 32, '#edd06b', 45, 175, 0.25, 0.68, 3);
        this.particles.spawnBurst(444, 178, 24, '#ff4757', 35, 155, 0.22, 0.58, 2);
        // Pop the Gold Tyrant Crown tumbling off the Beholder's brow!
        this.crown = { detached: true, x: 294, y: 156, vx: -86, vy: -125, rot: 0 };
      });
    }

    // Beat 2: Sustained frantic counter-volley (multi-bolts + occasional stalking beams!) against Xanathos's ward!
    if (this.time >= DUEL_START && this.time <= DUEL_END) {
      if (Math.floor(this.time / 0.26) !== Math.floor(prevT / 0.26)) {
        const idx = Math.floor(this.time / 0.26);
        const col = cfg.volleyColors[idx % cfg.volleyColors.length];
        this.sound.playEyeFire(variant.startingEyes[0]?.id ?? 'amber');
        for (let k = -1; k <= 1; k++) {
          const ang = k * 0.14 + Math.sin(idx * 2.1) * 0.08;
          this.bolts.push({
            x: 242,
            y: 178 + k * 8,
            vx: Math.cos(ang) * 320,
            vy: Math.sin(ang) * 320,
            color: col,
            life: 0.72,
          });
        }
        // Every 3rd volley fires a dramatic deflected stalk beam onto Xanathos's ward!
        if (idx % 3 === 1) {
          this.miniBeams.push({
            x1: 236,
            y1: 162 + (idx % 2) * 28,
            x2: 400,
            y2: 168 + Math.sin(idx * 1.9) * 18,
            color: col,
            life: 0.16,
            maxLife: 0.16,
          });
          this.particles.spawnBurst(400, 174, 8, col, 30, 105, 0.14, 0.3, 2);
        }
      }
    }

    // --- BEAT 3: TYRANT BEAM, EYE-STALK SEVERING & FALL INTO ABYSS (11.2s .. 17.6s) ---
    if (this.time >= BEAT3_START) {
      this.cueOnce('laser_charge', () => {
        this.sound.playBossTelegraph('laser');
        this.shake = 4.0;
      });
    }
    // Gathering energy sparks pulled into Xanathos's eye during charge
    if (this.time >= BEAT3_START && this.time < LASER_FIRE) {
      if (Math.floor(this.time / 0.09) !== Math.floor(prevT / 0.09)) {
        const ang = Math.random() * Math.PI * 2;
        this.particles.spawnBurst(
          436 + Math.cos(ang) * 28,
          172 + Math.sin(ang) * 24,
          2,
          Math.random() > 0.5 ? '#ff4757' : '#ffe880',
          15,
          45,
          0.12,
          0.26,
          2,
        );
      }
    }
    if (this.time >= LASER_FIRE) {
      this.cueOnce('laser_fire', () => {
        this.sound.playCentralEye();
        this.shake = 11;
        this.flashAlpha = 0.5;
        this.particles.spawnShockwave(216, 178, 80, '#ff2945', 0.42);
      });
    }
    if (this.time >= LASER_FIRE + 0.15 && this.time <= LASER_END) {
      this.shake = Math.max(this.shake, 4.5);
      const severSpan = 1.65;
      const severStep = severSpan / Math.max(1, this.severOrder.length);
      for (let i = 0; i < this.severOrder.length; i++) {
        const triggerAt = LASER_FIRE + 0.18 + i * severStep;
        if (this.time >= triggerAt) {
          const stalkIdx = this.severOrder[i];
          if (!this.severedStalks.has(stalkIdx)) {
            this.severedStalks.add(stalkIdx);
            this.sound.playHit(true);
            const eyeId = cfg.crownEyes[stalkIdx % cfg.crownEyes.length];
            const ang = -Math.PI + (i / Math.max(1, this.severOrder.length)) * Math.PI * 1.4;
            this.flyingOrbs.push({
              eyeId,
              x: 216 + Math.cos(ang) * 18,
              y: 170 + Math.sin(ang) * 16,
              vx: -62 - (i % 3) * 44 + Math.cos(ang) * 58,
              vy: -138 - (i % 4) * 26,
              bounces: 0,
            });
            this.particles.spawnBurst(216, 174, 10, EYE_DEFINITIONS[eyeId].color, 40, 128, 0.18, 0.48, 2);
            this.particles.spawnText(206 + (i % 3) * 14, 148 - (i % 2) * 12, 'POP!', '#ffe066', 0.65);
          }
        }
      }
      // Subtle curling smoke wisps off freshly severed stubs
      if (this.severedStalks.size > 0 && Math.floor(this.time / 0.14) !== Math.floor(prevT / 0.14)) {
        this.particles.spawnBurst(216, 166, 2, '#998ca8', 8, 28, 0.22, 0.45, 2);
      }
    }

    // Beat 3b: Xanathos blasts open the abyssal chasm beneath the Beholder (14.55s)
    if (this.time >= CHASM_OPEN) {
      this.cueOnce('chasm_open', () => {
        this.sound.playBombExplode();
        this.shake = 9;
        this.particles.spawnShockwave(216, 204, 64, '#c85cff', 0.4);
        this.particles.spawnBurst(216, 204, 24, '#8a7a9c', 35, 130, 0.24, 0.56, 3);
      });
    }

    // --- BEAT 4: CRASH-LANDING IN DEPTH I INKED CATACOMBS & VOW OF VENGEANCE (17.6s .. 22.4s) ---
    if (this.time >= BEAT4_START) {
      this.cueOnce('floor1_land', () => {
        this.particles.clearTransient();
        this.flyingOrbs = [];
        this.bolts = [];
        this.miniBeams = [];
        this.sound.playBombExplode();
        this.shake = 8.5;
        this.particles.spawnShockwave(320, 198, 68, '#c7b89c', 0.38);
        this.particles.spawnBurst(320, 196, 26, '#9e8f7a', 35, 125, 0.25, 0.62, 3);
        this.particles.spawnBurst(320, 194, 16, cfg.impactColor, 30, 115, 0.22, 0.52, 2);
      });
    }
    if (this.time >= BEAT4_START + 2.4) {
      this.cueOnce('vengeance_glint', () => {
        this.sound.playPickup(true);
        this.particles.spawnShockwave(320, 178, 52, variant.accentColor, 0.34);
        this.particles.spawnBurst(320, 176, 16, '#fff5b8', 25, 92, 0.2, 0.45, 2);
      });
    }

    // Update bouncing crown physics
    if (this.crown.detached && this.time < SHAFT_START) {
      this.crown.x += this.crown.vx * dt;
      this.crown.y += this.crown.vy * dt;
      this.crown.vy += 380 * dt;
      this.crown.rot += dt * 11;
      if (this.crown.y > 222) {
        this.crown.y = 222;
        this.crown.vy *= -0.45;
        this.crown.vx *= 0.72;
      }
      this.crown.x = clamp(this.crown.x, ROOM_OFFSET_X + 16, ROOM_OFFSET_X + ROOM_INNER_W - 16);
    }

    // Update mini-beam flashes
    for (let i = this.miniBeams.length - 1; i >= 0; i--) {
      this.miniBeams[i].life -= dt;
      if (this.miniBeams[i].life <= 0) this.miniBeams.splice(i, 1);
    }

    // Update counter-volley bolts sparking off Xanathos's barrier
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.x >= 402) {
        this.particles.spawnBurst(402, b.y, 4, b.color, 25, 85, 0.1, 0.24, 2);
        this.particles.spawnBurst(402, b.y, 3, '#ff4757', 20, 70, 0.1, 0.22, 1);
        this.bolts.splice(i, 1);
        continue;
      }
      if (b.life <= 0) this.bolts.splice(i, 1);
    }

    // Update severed bouncing eye-orbs!
    for (const orb of this.flyingOrbs) {
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      orb.vy += 410 * dt;
      if (orb.y > 238) {
        orb.y = 238;
        orb.vy *= -0.55;
        orb.vx *= 0.78;
        orb.bounces += 1;
      }
      if (orb.x < ROOM_OFFSET_X + 12 || orb.x > ROOM_OFFSET_X + ROOM_INNER_W - 12) {
        orb.vx *= -0.7;
        orb.x = clamp(orb.x, ROOM_OFFSET_X + 12, ROOM_OFFSET_X + ROOM_INNER_W - 12);
      }
    }

    if (this.time >= TOTAL_DURATION) {
      this.finished = true;
      this.onComplete();
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    ctx.imageSmoothingEnabled = false;
    const t = this.time;

    const sx = this.shake > 0.1 ? Math.round((Math.random() - 0.5) * this.shake * 2) : 0;
    const sy = this.shake > 0.1 ? Math.round((Math.random() - 0.5) * this.shake * 2) : 0;

    ctx.fillStyle = '#07040c';
    ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);

    ctx.save();
    ctx.translate(sx, sy);

    if (t < SHAFT_START) {
      this.renderThroneSequence(ctx, t);
    } else if (t < BEAT4_START) {
      this.renderFallingShaft(ctx, t - SHAFT_START);
    } else {
      this.renderCatacombLanding(ctx, t - BEAT4_START);
    }

    // Particles & shockwaves on top of scene
    for (const sw of this.particles.shockwaves) {
      ctx.save();
      ctx.globalAlpha = clamp(sw.life / sw.maxLife, 0, 1);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(Math.round(sw.x), Math.round(sw.y), Math.round(sw.radius), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const pt of this.particles.particles) {
      ctx.save();
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
      ctx.restore();
    }
    for (const ft of this.particles.texts) {
      ctx.save();
      ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
      drawPixelText(ctx, ft.text, Math.round(ft.x), Math.round(ft.y), ft.color, 1, 'center');
      ctx.restore();
    }

    // Brief dramatic lightning / impact screen flash
    if (this.flashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.flashAlpha * 0.45;
      ctx.fillStyle = '#fff5e0';
      ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);
      ctx.restore();
    }

    ctx.restore();

    // Crisp Pixel Iris-Wipe transition at the finale (21.45s..22.4s)
    if (t > IRIS_START) {
      const prog = clamp((t - IRIS_START) / (TOTAL_DURATION - IRIS_START - 0.05), 0, 1);
      const maxR = 390;
      const holeR = Math.max(0, maxR * (1 - prog * prog));
      ctx.save();
      ctx.fillStyle = '#07040c';
      ctx.beginPath();
      ctx.rect(0, 0, VIRTUAL_W, VIRTUAL_H);
      ctx.arc(320, 180, holeR, 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.restore();
    }

    // Classic 16-bit Cinema Letterbox Bars, Captions & Instant [ESC] Skip Prompt
    this.renderLetterboxUI(ctx, t);
  }

  private drawRoomBackdrop(
    ctx: CanvasRenderingContext2D,
    floorLevel: 1 | 8,
    t: number,
    wallEyeTargetX = 320,
    wallEyeTargetY = 182,
    wallEyesUsurped = false,
  ): void {
    const variantArg = floorLevel === 8 ? this.variantId : undefined;
    const biome = getBiome(floorLevel, variantArg);
    const tileset = getBiomeTileset(floorLevel, variantArg);

    // Outer ambient tint border
    ctx.fillStyle = biome.ambientTint;
    ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);

    for (let r = 0; r < ROOM_ROWS; r++) {
      for (let c = 0; c < ROOM_COLS; c++) {
        const tx = ROOM_OFFSET_X + c * TILE_SIZE;
        const ty = ROOM_OFFSET_Y + r * TILE_SIZE;
        const tileVar = ((r * 7 + c * 13) >>> 0) % 4;
        ctx.drawImage(tileset.floorTiles[tileVar], tx, ty);
      }
    }

    // Corner gothic decor
    const decor = tileset.cornerDecor;
    ctx.drawImage(decor, ROOM_OFFSET_X, ROOM_OFFSET_Y);
    ctx.save();
    ctx.translate(ROOM_OFFSET_X + ROOM_INNER_W, ROOM_OFFSET_Y);
    ctx.scale(-1, 1);
    ctx.drawImage(decor, 0, 0);
    ctx.restore();
    ctx.save();
    ctx.translate(ROOM_OFFSET_X, ROOM_OFFSET_Y + ROOM_INNER_H);
    ctx.scale(1, -1);
    ctx.drawImage(decor, 0, 0);
    ctx.restore();
    ctx.save();
    ctx.translate(ROOM_OFFSET_X + ROOM_INNER_W, ROOM_OFFSET_Y + ROOM_INNER_H);
    ctx.scale(-1, -1);
    ctx.drawImage(decor, 0, 0);
    ctx.restore();

    // Variant-themed royal carpet + stepped Throne Dais in Depth VIII!
    if (floorLevel === 8) {
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      const clothDark = biome.clothDark ?? '#47111e';
      const clothMid = biome.clothMid ?? '#781d30';

      // Grand royal carpet runner across the Throne Chamber
      ctx.fillStyle = biome.ink;
      ctx.fillRect(cx - 148, cy - 42, 296, 84);
      ctx.fillStyle = clothDark;
      ctx.fillRect(cx - 146, cy - 40, 292, 80);
      ctx.fillStyle = clothMid;
      ctx.fillRect(cx - 138, cy - 32, 276, 64);
      ctx.strokeStyle = biome.accentBright;
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 142.5, cy - 36.5, 285, 73);
      ctx.strokeStyle = biome.accentMid;
      ctx.strokeRect(cx - 137.5, cy - 31.5, 275, 63);

      // Ornate imperial diamond medallion woven into center of carpet
      ctx.fillStyle = biome.accentMid;
      for (let d = 0; d < 18; d++) {
        ctx.fillRect(cx - d, cy - 18 + d, 1, 1);
        ctx.fillRect(cx + d, cy - 18 + d, 1, 1);
        ctx.fillRect(cx - d, cy + 18 - d, 1, 1);
        ctx.fillRect(cx + d, cy + 18 - d, 1, 1);
      }
    }

    ctx.drawImage(tileset.wallFrame, ROOM_OFFSET_X - WALL_THICK_X, ROOM_OFFSET_Y - WALL_THICK_Y);

    // Depth VIII Raised Stepped Throne Dais & Carved Sovereign Seat centered against North Wall!
    if (floorLevel === 8) {
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const clothMid = biome.clothMid ?? '#781d30';
      const dx = cx;
      const dy = ROOM_OFFSET_Y + 24;
      // Stepped stone dais extending onto floor
      ctx.fillStyle = biome.ink;
      ctx.fillRect(dx - 38, dy - 12, 76, 32);
      ctx.fillStyle = biome.wallDark;
      ctx.fillRect(dx - 36, dy - 10, 72, 28);
      ctx.fillStyle = biome.wallMid;
      ctx.fillRect(dx - 34, dy - 10, 68, 3);
      ctx.fillStyle = biome.accentMid;
      ctx.fillRect(dx - 32, dy + 14, 64, 2);
      // Tall spiked Imperial Throne Chair Silhouette standing proudly against North Wall!
      ctx.fillStyle = biome.ink;
      ctx.fillRect(dx - 18, dy - 26, 36, 30);
      ctx.fillRect(dx - 13, dy - 32, 6, 8);
      ctx.fillRect(dx - 3, dy - 36, 6, 12);
      ctx.fillRect(dx + 7, dy - 32, 6, 8);
      ctx.fillStyle = biome.wallLight;
      ctx.fillRect(dx - 16, dy - 24, 3, 26);
      ctx.fillRect(dx + 13, dy - 24, 3, 26);
      ctx.fillStyle = clothMid;
      ctx.fillRect(dx - 12, dy - 22, 24, 22);
      ctx.fillStyle = biome.accentBright;
      ctx.fillRect(dx - 2, dy - 33, 4, 8);
      ctx.fillRect(dx - 10, dy - 14, 20, 2);
      // Tiny carved Eye Crest atop the Throne backrest
      ctx.fillStyle = biome.ink;
      ctx.fillRect(dx - 5, dy - 19, 10, 4);
      ctx.fillStyle = wallEyesUsurped ? '#ff3849' : (biome.eyeGlow ?? biome.torchMid);
      ctx.fillRect(dx - 4, dy - 18, 8, 2);
      ctx.fillStyle = biome.torchCore;
      ctx.fillRect(dx - 1, dy - 18, 2, 2);
    }

    // Depth VIII Tracking North-Wall Relief Eyes (turn menacing crimson once Xanathos usurps the room!)
    if (floorLevel === 8) {
      const eyeXs = [
        ROOM_OFFSET_X + 32 + 8,
        ROOM_OFFSET_X + 132 + 8,
        ROOM_OFFSET_X + ROOM_INNER_W - 148 + 8,
        ROOM_OFFSET_X + ROOM_INNER_W - 48 + 8,
      ];
      const eyeY = ROOM_OFFSET_Y - WALL_THICK_Y + 17 + 10;
      const irisCol = wallEyesUsurped ? '#ff3849' : (biome.eyeGlow ?? biome.torchMid);
      const coreCol = wallEyesUsurped ? '#fff0a8' : biome.torchCore;
      for (const ex of eyeXs) {
        const ang = Math.atan2(wallEyeTargetY - eyeY, wallEyeTargetX - ex);
        const px = Math.round(ex + Math.cos(ang) * 3);
        const py = Math.round(eyeY + Math.sin(ang) * 1);
        ctx.fillStyle = irisCol;
        ctx.fillRect(px - 2, py - 1, 4, 3);
        ctx.fillStyle = coreCol;
        ctx.fillRect(px - 1, py - 1, 2, 2);
        ctx.fillStyle = biome.ink;
        ctx.fillRect(px, py, 1, 2);
      }
    }

    // Animated iron sconces + stepped Bayer-dithered torchlight halos!
    const sconceFrame = tileset.sconces[Math.floor(t * 9) % tileset.sconces.length];
    const halo = tileset.torchHalos[Math.floor(t * 7) % tileset.torchHalos.length];
    const halfHalo = Math.floor(halo.width / 2);
    const sconcePts: [number, number][] = [
      [ROOM_OFFSET_X + 78, ROOM_OFFSET_Y - 22],
      [ROOM_OFFSET_X + ROOM_INNER_W - 92, ROOM_OFFSET_Y - 22],
      [ROOM_OFFSET_X + 78, ROOM_OFFSET_Y + ROOM_INNER_H + 8],
      [ROOM_OFFSET_X + ROOM_INNER_W - 92, ROOM_OFFSET_Y + ROOM_INNER_H + 8],
    ];
    for (const [sx, sy] of sconcePts) {
      ctx.drawImage(sconceFrame, sx, sy);
    }
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.globalCompositeOperation = 'lighter';
    for (const [sx, sy] of sconcePts) {
      ctx.drawImage(halo, sx + 7 - halfHalo, sy + 7 - halfHalo);
    }
    ctx.restore();

    // Subtle floating biome motes inside the chamber!
    ctx.save();
    for (let i = 0; i < 12; i++) {
      const mx = ROOM_OFFSET_X + 20 + ((i * 53 + Math.round(Math.sin(t * 0.9 + i * 1.7) * 12)) % (ROOM_INNER_W - 40));
      const my =
        ROOM_OFFSET_Y +
        14 +
        ((((i * 31) - Math.floor(t * 10)) % (ROOM_INNER_H - 28) + (ROOM_INNER_H - 28)) % (ROOM_INNER_H - 28));
      ctx.globalAlpha = 0.25 + 0.25 * (0.5 + 0.5 * Math.sin(t * 2.5 + i));
      ctx.fillStyle = i % 2 === 0 ? (biome.eyeGlow ?? biome.moteColor) : biome.accentBright;
      ctx.fillRect(mx, my, i % 3 === 0 ? 2 : 1, 1);
    }
    ctx.restore();
  }

  private renderThroneSequence(ctx: CanvasRenderingContext2D, t: number): void {
    const items = getItemAtlas();
    const tileset8 = getBiomeTileset(8, this.variantId);
    const biome8 = getBiome(8, this.variantId);
    const cfg = VARIANT_CONFIG[this.variantId];

    // Beholder position & animation across Beats 1 -> 3
    let bx = 320;
    let by = 180 + Math.round(Math.sin(t * 3.0) * 3);
    let lookX = Math.sin(t * 1.1) * 1.8;
    let lookY = 0;
    let roaring = false;
    let dazed = false;
    let fallScale = 1;

    if (t >= 2.65 && t < 3.4) {
      // Brief proud celebratory flex during Beat 1!
      by -= Math.round(Math.sin(((t - 2.65) / 0.75) * Math.PI) * 5);
      roaring = true;
    } else if (t >= 4.7 && t < XAN_LAND) {
      // Ominous foreshadowing — snaps gaze right as Xanathos's shadow falls!
      lookX = 2.5;
      lookY = -0.5;
    } else if (t >= XAN_LAND && t < CHASM_OPEN) {
      const knockT = clamp((t - XAN_LAND) / 0.42, 0, 1);
      bx = Math.round(lerp(320, 216, 1 - Math.pow(1 - knockT, 3)));
      lookX = 2.5;
      if (t >= DUEL_START - 0.3 && t <= DUEL_END + 0.2) roaring = true;
      if (t >= LASER_FIRE && t < CHASM_OPEN) {
        dazed = true;
        roaring = true;
        bx += Math.round(Math.sin(t * 58) * 3);
        by += Math.round(Math.cos(t * 48) * 2);
      }
    } else if (t >= CHASM_OPEN) {
      const dropT = clamp((t - CHASM_OPEN) / (SHAFT_START - CHASM_OPEN), 0, 1);
      bx = 216;
      by = Math.round(lerp(180, 206, dropT * dropT));
      fallScale = Math.max(0.14, 1 - dropT * 0.86);
      dazed = true;
      roaring = true;
    }

    const wallTargetX = t >= XAN_LAND ? 444 : bx;
    const wallTargetY = t >= XAN_LAND ? 174 : by;
    this.drawRoomBackdrop(ctx, 8, t, wallTargetX, wallTargetY, t >= BEAT2_START);

    // Fluted Throne Pillars framing the grand chamber
    ctx.drawImage(tileset8.pillar, ROOM_OFFSET_X + 18, ROOM_OFFSET_Y + 14);
    ctx.drawImage(tileset8.pillar, ROOM_OFFSET_X + ROOM_INNER_W - 50, ROOM_OFFSET_Y + 14);
    ctx.drawImage(tileset8.pillar, ROOM_OFFSET_X + 18, ROOM_OFFSET_Y + ROOM_INNER_H - 46);
    ctx.drawImage(tileset8.pillar, ROOM_OFFSET_X + ROOM_INNER_W - 50, ROOM_OFFSET_Y + ROOM_INNER_H - 46);

    // Variant-specific throne room flair props!
    if (cfg.propKind === 'braziers') {
      const br = getBiomeTileset(1).brazier[Math.floor(t * 8) % 2];
      ctx.drawImage(br, ROOM_OFFSET_X + 64, ROOM_OFFSET_Y + 28);
      ctx.drawImage(br, ROOM_OFFSET_X + ROOM_INNER_W - 96, ROOM_OFFSET_Y + 28);
      ctx.drawImage(tileset8.barrel, ROOM_OFFSET_X + 66, ROOM_OFFSET_Y + 148);
      ctx.drawImage(tileset8.barrel, ROOM_OFFSET_X + ROOM_INNER_W - 98, ROOM_OFFSET_Y + 148);
    } else if (cfg.propKind === 'prisms') {
      const pr = getBiomeTileset(5).prismPillar;
      ctx.drawImage(pr, ROOM_OFFSET_X + 64, ROOM_OFFSET_Y + 24);
      ctx.drawImage(pr, ROOM_OFFSET_X + ROOM_INNER_W - 96, ROOM_OFFSET_Y + 24);
      // Soft diagonal prismatic sheen shafts
      ctx.save();
      ctx.globalAlpha = 0.12 + 0.06 * Math.sin(t * 3.5);
      ctx.strokeStyle = '#99f5ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ROOM_OFFSET_X + 80, ROOM_OFFSET_Y + 38);
      ctx.lineTo(320, 180);
      ctx.lineTo(ROOM_OFFSET_X + ROOM_INNER_W - 80, ROOM_OFFSET_Y + 38);
      ctx.stroke();
      ctx.restore();
    } else if (cfg.propKind === 'clockwork') {
      // Chronarch: Rotating giant brass astrolabe clockface etched across the Throne floor!
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#ffe382';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(320, 182, 58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#5ee6d0';
      ctx.beginPath();
      ctx.arc(320, 182, 46, 0, Math.PI * 2);
      ctx.stroke();
      for (let h = 0; h < 12; h++) {
        const a = (h / 12) * Math.PI * 2 + t * 0.25;
        ctx.beginPath();
        ctx.moveTo(320 + Math.cos(a) * 48, 182 + Math.sin(a) * 48);
        ctx.lineTo(320 + Math.cos(a) * 58, 182 + Math.sin(a) * 58);
        ctx.stroke();
      }
      // Rotating brass clock hand
      const handA = t * 1.1;
      ctx.strokeStyle = '#ffe382';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(320, 182);
      ctx.lineTo(320 + Math.cos(handA) * 44, 182 + Math.sin(handA) * 44);
      ctx.stroke();
      ctx.restore();
    } else if (cfg.propKind === 'runes' || cfg.propKind === 'spectral') {
      const ringCol = cfg.propKind === 'runes' ? '#66f0a8' : '#d28aff';
      ctx.save();
      ctx.strokeStyle = ringCol;
      ctx.globalAlpha = 0.45 + 0.2 * Math.sin(t * 3.5);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(320, 182, 56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(320, 182, 44, 0, Math.PI * 2);
      ctx.stroke();
      // 4 slow orbiting arcane runes / spectral wisps
      for (let i = 0; i < 4; i++) {
        const a = t * 1.1 + (i * Math.PI) / 2;
        const rx = Math.round(320 + Math.cos(a) * 56);
        const ry = Math.round(182 + Math.sin(a) * 56);
        drawDisc(ctx, rx, ry, 2, ringCol);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(rx, ry, 1, 1);
      }
      ctx.restore();
    } else {
      // Classic Oculus imperial treasure hoard + gilded lockbox!
      const tooth = items.pickups.tooth[Math.floor(t * 4) % 2];
      for (const [gx, gy] of [
        [244, 206],
        [258, 214],
        [272, 208],
        [366, 210],
        [380, 202],
      ]) {
        ctx.drawImage(tooth, gx, gy);
      }
      ctx.drawImage(items.chests.gildedClosed, ROOM_OFFSET_X + 64, ROOM_OFFSET_Y + 34);
      ctx.drawImage(items.chests.gildedClosed, ROOM_OFFSET_X + ROOM_INNER_W - 92, ROOM_OFFSET_Y + 34);
    }

    // Looming foreshadowing shadow on the right before Xanathos slams down (4.7s..5.85s)
    if (t >= 4.7 && t < XAN_LAND) {
      const shProg = clamp((t - 4.7) / (XAN_LAND - 4.7), 0, 1);
      const sr = Math.round(6 + shProg * 28);
      ctx.save();
      ctx.globalAlpha = 0.25 + shProg * 0.45;
      ctx.fillStyle = '#050208';
      ctx.beginPath();
      ctx.ellipse(444, 208, sr, Math.max(3, Math.round(sr * 0.34)), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Cracked floor crater beneath Xanathos after impact
    if (t >= XAN_LAND) {
      ctx.save();
      ctx.strokeStyle = biome8.ink;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + 0.3;
        ctx.beginPath();
        ctx.moveTo(444 + Math.cos(a) * 10, 206 + Math.sin(a) * 5);
        ctx.lineTo(444 + Math.cos(a) * 32, 206 + Math.sin(a) * 14);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Blasted chasm pit under Beholder after 14.55s!
    if (t >= CHASM_OPEN) {
      const openProg = clamp((t - CHASM_OPEN) / 0.24, 0, 1);
      const pr = Math.round(30 * openProg);
      ctx.fillStyle = '#05030a';
      ctx.beginPath();
      ctx.ellipse(216, 204, pr + 7, pr, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff4757';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Ground shadow under Beholder
    if (fallScale > 0.4) {
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.fillRect(bx - 16, 206, 32, 5);
    }

    // Draw player's Beholder (with remaining unsevered eye-stalks!)
    ctx.save();
    if (fallScale < 0.99) {
      ctx.translate(bx, by);
      ctx.rotate((t - CHASM_OPEN) * 14);
      ctx.scale(fallScale, fallScale);
      this.drawCutsceneBeholder(ctx, 0, 0, t, lookX, lookY, roaring, dazed, false);
    } else {
      this.drawCutsceneBeholder(ctx, bx, by, t, lookX, lookY, roaring, dazed, !this.crown.detached);
    }
    ctx.restore();

    // Draw detached tumbling Gold Tyrant Crown
    if (this.crown.detached) {
      ctx.save();
      ctx.translate(Math.round(this.crown.x), Math.round(this.crown.y));
      ctx.rotate(this.crown.rot);
      this.drawTinyGoldCrown(ctx, 0, 0);
      ctx.restore();
    }

    // Draw scattered bouncing severed Eye Orbs!
    for (const orb of this.flyingOrbs) {
      const spr = items.eyeOrbs[orb.eyeId];
      ctx.drawImage(spr, Math.round(orb.x - 8), Math.round(orb.y - 8));
    }

    // Draw Xanathos descending & hovering menacingly WITH ALL 6 WRITHING TENTACLES from 5.5s onward!
    if (t >= BEAT2_START + 0.1) {
      const dropProg = clamp((t - (BEAT2_START + 0.1)) / (XAN_LAND - (BEAT2_START + 0.1)), 0, 1);
      const xx = 444;
      const xy = Math.round(lerp(-52, 174, dropProg * dropProg)) + Math.round(Math.sin(t * 3.4) * 3);
      const enemyArt = getEnemyAtlas();
      const isCharging = t >= BEAT3_START && t < LASER_FIRE;
      const isBeaming = t >= LASER_FIRE && t <= LASER_END;
      const chargeGlow = isCharging
        ? clamp((t - BEAT3_START) / (LASER_FIRE - BEAT3_START), 0, 1)
        : isBeaming
          ? 1
          : 0;
      const xanFrame = isCharging || isBeaming ? 1 : Math.floor(t * 3.6) % 2;
      const xanSpr = enemyArt.bosses.boss_xanathos_flesh[xanFrame];

      // Shadow beneath Xanathos
      ctx.fillStyle = 'rgba(0,0,0,0.58)';
      ctx.fillRect(xx - 24, 206, 48, 6);

      // Glowing crimson ward barrier blocking player's frantic volley!
      if (t >= DUEL_START - 0.1 && t <= DUEL_END + 0.2) {
        ctx.save();
        ctx.strokeStyle = Math.floor(t * 20) % 2 === 0 ? '#ff4757' : '#ffe066';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(xx - 10, xy, 38, Math.PI * 0.6, Math.PI * 1.4);
        ctx.stroke();
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = '#ff3849';
        ctx.beginPath();
        ctx.arc(xx - 10, xy, 36, Math.PI * 0.62, Math.PI * 1.38);
        ctx.fill();
        ctx.restore();
      }

      // 1. Xanathos's 4 back writhing armored crimson boss tentacles!
      drawXanathosTentacles(ctx, xx, xy - 2, t, 1, 'back', 1, chargeGlow);

      // 2. Xanathos's sculpted 56x56 tyrant body sprite!
      ctx.drawImage(xanSpr, xx - Math.floor(xanSpr.width / 2), xy - Math.floor(xanSpr.height / 2));

      // 3. Xanathos's 2 front flanking writhing boss tentacles!
      drawXanathosTentacles(ctx, xx, xy - 2, t, 1, 'front', 1, chargeGlow);

      // Charging laser gather rings (11.2s..12.25s)
      if (isCharging) {
        const ch = (t - BEAT3_START) / (LASER_FIRE - BEAT3_START);
        ctx.save();
        ctx.strokeStyle = Math.floor(t * 24) % 2 === 0 ? '#ffffff' : '#ff2945';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(xx - 4, xy - 4, Math.max(4, Math.round((1 - ch) * 44)), 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffe880';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(xx - 4, xy - 4, Math.max(2, Math.round((1 - ch * 0.7) * 26)), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Colossal Crimson Tyrant Beam sweeping across Beholder (12.25s..14.35s)!
      if (isBeaming) {
        const sweepY = 176 + Math.sin((t - LASER_FIRE) * 11) * 16;
        drawStylizedBeam(
          ctx,
          {
            x1: xx - 6,
            y1: xy - 4,
            x2: ROOM_OFFSET_X + 6,
            y2: sweepY,
            color: '#ff2945',
            coreColor: '#fff5c4',
            width: 12,
            life: 1,
            maxLife: 1,
            hostile: true,
          },
          t,
          true,
          1,
        );
      }
    }

    // Draw brief stalk counter-beams deflected by Xanathos's barrier
    for (const mb of this.miniBeams) {
      drawStylizedBeam(
        ctx,
        {
          x1: mb.x1,
          y1: mb.y1,
          x2: mb.x2,
          y2: mb.y2,
          color: mb.color,
          coreColor: '#ffffff',
          width: 4,
          life: mb.life,
          maxLife: mb.maxLife,
        },
        t,
        false,
        0.9,
      );
    }

    // Draw player counter-volley bolts
    for (const b of this.bolts) {
      drawDisc(ctx, b.x, b.y, 4, INK);
      drawDisc(ctx, b.x, b.y, 3, b.color);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(b.x) - 1, Math.round(b.y) - 1, 2, 2);
    }
  }

  private renderFallingShaft(ctx: CanvasRenderingContext2D, st: number): void {
    const shaftDuration = BEAT4_START - SHAFT_START; // 2.45s
    const prog = clamp(st / shaftDuration, 0, 1);

    // Chasm masonry transitions through passing depths (Astral Indigo -> Glacial Blue -> Forge Ash -> Catacomb Slate)
    const wallShades = [
      { dark: '#192040', edge: '#405082', label: 'DEPTH VII' },
      { dark: '#1b314d', edge: '#457199', label: 'DEPTH V' },
      { dark: '#2c1c3d', edge: '#624178', label: 'DEPTH III' },
      { dark: '#262033', edge: '#564d61', label: 'DEPTH I' },
    ];
    const dIdx = Math.min(wallShades.length - 1, Math.floor(prog * wallShades.length));
    const shade = wallShades[dIdx];

    const scrollY = (st * 400) % 32;
    ctx.fillStyle = '#080510';
    ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);

    // Side chasm brick walls racing UPWARD!
    for (let y = -32; y < VIRTUAL_H + 32; y += 32) {
      const dy = Math.round(y - scrollY);
      ctx.fillStyle = shade.dark;
      ctx.fillRect(0, dy, 172, 31);
      ctx.fillRect(VIRTUAL_W - 172, dy, 172, 31);
      ctx.fillStyle = shade.edge;
      ctx.fillRect(156, dy, 16, 30);
      ctx.fillRect(VIRTUAL_W - 172, dy, 16, 30);
      ctx.fillStyle = '#0b0812';
      ctx.fillRect(0, dy + 31, 172, 1);
      ctx.fillRect(VIRTUAL_W - 172, dy + 31, 172, 1);
    }

    // Vertical wind speed streaks
    ctx.fillStyle = 'rgba(215, 200, 245, 0.34)';
    for (let i = 0; i < 18; i++) {
      const lx = 184 + ((i * 37) % 272);
      const ly = Math.round((((i * 53) - st * (360 + (i % 4) * 90)) % VIRTUAL_H + VIRTUAL_H) % VIRTUAL_H);
      ctx.fillRect(lx, ly, 1, 18 + (i % 3) * 8);
    }

    // Depth marker banners rushing past upward!
    const localProgress = (prog * wallShades.length) % 1;
    const localY = VIRTUAL_H + 10 - localProgress * (VIRTUAL_H + 50);
    ctx.save();
    ctx.globalAlpha = 0.62;
    drawPixelText(ctx, shade.label, 320, Math.round(localY), '#cfc2e6', 2, 'center', INK);
    ctx.restore();

    // Loose severed eye-orbs tumbling alongside you!
    const items = getItemAtlas();
    const cfg = VARIANT_CONFIG[this.variantId];
    for (let i = 0; i < 4; i++) {
      const ox = 232 + i * 58 + Math.sin(st * 6.5 + i * 2) * 16;
      const oy = 96 + ((i * 59 + st * 44) % 168);
      ctx.drawImage(items.eyeOrbs[cfg.crownEyes[i]], Math.round(ox), Math.round(oy));
    }

    // Tumbling dizzy Beholder spinning downward with only surviving stalk(s)!
    const bx = 320 + Math.round(Math.sin(st * 9.5) * 14);
    const by = 178 + Math.round(Math.cos(st * 7.5) * 6);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(st * 10);
    this.drawCutsceneBeholder(ctx, 0, 0, this.time, 0, 0, true, true, false);
    ctx.restore();
  }

  private renderCatacombLanding(ctx: CanvasRenderingContext2D, lt: number): void {
    this.drawRoomBackdrop(ctx, 1, this.time);

    // Corner catacomb urns & dusty crater marks for extra scene depth!
    const tileset1 = getBiomeTileset(1);
    ctx.drawImage(tileset1.urns[0], ROOM_OFFSET_X + 34, ROOM_OFFSET_Y + 30);
    ctx.drawImage(tileset1.urns[1], ROOM_OFFSET_X + ROOM_INNER_W - 64, ROOM_OFFSET_Y + 30);
    ctx.drawImage(tileset1.urns[1], ROOM_OFFSET_X + 34, ROOM_OFFSET_Y + ROOM_INNER_H - 60);
    ctx.drawImage(tileset1.urns[0], ROOM_OFFSET_X + ROOM_INNER_W - 64, ROOM_OFFSET_Y + ROOM_INNER_H - 60);

    // Impact crater scuff on flagstones
    ctx.save();
    ctx.strokeStyle = '#140f1c';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
      const a = i * 1.25 + 0.2;
      ctx.beginPath();
      ctx.moveTo(320 + Math.cos(a) * 8, 206 + Math.sin(a) * 4);
      ctx.lineTo(320 + Math.cos(a) * 26, 206 + Math.sin(a) * 11);
      ctx.stroke();
    }
    ctx.restore();

    // Comic squash on impact (0..0.38s) -> dizzy orbit & shake dust off (0.38..1.65s) -> rise fiercely with golden eye glint!
    const bx = 320;
    let by = 198;
    let scaleX = 1;
    let scaleY = 1;
    let dazed = false;
    let fierce = false;

    if (lt < 0.38) {
      const p = lt / 0.38;
      scaleX = lerp(1.36, 1.0, p);
      scaleY = lerp(0.64, 1.0, p);
      dazed = true;
    } else if (lt < 1.65) {
      by = 196;
      dazed = true;
      if (lt > 1.05) {
        // Brisk dust-shake!
        scaleX = 1 + Math.sin(lt * 34) * 0.07;
      }
    } else {
      // Rises smoothly into defiant battle hover!
      const rise = clamp((lt - 1.65) / 0.65, 0, 1);
      by = Math.round(lerp(196, 178, rise)) + Math.round(Math.sin(lt * 3.5) * 2.5);
      fierce = lt >= 2.35;
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.fillRect(bx - 16, 208, 32, 5);

    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(scaleX, scaleY);
    this.drawCutsceneBeholder(ctx, 0, 0, this.time, 0, 0, fierce && lt < 3.15, dazed, false);
    ctx.restore();

    // Orbiting comic dizzy stars while dazed (0.25s..1.45s)!
    if (lt >= 0.25 && lt < 1.45) {
      for (let i = 0; i < 3; i++) {
        const a = lt * 6.5 + (i * Math.PI * 2) / 3;
        const dx = Math.round(bx + Math.cos(a) * 18);
        const dy = Math.round(by - 20 + Math.sin(a) * 5);
        ctx.fillStyle = '#ffe873';
        ctx.fillRect(dx - 1, dy, 3, 1);
        ctx.fillRect(dx, dy - 1, 1, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(dx, dy, 1, 1);
      }
    }

    // Classic 16-bit 4-point determination glint star on the Beholder's central eye!
    if (lt >= 2.35 && lt <= 3.45) {
      const gp = (lt - 2.35) / 1.1;
      const gSize = Math.round(Math.sin(gp * Math.PI) * 16);
      if (gSize > 1) {
        const gx = bx + 2;
        const gy = by - 4;
        const accent = VARIANT_BY_ID[this.variantId].accentColor;
        ctx.fillStyle = accent;
        ctx.fillRect(gx - gSize, gy - 1, gSize * 2 + 1, 3);
        ctx.fillRect(gx - 1, gy - gSize, 3, gSize * 2 + 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(gx - Math.floor(gSize * 0.7), gy, Math.floor(gSize * 1.4) + 1, 1);
        ctx.fillRect(gx, gy - Math.floor(gSize * 0.7), 1, Math.floor(gSize * 1.4) + 1);
      }
    }
  }

  private drawCutsceneBeholder(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    t: number,
    lookX: number,
    lookY: number,
    roaring: boolean,
    dazed: boolean,
    wearTyrantCrown: boolean,
  ): void {
    const art = getBeholderArt();
    const variant = VARIANT_BY_ID[this.variantId];
    const vVis = VARIANT_VISUALS[this.variantId];
    const cfg = VARIANT_CONFIG[this.variantId];
    const lensCol = CENTRAL_LENSES[variant.startingLens].color;
    const stalkAngles = [-2.55, -2.18, -1.78, -1.36, -0.96, -0.58, 0.16, 2.98];

    const drawStalk = (idx: number) => {
      if (this.severedStalks.has(idx)) {
        // Tiny smoked stub where stalk was blasted off!
        const a = stalkAngles[idx];
        const sx = Math.round(cx + Math.cos(a) * 14);
        const sy = Math.round(cy - 2 + Math.sin(a) * 13);
        drawDisc(ctx, sx, sy, 2, INK);
        drawDisc(ctx, sx, sy, 1, '#5e4652');
        return;
      }
      const baseA = stalkAngles[idx];
      const sway = Math.sin(t * (dazed ? 14 : 3.2) + idx * 1.15) * (dazed ? 0.34 : 0.18);
      const a = baseA + sway;
      const reach = idx < 6 ? 26 : 23;
      const x0 = cx + Math.cos(baseA) * 12;
      const y0 = cy - 2 + Math.sin(baseA) * 11;
      const x1 = cx + Math.cos(a + 0.14) * (reach * 0.62);
      const y1 = cy - 4 + Math.sin(a + 0.14) * (reach * 0.62);
      const x2 = cx + Math.cos(a - 0.08) * reach;
      const y2 = cy - 4 + Math.sin(a - 0.08) * reach;

      for (let s = 0; s <= 5; s++) {
        const u = s / 5;
        const inv = 1 - u;
        const sx = inv * inv * x0 + 2 * inv * u * x1 + u * u * x2;
        const sy = inv * inv * y0 + 2 * inv * u * y1 + u * u * y2;
        drawDisc(ctx, sx, sy, 2.3 - u * 0.7 + 1, INK);
      }
      for (let s = 0; s <= 5; s++) {
        const u = s / 5;
        const inv = 1 - u;
        const sx = inv * inv * x0 + 2 * inv * u * x1 + u * u * x2;
        const sy = inv * inv * y0 + 2 * inv * u * y1 + u * u * y2;
        drawDisc(ctx, sx, sy, 2.3 - u * 0.7, s % 2 === 0 ? vVis.stalkDark : vVis.stalkMid);
      }
      const eyeId = cfg.crownEyes[idx % cfg.crownEyes.length];
      ctx.drawImage(art.eyeCups[eyeId], Math.round(x2) - 4, Math.round(y2) - 4);
    };

    for (let i = 0; i < 6; i++) drawStalk(i);

    const bodies = art.bodiesByVariant[this.variantId] ?? art.bodies;
    const bx = Math.round(cx - 17);
    const by = Math.round(cy - 17);
    ctx.drawImage(roaring ? bodies.roar : bodies.idle, bx, by);

    // Central eye (squints when dazed, otherwise tracks cleanly!)
    drawVariantCentralEye(
      ctx,
      this.variantId,
      bx + 17,
      by + 13,
      Math.round(lookX),
      Math.round(lookY),
      lensCol,
      false,
      dazed && Math.floor(t * 16) % 2 === 0,
      roaring,
      false,
      false,
      t,
    );

    if (wearTyrantCrown) {
      this.drawTinyGoldCrown(ctx, cx, by - 2);
    }

    drawStalk(6);
    drawStalk(7);
  }

  private drawTinyGoldCrown(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
    const x = Math.round(cx - 7);
    const y = Math.round(cy - 4);
    ctx.fillStyle = INK;
    ctx.fillRect(x - 1, y, 16, 8);
    ctx.fillStyle = '#e8b63d';
    ctx.fillRect(x, y + 3, 14, 4);
    ctx.fillRect(x, y + 1, 3, 3);
    ctx.fillRect(x + 5, y, 4, 4);
    ctx.fillRect(x + 11, y + 1, 3, 3);
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(x + 1, y + 1, 1, 2);
    ctx.fillRect(x + 6, y + 1, 2, 2);
    ctx.fillStyle = '#ff3849';
    ctx.fillRect(x + 6, y + 4, 2, 2);
  }

  private renderLetterboxUI(ctx: CanvasRenderingContext2D, t: number): void {
    const cfg = VARIANT_CONFIG[this.variantId];
    const variant = VARIANT_BY_ID[this.variantId];

    // Cinema top & bottom dark obsidian letterbox frames with fine tarnished brass pinstripe
    ctx.fillStyle = '#07040d';
    ctx.fillRect(0, 0, VIRTUAL_W, 30);
    ctx.fillRect(0, VIRTUAL_H - 42, VIRTUAL_W, 42);
    ctx.fillStyle = '#6e5329';
    ctx.fillRect(0, 30, VIRTUAL_W, 1);
    ctx.fillRect(0, VIRTUAL_H - 42, VIRTUAL_W, 1);

    // Dithered subtle vignette along frame edges
    for (let x = 0; x < VIRTUAL_W; x += 2) {
      if (bayerThreshold(x >> 1, 0) < 0.45) {
        ctx.fillStyle = '#07040d';
        ctx.fillRect(x, 31, 2, 2);
        ctx.fillRect(x, VIRTUAL_H - 44, 2, 2);
      }
    }

    // Active Beat Caption with crisp typewriter reveal & generous reading linger!
    let caption = '';
    let beatStart = 0;
    let beatIdx = 0;
    let captionColor = '#fff0c2';

    if (t < BEAT2_START) {
      caption = cfg.openingCaption;
      beatStart = 0.25;
      beatIdx = 0;
      captionColor = '#ffe89c';
    } else if (t < BEAT3_START) {
      caption = '...UNTIL XANATHOS SHATTERED YOUR THRONE.';
      beatStart = BEAT2_START + 0.25;
      beatIdx = 1;
      captionColor = '#ff7888';
    } else if (t < BEAT4_START) {
      caption = 'STRIPPED OF YOUR EYES. CAST TO THE DROWNED TIP OF BLACK LOCH.';
      beatStart = BEAT3_START + 0.25;
      beatIdx = 2;
      captionColor = '#dfa6ff';
    } else {
      caption = 'ASCEND THE HANGING SPIRE. TAKE BACK EVERYTHING.';
      beatStart = BEAT4_START + 0.25;
      beatIdx = 3;
      captionColor = '#ffe89c';
    }

    const chars = Math.max(0, Math.floor((t - beatStart) * 44));
    const shown = caption.slice(0, chars);
    if (shown) {
      drawPixelText(ctx, shown, VIRTUAL_W / 2, VIRTUAL_H - 28, captionColor, 1, 'center', INK);
    }

    // Subtle 4-beat retro diamond progress pips centered below the caption
    for (let i = 0; i < 4; i++) {
      const px = Math.round(VIRTUAL_W / 2 - 15 + i * 10);
      const py = VIRTUAL_H - 10;
      ctx.fillStyle = i === beatIdx ? variant.accentColor : i < beatIdx ? '#8a7a52' : '#332945';
      ctx.fillRect(px, py - 1, 2, 3);
      ctx.fillRect(px - 1, py, 4, 1);
    }

    // Clean unobtrusive [ESC] SKIP cue in top-right letterbox bar
    const pulse = Math.sin(t * 4.5) > -0.35;
    drawPixelText(ctx, '[ESC] SKIP', VIRTUAL_W - 14, 11, pulse ? '#e8d8b0' : '#8a7e9e', 1, 'right', INK);

    // Subtle variant nameplate in top-left letterbox bar
    drawPixelText(ctx, variant.name, 14, 11, variant.accentColor, 1, 'left', INK);
  }
}
