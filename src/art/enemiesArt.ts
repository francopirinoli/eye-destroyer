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
    boss_aboleth: HTMLCanvasElement[];
  };
}

function buildRegularEnemies(): {
  regular: Record<string, HTMLCanvasElement[]>;
  knightBroken: HTMLCanvasElement[];
  glacierBroken: HTMLCanvasElement[];
} {
  const regular: Record<string, HTMLCanvasElement[]> = {};

  // 1. SKELETAL CRAWLER (24x24, 4-frame skittering Underdark Tomb Skitterer with tattered burial wrap & snapping jaw!)
  const skelPal = { h: '#fff8e8', b: '#e3d6bd', s: '#9e917c', d: '#544a42', e: '#ff4238', y: '#ffe36e' };
  const makeCrawler = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 24);
    const ctx = c.getContext('2d')!;
    const a = frame === 1 ? 2 : frame === 3 ? -1 : 0;
    const b = frame === 1 ? -1 : frame === 3 ? 2 : 0;
    const jawOpen = frame === 1 || frame === 2;
    const bob = frame % 2 === 1 ? -1 : 0;

    // 4 Articulated skittering bone spider-limbs with ivory knuckle joints
    ctx.fillStyle = skelPal.d;
    ctx.fillRect(3, 12 + a, 5, 2);
    ctx.fillRect(16, 12 + b, 5, 2);
    ctx.fillStyle = skelPal.b;
    ctx.fillRect(3, 11 + a, 5, 2);
    ctx.fillRect(1, 13 + a, 3, 5);
    ctx.fillRect(16, 11 + b, 5, 2);
    ctx.fillRect(20, 13 + b, 3, 5);
    // Lower clawed hind legs
    ctx.fillStyle = skelPal.s;
    ctx.fillRect(5, 16 + b, 3, 5);
    ctx.fillRect(16, 16 + a, 3, 5);
    ctx.fillStyle = skelPal.h;
    ctx.fillRect(4, 11 + a, 2, 1);
    ctx.fillRect(18, 11 + b, 2, 1);
    ctx.fillRect(1, 17 + a, 2, 1);
    ctx.fillRect(21, 17 + b, 2, 1);

    // Hunched Spine, Exposed Ribcage & Tattered Crypt-Linen Shroud!
    fillShadedEllipse(ctx, 12, 15 + bob, 4.8, 4.4, [skelPal.d, skelPal.s, skelPal.b, skelPal.h], 0.14);
    ctx.fillStyle = '#382a40';
    ctx.fillRect(8, 15 + bob, 8, 4);
    ctx.fillStyle = '#5c4669';
    ctx.fillRect(9, 15 + bob, 5, 2);
    ctx.fillStyle = skelPal.h;
    ctx.fillRect(8, 13 + bob, 3, 1);
    ctx.fillRect(13, 13 + bob, 3, 1);
    ctx.fillRect(8, 15 + bob, 2, 1);
    ctx.fillRect(14, 15 + bob, 2, 1);
    ctx.fillStyle = skelPal.b;
    ctx.fillRect(11, 12 + bob, 2, 7);

    // Sculpted Weathered Cranium with forehead crack & high cheekbones
    fillShadedEllipse(ctx, 12, 7 + bob, 5.8, 4.8, [skelPal.d, skelPal.s, skelPal.b, skelPal.h], 0.12);
    ctx.fillStyle = skelPal.d;
    ctx.fillRect(13, 3 + bob, 1, 2);
    ctx.fillRect(14, 4 + bob, 1, 1);
    // Snapping Mandible & Staggered Teeth
    ctx.fillStyle = skelPal.b;
    ctx.fillRect(8, 10 + bob, 8, jawOpen ? 4 : 2);
    ctx.fillStyle = INK;
    if (jawOpen) ctx.fillRect(9, 11 + bob, 6, 2);
    ctx.fillStyle = skelPal.h;
    ctx.fillRect(9, 10 + bob, 1, 1);
    ctx.fillRect(11, 10 + bob, 2, 1);
    ctx.fillRect(14, 10 + bob, 1, 1);
    // Deep Eye Cavities & Blazing Necrotic Ember Pinpoints
    ctx.fillStyle = INK;
    ctx.fillRect(8, 6 + bob, 3, 3);
    ctx.fillRect(13, 6 + bob, 3, 3);
    ctx.fillRect(11, 9 + bob, 2, 1);
    ctx.fillStyle = skelPal.e;
    ctx.fillRect(8, 7 + bob, 2, 2);
    ctx.fillRect(14, 7 + bob, 2, 2);
    ctx.fillStyle = skelPal.y;
    ctx.fillRect(9, 7 + bob, 1, 1);
    ctx.fillRect(14, 7 + bob, 1, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.crawler = [makeCrawler(0), makeCrawler(1), makeCrawler(2), makeCrawler(3)];

  // 2. HOODED EYE-CULTIST (24x28, 4 frames: [walkA, walkB, cast-windup, cast-flare]!)
  const makeCultist = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 28);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 ? -1 : 0;
    const windup = frame === 2;
    const flare = frame === 3;
    const casting = windup || flare;

    // Layered Crimson-Violet Underdark Robe with pleated shadow folds & tattered hem
    fillShadedEllipse(ctx, 10, 19 + bob, 6.8, 7.2, ['#160d24', '#2e1b45', '#4c2c6b', '#75489c'], 0.16);
    ctx.fillStyle = '#4f182e';
    ctx.fillRect(6, 15 + bob, 8, 9);
    ctx.fillStyle = '#7d2444';
    ctx.fillRect(7, 15 + bob, 5, 7);
    // Tattered robe hem swishing with stride
    ctx.fillStyle = '#160d24';
    ctx.fillRect(4, 23, 13, 3);
    ctx.fillStyle = '#2e1b45';
    ctx.fillRect(5 + (frame % 2), 24, 3, 3);
    ctx.fillRect(10, 24, 3, 3);
    ctx.fillRect(14 - (frame % 2), 24, 2, 3);

    // Ornate Gold Beholder-Eye Occult Stole & Dangling Skull Seal
    ctx.fillStyle = '#a87a24';
    ctx.fillRect(9, 13 + bob, 3, 9);
    ctx.fillStyle = '#ffe073';
    ctx.fillRect(10, 14 + bob, 1, 7);
    ctx.fillRect(8, 15 + bob, 5, 2);
    ctx.fillStyle = casting ? '#ff5978' : '#b832e6';
    ctx.fillRect(10, 15 + bob, 1, 2);

    // Sculpted Pointed Cathedral Cowl Hood with Gold Trim
    fillShadedEllipse(ctx, 10, 8 + bob, 5.4, 5.6, ['#160d24', '#311d4a', '#533278', '#8053ad'], 0.12);
    ctx.fillStyle = '#533278';
    ctx.fillRect(9, 2 + bob, 3, 3);
    ctx.fillStyle = '#e0b048';
    ctx.fillRect(6, 11 + bob, 9, 1);
    // Abyssal void shadow inside hood + twin blazing ruby zealot eyes
    ctx.fillStyle = '#07040d';
    ctx.fillRect(7, 6 + bob, 7, 5);
    ctx.fillStyle = flare ? '#ffffff' : windup ? '#ff8ca8' : '#ff334b';
    ctx.fillRect(8, 8 + bob, 2, 2);
    ctx.fillRect(11, 8 + bob, 2, 2);
    if (casting) {
      ctx.fillStyle = '#fff5c2';
      ctx.fillRect(8, 8 + bob, 1, 1);
      ctx.fillRect(12, 8 + bob, 1, 1);
    }

    // Crooked Bone-and-Iron Skull Staff (hoisted high during cast windup & blazing arcane flare!)
    const staffY = flare ? 1 : windup ? 3 : 6 + bob;
    ctx.fillStyle = '#473326';
    ctx.fillRect(18, staffY + 5, 2, 18 - (casting ? 3 : 0));
    ctx.fillStyle = '#9e7854';
    ctx.fillRect(18, staffY + 5, 1, 15);
    // Miniature ivory skull mount + glowing occult gemstone
    ctx.fillStyle = '#e8dec5';
    ctx.fillRect(17, staffY + 3, 4, 3);
    ctx.fillStyle = flare ? '#ff4288' : windup ? '#d44aff' : '#9430cc';
    ctx.fillRect(16, staffY, 6, 4);
    ctx.fillStyle = flare ? '#ffffff' : '#f2c2ff';
    ctx.fillRect(18, staffY + 1, 2, 2);
    if (casting) {
      ctx.fillStyle = flare ? '#fff5cc' : '#ff99cc';
      ctx.fillRect(15, staffY + 1, 1, 2);
      ctx.fillRect(22, staffY + 1, 1, 2);
      ctx.fillRect(18, Math.max(0, staffY - 1), 2, 1);
      if (flare) {
        ctx.fillStyle = '#ff4288';
        ctx.fillRect(14, staffY + 2, 1, 1);
        ctx.fillRect(23, staffY + 2, 1, 1);
      }
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.cultist = [makeCultist(0), makeCultist(1), makeCultist(2), makeCultist(3)];

  // 3. GELATINOUS ACID SLIME (24x22, 4-frame translucent emerald ooze with suspended skull & rusted dagger!)
  const makeSlime = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 22);
    const ctx = c.getContext('2d')!;
    const rx = frame === 1 ? 10.2 : frame === 3 ? 8.4 : 9.4;
    const ry = frame === 1 ? 6.4 : frame === 3 ? 8.4 : 7.4;
    const cy = 19 - ry;

    // Outer translucent emerald ooze dome with Bayer highlights
    fillShadedEllipse(ctx, 12, cy, rx, ry, ['#0d3b1d', '#1f7d38', '#48db5d', '#b8ff85'], 0.22);
    // Wet dripping puddle skirt
    ctx.fillStyle = '#0d3b1d';
    ctx.fillRect(Math.round(12 - rx), 17, Math.round(rx * 2), 3);
    ctx.fillStyle = '#299c46';
    ctx.fillRect(Math.round(12 - rx + 2), 18, Math.round(rx * 2 - 4), 2);
    // Trailing side ooze pseudopod droplets
    ctx.fillStyle = '#48db5d';
    ctx.fillRect(Math.round(12 - rx - 1), 18, 2, 2);
    ctx.fillRect(Math.round(12 + rx - 1), 18, 2, 2);

    // Submerged miniature weathered skull + rusted iron dagger floating inside the gelatinous belly!
    const skY = Math.round(cy + (frame % 2 === 0 ? 0 : 1));
    ctx.fillStyle = '#d4e8b8';
    ctx.fillRect(13, skY - 2, 5, 5);
    ctx.fillStyle = '#154723';
    ctx.fillRect(14, skY, 1, 2);
    ctx.fillRect(16, skY, 1, 2);
    ctx.fillStyle = '#a3b888';
    ctx.fillRect(14, skY + 3, 3, 1);
    // Floating rusted dagger hilt inside left flank
    ctx.fillStyle = '#9eb8a4';
    ctx.fillRect(5, skY + 1, 2, 4);
    ctx.fillStyle = '#c98e4b';
    ctx.fillRect(4, skY + 1, 4, 1);

    // Expressive dark glossy slime eyes + specular gleam crescent
    ctx.fillStyle = '#061c0d';
    ctx.fillRect(7, Math.round(cy - 1), 2, 3);
    ctx.fillRect(11, Math.round(cy - 1), 2, 3);
    ctx.fillStyle = '#f5ffe3';
    ctx.fillRect(6, Math.round(cy - ry + 2), 4, 2);
    ctx.fillRect(7, Math.round(cy - 1), 1, 1);
    ctx.fillRect(11, Math.round(cy - 1), 1, 1);

    // Rising translucent acid gas bubbles
    ctx.fillStyle = '#deffbd';
    ctx.fillRect(16, Math.round(cy + 3 - frame * 1.4), 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(16, Math.round(cy + 3 - frame * 1.4), 1, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.slime = [makeSlime(0), makeSlime(1), makeSlime(2), makeSlime(3)];

  // 4. DEEP-CAVERN DIRE BAT (26x20, 4-frame sweeping membrane wings with bone struts & snarling fangs!)
  const makeBat = (wingPhase: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 20);
    const ctx = c.getContext('2d')!;
    const bodyY = wingPhase === 0 ? 10 : wingPhase === 2 ? 7 : 9;
    const wy = wingPhase === 0 ? 2 : wingPhase === 1 ? 8 : wingPhase === 2 ? 14 : 9;

    const drawWing = (sign: number) => {
      for (let i = 1; i <= 9; i++) {
        const px = 13 + sign * (2 + i);
        const span = Math.max(2, 7 - Math.floor(i * 0.45));
        const py = Math.round(bodyY + (wy - bodyY) * (i / 7));
        // Dark indigo-crimson membrane with scalloped bottom notches
        ctx.fillStyle = i % 3 === 0 ? '#3d1c3b' : '#261838';
        ctx.fillRect(px, py - 1, 1, span - (i % 3 === 0 ? 1 : 0));
        // Pale bone-arm upper leading strut + wing-thumb claw
        ctx.fillStyle = i <= 4 ? '#785e96' : '#574273';
        ctx.fillRect(px, py - 1, 1, 1);
        if (i === 4) {
          ctx.fillStyle = '#e8dec5';
          ctx.fillRect(px, py - 2, 1, 1);
        }
      }
    };
    drawWing(-1);
    drawWing(1);

    // Muscular furry bat torso, ribbed chest & tall tufted devil ears
    fillShadedEllipse(ctx, 13, bodyY, 3.8, 4.4, ['#1a1129', '#382552', '#5b427d', '#876cad'], 0.12);
    ctx.fillStyle = '#382552';
    ctx.fillRect(9, bodyY - 7, 2, 4);
    ctx.fillRect(15, bodyY - 7, 2, 4);
    ctx.fillStyle = '#9c4c6e';
    ctx.fillRect(10, bodyY - 5, 1, 2);
    ctx.fillRect(15, bodyY - 5, 1, 2);
    // Glowing ruby predator eyes & gleaming ivory fangs
    ctx.fillStyle = '#ff3849';
    ctx.fillRect(10, bodyY - 1, 2, 2);
    ctx.fillRect(14, bodyY - 1, 2, 2);
    ctx.fillStyle = '#ffe899';
    ctx.fillRect(11, bodyY - 1, 1, 1);
    ctx.fillRect(14, bodyY - 1, 1, 1);
    ctx.fillStyle = '#140612';
    ctx.fillRect(11, bodyY + 1, 4, 2);
    ctx.fillStyle = '#fff8e8';
    ctx.fillRect(11, bodyY + 1, 1, 2);
    ctx.fillRect(14, bodyY + 1, 1, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.bat = [makeBat(0), makeBat(1), makeBat(2), makeBat(3)];

  // 4b. OSSUARY BONE-ARCHER (24x28, 4 frames: [walkA, walkB, bow-draw-windup, arrow-release]!)
  const makeBoneArcher = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 28);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 ? -1 : 0;
    const aiming = frame === 2;
    const release = frame === 3;

    // Arrow-packed leather quiver over left shoulder
    ctx.fillStyle = '#5c3820';
    ctx.fillRect(3, 8 + bob, 3, 8);
    ctx.fillStyle = '#a36b42';
    ctx.fillRect(4, 9 + bob, 1, 6);
    ctx.fillStyle = '#fff5e0';
    ctx.fillRect(2, 5 + bob, 2, 3);
    ctx.fillRect(5, 5 + bob, 2, 3);
    ctx.fillStyle = '#d93848';
    ctx.fillRect(2, 5 + bob, 1, 2);
    ctx.fillRect(5, 5 + bob, 1, 2);

    // Tattered crypt-ranger cloak, bronze shoulder pauldron & exposed ribs
    ctx.fillStyle = '#1c1529';
    ctx.fillRect(5, 12 + bob, 11, 11);
    ctx.fillStyle = '#36274d';
    ctx.fillRect(6, 12 + bob, 8, 9);
    // Tarnished bronze shoulder pauldron
    ctx.fillStyle = '#9e7232';
    ctx.fillRect(5, 11 + bob, 4, 3);
    ctx.fillStyle = '#f2cc72';
    ctx.fillRect(6, 11 + bob, 2, 1);
    // Exposed ivory ribs
    ctx.fillStyle = '#e8dec5';
    ctx.fillRect(9, 14 + bob, 4, 1);
    ctx.fillRect(9, 16 + bob, 4, 1);
    ctx.fillRect(9, 18 + bob, 3, 1);
    // Striding skeletal shin-bones
    const lOff = frame === 1 ? 1 : 0;
    ctx.fillStyle = '#d9ccb2';
    ctx.fillRect(7, 22 + lOff, 2, 5 - lOff);
    ctx.fillRect(12, 23 - lOff, 2, 4 + lOff);

    // Hooded Skeletal Sniper Skull with blazing eye-sockets
    fillShadedEllipse(ctx, 11, 7 + bob, 5.2, 5.2, ['#191224', '#312345', '#4f3a6b', '#755999'], 0.12);
    ctx.fillStyle = '#f2e8d2';
    ctx.fillRect(8, 5 + bob, 6, 6);
    ctx.fillStyle = '#a3957e';
    ctx.fillRect(9, 10 + bob, 4, 2);
    ctx.fillStyle = INK;
    ctx.fillRect(8, 6 + bob, 2, 2);
    ctx.fillRect(12, 6 + bob, 2, 2);
    ctx.fillStyle = aiming ? '#ff384b' : release ? '#fff0a6' : '#ff9938';
    ctx.fillRect(9, 6 + bob, 1, 2);
    ctx.fillRect(12, 6 + bob, 1, 2);

    // Sculpted Spinal-Bone Recurve Longbow on right side!
    const bowX = aiming ? 18 : 17;
    ctx.fillStyle = '#d9ccb2';
    ctx.fillRect(bowX - 1, 5 + bob, 2, 3);
    ctx.fillRect(bowX, 8 + bob, 2, 9);
    ctx.fillRect(bowX - 1, 17 + bob, 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bowX, 9 + bob, 1, 7);
    // Taut bowstring (pulled deep on frame 2, snapping forward on frame 3!)
    ctx.fillStyle = '#b8ab96';
    ctx.fillRect(bowX - (aiming ? 4 : release ? 1 : 2), 7 + bob, 1, 11);
    if (aiming || release) {
      ctx.fillStyle = '#fff5d6';
      ctx.fillRect(bowX - (aiming ? 4 : 0), 12 + bob, aiming ? 8 : 5, 1);
      ctx.fillStyle = '#ff3852';
      ctx.fillRect(bowX + (aiming ? 3 : 4), 11 + bob, 2, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bowX + (aiming ? 4 : 5), 12 + bob, 1, 1);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.bone_archer = [makeBoneArcher(0), makeBoneArcher(1), makeBoneArcher(2), makeBoneArcher(3)];

  // 4c. GRAVE LANTERN WISP (24x26, 4 frames: Gothic iron crypt lantern housing swirling ectoplasm skull!)
  const makeGraveWisp = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 26);
    const ctx = c.getContext('2d')!;
    const sway = frame === 1 ? -1 : frame === 3 ? 1 : 0;
    const flare = frame === 2;

    // Swirling ethereal teal-gold ectoplasm spirit tail beneath lantern
    ctx.fillStyle = '#297a78';
    ctx.fillRect(9 + sway, 19, 6, 3);
    ctx.fillStyle = '#6cf5d5';
    ctx.fillRect(10 - sway, 21, 4, 3);
    ctx.fillStyle = '#ffe880';
    ctx.fillRect(11 + sway, 20, 2, 2);
    ctx.fillStyle = '#d9fff6';
    ctx.fillRect(11 - sway, 23, 2, 2);

    // Ornate wrought-iron ring chain & Gothic pointed lantern roof spire
    ctx.fillStyle = '#807891';
    ctx.fillRect(10, 1, 4, 3);
    ctx.fillStyle = INK;
    ctx.fillRect(11, 2, 2, 1);
    ctx.fillStyle = '#332c40';
    ctx.fillRect(6, 4, 12, 4);
    ctx.fillStyle = '#6d6480';
    ctx.fillRect(8, 4, 8, 2);
    ctx.fillStyle = '#a89ec2';
    ctx.fillRect(10, 4, 4, 1);

    // Glowing Amber-Cyan Glass Chamber with Haunted Spirit Skull flickering inside!
    ctx.fillStyle = flare ? '#ff9c38' : '#cc7822';
    ctx.fillRect(7, 8, 10, 9);
    ctx.fillStyle = flare ? '#fff099' : '#ffcc4d';
    ctx.fillRect(8, 9, 8, 7);
    // Tiny haunted spirit skull silhouette inside the lantern flame
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(9 + (sway > 0 ? 1 : 0), 10, 5, 5);
    ctx.fillStyle = '#140c1f';
    ctx.fillRect(10 + (sway > 0 ? 1 : 0), 11, 1, 2);
    ctx.fillRect(12 + (sway > 0 ? 1 : 0), 11, 1, 2);
    ctx.fillStyle = '#6cf5d5';
    ctx.fillRect(10 + (sway > 0 ? 1 : 0), 11, 1, 1);
    ctx.fillRect(12 + (sway > 0 ? 1 : 0), 11, 1, 1);

    // Wrought-Iron Vertical Cage Bars, Side Finials & Plinth
    ctx.fillStyle = '#252030';
    ctx.fillRect(5, 8, 2, 9);
    ctx.fillRect(17, 8, 2, 9);
    ctx.fillRect(11, 8, 2, 9);
    ctx.fillRect(6, 17, 12, 2);
    ctx.fillStyle = '#857d99';
    ctx.fillRect(5, 8, 1, 8);
    ctx.fillRect(17, 8, 1, 8);
    ctx.fillRect(7, 17, 10, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.grave_wisp = [makeGraveWisp(0), makeGraveWisp(1), makeGraveWisp(2), makeGraveWisp(3)];

  // 4d. MIRE LURKER (28x24, 4 frames: [waddleA, waddleB, breach-windup, venom-snap] — Underdark Acid Salamander!)
  const makeMireLurker = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(28, 24);
    const ctx = c.getContext('2d')!;
    const windup = frame === 2;
    const snap = frame === 3;
    const lunging = windup || snap;
    const step = frame === 1 ? 1 : 0;

    // Swishing Finned Amphibian Tail curving behind right
    const tailWag = step ? -1 : snap ? 1 : 0;
    ctx.fillStyle = '#133329';
    ctx.fillRect(19, 14 + tailWag, 7, 5);
    ctx.fillStyle = '#36785c';
    ctx.fillRect(20, 14 + tailWag, 5, 3);
    ctx.fillStyle = '#7bf5bc';
    ctx.fillRect(21, 13 + tailWag, 4, 1);

    // Muscular Mottled Cistern Salamander Torso
    fillShadedEllipse(ctx, 13, lunging ? 13 : 14, 8.8, lunging ? 6.4 : 5.8, ['#102b22', '#26614a', '#4fa378', '#a3f5ad'], 0.2);
    // Bioluminescent Dorsal Spines & Acid Mottling
    ctx.fillStyle = '#a8ff8c';
    ctx.fillRect(9, 9, 2, 2);
    ctx.fillRect(13, 8, 2, 2);
    ctx.fillRect(17, 10, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(13, 8, 1, 1);

    // Webbed Clawed Amphibian Feet
    ctx.fillStyle = '#1b4737';
    ctx.fillRect(4 + step, 18, 5, 4);
    ctx.fillRect(15 - step, 18, 5, 4);
    ctx.fillStyle = '#7bd9a8';
    ctx.fillRect(4 + step, 18, 3, 1);
    ctx.fillRect(16 - step, 18, 3, 1);

    // Broad Axolotl-Salamander Head & Feathered Bioluminescent Coral Gills!
    fillShadedEllipse(ctx, 11, lunging ? 8 : 9, 7.2, 5.2, ['#14362b', '#337558', '#66ba89', '#c8ffbe'], 0.14);
    // Feathered crimson-coral external gill fronds flaring on breach!
    const gillFlare = lunging ? 1 : 0;
    ctx.fillStyle = '#b83254';
    ctx.fillRect(2 - gillFlare, 7, 3, 5);
    ctx.fillRect(18 + gillFlare, 7, 3, 5);
    ctx.fillStyle = '#ff7da0';
    ctx.fillRect(2 - gillFlare, 7, 2, 2);
    ctx.fillRect(19 + gillFlare, 7, 2, 2);
    ctx.fillRect(2 - gillFlare, 10, 2, 1);
    ctx.fillRect(19 + gillFlare, 10, 2, 1);

    // Bulbous Golden Slit-Eyes perched high on brow
    ctx.fillStyle = INK;
    ctx.fillRect(6, 3, 4, 4);
    ctx.fillRect(12, 3, 4, 4);
    ctx.fillStyle = lunging ? '#fff280' : '#f2b830';
    ctx.fillRect(7, 4, 2, 2);
    ctx.fillRect(13, 4, 2, 2);
    ctx.fillStyle = INK;
    ctx.fillRect(8, 4, 1, 2);
    ctx.fillRect(14, 4, 1, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(7, 4, 1, 1);
    ctx.fillRect(13, 4, 1, 1);

    // Wide Dripping-Venom Predator Maw!
    if (lunging) {
      ctx.fillStyle = '#140818';
      ctx.fillRect(5, 10, 12, snap ? 6 : 5);
      ctx.fillStyle = '#52e873';
      ctx.fillRect(6, 12, 10, snap ? 3 : 2);
      ctx.fillStyle = '#ebffd9';
      ctx.fillRect(8, 12, 6, 1);
      // Needle amphibian fangs + dripping venom globule on strike
      ctx.fillStyle = '#fff8e6';
      ctx.fillRect(6, 10, 1, 2);
      ctx.fillRect(9, 10, 1, 2);
      ctx.fillRect(12, 10, 1, 2);
      ctx.fillRect(15, 10, 1, 2);
      if (snap) {
        ctx.fillStyle = '#8cff78';
        ctx.fillRect(10, 16, 2, 2);
      }
    } else {
      ctx.fillStyle = '#10241d';
      ctx.fillRect(6, 11, 10, 2);
      ctx.fillStyle = '#6ef57e';
      ctx.fillRect(7, 12, 2, 1);
      ctx.fillRect(13, 12, 2, 1);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.mire_lurker = [makeMireLurker(0), makeMireLurker(1), makeMireLurker(2), makeMireLurker(3)];

  // 4e. BARNACLE SHELLBACK (28x28, 4 frames: [crawlA, crawlB, spiked-shell-spin, shell-ricochet] — Deep Armored Crab!)
  const makeShellback = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(28, 28);
    const ctx = c.getContext('2d')!;
    const shelled = frame >= 2;
    const step = frame === 1 ? 1 : 0;

    if (shelled) {
      const spinAlt = frame === 3;
      // Retracted Spiked Barnacle Fortress Sphere (heavy ricochet carapace!)
      fillShadedEllipse(ctx, 14, 14, 10.2, 9.8, ['#112029', '#254857', '#4f7f8c', '#a8ded9'], 0.22);
      ctx.fillStyle = '#182f38';
      ctx.fillRect(6, 13, 16, 2);
      ctx.fillStyle = '#dcfff7';
      ctx.fillRect(9, 8, 7, 2);
      // 8 Radiating Ivory Barnacle Spikes (rotating shimmer between frame 2 & 3!)
      const spikes: [number, number][] = spinAlt
        ? [[12, 1], [12, 24], [1, 12], [24, 12], [4, 5], [21, 5], [4, 20], [21, 20]]
        : [[13, 1], [13, 24], [1, 13], [24, 13], [5, 4], [20, 4], [5, 21], [20, 21]];
      for (const [sx, sy] of spikes) {
        ctx.fillStyle = '#bfb49b';
        ctx.fillRect(sx, sy, 3, 3);
        ctx.fillStyle = '#fffaf0';
        ctx.fillRect(sx, sy, 2, 1);
      }
      // Encrusted barnacle crater & sea-moss patch
      ctx.fillStyle = '#e0d6be';
      ctx.fillRect(15, 9, 5, 5);
      ctx.fillStyle = '#1b313a';
      ctx.fillRect(16, 10, 3, 3);
      ctx.fillStyle = '#6cf0b4';
      ctx.fillRect(7, 16, 4, 3);

      drawOutlineAroundOpaque(c);
      return c;
    }

    const bob = step ? -1 : 0;
    // Articulated armored crustacean walking legs
    ctx.fillStyle = '#1f313b';
    ctx.fillRect(4, 20 + step, 4, 5);
    ctx.fillRect(9, 21 - step, 4, 5);
    ctx.fillRect(15, 21 + step, 4, 5);
    ctx.fillRect(20, 20 - step, 4, 5);
    ctx.fillStyle = '#58848f';
    ctx.fillRect(5, 20 + step, 2, 2);
    ctx.fillRect(21, 20 - step, 2, 2);

    // Towering Domed Sea-Stone Barnacle Carapace
    fillShadedEllipse(ctx, 14, 13 + bob, 10.6, 8.8, ['#112029', '#254857', '#4f7f8c', '#a8ded9'], 0.2);
    // Jagged upper ivory spines & encrusted barnacle towers
    ctx.fillStyle = '#ebe1c8';
    ctx.fillRect(7, 3 + bob, 3, 4);
    ctx.fillRect(12, 1 + bob, 4, 5);
    ctx.fillRect(18, 3 + bob, 3, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(8, 3 + bob, 1, 2);
    ctx.fillRect(13, 2 + bob, 2, 2);
    ctx.fillRect(19, 3 + bob, 1, 2);
    // Side barnacle colony & glowing sea-moss clump
    ctx.fillStyle = '#ded4bc';
    ctx.fillRect(17, 10 + bob, 5, 4);
    ctx.fillStyle = '#1d323b';
    ctx.fillRect(18, 11 + bob, 3, 2);
    ctx.fillStyle = '#52e69c';
    ctx.fillRect(6, 9 + bob, 4, 4);
    ctx.fillStyle = '#b8ffcf';
    ctx.fillRect(7, 9 + bob, 2, 2);

    // Deep Shadowed Armored Brow Slit + Fierce Glowing Coral Eyes
    ctx.fillStyle = '#091014';
    ctx.fillRect(6, 16 + bob, 16, 5);
    ctx.fillStyle = '#ff5938';
    ctx.fillRect(9, 17 + bob, 3, 3);
    ctx.fillRect(16, 17 + bob, 3, 3);
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(9, 17 + bob, 1, 1);
    ctx.fillRect(16, 17 + bob, 1, 1);

    // Heavy Serrated Crimson-Coral Lobster Pincer Claws!
    ctx.fillStyle = '#7a2b26';
    ctx.fillRect(1, 15 + step, 5, 7);
    ctx.fillRect(22, 15 - step, 5, 7);
    ctx.fillStyle = '#db624d';
    ctx.fillRect(1, 15 + step, 4, 3);
    ctx.fillRect(23, 15 - step, 4, 3);
    ctx.fillStyle = '#ffb599';
    ctx.fillRect(2, 15 + step, 2, 1);
    ctx.fillRect(24, 15 - step, 2, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.shellback = [makeShellback(0), makeShellback(1), makeShellback(2), makeShellback(3)];

  // 4f. FLASK ALCHEMIST (26x28, 4 frames: [scuttleA, scuttleB, hoist-flask, hurl-flask] — Mad Underdark Apothecary!)
  const makeAlchemist = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 28);
    const ctx = c.getContext('2d')!;
    const hoist = frame === 2;
    const hurl = frame === 3;
    const step = frame === 1 ? 1 : 0;
    const bob = step ? -1 : 0;

    // Bubbling Brass Alembic Tank & Coiled Glass Tubing strapped to left back!
    ctx.fillStyle = '#6e4526';
    ctx.fillRect(2, 10 + bob, 5, 10);
    ctx.fillStyle = '#d49a4c';
    ctx.fillRect(3, 10 + bob, 3, 2);
    ctx.fillRect(3, 18 + bob, 3, 2);
    ctx.fillStyle = hoist || hurl ? '#ff7733' : '#3ad666';
    ctx.fillRect(3, 12 + bob, 3, 6);
    ctx.fillStyle = hoist || hurl ? '#fff099' : '#c8ff99';
    ctx.fillRect(4, 13 + bob - (frame % 2), 1, 2);

    // Stained Indigo-Plum Apothecary Coat, Leather Apron & Potion Bandolier
    fillShadedEllipse(ctx, 12, 18 + bob, 7.0, 6.8, ['#160d24', '#311e4a', '#523473', '#7d56a3'], 0.16);
    ctx.fillStyle = '#47251a';
    ctx.fillRect(8, 15 + bob, 8, 9);
    ctx.fillStyle = '#995c3d';
    ctx.fillRect(8, 15 + bob, 8, 1);
    ctx.fillStyle = '#ff852e';
    ctx.fillRect(9, 17 + bob, 2, 3);
    ctx.fillStyle = '#58f273';
    ctx.fillRect(13, 17 + bob, 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(9, 17 + bob, 1, 1);
    ctx.fillRect(13, 17 + bob, 1, 1);
    // Scurrying buckled boots
    ctx.fillStyle = '#1f1429';
    ctx.fillRect(7 + step, 23, 4, 4);
    ctx.fillRect(13 - step, 23, 4, 4);

    // Hunched Hooded Gremlin Head + Oversized Asymmetric Magnifying Brass Goggles!
    fillShadedEllipse(ctx, 12, 8 + bob, 5.4, 4.8, ['#160d24', '#362252', '#5b3d80', '#8a64b5'], 0.12);
    ctx.fillStyle = '#291c33';
    ctx.fillRect(7, 7 + bob, 10, 5);
    // Asymmetric brass goggle rims
    ctx.fillStyle = '#d99e48';
    ctx.fillRect(6, 5 + bob, 6, 6);
    ctx.fillRect(13, 7 + bob, 5, 4);
    ctx.fillStyle = '#fff0a8';
    ctx.fillRect(7, 5 + bob, 4, 1);
    // Glowing cyan/amber apothecary lenses
    ctx.fillStyle = hoist || hurl ? '#ffae38' : '#52e6ff';
    ctx.fillRect(7, 6 + bob, 4, 4);
    ctx.fillRect(14, 8 + bob, 3, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(8, 7 + bob, 1, 1);
    ctx.fillRect(14, 8 + bob, 1, 1);

    // Bubbling Volatile Alchemy Jug (hoisted overhead on windup, hurled forward on strike!)
    const fx = hurl ? 19 : 18;
    const fy = hoist ? 1 : hurl ? 6 : 12 + bob;
    ctx.fillStyle = '#d99e62';
    ctx.fillRect(fx + 2, fy, 2, 2);
    ctx.fillStyle = hoist || hurl ? '#ff4f1f' : '#26a844';
    ctx.fillRect(fx, fy + 2, 6, 6);
    ctx.fillStyle = hoist || hurl ? '#ffe866' : '#94ff78';
    ctx.fillRect(fx + 1, fy + 3, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(fx + 2, fy + 3, 1, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.alchemist = [makeAlchemist(0), makeAlchemist(1), makeAlchemist(2), makeAlchemist(3)];

  // 4g. BRASS AUTOMATON (28x30, 4 frames: [marchA, marchB, chest-charge, beam-blast] — Clockwork Shield-Guardian!)
  const makeAutomaton = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(28, 30);
    const ctx = c.getContext('2d')!;
    const charging = frame === 2;
    const blasting = frame === 3;
    const firing = charging || blasting;
    const step = frame === 1 ? 1 : 0;
    const bob = step ? -1 : 0;

    // Articulated Riveted Iron-Brass Piston Legs
    ctx.fillStyle = '#3d241b';
    ctx.fillRect(7, 21 + step, 5, 7 - step);
    ctx.fillRect(16, 22 - step, 5, 6 + step);
    ctx.fillStyle = '#b57644';
    ctx.fillRect(8, 22 + step, 3, 5 - step);
    ctx.fillRect(17, 22 - step, 3, 5);
    ctx.fillStyle = '#ffe2a8';
    ctx.fillRect(8, 22 + step, 1, 3);
    ctx.fillRect(17, 22 - step, 1, 3);

    // Broad Riveted Hammered-Copper Boiler Torso Chassis
    ctx.fillStyle = '#3d231a';
    ctx.fillRect(5, 10 + bob, 18, 12);
    ctx.fillStyle = '#8c5334';
    ctx.fillRect(6, 11 + bob, 16, 10);
    ctx.fillStyle = '#d99657';
    ctx.fillRect(6, 11 + bob, 14, 3);
    ctx.fillRect(6, 11 + bob, 3, 9);
    // Burnished brass rivets
    ctx.fillStyle = '#fff0bd';
    ctx.fillRect(7, 12 + bob, 1, 1);
    ctx.fillRect(20, 12 + bob, 1, 1);
    ctx.fillRect(7, 19 + bob, 1, 1);
    ctx.fillRect(20, 19 + bob, 1, 1);

    // Twin Steam-Vent Smokestacks + Spinning Gear Shoulder Pauldrons & Piston Gauntlets!
    ctx.fillStyle = '#544e5e';
    ctx.fillRect(4, 4 + bob, 3, 6);
    ctx.fillRect(21, 4 + bob, 3, 6);
    ctx.fillStyle = firing ? '#8cf5ff' : '#a8a2b8';
    ctx.fillRect(5, 3 + bob - (frame % 2), 1, 2);
    ctx.fillRect(22, 3 + bob - ((frame + 1) % 2), 1, 2);
    ctx.fillStyle = '#6e3f26';
    ctx.fillRect(1, 10 + bob, 5, 10);
    ctx.fillRect(22, 10 + bob, 5, 10);
    ctx.fillStyle = '#e0a268';
    ctx.fillRect(2, 11 + bob, 3, 5);
    ctx.fillRect(23, 11 + bob, 3, 5);
    ctx.fillStyle = '#ffe899';
    ctx.fillRect(2, 12 + bob + (step ? 1 : 0), 2, 1);
    ctx.fillRect(24, 12 + bob + (step ? 0 : 1), 2, 1);

    // Iris-Opening Cyan Aether-Lens Chest Cannon (flares blinding white on beam blast!)
    ctx.fillStyle = INK;
    ctx.fillRect(9, 13 + bob, 10, 7);
    ctx.fillStyle = blasting ? '#c4fbff' : charging ? '#6cf0ff' : '#22829c';
    ctx.fillRect(10, 14 + bob, 8, 5);
    ctx.fillStyle = firing ? '#ffffff' : '#7af5ff';
    ctx.fillRect(11, 15 + bob, 6, 3);
    if (blasting) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(7, 15 + bob, 14, 3);
      ctx.fillStyle = '#5ce1ff';
      ctx.fillRect(6, 16 + bob, 16, 1);
    }

    // Domed Brass Cyclops Automaton Helm & Visor Slit
    fillShadedEllipse(ctx, 14, 6 + bob, 5.2, 4.2, ['#3d231a', '#8c5334', '#d99657', '#ffe8ad'], 0.12);
    ctx.fillStyle = INK;
    ctx.fillRect(10, 5 + bob, 8, 3);
    ctx.fillStyle = firing ? '#ffffff' : '#5ce1ff';
    ctx.fillRect(11, 6 + bob, 6, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.automaton = [makeAutomaton(0), makeAutomaton(1), makeAutomaton(2), makeAutomaton(3)];

  // 4h. CLOCKWORK OCULUS DRONE (24x24, 4 frames: Gyroscopic Brass Astrolabe & Surgical Sapphire Eye!)
  const makeOculusDrone = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 24);
    const ctx = c.getContext('2d')!;
    const pulse = frame % 2 === 1;
    const vaneOff = frame === 1 ? -1 : frame === 3 ? 1 : 0;

    // 4 Fluttering Clockwork Brass Wing-Vanes & Golden Astrolabe Ring Nodes
    ctx.fillStyle = '#a8693b';
    ctx.fillRect(1, 10 + vaneOff, 5, 4);
    ctx.fillRect(18, 10 - vaneOff, 5, 4);
    ctx.fillRect(10 + vaneOff, 1, 4, 5);
    ctx.fillRect(10 - vaneOff, 18, 4, 5);
    ctx.fillStyle = '#ffe299';
    ctx.fillRect(2, 10 + vaneOff, 3, 1);
    ctx.fillRect(19, 10 - vaneOff, 3, 1);
    ctx.fillRect(11 + vaneOff, 2, 2, 2);
    ctx.fillRect(11 - vaneOff, 20, 2, 2);
    // Diagonal orbiting gyro-sparks
    ctx.fillStyle = pulse ? '#ffffff' : '#5ce1ff';
    ctx.fillRect(frame < 2 ? 4 : 18, frame % 2 === 0 ? 4 : 18, 2, 2);

    // Riveted Hammered-Brass Spherical Camera Housing
    fillShadedEllipse(ctx, 12, 12, 7.0, 7.0, ['#3d231a', '#8c5334', '#d99657', '#ffe8ad'], 0.14);
    ctx.fillStyle = '#ffe8ad';
    ctx.fillRect(7, 8, 1, 1);
    ctx.fillRect(16, 8, 1, 1);
    ctx.fillRect(7, 15, 1, 1);
    ctx.fillRect(16, 15, 1, 1);
    // Glowing Sapphire Surgical Aperture Lens!
    ctx.fillStyle = INK;
    ctx.fillRect(8, 8, 8, 8);
    ctx.fillStyle = pulse ? '#7ef2ff' : '#2594b5';
    ctx.fillRect(9, 9, 6, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 10, 3, 3);
    ctx.fillStyle = '#0e4c6b';
    ctx.fillRect(11, 11, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.oculus_drone = [makeOculusDrone(0), makeOculusDrone(1), makeOculusDrone(2), makeOculusDrone(3)];

  // 4i. CINDER GARGOYLE (28x24, 4 frames: obsidian volcanic swooper with glowing magma wing-veins & devil horns!)
  const makeCinderGargoyle = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(28, 24);
    const ctx = c.getContext('2d')!;
    const wy = frame === 0 ? 3 : frame === 1 ? 8 : frame === 2 ? 15 : 9;
    const by = frame === 2 ? 9 : 11;

    // Sweeping Craggy Obsidian Bat-Wings laced with Glowing Magma Veins & Wing-Thumb Claws!
    const drawWing = (sign: number) => {
      for (let i = 1; i <= 10; i++) {
        const px = 14 + sign * (2 + i);
        const py = Math.round(by + (wy - by) * (i / 7));
        const span = Math.max(2, 7 - Math.floor(i * 0.42));
        ctx.fillStyle = '#241315';
        ctx.fillRect(px, py - 1, 1, span);
        ctx.fillStyle = i % 3 === 0 ? '#ff6a1f' : '#573330';
        ctx.fillRect(px, py, 1, 1);
        if (i === 5) {
          ctx.fillStyle = '#ffe066';
          ctx.fillRect(px, py - 2, 1, 2);
        }
      }
    };
    drawWing(-1);
    drawWing(1);

    // Chiseled Volcanic Basalt Torso, Glowing Chest Fissure & Taloned Feet
    fillShadedEllipse(ctx, 14, by + 1, 5.2, 5.8, ['#170b0d', '#3b2121', '#6e3f38', '#ad6c5a'], 0.16);
    ctx.fillStyle = '#ff591f';
    ctx.fillRect(13, by + 1, 2, 4);
    ctx.fillStyle = '#fff099';
    ctx.fillRect(13, by + 2, 2, 2);
    // Clenched basalt talons underneath
    ctx.fillStyle = '#4f2c29';
    ctx.fillRect(10, by + 6, 3, 3);
    ctx.fillRect(15, by + 6, 3, 3);
    ctx.fillStyle = '#ff9c38';
    ctx.fillRect(10, by + 8, 2, 1);
    ctx.fillRect(16, by + 8, 2, 1);

    // Sweeping Curved Devil Horns & Blazing Molten Eyes
    ctx.fillStyle = '#57322d';
    ctx.fillRect(9, by - 7, 3, 4);
    ctx.fillRect(16, by - 7, 3, 4);
    ctx.fillStyle = '#ff9c38';
    ctx.fillRect(9, by - 7, 2, 1);
    ctx.fillRect(17, by - 7, 2, 1);
    ctx.fillStyle = '#ff471a';
    ctx.fillRect(11, by - 2, 2, 2);
    ctx.fillRect(15, by - 2, 2, 2);
    ctx.fillStyle = '#fff8c2';
    ctx.fillRect(12, by - 2, 1, 1);
    ctx.fillRect(15, by - 2, 1, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.cinder_gargoyle = [
    makeCinderGargoyle(0),
    makeCinderGargoyle(1),
    makeCinderGargoyle(2),
    makeCinderGargoyle(3),
  ];

  // 4j. SLAG JUGGERNAUT (30x30, 4 frames: [stompA, stompB, quake-windup, magma-slam] — Molten Obsidian Colossus!)
  const makeSlagJuggernaut = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(30, 30);
    const ctx = c.getContext('2d')!;
    const windup = frame === 2;
    const slam = frame === 3;
    const step = frame === 1 ? 1 : 0;
    const bob = slam ? 2 : windup ? -1 : step ? -1 : 0;

    // Massive Volcanic Basalt Feet with Glowing Lava Cracks
    ctx.fillStyle = '#241414';
    ctx.fillRect(6, 23 + step, 7, 5 - step);
    ctx.fillRect(17, 24 - step, 7, 4 + step);
    ctx.fillStyle = '#ff6a1f';
    ctx.fillRect(8, 25, 3, 1);
    ctx.fillRect(19, 25, 3, 1);

    // Towering Craggy Obsidian Torso split by Incandescent Magma Furnace Core!
    fillShadedEllipse(ctx, 15, 15 + bob, 11.0, 9.8, ['#14090a', '#301a1a', '#5e352e', '#945a49'], 0.22);
    // White-Orange Magma Core Fissure across Chest
    ctx.fillStyle = '#c42c0c';
    ctx.fillRect(9, 11 + bob, 12, 8);
    ctx.fillStyle = '#ff6a1f';
    ctx.fillRect(10, 12 + bob, 10, 6);
    ctx.fillStyle = windup || slam ? '#ffffff' : '#ffe673';
    ctx.fillRect(12, 13 + bob, 6, 4);
    // Basalt rib plates straddling furnace belly
    ctx.fillStyle = '#2e1919';
    ctx.fillRect(9, 15 + bob, 4, 2);
    ctx.fillRect(17, 15 + bob, 4, 2);

    // Hulking Dripping-Magma Rock Fists (hoisted on windup, smashing floor on slam!)
    const fistY = windup ? 6 : slam ? 17 : 12 + bob;
    ctx.fillStyle = '#402421';
    ctx.fillRect(1, fistY, 6, 9);
    ctx.fillRect(23, fistY, 6, 9);
    ctx.fillStyle = '#ff7726';
    ctx.fillRect(2, fistY + 4, 4, 4);
    ctx.fillRect(24, fistY + 4, 4, 4);
    ctx.fillStyle = windup || slam ? '#ffffff' : '#ffe673';
    ctx.fillRect(3, fistY + 5, 2, 2);
    ctx.fillRect(25, fistY + 5, 2, 2);

    // Craggy Volcanic Crown & Twin Blazing Furnace Eyes
    ctx.fillStyle = '#211111';
    ctx.fillRect(9, 5 + bob, 12, 6);
    ctx.fillStyle = '#5e352e';
    ctx.fillRect(10, 3 + bob, 3, 3);
    ctx.fillRect(17, 3 + bob, 3, 3);
    ctx.fillStyle = '#ff4a1a';
    ctx.fillRect(10, 7 + bob, 4, 2);
    ctx.fillRect(16, 7 + bob, 4, 2);
    ctx.fillStyle = '#fff8c2';
    ctx.fillRect(11, 7 + bob, 2, 1);
    ctx.fillRect(17, 7 + bob, 2, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.slag_juggernaut = [
    makeSlagJuggernaut(0),
    makeSlagJuggernaut(1),
    makeSlagJuggernaut(2),
    makeSlagJuggernaut(3),
  ];

  // 4k. ASHEN CENSER-PRIEST (26x28, 4 frames: [walkA, walkB, censer-windup, fire-arc] — Forge Zealot!)
  const makeCenserPriest = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 28);
    const ctx = c.getContext('2d')!;
    const windup = frame === 2;
    const swing = frame === 3;
    const bob = frame === 1 ? -1 : 0;

    // Charred Obsidian & Crimson Liturgical Forge Vestments
    fillShadedEllipse(ctx, 11, 18 + bob, 6.8, 7.2, ['#12080a', '#2e1418', '#5c2524', '#8f3f36'], 0.16);
    // Tarnished Gold Forge Stole & Ember Hem
    ctx.fillStyle = '#c46c26';
    ctx.fillRect(10, 13 + bob, 3, 11);
    ctx.fillStyle = '#ffe073';
    ctx.fillRect(10, 15 + bob, 3, 2);
    ctx.fillRect(11, 19 + bob, 1, 3);
    ctx.fillStyle = '#ff6a1f';
    ctx.fillRect(6, 23 + bob, 10, 2);

    // Iron Furnace-Grate Masked Hood
    fillShadedEllipse(ctx, 11, 8 + bob, 5.2, 5.2, ['#1a0d10', '#3b2121', '#693f38', '#9c6554'], 0.12);
    ctx.fillStyle = '#1f1012';
    ctx.fillRect(8, 6 + bob, 7, 6);
    ctx.fillStyle = windup || swing ? '#fff099' : '#ff6a1f';
    ctx.fillRect(9, 7 + bob, 2, 2);
    ctx.fillRect(12, 7 + bob, 2, 2);
    ctx.fillRect(10, 10 + bob, 3, 1);

    // Swinging Chained Blazing Iron Censer on Right Side!
    const cx = swing ? 21 : windup ? 19 : 19;
    const cy = windup ? 4 : swing ? 8 : 15 + bob;
    ctx.fillStyle = '#877872';
    ctx.fillRect(18, windup ? 9 : 10 + bob, 1, 6);
    ctx.fillStyle = '#382420';
    ctx.fillRect(cx - 2, cy, 6, 6);
    ctx.fillStyle = '#ff6a1f';
    ctx.fillRect(cx - 1, cy + 1, 4, 4);
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(cx, cy + 1, 2, 3);
    if (windup || swing) {
      ctx.fillStyle = '#ff942e';
      ctx.fillRect(cx - 2, cy - 3, 5, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx, cy - 2, 2, 2);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.censer_priest = [
    makeCenserPriest(0),
    makeCenserPriest(1),
    makeCenserPriest(2),
    makeCenserPriest(3),
  ];

  // 4l. RIME SPECTER (26x28, 4 frames: translucent floating permafrost banshee with icicle tiara & frost claws!)
  const makeRimeSpecter = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 28);
    const ctx = c.getContext('2d')!;
    const sway = frame === 1 ? -1 : frame === 3 ? 1 : 0;
    const glow = frame === 2;

    // Flowing Tattered Glacial Frost-Mist Shroud tapering downward
    fillShadedEllipse(ctx, 13, 16, 6.8, 7.8, ['#143252', '#2e6ca1', '#6ec9f0', '#e0fcff'], 0.2);
    ctx.fillStyle = '#2e6ca1';
    ctx.fillRect(7 + sway, 21, 3, 5);
    ctx.fillRect(11 - sway, 22, 4, 5);
    ctx.fillRect(16 + sway, 21, 3, 4);
    ctx.fillStyle = '#b5f5ff';
    ctx.fillRect(12 - sway, 23, 2, 3);

    // Jagged Crystalline Icicle Tiara & Pale Spectral Banshee Visage
    fillShadedEllipse(ctx, 13, 8, 5.2, 5.2, ['#225078', '#56a6d4', '#a6edff', '#ffffff'], 0.14);
    ctx.fillStyle = '#b5f5ff';
    ctx.fillRect(8, 2, 2, 4);
    ctx.fillRect(12, 0, 2, 5);
    ctx.fillRect(16, 2, 2, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(12, 1, 2, 2);
    // Hollow dark frost sockets with piercing white-cyan wraith eyes
    ctx.fillStyle = INK;
    ctx.fillRect(9, 7, 3, 3);
    ctx.fillRect(14, 7, 3, 3);
    ctx.fillStyle = glow ? '#ffe899' : '#ffffff';
    ctx.fillRect(10, 8, 1, 2);
    ctx.fillRect(15, 8, 1, 2);
    // Reaching Frost-Claw Hands & Swirling Snow Motes
    ctx.fillStyle = '#91eeff';
    ctx.fillRect(3, 13 + sway, 4, 3);
    ctx.fillRect(19, 13 - sway, 4, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(3, 13 + sway, 2, 1);
    ctx.fillRect(21, 13 - sway, 2, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.rime_specter = [makeRimeSpecter(0), makeRimeSpecter(1), makeRimeSpecter(2), makeRimeSpecter(3)];

  // 4m. GLACIER SENTINEL (28x28, 4 frames shielded + 4 frames shattered-shield variant — Crowned Frost Knight!)
  const makeGlacierSentinel = (step: number, shieldIntact: boolean): HTMLCanvasElement => {
    const c = makeCanvas(28, 28);
    const ctx = c.getContext('2d')!;
    const bob = step % 2 === 1 ? -1 : 0;

    // Faceted Crystal Plate Cuirass & Sapphire Tabard
    fillShadedEllipse(ctx, 15, 17 + bob, 6.2, 6.8, ['#122945', '#2d6294', '#69b8e0', '#d1f7ff'], 0.16);
    ctx.fillStyle = '#18426b';
    ctx.fillRect(13, 13 + bob, 5, 10);
    ctx.fillStyle = '#b5f5ff';
    ctx.fillRect(14, 14 + bob, 3, 5);
    // Frosted crystalline greaves
    ctx.fillStyle = '#2d6294';
    ctx.fillRect(11, 22 + (step % 2 === 0 ? 1 : 0), 4, 4);
    ctx.fillRect(16, 22 + (step % 2 === 1 ? 1 : 0), 4, 4);
    ctx.fillStyle = '#b5f5ff';
    ctx.fillRect(12, 23 + (step % 2 === 0 ? 1 : 0), 2, 2);
    ctx.fillRect(17, 23 + (step % 2 === 1 ? 1 : 0), 2, 2);

    // Crowned Crystalline Helm & Blazing Ice Visor
    fillShadedEllipse(ctx, 15, 8 + bob, 5.0, 5.0, ['#163557', '#4284b8', '#8cdff7', '#ffffff'], 0.14);
    ctx.fillStyle = '#b5f5ff';
    ctx.fillRect(13, 1 + bob, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(14, 1 + bob, 2, 2);
    ctx.fillStyle = '#071021';
    ctx.fillRect(11, 7 + bob, 8, 3);
    ctx.fillStyle = '#99f7ff';
    ctx.fillRect(12, 8 + bob, 6, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(14, 8 + bob, 2, 1);

    // Reflective Hexagonal Crystal Ice-Shield on Left Arm!
    if (shieldIntact) {
      ctx.fillStyle = '#1e5480';
      ctx.fillRect(2, 8 + bob, 9, 15);
      ctx.fillStyle = '#6ecbf0';
      ctx.fillRect(3, 9 + bob, 7, 13);
      ctx.fillStyle = '#e0fdff';
      const glintY = 10 + bob + step * 2;
      ctx.fillRect(4, glintY, 5, 2);
      ctx.fillRect(5, glintY + 2, 4, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(5, 14 + bob, 2, 2);
    } else {
      ctx.fillStyle = '#3270a1';
      ctx.fillRect(4, 13 + bob, 5, 6);
      ctx.fillStyle = '#99f2ff';
      ctx.fillRect(5, 14 + bob, 3, 3);
    }

    // Faceted Crystal Frost Halberd on Right Side!
    const hY = step === 3 ? 4 : 6 + bob;
    ctx.fillStyle = '#99f5ff';
    ctx.fillRect(22, hY, 4, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(23, hY + 1, 2, 6);
    ctx.fillStyle = '#577896';
    ctx.fillRect(22, hY + 10, 2, 10);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.glacier_sentinel = [
    makeGlacierSentinel(0, true),
    makeGlacierSentinel(1, true),
    makeGlacierSentinel(2, true),
    makeGlacierSentinel(3, true),
  ];
  const glacierBroken = [
    makeGlacierSentinel(0, false),
    makeGlacierSentinel(1, false),
    makeGlacierSentinel(2, false),
    makeGlacierSentinel(3, false),
  ];

  // 4n. FROST WEAVER (26x28, 4 frames: [walkA, walkB, rune-channel, frost-nova] — Glacial Arcanist!)
  const makeFrostWeaver = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 28);
    const ctx = c.getContext('2d')!;
    const channel = frame === 2;
    const nova = frame === 3;
    const casting = channel || nova;
    const bob = frame === 1 ? -1 : 0;

    // Fur-Trimmed Glacial Sapphire & Silver Vestments
    fillShadedEllipse(ctx, 11, 18 + bob, 6.8, 7.2, ['#0e1d36', '#214473', '#427cb0', '#87c8f0'], 0.16);
    ctx.fillStyle = '#e6f7ff';
    ctx.fillRect(6, 12 + bob, 10, 2);
    ctx.fillRect(10, 14 + bob, 3, 10);
    ctx.fillStyle = '#6ecbf0';
    ctx.fillRect(11, 15 + bob, 1, 8);

    // Tall Hooded Permafrost Cowl + Glowing Ice Eyes
    fillShadedEllipse(ctx, 11, 8 + bob, 5.2, 5.2, ['#102342', '#285285', '#4f91c7', '#a6e0ff'], 0.12);
    ctx.fillStyle = '#070f1f';
    ctx.fillRect(8, 6 + bob, 7, 5);
    ctx.fillStyle = casting ? '#ffffff' : '#8cf5ff';
    ctx.fillRect(9, 8 + bob, 2, 2);
    ctx.fillRect(12, 8 + bob, 2, 2);

    // Intricate Crystal Snowflake Staff held Right!
    const sy = nova ? 1 : channel ? 3 : 6 + bob;
    ctx.fillStyle = '#5680a3';
    ctx.fillRect(20, sy + 6, 2, 17 - (casting ? 3 : 0));
    ctx.fillStyle = casting ? '#ffffff' : '#8ceeff';
    ctx.fillRect(18, sy + 1, 6, 5);
    ctx.fillRect(20, sy, 2, 7);
    ctx.fillRect(17, sy + 3, 8, 2);
    ctx.fillStyle = nova ? '#ffe899' : '#ffffff';
    ctx.fillRect(20, sy + 2, 2, 3);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.frost_weaver = [makeFrostWeaver(0), makeFrostWeaver(1), makeFrostWeaver(2), makeFrostWeaver(3)];

  // 4o. VELORA'S FROST MIRROR (26x30, 4 frames: ornate floating octagonal refracting crystal prism!)
  const makeIceMirror = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 30);
    const ctx = c.getContext('2d')!;
    const glint = frame * 3;

    // Ornate Silver-Sapphire Diamond Mirror Frame & Spires
    ctx.fillStyle = '#24527d';
    ctx.fillRect(6, 4, 14, 22);
    ctx.fillRect(8, 2, 10, 26);
    ctx.fillRect(4, 7, 18, 16);
    ctx.fillStyle = '#8ad8f7';
    ctx.fillRect(7, 5, 12, 20);
    ctx.fillRect(9, 3, 8, 24);
    ctx.fillRect(5, 8, 16, 14);

    // Refracting Mirror Glass Interior with Animated Diagonal Prism Sheen!
    ctx.fillStyle = '#194870';
    ctx.fillRect(8, 6, 10, 18);
    ctx.fillStyle = '#52b6e3';
    ctx.fillRect(9, 7, 8, 16);
    ctx.fillStyle = '#e0fdff';
    for (let i = 0; i < 8; i++) {
      const gy = 8 + ((i + glint) % 14);
      ctx.fillRect(9 + i, gy, 2, 2);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(12, 1, 2, 3);
    ctx.fillRect(12, 26, 2, 3);
    ctx.fillRect(3, 14, 2, 2);
    ctx.fillRect(21, 14, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.ice_mirror = [makeIceMirror(0), makeIceMirror(1), makeIceMirror(2), makeIceMirror(3)];

  // 5. SPORE MYCONID (26x28, 4 frames: [stompA, stompB, cap-inflate, spore-puff] — D&D Myconid Sovereign!)
  const makeMyconid = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 28);
    const ctx = c.getContext('2d')!;
    const inflate = frame === 2;
    const puff = frame === 3;
    const bob = frame === 1 ? -1 : 0;

    // Sturdy Gnarled Ivory Fungus Stalk, Stubby Mycelial Arms & Mossy Root Feet
    fillShadedEllipse(ctx, 13, 19 + bob, 5.2, 6.4, ['#6e5c47', '#ad9877', '#dfd0ab', '#faf1d7'], 0.15);
    // Stubby fungal arms gesturing outward when puffing spores!
    ctx.fillStyle = '#c4b08c';
    ctx.fillRect(5, (puff ? 14 : 17) + bob, 4, 3);
    ctx.fillRect(17, (puff ? 14 : 17) + bob, 4, 3);
    ctx.fillStyle = '#f5ebd1';
    ctx.fillRect(5, (puff ? 14 : 17) + bob, 2, 1);
    ctx.fillRect(19, (puff ? 14 : 17) + bob, 2, 1);
    // Rooted fungal feet
    ctx.fillStyle = '#9e8969';
    ctx.fillRect(8, 24 + (frame === 1 ? 1 : 0), 4, 3);
    ctx.fillRect(14, 24 + (frame === 0 ? 1 : 0), 4, 3);
    ctx.fillStyle = '#47a872';
    ctx.fillRect(8, 23, 3, 2);
    ctx.fillRect(15, 23, 3, 2);

    // Wide Bioluminescent Pleated Violet-Crimson Toadstool Cap!
    const capRx = inflate ? 11.4 : puff ? 10.6 : 10.0;
    const capRy = inflate ? 6.8 : puff ? 5.6 : 6.0;
    fillShadedEllipse(ctx, 13, 9 + bob, capRx, capRy, ['#33122e', '#6e2459', '#ab4284', '#eb80c2'], 0.18);
    // Glowing ivory & bioluminescent chartreuse cap spots
    ctx.fillStyle = puff ? '#c8ff80' : '#f7ebd0';
    ctx.fillRect(6, 7 + bob, 3, 2);
    ctx.fillRect(12, 4 + bob, 4, 2);
    ctx.fillRect(17, 7 + bob, 3, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(13, 4 + bob, 2, 1);
    // Glowing Under-Cap Pleated Bioluminescent Gills!
    ctx.fillStyle = '#210c1e';
    ctx.fillRect(4, 13 + bob, 18, 2);
    ctx.fillStyle = inflate || puff ? '#a8ff78' : '#4de096';
    for (let gx = 5; gx <= 19; gx += 3) {
      ctx.fillRect(gx, 13 + bob, 2, 1);
    }
    if (puff) {
      // Drifting neon spore puffs bursting from under cap!
      ctx.fillStyle = '#b8ff78';
      ctx.fillRect(2, 13, 2, 2);
      ctx.fillRect(22, 13, 2, 2);
      ctx.fillRect(4, 10, 1, 1);
      ctx.fillRect(21, 10, 1, 1);
    }

    // Glowing Seafoam Myconid Eyes & Empathic Brow Mark under Cap Rim
    ctx.fillStyle = '#0e1a16';
    ctx.fillRect(9, 15 + bob, 3, 3);
    ctx.fillRect(14, 15 + bob, 3, 3);
    ctx.fillStyle = inflate || puff ? '#dcff85' : '#66ff99';
    ctx.fillRect(10, 16 + bob, 2, 2);
    ctx.fillRect(15, 16 + bob, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 16 + bob, 1, 1);
    ctx.fillRect(15, 16 + bob, 1, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.myconid = [makeMyconid(0), makeMyconid(1), makeMyconid(2), makeMyconid(3)];

  // 6. MIRROR ZEALOT KNIGHT (28x28, 4-frame fluted Gothic paladin + 4-frame broken-shield variant!)
  const makeKnight = (step: number, shieldIntact: boolean): HTMLCanvasElement => {
    const c = makeCanvas(28, 28);
    const ctx = c.getContext('2d')!;
    const bob = step % 2 === 1 ? -1 : 0;
    const plumeSway = step === 1 ? 1 : step === 3 ? -1 : 0;

    // Flowing Crimson Helm Plume behind visored bascinet!
    ctx.fillStyle = '#8c192b';
    ctx.fillRect(14 + plumeSway, 1 + bob, 6, 3);
    ctx.fillStyle = '#d9384f';
    ctx.fillRect(15 + plumeSway, 1 + bob, 4, 2);

    // Fluted Gothic Steel Plate Armor & Royal Crimson-Gold Tabard
    fillShadedEllipse(ctx, 15, 17 + bob, 6.2, 6.8, ['#222836', '#4a566e', '#8496b5', '#d4e4f7'], 0.14);
    ctx.fillStyle = '#851c2c';
    ctx.fillRect(13, 13 + bob, 5, 10);
    ctx.fillStyle = '#e8b642';
    ctx.fillRect(14, 14 + bob, 3, 5);
    ctx.fillStyle = '#fff5c2';
    ctx.fillRect(15, 15 + bob, 1, 2);
    // Articulated steel greaves
    ctx.fillStyle = '#4a566e';
    ctx.fillRect(11, 22 + (step % 2 === 0 ? 1 : 0), 4, 4);
    ctx.fillRect(16, 22 + (step % 2 === 1 ? 1 : 0), 4, 4);
    ctx.fillStyle = '#b8c8e0';
    ctx.fillRect(12, 23 + (step % 2 === 0 ? 1 : 0), 2, 2);
    ctx.fillRect(17, 23 + (step % 2 === 1 ? 1 : 0), 2, 2);

    // Pointed Visored Steel Bascinet Helm & Blazing Cyan Zealot Slit
    fillShadedEllipse(ctx, 15, 8 + bob, 5.0, 5.0, ['#222836', '#56647d', '#93a6c4', '#e3efff'], 0.12);
    ctx.fillStyle = '#090d17';
    ctx.fillRect(11, 7 + bob, 8, 3);
    ctx.fillStyle = '#5ce1ff';
    ctx.fillRect(12, 8 + bob, 6, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(14, 8 + bob, 2, 1);

    // Gleaming Silver Mirror Tower Shield on left arm (or jagged shattered rim when broken!)
    if (shieldIntact) {
      ctx.fillStyle = '#2d394d';
      ctx.fillRect(2, 9 + bob, 9, 14);
      ctx.fillStyle = '#8fa9c9';
      ctx.fillRect(3, 10 + bob, 7, 12);
      ctx.fillStyle = '#e8b642';
      ctx.fillRect(3, 10 + bob, 7, 1);
      ctx.fillRect(3, 21 + bob, 7, 1);
      // Sweeping diagonal mirror specular glint across all 4 frames!
      ctx.fillStyle = '#ebfcff';
      const glintY = 11 + bob + (step * 2);
      ctx.fillRect(4, glintY, 5, 2);
      ctx.fillRect(5, glintY + 2, 4, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(5, glintY, 3, 1);
    } else {
      ctx.fillStyle = '#404b61';
      ctx.fillRect(4, 13 + bob, 5, 6);
      ctx.fillStyle = '#8496b5';
      ctx.fillRect(5, 14 + bob, 3, 3);
      ctx.fillStyle = '#ffe899';
      ctx.fillRect(6, 15 + bob, 1, 1);
    }

    // Runed Steel Longsword raised on right side
    const swY = step === 3 ? 6 : 10 + bob;
    ctx.fillStyle = '#b8c8e0';
    ctx.fillRect(22, swY, 3, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(23, swY, 1, 8);
    ctx.fillStyle = '#e8b642';
    ctx.fillRect(20, swY + 9, 6, 2);
    ctx.fillRect(22, swY + 11, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.knight = [makeKnight(0, true), makeKnight(1, true), makeKnight(2, true), makeKnight(3, true)];
  const knightBroken = [makeKnight(0, false), makeKnight(1, false), makeKnight(2, false), makeKnight(3, false)];

  // 7. RIVAL GAZER (26x26, 4-frame classic D&D mini-Beholder with 4 twisting colorful eyestalks & fang grin!)
  const makeGazer = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 26);
    const ctx = c.getContext('2d')!;
    const sway = frame === 1 ? -1 : frame === 3 ? 1 : 0;
    const bob = frame === 1 || frame === 2 ? -1 : 0;

    // 4 Expressive Waving Beholder Eyestalks (distinct crimson, frost, gold & violet mini-eyes!)
    const stalks: [number, number, number, number, string][] = [
      [5 + sway, 4 + bob, 9, 10 + bob, '#ff4d6a'],
      [20 - sway, 4 + bob, 17, 10 + bob, '#6cf2ff'],
      [2, 13 + sway + bob, 7, 13 + bob, '#ffe066'],
      [23, 13 - sway + bob, 19, 13 + bob, '#d878ff'],
    ];
    for (const [tx, ty, bx, by, col] of stalks) {
      ctx.fillStyle = '#5c1f36';
      ctx.fillRect(Math.round((tx + bx) / 2) - 1, Math.round((ty + by) / 2) - 1, 3, 3);
      ctx.fillStyle = '#9e395c';
      ctx.fillRect(tx - 1, ty - 1, 4, 4);
      ctx.fillStyle = col;
      ctx.fillRect(tx, ty, 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(tx, ty, 1, 1);
    }

    // Scaled Maroon-Plum Levitating Orb Body + Spiky Brow Horns
    fillShadedEllipse(ctx, 13, 14 + bob, 7.6, 7.0, ['#361020', '#732442', '#ab4266', '#e87fa1'], 0.16);
    ctx.fillStyle = '#732442';
    ctx.fillRect(8, 6 + bob, 2, 2);
    ctx.fillRect(16, 6 + bob, 2, 2);
    ctx.fillStyle = '#e87fa1';
    ctx.fillRect(12, 6 + bob, 2, 2);

    // Glaring Central Eye with Golden Slit-Iris & Crimson Rim
    ctx.fillStyle = '#fff5e0';
    ctx.fillRect(9, 10 + bob, 8, 5);
    ctx.fillStyle = '#e88b20';
    ctx.fillRect(11, 10 + bob, 4, 5);
    ctx.fillStyle = '#ffe866';
    ctx.fillRect(12, 10 + bob, 2, 5);
    ctx.fillStyle = INK;
    ctx.fillRect(12, 11 + bob, 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 11 + bob, 1, 1);

    // Wide Jagged Fanged Underbite Grin!
    ctx.fillStyle = '#1a050d';
    ctx.fillRect(8, 16 + bob, 10, 3);
    ctx.fillStyle = '#fff9eb';
    ctx.fillRect(9, 16 + bob, 2, 2);
    ctx.fillRect(12, 17 + bob, 2, 2);
    ctx.fillRect(15, 16 + bob, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.gazer = [makeGazer(0), makeGazer(1), makeGazer(2), makeGazer(3)];

  // 8. VOID WARLOCK (26x28, 4-frame hovering robes, carved ritual bone-mask & orbiting violet-gold runes!)
  const makeWarlock = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 28);
    const ctx = c.getContext('2d')!;
    const hover = frame === 1 || frame === 2 ? -1 : 0;

    // Flowing Tattered Astral-Violet Cloak tapering into Floating Void Wisps
    fillShadedEllipse(ctx, 13, 17 + hover, 6.8, 7.8, ['#170729', '#381461', '#692ca8', '#a662f0'], 0.18);
    ctx.fillStyle = '#290d47';
    ctx.fillRect(8, 22 + hover, 3, 4);
    ctx.fillRect(12, 23 + hover, 3, 4);
    ctx.fillRect(16, 22 + hover, 3, 3);
    // Gold occult clasp & vertical void-eye stole
    ctx.fillStyle = '#d9a438';
    ctx.fillRect(12, 13 + hover, 2, 8);
    ctx.fillStyle = '#ffe885';
    ctx.fillRect(11, 13 + hover, 4, 2);

    // Tall Hooded Cowl framing Carved Bone Ritual Skull-Mask!
    fillShadedEllipse(ctx, 13, 7 + hover, 5.2, 5.4, ['#1d0933', '#471b78', '#7d38c4', '#ba7df7'], 0.12);
    ctx.fillStyle = '#f0e6cf';
    ctx.fillRect(9, 5 + hover, 8, 6);
    ctx.fillStyle = '#b8ac96';
    ctx.fillRect(10, 10 + hover, 6, 2);
    ctx.fillStyle = '#140621';
    ctx.fillRect(10, 7 + hover, 2, 2);
    ctx.fillRect(14, 7 + hover, 2, 2);
    ctx.fillStyle = '#ffe366';
    ctx.fillRect(10, 7 + hover, 1, 1);
    ctx.fillRect(15, 7 + hover, 1, 1);

    // Twin Orbiting Occult Violet-Gold Runic Spark Motes!
    const orbit: [number, number][] = [[3, 6], [21, 7], [20, 17], [4, 17]];
    const [ox, oy] = orbit[frame % 4];
    const [ox2, oy2] = orbit[(frame + 2) % 4];
    ctx.fillStyle = '#e8b3ff';
    ctx.fillRect(ox, oy, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 1, oy + 1, 1, 1);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(ox2, oy2, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.warlock = [makeWarlock(0), makeWarlock(1), makeWarlock(2), makeWarlock(3)];

  // 9. SPORE HUSK (Depth VI — 26x26, 4 frames: [shambleA, shambleB, pustule-swell, spore-burst] — Fungal Husk!)
  const makeSporeHusk = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 26);
    const ctx = c.getContext('2d')!;
    const swell = frame === 2 ? 1 : 0;
    const burst = frame === 3;
    const lunge = frame === 1 ? -1 : frame === 2 ? 1 : 0;

    // Hunched Mossy Zombie Legs & Splayed Fungal Claws
    ctx.fillStyle = '#291a30';
    ctx.fillRect(6, 19 + (frame === 1 ? 1 : 0), 4, 5);
    ctx.fillRect(16, 19 + (frame === 2 ? 1 : 0), 4, 5);
    ctx.fillStyle = '#523461';
    ctx.fillRect(2, 14 + lunge, 4, 5);
    ctx.fillRect(20, 14 - lunge, 4, 5);
    ctx.fillStyle = '#a3ff57';
    ctx.fillRect(2, 18 + lunge, 2, 1);
    ctx.fillRect(22, 18 - lunge, 2, 1);

    // Bloated Volatile Fungal-Infested Hunchback Torso
    fillShadedEllipse(ctx, 13, 14, 7.6, 6.8, ['#220f2e', '#4f215e', '#8a3c99', '#d474de'], 0.18);
    // Glowing Neon-Chartreuse & Magenta Volatile Spore Blisters bulging out of shoulders!
    fillShadedEllipse(
      ctx,
      8,
      8 - swell,
      burst ? 4.4 : 3.8 + swell * 0.5,
      burst ? 4.0 : 3.4 + swell * 0.5,
      burst ? ['#8c1f6e', '#f55cc4', '#ffc7f0', '#ffffff'] : ['#4a143d', '#ba2f8c', '#fa78d5', '#ffe3f7'],
      0.14,
    );
    fillShadedEllipse(
      ctx,
      18,
      9 + swell,
      burst ? 4.2 : 3.5 + swell * 0.5,
      burst ? 3.8 : 3.2 + swell * 0.5,
      burst ? ['#4ca828', '#a3ff57', '#ebffd1', '#ffffff'] : ['#24571c', '#5bb83b', '#a8ff5c', '#f2ffc4'],
      0.14,
    );
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(7, 7 - swell, 1, 1);
    ctx.fillRect(17, 8 + swell, 1, 1);

    // Twisted Hollow Fungal Skull-Face & Dripping Spore-Spittle Maw!
    ctx.fillStyle = '#ded6c1';
    ctx.fillRect(9, 12, 8, 7);
    ctx.fillStyle = '#120717';
    ctx.fillRect(10, 13, 2, 2);
    ctx.fillRect(14, 13, 2, 2);
    ctx.fillStyle = burst ? '#ffffff' : '#a8ff5c';
    ctx.fillRect(10, 13, 1, 2);
    ctx.fillRect(15, 13, 1, 2);
    ctx.fillStyle = '#1a0721';
    ctx.fillRect(10, 16, 6, 3);
    ctx.fillStyle = '#fa78d5';
    ctx.fillRect(11, 17, 4, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.spore_husk = [makeSporeHusk(0), makeSporeHusk(1), makeSporeHusk(2), makeSporeHusk(3)];

  // 10. MIND-LEECH MAW (Depth VI — 28x28, 4-frame floating bioluminescent brain-jellyfish parasite!)
  const makeMindLeech = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(28, 28);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 || frame === 2 ? -1 : 0;
    const sway = frame === 1 ? -1 : frame === 3 ? 1 : 0;

    // 4 Trailing Elastic Bioluminescent Psychic Tentacles beneath Mantle
    for (const [tx, len] of [[6, 9], [11, 11], [16, 11], [20, 9]]) {
      ctx.fillStyle = '#5c1859';
      ctx.fillRect(tx, 16 + bob, 2, Math.floor(len * 0.55));
      ctx.fillStyle = '#de4ec0';
      ctx.fillRect(tx + sway, 16 + bob + Math.floor(len * 0.5), 2, Math.ceil(len * 0.5));
      ctx.fillStyle = '#a8ff5c';
      ctx.fillRect(tx + sway, 15 + bob + len, 2, 2);
    }

    // Translucent Pulsating Bulbous Fungal Jellyfish Brain-Cap!
    fillShadedEllipse(ctx, 14, 10 + bob, 8.6, 7.2, ['#2e0d3d', '#732182', '#c44ccf', '#ffb5f5'], 0.16);
    // Glowing Synaptic Veins on Dome
    ctx.fillStyle = '#a8ff5c';
    ctx.fillRect(9, 5 + bob, 3, 2);
    ctx.fillRect(16, 6 + bob, 3, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 5 + bob, 1, 1);
    ctx.fillRect(17, 6 + bob, 1, 1);

    // Hypnotic Circular Fanged Psychic Sucker-Maw & Glowing Core Eye!
    ctx.fillStyle = '#100417';
    ctx.fillRect(10, 10 + bob, 8, 6);
    ctx.fillStyle = '#ff6be0';
    ctx.fillRect(11, 11 + bob, 6, 4);
    ctx.fillStyle = frame === 2 ? '#ffffff' : '#f2ffcf';
    ctx.fillRect(13, 12 + bob, 2, 2);
    // Ring of Needle Fangs
    ctx.fillStyle = '#fff5eb';
    ctx.fillRect(10, 10 + bob, 1, 2);
    ctx.fillRect(17, 10 + bob, 1, 2);
    ctx.fillRect(10, 14 + bob, 1, 2);
    ctx.fillRect(17, 14 + bob, 1, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.mind_leech = [makeMindLeech(0), makeMindLeech(1), makeMindLeech(2), makeMindLeech(3)];

  // 11. MYCELIAL SHAMAN (Depth VI — 28x30, 4 frames: [walkA, walkB, staff-channel, spore-wave] — Antlered Fungal Druid!)
  const makeFungalShaman = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(28, 30);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 ? -1 : 0;
    const channel = frame === 2;
    const wave = frame === 3;
    const casting = channel || wave;

    // Mossy Root-Woven Ceremonial Druid Robes
    fillShadedEllipse(ctx, 12, 21 + bob, 6.8, 7.0, ['#16241b', '#2b4a33', '#497a4b', '#80b572'], 0.16);
    ctx.fillStyle = '#9e287c';
    ctx.fillRect(11, 16 + bob, 3, 11);
    ctx.fillStyle = '#fa78d5';
    ctx.fillRect(12, 17 + bob, 1, 9);

    // Wide Spotted Neon-Magenta Mushroom Priest Hood Cap!
    fillShadedEllipse(ctx, 12, 10 + bob, 8.8, 5.2, ['#541142', '#a82982', '#eb5ebb', '#ffb5f2'], 0.14);
    ctx.fillStyle = '#a8ff5c';
    ctx.fillRect(6, 9 + bob, 3, 2);
    ctx.fillRect(12, 6 + bob, 3, 2);
    ctx.fillRect(17, 9 + bob, 3, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(13, 6 + bob, 1, 1);

    // Curved Ivory Bone-Moss Antlers crowning Mushroom Cap!
    ctx.fillStyle = '#ded3bc';
    ctx.fillRect(5, 2 + bob, 2, 5);
    ctx.fillRect(3, 1 + bob, 3, 2);
    ctx.fillRect(17, 2 + bob, 2, 5);
    ctx.fillRect(18, 1 + bob, 3, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(3, 1 + bob, 1, 1);
    ctx.fillRect(20, 1 + bob, 1, 1);

    // Shadowed Face beneath Gill Rim + Glowing Chartreuse Druid Eyes
    ctx.fillStyle = '#12061a';
    ctx.fillRect(9, 13 + bob, 7, 4);
    ctx.fillStyle = casting ? '#ffffff' : '#a8ff5c';
    ctx.fillRect(10, 14 + bob, 2, 2);
    ctx.fillRect(14, 14 + bob, 2, 2);

    // Glowing Fungal Spore-Lantern Staff held Right (hoisted high during cast!)
    const sy = wave ? 1 : channel ? 3 : 6 + bob;
    ctx.fillStyle = '#573a2d';
    ctx.fillRect(22, sy + 5, 2, 18 - (casting ? 3 : 0));
    ctx.fillStyle = '#5bb83b';
    ctx.fillRect(20, sy, 6, 6);
    ctx.fillStyle = wave ? '#ffffff' : channel ? '#e0ff99' : '#b5ff5c';
    ctx.fillRect(21, sy + 1, 4, 4);
    if (casting) {
      ctx.fillStyle = '#fa78d5';
      ctx.fillRect(19, sy + 2, 1, 2);
      ctx.fillRect(26, sy + 2, 1, 2);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.fungal_shaman = [
    makeFungalShaman(0),
    makeFungalShaman(1),
    makeFungalShaman(2),
    makeFungalShaman(3),
  ];

  // 12. SPORE STALK (Depth VI Xylos Summon — 26x30, 4 frames: [swayA, swayB, eye-dilate, spore-spit] — Rooted Turret Stalk!)
  const makeSporeStalk = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 30);
    const ctx = c.getContext('2d')!;
    const sway = frame === 1 ? -1 : frame === 3 ? 1 : 0;
    const dilate = frame === 2;
    const spit = frame === 3;

    // Anchored Creeping Mycelium Root Base
    fillShadedEllipse(ctx, 13, 25, 8.8, 4.0, ['#1a0d24', '#421d57', '#703285', '#a657bd'], 0.16);
    ctx.fillStyle = '#85ed52';
    ctx.fillRect(6, 24, 3, 2);
    ctx.fillRect(17, 25, 3, 2);

    // Thick Pulsing Organic Stalk Stem with Bioluminescent Gill Frills
    ctx.fillStyle = '#331a40';
    ctx.fillRect(10, 13, 6, 13);
    ctx.fillStyle = '#66387d';
    ctx.fillRect(11, 13, 4, 12);
    ctx.fillStyle = '#99f752';
    ctx.fillRect(8, 16, 2, 2);
    ctx.fillRect(16, 19, 2, 2);

    // Bulbous Organic Spore-Eye Turret Crown!
    fillShadedEllipse(ctx, 13 + sway, 10, 7.4, 7.0, ['#450f3d', '#94247a', '#e354b8', '#ffb8f0'], 0.14);
    ctx.fillStyle = '#12041a';
    ctx.fillRect(9 + sway, 6, 8, 8);
    ctx.fillStyle = spit ? '#ffffff' : dilate ? '#e6ff99' : '#a8ff5c';
    ctx.fillRect(10 + sway, 7, 6, 6);
    ctx.fillStyle = '#12041a';
    ctx.fillRect(12 + sway, 8, 2, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10 + sway, 7, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.spore_stalk = [makeSporeStalk(0), makeSporeStalk(1), makeSporeStalk(2), makeSporeStalk(3)];

  // 13. CHRONOMANCER (Depth VII — 28x30, 4 frames: [hoverA, hoverB, hourglass-flip, time-pulse] — Astral Time-Mage!)
  const makeChronomancer = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(28, 30);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 ? -1 : 0;
    const flip = frame === 2;
    const pulse = frame === 3;
    const casting = flip || pulse;

    // Flowing Cosmic Midnight-Indigo Star-Trimmed Vestments
    fillShadedEllipse(ctx, 12, 21 + bob, 6.8, 7.2, ['#0e1230', '#1f2b61', '#3b509e', '#7591e0'], 0.16);
    ctx.fillStyle = '#bd8a28';
    ctx.fillRect(11, 15 + bob, 3, 12);
    ctx.fillStyle = '#ffe885';
    ctx.fillRect(12, 16 + bob, 1, 10);
    // Tiny embroidered star-specks on robe hem
    ctx.fillStyle = '#9ceeff';
    ctx.fillRect(8, 22 + bob, 1, 1);
    ctx.fillRect(16, 20 + bob, 1, 1);

    // Ornate Gilded Sunburst Hood, Brass Astrolabe Halo & Golden Face Veil!
    fillShadedEllipse(ctx, 12, 9 + bob, 5.8, 5.8, ['#161d45', '#2f3f80', '#546ec2', '#94b0fa'], 0.14);
    ctx.fillStyle = '#d9a838';
    ctx.fillRect(9, 6 + bob, 7, 8);
    ctx.fillStyle = '#ffec99';
    ctx.fillRect(10, 7 + bob, 5, 6);
    // Glowing Cyan Temporal Visor Eyes shining through gold veil!
    ctx.fillStyle = '#090e26';
    ctx.fillRect(10, 8 + bob, 5, 2);
    ctx.fillStyle = casting ? '#ffffff' : '#9ceeff';
    ctx.fillRect(10, 8 + bob, 2, 2);
    ctx.fillRect(13, 8 + bob, 2, 2);
    // Floating Spinning Brass Halo Crescent above Hood
    ctx.fillStyle = '#ffe885';
    ctx.fillRect(7, 2 + bob, 10, 1);
    ctx.fillRect(11, 0 + bob, 2, 3);
    ctx.fillRect(6, 3 + bob, 2, 2);
    ctx.fillRect(16, 3 + bob, 2, 2);

    // Glowing Golden Hourglass Staff held Right!
    const sy = casting ? 2 : 5 + bob;
    ctx.fillStyle = '#8c6520';
    ctx.fillRect(22, sy + 7, 2, 16 - (casting ? 2 : 0));
    ctx.fillStyle = '#ffe885';
    ctx.fillRect(19, sy, 8, 2);
    ctx.fillRect(19, sy + 7, 8, 2);
    ctx.fillStyle = pulse ? '#ffffff' : flip ? '#d699ff' : '#9ceeff';
    ctx.fillRect(20, sy + 2, 6, 2);
    ctx.fillRect(22, sy + 4, 2, 1);
    ctx.fillRect(20, sy + 5, 6, 2);
    if (pulse) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(18, sy + 3, 1, 2);
      ctx.fillRect(27, sy + 3, 1, 2);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.chronomancer = [
    makeChronomancer(0),
    makeChronomancer(1),
    makeChronomancer(2),
    makeChronomancer(3),
  ];

  // 14. PRISMATIC PHANTOM (Depth VII — 26x28, 4-frame iridescent violet-cyan mirror-clone with chromatic fringes!)
  const makePrismaticPhantom = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 28);
    const ctx = c.getContext('2d')!;
    const hover = frame === 1 || frame === 2 ? -1 : 0;
    const shift = frame === 1 ? -1 : frame === 3 ? 1 : 0;

    // Translucent Cyan & Magenta Chromatic Afterimage Echo Fringes!
    ctx.fillStyle = '#52e6ff';
    ctx.fillRect(4 + shift, 9 + hover, 4, 12);
    ctx.fillStyle = '#e67aff';
    ctx.fillRect(18 - shift, 9 + hover, 4, 12);

    // Faceted Crystalline Spectral Mantle tapering into Starlight Shards
    fillShadedEllipse(ctx, 13, 15 + hover, 6.8, 8.2, ['#221352', '#4c349e', '#8773e6', '#dbd9ff'], 0.18);
    // Radiant Mirror-Prism Diamond Chest Core
    ctx.fillStyle = '#9ceeff';
    ctx.fillRect(10, 12 + hover, 6, 7);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(12, 13 + hover, 2, 5);
    // Floating Trailing Spectral Wisps
    ctx.fillStyle = '#9ceeff';
    ctx.fillRect(8, 22 + hover, 3, 4);
    ctx.fillRect(15, 22 + hover, 3, 4);
    ctx.fillStyle = '#e67aff';
    ctx.fillRect(12, 23 + hover, 2, 3);

    // Sharp Faceted Crystalline Mask with Blazing Twin Starlight Eyes
    ctx.fillStyle = '#0f0929';
    ctx.fillRect(9, 5 + hover, 8, 5);
    ctx.fillStyle = frame % 2 === 0 ? '#ffffff' : '#ffe885';
    ctx.fillRect(10, 6 + hover, 2, 3);
    ctx.fillRect(14, 6 + hover, 2, 3);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.prismatic_phantom = [
    makePrismaticPhantom(0),
    makePrismaticPhantom(1),
    makePrismaticPhantom(2),
    makePrismaticPhantom(3),
  ];

  // 15. ELDER GAZER (Depth VII — 30x30, 4-frame celestial 3-stalk gilded astral Beholder rival!)
  const makeElderGazer = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(30, 30);
    const ctx = c.getContext('2d')!;
    const sway = frame === 1 ? -1 : frame === 3 ? 1 : 0;

    // 3 Celestial Gilded Eye Stalks fanning above Crown (Cyan, Gold, Violet!)
    const stalks: [number, number, number, number, string][] = [
      [5 + sway, 5, 10, 11, '#9ceeff'],
      [15, 3 + (frame % 2), 15, 10, '#ffe885'],
      [24 - sway, 5, 20, 11, '#de99ff'],
    ];
    for (const [tx, ty, bx, by, orbCol] of stalks) {
      ctx.fillStyle = '#222b54';
      ctx.fillRect(Math.round((tx + bx) / 2) - 1, Math.round((ty + by) / 2), 3, 4);
      ctx.fillStyle = '#d9a838';
      ctx.fillRect(tx - 2, ty - 2, 6, 6);
      ctx.fillStyle = orbCol;
      ctx.fillRect(tx - 1, ty - 1, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(tx, ty, 2, 2);
    }

    // Armored Midnight-Indigo & Gilded Astrolabe Beholder Hull!
    fillShadedEllipse(ctx, 15, 17, 9.0, 8.2, ['#101638', '#273470', '#485ead', '#85a0eb'], 0.16);
    // Antique Gold Celestial Brow Crest & Side Cheeks
    ctx.fillStyle = '#d9a838';
    ctx.fillRect(9, 11, 12, 2);
    ctx.fillRect(6, 16, 2, 5);
    ctx.fillRect(22, 16, 2, 5);
    ctx.fillStyle = '#ffec99';
    ctx.fillRect(11, 11, 8, 1);

    // Radiant Golden Central Astral Eye!
    ctx.fillStyle = '#f7f9ff';
    ctx.fillRect(10, 13, 10, 6);
    ctx.fillStyle = '#f2c652';
    ctx.fillRect(12, 13, 6, 6);
    ctx.fillStyle = '#080c21';
    ctx.fillRect(14, 14, 2, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(12, 14, 2, 2);

    // Starlit Fanged Grin
    ctx.fillStyle = '#080b1c';
    ctx.fillRect(10, 20, 10, 4);
    ctx.fillStyle = '#fff8dc';
    for (let tx = 11; tx <= 18; tx += 2) {
      ctx.fillRect(tx, 20, 1, 2);
      ctx.fillRect(tx + 1, 22, 1, 2);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.elder_gazer = [makeElderGazer(0), makeElderGazer(1), makeElderGazer(2), makeElderGazer(3)];

  // 16. CONSTELLATION NODE (Depth VII Astraeos Summon — 24x24, 4-frame gilded compass star-beacon!)
  const makeStarNode = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 24);
    const ctx = c.getContext('2d')!;
    const flare = frame === 2 ? 1 : 0;

    // 4-Pointed Gilded Compass Star Rays
    ctx.fillStyle = '#d9a838';
    ctx.fillRect(11, 1 - flare, 2, 22 + flare * 2);
    ctx.fillRect(1 - flare, 11, 22 + flare * 2, 2);
    ctx.fillStyle = '#ffe885';
    ctx.fillRect(11, 2 - flare, 2, 20 + flare * 2);
    ctx.fillRect(2 - flare, 11, 20 + flare * 2, 2);
    // Glowing Diamond Celestial Crystal Heart
    fillShadedEllipse(ctx, 12, 12, 6.2, 6.2, ['#26418a', '#5ca6eb', '#bff5ff', '#ffffff'], 0.12);
    ctx.fillStyle = '#ffe885';
    ctx.fillRect(9, 9, 6, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(11, 11, 2, 2);
    // Orbiting Starlight Spark Motes
    const sp: [number, number][] = [[4, 4], [18, 4], [18, 18], [4, 18]];
    const [sx, sy] = sp[frame % 4];
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sx, sy, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.star_node = [makeStarNode(0), makeStarNode(1), makeStarNode(2), makeStarNode(3)];

  // 17. TYRANT DREAD-KNIGHT (Depth VIII — 30x30, 4 frames: [marchA, marchB, cleave-windup, blood-slash]!)
  const makeTyrantKnight = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(30, 30);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 ? -1 : 0;
    const cleave = frame === 2;
    const slash = frame === 3;

    // Towering Obsidian-Crimson Dread Plate Armor & Gold Imperial Pauldrons
    fillShadedEllipse(ctx, 15, 18 + bob, 7.2, 7.6, ['#1a060e', '#471020', '#871f36', '#c43b52'], 0.16);
    ctx.fillStyle = '#d9a838';
    ctx.fillRect(11, 14 + bob, 8, 3);
    ctx.fillRect(14, 16 + bob, 2, 6);
    ctx.fillStyle = '#ff4757';
    ctx.fillRect(14, 14 + bob, 2, 3);
    // Heavy Fluted Crimson Greaves
    ctx.fillStyle = '#330d19';
    ctx.fillRect(10, 23 + (frame % 2 === 0 ? 1 : 0), 4, 5);
    ctx.fillRect(16, 23 + (frame % 2 === 1 ? 1 : 0), 4, 5);
    ctx.fillStyle = '#d9a838';
    ctx.fillRect(11, 24 + (frame % 2 === 0 ? 1 : 0), 2, 2);
    ctx.fillRect(17, 24 + (frame % 2 === 1 ? 1 : 0), 2, 2);

    // Horned Gilded Imperial Dread-Helm!
    fillShadedEllipse(ctx, 15, 8 + bob, 5.4, 5.2, ['#260912', '#5c1627', '#9e2a3f', '#f2d56e'], 0.14);
    ctx.fillStyle = '#f2d56e';
    ctx.fillRect(7, 2 + bob, 3, 5);
    ctx.fillRect(20, 2 + bob, 3, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(7, 2 + bob, 1, 2);
    ctx.fillRect(22, 2 + bob, 1, 2);
    // Blazing Single-Eye Crimson Helm Visor Slit
    ctx.fillStyle = '#0a0306';
    ctx.fillRect(10, 7 + bob, 10, 3);
    ctx.fillStyle = '#ff384c';
    ctx.fillRect(12, 8 + bob, 6, 2);
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(14, 8 + bob, 2, 1);

    // Massive Eye-Crested Blood Greatsword (raised high on frame 2, lunging scarlet arc on frame 3!)
    if (cleave) {
      ctx.fillStyle = '#e0b03b';
      ctx.fillRect(22, 11, 6, 2);
      ctx.fillStyle = '#ff4257';
      ctx.fillRect(23, 1, 4, 10);
      ctx.fillStyle = '#fff5bd';
      ctx.fillRect(24, 2, 2, 8);
    } else if (slash) {
      ctx.fillStyle = '#e0b03b';
      ctx.fillRect(21, 16, 6, 2);
      ctx.fillStyle = '#ff4257';
      ctx.fillRect(22, 18, 6, 9);
      ctx.fillStyle = '#fff5bd';
      ctx.fillRect(24, 19, 3, 7);
    } else {
      ctx.fillStyle = '#bd8c2a';
      ctx.fillRect(22, 17 + bob, 6, 2);
      ctx.fillStyle = '#a32438';
      ctx.fillRect(24, 5 + bob, 3, 12);
      ctx.fillStyle = '#ff6e7d';
      ctx.fillRect(24, 5 + bob, 1, 10);
    }
    // Gilded Crimson Eye-Buckler on Left Arm
    ctx.fillStyle = '#e0b03b';
    ctx.fillRect(3, 12 + bob, 6, 11);
    ctx.fillStyle = '#6e1424';
    ctx.fillRect(4, 13 + bob, 4, 9);
    ctx.fillStyle = '#ff4757';
    ctx.fillRect(5, 16 + bob, 2, 3);
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(5, 17 + bob, 1, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.tyrant_knight = [
    makeTyrantKnight(0),
    makeTyrantKnight(1),
    makeTyrantKnight(2),
    makeTyrantKnight(3),
  ];

  // 18. DEATH KISS (Depth VIII — 30x30, 4-frame classic D&D vampiric Beholder-kin with 6 writhing blood-tendrils!)
  const makeDeathKiss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(30, 30);
    const ctx = c.getContext('2d')!;
    const sway = frame === 1 ? -1 : frame === 3 ? 1 : 0;

    // 6 Writhing Crimson Blood-Draining Tendrils tipped with Ivory Bone Suckers!
    const tendrils: [number, number, number, number][] = [
      [4 + sway, 5, 10, 11],
      [25 - sway, 5, 20, 11],
      [2, 15 + sway, 9, 15],
      [27, 15 - sway, 21, 15],
      [6 - sway, 25, 11, 20],
      [23 + sway, 25, 19, 20],
    ];
    for (const [tx, ty, bx, by] of tendrils) {
      ctx.fillStyle = '#5e0e1c';
      ctx.fillRect(Math.round((tx + bx) / 2) - 1, Math.round((ty + by) / 2) - 1, 4, 4);
      ctx.fillStyle = '#cc223c';
      ctx.fillRect(tx - 1, ty - 1, 4, 4);
      ctx.fillStyle = '#ffe8d6';
      ctx.fillRect(tx, ty, 2, 2);
      ctx.fillStyle = '#ff384c';
      ctx.fillRect(tx, ty, 1, 1);
    }

    // Pale-Ash & Bruised-Crimson Levitating Vampiric Orb Body
    fillShadedEllipse(ctx, 15, 15, 8.6, 8.0, ['#300e17', '#692030', '#b04458', '#eb91a0'], 0.16);
    // Glaring Bloodshot Central Eye with Blazing Amber-Crimson Slit!
    ctx.fillStyle = '#fae6e8';
    ctx.fillRect(10, 10, 10, 7);
    ctx.fillStyle = '#de1b36';
    ctx.fillRect(12, 11, 6, 5);
    ctx.fillStyle = '#ffe366';
    ctx.fillRect(14, 11, 2, 5);
    ctx.fillStyle = INK;
    ctx.fillRect(14, 12, 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(11, 11, 2, 1);
    // Vampiric Razor-Fang Blood Maw
    ctx.fillStyle = '#140308';
    ctx.fillRect(10, 18, 10, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(11, 18, 2, 3);
    ctx.fillRect(17, 18, 2, 3);
    ctx.fillStyle = '#ff3849';
    ctx.fillRect(14, 20, 2, 3);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.death_kiss = [makeDeathKiss(0), makeDeathKiss(1), makeDeathKiss(2), makeDeathKiss(3)];

  // 19. VOID HERALD (Depth VIII — 28x30, 4-frame levitating 3-eyed Imperial Prophet tearing void rifts!)
  const makeVoidHerald = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(28, 30);
    const ctx = c.getContext('2d')!;
    const hover = frame === 1 || frame === 2 ? -1 : 0;
    const flare = frame === 2;

    // Floating Imperial Obsidian & Crimson Prophet Vestments
    fillShadedEllipse(ctx, 14, 19 + hover, 7.0, 8.2, ['#120410', '#330b24', '#691a40', '#a83060'], 0.18);
    ctx.fillStyle = '#e0b03b';
    ctx.fillRect(13, 14 + hover, 2, 12);
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(12, 15 + hover, 4, 2);

    // Orbiting Violet-White Void Rift Halo Crystals around Cowl!
    ctx.fillStyle = flare ? '#ffffff' : '#cf62ff';
    ctx.fillRect(4, 5 + hover, 3, 3);
    ctx.fillRect(21, 5 + hover, 3, 3);
    ctx.fillRect(3, 12 + hover, 3, 3);
    ctx.fillRect(22, 12 + hover, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(5, 6 + hover, 1, 1);
    ctx.fillRect(22, 6 + hover, 1, 1);

    // Tall Horned Gold-Rimmed Imperial Cowl & 3-Eyed Prophet Mask!
    fillShadedEllipse(ctx, 14, 8 + hover, 5.4, 5.8, ['#1a0515', '#47102d', '#82224a', '#f2d56e'], 0.14);
    ctx.fillStyle = '#0a030a';
    ctx.fillRect(10, 6 + hover, 8, 6);
    ctx.fillStyle = '#ff4257';
    ctx.fillRect(11, 8 + hover, 2, 2);
    ctx.fillRect(15, 8 + hover, 2, 2);
    ctx.fillStyle = '#e694ff';
    ctx.fillRect(13, 6 + hover, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(13, 6 + hover, 1, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.void_herald = [makeVoidHerald(0), makeVoidHerald(1), makeVoidHerald(2), makeVoidHerald(3)];

  // 20. IMPERIAL STALK NODE (Depth VIII Xanathos Summon — 24x24, 4-frame spiked crimson-gold armored eye node!)
  const makeImperialNode = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 24);
    const ctx = c.getContext('2d')!;
    const flare = frame === 2 ? 1 : 0;

    // Spiked Obsidian-Gold Armored Eye Casing
    fillShadedEllipse(ctx, 12, 12, 8.2, 8.2, ['#240810', '#5c1627', '#a62c44', '#f2d56e'], 0.14);
    ctx.fillStyle = '#f2d56e';
    ctx.fillRect(11, 1 - flare, 2, 4);
    ctx.fillRect(11, 19 + flare, 2, 4);
    ctx.fillRect(1 - flare, 11, 4, 2);
    ctx.fillRect(19 + flare, 11, 4, 2);
    // Blazing Crimson-Gold Tyrant Eye Core
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(8, 8, 8, 8);
    ctx.fillStyle = '#ff3849';
    ctx.fillRect(9, 9, 6, 6);
    ctx.fillStyle = frame === 3 ? '#ffffff' : '#ffe366';
    ctx.fillRect(11, 9, 2, 6);
    ctx.fillStyle = INK;
    ctx.fillRect(11, 11, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.imperial_node = [
    makeImperialNode(0),
    makeImperialNode(1),
    makeImperialNode(2),
    makeImperialNode(3),
  ];

  // 20b. GUILD OATH BANNER TOTEM (28x36, 4-frame billowing royal azure & burnished gold war-standard!)
  const makeGuildBanner = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(28, 36);
    const ctx = c.getContext('2d')!;
    const wave = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    const gleam = frame === 2;

    // Carved stone-and-iron plinth base with golden brackets
    ctx.fillStyle = '#332b42';
    ctx.fillRect(6, 29, 16, 5);
    ctx.fillStyle = '#5c5270';
    ctx.fillRect(7, 29, 14, 2);
    ctx.fillStyle = '#d4a64a';
    ctx.fillRect(9, 27, 10, 3);
    ctx.fillStyle = '#fff3b8';
    ctx.fillRect(10, 27, 6, 1);

    // Tall golden-tipped spear pike & ornate crossbar finials
    ctx.fillStyle = '#a87d28';
    ctx.fillRect(13, 4, 2, 24);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(13, 1, 2, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(13, 1, 1, 3);
    ctx.fillStyle = '#e8b948';
    ctx.fillRect(4, 7, 20, 2);
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(3, 6, 2, 4);
    ctx.fillRect(23, 6, 2, 4);

    // Billowing multi-tone royal azure war-cloth with golden fringe & forked tails!
    ctx.fillStyle = '#183778';
    ctx.fillRect(6, 9, 16, 14);
    ctx.fillStyle = '#295cc4';
    ctx.fillRect(7, 9, 14, 13);
    ctx.fillStyle = '#4c8cf0';
    ctx.fillRect(8 + Math.max(0, wave), 10, 5, 10);
    // Forked pennants swaying organically across 4 frames
    ctx.fillStyle = '#183778';
    ctx.fillRect(6 + wave, 23, 5, 4);
    ctx.fillRect(17 + wave, 23, 5, 4);
    ctx.fillStyle = '#e8b948';
    ctx.fillRect(6 + wave, 26, 5, 1);
    ctx.fillRect(17 + wave, 26, 5, 1);
    // Ornate gold border trim
    ctx.fillStyle = gleam ? '#ffffff' : '#ffe066';
    ctx.fillRect(6, 9, 16, 1);
    ctx.fillRect(6, 22, 16, 1);

    // Severed-Eye Guild Heraldry (radiant ivory eye pierced by crimson greatsword slash!)
    ctx.fillStyle = '#fff8dc';
    ctx.fillRect(10, 13, 8, 5);
    ctx.fillStyle = '#141022';
    ctx.fillRect(13, 14, 2, 3);
    ctx.fillStyle = gleam ? '#ff707d' : '#ff384b';
    ctx.fillRect(8, 19, 3, 2);
    ctx.fillRect(11, 16, 3, 2);
    ctx.fillRect(14, 13, 3, 2);
    ctx.fillRect(17, 11, 3, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.guild_banner = [makeGuildBanner(0), makeGuildBanner(1), makeGuildBanner(2), makeGuildBanner(3)];

  // 21. CHEST MIMIC (32x30, 4-frame: [idleA, idleB, windup-wide-jaw, strike-tongue-lash]!)
  const makeChestMimic = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(32, 30);
    const ctx = c.getContext('2d')!;
    const hop = frame === 1 ? -2 : frame === 3 ? -1 : 0;
    const wide = frame === 2 || frame === 3;
    const lash = frame === 3;

    // Upper Hinged Domed Oak Chest Lid with iron/brass rivets!
    const lidY = (wide ? 1 : 4) + hop;
    ctx.fillStyle = '#47281a';
    ctx.fillRect(4, lidY, 24, 7);
    ctx.fillStyle = '#75462d';
    ctx.fillRect(5, lidY, 22, 5);
    ctx.fillStyle = '#a36842';
    ctx.fillRect(6, lidY + 1, 18, 2);
    // Heavy burnished-gold chest bands & specular gleams
    ctx.fillStyle = '#b88324';
    ctx.fillRect(6, lidY, 4, 7);
    ctx.fillRect(22, lidY, 4, 7);
    ctx.fillStyle = '#ffe89c';
    ctx.fillRect(7, lidY, 1, 5);
    ctx.fillRect(23, lidY, 1, 5);

    // Gaping Cavernous Blood-Crimson Predator Gullet!
    const mouthTop = lidY + 7;
    const mouthH = wide ? 11 : 7;
    ctx.fillStyle = '#140308';
    ctx.fillRect(4, mouthTop, 24, mouthH);
    ctx.fillStyle = '#380915';
    ctx.fillRect(6, mouthTop + 2, 20, Math.max(3, mouthH - 4));

    // 4 Sinister Glowing Amber Predator Eyes peering out from beneath the lid!
    const eyeCols = [8, 13, 18, 22];
    for (let ei = 0; ei < eyeCols.length; ei++) {
      const ex = eyeCols[ei];
      const big = ei === 1 || ei === 2;
      ctx.fillStyle = '#ff9c28';
      ctx.fillRect(ex, mouthTop + 1, big ? 3 : 2, big ? 3 : 2);
      ctx.fillStyle = '#fff5b8';
      ctx.fillRect(ex, mouthTop + 1, 1, 1);
      ctx.fillStyle = '#0b0812';
      ctx.fillRect(ex + (big ? 1 : 0), mouthTop + 2, 1, 1);
    }

    // Writhing Segmented Barbed Crimson Tentacle-Tongue lashing out of the maw!
    const tShift = frame === 1 ? 1 : frame === 2 ? -1 : 0;
    ctx.fillStyle = '#9e1730';
    ctx.fillRect(12, mouthTop + 4, 8, mouthH - 3);
    ctx.fillStyle = '#e8385c';
    ctx.fillRect(13 + tShift, mouthTop + mouthH - 2, 6, lash ? 8 : 5);
    ctx.fillStyle = '#ff8fa8';
    ctx.fillRect(14 + tShift, mouthTop + mouthH - 1, 3, lash ? 5 : 3);

    // Heavy Lower Chest Base, Brass Lockplate & Staggered Jagged Ivory Fangs!
    const baseY = mouthTop + mouthH;
    ctx.fillStyle = '#2e1a12';
    ctx.fillRect(4, baseY, 24, 7);
    ctx.fillStyle = '#5c3624';
    ctx.fillRect(5, baseY + 1, 22, 5);
    ctx.fillStyle = '#b88324';
    ctx.fillRect(6, baseY, 4, 7);
    ctx.fillRect(22, baseY, 4, 7);
    ctx.fillRect(14, baseY + 1, 4, 4); // brass keyhole clasp
    ctx.fillStyle = '#0b0812';
    ctx.fillRect(15, baseY + 2, 2, 2);
    // Razor staggered ivory fangs lining both upper & lower jaws!
    ctx.fillStyle = '#fffaf0';
    for (let tx = 5; tx <= 25; tx += 4) {
      ctx.fillRect(tx, mouthTop, 2, 3);
      ctx.fillRect(tx + 1, baseY - 2, 2, 3);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.chest_mimic = [makeChestMimic(0), makeChestMimic(1), makeChestMimic(2), makeChestMimic(3)];

  // 22. v6.0 PHASE 6 ILLITHID DEEP BESTIARY (4-Frame Overhauled Intellect Devourer, Mind-Thrall, Illithid Arcanist & Synapse Node!)
  const makeIntellectDevourer = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 24);
    const ctx = c.getContext('2d')!;
    const stride = frame === 1 ? -2 : frame === 3 ? 2 : 0;
    const bob = frame % 2 === 1 ? -1 : 0;
    const spark = frame === 2;

    // 4 Muscular Sinewy Feline-Predator Legs & Razor Bone Claws
    ctx.fillStyle = '#4a1b3b';
    ctx.fillRect(4 + stride, 15, 4, 6);
    ctx.fillRect(9 - stride, 16, 3, 5);
    ctx.fillRect(14 + stride, 16, 3, 5);
    ctx.fillRect(18 - stride, 15, 4, 6);
    ctx.fillStyle = '#8c3b6b';
    ctx.fillRect(5 + stride, 15, 2, 4);
    ctx.fillRect(19 - stride, 15, 2, 4);
    ctx.fillStyle = '#f5ded2';
    ctx.fillRect(3 + stride, 20, 3, 2);
    ctx.fillRect(9 - stride, 20, 2, 2);
    ctx.fillRect(15 + stride, 20, 2, 2);
    ctx.fillRect(20 - stride, 20, 3, 2);

    // Deeply Convoluted Pink-Violet Cerebral Brain Carapace!
    fillShadedEllipse(ctx, 13, 10 + bob, 9.2, 6.8, ['#4a144c', '#8f2e80', '#db66c0', '#ffc4f5'], 0.14);
    // Dark central longitudinal cerebral fissure + sculpted brain gyri folds
    ctx.fillStyle = '#5c1959';
    ctx.fillRect(12, 4 + bob, 2, 11);
    ctx.fillRect(6, 9 + bob, 5, 1);
    ctx.fillRect(15, 9 + bob, 5, 1);
    ctx.fillRect(7, 12 + bob, 4, 1);
    ctx.fillRect(15, 12 + bob, 4, 1);
    // Pulsing Turquoise-White Synaptic Lightning Arcs across Brain Lobes!
    ctx.fillStyle = spark ? '#ffffff' : '#4ff2dc';
    ctx.fillRect(7, 7 + bob, 4, 1);
    ctx.fillRect(15, 8 + bob, 4, 1);
    ctx.fillRect(10, 11 + bob, 6, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(11 + (frame % 2), 7 + bob, 2, 1);
    ctx.fillRect(12, 11 + bob, 2, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.intellect_devourer = [
    makeIntellectDevourer(0),
    makeIntellectDevourer(1),
    makeIntellectDevourer(2),
    makeIntellectDevourer(3),
  ];

  const makeMindThrall = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 28);
    const ctx = c.getContext('2d')!;
    const sway = frame === 1 ? -1 : frame === 3 ? 1 : 0;
    const pulse = frame === 2;

    // Brine-Soaked Tattered Deep-Indigo Zealot Vestments & Reaching Gaunt Hands
    fillShadedEllipse(ctx, 13, 20, 7.2, 6.8, ['#0d1529', '#1b2f54', '#2e5282', '#5285b3'], 0.16);
    ctx.fillStyle = '#0d1529';
    ctx.fillRect(6, 24, 14, 3);
    ctx.fillStyle = '#2e5282';
    ctx.fillRect(7 + sway, 25, 3, 2);
    ctx.fillRect(16 - sway, 25, 3, 2);
    // Outstretched entranced pale-grey hands reaching forward
    ctx.fillStyle = '#8fa3b8';
    ctx.fillRect(3, 16 + sway, 4, 3);
    ctx.fillRect(19, 16 - sway, 4, 3);
    ctx.fillStyle = '#d4e6f5';
    ctx.fillRect(3, 16 + sway, 2, 1);
    ctx.fillRect(21, 16 - sway, 2, 1);

    // Stooped Hooded Head Wrapped with Glowing Magenta Psionic Control-Tendrils!
    fillShadedEllipse(ctx, 13 + sway, 9, 5.8, 5.8, ['#11122e', '#26295c', '#474b94', '#787cc7'], 0.14);
    // Glowing psionic crown-tendrils clamping onto skull
    ctx.fillStyle = pulse ? '#ff99f5' : '#e85ce0';
    ctx.fillRect(8 + sway, 3, 10, 2);
    ctx.fillRect(7 + sway, 5, 2, 5);
    ctx.fillRect(17 + sway, 5, 2, 5);
    ctx.fillStyle = '#070814';
    ctx.fillRect(9 + sway, 7, 8, 5);
    // Hypnotized Twin Turquoise-White Entranced Eyes!
    ctx.fillStyle = '#5cf2de';
    ctx.fillRect(10 + sway, 8, 2, 3);
    ctx.fillRect(14 + sway, 8, 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10 + sway, 8, 1, 1);
    ctx.fillRect(14 + sway, 8, 1, 1);
    // Glowing Psionic Torso Sigil Rune
    ctx.fillStyle = '#e85ce0';
    ctx.fillRect(12 + sway, 15, 2, 6);
    ctx.fillStyle = pulse ? '#ffffff' : '#99fff2';
    ctx.fillRect(11 + sway, 16, 4, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.mind_thrall = [makeMindThrall(0), makeMindThrall(1), makeMindThrall(2), makeMindThrall(3)];

  const makeIllithidArcanist = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(30, 32);
    const ctx = c.getContext('2d')!;
    const hover = frame === 1 ? -1 : frame === 3 ? -1 : 0;
    const tentShift = frame === 1 ? -1 : frame === 2 ? 1 : frame === 3 ? -1 : 0;
    const casting = frame >= 2;
    const blast = frame === 3;

    // Towering Jagged Royal-Indigo Mind-Flayer High Collar lined with Amethyst Trim!
    ctx.fillStyle = '#29114d';
    ctx.fillRect(5, 3 + hover, 5, 11);
    ctx.fillRect(20, 3 + hover, 5, 11);
    ctx.fillStyle = '#4c2280';
    ctx.fillRect(6, 4 + hover, 3, 9);
    ctx.fillRect(21, 4 + hover, 3, 9);
    ctx.fillStyle = casting ? '#a8fff5' : '#e85ce0';
    ctx.fillRect(5, 3 + hover, 1, 9);
    ctx.fillRect(24, 3 + hover, 1, 9);
    ctx.fillRect(6, 3 + hover, 3, 1);
    ctx.fillRect(21, 3 + hover, 3, 1);

    // Flowing Imperial Illithid Robes & Luminous Cyan Neural Tabard
    fillShadedEllipse(ctx, 15, 22 + hover, 8.2, 8.2, ['#110824', '#27144d', '#492687', '#7c4cc9'], 0.16);
    ctx.fillStyle = '#1b0d38';
    ctx.fillRect(8, 27 + hover, 14, 3);
    ctx.fillStyle = '#5cf2de';
    ctx.fillRect(14, 17 + hover, 2, 11);
    ctx.fillStyle = '#e85ce0';
    ctx.fillRect(12, 18 + hover, 6, 2);

    // Gleaming Bulbous Lavender-Violet Illithid Cranium with Temple Veins
    fillShadedEllipse(ctx, 15, 9 + hover, 6.0, 5.6, ['#401b59', '#7d3ca3', '#ba6ce6', '#f2c4ff'], 0.14);
    ctx.fillStyle = '#632985';
    ctx.fillRect(11, 5 + hover, 2, 2);
    ctx.fillRect(17, 5 + hover, 2, 2);
    // Piercing Alien Pale-White Glowing Eyes!
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(11, 8 + hover, 3, 2);
    ctx.fillRect(16, 8 + hover, 3, 2);
    ctx.fillStyle = blast ? '#ff5ce0' : '#5cf2de';
    ctx.fillRect(12, 9 + hover, 2, 1);
    ctx.fillRect(17, 9 + hover, 2, 1);

    // 4 Sinuous Writhing Mind-Flayer Face Tentacles curling beneath brow!
    ctx.fillStyle = '#6e2e94';
    ctx.fillRect(10 + tentShift, 12 + hover, 2, 6);
    ctx.fillRect(13, 12 + hover, 2, 8);
    ctx.fillRect(15, 12 + hover, 2, 8);
    ctx.fillRect(18 - tentShift, 12 + hover, 2, 6);
    ctx.fillStyle = '#cf85f2';
    ctx.fillRect(10 + tentShift, 13 + hover, 1, 4);
    ctx.fillRect(13, 13 + hover, 1, 6);
    ctx.fillRect(16, 13 + hover, 1, 6);
    ctx.fillRect(19 - tentShift, 13 + hover, 1, 4);

    // Levitating Crackling Magenta-Turquoise Psionic Orb by Right Hand (flares huge on cast!)
    const orbX = casting ? 23 : 22;
    const orbY = casting ? 12 + hover : 16 + hover;
    const orbR = blast ? 4.2 : casting ? 3.5 : 2.6;
    fillShadedEllipse(
      ctx,
      orbX,
      orbY,
      orbR,
      orbR,
      blast ? ['#b832d9', '#ff78f0', '#b8fff5', '#ffffff'] : ['#7a1f8f', '#e85ce0', '#8cf7eb', '#ffffff'],
      0.12,
    );
    if (casting) {
      ctx.fillStyle = '#5cf2de';
      ctx.fillRect(orbX - 4, orbY, 2, 1);
      ctx.fillRect(orbX + 3, orbY, 2, 1);
      ctx.fillRect(orbX, orbY - 4, 1, 2);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.illithid_arcanist = [
    makeIllithidArcanist(0),
    makeIllithidArcanist(1),
    makeIllithidArcanist(2),
    makeIllithidArcanist(3),
  ];

  const makeSynapseNode = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(26, 26);
    const ctx = c.getContext('2d')!;
    const pulse = frame === 1 || frame === 2 ? 0.6 : 0;
    const flare = frame === 2;

    // 4 Faceted Turquoise Crystalline Neural Antennae Spires
    ctx.fillStyle = '#249996';
    ctx.fillRect(11, 1, 4, 5);
    ctx.fillRect(11, 20, 4, 5);
    ctx.fillRect(1, 11, 5, 4);
    ctx.fillRect(20, 11, 5, 4);
    ctx.fillStyle = flare ? '#ffffff' : '#8cffef';
    ctx.fillRect(12, 1, 2, 3);
    ctx.fillRect(12, 21, 2, 3);
    ctx.fillRect(1, 12, 3, 2);
    ctx.fillRect(21, 12, 3, 2);

    // Outer Faceted Turquoise Crystal Containment Shell
    fillShadedEllipse(ctx, 13, 13, 8.2 + pulse, 8.2 + pulse, ['#0d4247', '#1f8a88', '#5cf2de', '#e3fffc'], 0.14);
    // Suspended Pulsing Miniature Magenta Elder-Brain Lobe inside Crystal!
    fillShadedEllipse(ctx, 13, 13, 5.2, 5.0, ['#570e5c', '#b32cb8', '#fa75f0', '#ffffff'], 0.12);
    ctx.fillStyle = '#570e5c';
    ctx.fillRect(12, 9, 2, 7);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(11, 11, 2, 2);
    ctx.fillRect(14, 13, 2, 1);

    // Orbiting Synaptic Spark Motes cycling corners!
    const corners: [number, number][] = [[4, 4], [20, 4], [20, 20], [4, 20]];
    const [sx, sy] = corners[frame % 4];
    const [sx2, sy2] = corners[(frame + 2) % 4];
    ctx.fillStyle = '#ff99f5';
    ctx.fillRect(sx, sy, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sx2, sy2, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.synapse_node = [makeSynapseNode(0), makeSynapseNode(1), makeSynapseNode(2), makeSynapseNode(3)];

  // --- v6.0 PHASE 4: BLACK LOCH AQUATIC ENEMIES, RUNE SLUICE & ABOLETH CONSTRUCTS ---
  const makeKuoToaWhip = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 24);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 ? -1 : 0;
    // Webbed aquatic feet & tattered kelp loincloth
    ctx.fillStyle = '#154d4a';
    ctx.fillRect(7, 19, 4, 3);
    ctx.fillRect(13, 19, 4, 3);
    ctx.fillStyle = '#246652';
    ctx.fillRect(8, 15 + bob, 8, 5);
    // Scaly fish-man torso & dorsal crest
    fillShadedEllipse(ctx, 12, 13 + bob, 5.5, 5.2, ['#103b45', '#1f6e78', '#3eb8b5', '#99fff0'], 0.14);
    // Bulbous Kuo-Toa fish head + wide staring golden eyes!
    fillShadedEllipse(ctx, 12, 7 + bob, 5.2, 4.2, ['#144c54', '#28878f', '#4ed4c8', '#b8fff5'], 0.12);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(8, 5 + bob, 3, 3);
    ctx.fillRect(13, 5 + bob, 3, 3);
    ctx.fillStyle = '#0b0812';
    ctx.fillRect(9, 6 + bob, 1, 2);
    ctx.fillRect(14, 6 + bob, 1, 2);
    // Pincer-Staff in right hand crackling with sea-brine!
    ctx.fillStyle = '#5c4228';
    ctx.fillRect(18, 4 + bob, 2, 16);
    ctx.fillStyle = '#4af5d8';
    ctx.fillRect(16, 2 + bob, 2, 3);
    ctx.fillRect(20, 2 + bob, 2, 3);
    ctx.fillRect(18, 1 + bob, 2, 2);
    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.kuo_toa_whip = [makeKuoToaWhip(0), makeKuoToaWhip(1)];

  const makeChuulStalker = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(30, 28);
    const ctx = c.getContext('2d')!;
    const snap = frame === 1 ? 1 : 0;
    // Segmented lobster tail & chitinous legs
    ctx.fillStyle = '#1d4d3e';
    ctx.fillRect(6, 19, 4, 5);
    ctx.fillRect(20, 19, 4, 5);
    ctx.fillRect(11, 21, 8, 4);
    // Massive armored crustacean carapace
    fillShadedEllipse(ctx, 15, 14, 9.5, 7.5, ['#163834', '#266959', '#45ab84', '#9cffcf'], 0.18);
    // Armored chitin ridges
    ctx.fillStyle = '#122b29';
    ctx.fillRect(8, 12, 14, 1);
    ctx.fillRect(9, 16, 12, 1);
    // Glowing amber eyes + paralytic mouth tentacles
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(11, 9, 2, 2);
    ctx.fillRect(17, 9, 2, 2);
    ctx.fillStyle = '#78ffe0';
    ctx.fillRect(12, 13, 1, 4 + snap);
    ctx.fillRect(14, 13, 2, 5 - snap);
    ctx.fillRect(17, 13, 1, 4 + snap);
    // Huge serrated pincer claws flanking both sides!
    fillShadedEllipse(ctx, 5, 10 - snap, 4.2, 5.2, ['#1e5446', '#389977', '#6be0ad', '#d4ffea'], 0.14);
    fillShadedEllipse(ctx, 25, 10 + snap, 4.2, 5.2, ['#1e5446', '#389977', '#6be0ad', '#d4ffea'], 0.14);
    ctx.fillStyle = '#0b0812';
    ctx.fillRect(4, 6 - snap, 2, 4);
    ctx.fillRect(24, 6 + snap, 2, 4);
    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.chuul_stalker = [makeChuulStalker(0), makeChuulStalker(1)];

  const makeSkumServitor = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(20, 20);
    const ctx = c.getContext('2d')!;
    const stride = frame === 1 ? 1 : -1;
    // Hunched amphibious Aboleth thrall with slimy teal hide & glowing crimson eyes
    ctx.fillStyle = '#16453c';
    ctx.fillRect(5 + stride, 14, 3, 4);
    ctx.fillRect(12 - stride, 14, 3, 4);
    fillShadedEllipse(ctx, 10, 10, 5.5, 5.0, ['#0e3330', '#1e6e60', '#42bd98', '#a3ffd8'], 0.16);
    // Fin mohawk crest
    ctx.fillStyle = '#5cf28c';
    ctx.fillRect(9, 2, 2, 4);
    ctx.fillRect(7, 4, 2, 2);
    // Red enthralled eyes + dripping green mucus jaw
    ctx.fillStyle = '#ff4769';
    ctx.fillRect(7, 8, 2, 2);
    ctx.fillRect(11, 8, 2, 2);
    ctx.fillStyle = '#99ff9c';
    ctx.fillRect(8, 12, 4, 2);
    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.skum_servitor = [makeSkumServitor(0), makeSkumServitor(1)];

  const makeAbyssalJelly = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 26);
    const ctx = c.getContext('2d')!;
    const pulse = frame === 1 ? 1 : 0;
    // Trailing electric cyan-magenta stinging tentacles
    for (let t = 0; t < 5; t++) {
      const tx = 6 + t * 3;
      const sway = (t + frame) % 2 === 0 ? -1 : 1;
      ctx.fillStyle = t % 2 === 0 ? '#4af5d8' : '#e05cff';
      ctx.fillRect(tx, 14, 2, 5);
      ctx.fillRect(tx + sway, 19, 1, 5);
    }
    // Translucent bioluminescent medusa dome
    fillShadedEllipse(ctx, 12, 10 - pulse, 8 + pulse, 6.2 - pulse * 0.4, ['#113d66', '#2182b8', '#6ef7ff', '#ffffff'], 0.2);
    fillShadedEllipse(ctx, 12, 10 - pulse, 4.2, 3.2, ['#5c1873', '#b83de0', '#ff9ef7', '#ffffff'], 0.12);
    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.abyssal_jelly = [makeAbyssalJelly(0), makeAbyssalJelly(1)];

  const makeSunkenAngler = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(28, 24);
    const ctx = c.getContext('2d')!;
    const chomp = frame === 1 ? 1 : 0;
    // Deep-sea fin tail
    ctx.fillStyle = '#112c3d';
    ctx.fillRect(2, 9, 5, 7);
    ctx.fillStyle = '#286678';
    ctx.fillRect(3, 10, 3, 5);
    // Bulbous abyssal angler body
    fillShadedEllipse(ctx, 15, 13, 9.2, 7.2, ['#0b1f2e', '#173e54', '#2d6d85', '#6eb8c9'], 0.18);
    // Glowing golden esca lure bulb arching overhead!
    ctx.fillStyle = '#4da8b3';
    ctx.fillRect(14, 4, 2, 4);
    ctx.fillRect(16, 2, 5, 2);
    ctx.fillStyle = frame === 1 ? '#ffffff' : '#ffe066';
    ctx.fillRect(20, 3, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(21, 4, 2, 2);
    // Jagged needle-tooth gaping maw + sinister pale eye
    ctx.fillStyle = '#070a12';
    ctx.fillRect(15, 14 - chomp, 9, 5 + chomp);
    ctx.fillStyle = '#e8f4f8';
    for (let tx = 16; tx <= 22; tx += 2) {
      ctx.fillRect(tx, 14 - chomp, 1, 2);
      ctx.fillRect(tx + 1, 17, 1, 2);
    }
    ctx.fillStyle = '#78ffe0';
    ctx.fillRect(18, 9, 2, 2);
    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.sunken_angler = [makeSunkenAngler(0), makeSunkenAngler(1)];

  const makeLochSluicePylon = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(32, 36);
    const ctx = c.getContext('2d')!;
    const glow = frame === 1 ? '#ffffff' : '#4af5d8';
    // Sunken coral-encrusted basalt obelisk sealing the Black Loch Spire Island!
    ctx.fillStyle = '#0d2633';
    ctx.fillRect(8, 6, 16, 26);
    ctx.fillStyle = '#1b4759';
    ctx.fillRect(10, 4, 12, 26);
    ctx.fillStyle = '#2f6e80';
    ctx.fillRect(12, 4, 5, 24);
    // Glowing carved tidal seal runes down the core
    ctx.fillStyle = glow;
    ctx.fillRect(14, 8, 4, 4);
    ctx.fillRect(15, 14, 2, 10);
    ctx.fillRect(12, 18, 8, 2);
    // Pink/teal deep coral spurs at base
    ctx.fillStyle = '#e85c8a';
    ctx.fillRect(5, 25, 4, 6);
    ctx.fillRect(23, 24, 4, 7);
    ctx.fillStyle = '#78ffe0';
    ctx.fillRect(6, 26, 2, 3);
    ctx.fillRect(24, 25, 2, 3);
    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.loch_sluice_pylon = [makeLochSluicePylon(0), makeLochSluicePylon(1)];

  const makeAbolethSpire = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 34);
    const ctx = c.getContext('2d')!;
    const sway = frame === 1 ? 1 : -1;
    // Swirling splash ring at base
    fillShadedEllipse(ctx, 12, 28, 9, 4, ['#0c3a47', '#1f7a85', '#4af5d8', '#d4fffa'], 0.14);
    // Rising sinuous Aboleth tentacle spire with bioluminescent suckers
    ctx.fillStyle = '#14424d';
    ctx.fillRect(9, 12, 6, 16);
    ctx.fillStyle = '#26787d';
    ctx.fillRect(10 + sway, 5, 5, 14);
    ctx.fillStyle = '#4af5d8';
    ctx.fillRect(11 + sway, 3, 3, 6);
    ctx.fillStyle = '#ff4769';
    ctx.fillRect(10, 14, 2, 2);
    ctx.fillRect(12 + sway, 9, 2, 2);
    ctx.fillRect(10, 20, 2, 2);
    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.aboleth_spire = [makeAbolethSpire(0), makeAbolethSpire(1)];

  const makeAbolethMirage = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 24);
    const ctx = c.getContext('2d')!;
    const pulse = frame === 1 ? 1 : 0;
    // Phantasmal shimmering Aboleth psychic pearl illusion!
    fillShadedEllipse(ctx, 12, 12, 7.5 + pulse * 0.5, 7.5 + pulse * 0.5, ['#1a0c2e', '#6e1945', '#ff4769', '#ffd4e0'], 0.16);
    fillShadedEllipse(ctx, 12, 12, 3.8, 4.6, ['#0b1c26', '#1e7880', '#78ffe0', '#ffffff'], 0.1);
    ctx.fillStyle = '#0b0812';
    ctx.fillRect(11, 9, 2, 6);
    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.aboleth_mirage = [makeAbolethMirage(0), makeAbolethMirage(1)];

  // Register v3.0 Bestiary Wave 1 & Wave 2 monsters from dedicated module
  registerBestiaryV3Sprites(regular);

  return { regular, knightBroken, glacierBroken };
}

function buildToweringBosses(): EnemySpriteAtlas['bosses'] {
  // BOSS 1: THE OSSUARY WARDEN (78x78, 4-frame Centerpiece Cathedral Lich-Titan!)
  // [0 = idleA, 1 = idleB, 2 = windup-soul-flare, 3 = slam-strike/exposed-furnace]
  const makeOssuaryBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(78, 78);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 ? -2 : 0;
    const flare = frame === 2;
    const strike = frame === 3;
    const hot = flare || strike;

    // Sweeping Tattered Royal-Plum Funeral Cathedral Mantle behind Ribcage!
    fillShadedEllipse(ctx, 39, 54 + bob, 25, 19, ['#12081c', '#26133b', '#422263', '#663a8f'], 0.2);
    ctx.fillStyle = '#12081c';
    ctx.fillRect(16, 65, 46, 8);
    ctx.fillStyle = '#26133b';
    for (let tx = 18; tx <= 56; tx += 7) {
      ctx.fillRect(tx + (frame % 2), 68, 4, 6);
    }
    // Tarnished Gold Liturgical Mantle Hem
    ctx.fillStyle = '#bd8b2c';
    ctx.fillRect(20, 62 + bob, 38, 2);

    // Massive Sculpted Skeletal Ribcage Torso housing Roaring Soul-Furnace Phylactery!
    fillShadedEllipse(ctx, 39, 52 + bob, 20, 16, ['#423a33', '#827666', '#cfc2ab', '#f7efe0'], 0.16);
    fillShadedEllipse(
      ctx,
      39,
      53 + bob,
      hot ? 12.2 : 10.6,
      hot ? 10.6 : 9.2,
      strike
        ? ['#ff6a1f', '#ffb838', '#fff5b8', '#ffffff']
        : flare
          ? ['#69121b', '#e6392e', '#ff9c38', '#fff5b8']
          : ['#21070d', '#941b24', '#f2622e', '#ffe366'],
      0.18,
    );
    // Swirling ghostly skull-spark inside furnace core!
    ctx.fillStyle = hot ? '#ffffff' : '#fff5c2';
    ctx.fillRect(36, 50 + bob, 6, 5);
    ctx.fillStyle = '#4a0d16';
    ctx.fillRect(37, 51 + bob, 1, 2);
    ctx.fillRect(40, 51 + bob, 1, 2);
    // 4 Pairs of Thick Curved Ivory Rib-Bars straddling Furnace Core!
    for (const ry of [43, 48, 53, 58]) {
      const span = ry === 58 ? 10 : 13;
      ctx.fillStyle = '#f5ebd6';
      ctx.fillRect(21, ry + bob, span, 3);
      ctx.fillRect(57 - span, ry + bob, span, 3);
      ctx.fillStyle = '#9e907b';
      ctx.fillRect(21, ry + 2 + bob, span - 1, 1);
      ctx.fillRect(58 - span, ry + 2 + bob, span - 1, 1);
    }
    // Exposed Vertebral Spine Column
    ctx.fillStyle = '#ded2bc';
    ctx.fillRect(37, 36 + bob, 4, 28);

    // Twin Colossal Spiked Bone-Plate Pauldrons & Floating Chained Skull-Censers!
    const pShift = flare ? -4 : strike ? 3 : bob;
    fillShadedEllipse(ctx, 15, 44 + pShift, 10, 8.5, ['#4a4138', '#918472', '#dbd0ba', '#fff8eb'], 0.14);
    fillShadedEllipse(ctx, 63, 44 + pShift, 10, 8.5, ['#4a4138', '#918472', '#dbd0ba', '#fff8eb'], 0.14);
    // Gold pauldron spikes
    ctx.fillStyle = '#e0ae42';
    ctx.fillRect(8, 34 + pShift, 4, 6);
    ctx.fillRect(66, 34 + pShift, 4, 6);
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(9, 34 + pShift, 2, 3);
    ctx.fillRect(67, 34 + pShift, 2, 3);
    // Hanging iron chains & glowing mini soul-censers flanking arms!
    for (const [cx, sign] of [[6, -1], [72, 1]] as [number, number][]) {
      const cy = 56 + pShift + (frame % 2 === 0 ? 0 : sign * 2);
      ctx.fillStyle = '#7c748a';
      ctx.fillRect(cx - 1, 49 + pShift, 2, 7);
      ctx.fillStyle = '#2d2438';
      ctx.fillRect(cx - 4, cy, 8, 8);
      ctx.fillStyle = hot ? '#ffe366' : '#ff5938';
      ctx.fillRect(cx - 2, cy + 2, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 1, cy + 3, 2, 2);
    }

    // Colossal Sculpted Horned Reliquary Skull Cranium!
    fillShadedEllipse(ctx, 39, 25 + bob, 16.5, 13.5, ['#574d42', '#9e907d', '#e3d8c2', '#fffaf0'], 0.14);
    // Sweeping Curved Ram-Cathedral Bone Horns!
    ctx.fillStyle = '#877a68';
    ctx.fillRect(14, 13 + bob, 9, 10);
    ctx.fillRect(9, 7 + bob, 8, 9);
    ctx.fillRect(6, 3 + bob, 6, 7);
    ctx.fillRect(55, 13 + bob, 9, 10);
    ctx.fillRect(61, 7 + bob, 8, 9);
    ctx.fillRect(66, 3 + bob, 6, 7);
    ctx.fillStyle = '#f5ebd6';
    ctx.fillRect(11, 8 + bob, 4, 6);
    ctx.fillRect(7, 4 + bob, 3, 4);
    ctx.fillRect(63, 8 + bob, 4, 6);
    ctx.fillRect(68, 4 + bob, 3, 4);

    // Towering Jagged Burnished-Gold Cathedral Crown with Ruby Center Gem!
    ctx.fillStyle = '#7d5216';
    ctx.fillRect(25, 11 + bob, 28, 6);
    ctx.fillStyle = '#e8b642';
    ctx.fillRect(26, 7 + bob, 4, 9);
    ctx.fillRect(32, 5 + bob, 4, 11);
    ctx.fillRect(37, 2 + bob, 4, 14);
    ctx.fillRect(42, 5 + bob, 4, 11);
    ctx.fillRect(48, 7 + bob, 4, 9);
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(38, 3 + bob, 2, 6);
    ctx.fillRect(27, 8 + bob, 2, 4);
    ctx.fillRect(49, 8 + bob, 2, 4);
    // Glowing ruby centerpiece gem in crown band
    ctx.fillStyle = hot ? '#ffffff' : '#ff2e46';
    ctx.fillRect(37, 12 + bob, 4, 4);
    ctx.fillStyle = '#ffb8c4';
    ctx.fillRect(38, 13 + bob, 2, 1);

    // Deep Cavernous Eye Sockets & Blazing Soul-Fire Flames!
    ctx.fillStyle = '#0d050a';
    ctx.fillRect(27, 21 + bob, 9, 7);
    ctx.fillRect(42, 21 + bob, 9, 7);
    ctx.fillStyle = hot ? '#ff9938' : '#e02834';
    ctx.fillRect(29, 22 + bob, 6, 5);
    ctx.fillRect(43, 22 + bob, 6, 5);
    ctx.fillStyle = hot ? '#ffffff' : '#fff099';
    ctx.fillRect(30, 23 + bob, 3, 3);
    ctx.fillRect(45, 23 + bob, 3, 3);
    // Wispy fire trails curling upward from eye sockets
    ctx.fillStyle = '#ff6a1f';
    ctx.fillRect(28, 19 + bob, 2, 2);
    ctx.fillRect(48, 19 + bob, 2, 2);

    // Sculpted Cheekbone Fractures, Nasal Cavity & Jaw with Staggered Ivory Teeth!
    ctx.fillStyle = '#0d050a';
    ctx.fillRect(37, 29 + bob, 4, 3);
    const jawDrop = hot ? 2 : 0;
    ctx.fillRect(28, 33 + bob, 22, 6 + jawDrop);
    ctx.fillStyle = '#fff8e8';
    for (let tx = 29; tx <= 47; tx += 4) {
      ctx.fillRect(tx, 33 + bob, 3, 3);
      ctx.fillRect(tx + 1, 37 + bob + jawDrop, 2, 2);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };

  // BOSS 2: BLOAT-SLIME MATRIARCH (82x72, 4-frame Centerpiece Gelatinous Cistern Queen!)
  // [0 = sloshA, 1 = sloshB, 2 = swell-windup, 3 = acid-surge]
  const makeMatriarchBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(82, 72);
    const ctx = c.getContext('2d')!;
    const squish = frame === 1 ? 3 : frame === 2 ? -2 : frame === 3 ? 4 : 0;
    const surge = frame === 3;
    const swell = frame === 2;

    // Wide Dripping Translucent Acid Puddle Skirt & Side Pseudopods!
    fillShadedEllipse(ctx, 41, 61, 36 + Math.max(0, squish), 8, ['#082412', '#165c29', '#38bd4c', '#8cff75'], 0.22);
    ctx.fillStyle = '#2ca644';
    ctx.fillRect(4, 58 + (frame % 2), 6, 5);
    ctx.fillRect(72, 57 - (frame % 2), 6, 6);
    ctx.fillStyle = '#9eff78';
    ctx.fillRect(5, 58 + (frame % 2), 3, 2);
    ctx.fillRect(74, 57 - (frame % 2), 3, 2);

    // Colossal Sloshing Translucent Emerald Gelatinous Dome!
    fillShadedEllipse(
      ctx,
      41,
      43 + squish,
      32 + squish,
      23 - Math.floor(squish * 0.6),
      surge
        ? ['#124f22', '#2ca842', '#6ef562', '#d4ff99']
        : ['#0a2e16', '#1b6e31', '#3fc952', '#a3ff7a'],
      0.24,
    );
    // Upper Toxic Acid Crown Lobe
    fillShadedEllipse(
      ctx,
      41,
      22 + squish,
      19 + (swell ? 2 : 0),
      13 + (swell ? 2 : 0),
      ['#104220', '#278f3e', '#5ce668', '#cfff9e'],
      0.2,
    );

    // Shimmering Curved Liquid Specular Highlights
    ctx.fillStyle = '#ebffd9';
    ctx.fillRect(20, 23 + squish, 9, 3);
    ctx.fillRect(17, 26 + squish, 5, 4);
    ctx.fillRect(29, 13 + squish, 8, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(21, 23 + squish, 5, 2);
    ctx.fillRect(31, 13 + squish, 4, 2);

    // Submerged Dungeon Debris inside Translucent Belly: 3 Skulls, Rusted Knight Helm & Broadsword!
    const drawTrappedSkull = (sx: number, sy: number) => {
      ctx.fillStyle = '#c4dba8';
      ctx.fillRect(sx, sy, 8, 7);
      ctx.fillStyle = '#154d25';
      ctx.fillRect(sx + 1, sy + 2, 2, 2);
      ctx.fillRect(sx + 5, sy + 2, 2, 2);
      ctx.fillRect(sx + 2, sy + 5, 4, 1);
    };
    drawTrappedSkull(15, 42 + squish);
    drawTrappedSkull(58, 44 + squish);
    drawTrappedSkull(24, 53 + squish);
    // Floating Rusted Crusader Helmet & Broadsword Blade!
    ctx.fillStyle = '#3d5e52';
    ctx.fillRect(36, 51 + squish, 10, 8);
    ctx.fillStyle = '#8cb8a2';
    ctx.fillRect(38, 52 + squish, 6, 2);
    ctx.fillStyle = '#102e24';
    ctx.fillRect(38, 55 + squish, 6, 2);
    // Diagonal rusted broadsword suspended on right flank
    ctx.fillStyle = '#9ec4b0';
    ctx.fillRect(52, 33 + squish, 3, 12);
    ctx.fillStyle = '#b88c44';
    ctx.fillRect(49, 43 + squish, 9, 2);

    // 5 Asymmetrical Blazing Golden-Amber Predator Eyes!
    const eyes: [number, number, number, number][] = [
      [27, 26 + squish, 7, 6],
      [44, 23 + squish, 9, 7],
      [37, 36 + squish, 6, 5],
      [20, 34 + squish, 4, 4],
      [56, 31 + squish, 5, 4],
    ];
    for (const [ex, ey, ew, eh] of eyes) {
      ctx.fillStyle = INK;
      ctx.fillRect(ex - 1, ey - 1, ew + 2, eh + 2);
      ctx.fillStyle = surge ? '#ff7038' : '#f7ca3e';
      ctx.fillRect(ex, ey, ew, eh);
      ctx.fillStyle = '#fffbd1';
      ctx.fillRect(ex, ey, 2, 2);
      ctx.fillStyle = '#1a0a04';
      ctx.fillRect(ex + Math.floor(ew / 2), ey + 1, 2, Math.max(2, eh - 2));
    }

    // Bubbling Neon-Lime Acid Pustules erupting along Crown & Flanks!
    const pustules: [number, number, number][] = [
      [24, 14 + (frame % 2), 5],
      [53, 19 - (frame % 2), 5],
      [63, 35 + (frame % 2), 4],
      [13, 36 - (frame % 2), 4],
      [41, 10 + (swell ? -2 : 0), 4],
    ];
    for (const [px, py, ps] of pustules) {
      ctx.fillStyle = '#52d95c';
      ctx.fillRect(px, py, ps, ps);
      ctx.fillStyle = surge ? '#ffffff' : '#d6ff8a';
      ctx.fillRect(px + 1, py + 1, ps - 2, ps - 2);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };

  // BOSS 3: GRAND VIVISECTOR MALAKOR (76x80, 4-frame Centerpiece Underdark Plague-Doctor Arch-Magus!)
  // [0 = idleA, 1 = idleB, 2 = hoist-eye-jar-windup, 3 = surgical-surge]
  const makeMalakorBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(76, 80);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 ? -2 : 0;
    const hoist = frame === 2;
    const surge = frame === 3;
    const lift = surge ? -7 : hoist ? -5 : bob;

    // Towering Tattered Royal-Indigo Alchemist Trench-Cloak & Layered Shoulder Mantle!
    fillShadedEllipse(ctx, 35, 55 + bob, 20, 20, ['#120a1f', '#291940', '#482e69', '#734f9e'], 0.18);
    ctx.fillStyle = '#120a1f';
    ctx.fillRect(17, 68, 36, 8);
    ctx.fillStyle = '#291940';
    ctx.fillRect(19 + (frame % 2), 71, 7, 6);
    ctx.fillRect(31, 72, 8, 6);
    ctx.fillRect(43 - (frame % 2), 71, 7, 6);

    // Stitched Blood-Stained Leather Vivisector Apron, Brass Rivets & Glowing Vial Bandolier!
    ctx.fillStyle = '#3d2118';
    ctx.fillRect(24, 37 + bob, 22, 32);
    ctx.fillStyle = '#693c2b';
    ctx.fillRect(26, 39 + bob, 16, 28);
    ctx.fillStyle = '#e0ae42';
    for (let y = 41; y <= 63; y += 6) {
      ctx.fillRect(26, y + bob, 2, 2);
      ctx.fillRect(42, y + bob, 2, 2);
    }
    // Diagonal Surgical Vial Bandolier with Glowing Cyan/Emerald/Crimson Vials!
    ctx.fillStyle = '#24120e';
    for (let i = 0; i < 18; i++) {
      ctx.fillRect(24 + i, 37 + i + bob, 3, 3);
    }
    const vials: [number, number, string][] = [
      [27, 40 + bob, '#5ce1ff'],
      [33, 46 + bob, '#75ff66'],
      [39, 52 + bob, '#ff4d6d'],
    ];
    for (const [vx, vy, vCol] of vials) {
      ctx.fillStyle = vCol;
      ctx.fillRect(vx, vy, 3, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(vx, vy, 1, 2);
    }

    // Ornate High Apothecary Shoulder Capelet with Brass Clasp
    fillShadedEllipse(ctx, 35, 36 + bob, 18, 6.5, ['#1a102b', '#382357', '#5e3d8a', '#8c66bf'], 0.14);
    ctx.fillStyle = '#ffe073';
    ctx.fillRect(33, 34 + bob, 4, 4);

    // Wide-Brimmed Gothic Plague Hat with Burnished Gold Band & Buckle!
    fillShadedEllipse(ctx, 35, 17 + bob, 22, 5.2, ['#0e0817', '#241738', '#422c61', '#6b4d94'], 0.12);
    fillShadedEllipse(ctx, 35, 10 + bob, 11.5, 7.8, ['#160d24', '#31204a', '#523878', '#7d5db0'], 0.14);
    ctx.fillStyle = '#d9a438';
    ctx.fillRect(25, 13 + bob, 20, 3);
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(33, 12 + bob, 5, 5);
    ctx.fillStyle = '#160d24';
    ctx.fillRect(34, 13 + bob, 3, 3);

    // Sculpted Ivory Plague-Doctor Beak Mask + Oversized Glowing Cyan Magnifying Goggles!
    fillShadedEllipse(ctx, 35, 25 + bob, 9.0, 8.0, ['#695f52', '#ad9f8c', '#e6dac4', '#fffaf0'], 0.1);
    // Long Curved Sculpted Ivory Beak pointing down-left!
    ctx.fillStyle = '#e6dac4';
    ctx.fillRect(20, 24 + bob, 12, 5);
    ctx.fillRect(15, 27 + bob, 10, 4);
    ctx.fillRect(12, 29 + bob, 6, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(21, 24 + bob, 9, 2);
    ctx.fillStyle = '#998c78';
    ctx.fillRect(14, 30 + bob, 14, 2);
    // Oversized Brass-Rimmed Glowing Cyan Alchemist Goggles!
    ctx.fillStyle = '#d9a438';
    ctx.fillRect(27, 20 + bob, 8, 7);
    ctx.fillRect(37, 20 + bob, 8, 7);
    ctx.fillStyle = surge ? '#ffffff' : hoist ? '#a8f8ff' : '#4ce0ff';
    ctx.fillRect(28, 21 + bob, 6, 5);
    ctx.fillRect(38, 21 + bob, 6, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(29, 22 + bob, 2, 2);
    ctx.fillRect(39, 22 + bob, 2, 2);

    // Jagged Serrated Steel Surgical Bone-Saw in Left Hand!
    const sawY = surge ? 28 : 37 + bob;
    ctx.fillStyle = '#7c8ca6';
    ctx.fillRect(5, sawY, 6, 22);
    ctx.fillStyle = '#e0ecfa';
    ctx.fillRect(6, sawY, 2, 20);
    // Serrated saw teeth along inner blade edge
    ctx.fillStyle = '#ffffff';
    for (let ty = sawY + 2; ty <= sawY + 18; ty += 4) {
      ctx.fillRect(11, ty, 2, 2);
    }
    ctx.fillStyle = '#5c3622';
    ctx.fillRect(5, sawY + 22, 6, 7);
    ctx.fillStyle = '#d9a438';
    ctx.fillRect(4, sawY + 21, 8, 2);

    // COLOSSAL GLOWING SPECIMEN EYE-JAR LANTERN hoisted in Right Hand!
    const lx = 53;
    const ly = 33 + lift;
    // Brass cage cap, hanging hook & base
    ctx.fillStyle = '#8c5d20';
    ctx.fillRect(lx, ly - 5, 17, 5);
    ctx.fillRect(lx, ly + 19, 17, 5);
    ctx.fillStyle = '#ffe073';
    ctx.fillRect(lx + 2, ly - 4, 13, 2);
    ctx.fillRect(lx + 2, ly + 20, 13, 2);
    // Glowing blue-cyan alchemical preservative glass jar
    ctx.fillStyle = '#1f6480';
    ctx.fillRect(lx + 1, ly, 15, 19);
    ctx.fillStyle = surge ? '#c9fcff' : '#6beeff';
    ctx.fillRect(lx + 3, ly + 1, 11, 17);
    // Giant Twitching Preserved Beholder Eyeball floating inside the Jar!
    fillShadedEllipse(ctx, lx + 8.5, ly + 9.5 + (frame % 2), 4.6, 5.2, ['#d9ccb8', '#f2e8da', '#ffffff', '#ffffff'], 0.08);
    ctx.fillStyle = surge ? '#ff7038' : '#e0243d';
    ctx.fillRect(lx + 7, ly + 7 + (frame % 2), 4, 5);
    ctx.fillStyle = '#14060c';
    ctx.fillRect(lx + 8, ly + 8 + (frame % 2), 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(lx + 7, ly + 7 + (frame % 2), 1, 1);
    // Glass specular highlight streak
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(lx + 3, ly + 2, 2, 8);

    drawOutlineAroundOpaque(c);
    return c;
  };

  // BOSS 4: IGNIS-KAR, THE IRON CENSER (82x82, 4-frame Centerpiece Molten-Bellied Forge Colossus!)
  // [0 = idleA, 1 = idleB, 2 = bellows-charge, 3 = crucible-open-weakspot]
  const makeIgnisBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(82, 82);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 ? -2 : 0;
    const charging = frame === 2;
    const open = frame === 3;
    const hot = charging || open;

    // Twin Heavy Iron Furnace Smokestacks belching Molten Embers behind Shoulders!
    ctx.fillStyle = '#241416';
    ctx.fillRect(15, 7 + bob, 9, 17);
    ctx.fillRect(58, 7 + bob, 9, 17);
    ctx.fillStyle = '#5c3834';
    ctx.fillRect(17, 9 + bob, 4, 13);
    ctx.fillRect(60, 9 + bob, 4, 13);
    ctx.fillStyle = hot ? '#ffffff' : '#ff7726';
    ctx.fillRect(17, 3 + bob, 5, 4);
    ctx.fillRect(60, 3 + bob, 5, 4);
    ctx.fillStyle = '#ffe366';
    ctx.fillRect(18, 1 + bob, 3, 3);
    ctx.fillRect(61, 1 + bob, 3, 3);

    // Massive Blackened-Iron Furnace Belly & Riveted Armor Cuirass!
    fillShadedEllipse(ctx, 41, 52 + bob, 24, 21, ['#140a0c', '#331c1d', '#633832', '#9c604e'], 0.18);
    // Heavy Piston-Armored Legs at Base
    ctx.fillStyle = '#241416';
    ctx.fillRect(23, 68, 13, 11);
    ctx.fillRect(46, 68, 13, 11);
    ctx.fillStyle = '#633832';
    ctx.fillRect(25, 69, 9, 6);
    ctx.fillRect(48, 69, 9, 6);

    // ROARING IRON FURNACE HEARTH IN BELLY (or SWUNG-OPEN WHITE-HOT CRUCIBLE CORE on frame 3!)
    if (open) {
      // Swung-open iron furnace hatches flanking blinding white-gold core!
      ctx.fillStyle = '#382020';
      ctx.fillRect(18, 42 + bob, 6, 20);
      ctx.fillRect(58, 42 + bob, 6, 20);
      fillShadedEllipse(ctx, 41, 53 + bob, 16, 13, ['#ff6a1f', '#ffbf33', '#fff6bd', '#ffffff'], 0.16);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(33, 47 + bob, 16, 12);
    } else {
      fillShadedEllipse(
        ctx,
        41,
        53 + bob,
        14.5,
        12.0,
        charging ? ['#8c1c0e', '#ff541a', '#ffbf38', '#fffad1'] : ['#591009', '#cc3314', '#ff7b29', '#fff29e'],
        0.16,
      );
      if (charging || frame === 1) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(36, 49 + bob, 10, 6);
      }
      // Heavy Wrought-Iron Vertical & Horizontal Furnace Grate Bars
      ctx.fillStyle = '#1f1011';
      for (const gx of [30, 36, 42, 48]) {
        ctx.fillRect(gx, 42 + bob, 3, 22);
      }
      ctx.fillRect(27, 51 + bob, 28, 3);
    }

    // Colossal Spiked Volcanic-Iron Shoulder Pauldrons & Chained Fiery Hammer-Gauntlets!
    const pY = charging ? 37 : 41 + bob;
    fillShadedEllipse(ctx, 14, pY, 12, 10, ['#1a0d10', '#3d2222', '#734238', '#ad6a56'], 0.16);
    fillShadedEllipse(ctx, 68, pY, 12, 10, ['#1a0d10', '#3d2222', '#734238', '#ad6a56'], 0.16);
    // Glowing molten pauldron vents
    ctx.fillStyle = '#ff6a1f';
    ctx.fillRect(10, pY - 2, 6, 3);
    ctx.fillRect(66, pY - 2, 6, 3);
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(12, pY - 2, 2, 2);
    ctx.fillRect(68, pY - 2, 2, 2);
    // Massive molten hammer-fists hanging down flanks
    fillShadedEllipse(
      ctx,
      10,
      pY + 18,
      7.5,
      8.5,
      hot ? ['#7a1d12', '#e64d1f', '#ffa838', '#fff5bd'] : ['#1f1113', '#472826', '#7d4a3f', '#b57662'],
      0.14,
    );
    fillShadedEllipse(
      ctx,
      72,
      pY + 18,
      7.5,
      8.5,
      hot ? ['#7a1d12', '#e64d1f', '#ffa838', '#fff5bd'] : ['#1f1113', '#472826', '#7d4a3f', '#b57662'],
      0.14,
    );

    // Towering Horned Iron Sentinel Greathelm!
    fillShadedEllipse(ctx, 41, 23 + bob, 14.5, 13.0, ['#170c0e', '#382020', '#6b3e36', '#a86957'], 0.14);
    // Colossal Curved Molten-Tipped Demon Forge Horns!
    ctx.fillStyle = '#472521';
    ctx.fillRect(16, 12 + bob, 11, 9);
    ctx.fillRect(10, 5 + bob, 9, 9);
    ctx.fillRect(55, 12 + bob, 11, 9);
    ctx.fillRect(63, 5 + bob, 9, 9);
    ctx.fillStyle = '#ff6a1f';
    ctx.fillRect(10, 5 + bob, 5, 6);
    ctx.fillRect(67, 5 + bob, 5, 6);
    ctx.fillStyle = '#fff2a6';
    ctx.fillRect(11, 5 + bob, 3, 3);
    ctx.fillRect(68, 5 + bob, 3, 3);
    // Blazing Molten Forge-Crown Crest
    ctx.fillStyle = '#d95d1e';
    ctx.fillRect(36, 5 + bob, 10, 8);
    ctx.fillStyle = '#ffe875';
    ctx.fillRect(38, 6 + bob, 6, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(40, 7 + bob, 2, 3);

    // Deep Crucible Visor Slit, Blazing Furnace Eyes & Slotted Iron Jaw Vents!
    ctx.fillStyle = '#0a0406';
    ctx.fillRect(29, 19 + bob, 24, 9);
    ctx.fillStyle = '#ff4a1a';
    ctx.fillRect(31, 21 + bob, 7, 4);
    ctx.fillRect(44, 21 + bob, 7, 4);
    ctx.fillStyle = hot ? '#ffffff' : '#fff8cc';
    ctx.fillRect(33, 22 + bob, 4, 2);
    ctx.fillRect(45, 22 + bob, 4, 2);
    // Glowing slotted jaw furnace vents
    ctx.fillStyle = hot ? '#ffe366' : '#ff7726';
    for (const jx of [34, 40, 46]) {
      ctx.fillRect(jx, 30 + bob, 3, 4);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };

  // BOSS 5: VELORA, THE FROSTED MIRROR (80x82, 4-frame Centerpiece Crowned Frost-Lich inside Diamond Halo!)
  // [0 = hoverA, 1 = hoverB, 2 = mirror-cast, 3 = prism-shatter-flare]
  const makeVeloraBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(80, 82);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 ? -2 : 0;
    const cast = frame === 2;
    const flare = frame === 3;
    const hot = cast || flare;

    // Towering Fractured Diamond Crystal Halo radiating behind Velora!
    const hShift = flare ? 2 : 0;
    for (let i = 0; i < 30; i++) {
      const d = 29;
      ctx.fillStyle = flare || i % 3 === 0 ? '#ffffff' : '#78ebff';
      ctx.fillRect(40 - i - hShift, 5 + i + bob, 3, 3);
      ctx.fillRect(38 + i + hShift, 5 + i + bob, 3, 3);
      if (i < 24) {
        ctx.fillRect(40 - d + i - hShift, 35 + i + bob, 2, 2);
        ctx.fillRect(39 + d - i + hShift, 35 + i + bob, 2, 2);
      }
    }
    // Floating Diamond Halo Cardinal Spires
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(39, 1 + bob, 2, 5);
    ctx.fillRect(6 - hShift, 34 + bob, 5, 2);
    ctx.fillRect(69 + hShift, 34 + bob, 5, 2);

    // Sweeping Glacial Silver-Sapphire Cathedral Robes tapering into Crystalline Icicle Tails!
    fillShadedEllipse(ctx, 40, 56 + bob, 19, 21, ['#0d1e38', '#224f85', '#529fd6', '#bdf3ff'], 0.2);
    // Hanging crystalline icicle robe tails
    ctx.fillStyle = '#3c85bd';
    ctx.fillRect(26, 70, 5, 9);
    ctx.fillRect(37, 72, 6, 9);
    ctx.fillRect(49, 70, 5, 9);
    ctx.fillStyle = '#d4fcff';
    ctx.fillRect(28, 71, 2, 6);
    ctx.fillRect(39, 73, 2, 7);
    ctx.fillRect(50, 71, 2, 6);

    // Ornate Crystalline Frost Bodice, Silver Mirror-Heart & Winged Ice Pauldrons!
    ctx.fillStyle = '#e0fdff';
    ctx.fillRect(33, 37 + bob, 14, 28);
    ctx.fillStyle = '#4794cc';
    ctx.fillRect(36, 40 + bob, 8, 22);
    // Glowing diamond prism heart embedded in chest
    fillShadedEllipse(
      ctx,
      40,
      46 + bob,
      4.5,
      5.5,
      hot ? ['#5ce1ff', '#c9fcff', '#ffffff', '#ffffff'] : ['#1b568a', '#5ce1ff', '#d4fcff', '#ffffff'],
      0.1,
    );
    // Sweeping Winged Crystal Shoulder Spikes
    const pBob = cast ? -3 : bob;
    ctx.fillStyle = '#7ee8ff';
    ctx.fillRect(14, 34 + pBob, 11, 7);
    ctx.fillRect(55, 34 + pBob, 11, 7);
    ctx.fillRect(10, 31 + pBob, 7, 5);
    ctx.fillRect(63, 31 + pBob, 7, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(11, 31 + pBob, 4, 2);
    ctx.fillRect(65, 31 + pBob, 4, 2);

    // Translucent Pale-Ice Crowned Frost-Lich Skull & Towering 5-Spire Crystalline Tiara!
    fillShadedEllipse(ctx, 40, 26 + bob, 11.2, 11.2, ['#245682', '#64b5de', '#c4f6ff', '#ffffff'], 0.14);
    ctx.fillStyle = '#5caad4';
    ctx.fillRect(27, 13 + bob, 26, 6);
    ctx.fillStyle = '#bff6ff';
    ctx.fillRect(28, 8 + bob, 4, 9);
    ctx.fillRect(33, 5 + bob, 4, 12);
    ctx.fillRect(38, 2 + bob, 4, 15);
    ctx.fillRect(43, 5 + bob, 4, 12);
    ctx.fillRect(48, 8 + bob, 4, 9);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(39, 3 + bob, 2, 8);
    ctx.fillRect(34, 6 + bob, 2, 5);
    ctx.fillRect(44, 6 + bob, 2, 5);

    // Deep Frozen Visor Hollows + Piercing Blazing Cyan-White Lich Eyes!
    ctx.fillStyle = '#071021';
    ctx.fillRect(30, 22 + bob, 8, 6);
    ctx.fillRect(42, 22 + bob, 8, 6);
    ctx.fillStyle = hot ? '#ffffff' : '#5ce1ff';
    ctx.fillRect(32, 23 + bob, 5, 4);
    ctx.fillRect(43, 23 + bob, 5, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(33, 24 + bob, 3, 2);
    ctx.fillRect(44, 24 + bob, 3, 2);
    // Delicate silver-ice cheekbones & crystalline collar
    ctx.fillStyle = '#a8f2ff';
    ctx.fillRect(34, 32 + bob, 12, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(36, 32 + bob, 8, 1);

    // Twin Levitating Faceted Mirror Prism Scepter-Orbs flanking Hands!
    const orbY = cast ? 41 : 48 + bob;
    for (const [ox, dy] of [[9, -bob], [71, bob]] as [number, number][]) {
      fillShadedEllipse(
        ctx,
        ox,
        orbY + dy,
        flare ? 6.5 : 5.5,
        flare ? 7.5 : 6.5,
        hot ? ['#3ea6db', '#9cf5ff', '#ebffff', '#ffffff'] : ['#1f5c8a', '#66d6f5', '#ccfbff', '#ffffff'],
        0.12,
      );
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox - 1, orbY + dy - 8, 2, 3);
      ctx.fillRect(ox - 1, orbY + dy + 6, 2, 3);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };

  // BOSS 6: XYLOS, THE MYCELIAL OVERMIND (86x84, 4-frame Centerpiece Fungal Brain-Tyrant!)
  // [0 = pulseA, 1 = pulseB, 2 = spore-swell, 3 = mycelial-wave-erupt]
  const makeXylosBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(86, 84);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 ? -2 : 0;
    const swell = frame === 2;
    const erupt = frame === 3;
    const hot = swell || erupt;

    // Massive Writhing Moss-Plum Creeping Root-Tendril Base anchoring Xylos!
    fillShadedEllipse(ctx, 43, 66, 32, 14, ['#150921', '#34184a', '#5d2f7a', '#9152b0'], 0.2);
    for (const [rx, ry, rw, rh] of [
      [4, 62 + bob, 14, 8],
      [68, 62 - bob, 14, 8],
      [12, 70, 12, 8],
      [62, 70, 12, 8],
      [34, 72, 18, 8],
    ]) {
      ctx.fillStyle = '#241036';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.fillStyle = '#663882';
      ctx.fillRect(rx + 2, ry + 2, rw - 4, Math.max(2, rh - 4));
    }
    // Glowing Neon-Chartreuse Spore Nodules along Roots!
    ctx.fillStyle = erupt ? '#ffffff' : '#a8ff5c';
    for (const [nx, ny] of [[8, 64 + bob], [74, 64 - bob], [16, 72], [66, 72], [41, 75]]) {
      ctx.fillRect(nx, ny, 4, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(nx, ny, 2, 1);
      ctx.fillStyle = erupt ? '#ffffff' : '#a8ff5c';
    }

    // Towering Ribbed Mycelial Stem & Pleated Bioluminescent Gill Collar!
    fillShadedEllipse(ctx, 43, 52, 22, 16, ['#1d3020', '#39613b', '#6ba654', '#b5ed82'], 0.18);
    ctx.fillStyle = '#872268';
    for (let gx = 25; gx <= 61; gx += 5) {
      ctx.fillRect(gx, 41, 3, 16);
    }

    // Colossal Convoluted Bioluminescent Fungal Brain-Cap Dome!
    const capRx = swell ? 33 : erupt ? 31 : 31;
    const capRy = swell ? 23 : 21;
    fillShadedEllipse(
      ctx,
      43,
      29 + bob,
      capRx,
      capRy,
      hot ? ['#59124b', '#ab2988', '#f262c6', '#ffc9f2'] : ['#3d0e36', '#8a1f6e', '#db4cab', '#ffb3eb'],
      0.18,
    );
    // Deep Cerebral Brain-Lobe Grooves & Glowing Synaptic Mycelial Veins
    ctx.fillStyle = '#3b0c33';
    ctx.fillRect(21, 21 + bob, 14, 3);
    ctx.fillRect(51, 21 + bob, 14, 3);
    ctx.fillRect(32, 13 + bob, 22, 3);
    ctx.fillRect(28, 29 + bob, 30, 3);
    // Luminous Chartreuse Spore-Warts crowning the Overmind Dome!
    for (const [wx, wy, wsize] of [
      [19, 15 + bob, 5],
      [39, 9 + bob, 7],
      [60, 15 + bob, 5],
      [13, 27 + bob, 5],
      [68, 27 + bob, 5],
    ]) {
      ctx.fillStyle = '#57b538';
      ctx.fillRect(wx, wy, wsize, wsize);
      ctx.fillStyle = erupt ? '#ffffff' : '#deff94';
      ctx.fillRect(wx + 1, wy + 1, Math.max(2, wsize - 2), Math.max(2, wsize - 2));
    }

    // Three Hypnotic Glowing Overmind Spore-Eyes staring out beneath Brain-Cap!
    for (const ex of [23, 55]) {
      ctx.fillStyle = '#0e0414';
      ctx.fillRect(ex, 34 + bob, 8, 8);
      ctx.fillStyle = erupt ? '#ffffff' : '#a8ff5c';
      ctx.fillRect(ex + 1, 35 + bob, 6, 6);
      ctx.fillStyle = '#0e0414';
      ctx.fillRect(ex + 3, 36 + bob, 2, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ex + 2, 35 + bob, 1, 2);
    }
    // Giant Central Overmind Eye blazing with Neon-Chartreuse & White-Gold!
    fillShadedEllipse(ctx, 43, 39 + bob, 9.5, 7.2, ['#0d0314', '#260a33', '#421254', '#5c1a73'], 0.08);
    fillShadedEllipse(
      ctx,
      43,
      39 + bob,
      6.4,
      5.2,
      erupt ? ['#78e842', '#d4ff80', '#f5ffd9', '#ffffff'] : ['#327824', '#7ce644', '#cfff75', '#ffffff'],
      0.08,
    );
    ctx.fillStyle = '#0d0314';
    ctx.fillRect(42, 35 + bob, 2, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(40, 36 + bob, 2, 2);

    // Wide Dripping Bioluminescent Fanged Fungal Maw!
    const mawH = hot ? 12 : 9;
    ctx.fillStyle = '#12051a';
    ctx.fillRect(30, 52, 26, mawH);
    ctx.fillStyle = '#fa78d5';
    ctx.fillRect(33, 54, 20, mawH - 4);
    ctx.fillStyle = '#ebffd6';
    for (let fx = 31; fx <= 52; fx += 4) {
      ctx.fillRect(fx, 52, 3, 4);
      ctx.fillRect(fx + 1, 52 + mawH - 3, 2, 3);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };

  // BOSS 7: ASTRAEOS, THE GRAND ASTROLABE (86x86, 4-frame Centerpiece Celestial Orrery Sovereign!)
  // [0 = orbitA, 1 = orbitB, 2 = constellation-charge, 3 = starlight-nova]
  const makeAstraeosBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(86, 86);
    const ctx = c.getContext('2d')!;
    const pulse = frame === 1 ? -2 : 0;
    const charge = frame === 2;
    const nova = frame === 3;
    const hot = charge || nova;

    // 4 Diagonal Auxiliary Brass Star-Spikes behind Cardinal Spires!
    const diagSpikes: [number, number][] = [[13, 13], [67, 13], [13, 67], [67, 67]];
    for (const [dx, dy] of diagSpikes) {
      ctx.fillStyle = '#9e701e';
      ctx.fillRect(dx, dy, 6, 6);
      ctx.fillStyle = hot ? '#ffffff' : '#ffe885';
      ctx.fillRect(dx + 1, dy + 1, 4, 4);
    }

    // 4 Towering Cardinal Antique-Brass Sunburst Astrolabe Finials crowning the Outer Frame!
    const finOff = nova ? 2 : pulse;
    ctx.fillStyle = '#7d5616';
    ctx.fillRect(38, 2 + finOff, 10, 16);
    ctx.fillRect(38, 68 - finOff, 10, 16);
    ctx.fillRect(2 + finOff, 38, 16, 10);
    ctx.fillRect(68 - finOff, 38, 16, 10);
    ctx.fillStyle = '#f2c852';
    ctx.fillRect(40, 4 + finOff, 6, 13);
    ctx.fillRect(40, 69 - finOff, 6, 13);
    ctx.fillRect(4 + finOff, 40, 13, 6);
    ctx.fillRect(69 - finOff, 40, 13, 6);
    ctx.fillStyle = '#fff9d6';
    ctx.fillRect(42, 5 + finOff, 2, 7);
    ctx.fillRect(5 + finOff, 42, 7, 2);
    ctx.fillRect(74 - finOff, 42, 6, 2);

    // Ornate Sculpted Gilded Brass Astrolabe Bezel Ring with Zodiacal Notches!
    fillShadedEllipse(ctx, 43, 43, 30.5, 30.5, ['#5c3c0e', '#a67520', '#edbe42', '#fff5b8'], 0.16);
    // Zodiacal sapphire jewel studs around bezel ring
    for (const [jx, jy] of [[24, 24], [60, 24], [24, 60], [60, 60]]) {
      ctx.fillStyle = hot ? '#ffffff' : '#7ae8ff';
      ctx.fillRect(jx - 1, jy - 1, 4, 4);
    }

    // Deep Midnight Cosmic Nebula Socket inside the Brass Astrolabe!
    fillShadedEllipse(ctx, 43, 43, 24.0, 24.0, ['#05081a', '#111a47', '#263b85', '#4c70cc'], 0.18);
    // Orbiting Twinkling Stars & Nebula Wisps inside Astraeos's Cosmic Sclera!
    const starShift = frame % 2;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(26 + starShift, 30, 2, 2);
    ctx.fillRect(57 - starShift, 28, 2, 2);
    ctx.fillRect(28, 55 - starShift, 2, 2);
    ctx.fillRect(55, 54 + starShift, 2, 2);
    ctx.fillStyle = '#9ceeff';
    ctx.fillRect(30, 46, 3, 2);
    ctx.fillRect(52, 36, 3, 2);
    ctx.fillStyle = '#de99ff';
    ctx.fillRect(35, 25, 2, 2);
    ctx.fillRect(49, 58, 2, 2);

    // Radiant Starlight Sapphire-Violet-Gold Celestial Eye Core!
    fillShadedEllipse(
      ctx,
      43,
      43,
      nova ? 17.5 : 15.8,
      nova ? 17.5 : 15.8,
      nova ? ['#52a6ff', '#b8f5ff', '#ffffff', '#ffffff'] : ['#244699', '#5cb0fa', '#baf5ff', '#ffffff'],
      0.12,
    );
    // Inner Golden Zodiac Iris Ring
    fillShadedEllipse(
      ctx,
      43,
      43,
      9.4,
      9.4,
      hot ? ['#c48820', '#ffe066', '#fff9d6', '#ffffff'] : ['#8f5d14', '#ebb938', '#ffec8a', '#ffffff'],
      0.1,
    );
    // Vertical Cosmic Slit Pupil blazing with Violet-White Singularity Core!
    ctx.fillStyle = '#07071f';
    ctx.fillRect(40, 35, 6, 16);
    ctx.fillStyle = nova ? '#ffffff' : charge ? '#ffec8a' : '#de99ff';
    ctx.fillRect(42, 37, 2, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(38, 38, 3, 3);

    drawOutlineAroundOpaque(c);
    return c;
  };

  // FINALE BOSS: XANATHOS, UNDYING TYRANT (92x92, 4-frame Marquee Flesh Sovereign & 4-frame Phase 3 Death Tyrant Skull!)
  const makeXanathosFlesh = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(92, 92);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 ? -2 : 0;
    const charge = frame === 2;
    const roar = frame === 3;
    const hot = charge || roar;

    // Massive Armored Crimson-Obsidian Scaled Tyrant Sphere!
    fillShadedEllipse(ctx, 46, 51 + bob, 33, 30, ['#21070f', '#521424', '#8c283d', '#cf5265'], 0.2);

    // Sculpted Armored Brow Plates, Cheek Battle Scars & Bony Side Horns!
    ctx.fillStyle = '#380d18';
    ctx.fillRect(21, 27 + bob, 50, 7);
    ctx.fillStyle = '#cf5265';
    ctx.fillRect(23, 25 + bob, 46, 3);
    // Diagonal pale battle scar across right cheek!
    ctx.fillStyle = '#ffb5c2';
    ctx.fillRect(62, 37 + bob, 3, 2);
    ctx.fillRect(65, 39 + bob, 3, 2);
    ctx.fillRect(67, 41 + bob, 2, 3);
    // 4 Protruding Ivory Cheek Horns flanking Tyrant Sphere
    ctx.fillStyle = '#cfc2ab';
    ctx.fillRect(7, 39 + bob, 8, 6);
    ctx.fillRect(77, 39 + bob, 8, 6);
    ctx.fillRect(9, 56 + bob, 7, 5);
    ctx.fillRect(76, 56 + bob, 7, 5);
    ctx.fillStyle = '#fff8eb';
    ctx.fillRect(7, 39 + bob, 5, 2);
    ctx.fillRect(80, 39 + bob, 5, 2);
    ctx.fillRect(9, 56 + bob, 4, 2);
    ctx.fillRect(79, 56 + bob, 4, 2);

    // Floating Fractured 5-Spire Imperial Tarnished-Gold & Ruby Tyrant Crown!
    const cy = 6 + (hot ? -2 : bob);
    ctx.fillStyle = '#734914';
    ctx.fillRect(24, cy + 10, 44, 6);
    ctx.fillStyle = '#ebb93d';
    ctx.fillRect(25, cy + 5, 6, 11);
    ctx.fillRect(34, cy + 3, 6, 13);
    ctx.fillRect(42, cy, 8, 16);
    ctx.fillRect(52, cy + 3, 6, 13);
    ctx.fillRect(61, cy + 5, 6, 11);
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(44, cy + 1, 4, 7);
    ctx.fillRect(26, cy + 6, 2, 5);
    ctx.fillRect(63, cy + 6, 2, 5);
    // Glowing Imperial Ruby Jewel inset in Crown
    ctx.fillStyle = hot ? '#ffffff' : '#ff2e46';
    ctx.fillRect(44, cy + 9, 4, 5);
    ctx.fillStyle = '#ffc2cc';
    ctx.fillRect(45, cy + 10, 2, 2);

    // Enormous Glaring Central Tyrant Antimagic Eye!
    fillShadedEllipse(ctx, 46, 43 + bob, 16.5, 10.5, ['#bfb29b', '#e8dec8', '#faf4e6', '#ffffff'], 0.08);
    // Bloodshot scleral veins at corners
    ctx.fillStyle = '#d9384f';
    ctx.fillRect(31, 42 + bob, 4, 2);
    ctx.fillRect(57, 42 + bob, 4, 2);
    // Blazing Crimson-Gold Tyrant Iris
    fillShadedEllipse(
      ctx,
      46,
      43 + bob,
      charge ? 8.5 : 7.4,
      charge ? 8.5 : 7.4,
      charge ? ['#c92424', '#ff702e', '#ffe875', '#ffffff'] : ['#730d16', '#d42230', '#ff7042', '#ffe673'],
      0.08,
    );
    ctx.fillStyle = charge ? '#ffffff' : '#120306';
    ctx.fillRect(44, 38 + bob, 4, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(41, 39 + bob, 3, 3);

    // Colossal Fang-Lined Cavernous Tyrant Maw with Writhing Bifurcated Tongue!
    const mawH = roar ? 21 : charge ? 17 : 14;
    ctx.fillStyle = '#120308';
    ctx.fillRect(24, 58 + bob, 44, mawH);
    ctx.fillStyle = '#9e1c34';
    ctx.fillRect(35, 62 + bob + (roar ? 2 : 0), 22, mawH - 5);
    ctx.fillStyle = '#eb5973';
    ctx.fillRect(37, 64 + bob + (roar ? 2 : 0), 7, 5);
    ctx.fillRect(48, 64 + bob + (roar ? 2 : 0), 7, 5);
    // Staggered Razor Ivory Needle Fangs lining Upper & Lower Jaws!
    ctx.fillStyle = '#fff9eb';
    for (let tx = 26; tx <= 62; tx += 6) {
      ctx.fillRect(tx, 58 + bob, 3, 6);
      ctx.fillRect(tx + 2, 58 + bob + mawH - 5, 3, 5);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };

  const makeXanathosSkull = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(92, 92);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 ? -2 : 0;
    const charge = frame === 2;
    const shriek = frame === 3;
    const hot = charge || shriek;

    // Massive Bleached Fractured Horned D&D Death-Tyrant Floating Skull!
    fillShadedEllipse(ctx, 46, 50 + bob, 32, 29, ['#5c5349', '#a39785', '#e3d9c3', '#fffaf0'], 0.18);
    // Deep Hollow Cheek Recesses & Jagged Cranium Fractures!
    ctx.fillStyle = '#14081c';
    ctx.fillRect(17, 50 + bob, 10, 12);
    ctx.fillRect(65, 50 + bob, 10, 12);
    ctx.fillRect(31, 24 + bob, 3, 9);
    ctx.fillRect(34, 29 + bob, 2, 5);
    ctx.fillRect(58, 26 + bob, 2, 8);
    // Jagged Bony Cheek Horns
    ctx.fillStyle = '#cfc2ab';
    ctx.fillRect(8, 39 + bob, 7, 6);
    ctx.fillRect(77, 39 + bob, 7, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(8, 39 + bob, 4, 2);
    ctx.fillRect(80, 39 + bob, 4, 2);

    // Floating Spectral Cyan-Violet Ethereal Death-Crown!
    const cy = 5 + (hot ? -2 : bob);
    ctx.fillStyle = '#521c8f';
    ctx.fillRect(24, cy + 10, 44, 6);
    ctx.fillStyle = '#ba6bff';
    ctx.fillRect(25, cy + 5, 6, 11);
    ctx.fillRect(34, cy + 3, 6, 13);
    ctx.fillRect(42, cy, 8, 16);
    ctx.fillRect(52, cy + 3, 6, 13);
    ctx.fillRect(61, cy + 5, 6, 11);
    ctx.fillStyle = '#85f5ff';
    ctx.fillRect(44, cy + 1, 4, 9);
    ctx.fillRect(36, cy + 4, 2, 5);
    ctx.fillRect(54, cy + 4, 2, 5);

    // Giant Hollow Central Eye Socket blazing with Swirling Necrotic Violet-Cyan Star-Flame!
    fillShadedEllipse(ctx, 46, 43 + bob, 17, 11.5, ['#090312', '#2b0947', '#7c2cbf', '#d48cff'], 0.12);
    fillShadedEllipse(
      ctx,
      46,
      43 + bob,
      hot ? 9.0 : 7.5,
      hot ? 9.0 : 7.5,
      hot ? ['#7828cc', '#5ce1ff', '#d9fbff', '#ffffff'] : ['#571f94', '#ad52ff', '#6beeff', '#ffffff'],
      0.08,
    );
    if (hot) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(44, 34 + bob, 4, 18);
      ctx.fillRect(36, 41 + bob, 20, 4);
    }

    // Snapping Skeletal Jawbone & Jagged Ivory Teeth!
    const jawDrop = shriek ? 6 : charge ? 3 : 0;
    ctx.fillStyle = '#0c0414';
    ctx.fillRect(25, 59 + bob, 42, 16 + jawDrop);
    ctx.fillStyle = '#fffaf0';
    for (let tx = 27; tx <= 61; tx += 6) {
      ctx.fillRect(tx, 59 + bob, 3, 7);
      ctx.fillRect(tx + 2, 68 + bob + jawDrop, 3, 6);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };

  // SECRET BOSS A: HIGH COMMANDER ALDRIC, THE EYE-SLAYER (84x84, 4-frame Centerpiece Guild Sovereign!)
  // [0 = stanceA, 1 = stanceB, 2 = lance-windup, 3 = aegis-charge]
  const makeAldricBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(84, 84);
    const ctx = c.getContext('2d')!;
    const bob = frame === 1 ? -2 : 0;
    const windup = frame === 2;
    const charge = frame === 3;
    const hot = windup || charge;

    // Flowing Royal Crimson & Burnished Gold Guild Commander Cape behind Armor!
    const capeSway = frame === 1 ? 2 : frame === 3 ? -2 : 0;
    ctx.fillStyle = '#5c0c19';
    ctx.fillRect(16 + capeSway, 24 + bob, 52, 50);
    ctx.fillStyle = '#a81c32';
    ctx.fillRect(19 + capeSway, 27 + bob, 46, 45);
    ctx.fillStyle = '#e8b948';
    ctx.fillRect(19 + capeSway, 69 + bob, 46, 3);
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(22 + capeSway, 70 + bob, 40, 1);

    // Armored Mythril Plate Greaves & Royal Azure Surcoat!
    const lStep = frame === 1 ? 1 : 0;
    ctx.fillStyle = '#243c66';
    ctx.fillRect(26, 57 + lStep, 11, 21 - lStep);
    ctx.fillRect(47, 58 - lStep, 11, 20 + lStep);
    ctx.fillStyle = '#8fabcf';
    ctx.fillRect(28, 59 + lStep, 7, 16 - lStep);
    ctx.fillRect(49, 59 - lStep, 7, 16);
    ctx.fillStyle = '#e8b948';
    ctx.fillRect(27, 65 + lStep, 9, 3);
    ctx.fillRect(48, 65 - lStep, 9, 3);

    // Towering Fluted Mythril & Gold Plate Cuirass + Massive Gold Lion-Pauldrons!
    fillShadedEllipse(ctx, 42, 42 + bob, 20, 18, ['#192e52', '#35609e', '#6ea4e3', '#d9efff'], 0.14);
    fillShadedEllipse(ctx, 20, 34 + bob, 10, 8.5, ['#6b450e', '#c48d24', '#ffd857', '#fff9d6'], 0.12);
    fillShadedEllipse(ctx, 64, 34 + bob, 10, 8.5, ['#6b450e', '#c48d24', '#ffd857', '#fff9d6'], 0.12);

    // Severed-Eye Guild Heraldry Emblazoned across Breastplate!
    ctx.fillStyle = '#ffe366';
    ctx.fillRect(35, 37 + bob, 14, 10);
    ctx.fillStyle = '#16335e';
    ctx.fillRect(38, 39 + bob, 8, 6);
    ctx.fillStyle = '#ff3b4f';
    ctx.fillRect(36, 44 + bob, 12, 2);
    ctx.fillRect(39, 41 + bob, 6, 2);

    // Crowned Azure Greathelm + Sweeping Tall Crimson Plume Crest!
    ctx.fillStyle = '#a81832';
    ctx.fillRect(36 + capeSway, 2 + bob, 13, 14);
    ctx.fillStyle = '#ff546b';
    ctx.fillRect(38 + capeSway, 4 + bob, 8, 10);
    fillShadedEllipse(ctx, 42, 22 + bob, 11.5, 10.5, ['#1e365e', '#4776ba', '#8ebdf5', '#edf7ff'], 0.12);
    // Gold Crown Band on Greathelm
    ctx.fillStyle = '#ffd857';
    ctx.fillRect(32, 14 + bob, 20, 3);
    ctx.fillRect(35, 11 + bob, 3, 4);
    ctx.fillRect(40, 9 + bob, 4, 6);
    ctx.fillRect(46, 11 + bob, 3, 4);
    // Blazing T-Visor gleaming with disciplined gold resolve!
    ctx.fillStyle = '#090e1c';
    ctx.fillRect(34, 20 + bob, 16, 4);
    ctx.fillRect(40, 20 + bob, 4, 10);
    ctx.fillStyle = hot ? '#ffffff' : '#ffe366';
    ctx.fillRect(36, 21 + bob, 3, 2);
    ctx.fillRect(45, 21 + bob, 3, 2);

    // Right Hand: COLOSSAL BLAZING RUNIC GREATSWORD raised high (or slashing forward on charge!)
    const swY = windup ? 4 : charge ? 14 : 9 + bob;
    ctx.fillStyle = '#ffe366';
    ctx.fillRect(65, swY + 29, 12, 4);
    ctx.fillStyle = '#8c6018';
    ctx.fillRect(69, swY + 33, 4, 9);
    ctx.fillStyle = hot ? '#fff8cc' : '#dceeff';
    ctx.fillRect(68, swY, 7, 30);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(70, swY + 1, 3, 27);
    if (hot) {
      ctx.fillStyle = '#ffe366';
      ctx.fillRect(67, swY + 4, 1, 20);
      ctx.fillRect(75, swY + 4, 1, 20);
    }

    // Left Arm: MASSIVE MIRRORED AZURE-GOLD TOWER AEGIS GREATSHIELD!
    const shX = charge ? 4 : 6;
    const shY = 29 + bob;
    ctx.fillStyle = '#bd8720';
    ctx.fillRect(shX, shY, 20, 39);
    ctx.fillStyle = '#2458ad';
    ctx.fillRect(shX + 3, shY + 3, 14, 33);
    // Animated diagonal mirror glass specular glint sweeping down Tower Aegis!
    ctx.fillStyle = '#85ccff';
    ctx.fillRect(shX + 4, shY + 4, 6, 30);
    ctx.fillStyle = '#ebfcff';
    ctx.fillRect(shX + 4, shY + 7 + frame * 5, 11, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(shX + 5, shY + 8 + frame * 5, 8, 2);
    // Burnished gold guild cross emblem on shield
    ctx.fillStyle = '#ffe366';
    ctx.fillRect(shX + 8, shY + 11, 4, 17);
    ctx.fillRect(shX + 4, shY + 18, 12, 3);

    drawOutlineAroundOpaque(c);
    return c;
  };

  // SECRET BOSS B: XYRATH, ELDER BRAIN OF BLACK LOCH (90x90, 4-frame Centerpiece D&D Elder Brain!)
  // [0 = pulseA, 1 = pulseB, 2 = psi-swell, 3 = shockwave-flare]
  const makeXyrathBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(90, 90);
    const ctx = c.getContext('2d')!;
    const pulse = frame === 1 ? 2 : frame === 2 ? 3 : 0;
    const sway = frame === 1 ? -3 : frame === 3 ? 3 : 0;
    const swell = frame === 2;
    const flare = frame === 3;
    const hot = swell || flare;

    // 8 Writhing Beneath-Vat Turquoise & Magenta Neural Tendrils dangling into the Abyss!
    const roots = [15, 23, 31, 39, 49, 57, 65, 73];
    for (let i = 0; i < roots.length; i++) {
      const rx = roots[i];
      const shift = i % 2 === 0 ? sway : -sway;
      const len = i === 0 || i === 7 ? 20 : i === 3 || i === 4 ? 30 : 25;
      ctx.fillStyle = '#4f125e';
      ctx.fillRect(rx - 3, 56, 6, Math.floor(len * 0.5));
      ctx.fillStyle = '#cf42c0';
      ctx.fillRect(rx - 2 + shift, 56 + Math.floor(len * 0.45), 4, Math.floor(len * 0.45));
      ctx.fillStyle = flare ? '#ffffff' : '#5cf2de';
      ctx.fillRect(rx - 1 + shift, 56 + len - 6, 3, 6);
    }

    // Colossal Pulsing Elder-Brain Twin Cerebral Hemispheres!
    fillShadedEllipse(
      ctx,
      33,
      37,
      23 + pulse * 0.6,
      24 + pulse * 0.5,
      hot ? ['#470e57', '#9424a3', '#eb62e3', '#ffd4fc'] : ['#330a40', '#7c1e87', '#cf48c9', '#ffa8f7'],
      0.16,
    );
    fillShadedEllipse(
      ctx,
      57,
      37,
      23 + pulse * 0.6,
      24 + pulse * 0.5,
      hot ? ['#470e57', '#9424a3', '#eb62e3', '#ffd4fc'] : ['#330a40', '#7c1e87', '#cf48c9', '#ffa8f7'],
      0.16,
    );
    fillShadedEllipse(ctx, 45, 34, 25, 20, ['#450d54', '#9928a3', '#e65ede', '#ffc9fc'], 0.14);

    // Deep Glowing Turquoise Synaptic Cortical Folds & Lightning Veins across Cortex!
    ctx.fillStyle = '#145c63';
    ctx.fillRect(43, 14, 4, 42); // Deep central longitudinal sulcus!
    ctx.fillStyle = flare ? '#ffffff' : '#5cf2de';
    for (const [fx, fy, fw] of [
      [19, 28, 15], [56, 28, 15],
      [23, 41, 14], [53, 41, 14],
      [28, 19, 11], [51, 19, 11],
      [21, 35, 11], [58, 35, 11],
    ]) {
      ctx.fillRect(fx, fy, fw, 3);
      ctx.fillStyle = '#e0fffa';
      ctx.fillRect(fx + 2, fy, Math.max(3, fw - 6), 1);
      ctx.fillStyle = flare ? '#ffffff' : '#5cf2de';
    }

    // 5 Luminous Psionic Third-Eye Ganglia crowning Xyrath's Frontal Cortex!
    const eyes: [number, number, number][] = [
      [45, 36, 6.5], // Grand Central Elder-Mind Eye!
      [29, 34, 3.4],
      [61, 34, 3.4],
      [35, 23, 3.2],
      [55, 23, 3.2],
    ];
    for (const [ex, ey, er] of eyes) {
      fillShadedEllipse(
        ctx,
        ex,
        ey,
        er + 2,
        er + 0.8,
        hot ? ['#16596e', '#5cf2de', '#d9fffa', '#ffffff'] : ['#091724', '#19878c', '#5cf2de', '#ffffff'],
        0.08,
      );
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ex - 1, ey - 1, 3, 3);
    }

    // Ornate Floating Illithid Brine-Vat Containment Collar Rim at Base of Brain-Stem!
    ctx.fillStyle = '#162b4d';
    ctx.fillRect(19, 55, 52, 9);
    ctx.fillStyle = '#38629e';
    ctx.fillRect(21, 56, 48, 3);
    ctx.fillStyle = hot ? '#ffffff' : '#5cf2de';
    ctx.fillRect(23, 59, 44, 3);
    // Central Burnished Gold Elder-Seal Medallion
    ctx.fillStyle = '#e8b948';
    ctx.fillRect(40, 54, 10, 11);
    ctx.fillStyle = '#fff9d6';
    ctx.fillRect(42, 56, 6, 4);
    ctx.fillStyle = '#ff47c2';
    ctx.fillRect(43, 59, 4, 4);

    drawOutlineAroundOpaque(c);
    return c;
  };

  // SECRET BOSS C (v6.0): S'GOTHRA, SOVEREIGN OF THE BLACK LOCH (88x88 Multi-Segmented Primordial Aboleth!)
  const makeAbolethBoss = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(88, 88);
    const ctx = c.getContext('2d')!;
    const sway = frame === 1 ? -3 : frame === 2 ? 3 : 0;
    const bob = frame === 1 ? -2 : frame === 2 ? 1 : 0;

    // 4 Articulated Sweeping Primordial Whip-Tentacles trailing from behind the Aboleth's flanks!
    const tentacleRoots: [number, number, number][] = [
      [19, 44, -1],
      [29, 54, -1],
      [59, 54, 1],
      [69, 44, 1],
    ];
    for (let i = 0; i < tentacleRoots.length; i++) {
      const [rx, ry, dir] = tentacleRoots[i];
      const wave = (i % 2 === 0 ? sway : -sway) * 1.1;
      for (let seg = 0; seg < 6; seg++) {
        const t = seg / 5;
        const sx = Math.round(rx + dir * (seg * 2.4) + Math.sin(seg * 0.9 + frame * 1.4) * 3 + wave * t);
        const sy = Math.round(ry + seg * 5.2 + bob * 0.5);
        const rad = Math.max(2, Math.round(5 - seg * 0.55));
        ctx.fillStyle = seg < 3 ? '#103b4a' : '#1e6975';
        ctx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
        ctx.fillStyle = seg % 2 === 0 ? '#4af5d8' : '#78ffe0';
        ctx.fillRect(sx - 1, sy, 2, 2);
      }
    }

    // Sweeping Bioluminescent Lateral Sea-Fins
    fillShadedEllipse(ctx, 18, 36 + bob, 13, 7, ['#0a2736', '#165266', '#2da6ad', '#78ffe0'], 0.16);
    fillShadedEllipse(ctx, 70, 36 + bob, 13, 7, ['#0a2736', '#165266', '#2da6ad', '#78ffe0'], 0.16);

    // Tall Serrated Primordial Dorsal Crest Fin crowning the head
    ctx.fillStyle = '#0e3647';
    ctx.fillRect(39, 4 + bob, 10, 14);
    ctx.fillStyle = '#25808c';
    ctx.fillRect(41, 6 + bob, 6, 12);
    ctx.fillStyle = '#78ffe0';
    ctx.fillRect(43, 5 + bob, 2, 9);
    // Flanking bone-coral brow horns
    ctx.fillStyle = '#266978';
    ctx.fillRect(26, 12 + bob, 6, 10);
    ctx.fillRect(56, 12 + bob, 6, 10);
    ctx.fillStyle = '#78ffe0';
    ctx.fillRect(27, 13 + bob, 2, 5);
    ctx.fillRect(59, 13 + bob, 2, 5);

    // Colossal Armored Serpentine Aboleth Torso & Cranium Dome!
    fillShadedEllipse(ctx, 44, 48 + bob, 23, 18, ['#08202e', '#134759', '#257d8a', '#63d9d4'], 0.2);
    fillShadedEllipse(ctx, 44, 34 + bob, 24, 19, ['#0b2838', '#19586b', '#30969e', '#82f5e8'], 0.18);

    // Bioluminescent Lateral Mucus Pores flanking the sleek cheeks
    for (const px of [24, 28, 58, 62]) {
      ctx.fillStyle = '#4af5d8';
      ctx.fillRect(px, 32 + bob, 2, 3);
      ctx.fillRect(px, 40 + bob, 2, 3);
    }

    // ICONIC D&D ABOLETH SIGNATURE: 3 STACKED VERTICAL GLOWING CRIMSON EYES!
    const eyeYPositions = [20 + bob, 29 + bob, 38 + bob];
    for (let i = 0; i < eyeYPositions.length; i++) {
      const ey = eyeYPositions[i];
      const rx = i === 1 ? 8.5 : 6.5;
      const ry = i === 1 ? 4.2 : 3.2;
      fillShadedEllipse(ctx, 44, ey, rx, ry, ['#26050d', '#9c142e', '#ff4769', '#ffd4de'], 0.1);
      // Horizontal slit alien pupil glowing white-hot
      ctx.fillStyle = '#120308';
      ctx.fillRect(44 - Math.round(rx * 0.6), ey - 1, Math.round(rx * 1.2), 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(43, ey - 1, 2, 2);
    }

    // Cavernous Lamprey-Fanged Abyssal Maw underneath the 3rd Eye!
    fillShadedEllipse(ctx, 44, 52 + bob, 13, 6.5, ['#06030a', '#290814', '#5c1428', '#a82c48'], 0.14);
    ctx.fillStyle = '#e8f4f2';
    for (let tx = 34; tx <= 53; tx += 3) {
      ctx.fillRect(tx, 47 + bob, 2, 3);
      ctx.fillRect(tx + 1, 54 + bob, 2, 3);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };

  return {
    boss_ossuary: [makeOssuaryBoss(0), makeOssuaryBoss(1), makeOssuaryBoss(2), makeOssuaryBoss(3)],
    boss_matriarch: [makeMatriarchBoss(0), makeMatriarchBoss(1), makeMatriarchBoss(2), makeMatriarchBoss(3)],
    boss_malakor: [makeMalakorBoss(0), makeMalakorBoss(1), makeMalakorBoss(2), makeMalakorBoss(3)],
    boss_ignis: [makeIgnisBoss(0), makeIgnisBoss(1), makeIgnisBoss(2), makeIgnisBoss(3)],
    boss_velora: [makeVeloraBoss(0), makeVeloraBoss(1), makeVeloraBoss(2), makeVeloraBoss(3)],
    boss_xylos: [makeXylosBoss(0), makeXylosBoss(1), makeXylosBoss(2), makeXylosBoss(3)],
    boss_astraeos: [makeAstraeosBoss(0), makeAstraeosBoss(1), makeAstraeosBoss(2), makeAstraeosBoss(3)],
    boss_xanathos_flesh: [makeXanathosFlesh(0), makeXanathosFlesh(1), makeXanathosFlesh(2), makeXanathosFlesh(3)],
    boss_xanathos_skull: [makeXanathosSkull(0), makeXanathosSkull(1), makeXanathosSkull(2), makeXanathosSkull(3)],
    boss_aldric: [makeAldricBoss(0), makeAldricBoss(1), makeAldricBoss(2), makeAldricBoss(3)],
    boss_xyrath: [makeXyrathBoss(0), makeXyrathBoss(1), makeXyrathBoss(2), makeXyrathBoss(3)],
    boss_aboleth: [makeAbolethBoss(0), makeAbolethBoss(1), makeAbolethBoss(2)],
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
