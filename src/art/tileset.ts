import { BiomePalette, BIOMES, getBiome } from './palette';
import {
  BeholderVariantId,
  ROOM_INNER_H,
  ROOM_INNER_W,
  SecretFloorId,
  TILE_SIZE,
  WALL_THICK_X,
  WALL_THICK_Y,
} from '../game/types';

// 4x4 Ordered Bayer Threshold Matrix (0..15) for nostalgic dungeon-synth pixel dithering
const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export function bayerThreshold(x: number, y: number): number {
  return (BAYER_4X4[((y % 4) + 4) % 4][((x % 4) + 4) % 4] + 0.5) / 16;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function pixelHash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export interface BiomeTileset {
  level: number;
  // Pre-baked complete 1:1 perspective stone wall border frame
  wallFrame: HTMLCanvasElement;
  // 6 hand-pixelled 32x32 floor slab variants
  floorTiles: HTMLCanvasElement[];
  // True 1:1 obstacles (NO 2x mixels!)
  rocks: HTMLCanvasElement[]; // 3 variants
  crackedRock: HTMLCanvasElement;
  urns: HTMLCanvasElement[]; // 2 biome-specific vessel variants
  pillar: HTMLCanvasElement; // 32x40 fluted column
  spikes: HTMLCanvasElement[]; // 2 frames (subtle steel glint)
  toggleSpikes: {
    recessed: HTMLCanvasElement;
    telegraph: HTMLCanvasElement;
    extended: HTMLCanvasElement;
  };
  barrel: HTMLCanvasElement; // 28x30 alchemical powder keg
  turretIdle: HTMLCanvasElement; // 32x36 cursed eye-statue turret
  turretCharging: HTMLCanvasElement;
  sarcophagus: HTMLCanvasElement; // 32x36 carved crypt stone coffin
  sarcophagusRattle: HTMLCanvasElement; // cracking / rattling coffin telegraph
  brazier: HTMLCanvasElement[]; // 3-frame animated wrought-iron fire brazier (32x36)
  // Depth II Sunken Cisterns interactive ground tiles
  waterCurrent: Record<'N' | 'S' | 'E' | 'W', HTMLCanvasElement[]>; // 4-frame animated directional aqueduct currents
  slimeVent: {
    idle: HTMLCanvasElement;
    bubbling: HTMLCanvasElement;
    erupting: HTMLCanvasElement;
  };
  // Depth III Alchemist's Crucible paired electric conduit floor plates
  conduitPlate: {
    idle: HTMLCanvasElement;
    charging: HTMLCanvasElement;
    active: HTMLCanvasElement;
  };
  // Depth IV Ashen Forge volcanic magma floor vents
  lavaVent: {
    idle: HTMLCanvasElement;
    telegraph: HTMLCanvasElement;
    erupting: HTMLCanvasElement;
  };
  // Depth V Hoarfrost Sanctum glacial ice floor & reflective frost prism monolith
  iceFloor: HTMLCanvasElement;
  prismPillar: HTMLCanvasElement;
  // Depth VI Mycelial Abyss volatile spore bulbs & creeping mycelium floor mats
  sporeBulb: HTMLCanvasElement[];
  mycelium: HTMLCanvasElement;
  // Depth VII Astral Observatory paired warp sigils & pulsing brass relay beacons
  warpSigil: HTMLCanvasElement[];
  astralBeacon: HTMLCanvasElement[];
  // Depth VIII Throne of the First Eye imperial sweeping Vigilance Obelisk
  vigilancePillar: HTMLCanvasElement;
  // Auto-tiled pit pieces
  pitWallTop: HTMLCanvasElement;   // Pit with stone lip + stratified cliff on North edge
  pitDeep: HTMLCanvasElement;      // Open chasm interior (pit above)
  // 4-frame animated 1:1 iron wall sconces (14x18)
  sconces: HTMLCanvasElement[];
  // 3-frame stepped Bayer-dithered torchlight halos (76x76)
  torchHalos: HTMLCanvasElement[];
  // Non-blocking decorative floor clutter sprites (16x16)
  clutter: HTMLCanvasElement[];
  // Corner cobweb / moss overlay (24x24, top-left oriented)
  cornerDecor: HTMLCanvasElement;
}

function bakeFloorTile(b: BiomePalette, variant: number): HTMLCanvasElement {
  const c = makeCanvas(TILE_SIZE, TILE_SIZE);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  // Base stone color alternating subtly
  const base = variant % 2 === 0 ? b.floorA : b.floorB;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);

  // Subtle top-left bevel & bottom-right recessed mortar edge
  ctx.fillStyle = b.floorCrack;
  ctx.fillRect(0, 0, TILE_SIZE, 1);
  ctx.fillRect(0, 0, 1, TILE_SIZE);
  ctx.fillStyle = b.floorHighlight;
  ctx.fillRect(1, 1, TILE_SIZE - 3, 1);
  ctx.fillRect(1, 1, 1, TILE_SIZE - 3);
  ctx.fillStyle = b.floorDark;
  ctx.fillRect(1, TILE_SIZE - 1, TILE_SIZE - 1, 1);
  ctx.fillRect(TILE_SIZE - 1, 1, 1, TILE_SIZE - 1);

  // Fine stone grain + subtle Bayer dither corners for aged parchment/stone texture
  for (let y = 2; y < TILE_SIZE - 1; y++) {
    for (let x = 2; x < TILE_SIZE - 1; x++) {
      const h = pixelHash(x, y, variant * 101 + b.level * 37);
      if (h < 0.055) {
        ctx.fillStyle = b.floorDark;
        ctx.fillRect(x, y, 1, 1);
      } else if (h > 0.965) {
        ctx.fillStyle = b.floorHighlight;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  // Sub-slab stone seam or variant craftsmanship
  if (variant === 0) {
    // Classic split double-slab flagstone
    ctx.fillStyle = b.floorCrack;
    ctx.fillRect(1, 16, TILE_SIZE - 2, 1);
    ctx.fillRect(18, 1, 1, 15);
    ctx.fillRect(11, 17, 1, 14);
    ctx.fillStyle = b.floorHighlight;
    ctx.fillRect(2, 17, 8, 1);
    ctx.fillRect(13, 17, 17, 1);
  } else if (variant === 1) {
    // Jagged fracture crack with chipped highlight edge
    const pts = [
      [5, 6], [6, 7], [7, 7], [8, 8], [9, 9], [10, 9], [11, 10], [12, 11],
      [12, 12], [13, 13], [14, 14], [15, 14], [16, 15], [17, 16], [18, 16],
      [11, 11], [10, 12], [9, 13], [8, 14],
    ];
    for (const [px, py] of pts) {
      ctx.fillStyle = b.floorCrack;
      ctx.fillRect(px, py, 1, 1);
      ctx.fillStyle = b.floorHighlight;
      ctx.fillRect(px + 1, py + 1, 1, 1);
    }
  } else if (variant === 2) {
    // Biome signature stone accent (bone dust / moss / copper rivets / iron forge grate / gilded inlay)
    if (b.id === 'catacombs') {
      // Sunken corner chip + bone dust dither
      ctx.fillStyle = b.floorDark;
      ctx.fillRect(21, 21, 9, 9);
      ctx.fillStyle = b.accentDark;
      for (let y = 22; y < 29; y++) {
        for (let x = 22; x < 29; x++) {
          if (bayerThreshold(x, y) < 0.35) ctx.fillRect(x, y, 1, 1);
        }
      }
    } else if (b.id === 'cisterns') {
      // Damp moss lichen hugging mortar joint
      ctx.fillStyle = b.accentDark;
      ctx.fillRect(2, 2, 8, 4);
      ctx.fillRect(2, 6, 5, 3);
      ctx.fillStyle = b.accentMid;
      ctx.fillRect(3, 3, 4, 2);
      ctx.fillRect(3, 5, 2, 2);
      ctx.fillStyle = b.accentBright;
      ctx.fillRect(3, 3, 2, 1);
    } else if (b.id === 'crucible') {
      // Riveted copper corner plate
      ctx.fillStyle = b.accentDark;
      ctx.fillRect(3, 3, 26, 26);
      ctx.fillStyle = b.floorB;
      ctx.fillRect(4, 4, 24, 24);
      ctx.fillStyle = b.accentMid;
      ctx.fillRect(5, 5, 2, 2);
      ctx.fillRect(25, 5, 2, 2);
      ctx.fillRect(5, 25, 2, 2);
      ctx.fillRect(25, 25, 2, 2);
    } else if (b.id === 'forge') {
      // Depth IV Ashen Forge: Blackened iron grate glowing faintly from molten magma beneath!
      ctx.fillStyle = b.ink;
      ctx.fillRect(4, 4, 24, 24);
      ctx.fillStyle = '#4d140c';
      ctx.fillRect(6, 6, 20, 20);
      ctx.fillStyle = '#9e2a10';
      ctx.fillRect(9, 9, 14, 14);
      ctx.fillStyle = '#ff6a1f';
      ctx.fillRect(12, 12, 8, 8);
      // Heavy forged iron floor bars across glowing grate
      ctx.fillStyle = '#291918';
      for (let gx = 6; gx <= 24; gx += 4) ctx.fillRect(gx, 5, 2, 22);
      for (let gy = 6; gy <= 24; gy += 6) ctx.fillRect(5, gy, 22, 2);
      ctx.fillStyle = '#5c382f';
      ctx.fillRect(4, 4, 24, 1);
      ctx.fillRect(4, 4, 1, 24);
    } else if (b.id === 'sanctum') {
      // Depth V Hoarfrost Sanctum: Frosted mirror marble with crisp diagonal crystal sheen!
      ctx.fillStyle = '#315473';
      ctx.fillRect(2, 2, 28, 28);
      ctx.fillStyle = '#5b94b8';
      for (let i = 0; i < 16; i++) {
        ctx.fillRect(4 + i, 20 - i, 3, 1);
      }
      ctx.fillStyle = '#a8f2ff';
      for (let i = 0; i < 9; i++) {
        ctx.fillRect(7 + i, 17 - i, 2, 1);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(10, 12, 2, 1);
    } else if (b.id === 'abyss') {
      // Depth VI Mycelial Abyss: Twisted mossy root-veins with tiny bioluminescent spores!
      const rootPts = [
        [2, 5], [3, 6], [4, 7], [5, 7], [6, 8], [7, 9], [8, 10], [9, 10], [10, 11],
        [11, 12], [12, 12], [13, 13], [14, 14], [15, 15], [16, 15], [17, 16], [18, 17],
        [11, 13], [10, 14], [9, 16], [8, 18], [7, 20],
        [19, 17], [21, 18], [23, 18], [25, 19],
      ];
      for (const [rx, ry] of rootPts) {
        ctx.fillStyle = b.ink;
        ctx.fillRect(rx, ry + 1, 2, 1);
        ctx.fillStyle = '#473654';
        ctx.fillRect(rx, ry, 2, 1);
      }
      ctx.fillStyle = '#92f24b';
      ctx.fillRect(6, 8, 1, 1);
      ctx.fillRect(15, 15, 1, 1);
      ctx.fillStyle = '#f576d1';
      ctx.fillRect(10, 14, 1, 1);
      ctx.fillRect(22, 18, 1, 1);
    } else if (b.id === 'observatory') {
      // Depth VII Astral Observatory: Inlaid antique brass constellation lines & tiny star-points!
      const stars: [number, number][] = [[6, 8], [13, 13], [22, 9], [18, 22], [8, 21]];
      ctx.fillStyle = '#5e4a29';
      for (let s = 0; s < stars.length - 1; s++) {
        const [x0, y0] = stars[s];
        const [x1, y1] = stars[s + 1];
        for (let k = 0; k <= 8; k++) {
          ctx.fillRect(Math.round(x0 + ((x1 - x0) * k) / 8), Math.round(y0 + ((y1 - y0) * k) / 8), 1, 1);
        }
      }
      for (const [sx, sy] of stars) {
        ctx.fillStyle = '#d9a838';
        ctx.fillRect(sx - 1, sy, 3, 1);
        ctx.fillRect(sx, sy - 1, 1, 3);
        ctx.fillStyle = '#fff5bd';
        ctx.fillRect(sx, sy, 1, 1);
      }
    } else if (b.id === 'guildhall') {
      // Secret Floor A Guildhall: Oak floorboards with brass tack inlays & heraldic floor seam!
      ctx.fillStyle = b.floorCrack;
      ctx.fillRect(1, 10, TILE_SIZE - 2, 1);
      ctx.fillRect(1, 21, TILE_SIZE - 2, 1);
      ctx.fillStyle = b.floorHighlight;
      ctx.fillRect(2, 11, TILE_SIZE - 4, 1);
      ctx.fillRect(2, 22, TILE_SIZE - 4, 1);
      ctx.fillStyle = b.accentBright;
      ctx.fillRect(4, 4, 2, 2);
      ctx.fillRect(26, 4, 2, 2);
      ctx.fillRect(4, 26, 2, 2);
      ctx.fillRect(26, 26, 2, 2);
    } else if (b.id === 'mindflayer_deep') {
      // Secret Floor B Mind-Flayer Deep: Etched Illithid neural veins glowing teal-magenta!
      ctx.fillStyle = '#183847';
      ctx.fillRect(3, 15, 26, 2);
      ctx.fillRect(15, 3, 2, 26);
      ctx.fillStyle = b.accentBright;
      ctx.fillRect(14, 14, 4, 4);
      ctx.fillStyle = b.accentMid;
      ctx.fillRect(7, 15, 2, 2);
      ctx.fillRect(23, 15, 2, 2);
      ctx.fillRect(15, 7, 2, 2);
      ctx.fillRect(15, 23, 2, 2);
    } else {
      // Depth VIII Throne of the First Eye: Variant-themed royal stone & imperial diamond mosaic!
      ctx.fillStyle = b.clothDark ?? b.wallDark;
      ctx.fillRect(4, 4, 24, 24);
      ctx.fillStyle = b.floorB;
      ctx.fillRect(6, 6, 20, 20);
      ctx.fillStyle = b.accentDark;
      for (let i = 0; i < 8; i++) {
        ctx.fillRect(16 - i, 8 + i, 1, 1);
        ctx.fillRect(16 + i, 8 + i, 1, 1);
        ctx.fillRect(16 - i, 23 - i, 1, 1);
        ctx.fillRect(16 + i, 23 - i, 1, 1);
      }
      ctx.fillStyle = b.accentBright;
      ctx.fillRect(15, 15, 2, 2);
      ctx.fillStyle = b.accentMid;
      ctx.fillRect(5, 5, 2, 2);
      ctx.fillRect(25, 5, 2, 2);
      ctx.fillRect(5, 25, 2, 2);
      ctx.fillRect(25, 25, 2, 2);
    }
  } else if (variant === 3) {
    if (b.id === 'crucible') {
      // Depth III Crucible: Etched Brass Alchemical Transmutation Circle!
      ctx.fillStyle = b.accentDark;
      for (let a = 0; a < 32; a++) {
        const ang = (a / 32) * Math.PI * 2;
        ctx.fillRect(Math.round(16 + Math.cos(ang) * 10), Math.round(16 + Math.sin(ang) * 10), 1, 1);
      }
      ctx.fillStyle = b.accentMid;
      // Inscribed geometric triangle & central alchemical focal pip
      for (let i = 0; i <= 12; i++) {
        ctx.fillRect(10 + i, 21, 1, 1);
        ctx.fillRect(16 - Math.floor(i / 2), 9 + i, 1, 1);
        ctx.fillRect(16 + Math.floor(i / 2), 9 + i, 1, 1);
      }
      ctx.fillStyle = b.torchMid;
      ctx.fillRect(15, 16, 2, 2);
    } else if (b.id === 'forge') {
      // Depth IV Ashen Forge: Glowing molten hairline magma fissure split across obsidian slab!
      const vein = [
        [6, 10], [7, 11], [8, 12], [9, 12], [10, 13], [11, 14], [12, 15], [13, 15],
        [14, 16], [15, 17], [16, 17], [17, 18], [18, 19], [19, 19], [20, 20], [21, 21], [22, 22],
        [14, 15], [15, 14], [16, 13], [17, 12],
      ];
      for (const [vx, vy] of vein) {
        ctx.fillStyle = '#7a1f0e';
        ctx.fillRect(vx - 1, vy, 3, 2);
        ctx.fillStyle = '#e04f16';
        ctx.fillRect(vx, vy, 1, 1);
      }
      ctx.fillStyle = '#ffb84d';
      ctx.fillRect(13, 15, 2, 2);
      ctx.fillRect(16, 17, 1, 1);
    } else if (b.id === 'sanctum') {
      // Depth V Hoarfrost Sanctum: Etched silver-ice 6-pointed frost-star medallion!
      ctx.fillStyle = b.accentDark;
      ctx.fillRect(15, 7, 2, 18);
      ctx.fillRect(7, 15, 18, 2);
      for (let i = -6; i <= 6; i++) {
        ctx.fillRect(16 + i, 16 + i, 1, 1);
        ctx.fillRect(16 + i, 16 - i, 1, 1);
      }
      ctx.fillStyle = b.accentMid;
      ctx.fillRect(15, 11, 2, 10);
      ctx.fillRect(11, 15, 10, 2);
      ctx.fillStyle = b.accentBright;
      ctx.fillRect(15, 15, 2, 2);
    } else if (b.id === 'abyss') {
      // Depth VI Mycelial Abyss: Glowing fairy-ring fungal stone spore-circle!
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        const fx = Math.round(16 + Math.cos(ang) * 9);
        const fy = Math.round(16 + Math.sin(ang) * 9);
        ctx.fillStyle = a % 2 === 0 ? '#7a225c' : '#356630';
        ctx.fillRect(fx, fy, 2, 2);
        if (a % 4 === 0) {
          ctx.fillStyle = '#c9ff78';
          ctx.fillRect(fx, fy, 1, 1);
        } else if (a % 4 === 2) {
          ctx.fillStyle = '#f576d1';
          ctx.fillRect(fx, fy, 1, 1);
        }
      }
    } else if (b.id === 'observatory') {
      // Depth VII Astral Observatory: Inlaid golden astrolabe zodiac ring & compass star!
      for (let a = 0; a < 28; a++) {
        const ang = (a / 28) * Math.PI * 2;
        ctx.fillStyle = a % 7 === 0 ? '#ffe382' : '#8c6520';
        ctx.fillRect(Math.round(16 + Math.cos(ang) * 10), Math.round(16 + Math.sin(ang) * 10), 1, 1);
      }
      ctx.fillStyle = '#d9a838';
      ctx.fillRect(15, 11, 2, 10);
      ctx.fillRect(11, 15, 10, 2);
      ctx.fillStyle = '#9ce8ff';
      ctx.fillRect(15, 15, 2, 2);
    } else {
      // Ancient etched occult rune / eye glyph carved faintly into center flagstone
      ctx.fillStyle = b.floorCrack;
      // Eye outline
      ctx.fillRect(10, 14, 12, 1);
      ctx.fillRect(10, 18, 12, 1);
      ctx.fillRect(8, 15, 2, 3);
      ctx.fillRect(22, 15, 2, 3);
      ctx.fillRect(15, 15, 2, 3);
      ctx.fillStyle = b.accentDark;
      ctx.fillRect(11, 15, 10, 1);
      ctx.fillRect(15, 16, 2, 1);
    }
  } else if (variant === 4) {
    // Sunken cobble cluster
    ctx.fillStyle = b.floorCrack;
    ctx.fillRect(15, 1, 1, 30);
    ctx.fillRect(1, 11, 14, 1);
    ctx.fillRect(16, 20, 15, 1);
    ctx.fillStyle = b.floorHighlight;
    ctx.fillRect(16, 2, 14, 1);
    ctx.fillRect(2, 12, 12, 1);
  } else {
    // Bayer-dithered dark shadow patch
    ctx.fillStyle = b.floorDark;
    for (let y = 6; y < 26; y++) {
      for (let x = 6; x < 26; x++) {
        const d = Math.hypot(x - 16, y - 16) / 10;
        if (d < 1 && bayerThreshold(x, y) > d * 0.85) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  return c;
}

function bakeWallFrame(b: BiomePalette): HTMLCanvasElement {
  const totalW = ROOM_INNER_W + WALL_THICK_X * 2; // 512
  const totalH = ROOM_INNER_H + WALL_THICK_Y * 2; // 308
  const c = makeCanvas(totalW, totalH);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const ix = WALL_THICK_X;
  const iy = WALL_THICK_Y;
  const iw = ROOM_INNER_W;
  const ih = ROOM_INNER_H;

  // 1. Deep outer ink contour
  ctx.fillStyle = b.ink;
  ctx.fillRect(0, 0, totalW, totalH);

  // 2. Outer parapet stone cap (top/bottom/sides)
  ctx.fillStyle = b.shadow;
  ctx.fillRect(2, 2, totalW - 4, totalH - 4);
  ctx.fillStyle = b.wallDark;
  ctx.fillRect(4, 4, totalW - 8, totalH - 8);

  // Top parapet cap stones (y = 4..18)
  for (let x = 6; x < totalW - 6; x += 24) {
    const bw = Math.min(22, totalW - 6 - x);
    ctx.fillStyle = b.wallMid;
    ctx.fillRect(x, 5, bw, 11);
    ctx.fillStyle = b.wallLight;
    ctx.fillRect(x, 5, bw, 2);
    ctx.fillRect(x, 5, 1, 10);
    ctx.fillStyle = b.shadow;
    ctx.fillRect(x, 15, bw, 1);
    // Subtle weathering chip
    if (pixelHash(x, 5, b.level) < 0.45) {
      ctx.fillStyle = b.wallDark;
      ctx.fillRect(x + 6, 9, 4, 2);
    }
  }

  // 3. North Perspective Vertical Masonry Wall (y = 17..iy-1, height 25px!)
  // Shows true staggered ashlar bricks facing the player!
  const northFaceTop = 17;
  const northFaceBot = iy - 1;
  ctx.fillStyle = b.wallMid;
  ctx.fillRect(ix - 12, northFaceTop, iw + 24, northFaceBot - northFaceTop);

  const brickH = 8;
  for (let row = 0; row < 3; row++) {
    const by = northFaceTop + row * brickH;
    const stagger = row % 2 === 0 ? 0 : 10;
    for (let bx = ix - 16 + stagger; bx < ix + iw + 16; bx += 20) {
      const rx = Math.max(ix - 12, bx);
      const rw = Math.min(ix + iw + 12, bx + 19) - rx;
      if (rw <= 2) continue;
      const shade = pixelHash(bx, row, b.level * 13);
      ctx.fillStyle = shade < 0.28 ? b.wallDark : shade > 0.78 ? b.wallLight : b.wallMid;
      ctx.fillRect(rx, by, rw, brickH - 1);
      // Warm candlelight top edge
      ctx.fillStyle = row === 0 ? b.wallTrim : b.wallLight;
      ctx.fillRect(rx, by, rw, 1);
      // Mortar groove
      ctx.fillStyle = b.shadow;
      ctx.fillRect(rx, by + brickH - 1, rw, 1);
      ctx.fillRect(rx + rw, by, 1, brickH);
    }
  }

  // Baseboard stone plinth running along bottom of North wall
  ctx.fillStyle = b.wallLight;
  ctx.fillRect(ix - 4, iy - 5, iw + 8, 2);
  ctx.fillStyle = b.wallDark;
  ctx.fillRect(ix - 4, iy - 3, iw + 8, 2);
  ctx.fillStyle = b.ink;
  ctx.fillRect(ix - 2, iy - 1, iw + 4, 1);

  // 4. Side & South Beveled Walls (staggered stone blocks with directional light)
  // West Wall (left)
  for (let y = iy - 6; y < iy + ih + 12; y += 16) {
    const h = Math.min(15, iy + ih + 12 - y);
    ctx.fillStyle = b.wallMid;
    ctx.fillRect(6, y, ix - 12, h);
    ctx.fillStyle = b.wallLight;
    ctx.fillRect(ix - 12, y, 6, h);
    ctx.fillStyle = b.wallTrim;
    ctx.fillRect(ix - 6, y, 2, h);
    ctx.fillStyle = b.shadow;
    ctx.fillRect(6, y + h, ix - 8, 1);
    ctx.fillRect(24, y, 1, h);
  }

  // East Wall (right)
  const ex = ix + iw;
  for (let y = iy - 6; y < iy + ih + 12; y += 16) {
    const h = Math.min(15, iy + ih + 12 - y);
    ctx.fillStyle = b.wallDark;
    ctx.fillRect(ex + 6, y, WALL_THICK_X - 12, h);
    ctx.fillStyle = b.wallMid;
    ctx.fillRect(ex + 2, y, 6, h);
    ctx.fillStyle = b.wallLight;
    ctx.fillRect(ex + 2, y, 2, h);
    ctx.fillStyle = b.shadow;
    ctx.fillRect(ex + 2, y + h, WALL_THICK_X - 8, 1);
    ctx.fillRect(ex + 22, y, 1, h);
  }

  // South Wall (bottom)
  const sy = iy + ih;
  for (let x = 6; x < totalW - 6; x += 24) {
    const bw = Math.min(23, totalW - 6 - x);
    ctx.fillStyle = b.wallDark;
    ctx.fillRect(x, sy + 6, bw, WALL_THICK_Y - 11);
    ctx.fillStyle = b.wallMid;
    ctx.fillRect(x, sy + 2, bw, 6);
    ctx.fillStyle = b.wallLight;
    ctx.fillRect(x, sy + 2, bw, 2);
    ctx.fillStyle = b.shadow;
    ctx.fillRect(x + bw, sy + 2, 1, WALL_THICK_Y - 7);
    ctx.fillRect(x, sy + 18, bw, 1);
  }

  // 5. Biome-Specific North Wall Architectural Storytelling Details!
  const decorXs = [ix + 32, ix + 132, ix + iw - 148, ix + iw - 48];
  for (const dx of decorXs) {
    if (b.id === 'catacombs') {
      // Catacombs: Recessed arched Ossuary Skull Niche + Hanging Forged-Iron Crypt Chains!
      ctx.fillStyle = b.ink;
      ctx.fillRect(dx, northFaceTop + 3, 14, 15);
      ctx.fillStyle = b.wallTrim;
      ctx.fillRect(dx - 1, northFaceTop + 2, 16, 1);
      ctx.fillStyle = b.shadow;
      ctx.fillRect(dx + 1, northFaceTop + 4, 12, 13);
      // Stacked crypt skulls resting in niche
      ctx.fillStyle = b.accentDark;
      ctx.fillRect(dx + 2, northFaceTop + 12, 4, 4);
      ctx.fillRect(dx + 8, northFaceTop + 12, 4, 4);
      ctx.fillStyle = b.accentMid;
      ctx.fillRect(dx + 4, northFaceTop + 8, 6, 5);
      ctx.fillStyle = b.accentBright;
      ctx.fillRect(dx + 5, northFaceTop + 7, 4, 2);
      ctx.fillStyle = b.ink;
      ctx.fillRect(dx + 5, northFaceTop + 10, 1, 2);
      ctx.fillRect(dx + 8, northFaceTop + 10, 1, 2);
      ctx.fillRect(dx + 6, northFaceTop + 13, 2, 1);
      // Flanking hanging forged-iron crypt chains & shackle rings
      for (const chX of [dx - 9, dx + 21]) {
        for (let cy = northFaceTop; cy < northFaceTop + 18; cy += 4) {
          ctx.fillStyle = b.ink;
          ctx.fillRect(chX - 1, cy, 4, 4);
          ctx.fillStyle = '#575066';
          ctx.fillRect(chX, cy + 1, 2, 2);
          ctx.fillStyle = '#aba3bd';
          ctx.fillRect(chX, cy + 1, 1, 1);
        }
        // Bottom iron shackle cuff ring
        ctx.fillStyle = b.ink;
        ctx.fillRect(chX - 2, northFaceTop + 17, 6, 4);
        ctx.fillStyle = '#8e86a1';
        ctx.fillRect(chX - 1, northFaceTop + 18, 4, 2);
        ctx.fillStyle = b.shadow;
        ctx.fillRect(chX, northFaceTop + 18, 2, 1);
      }
    } else if (b.id === 'cisterns') {
      // Cisterns: Arched Rusted Iron Drainage Grate + Lush Dripping Verdigris Moss Vines & Water Streaks!
      ctx.fillStyle = b.ink;
      ctx.fillRect(dx, northFaceTop + 5, 16, 14);
      ctx.fillStyle = b.wallTrim;
      ctx.fillRect(dx - 1, northFaceTop + 4, 18, 2);
      // Dark wet drainage basin behind bars + glistening trickle
      ctx.fillStyle = '#0d1b26';
      ctx.fillRect(dx + 1, northFaceTop + 6, 14, 12);
      ctx.fillStyle = '#387a7a';
      ctx.fillRect(dx + 6, northFaceTop + 12, 4, 6);
      ctx.fillStyle = '#7be6c4';
      ctx.fillRect(dx + 7, northFaceTop + 14, 2, 4);
      // Rusted iron vertical grate bars
      ctx.fillStyle = '#47434a';
      for (let bar = 2; bar < 15; bar += 3) {
        ctx.fillRect(dx + bar, northFaceTop + 6, 1, 13);
      }
      // Seafoam moss draping over grate rim
      ctx.fillStyle = b.accentDark;
      ctx.fillRect(dx + 1, northFaceTop + 5, 5, 6);
      ctx.fillRect(dx + 10, northFaceTop + 5, 4, 8);
      ctx.fillStyle = b.accentMid;
      ctx.fillRect(dx + 1, northFaceTop + 5, 4, 5);
      ctx.fillRect(dx + 11, northFaceTop + 5, 3, 6);
      ctx.fillStyle = b.accentBright;
      ctx.fillRect(dx + 2, northFaceTop + 5, 2, 2);
      ctx.fillRect(dx + 12, northFaceTop + 6, 1, 2);
      // Flanking hanging verdigris moss vines draping down the North wall beside every grate!
      for (const [vx, len] of [
        [dx - 8, 17],
        [dx - 5, 12],
        [dx + 19, 15],
        [dx + 22, 19],
      ]) {
        ctx.fillStyle = b.ink;
        ctx.fillRect(vx - 1, northFaceTop, 4, len);
        ctx.fillStyle = b.accentDark;
        ctx.fillRect(vx, northFaceTop, 2, len - 1);
        ctx.fillStyle = b.accentMid;
        ctx.fillRect(vx, northFaceTop + 1, 1, len - 3);
        ctx.fillStyle = b.accentBright;
        ctx.fillRect(vx, northFaceTop + 2, 1, 3);
        ctx.fillRect(vx, northFaceTop + len - 4, 1, 2);
      }
    } else if (b.id === 'crucible') {
      // Crucible: Riveted Copper Conduit Pipes + Inlaid Glowing Alchemical Glass Specimen Tube!
      ctx.fillStyle = b.ink;
      ctx.fillRect(dx - 2, northFaceTop, 8, 22);
      ctx.fillStyle = b.accentDark;
      ctx.fillRect(dx - 1, northFaceTop, 6, 22);
      ctx.fillStyle = b.accentMid;
      ctx.fillRect(dx, northFaceTop, 3, 22);
      ctx.fillStyle = b.accentBright;
      ctx.fillRect(dx, northFaceTop, 1, 22);
      // Horizontal copper pipe flange collar
      ctx.fillStyle = b.accentBright;
      ctx.fillRect(dx - 3, northFaceTop + 9, 10, 3);

      // Glowing Alchemical Specimen Cylinder Alcove right beside the copper conduit!
      const tx = dx + 9;
      ctx.fillStyle = b.ink;
      ctx.fillRect(tx, northFaceTop + 2, 12, 18);
      // Brass end-caps top & bottom
      ctx.fillStyle = b.accentMid;
      ctx.fillRect(tx + 1, northFaceTop + 3, 10, 3);
      ctx.fillRect(tx + 1, northFaceTop + 16, 10, 3);
      ctx.fillStyle = b.accentBright;
      ctx.fillRect(tx + 2, northFaceTop + 3, 6, 1);
      ctx.fillRect(tx + 2, northFaceTop + 16, 6, 1);
      // Luminescent cyan-emerald glass vat + suspended preserved eye specimen!
      ctx.fillStyle = '#144c5e';
      ctx.fillRect(tx + 2, northFaceTop + 6, 8, 10);
      ctx.fillStyle = '#2da8b8';
      ctx.fillRect(tx + 3, northFaceTop + 6, 6, 10);
      ctx.fillStyle = '#8cf2ff';
      ctx.fillRect(tx + 3, northFaceTop + 7, 1, 8);
      // Floating eyeball specimen suspended inside specimen tube!
      ctx.fillStyle = '#f5eedc';
      ctx.fillRect(tx + 5, northFaceTop + 9, 3, 3);
      ctx.fillStyle = '#e03647';
      ctx.fillRect(tx + 6, northFaceTop + 10, 1, 1);
      // Tiny rising preservation bubbles
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(tx + 7, northFaceTop + 7, 1, 1);
      ctx.fillRect(tx + 4, northFaceTop + 13, 1, 1);
    } else if (b.id === 'forge') {
      // Depth IV Ashen Forge: Blazing Molten Smelter Grate + Hanging Iron Chains & Anvil Crest!
      ctx.fillStyle = b.ink;
      ctx.fillRect(dx, northFaceTop + 3, 18, 16);
      ctx.fillStyle = b.wallTrim;
      ctx.fillRect(dx - 1, northFaceTop + 2, 20, 2);
      // Glowing furnace hearth interior
      ctx.fillStyle = '#9c1f0e';
      ctx.fillRect(dx + 1, northFaceTop + 5, 16, 13);
      ctx.fillStyle = '#ff6a1f';
      ctx.fillRect(dx + 2, northFaceTop + 8, 14, 9);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(dx + 4, northFaceTop + 11, 10, 5);
      // Heavy iron smelter grate bars
      ctx.fillStyle = '#241414';
      for (let bar = 3; bar <= 15; bar += 4) {
        ctx.fillRect(dx + bar, northFaceTop + 5, 2, 13);
      }
      ctx.fillRect(dx + 1, northFaceTop + 10, 16, 2);
      // Flanking hanging soot-black iron foundry chains
      for (const chX of [dx - 7, dx + 22]) {
        for (let cy = northFaceTop; cy < northFaceTop + 18; cy += 4) {
          ctx.fillStyle = b.ink;
          ctx.fillRect(chX - 1, cy, 4, 4);
          ctx.fillStyle = '#47302c';
          ctx.fillRect(chX, cy + 1, 2, 2);
          ctx.fillStyle = '#ff8533';
          ctx.fillRect(chX, cy + 1, 1, 1);
        }
      }
    } else if (b.id === 'sanctum') {
      // Depth V Hoarfrost Sanctum: Frosted Gothic Lancet Alcove + Hanging Crystalline Icicle Stalactites!
      ctx.fillStyle = b.ink;
      ctx.fillRect(dx + 1, northFaceTop + 3, 14, 16);
      ctx.fillRect(dx + 3, northFaceTop + 1, 10, 18);
      ctx.fillStyle = '#142a47';
      ctx.fillRect(dx + 2, northFaceTop + 4, 12, 14);
      ctx.fillStyle = '#3876a8';
      ctx.fillRect(dx + 4, northFaceTop + 5, 8, 12);
      ctx.fillStyle = '#8ce8ff';
      ctx.fillRect(dx + 6, northFaceTop + 6, 4, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(dx + 7, northFaceTop + 7, 1, 6);
      // Gothic frosted tracery crossbars
      ctx.fillStyle = b.wallMid;
      ctx.fillRect(dx + 7, northFaceTop + 4, 2, 14);
      ctx.fillRect(dx + 2, northFaceTop + 10, 12, 2);
      // Flanking crystalline icicle stalactites draping down the North parapet!
      for (const [ix2, len] of [
        [dx - 8, 13],
        [dx - 4, 9],
        [dx + 18, 11],
        [dx + 22, 15],
      ]) {
        ctx.fillStyle = b.ink;
        ctx.fillRect(ix2 - 1, northFaceTop, 4, Math.min(len, 6));
        ctx.fillStyle = '#4c94bd';
        ctx.fillRect(ix2, northFaceTop, 2, Math.floor(len * 0.7));
        ctx.fillStyle = '#a8f2ff';
        ctx.fillRect(ix2, northFaceTop, 1, len);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ix2, northFaceTop + 1, 1, 3);
      }
    } else if (b.id === 'abyss') {
      // Depth VI Mycelial Abyss: Glowing Shelf-Mushroom Root Alcove + Hanging Bioluminescent Vines!
      ctx.fillStyle = b.ink;
      ctx.fillRect(dx, northFaceTop + 4, 16, 15);
      ctx.fillStyle = '#181024';
      ctx.fillRect(dx + 1, northFaceTop + 5, 14, 13);
      // Recessed gnarled moss roots inside alcove
      ctx.fillStyle = '#3c4a38';
      ctx.fillRect(dx + 3, northFaceTop + 5, 2, 12);
      ctx.fillRect(dx + 11, northFaceTop + 6, 2, 11);
      // Glowing magenta-spotted shelf mushrooms sprouting from the masonry!
      ctx.fillStyle = '#852465';
      ctx.fillRect(dx + 1, northFaceTop + 11, 8, 4);
      ctx.fillStyle = '#e65cb8';
      ctx.fillRect(dx + 2, northFaceTop + 10, 6, 3);
      ctx.fillStyle = '#ffb3ec';
      ctx.fillRect(dx + 3, northFaceTop + 10, 2, 1);
      ctx.fillRect(dx + 6, northFaceTop + 11, 1, 1);
      // Chartreuse glowing smaller mushroom cap on opposite ledge
      ctx.fillStyle = '#387d32';
      ctx.fillRect(dx + 8, northFaceTop + 14, 6, 3);
      ctx.fillStyle = '#92f24b';
      ctx.fillRect(dx + 9, northFaceTop + 13, 4, 2);
      ctx.fillStyle = '#f2ffcf';
      ctx.fillRect(dx + 10, northFaceTop + 13, 2, 1);
      // Flanking dripping bioluminescent root tendrils hanging down North parapet!
      for (const [vx, len, glowCol] of [
        [dx - 7, 16, '#92f24b'],
        [dx - 4, 11, '#f576d1'],
        [dx + 19, 14, '#f576d1'],
        [dx + 22, 18, '#92f24b'],
      ] as [number, number, string][]) {
        ctx.fillStyle = b.ink;
        ctx.fillRect(vx - 1, northFaceTop, 4, len);
        ctx.fillStyle = '#382c47';
        ctx.fillRect(vx, northFaceTop, 2, len - 1);
        ctx.fillStyle = glowCol;
        ctx.fillRect(vx, northFaceTop + len - 3, 2, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(vx, northFaceTop + len - 3, 1, 1);
      }
    } else if (b.id === 'observatory') {
      // Depth VII Astral Observatory: Arched Celestial Starfield Niche + Antique Brass Astrolabe Orrery Relief!
      ctx.fillStyle = b.ink;
      ctx.fillRect(dx, northFaceTop + 2, 18, 17);
      ctx.fillStyle = '#06081a';
      ctx.fillRect(dx + 1, northFaceTop + 3, 16, 15);
      // Tiny recessed starfield twinkling behind the brass orrery!
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(dx + 3, northFaceTop + 5, 1, 1);
      ctx.fillRect(dx + 14, northFaceTop + 6, 1, 1);
      ctx.fillRect(dx + 4, northFaceTop + 14, 1, 1);
      ctx.fillStyle = '#9ce8ff';
      ctx.fillRect(dx + 13, northFaceTop + 13, 1, 1);
      // Gilded brass arched bezel & interlocking celestial rings!
      ctx.fillStyle = '#a87c28';
      ctx.fillRect(dx - 1, northFaceTop + 1, 20, 2);
      ctx.fillRect(dx + 4, northFaceTop + 6, 10, 1);
      ctx.fillRect(dx + 4, northFaceTop + 14, 10, 1);
      ctx.fillRect(dx + 4, northFaceTop + 6, 1, 9);
      ctx.fillRect(dx + 13, northFaceTop + 6, 1, 9);
      ctx.fillStyle = '#f0c451';
      ctx.fillRect(dx + 8, northFaceTop + 4, 2, 13);
      ctx.fillRect(dx + 2, northFaceTop + 10, 14, 1);
      ctx.fillStyle = '#9ce8ff';
      ctx.fillRect(dx + 7, northFaceTop + 9, 4, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(dx + 8, northFaceTop + 10, 2, 1);
      // Flanking antique brass celestial sconces/bars
      ctx.fillStyle = '#8c6520';
      ctx.fillRect(dx - 6, northFaceTop + 2, 2, 16);
      ctx.fillRect(dx + 22, northFaceTop + 2, 2, 16);
      ctx.fillStyle = '#ffe382';
      ctx.fillRect(dx - 6, northFaceTop + 2, 1, 4);
      ctx.fillRect(dx + 22, northFaceTop + 2, 1, 4);
    } else {
      // Depth VIII Throne: Carved Staring Stone Relief Eye framed in Imperial Trim + Variant-Themed Tapestries!
      const clothDark = b.clothDark ?? '#6e1624';
      const clothMid = b.clothMid ?? '#a82334';
      for (const tx of [dx - 11, dx + 19]) {
        ctx.fillStyle = b.ink;
        ctx.fillRect(tx - 1, northFaceTop + 1, 9, 20);
        // Hanging rod
        ctx.fillStyle = b.accentBright;
        ctx.fillRect(tx - 1, northFaceTop + 1, 9, 2);
        // Rich imperial tapestry cloth (themed to the chosen Beholder!)
        ctx.fillStyle = clothDark;
        ctx.fillRect(tx, northFaceTop + 3, 7, 15);
        ctx.fillStyle = clothMid;
        ctx.fillRect(tx + 1, northFaceTop + 3, 5, 13);
        // Vertical embroidery & bottom tassel fringe
        ctx.fillStyle = b.accentBright;
        ctx.fillRect(tx + 3, northFaceTop + 5, 1, 9);
        ctx.fillRect(tx, northFaceTop + 17, 2, 3);
        ctx.fillRect(tx + 3, northFaceTop + 18, 1, 3);
        ctx.fillRect(tx + 5, northFaceTop + 17, 2, 3);
      }
      ctx.fillStyle = b.accentDark;
      ctx.fillRect(dx - 1, northFaceTop + 4, 18, 12);
      ctx.fillStyle = b.accentMid;
      ctx.fillRect(dx, northFaceTop + 5, 16, 10);
      ctx.fillStyle = b.ink;
      ctx.fillRect(dx + 2, northFaceTop + 7, 12, 6);
      ctx.fillStyle = clothDark;
      ctx.fillRect(dx + 3, northFaceTop + 8, 10, 4);
      // Dynamic glowing pupil is overlaid live in renderer.ts to track the Beholder!
    }
  }

  // 6. Sculpted Corner Stone Pilasters at all 4 room corners
  const corners = [
    [ix - 10, iy - 10],
    [ix + iw - 4, iy - 10],
    [ix - 10, iy + ih - 4],
    [ix + iw - 4, iy + ih - 4],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = b.ink;
    ctx.fillRect(cx - 1, cy - 1, 16, 16);
    ctx.fillStyle = b.wallLight;
    ctx.fillRect(cx, cy, 14, 14);
    ctx.fillStyle = b.wallTrim;
    ctx.fillRect(cx, cy, 14, 2);
    ctx.fillRect(cx, cy, 2, 14);
    ctx.fillStyle = b.wallDark;
    ctx.fillRect(cx + 3, cy + 3, 8, 8);
    ctx.fillStyle = b.accentMid;
    ctx.fillRect(cx + 5, cy + 5, 4, 4);
  }

  // 7. Cut out the transparent interior floor opening so floor tiles draw cleanly inside
  ctx.clearRect(ix, iy, iw, ih);

  // 8. Bayer-dithered inner ambient occlusion rim cast by walls onto the interior edge!
  for (let y = 0; y < 10; y++) {
    for (let x = 0; x < iw; x++) {
      const fade = 1 - y / 10;
      if (bayerThreshold(x, y) < fade * 0.55) {
        ctx.fillStyle = b.ink;
        ctx.fillRect(ix + x, iy + y, 1, 1);
      }
    }
  }
  for (let y = 0; y < ih; y++) {
    for (let x = 0; x < 6; x++) {
      const fade = 1 - x / 6;
      if (bayerThreshold(x, y) < fade * 0.45) {
        ctx.fillStyle = b.ink;
        ctx.fillRect(ix + x, iy + y, 1, 1);
        ctx.fillRect(ix + iw - 1 - x, iy + y, 1, 1);
      }
    }
  }

  return c;
}

function bakeRockVariant(b: BiomePalette, variant: number, cracked: boolean): HTMLCanvasElement {
  const c = makeCanvas(TILE_SIZE, TILE_SIZE);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const cx = 16;
  const cy = 17;

  // Ground contact shadow
  ctx.fillStyle = b.ink;
  for (let y = 22; y < 30; y++) {
    for (let x = 4; x < 29; x++) {
      const d = Math.hypot((x - 16) / 13, (y - 26) / 4);
      if (d < 1 && (d < 0.72 || bayerThreshold(x, y) < 0.5)) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  // Organic faceted boulder silhouette (true 1:1 32x32!)
  const inside = (x: number, y: number): boolean => {
    const dx = x - cx;
    const dy = (y - cy) * 1.15;
    const ang = Math.atan2(dy, dx);
    const facet =
      Math.cos(ang * 3 + variant * 1.7) * 1.3 +
      Math.sin(ang * 5 - variant * 0.9) * 0.9;
    const r = 11.8 + facet;
    return dx * dx + dy * dy <= r * r;
  };

  // Pass 1: 1px Ink Silhouette
  for (let y = 2; y < 30; y++) {
    for (let x = 2; x < 30; x++) {
      if (inside(x, y)) continue;
      if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) {
        ctx.fillStyle = b.ink;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  // Pass 2: Directional Faceted Top-Left Candle Shading + Ordered Bayer Dither
  for (let y = 3; y < 29; y++) {
    for (let x = 3; x < 29; x++) {
      if (!inside(x, y)) continue;
      const nx = (x - cx) / 12;
      const ny = (y - cy) / 11;
      // Top-left directional light dot product
      const light = (-nx * 0.65 - ny * 0.75 + 0.52) + (pixelHash(x, y, variant * 29) - 0.5) * 0.14;
      const bt = bayerThreshold(x, y);

      if (light > 0.72 + bt * 0.14) ctx.fillStyle = b.wallTrim;
      else if (light > 0.42 + bt * 0.18) ctx.fillStyle = b.wallLight;
      else if (light > 0.1 + bt * 0.2) ctx.fillStyle = b.wallMid;
      else if (light > -0.25 + bt * 0.2) ctx.fillStyle = b.wallDark;
      else ctx.fillStyle = b.shadow;

      ctx.fillRect(x, y, 1, 1);
    }
  }

  // Biome flavor tuft (moss / skull flake / copper bolt / gold vein)
  if (!cracked && variant === 1) {
    ctx.fillStyle = b.accentDark;
    ctx.fillRect(8, 10, 6, 4);
    ctx.fillStyle = b.accentMid;
    ctx.fillRect(9, 9, 4, 3);
    ctx.fillStyle = b.accentBright;
    ctx.fillRect(9, 9, 2, 1);
  } else if (!cracked && variant === 2) {
    ctx.fillStyle = b.shadow;
    ctx.fillRect(14, 12, 1, 7);
    ctx.fillRect(15, 18, 4, 1);
    ctx.fillStyle = b.wallTrim;
    ctx.fillRect(15, 12, 1, 5);
  }

  // Cracked Stash Rock: Deep X-shaped glowing treasure fissure!
  if (cracked) {
    const fissure = [
      [11, 10], [12, 11], [13, 12], [14, 13], [15, 14], [16, 15], [17, 16], [18, 17], [19, 18], [20, 19],
      [20, 10], [19, 11], [18, 12], [17, 13], [16, 14], [15, 15], [14, 16], [13, 17], [12, 18], [11, 19],
      [16, 16], [16, 17], [16, 18], [16, 19], [16, 20],
    ];
    for (const [fx, fy] of fissure) {
      ctx.fillStyle = b.ink;
      ctx.fillRect(fx, fy, 2, 2);
    }
    // Subtle glowing gold/cyan ore seam inside the intersection
    ctx.fillStyle = b.torchMid;
    ctx.fillRect(15, 14, 2, 2);
    ctx.fillRect(13, 12, 1, 1);
    ctx.fillRect(18, 17, 1, 1);
    ctx.fillStyle = b.torchCore;
    ctx.fillRect(15, 14, 1, 1);
  }

  return c;
}

function bakeUrnVariant(b: BiomePalette, variant: number): HTMLCanvasElement {
  const c = makeCanvas(28, 28);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  // Shadow
  ctx.fillStyle = b.ink;
  ctx.fillRect(7, 23, 14, 3);

  // Choose biome-fitting vessel palette
  let dark = '#45261a';
  let mid = '#7a452e';
  let light = '#b06d48';
  let rim = '#d99e6c';
  let band = b.accentMid;

  if (b.id === 'cisterns') {
    dark = '#1f3636';
    mid = '#365c59';
    light = '#59877e';
    rim = '#8eb8a8';
  } else if (b.id === 'crucible') {
    // Volatile Alchemy Flasks: variant 0 glows toxic emerald, variant 1 glows volatile cyan-aether!
    if (variant === 0) {
      dark = '#13422c';
      mid = '#288f53';
      light = '#66f285';
      rim = '#e0ffd6';
      band = '#dba06b';
    } else {
      dark = '#163a4d';
      mid = '#297a96';
      light = '#5ce1ff';
      rim = '#e3fcff';
      band = '#dba06b';
    }
  } else if (b.id === 'forge') {
    // Depth IV Slag Crucibles: blackened foundry iron pots brimming with molten orange-gold slag!
    dark = '#1a1012';
    mid = '#332020';
    light = '#593832';
    rim = '#8f5946';
    band = '#ff7b29';
  } else if (b.id === 'sanctum') {
    // Depth V Frozen Reliquary Ice-Blocks: translucent crystalline sapphire-cyan ice vessels!
    dark = '#1f4e73';
    mid = '#3c84ad';
    light = '#7ad5f5';
    rim = '#e6fcff';
    band = '#ffe073';
  } else if (b.id === 'abyss') {
    // Depth VI Glowing Spore Pods: bulbous plum-emerald fungal pods pulsing with neon spores!
    if (variant === 0) {
      dark = '#3b143b';
      mid = '#782669';
      light = '#c94ca8';
      rim = '#ffadf0';
      band = '#92f24b';
    } else {
      dark = '#1c3b24';
      mid = '#36783b';
      light = '#70cf52';
      rim = '#d9ffa6';
      band = '#f576d1';
    }
  } else if (b.id === 'observatory') {
    // Depth VII Star-Glass Orreries: deep cosmic sapphire-glass spheres wrapped in antique astrolabe gold!
    dark = '#141b45';
    mid = '#2c3d82';
    light = '#668ce0';
    rim = '#d4f2ff';
    band = '#f0c451';
  } else if (b.id === 'throne') {
    // Obsidian & gilded funerary amphora
    dark = '#210e15';
    mid = '#451d28';
    light = '#783440';
    rim = '#e8c458';
    band = '#cfa03c';
  }

  // True 1:1 28x28 amphora / vessel profile
  const profile =
    variant === 0
      ? [
          { y: 5, halfW: 5 },
          { y: 6, halfW: 4 },
          { y: 7, halfW: 3 },
          { y: 8, halfW: 4 },
          { y: 9, halfW: 6 },
          { y: 10, halfW: 7 },
          { y: 11, halfW: 8 },
          { y: 12, halfW: 9 },
          { y: 13, halfW: 9 },
          { y: 14, halfW: 9 },
          { y: 15, halfW: 8 },
          { y: 16, halfW: 8 },
          { y: 17, halfW: 7 },
          { y: 18, halfW: 7 },
          { y: 19, halfW: 6 },
          { y: 20, halfW: 5 },
          { y: 21, halfW: 5 },
          { y: 22, halfW: 6 },
        ]
      : [
          { y: 7, halfW: 5 },
          { y: 8, halfW: 4 },
          { y: 9, halfW: 6 },
          { y: 10, halfW: 8 },
          { y: 11, halfW: 9 },
          { y: 12, halfW: 10 },
          { y: 13, halfW: 10 },
          { y: 14, halfW: 10 },
          { y: 15, halfW: 9 },
          { y: 16, halfW: 9 },
          { y: 17, halfW: 8 },
          { y: 18, halfW: 7 },
          { y: 19, halfW: 6 },
          { y: 20, halfW: 6 },
          { y: 21, halfW: 5 },
          { y: 22, halfW: 5 },
        ];

  const cx = 14;
  // Pass 1: Ink outline + Handles
  ctx.fillStyle = b.ink;
  for (const row of profile) {
    ctx.fillRect(cx - row.halfW - 1, row.y, row.halfW * 2 + 2, 1);
  }
  ctx.fillRect(cx - 6, profile[0].y - 1, 12, 1);
  ctx.fillRect(cx - 7, 23, 14, 1);
  if (variant === 0) {
    // Amphora ear handles
    ctx.fillRect(cx - 10, 9, 3, 5);
    ctx.fillRect(cx + 7, 9, 3, 5);
  }

  // Pass 2: Cylindrical pixel shading + decorative rim band
  for (const row of profile) {
    for (let dx = -row.halfW; dx < row.halfW; dx++) {
      const x = cx + dx;
      const t = (dx + row.halfW) / Math.max(1, row.halfW * 2 - 1);
      if (row.y === 12 || row.y === 13) {
        ctx.fillStyle = dx % 2 === 0 ? band : dark;
      } else if (t < 0.22) {
        ctx.fillStyle = rim;
      } else if (t < 0.48) {
        ctx.fillStyle = light;
      } else if (t < 0.76) {
        ctx.fillStyle = mid;
      } else {
        ctx.fillStyle = dark;
      }
      ctx.fillRect(x, row.y, 1, 1);
    }
  }
  // Open dark mouth at top rim
  ctx.fillStyle = b.ink;
  ctx.fillRect(cx - 3, profile[0].y, 6, 1);

  // Depth II Sunken Cisterns: pale ivory barnacle crusts & moss flecks on amphora belly!
  if (b.id === 'cisterns') {
    ctx.fillStyle = '#c4baa4';
    ctx.fillRect(cx - 5, 16, 3, 2);
    ctx.fillRect(cx + 3, 14, 3, 3);
    ctx.fillRect(cx - 1, 19, 3, 2);
    ctx.fillStyle = '#f2ecdc';
    ctx.fillRect(cx - 5, 16, 2, 1);
    ctx.fillRect(cx + 3, 14, 2, 1);
    ctx.fillRect(cx, 19, 1, 1);
    ctx.fillStyle = b.accentBright;
    ctx.fillRect(cx - 6, 11, 2, 2);
  }

  // Depth III Volatile Alchemy Flask cork stopper & gleaming liquid bubble highlight!
  if (b.id === 'crucible') {
    ctx.fillStyle = '#a87042';
    ctx.fillRect(cx - 2, profile[0].y - 2, 4, 2);
    ctx.fillStyle = '#e0b07b';
    ctx.fillRect(cx - 1, profile[0].y - 2, 2, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 4, 15, 2, 2);
    ctx.fillRect(cx + 3, 18, 1, 1);
  }

  // Depth IV Slag Crucible: brimming molten orange-gold lava glow spilling over top lip!
  if (b.id === 'forge') {
    ctx.fillStyle = '#ff5a1f';
    ctx.fillRect(cx - 4, profile[0].y - 1, 8, 2);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(cx - 2, profile[0].y - 1, 4, 1);
    ctx.fillStyle = '#ff6a1f';
    ctx.fillRect(cx + 2, profile[0].y + 1, 2, 4);
    ctx.fillStyle = '#ffd54f';
    ctx.fillRect(cx + 2, profile[0].y + 1, 1, 2);
  }

  // Depth V Frozen Reliquary: gleaming frozen gold tooth/relic & white crystal frost highlights inside!
  if (b.id === 'sanctum') {
    ctx.fillStyle = '#ffd54f';
    ctx.fillRect(cx - 2, 14, 4, 4);
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(cx - 1, 14, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 6, 11, 2, 4);
    ctx.fillRect(cx + 4, 16, 2, 2);
  }

  // Depth VI Glowing Spore Pod: luminous spore pores & pulsing bioluminescent cap rim!
  if (b.id === 'abyss') {
    ctx.fillStyle = variant === 0 ? '#a3ff57' : '#ff7de0';
    ctx.fillRect(cx - 4, 15, 2, 2);
    ctx.fillRect(cx + 2, 17, 2, 2);
    ctx.fillRect(cx - 1, 11, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 4, 15, 1, 1);
    ctx.fillRect(cx + 2, 17, 1, 1);
  }

  // Depth VII Star-Glass Orrery: brass meridian arc & sparkling starlight specks inside glass sphere!
  if (b.id === 'observatory') {
    ctx.fillStyle = '#ffe382';
    ctx.fillRect(cx - 1, 8, 2, 13);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 5, 11, 1, 1);
    ctx.fillRect(cx + 4, 15, 1, 1);
    ctx.fillRect(cx - 3, 17, 2, 1);
    ctx.fillStyle = '#9ce8ff';
    ctx.fillRect(cx + 3, 10, 2, 2);
  }

  return c;
}

function bakePillar(b: BiomePalette): HTMLCanvasElement {
  const c = makeCanvas(32, 40);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  // Ground shadow
  ctx.fillStyle = b.ink;
  ctx.fillRect(3, 34, 27, 5);

  // Plinth base (y = 29..36)
  ctx.fillStyle = b.ink;
  ctx.fillRect(3, 28, 26, 9);
  ctx.fillStyle = b.wallMid;
  ctx.fillRect(4, 29, 24, 7);
  ctx.fillStyle = b.wallTrim;
  ctx.fillRect(4, 29, 24, 2);
  ctx.fillStyle = b.wallDark;
  ctx.fillRect(4, 34, 24, 2);

  // Fluted cylindrical shaft (y = 10..28)
  ctx.fillStyle = b.ink;
  ctx.fillRect(6, 10, 20, 19);
  for (let x = 7; x < 25; x++) {
    const t = (x - 7) / 17;
    const isFlute = (x - 7) % 4 === 2;
    ctx.fillStyle = isFlute
      ? b.shadow
      : t < 0.22
        ? b.wallTrim
        : t < 0.5
          ? b.wallLight
          : t < 0.78
            ? b.wallMid
            : b.wallDark;
    ctx.fillRect(x, 10, 1, 19);
  }
  // Horizontal crack notch
  ctx.fillStyle = b.shadow;
  ctx.fillRect(7, 19, 10, 1);
  ctx.fillStyle = b.wallTrim;
  ctx.fillRect(8, 20, 8, 1);

  // Carved gothic capital (y = 2..10)
  ctx.fillStyle = b.ink;
  ctx.fillRect(2, 1, 28, 10);
  ctx.fillStyle = b.wallLight;
  ctx.fillRect(3, 2, 26, 8);
  ctx.fillStyle = b.wallTrim;
  ctx.fillRect(3, 2, 26, 2);
  ctx.fillStyle = b.wallDark;
  ctx.fillRect(5, 8, 22, 2);
  // Biome accent inlay across capital
  ctx.fillStyle = b.accentDark;
  ctx.fillRect(4, 5, 24, 2);
  ctx.fillStyle = b.accentMid;
  for (let x = 5; x < 27; x += 4) {
    ctx.fillRect(x, 5, 2, 2);
  }
  ctx.fillStyle = b.accentBright;
  ctx.fillRect(5, 5, 2, 1);
  ctx.fillRect(9, 5, 2, 1);

  return c;
}

function bakeSpikes(b: BiomePalette): HTMLCanvasElement[] {
  const frames: HTMLCanvasElement[] = [];
  for (let f = 0; f < 2; f++) {
    const c = makeCanvas(TILE_SIZE, TILE_SIZE);
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    // Recessed iron plate housing
    ctx.fillStyle = b.ink;
    ctx.fillRect(3, 3, 26, 26);
    ctx.fillStyle = b.shadow;
    ctx.fillRect(4, 4, 24, 24);
    ctx.fillStyle = b.wallDark;
    ctx.fillRect(5, 5, 22, 22);

    // 9 razor-sharp iron spikes (3x3 grid)
    for (let r = 0; r < 3; r++) {
      for (let col = 0; col < 3; col++) {
        const sx = 8 + col * 7;
        const sy = 8 + r * 7;
        // Hole recess
        ctx.fillStyle = b.ink;
        ctx.fillRect(sx - 2, sy + 2, 5, 2);
        // Steel blade
        ctx.fillStyle = '#4e5566';
        ctx.fillRect(sx - 1, sy, 3, 3);
        ctx.fillStyle = '#9aa6ba';
        ctx.fillRect(sx - 1, sy - 1, 2, 3);
        ctx.fillStyle = f === 1 && (r + col) % 2 === 0 ? '#ffffff' : '#dbe3f0';
        ctx.fillRect(sx, sy - 2, 1, 2);
        // Tiny dried blood speck on some tips
        if ((r + col) % 3 === 1) {
          ctx.fillStyle = '#9e262e';
          ctx.fillRect(sx, sy - 1, 1, 1);
        }
      }
    }
    frames.push(c);
  }
  return frames;
}

function bakePitTiles(b: BiomePalette): { pitWallTop: HTMLCanvasElement; pitDeep: HTMLCanvasElement } {
  const pitDeep = makeCanvas(TILE_SIZE, TILE_SIZE);
  const dctx = pitDeep.getContext('2d')!;
  dctx.fillStyle = b.pitBg;
  dctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
  // Very subtle dithered abyss depth specks
  dctx.fillStyle = b.shadow;
  for (let y = 0; y < TILE_SIZE; y += 2) {
    for (let x = 0; x < TILE_SIZE; x += 2) {
      if (pixelHash(x, y, b.level * 19) < 0.04) {
        dctx.fillRect(x, y, 1, 1);
      }
    }
  }

  const pitWallTop = makeCanvas(TILE_SIZE, TILE_SIZE);
  const tctx = pitWallTop.getContext('2d')!;
  tctx.fillStyle = b.pitBg;
  tctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);

  // Beveled stone overhang lip at top of chasm (y = 0..4)
  tctx.fillStyle = b.ink;
  tctx.fillRect(0, 0, TILE_SIZE, 1);
  tctx.fillStyle = b.pitLip;
  tctx.fillRect(0, 1, TILE_SIZE, 3);
  tctx.fillStyle = b.wallTrim;
  tctx.fillRect(0, 1, TILE_SIZE, 1);

  // Stratified descending cliff rock wall (y = 4..18) fading via Bayer dithering into pitch black!
  for (let y = 4; y < 22; y++) {
    const depth = (y - 4) / 18;
    for (let x = 0; x < TILE_SIZE; x++) {
      const brick = (y < 11 && x % 11 === 0) || (y >= 11 && (x + 5) % 11 === 0) || y === 11;
      if (brick && depth < 0.7) {
        tctx.fillStyle = b.ink;
        tctx.fillRect(x, y, 1, 1);
        continue;
      }
      if (bayerThreshold(x, y) > depth * 1.15) {
        tctx.fillStyle = depth < 0.35 ? b.pitWallDark : b.shadow;
        tctx.fillRect(x, y, 1, 1);
      }
    }
  }

  return { pitWallTop, pitDeep };
}

function bakeSconcesAndHalos(b: BiomePalette): { sconces: HTMLCanvasElement[]; torchHalos: HTMLCanvasElement[] } {
  const sconces: HTMLCanvasElement[] = [];
  for (let f = 0; f < 4; f++) {
    const c = makeCanvas(14, 18);
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    // Iron wall bracket & cup
    ctx.fillStyle = b.ink;
    ctx.fillRect(4, 10, 6, 8);
    ctx.fillRect(3, 9, 8, 3);
    ctx.fillStyle = '#4e4959';
    ctx.fillRect(5, 11, 4, 6);
    ctx.fillStyle = '#80788f';
    ctx.fillRect(4, 10, 6, 1);
    ctx.fillRect(5, 12, 1, 4);

    // 4-frame animated pixel flame with drifting ember spark!
    const sway = f === 1 ? -1 : f === 3 ? 1 : 0;
    ctx.fillStyle = b.torchOuter;
    ctx.fillRect(4, 5, 6, 5);
    ctx.fillRect(5 + sway, 3, 4, 3);
    ctx.fillStyle = b.torchMid;
    ctx.fillRect(5, 6, 4, 4);
    ctx.fillRect(6 + sway, 4, 2, 3);
    ctx.fillStyle = b.torchCore;
    ctx.fillRect(6, 7, 2, 2);
    // Tiny rising spark pixel
    ctx.fillStyle = f % 2 === 0 ? b.torchCore : b.torchMid;
    ctx.fillRect(6 + sway * 2, 1 + (f % 2), 1, 1);

    sconces.push(c);
  }

  // 3-Frame Stepped Bayer-Dithered Torchlight Halos (NO blurry Canvas radial gradient!)
  const torchHalos: HTMLCanvasElement[] = [];
  const size = 76;
  const half = size / 2;
  for (let f = 0; f < 3; f++) {
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d')!;
    const maxR = 31 + (f === 1 ? 2 : f === 2 ? -2 : 0);
    ctx.fillStyle = b.torchDither;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const d = Math.hypot(x - half, y - half) / maxR;
        if (d >= 1) continue;
        // Quantized dither intensity falloff -> crisp nostalgic 16-bit candlelight pools!
        const intensity = Math.pow(1 - d, 1.55) * 0.55;
        if (bayerThreshold(x, y) < intensity) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    torchHalos.push(c);
  }

  return { sconces, torchHalos };
}

function bakeClutter(b: BiomePalette): { clutter: HTMLCanvasElement[]; cornerDecor: HTMLCanvasElement } {
  const clutter: HTMLCanvasElement[] = [];

  // Clutter 0: Scattered tiny bones / puddle / forge cinders / alchemy rune depending on biome
  {
    const c = makeCanvas(16, 16);
    const ctx = c.getContext('2d')!;
    if (b.id === 'catacombs' || b.id === 'throne') {
      // Tiny weathered bone & skull fragment
      ctx.fillStyle = b.floorCrack;
      ctx.fillRect(3, 9, 8, 3);
      ctx.fillStyle = b.accentDark;
      ctx.fillRect(4, 10, 6, 1);
      ctx.fillStyle = b.accentMid;
      ctx.fillRect(3, 9, 2, 2);
      ctx.fillRect(9, 10, 2, 2);
      ctx.fillRect(10, 4, 4, 4);
      ctx.fillStyle = b.floorCrack;
      ctx.fillRect(11, 6, 1, 1);
      ctx.fillRect(13, 6, 1, 1);
    } else if (b.id === 'cisterns') {
      // Shallow reflective water puddle with crisp seafoam highlight
      ctx.fillStyle = b.shadow;
      ctx.fillRect(2, 6, 12, 6);
      ctx.fillRect(4, 5, 8, 8);
      ctx.fillStyle = b.wallLight;
      ctx.fillRect(4, 7, 7, 3);
      ctx.fillStyle = b.accentBright;
      ctx.fillRect(5, 7, 3, 1);
    } else if (b.id === 'forge') {
      // Smoldering coal & ember cinder cluster
      ctx.fillStyle = b.ink;
      ctx.fillRect(3, 7, 9, 5);
      ctx.fillStyle = '#47211a';
      ctx.fillRect(4, 8, 7, 3);
      ctx.fillStyle = '#ff6a1f';
      ctx.fillRect(5, 9, 2, 2);
      ctx.fillRect(9, 8, 2, 1);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(5, 9, 1, 1);
    } else if (b.id === 'sanctum') {
      // Scattered faceted frost-ice crystals
      ctx.fillStyle = '#3876a8';
      ctx.fillRect(4, 8, 5, 4);
      ctx.fillRect(10, 5, 3, 5);
      ctx.fillStyle = '#99f2ff';
      ctx.fillRect(5, 7, 3, 3);
      ctx.fillRect(10, 4, 2, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(5, 7, 1, 2);
      ctx.fillRect(10, 4, 1, 1);
    } else if (b.id === 'abyss') {
      // Glowing miniature bioluminescent mushroom cluster!
      ctx.fillStyle = '#52445e';
      ctx.fillRect(5, 10, 2, 3);
      ctx.fillRect(10, 8, 2, 4);
      ctx.fillStyle = '#d948a8';
      ctx.fillRect(3, 8, 6, 3);
      ctx.fillStyle = '#ff9ee5';
      ctx.fillRect(4, 8, 2, 1);
      ctx.fillStyle = '#73db48';
      ctx.fillRect(8, 6, 6, 3);
      ctx.fillStyle = '#e0ffab';
      ctx.fillRect(9, 6, 2, 1);
    } else if (b.id === 'observatory') {
      // Miniature fallen brass astrolabe arc & twinkling stardust shards!
      ctx.fillStyle = '#8c6520';
      ctx.fillRect(4, 6, 7, 5);
      ctx.fillStyle = b.floorA;
      ctx.fillRect(5, 7, 5, 3);
      ctx.fillStyle = '#ffe382';
      ctx.fillRect(4, 6, 4, 1);
      ctx.fillRect(10, 11, 2, 2);
      ctx.fillStyle = '#9ce8ff';
      ctx.fillRect(11, 4, 2, 2);
    } else {
      // Alchemical chalk rune glyph
      ctx.fillStyle = b.accentDark;
      ctx.fillRect(4, 7, 8, 1);
      ctx.fillRect(7, 4, 1, 8);
      ctx.fillStyle = b.accentMid;
      ctx.fillRect(5, 5, 1, 1);
      ctx.fillRect(10, 10, 1, 1);
    }
    clutter.push(c);
  }

  // Clutter 1: Stone rubble chips & pebbles
  {
    const c = makeCanvas(16, 16);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = b.floorCrack;
    ctx.fillRect(3, 8, 4, 3);
    ctx.fillRect(10, 11, 3, 2);
    ctx.fillRect(7, 4, 3, 2);
    ctx.fillStyle = b.wallMid;
    ctx.fillRect(3, 7, 3, 2);
    ctx.fillRect(10, 10, 2, 2);
    ctx.fillRect(7, 3, 2, 2);
    ctx.fillStyle = b.wallTrim;
    ctx.fillRect(3, 7, 1, 1);
    ctx.fillRect(10, 10, 1, 1);
    clutter.push(c);
  }

  // Clutter 2: Moss tuft / cracked bone / gilded tile medallion
  {
    const c = makeCanvas(16, 16);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = b.accentDark;
    ctx.fillRect(5, 6, 6, 4);
    ctx.fillStyle = b.accentMid;
    ctx.fillRect(6, 7, 4, 2);
    ctx.fillStyle = b.accentBright;
    ctx.fillRect(6, 7, 2, 1);
    clutter.push(c);
  }

  // Corner cobweb / hanging moss / forge soot decor (24x24, drawn in room corners)
  const cornerDecor = makeCanvas(24, 24);
  const wctx = cornerDecor.getContext('2d')!;
  if (b.id === 'cisterns') {
    // Lush turquoise-green corner moss mat
    for (let y = 0; y < 18; y++) {
      for (let x = 0; x < 18 - y; x++) {
        if (bayerThreshold(x, y) < 0.65) {
          wctx.fillStyle = x + y < 8 ? b.accentMid : b.accentDark;
          wctx.fillRect(x, y, 1, 1);
        }
      }
    }
  } else if (b.id === 'forge') {
    // Scorched iron ash drift with glowing corner ember specks
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16 - y; x++) {
        if (bayerThreshold(x, y) < 0.55) {
          wctx.fillStyle = x + y < 6 ? '#5e2414' : b.ink;
          wctx.fillRect(x, y, 1, 1);
        }
      }
    }
    wctx.fillStyle = '#ff7726';
    wctx.fillRect(3, 5, 2, 1);
    wctx.fillRect(6, 2, 1, 2);
  } else if (b.id === 'sanctum') {
    // Translucent frost rime & crystalline corner ice lacework!
    for (let y = 0; y < 18; y++) {
      for (let x = 0; x < 18 - y; x++) {
        if (bayerThreshold(x, y) < 0.62) {
          wctx.fillStyle = x + y < 7 ? '#a8f2ff' : '#4a8cb8';
          wctx.fillRect(x, y, 1, 1);
        }
      }
    }
    wctx.fillStyle = '#ffffff';
    wctx.fillRect(2, 2, 3, 1);
    wctx.fillRect(2, 2, 1, 3);
  } else if (b.id === 'abyss') {
    // Creeping fungal root mat with glowing magenta & chartreuse spore flecks!
    for (let y = 0; y < 18; y++) {
      for (let x = 0; x < 18 - y; x++) {
        if (bayerThreshold(x, y) < 0.6) {
          wctx.fillStyle = x + y < 7 ? '#5c265e' : '#2d3b2b';
          wctx.fillRect(x, y, 1, 1);
        }
      }
    }
    wctx.fillStyle = '#92f24b';
    wctx.fillRect(3, 4, 2, 2);
    wctx.fillRect(9, 2, 1, 2);
    wctx.fillStyle = '#f576d1';
    wctx.fillRect(2, 9, 2, 2);
  } else if (b.id === 'observatory') {
    // Gilded antique astrolabe quadrant filigree corner!
    wctx.fillStyle = '#8c6520';
    wctx.fillRect(0, 0, 16, 2);
    wctx.fillRect(0, 0, 2, 16);
    for (let a = 0; a <= 12; a++) {
      const ang = (a / 12) * (Math.PI / 2);
      wctx.fillStyle = a % 3 === 0 ? '#ffe382' : '#b8882e';
      wctx.fillRect(Math.round(Math.cos(ang) * 12), Math.round(Math.sin(ang) * 12), 1, 1);
    }
    wctx.fillStyle = '#9ce8ff';
    wctx.fillRect(3, 3, 2, 2);
    wctx.fillStyle = '#ffffff';
    wctx.fillRect(3, 3, 1, 1);
  } else {
    // Classic gothic pixel cobweb threads
    wctx.fillStyle = b.id === 'throne' ? b.accentDark : b.wallTrim;
    for (let i = 0; i < 20; i++) {
      wctx.fillRect(i, Math.floor(i * 0.35), 1, 1);
      wctx.fillRect(Math.floor(i * 0.35), i, 1, 1);
      wctx.fillRect(i, i, 1, 1);
    }
    // Curved web arcs
    for (let a = 0; a <= 12; a++) {
      const ang = (a / 12) * (Math.PI / 2);
      wctx.fillRect(Math.round(Math.cos(ang) * 8), Math.round(Math.sin(ang) * 8), 1, 1);
      wctx.fillRect(Math.round(Math.cos(ang) * 15), Math.round(Math.sin(ang) * 15), 1, 1);
    }
  }

  return { clutter, cornerDecor };
}

function bakeInteractiveHazards(b: BiomePalette): {
  toggleSpikes: BiomeTileset['toggleSpikes'];
  barrel: HTMLCanvasElement;
  turretIdle: HTMLCanvasElement;
  turretCharging: HTMLCanvasElement;
  sarcophagus: HTMLCanvasElement;
  sarcophagusRattle: HTMLCanvasElement;
  brazier: HTMLCanvasElement[];
  waterCurrent: BiomeTileset['waterCurrent'];
  slimeVent: BiomeTileset['slimeVent'];
  conduitPlate: BiomeTileset['conduitPlate'];
  lavaVent: BiomeTileset['lavaVent'];
  iceFloor: HTMLCanvasElement;
  prismPillar: HTMLCanvasElement;
  sporeBulb: HTMLCanvasElement[];
  mycelium: HTMLCanvasElement;
  warpSigil: HTMLCanvasElement[];
  astralBeacon: HTMLCanvasElement[];
  vigilancePillar: HTMLCanvasElement;
} {
  // 1. Retractable Floor Spikes (recessed plate, warning telegraph tips, full lethal spikes)
  const makeToggle = (state: 'recessed' | 'telegraph' | 'extended'): HTMLCanvasElement => {
    const c = makeCanvas(TILE_SIZE, TILE_SIZE);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = b.ink;
    ctx.fillRect(3, 3, 26, 26);
    ctx.fillStyle = b.shadow;
    ctx.fillRect(4, 4, 24, 24);
    ctx.fillStyle = b.wallDark;
    ctx.fillRect(5, 5, 22, 22);
    // Brass corner rivets signifying mechanical toggle plate
    ctx.fillStyle = '#a87d2e';
    ctx.fillRect(5, 5, 2, 2);
    ctx.fillRect(25, 5, 2, 2);
    ctx.fillRect(5, 25, 2, 2);
    ctx.fillRect(25, 25, 2, 2);

    for (let r = 0; r < 3; r++) {
      for (let col = 0; col < 3; col++) {
        const sx = 9 + col * 7;
        const sy = 9 + r * 7;
        ctx.fillStyle = b.ink;
        ctx.fillRect(sx - 2, sy + 1, 5, 3);
        if (state === 'telegraph') {
          ctx.fillStyle = '#ff9642';
          ctx.fillRect(sx - 1, sy, 3, 2);
          ctx.fillStyle = '#fff2b0';
          ctx.fillRect(sx, sy, 1, 1);
        } else if (state === 'extended') {
          ctx.fillStyle = '#525b6e';
          ctx.fillRect(sx - 1, sy - 1, 3, 4);
          ctx.fillStyle = '#a8b5cc';
          ctx.fillRect(sx - 1, sy - 2, 2, 4);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx, sy - 3, 1, 2);
        }
      }
    }
    return c;
  };

  // 2. Alchemical Powder Keg Barrel (28x30) — Banded oak/crimson barrel with danger sigil!
  const barrel = makeCanvas(28, 30);
  {
    const ctx = barrel.getContext('2d')!;
    ctx.fillStyle = b.ink;
    ctx.fillRect(5, 24, 18, 4);
    ctx.fillRect(4, 5, 20, 21);
    // Curved oak staves shaded top-left to right
    for (let x = 5; x < 23; x++) {
      const t = (x - 5) / 17;
      const seam = (x - 5) % 4 === 3;
      ctx.fillStyle = seam
        ? '#291512'
        : t < 0.25
          ? '#a85a3a'
          : t < 0.55
            ? '#7d3a28'
            : '#4d201a';
      ctx.fillRect(x, 6, 1, 19);
    }
    // Iron barrel hoops
    ctx.fillStyle = '#332f3d';
    ctx.fillRect(5, 9, 18, 2);
    ctx.fillRect(5, 20, 18, 2);
    ctx.fillStyle = '#7e778f';
    ctx.fillRect(5, 9, 12, 1);
    ctx.fillRect(5, 20, 12, 1);
    // Top lid rim
    ctx.fillStyle = '#8c4e32';
    ctx.fillRect(6, 5, 16, 3);
    ctx.fillStyle = '#c47d54';
    ctx.fillRect(7, 5, 10, 1);
    // Glowing Crimson/Amber Explosive Alchemy Sigil stamped on front!
    ctx.fillStyle = b.ink;
    ctx.fillRect(10, 12, 8, 7);
    ctx.fillStyle = '#ff4f33';
    ctx.fillRect(11, 13, 6, 5);
    ctx.fillStyle = '#ffe36e';
    ctx.fillRect(13, 14, 2, 3);
    ctx.fillRect(12, 15, 4, 1);
  }

  // 3. Carved Cursed Eye-Statue Turret (32x36) — Indestructible stony idol that fires magic orbs!
  const makeTurret = (charging: boolean): HTMLCanvasElement => {
    const c = makeCanvas(32, 36);
    const ctx = c.getContext('2d')!;
    // Ground shadow & pedestal plinth
    ctx.fillStyle = b.ink;
    ctx.fillRect(3, 29, 26, 6);
    ctx.fillRect(4, 22, 24, 10);
    ctx.fillStyle = b.wallMid;
    ctx.fillRect(5, 23, 22, 8);
    ctx.fillStyle = b.wallTrim;
    ctx.fillRect(5, 23, 22, 2);
    ctx.fillStyle = b.wallDark;
    ctx.fillRect(5, 29, 22, 2);

    // Carved grotesque stone beholder-idol head perched atop pedestal
    ctx.fillStyle = b.ink;
    ctx.fillRect(6, 4, 20, 19);
    ctx.fillRect(8, 2, 16, 22);
    ctx.fillStyle = b.wallLight;
    ctx.fillRect(8, 4, 16, 18);
    ctx.fillStyle = b.wallTrim;
    ctx.fillRect(8, 4, 14, 3);
    ctx.fillRect(7, 6, 4, 14);
    ctx.fillStyle = b.wallDark;
    ctx.fillRect(19, 6, 6, 16);

    // Recessed menacing carved eye socket!
    ctx.fillStyle = b.ink;
    ctx.fillRect(10, 10, 12, 8);
    ctx.fillStyle = charging ? '#ff3b4f' : '#571e2c';
    ctx.fillRect(11, 11, 10, 6);
    ctx.fillStyle = charging ? '#ffe680' : '#b83244';
    ctx.fillRect(13, 12, 6, 4);
    ctx.fillStyle = charging ? '#ffffff' : b.ink;
    ctx.fillRect(15, 13, 2, 2);
    return c;
  };

  // 4. Depth I Stone Crypt Sarcophagus (32x36) — Carved gothic casket with skull crest & rattle fissure!
  const makeSarcophagus = (rattling: boolean): HTMLCanvasElement => {
    const c = makeCanvas(32, 36);
    const ctx = c.getContext('2d')!;
    // Ground contact shadow
    ctx.fillStyle = b.ink;
    ctx.fillRect(3, 29, 26, 6);
    // Heavy carved granite coffin base
    ctx.fillRect(4, 9, 24, 23);
    ctx.fillRect(6, 6, 20, 27);
    ctx.fillStyle = b.wallDark;
    ctx.fillRect(5, 22, 22, 9);
    ctx.fillStyle = b.shadow;
    ctx.fillRect(5, 27, 22, 4);
    // Beveled angled coffin slab lid (top-left candlelight)
    ctx.fillStyle = b.wallMid;
    ctx.fillRect(6, 8, 20, 16);
    ctx.fillStyle = b.wallLight;
    ctx.fillRect(7, 8, 17, 13);
    ctx.fillStyle = b.wallTrim;
    ctx.fillRect(7, 8, 16, 2);
    ctx.fillRect(7, 8, 2, 13);
    // Recessed inner stone frame
    ctx.fillStyle = b.wallDark;
    ctx.fillRect(9, 11, 14, 9);
    ctx.fillStyle = b.wallMid;
    ctx.fillRect(10, 12, 12, 7);
    // Carved bone skull relief on lid
    ctx.fillStyle = b.accentBright;
    ctx.fillRect(13, 12, 6, 4);
    ctx.fillStyle = b.accentMid;
    ctx.fillRect(14, 16, 4, 2);
    ctx.fillStyle = b.ink;
    ctx.fillRect(14, 14, 1, 1);
    ctx.fillRect(17, 14, 1, 1);
    // Brass corner coffin clasps
    ctx.fillStyle = '#c4963b';
    ctx.fillRect(7, 10, 2, 2);
    ctx.fillRect(23, 10, 2, 2);
    ctx.fillRect(7, 20, 2, 2);
    ctx.fillRect(23, 20, 2, 2);

    if (rattling) {
      // Glowing eerie seam cracking open as skeleton awakens inside!
      ctx.fillStyle = b.ink;
      ctx.fillRect(6, 20, 20, 3);
      ctx.fillStyle = '#ff6b4a';
      ctx.fillRect(8, 21, 16, 1);
      ctx.fillStyle = '#fff0a8';
      ctx.fillRect(12, 21, 8, 1);
      // Glowing eyes inside lid skull
      ctx.fillStyle = '#ff4d5a';
      ctx.fillRect(14, 14, 1, 1);
      ctx.fillRect(17, 14, 1, 1);
    }
    return c;
  };

  // 5. Depth I Wrought-Iron Tallow Fire-Brazier (32x36, 3 animated flame frames!)
  const brazier: HTMLCanvasElement[] = [];
  for (let f = 0; f < 3; f++) {
    const c = makeCanvas(32, 36);
    const ctx = c.getContext('2d')!;
    const sway = f === 1 ? -1 : f === 2 ? 1 : 0;
    // Shadow & tripod iron feet
    ctx.fillStyle = b.ink;
    ctx.fillRect(6, 29, 20, 5);
    ctx.fillRect(8, 21, 4, 10);
    ctx.fillRect(20, 21, 4, 10);
    ctx.fillRect(14, 22, 4, 10);
    ctx.fillStyle = '#3b3547';
    ctx.fillRect(9, 22, 2, 8);
    ctx.fillRect(21, 22, 2, 8);
    ctx.fillRect(15, 23, 2, 8);
    // Wide iron fire basin
    ctx.fillStyle = b.ink;
    ctx.fillRect(5, 13, 22, 10);
    ctx.fillRect(7, 22, 18, 3);
    ctx.fillStyle = '#474054';
    ctx.fillRect(6, 14, 20, 8);
    ctx.fillStyle = '#7c748c';
    ctx.fillRect(6, 14, 16, 2);
    ctx.fillRect(7, 16, 3, 5);
    // Tarnished brass rim studs
    ctx.fillStyle = '#d4a64a';
    ctx.fillRect(8, 18, 2, 2);
    ctx.fillRect(15, 18, 2, 2);
    ctx.fillRect(22, 18, 2, 2);
    // Glowing coal bed + 3-frame dancing amber fire!
    ctx.fillStyle = '#ab2e1a';
    ctx.fillRect(8, 12, 16, 4);
    ctx.fillStyle = '#ff6a26';
    ctx.fillRect(9, 9, 14, 6);
    ctx.fillRect(11 + sway, 6, 10, 5);
    ctx.fillStyle = '#ffb838';
    ctx.fillRect(11, 10, 10, 4);
    ctx.fillRect(13 + sway, 7, 6, 5);
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(13, 11, 6, 3);
    ctx.fillRect(14 + sway, 9, 4, 3);
    // Rising spark pixel
    ctx.fillStyle = f === 0 ? '#fff5bd' : '#ff8c38';
    ctx.fillRect(15 + sway * 2, 3 + (f % 2), 2, 2);
    brazier.push(c);
  }

  // 6. Depth II Flooded Current Channels (4 cardinal directions x 4 animated ripple frames!)
  const makeWaterChannel = (dir: 'N' | 'S' | 'E' | 'W'): HTMLCanvasElement[] => {
    const frames: HTMLCanvasElement[] = [];
    const horiz = dir === 'E' || dir === 'W';
    const sign = dir === 'E' || dir === 'S' ? 1 : -1;

    for (let f = 0; f < 4; f++) {
      const c = makeCanvas(TILE_SIZE, TILE_SIZE);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;

      // Recessed stone sluice rim along sides perpendicular to current
      ctx.fillStyle = b.wallDark;
      ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = b.ink;
      if (horiz) {
        ctx.fillRect(0, 2, TILE_SIZE, 28);
      } else {
        ctx.fillRect(2, 0, 28, TILE_SIZE);
      }

      // Deep abyssal sea-teal water basin
      const x0 = horiz ? 0 : 3;
      const y0 = horiz ? 3 : 0;
      const w = horiz ? TILE_SIZE : 26;
      const h = horiz ? 26 : TILE_SIZE;
      ctx.fillStyle = '#123142';
      ctx.fillRect(x0, y0, w, h);

      // Mid-channel rushing current ribbon
      ctx.fillStyle = '#1d4d61';
      if (horiz) ctx.fillRect(0, 6, TILE_SIZE, 20);
      else ctx.fillRect(6, 0, 20, TILE_SIZE);

      // Subtle stone curb highlight on top/left lip
      ctx.fillStyle = b.wallLight;
      if (horiz) {
        ctx.fillRect(0, 1, TILE_SIZE, 1);
        ctx.fillStyle = b.accentDark;
        ctx.fillRect(4, 1, 7, 2);
        ctx.fillRect(20, 29, 8, 2);
      } else {
        ctx.fillRect(1, 0, 1, TILE_SIZE);
        ctx.fillStyle = b.accentDark;
        ctx.fillRect(1, 5, 2, 7);
        ctx.fillRect(29, 18, 2, 8);
      }

      // Animated scrolling water ripple streaks & crisp directional seafoam flow chevrons!
      const shift = (((f * 8 * sign) % 32) + 32) % 32;
      const drawWrappedPixel = (px: number, py: number, col: string) => {
        const wx = horiz ? ((px % TILE_SIZE) + TILE_SIZE) % TILE_SIZE : px;
        const wy = horiz ? py : ((py % TILE_SIZE) + TILE_SIZE) % TILE_SIZE;
        if (wx < x0 || wx >= x0 + w || wy < y0 || wy >= y0 + h) return;
        ctx.fillStyle = col;
        ctx.fillRect(wx, wy, 1, 1);
      };

      // Longitudinal translucent cyan flow streaks
      for (const lane of [8, 15, 22]) {
        const off = shift + (lane === 15 ? 4 : lane === 22 ? 12 : 0);
        for (let k = 0; k < 7; k++) {
          const col = k < 2 || k > 5 ? '#2d6e80' : '#58b3b8';
          if (horiz) drawWrappedPixel(off + k * sign, lane, col);
          else drawWrappedPixel(lane, off + k * sign, col);
        }
      }

      // Two unmistakably readable animated seafoam directional chevrons (`>` / `<` / `^` / `v`)!
      for (const base of [8, 24]) {
        const pos = base + shift;
        for (let arm = 0; arm <= 4; arm++) {
          const col = arm === 0 ? '#d6fff4' : arm <= 2 ? '#87f0d4' : '#42a3a6';
          if (horiz) {
            drawWrappedPixel(pos - arm * sign, 16 - arm, col);
            drawWrappedPixel(pos - arm * sign, 16 + arm, col);
            if (arm <= 2) {
              drawWrappedPixel(pos - (arm + 1) * sign, 16 - arm, '#327b87');
              drawWrappedPixel(pos - (arm + 1) * sign, 16 + arm, '#327b87');
            }
          } else {
            drawWrappedPixel(16 - arm, pos - arm * sign, col);
            drawWrappedPixel(16 + arm, pos - arm * sign, col);
            if (arm <= 2) {
              drawWrappedPixel(16 - arm, pos - (arm + 1) * sign, '#327b87');
              drawWrappedPixel(16 + arm, pos - (arm + 1) * sign, '#327b87');
            }
          }
        }
      }

      frames.push(c);
    }
    return frames;
  };

  // 7. Depth II Ooze Sewer Grate (`slime_vent` — idle, bubbling telegraph, erupting toxic ooze!)
  const makeSlimeVent = (state: 'idle' | 'bubbling' | 'erupting'): HTMLCanvasElement => {
    const c = makeCanvas(TILE_SIZE, TILE_SIZE);
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    // Heavy riveted rusted-iron octagonal sewer drain rim
    ctx.fillStyle = b.ink;
    ctx.fillRect(3, 3, 26, 26);
    ctx.fillStyle = '#333b42';
    ctx.fillRect(4, 4, 24, 24);
    ctx.fillStyle = '#5a666b';
    ctx.fillRect(4, 4, 24, 2);
    ctx.fillRect(4, 4, 2, 24);
    // Rust & verdigris corner bolts
    ctx.fillStyle = '#8c5338';
    ctx.fillRect(5, 5, 2, 2);
    ctx.fillRect(25, 5, 2, 2);
    ctx.fillRect(5, 25, 2, 2);
    ctx.fillRect(25, 25, 2, 2);

    // Dark recessed sump chamber beneath grate bars
    ctx.fillStyle = state === 'erupting' ? '#1c632b' : state === 'bubbling' ? '#144020' : '#091417';
    ctx.fillRect(7, 7, 18, 18);

    // Glowing toxic green sludge lurking underneath!
    ctx.fillStyle = state === 'erupting' ? '#58e867' : state === 'bubbling' ? '#36ad48' : '#174725';
    ctx.fillRect(8, 8, 16, 16);
    if (state !== 'idle') {
      ctx.fillStyle = state === 'erupting' ? '#c9ff8a' : '#85ff78';
      ctx.fillRect(10, 10, 5, 4);
      ctx.fillRect(17, 16, 5, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(11, 11, 2, 1);
      ctx.fillRect(18, 17, 2, 1);
    }

    // Iron sewer grate crossbars
    ctx.fillStyle = b.ink;
    for (const bx of [10, 15, 20]) ctx.fillRect(bx, 7, 2, 18);
    ctx.fillRect(7, 15, 18, 2);
    ctx.fillStyle = '#5c6469';
    for (const bx of [10, 15, 20]) ctx.fillRect(bx, 7, 1, 18);
    ctx.fillRect(7, 15, 18, 1);

    // Swelling bubbles breaking over the grate bars when bubbling/erupting!
    if (state === 'bubbling' || state === 'erupting') {
      const bubbleCol = state === 'erupting' ? '#7dff78' : '#4de05e';
      ctx.fillStyle = b.ink;
      ctx.fillRect(12, 11, 7, 7);
      ctx.fillStyle = bubbleCol;
      ctx.fillRect(13, 12, 5, 5);
      ctx.fillStyle = '#e8ffd4';
      ctx.fillRect(14, 13, 2, 2);
      if (state === 'erupting') {
        ctx.fillStyle = '#58e867';
        ctx.fillRect(5, 12, 4, 4);
        ctx.fillRect(22, 18, 5, 4);
        ctx.fillRect(14, 22, 5, 4);
        ctx.fillStyle = '#d4ff9c';
        ctx.fillRect(6, 13, 2, 1);
        ctx.fillRect(23, 19, 2, 1);
      }
    }
    return c;
  };

  // 8. Depth III Aether Conduit Floor Plate (`conduit_plate` — riveted copper coil node!)
  const makeConduitPlate = (state: 'idle' | 'charging' | 'active'): HTMLCanvasElement => {
    const c = makeCanvas(TILE_SIZE, TILE_SIZE);
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    // Octagonal tarnished copper base plate bolted to the indigo floor
    ctx.fillStyle = b.ink;
    ctx.fillRect(4, 4, 24, 24);
    ctx.fillRect(6, 2, 20, 28);
    ctx.fillRect(2, 6, 28, 20);
    ctx.fillStyle = '#5e3b2e';
    ctx.fillRect(5, 5, 22, 22);
    ctx.fillRect(7, 3, 18, 26);
    ctx.fillRect(3, 7, 26, 18);
    // Warm beveled tarnished copper rim highlights
    ctx.fillStyle = '#b5744a';
    ctx.fillRect(7, 4, 18, 2);
    ctx.fillRect(4, 7, 2, 18);
    ctx.fillStyle = '#f0bc84';
    ctx.fillRect(7, 4, 10, 1);
    ctx.fillRect(4, 7, 1, 10);
    // 4 Brass corner bolts
    ctx.fillStyle = '#ffd996';
    ctx.fillRect(6, 6, 2, 2);
    ctx.fillRect(24, 6, 2, 2);
    ctx.fillRect(6, 24, 2, 2);
    ctx.fillRect(24, 24, 2, 2);

    // Dark recessed inner coil socket + glowing aether capacitor core!
    ctx.fillStyle = b.ink;
    ctx.fillRect(9, 9, 14, 14);
    const ringCol = state === 'active' ? '#5ce1ff' : state === 'charging' ? '#ffca59' : '#264b5c';
    const coreCol = state === 'active' ? '#ffffff' : state === 'charging' ? '#fff3b8' : '#4a8ea3';
    ctx.fillStyle = ringCol;
    ctx.fillRect(10, 10, 12, 12);
    ctx.fillStyle = b.ink;
    ctx.fillRect(12, 12, 8, 8);
    ctx.fillStyle = ringCol;
    ctx.fillRect(13, 13, 6, 6);
    ctx.fillStyle = coreCol;
    ctx.fillRect(14, 14, 4, 4);

    // Radiating electric plasma spokes when charging or active!
    if (state !== 'idle') {
      ctx.fillStyle = coreCol;
      ctx.fillRect(15, 7, 2, 3);
      ctx.fillRect(15, 22, 2, 3);
      ctx.fillRect(7, 15, 3, 2);
      ctx.fillRect(22, 15, 3, 2);
    }
    return c;
  };

  // 9. Depth IV Volcanic Magma Vent (`lava_vent` — cracked obsidian fissure vent!)
  const makeLavaVent = (state: 'idle' | 'telegraph' | 'erupting'): HTMLCanvasElement => {
    const c = makeCanvas(TILE_SIZE, TILE_SIZE);
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    // Charred basalt volcanic vent rim
    ctx.fillStyle = b.ink;
    ctx.fillRect(4, 4, 24, 24);
    ctx.fillRect(6, 2, 20, 28);
    ctx.fillRect(2, 6, 28, 20);
    ctx.fillStyle = '#331d1b';
    ctx.fillRect(5, 5, 22, 22);
    ctx.fillStyle = '#5c362e';
    ctx.fillRect(6, 5, 18, 2);
    ctx.fillRect(5, 6, 2, 18);

    // Cross-fissure volcanic vent cracks radiating N/S/E/W (telegraphs cardinal + burst!)
    const outerCol = state === 'erupting' ? '#ff6a1f' : state === 'telegraph' ? '#ff8533' : '#6e1d10';
    const midCol = state === 'erupting' ? '#ffe066' : state === 'telegraph' ? '#ffd54f' : '#c93e14';
    const coreCol = state === 'erupting' ? '#ffffff' : state === 'telegraph' ? '#fff8cc' : '#ff7b29';

    ctx.fillStyle = b.ink;
    ctx.fillRect(12, 4, 8, 24);
    ctx.fillRect(4, 12, 24, 8);
    ctx.fillStyle = outerCol;
    ctx.fillRect(13, 5, 6, 22);
    ctx.fillRect(5, 13, 22, 6);
    ctx.fillStyle = midCol;
    ctx.fillRect(14, 7, 4, 18);
    ctx.fillRect(7, 14, 18, 4);
    ctx.fillStyle = coreCol;
    ctx.fillRect(14, 14, 4, 4);

    if (state !== 'idle') {
      // Glowing flare tips pointing in cardinal eruption directions!
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(15, 6, 2, 3);
      ctx.fillRect(15, 23, 2, 3);
      ctx.fillRect(6, 15, 3, 2);
      ctx.fillRect(23, 15, 3, 2);
    }
    return c;
  };

  return {
    toggleSpikes: {
      recessed: makeToggle('recessed'),
      telegraph: makeToggle('telegraph'),
      extended: makeToggle('extended'),
    },
    barrel,
    turretIdle: makeTurret(false),
    turretCharging: makeTurret(true),
    sarcophagus: makeSarcophagus(false),
    sarcophagusRattle: makeSarcophagus(true),
    brazier,
    waterCurrent: {
      N: makeWaterChannel('N'),
      S: makeWaterChannel('S'),
      E: makeWaterChannel('E'),
      W: makeWaterChannel('W'),
    },
    slimeVent: {
      idle: makeSlimeVent('idle'),
      bubbling: makeSlimeVent('bubbling'),
      erupting: makeSlimeVent('erupting'),
    },
    conduitPlate: {
      idle: makeConduitPlate('idle'),
      charging: makeConduitPlate('charging'),
      active: makeConduitPlate('active'),
    },
    lavaVent: {
      idle: makeLavaVent('idle'),
      telegraph: makeLavaVent('telegraph'),
      erupting: makeLavaVent('erupting'),
    },
    iceFloor: (() => {
      // 10. Depth V Glacial Ice Rink Floor (32x32 — glossy pale-cyan low-friction mirror ice!)
      const c = makeCanvas(TILE_SIZE, TILE_SIZE);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#3c7da6';
      ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = '#5aa7cc';
      ctx.fillRect(1, 1, TILE_SIZE - 2, TILE_SIZE - 2);
      // Bright frosted edge bevel
      ctx.fillStyle = '#a8f2ff';
      ctx.fillRect(1, 1, TILE_SIZE - 2, 1);
      ctx.fillRect(1, 1, 1, TILE_SIZE - 2);
      ctx.fillStyle = '#265678';
      ctx.fillRect(1, TILE_SIZE - 1, TILE_SIZE - 1, 1);
      ctx.fillRect(TILE_SIZE - 1, 1, 1, TILE_SIZE - 1);
      // Glossy diagonal crystal mirror reflection streaks!
      ctx.fillStyle = '#99f0ff';
      for (let i = 0; i < 18; i++) {
        ctx.fillRect(4 + i, 22 - i, 3, 1);
      }
      for (let i = 0; i < 10; i++) {
        ctx.fillRect(16 + i, 26 - i, 2, 1);
      }
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 7; i++) {
        ctx.fillRect(7 + i, 19 - i, 2, 1);
      }
      ctx.fillRect(21, 21, 2, 1);
      return c;
    })(),
    prismPillar: (() => {
      // 11. Depth V Frost Prism Pillar (32x40 — towering faceted crystal monolith that reflects ALL projectiles!)
      const c = makeCanvas(32, 40);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;

      // Ground contact shadow & octagonal frosted plinth base
      ctx.fillStyle = b.ink;
      ctx.fillRect(3, 33, 26, 6);
      ctx.fillRect(4, 27, 24, 9);
      ctx.fillStyle = '#294d70';
      ctx.fillRect(5, 28, 22, 7);
      ctx.fillStyle = '#7ac6e8';
      ctx.fillRect(5, 28, 22, 2);

      // Towering Diamond-Cut Translucent Frost Prism Crystal Obelisk (y = 2..30)!
      const prof: [number, number][] = [
        [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [8, 8], [9, 9],
        [10, 9], [11, 9], [12, 9], [13, 9], [14, 9], [15, 9], [16, 9],
        [17, 9], [18, 9], [19, 9], [20, 9], [21, 9], [22, 9], [23, 9],
        [24, 9], [25, 9], [26, 9], [27, 9], [28, 9],
      ];
      ctx.fillStyle = b.ink;
      for (const [y, hw] of prof) {
        ctx.fillRect(16 - hw - 1, y, hw * 2 + 2, 1);
      }
      ctx.fillRect(14, 1, 4, 1);
      // Multi-faceted crystalline shading (blazing white-cyan left facet, gleaming azure center, deep sapphire right)
      for (const [y, hw] of prof) {
        for (let dx = -hw; dx < hw; dx++) {
          const x = 16 + dx;
          const t = (dx + hw) / Math.max(1, hw * 2 - 1);
          if (dx === -1 || dx === 2) ctx.fillStyle = '#e8ffff';
          else if (t < 0.28) ctx.fillStyle = '#b8f7ff';
          else if (t < 0.56) ctx.fillStyle = '#62ccf0';
          else if (t < 0.8) ctx.fillStyle = '#2f82b8';
          else ctx.fillStyle = '#1b4a7a';
          ctx.fillRect(x, y, 1, 1);
        }
      }
      // Prismatic sparkle core glint
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(11, 12, 3, 6);
      ctx.fillRect(15, 5, 2, 4);
      ctx.fillRect(19, 19, 2, 3);
      return c;
    })(),
    sporeBulb: [0, 1].map((frame) => {
      // 12. Depth VI Volatile Spore Bulb (28x30 — pulsating neon-magenta/chartreuse fungal gas sac!)
      const c = makeCanvas(28, 30);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      const swell = frame === 1 ? 1 : 0;

      // Ground root shadow & moss tendrils
      ctx.fillStyle = b.ink;
      ctx.fillRect(4, 24, 20, 4);
      ctx.fillStyle = '#334d2c';
      ctx.fillRect(5, 23, 18, 3);
      ctx.fillStyle = '#5a8042';
      ctx.fillRect(7, 23, 14, 2);

      // Thick mossy fungal stalk holding the taut glowing gas sac
      ctx.fillStyle = b.ink;
      ctx.fillRect(10, 19, 8, 6);
      ctx.fillStyle = '#473152';
      ctx.fillRect(11, 19, 6, 5);
      ctx.fillStyle = '#735382';
      ctx.fillRect(12, 19, 2, 5);

      // Swollen bulbous translucent magenta-chartreuse volatile spore sac!
      const cx = 14;
      const cy = 12 - swell;
      const rx = 9 + swell;
      const ry = 8 + swell;
      for (let y = 1; y < 23; y++) {
        for (let x = 2; x < 26; x++) {
          const dx = (x - cx) / rx;
          const dy = (y - cy) / ry;
          const d = dx * dx + dy * dy;
          if (d <= 1.24 && d > 0.96) {
            ctx.fillStyle = b.ink;
            ctx.fillRect(x, y, 1, 1);
          } else if (d <= 0.96) {
            const lit = -dx * 0.5 - dy * 0.6 + (1 - d) * 0.5;
            if (lit > 0.68) ctx.fillStyle = frame === 1 ? '#f2ffbf' : '#ffd1f4';
            else if (lit > 0.35) ctx.fillStyle = frame === 1 ? '#b2ff59' : '#f576d1';
            else if (lit > -0.02) ctx.fillStyle = '#c43b99';
            else ctx.fillStyle = '#6b1c54';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      // Glowing chartreuse internal toxic gas pustules bulging under thin membrane!
      ctx.fillStyle = '#a3ff57';
      ctx.fillRect(9, 10 - swell, 4, 3);
      ctx.fillRect(15, 13 - swell, 4, 3);
      ctx.fillRect(12, 6 - swell, 3, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(10, 10 - swell, 2, 1);
      ctx.fillRect(16, 13 - swell, 1, 1);
      return c;
    }),
    mycelium: (() => {
      // 13. Depth VI Creeping Mycelium Mat (32x32 — living purple-chartreuse root carpet that heals monsters!)
      const c = makeCanvas(TILE_SIZE, TILE_SIZE);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;

      // Dark organic fungal mat base with jagged root edges
      ctx.fillStyle = '#1e1029';
      ctx.fillRect(1, 1, TILE_SIZE - 2, TILE_SIZE - 2);
      ctx.fillStyle = '#381a4a';
      ctx.fillRect(2, 2, TILE_SIZE - 4, TILE_SIZE - 4);

      // Intertwined living violet-magenta & chartreuse mycelium root-filaments
      for (let y = 2; y < TILE_SIZE - 2; y++) {
        for (let x = 2; x < TILE_SIZE - 2; x++) {
          const wave = Math.sin(x * 0.45 + y * 0.25) + Math.cos(y * 0.5 - x * 0.2);
          if (wave > 0.85) {
            ctx.fillStyle = '#6e2c7d';
            ctx.fillRect(x, y, 1, 1);
          } else if (wave < -0.95) {
            ctx.fillStyle = '#2c5e31';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      // Bright glowing chartreuse vitality-veins & tiny magenta fungal buds!
      ctx.fillStyle = '#82e84f';
      ctx.fillRect(6, 7, 6, 1);
      ctx.fillRect(11, 8, 1, 6);
      ctx.fillRect(12, 13, 8, 1);
      ctx.fillRect(19, 14, 1, 7);
      ctx.fillRect(10, 22, 9, 1);
      ctx.fillStyle = '#e0ff9c';
      ctx.fillRect(11, 13, 2, 1);
      ctx.fillRect(19, 14, 1, 2);
      ctx.fillStyle = '#f576d1';
      ctx.fillRect(6, 6, 2, 2);
      ctx.fillRect(22, 9, 2, 2);
      ctx.fillRect(8, 22, 2, 2);
      ctx.fillRect(23, 23, 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(6, 6, 1, 1);
      ctx.fillRect(22, 9, 1, 1);
      return c;
    })(),
    warpSigil: [0, 1].map((frame) => {
      // 14. Depth VII Paired Warp Sigil Floor Portal (32x32 — glowing blue-gold celestial arcane circle!)
      const c = makeCanvas(TILE_SIZE, TILE_SIZE);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;

      // Dark cosmic portal abyss core
      for (let y = 2; y < 30; y++) {
        for (let x = 2; x < 30; x++) {
          const d = Math.hypot(x - 16, y - 16);
          if (d <= 13.5 && d >= 11.2) {
            ctx.fillStyle = (Math.floor(x + y + frame) % 3 === 0) ? '#ffe382' : '#b8882e';
            ctx.fillRect(x, y, 1, 1);
          } else if (d < 11.2 && d >= 8.4) {
            ctx.fillStyle = frame === 0 ? '#3a78c4' : '#63b8ff';
            ctx.fillRect(x, y, 1, 1);
          } else if (d < 8.4 && d >= 4.2) {
            ctx.fillStyle = '#182459';
            ctx.fillRect(x, y, 1, 1);
          } else if (d < 4.2) {
            ctx.fillStyle = frame === 1 ? '#ffffff' : '#9ce8ff';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      // 4 Rotating golden compass glyph ticks around portal rim
      ctx.fillStyle = '#fff5bd';
      if (frame === 0) {
        ctx.fillRect(15, 2, 2, 4);
        ctx.fillRect(15, 26, 2, 4);
        ctx.fillRect(2, 15, 4, 2);
        ctx.fillRect(26, 15, 4, 2);
      } else {
        ctx.fillRect(6, 6, 3, 3);
        ctx.fillRect(23, 6, 3, 3);
        ctx.fillRect(6, 23, 3, 3);
        ctx.fillRect(23, 23, 3, 3);
      }
      return c;
    }),
    astralBeacon: [0, 1].map((frame) => {
      // 15. Depth VII Astral Relay Beacon (32x40 — floating brass crystal pillar pulsing golden shock-rings!)
      const c = makeCanvas(32, 40);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      const lev = frame === 1 ? -1 : 0;

      // Ground shadow & octagonal marble/brass plinth
      ctx.fillStyle = b.ink;
      ctx.fillRect(4, 32, 24, 6);
      ctx.fillRect(6, 26, 20, 9);
      ctx.fillStyle = '#263059';
      ctx.fillRect(7, 27, 18, 7);
      ctx.fillStyle = '#d9a838';
      ctx.fillRect(7, 27, 18, 2);
      ctx.fillStyle = '#ffe382';
      ctx.fillRect(10, 27, 12, 1);

      // Twin antique brass semicircular astrolabe cradle arms holding the crystal!
      ctx.fillStyle = b.ink;
      ctx.fillRect(7, 11 + lev, 4, 15);
      ctx.fillRect(21, 11 + lev, 4, 15);
      ctx.fillStyle = '#b8882e';
      ctx.fillRect(8, 12 + lev, 2, 13);
      ctx.fillRect(22, 12 + lev, 2, 13);
      ctx.fillStyle = '#ffe382';
      ctx.fillRect(8, 12 + lev, 1, 7);
      ctx.fillRect(22, 12 + lev, 1, 7);

      // Levitating glowing celestial diamond crystal core!
      const pts: [number, number][] = [
        [4, 1], [5, 2], [6, 3], [7, 4], [8, 5], [9, 6], [10, 6], [11, 6],
        [12, 6], [13, 6], [14, 5], [15, 4], [16, 3], [17, 2], [18, 1],
      ];
      ctx.fillStyle = b.ink;
      for (const [py, hw] of pts) {
        ctx.fillRect(16 - hw - 1, py + 3 + lev, hw * 2 + 2, 1);
      }
      for (const [py, hw] of pts) {
        for (let dx = -hw; dx < hw; dx++) {
          ctx.fillStyle =
            frame === 1 && Math.abs(dx) <= 2
              ? '#ffffff'
              : dx < 0
                ? '#ffe382'
                : '#9ce8ff';
          ctx.fillRect(16 + dx, py + 3 + lev, 1, 1);
        }
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(15, 11 + lev, 2, 4);
      return c;
    }),
    vigilancePillar: (() => {
      // 16. Depth VIII Imperial Vigilance Obelisk (32x40 — obsidian-and-gold monolith crowned by blazing ruby eye!)
      const c = makeCanvas(32, 40);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;

      // Ground contact shadow & stepped imperial plinth (themed to Beholder's Throne palette!)
      ctx.fillStyle = b.ink;
      ctx.fillRect(3, 33, 26, 6);
      ctx.fillRect(4, 27, 24, 9);
      ctx.fillStyle = b.wallDark;
      ctx.fillRect(5, 28, 22, 7);
      ctx.fillStyle = b.accentMid;
      ctx.fillRect(5, 28, 22, 2);

      // Tapered obsidian obelisk spire with gilded trim ribs
      const prof: [number, number][] = [
        [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 8], [9, 8],
        [10, 8], [11, 8], [12, 8], [13, 8], [14, 8], [15, 8], [16, 8],
        [17, 9], [18, 9], [19, 9], [20, 9], [21, 9], [22, 9], [23, 9],
        [24, 9], [25, 9], [26, 9], [27, 9],
      ];
      ctx.fillStyle = b.ink;
      for (const [py, hw] of prof) {
        ctx.fillRect(16 - hw - 1, py, hw * 2 + 2, 1);
      }
      ctx.fillRect(13, 1, 6, 1);
      for (const [py, hw] of prof) {
        for (let dx = -hw; dx < hw; dx++) {
          const t = (dx + hw) / Math.max(1, hw * 2 - 1);
          if (dx === -hw || dx === hw - 1) ctx.fillStyle = b.accentMid;
          else if (t < 0.3) ctx.fillStyle = b.wallLight;
          else if (t < 0.65) ctx.fillStyle = b.wallDark;
          else ctx.fillStyle = b.shadow;
          ctx.fillRect(16 + dx, py, 1, 1);
        }
      }
      // Crowned eye bezel & blazing vigilance sensor eye!
      ctx.fillStyle = b.accentBright;
      ctx.fillRect(10, 9, 12, 9);
      ctx.fillStyle = b.ink;
      ctx.fillRect(11, 10, 10, 7);
      ctx.fillStyle = b.clothMid ?? b.torchOuter;
      ctx.fillRect(12, 11, 8, 5);
      ctx.fillStyle = b.eyeGlow ?? b.torchMid;
      ctx.fillRect(13, 12, 6, 3);
      ctx.fillStyle = b.torchCore;
      ctx.fillRect(15, 12, 2, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(15, 12, 1, 1);
      // Imperial chevron on shaft
      ctx.fillStyle = b.accentBright;
      ctx.fillRect(14, 21, 4, 2);
      ctx.fillRect(15, 23, 2, 3);
      return c;
    })(),
  };
}

const tilesetCache = new Map<string, BiomeTileset>();

export function getBiomeTileset(
  level: number,
  variantId?: BeholderVariantId,
  secretFloorId?: SecretFloorId,
): BiomeTileset {
  const idx = Math.min(BIOMES.length, Math.max(1, level));
  const cacheKey = secretFloorId
    ? `secret_${secretFloorId}`
    : idx === BIOMES.length && variantId
      ? `${idx}_${variantId}`
      : String(idx);
  const cached = tilesetCache.get(cacheKey);
  if (cached) return cached;

  const biome = getBiome(idx, variantId, secretFloorId);
  const floorTiles = [0, 1, 2, 3, 4, 5].map((v) => bakeFloorTile(biome, v));
  const wallFrame = bakeWallFrame(biome);
  const rocks = [0, 1, 2].map((v) => bakeRockVariant(biome, v, false));
  const crackedRock = bakeRockVariant(biome, 0, true);
  const urns = [0, 1].map((v) => bakeUrnVariant(biome, v));
  const pillar = bakePillar(biome);
  const spikes = bakeSpikes(biome);
  const hazards = bakeInteractiveHazards(biome);
  const { pitWallTop, pitDeep } = bakePitTiles(biome);
  const { sconces, torchHalos } = bakeSconcesAndHalos(biome);
  const { clutter, cornerDecor } = bakeClutter(biome);

  const built: BiomeTileset = {
    level: idx,
    wallFrame,
    floorTiles,
    rocks,
    crackedRock,
    urns,
    pillar,
    spikes,
    ...hazards,
    pitWallTop,
    pitDeep,
    sconces,
    torchHalos,
    clutter,
    cornerDecor,
  };
  tilesetCache.set(cacheKey, built);
  return built;
}
