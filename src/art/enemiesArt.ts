import { registerBestiaryV3Sprites } from './bestiaryV3Art';
import { bayerThreshold } from './tileset';

const INK = '#0b0812';

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function bake(rows: string[], pal: Record<string, string>): HTMLCanvasElement {
  const h = rows.length;
  const w = rows[0].length;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const col = pal[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

function drawOutlineAroundOpaque(c: HTMLCanvasElement, outlineColor = INK): void {
  const w = c.width;
  const h = c.height;
  const ctx = c.getContext('2d')!;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    mask[i] = d[i * 4 + 3] > 20 ? 1 : 0;
  }
  ctx.fillStyle = outlineColor;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x]) continue;
      const adj =
        (x > 0 && mask[y * w + (x - 1)]) ||
        (x < w - 1 && mask[y * w + (x + 1)]) ||
        (y > 0 && mask[(y - 1) * w + x]) ||
        (y < h - 1 && mask[(y + 1) * w + x]);
      if (adj) ctx.fillRect(x, y, 1, 1);
    }
  }
}

function fillShadedEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  ramp: [string, string, string, string], // [darkest, mid, light, highlight]
  ditherStrength = 0.2,
): void {
  const x0 = Math.floor(cx - rx - 1);
  const x1 = Math.ceil(cx + rx + 1);
  const y0 = Math.floor(cy - ry - 1);
  const y1 = Math.ceil(cy + ry + 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      // Top-left candlelight dot product
      const lit = -nx * 0.55 - ny * 0.65 + (1 - d) * 0.45;
      const bt = bayerThreshold(x, y) * ditherStrength;
      if (lit > 0.66 + bt) ctx.fillStyle = ramp[3];
      else if (lit > 0.34 + bt) ctx.fillStyle = ramp[2];
      else if (lit > -0.05 + bt) ctx.fillStyle = ramp[1];
      else ctx.fillStyle = ramp[0];
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

export interface EnemySpriteAtlas {
  regular: Record<string, HTMLCanvasElement[]>;
  // Extra specialized states (e.g. unshielded Mirror Zealot / Glacier Sentinel)
  knightBroken: HTMLCanvasElement[];
  glacierBroken: HTMLCanvasElement[];
  bosses: {
    boss_ossuary: HTMLCanvasElement[];
    boss_matriarch: HTMLCanvasElement[];
    boss_malakor: HTMLCanvasElement[];
    boss_ignis: HTMLCanvasElement[];
    boss_velora: HTMLCanvasElement[];
    boss_xylos: HTMLCanvasElement[];
    boss_astraeos: HTMLCanvasElement[];
    boss_xanathos_flesh: HTMLCanvasElement[];
    boss_xanathos_skull: HTMLCanvasElement[];
    boss_aldric: HTMLCanvasElement[];
    boss_xyrath: HTMLCanvasElement[];
  };
}

function buildRegularEnemies(): {
  regular: Record<string, HTMLCanvasElement[]>;
  knightBroken: HTMLCanvasElement[];
  glacierBroken: HTMLCanvasElement[];
} {
  const regular: Record<string, HTMLCanvasElement[]> = {};

  // 1. SKELETAL CRAWLER (20x20, 4-frame skittering articulated limbs)
  const skelPal = { K: INK, h: '#f5eedc', b: '#d9ceb8', s: '#968b78', d: '#574e45', e: '#ff523b', y: '#ffd566' };
  const makeCrawler = (legShift: number, jawOpen: boolean): HTMLCanvasElement => {
    const c = makeCanvas(20, 20);
    const ctx = c.getContext('2d')!;
    // Skull cranium
    fillShadedEllipse(ctx, 10, 6, 5.2, 4.2, [skelPal.d, skelPal.s, skelPal.b, skelPal.h], 0.12);
    // Cheekbones & Jaw
    ctx.fillStyle = skelPal.b;
    ctx.fillRect(7, 9, 6, jawOpen ? 3 : 2);
    ctx.fillStyle = INK;
    ctx.fillRect(7, 6, 2, 2);
    ctx.fillRect(11, 6, 2, 2);
    // Blazing ember pinpoint sockets
    ctx.fillStyle = skelPal.e;
    ctx.fillRect(7, 6, 2, 1);
    ctx.fillRect(11, 6, 2, 1);
    ctx.fillStyle = skelPal.y;
    ctx.fillRect(8, 6, 1, 1);
    ctx.fillRect(11, 6, 1, 1);
    // Nose cavity & teeth
    ctx.fillStyle = INK;
    ctx.fillRect(9, 8, 2, 1);
    ctx.fillRect(8, 10, 1, 1);
    ctx.fillRect(10, 10, 1, 1);
    ctx.fillRect(12, 10, 1, 1);

    // Hunched Spine & Ribcage
    ctx.fillStyle = skelPal.s;
    ctx.fillRect(7, 12, 6, 4);
    ctx.fillStyle = skelPal.h;
    ctx.fillRect(7, 12, 2, 1);
    ctx.fillRect(11, 12, 2, 1);
    ctx.fillRect(7, 14, 2, 1);
    ctx.fillRect(11, 14, 2, 1);
    ctx.fillStyle = skelPal.b;
    ctx.fillRect(9, 11, 2, 5);

    // 4 Articulated skittering bone limbs
    const a = legShift % 2 === 0 ? 0 : 2;
    const b = legShift % 2 === 0 ? 2 : 0;
    ctx.fillStyle = skelPal.b;
    // Upper arms
    ctx.fillRect(3, 10 + a, 4, 2);
    ctx.fillRect(2, 12 + a, 2, 3);
    ctx.fillRect(13, 10 + b, 4, 2);
    ctx.fillRect(16, 12 + b, 2, 3);
    // Lower clawed legs
    ctx.fillStyle = skelPal.s;
    ctx.fillRect(5, 15 + b, 2, 3);
    ctx.fillRect(13, 15 + a, 2, 3);
    ctx.fillStyle = skelPal.h;
    ctx.fillRect(3, 10 + a, 2, 1);
    ctx.fillRect(15, 10 + b, 2, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.crawler = [
    makeCrawler(0, false),
    makeCrawler(1, true),
    makeCrawler(2, false),
    makeCrawler(3, false),
  ];

  // 2. HOODED CULTIST (22x24, 3 frames: walk A, walk B, casting staff-flare!)
  const makeCultist = (step: number, casting: boolean): HTMLCanvasElement => {
    const c = makeCanvas(22, 24);
    const ctx = c.getContext('2d')!;
    const bob = step === 1 ? -1 : 0;

    // Cloak & tattered robe hem
    fillShadedEllipse(ctx, 10, 16 + bob, 6.2, 6.5, ['#1a1326', '#2c203d', '#45335e', '#634d80'], 0.16);
    // Robe hem tatters
    ctx.fillStyle = '#1a1326';
    ctx.fillRect(4, 20, 12, 2);
    ctx.fillStyle = '#2c203d';
    ctx.fillRect(5 + (step % 2), 21, 3, 2);
    ctx.fillRect(10, 21, 3, 2);
    ctx.fillRect(14 - (step % 2), 21, 2, 2);

    // Ornate tarnished gold occult talisman across chest
    ctx.fillStyle = '#a87d2e';
    ctx.fillRect(9, 12 + bob, 2, 5);
    ctx.fillRect(7, 13 + bob, 6, 1);
    ctx.fillStyle = '#f2cc66';
    ctx.fillRect(9, 13 + bob, 2, 2);

    // Deep pointed monk cowl hood
    fillShadedEllipse(ctx, 10, 7 + bob, 4.8, 5.0, ['#1a1326', '#332447', '#4e3969', '#70568f'], 0.12);
    ctx.fillStyle = '#4e3969';
    ctx.fillRect(9, 2 + bob, 2, 2);
    // Abyssal void face under hood + twin blazing crimson eyes
    ctx.fillStyle = '#09050f';
    ctx.fillRect(7, 6 + bob, 6, 4);
    ctx.fillStyle = casting ? '#ff99a6' : '#ff3849';
    ctx.fillRect(8, 7 + bob, 1, 2);
    ctx.fillRect(11, 7 + bob, 1, 2);
    if (casting) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(8, 7 + bob, 1, 1);
      ctx.fillRect(11, 7 + bob, 1, 1);
    }

    // Crooked iron occult censer-staff on right side
    const staffY = casting ? 2 : 5 + bob;
    ctx.fillStyle = '#5c4636';
    ctx.fillRect(17, staffY + 4, 2, 16 - (casting ? 2 : 0));
    ctx.fillStyle = '#9e7c58';
    ctx.fillRect(17, staffY + 4, 1, 14);
    // Glowing orb head on staff
    ctx.fillStyle = casting ? '#ff4d88' : '#9c36cc';
    ctx.fillRect(16, staffY, 4, 4);
    ctx.fillStyle = casting ? '#ffffff' : '#e6a8ff';
    ctx.fillRect(17, staffY + 1, 2, 2);
    if (casting) {
      ctx.fillStyle = '#ffd1e3';
      ctx.fillRect(15, staffY + 1, 1, 2);
      ctx.fillRect(20, staffY + 1, 1, 2);
      ctx.fillRect(17, staffY - 1, 2, 1);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.cultist = [makeCultist(0, false), makeCultist(1, false), makeCultist(0, true)];

  // 3. ACID SLIME (22x18, 4-frame translucent squish with trapped miniature skull inside!)
  const makeSlime = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(22, 18);
    const ctx = c.getContext('2d')!;
    const rx = frame === 1 ? 9.5 : frame === 3 ? 7.8 : 8.6;
    const ry = frame === 1 ? 5.6 : frame === 3 ? 7.2 : 6.4;
    const cy = 16 - ry;

    // Translucent layered slime dome
    fillShadedEllipse(ctx, 11, cy, rx, ry, ['#124722', '#268c3d', '#4bd95c', '#a8ff78'], 0.22);
    // Flat wet puddle base
    ctx.fillStyle = '#124722';
    ctx.fillRect(Math.round(11 - rx), 14, Math.round(rx * 2), 2);

    // Sunken tiny skull bobbing inside the gelatinous slime!
    const skY = Math.round(cy + (frame % 2 === 0 ? 0 : 1));
    ctx.fillStyle = '#c4d9a8';
    ctx.fillRect(12, skY - 2, 4, 4);
    ctx.fillStyle = '#194d26';
    ctx.fillRect(13, skY, 1, 1);
    ctx.fillRect(15, skY, 1, 1);

    // Two glossy expressive slime eyes + glossy specular gleam
    ctx.fillStyle = '#092110';
    ctx.fillRect(7, Math.round(cy - 1), 2, 3);
    ctx.fillRect(10, Math.round(cy - 1), 2, 3);
    ctx.fillStyle = '#f2ffdb';
    ctx.fillRect(6, Math.round(cy - ry + 2), 3, 2);
    ctx.fillRect(7, Math.round(cy - 1), 1, 1);
    ctx.fillRect(10, Math.round(cy - 1), 1, 1);

    // Rising internal bubble pixel
    ctx.fillStyle = '#d4ffad';
    ctx.fillRect(14, Math.round(cy + 2 - frame), 2, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.slime = [makeSlime(0), makeSlime(1), makeSlime(2), makeSlime(3)];

  // 4. CRYPT BAT (22x16, 4-frame fluid flapping wings)
  const makeBat = (wingPhase: number): HTMLCanvasElement => {
    const c = makeCanvas(22, 16);
    const ctx = c.getContext('2d')!;
    const bodyY = wingPhase === 0 ? 8 : wingPhase === 2 ? 6 : 7;

    // Leathery notched wings
    const wy = wingPhase === 0 ? 2 : wingPhase === 1 ? 6 : wingPhase === 2 ? 10 : 7;
    const drawWing = (sign: number) => {
      ctx.fillStyle = '#291f3b';
      for (let i = 1; i <= 7; i++) {
        const px = 11 + sign * (2 + i);
        const span = Math.max(2, 5 - Math.floor(i * 0.4));
        const py = Math.round(bodyY + (wy - bodyY) * (i / 6));
        ctx.fillRect(px, py - 1, 1, span);
        if (i === 2 || i === 5) {
          ctx.fillStyle = '#5c497a';
          ctx.fillRect(px, py - 1, 1, 1);
          ctx.fillStyle = '#291f3b';
        }
      }
    };
    drawWing(-1);
    drawWing(1);

    // Furry bat torso & pointed ears
    fillShadedEllipse(ctx, 11, bodyY, 3.2, 3.6, ['#1e162e', '#3c2e54', '#5c497a', '#7e69a1'], 0.1);
    ctx.fillStyle = '#3c2e54';
    ctx.fillRect(8, bodyY - 5, 2, 3);
    ctx.fillRect(12, bodyY - 5, 2, 3);
    // Glowing crimson eyes & tiny ivory fangs
    ctx.fillStyle = '#ff4a42';
    ctx.fillRect(9, bodyY - 1, 1, 1);
    ctx.fillRect(12, bodyY - 1, 1, 1);
    ctx.fillStyle = '#f5eedc';
    ctx.fillRect(10, bodyY + 1, 1, 1);
    ctx.fillRect(11, bodyY + 1, 1, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.bat = [makeBat(0), makeBat(1), makeBat(2), makeBat(3)];

  // 4b. BONE ARCHER (22x24, 3 frames: walk A, walk B, bow drawn aiming!)
  const makeBoneArcher = (step: number, aiming: boolean): HTMLCanvasElement => {
    const c = makeCanvas(22, 24);
    const ctx = c.getContext('2d')!;
    const bob = step === 1 ? -1 : 0;

    // Tattered twilight-plum archer cloak & tunic
    ctx.fillStyle = '#251c33';
    ctx.fillRect(5, 11 + bob, 10, 9);
    ctx.fillStyle = '#3b2d4f';
    ctx.fillRect(6, 11 + bob, 7, 8);
    // Rib bones peeking through tattered cloak front
    ctx.fillStyle = '#d9ceb8';
    ctx.fillRect(8, 13 + bob, 4, 1);
    ctx.fillRect(8, 15 + bob, 4, 1);
    // Striding skeletal legs
    const lOff = step === 1 ? 1 : 0;
    ctx.fillStyle = '#cfc3ab';
    ctx.fillRect(7, 19 + lOff, 2, 4 - lOff);
    ctx.fillRect(11, 20 - lOff, 2, 3 + lOff);

    // Hooded skeletal skull with blazing crimson-amber sharpshooter eyes
    fillShadedEllipse(ctx, 10, 7 + bob, 4.6, 4.8, ['#1d1629', '#342747', '#503d69', '#6e578c'], 0.12);
    ctx.fillStyle = '#ebe1cc';
    ctx.fillRect(7, 5 + bob, 6, 5);
    ctx.fillStyle = '#9e927d';
    ctx.fillRect(8, 9 + bob, 4, 2);
    ctx.fillStyle = INK;
    ctx.fillRect(8, 6 + bob, 2, 2);
    ctx.fillRect(11, 6 + bob, 2, 2);
    ctx.fillStyle = aiming ? '#ff4252' : '#ff9938';
    ctx.fillRect(8, 6 + bob, 1, 1);
    ctx.fillRect(11, 6 + bob, 1, 1);

    // Quiver peeking over left shoulder
    ctx.fillStyle = '#6e4930';
    ctx.fillRect(4, 7 + bob, 2, 6);
    ctx.fillStyle = '#f5eedc';
    ctx.fillRect(3, 5 + bob, 1, 2);
    ctx.fillRect(5, 5 + bob, 1, 2);

    // Curved pale-bone recurve bow held on right side!
    const bowX = aiming ? 16 : 15;
    ctx.fillStyle = '#d9ceb8';
    ctx.fillRect(bowX, 6 + bob, 2, 3);
    ctx.fillRect(bowX + 1, 9 + bob, 2, 6);
    ctx.fillRect(bowX, 15 + bob, 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bowX + 1, 9 + bob, 1, 5);
    // Taut bowstring
    ctx.fillStyle = '#9e927d';
    ctx.fillRect(bowX - (aiming ? 2 : 1), 8 + bob, 1, 8);
    // Nocked glowing bone arrow when aiming!
    if (aiming) {
      ctx.fillStyle = '#fff3d6';
      ctx.fillRect(bowX - 3, 11 + bob, 7, 1);
      ctx.fillStyle = '#ff4d5a';
      ctx.fillRect(bowX + 3, 10 + bob, 2, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bowX + 4, 11 + bob, 1, 1);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.bone_archer = [makeBoneArcher(0, false), makeBoneArcher(1, false), makeBoneArcher(0, true)];

  // 4c. GRAVE LANTERN WISP (20x22, 3 frames: bobbing crypt lantern housing flickering soul-fire!)
  const makeGraveWisp = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(20, 22);
    const ctx = c.getContext('2d')!;
    const sway = frame === 1 ? -1 : frame === 2 ? 1 : 0;

    // Trailing ethereal ghostly wisp tail underneath lantern
    ctx.fillStyle = '#3c8f8a';
    ctx.fillRect(8 + sway, 16, 4, 3);
    ctx.fillStyle = '#73f0d0';
    ctx.fillRect(9 - sway, 18, 2, 3);
    ctx.fillStyle = '#ffe580';
    ctx.fillRect(9 + sway, 17, 2, 1);

    // Top iron ring & Gothic lantern roof spire
    ctx.fillStyle = '#6c657a';
    ctx.fillRect(8, 2, 4, 2);
    ctx.fillStyle = '#3b3447';
    ctx.fillRect(6, 4, 8, 3);
    ctx.fillStyle = '#857d96';
    ctx.fillRect(7, 4, 6, 1);

    // Glowing lantern glass chamber housing living golden-teal soul flame!
    ctx.fillStyle = '#d48224';
    ctx.fillRect(6, 7, 8, 8);
    ctx.fillStyle = frame === 1 ? '#ffe678' : '#ffb838';
    ctx.fillRect(7, 8, 6, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(8 + (sway > 0 ? 1 : 0), 9, 3, 4);
    // Tiny haunted spirit eyes flickering inside flame
    ctx.fillStyle = INK;
    ctx.fillRect(8, 10, 1, 2);
    ctx.fillRect(11, 10, 1, 2);

    // Iron vertical cage bars & bottom plinth
    ctx.fillStyle = '#2d2738';
    ctx.fillRect(5, 7, 2, 8);
    ctx.fillRect(13, 7, 2, 8);
    ctx.fillRect(6, 15, 8, 2);
    ctx.fillStyle = '#7c748c';
    ctx.fillRect(5, 7, 1, 7);
    ctx.fillRect(7, 15, 6, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.grave_wisp = [makeGraveWisp(0), makeGraveWisp(1), makeGraveWisp(2)];

  // 4d. MIRE LURKER (24x20, 3 frames: cistern salamander waddle A, waddle B, open-jaw venom breach!)
  const makeMireLurker = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 20);
    const ctx = c.getContext('2d')!;
    const lunging = frame === 2;
    const step = frame === 1 ? 1 : 0;

    // Swished webbed amphibian tail curving behind right
    ctx.fillStyle = '#1b4032';
    ctx.fillRect(17, 12 + (step ? -1 : 0), 5, 4);
    ctx.fillStyle = '#3b7a5e';
    ctx.fillRect(18, 12 + (step ? -1 : 0), 3, 2);
    ctx.fillStyle = '#7bd1a2';
    ctx.fillRect(19, 11 + (step ? -1 : 0), 2, 1);

    // Bloated mossy cistern salamander torso
    fillShadedEllipse(ctx, 11, lunging ? 11 : 12, 7.6, lunging ? 5.8 : 5.2, ['#16362b', '#2f6b53', '#5ba87f', '#a6ebad'], 0.2);

    // Verdigris dorsal moss ridge spots
    ctx.fillStyle = '#a8ff8c';
    ctx.fillRect(8, 8, 2, 2);
    ctx.fillRect(12, 7, 2, 2);
    ctx.fillRect(15, 9, 2, 2);

    // Webbed clawed amphibian feet
    ctx.fillStyle = '#245240';
    ctx.fillRect(4 + step, 15, 4, 3);
    ctx.fillRect(13 - step, 15, 4, 3);
    ctx.fillStyle = '#7bd1a2';
    ctx.fillRect(4 + step, 15, 2, 1);
    ctx.fillRect(14 - step, 15, 2, 1);

    // Wide toad-salamander head + frilled cheek gills!
    fillShadedEllipse(ctx, 9, lunging ? 7 : 8, 6.2, 4.4, ['#1b4032', '#3a7d60', '#6ebd8c', '#c2f7be'], 0.14);
    // Frilled sea-coral side gills
    ctx.fillStyle = '#3ca882';
    ctx.fillRect(2, 7, 2, 3);
    ctx.fillRect(15, 7, 2, 3);
    ctx.fillStyle = '#8ef5c8';
    ctx.fillRect(2, 7, 1, 2);
    ctx.fillRect(16, 7, 1, 2);

    // Bulbous golden-amber slit eyes perched on top of snout
    ctx.fillStyle = INK;
    ctx.fillRect(5, 3, 4, 4);
    ctx.fillRect(10, 3, 4, 4);
    ctx.fillStyle = lunging ? '#ffeb78' : '#f2b830';
    ctx.fillRect(6, 4, 2, 2);
    ctx.fillRect(11, 4, 2, 2);
    ctx.fillStyle = INK;
    ctx.fillRect(7, 4, 1, 2);
    ctx.fillRect(12, 4, 1, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6, 4, 1, 1);
    ctx.fillRect(11, 4, 1, 1);

    // Wide gaping dripping-venom maw!
    if (lunging) {
      ctx.fillStyle = '#180c1c';
      ctx.fillRect(4, 9, 10, 5);
      ctx.fillStyle = '#6ef57e';
      ctx.fillRect(5, 11, 8, 2);
      ctx.fillStyle = '#e8ffd4';
      ctx.fillRect(7, 11, 4, 1);
      // Ivory amphibian fangs
      ctx.fillStyle = '#f5eedc';
      ctx.fillRect(5, 9, 1, 2);
      ctx.fillRect(12, 9, 1, 2);
    } else {
      ctx.fillStyle = '#142922';
      ctx.fillRect(5, 10, 8, 2);
      ctx.fillStyle = '#6ef57e';
      ctx.fillRect(6, 11, 2, 1);
      ctx.fillRect(11, 11, 1, 1);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.mire_lurker = [makeMireLurker(0), makeMireLurker(1), makeMireLurker(2)];

  // 4e. BARNACLE SHELLBACK (24x24, 3 frames: heavy armored crawl A, crawl B, retracted spiked shell spin!)
  const makeShellback = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 24);
    const ctx = c.getContext('2d')!;
    const shelled = frame === 2;
    const step = frame === 1 ? 1 : 0;

    if (shelled) {
      // Retracted Spiked Barnacle Shell Sphere (heavy armor ricochet mode!)
      fillShadedEllipse(ctx, 12, 12, 8.8, 8.6, ['#16262e', '#2e515e', '#58848f', '#a6d6d2'], 0.22);
      // Concentric shell plating ridge & seafoam sheen
      ctx.fillStyle = '#1c333d';
      ctx.fillRect(6, 11, 12, 2);
      ctx.fillStyle = '#d4fff5';
      ctx.fillRect(8, 7, 5, 2);
      // 8 Radiating ivory barnacle spikes around circumference!
      const spikes: [number, number][] = [
        [11, 1], [11, 21], [1, 11], [21, 11],
        [4, 4], [18, 4], [4, 18], [18, 18],
      ];
      for (const [sx, sy] of spikes) {
        ctx.fillStyle = '#c4baa4';
        ctx.fillRect(sx, sy, 2, 2);
        ctx.fillStyle = '#fff9eb';
        ctx.fillRect(sx, sy, 1, 1);
      }
      // Barnacle cluster crater on dome
      ctx.fillStyle = '#dbd1bc';
      ctx.fillRect(13, 8, 4, 4);
      ctx.fillStyle = '#243a42';
      ctx.fillRect(14, 9, 2, 2);
      ctx.fillStyle = '#7be6b4';
      ctx.fillRect(7, 14, 3, 2);

      drawOutlineAroundOpaque(c);
      return c;
    }

    const bob = step ? -1 : 0;
    // Heavy crustacean underside & walking claw legs
    ctx.fillStyle = '#263840';
    ctx.fillRect(4, 17 + step, 3, 4);
    ctx.fillRect(9, 18 - step, 3, 4);
    ctx.fillRect(13, 18 + step, 3, 4);
    ctx.fillRect(17, 17 - step, 3, 4);

    // Towering domed armored barnacle carapace shell!
    fillShadedEllipse(ctx, 12, 11 + bob, 9.2, 7.6, ['#16262e', '#2e515e', '#58848f', '#a6d6d2'], 0.2);
    // Jagged upper carapace spines & encrusted ivory barnacles
    ctx.fillStyle = '#e6dcc5';
    ctx.fillRect(7, 3 + bob, 2, 3);
    ctx.fillRect(11, 2 + bob, 2, 4);
    ctx.fillRect(15, 3 + bob, 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(7, 3 + bob, 1, 2);
    ctx.fillRect(11, 2 + bob, 1, 2);
    ctx.fillRect(15, 3 + bob, 1, 2);
    // Encrusted side barnacles + verdigris moss patch
    ctx.fillStyle = '#d9cfb8';
    ctx.fillRect(15, 9 + bob, 4, 3);
    ctx.fillStyle = '#22363d';
    ctx.fillRect(16, 10 + bob, 2, 1);
    ctx.fillStyle = '#5be09b';
    ctx.fillRect(6, 8 + bob, 3, 3);
    ctx.fillStyle = '#a8ffbe';
    ctx.fillRect(7, 8 + bob, 1, 2);

    // Recessed shadowed brow slit + fierce coral-orange crustacean eyes
    ctx.fillStyle = '#0c1317';
    ctx.fillRect(6, 14 + bob, 12, 4);
    ctx.fillStyle = '#ff6b4a';
    ctx.fillRect(8, 15 + bob, 2, 2);
    ctx.fillRect(14, 15 + bob, 2, 2);
    ctx.fillStyle = '#fff0b8';
    ctx.fillRect(8, 15 + bob, 1, 1);
    ctx.fillRect(14, 15 + bob, 1, 1);

    // Heavy front pincer claws flanking face!
    ctx.fillStyle = '#8c3b32';
    ctx.fillRect(2, 13 + step, 4, 5);
    ctx.fillRect(18, 13 - step, 4, 5);
    ctx.fillStyle = '#db6c56';
    ctx.fillRect(2, 13 + step, 3, 2);
    ctx.fillRect(19, 13 - step, 3, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.shellback = [makeShellback(0), makeShellback(1), makeShellback(2)];

  // 4f. FLASK ALCHEMIST (22x24, 3 frames: hunched scuttle A, B, hoisting glowing volatile flask!)
  const makeAlchemist = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(22, 24);
    const ctx = c.getContext('2d')!;
    const throwing = frame === 2;
    const step = frame === 1 ? 1 : 0;
    const bob = step ? -1 : 0;

    // Stained indigo-plum apothecary lab coat + brass buckle belt
    fillShadedEllipse(ctx, 10, 15 + bob, 6.2, 6.2, ['#1b1129', '#35224d', '#543973', '#7a589c'], 0.16);
    // Leather apron & potion vial bandolier
    ctx.fillStyle = '#4f2c1f';
    ctx.fillRect(6, 13 + bob, 8, 7);
    ctx.fillStyle = '#8c5338';
    ctx.fillRect(7, 13 + bob, 6, 1);
    ctx.fillStyle = '#ff8833';
    ctx.fillRect(7, 15 + bob, 2, 2);
    ctx.fillStyle = '#58f26c';
    ctx.fillRect(11, 15 + bob, 2, 2);
    // Scurrying buckled boots
    ctx.fillStyle = '#24182e';
    ctx.fillRect(6 + step, 20, 3, 3);
    ctx.fillRect(12 - step, 20, 3, 3);

    // Hunched hooded gremlin head + asymmetrical brass magnifying goggles!
    fillShadedEllipse(ctx, 10, 7 + bob, 4.8, 4.4, ['#1b1129', '#382552', '#5b407d', '#8462ad'], 0.12);
    ctx.fillStyle = '#2e2236';
    ctx.fillRect(6, 6 + bob, 8, 4);
    // Oversized brass goggle rims
    ctx.fillStyle = '#d49a52';
    ctx.fillRect(5, 5 + bob, 5, 5);
    ctx.fillRect(11, 6 + bob, 4, 4);
    // Glowing cyan/lime alchemist lenses
    ctx.fillStyle = throwing ? '#ffae42' : '#5ce1ff';
    ctx.fillRect(6, 6 + bob, 3, 3);
    ctx.fillRect(12, 7 + bob, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6, 6 + bob, 1, 1);
    ctx.fillRect(12, 7 + bob, 1, 1);

    // Hoisted Bubbling Volatile Alchemy Jug in right hand!
    const fy = throwing ? 2 : 10 + bob;
    const fx = throwing ? 15 : 15;
    ctx.fillStyle = '#dba06b';
    ctx.fillRect(fx + 1, fy, 2, 2);
    ctx.fillStyle = throwing ? '#ff5c24' : '#2ea846';
    ctx.fillRect(fx, fy + 2, 5, 5);
    ctx.fillStyle = throwing ? '#ffe066' : '#8cff78';
    ctx.fillRect(fx + 1, fy + 3, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(fx + 1, fy + 3, 1, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.alchemist = [makeAlchemist(0), makeAlchemist(1), makeAlchemist(2)];

  // 4g. BRASS AUTOMATON (24x26, 3 frames: heavy clockwork march A, B, blazing cyan chest-laser aperture!)
  const makeAutomaton = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 26);
    const ctx = c.getContext('2d')!;
    const firing = frame === 2;
    const step = frame === 1 ? 1 : 0;
    const bob = step ? -1 : 0;

    // Articulated riveted iron-brass piston legs
    ctx.fillStyle = '#472d22';
    ctx.fillRect(6, 18 + step, 4, 6 - step);
    ctx.fillRect(14, 19 - step, 4, 5 + step);
    ctx.fillStyle = '#a86e44';
    ctx.fillRect(7, 19 + step, 2, 4 - step);
    ctx.fillRect(15, 19 - step, 2, 4);

    // Broad riveted copper-brass clockwork torso chassis!
    ctx.fillStyle = '#4a2c20';
    ctx.fillRect(4, 8 + bob, 16, 11);
    ctx.fillStyle = '#8c5636';
    ctx.fillRect(5, 9 + bob, 14, 9);
    ctx.fillStyle = '#d49559';
    ctx.fillRect(5, 9 + bob, 12, 3);
    ctx.fillRect(5, 9 + bob, 3, 8);
    // Corner rivets
    ctx.fillStyle = '#ffe2a8';
    ctx.fillRect(6, 10 + bob, 1, 1);
    ctx.fillRect(17, 10 + bob, 1, 1);
    ctx.fillRect(6, 16 + bob, 1, 1);
    ctx.fillRect(17, 16 + bob, 1, 1);

    // Massive steam-vent copper shoulder pauldrons & piston gauntlets
    ctx.fillStyle = '#73442b';
    ctx.fillRect(1, 9 + bob, 4, 8);
    ctx.fillRect(19, 9 + bob, 4, 8);
    ctx.fillStyle = '#dba06b';
    ctx.fillRect(2, 9 + bob, 2, 4);
    ctx.fillRect(20, 9 + bob, 2, 4);
    // Exhaust pipe stubs above shoulders
    ctx.fillStyle = '#635c6b';
    ctx.fillRect(3, 5 + bob, 2, 4);
    ctx.fillRect(19, 5 + bob, 2, 4);

    // Glowing Cyan Aether-Lens Chest Core (expands blazing white when firing chest laser!)
    ctx.fillStyle = INK;
    ctx.fillRect(8, 11 + bob, 8, 6);
    ctx.fillStyle = firing ? '#8cf5ff' : '#268fa8';
    ctx.fillRect(9, 12 + bob, 6, 4);
    ctx.fillStyle = firing ? '#ffffff' : '#6cf0ff';
    ctx.fillRect(10, 12 + bob, 4, 3);
    if (firing) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(7, 13 + bob, 10, 2);
    }

    // Domed brass cyclops automaton helm
    fillShadedEllipse(ctx, 12, 5 + bob, 4.6, 3.8, ['#4a2c20', '#8c5636', '#d49559', '#ffe0a3'], 0.12);
    ctx.fillStyle = INK;
    ctx.fillRect(9, 4 + bob, 6, 3);
    ctx.fillStyle = firing ? '#ffffff' : '#5ce1ff';
    ctx.fillRect(10, 5 + bob, 4, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.automaton = [makeAutomaton(0), makeAutomaton(1), makeAutomaton(2)];

  // 4h. CLOCKWORK OCULUS DRONE (20x20, 4 frames: Malakor's orbiting gyroscopic brass surgical eye!)
  const makeOculusDrone = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(20, 20);
    const ctx = c.getContext('2d')!;
    const pulse = frame % 2 === 1;

    // 4 fluttering brass clockwork wing-vanes / gyroscopic arms
    const vaneOff = frame === 1 ? -1 : frame === 3 ? 1 : 0;
    ctx.fillStyle = '#b5744a';
    ctx.fillRect(2, 8 + vaneOff, 4, 3);
    ctx.fillRect(14, 8 - vaneOff, 4, 3);
    ctx.fillRect(8 + vaneOff, 2, 3, 4);
    ctx.fillRect(8 - vaneOff, 14, 3, 4);
    ctx.fillStyle = '#f0c482';
    ctx.fillRect(2, 8 + vaneOff, 2, 1);
    ctx.fillRect(15, 8 - vaneOff, 2, 1);

    // Riveted brass spherical camera housing
    fillShadedEllipse(ctx, 10, 10, 5.8, 5.8, ['#472c20', '#8c5536', '#d49559', '#ffe2a8'], 0.14);
    // Glowing cyan surgical lens iris in center!
    ctx.fillStyle = INK;
    ctx.fillRect(7, 7, 6, 6);
    ctx.fillStyle = pulse ? '#7af0ff' : '#2da2bd';
    ctx.fillRect(8, 8, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(9, 9, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.oculus_drone = [makeOculusDrone(0), makeOculusDrone(1), makeOculusDrone(2), makeOculusDrone(3)];

  // 4i. CINDER GARGOYLE (24x20, 4 frames: winged volcanic obsidian & ember swooper!)
  const makeCinderGargoyle = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 20);
    const ctx = c.getContext('2d')!;
    const wy = frame === 0 ? 3 : frame === 1 ? 7 : frame === 2 ? 12 : 8;
    const by = frame === 2 ? 7 : 9;

    // Jagged obsidian bat-wings laced with glowing magma veins!
    const drawWing = (sign: number) => {
      for (let i = 1; i <= 8; i++) {
        const px = 12 + sign * (2 + i);
        const py = Math.round(by + (wy - by) * (i / 6));
        const span = Math.max(2, 6 - Math.floor(i * 0.4));
        ctx.fillStyle = '#2b191b';
        ctx.fillRect(px, py - 1, 1, span);
        ctx.fillStyle = i % 3 === 0 ? '#ff6a1f' : '#573330';
        ctx.fillRect(px, py, 1, 1);
      }
    };
    drawWing(-1);
    drawWing(1);

    // Chiseled volcanic stone gargoyle torso & horned head
    fillShadedEllipse(ctx, 12, by + 1, 4.4, 5.0, ['#1c1012', '#3d2424', '#693d37', '#9e6252'], 0.14);
    // Glowing molten chest crack
    ctx.fillStyle = '#ff6a1f';
    ctx.fillRect(11, by + 1, 2, 3);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(11, by + 2, 1, 1);
    // Curved devil horns
    ctx.fillStyle = '#693d37';
    ctx.fillRect(8, by - 6, 2, 3);
    ctx.fillRect(14, by - 6, 2, 3);
    ctx.fillStyle = '#ff9c38';
    ctx.fillRect(8, by - 6, 1, 1);
    ctx.fillRect(15, by - 6, 1, 1);
    // Blazing ember eyes
    ctx.fillStyle = '#ff521f';
    ctx.fillRect(9, by - 2, 2, 2);
    ctx.fillRect(13, by - 2, 2, 2);
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(10, by - 2, 1, 1);
    ctx.fillRect(13, by - 2, 1, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.cinder_gargoyle = [
    makeCinderGargoyle(0),
    makeCinderGargoyle(1),
    makeCinderGargoyle(2),
    makeCinderGargoyle(3),
  ];

  // 4j. SLAG JUGGERNAUT (26x26, 3 frames: hulking molten-core obsidian boulder golem!)
  const makeSlagJuggernaut = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 26);
    const ctx = c.getContext('2d')!;
    const stomp = frame === 2;
    const step = frame === 1 ? 1 : 0;
    const bob = stomp ? 1 : step ? -1 : 0;

    // Massive volcanic boulder feet
    ctx.fillStyle = '#2b1918';
    ctx.fillRect(5, 20 + step, 6, 5 - step);
    ctx.fillRect(15, 21 - step, 6, 4 + step);
    ctx.fillStyle = '#ff6a1f';
    ctx.fillRect(7, 22, 2, 1);
    ctx.fillRect(17, 22, 2, 1);

    // Towering craggy obsidian torso split by incandescent molten magma core!
    fillShadedEllipse(ctx, 13, 13 + bob, 9.6, 8.8, ['#170c0d', '#331e1d', '#5c3630', '#8c5646'], 0.22);
    // Glowing white-orange magma core fissure across chest
    ctx.fillStyle = '#cc320e';
    ctx.fillRect(8, 10 + bob, 10, 7);
    ctx.fillStyle = '#ff6a1f';
    ctx.fillRect(9, 11 + bob, 8, 5);
    ctx.fillStyle = stomp ? '#ffffff' : '#ffe066';
    ctx.fillRect(11, 12 + bob, 4, 3);
    // Stone plating ridges crossing the glowing furnace belly
    ctx.fillStyle = '#331e1d';
    ctx.fillRect(8, 13 + bob, 3, 2);
    ctx.fillRect(15, 13 + bob, 3, 2);

    // Hulking molten rock fists flanking body
    ctx.fillStyle = '#472925';
    ctx.fillRect(1, 11 + bob, 5, 8);
    ctx.fillRect(20, 11 + bob, 5, 8);
    ctx.fillStyle = '#ff7b29';
    ctx.fillRect(2, 15 + bob, 3, 3);
    ctx.fillRect(21, 15 + bob, 3, 3);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(3, 16 + bob, 1, 2);
    ctx.fillRect(22, 16 + bob, 1, 2);

    // Crowned obsidian brow & fiery twin furnace slits
    ctx.fillStyle = '#241414';
    ctx.fillRect(8, 5 + bob, 10, 5);
    ctx.fillStyle = '#ff4f1f';
    ctx.fillRect(9, 6 + bob, 3, 2);
    ctx.fillRect(14, 6 + bob, 3, 2);
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(10, 6 + bob, 1, 1);
    ctx.fillRect(15, 6 + bob, 1, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.slag_juggernaut = [makeSlagJuggernaut(0), makeSlagJuggernaut(1), makeSlagJuggernaut(2)];

  // 4k. ASHEN CENSER-PRIEST (22x24, 3 frames: soot-robed forge acolyte swinging flaming iron censer!)
  const makeCenserPriest = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(22, 24);
    const ctx = c.getContext('2d')!;
    const swing = frame === 2;
    const bob = frame === 1 ? -1 : 0;

    // Charred obsidian-and-crimson liturgical forge vestments
    fillShadedEllipse(ctx, 10, 15 + bob, 6.0, 6.5, ['#140a0c', '#2e161a', '#572726', '#853c33'], 0.16);
    // Glowing brass liturgical stole
    ctx.fillStyle = '#c46f29';
    ctx.fillRect(9, 11 + bob, 2, 9);
    ctx.fillStyle = '#ffd566';
    ctx.fillRect(9, 13 + bob, 2, 2);

    // Iron furnace-masked hood
    fillShadedEllipse(ctx, 10, 7 + bob, 4.6, 4.6, ['#1c1012', '#382222', '#613c36', '#8f5d4e'], 0.12);
    ctx.fillStyle = '#211314';
    ctx.fillRect(7, 5 + bob, 6, 5);
    ctx.fillStyle = swing ? '#ffe066' : '#ff6a1f';
    ctx.fillRect(8, 6 + bob, 1, 2);
    ctx.fillRect(11, 6 + bob, 1, 2);
    ctx.fillRect(9, 8 + bob, 2, 1);

    // Swinging chained flaming iron censer on right side!
    const cx = swing ? 17 : 16;
    const cy = swing ? 5 : 13 + bob;
    ctx.fillStyle = '#7c6e68';
    ctx.fillRect(15, swing ? 9 : 9 + bob, 1, 5);
    ctx.fillStyle = '#3b2824';
    ctx.fillRect(cx - 2, cy, 5, 5);
    ctx.fillStyle = '#ff6a1f';
    ctx.fillRect(cx - 1, cy + 1, 3, 3);
    ctx.fillStyle = '#fff2a6';
    ctx.fillRect(cx, cy + 1, 2, 2);
    if (swing) {
      ctx.fillStyle = '#ff9c38';
      ctx.fillRect(cx - 2, cy - 2, 4, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx, cy - 1, 1, 1);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.censer_priest = [makeCenserPriest(0), makeCenserPriest(1), makeCenserPriest(2)];

  // 4l. RIME SPECTER (22x24, 4 frames: translucent floating permafrost frost-banshee!)
  const makeRimeSpecter = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(22, 24);
    const ctx = c.getContext('2d')!;
    const sway = frame === 1 ? -1 : frame === 3 ? 1 : 0;

    // Flowing tattered glacial frost-mist shroud tapering downward
    fillShadedEllipse(ctx, 11, 13, 5.8, 6.8, ['#193b5c', '#3675a6', '#72c8eb', '#d9fbff'], 0.2);
    ctx.fillStyle = '#3675a6';
    ctx.fillRect(6 + sway, 18, 2, 4);
    ctx.fillRect(10 - sway, 19, 3, 4);
    ctx.fillRect(14 + sway, 18, 2, 3);
    ctx.fillStyle = '#a8f2ff';
    ctx.fillRect(10 - sway, 20, 1, 2);

    // Jagged ice-crystal crown & pale spectral banshee visage
    fillShadedEllipse(ctx, 11, 7, 4.4, 4.4, ['#285a82', '#5eaad1', '#a6ebff', '#ffffff'], 0.14);
    ctx.fillStyle = '#a8f2ff';
    ctx.fillRect(7, 2, 2, 3);
    ctx.fillRect(10, 1, 2, 4);
    ctx.fillRect(13, 2, 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 1, 1, 2);
    // Hollow dark frost sockets with piercing white-cyan pupils
    ctx.fillStyle = INK;
    ctx.fillRect(8, 6, 2, 2);
    ctx.fillRect(12, 6, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(8, 6, 1, 1);
    ctx.fillRect(12, 6, 1, 1);
    // Reaching frost-claw hands
    ctx.fillStyle = '#8ce8ff';
    ctx.fillRect(3, 11 + sway, 3, 2);
    ctx.fillRect(16, 11 - sway, 3, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.rime_specter = [makeRimeSpecter(0), makeRimeSpecter(1), makeRimeSpecter(2), makeRimeSpecter(3)];

  // 4m. GLACIER SENTINEL (24x24, 3 frames shielded + 2 frames shattered-shield variant!)
  const makeGlacierSentinel = (step: number, shieldIntact: boolean): HTMLCanvasElement => {
    const c = makeCanvas(24, 24);
    const ctx = c.getContext('2d')!;
    const bob = step % 2 === 1 ? -1 : 0;

    // Faceted crystal plate cuirass & sapphire surcoat
    fillShadedEllipse(ctx, 13, 14 + bob, 5.2, 6.0, ['#17304d', '#336796', '#6eb8de', '#c2f4ff'], 0.16);
    ctx.fillStyle = '#1b4770';
    ctx.fillRect(11, 11 + bob, 4, 8);
    ctx.fillStyle = '#a8f2ff';
    ctx.fillRect(12, 12 + bob, 2, 4);
    // Frosted greaves
    ctx.fillStyle = '#336796';
    ctx.fillRect(10, 19 + (step === 0 ? 1 : 0), 3, 3);
    ctx.fillRect(14, 19 + (step === 1 ? 1 : 0), 3, 3);

    // Crowned crystalline helm & blazing ice visor
    fillShadedEllipse(ctx, 13, 6 + bob, 4.4, 4.4, ['#1b3b5e', '#4687b8', '#8cdbf5', '#ffffff'], 0.14);
    ctx.fillStyle = '#a8f2ff';
    ctx.fillRect(12, 1 + bob, 2, 3);
    ctx.fillStyle = '#091426';
    ctx.fillRect(10, 6 + bob, 6, 2);
    ctx.fillStyle = '#99f7ff';
    ctx.fillRect(11, 6 + bob, 4, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(12, 6 + bob, 2, 1);

    // Reflective Hexagonal Crystal Ice-Shield on left arm!
    if (shieldIntact) {
      ctx.fillStyle = '#25608a';
      ctx.fillRect(2, 7 + bob, 8, 13);
      ctx.fillStyle = '#6ec8eb';
      ctx.fillRect(3, 8 + bob, 6, 11);
      ctx.fillStyle = '#d9fcff';
      const glintY = 9 + bob + (step === 2 ? 3 : 0);
      ctx.fillRect(3, glintY, 5, 2);
      ctx.fillRect(4, glintY + 2, 3, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(5, 12 + bob, 2, 2);
    } else {
      ctx.fillStyle = '#3675a6';
      ctx.fillRect(4, 11 + bob, 4, 5);
      ctx.fillStyle = '#8ce8ff';
      ctx.fillRect(5, 12 + bob, 2, 2);
    }

    // Crystal frost halberd blade on right
    ctx.fillStyle = '#99f2ff';
    ctx.fillRect(19, 6 + bob, 3, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(20, 7 + bob, 1, 5);
    ctx.fillStyle = '#5c7a96';
    ctx.fillRect(19, 14 + bob, 2, 6);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.glacier_sentinel = [
    makeGlacierSentinel(0, true),
    makeGlacierSentinel(1, true),
    makeGlacierSentinel(2, true),
  ];
  const glacierBroken = [makeGlacierSentinel(0, false), makeGlacierSentinel(1, false)];

  // 4n. FROST WEAVER (22x24, 3 frames: ice-robed arcanist conjuring snowflake floor runes!)
  const makeFrostWeaver = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(22, 24);
    const ctx = c.getContext('2d')!;
    const casting = frame === 2;
    const bob = frame === 1 ? -1 : 0;

    // Fur-trimmed glacial sapphire-silver vestments
    fillShadedEllipse(ctx, 10, 15 + bob, 6.2, 6.6, ['#12223d', '#244773', '#467eb0', '#87c5eb'], 0.16);
    ctx.fillStyle = '#d9f2ff';
    ctx.fillRect(6, 10 + bob, 8, 2);
    ctx.fillRect(9, 12 + bob, 2, 8);

    // Tall hooded permafrost cowl + glowing ice eyes
    fillShadedEllipse(ctx, 10, 7 + bob, 4.6, 4.8, ['#142847', '#2b5485', '#528fc2', '#9cd9f7'], 0.12);
    ctx.fillStyle = '#091221';
    ctx.fillRect(7, 6 + bob, 6, 4);
    ctx.fillStyle = casting ? '#ffffff' : '#8cf2ff';
    ctx.fillRect(8, 7 + bob, 1, 2);
    ctx.fillRect(11, 7 + bob, 1, 2);

    // Frost-Crystal Snowflake Staff held right!
    const sy = casting ? 2 : 5 + bob;
    ctx.fillStyle = '#5c85a6';
    ctx.fillRect(17, sy + 5, 2, 15 - (casting ? 2 : 0));
    ctx.fillStyle = casting ? '#ffffff' : '#8ce8ff';
    ctx.fillRect(16, sy + 1, 4, 4);
    ctx.fillRect(17, sy, 2, 6);
    ctx.fillRect(15, sy + 2, 6, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(17, sy + 2, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.frost_weaver = [makeFrostWeaver(0), makeFrostWeaver(1), makeFrostWeaver(2)];

  // 4o. VELORA'S FROST MIRROR (24x28, 3 frames: floating octagonal crystalline refracting mirror!)
  const makeIceMirror = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 28);
    const ctx = c.getContext('2d')!;
    const glint = frame * 3;

    // Ornate silver-sapphire diamond mirror frame
    ctx.fillStyle = '#2d5c85';
    ctx.fillRect(5, 4, 14, 20);
    ctx.fillRect(7, 2, 10, 24);
    ctx.fillRect(3, 7, 18, 14);
    ctx.fillStyle = '#8ad4f5';
    ctx.fillRect(6, 5, 12, 18);
    ctx.fillRect(8, 3, 8, 22);
    ctx.fillRect(4, 8, 16, 12);

    // Mirror glass interior with animated diagonal white prism sheen!
    ctx.fillStyle = '#1f4f78';
    ctx.fillRect(7, 6, 10, 16);
    ctx.fillStyle = '#58b4de';
    ctx.fillRect(8, 7, 8, 14);
    ctx.fillStyle = '#d9fcff';
    for (let i = 0; i < 8; i++) {
      const gy = 8 + ((i + glint) % 12);
      ctx.fillRect(8 + i, gy, 2, 2);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(11, 2, 2, 2);
    ctx.fillRect(11, 24, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.ice_mirror = [makeIceMirror(0), makeIceMirror(1), makeIceMirror(2)];

  // 5. SPORE MYCONID (22x24, 3 frames: stomp A, stomp B, cap-puff!)
  const makeMyconid = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(22, 24);
    const ctx = c.getContext('2d')!;
    const puff = frame === 2;
    const bob = frame === 1 ? -1 : 0;

    // Thick fleshy ivory mushroom stalk & stubby feet
    fillShadedEllipse(ctx, 11, 16 + bob, 4.4, 5.5, ['#7d6c53', '#b8a382', '#e0cfa8', '#f5ebd1'], 0.15);
    ctx.fillStyle = '#b8a382';
    ctx.fillRect(7, 20 + (frame === 1 ? 1 : 0), 3, 2);
    ctx.fillRect(12, 20 + (frame === 0 ? 1 : 0), 3, 2);

    // Wide spotted purple-crimson toadstool cap
    const capRx = puff ? 9.5 : 8.5;
    const capRy = puff ? 5.8 : 5.0;
    fillShadedEllipse(ctx, 11, 8 + bob, capRx, capRy, ['#3d1836', '#752c5e', '#a84781', '#db7cb2'], 0.18);
    // Pale ivory cap spots
    ctx.fillStyle = '#f5e8c8';
    ctx.fillRect(6, 6 + bob, 2, 2);
    ctx.fillRect(11, 4 + bob, 3, 2);
    ctx.fillRect(15, 7 + bob, 2, 2);
    // Dark gill underside shadow
    ctx.fillStyle = '#291224';
    ctx.fillRect(4, 11 + bob, 14, 2);

    // Glowing toxic seafoam eyes under cap rim
    ctx.fillStyle = puff ? '#d4ff8c' : '#66ff8c';
    ctx.fillRect(9, 13 + bob, 2, 2);
    ctx.fillRect(12, 13 + bob, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(9, 13 + bob, 1, 1);
    ctx.fillRect(12, 13 + bob, 1, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.myconid = [makeMyconid(0), makeMyconid(1), makeMyconid(2)];

  // 6. MIRROR ZEALOT KNIGHT (24x24, intact gleaming shield + broken-shield variant!)
  const makeKnight = (step: number, shieldIntact: boolean): HTMLCanvasElement => {
    const c = makeCanvas(24, 24);
    const ctx = c.getContext('2d')!;
    const bob = step % 2 === 1 ? -1 : 0;

    // Gothic plate armor body & crimson tabard
    fillShadedEllipse(ctx, 13, 14 + bob, 5.2, 6.0, ['#2b3140', '#4f5a70', '#8190ab', '#b8c8e0'], 0.14);
    ctx.fillStyle = '#7a1f2d';
    ctx.fillRect(11, 11 + bob, 4, 8);
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(12, 12 + bob, 2, 4);
    // Greaves
    ctx.fillStyle = '#4f5a70';
    ctx.fillRect(10, 19 + (step === 0 ? 1 : 0), 3, 3);
    ctx.fillRect(14, 19 + (step === 1 ? 1 : 0), 3, 3);

    // Pointed visored steel bascinet helm
    fillShadedEllipse(ctx, 13, 6 + bob, 4.4, 4.4, ['#2b3140', '#5a667d', '#93a3bd', '#d4e2f5'], 0.12);
    ctx.fillStyle = '#0c101a';
    ctx.fillRect(10, 6 + bob, 6, 2);
    // Glowing cyan visor slit
    ctx.fillStyle = '#5ce1ff';
    ctx.fillRect(11, 6 + bob, 4, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(12, 6 + bob, 2, 1);

    // Gleaming Silver Mirror Tower Shield on left arm (or jagged shattered rim when broken!)
    if (shieldIntact) {
      ctx.fillStyle = '#3c485e';
      ctx.fillRect(3, 8 + bob, 7, 12);
      ctx.fillStyle = '#8fa8c7';
      ctx.fillRect(4, 9 + bob, 5, 10);
      // Animated diagonal mirror glint!
      ctx.fillStyle = '#e6fbff';
      const glintY = 10 + bob + (step === 2 ? 3 : 0);
      ctx.fillRect(4, glintY, 4, 2);
      ctx.fillRect(5, glintY + 2, 3, 1);
      ctx.fillStyle = '#e3b342';
      ctx.fillRect(6, 13 + bob, 1, 2);
    } else {
      // Shattered jagged shield nub — instant visual proof shield is broken!
      ctx.fillStyle = '#4a5469';
      ctx.fillRect(4, 11 + bob, 4, 5);
      ctx.fillStyle = '#7d8ca3';
      ctx.fillRect(5, 12 + bob, 2, 2);
    }

    // Sword hilt on right hip
    ctx.fillStyle = '#9aa8bd';
    ctx.fillRect(19, 10 + bob, 2, 7);
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(18, 16 + bob, 4, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.knight = [makeKnight(0, true), makeKnight(1, true), makeKnight(2, true)];
  const knightBroken = [makeKnight(0, false), makeKnight(1, false)];

  // 7. RIVAL GAZER (22x22, 4-frame floating mini Beholder with 4 fluttering stalks!)
  const makeGazer = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(22, 22);
    const ctx = c.getContext('2d')!;
    const sway = frame === 1 ? -1 : frame === 3 ? 1 : 0;

    // 4 tiny waving Beholder stalks
    const stalks = [
      [5 + sway, 4, 8, 8],
      [16 - sway, 4, 14, 8],
      [3, 11 + sway, 7, 11],
      [18, 11 - sway, 15, 11],
    ];
    for (const [tx, ty, bx, by] of stalks) {
      ctx.fillStyle = '#692740';
      ctx.fillRect(Math.round((tx + bx) / 2), Math.round((ty + by) / 2), 2, 2);
      ctx.fillStyle = '#9e3e60';
      ctx.fillRect(tx - 1, ty - 1, 3, 3);
      ctx.fillStyle = '#ffd559';
      ctx.fillRect(tx, ty, 1, 1);
    }

    // Maroon-crimson scaled spherical body
    fillShadedEllipse(ctx, 11, 12, 6.2, 5.8, ['#421627', '#782b47', '#ab4668', '#d97393'], 0.16);
    // Expressive central eye
    ctx.fillStyle = '#f5eedc';
    ctx.fillRect(8, 9, 6, 4);
    ctx.fillStyle = '#f2b830';
    ctx.fillRect(10, 9, 3, 4);
    ctx.fillStyle = INK;
    ctx.fillRect(11, 10, 1, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 10, 1, 1);
    // Tiny jagged grin
    ctx.fillStyle = '#1f0710';
    ctx.fillRect(8, 14, 6, 2);
    ctx.fillStyle = '#f5eedc';
    ctx.fillRect(9, 14, 1, 1);
    ctx.fillRect(11, 14, 1, 1);
    ctx.fillRect(13, 14, 1, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.gazer = [makeGazer(0), makeGazer(1), makeGazer(2), makeGazer(3)];

  // 8. VOID WARLOCK (22x24, 4-frame hovering robes & orbiting violet runes!)
  const makeWarlock = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(22, 24);
    const ctx = c.getContext('2d')!;
    const hover = frame === 1 || frame === 2 ? -1 : 0;

    // Flowing tattered violet cloak tapering to floating wisps
    fillShadedEllipse(ctx, 11, 14 + hover, 5.8, 6.8, ['#1c0930', '#3d1766', '#692ea8', '#9d59e6'], 0.18);
    ctx.fillStyle = '#2d104d';
    ctx.fillRect(7, 19 + hover, 2, 3);
    ctx.fillRect(11, 20 + hover, 2, 3);
    ctx.fillRect(14, 19 + hover, 2, 2);

    // Pale bone ritual mask inside hood
    fillShadedEllipse(ctx, 11, 6 + hover, 4.4, 4.5, ['#220c3b', '#491d78', '#7938bf', '#b375f5'], 0.12);
    ctx.fillStyle = '#e8dfc8';
    ctx.fillRect(8, 5 + hover, 6, 5);
    ctx.fillStyle = '#170726';
    ctx.fillRect(9, 6 + hover, 1, 2);
    ctx.fillRect(12, 6 + hover, 1, 2);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(9, 6 + hover, 1, 1);
    ctx.fillRect(12, 6 + hover, 1, 1);

    // Orbiting occult violet spark motes
    const ox = frame === 0 ? 3 : frame === 1 ? 18 : frame === 2 ? 17 : 4;
    const oy = frame === 0 || frame === 1 ? 6 : 14;
    ctx.fillStyle = '#e8b3ff';
    ctx.fillRect(ox, oy, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox, oy, 1, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.warlock = [makeWarlock(0), makeWarlock(1), makeWarlock(2), makeWarlock(3)];

  // 9. SPORE HUSK (Depth VI — 22x22 swollen luminescent fungal zombie-crawler with glowing pustules!)
  const makeSporeHusk = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(22, 22);
    const ctx = c.getContext('2d')!;
    const lunge = frame === 1 ? -1 : frame === 2 ? 1 : 0;

    // Hunched mossy zombie legs & splayed claws
    ctx.fillStyle = '#33223b';
    ctx.fillRect(5, 16 + (frame === 1 ? 1 : 0), 3, 4);
    ctx.fillRect(14, 16 + (frame === 2 ? 1 : 0), 3, 4);
    ctx.fillStyle = '#4e3559';
    ctx.fillRect(3, 12 + lunge, 3, 4);
    ctx.fillRect(16, 12 - lunge, 3, 4);

    // Bloated volatile fungal-infested hunchback torso
    fillShadedEllipse(ctx, 11, 12, 6.5, 5.8, ['#281433', '#522461', '#873d94', '#c96dd1'], 0.18);
    // Glowing neon-chartreuse & magenta volatile spore blisters bulging out of shoulders!
    const swell = frame === 2 ? 1 : 0;
    fillShadedEllipse(ctx, 7, 7 - swell, 3.3, 3.0, ['#4d1740', '#b8328c', '#f576d1', '#ffdbf5'], 0.14);
    fillShadedEllipse(ctx, 15, 8 + swell, 3.0, 2.8, ['#295c21', '#5eb83e', '#a3ff57', '#f0ffbd'], 0.14);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6, 6 - swell, 1, 1);
    ctx.fillRect(14, 7 + swell, 1, 1);

    // Twisted hollow fungal skull-face & glowing acid-spittle maw!
    ctx.fillStyle = '#d4ccb8';
    ctx.fillRect(8, 10, 6, 6);
    ctx.fillStyle = '#120717';
    ctx.fillRect(9, 11, 1, 2);
    ctx.fillRect(12, 11, 1, 2);
    ctx.fillStyle = '#a3ff57';
    ctx.fillRect(9, 11, 1, 1);
    ctx.fillRect(12, 11, 1, 1);
    ctx.fillStyle = '#1a0721';
    ctx.fillRect(9, 14, 4, 2);
    ctx.fillStyle = '#f576d1';
    ctx.fillRect(10, 14, 2, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.spore_husk = [makeSporeHusk(0), makeSporeHusk(1), makeSporeHusk(2)];

  // 10. MIND-LEECH MAW (Depth VI — 24x24 floating bioluminescent psychic parasite with writhing tentacles!)
  const makeMindLeech = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 24);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 || frame === 2 ? -1 : 0;
    const sway = frame === 1 ? -1 : frame === 3 ? 1 : 0;

    // 4 trailing elastic bioluminescent psychic tentacles beneath mantle
    for (const [tx, len] of [[6, 7], [10, 9], [14, 9], [17, 7]]) {
      ctx.fillStyle = '#631d5e';
      ctx.fillRect(tx, 14 + bob, 2, Math.floor(len * 0.6));
      ctx.fillStyle = '#d94cb8';
      ctx.fillRect(tx + sway, 14 + bob + Math.floor(len * 0.5), 2, Math.ceil(len * 0.5));
      ctx.fillStyle = '#a3ff57';
      ctx.fillRect(tx + sway, 13 + bob + len, 1, 1);
    }

    // Translucent pulsating bulbous fungal jellyfish brain-cap!
    fillShadedEllipse(ctx, 12, 9 + bob, 7.2, 6.2, ['#331042', '#732482', '#bf4ac9', '#ffa8f2'], 0.16);
    // Glowing synaptic veins on dome
    ctx.fillStyle = '#a3ff57';
    ctx.fillRect(9, 5 + bob, 2, 2);
    ctx.fillRect(14, 6 + bob, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(9, 5 + bob, 1, 1);

    // Hypnotic circular fanged psychic sucker-maw & glowing central core eye!
    ctx.fillStyle = '#12051a';
    ctx.fillRect(9, 9 + bob, 6, 5);
    ctx.fillStyle = '#ff6be0';
    ctx.fillRect(10, 10 + bob, 4, 3);
    ctx.fillStyle = '#f2ffcf';
    ctx.fillRect(11, 11 + bob, 2, 1);
    // Ring of needle teeth
    ctx.fillStyle = '#fff3e6';
    ctx.fillRect(9, 9 + bob, 1, 1);
    ctx.fillRect(14, 9 + bob, 1, 1);
    ctx.fillRect(9, 13 + bob, 1, 1);
    ctx.fillRect(14, 13 + bob, 1, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.mind_leech = [makeMindLeech(0), makeMindLeech(1), makeMindLeech(2), makeMindLeech(3)];

  // 11. MYCELIAL SHAMAN (Depth VI — 24x26 antlered bioluminescent mushroom priest with glowing spore staff!)
  const makeFungalShaman = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 26);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 ? -1 : 0;

    // Mossy root-woven ceremonial robes
    fillShadedEllipse(ctx, 11, 18 + bob, 5.8, 6.0, ['#1b2920', '#2f4d36', '#4c7a4d', '#7eb06f'], 0.16);
    // Glowing magenta rune stole down center of robe
    ctx.fillStyle = '#9e2b7b';
    ctx.fillRect(10, 14 + bob, 3, 9);
    ctx.fillStyle = '#f576d1';
    ctx.fillRect(11, 15 + bob, 1, 7);

    // Wide spotted neon-magenta mushroom priest hood cap!
    fillShadedEllipse(ctx, 11, 8 + bob, 7.6, 4.6, ['#591447', '#a62b82', '#e65cb8', '#ffadf0'], 0.14);
    // Glowing chartreuse spore spots across mushroom cap
    ctx.fillStyle = '#a3ff57';
    ctx.fillRect(6, 7 + bob, 2, 2);
    ctx.fillRect(11, 5 + bob, 2, 2);
    ctx.fillRect(15, 7 + bob, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(11, 5 + bob, 1, 1);

    // Curved bone-moss antlers crowning the mushroom cap!
    ctx.fillStyle = '#d4c9b2';
    ctx.fillRect(5, 2 + bob, 2, 4);
    ctx.fillRect(3, 1 + bob, 2, 2);
    ctx.fillRect(15, 2 + bob, 2, 4);
    ctx.fillRect(17, 1 + bob, 2, 2);

    // Shadowed face beneath gill rim + twin glowing chartreuse shaman eyes
    ctx.fillStyle = '#14081c';
    ctx.fillRect(8, 11 + bob, 6, 4);
    ctx.fillStyle = '#a3ff57';
    ctx.fillRect(9, 12 + bob, 1, 2);
    ctx.fillRect(12, 12 + bob, 1, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(9, 12 + bob, 1, 1);
    ctx.fillRect(12, 12 + bob, 1, 1);

    // Glowing Fungal Spore-Lantern Staff held on right side!
    ctx.fillStyle = '#5c4033';
    ctx.fillRect(19, 8 + bob, 2, 15);
    const orbPulse = frame === 2 ? '#ffffff' : '#b2ff59';
    ctx.fillStyle = '#5eb83e';
    ctx.fillRect(18, 4 + bob, 4, 5);
    ctx.fillStyle = orbPulse;
    ctx.fillRect(19, 5 + bob, 2, 3);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.fungal_shaman = [makeFungalShaman(0), makeFungalShaman(1), makeFungalShaman(2)];

  // 12. SPORE STALK (Depth VI Xylos Summon — 22x28 organic rooted turret-eye stalk!)
  const makeSporeStalk = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(22, 28);
    const ctx = c.getContext('2d')!;
    const sway = frame === 1 ? -1 : frame === 2 ? 1 : 0;

    // Anchored creeping mycelium root base
    fillShadedEllipse(ctx, 11, 23, 7.5, 3.6, ['#1e1029', '#451f59', '#6e3282', '#9c52b0'], 0.16);
    ctx.fillStyle = '#82e84f';
    ctx.fillRect(6, 22, 2, 2);
    ctx.fillRect(14, 23, 2, 2);

    // Thick pulsing organic stalk stem with fungal gill frills
    ctx.fillStyle = '#381e45';
    ctx.fillRect(8, 12, 6, 12);
    ctx.fillStyle = '#633778';
    ctx.fillRect(9, 12, 4, 11);
    ctx.fillStyle = '#92f24b';
    ctx.fillRect(7, 15, 2, 2);
    ctx.fillRect(13, 18, 2, 2);

    // Bulbous organic spore-eye turret crown!
    fillShadedEllipse(ctx, 11 + sway, 9, 6.4, 6.2, ['#4a1242', '#94267a', '#de52b2', '#ffb0ed'], 0.14);
    // Glowing chartreuse-white iris & slit pupil!
    ctx.fillStyle = '#14051c';
    ctx.fillRect(8 + sway, 6, 6, 6);
    ctx.fillStyle = frame === 2 ? '#ffffff' : '#a3ff57';
    ctx.fillRect(9 + sway, 7, 4, 4);
    ctx.fillStyle = '#14051c';
    ctx.fillRect(10 + sway, 8, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(9 + sway, 7, 1, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.spore_stalk = [makeSporeStalk(0), makeSporeStalk(1), makeSporeStalk(2)];

  // 13. CHRONOMANCER (Depth VII — 24x26 gold-veiled astral time-mage with glowing hourglass staff!)
  const makeChronomancer = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 26);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 ? -1 : 0;

    // Flowing cosmic midnight-indigo star-trimmed vestments
    fillShadedEllipse(ctx, 11, 18 + bob, 5.8, 6.2, ['#111636', '#222d63', '#3b4e99', '#6e87d6'], 0.16);
    // Gold zodiac stole & hourglass hem trim
    ctx.fillStyle = '#b88628';
    ctx.fillRect(10, 13 + bob, 3, 10);
    ctx.fillStyle = '#ffe382';
    ctx.fillRect(11, 14 + bob, 1, 8);

    // Ornate gilded sunburst hood & golden veil covering face!
    fillShadedEllipse(ctx, 11, 8 + bob, 5.2, 5.2, ['#1a214a', '#314080', '#546bbd', '#8ba6f2'], 0.14);
    ctx.fillStyle = '#d9a838';
    ctx.fillRect(8, 5 + bob, 6, 7);
    ctx.fillStyle = '#ffe894';
    ctx.fillRect(9, 6 + bob, 4, 5);
    // Glowing cyan temporal visor eyes shining through gold veil!
    ctx.fillStyle = '#0c122e';
    ctx.fillRect(9, 7 + bob, 4, 2);
    ctx.fillStyle = frame === 2 ? '#ffffff' : '#9ce8ff';
    ctx.fillRect(9, 7 + bob, 1, 2);
    ctx.fillRect(12, 7 + bob, 1, 2);
    // Floating brass halo crescent above hood
    ctx.fillStyle = '#ffe382';
    ctx.fillRect(7, 2 + bob, 8, 1);
    ctx.fillRect(10, 1 + bob, 2, 2);

    // Glowing Golden Hourglass Staff held on right!
    ctx.fillStyle = '#8c6520';
    ctx.fillRect(19, 10 + bob, 2, 14);
    ctx.fillStyle = '#ffe382';
    ctx.fillRect(17, 4 + bob, 6, 2);
    ctx.fillRect(17, 10 + bob, 6, 2);
    ctx.fillStyle = frame === 2 ? '#ffffff' : '#9ce8ff';
    ctx.fillRect(18, 6 + bob, 4, 1);
    ctx.fillRect(19, 7 + bob, 2, 2);
    ctx.fillRect(18, 9 + bob, 4, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.chronomancer = [makeChronomancer(0), makeChronomancer(1), makeChronomancer(2)];

  // 14. PRISMATIC PHANTOM (Depth VII — 22x24 shifting iridescent violet-cyan mirror-clone!)
  const makePrismaticPhantom = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(22, 24);
    const ctx = c.getContext('2d')!;
    const hover = frame === 1 || frame === 2 ? -1 : 0;
    const shift = frame === 1 ? -1 : frame === 3 ? 1 : 0;

    // Translucent cyan & magenta chromatic echo fringes!
    ctx.fillStyle = '#5ce1ff';
    ctx.fillRect(4 + shift, 8 + hover, 3, 10);
    ctx.fillStyle = '#e07aff';
    ctx.fillRect(15 - shift, 8 + hover, 3, 10);

    // Faceted crystalline spectral mantle tapering into starlight shards
    fillShadedEllipse(ctx, 11, 13 + hover, 5.8, 7.2, ['#261759', '#4c369c', '#8270e0', '#d1cfff'], 0.18);
    // Mirror-prism diamond chest core
    ctx.fillStyle = '#9ce8ff';
    ctx.fillRect(9, 11 + hover, 4, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 12 + hover, 2, 3);
    // Floating trailing spectral wisps
    ctx.fillStyle = '#9ce8ff';
    ctx.fillRect(7, 19 + hover, 2, 3);
    ctx.fillRect(13, 19 + hover, 2, 3);

    // Sharp faceted mask head with blazing twin starlight eyes
    ctx.fillStyle = '#120b2e';
    ctx.fillRect(8, 5 + hover, 6, 4);
    ctx.fillStyle = frame % 2 === 0 ? '#ffffff' : '#ffe382';
    ctx.fillRect(9, 6 + hover, 2, 2);
    ctx.fillRect(12, 6 + hover, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.prismatic_phantom = [
    makePrismaticPhantom(0),
    makePrismaticPhantom(1),
    makePrismaticPhantom(2),
    makePrismaticPhantom(3),
  ];

  // 15. ELDER GAZER (Depth VII — 26x26 celestial 3-stalk mini Beholder rival!)
  const makeElderGazer = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 26);
    const ctx = c.getContext('2d')!;
    const sway = frame === 1 ? -1 : frame === 3 ? 1 : 0;

    // 3 Celestial Eye Stalks fanning above crown (Cyan, Gold, Violet!)
    const stalks: [number, number, number, number, string][] = [
      [5 + sway, 4, 9, 9, '#9ce8ff'],
      [13, 2 + (frame % 2), 13, 8, '#ffe382'],
      [20 - sway, 4, 17, 9, '#d996ff'],
    ];
    for (const [tx, ty, bx, by, orbCol] of stalks) {
      ctx.fillStyle = '#263059';
      ctx.fillRect(Math.round((tx + bx) / 2) - 1, Math.round((ty + by) / 2), 2, 3);
      ctx.fillStyle = '#d9a838';
      ctx.fillRect(tx - 2, ty - 2, 5, 5);
      ctx.fillStyle = orbCol;
      ctx.fillRect(tx - 1, ty - 1, 3, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(tx, ty, 1, 1);
    }

    // Armored midnight-indigo & gilded spherical Beholder hull!
    fillShadedEllipse(ctx, 13, 15, 7.6, 7.0, ['#141a3d', '#293570', '#485da8', '#7e97e0'], 0.16);
    // Antique brass brow crest
    ctx.fillStyle = '#d9a838';
    ctx.fillRect(8, 10, 10, 2);
    ctx.fillStyle = '#ffe894';
    ctx.fillRect(10, 10, 6, 1);

    // Radiant golden central astral eye!
    ctx.fillStyle = '#f5f7ff';
    ctx.fillRect(9, 12, 8, 5);
    ctx.fillStyle = '#f0c451';
    ctx.fillRect(11, 12, 4, 5);
    ctx.fillStyle = '#090d24';
    ctx.fillRect(12, 13, 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(11, 13, 1, 1);

    // Starlit fanged grin
    ctx.fillStyle = '#0a0d21';
    ctx.fillRect(9, 18, 8, 3);
    ctx.fillStyle = '#fff5d6';
    for (let tx = 10; tx <= 16; tx += 2) {
      ctx.fillRect(tx, 18, 1, 2);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.elder_gazer = [makeElderGazer(0), makeElderGazer(1), makeElderGazer(2), makeElderGazer(3)];

  // 16. CONSTELLATION NODE (Depth VII Astraeos Summon — 20x20 floating 4-point celestial star-beacon!)
  const makeStarNode = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(20, 20);
    const ctx = c.getContext('2d')!;
    const flare = frame === 2 ? 1 : 0;

    // 4-pointed gilded compass star rays
    ctx.fillStyle = '#d9a838';
    ctx.fillRect(9, 1 - flare, 2, 18 + flare * 2);
    ctx.fillRect(1 - flare, 9, 18 + flare * 2, 2);
    // Glowing diamond celestial crystal heart
    fillShadedEllipse(ctx, 10, 10, 5.2, 5.2, ['#2b468f', '#5ea4e8', '#b8f2ff', '#ffffff'], 0.12);
    ctx.fillStyle = '#ffe382';
    ctx.fillRect(8, 8, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(9, 9, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.star_node = [makeStarNode(0), makeStarNode(1), makeStarNode(2)];

  // 17. TYRANT DREAD-KNIGHT (Depth VIII — 26x26 crimson-gold plate zealot with eye-crested greatsword!)
  const makeTyrantKnight = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 26);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 ? -1 : 0;
    const cleave = frame === 2;

    // Towering obsidian-crimson dread plate armor & gold pauldrons
    fillShadedEllipse(ctx, 13, 15 + bob, 6.2, 6.6, ['#1f0810', '#4a1222', '#821f35', '#ba384d'], 0.16);
    // Gilded imperial chest crest & crimson cape hem
    ctx.fillStyle = '#d9a838';
    ctx.fillRect(10, 12 + bob, 6, 3);
    ctx.fillRect(12, 14 + bob, 2, 5);
    ctx.fillStyle = '#ff4757';
    ctx.fillRect(12, 12 + bob, 2, 2);
    // Heavy greaves
    ctx.fillStyle = '#38101c';
    ctx.fillRect(9, 20 + (frame === 0 ? 1 : 0), 3, 4);
    ctx.fillRect(14, 20 + (frame === 1 ? 1 : 0), 3, 4);

    // Horned Gilded Imperial Dread-Helm!
    fillShadedEllipse(ctx, 13, 7 + bob, 4.8, 4.6, ['#2b0b14', '#5c1728', '#992a3d', '#edd06b'], 0.14);
    ctx.fillStyle = '#edd06b';
    ctx.fillRect(6, 2 + bob, 3, 4);
    ctx.fillRect(17, 2 + bob, 3, 4);
    // Blazing single-eye crimson helm visor slit
    ctx.fillStyle = '#0d0408';
    ctx.fillRect(9, 6 + bob, 8, 3);
    ctx.fillStyle = '#ff3b4f';
    ctx.fillRect(11, 7 + bob, 4, 2);
    ctx.fillStyle = '#fff0a8';
    ctx.fillRect(12, 7 + bob, 2, 1);

    // Massive Eye-Crested Blood Greatsword (raised high on frame 2 cleave windup!)
    if (cleave) {
      ctx.fillStyle = '#d9a838';
      ctx.fillRect(19, 10, 5, 2);
      ctx.fillStyle = '#ff4757';
      ctx.fillRect(20, 2, 3, 8);
      ctx.fillStyle = '#fff5bd';
      ctx.fillRect(21, 3, 1, 6);
    } else {
      ctx.fillStyle = '#b88628';
      ctx.fillRect(20, 15 + bob, 4, 2);
      ctx.fillStyle = '#9e2638';
      ctx.fillRect(21, 5 + bob, 2, 10);
      ctx.fillStyle = '#ff6b78';
      ctx.fillRect(21, 5 + bob, 1, 9);
    }
    // Gilded crimson buckler on left arm
    ctx.fillStyle = '#d9a838';
    ctx.fillRect(3, 10 + bob, 5, 9);
    ctx.fillStyle = '#6e1624';
    ctx.fillRect(4, 11 + bob, 3, 7);
    ctx.fillStyle = '#ff4757';
    ctx.fillRect(5, 14 + bob, 1, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.tyrant_knight = [makeTyrantKnight(0), makeTyrantKnight(1), makeTyrantKnight(2)];

  // 18. DEATH KISS (Depth VIII — 26x26 classic D&D vampiric beholder-kin with crimson blood-tendrils!)
  const makeDeathKiss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 26);
    const ctx = c.getContext('2d')!;
    const sway = frame === 1 ? -1 : frame === 3 ? 1 : 0;

    // 6 Writhing Crimson Blood-Draining Tendrils tipped with pale bone suckers!
    const tendrils: [number, number, number, number][] = [
      [4 + sway, 5, 9, 10],
      [21 - sway, 5, 17, 10],
      [2, 13 + sway, 8, 13],
      [23, 13 - sway, 18, 13],
      [6 - sway, 22, 10, 17],
      [19 + sway, 22, 16, 17],
    ];
    for (const [tx, ty, bx, by] of tendrils) {
      ctx.fillStyle = '#691220';
      ctx.fillRect(Math.round((tx + bx) / 2) - 1, Math.round((ty + by) / 2) - 1, 3, 3);
      ctx.fillStyle = '#c4233b';
      ctx.fillRect(tx - 1, ty - 1, 3, 3);
      ctx.fillStyle = '#ff9aa8';
      ctx.fillRect(tx, ty, 1, 1);
    }

    // Pale-ash & bruised-crimson levitating vampiric orb body
    fillShadedEllipse(ctx, 13, 13, 7.2, 6.8, ['#36121b', '#692232', '#a84457', '#e08998'], 0.16);
    // Glaring bloodshot central eye with blazing amber-crimson slit!
    ctx.fillStyle = '#f5e1e4';
    ctx.fillRect(9, 9, 8, 6);
    ctx.fillStyle = '#d91e36';
    ctx.fillRect(11, 10, 4, 4);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(12, 10, 2, 4);
    ctx.fillStyle = INK;
    ctx.fillRect(12, 11, 1, 2);
    // Vampiric razor-fang blood maw
    ctx.fillStyle = '#17040a';
    ctx.fillRect(9, 16, 8, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 16, 1, 2);
    ctx.fillRect(15, 16, 1, 2);
    ctx.fillStyle = '#ff3849';
    ctx.fillRect(12, 17, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.death_kiss = [makeDeathKiss(0), makeDeathKiss(1), makeDeathKiss(2), makeDeathKiss(3)];

  // 19. VOID HERALD (Depth VIII — 24x26 levitating imperial prophet tearing void rifts!)
  const makeVoidHerald = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 26);
    const ctx = c.getContext('2d')!;
    const hover = frame === 1 || frame === 2 ? -1 : 0;

    // Floating Imperial Obsidian & Crimson Prophet Vestments
    fillShadedEllipse(ctx, 12, 16 + hover, 6.0, 7.2, ['#140512', '#330d24', '#631a3d', '#9c2c57'], 0.18);
    // Gold ceremonial vertical sash & floating void halo behind hood
    ctx.fillStyle = '#d9a838';
    ctx.fillRect(11, 12 + hover, 2, 10);
    ctx.fillStyle = frame === 2 ? '#ffffff' : '#c85cff';
    ctx.fillRect(5, 4 + hover, 2, 2);
    ctx.fillRect(17, 4 + hover, 2, 2);
    ctx.fillRect(4, 10 + hover, 2, 2);
    ctx.fillRect(18, 10 + hover, 2, 2);

    // Tall horned gold-rimmed imperial cowl & glowing third-eye prophet mask!
    fillShadedEllipse(ctx, 12, 7 + hover, 4.8, 5.2, ['#1c0617', '#45112c', '#7a2046', '#edd06b'], 0.14);
    ctx.fillStyle = '#0d040c';
    ctx.fillRect(9, 5 + hover, 6, 5);
    // 3 glowing violet-crimson prophet eyes!
    ctx.fillStyle = '#ff4757';
    ctx.fillRect(10, 7 + hover, 1, 2);
    ctx.fillRect(13, 7 + hover, 1, 2);
    ctx.fillStyle = '#e08cff';
    ctx.fillRect(11, 5 + hover, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(11, 5 + hover, 1, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.void_herald = [makeVoidHerald(0), makeVoidHerald(1), makeVoidHerald(2), makeVoidHerald(3)];

  // 20. IMPERIAL STALK NODE (Depth VIII Xanathos Summon — 20x20 orbiting armored imperial eye node!)
  const makeImperialNode = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(20, 20);
    const ctx = c.getContext('2d')!;
    const flare = frame === 2 ? 1 : 0;

    // Spiked obsidian-gold armored eye casing
    fillShadedEllipse(ctx, 10, 10, 7.0, 7.0, ['#260a12', '#5c1828', '#9c2c42', '#edd06b'], 0.14);
    ctx.fillStyle = '#edd06b';
    ctx.fillRect(9, 1 - flare, 2, 3);
    ctx.fillRect(9, 16 + flare, 2, 3);
    ctx.fillRect(1 - flare, 9, 3, 2);
    ctx.fillRect(16 + flare, 9, 3, 2);
    // Blazing crimson-gold tyrant eye core
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(7, 7, 6, 6);
    ctx.fillStyle = '#ff3849';
    ctx.fillRect(8, 8, 4, 4);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(9, 8, 2, 4);
    ctx.fillStyle = INK;
    ctx.fillRect(9, 9, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.imperial_node = [makeImperialNode(0), makeImperialNode(1), makeImperialNode(2)];

  // 20b. GUILD OATH BANNER TOTEM (24x28 — Royal azure & gold Guild of the Severed Eye war-standard!)
  const makeGuildBanner = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 28);
    const ctx = c.getContext('2d')!;
    const wave = frame === 1 ? 1 : frame === 2 ? -1 : 0;

    // Iron-shod oak base pedestal
    ctx.fillStyle = '#4a3d59';
    ctx.fillRect(6, 23, 12, 3);
    ctx.fillStyle = '#d4a64a';
    ctx.fillRect(7, 22, 10, 2);

    // Tall golden-tipped spear pole & crossbar
    ctx.fillStyle = '#d4a64a';
    ctx.fillRect(11, 2, 2, 21);
    ctx.fillStyle = '#fff3b8';
    ctx.fillRect(11, 1, 2, 3);
    ctx.fillStyle = '#e8b948';
    ctx.fillRect(4, 5, 16, 2);

    // Fluttering royal azure & crimson Guild war-cloth
    ctx.fillStyle = '#2452a6';
    ctx.fillRect(6, 7, 12, 12);
    ctx.fillStyle = '#3f7be0';
    ctx.fillRect(7, 7, 10, 10);
    // Forked pennants swaying gently!
    ctx.fillStyle = '#2452a6';
    ctx.fillRect(6 + wave, 19, 4, 3);
    ctx.fillRect(14 + wave, 19, 4, 3);
    // Golden border trim
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(6, 7, 12, 1);
    ctx.fillRect(6, 18, 12, 1);
    // Severed-Eye Guild Emblem (white eye crossed by crimson sword slash!)
    ctx.fillStyle = '#fff5cc';
    ctx.fillRect(9, 10, 6, 4);
    ctx.fillStyle = '#141022';
    ctx.fillRect(11, 11, 2, 2);
    ctx.fillStyle = '#ff4757';
    ctx.fillRect(8, 14, 2, 1);
    ctx.fillRect(10, 12, 2, 2);
    ctx.fillRect(12, 10, 2, 2);
    ctx.fillRect(14, 9, 2, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.guild_banner = [makeGuildBanner(0), makeGuildBanner(1), makeGuildBanner(2)];

  // 21. CHEST MIMIC (28x26 — Ferocious snapping treasure chest predator with razor fangs & lashing tongue!)
  const makeChestMimic = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(28, 26);
    const ctx = c.getContext('2d')!;
    const hop = frame === 1 ? -2 : 0;
    const chomp = frame === 2;

    // Upper Hinged Domed Wooden Lid thrown wide open!
    const lidY = (chomp ? 1 : 3) + hop;
    ctx.fillStyle = '#5e3927';
    ctx.fillRect(4, lidY, 20, 6);
    ctx.fillStyle = '#8a573b';
    ctx.fillRect(5, lidY, 18, 2);
    // Iron/brass straps on lid
    ctx.fillStyle = '#cfa03c';
    ctx.fillRect(6, lidY, 3, 6);
    ctx.fillRect(19, lidY, 3, 6);
    ctx.fillStyle = '#fff0a8';
    ctx.fillRect(6, lidY, 1, 3);
    ctx.fillRect(19, lidY, 1, 3);

    // Gaping Cavernous Dark-Crimson Predator Gullet!
    const mouthTop = lidY + 6;
    const mouthH = chomp ? 10 : 7;
    ctx.fillStyle = '#1c050c';
    ctx.fillRect(4, mouthTop, 20, mouthH);
    // Glowing blazing amber predator eyes peering out from inside the shadow lid!
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(8, mouthTop + 1, 3, 3);
    ctx.fillRect(17, mouthTop + 1, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(9, mouthTop + 1, 1, 1);
    ctx.fillRect(18, mouthTop + 1, 1, 1);
    ctx.fillStyle = '#0b0812';
    ctx.fillRect(9, mouthTop + 2, 1, 2);
    ctx.fillRect(18, mouthTop + 2, 1, 2);

    // Writhing Crimson Tentacle-Tongue lashing out of chest maw!
    ctx.fillStyle = '#b81d38';
    ctx.fillRect(11, mouthTop + 3, 6, mouthH - 2);
    ctx.fillStyle = '#ff5978';
    ctx.fillRect(12 + (frame === 1 ? 1 : -1), mouthTop + mouthH - 2, 4, 4);

    // Lower Chest Base & Jagged Ivory Fangs lining top + bottom jaws!
    const baseY = mouthTop + mouthH;
    ctx.fillStyle = '#362118';
    ctx.fillRect(4, baseY, 20, 6);
    ctx.fillStyle = '#5e3927';
    ctx.fillRect(5, baseY + 1, 18, 4);
    ctx.fillStyle = '#cfa03c';
    ctx.fillRect(6, baseY, 3, 6);
    ctx.fillRect(19, baseY, 3, 6);
    // Razor ivory teeth upper & lower jaw
    ctx.fillStyle = '#fffaf0';
    for (let tx = 5; tx <= 21; tx += 4) {
      ctx.fillRect(tx, mouthTop, 2, 3);
      ctx.fillRect(tx + 1, baseY - 2, 2, 3);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.chest_mimic = [makeChestMimic(0), makeChestMimic(1), makeChestMimic(2)];

  // 22. v4.0 PHASE 6 ILLITHID DEEP BESTIARY (Intellect Devourer, Mind-Thrall, Illithid Arcanist & Synapse Node!)
  const makeIntellectDevourer = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(22, 20);
    const ctx = c.getContext('2d')!;
    const stride = frame === 1 ? -1 : frame === 2 ? 1 : 0;
    // 4 nimble clawed predator dog-legs
    ctx.fillStyle = '#5c2648';
    ctx.fillRect(4 + stride, 13, 3, 5);
    ctx.fillRect(8 - stride, 14, 2, 4);
    ctx.fillRect(12 + stride, 14, 2, 4);
    ctx.fillRect(15 - stride, 13, 3, 5);
    ctx.fillStyle = '#e8c4b8';
    ctx.fillRect(4 + stride, 17, 2, 2);
    ctx.fillRect(16 - stride, 17, 2, 2);
    // Ridged pink-violet brain carapace
    fillShadedEllipse(ctx, 11, 9, 7.5, 5.5, ['#5c1e5c', '#9e388c', '#de6cc4', '#ffb8f0'], 0.14);
    // Glowing cyan psychic fissures between brain lobes
    ctx.fillStyle = '#4ff2dc';
    ctx.fillRect(7, 7, 3, 1);
    ctx.fillRect(12, 8, 3, 1);
    ctx.fillRect(9, 10, 4, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 8, 2, 1);
    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.intellect_devourer = [makeIntellectDevourer(0), makeIntellectDevourer(1), makeIntellectDevourer(2)];

  const makeMindThrall = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(22, 24);
    const ctx = c.getContext('2d')!;
    const sway = frame === 1 ? -1 : frame === 2 ? 1 : 0;
    // Brine-soaked tattered deep-indigo zealot cloak
    fillShadedEllipse(ctx, 11, 17, 6.2, 5.8, ['#101a30', '#1d3257', '#2f5380', '#4f7ea6'], 0.16);
    // Stooped hooded head + glowing psionic collar rune
    fillShadedEllipse(ctx, 11 + sway, 8, 5.0, 5.2, ['#141633', '#272a5c', '#45488f', '#6e72b8'], 0.14);
    ctx.fillStyle = '#090a17';
    ctx.fillRect(8 + sway, 6, 6, 4);
    // Entranced twin turquoise-magenta eyes
    ctx.fillStyle = '#5cf2de';
    ctx.fillRect(9 + sway, 7, 1, 2);
    ctx.fillRect(12 + sway, 7, 1, 2);
    ctx.fillStyle = '#e85ce0';
    ctx.fillRect(10 + sway, 13, 2, 4);
    ctx.fillStyle = '#a8fff3';
    ctx.fillRect(10 + sway, 14, 2, 1);
    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.mind_thrall = [makeMindThrall(0), makeMindThrall(1), makeMindThrall(2)];

  const makeIllithidArcanist = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 28);
    const ctx = c.getContext('2d')!;
    const hover = frame === 1 ? -1 : 0;
    const tentShift = frame === 1 ? -1 : frame === 2 ? 1 : 0;
    // Tall flared high-collar Mind-Flayer robes (deep indigo & royal magenta trim)
    fillShadedEllipse(ctx, 13, 19 + hover, 7.0, 7.2, ['#140b29', '#2b1854', '#4d2b8c', '#7c4dc4'], 0.16);
    ctx.fillStyle = '#5cf2de';
    ctx.fillRect(12, 14 + hover, 2, 10);
    // Flared imperial psionic collar behind cranium
    ctx.fillStyle = '#36195e';
    ctx.fillRect(5, 4 + hover, 4, 8);
    ctx.fillRect(17, 4 + hover, 4, 8);
    ctx.fillStyle = '#e85ce0';
    ctx.fillRect(5, 4 + hover, 1, 7);
    ctx.fillRect(20, 4 + hover, 1, 7);
    // Bulbous lavender-violet Illithid cranium
    fillShadedEllipse(ctx, 13, 8 + hover, 5.2, 5.0, ['#4a2263', '#8041a3', '#b86be0', '#e8b3ff'], 0.14);
    // Piercing pale-white glowing Illithid eyes
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 7 + hover, 2, 2);
    ctx.fillRect(14, 7 + hover, 2, 2);
    ctx.fillStyle = '#5cf2de';
    ctx.fillRect(11, 8 + hover, 1, 1);
    ctx.fillRect(15, 8 + hover, 1, 1);
    // 4 writhing face tentacles curling beneath brow!
    ctx.fillStyle = '#8f47b8';
    ctx.fillRect(9 + tentShift, 11 + hover, 2, 5);
    ctx.fillRect(11, 11 + hover, 2, 6);
    ctx.fillRect(13, 11 + hover, 2, 6);
    ctx.fillRect(15 - tentShift, 11 + hover, 2, 5);
    // Floating magenta-cyan psi orb by right hand
    ctx.fillStyle = '#e85ce0';
    ctx.fillRect(20, 14 + hover, 4, 4);
    ctx.fillStyle = '#a8fff3';
    ctx.fillRect(21, 15 + hover, 2, 2);
    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.illithid_arcanist = [makeIllithidArcanist(0), makeIllithidArcanist(1), makeIllithidArcanist(2)];

  const makeSynapseNode = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(22, 22);
    const ctx = c.getContext('2d')!;
    const pulse = frame === 1 ? 1 : 0;
    // Floating crystalline turquoise-magenta brain-node orb powering Xyrath's membrane!
    fillShadedEllipse(ctx, 11, 11, 7.2 + pulse * 0.4, 7.2 + pulse * 0.4, ['#114d52', '#249996', '#5cf2de', '#d9fffa'], 0.14);
    fillShadedEllipse(ctx, 11, 11, 4.4, 4.4, ['#631466', '#b832b8', '#f578eb', '#ffffff'], 0.1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 10, 2, 2);
    // 4 neural antennae prongs
    ctx.fillStyle = '#5cf2de';
    ctx.fillRect(10, 1, 2, 3);
    ctx.fillRect(10, 18, 2, 3);
    ctx.fillRect(1, 10, 3, 2);
    ctx.fillRect(18, 10, 3, 2);
    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.synapse_node = [makeSynapseNode(0), makeSynapseNode(1), makeSynapseNode(2)];

  // Register v3.0 Bestiary Wave 1 & Wave 2 monsters from dedicated module
  registerBestiaryV3Sprites(regular);

  return { regular, knightBroken, glacierBroken };
}

function buildToweringBosses(): EnemySpriteAtlas['bosses'] {
  // BOSS 1: THE OSSUARY WARDEN (48x48 true 1:1!)
  const makeOssuaryBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(48, 48);
    const ctx = c.getContext('2d')!;
    const pulse = frame === 1 ? 1 : 0;

    // Massive Ribcage Torso
    fillShadedEllipse(ctx, 24, 33, 14, 11, ['#4f473e', '#857a6b', '#bfb39e', '#ebe1cc'], 0.16);
    // Hollow furnace interior inside ribcage
    fillShadedEllipse(ctx, 24, 34, 7.5, 6.5, ['#24090e', '#8c1d24', '#f26430', '#ffe066'], 0.18);
    // Horizontal curved bone ribs straddling the blazing soul furnace!
    for (const ry of [28, 32, 36]) {
      ctx.fillStyle = '#ebe1cc';
      ctx.fillRect(12, ry, 9, 2);
      ctx.fillRect(27, ry, 9, 2);
      ctx.fillStyle = '#9e927f';
      ctx.fillRect(12, ry + 2, 8, 1);
      ctx.fillRect(28, ry + 2, 8, 1);
    }

    // Broad armored bone pauldrons
    fillShadedEllipse(ctx, 9, 29 - pulse, 6, 5.5, ['#574e45', '#968a78', '#d6cbb5', '#f5eedc'], 0.14);
    fillShadedEllipse(ctx, 39, 29 - pulse, 6, 5.5, ['#574e45', '#968a78', '#d6cbb5', '#f5eedc'], 0.14);

    // Colossal Horned Skull Cranium
    fillShadedEllipse(ctx, 24, 16, 11.5, 9.5, ['#63594d', '#a39784', '#dbd0ba', '#faf2e1'], 0.14);
    // Curved colossal bone horns
    ctx.fillStyle = '#a39784';
    ctx.fillRect(8, 7, 5, 7);
    ctx.fillRect(6, 4, 4, 5);
    ctx.fillRect(35, 7, 5, 7);
    ctx.fillRect(38, 4, 4, 5);
    ctx.fillStyle = '#f5eedc';
    ctx.fillRect(7, 4, 2, 4);
    ctx.fillRect(38, 4, 2, 4);

    // Jagged Tarnished-Gold Crown atop brow
    ctx.fillStyle = '#8a5d1c';
    ctx.fillRect(15, 6, 18, 4);
    ctx.fillStyle = '#e8b948';
    ctx.fillRect(16, 4, 3, 5);
    ctx.fillRect(22, 2, 4, 7);
    ctx.fillRect(29, 4, 3, 5);
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(23, 3, 2, 3);

    // Deep cavernous eye sockets + blazing ember flames!
    ctx.fillStyle = '#12080d';
    ctx.fillRect(16, 13, 6, 5);
    ctx.fillRect(26, 13, 6, 5);
    ctx.fillStyle = pulse ? '#ff8547' : '#e02d35';
    ctx.fillRect(17, 14, 4, 3);
    ctx.fillRect(27, 14, 4, 3);
    ctx.fillStyle = '#fff099';
    ctx.fillRect(18, 15, 2, 1);
    ctx.fillRect(28, 15, 2, 1);

    // Nasal cavity & grinning bone teeth
    ctx.fillStyle = '#12080d';
    ctx.fillRect(22, 19, 4, 2);
    ctx.fillRect(17, 22, 14, 4);
    ctx.fillStyle = '#f5eedc';
    for (let tx = 18; tx <= 29; tx += 3) {
      ctx.fillRect(tx, 22, 2, 3);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };

  // BOSS 2: BLOAT-SLIME MATRIARCH (54x46 true 1:1!)
  const makeMatriarchBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(54, 46);
    const ctx = c.getContext('2d')!;
    const squish = frame === 1 ? 2 : frame === 2 ? -1 : 0;

    // Colossal sloshing translucent acid mound
    fillShadedEllipse(ctx, 27, 27 + squish, 22 + squish, 16 - squish, ['#0d381b', '#1e7535', '#42c954', '#9eff78'], 0.24);
    // Upper toxic crown lobe
    fillShadedEllipse(ctx, 27, 14 + squish, 13, 8.5, ['#144d25', '#2a9442', '#5ce668', '#c4ff96'], 0.2);

    // Glossy liquid highlights
    ctx.fillStyle = '#e8ffd4';
    ctx.fillRect(14, 15 + squish, 5, 2);
    ctx.fillRect(12, 17 + squish, 3, 2);
    ctx.fillRect(20, 8 + squish, 4, 2);

    // Two sunken skulls & a rusted knight helmet suspended inside her body!
    const drawTrappedSkull = (sx: number, sy: number) => {
      ctx.fillStyle = '#b5cca0';
      ctx.fillRect(sx, sy, 6, 5);
      ctx.fillStyle = '#185429';
      ctx.fillRect(sx + 1, sy + 2, 1, 2);
      ctx.fillRect(sx + 4, sy + 2, 1, 2);
    };
    drawTrappedSkull(11, 27 + squish);
    drawTrappedSkull(37, 29 + squish);
    // Rusted helmet floating near bottom center
    ctx.fillStyle = '#476959';
    ctx.fillRect(23, 33 + squish, 7, 5);
    ctx.fillStyle = '#89b09a';
    ctx.fillRect(24, 34 + squish, 4, 1);

    // 3 Asymmetrical blazing yellow monster eyes!
    const eyes = [
      [19, 17 + squish, 5, 4],
      [29, 15 + squish, 6, 5],
      [25, 23 + squish, 4, 4],
    ];
    for (const [ex, ey, ew, eh] of eyes) {
      ctx.fillStyle = INK;
      ctx.fillRect(ex - 1, ey - 1, ew + 2, eh + 2);
      ctx.fillStyle = '#f5c73d';
      ctx.fillRect(ex, ey, ew, eh);
      ctx.fillStyle = '#fff8c2';
      ctx.fillRect(ex, ey, 2, 2);
      ctx.fillStyle = '#1f0d05';
      ctx.fillRect(ex + Math.floor(ew / 2), ey + 1, 2, 2);
    }

    // Bubbling acid pustules along back
    ctx.fillStyle = '#b8ff7a';
    ctx.fillRect(16, 10 + (frame % 2), 3, 3);
    ctx.fillRect(36, 14 - (frame % 2), 3, 3);
    ctx.fillRect(42, 24 + (frame % 2), 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };

  // BOSS 3: GRAND VIVISECTOR MALAKOR (48x52 true 1:1!)
  const makeMalakorBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(48, 52);
    const ctx = c.getContext('2d')!;
    const lift = frame === 2 ? -3 : frame === 1 ? -1 : 0;

    // Towering tattered alchemist trench-cloak
    fillShadedEllipse(ctx, 22, 35, 13, 13, ['#171024', '#2c1f40', '#483463', '#6b518a'], 0.18);
    // Stitched leather vivisector apron with brass rivets
    ctx.fillStyle = '#472a20';
    ctx.fillRect(15, 24, 14, 20);
    ctx.fillStyle = '#6e4232';
    ctx.fillRect(16, 25, 10, 18);
    ctx.fillStyle = '#d4a244';
    for (let y = 27; y <= 40; y += 4) {
      ctx.fillRect(16, y, 2, 1);
      ctx.fillRect(26, y, 2, 1);
    }
    // Crossed surgical belt strap
    ctx.fillStyle = '#291713';
    for (let i = 0; i < 12; i++) {
      ctx.fillRect(15 + i, 24 + i, 2, 2);
    }

    // Wide-brimmed gothic plague hat
    fillShadedEllipse(ctx, 22, 11, 14, 3.5, ['#120c1c', '#261b38', '#42305c', '#644d85'], 0.12);
    fillShadedEllipse(ctx, 22, 7, 7, 5, ['#1a1229', '#312347', '#4f3a6e', '#745999'], 0.14);
    ctx.fillStyle = '#cfa03c';
    ctx.fillRect(16, 9, 12, 2);

    // Ivory Plague-Doctor Beak Mask + Glowing Cyan Alchemist Goggles!
    fillShadedEllipse(ctx, 22, 16, 5.5, 5, ['#73695c', '#b3a794', '#e3d8c1', '#fff8e8'], 0.1);
    // Curved ivory beak pointing left-down
    ctx.fillStyle = '#e3d8c1';
    ctx.fillRect(13, 16, 7, 3);
    ctx.fillRect(11, 18, 5, 2);
    ctx.fillStyle = '#a39784';
    ctx.fillRect(12, 19, 6, 1);
    // Brass-rimmed glowing cyan lens goggles
    ctx.fillStyle = '#cfa03c';
    ctx.fillRect(17, 13, 5, 4);
    ctx.fillRect(23, 13, 5, 4);
    ctx.fillStyle = '#5ce1ff';
    ctx.fillRect(18, 14, 3, 2);
    ctx.fillRect(24, 14, 3, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(18, 14, 1, 1);
    ctx.fillRect(24, 14, 1, 1);

    // Curved Steel Bone-Saw in Left Hand
    ctx.fillStyle = '#8e9cb3';
    ctx.fillRect(4, 24, 3, 14);
    ctx.fillStyle = '#dce6f5';
    ctx.fillRect(4, 24, 1, 13);
    ctx.fillStyle = '#543524';
    ctx.fillRect(4, 38, 3, 4);

    // MASSIVE GLOWING EYE-JAR LANTERN held in Right Hand!
    const lx = 34;
    const ly = 22 + lift;
    ctx.fillStyle = '#875c24';
    ctx.fillRect(lx, ly - 3, 10, 3);
    ctx.fillRect(lx, ly + 11, 10, 3);
    ctx.fillStyle = '#296b85';
    ctx.fillRect(lx + 1, ly, 8, 11);
    ctx.fillStyle = '#6beaff';
    ctx.fillRect(lx + 2, ly + 1, 6, 9);
    // Twitching giant eyeball floating inside the lantern glass!
    ctx.fillStyle = '#fff5e6';
    ctx.fillRect(lx + 3, ly + 3, 4, 5);
    ctx.fillStyle = '#ff3b52';
    ctx.fillRect(lx + 4, ly + 4 + (frame % 2), 2, 3);

    drawOutlineAroundOpaque(c);
    return c;
  };

  // BOSS 4: IGNIS-KAR, THE IRON CENSER (54x54 true 1:1 — Colossal Molten-Bellied Forge Sentinel!)
  const makeIgnisBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(54, 54);
    const ctx = c.getContext('2d')!;
    const pulse = frame === 1 ? 1 : frame === 2 ? -1 : 0;

    // Massive Blackened-Iron Furnace Belly & Armor Cuirass
    fillShadedEllipse(ctx, 27, 34, 16, 14, ['#170d0e', '#331d1d', '#5c3631', '#8f5848'], 0.18);
    // Blazing Open Iron Furnace Hearth in Belly!
    fillShadedEllipse(ctx, 27, 35, 9.5, 8.0, ['#5e120a', '#cc3614', '#ff7b29', '#fff29e'], 0.16);
    if (frame === 1) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(24, 33, 6, 4);
    }
    // Wrought-iron vertical furnace grate ribs crossing belly fire
    ctx.fillStyle = '#241414';
    for (const gx of [20, 24, 28, 32]) {
      ctx.fillRect(gx, 28, 2, 14);
    }
    ctx.fillRect(18, 34, 18, 2);

    // Colossal Spiked Volcanic-Iron Shoulder Pauldrons
    fillShadedEllipse(ctx, 10, 27 - pulse, 7.5, 6.5, ['#1c1012', '#3d2322', '#6e4138', '#a36552'], 0.16);
    fillShadedEllipse(ctx, 44, 27 - pulse, 7.5, 6.5, ['#1c1012', '#3d2322', '#6e4138', '#a36552'], 0.16);
    // Glowing molten pauldron vents
    ctx.fillStyle = '#ff6a1f';
    ctx.fillRect(8, 26 - pulse, 3, 2);
    ctx.fillRect(43, 26 - pulse, 3, 2);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(9, 26 - pulse, 1, 1);
    ctx.fillRect(44, 26 - pulse, 1, 1);

    // Towering Horned Iron Sentinel Greathelm
    fillShadedEllipse(ctx, 27, 15, 9.5, 8.5, ['#1a0e10', '#382120', '#663c35', '#995f4e'], 0.14);
    // Massive Curved Molten-Tipped Demon Forge Horns!
    ctx.fillStyle = '#472722';
    ctx.fillRect(10, 7, 7, 6);
    ctx.fillRect(7, 3, 5, 6);
    ctx.fillRect(37, 7, 7, 6);
    ctx.fillRect(42, 3, 5, 6);
    ctx.fillStyle = '#ff6a1f';
    ctx.fillRect(7, 3, 3, 4);
    ctx.fillRect(44, 3, 3, 4);
    ctx.fillStyle = '#fff099';
    ctx.fillRect(7, 3, 2, 2);
    ctx.fillRect(45, 3, 2, 2);
    // Blazing molten crown crest
    ctx.fillStyle = '#d45c20';
    ctx.fillRect(24, 3, 6, 5);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(25, 4, 4, 3);

    // Deep Crucible Visor Slit & Blazing White-Gold Furnace Eyes
    ctx.fillStyle = '#0d0507';
    ctx.fillRect(19, 13, 16, 6);
    ctx.fillStyle = '#ff4f1f';
    ctx.fillRect(20, 14, 5, 3);
    ctx.fillRect(29, 14, 5, 3);
    ctx.fillStyle = '#fff8cc';
    ctx.fillRect(21, 15, 3, 1);
    ctx.fillRect(30, 15, 3, 1);
    // Iron jaw vents
    ctx.fillStyle = '#ff7b29';
    ctx.fillRect(23, 20, 2, 2);
    ctx.fillRect(27, 20, 2, 2);
    ctx.fillRect(31, 20, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };

  // BOSS 5: VELORA, THE FROSTED MIRROR (52x54 true 1:1 — Ethereal Crowned Frost-Lich inside Diamond Halo!)
  const makeVeloraBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(52, 54);
    const ctx = c.getContext('2d')!;
    const pulse = frame === 1 ? -1 : frame === 2 ? 1 : 0;

    // Fractured Diamond Crystal Halo radiating behind Velora!
    for (let i = 0; i < 20; i++) {
      const d = 19;
      ctx.fillStyle = i % 3 === 0 ? '#ffffff' : '#7ae8ff';
      ctx.fillRect(26 - i, 4 + i, 2, 2);
      ctx.fillRect(26 + i, 4 + i, 2, 2);
      if (i < 16) {
        ctx.fillRect(26 - d + i, 24 + i, 2, 2);
        ctx.fillRect(26 + d - i, 24 + i, 2, 2);
      }
    }

    // Flowing Glacial Silver-Sapphire Lich Vestments tapering into icy mist
    fillShadedEllipse(ctx, 26, 36, 13, 14, ['#112542', '#265385', '#559fd1', '#b3f0ff'], 0.2);
    // Ornate crystalline frost bodice & shoulder mantle
    ctx.fillStyle = '#d9fcff';
    ctx.fillRect(22, 25, 8, 18);
    ctx.fillStyle = '#559fd1';
    ctx.fillRect(24, 27, 4, 14);
    // Pointed crystal shoulder spikes
    ctx.fillStyle = '#8ce8ff';
    ctx.fillRect(10, 23 + pulse, 6, 4);
    ctx.fillRect(36, 23 + pulse, 6, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 23 + pulse, 3, 2);
    ctx.fillRect(39, 23 + pulse, 3, 2);

    // Translucent Pale-Ice Crowned Frost-Lich Skull & Jagged Ice Tiara!
    fillShadedEllipse(ctx, 26, 17, 7.5, 7.5, ['#2b618c', '#6bb8de', '#bff5ff', '#ffffff'], 0.14);
    // Towering crystalline tiara spikes
    ctx.fillStyle = '#6bb8de';
    ctx.fillRect(18, 8 + pulse, 16, 4);
    ctx.fillStyle = '#b3f5ff';
    ctx.fillRect(19, 5 + pulse, 3, 6);
    ctx.fillRect(24, 2 + pulse, 4, 9);
    ctx.fillRect(30, 5 + pulse, 3, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(25, 3 + pulse, 2, 4);

    // Deep Frozen Visor Hollows + Piercing Blazing Cyan-White Lich Eyes!
    ctx.fillStyle = '#091426';
    ctx.fillRect(20, 15, 5, 4);
    ctx.fillRect(27, 15, 5, 4);
    ctx.fillStyle = '#5ce1ff';
    ctx.fillRect(21, 16, 3, 2);
    ctx.fillRect(28, 16, 3, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(22, 16, 2, 1);
    ctx.fillRect(29, 16, 2, 1);
    // Delicate silver-ice chin & collar
    ctx.fillStyle = '#99ebff';
    ctx.fillRect(23, 21, 6, 2);

    // Floating Crystalline Mirror Scepter Tips at her left & right hands
    ctx.fillStyle = '#7ae8ff';
    ctx.fillRect(6, 31 - pulse, 5, 5);
    ctx.fillRect(41, 31 + pulse, 5, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(7, 32 - pulse, 3, 3);
    ctx.fillRect(42, 32 + pulse, 3, 3);

    drawOutlineAroundOpaque(c);
    return c;
  };

  // BOSS 6: XYLOS, THE MYCELIAL OVERMIND (54x54 true 1:1 — Colossal Fungal Brain-Tyrant anchored in writhing roots!)
  const makeXylosBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(54, 54);
    const ctx = c.getContext('2d')!;
    const pulse = frame === 1 ? -1 : frame === 2 ? 1 : 0;

    // Massive writhing moss-plum root-tendril base anchoring Xylos to the abyss floor!
    fillShadedEllipse(ctx, 27, 42, 20, 9.5, ['#1a0d26', '#381c4d', '#5d3178', '#8c4fa8'], 0.2);
    // Outstretched gnarly creeping roots & glowing chartreuse spore nodules
    for (const [rx, ry, rw, rh] of [
      [4, 40 + pulse, 9, 5],
      [41, 40 - pulse, 9, 5],
      [9, 45, 7, 5],
      [38, 45, 7, 5],
      [22, 46, 10, 5],
    ]) {
      ctx.fillStyle = '#2b153b';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.fillStyle = '#63377d';
      ctx.fillRect(rx + 1, ry + 1, rw - 2, Math.max(1, rh - 2));
    }
    ctx.fillStyle = '#a3ff57';
    ctx.fillRect(6, 41 + pulse, 2, 2);
    ctx.fillRect(46, 41 - pulse, 2, 2);
    ctx.fillRect(12, 46, 2, 2);
    ctx.fillRect(40, 46, 2, 2);

    // Pulsating ribbed central fungal stem & spore gill collar
    fillShadedEllipse(ctx, 27, 33, 14, 10, ['#233626', '#3d633d', '#6ba353', '#a9e378'], 0.18);
    // Translucent magenta gill ribs
    ctx.fillStyle = '#852465';
    for (let gx = 16; gx <= 38; gx += 4) {
      ctx.fillRect(gx, 27, 2, 10);
    }

    // Colossal Convoluted Bioluminescent Brain-Cap Dome!
    fillShadedEllipse(ctx, 27, 19 + pulse, 20, 14, ['#47123d', '#8c2270', '#d64aa8', '#ffa8e8'], 0.18);
    // Ridged cerebral brain-lobe grooves & neon chartreuse glowing spore veins!
    ctx.fillStyle = '#47123d';
    ctx.fillRect(14, 14 + pulse, 9, 2);
    ctx.fillRect(31, 14 + pulse, 9, 2);
    ctx.fillRect(21, 9 + pulse, 12, 2);
    ctx.fillRect(18, 19 + pulse, 18, 2);
    // Luminous chartreuse spore-warts crowning the Overmind cap!
    for (const [wx, wy, wsize] of [
      [13, 10 + pulse, 3],
      [25, 6 + pulse, 4],
      [37, 10 + pulse, 3],
      [9, 17 + pulse, 3],
      [42, 17 + pulse, 3],
    ]) {
      ctx.fillStyle = '#5eb83e';
      ctx.fillRect(wx, wy, wsize, wsize);
      ctx.fillStyle = '#d9ff8c';
      ctx.fillRect(wx, wy, Math.max(1, wsize - 1), Math.max(1, wsize - 1));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(wx, wy, 1, 1);
    }

    // Three Hypnotic Glowing Overmind Spore-Eyes staring out beneath the brain-cap!
    // Left & Right side eyes
    for (const ex of [15, 35]) {
      ctx.fillStyle = '#12051a';
      ctx.fillRect(ex, 22 + pulse, 5, 5);
      ctx.fillStyle = '#a3ff57';
      ctx.fillRect(ex + 1, 23 + pulse, 3, 3);
      ctx.fillStyle = '#12051a';
      ctx.fillRect(ex + 2, 24 + pulse, 1, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ex + 1, 23 + pulse, 1, 1);
    }
    // Giant Central Overmind Eye blazing with neon-chartreuse & magenta!
    fillShadedEllipse(ctx, 27, 25 + pulse, 6.2, 4.6, ['#12051a', '#260a33', '#3d104f', '#521766'], 0.08);
    fillShadedEllipse(ctx, 27, 25 + pulse, 4.0, 3.4, ['#388029', '#7be344', '#c9ff73', '#ffffff'], 0.08);
    ctx.fillStyle = '#12051a';
    ctx.fillRect(26, 23 + pulse, 2, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(25, 24 + pulse, 1, 2);

    // Dripping bioluminescent spore-fangs around lower fungal maw
    ctx.fillStyle = '#14061c';
    ctx.fillRect(19, 34, 16, 6);
    ctx.fillStyle = '#f576d1';
    ctx.fillRect(21, 35, 12, 3);
    ctx.fillStyle = '#e8ffd1';
    for (let fx = 20; fx <= 32; fx += 3) {
      ctx.fillRect(fx, 34, 2, 3);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };

  // BOSS 7: ASTRAEOS, THE GRAND ASTROLABE (54x54 true 1:1 — Radiant Celestial Eye encased in ornate gilded bezel!)
  const makeAstraeosBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(54, 54);
    const ctx = c.getContext('2d')!;
    const pulse = frame === 1 ? -1 : frame === 2 ? 1 : 0;

    // 4 Cardinal Antique-Brass Sunburst Astrolabe Finials crowning the outer frame!
    ctx.fillStyle = '#8c6520';
    ctx.fillRect(24, 2 + pulse, 6, 10);
    ctx.fillRect(24, 42 - pulse, 6, 10);
    ctx.fillRect(2 + pulse, 24, 10, 6);
    ctx.fillRect(42 - pulse, 24, 10, 6);
    ctx.fillStyle = '#f0c451';
    ctx.fillRect(25, 3 + pulse, 4, 8);
    ctx.fillRect(25, 43 - pulse, 4, 8);
    ctx.fillRect(3 + pulse, 25, 8, 4);
    ctx.fillRect(43 - pulse, 25, 8, 4);
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(26, 4 + pulse, 2, 4);
    ctx.fillRect(4 + pulse, 26, 4, 2);

    // Ornate Gilded Brass Astrolabe Inner Housing Ring
    fillShadedEllipse(ctx, 27, 27, 18.5, 18.5, ['#664412', '#a87822', '#e8b941', '#fff2a6'], 0.16);
    // Deep Midnight Cosmic Nebula Socket inside the brass astrolabe!
    fillShadedEllipse(ctx, 27, 27, 14.5, 14.5, ['#070a1f', '#141e4d', '#293e85', '#4c6ec4'], 0.18);
    // Tiny sparkling stars orbiting inside Astraeos's cosmic sclera!
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(17, 19, 1, 1);
    ctx.fillRect(36, 18, 1, 1);
    ctx.fillRect(18, 35, 1, 1);
    ctx.fillRect(35, 34, 1, 1);
    ctx.fillStyle = '#9ce8ff';
    ctx.fillRect(20, 29, 2, 1);
    ctx.fillRect(33, 23, 2, 1);

    // Radiant Starlight Sapphire-Violet-Gold Celestial Eye Core!
    fillShadedEllipse(ctx, 27, 27, 9.8, 9.8, ['#284b9e', '#5eaef5', '#b3f2ff', '#ffffff'], 0.12);
    // Inner Golden Zodiac Iris
    fillShadedEllipse(ctx, 27, 27, 5.8, 5.8, ['#996518', '#e8b638', '#ffe885', '#ffffff'], 0.1);
    // Vertical cosmic slit pupil blazing with violet-white singularity core!
    ctx.fillStyle = '#090924';
    ctx.fillRect(25, 22, 4, 10);
    ctx.fillStyle = frame === 2 ? '#ffffff' : '#d996ff';
    ctx.fillRect(26, 23, 2, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(24, 24, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };

  // FINALE BOSS: XANATHOS, UNDYING TYRANT (58x58 — Flesh Arch-Beholder & Phase 3 Death Tyrant Skull!)
  const makeXanathosFlesh = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(58, 58);
    const ctx = c.getContext('2d')!;
    const roar = frame === 1;

    // Massive Crimson-Obsidian Scaled Tyrant Sphere
    fillShadedEllipse(ctx, 29, 32, 21, 19.5, ['#260a12', '#521725', '#872a3c', '#bd4b5c'], 0.2);

    // Armored scaly brow ridges & bony cheek horns
    ctx.fillStyle = '#3d101b';
    ctx.fillRect(14, 17, 30, 4);
    ctx.fillStyle = '#bd4b5c';
    ctx.fillRect(15, 16, 28, 2);
    // Side bony spikes
    ctx.fillStyle = '#d9ccb4';
    ctx.fillRect(5, 25, 4, 4);
    ctx.fillRect(49, 25, 4, 4);
    ctx.fillRect(6, 36, 4, 3);
    ctx.fillRect(48, 36, 4, 3);

    // Floating Fractured Imperial Tarnished-Brass Crown!
    const cy = 5 + (roar ? -1 : 0);
    ctx.fillStyle = '#784e18';
    ctx.fillRect(16, cy + 5, 26, 4);
    ctx.fillStyle = '#e8b63d';
    ctx.fillRect(17, cy + 2, 4, 6);
    ctx.fillRect(26, cy, 6, 8);
    ctx.fillRect(37, cy + 2, 4, 6);
    ctx.fillStyle = '#fff2a8';
    ctx.fillRect(28, cy + 1, 2, 4);
    ctx.fillStyle = '#ff3849';
    ctx.fillRect(28, cy + 5, 2, 2);

    // Enormous Glaring Central Eye Socket (y = 21..33)
    fillShadedEllipse(ctx, 29, 27, 10, 6.5, ['#c7baa4', '#e8dec8', '#faf4e6', '#ffffff'], 0.08);
    // Blazing crimson-gold tyrant iris
    fillShadedEllipse(ctx, 29, 27, 4.5, 4.5, ['#7a1119', '#cf2530', '#ff6e42', '#ffe066'], 0.08);
    ctx.fillStyle = '#120306';
    ctx.fillRect(28, 24, 2, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(27, 25, 2, 2);

    // Colossal Fang-Lined Cavernous Maw
    const mawH = roar ? 12 : 9;
    ctx.fillStyle = '#14040a';
    ctx.fillRect(16, 37, 26, mawH);
    // Bifurcated tongue
    ctx.fillStyle = '#b82e45';
    ctx.fillRect(23, 39 + (roar ? 2 : 0), 12, mawH - 3);
    ctx.fillStyle = '#e85a6f';
    ctx.fillRect(24, 40 + (roar ? 2 : 0), 4, 3);
    ctx.fillRect(30, 40 + (roar ? 2 : 0), 4, 3);
    // Razor ivory needle fangs
    ctx.fillStyle = '#faf2e1';
    for (let tx = 18; tx <= 38; tx += 4) {
      ctx.fillRect(tx, 37, 2, 4);
      ctx.fillRect(tx + 1, 37 + mawH - 3, 2, 3);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };

  const makeXanathosSkull = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(58, 58);
    const ctx = c.getContext('2d')!;
    const flare = frame === 1;

    // Bleached Horned Death-Tyrant Floating Skull!
    fillShadedEllipse(ctx, 29, 31, 20, 18.5, ['#665e54', '#a69c8b', '#dfd5c0', '#fffaf0'], 0.18);
    // Deep skull cracks & hollow cheek recesses
    ctx.fillStyle = '#1c0b24';
    ctx.fillRect(11, 32, 6, 7);
    ctx.fillRect(41, 32, 6, 7);
    ctx.fillRect(20, 15, 2, 5);
    ctx.fillRect(38, 17, 1, 4);

    // Floating Spectral Cyan-Violet Crown
    const cy = 5 + (flare ? -1 : 0);
    ctx.fillStyle = '#5e2399';
    ctx.fillRect(16, cy + 5, 26, 4);
    ctx.fillStyle = '#b565ff';
    ctx.fillRect(17, cy + 2, 4, 6);
    ctx.fillRect(26, cy, 6, 8);
    ctx.fillRect(37, cy + 2, 4, 6);
    ctx.fillStyle = '#7cf0ff';
    ctx.fillRect(28, cy + 1, 2, 5);

    // Giant Hollow Central Eye Socket blazing with Necrotic Violet-Cyan Flame!
    fillShadedEllipse(ctx, 29, 27, 10.5, 7, ['#0b0414', '#2c0b47', '#7b2cbf', '#c77dff'], 0.12);
    fillShadedEllipse(ctx, 29, 27, 4.5, 4.5, ['#5c2399', '#a84dff', '#5ce1ff', '#ffffff'], 0.08);
    if (flare) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(28, 24, 2, 6);
      ctx.fillRect(26, 26, 6, 2);
    }

    // Skeletal Jawbone & Jagged Bone Teeth
    ctx.fillStyle = '#0e0617';
    ctx.fillRect(17, 38, 24, 10);
    ctx.fillStyle = '#fffaf0';
    for (let tx = 18; tx <= 38; tx += 4) {
      ctx.fillRect(tx, 38, 2, 5);
      ctx.fillRect(tx + 1, 44, 2, 4);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };

  // SECRET BOSS A: HIGH COMMANDER ALDRIC, THE EYE-SLAYER (54x54 plumed azure-gold commander w/ Mirrored Tower Aegis!)
  const makeAldricBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(54, 54);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 ? -1 : frame === 2 ? 1 : 0;

    // Flowing crimson-and-gold Guild Commander Cape behind armor
    ctx.fillStyle = '#6e1120';
    ctx.fillRect(11, 16 + bob, 32, 31);
    ctx.fillStyle = '#a81e32';
    ctx.fillRect(13, 18 + bob, 28, 28);
    ctx.fillStyle = '#e8b948';
    ctx.fillRect(13, 44 + bob, 28, 2);

    // Armored greaves & royal azure surcoat
    ctx.fillStyle = '#2d4773';
    ctx.fillRect(17, 36, 7, 14);
    ctx.fillRect(30, 36, 7, 14);
    ctx.fillStyle = '#8fa9cc';
    ctx.fillRect(18, 37, 5, 11);
    ctx.fillRect(31, 37, 5, 11);

    // Towering Mythril & Gold Plate Cuirass + Massive Pauldrons
    fillShadedEllipse(ctx, 27, 27 + bob, 13, 12, ['#1e3559', '#38629e', '#6da1de', '#cfe8ff'], 0.14);
    // Royal gold shoulder pauldrons
    fillShadedEllipse(ctx, 13, 22 + bob, 6, 5.5, ['#734d12', '#c48d24', '#ffd54f', '#fff8cc'], 0.12);
    fillShadedEllipse(ctx, 41, 22 + bob, 6, 5.5, ['#734d12', '#c48d24', '#ffd54f', '#fff8cc'], 0.12);

    // Severed-Eye Guild Heraldry across breastplate
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(23, 24 + bob, 8, 6);
    ctx.fillStyle = '#1b3a66';
    ctx.fillRect(25, 25 + bob, 4, 4);
    ctx.fillStyle = '#ff4757';
    ctx.fillRect(24, 28 + bob, 6, 1);

    // Crowned Azure Greathelm + Tall Crimson Plume Crest!
    ctx.fillStyle = '#c41e3a';
    ctx.fillRect(23, 2 + bob, 8, 9);
    ctx.fillStyle = '#ff596c';
    ctx.fillRect(24, 3 + bob, 5, 6);
    fillShadedEllipse(ctx, 27, 14 + bob, 7.5, 7.0, ['#243d66', '#4a77b8', '#8bb9f0', '#e6f4ff'], 0.12);
    // T-Visor blazing with disciplined gold resolve
    ctx.fillStyle = '#0d1424';
    ctx.fillRect(22, 13 + bob, 10, 3);
    ctx.fillRect(26, 13 + bob, 2, 6);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(23, 14 + bob, 2, 1);
    ctx.fillRect(29, 14 + bob, 2, 1);

    // Right Hand: Blazing Runic Greatsword raised high!
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(42, 24 + bob, 6, 3);
    ctx.fillStyle = '#dceeff';
    ctx.fillRect(44, 6 + bob, 4, 19);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(45, 7 + bob, 2, 17);

    // Left Arm: Massive Mirrored Azure-Gold TOWER AEGIS Greatshield!
    ctx.fillStyle = '#c48d24';
    ctx.fillRect(5, 19 + bob, 13, 25);
    ctx.fillStyle = '#2d63b8';
    ctx.fillRect(7, 21 + bob, 9, 21);
    ctx.fillStyle = '#7ac4ff';
    ctx.fillRect(8, 22 + bob, 4, 18); // Mirrored crystal sheen!
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(10, 26 + bob, 3, 10);
    ctx.fillRect(8, 30 + bob, 7, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };

  // SECRET BOSS B: XYRATH, ELDER BRAIN OF BLACK LOCH (62x62 towering pulsing Elder Brain w/ brine tendrils!)
  const makeXyrathBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(62, 62);
    const ctx = c.getContext('2d')!;
    const pulse = frame === 1 ? 1.5 : frame === 2 ? -1 : 0;
    const sway = frame === 1 ? -2 : frame === 2 ? 2 : 0;

    // 6 Writhing Beneath-Vat Turquoise & Magenta Neural Tendrils!
    const roots = [14, 21, 28, 34, 41, 47];
    for (let i = 0; i < roots.length; i++) {
      const rx = roots[i];
      const shift = i % 2 === 0 ? sway : -sway;
      ctx.fillStyle = '#5e1a6e';
      ctx.fillRect(rx - 2, 39, 4, 11);
      ctx.fillStyle = '#c942ba';
      ctx.fillRect(rx - 1 + shift, 45, 3, 10);
      ctx.fillStyle = '#5cf2de';
      ctx.fillRect(rx + shift, 52, 2, 5);
    }

    // Colossal Pulsing Elder-Brain Left & Right Hemispheres!
    fillShadedEllipse(ctx, 23, 26, 15 + pulse * 0.5, 16 + pulse * 0.4, ['#3b0d47', '#7d2087', '#c948c4', '#ff9ef7'], 0.16);
    fillShadedEllipse(ctx, 39, 26, 15 + pulse * 0.5, 16 + pulse * 0.4, ['#3b0d47', '#7d2087', '#c948c4', '#ff9ef7'], 0.16);
    fillShadedEllipse(ctx, 31, 24, 17, 14, ['#4d115c', '#992ba3', '#e05cd8', '#ffc4fc'], 0.14);

    // Deep Glowing Turquoise Synaptic Cortical Folds across the Elder Brain!
    ctx.fillStyle = '#196e73';
    ctx.fillRect(30, 11, 2, 28); // Central sulcus groove
    ctx.fillStyle = '#5cf2de';
    ctx.fillRect(15, 20, 9, 2);
    ctx.fillRect(38, 20, 9, 2);
    ctx.fillRect(18, 28, 8, 2);
    ctx.fillRect(36, 28, 8, 2);
    ctx.fillRect(21, 14, 6, 2);
    ctx.fillRect(35, 14, 6, 2);
    ctx.fillStyle = '#d9fffa';
    ctx.fillRect(17, 20, 3, 1);
    ctx.fillRect(40, 20, 3, 1);

    // 5 Luminous Psionic Third-Eye Ganglia crowning Xyrath's frontal cortex!
    const eyes: [number, number, number][] = [
      [31, 25, 4], // Grand central mind-eye!
      [21, 24, 2],
      [41, 24, 2],
      [25, 17, 2],
      [37, 17, 2],
    ];
    for (const [ex, ey, er] of eyes) {
      fillShadedEllipse(ctx, ex, ey, er + 1.5, er + 0.5, ['#0c1c29', '#19878c', '#5cf2de', '#ffffff'], 0.08);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ex - 1, ey - 1, 2, 2);
    }

    // Ornate floating Illithid Brine-Vat Collar Rim at base of brain-stem
    ctx.fillStyle = '#1e3559';
    ctx.fillRect(14, 38, 34, 6);
    ctx.fillStyle = '#5cf2de';
    ctx.fillRect(16, 39, 30, 2);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(28, 38, 6, 6);

    drawOutlineAroundOpaque(c);
    return c;
  };

  return {
    boss_ossuary: [makeOssuaryBoss(0), makeOssuaryBoss(1)],
    boss_matriarch: [makeMatriarchBoss(0), makeMatriarchBoss(1), makeMatriarchBoss(2)],
    boss_malakor: [makeMalakorBoss(0), makeMalakorBoss(1), makeMalakorBoss(2)],
    boss_ignis: [makeIgnisBoss(0), makeIgnisBoss(1), makeIgnisBoss(2)],
    boss_velora: [makeVeloraBoss(0), makeVeloraBoss(1), makeVeloraBoss(2)],
    boss_xylos: [makeXylosBoss(0), makeXylosBoss(1), makeXylosBoss(2)],
    boss_astraeos: [makeAstraeosBoss(0), makeAstraeosBoss(1), makeAstraeosBoss(2)],
    boss_xanathos_flesh: [makeXanathosFlesh(0), makeXanathosFlesh(1)],
    boss_xanathos_skull: [makeXanathosSkull(0), makeXanathosSkull(1)],
    boss_aldric: [makeAldricBoss(0), makeAldricBoss(1), makeAldricBoss(2)],
    boss_xyrath: [makeXyrathBoss(0), makeXyrathBoss(1), makeXyrathBoss(2)],
  };
}

let cachedAtlas: EnemySpriteAtlas | null = null;

export function getEnemyAtlas(): EnemySpriteAtlas {
  if (!cachedAtlas) {
    const reg = buildRegularEnemies();
    cachedAtlas = {
      ...reg,
      bosses: buildToweringBosses(),
    };
  }
  return cachedAtlas;
}
