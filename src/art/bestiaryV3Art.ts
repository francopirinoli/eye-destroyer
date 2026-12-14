import { bayerThreshold } from './tileset';

const INK = '#0b0812';

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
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
  ramp: [string, string, string, string],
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

/**
 * Registers all v3.0 Bestiary sprites (Wave 1: Depths I-IV; Wave 2: Depths V-VIII)
 * onto the regular enemy sprite atlas dictionary.
 */
export function registerBestiaryV3Sprites(regular: Record<string, HTMLCanvasElement[]>): void {
  // --- WAVE 1: DEPTHS I-IV (4 SMALL/UTILITY + 4 LARGE/WEIRD ANCHORS) ---

  // 1. CRYPT SCARAB (Depth I Swarm — D&D Scarab of Death, 24x22, 4 frames: [skitterA, skitterB, curled-shell, shell-glint])
  const makeCryptScarab = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 22);
    const ctx = c.getContext('2d')!;
    if (frame >= 2) {
      const glint = frame === 3;
      // Curled gleaming 1-hit deflecting pharaonic bone-and-gold shell!
      fillShadedEllipse(ctx, 12, 12, 7.6, 7.2, ['#3d332b', '#877866', '#d9cbb3', '#fffaf0'], 0.14);
      ctx.fillStyle = '#52453a';
      ctx.fillRect(6, 8, 12, 1);
      ctx.fillRect(5, 12, 14, 1);
      ctx.fillRect(6, 16, 12, 1);
      // Burnished gold scarab crest inlaid across carapace
      ctx.fillStyle = glint ? '#fff7c2' : '#e0a938';
      ctx.fillRect(10, 6, 4, 12);
      ctx.fillRect(8, 10, 8, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(9, 6, 5, 2);
      drawOutlineAroundOpaque(c);
      return c;
    }
    const legShift = frame === 1 ? 1 : -1;
    // 6 articulated bone-and-bronze scarab legs
    ctx.fillStyle = '#998975';
    for (const ly of [8, 12, 16]) {
      ctx.fillRect(2, ly + legShift, 4, 2);
      ctx.fillRect(18, ly - legShift, 4, 2);
      ctx.fillStyle = '#e8dcc5';
      ctx.fillRect(2, ly + legShift, 2, 1);
      ctx.fillRect(20, ly - legShift, 2, 1);
      ctx.fillStyle = '#998975';
    }
    // Sculpted ivory & ebony split wing-cases (elytra)
    fillShadedEllipse(ctx, 12, 12, 6.8, 6.2, ['#3d332b', '#877866', '#d6c8b0', '#fff8eb'], 0.14);
    ctx.fillStyle = '#29201c';
    ctx.fillRect(11, 7, 2, 11);
    // Tarnished gold pharaonic tomb rune chevron on back
    ctx.fillStyle = '#d99e2e';
    ctx.fillRect(8, 10, 8, 2);
    ctx.fillRect(10, 12, 4, 3);
    ctx.fillStyle = '#ffe88a';
    ctx.fillRect(9, 10, 6, 1);
    // Serrated pincer mandibles & glowing ruby eyes!
    ctx.fillStyle = '#f5ebd6';
    ctx.fillRect(7, 3, 3, 4);
    ctx.fillRect(14, 3, 3, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(8, 3, 1, 2);
    ctx.fillRect(15, 3, 1, 2);
    ctx.fillStyle = '#ff2e46';
    ctx.fillRect(8, 7, 2, 2);
    ctx.fillRect(14, 7, 2, 2);
    ctx.fillStyle = '#ffe899';
    ctx.fillRect(8, 7, 1, 1);
    ctx.fillRect(14, 7, 1, 1);
    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.crypt_scarab = [makeCryptScarab(0), makeCryptScarab(1), makeCryptScarab(2), makeCryptScarab(3)];

  // 2. BONE RELIQUARY HULK (Depth I Heavy Anchor — 34x34 Towering Rib-Cage Golem, 4 frames: [stompA, stompB, slam-windup, slam-crush])
  const makeOssuaryHulk = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(34, 34);
    const ctx = c.getContext('2d')!;
    const windup = frame === 2;
    const crush = frame === 3;
    const step = frame === 1 ? 1 : 0;

    // Thick ossuary femur-pillar legs with bronze knee-clamps
    ctx.fillStyle = '#6e6253';
    ctx.fillRect(9, 25 + step, 6, 7 - step);
    ctx.fillRect(19, 25 + (1 - step), 6, 7 - (1 - step));
    ctx.fillStyle = '#ded2bc';
    ctx.fillRect(10, 25 + step, 4, 5);
    ctx.fillRect(20, 25 + (1 - step), 4, 5);
    ctx.fillStyle = '#b88c3b';
    ctx.fillRect(9, 26 + step, 6, 2);
    ctx.fillRect(19, 26 + (1 - step), 6, 2);

    // Massive Cathedral Ribcage Torso trapping swirling emerald-or-molten souls!
    fillShadedEllipse(ctx, 17, 18, 10.6, 9.2, ['#453c34', '#857866', '#cfc2ab', '#f7efe0'], 0.16);
    fillShadedEllipse(
      ctx,
      17,
      18,
      5.8,
      5.4,
      windup || crush ? ['#470e18', '#cc263c', '#ff7038', '#fff5a6'] : ['#0d2e24', '#268c68', '#6cf7b8', '#e8fff5'],
      0.16,
    );
    // Trapped ghostly skull face peering out from soul-core!
    ctx.fillStyle = windup || crush ? '#ffffff' : '#d4fff0';
    ctx.fillRect(15, 16, 4, 4);
    ctx.fillStyle = '#120a18';
    ctx.fillRect(15, 17, 1, 1);
    ctx.fillRect(18, 17, 1, 1);
    // Curved ivory rib-bars & iron reliquary spine
    ctx.fillStyle = '#f2e8d4';
    for (const ry of [13, 17, 21]) {
      ctx.fillRect(9, ry, 6, 2);
      ctx.fillRect(19, ry, 6, 2);
    }
    ctx.fillStyle = '#5c4e43';
    ctx.fillRect(16, 12, 2, 12);

    // Colossal Spiked Femur-Club Gauntlets (raised overhead on windup, smashing floor on crush!)
    const leftArmY = windup ? 2 : crush ? 19 : 14 + step * 2;
    const rightArmY = windup ? 2 : crush ? 19 : 16 - step * 2;
    fillShadedEllipse(ctx, 5, leftArmY + 5, 4.6, 5.8, ['#4f453b', '#968875', '#dfd2bc', '#fff8eb'], 0.14);
    fillShadedEllipse(ctx, 29, rightArmY + 5, 4.6, 5.8, ['#4f453b', '#968875', '#dfd2bc', '#fff8eb'], 0.14);
    // Spiked bronze knuckle bands on fists
    ctx.fillStyle = '#c4963e';
    ctx.fillRect(2, leftArmY + 7, 6, 2);
    ctx.fillRect(26, rightArmY + 7, 6, 2);
    if (crush) {
      ctx.fillStyle = '#ffe375';
      ctx.fillRect(1, 28, 8, 2);
      ctx.fillRect(25, 28, 8, 2);
    }

    // Horned Reliquary Skull-Helm crowned with tarnished cathedral iron spikes
    fillShadedEllipse(ctx, 17, 8, 6.4, 5.4, ['#52483e', '#9e907c', '#e6dac4', '#fffaf0'], 0.14);
    ctx.fillStyle = '#140c18';
    ctx.fillRect(12, 7, 4, 3);
    ctx.fillRect(18, 7, 4, 3);
    ctx.fillStyle = windup || crush ? '#ffe066' : '#6cf7b8';
    ctx.fillRect(13, 8, 2, 2);
    ctx.fillRect(19, 8, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(13, 8, 1, 1);
    ctx.fillRect(19, 8, 1, 1);
    // Iron reliquary brow spikes & gold tiara
    ctx.fillStyle = '#c99b3e';
    ctx.fillRect(11, 4, 12, 2);
    ctx.fillRect(12, 1, 2, 4);
    ctx.fillRect(16, 0, 2, 5);
    ctx.fillRect(20, 1, 2, 4);
    ctx.fillStyle = '#fff0a8';
    ctx.fillRect(16, 1, 1, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.ossuary_hulk = [makeOssuaryHulk(0), makeOssuaryHulk(1), makeOssuaryHulk(2), makeOssuaryHulk(3)];

  // 3. CISTERN LEECH / TADPOLE (Depth II Swarm — 24x20 Amphibious Lamprey Acid Hopper, 4 frames)
  const makeLeechTadpole = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 20);
    const ctx = c.getContext('2d')!;
    const wag = frame === 1 ? 2 : frame === 3 ? -2 : 0;
    const midWag = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    // Translucent Undulating Finned Eel-Tail
    ctx.fillStyle = '#1b5e54';
    ctx.fillRect(14, 9 + midWag, 5, 4);
    ctx.fillStyle = '#56e89b';
    ctx.fillRect(18, 8 + wag, 5, 4);
    ctx.fillStyle = '#c8ffdc';
    ctx.fillRect(19, 8 + wag, 3, 1);
    // Glossy Translucent Dorsal Acid Spine Fin
    ctx.fillStyle = '#8cff78';
    ctx.fillRect(7, 4, 6, 2);
    ctx.fillRect(11, 5 + midWag, 5, 2);
    // Bulbous Segmented Emerald Body with Pulsing Acid Sac
    fillShadedEllipse(ctx, 10, 11, 6.8, 5.2, ['#0e3330', '#1d6e5e', '#4fd68d', '#c9ffde'], 0.16);
    ctx.fillStyle = frame === 2 ? '#e6ff8a' : '#8cff78';
    ctx.fillRect(9, 11, 4, 3);
    // Ringed Lamprey-Tooth Sucker Maw on front!
    ctx.fillStyle = '#1c081f';
    ctx.fillRect(2, 8, 4, 6);
    ctx.fillStyle = '#a83254';
    ctx.fillRect(3, 9, 2, 4);
    ctx.fillStyle = '#fff9e6';
    ctx.fillRect(2, 8, 1, 2);
    ctx.fillRect(2, 12, 1, 2);
    ctx.fillRect(4, 9, 1, 1);
    ctx.fillRect(4, 12, 1, 1);
    // Bright Toxic-Amber Eyes
    ctx.fillStyle = '#ffe866';
    ctx.fillRect(7, 7, 2, 3);
    ctx.fillRect(11, 7, 2, 3);
    ctx.fillStyle = '#120b18';
    ctx.fillRect(7, 8, 1, 2);
    ctx.fillRect(11, 8, 1, 2);
    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.leech_tadpole = [makeLeechTadpole(0), makeLeechTadpole(1), makeLeechTadpole(2), makeLeechTadpole(3)];

  // 4. ABYSSAL GULPER / BLOATED TOAD (Depth II Weird Anchor — 34x32 Underdark Froghemoth-Toad, 4 frames: [puffA, puffB, inhale-maw, vortex-gulp])
  const makeBloatedToad = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(34, 32);
    const ctx = c.getContext('2d')!;
    const inhaling = frame === 2 || frame === 3;
    const gulp = frame === 3;
    const puff = frame === 1 ? 1 : 0;

    // Thick Webbed Swamp Legs & Claws
    ctx.fillStyle = '#163d2e';
    ctx.fillRect(4, 25, 7, 5);
    ctx.fillRect(23, 25, 7, 5);
    ctx.fillStyle = '#47ad74';
    ctx.fillRect(3, 27, 4, 3);
    ctx.fillRect(27, 27, 4, 3);

    // Massive Warty Bloated Amphibian Hull
    fillShadedEllipse(ctx, 17, 18, 12.8 + puff * 0.6, 9.8 + puff * 0.5, ['#0e2b21', '#206343', '#49bf6c', '#b8ffa3'], 0.16);
    // Glowing Amber Poison Cheek-Glands & Warty Dorsal Ridges!
    ctx.fillStyle = '#1a4a34';
    ctx.fillRect(7, 11, 4, 3);
    ctx.fillRect(23, 11, 4, 3);
    ctx.fillStyle = '#ffb838';
    ctx.fillRect(5, 16, 3, 3);
    ctx.fillRect(26, 16, 3, 3);
    ctx.fillStyle = '#fff5a6';
    ctx.fillRect(6, 16, 1, 2);
    ctx.fillRect(27, 16, 1, 2);
    ctx.fillStyle = '#a3ff7a';
    ctx.fillRect(8, 11, 2, 1);
    ctx.fillRect(24, 11, 2, 1);

    // Swollen Acid Vocal Sac OR WIDE GAPING VORTEX INHALE MAW!
    if (inhaling) {
      fillShadedEllipse(ctx, 17, 18, gulp ? 10.2 : 9.4, gulp ? 7.4 : 6.8, ['#120618', '#3b0c34', '#851b52', '#eb5488'], 0.16);
      // Coiled Pink Froghemoth Tongue & Swirling Emerald Suction Motes!
      ctx.fillStyle = '#ff85b3';
      ctx.fillRect(13, 20, 8, 4);
      ctx.fillStyle = '#ffc7dc';
      ctx.fillRect(14, 21, 5, 2);
      ctx.fillStyle = gulp ? '#ffffff' : '#c8ff99';
      ctx.fillRect(10, 15, 2, 2);
      ctx.fillRect(22, 15, 2, 2);
      ctx.fillRect(16, 13, 2, 2);
      // Sharp upper amphibian ridge-teeth
      ctx.fillStyle = '#fff5db';
      for (let tx = 11; tx <= 22; tx += 3) {
        ctx.fillRect(tx, 12, 2, 2);
      }
    } else {
      fillShadedEllipse(ctx, 17, 22 + puff, 8.2, 4.8, ['#3b631b', '#7db82c', '#c9f552', '#f7ffb0'], 0.16);
      // Wide Grimacing Toad Mouth Seam with Drooling Venom
      ctx.fillStyle = '#0e1f18';
      ctx.fillRect(8, 17, 18, 2);
      ctx.fillStyle = '#8cff78';
      ctx.fillRect(11, 19, 2, 2);
      ctx.fillRect(21, 19, 2, 1);
    }

    // Twin Protruding Hooded Golden Froghemoth Eyes atop Brow!
    fillShadedEllipse(ctx, 10, 8, 4.4, 4.0, ['#133326', '#2b7850', '#63d982', '#ceffc0'], 0.14);
    fillShadedEllipse(ctx, 24, 8, 4.4, 4.0, ['#133326', '#2b7850', '#63d982', '#ceffc0'], 0.14);
    ctx.fillStyle = '#ffe852';
    ctx.fillRect(8, 7, 4, 3);
    ctx.fillRect(22, 7, 4, 3);
    ctx.fillStyle = '#140b18';
    ctx.fillRect(8, 8, 4, 1);
    ctx.fillRect(22, 8, 4, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(9, 7, 1, 1);
    ctx.fillRect(23, 7, 1, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.bloated_toad = [makeBloatedToad(0), makeBloatedToad(1), makeBloatedToad(2), makeBloatedToad(3)];

  // 5. VIAL HOMUNCULUS (Depth III Swarm — 24x26 Volatile Glass-Bellied Arcane Imp, 4 frames: [hopA, hopB, swell, critical])
  const makeHomunculus = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 26);
    const ctx = c.getContext('2d')!;
    const volatile = frame >= 2;
    const crit = frame === 3;
    const hop = frame === 1 ? -1 : 0;

    // Twitchy spindly homunculus legs
    ctx.fillStyle = '#2d3b4a';
    ctx.fillRect(7, 20 + hop, 3, 5);
    ctx.fillRect(14, 20 - hop, 3, 5);
    ctx.fillStyle = '#6c879e';
    ctx.fillRect(7, 20 + hop, 2, 2);
    ctx.fillRect(14, 20 - hop, 2, 2);

    // Giant Glowing Glass Flask-Belly brimming with bubbling cyan-emerald fluid!
    fillShadedEllipse(
      ctx,
      12,
      16 + hop,
      7.2 + (crit ? 0.6 : 0),
      6.4 + (crit ? 0.5 : 0),
      crit
        ? ['#4ae6c8', '#a6fff0', '#ebfffc', '#ffffff']
        : volatile
          ? ['#248f8a', '#66ffe0', '#ccfff5', '#ffffff']
          : ['#12404a', '#249491', '#5ef0cc', '#e3fffa'],
      0.16,
    );
    // Curved glass reflection gleam, sloshing bubble & riveted brass collar
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(8, 12 + hop, 2, 4);
    ctx.fillRect(15, 16 + hop - (frame % 2), 2, 2);
    ctx.fillStyle = '#d49a3b';
    ctx.fillRect(7, 9 + hop, 10, 2);
    ctx.fillStyle = '#fff0a8';
    ctx.fillRect(8, 9 + hop, 2, 1);
    ctx.fillRect(14, 9 + hop, 2, 1);

    // Hunched Manic Bat-Eared Imp Head & Waxed Cork Stopper!
    fillShadedEllipse(ctx, 12, 6 + hop, 5.2, 4.2, ['#222e3b', '#475e70', '#7c9eb5', '#c2dff0'], 0.14);
    ctx.fillStyle = '#475e70';
    ctx.fillRect(5, 4 + hop, 3, 3);
    ctx.fillRect(16, 4 + hop, 3, 3);
    ctx.fillStyle = '#b57436';
    ctx.fillRect(10, 1 + hop, 4, 3);
    ctx.fillStyle = '#ebba78';
    ctx.fillRect(11, 1 + hop, 2, 1);
    // Glowing alchemical eyes & grinning fangs
    ctx.fillStyle = volatile ? '#ffffff' : '#7affeb';
    ctx.fillRect(8, 5 + hop, 3, 2);
    ctx.fillRect(13, 5 + hop, 3, 2);
    ctx.fillStyle = '#0e1721';
    ctx.fillRect(9, 6 + hop, 1, 1);
    ctx.fillRect(14, 6 + hop, 1, 1);
    // Flailing claws
    ctx.fillStyle = '#5c788c';
    ctx.fillRect(2, 13 - hop, 4, 3);
    ctx.fillRect(18, 13 + hop, 4, 3);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.homunculus = [makeHomunculus(0), makeHomunculus(1), makeHomunculus(2), makeHomunculus(3)];

  // 6. AETHER PYLON CONSTRUCT / TESLA COIL GOLEM (Depth III Weird Anchor — 34x36 Copper Arc-Pylon, 4 frames: [humA, humB, charge, discharge])
  const makeTeslaCoilGolem = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(34, 36);
    const ctx = c.getContext('2d')!;
    const charging = frame === 2;
    const discharge = frame === 3;
    const arcing = charging || discharge;
    const hum = frame === 1 ? 1 : 0;

    // Heavy Riveted Iron Tripod Treads
    ctx.fillStyle = '#242c38';
    ctx.fillRect(7, 28, 7, 6);
    ctx.fillRect(20, 28, 7, 6);
    ctx.fillStyle = '#75879e';
    ctx.fillRect(8, 29, 5, 3);
    ctx.fillRect(21, 29, 5, 3);
    ctx.fillStyle = '#c8d6e8';
    ctx.fillRect(9, 29, 3, 1);
    ctx.fillRect(22, 29, 3, 1);

    // Armored Hammered-Copper Boiler Chassis & Shoulder Bolts
    fillShadedEllipse(ctx, 17, 24, 10.6, 8.0, ['#332018', '#7d4729', '#cf8042', '#fae09e'], 0.16);
    // Glowing Cyan Capacitor Core Window with Brass Grate
    fillShadedEllipse(
      ctx,
      17,
      24,
      5.0,
      4.4,
      discharge
        ? ['#4fd6ff', '#a8f8ff', '#ebffff', '#ffffff']
        : charging
          ? ['#196b99', '#5ce1ff', '#c9fbff', '#ffffff']
          : ['#0b304a', '#2487ba', '#6ee8ff', '#e0fbff'],
      0.16,
    );
    ctx.fillStyle = '#5c341f';
    ctx.fillRect(16, 20, 2, 8);

    // Triple Stepped Copper Induction Transformer Rings!
    for (const [cy, rw] of [[17, 18], [13, 14], [10, 10]] as [number, number][]) {
      const rx = 17 - Math.floor(rw / 2);
      ctx.fillStyle = '#6e3d20';
      ctx.fillRect(rx, cy, rw, 3);
      ctx.fillStyle = '#e69f55';
      ctx.fillRect(rx + 1, cy, rw - 2, 2);
      ctx.fillStyle = arcing ? '#ffffff' : '#5ce1ff';
      ctx.fillRect(rx - 1, cy + 1, 2, 1);
      ctx.fillRect(rx + rw - 1, cy + 1, 2, 1);
    }

    // Levitating Aether Plasma Orb atop Copper Spire!
    fillShadedEllipse(
      ctx,
      17,
      5 - hum,
      5.0 + (arcing ? 0.9 : 0),
      4.6 + (arcing ? 0.9 : 0),
      arcing ? ['#2998cc', '#7cf2ff', '#e3feff', '#ffffff'] : ['#14567d', '#3cbce6', '#9cf5ff', '#ffffff'],
      0.15,
    );
    if (arcing) {
      // Crackling Jagged White-Cyan Lightning Forks around Crown!
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(4, 6, 6, 1);
      ctx.fillRect(24, 6, 6, 1);
      ctx.fillRect(7, 2, 2, 4);
      ctx.fillRect(25, 2, 2, 4);
      ctx.fillStyle = discharge ? '#ffe875' : '#5ce1ff';
      ctx.fillRect(2, 9, 5, 1);
      ctx.fillRect(27, 9, 5, 1);
      if (discharge) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(10, 11, 2, 5);
        ctx.fillRect(22, 11, 2, 5);
      }
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.tesla_coil_golem = [makeTeslaCoilGolem(0), makeTeslaCoilGolem(1), makeTeslaCoilGolem(2), makeTeslaCoilGolem(3)];

  // 7. CINDER IMP (Depth IV Skirmisher — 24x24 Winged Volcanic Grenadier, 4 frames: [flapA, flapB, hoist-bomb, lob-flare])
  const makeEmberImp = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 24);
    const ctx = c.getContext('2d')!;
    const hoist = frame === 2;
    const lob = frame === 3;
    const flap = frame === 1 ? -2 : lob ? 2 : 1;

    // Ragged Ember-Tipped Devil Bat-Wings & Barbed Imp Tail
    ctx.fillStyle = '#3b131a';
    ctx.fillRect(1, 9 + flap, 6, 6);
    ctx.fillRect(17, 9 + flap, 6, 6);
    ctx.fillStyle = '#ff6a1f';
    ctx.fillRect(1, 13 + flap, 4, 2);
    ctx.fillRect(19, 13 + flap, 4, 2);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(2, 14 + flap, 2, 1);
    ctx.fillRect(20, 14 + flap, 2, 1);
    // Pointed imp tail curling below
    ctx.fillStyle = '#591b22';
    ctx.fillRect(11, 19, 3, 3);
    ctx.fillStyle = '#ff6a1f';
    ctx.fillRect(13, 20, 2, 2);

    // Charred Volcanic Obsidian Body & Molten Rib Glow
    fillShadedEllipse(ctx, 12, 14, 5.4, 5.8, ['#1d0e14', '#541b20', '#a83626', '#ff8038'], 0.14);
    // Curved Devil Horns & Blazing Molten Eyes
    ctx.fillStyle = '#291318';
    ctx.fillRect(7, 5, 2, 4);
    ctx.fillRect(15, 5, 2, 4);
    ctx.fillStyle = '#ff9438';
    ctx.fillRect(7, 5, 1, 2);
    ctx.fillRect(16, 5, 1, 2);
    ctx.fillStyle = '#ffe866';
    ctx.fillRect(8, 11, 3, 2);
    ctx.fillRect(13, 11, 3, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(9, 11, 1, 1);
    ctx.fillRect(14, 11, 1, 1);
    ctx.fillStyle = '#ff9438';
    ctx.fillRect(9, 16, 6, 1);

    // Held Blazing Magma Grenade overhead on windup / flaring on lob!
    if (hoist || lob) {
      fillShadedEllipse(
        ctx,
        12,
        lob ? 3 : 4,
        lob ? 4.2 : 3.6,
        lob ? 4.2 : 3.6,
        lob ? ['#cc3314', '#ff7726', '#ffe875', '#ffffff'] : ['#992414', '#ff5e1f', '#ffb838', '#fffad1'],
        0.15,
      );
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.ember_imp = [makeEmberImp(0), makeEmberImp(1), makeEmberImp(2), makeEmberImp(3)];

  // 8. MOLTEN ANVIL COLOSSUS / FORGE BEHEMOTH (Depth IV Heavy Anchor — 36x36 Iron Furnace Giant, 4 frames)
  const makeForgeBehemoth = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(36, 36);
    const ctx = c.getContext('2d')!;
    const charging = frame === 2;
    const cooling = frame === 3;
    const stomp = frame === 1 ? 1 : 0;

    // Twin Iron Furnace Chimney Stacks belching ember plumes atop shoulders!
    ctx.fillStyle = '#29242c';
    ctx.fillRect(7, 3, 5, 8);
    ctx.fillRect(24, 3, 5, 8);
    ctx.fillStyle = '#635c6b';
    ctx.fillRect(8, 4, 2, 5);
    ctx.fillRect(25, 4, 2, 5);
    ctx.fillStyle = cooling ? '#ffffff' : '#ff7726';
    ctx.fillRect(8, 1, 3, 2);
    ctx.fillRect(25, 1, 3, 2);

    // Heavy Riveted Iron Piston Legs
    ctx.fillStyle = '#1f1b24';
    ctx.fillRect(9, 27 + stomp, 7, 7 - stomp);
    ctx.fillRect(20, 27 + (1 - stomp), 7, 7 - (1 - stomp));
    ctx.fillStyle = '#696273';
    ctx.fillRect(10, 28 + stomp, 5, 4);
    ctx.fillRect(21, 28 + (1 - stomp), 5, 4);

    // Massive Dark-Iron Furnace Hull
    fillShadedEllipse(ctx, 18, 19, 12.6, 10.2, ['#18141d', '#383240', '#696173', '#a399ad'], 0.16);

    // Colossal Iron Hammer-Fists (glowing red-hot when charging!)
    fillShadedEllipse(
      ctx,
      4,
      20 - (charging ? 4 : stomp),
      4.8,
      6.4,
      charging ? ['#6e1d14', '#e04a1e', '#ffa238', '#fff5b8'] : ['#1f1b24', '#4a4354', '#82788f', '#bdb3cc'],
      0.14,
    );
    fillShadedEllipse(
      ctx,
      32,
      20 - (charging ? 4 : 1 - stomp),
      4.8,
      6.4,
      charging ? ['#6e1d14', '#e04a1e', '#ffa238', '#fff5b8'] : ['#1f1b24', '#4a4354', '#82788f', '#bdb3cc'],
      0.14,
    );

    // Chest Furnace Grate OR WIDE-OPEN BLINDING WHITE-GOLD COOLING VENT WEAK-SPOT!
    if (cooling) {
      ctx.fillStyle = '#383240';
      ctx.fillRect(6, 14, 4, 11);
      ctx.fillRect(26, 14, 4, 11);
      fillShadedEllipse(ctx, 18, 20, 7.6, 6.2, ['#ff7726', '#ffcc33', '#fff6b8', '#ffffff'], 0.15);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(14, 17, 8, 6);
    } else {
      fillShadedEllipse(
        ctx,
        18,
        20,
        6.8,
        5.4,
        charging ? ['#8c1f14', '#ff591f', '#ffb838', '#fff8c2'] : ['#4a110c', '#bf2e14', '#ff7026', '#ffdb70'],
        0.16,
      );
      ctx.fillStyle = '#211c26';
      ctx.fillRect(13, 15, 2, 10);
      ctx.fillRect(17, 15, 2, 10);
      ctx.fillRect(21, 15, 2, 10);
    }

    // Broad Horned Anvil-Helm & Blazing Molten Visor Slit!
    ctx.fillStyle = '#383240';
    ctx.fillRect(11, 7, 14, 7);
    ctx.fillStyle = '#877d94';
    ctx.fillRect(8, 5, 20, 4);
    ctx.fillStyle = '#c4bad1';
    ctx.fillRect(9, 5, 18, 1);
    ctx.fillStyle = cooling ? '#ffffff' : '#ffae38';
    ctx.fillRect(13, 10, 10, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.forge_behemoth = [makeForgeBehemoth(0), makeForgeBehemoth(1), makeForgeBehemoth(2), makeForgeBehemoth(3)];

  // --- WAVE 2: DEPTHS V-VIII (4 SMALL/UTILITY + 4 LARGE/WEIRD ANCHORS) ---

  // 9. RIME WISP-SHARD / FROST MOTE (Depth V Ranged — 22x22 Floating Diamond Prism Sprite, 4 frames: [hoverA, hoverB, charge, burst])
  const makeFrostMote = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(22, 22);
    const ctx = c.getContext('2d')!;
    const charging = frame === 2;
    const burst = frame === 3;
    const bob = frame === 1 ? -1 : 0;

    // Orbiting Twin Faceted Ice Wing-Shards
    const spread = burst ? 1 : 0;
    ctx.fillStyle = charging || burst ? '#ffffff' : '#6ee8ff';
    ctx.fillRect(1 - spread, 8 + bob, 4, 6);
    ctx.fillRect(17 + spread, 8 - bob, 4, 6);
    ctx.fillStyle = '#d4fcff';
    ctx.fillRect(2 - spread, 7 + bob, 2, 3);
    ctx.fillRect(18 + spread, 7 - bob, 2, 3);

    // Tall Faceted Ice-Crystal Diamond Core
    fillShadedEllipse(
      ctx,
      11,
      11 + bob,
      5.4,
      7.4,
      charging || burst ? ['#2c8fc4', '#85f7ff', '#e6feff', '#ffffff'] : ['#144973', '#38aee0', '#96f4ff', '#ffffff'],
      0.14,
    );
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 2 + bob, 2, 3);
    ctx.fillRect(10, 17 + bob, 2, 3);
    // Glowing Frost-Eye Core
    ctx.fillStyle = burst ? '#ffe875' : charging ? '#fff5a6' : '#0e243b';
    ctx.fillRect(9, 9 + bob, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 10 + bob, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.frost_mote = [makeFrostMote(0), makeFrostMote(1), makeFrostMote(2), makeFrostMote(3)];

  // 10. PERMAFROST GOLEM / GLACIER MAMMOTH (Depth V Heavy Anchor — 36x34 Tusked Ice Mastodon, 4 frames: [stompA, stompB, charge, impact])
  const makeGlacierMammoth = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(36, 34);
    const ctx = c.getContext('2d')!;
    const charging = frame === 2;
    const impact = frame === 3;
    const stomp = frame === 1 ? 1 : 0;

    // Thick Frosted Glacier Pillar Legs
    ctx.fillStyle = '#1e4666';
    ctx.fillRect(7, 25 + stomp, 7, 7 - stomp);
    ctx.fillRect(22, 25 + (1 - stomp), 7, 7 - (1 - stomp));
    ctx.fillStyle = '#80e0f5';
    ctx.fillRect(8, 26 + stomp, 5, 4);
    ctx.fillRect(23, 26 + (1 - stomp), 5, 4);

    // Hulking Translucent Glacier-Ice Torso & Jagged Crystal Spines!
    fillShadedEllipse(
      ctx,
      18,
      17,
      13.6,
      9.8,
      charging || impact ? ['#2678a6', '#6be0fa', '#d1fbff', '#ffffff'] : ['#163f5e', '#368ec2', '#8ce8fc', '#edfeff'],
      0.16,
    );
    // Towering Jagged Permafrost Back Crystals
    ctx.fillStyle = '#d1fbff';
    ctx.fillRect(9, 4, 4, 6);
    ctx.fillRect(15, 1, 6, 8);
    ctx.fillRect(23, 4, 4, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(17, 2, 2, 5);
    ctx.fillRect(10, 4, 2, 3);
    ctx.fillRect(24, 4, 2, 3);

    // Armored Ice Brow, Frozen Trunk & Blazing Eyes
    ctx.fillStyle = '#14304a';
    ctx.fillRect(10, 13, 16, 5);
    ctx.fillStyle = charging || impact ? '#fff280' : '#99f8ff';
    ctx.fillRect(12, 14, 4, 2);
    ctx.fillRect(20, 14, 4, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(13, 14, 1, 1);
    ctx.fillRect(21, 14, 1, 1);
    // Short frost-encrusted trunk
    ctx.fillStyle = '#52b8e0';
    ctx.fillRect(15, 18, 6, 6);
    ctx.fillStyle = '#d1fbff';
    ctx.fillRect(16, 18, 3, 4);

    // Sweeping Colossal Curved Ivory-Ice Tusks!
    const tuskRaise = impact ? -2 : 0;
    ctx.fillStyle = charging || impact ? '#ffffff' : '#ebfcff';
    ctx.fillRect(3, 17 + tuskRaise, 6, 4);
    ctx.fillRect(1, 13 + tuskRaise, 4, 5);
    ctx.fillRect(27, 17 + tuskRaise, 6, 4);
    ctx.fillRect(31, 13 + tuskRaise, 4, 5);
    ctx.fillStyle = '#78dff5';
    ctx.fillRect(4, 20 + tuskRaise, 5, 2);
    ctx.fillRect(27, 20 + tuskRaise, 5, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.glacier_mammoth = [
    makeGlacierMammoth(0),
    makeGlacierMammoth(1),
    makeGlacierMammoth(2),
    makeGlacierMammoth(3),
  ];

  // 11. CORDYCEPS HOPPER / SPORE MITE (Depth VI Swarm — 22x20 Bioluminescent Fungal Flea, 4 frames)
  const makeSporeMite = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(22, 20);
    const ctx = c.getContext('2d')!;
    const hop = frame === 1 ? -3 : frame === 2 ? -2 : 0;
    const legsOut = frame === 1 || frame === 2;

    // 4 Springy Hopping Fungal Spider-Legs
    ctx.fillStyle = '#4a2459';
    ctx.fillRect(3, legsOut ? 14 : 15, 4, 3);
    ctx.fillRect(15, legsOut ? 14 : 15, 4, 3);
    ctx.fillRect(6, 13 + hop, 2, 4);
    ctx.fillRect(14, 13 + hop, 2, 4);

    // Plump Glowing Violet-Magenta Mushroom-Cap Shell & Sprouting Cordyceps Horn!
    fillShadedEllipse(ctx, 11, 10 + hop, 7.4, 5.4, ['#381042', '#8c247d', '#eb5ebb', '#ffc9f0'], 0.14);
    ctx.fillStyle = '#a8ff5c';
    ctx.fillRect(10, 2 + hop, 2, 3);
    ctx.fillRect(6, 7 + hop, 3, 2);
    ctx.fillRect(13, 7 + hop, 3, 2);
    ctx.fillRect(10, 5 + hop, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 2 + hop, 1, 1);
    // Fierce Glowing Eyes underneath Gill Rim
    ctx.fillStyle = '#12061c';
    ctx.fillRect(7, 12 + hop, 8, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(8, 12 + hop, 2, 2);
    ctx.fillRect(12, 12 + hop, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.spore_mite = [makeSporeMite(0), makeSporeMite(1), makeSporeMite(2), makeSporeMite(3)];

  // 12. SPORE-MOTHER SAC / MYCELIAL BEHEMOTH (Depth VI Weird Anchor — 36x36 Hovering Bioluminescent Jellyfish, 4 frames)
  const makeMycelialBehemoth = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(36, 36);
    const ctx = c.getContext('2d')!;
    const swell = frame === 2;
    const release = frame === 3;
    const pulsing = swell || release;
    const sway = frame === 1 ? 1 : frame === 3 ? -1 : 0;

    // Dangling Luminous Spore-Tendrils & Glowing Egg Sacs underneath Cap!
    for (const [tx, len] of [
      [8, 13],
      [14, 15],
      [20, 15],
      [26, 13],
    ]) {
      ctx.fillStyle = '#6b2469';
      ctx.fillRect(tx + sway, 19, 2, len);
      ctx.fillStyle = release ? '#ffffff' : swell ? '#d9ff85' : '#b8ff57';
      ctx.fillRect(tx + sway, 19 + len - 4, 3, 4);
    }

    // Glowing Chartreuse Spore-Womb Sac beneath Umbrella!
    fillShadedEllipse(
      ctx,
      18,
      21,
      release ? 8.2 : 7.6,
      release ? 6.4 : 5.8,
      pulsing ? ['#59b828', '#a8ff5c', '#ebffbd', '#ffffff'] : ['#24571e', '#52ad36', '#a8ff5c', '#ebffc2'],
      0.16,
    );
    if (release) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(15, 20, 6, 3);
    }

    // Towering Domed Violet-Magenta Fungal Jellyfish Umbrella!
    fillShadedEllipse(
      ctx,
      18,
      12,
      14.4 + (swell ? 1.2 : 0),
      9.0 + (swell ? 0.9 : 0),
      pulsing ? ['#6e1a63', '#cc3ea6', '#ff85d9', '#ffe8f8'] : ['#290e38', '#6e2178', '#c247ad', '#ffa3e3'],
      0.16,
    );
    // Glowing Bioluminescent Chartreuse Spots Ringing Crown
    ctx.fillStyle = release ? '#ffffff' : '#b8ff57';
    ctx.fillRect(7, 9, 4, 3);
    ctx.fillRect(16, 5, 4, 3);
    ctx.fillRect(25, 9, 4, 3);
    ctx.fillRect(12, 13, 3, 2);
    ctx.fillRect(21, 13, 3, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.mycelial_behemoth = [
    makeMycelialBehemoth(0),
    makeMycelialBehemoth(1),
    makeMycelialBehemoth(2),
    makeMycelialBehemoth(3),
  ];

  // 13. STARLIGHT MOTH / VOID MOTH (Depth VII Skirmisher — 24x22 Iridescent Cosmic Moth, 4 frames: [flapA, flapB, flare, shimmer])
  const makeVoidMoth = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 22);
    const ctx = c.getContext('2d')!;
    const wingY = frame === 1 ? 8 : frame === 3 ? 6 : 5;
    const flare = frame === 2;
    const shimmer = frame === 3;

    // Sweeping Iridescent Indigo-Violet Moth Wings with Golden Crescent Eye-Spots!
    fillShadedEllipse(
      ctx,
      6,
      wingY + 5,
      5.4,
      6.2,
      flare || shimmer ? ['#52248a', '#b366ff', '#f5c4ff', '#ffffff'] : ['#200e42', '#59289e', '#ad6bff', '#ebd1ff'],
      0.14,
    );
    fillShadedEllipse(
      ctx,
      18,
      wingY + 5,
      5.4,
      6.2,
      flare || shimmer ? ['#52248a', '#b366ff', '#f5c4ff', '#ffffff'] : ['#200e42', '#59289e', '#ad6bff', '#ebd1ff'],
      0.14,
    );
    ctx.fillStyle = '#ffe885';
    ctx.fillRect(4, wingY + 4, 3, 3);
    ctx.fillRect(17, wingY + 4, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(5, wingY + 4, 1, 1);
    ctx.fillRect(18, wingY + 4, 1, 1);
    // Lower trailing swallowtail wing tips
    ctx.fillStyle = '#59289e';
    ctx.fillRect(4, wingY + 11, 3, 3);
    ctx.fillRect(17, wingY + 11, 3, 3);

    // Velvet-Indigo Moth Body & Feathered Golden Antennae
    fillShadedEllipse(ctx, 12, 12, 3.0, 6.0, ['#120824', '#382163', '#7c5cba', '#dad0ff'], 0.14);
    ctx.fillStyle = '#ffe885';
    ctx.fillRect(8, 2, 3, 4);
    ctx.fillRect(13, 2, 3, 4);
    ctx.fillStyle = '#9ceeff';
    ctx.fillRect(11, 7, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.void_moth = [makeVoidMoth(0), makeVoidMoth(1), makeVoidMoth(2), makeVoidMoth(3)];

  // 14. SINGULARITY OBELISK / GRAVITY MONOLITH (Depth VII Weird Anchor — 34x38 Split Obsidian-Gold Obelisk, 4 frames)
  const makeGravityMonolith = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(34, 38);
    const ctx = c.getContext('2d')!;
    const inhale = frame === 2;
    const repel = frame === 3;
    const active = inhale || repel;
    const hover = frame === 1 ? -1 : 0;
    const split = repel ? 3 : inhale ? 2 : 0;

    // Lower Floating Inverted Obsidian Pyramid with Gold Cap
    ctx.fillStyle = '#161124';
    ctx.fillRect(11, 24 + split + hover, 12, 6);
    ctx.fillRect(13, 30 + split + hover, 8, 4);
    ctx.fillStyle = '#3b3057';
    ctx.fillRect(12, 25 + split + hover, 10, 4);
    ctx.fillStyle = '#e6b842';
    ctx.fillRect(11, 24 + split + hover, 12, 2);

    // Upper Floating Crowned Obsidian Pyramid with Vertical Gold Glyph
    ctx.fillStyle = '#161124';
    ctx.fillRect(13, 3 - split + hover, 8, 4);
    ctx.fillRect(11, 7 - split + hover, 12, 7);
    ctx.fillStyle = '#473a69';
    ctx.fillRect(12, 7 - split + hover, 10, 5);
    ctx.fillStyle = '#e6b842';
    ctx.fillRect(11, 12 - split + hover, 12, 2);
    ctx.fillRect(16, 5 - split + hover, 2, 6);
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(16, 6 - split + hover, 2, 2);

    // Floating Side Gold Gyro-Brackets expanding on Singularity Pulse!
    ctx.fillStyle = active ? '#fff5b8' : '#d9a136';
    ctx.fillRect(5 - split, 16 + hover, 3, 7);
    ctx.fillRect(26 + split, 16 + hover, 3, 7);

    // Spinning Violet-Gold Singularity Core suspended between Obelisk Halves!
    fillShadedEllipse(
      ctx,
      17,
      19 + hover,
      5.4 + (repel ? 1.8 : inhale ? 1.2 : 0),
      5.2 + (repel ? 1.8 : inhale ? 1.2 : 0),
      repel
        ? ['#a852ff', '#ffe885', '#fff8d6', '#ffffff']
        : inhale
          ? ['#6d1fd4', '#de7cff', '#fff2ab', '#ffffff']
          : ['#210745', '#7c2ee6', '#de99ff', '#fff8d6'],
      0.15,
    );

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.gravity_monolith = [
    makeGravityMonolith(0),
    makeGravityMonolith(1),
    makeGravityMonolith(2),
    makeGravityMonolith(3),
  ];

  // 15. OCULAR SERAPH-IMP / BLOOD CHERUB (Depth VIII Skirmisher — 24x24 Winged Crimson Eye-Angel, 4 frames)
  const makeBloodCherub = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(24, 24);
    const ctx = c.getContext('2d')!;
    const aiming = frame === 2;
    const lance = frame === 3;
    const flap = frame === 1 ? -2 : lance ? 2 : 1;

    // Crimson & Gold Feathered Seraph Wings
    ctx.fillStyle = '#851024';
    ctx.fillRect(1, 7 + flap, 6, 9);
    ctx.fillRect(17, 7 + flap, 6, 9);
    ctx.fillStyle = '#ff4762';
    ctx.fillRect(2, 7 + flap, 4, 5);
    ctx.fillRect(18, 7 + flap, 4, 5);
    ctx.fillStyle = '#ffe366';
    ctx.fillRect(1, 6 + flap, 5, 2);
    ctx.fillRect(18, 6 + flap, 5, 2);

    // Floating Golden Thorny Halo Crown
    ctx.fillStyle = '#ffe366';
    ctx.fillRect(7, 2, 10, 2);
    ctx.fillStyle = '#fff9d6';
    ctx.fillRect(9, 1, 6, 1);

    // Central Floating Crimson Ocular Sphere
    fillShadedEllipse(ctx, 12, 13, 5.8, 5.8, ['#470815', '#ba1c38', '#ff4762', '#ffc2cc'], 0.14);
    // Glowing Golden-White Cathedral Eye
    ctx.fillStyle = '#fff5f7';
    ctx.fillRect(8, 9, 8, 7);
    ctx.fillStyle = lance ? '#ffffff' : aiming ? '#ffe366' : '#ff2e4c';
    ctx.fillRect(9, 10, 6, 5);
    ctx.fillStyle = lance ? '#ffe366' : aiming ? '#ffffff' : '#120610';
    ctx.fillRect(11, 11, 2, 3);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.blood_cherub = [makeBloodCherub(0), makeBloodCherub(1), makeBloodCherub(2), makeBloodCherub(3)];

  // 16. DREAD EYE-COLOSSUS / ABYSSAL BEHOLDER HULK (Depth VIII Heavy Anchor — 38x38 Rogue Bone-Armored Elder Beholder, 4 frames)
  const makeAbyssalBeholderHulk = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(38, 38);
    const ctx = c.getContext('2d')!;
    const firing = frame === 2;
    const warded = frame === 3;
    const bob = frame === 1 ? -1 : 0;

    // 4 Thick Asymmetrical Armored Eyestalks (2 left, 2 right)
    const stalkCoords: [number, number, number, number, string][] = [
      [9, 12, 3, 5 + bob, '#ffe366'],
      [8, 19, 2, 15 - bob, '#cf80ff'],
      [28, 12, 33, 5 - bob, '#ff4757'],
      [29, 19, 34, 15 + bob, '#ffe366'],
    ];
    for (const [x1, y1, x2, y2, eyeCol] of stalkCoords) {
      ctx.fillStyle = '#471526';
      ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2) + 1, Math.abs(x2 - x1) + 2, 3);
      ctx.fillStyle = '#a32a42';
      ctx.fillRect(x2, y2, 4, 4);
      ctx.fillStyle = warded ? '#e6b3ff' : eyeCol;
      ctx.fillRect(x2 + 1, y2 + 1, 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x2 + 1, y2 + 1, 1, 1);
    }

    // Colossal Scarred Obsidian-Crimson Orb Hull
    fillShadedEllipse(
      ctx,
      19,
      20 + bob,
      12.2,
      11.6,
      warded ? ['#261042', '#6b2ca6', '#be73ff', '#f2deff'] : ['#210710', '#69162b', '#ba2c49', '#ff7a94'],
      0.16,
    );

    // Heavy Ivory Bone-Armor Cheek Plates & Jagged Imperial Gold Crown!
    ctx.fillStyle = '#ded3bc';
    ctx.fillRect(7, 19 + bob, 5, 9);
    ctx.fillRect(26, 19 + bob, 5, 9);
    ctx.fillStyle = '#fff8e6';
    ctx.fillRect(8, 19 + bob, 2, 7);
    ctx.fillRect(28, 19 + bob, 2, 7);
    ctx.fillStyle = '#d9a136';
    ctx.fillRect(12, 6 + bob, 14, 3);
    ctx.fillRect(13, 3 + bob, 2, 5);
    ctx.fillRect(18, 2 + bob, 2, 6);
    ctx.fillRect(23, 3 + bob, 2, 5);
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(18, 2 + bob, 2, 2);

    // Massive Central Blazing Tyrant Eye!
    fillShadedEllipse(ctx, 19, 17 + bob, 6.2, 5.2, ['#ffe3d9', '#fff7f2', '#ffffff', '#ffffff'], 0.1);
    fillShadedEllipse(
      ctx,
      19,
      17 + bob,
      firing ? 4.4 : 3.6,
      firing ? 4.0 : 3.4,
      firing
        ? ['#ff384c', '#ff9438', '#ffe875', '#ffffff']
        : warded
          ? ['#4c1480', '#a34fe3', '#e3b3ff', '#ffffff']
          : ['#590814', '#cf1736', '#ff4757', '#ffccd5'],
      0.12,
    );
    ctx.fillStyle = firing ? '#ffffff' : '#0b0812';
    ctx.fillRect(18, 14 + bob, 2, 5);

    // Gaping Fanged Tyrant Maw beneath Eye!
    ctx.fillStyle = '#12040a';
    ctx.fillRect(12, 24 + bob, 14, 6);
    ctx.fillStyle = '#fffaf0';
    for (const tx of [13, 16, 19, 22]) {
      ctx.fillRect(tx, 24 + bob, 2, 2);
      ctx.fillRect(tx, 28 + bob, 2, 2);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.abyssal_beholder_hulk = [
    makeAbyssalBeholderHulk(0),
    makeAbyssalBeholderHulk(1),
    makeAbyssalBeholderHulk(2),
    makeAbyssalBeholderHulk(3),
  ];
}
