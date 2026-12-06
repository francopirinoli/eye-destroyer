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

  // 1. CRYPT SCARAB (Depth I Swarm — Bone Carapace Beetle, 20x18, 3 frames: skitter + curled bone shell)
  const makeCryptScarab = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(20, 18);
    const ctx = c.getContext('2d')!;
    if (frame === 2) {
      // Curled gleaming 1-hit deflecting bone shell!
      fillShadedEllipse(ctx, 10, 10, 6.5, 6.2, ['#4a4038', '#8f8270', '#d6cab4', '#fff9eb'], 0.14);
      ctx.fillStyle = '#5c5045';
      ctx.fillRect(6, 7, 8, 1);
      ctx.fillRect(5, 10, 10, 1);
      ctx.fillRect(6, 13, 8, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(8, 5, 4, 2);
      drawOutlineAroundOpaque(c);
      return c;
    }
    const legShift = frame === 1 ? 1 : -1;
    // 6 skittering bone legs
    ctx.fillStyle = '#857868';
    for (const ly of [7, 10, 13]) {
      ctx.fillRect(2, ly + legShift, 3, 1);
      ctx.fillRect(15, ly - legShift, 3, 1);
    }
    // Segmented ivory scarab carapace
    fillShadedEllipse(ctx, 10, 10, 5.8, 5.2, ['#4a3f36', '#8a7c6a', '#cfc3ad', '#f7efe0'], 0.14);
    ctx.fillStyle = '#4a3f36';
    ctx.fillRect(9, 6, 2, 8);
    // Tarnished gold rune stripe on shell
    ctx.fillStyle = '#e0ad42';
    ctx.fillRect(7, 8, 6, 2);
    // Mandibles & glowing crimson eyes
    ctx.fillStyle = '#efe5d1';
    ctx.fillRect(7, 3, 2, 3);
    ctx.fillRect(11, 3, 2, 3);
    ctx.fillStyle = '#ff384c';
    ctx.fillRect(7, 6, 2, 2);
    ctx.fillRect(11, 6, 2, 2);
    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.crypt_scarab = [makeCryptScarab(0), makeCryptScarab(1), makeCryptScarab(2)];

  // 2. BONE RELIQUARY HULK (Depth I Heavy Anchor — 30x30 Giant Rib-Cage Golem, 3 frames)
  const makeOssuaryHulk = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(30, 30);
    const ctx = c.getContext('2d')!;
    const slamming = frame === 2;
    const step = frame === 1 ? 1 : 0;

    // Thick bone pillar legs
    ctx.fillStyle = '#7a6e5d';
    ctx.fillRect(8, 22 + step, 5, 6 - step);
    ctx.fillRect(17, 22 + (1 - step), 5, 6 - (1 - step));
    ctx.fillStyle = '#d6cab4';
    ctx.fillRect(9, 22 + step, 3, 4);
    ctx.fillRect(18, 22 + (1 - step), 3, 4);

    // Massive Hulking Ribcage Torso housing glowing trapped souls!
    fillShadedEllipse(ctx, 15, 16, 9.5, 8.2, ['#4f463c', '#857968', '#c7baa3', '#f0e6d2'], 0.15);
    fillShadedEllipse(
      ctx,
      15,
      16,
      5.2,
      4.8,
      slamming ? ['#3b0d14', '#b82538', '#ff6e40', '#fff099'] : ['#142e24', '#2e8c68', '#73f5b4', '#e0ffef'],
      0.16,
    );
    // Horizontal bone rib-bars straddling trapped soul core
    ctx.fillStyle = '#ede3cf';
    for (const ry of [12, 16, 20]) {
      ctx.fillRect(8, ry, 5, 2);
      ctx.fillRect(17, ry, 5, 2);
    }

    // Colossal Bone Club-Arms (raised high during slam telegraph!)
    const leftArmY = slamming ? 3 : 13 + step * 2;
    const rightArmY = slamming ? 3 : 15 - step * 2;
    fillShadedEllipse(ctx, 5, leftArmY + 4, 4.2, 5.2, ['#594f44', '#9c8f7b', '#dcd0ba', '#faf2e1'], 0.14);
    fillShadedEllipse(ctx, 25, rightArmY + 4, 4.2, 5.2, ['#594f44', '#9c8f7b', '#dcd0ba', '#faf2e1'], 0.14);

    // Reliquary Skull-Helm tucked between hunched shoulders
    fillShadedEllipse(ctx, 15, 7, 5.8, 5.0, ['#5e5449', '#a39682', '#e0d5bf', '#fff8eb'], 0.14);
    ctx.fillStyle = '#1c141c';
    ctx.fillRect(11, 6, 3, 3);
    ctx.fillRect(16, 6, 3, 3);
    ctx.fillStyle = slamming ? '#ffe066' : '#73f5b4';
    ctx.fillRect(12, 7, 2, 2);
    ctx.fillRect(17, 7, 2, 2);
    // Iron reliquary brow spikes
    ctx.fillStyle = '#b89448';
    ctx.fillRect(11, 2, 2, 3);
    ctx.fillRect(14, 1, 2, 4);
    ctx.fillRect(17, 2, 2, 3);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.ossuary_hulk = [makeOssuaryHulk(0), makeOssuaryHulk(1), makeOssuaryHulk(2)];

  // 3. CISTERN LEECH / TADPOLE (Depth II Swarm — 20x16 Amphibious Acid Hopper, 2 frames)
  const makeLeechTadpole = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(20, 16);
    const ctx = c.getContext('2d')!;
    const wag = frame === 1 ? 2 : -2;
    // Undulating translucent finned tail
    ctx.fillStyle = '#256b5e';
    ctx.fillRect(12, 8 + Math.round(wag * 0.5), 4, 3);
    ctx.fillStyle = '#5ee69c';
    ctx.fillRect(15, 7 + wag, 4, 3);
    // Glossy bulbous emerald body
    fillShadedEllipse(ctx, 8, 9, 5.8, 4.5, ['#133b38', '#227a66', '#56d993', '#c8ffdc'], 0.14);
    // Sucker-tooth maw on front
    ctx.fillStyle = '#1a0e24';
    ctx.fillRect(2, 7, 3, 4);
    ctx.fillStyle = '#f2ffe6';
    ctx.fillRect(2, 7, 1, 1);
    ctx.fillRect(2, 10, 1, 1);
    // Bright toxic-amber eyes
    ctx.fillStyle = '#ffe866';
    ctx.fillRect(6, 6, 2, 2);
    ctx.fillRect(9, 6, 2, 2);
    ctx.fillStyle = '#120b18';
    ctx.fillRect(6, 7, 1, 1);
    ctx.fillRect(9, 7, 1, 1);
    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.leech_tadpole = [makeLeechTadpole(0), makeLeechTadpole(1)];

  // 4. ABYSSAL GULPER / BLOATED TOAD (Depth II Weird Anchor — 30x28 Suction Swamp Horror, 3 frames)
  const makeBloatedToad = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(30, 28);
    const ctx = c.getContext('2d')!;
    const inhaling = frame === 2;
    const puff = frame === 1 ? 1 : 0;

    // Webbed swamp feet
    ctx.fillStyle = '#1d4d3a';
    ctx.fillRect(4, 22, 6, 4);
    ctx.fillRect(20, 22, 6, 4);
    ctx.fillStyle = '#47a872';
    ctx.fillRect(3, 24, 3, 2);
    ctx.fillRect(24, 24, 3, 2);

    // Massive warty bloated body
    fillShadedEllipse(ctx, 15, 16, 11.5 + puff * 0.6, 8.8 + puff * 0.5, ['#123328', '#256e4b', '#4ec26f', '#b4ff9e'], 0.15);
    // Warty emerald nodules across back
    ctx.fillStyle = '#20573d';
    ctx.fillRect(7, 10, 3, 2);
    ctx.fillRect(20, 10, 3, 2);
    ctx.fillStyle = '#99ff7a';
    ctx.fillRect(8, 10, 1, 1);
    ctx.fillRect(21, 10, 1, 1);

    // Glowing swollen gullet / WIDE GAPING INHALE MAW!
    if (inhaling) {
      fillShadedEllipse(ctx, 15, 16, 8.5, 6.2, ['#14081a', '#3d1036', '#7a1c4d', '#d94c7a'], 0.15);
      // Swirling emerald suction vortex inside throat + glistening tongue
      ctx.fillStyle = '#ff7da6';
      ctx.fillRect(12, 18, 6, 3);
      ctx.fillStyle = '#c8ff99';
      ctx.fillRect(10, 14, 2, 2);
      ctx.fillRect(18, 14, 2, 2);
      ctx.fillRect(14, 12, 2, 2);
    } else {
      fillShadedEllipse(ctx, 15, 19 + puff, 7.2, 4.2, ['#456e22', '#82bf30', '#c7f252', '#f7ffad'], 0.15);
      // Wide grimacing toad mouth seam
      ctx.fillStyle = '#12241c';
      ctx.fillRect(8, 15, 14, 2);
    }

    // Twin protruding golden hooded frog-eyes atop brow
    fillShadedEllipse(ctx, 9, 8, 3.8, 3.4, ['#173d2e', '#328258', '#68d984', '#c9ffba'], 0.14);
    fillShadedEllipse(ctx, 21, 8, 3.8, 3.4, ['#173d2e', '#328258', '#68d984', '#c9ffba'], 0.14);
    ctx.fillStyle = '#ffe552';
    ctx.fillRect(8, 7, 3, 3);
    ctx.fillRect(19, 7, 3, 3);
    ctx.fillStyle = '#140b18';
    ctx.fillRect(8, 8, 3, 1); // Horizontal amphibian pupil slit!
    ctx.fillRect(19, 8, 3, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.bloated_toad = [makeBloatedToad(0), makeBloatedToad(1), makeBloatedToad(2)];

  // 5. VIAL HOMUNCULUS (Depth III Swarm — 20x22 Volatile Glass-Bellied Imp, 3 frames)
  const makeHomunculus = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(20, 22);
    const ctx = c.getContext('2d')!;
    const volatile = frame === 2;
    const hop = frame === 1 ? -1 : 0;

    // Twitchy spindly legs
    ctx.fillStyle = '#384654';
    ctx.fillRect(6, 17 + hop, 2, 4);
    ctx.fillRect(12, 17 - hop, 2, 4);

    // Giant glowing glass flask-belly brimming with bubbling cyan-emerald fluid!
    fillShadedEllipse(
      ctx,
      10,
      13 + hop,
      6.0,
      5.5,
      volatile ? ['#2c8f8a', '#66ffe0', '#ccfff5', '#ffffff'] : ['#184a52', '#289e98', '#66f2cc', '#e0fff9'],
      0.16,
    );
    // Glass glint & brass harness collar
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(7, 10 + hop, 2, 3);
    ctx.fillStyle = '#c9933b';
    ctx.fillRect(6, 7 + hop, 8, 2);

    // Hunched manic imp head & cork stopper horns
    fillShadedEllipse(ctx, 10, 5 + hop, 4.4, 3.6, ['#273440', '#4c6273', '#7c9bb0', '#b8d4e6'], 0.14);
    ctx.fillStyle = '#a86b32';
    ctx.fillRect(8, 1 + hop, 4, 2); // Cork stopper!
    ctx.fillStyle = volatile ? '#ffffff' : '#7affeb';
    ctx.fillRect(7, 4 + hop, 2, 2);
    ctx.fillRect(11, 4 + hop, 2, 2);
    // Flailing claws
    ctx.fillStyle = '#5c7485';
    ctx.fillRect(2, 11 - hop, 3, 2);
    ctx.fillRect(15, 11 + hop, 3, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.homunculus = [makeHomunculus(0), makeHomunculus(1), makeHomunculus(2)];

  // 6. AETHER PYLON CONSTRUCT / TESLA COIL GOLEM (Depth III Weird Anchor — 30x32 Copper Coil Monolith, 3 frames)
  const makeTeslaCoilGolem = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(30, 32);
    const ctx = c.getContext('2d')!;
    const arcing = frame === 2;
    const hum = frame === 1 ? 1 : 0;

    // Heavy iron tripod treads
    ctx.fillStyle = '#2d3542';
    ctx.fillRect(7, 25, 5, 5);
    ctx.fillRect(18, 25, 5, 5);
    ctx.fillStyle = '#738296';
    ctx.fillRect(8, 26, 3, 3);
    ctx.fillRect(19, 26, 3, 3);

    // Armored hammered-copper chassis & iron shoulder struts
    fillShadedEllipse(ctx, 15, 21, 9.2, 7.2, ['#38261d', '#7d4a2b', '#c97e42', '#f2bd79'], 0.15);
    // Glowing cyan capacitor chest window
    fillShadedEllipse(
      ctx,
      15,
      21,
      4.2,
      3.8,
      arcing ? ['#196b99', '#5ce1ff', '#c9fbff', '#ffffff'] : ['#0d3652', '#268cbf', '#6ee8ff', '#dcfaff'],
      0.16,
    );
    // Dual copper coil rings stacked above chassis!
    for (const cy of [14, 10]) {
      ctx.fillStyle = '#7a4524';
      ctx.fillRect(7, cy, 16, 3);
      ctx.fillStyle = '#e09a52';
      ctx.fillRect(8, cy, 14, 2);
      ctx.fillStyle = arcing ? '#ffffff' : '#5ce1ff';
      ctx.fillRect(6, cy + 1, 2, 1);
      ctx.fillRect(22, cy + 1, 2, 1);
    }

    // Hovering Aether Plasma Orb atop copper spire!
    fillShadedEllipse(
      ctx,
      15,
      5 - hum,
      4.5 + (arcing ? 0.8 : 0),
      4.2 + (arcing ? 0.8 : 0),
      arcing ? ['#2998cc', '#78f0ff', '#e0feff', '#ffffff'] : ['#185e85', '#3ebfe8', '#99f3ff', '#ffffff'],
      0.15,
    );
    if (arcing) {
      // Crackling white-cyan lightning forks around crown!
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(4, 6, 4, 1);
      ctx.fillRect(22, 6, 4, 1);
      ctx.fillRect(6, 3, 2, 3);
      ctx.fillRect(22, 3, 2, 3);
      ctx.fillStyle = '#5ce1ff';
      ctx.fillRect(3, 8, 3, 1);
      ctx.fillRect(24, 8, 3, 1);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.tesla_coil_golem = [makeTeslaCoilGolem(0), makeTeslaCoilGolem(1), makeTeslaCoilGolem(2)];

  // 7. CINDER IMP (Depth IV Skirmisher — 20x20 Winged Volcanic Grenadier, 3 frames)
  const makeEmberImp = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(20, 20);
    const ctx = c.getContext('2d')!;
    const lobbing = frame === 2;
    const flap = frame === 1 ? -2 : 1;

    // Ragged ember-tipped bat wings
    ctx.fillStyle = '#40171d';
    ctx.fillRect(1, 7 + flap, 5, 5);
    ctx.fillRect(14, 7 + flap, 5, 5);
    ctx.fillStyle = '#ff6a1f';
    ctx.fillRect(1, 11 + flap, 3, 2);
    ctx.fillRect(16, 11 + flap, 3, 2);

    // Charred volcanic obsidian body & crimson chest glow
    fillShadedEllipse(ctx, 10, 12, 4.6, 5.0, ['#211217', '#541e22', '#9e3326', '#ff7733'], 0.14);
    // Pointed devil horns & glowing molten eyes
    ctx.fillStyle = '#291519';
    ctx.fillRect(6, 4, 2, 4);
    ctx.fillRect(12, 4, 2, 4);
    ctx.fillStyle = '#ffe566';
    ctx.fillRect(7, 9, 2, 2);
    ctx.fillRect(11, 9, 2, 2);
    ctx.fillStyle = '#ff9438';
    ctx.fillRect(8, 13, 4, 1);

    // Held blazing magma grenade overhead during telegraph!
    if (lobbing) {
      fillShadedEllipse(ctx, 10, 4, 3.4, 3.4, ['#992414', '#ff5e1f', '#ffb838', '#fffad1'], 0.15);
    }

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.ember_imp = [makeEmberImp(0), makeEmberImp(1), makeEmberImp(2)];

  // 8. MOLTEN ANVIL COLOSSUS / FORGE BEHEMOTH (Depth IV Heavy Anchor — 32x32 Iron Furnace Giant, 4 frames)
  const makeForgeBehemoth = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(32, 32);
    const ctx = c.getContext('2d')!;
    const charging = frame === 2;
    const cooling = frame === 3;
    const stomp = frame === 1 ? 1 : 0;

    // Twin furnace chimney stacks atop shoulders
    ctx.fillStyle = '#2e2930';
    ctx.fillRect(6, 3, 4, 7);
    ctx.fillRect(22, 3, 4, 7);
    ctx.fillStyle = cooling ? '#fff5c2' : '#ff7726';
    ctx.fillRect(7, 2, 2, 2);
    ctx.fillRect(23, 2, 2, 2);

    // Heavy iron piston legs
    ctx.fillStyle = '#242029';
    ctx.fillRect(8, 24 + stomp, 6, 6 - stomp);
    ctx.fillRect(18, 24 + (1 - stomp), 6, 6 - (1 - stomp));
    ctx.fillStyle = '#635d6b';
    ctx.fillRect(9, 25 + stomp, 4, 3);
    ctx.fillRect(19, 25 + (1 - stomp), 4, 3);

    // Massive dark iron furnace hull
    fillShadedEllipse(ctx, 16, 17, 11.2, 9.2, ['#1c1821', '#3b3542', '#665e6e', '#998fa3'], 0.15);

    // Giant iron hammer-fists
    fillShadedEllipse(
      ctx,
      4,
      18 - (charging ? 3 : stomp),
      4.2,
      5.5,
      charging ? ['#6e1d14', '#d9481e', '#ff9933', '#fff0a6'] : ['#241f29', '#4a4352', '#7d7487', '#b5acc2'],
      0.14,
    );
    fillShadedEllipse(
      ctx,
      28,
      18 - (charging ? 3 : 1 - stomp),
      4.2,
      5.5,
      charging ? ['#6e1d14', '#d9481e', '#ff9933', '#fff0a6'] : ['#241f29', '#4a4352', '#7d7487', '#b5acc2'],
      0.14,
    );

    // Chest Furnace Grate OR WIDE-OPEN GLOWING WHITE-HOT COOLING VENT WEAK-SPOT!
    if (cooling) {
      // Swung-open iron hatches framing blinding white-gold core!
      ctx.fillStyle = '#3b3542';
      ctx.fillRect(6, 13, 3, 9);
      ctx.fillRect(23, 13, 3, 9);
      fillShadedEllipse(ctx, 16, 18, 6.8, 5.4, ['#ff7726', '#ffcc33', '#fff6b8', '#ffffff'], 0.15);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(13, 15, 6, 5);
    } else {
      fillShadedEllipse(
        ctx,
        16,
        18,
        6.0,
        4.6,
        charging ? ['#8c1f14', '#ff591f', '#ffb838', '#fff5b8'] : ['#4a110c', '#b82e14', '#ff6e26', '#ffd266'],
        0.16,
      );
      // Heavy iron grate bars over furnace belly
      ctx.fillStyle = '#241f29';
      ctx.fillRect(12, 14, 2, 8);
      ctx.fillRect(15, 14, 2, 8);
      ctx.fillRect(18, 14, 2, 8);
    }

    // Horned Anvil-Helm & blazing molten visor slit!
    ctx.fillStyle = '#3b3542';
    ctx.fillRect(10, 6, 12, 6);
    ctx.fillStyle = '#7d7487';
    ctx.fillRect(8, 5, 16, 3); // Flat anvil-crown silhouette!
    ctx.fillStyle = cooling ? '#ffffff' : '#ffaa33';
    ctx.fillRect(12, 9, 8, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.forge_behemoth = [makeForgeBehemoth(0), makeForgeBehemoth(1), makeForgeBehemoth(2), makeForgeBehemoth(3)];

  // --- WAVE 2: DEPTHS V-VIII (4 SMALL/UTILITY + 4 LARGE/WEIRD ANCHORS) ---

  // 9. RIME WISP-SHARD / FROST MOTE (Depth V Ranged — 18x18 Floating Crystalline Diamond Sprite, 3 frames)
  const makeFrostMote = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(18, 18);
    const ctx = c.getContext('2d')!;
    const charging = frame === 2;
    const bob = frame === 1 ? -1 : 0;

    // Orbiting twin diamond wing-shards
    ctx.fillStyle = charging ? '#ffffff' : '#6ee6ff';
    ctx.fillRect(1, 7 + bob, 3, 4);
    ctx.fillRect(14, 7 - bob, 3, 4);
    ctx.fillStyle = '#c9fbff';
    ctx.fillRect(2, 6 + bob, 1, 2);
    ctx.fillRect(15, 6 - bob, 1, 2);

    // Tall faceted ice-crystal diamond core
    fillShadedEllipse(
      ctx,
      9,
      9 + bob,
      4.5,
      6.2,
      charging ? ['#2c8fc4', '#80f5ff', '#e0feff', '#ffffff'] : ['#184f78', '#3baee0', '#91f2ff', '#ffffff'],
      0.14,
    );
    // Crisp specular crystal spire points
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(8, 2 + bob, 2, 2);
    ctx.fillRect(8, 14 + bob, 2, 2);
    // Glowing frost-eye core
    ctx.fillStyle = charging ? '#ffe875' : '#102840';
    ctx.fillRect(8, 8 + bob, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(8, 8 + bob, 1, 1);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.frost_mote = [makeFrostMote(0), makeFrostMote(1), makeFrostMote(2)];

  // 10. PERMAFROST GOLEM / GLACIER MAMMOTH (Depth V Heavy Anchor — 32x30 Tusked Ice Mastodon, 3 frames)
  const makeGlacierMammoth = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(32, 30);
    const ctx = c.getContext('2d')!;
    const charging = frame === 2;
    const stomp = frame === 1 ? 1 : 0;

    // Thick frosted glacier pillar legs
    ctx.fillStyle = '#244e6e';
    ctx.fillRect(6, 22 + stomp, 6, 6 - stomp);
    ctx.fillRect(20, 22 + (1 - stomp), 6, 6 - (1 - stomp));
    ctx.fillStyle = '#7adcf2';
    ctx.fillRect(7, 23 + stomp, 4, 3);
    ctx.fillRect(21, 23 + (1 - stomp), 4, 3);

    // Hulking translucent glacier-ice torso & jagged crystalline back spines!
    fillShadedEllipse(
      ctx,
      16,
      15,
      12.2,
      8.8,
      charging ? ['#297aa6', '#66d9f5', '#c9faff', '#ffffff'] : ['#1a4566', '#388ebf', '#85e6fa', '#e8fdff'],
      0.15,
    );
    // Jagged ice crystals along shoulders & spine
    ctx.fillStyle = '#c9fbff';
    ctx.fillRect(9, 4, 3, 5);
    ctx.fillRect(14, 2, 4, 6);
    ctx.fillRect(20, 4, 3, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(15, 2, 2, 4);

    // Heavy armored brow + glowing icy eyes
    ctx.fillStyle = '#183652';
    ctx.fillRect(9, 12, 14, 4);
    ctx.fillStyle = charging ? '#fff280' : '#99f8ff';
    ctx.fillRect(11, 13, 3, 2);
    ctx.fillRect(18, 13, 3, 2);

    // Sweeping colossal curved Ivory-Ice Tusks!
    ctx.fillStyle = charging ? '#ffffff' : '#e6fbff';
    ctx.fillRect(3, 15, 5, 3);
    ctx.fillRect(2, 12, 3, 4);
    ctx.fillRect(24, 15, 5, 3);
    ctx.fillRect(27, 12, 3, 4);
    ctx.fillStyle = '#78dff5';
    ctx.fillRect(4, 17, 4, 2);
    ctx.fillRect(24, 17, 4, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.glacier_mammoth = [makeGlacierMammoth(0), makeGlacierMammoth(1), makeGlacierMammoth(2)];

  // 11. CORDYCEPS HOPPER / SPORE MITE (Depth VI Swarm — 18x16 Bioluminescent Fungal Flea, 2 frames)
  const makeSporeMite = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(18, 16);
    const ctx = c.getContext('2d')!;
    const hop = frame === 1 ? -2 : 0;

    // 4 springy hopping fungal legs
    ctx.fillStyle = '#4f2a5c';
    ctx.fillRect(3, 12, 3, 3);
    ctx.fillRect(12, 12, 3, 3);
    ctx.fillRect(5, 11 + hop, 2, 3);
    ctx.fillRect(11, 11 + hop, 2, 3);

    // Plump glowing violet-magenta mushroom-cap shell
    fillShadedEllipse(ctx, 9, 8 + hop, 6.2, 4.6, ['#3d1447', '#8c287d', '#e65cb8', '#ffc2ec'], 0.14);
    // Glowing chartreuse bioluminescent spots across cap!
    ctx.fillStyle = '#b8ff57';
    ctx.fillRect(5, 6 + hop, 2, 2);
    ctx.fillRect(11, 6 + hop, 2, 2);
    ctx.fillRect(8, 4 + hop, 2, 2);
    // Tiny fierce glowing eyes underneath rim
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6, 10 + hop, 2, 2);
    ctx.fillRect(10, 10 + hop, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.spore_mite = [makeSporeMite(0), makeSporeMite(1)];

  // 12. SPORE-MOTHER SAC / MYCELIAL BEHEMOTH (Depth VI Weird Anchor — 32x32 Hovering Bioluminescent Jellyfish, 3 frames)
  const makeMycelialBehemoth = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(32, 32);
    const ctx = c.getContext('2d')!;
    const pulsing = frame === 2;
    const sway = frame === 1 ? 1 : -1;

    // Dangling luminous spore-tendrils & egg sacs underneath cap
    for (const [tx, len] of [
      [8, 11],
      [13, 13],
      [18, 13],
      [23, 11],
    ]) {
      ctx.fillStyle = '#6e286b';
      ctx.fillRect(tx + sway, 17, 2, len);
      ctx.fillStyle = pulsing ? '#ffffff' : '#b8ff57';
      ctx.fillRect(tx + sway, 17 + len - 3, 2, 3);
    }

    // Glowing chartreuse spore-womb sac beneath umbrella!
    fillShadedEllipse(
      ctx,
      16,
      19,
      6.8,
      5.2,
      pulsing ? ['#59b828', '#a3ff57', '#e2ffad', '#ffffff'] : ['#2a5c22', '#52ad36', '#a3ff57', '#e6ffb8'],
      0.16,
    );

    // Towering domed violet-magenta fungal jellyfish umbrella!
    fillShadedEllipse(
      ctx,
      16,
      11,
      12.8 + (pulsing ? 1.0 : 0),
      8.0 + (pulsing ? 0.8 : 0),
      pulsing ? ['#6e1d63', '#c73ea3', '#ff80d5', '#ffe0f6'] : ['#2e113d', '#6e2378', '#bd47a8', '#ff99e0'],
      0.15,
    );
    // Glowing bioluminescent chartreuse spots ringing crown
    ctx.fillStyle = pulsing ? '#ffffff' : '#b8ff57';
    ctx.fillRect(7, 8, 3, 3);
    ctx.fillRect(14, 5, 4, 3);
    ctx.fillRect(22, 8, 3, 3);
    ctx.fillRect(11, 11, 2, 2);
    ctx.fillRect(19, 11, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.mycelial_behemoth = [makeMycelialBehemoth(0), makeMycelialBehemoth(1), makeMycelialBehemoth(2)];

  // 13. STARLIGHT MOTH / VOID MOTH (Depth VII Skirmisher — 20x18 Iridescent Cosmic Moth, 3 frames)
  const makeVoidMoth = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(20, 18);
    const ctx = c.getContext('2d')!;
    const wingY = frame === 1 ? 6 : 4;
    const flare = frame === 2;

    // Sweeping iridescent indigo-violet moth wings with gold crescent eye-spots!
    fillShadedEllipse(
      ctx,
      5,
      wingY + 4,
      4.5,
      5.2,
      flare ? ['#52248a', '#a85cff', '#f0b8ff', '#ffffff'] : ['#241247', '#5a2b9e', '#a866ff', '#e8c4ff'],
      0.14,
    );
    fillShadedEllipse(
      ctx,
      15,
      wingY + 4,
      4.5,
      5.2,
      flare ? ['#52248a', '#a85cff', '#f0b8ff', '#ffffff'] : ['#241247', '#5a2b9e', '#a866ff', '#e8c4ff'],
      0.14,
    );
    // Golden star-spots on wings
    ctx.fillStyle = '#ffe382';
    ctx.fillRect(4, wingY + 3, 2, 2);
    ctx.fillRect(14, wingY + 3, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(4, wingY + 3, 1, 1);
    ctx.fillRect(15, wingY + 3, 1, 1);

    // Central velvet-indigo moth body & golden antennae
    fillShadedEllipse(ctx, 10, 10, 2.6, 5.2, ['#140b29', '#3b2466', '#7b5cb8', '#d4c4ff'], 0.14);
    ctx.fillStyle = '#ffe382';
    ctx.fillRect(7, 2, 2, 3);
    ctx.fillRect(11, 2, 2, 3);
    ctx.fillStyle = '#9ce8ff';
    ctx.fillRect(9, 6, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.void_moth = [makeVoidMoth(0), makeVoidMoth(1), makeVoidMoth(2)];

  // 14. SINGULARITY OBELISK / GRAVITY MONOLITH (Depth VII Weird Anchor — 30x34 Split Obsidian-Gold Obelisk, 3 frames)
  const makeGravityMonolith = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(30, 34);
    const ctx = c.getContext('2d')!;
    const active = frame === 2;
    const hover = frame === 1 ? -1 : 0;
    const split = active ? 2 : 0;

    // Lower floating inverted obsidian pyramid
    ctx.fillStyle = '#191426';
    ctx.fillRect(10, 21 + split + hover, 10, 5);
    ctx.fillRect(12, 26 + split + hover, 6, 4);
    ctx.fillStyle = '#3c3257';
    ctx.fillRect(11, 22 + split + hover, 8, 3);
    ctx.fillStyle = '#e0b341';
    ctx.fillRect(10, 21 + split + hover, 10, 2);

    // Upper floating crowned obsidian pyramid
    ctx.fillStyle = '#191426';
    ctx.fillRect(12, 3 - split + hover, 6, 4);
    ctx.fillRect(10, 7 - split + hover, 10, 6);
    ctx.fillStyle = '#473b66';
    ctx.fillRect(11, 7 - split + hover, 8, 4);
    ctx.fillStyle = '#e0b341';
    ctx.fillRect(10, 11 - split + hover, 10, 2);
    ctx.fillRect(14, 5 - split + hover, 2, 5); // Gold glyph!

    // Floating side gold gyro-brackets
    ctx.fillStyle = active ? '#fff0a6' : '#d49d35';
    ctx.fillRect(5 - split, 14 + hover, 3, 6);
    ctx.fillRect(22 + split, 14 + hover, 3, 6);

    // Spinning violet-gold Singularity Core suspended between obelisk halves!
    fillShadedEllipse(
      ctx,
      15,
      17 + hover,
      4.8 + (active ? 1.2 : 0),
      4.6 + (active ? 1.2 : 0),
      active ? ['#6d1fd4', '#d978ff', '#fff0a6', '#ffffff'] : ['#24094a', '#7c2ee6', '#d996ff', '#fff5cc'],
      0.15,
    );

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.gravity_monolith = [makeGravityMonolith(0), makeGravityMonolith(1), makeGravityMonolith(2)];

  // 15. OCULAR SERAPH-IMP / BLOOD CHERUB (Depth VIII Skirmisher — 20x20 Winged Crimson Eye-Angel, 3 frames)
  const makeBloodCherub = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(20, 20);
    const ctx = c.getContext('2d')!;
    const aiming = frame === 2;
    const flap = frame === 1 ? -2 : 1;

    // Crimson & gold feathered seraph wings
    ctx.fillStyle = '#8c1428';
    ctx.fillRect(1, 6 + flap, 5, 7);
    ctx.fillRect(14, 6 + flap, 5, 7);
    ctx.fillStyle = '#ff4762';
    ctx.fillRect(2, 6 + flap, 3, 4);
    ctx.fillRect(15, 6 + flap, 3, 4);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(1, 5 + flap, 4, 2);
    ctx.fillRect(15, 5 + flap, 4, 2);

    // Golden thorny halo crown
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(6, 2, 8, 2);
    ctx.fillStyle = '#fff9d6';
    ctx.fillRect(8, 1, 4, 1);

    // Central floating crimson ocular sphere
    fillShadedEllipse(ctx, 10, 11, 5.0, 5.0, ['#4d0a18', '#b81d38', '#ff4762', '#ffbac6'], 0.14);
    // Glowing golden-white cathedral eye
    ctx.fillStyle = '#fff5f7';
    ctx.fillRect(7, 8, 6, 6);
    ctx.fillStyle = aiming ? '#ffe066' : '#ff2e4c';
    ctx.fillRect(8, 9, 4, 4);
    ctx.fillStyle = aiming ? '#ffffff' : '#140812';
    ctx.fillRect(9, 10, 2, 2);

    drawOutlineAroundOpaque(c);
    return c;
  };
  regular.blood_cherub = [makeBloodCherub(0), makeBloodCherub(1), makeBloodCherub(2)];

  // 16. DREAD EYE-COLOSSUS / ABYSSAL BEHOLDER HULK (Depth VIII Heavy Anchor — 34x34 Rogue Bone-Armored Elder Beholder, 4 frames)
  const makeAbyssalBeholderHulk = (frame: number): HTMLCanvasElement => {
    const c = makeCanvas(34, 34);
    const ctx = c.getContext('2d')!;
    const firing = frame === 2;
    const warded = frame === 3;
    const bob = frame === 1 ? -1 : 0;

    // 4 Thick Asymmetrical Armored Eyestalks (2 left, 2 right)
    const stalkCoords: [number, number, number, number, string][] = [
      [8, 11, 3, 5 + bob, '#ffe066'],
      [7, 17, 2, 13 - bob, '#c77dff'],
      [25, 11, 29, 5 - bob, '#ff4757'],
      [26, 17, 30, 13 + bob, '#ffe066'],
    ];
    for (const [x1, y1, x2, y2, eyeCol] of stalkCoords) {
      ctx.fillStyle = '#4a1829';
      ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2) + 1, Math.abs(x2 - x1) + 2, 3);
      ctx.fillStyle = '#9c2c42';
      ctx.fillRect(x2, y2, 3, 3);
      ctx.fillStyle = warded ? '#e0a8ff' : eyeCol;
      ctx.fillRect(x2 + 1, y2 + 1, 2, 2);
    }

    // Colossal scarred obsidian-crimson orb hull
    fillShadedEllipse(
      ctx,
      17,
      18 + bob,
      10.8,
      10.5,
      warded ? ['#2b1447', '#6a2ea3', '#b86eff', '#edd6ff'] : ['#240912', '#66182c', '#b32d48', '#ff758f'],
      0.15,
    );

    // Heavy Ivory Bone-Armor Cheek Plates & Jagged Imperial Iron Crown!
    ctx.fillStyle = '#d9ceb8';
    ctx.fillRect(7, 17 + bob, 4, 8);
    ctx.fillRect(23, 17 + bob, 4, 8);
    ctx.fillStyle = '#fff5e0';
    ctx.fillRect(8, 17 + bob, 2, 6);
    ctx.fillRect(24, 17 + bob, 2, 6);
    // Tarnished-gold jagged tyrant crown
    ctx.fillStyle = '#d49d35';
    ctx.fillRect(11, 5 + bob, 12, 3);
    ctx.fillRect(12, 3 + bob, 2, 4);
    ctx.fillRect(16, 2 + bob, 2, 5);
    ctx.fillRect(20, 3 + bob, 2, 4);

    // Massive Central Blazing Tyrant Eye!
    fillShadedEllipse(ctx, 17, 15 + bob, 5.5, 4.6, ['#ffe0d6', '#fff5f0', '#ffffff', '#ffffff'], 0.1);
    fillShadedEllipse(
      ctx,
      17,
      15 + bob,
      firing ? 3.8 : 3.2,
      firing ? 3.5 : 3.0,
      firing ? ['#ff384c', '#ff9438', '#ffe875', '#ffffff'] : warded ? ['#4c1480', '#9d4edd', '#e0aaff', '#ffffff'] : ['#590a16', '#c91835', '#ff4757', '#ffccd5'],
      0.12,
    );
    ctx.fillStyle = firing ? '#ffffff' : '#0b0812';
    ctx.fillRect(16, 13 + bob, 2, 4);

    // Gaping Fanged Tyrant Maw beneath eye!
    ctx.fillStyle = '#14050c';
    ctx.fillRect(11, 22 + bob, 12, 5);
    ctx.fillStyle = '#fffaf0';
    for (const tx of [12, 15, 18, 21]) {
      ctx.fillRect(tx, 22 + bob, 2, 2);
      ctx.fillRect(tx, 25 + bob, 2, 2);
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
