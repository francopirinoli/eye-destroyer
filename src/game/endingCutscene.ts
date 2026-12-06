import { drawVariantCentralEye, getBeholderArt, VARIANT_VISUALS } from '../art/beholderArt';
import { getItemAtlas } from '../art/items';
import { getMinionFrame } from '../art/minionsArt';
import { getBiome } from '../art/palette';
import { drawPixelText } from '../art/pixelFont';
import { bayerThreshold, getBiomeTileset } from '../art/tileset';
import { drawStylizedBeam } from '../art/vfx';
import { CENTRAL_LENSES } from '../content/eyes';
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
export const ENDING_DURATION = 11.4;
const BEAT2_START = 3.5;
const BEAT3_START = 7.4;
const FADE_OUT_START = 10.6;

export interface EndingVariantScript {
  title: string;
  crownEyes: EyeId[];
  captions: [string, string, string];
  accent: string;
  secondary: string;
}

export const ENDING_SCRIPTS: Record<BeholderVariantId, EndingVariantScript> = {
  oculus: {
    title: 'THE IMPERIAL REIGN RESTORED',
    crownEyes: ['amber', 'cinder', 'rime', 'tempest', 'void', 'sovereign', 'bile', 'mirror'],
    captions: [
      'THE USURPER XANATHOS LIES SHATTERED BEFORE YOUR OBSIDIAN DAIS.',
      'EIGHT STALKS. ONE IMPERIAL CROWN. EVERY DEPTH BOWS ANEW.',
      'LONG LIVE OCULUS — SOVEREIGN OF THE FIRST EYE.',
    ],
    accent: '#ffe066',
    secondary: '#ff596c',
  },
  cindermaw: {
    title: 'CALDERA OF THE PYRE TYRANT',
    crownEyes: ['cinder', 'mortar', 'nova', 'cinder_mine', 'cinder', 'mortar', 'nova', 'sovereign'],
    captions: [
      'ASHES TO ASHES. EVEN THE UNDYING TYRANT MELTS IN YOUR FURNACE.',
      'THE CITADEL CRACKS OPEN — A CALDERA BORN OF LIVING FIRE!',
      'CINDERMAW REIGNS ABOVE A SEA OF ETERNAL PYROCLASM.',
    ],
    accent: '#ff8533',
    secondary: '#ffe066',
  },
  oracle: {
    title: 'THE ALL-SEEING HIVEMIND',
    crownEyes: ['hive', 'enthrall', 'parasite', 'spore', 'hive', 'enthrall', 'chronos', 'ossuary'],
    captions: [
      'XANATHOS SAW ONLY HIMSELF. YOU SAW EVERY THREAD OF FATE.',
      'YOUR BROOD WEAVES THE CITADEL INTO ONE LIVING HIVEMIND.',
      'THROUGH A THOUSAND GAZES, THE BLIND ORACLE SEES FOREVER.',
    ],
    accent: '#6ef5a8',
    secondary: '#ff85d4',
  },
  prism_weaver: {
    title: 'CATHEDRAL OF INFINITE LIGHT',
    crownEyes: ['mirror', 'prism_lance', 'halo', 'rime', 'tempest', 'mirror', 'prism_lance', 'seraph'],
    captions: [
      "THE TYRANT'S DARKNESS FRACTURES INTO PURE SPECTRUM.",
      'MIRROR TO MIRROR, YOUR PRISMS REMAKE THE CITADEL IN GLASS.',
      'PRISM-WEAVER ASCENDS AS ARCHITECT OF ETERNAL LIGHT.',
    ],
    accent: '#7ce8ff',
    secondary: '#ffffff',
  },
  specter: {
    title: 'MONARCH OF THE GRAVE LEGION',
    crownEyes: ['wraith', 'hex', 'void', 'leech', 'ossuary', 'wraith', 'hex', 'gravity'],
    captions: [
      'NOT EVEN THE FIRST EYE ESCAPES THE CALL OF THE GRAVE.',
      'BONE AND SPECTER RISE IN SILENT OATH BEFORE THEIR SOVEREIGN.',
      'THE PALE SPECTER RULES THE ETERNAL CITADEL OF THE DEAD.',
    ],
    accent: '#d28aff',
    secondary: '#78f5d6',
  },
  chronarch: {
    title: 'LORD OF THE FROZEN HOUR',
    crownEyes: ['chronos', 'echo_orb', 'gravity', 'halo', 'tempest', 'chronos', 'echo_orb', 'amber'],
    captions: [
      'AT THE FINAL SECOND OF BATTLE, YOU STOPPED THE CLOCK.',
      "THE TYRANT'S RUIN HANGS FROZEN IN TIMELESS BRASS AND STARLIGHT.",
      'CHRONARCH COMMANDS EVERY YESTERDAY AND EVERY TOMORROW.',
    ],
    accent: '#5ee6d0',
    secondary: '#ffe382',
  },
  mimic_maw: {
    title: 'THE SOVEREIGN VAULT',
    crownEyes: ['midas', 'sovereign', 'abyss_maw', 'cinder_mine', 'midas', 'sovereign', 'amber', 'nova'],
    captions: [
      'CROWN, THRONE, SCEPTER... EVERYTHING TASTES BETTER GILDED.',
      'THE TREASURIES OF EIGHT DEPTHS SPILL AT YOUR FEET!',
      'MIMIC-MAW SLUMBERS ATOP THE GREATEST HOARD EVER DEVOURED.',
    ],
    accent: '#ffd54f',
    secondary: '#fff5b8',
  },
  mycelia: {
    title: 'BLOOM OF THE LIVING THRONE',
    crownEyes: ['spore', 'parasite', 'bile', 'thorn', 'hive', 'spore', 'parasite', 'enthrall'],
    captions: [
      'STONE CRUMBLES. TYRANTS ROT. ONLY THE COLONY ENDURES.',
      'ROOF TO FLAGSTONE, THE CITADEL BLOOMS IN LIVING MYCELIUM.',
      'MYCELIA BECOMES THE IMMORTAL HEARTBEAT OF THE ABYSS.',
    ],
    accent: '#b8ff57',
    secondary: '#f576d1',
  },
  unblinking: {
    title: 'APOTHEOSIS OF THE OPHANIM',
    crownEyes: ['prism_lance', 'seraph', 'echo_orb', 'quasar', 'vortex_chain', 'halo', 'chronos', 'void'],
    captions: [
      'XANATHOS CLOSED HIS EYES AT LAST. YOURS SHALL NEVER SHUT.',
      'WHEELS WITHIN WHEELS TURN ABOVE THE SHATTERED CITADEL.',
      'BE NOT AFRAID — THE UNBLINKING WATCHES OVER ALL REALITY.',
    ],
    accent: '#ffe382',
    secondary: '#e0a8ff',
  },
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

interface ShardProp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  col: string;
  size: number;
}

interface CoinRainProp {
  x: number;
  y: number;
  vy: number;
  landY: number;
  landed: boolean;
}

/**
 * 9 Bespoke Game-Clear Ending Cinematics (1 per Beholder Lineage),
 * rendered crisp pixel-by-pixel on the 640x360 canvas with custom world transformations,
 * authentic in-game sprites, Hard Mode Ascended halo, and typewriter captions.
 */
export class EndingCutscene {
  private variantId: BeholderVariantId;
  private hardMode: boolean;
  private sound: SoundEngine;
  private onComplete: () => void;
  private particles = new ParticleSystem();
  private time = 0;
  private shake = 0;
  private flashAlpha = 0;
  private finished = false;
  private firedCues = new Set<string>();

  private tyrantShards: ShardProp[] = [];
  private coinRain: CoinRainProp[] = [];

  constructor(
    variantId: BeholderVariantId,
    hardMode: boolean,
    sound: SoundEngine,
    onComplete: () => void,
  ) {
    this.variantId = variantId;
    this.hardMode = hardMode;
    this.sound = sound;
    this.onComplete = onComplete;

    // Seed deterministic floating/frozen shattered fragments of Xanathos's ruby armor & crown!
    const shardCols = ['#ff3849', '#edd06b', '#c77dff', '#ff8592', '#8f2433'];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + 0.25;
      const spd = 24 + (i % 5) * 16;
      this.tyrantShards.push({
        x: 320 + Math.cos(a) * (24 + (i % 4) * 12),
        y: 176 + Math.sin(a) * (16 + (i % 3) * 10),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 8,
        col: shardCols[i % shardCols.length],
        size: i % 3 === 0 ? 4 : 3,
      });
    }

    // Seed deterministic coin avalanche for Mimic-Maw's Sovereign Vault ending
    for (let i = 0; i < 42; i++) {
      const fx = ROOM_OFFSET_X + 26 + ((i * 37) % (ROOM_INNER_W - 52));
      const fy = ROOM_OFFSET_Y + ROOM_INNER_H - 18 - ((i * 19) % 72);
      this.coinRain.push({
        x: fx,
        y: ROOM_OFFSET_Y - 24 - (i % 9) * 26,
        vy: 150 + (i % 5) * 28,
        landY: fy,
        landed: false,
      });
    }
  }

  isFinished(): boolean {
    return this.finished;
  }

  getTime(): number {
    return this.time;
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
    this.shake = Math.max(0, this.shake - dt * 16);
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.2);
    this.particles.update(dt);

    const script = ENDING_SCRIPTS[this.variantId];

    // --- BEAT 1 CUES (0.0s .. 3.5s): Xanathos's Ruin & Throne Ascent ---
    this.cueOnce('opening_burst', () => {
      this.sound.playVictoryFanfare();
      this.flashAlpha = 0.52;
      this.shake = 6;
      this.particles.spawnShockwave(320, 178, 96, '#ff4757', 0.5);
      this.particles.spawnBurst(320, 178, 28, '#ffe066', 30, 130, 0.25, 0.72, 2);
      this.particles.spawnBurst(320, 178, 22, script.accent, 25, 115, 0.25, 0.65, 2);
    });

    if (this.variantId === 'mimic_maw' && this.time >= 1.9) {
      this.cueOnce('mimic_chomp', () => {
        this.sound.playHit(true);
        this.shake = 5;
        this.particles.spawnBurst(320, 168, 18, '#ffd54f', 35, 120, 0.18, 0.5, 2);
        this.particles.spawnText(320, 138, '*CRUNCH!*', '#ffe885', 1.1);
      });
    }

    if (this.variantId === 'chronarch' && this.time >= 1.55) {
      this.cueOnce('chrono_freeze', () => {
        this.sound.playCentralEye();
        this.flashAlpha = 0.38;
        this.particles.spawnShockwave(320, 176, 165, '#5ee6d0', 0.6);
        this.particles.spawnText(320, 128, 'TIME FROZEN', '#5ee6d0', 1.1);
      });
    }

    // --- BEAT 2 CUES (3.5s .. 7.4s): World Transformation ---
    if (this.time >= BEAT2_START) {
      this.cueOnce('beat2_transform', () => {
        this.flashAlpha = 0.44;
        this.shake = this.variantId === 'cindermaw' || this.variantId === 'mimic_maw' ? 8.5 : 4.5;
        if (this.variantId === 'cindermaw') {
          this.sound.playBombExplode();
        } else if (this.variantId === 'specter' || this.variantId === 'unblinking') {
          this.sound.playCentralEye();
        } else {
          this.sound.playPickup(true);
        }
        this.particles.spawnShockwave(320, 176, 130, script.accent, 0.55);
        this.particles.spawnBurst(320, 176, 30, script.accent, 35, 145, 0.28, 0.78, 2);
        this.particles.spawnBurst(320, 176, 18, script.secondary, 25, 110, 0.25, 0.68, 2);
      });

      // Ambient per-variant Beat 2 & 3 particles
      if (Math.floor(this.time / 0.16) !== Math.floor(prevT / 0.16)) {
        const px = ROOM_OFFSET_X + 24 + ((Math.floor(this.time * 97) * 53) % (ROOM_INNER_W - 48));
        const py = ROOM_OFFSET_Y + 24 + ((Math.floor(this.time * 73) * 37) % (ROOM_INNER_H - 48));
        if (this.variantId === 'cindermaw') {
          this.particles.spawnBurst(px, ROOM_OFFSET_Y + ROOM_INNER_H - 18, 3, '#ff7726', 20, 75, 0.35, 0.75, 2, -60);
        } else if (this.variantId === 'mycelia') {
          this.particles.spawnBurst(px, py, 2, Math.floor(this.time * 6) % 2 === 0 ? '#b8ff57' : '#f576d1', 8, 26, 0.4, 0.85, 2);
        } else if (this.variantId === 'specter') {
          this.particles.spawnBurst(px, ROOM_OFFSET_Y + ROOM_INNER_H - 14, 2, '#78f5d6', 10, 32, 0.4, 0.9, 2, -28);
        } else if (this.variantId === 'prism_weaver' || this.variantId === 'unblinking') {
          this.particles.spawnBurst(px, py, 2, script.accent, 12, 34, 0.3, 0.65, 1);
        }
      }
    }

    // --- BEAT 3 CUES (7.4s .. 11.4s): Sovereign Coronation Finale ---
    if (this.time >= BEAT3_START) {
      this.cueOnce('beat3_coronation', () => {
        this.sound.playPickup(true);
        this.flashAlpha = 0.32;
        this.particles.spawnShockwave(320, 166, 98, this.hardMode ? '#ff596c' : script.accent, 0.48);
        this.particles.spawnBurst(320, 166, 26, '#fff5b8', 30, 125, 0.25, 0.75, 2);
      });
    }

    // Update Xanathos shards (freeze dead-still at t >= 1.55s during Chronarch's ending!)
    const shardsFrozen = this.variantId === 'chronarch' && this.time >= 1.55;
    if (!shardsFrozen) {
      for (const s of this.tyrantShards) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= Math.pow(0.42, dt);
        s.vy *= Math.pow(0.42, dt);
      }
    }

    // Update Mimic-Maw's Gold Tooth rain during Beat 2 & 3
    if (this.variantId === 'mimic_maw' && this.time >= BEAT2_START) {
      for (const c of this.coinRain) {
        if (c.landed) continue;
        c.y += c.vy * dt;
        if (c.y >= c.landY) {
          c.y = c.landY;
          c.landed = true;
        }
      }
    }

    if (this.time >= ENDING_DURATION) {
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

    this.drawThroneHallBackdrop(ctx, t);
    this.renderVariantWorldEffects(ctx, t, 'back');
    this.renderShatteredTyrantShards(ctx, t);
    this.renderHeroBeholder(ctx, t);
    this.renderVariantWorldEffects(ctx, t, 'front');
    this.renderParticles(ctx);

    if (this.flashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.flashAlpha * 0.42;
      ctx.fillStyle = '#fff5e0';
      ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);
      ctx.restore();
    }

    ctx.restore();

    // Smooth dark fade-out at the very end before Victory Chronicle screen appears
    if (t > FADE_OUT_START) {
      const fade = clamp((t - FADE_OUT_START) / (ENDING_DURATION - FADE_OUT_START), 0, 1);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#07040c';
      ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);
      ctx.restore();
    }

    this.renderLetterboxUI(ctx, t);
  }

  private drawThroneHallBackdrop(ctx: CanvasRenderingContext2D, t: number): void {
    const biome = getBiome(8, this.variantId);
    const tileset = getBiomeTileset(8, this.variantId);
    const script = ENDING_SCRIPTS[this.variantId];
    const transformAlpha = clamp((t - BEAT2_START) / 1.1, 0, 1);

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

    // Variant-colored atmospheric floor wash during Beat 2 & 3 transformation!
    if (transformAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = transformAlpha * (this.variantId === 'cindermaw' ? 0.28 : 0.16);
      ctx.fillStyle = script.accent;
      ctx.fillRect(ROOM_OFFSET_X, ROOM_OFFSET_Y, ROOM_INNER_W, ROOM_INNER_H);
      ctx.restore();
    }

    // Royal carpet runner & Sovereign Throne Dais
    const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
    const clothDark = biome.clothDark ?? '#47111e';
    const clothMid = biome.clothMid ?? '#781d30';

    ctx.fillStyle = biome.ink;
    ctx.fillRect(cx - 148, cy - 42, 296, 84);
    ctx.fillStyle = clothDark;
    ctx.fillRect(cx - 146, cy - 40, 292, 80);
    ctx.fillStyle = clothMid;
    ctx.fillRect(cx - 138, cy - 32, 276, 64);
    ctx.strokeStyle = script.accent;
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - 142.5, cy - 36.5, 285, 73);

    ctx.drawImage(tileset.wallFrame, ROOM_OFFSET_X - WALL_THICK_X, ROOM_OFFSET_Y - WALL_THICK_Y);

    // Raised Throne Dais & Carved Sovereign Seat against North Wall
    const dx = cx;
    const dy = ROOM_OFFSET_Y + 24;
    ctx.fillStyle = biome.ink;
    ctx.fillRect(dx - 38, dy - 12, 76, 32);
    ctx.fillStyle = biome.wallDark;
    ctx.fillRect(dx - 36, dy - 10, 72, 28);
    ctx.fillStyle = biome.wallMid;
    ctx.fillRect(dx - 34, dy - 10, 68, 3);
    ctx.fillStyle = script.accent;
    ctx.fillRect(dx - 32, dy + 14, 64, 2);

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
    ctx.fillStyle = script.accent;
    ctx.fillRect(dx - 2, dy - 33, 4, 8);
    ctx.fillRect(dx - 10, dy - 14, 20, 2);

    // North-Wall Relief Eyes shift from Xanathos's crimson to the victorious Beholder's signature glow!
    const eyeXs = [
      ROOM_OFFSET_X + 40,
      ROOM_OFFSET_X + 140,
      ROOM_OFFSET_X + ROOM_INNER_W - 140,
      ROOM_OFFSET_X + ROOM_INNER_W - 40,
    ];
    const eyeY = ROOM_OFFSET_Y - WALL_THICK_Y + 27;
    const irisCol = t >= BEAT2_START ? script.accent : '#ffe89c';
    for (const ex of eyeXs) {
      const ang = Math.atan2(168 - eyeY, 320 - ex);
      const px = Math.round(ex + Math.cos(ang) * 3);
      const py = Math.round(eyeY + Math.sin(ang) * 1);
      ctx.fillStyle = irisCol;
      ctx.fillRect(px - 2, py - 1, 4, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - 1, py - 1, 2, 2);
      ctx.fillStyle = INK;
      ctx.fillRect(px, py, 1, 2);
    }

    // Animated iron sconces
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
    ctx.globalAlpha = 0.24;
    ctx.globalCompositeOperation = 'lighter';
    for (const [sx, sy] of sconcePts) {
      ctx.drawImage(halo, sx + 7 - halfHalo, sy + 7 - halfHalo);
    }
    ctx.restore();
  }

  private renderShatteredTyrantShards(ctx: CanvasRenderingContext2D, t: number): void {
    // Chronarch freezes shards forever in midair! Other variants fade them out as Beat 2 transforms the room.
    const alpha =
      this.variantId === 'chronarch'
        ? 0.92
        : clamp(1 - (t - BEAT2_START + 0.6) / 1.5, 0, 0.9);
    if (alpha <= 0.02) return;

    ctx.save();
    ctx.globalAlpha = alpha;
    for (let i = 0; i < this.tyrantShards.length; i++) {
      const s = this.tyrantShards[i];
      const wobble = this.variantId === 'chronarch' && t >= 1.55 ? 0 : Math.sin(t * 6 + i) * 2;
      const rx = Math.round(s.x);
      const ry = Math.round(s.y + wobble);
      ctx.fillStyle = INK;
      ctx.fillRect(rx - 1, ry - 1, s.size + 2, s.size + 2);
      ctx.fillStyle = s.col;
      ctx.fillRect(rx, ry, s.size, s.size);
      if (this.variantId === 'chronarch' && t >= 1.55) {
        ctx.strokeStyle = '#5ee6d0';
        ctx.lineWidth = 1;
        ctx.strokeRect(rx - 1.5, ry - 1.5, s.size + 3, s.size + 3);
      }
    }
    ctx.restore();
  }

  private renderVariantWorldEffects(
    ctx: CanvasRenderingContext2D,
    t: number,
    layer: 'back' | 'front',
  ): void {
    const p2 = clamp((t - BEAT2_START) / 1.25, 0, 1);
    const p3 = clamp((t - BEAT3_START) / 1.0, 0, 1);
    const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
    const items = getItemAtlas();

    // 1. OCULUS: Twin Unfurling Imperial Banners + Rotating 8-Gemmed Imperial Halo!
    if (this.variantId === 'oculus') {
      if (layer === 'back' && p2 > 0) {
        const bannerH = Math.round(lerp(8, 124, p2));
        for (const bx of [cx - 164, cx - 108, cx + 90, cx + 146]) {
          ctx.fillStyle = INK;
          ctx.fillRect(bx - 1, ROOM_OFFSET_Y + 6, 20, bannerH + 4);
          ctx.fillStyle = '#8c1a2e';
          ctx.fillRect(bx, ROOM_OFFSET_Y + 7, 18, bannerH);
          ctx.fillStyle = '#ffe066';
          ctx.fillRect(bx + 2, ROOM_OFFSET_Y + 7, 2, bannerH - 4);
          ctx.fillRect(bx + 14, ROOM_OFFSET_Y + 7, 2, bannerH - 4);
          if (bannerH > 32) {
            // Golden Eye emblem stitched on each banner
            ctx.fillStyle = '#ffe066';
            ctx.fillRect(bx + 5, ROOM_OFFSET_Y + 26, 8, 4);
            ctx.fillStyle = '#0b0812';
            ctx.fillRect(bx + 8, ROOM_OFFSET_Y + 27, 2, 2);
          }
        }
        // Golden radial coronation sunbeams
        ctx.save();
        ctx.globalAlpha = 0.22 * p2;
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 4;
        for (let i = 0; i < 8; i++) {
          const a = t * 0.4 + (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 10);
          ctx.lineTo(cx + Math.cos(a) * 185, cy - 10 + Math.sin(a) * 115);
          ctx.stroke();
        }
        ctx.restore();
      } else if (layer === 'front' && p2 > 0) {
        // Floating 8-gemmed Imperial Halo orbiting Oculus
        const haloR = lerp(18, 52, p2);
        ctx.save();
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.78 * p2;
        ctx.beginPath();
        ctx.ellipse(cx, cy - 12, haloR, haloR * 0.56, 0, 0, Math.PI * 2);
        ctx.stroke();
        const gemCols = ['#ffe066', '#ff596c', '#70e8ff', '#6ef582', '#d28aff', '#ff8533', '#ffffff', '#ffd54f'];
        for (let i = 0; i < 8; i++) {
          const a = t * 1.6 + (i * Math.PI) / 4;
          const gx = cx + Math.cos(a) * haloR;
          const gy = cy - 12 + Math.sin(a) * haloR * 0.56;
          drawDisc(ctx, gx, gy, 3, INK);
          drawDisc(ctx, gx, gy, 2, gemCols[i]);
        }
        ctx.restore();
      }
      return;
    }

    // 2. CINDERMAW: Cracking Magma Fissures + 4 Erupting Lava Geysers!
    if (this.variantId === 'cindermaw') {
      if (layer === 'back' && p2 > 0) {
        // Glowing molten magma rivers splitting the flagstones
        ctx.save();
        ctx.strokeStyle = '#ff5e24';
        ctx.lineWidth = 4;
        ctx.globalAlpha = 0.85 * p2;
        const fissures: [number, number, number, number][] = [
          [cx - 180, cy + 56, cx - 20, cy + 8],
          [cx + 180, cy + 56, cx + 20, cy + 8],
          [cx - 155, cy - 48, cx - 28, cy - 6],
          [cx + 155, cy - 48, cx + 28, cy - 6],
        ];
        for (const [x1, y1, x2, y2] of fissures) {
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo((x1 + x2) / 2, (y1 + y2) / 2 + 12);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 1.5;
        for (const [x1, y1, x2, y2] of fissures) {
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo((x1 + x2) / 2, (y1 + y2) / 2 + 12);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        // 4 Towering Volcanic Lava Geysers flanking the throne!
        for (const [gx, gy] of [
          [cx - 142, cy + 44],
          [cx - 86, cy - 28],
          [cx + 86, cy - 28],
          [cx + 142, cy + 44],
        ]) {
          const gh = Math.round((46 + Math.sin(t * 14 + gx) * 10) * p2);
          ctx.fillStyle = '#ff4414';
          ctx.fillRect(gx - 8, gy - gh, 16, gh);
          ctx.fillStyle = '#ff9933';
          ctx.fillRect(gx - 5, gy - gh + 2, 10, gh - 2);
          ctx.fillStyle = '#fff0a8';
          ctx.fillRect(gx - 2, gy - gh + 4, 4, gh - 4);
          drawDisc(ctx, gx, gy, 11 * p2, '#ff6a1f');
          drawDisc(ctx, gx, gy, 6 * p2, '#ffe066');
        }
        ctx.restore();
      }
      return;
    }

    // 3. BLIND ORACLE: Luminous Emerald Hive-Web + 14 Spiraling Brood Gazers!
    if (this.variantId === 'oracle') {
      if (layer === 'back' && p2 > 0) {
        ctx.save();
        ctx.globalAlpha = 0.65 * p2;
        ctx.strokeStyle = '#6ef5a8';
        ctx.lineWidth = 1;
        const nodes: [number, number][] = [
          [cx - 168, cy - 64],
          [cx + 168, cy - 64],
          [cx - 178, cy + 56],
          [cx + 178, cy + 56],
          [cx - 95, cy - 72],
          [cx + 95, cy - 72],
          [cx, cy + 78],
        ];
        for (const [nx, ny] of nodes) {
          ctx.beginPath();
          ctx.moveTo(cx, cy - 10);
          ctx.lineTo(nx, ny);
          ctx.stroke();
        }
        for (let r = 1; r <= 3; r++) {
          ctx.beginPath();
          ctx.ellipse(cx, cy - 10, r * 48 * p2, r * 28 * p2, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      } else if (layer === 'front' && p2 > 0) {
        // 14 Swirl-orbiting glowing emerald Brood Gazers
        for (let i = 0; i < 14; i++) {
          const orbit = i % 2 === 0 ? 78 : 132;
          const ang = t * (i % 2 === 0 ? 1.8 : -1.25) + (i * Math.PI * 2) / 14;
          const gx = cx + Math.cos(ang) * orbit * p2;
          const gy = cy - 8 + Math.sin(ang) * orbit * 0.56 * p2;
          drawDisc(ctx, gx, gy, 5, INK);
          drawDisc(ctx, gx, gy, 4, i % 3 === 0 ? '#ff85d4' : '#6ef5a8');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(gx) - 1, Math.round(gy) - 1, 2, 2);
        }
      }
      return;
    }

    // 4. PRISM-WEAVER: 6 Floating Crystal Mirrors & Rainbow Refracted Prism Beams!
    if (this.variantId === 'prism_weaver') {
      const mirrors: [number, number][] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + t * 0.25;
        mirrors.push([cx + Math.cos(a) * 136 * p2, cy - 6 + Math.sin(a) * 76 * p2]);
      }
      if (layer === 'back' && p2 > 0) {
        const spectrum = ['#ff5e7e', '#ffd959', '#6ef582', '#7ce8ff', '#9c8cff', '#ff70e0'];
        for (let i = 0; i < mirrors.length; i++) {
          const [mx, my] = mirrors[i];
          const [nx, ny] = mirrors[(i + 1) % mirrors.length];
          drawStylizedBeam(
            ctx,
            { x1: cx, y1: cy - 12, x2: mx, y2: my, color: spectrum[i], coreColor: '#ffffff', width: 4, life: 1, maxLife: 1 },
            t,
            false,
            0.82 * p2,
          );
          drawStylizedBeam(
            ctx,
            { x1: mx, y1: my, x2: nx, y2: ny, color: spectrum[(i + 2) % spectrum.length], coreColor: '#ffffff', width: 3, life: 1, maxLife: 1 },
            t,
            false,
            0.7 * p2,
          );
        }
      } else if (layer === 'front' && p2 > 0) {
        for (const [mx, my] of mirrors) {
          const x = Math.round(mx);
          const y = Math.round(my + Math.sin(t * 4 + mx) * 3);
          ctx.fillStyle = INK;
          ctx.fillRect(x - 7, y - 10, 14, 20);
          ctx.fillStyle = '#5ee1ff';
          ctx.fillRect(x - 6, y - 9, 12, 18);
          ctx.fillStyle = '#d9fcff';
          ctx.fillRect(x - 4, y - 7, 4, 14);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x - 3, y - 6, 2, 10);
        }
      }
      return;
    }

    // 5. PALE SPECTER: Moonlight + Saluting Undead Honor Guard (Revenants, Warriors, Archers)!
    if (this.variantId === 'specter') {
      if (layer === 'back') {
        // Shafts of ghostly cyan moonlight flooding the throne hall
        ctx.save();
        ctx.globalAlpha = 0.14 + 0.14 * p2;
        ctx.fillStyle = '#8ef5e6';
        for (const rx of [cx - 120, cx, cx + 120]) {
          ctx.beginPath();
          ctx.moveTo(rx - 22, ROOM_OFFSET_Y);
          ctx.lineTo(rx + 22, ROOM_OFFSET_Y);
          ctx.lineTo(rx + 46, ROOM_OFFSET_Y + ROOM_INNER_H);
          ctx.lineTo(rx - 46, ROOM_OFFSET_Y + ROOM_INNER_H);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      } else if (layer === 'front' && p2 > 0) {
        const guard: { kind: 'revenant_knight' | 'skeleton_warrior' | 'bone_archer'; x: number; y: number; flip: boolean }[] = [
          { kind: 'revenant_knight', x: cx - 72, y: cy + 36, flip: false },
          { kind: 'revenant_knight', x: cx + 72, y: cy + 36, flip: true },
          { kind: 'skeleton_warrior', x: cx - 124, y: cy + 16, flip: false },
          { kind: 'skeleton_warrior', x: cx + 124, y: cy + 16, flip: true },
          { kind: 'bone_archer', x: cx - 156, y: cy - 22, flip: false },
          { kind: 'bone_archer', x: cx + 156, y: cy - 22, flip: true },
        ];
        for (let i = 0; i < guard.length; i++) {
          const g = guard[i];
          const rise = clamp((t - BEAT2_START - i * 0.12) / 0.55, 0, 1);
          if (rise <= 0) continue;
          const spr = getMinionFrame(g.kind, t + i * 0.4);
          const gy = Math.round(lerp(g.y + 18, g.y, rise));
          ctx.save();
          ctx.globalAlpha = rise;
          // Necromantic summon sigil ring beneath each undead thrall
          ctx.strokeStyle = g.kind === 'revenant_knight' ? '#78f5d6' : '#d28aff';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(g.x, g.y + 6, 11, 4, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.translate(g.x, 0);
          if (g.flip) ctx.scale(-1, 1);
          ctx.drawImage(spr, -Math.floor(spr.width / 2), gy - spr.height + 7);
          ctx.restore();
        }
      }
      return;
    }

    // 6. CHRONARCH: Colossal Counter-Rotating Brass Astrolabe Gears & Clock Dial!
    if (this.variantId === 'chronarch') {
      if (layer === 'back' && p2 > 0) {
        ctx.save();
        ctx.globalAlpha = 0.78 * p2;
        const drawGear = (gx: number, gy: number, r: number, teeth: number, rot: number, col: string) => {
          ctx.strokeStyle = col;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(gx, gy, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(gx, gy, r * 0.68, 0, Math.PI * 2);
          ctx.stroke();
          for (let i = 0; i < teeth; i++) {
            const a = rot + (i * Math.PI * 2) / teeth;
            ctx.beginPath();
            ctx.moveTo(gx + Math.cos(a) * (r * 0.68), gy + Math.sin(a) * (r * 0.68));
            ctx.lineTo(gx + Math.cos(a) * (r + 6), gy + Math.sin(a) * (r + 6));
            ctx.stroke();
          }
        };
        drawGear(cx, cy - 8, 86 * p2, 16, t * 0.45, '#e8b948');
        drawGear(cx - 118, cy + 20, 44 * p2, 10, -t * 0.85, '#5ee6d0');
        drawGear(cx + 118, cy + 20, 44 * p2, 10, -t * 0.85, '#5ee6d0');
        // Frozen clock hands stopped at midnight (12:00)
        ctx.strokeStyle = '#fff5c4';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 8);
        ctx.lineTo(cx, cy - 8 - 64 * p2);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    // 7. MIMIC-MAW: Gilded Chest Piles & Avalanche of Gold Teeth!
    if (this.variantId === 'mimic_maw') {
      if (layer === 'back' && p2 > 0) {
        // Golden mounds flanking the throne
        for (const [mx, my] of [
          [cx - 122, cy + 44],
          [cx + 122, cy + 44],
          [cx - 88, cy - 18],
          [cx + 88, cy - 18],
        ]) {
          drawDisc(ctx, mx, my + 8, 22 * p2, '#996515');
          drawDisc(ctx, mx, my + 4, 17 * p2, '#ffd54f');
          drawDisc(ctx, mx - 4, my + 2, 7 * p2, '#fff5b8');
        }
        // Real Gilded Treasure Chests bursting open across the floor!
        const chestSpots: [number, number, boolean][] = [
          [cx - 134, cy + 26, true],
          [cx + 106, cy + 26, true],
          [cx - 102, cy - 34, false],
          [cx + 74, cy - 34, false],
        ];
        ctx.save();
        ctx.globalAlpha = p2;
        for (const [chx, chy, open] of chestSpots) {
          ctx.drawImage(open ? items.chests.gildedOpen : items.chests.gildedClosed, Math.round(chx), Math.round(chy));
        }
        ctx.restore();
      } else if (layer === 'front' && p2 > 0) {
        const toothSpr = items.pickups.tooth[Math.floor(t * 6) % items.pickups.tooth.length];
        for (const c of this.coinRain) {
          if (c.y < ROOM_OFFSET_Y - 12) continue;
          ctx.drawImage(toothSpr, Math.round(c.x), Math.round(c.y));
        }
      }
      return;
    }

    // 8. MYCELIA: Creeping Glowing Roots & Giant Bioluminescent Toadstools!
    if (this.variantId === 'mycelia') {
      if (layer === 'back' && p2 > 0) {
        // Winding neon roots spreading from the throne dais
        ctx.save();
        ctx.strokeStyle = '#62f576';
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.85 * p2;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4 + 0.3;
          const len = 156 * p2;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.quadraticCurveTo(
            cx + Math.cos(a + 0.35) * len * 0.55,
            cy + Math.sin(a + 0.35) * len * 0.38,
            cx + Math.cos(a) * len,
            cy + Math.sin(a) * len * 0.58,
          );
          ctx.stroke();
        }
        ctx.restore();
      } else if (layer === 'front' && p2 > 0) {
        const shrooms: [number, number, number, string][] = [
          [cx - 148, cy + 44, 1.15, '#f576d1'],
          [cx - 98, cy + 58, 0.85, '#b8ff57'],
          [cx + 148, cy + 44, 1.15, '#b8ff57'],
          [cx + 98, cy + 58, 0.85, '#f576d1'],
          [cx - 138, cy - 30, 0.9, '#b8ff57'],
          [cx + 138, cy - 30, 0.9, '#f576d1'],
        ];
        for (const [sx, sy, sc, capCol] of shrooms) {
          const h = Math.round(24 * sc * p2);
          const capW = Math.round(22 * sc * p2);
          // Pale stalk
          ctx.fillStyle = INK;
          ctx.fillRect(sx - 5, sy - h, 10, h + 4);
          ctx.fillStyle = '#e8dec8';
          ctx.fillRect(sx - 4, sy - h + 1, 8, h + 2);
          // Bioluminescent spotted cap
          drawDisc(ctx, sx, sy - h, Math.max(2, capW * 0.52), INK);
          drawDisc(ctx, sx, sy - h, Math.max(1, capW * 0.45), capCol);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx - 4, sy - h - 2, 2, 2);
          ctx.fillRect(sx + 3, sy - h - 1, 2, 2);
        }
      }
      return;
    }

    // 9. THE UNBLINKING: 3 Concentric Rotating Ophanim Halo Rings of 24 Golden Eyes!
    if (this.variantId === 'unblinking') {
      if (layer === 'back' && p2 > 0) {
        ctx.save();
        // Radiant celestial pillar descending from above
        ctx.globalAlpha = 0.22 * p2;
        ctx.fillStyle = '#fff5b8';
        ctx.fillRect(cx - 58, ROOM_OFFSET_Y, 116, ROOM_INNER_H);
        ctx.globalAlpha = 0.88 * p2;
        const rings: [number, number, number, string][] = [
          [64, 6, t * 1.1, '#ffe382'],
          [104, 8, -t * 0.75, '#e0a8ff'],
          [144, 10, t * 0.5, '#9ce8ff'],
        ];
        for (const [r, eyes, rot, col] of rings) {
          const rx = r * p2;
          const ry = r * 0.56 * p2;
          ctx.strokeStyle = col;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(cx, cy - 8, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
          for (let i = 0; i < eyes; i++) {
            const a = rot + (i * Math.PI * 2) / eyes;
            const ex = Math.round(cx + Math.cos(a) * rx);
            const ey = Math.round(cy - 8 + Math.sin(a) * ry);
            ctx.fillStyle = INK;
            ctx.fillRect(ex - 4, ey - 2, 8, 5);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(ex - 3, ey - 1, 6, 3);
            ctx.fillStyle = col;
            ctx.fillRect(ex - 1, ey - 1, 2, 3);
            ctx.fillStyle = INK;
            ctx.fillRect(ex, ey, 1, 1);
          }
        }
        ctx.restore();
      } else if (layer === 'front' && p3 > 0) {
        // Seraphic four-point star flare across the throne room
        const sz = Math.round(28 * p3 + Math.sin(t * 8) * 4);
        ctx.save();
        ctx.globalAlpha = 0.45 * p3;
        ctx.fillStyle = '#fff5b8';
        ctx.fillRect(cx - sz, cy - 13, sz * 2, 2);
        ctx.fillRect(cx - 1, cy - 12 - sz, 2, sz * 2);
        ctx.restore();
      }
    }
  }

  private renderHeroBeholder(ctx: CanvasRenderingContext2D, t: number): void {
    const art = getBeholderArt();
    const variant = VARIANT_BY_ID[this.variantId];
    const vVis = VARIANT_VISUALS[this.variantId];
    const script = ENDING_SCRIPTS[this.variantId];
    const lensCol = CENTRAL_LENSES[variant.startingLens].color;

    const ascend = clamp(t / 2.2, 0, 1);
    const bx = 320;
    const baseBy = lerp(196, 166, ascend * (2 - ascend));
    const by = Math.round(baseBy + Math.sin(t * 3.4) * 3);
    const roaring =
      (this.variantId === 'cindermaw' && t >= BEAT2_START && t <= BEAT2_START + 2.5) ||
      (this.variantId === 'mimic_maw' && t >= 1.75 && t <= 2.35) ||
      (t >= BEAT3_START && t <= BEAT3_START + 1.2);

    // Ground shadow beneath the ascending Beholder
    ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
    ctx.fillRect(bx - 20, 204, 40, 6);

    // Hard Mode Ascended Crimson-Gold Coronation Aura!
    if (this.hardMode) {
      ctx.save();
      ctx.strokeStyle = Math.floor(t * 8) % 2 === 0 ? '#ff596c' : '#ffe066';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(bx, by - 2, 34 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const stalkAngles = [-2.55, -2.18, -1.78, -1.36, -0.96, -0.58, 0.16, 2.98];
    const drawStalk = (idx: number) => {
      const baseA = stalkAngles[idx];
      const sway = Math.sin(t * 3.4 + idx * 1.15) * 0.18;
      const a = baseA + sway;
      const reach = idx < 6 ? 27 : 24;
      const x0 = bx + Math.cos(baseA) * 12;
      const y0 = by - 2 + Math.sin(baseA) * 11;
      const x1 = bx + Math.cos(a + 0.14) * (reach * 0.62);
      const y1 = by - 4 + Math.sin(a + 0.14) * (reach * 0.62);
      const x2 = bx + Math.cos(a - 0.08) * reach;
      const y2 = by - 4 + Math.sin(a - 0.08) * reach;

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
      const eyeId = script.crownEyes[idx % script.crownEyes.length];
      ctx.drawImage(art.eyeCups[eyeId], Math.round(x2) - 4, Math.round(y2) - 4);
    };

    for (let i = 0; i < 6; i++) drawStalk(i);

    const bodies = art.bodiesByVariant[this.variantId] ?? art.bodies;
    const drawX = Math.round(bx - 17);
    const drawY = Math.round(by - 17);
    ctx.drawImage(roaring ? bodies.roar : bodies.idle, drawX, drawY);

    drawVariantCentralEye(
      ctx,
      this.variantId,
      drawX + 17,
      drawY + 13,
      Math.round(Math.sin(t * 1.4) * 1.5),
      0,
      lensCol,
      t >= BEAT2_START,
      false,
      roaring,
      false,
      false,
      t,
    );

    // Reforged Sovereign Crown descends onto the Beholder's brow during Beat 2 -> Beat 3!
    // (Mimic-Maw chomps it instead in Beat 1!)
    if (this.variantId !== 'mimic_maw' && t >= 2.2) {
      const crownDrop = clamp((t - 2.2) / 1.1, 0, 1);
      const cyCrown = Math.round(lerp(drawY - 38, drawY - 3, crownDrop * crownDrop));
      this.drawSovereignCrown(ctx, bx, cyCrown, this.hardMode ? '#ff596c' : script.accent);
    } else if (this.variantId === 'mimic_maw' && t < 1.95) {
      // Crown hovering in front of Mimic-Maw right before getting chomped!
      const pull = clamp((t - 0.8) / 1.1, 0, 1);
      this.drawSovereignCrown(ctx, bx, Math.round(lerp(drawY - 26, drawY + 10, pull)), '#ff3849');
    }

    drawStalk(6);
    drawStalk(7);
  }

  private drawSovereignCrown(ctx: CanvasRenderingContext2D, cx: number, cy: number, gemCol: string): void {
    const x = Math.round(cx - 8);
    const y = Math.round(cy - 4);
    ctx.fillStyle = INK;
    ctx.fillRect(x - 1, y, 18, 9);
    ctx.fillStyle = '#e8b63d';
    ctx.fillRect(x, y + 3, 16, 5);
    ctx.fillRect(x, y + 1, 3, 3);
    ctx.fillRect(x + 6, y, 4, 4);
    ctx.fillRect(x + 13, y + 1, 3, 3);
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(x + 1, y + 1, 1, 2);
    ctx.fillRect(x + 7, y + 1, 2, 2);
    ctx.fillStyle = gemCol;
    ctx.fillRect(x + 7, y + 4, 2, 2);
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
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
  }

  private renderLetterboxUI(ctx: CanvasRenderingContext2D, t: number): void {
    const script = ENDING_SCRIPTS[this.variantId];
    const variant = VARIANT_BY_ID[this.variantId];

    // Top & bottom cinema letterbox bars with gilded trim
    ctx.fillStyle = '#07040d';
    ctx.fillRect(0, 0, VIRTUAL_W, 30);
    ctx.fillRect(0, VIRTUAL_H - 44, VIRTUAL_W, 44);
    ctx.fillStyle = this.hardMode ? '#a8293b' : '#856530';
    ctx.fillRect(0, 30, VIRTUAL_W, 1);
    ctx.fillRect(0, VIRTUAL_H - 44, VIRTUAL_W, 1);

    for (let x = 0; x < VIRTUAL_W; x += 2) {
      if (bayerThreshold(x >> 1, 0) < 0.45) {
        ctx.fillStyle = '#07040d';
        ctx.fillRect(x, 31, 2, 2);
        ctx.fillRect(x, VIRTUAL_H - 46, 2, 2);
      }
    }

    // Top bar: Beholder ending title + optional Hard Mode tag + [ESC] SKIP
    drawPixelText(
      ctx,
      `${variant.name} — ${script.title}`,
      14,
      11,
      script.accent,
      1,
      'left',
      INK,
    );
    if (this.hardMode) {
      drawPixelText(ctx, 'HARD MODE', VIRTUAL_W - 92, 11, '#ff6b78', 1, 'right', INK);
    }
    const pulse = Math.sin(t * 4.5) > -0.35;
    drawPixelText(ctx, '[ESC] SKIP', VIRTUAL_W - 14, 11, pulse ? '#e8d8b0' : '#8a7e9e', 1, 'right', INK);

    // 3-Beat Typewriter Captions
    let beatIdx = 0;
    let beatStart = 0.25;
    let captionColor = '#ffe89c';
    if (t >= BEAT3_START) {
      beatIdx = 2;
      beatStart = BEAT3_START + 0.2;
      captionColor = script.accent;
    } else if (t >= BEAT2_START) {
      beatIdx = 1;
      beatStart = BEAT2_START + 0.2;
      captionColor = '#ffffff';
    }
    const caption = script.captions[beatIdx];
    const chars = Math.max(0, Math.floor((t - beatStart) * 44));
    const shown = caption.slice(0, chars);
    if (shown) {
      drawPixelText(ctx, shown, VIRTUAL_W / 2, VIRTUAL_H - 30, captionColor, 1, 'center', INK);
    }

    // 3-beat diamond progress pips
    for (let i = 0; i < 3; i++) {
      const px = Math.round(VIRTUAL_W / 2 - 10 + i * 10);
      const py = VIRTUAL_H - 11;
      ctx.fillStyle = i === beatIdx ? script.accent : i < beatIdx ? '#8a7a52' : '#332945';
      ctx.fillRect(px, py - 1, 2, 3);
      ctx.fillRect(px - 1, py, 4, 1);
    }
  }
}
