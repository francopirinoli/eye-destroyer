import { BeholderArtBank, drawBeholderFaceAndMutations, getBeholderArt } from '../art/beholderArt';
import { drawOrnateDoor, drawPactExitArchway, drawSecretPortal, drawTrapdoorAndPact, getSecretPortalPos } from '../art/doors';
import { EnemySpriteAtlas, getEnemyAtlas } from '../art/enemiesArt';
import { getHeroSpriteBank, HeroSpriteBank } from '../art/heroesArt';
import { getItemAtlas, ItemSpriteAtlas } from '../art/items';
import { getMinionFrame } from '../art/minionsArt';
import { getNpcAtlas, NpcSpriteSet } from '../art/npcsArt';
import { getSpecialRoomsArt, SpecialRoomsArtAtlas } from '../art/specialRoomsArt';
import {
  drawSecretFloorInteriorDecor,
  drawSpecialRoomFloorInterior,
  drawSpecialRoomWallDecor,
  hasCustomSpecialInterior,
} from '../art/specialRoomInteriors';
import { BiomePalette, getBiome } from '../art/palette';
import { drawPixelText, measurePixelText } from '../art/pixelFont';
import { bayerThreshold, BiomeTileset, getBiomeTileset } from '../art/tileset';
import {
  drawBossDynamicExtras,
  drawBossTelegraphs,
  drawHeroTelegraphs,
  drawStylizedBeam,
  drawStylizedCentralCone,
  drawStylizedProjectile,
  drawXanathosTentacles,
} from '../art/vfx';
import { CHAMPION_COLORS } from '../content/enemies';
import { CENTRAL_LENSES, EYE_DEFINITIONS, SYNERGY_RULES } from '../content/eyes';
import { isHeroKind } from '../content/heroParties';
import { UNDERDARK_NPCS } from '../content/npcs';
import { RELIC_BY_ID } from '../content/relics';
import { SCROLL_DEFINITIONS } from '../content/scrolls';
import { ARCADE_CABINETS } from '../content/treasury';
import { UnlockDefinition } from '../content/unlocks';
import { VARIANT_BY_ID } from '../content/variants';
import { clamp, dist } from '../engine/math';
import { ParticleSystem } from '../engine/particles';
import {
  getAstralBeaconPulse,
  getConduitPairs,
  getConduitPhase,
  getEffectiveDashCooldown,
  getEffectiveDashMaxCharges,
  getEffectiveShopPrice,
  getToggleSpikePhase,
  getVigilanceSweepAngle,
  getWarpSigilPairs,
  needsEyeSocketSwap,
} from './beholder';
import { CombatBanner } from './combat';
import { roomKey } from './dungeon';
import { progression } from './progression';
import { ControlPrompts, ResolvedGraphicsQuality } from './settings';
import { renderTentaclesLayer, SLOT_ANGLES } from './tentacles';
import {
  BeamEffect,
  CentralLensId,
  Direction,
  Enemy,
  EyeId,
  FloorData,
  FriendlyMinion,
  GroundPool,
  LiveBomb,
  NpcId,
  PlayerState,
  Projectile,
  ROOM_COLS,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  ROOM_ROWS,
  RoomData,
  RoomNpc,
  RoomType,
  TILE_SIZE,
  TentacleRig,
  VIRTUAL_H,
  VIRTUAL_W,
  WALL_THICK_X,
  WALL_THICK_Y,
} from './types';

export interface ActiveNpcSpeech {
  npcId: NpcId;
  x: number;
  y: number;
  name: string;
  tag: string;
  text: string;
  accentColor: string;
  page: number;
  totalPages: number;
  timer: number;
  maxTimer: number;
  elapsed: number;
}

export interface FloorTransitionRender {
  phase: 'closing' | 'hold' | 'opening';
  progress: number;
  focusX: number;
  focusY: number;
  tintColor: string;
  ringColor: string;
  label: string;
}

export interface RenderState {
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
  banner: CombatBanner | null;
  activeSpeech?: ActiveNpcSpeech | null;
  unlockToast?: { def: UnlockDefinition; timer: number; maxTimer: number } | null;
  bossIntroTimer: number;
  bossIntroName: string;
  bossIntroSub: string;
  roomSlideOffsetX: number;
  roomSlideOffsetY: number;
  shake: number;
  time: number;
  seedCode: string;
  aimX: number;
  aimY: number;
  isFiring: boolean;
  muted: boolean;
  musicEnabled: boolean;
  musicTrackTitle: string;
  musicToastTimer: number;
  showDamageNumbers: boolean;
  showItemTooltips: boolean;
  hostileOutlines: boolean;
  playerShotOpacity: number;
  controlPrompts?: ControlPrompts;
  floorTransition?: FloorTransitionRender | null;
}

export class GameRenderer {
  private items: ItemSpriteAtlas;
  private enemyArt: EnemySpriteAtlas;
  private heroArt: HeroSpriteBank;
  private beholderArt: BeholderArtBank;
  private npcs: Record<NpcId, NpcSpriteSet>;
  private specialArt: SpecialRoomsArtAtlas;
  private minimapIcons: Partial<Record<RoomType, HTMLCanvasElement>>;
  private tintCanvas: HTMLCanvasElement;
  private tintCtx: CanvasRenderingContext2D;
  private floorCacheCanvas: HTMLCanvasElement;
  private floorCacheCtx: CanvasRenderingContext2D;
  private floorCacheKey = '';
  private floorCacheBakes = 0;
  private floorCacheHits = 0;
  private performanceMode: ResolvedGraphicsQuality = 'high';
  private activePrompts: ControlPrompts = {
    device: 'kbm',
    dash: 'SHIFT',
    centralEye: 'SPC',
    bomb: 'Q',
    scroll: 'F',
    interact: 'E',
    wheel: 'TAB',
    pause: 'ESC',
    mute: 'M',
    music: 'N',
  };

  constructor() {
    this.items = getItemAtlas();
    this.enemyArt = getEnemyAtlas();
    this.heroArt = getHeroSpriteBank();
    this.beholderArt = getBeholderArt();
    this.npcs = getNpcAtlas();
    this.specialArt = getSpecialRoomsArt();
    this.minimapIcons = this.bakeMinimapIcons();
    this.tintCanvas = document.createElement('canvas');
    this.tintCanvas.width = 72;
    this.tintCanvas.height = 72;
    this.tintCtx = this.tintCanvas.getContext('2d')!;
    this.tintCtx.imageSmoothingEnabled = false;

    this.floorCacheCanvas = document.createElement('canvas');
    this.floorCacheCanvas.width = VIRTUAL_W;
    this.floorCacheCanvas.height = VIRTUAL_H;
    this.floorCacheCtx = this.floorCacheCanvas.getContext('2d')!;
    this.floorCacheCtx.imageSmoothingEnabled = false;
  }

  setPerformanceMode(mode: ResolvedGraphicsQuality): void {
    this.performanceMode = mode;
  }

  getBackdropCacheStats(): { bakes: number; hits: number; mode: ResolvedGraphicsQuality } {
    return {
      bakes: this.floorCacheBakes,
      hits: this.floorCacheHits,
      mode: this.performanceMode,
    };
  }

  private computeStaticFloorKey(room: RoomData, biome: BiomePalette): string {
    // Fast 91-cell integer hash tracking which cells are open 'floor' (for clutter) + decals state
    let maskHash = 2166136261 >>> 0;
    for (let r = 0; r < ROOM_ROWS; r++) {
      const row = room.tiles[r];
      for (let c = 0; c < ROOM_COLS; c++) {
        const isFloor = row[c] === 'floor' ? 1 : 2;
        maskHash = Math.imul(maskHash ^ isFloor, 16777619) >>> 0;
      }
    }
    const lastDecal = room.decals.length > 0 ? room.decals[room.decals.length - 1] : null;
    const decalSig = lastDecal ? `${room.decals.length}:${lastDecal.x}:${lastDecal.y}:${lastDecal.seed}` : '0';
    return `${room.gx},${room.gy},${room.roomSeed},${room.type},${biome.id},${maskHash},${decalSig}`;
  }

  private drawCachedFloorAndDecals(
    ctx: CanvasRenderingContext2D,
    room: RoomData,
    tileset: BiomeTileset,
    biome: BiomePalette,
  ): void {
    const key = this.computeStaticFloorKey(room, biome);
    if (key !== this.floorCacheKey) {
      const fc = this.floorCacheCtx;
      fc.imageSmoothingEnabled = false;
      fc.clearRect(0, 0, VIRTUAL_W, VIRTUAL_H);
      this.drawFloorAndClutter(fc, room, tileset, biome);
      fc.save();
      fc.beginPath();
      fc.rect(ROOM_OFFSET_X, ROOM_OFFSET_Y, ROOM_INNER_W, ROOM_INNER_H);
      fc.clip();
      this.drawDecals(fc, room);
      fc.restore();
      this.floorCacheKey = key;
      this.floorCacheBakes++;
    } else {
      this.floorCacheHits++;
    }
    ctx.drawImage(this.floorCacheCanvas, 0, 0);
  }

  private bakeMinimapIcons(): Partial<Record<RoomType, HTMLCanvasElement>> {
    const bake = (rows: string[], palette: Record<string, string>): HTMLCanvasElement => {
      const h = rows.length;
      const w = rows[0].length;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      for (let y = 0; y < h; y++) {
        const row = rows[y];
        for (let x = 0; x < w; x++) {
          const ch = row[x];
          if (ch === '.' || ch === ' ') continue;
          const col = palette[ch];
          if (!col) continue;
          ctx.fillStyle = col;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      return c;
    };

    const K = '#0b0812';
    return {
      // Boss: 9x7 Horned Bone Skull with blazing crimson eyes
      boss: bake(
        [
          'R.KKKKK.R',
          'RKWWWWWKR',
          '.KWWWWWK.',
          '.KWRWRWK.',
          '.KWWKWWK.',
          '..KWKWK..',
          '..KKKKK..',
        ],
        { K, R: '#ff4252', W: '#fff2db' },
      ),
      // Reliquary / Treasure Vault: 9x7 3-Spire Golden Crown with Ruby Center Jewel
      reliquary: bake(
        [
          '.K.KKK.K.',
          'KYKKHKKYK',
          'KYYKYKYYK',
          'KYYYYYYYK',
          'KYYWRWYYK',
          'KGGGGGGGK',
          '.KKKKKKK.',
        ],
        { K, H: '#fff8c9', Y: '#ffd644', G: '#c98a24', W: '#fff4d6', R: '#ff4252' },
      ),
      // Shop: 7x9 Crisp Outlined Gold '$' Currency Sign
      shop: bake(
        [
          '..KKK..',
          '.KKHKK.',
          'KYYYYYK',
          'KYKHK..',
          '.KYYYK.',
          '..KHKYK',
          'KYYYYYK',
          '.KKHKK.',
          '..KKK..',
        ],
        { K, H: '#fff7bd', Y: '#ffd447' },
      ),
      // Altar of Grafting: 9x7 Glowing Teal Arcane Chalice with Violet Flame
      altar: bake(
        [
          '...KVK...',
          '.KKVPVKK.',
          'KTTTTTTTK',
          '.KTTBTTK.',
          '..KKTKK..',
          '.KTTTTTK.',
          '.KKKKKKK.',
        ],
        { K, T: '#45deb0', B: '#b8ffea', V: '#d480ff', P: '#ffffff' },
      ),
      // Gaze Challenge Arena: 9x7 Crossed Steel Swords with Fiery Clash Spark
      arena: bake(
        [
          'KWK...KWK',
          '.KWSKSWK.',
          '..KWSWK..',
          '..KGOGK..',
          '.KGGKGGK.',
          '.KOK.KOK.',
          '.KKK.KKK.',
        ],
        { K, W: '#ffffff', S: '#b5c7e0', G: '#f5c249', O: '#ff7033' },
      ),
      // Adventurer Hero Party: 9x7 Royal Azure & Gold Heraldic Kite Shield
      hero_party: bake(
        [
          '.KKKKKKK.',
          'KGGGGGGGK',
          'KGBBWBBGK',
          'KGBWWWBGK',
          '.KGBWBGK.',
          '..KGGGK..',
          '...KKK...',
        ],
        { K, G: '#f5c84c', B: '#3478f6', W: '#fff7cf' },
      ),
      // Secret Chamber (Treasure Vault): 7x9 Mystic Lavender '?' Question Mark
      secret: bake(
        [
          '.KKKKK.',
          'KVVVVVK',
          'KPK.KVK',
          '.KK.KVK',
          '..KVVKK',
          '..KPK..',
          '..KKK..',
          '..KPK..',
          '..KKK..',
        ],
        { K, V: '#cf7dff', P: '#f6dfff' },
      ),
      // Hidden Combat Miniboss Den: 7x9 Blazing Crimson-Gold '!' Alert Sigil
      secret_combat: bake(
        [
          '..KKK..',
          '.KRHRK.',
          '.KRRRK.',
          '.KRHRK.',
          '..KRK..',
          '..KKK..',
          '.KRHRK.',
          '..KKK..',
          '.......',
        ],
        { K, R: '#ff475c', H: '#ffe08a' },
      ),
      // Start / Entry Room: 7x7 Subtle Brass Compass Diamond
      start: bake(
        [
          '..KKK..',
          '.KKDKK.',
          'KKDDDKK',
          'KDDHDDK',
          'KKDDDKK',
          '.KKDKK.',
          '..KKK..',
        ],
        { K, D: '#c9ab6b', H: '#fff3cc' },
      ),
      // The Gilded Gullet Casino: 9x7 Golden Pip Die
      casino: bake(
        [
          '.KKKKKKK.',
          'KYYYYYYYK',
          'KYRYRYRYK',
          'KYYYRYRYK',
          'KYRYRYYYK',
          'KYYYYYYYK',
          '.KKKKKKK.',
        ],
        { K, Y: '#ffd54f', R: '#b51e37' },
      ),
      // The Sunken Arcade: 9x7 Neon Retro Joystick
      arcade: bake(
        [
          '...KKK...',
          '..KPPPK..',
          '...KCK...',
          '.KKCCCKK.',
          'KTTTTTTTK',
          'KTBTTBTTK',
          '.KKKKKKK.',
        ],
        { K, P: '#ff6ec7', C: '#6ef0d4', T: '#27546e', B: '#ffe066' },
      ),
      // The Spire Treasury: 9x7 Gilded Vault Crown
      treasury: bake(
        [
          'KK.KKK.KK',
          'KYKKYKKYK',
          'KYYYYYYYK',
          'KYYRWRYYK',
          'KYYYYYYYK',
          'KGGGGGGGK',
          '.KKKKKKK.',
        ],
        { K, Y: '#ffe066', G: '#c98e2a', R: '#ff5247', W: '#ffffff' },
      ),
    };
  }

  /** Draws a sprite with a crisp pixel-accurate silhouette tint (zero rectangular box bleed!). */
  private drawSpriteMasked(
    ctx: CanvasRenderingContext2D,
    spr: HTMLCanvasElement,
    x: number,
    y: number,
    tintColor: string,
  ): void {
    if (spr.width > this.tintCanvas.width || spr.height > this.tintCanvas.height) {
      this.tintCanvas.width = Math.max(this.tintCanvas.width, spr.width);
      this.tintCanvas.height = Math.max(this.tintCanvas.height, spr.height);
    }
    const tc = this.tintCtx;
    tc.imageSmoothingEnabled = false;
    tc.globalCompositeOperation = 'source-over';
    tc.clearRect(0, 0, spr.width, spr.height);
    tc.drawImage(spr, 0, 0);
    tc.globalCompositeOperation = 'source-atop';
    tc.fillStyle = tintColor;
    tc.fillRect(0, 0, spr.width, spr.height);
    tc.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.tintCanvas, 0, 0, spr.width, spr.height, x, y, spr.width, spr.height);
  }

  render(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const biome = getBiome(state.floor.level, state.player.variantId, state.floor.secretFloorId);
    const tileset = getBiomeTileset(state.floor.level, state.player.variantId, state.floor.secretFloorId);
    if (state.controlPrompts) {
      this.activePrompts = state.controlPrompts;
    }
    ctx.imageSmoothingEnabled = false;

    // Outer dungeon void backdrop
    ctx.fillStyle = biome.ambientTint;
    ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);

    const shakeX = state.shake > 0.1 ? Math.round((Math.random() - 0.5) * state.shake * 2) : 0;
    const shakeY = state.shake > 0.1 ? Math.round((Math.random() - 0.5) * state.shake * 2) : 0;

    ctx.save();
    ctx.translate(
      Math.round(shakeX + state.roomSlideOffsetX),
      Math.round(shakeY + state.roomSlideOffsetY),
    );

    // 1. Floor masonry tiles + static decals (cached offscreen per room to slash per-frame draw calls ~70%!)
    const customSpecial = hasCustomSpecialInterior(state.room.type);
    if (customSpecial) {
      drawSpecialRoomFloorInterior(ctx, state.room, state.time);
    } else {
      this.drawCachedFloorAndDecals(ctx, state.room, tileset, biome);
    }
    // 2. Floor-clipped dynamic ground tiles & liquid pools (strictly behind walls, doors & structures!)
    ctx.save();
    ctx.beginPath();
    ctx.rect(ROOM_OFFSET_X, ROOM_OFFSET_Y, ROOM_INNER_W, ROOM_INNER_H);
    ctx.clip();
    if (customSpecial) {
      this.drawDecals(ctx, state.room);
    }
    this.drawGroundTiles(ctx, state.room, tileset, biome, state.time);
    this.drawPools(ctx, state.pools, state.player, state.time, state.hostileOutlines);
    ctx.restore();
    // 3. Pre-baked 1:1 perspective stone wall frame + Bayer-dithered inner wall AO + doors + sconces + Special Room Wall Decor!
    this.drawRoomFrame(ctx, state.room, tileset, biome, state.player, state.time);
    drawSpecialRoomWallDecor(ctx, state.room, state.time);
    if (state.floor.secretFloorId) {
      drawSecretFloorInteriorDecor(ctx, state.room, state.floor.secretFloorId, state.time);
    }
    // 4. Floor controls & special chamber overlays (Trapdoor, Pact Portal, Secret Floor Portals)
    if (
      state.room.type === 'start' &&
      state.floor.level === 1 &&
      !state.floor.secretFloorId &&
      state.room.pedestals.length === 0 &&
      state.room.chests.length === 0
    ) {
      this.drawStartFloorGlyphs(ctx, biome);
    }
    this.drawSpecialFloorFeatures(ctx, state.room, state.floor, biome, state.player, state.time);

    // Central Eye Antimagic / Gorgon Cone underneath elevated props & entities (clipped to room interior)
    if (state.player.centralActiveTimer > 0 && state.player.centralLens !== 'prism') {
      ctx.save();
      ctx.beginPath();
      ctx.rect(ROOM_OFFSET_X, ROOM_OFFSET_Y, ROOM_INNER_W, ROOM_INNER_H);
      ctx.clip();
      drawStylizedCentralCone(ctx, state.player, state.time);
      ctx.restore();
    }

    // Crisp floor telegraphs for Boss Dashes, Sky Slams, Laser Sightlines, Oozeling Tethers, Frost Runes & Hero Abilities!
    const matriarch = state.room.enemies.find((e) => e.kind === 'boss_matriarch' && e.hp > 0 && e.spawnTimer <= 0);
    for (const e of state.room.enemies) {
      if (e.isBoss && e.hp > 0 && e.spawnTimer <= 0) {
        drawBossTelegraphs(ctx, e, state.time, state.room.enemies);
      } else if (e.isOozeling && e.hp > 0 && e.spawnTimer <= 0 && matriarch) {
        // Pulsing emerald merge tether warning player to pop Matriarch Oozelings before they heal her!
        ctx.save();
        ctx.strokeStyle = Math.sin(state.time * 18) > 0 ? '#c9ff8a' : '#4ce668';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(Math.round(e.x), Math.round(e.y));
        ctx.lineTo(Math.round(matriarch.x), Math.round(matriarch.y));
        ctx.stroke();
        ctx.restore();
      }
      // Depth V Frost Weaver floor snowflake rune telegraph under the player's feet!
      if (e.hp > 0 && e.runeTimer && e.runeTimer > 0 && e.runeX !== undefined && e.runeY !== undefined) {
        const rx = Math.round(e.runeX);
        const ry = Math.round(e.runeY);
        const prog = 1 - clamp(e.runeTimer / 0.85, 0, 1);
        const blink = Math.floor(state.time * 22) % 2 === 0;
        const r = 24;
        ctx.save();
        ctx.fillStyle = blink ? 'rgba(130, 240, 255, 0.24)' : 'rgba(60, 155, 220, 0.14)';
        ctx.beginPath();
        ctx.arc(rx, ry, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = blink ? '#ffffff' : '#80f5ff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(rx, ry, r, 0, Math.PI * 2);
        ctx.stroke();
        // Rotating 6-pointed frost snowflake spokes closing inward!
        const spin = state.time * 2.4;
        for (let s = 0; s < 3; s++) {
          const sa = spin + (s * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(rx - Math.cos(sa) * r * 0.85, ry - Math.sin(sa) * r * 0.85);
          ctx.lineTo(rx + Math.cos(sa) * r * 0.85, ry + Math.sin(sa) * r * 0.85);
          ctx.stroke();
        }
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(rx, ry, Math.max(3, Math.round(r * prog)), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      // Depth VI Mind-Leech Maw elastic psychic slow-tether connecting parasite -> Beholder!
      if (e.kind === 'mind_leech' && e.tetherActive) {
        const px = Math.round(state.player.x);
        const py = Math.round(state.player.y);
        const ex = Math.round(e.x);
        const ey = Math.round(e.y - 4);
        ctx.save();
        ctx.strokeStyle = '#e65cb8';
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        const midX = (ex + px) * 0.5 + Math.sin(state.time * 18 + e.id) * 6;
        const midY = (ey + py) * 0.5 + Math.cos(state.time * 16 + e.id) * 6;
        ctx.quadraticCurveTo(midX, midY, px, py);
        ctx.stroke();
        ctx.strokeStyle = '#ffe6fa';
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.95;
        ctx.stroke();
        // Slow indicator ring around Beholder while tethered
        ctx.strokeStyle = '#f576d1';
        ctx.beginPath();
        ctx.arc(px, py + 2, state.player.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      // Depth VIII Void Herald mini void rift portal telegraph tearing open near Beholder!
      if (e.kind === 'void_herald' && e.runeTimer && e.runeTimer > 0 && e.runeX !== undefined && e.runeY !== undefined) {
        const prog = 1 - clamp(e.runeTimer / 0.72, 0, 1);
        const rx = Math.round(e.runeX);
        const ry = Math.round(e.runeY);
        const blink = Math.floor(state.time * 24) % 2 === 0;
        ctx.save();
        ctx.fillStyle = blink ? 'rgba(200, 92, 255, 0.36)' : 'rgba(255, 71, 87, 0.25)';
        ctx.beginPath();
        ctx.ellipse(rx, ry, Math.round(6 + prog * 8), Math.round(12 + prog * 8), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = blink ? '#ffffff' : '#c85cff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
      // Depth VI Mycelial Shaman & Spore-Mother Sac healing spore pulse ring!
      if ((e.kind === 'fungal_shaman' || e.kind === 'mycelial_behemoth') && (e.healPulseTimer ?? 0) > 0) {
        const prog = 1 - clamp((e.healPulseTimer ?? 0) / 0.75, 0, 1);
        ctx.save();
        ctx.globalAlpha = (1 - prog) * 0.78;
        ctx.strokeStyle = e.kind === 'mycelial_behemoth' ? '#c4ff73' : '#a3ff57';
        ctx.lineWidth = e.kind === 'mycelial_behemoth' ? 2.5 : 2;
        ctx.beginPath();
        ctx.arc(Math.round(e.x), Math.round(e.y), Math.round(18 + prog * 96), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      // Depth VII Singularity Obelisk (Gravity Monolith): Inward Gravitational Pull + Expanding Golden Repulsion Ring!
      if (e.kind === 'gravity_monolith' && e.hp > 0) {
        const gx = Math.round(e.x);
        const gy = Math.round(e.y);
        if ((e.inhaleTimer ?? 0) > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(204, 130, 255, 0.42)';
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(gx, gy, 165, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          for (let ring = 0; ring < 2; ring++) {
            const phase = (state.time * 1.45 + ring * 0.5) % 1;
            const r = 155 * (1 - phase) + 18;
            ctx.strokeStyle = phase > 0.5 ? '#ffe382' : '#c77dff';
            ctx.lineWidth = 1.5;
            ctx.globalAlpha = 0.72 * Math.sin(phase * Math.PI);
            ctx.beginPath();
            ctx.arc(gx, gy, r, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }
        if ((e.repelPulseTimer ?? 0) > 0) {
          const prog = 1 - clamp((e.repelPulseTimer ?? 0) / 0.56, 0, 1);
          ctx.save();
          ctx.globalAlpha = (1 - prog) * 0.85;
          ctx.strokeStyle = '#ffe382';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(gx, gy, Math.round(18 + prog * 105), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
      // Depth II Abyssal Gulper (Bloated Toad) animated emerald suction pull vortex!
      if (e.kind === 'bloated_toad' && e.hp > 0 && (e.inhaleTimer ?? 0) > 0) {
        const gx = Math.round(e.x);
        const gy = Math.round(e.y);
        ctx.save();
        ctx.strokeStyle = 'rgba(130, 255, 130, 0.35)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(gx, gy, 155, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // 8 inward-streaming suction wind trails pulling toward gulper maw
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2 + state.time * 0.9;
          const phase = (state.time * 2.2 + k * 0.37) % 1;
          const rOuter = 135 * (1 - phase) + 18;
          const rInner = Math.max(14, rOuter - 24);
          ctx.strokeStyle = phase > 0.5 ? '#c9ff99' : '#5ee678';
          ctx.lineWidth = 1.5;
          ctx.globalAlpha = 0.75 * Math.sin(phase * Math.PI);
          ctx.beginPath();
          ctx.moveTo(gx + Math.cos(ang) * rOuter, gy + Math.sin(ang) * rOuter);
          ctx.lineTo(gx + Math.cos(ang) * rInner, gy + Math.sin(ang) * rInner);
          ctx.stroke();
        }
        ctx.restore();
      }
      // Depth III Aether Pylon Construct (Tesla Coil Golem) telegraph + LIVE crackling electric tether beam!
      if (e.kind === 'tesla_coil_golem' && e.hp > 0 && (e.coilChargeTimer ?? 0) > 0 && e.coilTargetId) {
        const linked = state.room.enemies.find((o) => o.id === e.coilTargetId && o.hp > 0 && o.spawnTimer <= 0);
        if (linked) {
          const x1 = Math.round(e.x);
          const y1 = Math.round(e.y - 3);
          const x2 = Math.round(linked.x);
          const y2 = Math.round(linked.y - 2);
          const isLive = (e.coilChargeTimer ?? 0) <= 1.2;
          ctx.save();
          if (!isLive) {
            // Dashed warning telegraph before the arc turns live!
            const blink = Math.floor(state.time * 20) % 2 === 0;
            ctx.strokeStyle = blink ? '#ffe875' : '#5ce1ff';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.arc(x2, y2, linked.radius + 4, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            // Crackling jagged LIVE blue-white electric tether!
            const segs = 7;
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len = Math.max(1, Math.hypot(dx, dy));
            const nx = -dy / len;
            const ny = dx / len;
            const drawBolt = (width: number, col: string, amp: number): void => {
              ctx.strokeStyle = col;
              ctx.lineWidth = width;
              ctx.beginPath();
              ctx.moveTo(x1, y1);
              for (let s = 1; s < segs; s++) {
                const t = s / segs;
                const jag = Math.sin(state.time * 52 + s * 4.3 + e.id) * amp;
                ctx.lineTo(x1 + dx * t + nx * jag, y1 + dy * t + ny * jag);
              }
              ctx.lineTo(x2, y2);
              ctx.stroke();
            };
            drawBolt(5, 'rgba(62, 212, 255, 0.45)', 5);
            drawBolt(2.5, '#5ce1ff', 4);
            drawBolt(1, '#ffffff', 3);
            ctx.strokeStyle = '#99f6ff';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(x2, y2, linked.radius + 4, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    }
    drawHeroTelegraphs(ctx, state.room.enemies, state.time);

    // 5. Y-sorted elevated props (rocks, urns, pillars), pedestals, pickups, bombs, enemies, Beholder!
    const drawList: { y: number; draw: () => void }[] = [];

    for (let r = 0; r < ROOM_ROWS; r++) {
      for (let c = 0; c < ROOM_COLS; c++) {
        const tile = state.room.tiles[r][c];
        if (
          tile !== 'rock' &&
          tile !== 'cracked_rock' &&
          tile !== 'urn' &&
          tile !== 'pillar' &&
          tile !== 'barrel' &&
          tile !== 'turret' &&
          tile !== 'sarcophagus' &&
          tile !== 'brazier' &&
          tile !== 'prism_pillar' &&
          tile !== 'spore_bulb' &&
          tile !== 'astral_beacon' &&
          tile !== 'vigilance_pillar'
        ) {
          continue;
        }
        const tx = ROOM_OFFSET_X + c * TILE_SIZE;
        const ty = ROOM_OFFSET_Y + r * TILE_SIZE;
        const hash = ((r * 19 + c * 37 + state.room.roomSeed) >>> 0);
        const sortY = ty + TILE_SIZE - 4;
        drawList.push({
          y: sortY,
          draw: () => this.drawElevatedProp(ctx, tile, tx, ty, hash, tileset, biome, state.room, state.time),
        });
      }
    }

    // Altar of Grafting Interactive Machines
    for (const m of state.room.machines) {
      drawList.push({ y: m.y + 4, draw: () => this.drawAltarMachine(ctx, m, state.player, state.time) });
    }

    // Quirky Underdark NPCs (Black Loch Denizens)
    if (state.room.npc) {
      const npc = state.room.npc;
      const isTalking = state.activeSpeech?.npcId === npc.id;
      drawList.push({ y: npc.y + 8, draw: () => this.drawRoomNpc(ctx, npc, state.player, state.time, isTalking) });
    }
    if (state.room.extraNpcs && state.room.extraNpcs.length > 0) {
      for (const npc of state.room.extraNpcs) {
        const isTalking = state.activeSpeech?.npcId === npc.id;
        drawList.push({ y: npc.y + 8, draw: () => this.drawRoomNpc(ctx, npc, state.player, state.time, isTalking) });
      }
    }

    // Gaze Challenge Arena Idol
    if (state.room.arena && !state.room.arena.active) {
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      drawList.push({
        y: cy + 4,
        draw: () => this.drawArenaIdol(ctx, cx, cy, state.room.arena!.completed, state.player, state.time),
      });
    }

    for (const ped of state.room.pedestals) {
      drawList.push({ y: ped.y + 4, draw: () => this.drawPedestal(ctx, ped, state.room.type, state.player, state.time) });
    }
    for (const ch of state.room.chests) {
      drawList.push({ y: ch.y + 4, draw: () => this.drawChest(ctx, ch, state.player, state.time) });
    }
    if (state.room.barrels && state.room.barrels.length > 0) {
      for (const bar of state.room.barrels) {
        drawList.push({
          y: bar.y + 10,
          draw: () => {
            const moving = Math.hypot(bar.vx, bar.vy) > 12;
            const wobbleX = moving ? Math.round(Math.sin(state.time * 28 + bar.id) * 0.9) : 0;
            const bx = Math.round(bar.x) - 14 + wobbleX;
            const by = Math.round(bar.y) - 15;
            // Grounded shadow beneath dynamic keg
            ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
            ctx.fillRect(Math.round(bar.x) - 10, Math.round(bar.y) + 6, 20, 5);
            ctx.drawImage(tileset.barrel, bx, by);
            if (Math.sin(state.time * 6 + bar.id * 1.7) > 0.4 || moving) {
              ctx.fillStyle = '#fff5b8';
              ctx.fillRect(bx + 13, by + 15, 2, 1);
            }
          },
        });
      }
    }
    for (const pk of state.room.pickups) {
      drawList.push({ y: pk.y + 2, draw: () => this.drawPickup(ctx, pk, state.player, state.time) });
    }
    for (const b of state.bombs) {
      drawList.push({ y: b.y + 2, draw: () => this.drawBomb(ctx, b, state.player, state.time, state.hostileOutlines) });
    }
    const liveClericInRoom = state.room.enemies.some((o) => o.kind === 'hero_cleric' && o.hp > 0);
    for (const e of state.room.enemies) {
      if (e.hp <= 0) {
        // Tier V–VIII Revivable Fallen Hero Spirit Marker while Sun Cleric still lives!
        if (e.isHero && e.floorLevel >= 5 && !e.heroState?.revivedOnce && liveClericInRoom) {
          const fx = Math.round(e.x);
          const fy = Math.round(e.y);
          drawList.push({
            y: fy - 12,
            draw: () => {
              ctx.save();
              ctx.globalAlpha = 0.45 + 0.2 * Math.sin(state.time * 6 + e.id);
              ctx.fillStyle = 'rgba(255, 224, 102, 0.22)';
              ctx.beginPath();
              ctx.arc(fx, fy + 2, 10, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#fff5b8';
              ctx.fillRect(fx - 1, fy - 6, 2, 11);
              ctx.fillRect(fx - 4, fy - 3, 8, 2);
              drawPixelText(ctx, 'FALLEN', fx, fy + 8, '#ffe073', 1, 'center');
              ctx.restore();
            },
          });
        }
        continue;
      }
      drawList.push({ y: e.y, draw: () => this.drawEnemy(ctx, e, state.time, state.room) });
    }
    for (const m of state.minions) {
      if (m.hp <= 0) continue;
      drawList.push({ y: m.y, draw: () => this.drawFriendlyMinion(ctx, m, state.time) });
    }
    if (state.player.mirrorClone && state.player.mirrorClone.life > 0) {
      const mc = state.player.mirrorClone;
      drawList.push({
        y: mc.y,
        draw: () => this.drawMirrorClone(ctx, state.player, mc, state.time),
      });
    }
    if (state.player.ophanimTurrets && state.player.ophanimTurrets.length > 0) {
      for (const tur of state.player.ophanimTurrets) {
        drawList.push({
          y: tur.y,
          draw: () => this.drawOphanimTurret(ctx, tur, state.time),
        });
      }
    }
    if (state.player.mirrorTurrets && state.player.mirrorTurrets.length > 0) {
      for (const mt of state.player.mirrorTurrets) {
        drawList.push({
          y: mt.y,
          draw: () => {
            const mx = Math.round(mt.x);
            const my = Math.round(mt.y + Math.sin(state.time * 7 + mt.x) * 2);
            ctx.save();
            ctx.globalAlpha = clamp(mt.life * 0.9, 0.35, 0.92);
            ctx.strokeStyle = '#78e6ff';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(mx, my, 9 + Math.sin(state.time * 10) * 1.2, 0, Math.PI * 2);
            ctx.stroke();
            const orb = this.items.eyeOrbs.mirror_twin;
            ctx.drawImage(orb, mx - 8, my - 8);
            ctx.restore();
          },
        });
      }
    }
    drawList.push({
      y: state.player.y,
      draw: () => this.drawBeholder(ctx, state.player, state.tentacles, state.time, state.isFiring),
    });

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

    // 6. Emissive beams & projectiles (strict Z-order: player attacks underneath at softened opacity, hostile attacks ON TOP!)
    this.drawBeams(ctx, state.beams, state.time, state.playerShotOpacity, state.hostileOutlines);
    this.drawProjectiles(ctx, state.projectiles, state.playerShotOpacity, state.hostileOutlines);
    this.drawParticles(ctx, state.particles, state.showDamageNumbers);

    // 7. Stepped Bayer-dithered torchlight halos & floating biome atmosphere motes (trimmed in Performance mode!)
    if (this.performanceMode !== 'performance') {
      this.drawDitherTorchHalos(ctx, tileset, state.time);
      this.drawAmbientMotes(ctx, state.room, biome, state.time);
    }

    ctx.restore();

    // In-World Pixel-Art NPC Speech Bubble (replaces heavy dialogue modal!)
    if (state.activeSpeech && state.bossIntroTimer <= 0) {
      this.drawActiveNpcSpeechBubble(ctx, state.activeSpeech, state.time);
    }

    // In-Dungeon Proximity RPG Tooltip Card (Pedestals, Scrolls, Special Room Machines!)
    if (state.showItemTooltips && state.bossIntroTimer <= 0 && !state.activeSpeech) {
      this.drawProximityTooltip(ctx, state.room, state.player);
    }

    // Screen-space pixel crosshair & HUD
    this.drawCrosshair(ctx, state.aimX, state.aimY, state.player);
    this.drawHUD(ctx, state);

    // v6.0 Ocular Iris Floor Transition Wipe
    if (state.floorTransition) {
      this.drawFloorTransitionOverlay(ctx, state.floorTransition, state.time);
    }
  }

  private drawFloorAndClutter(
    ctx: CanvasRenderingContext2D,
    room: RoomData,
    tileset: BiomeTileset,
    biome: BiomePalette,
  ): void {
    for (let r = 0; r < ROOM_ROWS; r++) {
      for (let c = 0; c < ROOM_COLS; c++) {
        const tx = ROOM_OFFSET_X + c * TILE_SIZE;
        const ty = ROOM_OFFSET_Y + r * TILE_SIZE;
        const h = ((r * 73 + c * 41 + room.roomSeed) >>> 0);
        // Weighted toward clean flagstones with occasional cracks, runes, moss
        const mod = h % 16;
        const variant =
          mod < 5 ? 0 : mod < 8 ? 4 : mod < 10 ? 1 : mod < 12 ? 2 : mod < 14 ? 5 : 3;
        ctx.drawImage(tileset.floorTiles[variant], tx, ty);

        // Non-blocking decorative clutter on open floor tiles away from doorways
        if (room.tiles[r][c] === 'floor' && r > 0 && r < ROOM_ROWS - 1 && c > 0 && c < ROOM_COLS - 1) {
          const clutterHash = ((r * 131 + c * 97 + room.roomSeed) >>> 0) % 23;
          if (clutterHash < 3) {
            const spr = tileset.clutter[clutterHash % tileset.clutter.length];
            const ox = (h % 12) + 2;
            const oy = ((h >>> 4) % 12) + 2;
            ctx.drawImage(spr, tx + ox, ty + oy);
          }
        }
      }
    }

    // Room corner gothic cobwebs / cistern moss mats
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

    // Ceremonial floor rug / sigil carpet inside special rooms
    if (
      room.type === 'reliquary' ||
      room.type === 'shop' ||
      room.type === 'pact' ||
      room.type === 'altar' ||
      room.type === 'arena' ||
      room.type === 'casino' ||
      room.type === 'arcade' ||
      room.type === 'treasury'
    ) {
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      const col =
        room.type === 'reliquary'
          ? biome.accentDark
          : room.type === 'shop'
            ? '#243a47'
            : room.type === 'altar'
              ? '#183638'
              : room.type === 'arena'
                ? '#3d1c19'
                : room.type === 'casino'
                  ? '#4a1324'
                  : room.type === 'arcade'
                    ? '#112536'
                    : room.type === 'treasury'
                      ? '#382a12'
                      : '#3a144d';
      const trim =
        room.type === 'reliquary'
          ? biome.accentMid
          : room.type === 'shop'
            ? '#4a7f91'
            : room.type === 'altar'
              ? '#4cb5a3'
              : room.type === 'arena'
                ? '#c76838'
                : room.type === 'casino'
                  ? '#e8b948'
                  : room.type === 'arcade'
                    ? '#40d6cf'
                    : room.type === 'treasury'
                      ? '#ffd54f'
                      : '#8e3bc4';
      ctx.save();
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = col;
      ctx.fillRect(cx - 118, cy - 34, 236, 72);
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 116.5, cy - 32.5, 233, 69);
      ctx.strokeRect(cx - 113.5, cy - 29.5, 227, 63);
      ctx.restore();
    }
  }

  private drawRoomFrame(
    ctx: CanvasRenderingContext2D,
    room: RoomData,
    tileset: BiomeTileset,
    biome: BiomePalette,
    player: PlayerState,
    time: number,
  ): void {
    const ox = ROOM_OFFSET_X - WALL_THICK_X;
    const oy = ROOM_OFFSET_Y - WALL_THICK_Y;
    ctx.drawImage(tileset.wallFrame, ox, oy);

    // Depth VIII Throne of the First Eye: Glowing carved North-wall relief eyes actively track the Beholder's position!
    if (biome.id === 'throne') {
      const eyeXs = [
        ROOM_OFFSET_X + 32 + 8,
        ROOM_OFFSET_X + 132 + 8,
        ROOM_OFFSET_X + ROOM_INNER_W - 148 + 8,
        ROOM_OFFSET_X + ROOM_INNER_W - 48 + 8,
      ];
      const eyeY = ROOM_OFFSET_Y - WALL_THICK_Y + 17 + 10;
      const irisCol = biome.eyeGlow ?? biome.torchMid;
      for (const ex of eyeXs) {
        const ang = Math.atan2(player.y - eyeY, player.x - ex);
        const px = Math.round(ex + Math.cos(ang) * 3);
        const py = Math.round(eyeY + Math.sin(ang) * 1);
        ctx.fillStyle = irisCol;
        ctx.fillRect(px - 2, py - 1, 4, 3);
        ctx.fillStyle = biome.torchCore;
        ctx.fillRect(px - 1, py - 1, 2, 2);
        ctx.fillStyle = biome.ink;
        ctx.fillRect(px, py, 1, 2);
      }
    }

    // 4-Frame Animated 1:1 Iron Wall Sconces
    const sconceFrame = tileset.sconces[Math.floor(time * 9) % tileset.sconces.length];
    const sconceCoords = [
      [ROOM_OFFSET_X + 78, ROOM_OFFSET_Y - 22],
      [ROOM_OFFSET_X + ROOM_INNER_W - 92, ROOM_OFFSET_Y - 22],
      [ROOM_OFFSET_X + 78, ROOM_OFFSET_Y + ROOM_INNER_H + 8],
      [ROOM_OFFSET_X + ROOM_INNER_W - 92, ROOM_OFFSET_Y + ROOM_INNER_H + 8],
    ];
    for (const [tx, ty] of sconceCoords) {
      ctx.drawImage(sconceFrame, tx, ty);
    }

    // Ornate 1:1 Archway Doors on N/S/E/W walls
    const dirs: Direction[] = ['N', 'S', 'E', 'W'];
    for (const dir of dirs) {
      const door = room.doors[dir];
      if (!door) continue;
      drawOrnateDoor(ctx, dir, door, biome, time);
    }

    // Visible House Xorlarrin South Return Archway inside Vaelora's Pact Shrine!
    if (room.type === 'pact') {
      drawPactExitArchway(ctx, biome, time);
      const exitX = Math.round(ROOM_OFFSET_X + ROOM_INNER_W / 2);
      const exitY = ROOM_OFFSET_Y + ROOM_INNER_H;
      const nearExit = dist(player.x, player.y, exitX, exitY) <= 68;
      drawPixelText(
        ctx,
        nearExit ? 'EXIT SHRINE' : 'EXIT',
        exitX,
        exitY - 12,
        nearExit ? '#ffe0ff' : '#d68fff',
        1,
        'center',
      );
    }
  }

  private drawStartFloorGlyphs(ctx: CanvasRenderingContext2D, biome: BiomePalette): void {
    const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
    const cp = this.activePrompts;
    ctx.save();
    ctx.globalAlpha = 0.6;
    if (cp.device === 'gamepad') {
      drawPixelText(ctx, 'L-STICK: FLOAT   R-STICK: AIM & FIRE', cx, cy - 60, biome.accentBright, 1, 'center', biome.ink);
      drawPixelText(ctx, `${cp.dash}: DASH   ${cp.centralEye}: CENTRAL EYE`, cx, cy - 46, '#f2c864', 1, 'center', biome.ink);
      drawPixelText(ctx, `${cp.bomb}: BOMB   ${cp.scroll}: SCROLL   ${cp.wheel}: WHEEL`, cx, cy + 50, biome.accentBright, 1, 'center', biome.ink);
      drawPixelText(ctx, `${cp.interact}: TALK / CHEST / ALTAR   ${cp.pause}: MENU`, cx, cy + 64, biome.wallTrim, 1, 'center', biome.ink);
    } else {
      drawPixelText(ctx, 'WASD: FLOAT   MOUSE: AIM & FIRE', cx, cy - 60, biome.accentBright, 1, 'center', biome.ink);
      drawPixelText(ctx, `${cp.dash}: DASH   ${cp.centralEye} / RMB: CENTRAL EYE`, cx, cy - 46, '#f2c864', 1, 'center', biome.ink);
      drawPixelText(ctx, `${cp.bomb}: BOMB   ${cp.scroll}: SCROLL   ${cp.wheel}: WHEEL`, cx, cy + 50, biome.accentBright, 1, 'center', biome.ink);
      drawPixelText(ctx, `${cp.interact}: TALK / CHEST / ALTAR   HOLD R: NEW SEED`, cx, cy + 64, biome.wallTrim, 1, 'center', biome.ink);
    }
    ctx.restore();
  }

  private drawDecals(ctx: CanvasRenderingContext2D, room: RoomData): void {
    for (const d of room.decals) {
      ctx.save();
      ctx.globalAlpha = d.kind === 'crater' ? 0.82 : 0.5;
      ctx.fillStyle = d.color;
      const r = Math.round(d.radius);
      ctx.fillRect(d.x - r, d.y - Math.round(r * 0.6), r * 2, Math.round(r * 1.2));
      ctx.fillRect(d.x - Math.round(r * 0.6), d.y - r, Math.round(r * 1.2), r * 2);
      if (d.kind === 'bone') {
        ctx.fillStyle = '#cfc5b0';
        ctx.fillRect(d.x - 4, d.y - 1, 7, 2);
        ctx.fillRect(d.x + 2, d.y + 3, 4, 2);
      }
      ctx.restore();
    }
  }

  private drawPortalPromptPill(
    ctx: CanvasRenderingContext2D,
    text: string,
    cx: number,
    y: number,
    color: string,
  ): void {
    const w = measurePixelText(text, 1) + 10;
    const x = Math.round(clamp(cx - w / 2, 10, VIRTUAL_W - w - 10));
    const py = Math.round(y);
    ctx.save();
    ctx.fillStyle = 'rgba(8, 5, 16, 0.9)';
    ctx.fillRect(x, py - 2, w, 11);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, py - 1.5, w - 1, 10);
    drawPixelText(ctx, text, x + w / 2, py, color, 1, 'center');
    ctx.restore();
  }

  private drawFloorTransitionOverlay(
    ctx: CanvasRenderingContext2D,
    tr: FloorTransitionRender,
    time: number,
  ): void {
    const ease = (t: number) => t * t * (3 - 2 * t);
    let openness = 0;
    if (tr.phase === 'closing') {
      openness = Math.max(0, 1 - ease(clamp(tr.progress, 0, 1)));
    } else if (tr.phase === 'hold') {
      openness = 0;
    } else {
      openness = ease(clamp(tr.progress, 0, 1));
    }

    const fx = Math.round(clamp(tr.focusX, 40, VIRTUAL_W - 40));
    const fy = Math.round(clamp(tr.focusY, 40, VIRTUAL_H - 40));
    const maxR = Math.hypot(VIRTUAL_W, VIRTUAL_H) * 0.72;
    const rx = Math.round(maxR * openness);
    const ry = Math.round(maxR * openness * 0.66);

    ctx.save();
    if (rx <= 2 || ry <= 2) {
      ctx.fillStyle = tr.tintColor;
      ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);
    } else {
      // Ocular Eyelid / Iris Shutter clipping out the center eye aperture
      ctx.beginPath();
      ctx.rect(0, 0, VIRTUAL_W, VIRTUAL_H);
      ctx.ellipse(fx, fy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = tr.tintColor;
      ctx.fill('evenodd');

      // Glowing pixel-stepped iris rim + 8 subtle Beholder eye-stalk shimmer rays
      ctx.strokeStyle = tr.ringColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(fx, fy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.ellipse(fx, fy, Math.max(1, rx - 2), Math.max(1, ry - 2), 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = tr.ringColor;
      for (let i = 0; i < 8; i++) {
        const a = time * 2.4 + (i * Math.PI) / 4;
        const ix = fx + Math.cos(a) * rx;
        const iy = fy + Math.sin(a) * ry;
        const ox = fx + Math.cos(a) * (rx + 18);
        const oy = fy + Math.sin(a) * (ry + 12);
        ctx.beginPath();
        ctx.moveTo(Math.round(ix), Math.round(iy));
        ctx.lineTo(Math.round(ox), Math.round(oy));
        ctx.stroke();
      }
    }

    // Centered transition title while the ocular shutter is closed or nearly closed
    const labelAlpha =
      tr.phase === 'hold'
        ? 1
        : tr.phase === 'closing'
          ? clamp((tr.progress - 0.55) / 0.35, 0, 1)
          : clamp((0.42 - tr.progress) / 0.35, 0, 1);

    if (labelAlpha > 0.04 && tr.label) {
      ctx.globalAlpha = labelAlpha;
      const cy = Math.round(VIRTUAL_H / 2);
      const cx = Math.round(VIRTUAL_W / 2);
      // Small glowing pixel eye emblem above label
      ctx.fillStyle = tr.ringColor;
      ctx.fillRect(cx - 7, cy - 18, 14, 2);
      ctx.fillRect(cx - 9, cy - 16, 18, 4);
      ctx.fillRect(cx - 7, cy - 12, 14, 2);
      ctx.fillStyle = '#08050f';
      ctx.fillRect(cx - 2, cy - 16, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 1, cy - 15, 2, 2);

      drawPixelText(ctx, tr.label, cx, cy - 2, '#fff4d6', 1, 'center', '#08050f');
      // Subtle horizontal rule
      const lw = Math.min(180, measurePixelText(tr.label, 1) + 20);
      ctx.fillStyle = tr.ringColor;
      ctx.fillRect(Math.round(cx - lw / 2), cy + 10, lw, 1);
    }
    ctx.restore();
  }

  private drawSpecialFloorFeatures(
    ctx: CanvasRenderingContext2D,
    room: RoomData,
    floor: FloorData,
    biome: BiomePalette,
    player: PlayerState,
    time: number,
  ): void {
    drawTrapdoorAndPact(ctx, room.trapdoorOpen, room.pactPortalOpen, biome, time);

    const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const act = this.activePrompts.interact;
    const bob = Math.round(Math.sin(time * 7) * 1.5);

    if (room.trapdoorOpen) {
      const ty = ROOM_OFFSET_Y + 46;
      const nextTier = floor.secretFloorId
        ? Math.min(8, floor.returnToTier ?? floor.level + 1)
        : Math.min(8, floor.level + 1);
      const liftLabel = floor.secretFloorId ? `RETURN TIER ${nextTier}` : `ASCEND TIER ${nextTier}`;
      drawPixelText(ctx, liftLabel, cx, ROOM_OFFSET_Y + 71, '#8cf5ff', 1, 'center');
      if (dist(player.x, player.y, cx, ty) <= 38) {
        this.drawPortalPromptPill(
          ctx,
          `[${act}] ${floor.secretFloorId ? `RETURN TO TIER ${nextTier}` : `ASCEND TO TIER ${nextTier}`}`,
          cx,
          ty - 32 + bob,
          '#ffe073',
        );
      }
    }
    if (room.pactPortalOpen) {
      const px = cx + 78;
      const py = ROOM_OFFSET_Y + 46;
      drawPixelText(ctx, 'PACT', px, ROOM_OFFSET_Y + 71, '#dfa6ff', 1, 'center');
      if (dist(player.x, player.y, px, py) <= 38) {
        this.drawPortalPromptPill(ctx, `[${act}] ENTER PACT SHRINE`, px, py - 32 + bob, '#f0b8ff');
      }
    }
    if (room.secretPortal) {
      drawSecretPortal(ctx, room, room.secretPortal, biome, time);
      const sp = getSecretPortalPos(room);
      const isGuild = room.secretPortal === 'guildhall';
      const isLoch = room.secretPortal === 'black_loch';
      const label = isGuild ? 'GUILDHALL' : isLoch ? 'BLACK LOCH' : 'DEEP RIFT';
      const col = isGuild ? '#ffe066' : isLoch ? '#4af5d8' : '#5cf2de';
      drawPixelText(ctx, label, sp.x, sp.y + 23, col, 1, 'center');
      if (dist(player.x, player.y, sp.x, sp.y) <= 38) {
        if (isGuild) {
          const seals = player.guildSeals ?? 0;
          const canEnter = seals >= 2;
          this.drawPortalPromptPill(
            ctx,
            canEnter ? `[${act}] ENTER GUILDHALL (2 SEALS)` : `NEED 2 SEALS (${seals}/2)`,
            sp.x,
            sp.y - 30 + bob,
            canEnter ? '#ffe066' : '#ff7878',
          );
        } else if (isLoch) {
          this.drawPortalPromptPill(ctx, `[${act}] ENTER THE BLACK LOCH`, sp.x, sp.y - 30 + bob, '#4af5d8');
        } else {
          this.drawPortalPromptPill(ctx, `[${act}] ENTER MIND-FLAYER DEEP`, sp.x, sp.y - 30 + bob, '#5cf2de');
        }
      }
    }
  }

  private drawPools(
    ctx: CanvasRenderingContext2D,
    pools: GroundPool[],
    player: PlayerState,
    time: number,
    hostileOutlines: boolean,
  ): void {
    const dangerPulse = Math.floor(time * 10) % 2 === 0;
    const dangerRim = dangerPulse ? '#ff2945' : '#ff8fa0';

    // Pass 1: Friendly / non-damaging pools underneath; Pass 2: Lethal player-damaging pools ON TOP!
    const ordered = [...pools].sort((a, b) => {
      const aHurts = (!a.fromPlayer && a.kind === 'spore') || (!a.fromPlayer && !player.stats.trueLevitation) ? 1 : 0;
      const bHurts = (!b.fromPlayer && b.kind === 'spore') || (!b.fromPlayer && !player.stats.trueLevitation) ? 1 : 0;
      return aHurts - bHurts;
    });

    for (const pool of ordered) {
      const alpha = clamp(pool.life / 1.0, 0.25, 0.9);
      const r = Math.round(pool.radius);
      const px = Math.round(pool.x);
      const py = Math.round(pool.y);
      const hurtsPlayer =
        pool.kind === 'mycelium_bloom'
          ? false
          : (!pool.fromPlayer && pool.kind === 'spore') || (!pool.fromPlayer && !player.stats.trueLevitation);

      if (pool.kind === 'mycelium_bloom') {
        // Friendly Living Mycelium Carpet (bloom_rift): bioluminescent fungal bed that slows/poisons foes!
        ctx.save();
        ctx.globalAlpha = alpha * 0.36;
        ctx.fillStyle = '#2d8c3c';
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = alpha * 0.28;
        ctx.fillStyle = '#8ef542';
        ctx.beginPath();
        ctx.arc(px, py, Math.round(r * 0.68), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = alpha * 0.68;
        ctx.strokeStyle = Math.floor(time * 6 + px) % 2 === 0 ? '#72f2b3' : '#f576d1';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Tiny bioluminescent fungal fruiting caps & hyphae specks
        for (let m = 0; m < 6; m++) {
          const ma = m * 1.05 + px * 0.08;
          const mr = r * (0.28 + (m % 3) * 0.24);
          const mx = Math.round(px + Math.cos(ma) * mr);
          const my = Math.round(py + Math.sin(ma) * mr);
          ctx.fillStyle = m % 2 === 0 ? '#b8ff57' : '#ff8ae0';
          ctx.fillRect(mx - 1, my - 1, 2, 2);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(mx, my - 1, 1, 1);
        }
        ctx.restore();
        continue;
      }

      if (pool.kind === 'stasis') {
        ctx.save();
        ctx.globalAlpha = alpha * 0.34;
        ctx.fillStyle = '#257d78';
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = alpha * 0.72;
        ctx.strokeStyle = '#6cf2dd';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.stroke();
        // 4 cardinal gold clockwork tick pips + slow rotating clock hand
        ctx.fillStyle = '#fff0a8';
        ctx.fillRect(px - 1, py - r - 1, 2, 3);
        ctx.fillRect(px - 1, py + r - 2, 2, 3);
        ctx.fillRect(px - r - 1, py - 1, 3, 2);
        ctx.fillRect(px + r - 2, py - 1, 3, 2);
        const handA = time * 1.4;
        ctx.strokeStyle = '#fff5bd';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(Math.round(px + Math.cos(handA) * (r * 0.62)), Math.round(py + Math.sin(handA) * (r * 0.62)));
        ctx.stroke();
        ctx.restore();
        continue;
      }

      if (pool.kind === 'caltrop') {
        // Rank 3+ Guild Ranger Caltrop Snare Field: glinting iron 4-point spikes that snare non-flying Beholders!
        ctx.save();
        ctx.globalAlpha = hurtsPlayer ? alpha * 0.42 : alpha * 0.22;
        ctx.fillStyle = '#2b2436';
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        if (hurtsPlayer && hostileOutlines) {
          ctx.globalAlpha = alpha * 0.9;
          ctx.strokeStyle = dangerRim;
          ctx.lineWidth = 1.25;
          ctx.setLineDash([4, 3]);
          ctx.lineDashOffset = -time * 12;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.globalAlpha = hurtsPlayer ? alpha * 0.96 : alpha * 0.52;
        for (let sp = 0; sp < 6; sp++) {
          const sa = sp * 1.047 + (px % 7) * 0.2;
          const sr = sp === 0 ? 2 : r * (0.36 + (sp % 2) * 0.28);
          const sx = Math.round(px + Math.cos(sa) * sr);
          const sy = Math.round(py + Math.sin(sa) * sr);
          ctx.fillStyle = '#0b0812';
          ctx.fillRect(sx - 2, sy - 1, 5, 3);
          ctx.fillRect(sx - 1, sy - 3, 3, 5);
          ctx.fillStyle = '#a3b4cc';
          ctx.fillRect(sx - 1, sy, 3, 1);
          ctx.fillRect(sx, sy - 2, 1, 3);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx, sy - 2, 1, 1);
        }
        ctx.restore();
        continue;
      }

      if (pool.kind === 'spore') {
        // Depth VI Churning Bioluminescent Toxic Spore Cloud (hurts grounded AND flying players -> crimson danger perimeter!)
        ctx.save();
        ctx.globalAlpha = alpha * 0.44;
        ctx.fillStyle = '#9e2678';
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = alpha * 0.34;
        ctx.fillStyle = '#6ec93e';
        ctx.beginPath();
        ctx.arc(px + Math.round(Math.sin(time * 3 + px) * 4), py + Math.round(Math.cos(time * 2.6 + py) * 3), Math.round(r * 0.72), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = pool.fromPlayer ? alpha * 0.65 : alpha * 0.92;
        if (hostileOutlines && !pool.fromPlayer) {
          ctx.strokeStyle = '#0b0812';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = dangerRim;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 3]);
          ctx.lineDashOffset = -time * 16;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.strokeStyle = Math.floor(time * 8 + px) % 2 === 0 ? '#f576d1' : '#a3ff57';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        // Drifting pixel spores floating inside cloud
        for (let sp = 0; sp < 5; sp++) {
          const sa = time * 1.4 + sp * 1.25 + px * 0.1;
          const sr = r * (0.25 + (sp % 3) * 0.24);
          ctx.fillStyle = sp % 2 === 0 ? '#d9ff8c' : '#ffb8ee';
          ctx.fillRect(Math.round(px + Math.cos(sa) * sr), Math.round(py + Math.sin(sa * 0.8) * sr), 2, 2);
        }
        ctx.restore();
        continue;
      }

      ctx.save();
      const mainCol =
        pool.kind === 'napalm'
          ? '#e85d22'
          : pool.kind === 'acid'
            ? '#2ea846'
            : pool.kind === 'ink'
              ? '#1b0f29'
              : '#257d3b';
      const hiCol =
        pool.kind === 'napalm'
          ? '#ffe066'
          : pool.kind === 'acid'
            ? '#a3ff66'
            : pool.kind === 'ink'
              ? '#64328f'
              : '#7df585';

      // Friendly pools (and enemy ground pools you're flying safely over!) render recessed & softer;
      // lethal pools render high-contrast with an unmistakable pulsing crimson danger border!
      ctx.globalAlpha = hurtsPlayer ? alpha * 0.72 : alpha * 0.44;
      ctx.fillStyle = mainCol;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();

      // Subtle inner swirl/bubbles
      ctx.globalAlpha = hurtsPlayer ? alpha * 0.9 : alpha * 0.58;
      ctx.fillStyle = hiCol;
      const b1x = px + Math.round(Math.sin(time * 5 + px) * (r * 0.45));
      const b1y = py + Math.round(Math.cos(time * 4 + py) * (r * 0.35));
      ctx.fillRect(b1x, b1y, 3, 3);
      ctx.fillRect(px - (b1x - px), py - (b1y - py), 2, 2);

      if (hurtsPlayer && hostileOutlines) {
        // Dark contrast edge + marching crimson danger perimeter ring!
        ctx.globalAlpha = alpha * 0.95;
        ctx.strokeStyle = '#0b0812';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = dangerRim;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 3]);
        ctx.lineDashOffset = -time * 14;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (!pool.fromPlayer && player.stats.trueLevitation && hostileOutlines) {
        // Flying safely over an enemy ground puddle: muted dotted ring (clearly non-threatening!)
        ctx.globalAlpha = alpha * 0.45;
        ctx.strokeStyle = '#9aa8b8';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 4]);
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }
  }

  private drawGroundTiles(
    ctx: CanvasRenderingContext2D,
    room: RoomData,
    tileset: BiomeTileset,
    biome: BiomePalette,
    time: number,
  ): void {
    const spikeFrame = tileset.spikes[Math.floor(time * 2.5) % tileset.spikes.length];
    const waterFrameIdx = Math.floor(time * 7.5) % 4;
    const hasActiveEnemy = room.enemies.some((e) => e.hp > 0 && e.spawnTimer <= 0);
    for (let r = 0; r < ROOM_ROWS; r++) {
      for (let c = 0; c < ROOM_COLS; c++) {
        const tile = room.tiles[r][c];
        const x = ROOM_OFFSET_X + c * TILE_SIZE;
        const y = ROOM_OFFSET_Y + r * TILE_SIZE;

        if (tile === 'pit') {
          const pitAbove = r > 0 && room.tiles[r - 1][c] === 'pit';
          const pitLeft = c > 0 && room.tiles[r][c - 1] === 'pit';
          const pitRight = c < ROOM_COLS - 1 && room.tiles[r][c + 1] === 'pit';

          ctx.drawImage(pitAbove ? tileset.pitDeep : tileset.pitWallTop, x, y);

          // Crisp side-edge masonry curbs when neighboring tile is solid floor
          if (!pitLeft) {
            ctx.fillStyle = biome.ink;
            ctx.fillRect(x, y, 2, TILE_SIZE);
            ctx.fillStyle = biome.pitLip;
            ctx.fillRect(x + 1, y, 1, TILE_SIZE);
          }
          if (!pitRight) {
            ctx.fillStyle = biome.ink;
            ctx.fillRect(x + TILE_SIZE - 2, y, 2, TILE_SIZE);
          }

          // Depth II Sunken Cisterns: Animated rushing waterfall cascades + overhanging moss spilling into pits!
          if (biome.id === 'cisterns' && !pitAbove) {
            const dropY = Math.floor((time * 36 + c * 9) % 20);
            // Overhanging verdigris moss fringe along North pit lip
            ctx.fillStyle = biome.accentMid;
            ctx.fillRect(x + 5, y + 1, 5, 3);
            ctx.fillRect(x + 22, y + 1, 4, 2);
            // Twin foaming turquoise waterfall streams pouring down into abyss
            ctx.fillStyle = '#317d8a';
            ctx.fillRect(x + 10, y + 3, 2, 23);
            ctx.fillRect(x + 20, y + 3, 2, 21);
            ctx.fillStyle = '#87f0d4';
            ctx.fillRect(x + 10, y + 3 + dropY, 2, 4);
            ctx.fillRect(x + 20, y + 3 + ((dropY + 10) % 20), 2, 4);
            ctx.fillStyle = '#e6fff9';
            ctx.fillRect(x + 10, y + 2, 2, 2);
            ctx.fillRect(x + 20, y + 2, 2, 2);
          } else if (biome.id === 'forge') {
            // Depth IV Ashen Forge: Animated bubbling molten magma chasms!
            const lavaTop = pitAbove ? y + 1 : y + 16;
            const lavaH = pitAbove ? TILE_SIZE - 2 : TILE_SIZE - 17;
            if (lavaH > 3) {
              const drift = Math.floor((time * 10 + r * 7 + c * 11) % 20);
              ctx.fillStyle = '#e04814';
              ctx.fillRect(x + 2, lavaTop, TILE_SIZE - 4, lavaH);
              ctx.fillStyle = '#ff7b29';
              ctx.fillRect(x + 4 + (drift % 10), lavaTop + 2, 12, 3);
              if (lavaH > 10) {
                ctx.fillRect(x + 14 - (drift % 9), lavaTop + 9, 11, 3);
              }
              // Popping molten lava blister highlight
              const pop = Math.sin(time * 5 + r * 3 + c * 5) > 0.35;
              if (pop) {
                ctx.fillStyle = '#ffe066';
                ctx.fillRect(x + 8 + ((r * 7 + c * 5) % 14), lavaTop + 3 + ((r * 3) % Math.max(2, lavaH - 5)), 3, 2);
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(x + 9 + ((r * 7 + c * 5) % 14), lavaTop + 3 + ((r * 3) % Math.max(2, lavaH - 5)), 1, 1);
              }
            }
          } else if (biome.id === 'sanctum' && !pitAbove) {
            // Depth V Hoarfrost Sanctum: shimmering glacial cyan crystal veins on crevice walls!
            ctx.fillStyle = '#5bbce0';
            ctx.fillRect(x + 6, y + 4, 2, 11);
            ctx.fillRect(x + 22, y + 6, 2, 9);
            if (Math.sin(time * 4 + r * 3 + c * 5) > 0.4) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(x + 6, y + 5, 1, 3);
              ctx.fillRect(x + 22, y + 8, 1, 2);
            }
          } else if (biome.id === 'abyss' && !pitAbove) {
            // Depth VI Mycelial Abyss: gnarly mossy root tendrils & glowing neon spore specks clinging to chasm rim!
            ctx.fillStyle = '#3c4a38';
            ctx.fillRect(x + 6, y + 2, 2, 14);
            ctx.fillRect(x + 15, y + 3, 2, 10);
            ctx.fillRect(x + 24, y + 2, 2, 15);
            ctx.fillStyle = Math.sin(time * 3.5 + c * 5) > 0 ? '#a3ff57' : '#f576d1';
            ctx.fillRect(x + 6, y + 14, 2, 2);
            ctx.fillRect(x + 24, y + 15, 2, 2);
          } else if (biome.id === 'observatory') {
            // Depth VII Astral Observatory: Twinkling multi-color pixel starfield suspended in the void pit!
            const starTop = pitAbove ? y + 1 : y + 10;
            const starH = pitAbove ? TILE_SIZE - 2 : TILE_SIZE - 11;
            if (starH > 4) {
              for (let s = 0; s < 5; s++) {
                const h = ((r * 131 + c * 97 + s * 53 + room.roomSeed) >>> 0);
                const sx = x + 3 + (h % 26);
                const sy = starTop + ((h >>> 5) % Math.max(2, starH - 2));
                const twinkle = Math.sin(time * (2.5 + (s % 3)) + h * 0.13);
                if (twinkle > -0.35) {
                  ctx.fillStyle =
                    s === 0 ? '#ffffff' : s === 1 ? '#9ce8ff' : s === 2 ? '#ffe382' : s === 3 ? '#d996ff' : '#ffffff';
                  ctx.fillRect(sx, sy, 1, 1);
                  if (twinkle > 0.72 && s < 2) {
                    ctx.fillRect(sx - 1, sy, 3, 1);
                    ctx.fillRect(sx, sy - 1, 1, 3);
                  }
                }
              }
            }
          }
        } else if (tile === 'warp_sigil') {
          const wFrame = tileset.warpSigil[Math.floor(time * 4.5 + r + c) % tileset.warpSigil.length];
          ctx.drawImage(wFrame, x, y);
        } else if (tile === 'mycelium') {
          ctx.drawImage(tileset.mycelium, x, y);
          if (Math.sin(time * 4.2 + r * 5 + c * 9) > 0.72) {
            ctx.fillStyle = '#d9ff8c';
            ctx.fillRect(x + 11 + ((r * 7 + c * 3) % 10), y + 10 + ((r * 3 + c * 5) % 10), 2, 2);
          }
        } else if (tile === 'ice_floor') {
          ctx.drawImage(tileset.iceFloor, x, y);
          if (Math.sin(time * 3.5 + r * 7 + c * 11) > 0.78) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(x + 9, y + 11, 2, 1);
            ctx.fillRect(x + 10, y + 10, 1, 3);
          }
        } else if (tile === 'lava_vent') {
          const bossIgnisPhase1 = room.enemies.some((e) => e.kind === 'boss_ignis' && e.hp > 0 && e.phase < 2);
          const erupting = !room.cleared && hasActiveEnemy && !bossIgnisPhase1 && room.lavaVentTimer > 3.15;
          const telegraph = !room.cleared && hasActiveEnemy && !bossIgnisPhase1 && room.lavaVentTimer < 0.85;
          const spr = erupting
            ? tileset.lavaVent.erupting
            : telegraph
              ? tileset.lavaVent.telegraph
              : tileset.lavaVent.idle;
          ctx.drawImage(spr, x, y);
          if (telegraph) {
            const rise = Math.floor((time * 24 + r * 5 + c * 7) % 8);
            ctx.fillStyle = '#fff5b8';
            ctx.fillRect(x + 15, y + 14 - rise, 2, 3);
          }
        } else if (tile === 'water_n' || tile === 'water_s' || tile === 'water_e' || tile === 'water_w') {
          const dir = tile === 'water_n' ? 'N' : tile === 'water_s' ? 'S' : tile === 'water_e' ? 'E' : 'W';
          ctx.drawImage(tileset.waterCurrent[dir][waterFrameIdx], x, y);
        } else if (tile === 'bubble_vent') {
          // v6.0 Black Loch Thermal Bubble Vent: glowing teal seabed crater with bubbling updraft telegraph!
          const bTimer = room.bubbleVentTimer ?? 2.6;
          const telegraph = !room.cleared && hasActiveEnemy && bTimer < 0.8;
          const erupting = !room.cleared && hasActiveEnemy && bTimer > 3.0;
          ctx.fillStyle = '#061521';
          ctx.fillRect(x + 7, y + 7, 18, 18);
          ctx.fillStyle = erupting ? '#78ffe0' : telegraph ? '#4af5d8' : '#185463';
          ctx.fillRect(x + 9, y + 9, 14, 14);
          ctx.fillStyle = erupting ? '#ffffff' : '#082433';
          ctx.fillRect(x + 12, y + 12, 8, 8);
          const rise = Math.floor((time * (telegraph ? 32 : 14) + r * 5 + c * 7) % 14);
          ctx.fillStyle = telegraph || erupting ? '#ffffff' : '#78ffe0';
          ctx.fillRect(x + 13, y + 18 - rise, 2, 2);
          ctx.fillRect(x + 17, y + 20 - ((rise + 6) % 14), 2, 2);
        } else if (tile === 'slime_vent') {
          const erupting = !room.cleared && hasActiveEnemy && room.slimeVentTimer > 3.65;
          const bubbling = !room.cleared && hasActiveEnemy && room.slimeVentTimer < 1.1;
          const ventSpr = erupting
            ? tileset.slimeVent.erupting
            : bubbling
              ? tileset.slimeVent.bubbling
              : tileset.slimeVent.idle;
          ctx.drawImage(ventSpr, x, y);
          if (bubbling) {
            const rise = Math.floor((time * 18 + r * 5 + c * 7) % 7);
            ctx.fillStyle = '#a8ff78';
            ctx.fillRect(x + 14, y + 16 - rise, 3, 3);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(x + 15, y + 16 - rise, 1, 1);
          }
        } else if (tile === 'conduit_plate') {
          const cPhase = !room.cleared && hasActiveEnemy ? getConduitPhase(room.hazardClock) : 'idle';
          ctx.drawImage(tileset.conduitPlate[cPhase], x, y);
        } else if (tile === 'spikes') {
          ctx.drawImage(spikeFrame, x, y);
        } else if (tile === 'toggle_spikes') {
          const phase = getToggleSpikePhase(room.hazardClock);
          const spr =
            phase === 'extended'
              ? tileset.toggleSpikes.extended
              : phase === 'telegraph'
                ? tileset.toggleSpikes.telegraph
                : tileset.toggleSpikes.recessed;
          ctx.drawImage(spr, x, y);
        }
      }
    }

    // Depth III Paired Aether Conduit Plates: charging warning sightlines & live jagged electric tether arcs!
    if (!room.cleared && hasActiveEnemy) {
      const cPhase = getConduitPhase(room.hazardClock);
      if (cPhase !== 'idle') {
        const pairs = getConduitPairs(room);
        const blink = Math.floor(time * 22) % 2 === 0;
        for (const pair of pairs) {
          if (cPhase === 'charging') {
            ctx.save();
            ctx.strokeStyle = blink ? '#fff3b8' : '#5ce1ff';
            ctx.lineWidth = blink ? 2 : 1;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(pair.x1, pair.y1);
            ctx.lineTo(pair.x2, pair.y2);
            ctx.stroke();
            ctx.restore();
          } else {
            drawStylizedBeam(
              ctx,
              {
                x1: pair.x1,
                y1: pair.y1,
                x2: pair.x2,
                y2: pair.y2,
                color: '#5ce1ff',
                coreColor: '#ffffff',
                width: 4,
                life: 1,
                maxLife: 1,
                jagged: true,
              },
              time,
            );
          }
        }
      }
    }

    // Depth VII Paired Warp Sigils subtle color-coded pair rings + Astral Relay Beacon expanding golden shock-rings!
    const warpPairs = getWarpSigilPairs(room);
    if (warpPairs.length > 0) {
      ctx.save();
      for (const pair of warpPairs) {
        const col = pair.pairIdx % 2 === 0 ? '#9ce8ff' : '#d996ff';
        const rr = 12 + Math.sin(time * 5 + pair.pairIdx) * 1.5;
        ctx.strokeStyle = col;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.arc(pair.xA, pair.yA, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(pair.xB, pair.yB, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (!room.cleared && hasActiveEnemy) {
      const pulse = getAstralBeaconPulse(room.hazardClock);
      if (pulse.phase !== 'idle') {
        ctx.save();
        for (let r = 0; r < ROOM_ROWS; r++) {
          for (let c = 0; c < ROOM_COLS; c++) {
            if (room.tiles[r][c] !== 'astral_beacon') continue;
            const bx = ROOM_OFFSET_X + c * TILE_SIZE + TILE_SIZE / 2;
            const by = ROOM_OFFSET_Y + r * TILE_SIZE + TILE_SIZE / 2;
            if (pulse.phase === 'charging') {
              ctx.strokeStyle = Math.floor(time * 18) % 2 === 0 ? '#ffffff' : '#ffe382';
              ctx.lineWidth = 1.5;
              ctx.globalAlpha = 0.45 + pulse.progress * 0.45;
              ctx.beginPath();
              ctx.arc(bx, by, 14 + (1 - pulse.progress) * 10, 0, Math.PI * 2);
              ctx.stroke();
            } else {
              ctx.strokeStyle = '#ffe382';
              ctx.lineWidth = 3;
              ctx.globalAlpha = Math.max(0.2, 0.85 * (1 - pulse.progress * 0.55));
              ctx.beginPath();
              ctx.arc(bx, by, Math.round(pulse.radius), 0, Math.PI * 2);
              ctx.stroke();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.arc(bx, by, Math.round(pulse.radius), 0, Math.PI * 2);
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }

      // Depth VIII Vigilance Obelisks: thin sweeping crimson warning sensor laser sightlines!
      ctx.save();
      for (let r = 0; r < ROOM_ROWS; r++) {
        for (let c = 0; c < ROOM_COLS; c++) {
          if (room.tiles[r][c] !== 'vigilance_pillar') continue;
          const ox = ROOM_OFFSET_X + c * TILE_SIZE + TILE_SIZE / 2;
          const oy = ROOM_OFFSET_Y + r * TILE_SIZE + TILE_SIZE / 2 - 8;
          const ang = getVigilanceSweepAngle(room.hazardClock, c, r);
          // Simple step raycast stopping cleanly at solid pillars/rocks/walls
          let ex = ox + Math.cos(ang) * 18;
          let ey = oy + Math.sin(ang) * 18;
          const dx = Math.cos(ang) * 6;
          const dy = Math.sin(ang) * 6;
          for (let step = 0; step < 36; step++) {
            ex += dx;
            ey += dy;
            if (
              ex <= ROOM_OFFSET_X + 2 ||
              ex >= ROOM_OFFSET_X + ROOM_INNER_W - 2 ||
              ey <= ROOM_OFFSET_Y + 2 ||
              ey >= ROOM_OFFSET_Y + ROOM_INNER_H - 2
            ) {
              break;
            }
            const tc = Math.floor((ex - ROOM_OFFSET_X) / TILE_SIZE);
            const tr = Math.floor((ey - ROOM_OFFSET_Y) / TILE_SIZE);
            if (tc >= 0 && tc < ROOM_COLS && tr >= 0 && tr < ROOM_ROWS) {
              const tk = room.tiles[tr][tc];
              if (tk === 'rock' || tk === 'pillar' || tk === 'vigilance_pillar') break;
            }
          }
          ctx.strokeStyle = 'rgba(255, 56, 73, 0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(Math.round(ex), Math.round(ey));
          ctx.stroke();
          ctx.strokeStyle = '#ff949e';
          ctx.lineWidth = 1;
          ctx.setLineDash([5, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      ctx.restore();
    }
  }

  private drawElevatedProp(
    ctx: CanvasRenderingContext2D,
    tile:
      | 'rock'
      | 'cracked_rock'
      | 'urn'
      | 'pillar'
      | 'barrel'
      | 'turret'
      | 'sarcophagus'
      | 'brazier'
      | 'prism_pillar'
      | 'spore_bulb'
      | 'astral_beacon'
      | 'vigilance_pillar',
    x: number,
    y: number,
    hash: number,
    tileset: BiomeTileset,
    biome: BiomePalette,
    room: RoomData,
    time: number,
  ): void {
    if (tile === 'rock') {
      ctx.drawImage(tileset.rocks[hash % tileset.rocks.length], x, y);
    } else if (tile === 'cracked_rock') {
      ctx.drawImage(tileset.crackedRock, x, y);
      if (Math.sin(time * 4.5 + hash) > 0.65) {
        ctx.fillStyle = biome.torchCore;
        ctx.fillRect(x + 15, y + 14, 2, 1);
        ctx.fillRect(x + 15, y + 13, 1, 3);
      }
    } else if (tile === 'urn') {
      ctx.drawImage(tileset.urns[hash % tileset.urns.length], x + 2, y + 2);
    } else if (tile === 'pillar') {
      ctx.drawImage(tileset.pillar, x, y - 8);
    } else if (tile === 'prism_pillar') {
      ctx.drawImage(tileset.prismPillar, x, y - 8);
      if (Math.sin(time * 5 + hash) > 0.5) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 13, y + 6, 3, 1);
        ctx.fillRect(x + 14, y + 5, 1, 3);
      }
    } else if (tile === 'spore_bulb') {
      const frame = tileset.sporeBulb[Math.floor(time * 3.8 + hash) % tileset.sporeBulb.length];
      ctx.drawImage(frame, x + 2, y + 1);
    } else if (tile === 'astral_beacon') {
      const frame = tileset.astralBeacon[Math.floor(time * 4.5 + hash) % tileset.astralBeacon.length];
      ctx.drawImage(frame, x, y - 8);
    } else if (tile === 'vigilance_pillar') {
      ctx.drawImage(tileset.vigilancePillar, x, y - 8);
      if (Math.sin(time * 8 + hash) > 0.35) {
        ctx.fillStyle = biome.torchCore;
        ctx.fillRect(x + 15, y + 4, 2, 2);
      }
    } else if (tile === 'barrel') {
      ctx.drawImage(tileset.barrel, x + 2, y + 1);
      // Subtle warning ember pulse on explosive powder keg sigil
      if (Math.sin(time * 6 + hash) > 0.4) {
        ctx.fillStyle = '#fff5b8';
        ctx.fillRect(x + 15, y + 16, 2, 1);
      }
    } else if (tile === 'turret') {
      const hasActiveEnemy = room.enemies.some((e) => e.hp > 0 && e.spawnTimer <= 0);
      const charging = !room.cleared && hasActiveEnemy && room.turretTimer < 0.55;
      ctx.drawImage(charging ? tileset.turretCharging : tileset.turretIdle, x, y - 5);
      if (charging) {
        const chargePct = clamp(1 - room.turretTimer / 0.55, 0, 1);
        const eyeX = x + 16;
        const eyeY = y + 9;
        const pulse = Math.sin(time * 28) > 0;
        const glowR = 2 + Math.round(chargePct * 3);
        ctx.save();
        ctx.globalAlpha = 0.45 + chargePct * 0.45;
        ctx.fillStyle = pulse ? '#ffe680' : '#ff4057';
        ctx.fillRect(eyeX - glowR, eyeY - 1, glowR * 2, 2);
        ctx.fillRect(eyeX - 1, eyeY - glowR, 2, glowR * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(eyeX - 1, eyeY - 1, 2, 2);
        ctx.restore();
      }
    } else if (tile === 'sarcophagus') {
      const hasActiveEnemy = room.enemies.some((e) => e.hp > 0 && e.spawnTimer <= 0);
      const rattling = !room.cleared && hasActiveEnemy && room.sarcophagusTimer < 0.9;
      const shakeX = rattling ? Math.round(Math.sin(time * 42 + hash) * 1.2) : 0;
      ctx.drawImage(rattling ? tileset.sarcophagusRattle : tileset.sarcophagus, x + shakeX, y - 5);
    } else if (tile === 'brazier') {
      const frame = tileset.brazier[Math.floor(time * 8 + hash) % tileset.brazier.length];
      ctx.drawImage(frame, x, y - 5);
      // Warm soft ember glow highlight around top of brazier bowl
      if (Math.sin(time * 7 + hash) > 0.25) {
        ctx.fillStyle = '#fff3b8';
        ctx.fillRect(x + 15 + ((hash % 3) - 1), y - 2, 1, 1);
      }
    }
  }

  private drawAltarMachine(
    ctx: CanvasRenderingContext2D,
    m: RoomData['machines'][0],
    player: PlayerState,
    time: number,
  ): void {
    const mx = Math.round(m.x);
    const my = Math.round(m.y);
    const animIdx = Math.floor(time * 3.2 + m.id) % 2;

    let spr: HTMLCanvasElement;
    let title = '';
    let col = '#ffe066';
    let costText = '';
    const actBtn = this.activePrompts.interact;
    let promptLabel = `[${actBtn}] USE`;

    if (m.kind === 'slot_machine') {
      const spinLeft = m.spinTimer ?? 0;
      const isSpinning = spinLeft > 0;
      const spinIdx = isSpinning ? Math.floor(time * 18) % 2 : animIdx;
      const cost = m.costTeeth ?? 5;
      spr = this.specialArt.slotMachine[spinIdx];
      title = 'OCULAR SLOTS';
      col = '#ff6b8b';
      costText = isSpinning ? 'SPINNING...' : m.usesLeft > 0 ? `${cost}T (${m.usesLeft}X)` : 'EMPTY';
      promptLabel = isSpinning ? 'ROLLING...' : `[${actBtn}] SPIN ${cost}T`;
    } else if (m.kind === 'shell_game') {
      const cost = m.costTeeth ?? 10;
      spr = this.specialArt.shellTable[animIdx];
      title = 'SKULL SHELLS';
      col = '#6ef0d4';
      costText = m.usesLeft > 0 ? `${cost}T (${m.usesLeft}/3)` : 'CLOSED';
      promptLabel = `[${actBtn}] PLAY ${cost}T`;
    } else if (m.kind === 'fortune_wheel') {
      const cost = m.costTeeth ?? 18;
      spr = this.specialArt.fortuneWheel[animIdx];
      title = 'LOCH WHEEL';
      col = '#ffd54f';
      costText = m.usesLeft > 0 ? `${cost}T (${m.usesLeft}X)` : 'SPENT';
      promptLabel = `[${actBtn}] SPIN ${cost}T`;
    } else if (m.kind === 'arcade_cabinet' && m.cabinetGame) {
      const info = ARCADE_CABINETS[m.cabinetGame];
      const cost = m.costTeeth ?? 8;
      const maxU = m.maxUses ?? 3;
      spr = this.specialArt.arcadeCabinets[m.cabinetGame][animIdx];
      title = info.title;
      col = info.accentColor;
      costText = m.usesLeft > 0 ? `${cost}T (${m.usesLeft}/${maxU})` : 'SOLD OUT';
      promptLabel = `[${actBtn}] INSERT ${cost}T`;
    } else if (m.kind === 'prize_counter') {
      spr = this.specialArt.prizeCounter;
      title = 'PRIZE COUNTER';
      col = '#ffe066';
      costText = `TIX: ${player.arcadeTickets ?? 0}`;
      promptLabel = `[${actBtn}] REDEEM`;
    } else if (m.kind === 'donation_coffer') {
      const banked = progression.getTreasuryDonated();
      spr = m.jammed ? this.specialArt.donationCoffer.jammed : this.specialArt.donationCoffer.active;
      title = 'TREASURY BANK';
      col = m.jammed ? '#9c8ea8' : '#ffe066';
      costText = banked >= 999 ? '999/999 MAX' : `${String(banked).padStart(3, '0')}/999T`;
      promptLabel = banked >= 999 ? `[${actBtn}] BLESSING` : m.jammed ? 'JAMMED!' : `[${actBtn}] DEPOSIT`;
    } else if (m.kind === 'restock_lever') {
      spr = this.specialArt.restockLever;
      title = 'RESTOCK';
      col = '#6ef0d4';
      costText = m.usesLeft > 0 ? `${m.costTeeth ?? 10}T (${m.usesLeft}X)` : 'SPENT';
      promptLabel = `[${actBtn}] RESTOCK`;
    } else if (m.kind === 'psionic_shrine') {
      spr = this.specialArt.psionicShrine[animIdx];
      title = 'PSIONIC SHRINE';
      col = '#5cf2de';
      costText = m.usesLeft > 0 ? '1 ASTRAL / 25T' : 'RIFT OPEN';
      promptLabel = `[${actBtn}] AWAKEN DEEP`;
    } else if (m.kind === 'tidal_sluice') {
      spr = this.specialArt.psionicShrine[animIdx];
      title = 'TIDAL SLUICE';
      col = '#4af5d8';
      costText = m.usesLeft > 0 ? '1K+1B / 20T' : 'WHIRLPOOL OPEN';
      promptLabel = `[${actBtn}] OPEN BLACK LOCH`;
    } else {
      spr =
        m.kind === 'reroll'
          ? this.items.machines.reroll
          : m.kind === 'fusion'
            ? this.items.machines.fusion
            : this.items.machines.blood_bowl;
      title = m.kind === 'reroll' ? 'REROLL EYE' : m.kind === 'fusion' ? 'FUSE TIER' : 'BLOOD BOWL';
      col = m.kind === 'reroll' ? '#d699ff' : m.kind === 'fusion' ? '#ffe066' : '#ff6373';
      costText =
        m.usesLeft <= 0
          ? 'SPENT'
          : m.kind === 'blood_bowl'
            ? '1/2 HEART'
            : `${m.costTeeth}T (${m.usesLeft}X)`;
    }

    ctx.save();
    if (m.usesLeft <= 0) ctx.globalAlpha = 0.45;
    ctx.drawImage(spr, mx - Math.floor(spr.width / 2), my - Math.floor(spr.height * 0.65));
    ctx.restore();

    // Live Staggered 3-Reel Visual Strip floating above Ocular Slot Machine (locks left-to-right before payout!)
    if (m.kind === 'slot_machine') {
      const syms: ('tooth' | 'heart' | 'key' | 'skull' | 'eye' | 'crown')[] = ['tooth', 'heart', 'key', 'skull', 'eye', 'crown'];
      const spinLeft = m.spinTimer ?? 0;
      const spinning = spinLeft > 0;
      const reels = m.lastReels ?? ['tooth', 'eye', 'crown'];
      const lockThresholds = [0.92, 0.48, 0.08];
      const rw = 36;
      const rx = mx - 18;
      const ry = my - 37;
      ctx.fillStyle = '#0b0812';
      ctx.fillRect(rx - 1, ry - 1, rw + 2, 14);
      ctx.strokeStyle = spinning ? (Math.floor(time * 12) % 2 === 0 ? '#ffe066' : '#ff6b8b') : '#e8b948';
      ctx.lineWidth = 1;
      ctx.strokeRect(rx - 0.5, ry - 0.5, rw + 1, 13);
      for (let r = 0; r < 3; r++) {
        const reelStillRolling = spinning && spinLeft > lockThresholds[r];
        const s = reelStillRolling ? syms[Math.floor(time * 26 + r * 3) % syms.length] : reels[r];
        const cellX = rx + 2 + r * 11;
        if (spinning && !reelStillRolling) {
          // Subtle golden highlight behind freshly locked reel!
          ctx.fillStyle = 'rgba(255, 224, 102, 0.22)';
          ctx.fillRect(cellX - 1, ry + 1, 11, 10);
        }
        ctx.drawImage(this.specialArt.slotSymbols[s], cellX, ry + 1);
      }
      drawPixelText(ctx, title, mx, my - 46, m.usesLeft > 0 || spinning ? col : '#706880', 1, 'center');
    } else {
      drawPixelText(ctx, title, mx, my - 26, m.usesLeft > 0 ? col : '#706880', 1, 'center');
    }
    drawPixelText(ctx, costText, mx, my + 14, m.usesLeft > 0 ? '#e8dcc4' : '#635b73', 1, 'center');

    if (m.usesLeft > 0 && (m.spinTimer ?? 0) <= 0 && dist(player.x, player.y, m.x, m.y) <= 42) {
      const bob = Math.round(Math.sin(time * 7) * 1.5);
      const pyPrompt = m.kind === 'slot_machine' ? my - 56 + bob : my - 36 + bob;
      drawPixelText(ctx, promptLabel, mx, pyPrompt, '#ffffff', 1, 'center');
    }
  }

  private drawArenaIdol(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    completed: boolean,
    player: PlayerState,
    time: number,
  ): void {
    const spr = completed ? this.items.machines.arena_idol_spent : this.items.machines.arena_idol;
    ctx.drawImage(spr, Math.round(cx - 14), Math.round(cy - 18));
    if (!completed) {
      const near = dist(player.x, player.y, cx, cy) <= 44;
      const bob = Math.round(Math.sin(time * 6) * 1.5);
      drawPixelText(ctx, '3-WAVE GAUNTLET', cx, cy - 28, '#ff9c4d', 1, 'center');
      drawPixelText(ctx, near ? `[${this.activePrompts.interact}] BEGIN CHALLENGE` : 'PRIZE: EYE / RELIC', cx, cy + 16 + (near ? bob : 0), near ? '#ffffff' : '#ffe073', 1, 'center');
    }
  }

  private drawChest(
    ctx: CanvasRenderingContext2D,
    ch: RoomData['chests'][0],
    player: PlayerState,
    time: number,
  ): void {
    const cx = Math.round(ch.x);
    const cy = Math.round(ch.y);
    const spr =
      ch.tier === 'gilded'
        ? ch.opened
          ? this.items.chests.gildedOpen
          : this.items.chests.gildedClosed
        : ch.opened
          ? this.items.chests.ironOpen
          : this.items.chests.ironClosed;

    // Grounded dark floor shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(cx - 11, cy + 6, 22, 4);

    // Subtle Mimic tell for observant dungeon crawlers: faint 1px lid twitch + tiny amber eye glint every ~2.9s
    const mimicTell = !ch.opened && ch.isMimic && ((time + ch.tellPhase) % 2.9) < 0.24;
    const drawX = cx - Math.floor(spr.width / 2);
    const drawY = cy - Math.floor(spr.height / 2) - 2 + (mimicTell ? -1 : 0);
    ctx.drawImage(spr, drawX, drawY);

    if (mimicTell) {
      // Twin tiny amber-crimson eyes peeking out from the shadowed lid seam!
      ctx.fillStyle = '#ff4757';
      ctx.fillRect(cx - 5, drawY + 11, 2, 1);
      ctx.fillRect(cx + 3, drawY + 11, 2, 1);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(cx - 4, drawY + 11, 1, 1);
      ctx.fillRect(cx + 3, drawY + 11, 1, 1);
    } else if (!ch.opened && ch.tier === 'gilded' && Math.sin(time * 4.5 + ch.tellPhase) > 0.6) {
      // Subtle royal gold glint sparkle on Gilded Chests
      ctx.fillStyle = '#fff5b8';
      ctx.fillRect(cx - 7, drawY + 4, 2, 1);
      ctx.fillRect(cx - 7, drawY + 3, 1, 3);
    }

    if (!ch.opened && dist(player.x, player.y, ch.x, ch.y) <= 42) {
      const bob = Math.round(Math.sin(time * 7) * 1.5);
      const hasKey = !ch.locked || player.keys > 0;
      const prompt = !ch.locked ? `[${this.activePrompts.interact}] OPEN` : hasKey ? `[${this.activePrompts.interact}] UNLOCK (1 KEY)` : 'LOCKED (NEED KEY)';
      drawPixelText(ctx, prompt, cx, drawY - 10 + bob, hasKey ? '#ffe073' : '#ff7878', 1, 'center');
    }
  }

  private drawPedestal(
    ctx: CanvasRenderingContext2D,
    ped: RoomData['pedestals'][0],
    roomType: RoomData['type'],
    player: PlayerState,
    time: number,
  ): void {
    const px = Math.round(ped.x);
    const py = Math.round(ped.y);

    // Choose room-themed carved altar pedestal!
    const altarSpr =
      roomType === 'pact' || ped.priceHearts
        ? this.items.pedestals.pact
        : roomType === 'shop' || ped.priceTeeth
          ? this.items.pedestals.shop
          : this.items.pedestals.reliquary;
    ctx.drawImage(altarSpr, px - 15, py - 9);
    if (ped.taken) return;

    const bob = Math.round(Math.sin(ped.bobPhase) * 2.5);
    let glowCol = '#ffe066';
    let label = '';
    let itemSpr: HTMLCanvasElement | null = null;

    if (ped.itemType === 'eye') {
      const def = EYE_DEFINITIONS[ped.itemId as EyeId];
      glowCol = def.color;
      label = (ped.storedTier ?? 1) >= 2 ? `${def.tierNames[(ped.storedTier ?? 1) - 1]} (T${ped.storedTier})` : def.name;
      itemSpr = this.items.eyeOrbs[def.id];
    } else if (ped.itemType === 'relic') {
      const relic = RELIC_BY_ID[ped.itemId];
      glowCol = relic?.color ?? '#c77dff';
      label = relic?.name ?? ped.itemId;
      itemSpr = this.items.relics[ped.itemId] ?? this.items.relics.split_cornea;
    } else if (ped.itemType === 'lens') {
      const lens = CENTRAL_LENSES[ped.itemId as CentralLensId];
      glowCol = lens.color;
      label = lens.name;
      itemSpr = this.items.lenses[lens.id];
    }

    // Subtle Bayer-dithered arcane aura halo behind floating treasure
    ctx.save();
    ctx.fillStyle = glowCol;
    const itemCenterY = py - 18 + bob;
    for (let dy = -11; dy <= 11; dy++) {
      for (let dx = -11; dx <= 11; dx++) {
        const d = Math.hypot(dx, dy) / 11;
        if (d < 1 && bayerThreshold(px + dx, itemCenterY + dy) < (1 - d) * 0.45) {
          ctx.fillRect(px + dx, itemCenterY + dy, 1, 1);
        }
      }
    }
    ctx.restore();

    // Floating 16x16 hand-crafted pixel artifact sprite!
    if (itemSpr) {
      ctx.drawImage(itemSpr, px - 8, py - 26 + bob);
    }

    // Rising subtle magic pixel sparks around active pedestal
    for (let s = 0; s < 3; s++) {
      const p = (time * 0.9 + s * 0.33 + ped.id * 0.17) % 1;
      const sx = Math.round(px + Math.sin(time * 3 + s * 2.4) * 9);
      const sy = Math.round(py - 8 - p * 22);
      ctx.fillStyle = p < 0.3 ? '#ffffff' : glowCol;
      ctx.fillRect(sx, sy, 1, 1);
    }

    drawPixelText(ctx, label, px, py - 35 + bob, glowCol, 1, 'center');

    // Explicit [E] SWAP prompt floating above Central Eye Lens pedestals & full-wheel Eye pedestals!
    const effPedPrice = ped.priceTeeth ? getEffectiveShopPrice(player, ped.priceTeeth) : undefined;
    const isFullEyeSwap = ped.itemType === 'eye' && needsEyeSocketSwap(player, ped.itemId as EyeId);
    if ((ped.itemType === 'lens' || isFullEyeSwap) && dist(player.x, player.y, ped.x, ped.y) <= 48) {
      const promptBob = Math.round(Math.sin(time * 7) * 1.5);
      const pactGoldCost = ped.priceHearts ? ped.priceHearts * 5 : 0;
      const canPayPact =
        !ped.priceHearts ||
        (player.greedScale && player.teeth >= pactGoldCost) ||
        (player.maxRedHp >= ped.priceHearts &&
          (player.maxRedHp - ped.priceHearts > 0 || player.astralHp > 0));
      const canAfford = (!effPedPrice || player.teeth >= effPedPrice) && canPayPact;
      const actKey = this.activePrompts.interact;
      const prompt = effPedPrice
        ? `[${actKey}] BUY & SWAP (${effPedPrice}T)`
        : ped.priceHearts
          ? `[${actKey}] PACT & SWAP`
          : isFullEyeSwap
            ? `[${actKey}] SWAP EYE SOCKET`
            : `[${actKey}] SWAP CENTRAL EYE`;
      drawPixelText(ctx, prompt, px, py - 45 + promptBob, canAfford ? '#ffe073' : '#ff7878', 1, 'center');
    }

    // Ornate Price Plaque underneath Shop / Pact pedestals
    if (effPedPrice) {
      ctx.fillStyle = '#0b0812';
      ctx.fillRect(px - 22, py + 12, 44, 11);
      ctx.strokeStyle = player.stats.goldenToothCrown ? '#6ef582' : '#a87d2e';
      ctx.lineWidth = 1;
      ctx.strokeRect(px - 21.5, py + 12.5, 43, 10);
      drawPixelText(ctx, `${effPedPrice}T`, px, py + 14, player.stats.goldenToothCrown ? '#9effa8' : '#ffe073', 1, 'center');
    } else if (ped.priceHearts) {
      const heartCost = Math.max(1, Math.round(ped.priceHearts / 2));
      const toothPact = player.greedScale ? ped.priceHearts * 5 : 0;
      const canGoldPact = player.greedScale && player.teeth >= toothPact;
      const plaqueW = player.greedScale ? 64 : heartCost > 1 ? 58 : 52;
      ctx.fillStyle = '#14060d';
      ctx.fillRect(px - plaqueW / 2, py + 12, plaqueW, 11);
      ctx.strokeStyle = canGoldPact ? '#e8b948' : '#a8293b';
      ctx.lineWidth = 1;
      ctx.strokeRect(px - plaqueW / 2 + 0.5, py + 12.5, plaqueW - 1, 10);
      drawPixelText(
        ctx,
        player.greedScale ? `${toothPact}T / -${heartCost}H` : `-${heartCost} HEART${heartCost > 1 ? 'S' : ''}`,
        px,
        py + 14,
        canGoldPact ? '#ffe073' : '#ff6373',
        1,
        'center',
      );
    }
  }

  private drawPickup(ctx: CanvasRenderingContext2D, pk: RoomData['pickups'][0], player: PlayerState, time: number): void {
    // Flashing scatter warning on Mimic-Maw spilled Gold Teeth right before they vanish!
    if (pk.despawnTimer !== undefined && pk.despawnTimer < 2.2 && Math.floor(time * 14) % 2 === 0) {
      return;
    }
    const x = Math.round(pk.x);
    const y = Math.round(pk.y + Math.sin(pk.bobPhase) * 1.8);
    const animIdx = Math.floor(time * 4.5 + pk.id) % 2;
    const isLargeWorldIcon = pk.kind === 'key' || pk.kind === 'bomb';

    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    if (isLargeWorldIcon) {
      ctx.fillRect(x - 6, Math.round(pk.y) + 6, 12, 4);
    } else {
      ctx.fillRect(x - 4, Math.round(pk.y) + 5, 8, 3);
    }

    const effPrice = pk.price ? getEffectiveShopPrice(player, pk.price) : undefined;
    const priceCol = player.stats.goldenToothCrown ? '#9effa8' : '#ffd559';

    const pks = this.items.pickups;
    if (pk.kind === 'tooth_pile') {
      const spr = pks.tooth[animIdx];
      ctx.drawImage(spr, x - 8, y - 4);
      ctx.drawImage(spr, x - 1, y - 5);
      ctx.drawImage(spr, x - 4, y - 2);
      if (effPrice) drawPixelText(ctx, `${effPrice}T`, x, Math.round(pk.y) + 11, priceCol, 1, 'center');
      return;
    }

    if (pk.kind === 'scroll' && pk.scrollId) {
      const sSpr = this.items.scrolls[pk.scrollId];
      const sDef = SCROLL_DEFINITIONS[pk.scrollId];
      ctx.drawImage(sSpr, x - 7, y - 7);
      drawPixelText(ctx, sDef.shortName, x, y - 14, sDef.color, 1, 'center');
      // Show crisp [E] SWAP prompt when player already holds a scroll and approaches!
      if (player.heldScroll !== null && dist(player.x, player.y, pk.x, pk.y) <= 38) {
        const promptBob = Math.round(Math.sin(time * 7) * 1.5);
        const prompt = effPrice ? `[${this.activePrompts.interact}] BUY ${effPrice}T` : `[${this.activePrompts.interact}] SWAP`;
        drawPixelText(ctx, prompt, x, y - 24 + promptBob, '#ffffff', 1, 'center');
      } else if (effPrice) {
        drawPixelText(ctx, `${effPrice}T`, x, Math.round(pk.y) + 11, priceCol, 1, 'center');
      }
      return;
    }

    let icon = pks.tooth[animIdx];
    if (pk.kind === 'red_heart') icon = pks.heart_full[animIdx];
    else if (pk.kind === 'half_heart') icon = pks.heart_half[0];
    else if (pk.kind === 'astral_heart') icon = pks.heart_astral[animIdx];
    else if (pk.kind === 'bone_armor') icon = pks.bone_armor[animIdx];
    else if (pk.kind === 'key') icon = pks.key_world[animIdx];
    else if (pk.kind === 'bomb') icon = pks.bomb_world[animIdx];
    else if (pk.kind === 'charge_mote') icon = pks.charge_mote[animIdx];

    ctx.drawImage(icon, x - Math.floor(icon.width / 2), y - Math.floor(icon.height / 2));
    if (effPrice) {
      const priceY = isLargeWorldIcon ? Math.round(pk.y) + 13 : Math.round(pk.y) + 11;
      drawPixelText(ctx, `${effPrice}T`, x, priceY, priceCol, 1, 'center');
    }
  }

  private drawBomb(
    ctx: CanvasRenderingContext2D,
    b: LiveBomb,
    player: PlayerState,
    time: number,
    hostileOutlines: boolean,
  ): void {
    const flash = b.fuse < 0.55 && Math.floor(time * 24) % 2 === 0;
    const x = Math.round(b.x);
    const y = Math.round(b.y);
    const bombSpr = this.items.pickups.bomb_live[Math.floor(time * 14) % 2];

    if (b.fuse < 0.75) {
      const blastR = b.fromPlayer && player.stats.blackPowderSac ? Math.round(54 * 1.35) : 54;
      const dangerR = Math.round(blastR * 0.72);
      const urgency = clamp(1 - b.fuse / 0.75, 0, 1);
      ctx.save();
      // Outer amber blast ring (breaks rocks / damages enemies)
      ctx.strokeStyle = flash ? 'rgba(255, 224, 128, 0.68)' : `rgba(255, 138, 66, ${(0.18 + urgency * 0.28).toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(x, y, blastR, 0, Math.PI * 2);
      ctx.stroke();

      // Inner crimson player-damage danger zone when NOT blast-immune!
      if (!player.explosionImmune && hostileOutlines) {
        ctx.fillStyle = `rgba(255, 41, 69, ${(0.06 + urgency * 0.1).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x, y, dangerR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = flash ? '#fff0f2' : '#ff2945';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.arc(x, y, dangerR, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.fillRect(x - 7, y + 5, 14, 5);
    ctx.drawImage(bombSpr, x - 9, y - 10);
    if (flash) {
      this.drawSpriteMasked(ctx, bombSpr, x - 9, y - 10, 'rgba(255, 118, 56, 0.78)');
    }
  }

  private drawFriendlyMinion(
    ctx: CanvasRenderingContext2D,
    m: FriendlyMinion,
    time: number,
  ): void {
    const mx = Math.round(m.x);
    const my = Math.round(m.y);
    const isRevenant = m.kind === 'revenant_knight';
    const isDecoy = m.kind === 'mirage_decoy';
    const spr = getMinionFrame(m.kind, m.animTimer);
    const fading = m.life < (isDecoy ? 0.6 : 1.6) && Math.floor(time * 14) % 2 === 0;

    ctx.save();
    if (isDecoy) ctx.globalAlpha = fading ? 0.32 : 0.72 + 0.1 * Math.sin(time * 14);
    else if (fading) ctx.globalAlpha = 0.45;

    // Ground shadow + unmistakable friendly spectral cyan-violet allegiance ring!
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.fillRect(mx - (isRevenant ? 8 : 6), my + 4, isRevenant ? 16 : 12, 4);
    ctx.strokeStyle = isRevenant || isDecoy ? '#78f5d6' : '#c77dff';
    ctx.lineWidth = 1;
    ctx.globalAlpha = fading ? 0.35 : 0.72;
    ctx.beginPath();
    ctx.ellipse(mx, my + 5, isRevenant ? 10 : 8, isRevenant ? 4 : 3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = isDecoy ? (fading ? 0.32 : 0.76) : fading ? 0.45 : 1;

    // Animated 2-frame undead thrall sprite (horizontally flipped by facing)
    const drawW = spr.width;
    const drawH = spr.height;
    const bob = Math.abs(Math.sin(m.animTimer * 7)) > 0.6 ? -1 : 0;
    const drawY = my - drawH + 7 + bob;

    ctx.save();
    ctx.translate(mx, 0);
    if (m.facing < 0) ctx.scale(-1, 1);
    if (m.hitFlash > 0) {
      this.drawSpriteMasked(ctx, spr, -Math.floor(drawW / 2), drawY, 'rgba(255, 255, 255, 0.75)');
    } else {
      ctx.drawImage(spr, -Math.floor(drawW / 2), drawY);
    }
    ctx.restore();

    // Melee blade slash crescent VFX during swing!
    if (m.swingTimer > 0 && m.kind !== 'bone_archer') {
      const r = isRevenant ? 22 : 15;
      ctx.save();
      ctx.strokeStyle = isRevenant ? '#78f5d6' : '#fff4d6';
      ctx.lineWidth = isRevenant ? 2.5 : 1.5;
      ctx.globalAlpha = clamp(m.swingTimer / 0.22, 0.2, 0.95);
      ctx.beginPath();
      ctx.arc(mx, my - 4, r, m.swingAngle - 0.85, m.swingAngle + 0.85);
      ctx.stroke();
      ctx.restore();
    }

    // Crisp compact HP micro-bar above damaged minions
    if (m.hp < m.maxHp) {
      const bw = isRevenant ? 16 : 12;
      const bx = mx - Math.floor(bw / 2);
      const by = drawY - 4;
      ctx.fillStyle = '#0b0812';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
      ctx.fillStyle = '#251a33';
      ctx.fillRect(bx, by, bw, 2);
      ctx.fillStyle = isRevenant ? '#78f5d6' : '#d28aff';
      ctx.fillRect(bx, by, Math.max(1, Math.round(bw * clamp(m.hp / m.maxHp, 0, 1))), 2);
    }

    ctx.restore();
  }

  private drawMirrorClone(
    ctx: CanvasRenderingContext2D,
    player: PlayerState,
    mc: NonNullable<PlayerState['mirrorClone']>,
    time: number,
  ): void {
    const px = Math.round(mc.x);
    const py = Math.round(mc.y);
    const hoverY = Math.sin(time * 5.2 + 1.4) * 2.0;
    const variantBodies = this.beholderArt.bodiesByVariant[player.variantId] ?? this.beholderArt.bodies;
    const bodySpr = variantBodies.firing;
    ctx.save();
    ctx.globalAlpha = 0.52 + 0.12 * Math.sin(time * 14);
    ctx.fillStyle = 'rgba(72, 210, 255, 0.22)';
    ctx.beginPath();
    ctx.arc(px, py - 6, 19, 0, Math.PI * 2);
    ctx.fill();
    this.drawSpriteMasked(ctx, bodySpr, px - 17, Math.round(py - 24 + hoverY), 'rgba(130, 238, 255, 0.78)');
    ctx.strokeStyle = '#c77dff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, py - 8, 17, time * 4, time * 4 + Math.PI * 1.3);
    ctx.stroke();
    ctx.restore();
  }

  private drawOphanimTurret(
    ctx: CanvasRenderingContext2D,
    tur: NonNullable<PlayerState['ophanimTurrets']>[0],
    time: number,
  ): void {
    const tx = Math.round(tur.x);
    const ty = Math.round(tur.y + Math.sin(time * 6 + tx) * 2);
    const orb = this.items.eyeOrbs[tur.eyeId];
    ctx.save();
    // Concentric spinning golden Ophanim halo ring
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(tx, ty - 4, 12, time * 5, time * 5 + Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = '#fff5bd';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(tx, ty - 4, 9, -time * 7, -time * 7 + Math.PI * 1.35);
    ctx.stroke();
    if (orb) {
      ctx.drawImage(orb, tx - 8, ty - 12);
    }
    ctx.restore();
  }

  private drawBeholder(
    ctx: CanvasRenderingContext2D,
    player: PlayerState,
    tentacles: TentacleRig[],
    time: number,
    isFiring: boolean,
  ): void {
    ctx.save();
    if ((player.shadowVeilTimer ?? 0) > 0) {
      ctx.globalAlpha = 0.34 + 0.08 * Math.sin(time * 16);
    } else if (player.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0 && player.hitFlash <= 0) {
      ctx.globalAlpha = 0.45;
    }

    const hoverY = Math.sin(player.bobPhase) * 2.0;
    const px = Math.round(player.x);
    const py = Math.round(player.y);

    const variantBodies = this.beholderArt.bodiesByVariant[player.variantId] ?? this.beholderArt.bodies;

    // Translucent pixel-accurate Dash / Spectral Blink afterimage echoes behind the Beholder!
    if (player.dashAfterimages && player.dashAfterimages.length > 0) {
      for (const img of player.dashAfterimages) {
        const frac = clamp(img.life / Math.max(0.01, img.maxLife), 0, 1);
        ctx.save();
        ctx.globalAlpha = frac * 0.44;
        this.drawSpriteMasked(
          ctx,
          variantBodies.idle,
          Math.round(img.x) - 17,
          Math.round(img.y - 24 + hoverY),
          img.color,
        );
        ctx.restore();
      }
    }

    // Grounded elliptical pixel shadow matching the sculpted 32x32 sphere!
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    const shW = player.stats.trueLevitation ? 18 : 22;
    ctx.fillRect(px - Math.floor(shW / 2), py + 5, shW, 6);
    ctx.fillRect(px - Math.floor(shW / 2) + 2, py + 4, shW - 4, 8);

    // Subtle diegetic 14x2px Dash recharge micro-bar under shadow while recharging
    const maxDash = getEffectiveDashMaxCharges(player);
    if (player.dashCharges < maxDash) {
      const dashCd = getEffectiveDashCooldown(player);
      const prog = clamp(player.dashRechargeProgress / Math.max(0.1, dashCd), 0, 1);
      const barCol = player.dashStyle === 'blink' ? '#d28aff' : (VARIANT_BY_ID[player.variantId]?.accentColor ?? '#ffe382');
      ctx.fillStyle = '#0b0812';
      ctx.fillRect(px - 8, py + 12, 16, 4);
      ctx.fillStyle = '#251e36';
      ctx.fillRect(px - 7, py + 13, 14, 2);
      const fillW = Math.round(14 * prog);
      if (fillW > 0) {
        ctx.fillStyle = barCol;
        ctx.fillRect(px - 7, py + 13, fillW, 2);
      }
    }

    // Aether Float Relic visual mutation: orbiting luminous cyan levitation runes beneath shadow!
    if (player.stats.trueLevitation) {
      for (let i = 0; i < 4; i++) {
        const a = time * 2.8 + (i * Math.PI) / 2;
        const rx = Math.round(px + Math.cos(a) * 14);
        const ry = Math.round(py + 7 + Math.sin(a) * 4);
        ctx.fillStyle = '#45cfa5';
        ctx.fillRect(rx - 1, ry - 1, 3, 2);
        ctx.fillStyle = '#ecfff8';
        ctx.fillRect(rx, ry - 1, 1, 1);
      }
    }

    // Mycelia Rooted Stance glowing floor mycelium anchor ring beneath shadow!
    if (player.fungalColony && player.rootedStance) {
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.18 * Math.sin(time * 7);
      ctx.strokeStyle = '#b8ff57';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(px, py + 6, 18, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#f580d8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(px, py + 6, 13, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Back-half sleek procedural tentacles (Slots 0, 1, 7)
    renderTentaclesLayer(ctx, tentacles, player, this.beholderArt, time, isFiring, true);

    // Sculpted 34x34 Variant-Distinct Beholder Hero Body with 4 expressive mood states!
    const bodySpr =
      player.hitFlash > 0.08
        ? variantBodies.wince
        : player.centralActiveTimer > 0 || player.jawOpen > 0.72
          ? variantBodies.roar
          : isFiring || player.jawOpen > 0.25
            ? variantBodies.firing
            : variantBodies.idle;

    const bodyX = px - 17;
    const bodyY = Math.round(py - 24 + hoverY);

    // Pale Specter ethereal ghost transparency shimmer (extra translucent during Spectral Phase Blink!)
    const phaseWalkActive = (player.dashInvulnTimer ?? 0) > 0;
    if ((player.variantId === 'specter' || phaseWalkActive) && player.hitFlash <= 0) {
      ctx.save();
      ctx.globalAlpha = phaseWalkActive ? 0.56 + 0.1 * Math.sin(time * 18) : 0.88 + 0.07 * Math.sin(time * 4.5);
      ctx.drawImage(bodySpr, bodyX, bodyY);
      ctx.restore();
    } else if (player.hitFlash > 0) {
      this.drawSpriteMasked(ctx, bodySpr, bodyX, bodyY, 'rgba(255, 72, 80, 0.56)');
    } else {
      ctx.drawImage(bodySpr, bodyX, bodyY);
    }

    // Animated Variant Central Eye & Visible Relic Mutations!
    drawBeholderFaceAndMutations(ctx, player, bodyX, bodyY, time, isFiring);

    // Bespoke ambient pixel flair distinguishing ALL 6 Beholder lineages in motion!
    if (player.variantId === 'oculus') {
      // Subtle imperial golden dust glint off brow crest
      if (Math.sin(time * 5) > 0.35) {
        ctx.fillStyle = '#fff3ad';
        ctx.fillRect(bodyX + 16, bodyY + 1, 2, 1);
      }
    } else if (player.variantId === 'cindermaw') {
      for (let i = 0; i < 4; i++) {
        const phase = (time * 1.5 + i * 0.29) % 1;
        const sx = Math.round(px + Math.sin(time * 4.2 + i * 2.4) * 12);
        const sy = Math.round(bodyY + 26 - phase * 25);
        ctx.fillStyle = phase < 0.45 ? '#ffe678' : '#ff5a1f';
        ctx.fillRect(sx, sy, 1, 1);
      }
    } else if (player.variantId === 'prism_weaver') {
      // 3 orbiting miniature faceted crystal shards gliding around Prism-Weaver!
      for (let i = 0; i < 3; i++) {
        const a = time * 2.4 + (i * Math.PI * 2) / 3;
        const sx = Math.round(px + Math.cos(a) * 18);
        const sy = Math.round(bodyY + 15 + Math.sin(a) * 8);
        ctx.fillStyle = '#0b0812';
        ctx.fillRect(sx - 1, sy - 2, 3, 4);
        ctx.fillStyle = i % 2 === 0 ? '#7ce8ff' : '#d4b3ff';
        ctx.fillRect(sx, sy - 1, 1, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx, sy - 1, 1, 1);
      }
    } else if (player.variantId === 'specter') {
      for (let i = 0; i < 3; i++) {
        const a = time * 2.2 + i * 2.1;
        const wx = Math.round(px + Math.cos(a) * 16);
        const wy = Math.round(bodyY + 18 + Math.sin(a * 1.5) * 6);
        ctx.fillStyle = i === 0 ? '#f0d9ff' : '#b86bff';
        ctx.fillRect(wx, wy, 2, 1);
      }
    } else if (player.variantId === 'oracle') {
      // Twin orbiting jade psychic sight-runes circling the prophetic halo!
      for (let i = 0; i < 2; i++) {
        const a = time * 2.2 + i * Math.PI;
        const rx1 = Math.round(px + Math.cos(a) * 16);
        const ry1 = Math.round(bodyY + 11 + Math.sin(a) * 4);
        ctx.fillStyle = '#66ffc2';
        ctx.fillRect(rx1, ry1, 2, 1);
        ctx.fillStyle = '#fff5bd';
        ctx.fillRect(rx1, ry1, 1, 1);
      }
    } else if (player.variantId === 'chronarch') {
      // Orbiting antique-brass & chronos-teal astrolabe escapement ticks!
      for (let i = 0; i < 4; i++) {
        const a = time * 1.6 + (i * Math.PI) / 2;
        const gx = Math.round(px + Math.cos(a) * 18);
        const gy = Math.round(bodyY + 16 + Math.sin(a) * 10);
        ctx.fillStyle = i % 2 === 0 ? '#ffe382' : '#5ee6d0';
        ctx.fillRect(gx, gy, 2, 2);
      }
    } else if (player.variantId === 'mimic_maw') {
      // Orbiting gleaming gold coin sparks reflecting Mimic-Maw's unspent hoard!
      const coinSparks = Math.min(5, 2 + Math.floor(player.teeth / 8));
      for (let i = 0; i < coinSparks; i++) {
        const a = time * 2.1 + (i * Math.PI * 2) / coinSparks;
        const gx = Math.round(px + Math.cos(a) * 18);
        const gy = Math.round(bodyY + 16 + Math.sin(a) * 9);
        ctx.fillStyle = '#0b0812';
        ctx.fillRect(gx - 1, gy - 1, 3, 3);
        ctx.fillStyle = '#ffd54f';
        ctx.fillRect(gx, gy, 2, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(gx, gy, 1, 1);
      }
    } else if (player.variantId === 'mycelia') {
      // Drifting bioluminescent chartreuse & magenta spores circling Mycelia!
      for (let i = 0; i < 4; i++) {
        const a = time * 1.8 + (i * Math.PI) / 2;
        const sx = Math.round(px + Math.cos(a) * 18);
        const sy = Math.round(bodyY + 12 + Math.sin(a * 1.4) * 9);
        ctx.fillStyle = i % 2 === 0 ? '#b8ff57' : '#f580d8';
        ctx.fillRect(sx, sy, 2, 2);
      }
    } else if (player.variantId === 'unblinking') {
      // Concentric rotating biblical Ophanim rings + gleaming golden Aperture Targeting Arc!
      const spin = player.ophanimSpinAngle ?? time * 1.2;
      const cyOph = Math.round(py - 8 + hoverY);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 227, 130, 0.72)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, cyOph, 19, spin, spin + Math.PI * 1.4);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(156, 232, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(px, cyOph, 22, -spin * 0.7, -spin * 0.7 + Math.PI * 1.2);
      ctx.stroke();
      // Golden Aperture Focusing Bracket aligned with player.aimAngle (+65% power zone!)
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, cyOph, 21, player.aimAngle - 0.42, player.aimAngle + 0.42);
      ctx.stroke();
      ctx.strokeStyle = '#ffe382';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(px, cyOph, 24, player.aimAngle - 0.34, player.aimAngle + 0.34);
      ctx.stroke();
      ctx.restore();
    }

    // Sanguine Eclipse (+45% Blood Power) crimson aura ring!
    if ((player.bloodEclipseBuffTimer ?? 0) > 0) {
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = Math.floor(time * 12) % 2 === 0 ? '#ff3852' : '#ff9e4d';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, Math.round(py - 6 + hoverY), 21, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Scroll of Aberration: orbiting Tier-II phantom Eye Stalks!
    if (player.chaosPhantomEyes && player.chaosPhantomEyes.length > 0) {
      for (const pe of player.chaosPhantomEyes) {
        const orbA = player.bobPhase * 0.7 + pe.angleOffset;
        const ox = Math.round(px + Math.cos(orbA) * 20);
        const oy = Math.round(py - 10 + Math.sin(orbA) * 12);
        const cup = this.beholderArt.eyeCups[pe.eyeId];
        ctx.save();
        ctx.globalAlpha = 0.82;
        ctx.strokeStyle = '#df9eff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(ox, oy, 6, 0, Math.PI * 2);
        ctx.stroke();
        if (cup) ctx.drawImage(cup, ox - 4, oy - 4);
        ctx.restore();
      }
    }

    // Optic Capacitor charged cyan halo spark!
    if (player.stats.opticCapacitor && player.capacitorCharged) {
      ctx.save();
      ctx.globalAlpha = 0.72 + 0.2 * Math.sin(time * 16);
      ctx.strokeStyle = '#5ce1ff';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(px, Math.round(py - 8 + hoverY), 19, time * 5, time * 5 + Math.PI * 1.15);
      ctx.stroke();
      ctx.restore();
    }

    // Rune of Quicksilver active cyan-silver speed ring!
    if ((player.quicksilverTimer ?? 0) > 0) {
      ctx.save();
      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = Math.floor(time * 14) % 2 === 0 ? '#7cf0ff' : '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, Math.round(py - 6 + hoverY), 21, time * 8, time * 8 + Math.PI * 1.35);
      ctx.stroke();
      ctx.restore();
    }

    // Twin Orbiters Relic (parasitic_twins): 2 permanent orbiting mini-Gazer familiars!
    if (player.stats.parasiticTwins) {
      for (let k = 0; k < 2; k++) {
        const orbA = player.bobPhase * 0.9 + k * Math.PI;
        const ox = Math.round(px + Math.cos(orbA) * 22);
        const oy = Math.round(py - 6 + Math.sin(orbA) * 14);
        ctx.fillStyle = '#0b0812';
        ctx.fillRect(ox - 4, oy - 4, 9, 8);
        ctx.fillStyle = '#70d93b';
        ctx.fillRect(ox - 3, oy - 3, 7, 6);
        ctx.fillStyle = '#c9ff73';
        ctx.fillRect(ox - 2, oy - 3, 5, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ox - 1, oy - 1, 3, 3);
        ctx.fillStyle = '#0b0812';
        ctx.fillRect(ox + Math.round(Math.cos(player.aimAngle)), oy + Math.round(Math.sin(player.aimAngle)), 1, 2);
      }
    }

    // Front-half sleek procedural tentacles (Slots 2..6)
    renderTentaclesLayer(ctx, tentacles, player, this.beholderArt, time, isFiring, false);
    ctx.restore();
  }

  private getEnemySprite(e: Enemy, time: number): HTMLCanvasElement {
    const pickBoss4Frame = (frames: HTMLCanvasElement[], rate: number): HTMLCanvasElement => {
      if (frames.length >= 4) {
        const bs = e.bossState;
        const exposedOrStrike =
          (bs?.vulnerableTimer ?? 0) > 0 ||
          bs?.action === 'crypt_slam' ||
          bs?.action === 'cistern_surge' ||
          bs?.action === 'dashing' ||
          bs?.action === 'conduit_surge' ||
          bs?.action === 'forge_breath' ||
          bs?.action === 'mirror_beam_fire' ||
          bs?.action === 'mycelial_wave' ||
          bs?.action === 'constellation_fire' ||
          bs?.action === 'astral_ring_fire' ||
          bs?.action === 'laser_sweep' ||
          bs?.action === 'aldric_lance_charge' ||
          bs?.action === 'aldric_shield_bash' ||
          bs?.action === 'xyrath_shockwave' ||
          bs?.action === 'aboleth_gaze_fire' ||
          bs?.action === 'aboleth_whip_slam';
        if (exposedOrStrike) return frames[3];
        const windup =
          e.telegraphTimer > 0 ||
          (bs?.phaseShiftTimer ?? 0) > 0 ||
          bs?.action === 'dash_telegraph' ||
          bs?.action === 'conduit_telegraph' ||
          bs?.action === 'mirror_beam_telegraph' ||
          bs?.action === 'astral_ring_telegraph' ||
          bs?.action === 'constellation_telegraph' ||
          bs?.action === 'laser_telegraph' ||
          bs?.action === 'aldric_lance_windup' ||
          bs?.action === 'aboleth_gaze_telegraph' ||
          e.attackCooldown < 0.38;
        if (windup) return frames[2];
        return frames[Math.floor(time * rate) % 2];
      }
      return frames[Math.floor(time * rate) % frames.length];
    };
    if (e.kind === 'boss_ossuary') {
      return pickBoss4Frame(this.enemyArt.bosses.boss_ossuary, 3.6);
    }
    if (e.kind === 'boss_matriarch') {
      return pickBoss4Frame(this.enemyArt.bosses.boss_matriarch, 4.4);
    }
    if (e.kind === 'boss_malakor') {
      return pickBoss4Frame(this.enemyArt.bosses.boss_malakor, 4.0);
    }
    if (e.kind === 'boss_ignis') {
      return pickBoss4Frame(this.enemyArt.bosses.boss_ignis, 4.2);
    }
    if (e.kind === 'boss_velora') {
      return pickBoss4Frame(this.enemyArt.bosses.boss_velora, 4.0);
    }
    if (e.kind === 'boss_xylos') {
      return pickBoss4Frame(this.enemyArt.bosses.boss_xylos, 3.8);
    }
    if (e.kind === 'boss_astraeos') {
      return pickBoss4Frame(this.enemyArt.bosses.boss_astraeos, 4.2);
    }
    if (e.kind === 'boss_xanathos') {
      const frames = e.phase === 3 ? this.enemyArt.bosses.boss_xanathos_skull : this.enemyArt.bosses.boss_xanathos_flesh;
      return pickBoss4Frame(frames, 4.0);
    }
    if (e.kind === 'boss_aldric') {
      return pickBoss4Frame(this.enemyArt.bosses.boss_aldric, 4.2);
    }
    if (e.kind === 'boss_xyrath') {
      return pickBoss4Frame(this.enemyArt.bosses.boss_xyrath, 3.6);
    }
    if (e.kind === 'boss_aboleth') {
      const frames = this.enemyArt.bosses.boss_aboleth;
      return frames[Math.floor(time * 3.4) % frames.length];
    }
    if (isHeroKind(e.kind)) {
      const frames =
        e.kind === 'hero_fighter' && !e.shieldActive
          ? this.heroArt.fighterUnshielded
          : e.kind === 'hero_barbarian' && e.heroState?.enraged
            ? this.heroArt.barbarianEnraged
            : this.heroArt.heroes[e.kind];
      const act = e.heroState?.action ?? 'idle';
      if (act !== 'idle') {
        const isWindup =
          act === 'charge_windup' ||
          act === 'snipe_aim' ||
          act === 'heal_channel' ||
          act === 'revive_channel' ||
          act === 'bulwark_taunt';
        return isWindup ? frames[2] : (frames[3] ?? frames[2]);
      }
      return frames[Math.floor(e.animTimer * 6) % 2];
    }
    if (e.kind === 'knight' && !e.shieldActive) {
      return this.enemyArt.knightBroken[Math.floor(e.animTimer * 5) % this.enemyArt.knightBroken.length];
    }
    if (e.kind === 'glacier_sentinel' && !e.shieldActive) {
      return this.enemyArt.glacierBroken[Math.floor(e.animTimer * 5) % this.enemyArt.glacierBroken.length];
    }
    const frames = this.enemyArt.regular[e.kind] ?? this.enemyArt.regular.crawler;
    if (e.kind === 'chest_mimic') {
      if (e.telegraphTimer > 0) return frames[2];
      if (e.stateTimer > 0 && frames[3]) return frames[3];
    }
    if (
      (e.kind === 'cultist' ||
        e.kind === 'bone_archer' ||
        e.kind === 'mire_lurker' ||
        e.kind === 'alchemist' ||
        e.kind === 'censer_priest' ||
        e.kind === 'slag_juggernaut' ||
        e.kind === 'frost_weaver' ||
        e.kind === 'spore_husk' ||
        e.kind === 'spore_stalk' ||
        e.kind === 'chronomancer' ||
        e.kind === 'tyrant_knight' ||
        e.kind === 'ossuary_hulk' ||
        e.kind === 'ember_imp' ||
        e.kind === 'frost_mote' ||
        e.kind === 'mycelial_behemoth' ||
        e.kind === 'blood_cherub') &&
      e.telegraphTimer > 0
    ) {
      return frames[2];
    }
    if (e.kind === 'automaton') {
      if (e.beamActiveTimer > 0 && frames[3]) return frames[3];
      if (e.telegraphTimer > 0) return frames[2];
    }
    if (e.kind === 'ossuary_hulk' && e.stateTimer > 0 && frames[3]) {
      return frames[3];
    }
    if (e.kind === 'illithid_arcanist' && e.attackCooldown < 0.42) {
      return e.attackCooldown < 0.18 && frames[3] ? frames[3] : frames[2];
    }
    if (e.kind === 'glacier_mammoth') {
      if (e.stateTimer > 0 && frames[3]) return frames[3];
      if (e.telegraphTimer > 0) return frames[2];
    }
    if (e.kind === 'void_moth' && e.attackCooldown < 0.32) {
      return e.attackCooldown < 0.14 && frames[3] ? frames[3] : frames[2];
    }
    if (e.kind === 'gravity_monolith') {
      if ((e.repelPulseTimer ?? 0) > 0 && frames[3]) return frames[3];
      if ((e.inhaleTimer ?? 0) > 0) return frames[2];
    }
    if (e.kind === 'fungal_shaman' && e.attackCooldown < 0.42) {
      return e.attackCooldown < 0.16 && frames[3] ? frames[3] : frames[2];
    }
    if (
      (e.kind === 'slag_juggernaut' ||
        e.kind === 'tyrant_knight' ||
        e.kind === 'mycelial_behemoth') &&
      e.stateTimer > 0 &&
      frames[3]
    ) {
      return frames[3];
    }
    if (e.kind === 'abyssal_beholder_hulk') {
      if ((e.wardTimer ?? 0) > 0) return frames[3];
      if (e.telegraphTimer > 0 || e.beamActiveTimer > 0) return frames[2];
    }
    if ((e.kind === 'shellback' || e.kind === 'crypt_scarab') && e.shellTimer > 0) {
      return frames[3] && Math.floor(e.animTimer * 10) % 2 === 1 ? frames[3] : frames[2];
    }
    if (e.kind === 'bloated_toad' && (e.inhaleTimer ?? 0) > 0) {
      return frames[3] && Math.floor(e.animTimer * 10) % 2 === 1 ? frames[3] : frames[2];
    }
    if (e.kind === 'homunculus' && e.hp < e.maxHp * 0.55) {
      const flick = Math.floor(e.animTimer * 12) % 3;
      if (flick === 1) return frames[2];
      if (flick === 2 && frames[3]) return frames[3];
    }
    if (e.kind === 'tesla_coil_golem' && (e.coilChargeTimer ?? 0) > 0) {
      return (e.coilChargeTimer ?? 0) <= 1.2 && frames[3] ? frames[3] : frames[2];
    }
    if (e.kind === 'forge_behemoth') {
      if ((e.coolingTimer ?? 0) > 0) return frames[3];
      if (e.telegraphTimer > 0 || ((e.actionPhase ?? 0) === 1 && e.stateTimer > 0)) return frames[2];
    }
    if (e.kind === 'myconid' && e.attackCooldown < 0.42) {
      return e.attackCooldown < 0.16 && frames[3] ? frames[3] : frames[2];
    }
    const cycleLen =
      e.kind === 'cultist' ||
      e.kind === 'myconid' ||
      e.kind === 'bone_archer' ||
      e.kind === 'mire_lurker' ||
      e.kind === 'shellback' ||
      e.kind === 'alchemist' ||
      e.kind === 'automaton' ||
      e.kind === 'illithid_arcanist' ||
      e.kind === 'censer_priest' ||
      e.kind === 'slag_juggernaut' ||
      e.kind === 'frost_weaver' ||
      e.kind === 'fungal_shaman' ||
      e.kind === 'spore_husk' ||
      e.kind === 'spore_stalk' ||
      e.kind === 'chronomancer' ||
      e.kind === 'tyrant_knight' ||
      e.kind === 'chest_mimic' ||
      e.kind === 'crypt_scarab' ||
      e.kind === 'ossuary_hulk' ||
      e.kind === 'bloated_toad' ||
      e.kind === 'homunculus' ||
      e.kind === 'tesla_coil_golem' ||
      e.kind === 'ember_imp' ||
      e.kind === 'forge_behemoth' ||
      e.kind === 'frost_mote' ||
      e.kind === 'glacier_mammoth' ||
      e.kind === 'mycelial_behemoth' ||
      e.kind === 'void_moth' ||
      e.kind === 'gravity_monolith' ||
      e.kind === 'blood_cherub' ||
      e.kind === 'abyssal_beholder_hulk'
        ? 2
        : frames.length;
    return frames[Math.floor(e.animTimer * 6.5) % cycleLen];
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, time: number, room: RoomData): void {
    const spr = this.getEnemySprite(e, time);
    const ex = Math.round(e.x);
    const ey = Math.round(e.y);
    const floatBob = e.flying ? Math.round(Math.sin(time * 6 + e.id) * 2.5) - 4 : 0;

    // Room-Entry Materialization Summoning Sigil (1.60s tactical prep window on room entry!)
    if (e.spawnTimer > 0) {
      const denom = e.spawnMaxTimer ?? (e.spawnTimer > 0.75 ? 1.6 : 0.65);
      const prog = clamp(1 - e.spawnTimer / Math.max(0.1, denom), 0, 1);
      const outerR = Math.max(7, Math.round(e.radius + 7));
      const innerR = Math.max(3, Math.round(outerR * (1.15 - prog * 0.92)));
      const sigilCol = e.isBoss ? '#ffe066' : e.champion !== 'none' ? CHAMPION_COLORS[e.champion] : '#d470ff';
      const almostReady = prog > 0.72;
      ctx.save();
      // Grounded outer summoning perimeter + rotating 4-point occult rune ticks
      ctx.strokeStyle = almostReady ? '#ffe8a3' : sigilCol;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.45 + prog * 0.4;
      ctx.beginPath();
      ctx.arc(ex, ey + 2, outerR, 0, Math.PI * 2);
      ctx.stroke();
      for (let t = 0; t < 4; t++) {
        const ra = time * 2.4 + (t * Math.PI) / 2;
        const rx = Math.round(ex + Math.cos(ra) * outerR);
        const ry = Math.round(ey + 2 + Math.sin(ra) * outerR);
        ctx.fillStyle = almostReady ? '#ffffff' : sigilCol;
        ctx.fillRect(rx - 1, ry - 1, 2, 2);
      }
      // Contracting readiness ring showing exact moment the enemy awakens
      ctx.strokeStyle = almostReady ? '#ffffff' : sigilCol;
      ctx.lineWidth = almostReady ? 1.5 : 1;
      ctx.globalAlpha = 0.6 + 0.3 * Math.sin(time * 22);
      ctx.beginPath();
      ctx.arc(ex, ey + 2, innerR, 0, Math.PI * 2);
      ctx.stroke();
      // Vertical ethereal summoning beam
      ctx.fillStyle = sigilCol;
      ctx.globalAlpha = (1 - prog) * 0.34;
      ctx.fillRect(ex - Math.floor(e.radius * 0.55), ey - 28, Math.max(4, Math.round(e.radius * 1.1)), 32);
      // Translucent rising enemy silhouette so player can read archetypes & reposition early
      ctx.globalAlpha = 0.24 + prog * 0.68;
      const drawX = ex - Math.floor(spr.width / 2);
      const drawY = ey - Math.floor(spr.height / 2) + floatBob - 2 - Math.round((1 - prog) * 7);
      ctx.drawImage(spr, drawX, drawY);
      ctx.restore();
      return;
    }

    // Depth II Mire Lurker submerged stealth puddle OR Depth VI Xylos root burrow!
    if (e.submergeTimer > 0) {
      if (e.kind === 'boss_xylos') {
        ctx.save();
        ctx.fillStyle = '#1a0a24';
        ctx.beginPath();
        ctx.ellipse(ex, ey + 4, 18, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = Math.floor(time * 16) % 2 === 0 ? '#f576d1' : '#a3ff57';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
        return;
      }
      ctx.save();
      ctx.fillStyle = '#0a1f29';
      ctx.beginPath();
      ctx.ellipse(ex, ey + 2, 12, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      const rip = ((time * 3.6 + e.id * 0.4) % 1);
      ctx.strokeStyle = '#7bf0d0';
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.85 * (1 - rip * 0.65);
      ctx.beginPath();
      ctx.ellipse(ex, ey + 2, 6 + rip * 9, 3 + rip * 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#3d9994';
      ctx.beginPath();
      ctx.ellipse(ex, ey + 2, 9, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Twin glowing amber amphibian eyes peeking right beneath the dark ripples
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(ex - 3, ey, 2, 2);
      ctx.fillRect(ex + 2, ey, 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ex - 3, ey, 1, 1);
      ctx.fillRect(ex + 2, ey, 1, 1);
      ctx.restore();
      return;
    }

    // Grounded elliptical pixel shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    const shW = Math.round(e.radius * 2.0);
    ctx.fillRect(ex - Math.floor(shW / 2), ey + Math.round(e.radius * 0.55), shW, e.isBoss ? 6 : 4);

    // Telegraph occult casting circle / Bone Archer laser sightline / Mire Lurker splash breach ring!
    if (e.telegraphTimer > 0) {
      ctx.save();
      if (e.kind === 'bone_archer') {
        const locked = e.telegraphTimer < 0.25;
        const blink = Math.floor(time * 22) % 2 === 0;
        ctx.strokeStyle = locked ? (blink ? '#ffffff' : '#ff4252') : 'rgba(255, 110, 92, 0.72)';
        ctx.lineWidth = locked && blink ? 2 : 1;
        ctx.setLineDash(locked ? [4, 2] : [5, 4]);
        ctx.beginPath();
        ctx.moveTo(ex, ey - 2);
        ctx.lineTo(ex + Math.cos(e.telegraphAngle) * 240, ey - 2 + Math.sin(e.telegraphAngle) * 240);
        ctx.stroke();
      } else if (e.kind === 'mire_lurker') {
        const prog = 1 - clamp(e.telegraphTimer / 0.42, 0, 1);
        const splashR = Math.round(8 + prog * 15);
        ctx.fillStyle = 'rgba(64, 214, 150, 0.24)';
        ctx.beginPath();
        ctx.arc(ex, ey + 2, splashR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = Math.floor(time * 20) % 2 === 0 ? '#d6fff4' : '#6ef57e';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ex, ey + 2, splashR, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.kind === 'automaton') {
        const locked = e.telegraphTimer < 0.24;
        const blink = Math.floor(time * 22) % 2 === 0;
        ctx.strokeStyle = locked ? (blink ? '#ffffff' : '#5ce1ff') : 'rgba(92, 225, 255, 0.78)';
        ctx.lineWidth = locked && blink ? 2 : 1;
        ctx.setLineDash(locked ? [5, 2] : [6, 4]);
        ctx.beginPath();
        ctx.moveTo(ex, ey - 1);
        ctx.lineTo(ex + Math.cos(e.telegraphAngle) * 260, ey - 1 + Math.sin(e.telegraphAngle) * 260);
        ctx.stroke();
      } else if (e.kind === 'spore_husk') {
        const blink = Math.floor(time * 22) % 2 === 0;
        ctx.fillStyle = blink ? 'rgba(163, 255, 87, 0.25)' : 'rgba(245, 118, 209, 0.18)';
        ctx.beginPath();
        ctx.arc(ex, ey, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = blink ? '#ffffff' : '#a3ff57';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (e.kind === 'elder_gazer') {
        const blink = Math.floor(time * 22) % 2 === 0;
        const cols = ['#9ce8ff', '#ffe382', '#d996ff'];
        ctx.lineWidth = blink ? 2 : 1;
        ctx.setLineDash([4, 3]);
        for (let arm = 0; arm < 3; arm++) {
          const a = e.telegraphAngle + (arm * Math.PI * 2) / 3;
          ctx.strokeStyle = blink ? '#ffffff' : cols[arm];
          ctx.beginPath();
          ctx.moveTo(ex, ey - 2);
          ctx.lineTo(ex + Math.cos(a) * 128, ey - 2 + Math.sin(a) * 128);
          ctx.stroke();
        }
      } else if (e.kind === 'ossuary_hulk') {
        const prog = 1 - clamp(e.telegraphTimer / 0.78, 0, 1);
        const blink = Math.floor(time * 22) % 2 === 0;
        const slamR = 54;
        ctx.fillStyle = blink ? 'rgba(255, 82, 82, 0.24)' : 'rgba(232, 220, 196, 0.16)';
        ctx.beginPath();
        ctx.arc(ex, ey, slamR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = blink ? '#ffffff' : '#ff5964';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.strokeStyle = '#f0e2c6';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(ex, ey, Math.max(4, Math.round(slamR * prog)), 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.kind === 'forge_behemoth') {
        const blink = Math.floor(time * 22) % 2 === 0;
        if ((e.actionPhase ?? 0) === 0) {
          // Molten Slag Cone wedge telegraph
          ctx.fillStyle = blink ? 'rgba(255, 118, 38, 0.3)' : 'rgba(255, 72, 30, 0.18)';
          ctx.beginPath();
          ctx.moveTo(ex, ey);
          ctx.arc(ex, ey, 112, e.telegraphAngle - 0.44, e.telegraphAngle + 0.44);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = blink ? '#fff5b8' : '#ff7726';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else {
          // Burning Magma Charge lane telegraph
          ctx.strokeStyle = blink ? '#fff5b8' : '#ff4d2e';
          ctx.lineWidth = 16;
          ctx.globalAlpha = 0.24;
          ctx.beginPath();
          ctx.moveTo(ex, ey);
          ctx.lineTo(ex + Math.cos(e.telegraphAngle) * 128, ey + Math.sin(e.telegraphAngle) * 128);
          ctx.stroke();
          ctx.globalAlpha = 0.9;
          ctx.lineWidth = blink ? 2 : 1;
          ctx.setLineDash([5, 3]);
          ctx.beginPath();
          ctx.moveTo(ex, ey);
          ctx.lineTo(ex + Math.cos(e.telegraphAngle) * 128, ey + Math.sin(e.telegraphAngle) * 128);
          ctx.stroke();
        }
      } else if (e.kind === 'frost_mote') {
        const locked = e.telegraphTimer < 0.18;
        const blink = Math.floor(time * 22) % 2 === 0;
        ctx.strokeStyle = locked ? (blink ? '#ffffff' : '#80f5ff') : 'rgba(128, 245, 255, 0.72)';
        ctx.lineWidth = locked && blink ? 2 : 1;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(ex, ey - 3);
        ctx.lineTo(ex + Math.cos(e.telegraphAngle) * 230, ey - 3 + Math.sin(e.telegraphAngle) * 230);
        ctx.stroke();
      } else if (e.kind === 'glacier_mammoth') {
        const blink = Math.floor(time * 22) % 2 === 0;
        ctx.strokeStyle = blink ? '#ffffff' : '#80f5ff';
        ctx.lineWidth = 18;
        ctx.globalAlpha = 0.24;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex + Math.cos(e.telegraphAngle) * 165, ey + Math.sin(e.telegraphAngle) * 165);
        ctx.stroke();
        ctx.globalAlpha = 0.92;
        ctx.lineWidth = blink ? 2 : 1;
        ctx.setLineDash([6, 3]);
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex + Math.cos(e.telegraphAngle) * 165, ey + Math.sin(e.telegraphAngle) * 165);
        ctx.stroke();
      } else if (e.kind === 'mycelial_behemoth') {
        const blink = Math.floor(time * 20) % 2 === 0;
        ctx.fillStyle = blink ? 'rgba(245, 118, 209, 0.24)' : 'rgba(163, 255, 87, 0.18)';
        ctx.beginPath();
        ctx.arc(ex, ey, 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = blink ? '#ffffff' : '#f576d1';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (e.kind === 'blood_cherub') {
        const locked = e.telegraphTimer < 0.18;
        const blink = Math.floor(time * 22) % 2 === 0;
        const px = -Math.sin(e.telegraphAngle) * 6;
        const py = Math.cos(e.telegraphAngle) * 6;
        ctx.strokeStyle = locked ? (blink ? '#ffffff' : '#ff3b5c') : 'rgba(255, 82, 110, 0.72)';
        ctx.lineWidth = locked && blink ? 2 : 1;
        ctx.setLineDash([4, 3]);
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(ex + px * s, ey - 3 + py * s);
          ctx.lineTo(ex + px * s + Math.cos(e.telegraphAngle) * 230, ey - 3 + py * s + Math.sin(e.telegraphAngle) * 230);
          ctx.stroke();
        }
      } else if (e.kind === 'abyssal_beholder_hulk') {
        const blink = Math.floor(time * 22) % 2 === 0;
        if ((e.actionPhase ?? 0) === 0) {
          // Sweeping Crimson Eye-Beam warning cone + center sightline!
          ctx.fillStyle = blink ? 'rgba(255, 59, 92, 0.22)' : 'rgba(255, 224, 138, 0.14)';
          ctx.beginPath();
          ctx.moveTo(ex, ey - 2);
          ctx.arc(ex, ey - 2, 195, e.telegraphAngle - 0.52, e.telegraphAngle + 0.52);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = blink ? '#ffe08a' : '#ff3b5c';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 3]);
          ctx.beginPath();
          ctx.moveTo(ex, ey - 2);
          ctx.lineTo(ex + Math.cos(e.telegraphAngle) * 195, ey - 2 + Math.sin(e.telegraphAngle) * 195);
          ctx.stroke();
        } else {
          // Telekinetic Floor Slam shockwave ring
          const prog = 1 - clamp(e.telegraphTimer / 0.72, 0, 1);
          const slamR = 58;
          ctx.fillStyle = blink ? 'rgba(237, 208, 107, 0.25)' : 'rgba(255, 71, 87, 0.16)';
          ctx.beginPath();
          ctx.arc(ex, ey, slamR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = blink ? '#ffffff' : '#edd06b';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.strokeStyle = '#ff4757';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(ex, ey, Math.max(4, Math.round(slamR * prog)), 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (e.kind === 'chest_mimic') {
        const blink = Math.floor(time * 24) % 2 === 0;
        ctx.strokeStyle = blink ? '#ffe066' : '#ff4757';
        ctx.lineWidth = blink ? 2 : 1;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex + Math.cos(e.telegraphAngle) * 76, ey + Math.sin(e.telegraphAngle) * 76);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(ex, ey, e.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#ff4d6a';
        ctx.lineWidth = 1;
        const r = e.radius + 5 + Math.sin(time * 24) * 2;
        ctx.beginPath();
        ctx.arc(ex, ey, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Gilded Mimic golden shimmer ring
    if (e.kind === 'chest_mimic' && e.isGildedMimic) {
      ctx.save();
      ctx.strokeStyle = Math.sin(time * 14 + e.id) > 0 ? '#fff5b8' : '#e0a92b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ex, ey, e.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Malakor's Clockwork Oculus Drone glowing cyan-brass halo!
    if (e.kind === 'oculus_drone') {
      ctx.save();
      ctx.strokeStyle = Math.sin(time * 18 + e.id) > 0 ? '#ffffff' : '#5ce1ff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ex, ey - 4, e.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Barnacle Shellback / Crypt Scarab armored shell aura ring!
    if ((e.kind === 'shellback' || e.kind === 'crypt_scarab') && e.shellTimer > 0) {
      ctx.save();
      ctx.strokeStyle =
        e.kind === 'crypt_scarab'
          ? Math.floor(time * 18) % 2 === 0
            ? '#ffffff'
            : '#e8dcc4'
          : Math.floor(time * 18) % 2 === 0
            ? '#d9fff5'
            : '#66d9c9';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ex, ey, e.radius + 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Molten Anvil Colossus (Forge Behemoth) exposed glowing Cooling Vent weak-spot halo!
    if (e.kind === 'forge_behemoth' && (e.coolingTimer ?? 0) > 0) {
      ctx.save();
      const pulse = Math.sin(time * 22) > 0;
      ctx.strokeStyle = pulse ? '#ffffff' : '#ffe066';
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(ex, ey, e.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Dread Eye-Colossus (Abyssal Beholder Hulk) shimmering violet Antimagic Ward dome!
    if (e.kind === 'abyssal_beholder_hulk' && (e.wardTimer ?? 0) > 0) {
      ctx.save();
      const pulse = Math.sin(time * 18) > 0;
      ctx.fillStyle = 'rgba(184, 110, 255, 0.16)';
      ctx.beginPath();
      ctx.arc(ex, ey - 3, e.radius + 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pulse ? '#ffffff' : '#d699ff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(ex, ey - 3, e.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Matriarch Oozeling glowing green mitosis ring!
    if (e.isOozeling) {
      ctx.save();
      ctx.strokeStyle = Math.sin(time * 16 + e.id) > 0 ? '#d6ff99' : '#4ce668';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ex, ey + 2, e.radius + 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Grave Wisp Haste blessing shimmer ring!
    if (e.hasteTimer > 0) {
      ctx.save();
      ctx.strokeStyle = Math.sin(time * 18) > 0 ? '#fff2a8' : '#ffb838';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ex, ey + 2, e.radius + 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Elite Champion Aura Ring underneath enemy (Crimson / Swift / Arcane / Gilded)!
    if (!e.isBoss && e.champion !== 'none') {
      const cCol = CHAMPION_COLORS[e.champion];
      ctx.save();
      ctx.globalAlpha = 0.65 + 0.25 * Math.sin(time * 9 + e.id);
      ctx.strokeStyle = cCol;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ex, ey + 3, e.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // v4.1 Phase 3 Hidden Combat Den Apex Miniboss / Bounty Champion twin crimson-gold aura ring!
    if (!e.isBoss && e.isApexMiniboss) {
      ctx.save();
      ctx.strokeStyle = Math.sin(time * 10) > 0 ? '#ffe066' : '#ff596c';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 2]);
      ctx.beginPath();
      ctx.arc(ex, ey + 3, e.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Back-layer boss animations (Xanathos tentacles / Ossuary back rib-shields)
    if (e.isBoss) {
      drawBossDynamicExtras(ctx, e, time, 'back');
    }

    const drawX = ex - Math.floor(spr.width / 2);
    const jumpOffset = e.bossState ? Math.round(e.bossState.jumpHeight) : 0;
    const drawY = ey - Math.floor(spr.height / 2) + floatBob - 2 - jumpOffset;

    let spriteTint: string | null = null;
    if (e.hitFlash > 0) {
      spriteTint = 'rgba(255, 255, 255, 0.62)';
    } else if (e.petrifiedTimer > 0) {
      spriteTint = 'rgba(205, 198, 184, 0.66)';
    } else if ((e.brittleTimer ?? 0) > 0) {
      spriteTint = 'rgba(232, 214, 178, 0.44)';
    } else if (e.charmedTimer > 0) {
      spriteTint = 'rgba(255, 110, 199, 0.42)';
    } else if (e.chillTimer > 0) {
      spriteTint = 'rgba(82, 220, 255, 0.42)';
    } else if (e.stasisTimer > 0) {
      spriteTint = 'rgba(94, 230, 208, 0.36)';
    } else if ((e.gildedTimer ?? 0) > 0) {
      spriteTint = 'rgba(255, 213, 79, 0.42)';
    }

    const useApexScale = !e.isBoss && Boolean(e.isApexMiniboss);
    const shouldFlipX =
      !e.isBoss &&
      e.kind !== 'guild_banner' &&
      e.kind !== 'loch_sluice_pylon' &&
      e.kind !== 'aboleth_spire' &&
      e.kind !== 'aboleth_mirage' &&
      e.kind !== 'synapse_node' &&
      e.kind !== 'star_node' &&
      e.kind !== 'imperial_node' &&
      e.kind !== 'ice_mirror' &&
      e.kind !== 'spore_stalk' &&
      e.kind !== 'gravity_monolith' &&
      e.kind !== 'oculus_drone' &&
      e.facing === -1;

    // v6.0 Phase 5: Subtle expressive squash-and-stretch on windup/strike + directional horizontal flip!
    const isWindupPose =
      e.telegraphTimer > 0 ||
      e.heroState?.action === 'charge_windup' ||
      e.heroState?.action === 'snipe_aim';
    const isStrikePose =
      e.heroState?.action === 'charge' ||
      e.heroState?.action === 'rage_leap' ||
      (e.kind === 'chest_mimic' && e.stateTimer > 0);
    const apexMult = useApexScale ? 1.22 : 1;
    const sx = (shouldFlipX ? -1 : 1) * apexMult * (isWindupPose ? 1.07 : isStrikePose ? 0.94 : 1);
    const sy = apexMult * (isWindupPose ? 0.93 : isStrikePose ? 1.07 : 1);
    const useTransform = sx !== 1 || sy !== 1;
    const anchorY = ey + Math.floor(spr.height / 2) + floatBob - 2 - jumpOffset;

    if (useTransform) {
      ctx.save();
      ctx.translate(ex, anchorY);
      ctx.scale(sx, sy);
      ctx.translate(-ex, -anchorY);
    }
    if (e.kind === 'shellback' && e.shellTimer > 0) {
      // Crisp 90-degree stepped pixel rotation while spinning & ricocheting in its spiked barnacle shell!
      const qAngle = (Math.floor(time * 16) % 4) * (Math.PI / 2);
      ctx.save();
      ctx.translate(ex, ey - 2);
      ctx.rotate(qAngle);
      if (spriteTint) {
        this.drawSpriteMasked(ctx, spr, -Math.floor(spr.width / 2), -Math.floor(spr.height / 2), spriteTint);
      } else {
        ctx.drawImage(spr, -Math.floor(spr.width / 2), -Math.floor(spr.height / 2));
      }
      ctx.restore();
    } else if (spriteTint) {
      this.drawSpriteMasked(ctx, spr, drawX, drawY, spriteTint);
    } else if (e.heroState && e.heroState.vanishTimer > 0) {
      // Rogue Smoke-Bomb stealth shimmer!
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.drawImage(spr, drawX, drawY);
      ctx.restore();
    } else {
      ctx.drawImage(spr, drawX, drawY);
    }
    if (useTransform) {
      ctx.restore();
    }

    // Front-layer boss animations (Ossuary front rib-shields / Xanathos lower tentacles)
    if (e.isBoss) {
      drawBossDynamicExtras(ctx, e, time, 'front');
      // v5.0 Phase 2: Rotating Golden-White Aegis Barrier while Boss is Invulnerable / Phase-Shifting!
      const bossInvuln =
        (e.bossState?.phaseShiftTimer ?? 0) > 0 || (e.bossState?.invulnTimer ?? 0) > 0;
      if (bossInvuln) {
        const shieldR = e.radius + 7;
        const rot = time * 4.2;
        const flash = Math.floor(time * 18) % 2 === 0;
        ctx.save();
        ctx.strokeStyle = flash ? '#ffffff' : '#ffe066';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = rot + (k * Math.PI) / 3;
          const vx = Math.round(ex + Math.cos(a) * shieldR);
          const vy = Math.round(ey - 2 + Math.sin(a) * shieldR);
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = '#ffe89c';
        ctx.fill();
        ctx.restore();
      }
    }

    // Apex Miniboss 3-point golden-crimson crown OR standard Elite Champion miniature pixel crown dot
    if (!e.isBoss && e.isApexMiniboss) {
      const cyCrown = drawY - 9;
      ctx.fillStyle = '#0b0812';
      ctx.fillRect(ex - 5, cyCrown - 1, 10, 6);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(ex - 4, cyCrown + 2, 8, 2);
      ctx.fillRect(ex - 4, cyCrown, 2, 2);
      ctx.fillRect(ex - 1, cyCrown - 1, 2, 3);
      ctx.fillRect(ex + 2, cyCrown, 2, 2);
      ctx.fillStyle = '#ff475c';
      ctx.fillRect(ex - 1, cyCrown + 2, 2, 1);
    } else if (!e.isBoss && e.champion !== 'none') {
      const cCol = CHAMPION_COLORS[e.champion];
      ctx.fillStyle = '#0b0812';
      ctx.fillRect(ex - 3, drawY - 5, 6, 4);
      ctx.fillStyle = cCol;
      ctx.fillRect(ex - 2, drawY - 4, 4, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ex - 1, drawY - 4, 1, 1);
    }

    if (e.charmedTimer > 0) {
      // Floating pink hypnotic spark pixel above charmed ally
      const hx = ex + Math.round(Math.sin(time * 8 + e.id) * 4);
      ctx.fillStyle = '#ff8ad8';
      ctx.fillRect(hx - 1, drawY - 6, 3, 2);
    }

    if ((e.brittleTimer ?? 0) > 0) {
      // Cracked pale-ochre Brittle Stone fracture indicator on Bosses / Heroes (+25% dmg, -30% speed)
      ctx.save();
      ctx.strokeStyle = Math.floor(time * 14) % 2 === 0 ? '#fff2cc' : '#d6c5a3';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(ex, ey, e.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#0b0812';
      ctx.fillRect(ex - 6, drawY - 8, 12, 4);
      ctx.fillStyle = '#f0e2c4';
      ctx.fillRect(ex - 5, drawY - 7, 10, 2);
      ctx.fillStyle = '#5c4d3c';
      ctx.fillRect(ex - 2, drawY - 7, 1, 2);
      ctx.fillRect(ex + 2, drawY - 7, 1, 2);
    }

    if (e.nullifiedTimer > 0) {
      ctx.fillStyle = '#ffe580';
      ctx.fillRect(ex - 5, drawY - 4, 10, 2);
    }

    if (e.hexTimer > 0) {
      // Glowing crimson-magenta Malice Hex stigma mark above enemy
      const pulse = Math.sin(time * 10 + e.id) > 0;
      ctx.fillStyle = '#0b0812';
      ctx.fillRect(ex - 3, drawY - 10, 6, 5);
      ctx.fillStyle = pulse ? '#ff6ba6' : '#d9306e';
      ctx.fillRect(ex - 2, drawY - 9, 4, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ex - 1, drawY - 8, 2, 1);
    }

    if (e.bleedTimer > 0) {
      // Dripping crimson laceration droplets
      const dy = Math.floor((time * 16 + e.id * 3) % 7);
      ctx.fillStyle = '#e02847';
      ctx.fillRect(ex + 4, ey - 2 + dy, 2, 2);
      ctx.fillStyle = '#ff8a9e';
      ctx.fillRect(ex + 4, ey - 2 + dy, 1, 1);
    }

    if ((e.gildedTimer ?? 0) > 0) {
      // Gleaming Gilded Iris gold glint star
      const gx = ex - 5 + Math.round(Math.sin(time * 9 + e.id) * 3);
      const gy = drawY + 2;
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(gx - 1, gy, 3, 1);
      ctx.fillRect(gx, gy - 1, 1, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx, gy, 1, 1);
    }

    if ((e.parasiteTimer ?? 0) > 0) {
      // Wriggling latched Brood Larva grubs orbiting enemy silhouette
      const stacks = Math.min(3, Math.max(1, e.parasiteStacks ?? 1));
      for (let s = 0; s < stacks; s++) {
        const a = time * 5.5 + e.id + (s * Math.PI * 2) / stacks;
        const lx = Math.round(ex + Math.cos(a) * (e.radius + 2));
        const ly = Math.round(ey - 2 + Math.sin(a) * (e.radius * 0.65));
        ctx.fillStyle = '#0b0812';
        ctx.fillRect(lx - 2, ly - 1, 4, 3);
        ctx.fillStyle = '#e66ba8';
        ctx.fillRect(lx - 1, ly, 2, 1);
        ctx.fillStyle = '#ffe073';
        ctx.fillRect(lx, ly, 1, 1);
      }
    }

    if ((e.soulTetherTimer ?? 0) > 0 && e.soulTetherId) {
      // Crackling spectral Soul Tether chain linking paired foes!
      const partner = room.enemies.find((o) => o.id === e.soulTetherId && o.hp > 0);
      if (partner && e.id < partner.id) {
        ctx.save();
        ctx.strokeStyle = '#5ef0c2';
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.72 + 0.2 * Math.sin(time * 14);
        ctx.beginPath();
        ctx.moveTo(ex, ey - 2);
        const mx = (ex + partner.x) * 0.5 + Math.sin(time * 18 + e.id) * 3;
        const my = (ey - 2 + partner.y - 2) * 0.5 + Math.cos(time * 16 + e.id) * 3;
        ctx.quadraticCurveTo(mx, my, partner.x, partner.y - 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
    }

    if (
      !e.isBoss &&
      (e.hp < e.maxHp ||
        e.isHero ||
        e.isOozeling ||
        e.kind === 'ice_mirror' ||
        e.kind === 'spore_stalk' ||
        e.kind === 'star_node' ||
        e.kind === 'imperial_node')
    ) {
      const bw = Math.max(e.isHero ? 20 : 14, e.radius * 2);
      const bx = ex - Math.floor(bw / 2);
      const by = drawY - 5;
      ctx.fillStyle = '#0b0812';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
      ctx.fillStyle = e.heroState
        ? e.heroState.accentColor
        : e.isOozeling
          ? '#7dff78'
          : e.kind === 'spore_stalk'
            ? '#f576d1'
            : e.kind === 'ice_mirror'
              ? '#80f5ff'
              : e.kind === 'star_node'
                ? '#ffe382'
                : e.kind === 'imperial_node'
                  ? '#ff4757'
                  : '#e03647';
      ctx.fillRect(bx, by, Math.max(1, Math.round(bw * clamp(e.hp / e.maxHp, 0, 1))), 2);
      if (e.heroState) {
        drawPixelText(ctx, e.heroState.shortTag, ex, by - 8, e.heroState.accentColor, 1, 'center');
      } else if (e.isOozeling) {
        drawPixelText(ctx, 'MERGE', ex, by - 8, '#a8ff78', 1, 'center');
      }
    }
  }

  private drawBeams(
    ctx: CanvasRenderingContext2D,
    beams: BeamEffect[],
    time: number,
    playerShotOpacity: number,
    hostileOutlines: boolean,
  ): void {
    // Pass 1: Friendly player & backlash beams underneath (softened opacity)
    for (const b of beams) {
      if (b.hostile) continue;
      drawStylizedBeam(ctx, b, time, hostileOutlines, playerShotOpacity);
    }
    // Pass 2: Hostile enemy/boss beams always ON TOP at full contrast!
    for (const b of beams) {
      if (!b.hostile) continue;
      drawStylizedBeam(ctx, b, time, hostileOutlines, 1);
    }
  }

  private drawProjectiles(
    ctx: CanvasRenderingContext2D,
    projectiles: Projectile[],
    playerShotOpacity: number,
    hostileOutlines: boolean,
  ): void {
    const now = performance.now() / 1000;
    // Pass 1: Player projectiles drawn first at configurable opacity so they never hide lethal shots
    ctx.save();
    ctx.globalAlpha = playerShotOpacity;
    for (const pr of projectiles) {
      if (!pr.fromPlayer) continue;
      drawStylizedProjectile(ctx, pr, now, hostileOutlines);
    }
    ctx.restore();
    // Pass 2: Enemy projectiles ALWAYS drawn on top at 100% opacity with hostile danger rim!
    for (const pr of projectiles) {
      if (pr.fromPlayer) continue;
      drawStylizedProjectile(ctx, pr, now, hostileOutlines);
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, ps: ParticleSystem, showDamageNumbers: boolean): void {
    for (const s of ps.shockwaves) {
      ctx.save();
      ctx.globalAlpha = clamp(s.life / s.maxLife, 0, 1);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(Math.round(s.x), Math.round(s.y), Math.round(s.radius), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of ps.particles) {
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      ctx.restore();
    }

    for (const t of ps.texts) {
      if (!showDamageNumbers && /^\d+!?$/.test(t.text)) continue;
      ctx.save();
      ctx.globalAlpha = clamp(t.life / (t.maxLife * 0.45), 0, 1);
      drawPixelText(ctx, t.text, t.x, t.y, t.color, 1, 'center');
      ctx.restore();
    }
  }

  /** Draws an old-school D&D proximity tooltip card when approaching Pedestals, Scrolls, or Altar Machines! */
  private drawProximityTooltip(ctx: CanvasRenderingContext2D, room: RoomData, player: PlayerState): void {
    type TipSpec = {
      x: number;
      y: number;
      title: string;
      color: string;
      meta?: string;
      callout?: { text: string; color: string };
      desc: string;
      icon?: HTMLCanvasElement | null;
    };

    let best: TipSpec | null = null;
    let bestDist = 60;

    // 1. Check untaken Pedestals (Eyes, Relics, Central Lenses)
    for (const ped of room.pedestals) {
      if (ped.taken) continue;
      const d = dist(player.x, player.y, ped.x, ped.y);
      if (d < bestDist) {
        bestDist = d;
        if (ped.itemType === 'eye') {
          const eyeId = ped.itemId as EyeId;
          const def = EYE_DEFINITIONS[eyeId];
          const existing = player.slots.find((s) => s && s.id === eyeId);
          let callout: { text: string; color: string } | undefined;
          if (existing && existing.tier < 3) {
            const nextTierName = def.tierNames[existing.tier === 1 ? 1 : 2];
            callout = { text: `FUSES TO TIER ${existing.tier + 1}: ${nextTierName.toUpperCase()}`, color: '#ffe873' };
          } else {
            const owned = new Set(player.slots.filter((s): s is NonNullable<typeof s> => s !== null).map((s) => s.id));
            const matchSyn = SYNERGY_RULES.find(
              (r) => (r.eyeA === eyeId && owned.has(r.eyeB)) || (r.eyeB === eyeId && owned.has(r.eyeA)),
            );
            if (matchSyn) {
              callout = { text: `SYNERGY READY: ${matchSyn.name.toUpperCase()}`, color: matchSyn.color };
            }
          }
          const needsSwap = needsEyeSocketSwap(player, eyeId);
          const pedTier = ped.storedTier ?? 1;
          const eyeTitle =
            pedTier >= 2
              ? `${def.tierNames[pedTier - 1].toUpperCase()} (T${pedTier} ${def.archetype.toUpperCase()})`
              : `${def.name.toUpperCase()} (${def.archetype.toUpperCase()})`;
          best = {
            x: ped.x,
            y: needsSwap ? ped.y - 50 : ped.y - 34,
            title: eyeTitle,
            color: def.color,
            meta: needsSwap
              ? `[E] SWAP SOCKET | DMG ${def.baseDamage} | CD ${def.baseCooldown.toFixed(2)}S`
              : `DMG ${def.baseDamage} | CD ${def.baseCooldown.toFixed(2)}S | RNG ${def.range}`,
            callout,
            desc: def.description.toUpperCase(),
            icon: this.items.eyeOrbs[eyeId],
          };
        } else if (ped.itemType === 'relic') {
          const relic = RELIC_BY_ID[ped.itemId];
          if (relic) {
            best = {
              x: ped.x,
              y: ped.y - 34,
              title: relic.name.toUpperCase(),
              color: relic.color,
              meta: relic.pactOnly ? 'ELDRITCH PACT RELIC' : 'PASSIVE OCULAR RELIC',
              desc: relic.subtitle.toUpperCase(),
              icon: this.items.relics[relic.id],
            };
          }
        } else if (ped.itemType === 'lens') {
          const lensId = ped.itemId as CentralLensId;
          const lens = CENTRAL_LENSES[lensId];
          const curLens = CENTRAL_LENSES[player.centralLens];
          const chargeMax = player.stats.thirdEyeCrown ? Math.max(2, lens.maxCharge - 1) : lens.maxCharge;
          const stored = ped.storedCharge !== undefined ? Math.min(chargeMax, ped.storedCharge) : chargeMax;
          best = {
            x: ped.x,
            y: ped.y - 50,
            title: `${lens.name.toUpperCase()} (CENTRAL EYE)`,
            color: lens.color,
            meta: `[E] SWAP | ${stored}/${chargeMax} PIPS | ${lens.duration.toFixed(1)}S [SPACE]`,
            callout: {
              text: `DROPS ${curLens.name.toUpperCase()} (${player.centralCharge}/${player.centralMaxCharge})`,
              color: '#ffe873',
            },
            desc: lens.description.toUpperCase(),
            icon: this.items.lenses[lensId],
          };
        }
      }
    }

    // 2. Check Floor Scrolls / Runes
    for (const pk of room.pickups) {
      if (pk.kind !== 'scroll' || !pk.scrollId) continue;
      const d = dist(player.x, player.y, pk.x, pk.y);
      if (d < bestDist) {
        bestDist = d;
        const sDef = SCROLL_DEFINITIONS[pk.scrollId];
        best = {
          x: pk.x,
          y: pk.y - 24,
          title: sDef.name.toUpperCase(),
          color: sDef.color,
          meta: player.heldScroll ? '[E] SWAP WITH HELD SCROLL | [F] CAST' : 'WALK OVER TO HOLD | [F] CAST',
          desc: sDef.description.toUpperCase(),
          icon: this.items.scrolls[pk.scrollId],
        };
      }
    }

    // 3. Check Interactive Special Room Machines (Altar, Casino, Arcade & Treasury!)
    for (const m of room.machines) {
      if (m.usesLeft <= 0 && m.kind !== 'donation_coffer') continue;
      const d = dist(player.x, player.y, m.x, m.y);
      if (d < bestDist) {
        bestDist = d;
        if (m.kind === 'reroll') {
          best = {
            x: m.x,
            y: m.y - 34,
            title: 'CRUCIBLE OF REROLLING',
            color: '#d699ff',
            meta: `[E] ${m.costTeeth ?? 7} TEETH (${m.usesLeft} USES LEFT)`,
            desc: 'TRANSMUTES ONE EQUIPPED EYE INTO A FRESH RANDOM EYE RAY.',
          };
        } else if (m.kind === 'fusion') {
          best = {
            x: m.x,
            y: m.y - 34,
            title: 'ANVIL OF OCULAR FUSION',
            color: '#ffe066',
            meta: `[E] ${m.costTeeth ?? 14} TEETH (${m.usesLeft} USES LEFT)`,
            desc: 'EVOLVES YOUR LOWEST-TIER EYE RAY UP BY +1 TIER.',
          };
        } else if (m.kind === 'blood_bowl') {
          best = {
            x: m.x,
            y: m.y - 34,
            title: 'BLOOD OFFERING BOWL',
            color: '#ff6373',
            meta: `[E] SACRIFICE 1/2 HEART (${m.usesLeft} LEFT)`,
            desc: 'OFFER VITALITY FOR TEETH, SCROLLS, OR BONE ARMOR.',
          };
        } else if (m.kind === 'arcade_cabinet' && m.cabinetGame) {
          const info = ARCADE_CABINETS[m.cabinetGame];
          best = {
            x: m.x,
            y: m.y - 34,
            title: `${info.title} CABINET`,
            color: info.accentColor,
            meta: `[E] INSERT ${m.costTeeth ?? 8} TEETH | ${info.genre.toUpperCase()}`,
            callout: { text: info.maxTicketsHint.toUpperCase(), color: '#ffe066' },
            desc: info.howToPlay.toUpperCase(),
          };
        } else if (m.kind === 'prize_counter') {
          best = {
            x: m.x,
            y: m.y - 34,
            title: "TINK'S PRIZE COUNTER",
            color: '#ffe066',
            meta: `[E] REDEEM TICKETS (YOU HAVE ${player.arcadeTickets ?? 0} TIX)`,
            desc: 'TRADE ARCADE TICKETS FOR SUPPLIES, GUILD SEALS & EXCLUSIVE RELICS.',
          };
        } else if (m.kind === 'slot_machine') {
          best = {
            x: m.x,
            y: m.y - 44,
            title: 'OCULAR SLOT MACHINE',
            color: '#ff6b8b',
            meta: `[E] SPIN - ${m.costTeeth ?? 7} TEETH (${m.usesLeft} LEFT)`,
            desc: 'MATCH 3 REELS FOR TEETH JACKPOTS, HEARTS, KEYS, OR RARE PEDESTALS!',
          };
        } else if (m.kind === 'shell_game') {
          best = {
            x: m.x,
            y: m.y - 34,
            title: 'THREE-SKULL SHELL GAME',
            color: '#6ef0d4',
            meta: `[E] WAGER ${m.costTeeth ?? 10} TEETH (${m.usesLeft} LEFT)`,
            desc: 'TRACK THE PEARL EYE BENEATH SHUFFLING SKULLS FOR CASH OR RELIC PRIZES!',
          };
        } else if (m.kind === 'fortune_wheel') {
          best = {
            x: m.x,
            y: m.y - 34,
            title: 'WHEEL OF BLACK LOCH',
            color: '#ffd54f',
            meta: `[E] SPIN - ${m.costTeeth ?? 22} TEETH (${m.usesLeft} LEFT)`,
            desc: '8-WEDGE HIGH-STAKES WHEEL: RELICS, JACKPOT TEETH, TRAPS OR LOCH TAX!',
          };
        } else if (m.kind === 'donation_coffer') {
          const banked = progression.getTreasuryDonated();
          best = {
            x: m.x,
            y: m.y - 34,
            title: 'SPIRE TREASURY COFFER',
            color: '#ffe066',
            meta: m.jammed
              ? `JAMMED THIS FLOOR (${banked}/999T BANKED)`
              : `[E] DEPOSIT TEETH (${banked}/999T BANKED)`,
            desc: 'PERSISTENT CROSS-RUN VAULT UNLOCKING PERMANENT SHOP UPGRADES & RELICS!',
          };
        } else if (m.kind === 'restock_lever') {
          best = {
            x: m.x,
            y: m.y - 34,
            title: "MORGATH'S RESTOCK LEVER",
            color: '#6ef0d4',
            meta: `[E] PULL - ${m.costTeeth ?? 10} TEETH (${m.usesLeft} LEFT)`,
            desc: 'REFILLS THE BLACK MARKET WITH FRESH EYES, RELICS & SUPPLIES.',
          };
        } else if (m.kind === 'psionic_shrine') {
          best = {
            x: m.x,
            y: m.y - 36,
            title: 'PSIONIC BRAIN-JAR SHRINE',
            color: '#5cf2de',
            meta: `[E] OFFER 1 ASTRAL HEART OR ${m.costTeeth ?? 25} TEETH`,
            desc: 'TEARS OPEN A SECRET BRINE RIFT INTO THE MIND-FLAYER DEEP & ELDER BRAIN XYRATH!',
          };
        } else if (m.kind === 'tidal_sluice') {
          best = {
            x: m.x,
            y: m.y - 36,
            title: 'TIDAL SLUICE SHRINE',
            color: '#4af5d8',
            meta: `[E] OFFER 1 KEY + 1 BOMB OR ${m.costTeeth ?? 20} TEETH`,
            desc: "OPENS AN ABYSSAL WHIRLPOOL INTO THE BLACK LOCH & S'GOTHRA THE ABOLETH!",
          };
        }
      }
    }

    // 4. Check Unopened Locked Chests
    for (const ch of room.chests) {
      if (ch.opened) continue;
      const d = dist(player.x, player.y, ch.x, ch.y);
      if (d < bestDist) {
        bestDist = d;
        const isGilded = ch.tier === 'gilded';
        best = {
          x: ch.x,
          y: ch.y - 26,
          title: isGilded ? 'GILDED LOCKED CHEST' : 'IRON LOCKED CHEST',
          color: isGilded ? '#ffe066' : '#c7c2d9',
          meta: ch.locked
            ? `[E] UNLOCK - 1 KEY (HAVE ${player.keys})`
            : '[E] OPEN CHEST',
          callout:
            ch.locked && player.keys <= 0
              ? { text: 'LOCKED - REQUIRES 1 KEY', color: '#ff7878' }
              : undefined,
          desc: isGilded
            ? 'ORNATE GILDED LOCKBOX. REQUIRES A KEY TO OPEN.'
            : 'HEAVY IRON-BOUND CHEST. REQUIRES A KEY TO OPEN.',
        };
      }
    }

    if (!best) return;

    const cardW = 236;
    const textPadLeft = best.icon ? 26 : 8;
    const maxLineW = cardW - textPadLeft - 8;

    const wrap = (text: string, maxLines: number): string[] => {
      const words = text.split(' ');
      const lines: string[] = [];
      let cur = '';
      for (const w of words) {
        const cand = cur ? `${cur} ${w}` : w;
        if (measurePixelText(cand, 1) <= maxLineW) {
          cur = cand;
        } else {
          if (cur) lines.push(cur);
          cur = w;
        }
      }
      if (cur) lines.push(cur);
      if (lines.length > maxLines) {
        lines.length = maxLines;
        lines[maxLines - 1] = lines[maxLines - 1].slice(0, Math.max(1, lines[maxLines - 1].length - 3)) + '...';
      }
      return lines;
    };

    const descLines = wrap(best.desc, 3);
    const cardH =
      15 +
      (best.meta ? 10 : 0) +
      (best.callout ? 10 : 0) +
      descLines.length * 9 +
      7;

    let bx = Math.round(best.x - cardW / 2);
    let by = Math.round(best.y - cardH - 6);
    if (by < 44) {
      by = Math.round(best.y + 46);
    }
    bx = clamp(bx, 10, VIRTUAL_W - cardW - 10);
    by = clamp(by, 44, VIRTUAL_H - cardH - 52);

    this.drawRpgFrame(ctx, bx, by, cardW, cardH, best.color, '#f2c249');

    if (best.icon) {
      ctx.fillStyle = '#0b0812';
      ctx.fillRect(bx + 5, by + 6, 18, 18);
      ctx.strokeStyle = '#524769';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 5.5, by + 6.5, 17, 17);
      ctx.drawImage(best.icon, bx + 6, by + 7);
    }

    let cy = by + 5;
    drawPixelText(ctx, best.title, bx + textPadLeft, cy, best.color, 1);
    cy += 10;
    if (best.meta) {
      drawPixelText(ctx, best.meta, bx + textPadLeft, cy, '#ffe8a3', 1);
      cy += 10;
    }
    if (best.callout) {
      drawPixelText(ctx, best.callout.text, bx + textPadLeft, cy, best.callout.color, 1);
      cy += 10;
    }
    for (const line of descLines) {
      drawPixelText(ctx, line, bx + textPadLeft, cy, '#ddd2be', 1);
      cy += 9;
    }
  }

  private drawDitherTorchHalos(ctx: CanvasRenderingContext2D, tileset: BiomeTileset, time: number): void {
    const halo = tileset.torchHalos[Math.floor(time * 7) % tileset.torchHalos.length];
    const half = Math.floor(halo.width / 2);
    const points = [
      [ROOM_OFFSET_X + 85, ROOM_OFFSET_Y - 15],
      [ROOM_OFFSET_X + ROOM_INNER_W - 85, ROOM_OFFSET_Y - 15],
      [ROOM_OFFSET_X + 85, ROOM_OFFSET_Y + ROOM_INNER_H + 15],
      [ROOM_OFFSET_X + ROOM_INNER_W - 85, ROOM_OFFSET_Y + ROOM_INNER_H + 15],
    ];
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y] of points) {
      ctx.drawImage(halo, x - half, y - half);
    }
    ctx.restore();
  }

  private drawAmbientMotes(ctx: CanvasRenderingContext2D, room: RoomData, biome: BiomePalette, time: number): void {
    // 14 slow drifting dungeon-synth atmosphere motes (dust / mist / sparks / rising embers)
    ctx.save();
    ctx.fillStyle = biome.moteColor;
    for (let i = 0; i < 14; i++) {
      const seed = (room.roomSeed + i * 2654435761) >>> 0;
      const baseX = (seed % (ROOM_INNER_W - 24)) + 12;
      const baseY = ((seed >>> 8) % (ROOM_INNER_H - 24)) + 12;
      const driftX = Math.sin(time * (0.45 + (i % 3) * 0.15) + i * 1.7) * 14;
      const riseSpeed =
        biome.id === 'forge' || biome.id === 'throne'
          ? -14
          : biome.id === 'observatory'
            ? -8
            : biome.id === 'abyss'
              ? -6
              : biome.id === 'sanctum'
                ? 10
                : biome.id === 'cisterns'
                  ? 7
                  : -3.5;
      const yOff = ((baseY + time * riseSpeed) % (ROOM_INNER_H - 16) + (ROOM_INNER_H - 16)) % (ROOM_INNER_H - 16);
      const px = Math.round(ROOM_OFFSET_X + clamp(baseX + driftX, 6, ROOM_INNER_W - 6));
      const py = Math.round(ROOM_OFFSET_Y + 8 + yOff);
      if (biome.id === 'abyss') {
        ctx.fillStyle = i % 2 === 0 ? '#b5ff6b' : '#f576d1';
      } else if (biome.id === 'observatory') {
        ctx.fillStyle = i % 3 === 0 ? '#ffe382' : i % 3 === 1 ? '#9ce8ff' : '#d996ff';
      } else if (biome.id === 'throne') {
        ctx.fillStyle = i % 2 === 0 ? (biome.eyeGlow ?? biome.moteColor) : biome.accentBright;
      }
      ctx.globalAlpha = 0.2 + 0.25 * (0.5 + 0.5 * Math.sin(time * 2.4 + i * 2.1));
      ctx.fillRect(px, py, i % 4 === 0 ? 2 : 1, 1);
    }
    ctx.restore();
  }

  private drawCrosshair(ctx: CanvasRenderingContext2D, ax: number, ay: number, player: PlayerState): void {
    const x = Math.round(ax);
    const y = Math.round(ay);
    const col = player.centralActiveTimer > 0 ? CENTRAL_LENSES[player.centralLens].color : '#ffe599';
    ctx.fillStyle = '#09070e';
    ctx.fillRect(x - 5, y - 1, 4, 3);
    ctx.fillRect(x + 2, y - 1, 4, 3);
    ctx.fillRect(x - 1, y - 5, 3, 4);
    ctx.fillRect(x - 1, y + 2, 3, 4);
    ctx.fillStyle = col;
    ctx.fillRect(x - 4, y, 2, 1);
    ctx.fillRect(x + 3, y, 2, 1);
    ctx.fillRect(x, y - 4, 1, 2);
    ctx.fillRect(x, y + 3, 1, 2);
  }

  /** Draws a classic dark-fantasy RPG beveled dark-iron frame with tarnished brass corner rivets */
  private drawRpgFrame(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    borderCol = '#5c5270',
    rivetCol = '#d4a64a',
  ): void {
    ctx.fillStyle = '#0b0812';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = 'rgba(17, 13, 25, 0.92)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    // Inner dark bevel
    ctx.fillStyle = '#251f33';
    ctx.fillRect(x + 1, y + 1, w - 2, 1);
    // Four brass corner rivets
    ctx.fillStyle = rivetCol;
    ctx.fillRect(x, y, 2, 2);
    ctx.fillRect(x + w - 2, y, 2, 2);
    ctx.fillRect(x, y + h - 2, 2, 2);
    ctx.fillRect(x + w - 2, y + h - 2, 2, 2);
  }

  private drawHUD(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const p = state.player;
    const pks = this.items.pickups;
    const pulseIdx = Math.floor(state.time * 3) % 2;

    // --- TOP LEFT: Ornate Central Eye Medallion + Brass Charge Gauge + Vitality Tray ---
    const lens = CENTRAL_LENSES[p.centralLens];
    const ready = p.centralCharge >= p.centralMaxCharge;

    // Central Eye Medallion with brass rivets & real 16x16 Lens sprite!
    this.drawRpgFrame(
      ctx,
      6,
      6,
      24,
      24,
      p.centralOvercharge ? '#fff08a' : ready ? lens.color : '#4f4663',
      ready || p.centralOvercharge ? '#ffe380' : '#8a7a52',
    );
    ctx.save();
    if (!ready) ctx.globalAlpha = 0.5;
    ctx.drawImage(this.items.lenses[p.centralLens], 10, 10);
    ctx.restore();
    if (p.centralOvercharge) {
      ctx.fillStyle = '#0b0812';
      ctx.fillRect(19, 4, 13, 9);
      drawPixelText(ctx, '2X', 26, 5, '#fff08a', 1, 'center');
    }

    // Carved Vertical Charge Gauge beside medallion
    ctx.fillStyle = '#0b0812';
    ctx.fillRect(32, 6, 7, 24);
    ctx.strokeStyle = '#5c5270';
    ctx.lineWidth = 1;
    ctx.strokeRect(32.5, 6.5, 6, 23);
    const pipH = Math.floor(20 / p.centralMaxCharge);
    for (let i = 0; i < p.centralMaxCharge; i++) {
      const filled = i < p.centralCharge;
      const py = 28 - (i + 1) * pipH;
      ctx.fillStyle = filled ? lens.color : '#221c2e';
      ctx.fillRect(34, py + 1, 3, Math.max(1, pipH - 2));
      if (filled) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(34, py + 1, 1, 1);
      }
    }

    // Recessed Vitality Tray (Blood Hearts + Astral Shields + Bone Armor)
    const maxContainers = Math.ceil(p.maxRedHp / 2);
    const astralCount = Math.ceil(p.astralHp / 2);
    const totalIcons = Math.max(3, maxContainers + astralCount + p.boneArmor);
    const trayW = Math.min(168, totalIcons * 12 + 8);
    this.drawRpgFrame(ctx, 42, 6, trayW, 14, '#473e59', '#9c8350');

    let hx = 45;
    const hy = 8;
    for (let i = 0; i < maxContainers; i++) {
      const rem = p.redHp - i * 2;
      const spr = rem >= 2 ? pks.heart_full[0] : rem === 1 ? pks.heart_half[0] : pks.heart_empty;
      ctx.drawImage(spr, hx, hy);
      hx += 12;
    }
    for (let i = 0; i < astralCount; i++) {
      const rem = p.astralHp - i * 2;
      const spr = rem >= 2 ? pks.heart_astral[pulseIdx] : pks.heart_astral_half[pulseIdx];
      ctx.drawImage(spr, hx, hy);
      hx += 12;
    }
    for (let i = 0; i < p.boneArmor; i++) {
      ctx.drawImage(pks.bone_armor[0], hx, hy);
      hx += 12;
    }

    const cp = this.activePrompts;
    drawPixelText(
      ctx,
      ready ? `${lens.name} [${cp.centralEye}]` : `CHARGE ${p.centralCharge}/${p.centralMaxCharge}`,
      43,
      23,
      ready ? lens.color : '#9187a6',
      1,
    );

    // Compact clickable [ESC] / [MENU] brass pill tucked neatly below Central Eye icon!
    this.drawRpgFrame(ctx, 6, 40, 56, 12, '#5c5270', '#d4a64a');
    drawPixelText(ctx, `MENU [${cp.pause}]`, 34, 43, '#dfd3ba', 1, 'center');

    // Engraved Rechargeable DASH / BLINK [SHIFT] Gauge tucked cleanly in left HUD margin (x=6..62)
    const isBlink = p.dashStyle === 'blink';
    const quicksilver = (p.quicksilverTimer ?? 0) > 0;
    const maxDash = getEffectiveDashMaxCharges(p);
    const dashCd = getEffectiveDashCooldown(p);
    const dashAccent = quicksilver
      ? '#7cf0ff'
      : isBlink
        ? '#d28aff'
        : (VARIANT_BY_ID[p.variantId]?.accentColor ?? '#ffe382');
    const dashReady = quicksilver || p.dashCharges > 0;
    this.drawRpgFrame(
      ctx,
      6,
      56,
      56,
      32,
      dashReady ? dashAccent : '#4a415e',
      dashReady ? '#ffe380' : '#7a6c4e',
    );
    drawPixelText(ctx, isBlink ? 'BLINK' : 'DASH', 8, 59, dashReady ? dashAccent : '#8b81a3', 1);
    drawPixelText(
      ctx,
      quicksilver ? 'INF' : `${p.dashCharges}/${maxDash}`,
      60,
      59,
      quicksilver ? '#ffffff' : dashReady ? '#fff4d6' : '#8b81a3',
      1,
      'right',
    );

    // Segmented charge pips with live recharge fill bar
    const barX = 10;
    const barY = 69;
    const barTotalW = 48;
    const gap = maxDash > 3 ? 1 : 2;
    const segW = Math.max(4, Math.floor((barTotalW - (maxDash - 1) * gap) / maxDash));
    const usedW = segW * maxDash + gap * (maxDash - 1);
    const startX = barX + Math.floor((barTotalW - usedW) / 2);
    for (let i = 0; i < maxDash; i++) {
      const sx = startX + i * (segW + gap);
      ctx.fillStyle = '#0b0812';
      ctx.fillRect(sx - 1, barY - 1, segW + 2, 7);
      ctx.fillStyle = '#1c1629';
      ctx.fillRect(sx, barY, segW, 5);
      if (i < p.dashCharges) {
        ctx.fillStyle = dashAccent;
        ctx.fillRect(sx, barY, segW, 5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.fillRect(sx, barY, segW, 1);
      } else if (i === p.dashCharges) {
        const prog = clamp(p.dashRechargeProgress / Math.max(0.1, dashCd), 0, 1);
        const fillW = Math.round(segW * prog);
        if (fillW > 0) {
          ctx.save();
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = dashAccent;
          ctx.fillRect(sx, barY, fillW, 5);
          ctx.restore();
        }
      }
    }
    drawPixelText(ctx, `[${cp.dash}]`, 34, 78, dashReady ? '#efe4cc' : '#827796', 1, 'center');

    // --- TOP RIGHT: Ornate Parchment & Brass Grid Minimap ---
    this.drawMinimap(ctx, state.floor, state.room, state.time);

    // --- DUNGEON-SYNTH AUDIO BADGE / NOW PLAYING TOAST (Tucked cleanly below Minimap) ---
    if (state.muted || !state.musicEnabled) {
      const tag = state.muted ? `MUTED [${cp.mute}]` : `BGM OFF [${cp.music}]`;
      const tw = measurePixelText(tag, 1) + 10;
      const tx = VIRTUAL_W - tw - 6;
      const ty = 85;
      this.drawRpgFrame(ctx, tx, ty, tw, 13, '#574d6b', '#8f7b52');
      drawPixelText(ctx, tag, tx + tw / 2, ty + 3, '#a69ab8', 1, 'center');
    } else if (state.musicToastTimer > 0 && state.musicTrackTitle) {
      const alpha = clamp(state.musicToastTimer * 1.4, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      const textW = measurePixelText(state.musicTrackTitle, 1);
      const pillW = Math.min(180, textW + 18);
      const px = VIRTUAL_W - pillW - 6;
      const py = 85;
      this.drawRpgFrame(ctx, px, py, pillW, 14, '#7a5fa8', '#f2c249');
      // Crisp 5x6 pixel eighth-note icon
      const nx = px + 5;
      const ny = py + 4;
      ctx.fillStyle = '#ffe580';
      ctx.fillRect(nx + 2, ny, 1, 5);
      ctx.fillRect(nx + 3, ny, 2, 1);
      ctx.fillRect(nx + 4, ny + 1, 1, 1);
      ctx.fillRect(nx, ny + 4, 3, 2);
      drawPixelText(ctx, state.musicTrackTitle, px + 13, py + 4, '#f0e5c9', 1);
      ctx.restore();
    }

    // --- BOTTOM LEFT: Engraved Astrolabe 8-Slot Ocular Wheel ---
    this.drawOcularWheelHUD(ctx, p, state.time);

    // --- BOTTOM RIGHT: Engraved Resource Box + Collected Relic Pixel Strip ---
    const boxW = 54;
    const boxH = 44;
    const boxX = VIRTUAL_W - boxW - 6;
    const boxY = VIRTUAL_H - boxH - 16;
    this.drawRpgFrame(ctx, boxX, boxY, boxW, boxH, '#574d6b', '#d4a64a');

    ctx.drawImage(pks.tooth[pulseIdx], boxX + 5, boxY + 5);
    drawPixelText(ctx, `${p.teeth}`, boxX + 20, boxY + 6, '#ffe073', 1);

    ctx.drawImage(pks.key[0], boxX + 5, boxY + 17);
    drawPixelText(ctx, `${p.keys}`, boxX + 20, boxY + 19, '#fff0a8', 1);

    ctx.drawImage(pks.bomb[pulseIdx], boxX + 5, boxY + 30);
    drawPixelText(ctx, `${p.bombs}`, boxX + 20, boxY + 32, '#ffb86c', 1);

    // Compact Arcade Tickets & Guild Seals badges stacked cleanly above the Resource Box when held!
    let extraBadgeY = boxY - 15;
    if ((p.arcadeTickets ?? 0) > 0) {
      this.drawRpgFrame(ctx, boxX, extraBadgeY, boxW, 13, '#6ef0d4', '#d4a64a');
      drawPixelText(ctx, `TIX ${p.arcadeTickets}`, boxX + Math.floor(boxW / 2), extraBadgeY + 3, '#6ef0d4', 1, 'center');
      extraBadgeY -= 15;
    }
    if ((p.guildSeals ?? 0) > 0) {
      const readyGuild = (p.guildSeals ?? 0) >= 2;
      this.drawRpgFrame(ctx, boxX, extraBadgeY, boxW, 13, readyGuild ? '#ffe066' : '#78b4ff', '#f2c249');
      drawPixelText(
        ctx,
        readyGuild ? `SEAL ${p.guildSeals}*` : `SEAL ${p.guildSeals}`,
        boxX + Math.floor(boxW / 2),
        extraBadgeY + 3,
        readyGuild ? '#ffe066' : '#78b4ff',
        1,
        'center',
      );
      extraBadgeY -= 15;
    }
    if ((p.stickyTeethRooms ?? 0) > 0) {
      this.drawRpgFrame(ctx, boxX, extraBadgeY, boxW, 13, '#ff9c4d', '#c44536');
      drawPixelText(ctx, `TAX ${p.stickyTeethRooms}R`, boxX + Math.floor(boxW / 2), extraBadgeY + 3, '#ffae5c', 1, 'center');
    }

    const floorTag =
      state.floor.secretFloorId === 'guildhall'
        ? 'GUILDHALL'
        : state.floor.secretFloorId === 'black_loch'
          ? 'BLACK LOCH'
          : state.floor.secretFloorId === 'mindflayer_deep'
            ? 'DEEP'
            : `TIER ${state.floor.level}`;
    const seedLabel = `${floorTag} ${state.seedCode}`;
    drawPixelText(ctx, seedLabel, VIRTUAL_W - 8, VIRTUAL_H - 11, '#948ba8', 1, 'right');
    if (state.floor.hardMode) {
      const hardTag = 'HARD';
      const hardW = measurePixelText(hardTag, 1) + 8;
      const seedW = measurePixelText(seedLabel, 1);
      const hx = VIRTUAL_W - 8 - seedW - hardW - 5;
      const hy = VIRTUAL_H - 13;
      ctx.fillStyle = '#360d18';
      ctx.fillRect(hx, hy, hardW, 11);
      ctx.strokeStyle = '#ff596c';
      ctx.lineWidth = 1;
      ctx.strokeRect(hx + 0.5, hy + 0.5, hardW - 1, 10);
      drawPixelText(ctx, hardTag, hx + Math.floor(hardW / 2), hy + 2, '#ff8c99', 1, 'center');
    }

    // --- ACTIVE HELD SCROLL / RUNE SLOT (Bottom-Right beside Resource Box) ---
    const scrollBoxW = 86;
    const scrollBoxH = 26;
    const scrollBoxX = boxX - scrollBoxW - 6;
    const scrollBoxY = VIRTUAL_H - scrollBoxH - 16;
    const heldDef = p.heldScroll ? SCROLL_DEFINITIONS[p.heldScroll] : null;
    this.drawRpgFrame(
      ctx,
      scrollBoxX,
      scrollBoxY,
      scrollBoxW,
      scrollBoxH,
      heldDef ? heldDef.color : '#3f3752',
      heldDef ? '#ffe380' : '#7a6c4e',
    );
    if (heldDef && p.heldScroll) {
      ctx.drawImage(this.items.scrolls[p.heldScroll], scrollBoxX + 4, scrollBoxY + 6);
      drawPixelText(ctx, heldDef.shortName, scrollBoxX + 20, scrollBoxY + 5, heldDef.color, 1);
      drawPixelText(ctx, `[${cp.scroll}] CAST`, scrollBoxX + 20, scrollBoxY + 15, '#e8dcc4', 1);
    } else {
      drawPixelText(ctx, 'NO SCROLL', scrollBoxX + scrollBoxW / 2, scrollBoxY + 6, '#69607d', 1, 'center');
      drawPixelText(ctx, `[${cp.scroll}] SLOT`, scrollBoxX + scrollBoxW / 2, scrollBoxY + 16, '#4f4761', 1, 'center');
    }

    // Live strip of Collected Relic 16x16 Pixel Sprites tucked cleanly above Scroll/Resource area!
    if (p.relicIds.length > 0) {
      const visible = p.relicIds.slice(-6);
      const stripW = visible.length * 18 + 6;
      const stripX = scrollBoxX - stripW - 5;
      const stripY = VIRTUAL_H - 38;
      this.drawRpgFrame(ctx, stripX, stripY, stripW, 22, '#473e59', '#9c8350');
      for (let i = 0; i < visible.length; i++) {
        const spr = this.items.relics[visible[i]];
        if (spr) {
          ctx.drawImage(spr, stripX + 3 + i * 18, stripY + 3);
        }
      }
    }

    // --- GOTHIC BOSS HEALTH BAR (with v4.0 Tactical Stance & Vulnerability Window Indicators!) ---
    const activeBoss = state.room.enemies.find((e) => e.isBoss && e.hp > 0);
    if (activeBoss) {
      const bw = 224;
      const bx = Math.floor((VIRTUAL_W - bw) / 2);
      const byBoss = VIRTUAL_H - 20;
      const bs = activeBoss.bossState;
      const isInvuln = (bs?.phaseShiftTimer ?? 0) > 0 || (bs?.invulnTimer ?? 0) > 0;
      const isVuln = !isInvuln && (bs?.vulnerableTimer ?? 0) > 0;
      const isGuarded = !isInvuln && !isVuln && Boolean(bs?.guardKind && bs.guardKind !== 'none');
      const blink = Math.floor(state.time * 16) % 2 === 0;

      if (isInvuln && bs) {
        const invLabel =
          (bs.phaseShiftTimer ?? 0) > 0
            ? '* PHASE SHIFT — INVULNERABLE *'
            : `${activeBoss.name} [INVULNERABLE]`;
        drawPixelText(ctx, invLabel, VIRTUAL_W / 2, byBoss - 12, blink ? '#ffffff' : '#ffe880', 1, 'center');
      } else if (isVuln && bs) {
        const mStr = (bs.vulnerableMult ?? 1.65).toFixed(2).replace(/0$/, '');
        const label = `* ${bs.vulnerableLabel ?? 'EXPOSED!'} ${mStr}X *`;
        drawPixelText(ctx, label, VIRTUAL_W / 2, byBoss - 12, blink ? '#ffffff' : '#ffe866', 1, 'center');
      } else if (isGuarded && bs) {
        const gLabel = `${activeBoss.name} [${bs.guardLabel ?? 'GUARDED'}]`;
        drawPixelText(ctx, gLabel, VIRTUAL_W / 2, byBoss - 11, bs.guardColor ?? '#ffd1bd', 1, 'center');
      } else {
        drawPixelText(ctx, activeBoss.name, VIRTUAL_W / 2, byBoss - 11, '#ffd1bd', 1, 'center');
      }

      const borderCol = isInvuln
        ? blink
          ? '#ffffff'
          : '#ffe880'
        : isVuln
          ? blink
            ? '#ffffff'
            : '#ffe066'
          : isGuarded
            ? (bs?.guardColor ?? '#9e333e')
            : '#9e333e';
      this.drawRpgFrame(ctx, bx - 3, byBoss - 3, bw + 6, 12, borderCol, '#f2c249');
      ctx.fillStyle = '#290d16';
      ctx.fillRect(bx, byBoss, bw, 6);
      const fillW = Math.max(0, Math.round(bw * (activeBoss.hp / activeBoss.maxHp)));
      ctx.fillStyle = isInvuln ? '#d4a64a' : isVuln ? '#f09b24' : '#cf2738';
      ctx.fillRect(bx, byBoss, fillW, 6);
      ctx.fillStyle = isInvuln ? '#ffffff' : isVuln ? '#fff4ad' : isGuarded ? (bs?.guardColor ?? '#ff7d87') : '#ff7d87';
      ctx.fillRect(bx, byBoss, fillW, 2);

      // Vulnerability countdown meter tucked crisply beneath the HP bar!
      if (isVuln && bs && bs.maxVulnerableTimer && bs.maxVulnerableTimer > 0) {
        const vRatio = clamp((bs.vulnerableTimer ?? 0) / bs.maxVulnerableTimer, 0, 1);
        const vW = Math.round(bw * vRatio);
        ctx.fillStyle = '#1c1208';
        ctx.fillRect(bx, byBoss + 7, bw, 2);
        ctx.fillStyle = '#ffe866';
        ctx.fillRect(bx, byBoss + 7, vW, 2);
      }

      // Phase-Gate threshold brass ticks on Boss Health Bar (55% for T1-T2; 65% + 30% for T3-T8 & Secret Bosses!)
      const phaseTicks =
        activeBoss.kind === 'boss_ossuary' || activeBoss.kind === 'boss_matriarch'
          ? [0.55]
          : [0.3, 0.65];
      ctx.fillStyle = '#ffe89c';
      for (const ratio of phaseTicks) {
        const tx = bx + Math.round(bw * ratio);
        ctx.fillRect(tx, byBoss - 1, 1, 8);
      }
      // Twin miniature ivory skull finials on left & right endcaps
      for (const sx of [bx - 8, bx + bw + 3]) {
        ctx.fillStyle = '#0b0812';
        ctx.fillRect(sx - 1, byBoss - 2, 7, 10);
        ctx.fillStyle = '#e8dec8';
        ctx.fillRect(sx, byBoss - 1, 5, 6);
        ctx.fillStyle = '#ff4d4d';
        ctx.fillRect(sx + 1, byBoss + 1, 1, 2);
        ctx.fillRect(sx + 3, byBoss + 1, 1, 2);
      }
    }

    // --- 4-HERO ADVENTURING PARTY ROSTER STRIP (Bottom-Center Miniboss HUD) ---
    const activeHeroCount = state.room.enemies.filter((e) => e.isHero && e.hp > 0).length;
    if (!activeBoss && state.room.type === 'hero_party' && state.room.heroPartyRoster && activeHeroCount > 0) {
      const roster = state.room.heroPartyRoster;
      const cardW = 54;
      const gap = 4;
      const totalW = roster.length * cardW + (roster.length - 1) * gap;
      const startX = Math.floor((VIRTUAL_W - totalW) / 2);
      const cardY = VIRTUAL_H - 22;
      const bannerAlive = state.room.enemies.some((e) => e.kind === 'guild_banner' && e.hp > 0);
      const revivingTargetId = state.room.enemies.find(
        (e) => e.kind === 'hero_cleric' && e.hp > 0 && e.heroState?.action === 'revive_channel',
      )?.heroState?.reviveTargetId;

      if (bannerAlive) {
        const flash = Math.floor(state.time * 8) % 2 === 0;
        drawPixelText(
          ctx,
          '* SMASH GUILD OATH BANNER! (-25% DMG / +20% SPD) *',
          VIRTUAL_W / 2,
          cardY - 20,
          flash ? '#fff4b0' : '#ff8c69',
          1,
          'center',
        );
      }

      const rankPrefix = state.room.heroPartyRankTitle ? `[${state.room.heroPartyRankTitle}] ` : '';
      drawPixelText(
        ctx,
        `${rankPrefix}LV.${state.room.heroPartyLevel ?? state.floor.level} ${state.room.heroPartyName ?? 'ADVENTURING PARTY'}`,
        VIRTUAL_W / 2,
        cardY - 10,
        state.room.heroPartyRankColor ?? '#ffe89c',
        1,
        'center',
      );
      for (let i = 0; i < roster.length; i++) {
        const slot = roster[i];
        const live = state.room.enemies.find((e) => e.id === slot.id && e.hp > 0);
        const beingRevived = !live && revivingTargetId === slot.id;
        const cx = startX + i * (cardW + gap);
        const ratio = live ? clamp(live.hp / live.maxHp, 0, 1) : 0;
        const frameCol = live ? slot.accentColor : beingRevived ? '#ffe066' : '#3d364d';
        const rimCol = live || beingRevived ? '#f2c249' : '#574f66';
        this.drawRpgFrame(ctx, cx, cardY, cardW, 14, frameCol, rimCol);
        drawPixelText(
          ctx,
          beingRevived ? 'REVIV' : slot.shortTag,
          cx + 4,
          cardY + 3,
          live ? slot.accentColor : beingRevived ? '#fff4b0' : '#665e78',
          1,
        );
        const barX = cx + 24;
        const barW = cardW - 28;
        ctx.fillStyle = '#14101f';
        ctx.fillRect(barX, cardY + 4, barW, 5);
        if (live) {
          ctx.fillStyle = slot.accentColor;
          ctx.fillRect(barX, cardY + 4, Math.max(1, Math.round(barW * ratio)), 5);
          ctx.fillStyle = 'rgba(255,255,255,0.4)';
          ctx.fillRect(barX, cardY + 4, Math.max(1, Math.round(barW * ratio)), 2);
        } else if (beingRevived) {
          const pulseW = Math.max(2, Math.round(barW * (0.4 + 0.4 * Math.sin(state.time * 16))));
          ctx.fillStyle = '#ffe066';
          ctx.fillRect(barX, cardY + 4, pulseW, 5);
        }
      }
    }

    // --- HIDDEN COMBAT DEN MINIBOSS HP BAR (v4.1 Phase 3) ---
    if (!activeBoss && state.room.type === 'secret_combat') {
      const apex = state.room.enemies.find((e) => e.isApexMiniboss && e.hp > 0);
      if (apex) {
        const mbW = 192;
        const mbX = Math.floor((VIRTUAL_W - mbW) / 2);
        const mbY = VIRTUAL_H - 20;
        drawPixelText(ctx, `${apex.name} [HIDDEN DEN]`, VIRTUAL_W / 2, mbY - 11, '#ff9aa6', 1, 'center');
        this.drawRpgFrame(ctx, mbX - 3, mbY - 3, mbW + 6, 12, '#cf2f45', '#f2c249');
        ctx.fillStyle = '#260b14';
        ctx.fillRect(mbX, mbY, mbW, 6);
        const fillW = Math.max(0, Math.round(mbW * clamp(apex.hp / Math.max(1, apex.maxHp), 0, 1)));
        ctx.fillStyle = '#e0354a';
        ctx.fillRect(mbX, mbY, fillW, 6);
        ctx.fillStyle = '#ff9aa6';
        ctx.fillRect(mbX, mbY, fillW, 2);
      }
    }

    // --- ORNATE SCROLL BANNER TOAST (With Item Sprite & automatic multi-line wrapping!) ---
    if (state.banner && state.banner.timer > 0) {
      const alpha = clamp(state.banner.timer * 1.8, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      const hasIcon = Boolean(state.banner.iconType && state.banner.iconId);
      const bw = 310;
      const bx = 222;
      const byBan = 5;

      const textLeftPad = hasIcon ? 28 : 8;
      const maxTextW = bw - textLeftPad - 8;

      // Wrap subtitle cleanly into 1 or 2 crisp pixel lines so text NEVER overflows the frame
      const words = state.banner.subtitle.split(' ');
      const subLines: string[] = [];
      let current = '';
      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (measurePixelText(candidate, 1) <= maxTextW) {
          current = candidate;
        } else {
          if (current) subLines.push(current);
          current = word;
        }
      }
      if (current) subLines.push(current);
      const shownLines = subLines.slice(0, 2);
      if (subLines.length > 2) {
        shownLines[1] = shownLines[1].slice(0, Math.max(1, shownLines[1].length - 3)) + '...';
      }

      const bh = shownLines.length > 1 ? 37 : 27;
      this.drawRpgFrame(ctx, bx, byBan, bw, bh, state.banner.color, '#f2c249');

      let textCenterX = bx + bw / 2;
      if (hasIcon) {
        let bSpr: HTMLCanvasElement | null = null;
        if (state.banner.iconType === 'eye') bSpr = this.items.eyeOrbs[state.banner.iconId as EyeId] ?? null;
        else if (state.banner.iconType === 'relic') bSpr = this.items.relics[state.banner.iconId!] ?? null;
        else if (state.banner.iconType === 'lens') bSpr = this.items.lenses[state.banner.iconId as CentralLensId] ?? null;

        if (bSpr) {
          const iconY = byBan + Math.floor((bh - 18) / 2);
          ctx.fillStyle = '#0b0812';
          ctx.fillRect(bx + 6, iconY, 18, 18);
          ctx.strokeStyle = '#4f4663';
          ctx.lineWidth = 1;
          ctx.strokeRect(bx + 6.5, iconY + 0.5, 17, 17);
          ctx.drawImage(bSpr, bx + 7, iconY + 1);
          textCenterX = bx + textLeftPad + maxTextW / 2;
        }
      }

      drawPixelText(ctx, state.banner.title, textCenterX, byBan + 4, state.banner.color, 1, 'center');
      for (let li = 0; li < shownLines.length; li++) {
        drawPixelText(ctx, shownLines[li], textCenterX, byBan + 15 + li * 10, '#dfd4be', 1, 'center');
      }
      ctx.restore();
    }

    // --- ISAAC-STYLE GOLDEN "SECRET UNLOCKED!" ACHIEVEMENT PARCHMENT TOAST ---
    if (state.unlockToast && state.unlockToast.timer > 0) {
      const { def, timer, maxTimer } = state.unlockToast;
      const enterT = clamp((maxTimer - timer) / 0.28, 0, 1);
      const exitT = clamp(timer / 0.35, 0, 1);
      const alpha = Math.min(enterT, exitT);
      const slideY = Math.round((1 - alpha) * 16);
      const uw = 296;
      const uh = 38;
      const ux = Math.floor((VIRTUAL_W - uw) / 2);
      const hasBottomBar = Boolean(activeBoss) || (!activeBoss && state.room.type === 'hero_party' && activeHeroCount > 0);
      const uy = (hasBottomBar ? 286 : 310) + slideY;

      ctx.save();
      ctx.globalAlpha = alpha;
      this.drawRpgFrame(ctx, ux, uy, uw, uh, '#f2c249', '#fff2a6');

      // Subtle gilded inner corner rivets & animated sparkle glint
      ctx.fillStyle = '#ffe880';
      ctx.fillRect(ux + 5, uy + 5, 2, 2);
      ctx.fillRect(ux + uw - 7, uy + 5, 2, 2);
      ctx.fillRect(ux + 5, uy + uh - 7, 2, 2);
      ctx.fillRect(ux + uw - 7, uy + uh - 7, 2, 2);

      const glint = Math.sin(state.time * 10) > 0;
      drawPixelText(ctx, '* SECRET UNLOCKED! *', ux + uw / 2, uy + 4, glint ? '#fff4b0' : '#ffd54f', 1, 'center');
      drawPixelText(ctx, def.name, ux + uw / 2, uy + 15, '#ffffff', 1, 'center');
      drawPixelText(ctx, `NEW: ${def.rewardName.toUpperCase()}`, ux + uw / 2, uy + 26, def.color, 1, 'center');
      ctx.restore();
    }

    // --- GOTHIC BOSS / HERO PARTY INTRO PORTRAIT SPLASH CARD ---
    if (state.bossIntroTimer > 0) {
      const isHeroIntro = state.room.type === 'hero_party' && Boolean(state.room.heroPartyRoster?.length);
      const cardTop = isHeroIntro ? 96 : 108;
      const cardH = isHeroIntro ? 148 : 124;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 5, 12, 0.9)';
      ctx.fillRect(0, cardTop, VIRTUAL_W, cardH);
      ctx.fillStyle = isHeroIntro ? '#2d63c4' : '#9e262e';
      ctx.fillRect(0, cardTop, VIRTUAL_W, 2);
      ctx.fillRect(0, cardTop + cardH - 2, VIRTUAL_W, 2);
      ctx.fillStyle = '#e8b948';
      ctx.fillRect(0, cardTop + 3, VIRTUAL_W, 1);
      ctx.fillRect(0, cardTop + cardH - 4, VIRTUAL_W, 1);

      if (isHeroIntro && state.room.heroPartyRoster) {
        // 4-Hero Adventuring Party Portrait Lineup + Guild Rank + Reactive Banter Quip!
        drawPixelText(ctx, 'ADVENTURERS APPROACH!', VIRTUAL_W / 2, cardTop + 8, '#ffe89c', 2, 'center');
        const rankLabel = state.room.heroPartyRankTitle
          ? `${state.room.heroPartyRankTitle} - ${state.bossIntroName}`
          : state.bossIntroName;
        drawPixelText(ctx, rankLabel, VIRTUAL_W / 2, cardTop + 29, state.room.heroPartyRankColor ?? '#8ac6ff', 1, 'center');
        const roster = state.room.heroPartyRoster;
        const medW = 46;
        const medGap = 14;
        const rowW = roster.length * medW + (roster.length - 1) * medGap;
        const rowX = Math.floor((VIRTUAL_W - rowW) / 2);
        for (let i = 0; i < roster.length; i++) {
          const member = roster[i];
          const mx = rowX + i * (medW + medGap);
          const my = cardTop + 42;
          this.drawRpgFrame(ctx, mx, my, medW, 44, member.accentColor, '#f2c249');
          const spr = this.heroArt.heroes[member.kind][Math.floor(state.time * 4) % 2];
          ctx.drawImage(spr, mx + Math.floor((medW - spr.width) / 2), my + Math.floor((38 - spr.height) / 2));
          drawPixelText(ctx, member.shortTag, mx + medW / 2, my + 47, member.accentColor, 1, 'center');
        }
        // Reactive Party Leader Quip wrapped cleanly into 1-2 lines at bottom of splash card!
        const quip = state.room.heroPartyQuip ?? state.bossIntroSub;
        if (quip) {
          const maxQ = VIRTUAL_W - 60;
          const words = quip.toUpperCase().split(' ');
          const qLines: string[] = [];
          let cur = '';
          for (const w of words) {
            const cand = cur ? `${cur} ${w}` : w;
            if (measurePixelText(cand, 1) <= maxQ) {
              cur = cand;
            } else {
              if (cur) qLines.push(cur);
              cur = w;
            }
          }
          if (cur) qLines.push(cur);
          const shown = qLines.slice(0, 2);
          const startQy = shown.length > 1 ? cardTop + 112 : cardTop + 118;
          for (let li = 0; li < shown.length; li++) {
            drawPixelText(ctx, shown[li], VIRTUAL_W / 2, startQy + li * 11, '#f2e8cf', 1, 'center');
          }
        }
      } else {
        // Boss Portrait Medallion on the left side of the gothic card!
        const bossEntity = state.room.enemies.find((e) => e.isBoss);
        if (bossEntity) {
          const bx = 92;
          const by = 132;
          this.drawRpgFrame(ctx, bx, by, 76, 76, '#b83742', '#f2c249');
          const spr = this.getEnemySprite(bossEntity, state.time);
          const px = bx + Math.floor((76 - spr.width) / 2);
          const py = by + Math.floor((76 - spr.height) / 2);
          if (bossEntity.kind === 'boss_xanathos') {
            ctx.save();
            ctx.beginPath();
            ctx.rect(bx + 2, by + 2, 72, 72);
            ctx.clip();
            drawXanathosTentacles(ctx, bx + 38, by + 39, state.time, bossEntity.phase, 'back', 0.72, 0);
            ctx.drawImage(spr, px, py);
            drawXanathosTentacles(ctx, bx + 38, by + 39, state.time, bossEntity.phase, 'front', 0.72, 0);
            ctx.restore();
          } else {
            ctx.drawImage(spr, px, py);
          }
          drawPixelText(ctx, state.bossIntroName, 186, 146, '#ffe89c', 2, 'left');
          drawPixelText(ctx, state.bossIntroSub, 186, 174, '#e3968a', 1, 'left');
          drawPixelText(ctx, 'PREPARE YOUR GAZE', 186, 192, '#9e8fa8', 1, 'left');
        } else {
          drawPixelText(ctx, state.bossIntroName, VIRTUAL_W / 2, 148, '#ffe89c', 2, 'center');
          drawPixelText(ctx, state.bossIntroSub, VIRTUAL_W / 2, 178, '#e3968a', 1, 'center');
        }
      }
      ctx.restore();
    }
  }

  private drawOcularWheelHUD(ctx: CanvasRenderingContext2D, p: PlayerState, time: number): void {
    const cx = 42;
    const cy = VIRTUAL_H - 44;
    const ringR = 25;

    ctx.save();
    // Forged dark-iron astrolabe outer disc & tarnished brass rim
    ctx.fillStyle = '#0b0812';
    ctx.beginPath();
    ctx.arc(cx, cy, ringR + 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(19, 15, 28, 0.94)';
    ctx.beginPath();
    ctx.arc(cx, cy, ringR + 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#63577a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Inner subtle astrolabe reticle ring + 4 cardinal brass rivets
    ctx.strokeStyle = '#332b45';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR - 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#d4a64a';
    ctx.fillRect(cx - 1, cy - ringR - 11, 2, 2);
    ctx.fillRect(cx - 1, cy + ringR + 9, 2, 2);
    ctx.fillRect(cx - ringR - 11, cy - 1, 2, 2);
    ctx.fillRect(cx + ringR + 9, cy - 1, 2, 2);

    // Active Adjacent Synergy energy arcs
    for (const syn of p.synergies) {
      const a1 = SLOT_ANGLES[syn.slotA];
      const a2 = SLOT_ANGLES[syn.slotB];
      ctx.strokeStyle = syn.color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.65 + 0.3 * Math.sin(time * 8);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a1) * ringR, cy + Math.sin(a1) * ringR);
      ctx.lineTo(cx + Math.cos(a2) * ringR, cy + Math.sin(a2) * ringR);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < 8; i++) {
      const a = SLOT_ANGLES[i];
      const sx = Math.round(cx + Math.cos(a) * ringR);
      const sy = Math.round(cy + Math.sin(a) * ringR);
      const eq = p.slots[i];

      ctx.fillStyle = '#0b0812';
      ctx.fillRect(sx - 6, sy - 6, 12, 12);
      ctx.strokeStyle = eq ? EYE_DEFINITIONS[eq.id].color : '#3d364d';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx - 5.5, sy - 5.5, 11, 11);

      if (eq) {
        const spr = this.beholderArt.eyeCups[eq.id];
        ctx.drawImage(spr, sx - 4, sy - 4, 9, 9);
        if (eq.cooldown > 0.02) {
          const h = Math.round(10 * clamp(eq.cooldown / eq.maxCooldown, 0, 1));
          ctx.fillStyle = 'rgba(8, 6, 14, 0.58)';
          ctx.fillRect(sx - 5, sy + 5 - h, 10, h);
        }
        if (eq.tier > 1) {
          ctx.fillStyle = eq.tier === 3 ? '#fff3a1' : '#f2b84b';
          ctx.fillRect(sx + 2, sy - 5, 3, 2);
        }
      }
    }

    const filledCount = p.slots.filter(Boolean).length;
    drawPixelText(ctx, `${filledCount}/8`, cx, cy - 3, '#e8dcc4', 1, 'center');
    drawPixelText(ctx, `[${this.activePrompts.wheel}]`, cx, VIRTUAL_H - 9, '#b8a57a', 1, 'center');
    ctx.restore();
  }

  private drawMinimap(
    ctx: CanvasRenderingContext2D,
    floor: FloorData,
    currentRoom: RoomData,
    time: number,
  ): void {
    const mapW = 106;
    const mapH = 76;
    const mapX = VIRTUAL_W - mapW - 6; // 528 — flush beside playable room interior
    const mapY = 6;
    const footerH = 11;
    const viewX = mapX + 3;
    const viewY = mapY + 3;
    const viewW = mapW - 6;
    const viewH = mapH - 6 - footerH;
    const cellW = 13;
    const cellH = 11;
    const stepX = cellW + 2;
    const stepY = cellH + 2;

    this.drawRpgFrame(ctx, mapX, mapY, mapW, mapH, '#594f6e', '#d4a64a');

    const centerX = viewX + Math.floor(viewW / 2);
    const centerY = viewY + Math.floor(viewH / 2);
    const inPactRoom = currentRoom.type === 'pact';

    const isVisibleRoom = (room: RoomData): boolean => {
      if (floor.mapRevealed) return true;
      if (room.visited) return true;
      if (floor.curse === 'blindfolded') return false;
      if (room.type === 'secret' || room.type === 'secret_combat') {
        const breached = Object.values(room.doors).some((d) => d && !d.secretHidden);
        if (!breached) return false;
      }
      const adj = [
        floor.rooms.get(roomKey(room.gx + 1, room.gy)),
        floor.rooms.get(roomKey(room.gx - 1, room.gy)),
        floor.rooms.get(roomKey(room.gx, room.gy + 1)),
        floor.rooms.get(roomKey(room.gx, room.gy - 1)),
      ];
      return adj.some((a) => a && a.visited);
    };

    const getCellFill = (type: RoomType, visited: boolean, isCurrent: boolean): string => {
      switch (type) {
        case 'boss':
          return isCurrent ? '#66202e' : visited ? '#4d1924' : '#301018';
        case 'reliquary':
          return isCurrent ? '#634c1f' : visited ? '#4c3a18' : '#302410';
        case 'shop':
          return isCurrent ? '#1f5469' : visited ? '#174050' : '#102a36';
        case 'altar':
          return isCurrent ? '#1b594c' : visited ? '#14443b' : '#0e2d28';
        case 'arena':
          return isCurrent ? '#69371e' : visited ? '#4f2917' : '#331b10';
        case 'hero_party':
          return isCurrent ? '#294078' : visited ? '#1e2f59' : '#141f3b';
        case 'secret':
          return isCurrent ? '#502a73' : visited ? '#3c2057' : '#28153b';
        case 'secret_combat':
          return isCurrent ? '#7a1f32' : visited ? '#5c1625' : '#3a0e18';
        case 'casino':
          return isCurrent ? '#781f38' : visited ? '#591629' : '#380e1a';
        case 'arcade':
          return isCurrent ? '#1a5a6e' : visited ? '#134252' : '#0c2a36';
        case 'treasury':
          return isCurrent ? '#6e521b' : visited ? '#523c13' : '#36270c';
        default:
          return isCurrent ? '#776c91' : visited ? '#59506e' : '#2e273d';
      }
    };

    ctx.save();
    ctx.beginPath();
    ctx.rect(viewX, viewY, viewW, viewH);
    ctx.clip();
    if (inPactRoom) ctx.globalAlpha = 0.5;

    // Pass 1: Crisp doorway connector bridges between visited rooms (gold tick = locked door!)
    for (const room of floor.rooms.values()) {
      if (!room.visited) continue;
      const rx = centerX + (room.gx - floor.currentGx) * stepX;
      const ry = centerY + (room.gy - floor.currentGy) * stepY;
      for (const door of Object.values(room.doors)) {
        if (!door || door.secretHidden) continue;
        const tx = centerX + (door.targetGx - floor.currentGx) * stepX;
        const ty = centerY + (door.targetGy - floor.currentGy) * stepY;
        const mx = Math.round((rx + tx) / 2);
        const my = Math.round((ry + ty) / 2);
        ctx.fillStyle = door.locked ? '#f0c048' : '#7f7496';
        if (door.targetGx !== room.gx) {
          ctx.fillRect(mx - 1, my - 1, 2, 3);
        } else {
          ctx.fillRect(mx - 1, my - 1, 3, 2);
        }
      }
    }

    // Pass 2: Room cells & bespoke special-room pixel icons
    for (const room of floor.rooms.values()) {
      if (!isVisibleRoom(room)) continue;

      const rx = centerX + (room.gx - floor.currentGx) * stepX - Math.floor(cellW / 2);
      const ry = centerY + (room.gy - floor.currentGy) * stepY - Math.floor(cellH / 2);
      if (rx + cellW < viewX || rx > viewX + viewW || ry + cellH < viewY || ry > viewY + viewH) {
        continue;
      }

      const isCurrent = !inPactRoom && room.gx === floor.currentGx && room.gy === floor.currentGy;

      // Dark 1px cell outline
      ctx.fillStyle = '#0b0812';
      ctx.fillRect(rx - 1, ry - 1, cellW + 2, cellH + 2);

      // Subtle room-type tinted cell fill
      ctx.fillStyle = getCellFill(room.type, room.visited, isCurrent);
      ctx.fillRect(rx, ry, cellW, cellH);

      // Subtle top-left bevel highlight on visited rooms
      if (room.visited && !isCurrent) {
        ctx.fillStyle = 'rgba(255, 250, 235, 0.14)';
        ctx.fillRect(rx, ry, cellW, 1);
        ctx.fillRect(rx, ry, 1, cellH);
      }

      // Pulsing golden-white frame around the player's current room
      if (isCurrent) {
        const bright = Math.sin(time * 5.5) > -0.15;
        ctx.strokeStyle = bright ? '#fff7d6' : '#f2c249';
        ctx.lineWidth = 1;
        ctx.strokeRect(rx + 0.5, ry + 0.5, cellW - 1, cellH - 1);
      }

      // Centered bespoke pixel-art icon for every special room (+ start room)
      const icon = this.minimapIcons[room.type];
      if (icon) {
        const ix = rx + Math.floor((cellW - icon.width) / 2);
        const iy = ry + Math.floor((cellH - icon.height) / 2);
        if (!room.visited && !isCurrent) {
          ctx.save();
          ctx.globalAlpha = inPactRoom ? 0.42 : 0.88;
          ctx.drawImage(icon, ix, iy);
          ctx.restore();
        } else {
          ctx.drawImage(icon, ix, iy);
        }
      } else if (isCurrent) {
        // Crisp player position pip inside standard combat chambers
        const px = rx + Math.floor(cellW / 2);
        const py = ry + Math.floor(cellH / 2);
        ctx.fillStyle = '#0b0812';
        ctx.fillRect(px - 2, py - 2, 5, 5);
        ctx.fillStyle = '#fff8e0';
        ctx.fillRect(px - 1, py - 1, 3, 3);
      }
    }
    ctx.restore();

    // Footer strip inside minimap frame: clear room-type name so every icon is instantly readable!
    const footY = viewY + viewH;
    ctx.fillStyle = '#0d0916';
    ctx.fillRect(viewX, footY, viewW, footerH);
    ctx.fillStyle = '#3d3452';
    ctx.fillRect(viewX, footY, viewW, 1);

    const ROOM_BADGES: Record<RoomType, { label: string; color: string }> = {
      start: { label: 'ENTRY', color: '#dfd3ba' },
      combat: { label: 'CHAMBER', color: '#b5aac7' },
      boss: { label: 'BOSS LAIR', color: '#ff6370' },
      reliquary: { label: 'RELIQUARY', color: '#ffd95e' },
      shop: { label: 'SHOP', color: '#6be0ff' },
      altar: { label: 'ALTAR', color: '#5cf2c5' },
      arena: { label: 'ARENA', color: '#ff9e52' },
      hero_party: { label: 'HEROES', color: '#78b4ff' },
      secret: { label: 'VAULT', color: '#d996ff' },
      secret_combat: { label: 'SECRET DEN', color: '#ff6373' },
      pact: { label: 'PACT', color: '#ff6b92' },
      casino: { label: 'CASINO', color: '#ffd54f' },
      arcade: { label: 'ARCADE', color: '#6ef0d4' },
      treasury: { label: 'TREASURY', color: '#ffe066' },
    };
    const badge = ROOM_BADGES[currentRoom.type];
    const footerText = inPactRoom
      ? 'PACT SHRINE'
      : floor.secretFloorId === 'guildhall'
        ? (floor.guildBannersRemaining ?? 0) > 0
          ? `BANNERS ${2 - (floor.guildBannersRemaining ?? 0)}/2`
          : `GUILD ${badge.label}`
        : floor.secretFloorId === 'mindflayer_deep'
          ? `DEEP ${badge.label}`
          : `T${floor.level} ${badge.label}`;
    const footerCol =
      floor.secretFloorId === 'guildhall'
        ? '#ffe066'
        : floor.secretFloorId === 'mindflayer_deep'
          ? '#5cf2de'
          : badge.color;
    drawPixelText(ctx, footerText, mapX + Math.floor(mapW / 2), footY + 2, footerCol, 1, 'center');
  }

  /** Renders a quirky Underdark NPC with 2-frame animation, ground shadow, nameplate & proximity [E] TALK prompt. */
  private drawRoomNpc(
    ctx: CanvasRenderingContext2D,
    npc: RoomNpc,
    player: PlayerState,
    time: number,
    isTalking = false,
  ): void {
    const def = UNDERDARK_NPCS[npc.id];
    const spriteSet = this.npcs[npc.id];
    if (!def || !spriteSet) return;

    const nx = Math.round(npc.x);
    const ny = Math.round(npc.y);
    const frameCount = spriteSet.frames.length;
    const frameIdx = Math.floor(time * (isTalking ? 6.2 : 2.8) + (nx % 7)) % frameCount;
    const spr = spriteSet.frames[frameIdx];

    // Subtle ground contact shadow
    ctx.save();
    ctx.fillStyle = 'rgba(8, 5, 14, 0.56)';
    ctx.beginPath();
    ctx.ellipse(nx, ny + 9, 10, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle warm lantern/arcane glow aura beneath NPC
    ctx.globalAlpha = (isTalking ? 0.34 : 0.22) + 0.08 * Math.sin(time * 4 + nx);
    ctx.fillStyle = def.accentColor;
    ctx.beginPath();
    ctx.ellipse(nx, ny + 6, 14, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp 24x28 4-frame Underdark NPC turning subtly to face the Beholder!
    const faceLeft = player.x < npc.x - 10;
    const halfW = Math.floor(spr.width / 2);
    const drawY = ny - spr.height + 10;
    if (faceLeft) {
      ctx.save();
      ctx.translate(nx, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(spr, -halfW, drawY);
      ctx.restore();
    } else {
      ctx.drawImage(spr, nx - halfW, drawY);
    }

    if (isTalking) return;

    const near = dist(player.x, player.y, npc.x, npc.y) <= 50;
    const shortName = def.shortName;

    if (near) {
      const bob = Math.round(Math.sin(time * 7) * 1.5);
      const bubbleText = def.greetingBubble;
      const bw = Math.max(measurePixelText(bubbleText, 1) + 10, 52);
      const bx = clamp(nx - Math.floor(bw / 2), ROOM_OFFSET_X + 4, ROOM_OFFSET_X + ROOM_INNER_W - bw - 4);
      const by = Math.max(ROOM_OFFSET_Y + 2, ny - 39 + bob);

      // Compact hover teaser bubble
      ctx.fillStyle = '#0e0a1a';
      ctx.fillRect(bx, by, bw, 12);
      ctx.strokeStyle = def.accentColor;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, 11);
      const tailX = clamp(nx, bx + 6, bx + bw - 6);
      ctx.fillStyle = '#0e0a1a';
      ctx.fillRect(tailX - 1, by + 11, 3, 2);
      ctx.fillStyle = def.accentColor;
      ctx.fillRect(tailX, by + 13, 1, 1);

      drawPixelText(ctx, bubbleText, bx + Math.floor(bw / 2), by + 3, '#fff6dc', 1, 'center');
      drawPixelText(ctx, `[${this.activePrompts.interact}] TALK`, nx, ny - 23 + bob, def.accentColor, 1, 'center');
    } else {
      drawPixelText(ctx, shortName, nx, ny - 23, def.accentColor, 1, 'center');
      if (npc.spokeCount === 0) {
        const pipBob = Math.round(Math.sin(time * 6 + nx) * 1.5);
        const px = nx + Math.floor(measurePixelText(shortName, 1) / 2) + 5;
        const py = ny - 23 + pipBob;
        ctx.fillStyle = '#0b0812';
        ctx.fillRect(px - 2, py - 1, 5, 9);
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(px - 1, py, 3, 4);
        ctx.fillRect(px - 1, py + 5, 3, 2);
      }
    }
  }

  /** Renders a crisp in-world RPG pixel-art speech bubble directly on the main gameplay screen (zero modal!). */
  private drawActiveNpcSpeechBubble(
    ctx: CanvasRenderingContext2D,
    speech: ActiveNpcSpeech,
    time: number,
  ): void {
    const spriteSet = this.npcs[speech.npcId];
    const cleanText = speech.text.toUpperCase().replace(/[“”"]/g, "'").replace(/—/g, '-');
    const visibleChars = Math.min(cleanText.length, Math.max(8, Math.floor(speech.elapsed * 72)));
    const shownText = cleanText.slice(0, visibleChars);

    const boxW = 282;
    const textLeftPad = 48;
    const maxLineW = boxW - textLeftPad - 10;

    // Word-wrap the full text first so the bubble height never jumps while typing!
    const wrapText = (txt: string): string[] => {
      const words = txt.split(' ');
      const lines: string[] = [];
      let cur = '';
      for (const w of words) {
        const cand = cur ? `${cur} ${w}` : w;
        if (measurePixelText(cand, 1) <= maxLineW) {
          cur = cand;
        } else {
          if (cur) lines.push(cur);
          cur = w;
        }
      }
      if (cur) lines.push(cur);
      return lines.slice(0, 4);
    };

    const fullLines = wrapText(cleanText);
    const boxH = Math.max(48, 18 + fullLines.length * 9 + 14);

    const anchorX = Math.round(speech.x);
    const anchorY = Math.round(speech.y - 18);
    let bx = clamp(anchorX - Math.floor(boxW / 2), 68, VIRTUAL_W - boxW - 68);
    let by = anchorY - boxH - 8;
    let tailBelow = true;
    if (by < 44) {
      by = Math.min(VIRTUAL_H - boxH - 50, Math.round(speech.y + 18));
      tailBelow = false;
    }

    const fadeAlpha = clamp(speech.timer / 0.4, 0, 1);
    ctx.save();
    ctx.globalAlpha = fadeAlpha;

    // Crisp RPG dark-slate parchment bubble frame with gilded corner rivets
    this.drawRpgFrame(ctx, bx, by, boxW, boxH, speech.accentColor, '#f2c249');

    // Pixel speech pointer tail aimed directly at the NPC!
    const tailX = clamp(anchorX, bx + 14, bx + boxW - 14);
    if (tailBelow) {
      ctx.fillStyle = '#120d1f';
      ctx.fillRect(tailX - 4, by + boxH - 2, 8, 4);
      ctx.fillRect(tailX - 2, by + boxH + 2, 4, 3);
      ctx.fillStyle = speech.accentColor;
      ctx.fillRect(tailX - 5, by + boxH, 1, 2);
      ctx.fillRect(tailX + 4, by + boxH, 1, 2);
      ctx.fillRect(tailX - 3, by + boxH + 2, 1, 2);
      ctx.fillRect(tailX + 2, by + boxH + 2, 1, 2);
      ctx.fillRect(tailX - 1, by + boxH + 4, 2, 2);
    } else {
      ctx.fillStyle = '#120d1f';
      ctx.fillRect(tailX - 4, by - 2, 8, 4);
      ctx.fillRect(tailX - 2, by - 5, 4, 3);
      ctx.fillStyle = speech.accentColor;
      ctx.fillRect(tailX - 1, by - 6, 2, 2);
    }

    // Crisp 40x40 bespoke hand-crafted Underdark RPG dialogue portrait on the left!
    if (spriteSet) {
      ctx.fillStyle = '#090612';
      ctx.fillRect(bx + 5, by + 5, 38, 38);
      ctx.drawImage(spriteSet.portrait, 0, 0, spriteSet.portrait.width, spriteSet.portrait.height, bx + 6, by + 6, 36, 36);
      ctx.strokeStyle = speech.accentColor;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 5.5, by + 5.5, 37, 37);
    }

    // Header: NPC Name + Topic + Page Pip
    const tagShort = speech.tag.replace(/[^A-Za-z0-9 &/-]/g, '').slice(0, 18).toUpperCase();
    drawPixelText(ctx, `${speech.name} - ${tagShort}`, bx + textLeftPad, by + 5, speech.accentColor, 1);
    drawPixelText(ctx, `${speech.page}/${speech.totalPages}`, bx + boxW - 7, by + 5, '#9d91b5', 1, 'right');

    // Typewriter-revealed wrapped lines
    let remaining = shownText.length;
    for (let i = 0; i < fullLines.length; i++) {
      if (remaining <= 0) break;
      const slice = fullLines[i].slice(0, remaining);
      remaining -= fullLines[i].length + 1;
      drawPixelText(ctx, slice, bx + textLeftPad, by + 16 + i * 9, '#f5ebd6', 1);
    }

    // Subtle animated footer cue
    const blink = Math.floor(time * 4) % 2 === 0;
    drawPixelText(
      ctx,
      visibleChars < cleanText.length
        ? `[${this.activePrompts.interact}] SKIP`
        : `[${this.activePrompts.interact}] MORE   [${this.activePrompts.pause}] CLOSE`,
      bx + boxW - 7,
      by + boxH - 11,
      blink ? '#ffe073' : '#bfa86a',
      1,
      'right',
    );

    ctx.restore();
  }
}
