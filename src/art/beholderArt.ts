import { CENTRAL_LENSES } from '../content/eyes';
import { BeholderVariantId, CentralLensId, EyeId, PlayerState } from '../game/types';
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

function drawOutline(c: HTMLCanvasElement): void {
  const w = c.width;
  const h = c.height;
  const ctx = c.getContext('2d')!;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = d[i * 4 + 3] > 20 ? 1 : 0;
  ctx.fillStyle = INK;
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

export interface VariantVisualPalette {
  skin: [string, string, string, string, string]; // abyss, dark, mid, light, rim
  stalkDark: string;
  stalkMid: string;
  stalkHighlight: string;
  budFill: string;
  budHighlight: string;
  lidDark: string;
  lidLight: string;
  ambientColor: string;
  mawInner: string;
  tongueDark: string;
  tongueBright: string;
  fangBright: string;
  fangShade: string;
}

export const VARIANT_VISUALS: Record<BeholderVariantId, VariantVisualPalette> = {
  oculus: {
    skin: ['#1a2436', '#2b3b54', '#435b78', '#6785a3', '#97b5cc'],
    stalkDark: '#2a3a52',
    stalkMid: '#465f7d',
    stalkHighlight: '#7e9eba',
    budFill: '#4e425e',
    budHighlight: '#7c6b8f',
    lidDark: '#384d66',
    lidLight: '#587594',
    ambientColor: '#f5b33d',
    mawInner: '#38101c',
    tongueDark: '#a82c3f',
    tongueBright: '#eb6779',
    fangBright: '#faf3e3',
    fangShade: '#d4c9b2',
  },
  cindermaw: {
    skin: ['#170e12', '#2c191c', '#4c2824', '#783e2f', '#b35c3b'],
    stalkDark: '#291517',
    stalkMid: '#4f2822',
    stalkHighlight: '#ff7b33',
    budFill: '#4a231c',
    budHighlight: '#ff9642',
    lidDark: '#33191b',
    lidLight: '#633128',
    ambientColor: '#ff6629',
    mawInner: '#4a1208',
    tongueDark: '#e04214',
    tongueBright: '#ffbd38',
    fangBright: '#ffe8bd',
    fangShade: '#c48f60',
  },
  oracle: {
    skin: ['#0d211f', '#183b36', '#285e53', '#468c7a', '#82c9b2'],
    stalkDark: '#163631',
    stalkMid: '#2a6357',
    stalkHighlight: '#80e0be',
    budFill: '#244d46',
    budHighlight: '#78d9b5',
    lidDark: '#1f4a42',
    lidLight: '#3f7d6e',
    ambientColor: '#66e0a3',
    mawInner: '#132422',
    tongueDark: '#2a7562',
    tongueBright: '#6be3b5',
    fangBright: '#f0ead6',
    fangShade: '#b2b8a3',
  },
  prism_weaver: {
    skin: ['#131b38', '#203869', '#3564a3', '#6da9e3', '#c7f2ff'],
    stalkDark: '#1e3566',
    stalkMid: '#3c77bd',
    stalkHighlight: '#d1f7ff',
    budFill: '#2e5994',
    budHighlight: '#a8ecff',
    lidDark: '#254378',
    lidLight: '#65a8e0',
    ambientColor: '#7ce8ff',
    mawInner: '#0d1530',
    tongueDark: '#5b42a6',
    tongueBright: '#9beeff',
    fangBright: '#e8fcff',
    fangShade: '#8ec5e8',
  },
  specter: {
    skin: ['#1d142e', '#3a2b57', '#67558c', '#a798c7', '#ede6fa'],
    stalkDark: '#31234d',
    stalkMid: '#685294',
    stalkHighlight: '#e3ccff',
    budFill: '#4f3d73',
    budHighlight: '#cfb5f5',
    lidDark: '#362752',
    lidLight: '#7b68a3',
    ambientColor: '#d28aff',
    mawInner: '#140826',
    tongueDark: '#692ea8',
    tongueBright: '#cc7aff',
    fangBright: '#f5f0ff',
    fangShade: '#b4a5cf',
  },
  chronarch: {
    skin: ['#1f140b', '#402c17', '#78562b', '#ba8f47', '#ffe69e'],
    stalkDark: '#3b2916',
    stalkMid: '#8c6732',
    stalkHighlight: '#5ee6d0',
    budFill: '#543c20',
    budHighlight: '#ffe07d',
    lidDark: '#4d351c',
    lidLight: '#9e7538',
    ambientColor: '#5ee6d0',
    mawInner: '#08181c',
    tongueDark: '#1b7a73',
    tongueBright: '#5ee6d0',
    fangBright: '#f5e7c4',
    fangShade: '#9e8452',
  },
  mimic_maw: {
    skin: ['#261209', '#4a2410', '#733b19', '#a65a26', '#ffd966'],
    stalkDark: '#4d2712',
    stalkMid: '#945b1e',
    stalkHighlight: '#ffe880',
    budFill: '#693c14',
    budHighlight: '#ffd54f',
    lidDark: '#5e3214',
    lidLight: '#cfa036',
    ambientColor: '#ffd54f',
    mawInner: '#360914',
    tongueDark: '#b81d38',
    tongueBright: '#ff637d',
    fangBright: '#fff4a8',
    fangShade: '#d9a42e',
  },
  mycelia: {
    skin: ['#1c0f24', '#381e47', '#59336e', '#8c5ca3', '#d4ff66'],
    stalkDark: '#2e1a3d',
    stalkMid: '#5a3a70',
    stalkHighlight: '#b8ff57',
    budFill: '#452859',
    budHighlight: '#f580d8',
    lidDark: '#3d204d',
    lidLight: '#98f03e',
    ambientColor: '#b8ff57',
    mawInner: '#1a0c21',
    tongueDark: '#9e2b77',
    tongueBright: '#f580d8',
    fangBright: '#e8ffc2',
    fangShade: '#8abf54',
  },
  unblinking: {
    skin: ['#090717', '#191433', '#31265c', '#6a53a8', '#ffe896'],
    stalkDark: '#241c45',
    stalkMid: '#5b478f',
    stalkHighlight: '#ffe896',
    budFill: '#3b2e66',
    budHighlight: '#fff4bd',
    lidDark: '#2e2452',
    lidLight: '#e8b948',
    ambientColor: '#ffe382',
    mawInner: '#060412',
    tongueDark: '#5e3ba8',
    tongueBright: '#ffe896',
    fangBright: '#fff9d6',
    fangShade: '#cfa03c',
  },
};

const ALL_VARIANTS: BeholderVariantId[] = [
  'oculus',
  'cindermaw',
  'oracle',
  'prism_weaver',
  'specter',
  'chronarch',
  'mimic_maw',
  'mycelia',
  'unblinking',
];

export type BeholderMoodSet = {
  idle: HTMLCanvasElement;
  firing: HTMLCanvasElement;
  roar: HTMLCanvasElement;
  wince: HTMLCanvasElement;
};

export interface BeholderArtBank {
  // Default classic Oculus 4-mood bodies (backwards alias)
  bodies: BeholderMoodSet;
  // Bespoke visually distinct 4-mood 34x34 bodies for every Beholder lineage
  bodiesByVariant: Record<BeholderVariantId, BeholderMoodSet>;
  // Compact jewel-like 9x9 recessed eye-cups for the 8 tentacle tips
  eyeCups: Record<EyeId, HTMLCanvasElement>;
  // Closed eyelid cup for natural staggered stalk blinking
  eyeCupClosed: HTMLCanvasElement;
  eyeCupClosedByVariant: Record<BeholderVariantId, HTMLCanvasElement>;
}

function buildMimicChestBody(mood: 'idle' | 'firing' | 'roar' | 'wince'): HTMLCanvasElement {
  const c = makeCanvas(34, 34);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const woodBright = '#a66238';
  const woodLight = '#8c4e2a';
  const woodMid = '#6b381e';
  const woodDark = '#472212';
  const woodAbyss = '#2b130a';
  const goldHi = '#fff5b8';
  const goldBright = '#ffd959';
  const goldMid = '#cfa030';
  const goldDark = '#7d5212';

  const lidY = mood === 'roar' ? 1 : mood === 'firing' ? 1 : 2;
  const baseY = mood === 'roar' ? 24 : mood === 'firing' ? 23 : mood === 'wince' ? 21 : 22;

  // 1. Gaping Cavernous Dark-Crimson Mimic Interior between Raised Lid & Chest Box
  ctx.fillStyle = '#14040a';
  ctx.fillRect(4, lidY + 5, 26, baseY - lidY - 3);
  ctx.fillStyle = '#290712';
  ctx.fillRect(6, lidY + 6, 22, Math.max(2, baseY - lidY - 5));
  // Shadowed mahogany inner chest sidewalls & iron corner hinges
  ctx.fillStyle = woodDark;
  ctx.fillRect(3, lidY + 6, 2, baseY - lidY - 5);
  ctx.fillRect(29, lidY + 6, 2, baseY - lidY - 5);
  ctx.fillStyle = woodAbyss;
  ctx.fillRect(4, lidY + 7, 1, baseY - lidY - 7);
  ctx.fillRect(29, lidY + 7, 1, baseY - lidY - 7);

  // Gleaming hoarded gold coins & ruby gems tucked inside the chest corners!
  ctx.fillStyle = goldMid;
  ctx.fillRect(5, baseY - 4, 3, 3);
  ctx.fillRect(26, baseY - 4, 3, 3);
  ctx.fillStyle = goldBright;
  ctx.fillRect(5, baseY - 4, 2, 2);
  ctx.fillRect(26, baseY - 3, 2, 2);
  ctx.fillStyle = '#ff3852';
  ctx.fillRect(7, baseY - 3, 2, 2);
  ctx.fillStyle = goldHi;
  ctx.fillRect(5, baseY - 4, 1, 1);
  ctx.fillRect(27, baseY - 3, 1, 1);

  // 2. Arched Domed Wooden Treasure-Chest Lid (Raised open overhead!)
  ctx.fillStyle = woodBright;
  ctx.fillRect(6, lidY, 22, 1);
  ctx.fillStyle = woodLight;
  ctx.fillRect(4, lidY + 1, 26, 2);
  ctx.fillStyle = woodMid;
  ctx.fillRect(3, lidY + 3, 28, 3);
  // Horizontal oak plank groove & shadowed lip
  ctx.fillStyle = woodDark;
  ctx.fillRect(3, lidY + 3, 28, 1);
  ctx.fillRect(3, lidY + 5, 28, 1);
  // Gilded upper lid lip trim
  ctx.fillStyle = goldMid;
  ctx.fillRect(3, lidY + 6, 28, 1);
  ctx.fillStyle = goldHi;
  ctx.fillRect(5, lidY + 6, 24, 1);

  // Twin thick riveted forged-gold vertical straps arching over the domed chest lid!
  for (const bx of [6, 25]) {
    ctx.fillStyle = goldDark;
    ctx.fillRect(bx, lidY, 3, 7);
    ctx.fillStyle = goldMid;
    ctx.fillRect(bx, lidY, 2, 7);
    ctx.fillStyle = goldBright;
    ctx.fillRect(bx, lidY, 2, 3);
    ctx.fillStyle = goldHi;
    ctx.fillRect(bx, lidY, 1, 2);
    // Dark metal rivets on straps
    ctx.fillStyle = INK;
    ctx.fillRect(bx + 1, lidY + 2, 1, 1);
    ctx.fillRect(bx + 1, lidY + 5, 1, 1);
  }
  // Ornate gilded corner edge brackets on lid
  for (const cx of [3, 29]) {
    ctx.fillStyle = goldDark;
    ctx.fillRect(cx, lidY + 2, 2, 5);
    ctx.fillStyle = goldMid;
    ctx.fillRect(cx, lidY + 2, 1, 4);
    ctx.fillStyle = goldHi;
    ctx.fillRect(cx, lidY + 2, 1, 1);
  }
  // Royal gilded clasp & ruby crest atop the center of the chest lid
  ctx.fillStyle = goldDark;
  ctx.fillRect(14, lidY, 6, 4);
  ctx.fillStyle = goldBright;
  ctx.fillRect(15, lidY, 4, 3);
  ctx.fillStyle = '#e02844';
  ctx.fillRect(16, lidY + 1, 2, 2);
  ctx.fillStyle = goldHi;
  ctx.fillRect(16, lidY + 1, 1, 1);

  // 3. Upper Jagged Razor Mimic Fangs hanging beneath lid flanks (framing the BIG Central Eye!)
  const upperFangY = lidY + 7;
  for (const fx of [5, 8, 24, 27]) {
    ctx.fillStyle = '#fff8dc';
    ctx.fillRect(fx, upperFangY, 2, mood === 'roar' ? 3 : 2);
    ctx.fillStyle = '#d4b87a';
    ctx.fillRect(fx + 1, upperFangY + 1, 1, mood === 'roar' ? 2 : 1);
  }

  // 4. Expressive Mimic Maw: Lashing Crimson Tongue + Jagged Lower Ivory-Gold Fangs!
  if (mood === 'firing') {
    ctx.fillStyle = '#9e1932';
    ctx.fillRect(13, 19, 8, 5);
    ctx.fillStyle = '#eb4667';
    ctx.fillRect(14, 20, 6, 3);
    ctx.fillStyle = '#ff99ad';
    ctx.fillRect(15, 20, 2, 1);
  } else if (mood === 'roar') {
    ctx.fillStyle = '#8a142a';
    ctx.fillRect(12, 18, 10, 7);
    ctx.fillStyle = '#e8385b';
    ctx.fillRect(13, 19, 8, 5);
    ctx.fillStyle = '#ff8fa6';
    ctx.fillRect(14, 20, 3, 2);
    ctx.fillRect(18, 21, 2, 2);
  }

  // 5. Sturdy Lower Wooden Treasure-Chest Box (baseY .. 31)
  const boxH = Math.max(7, 32 - baseY);
  ctx.fillStyle = woodDark;
  ctx.fillRect(3, baseY, 28, boxH);
  ctx.fillStyle = woodMid;
  ctx.fillRect(4, baseY + 1, 26, boxH - 2);
  ctx.fillStyle = woodLight;
  ctx.fillRect(5, baseY + 1, 24, 2);
  // Horizontal oak plank seam + deep bottom shadow
  ctx.fillStyle = woodAbyss;
  if (baseY + 4 < 31) ctx.fillRect(4, baseY + 4, 26, 1);
  ctx.fillRect(3, 31, 28, 1);

  // Gilded horizontal chest lip along top of lower box
  ctx.fillStyle = goldDark;
  ctx.fillRect(3, baseY, 28, 1);
  ctx.fillStyle = goldBright;
  ctx.fillRect(4, baseY, 26, 1);

  // Matching twin forged-gold vertical straps & bottom corner caps on chest box!
  for (const bx of [6, 25]) {
    ctx.fillStyle = goldDark;
    ctx.fillRect(bx, baseY, 3, boxH);
    ctx.fillStyle = goldMid;
    ctx.fillRect(bx, baseY, 2, boxH - 1);
    ctx.fillStyle = goldBright;
    ctx.fillRect(bx, baseY, 1, Math.min(4, boxH - 1));
    ctx.fillStyle = INK;
    ctx.fillRect(bx + 1, Math.min(30, baseY + 3), 1, 1);
  }
  for (const cx of [3, 29]) {
    ctx.fillStyle = goldDark;
    ctx.fillRect(cx, baseY, 2, boxH);
    ctx.fillStyle = goldMid;
    ctx.fillRect(cx, baseY + 1, 1, boxH - 2);
    ctx.fillStyle = goldHi;
    ctx.fillRect(cx, baseY + 1, 1, 2);
  }

  // Lower Row of Sharp Ivory Mimic Fangs biting up from the chest rim!
  const lowerFangs = mood === 'wince' ? [6, 9, 12, 16, 20, 23, 26] : [6, 9, 13, 19, 23, 26];
  const fangH = mood === 'roar' ? 3 : 2;
  for (const fx of lowerFangs) {
    ctx.fillStyle = INK;
    ctx.fillRect(fx - 1, baseY - fangH - 1, 4, fangH + 1);
    ctx.fillStyle = '#fff8dc';
    ctx.fillRect(fx, baseY - fangH, 2, fangH);
    ctx.fillStyle = '#d4b87a';
    ctx.fillRect(fx + 1, baseY - fangH + 1, 1, Math.max(1, fangH - 1));
  }

  // Prominent Sculpted Gold Padlock & Keyhole Plate centered on front chest wall!
  const lockY = Math.min(25, baseY + 1);
  ctx.fillStyle = INK;
  ctx.fillRect(13, lockY - 1, 8, 7);
  ctx.fillStyle = goldDark;
  ctx.fillRect(14, lockY, 6, 5);
  ctx.fillStyle = goldBright;
  ctx.fillRect(14, lockY, 5, 4);
  ctx.fillStyle = goldHi;
  ctx.fillRect(14, lockY, 4, 1);
  // Crisp dark keyhole slot dead-center
  ctx.fillStyle = INK;
  ctx.fillRect(16, lockY + 1, 2, 2);
  ctx.fillRect(16, lockY + 3, 2, 2);
  ctx.fillStyle = '#ff3852';
  ctx.fillRect(16, lockY + 1, 1, 1);

  // If roaring/firing, let the crimson tongue tip spill playfully over the very top of the lock lip!
  if (mood === 'roar') {
    ctx.fillStyle = '#e8385b';
    ctx.fillRect(15, baseY - 1, 4, 2);
    ctx.fillStyle = '#ff99ad';
    ctx.fillRect(16, baseY - 1, 2, 1);
  }

  // Subtle recessed dark halo behind the BIG Central Mimic Eye (drawn live at eyeCx=17, eyeCy=13)
  ctx.fillStyle = INK;
  ctx.fillRect(9, 8, 16, 11);
  ctx.fillRect(8, 9, 18, 9);

  drawOutline(c);
  return c;
}

function buildBeholderBody(
  variantId: BeholderVariantId,
  mood: 'idle' | 'firing' | 'roar' | 'wince',
): HTMLCanvasElement {
  if (variantId === 'mimic_maw') {
    return buildMimicChestBody(mood);
  }
  const W = 34;
  const H = 34;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const vis = VARIANT_VISUALS[variantId];
  const [cAbyss, cDark, cMid, cLight, cRim] = vis.skin;
  const cx = 17;
  const cy = variantId === 'specter' ? 15.2 : 16.5;
  const rx = variantId === 'prism_weaver' ? 13.0 : variantId === 'specter' ? 12.6 : 13.6;
  const ry = variantId === 'prism_weaver' ? 12.6 : variantId === 'specter' ? 12.0 : 13.2;

  // 1. Sculpted Variant-Specific Silhouette & Shading
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      const dx = x - cx;
      const dy = y - cy;
      let inside = false;
      let distSq = 0;

      if (variantId === 'prism_weaver') {
        // Sharp octagonal crystal/gem silhouette!
        const adx = Math.abs(dx) / rx;
        const ady = Math.abs(dy) / ry;
        const oct = Math.max(adx, ady, (adx + ady) * 0.72);
        inside = oct <= 1.0;
        distSq = oct * oct;
      } else if (variantId === 'specter') {
        // Gaunt floating skull cranium tapering into wispy phantom tail!
        const lowerPinch = dy > 4 ? 1 - Math.min(0.45, (dy - 4) * 0.042) : 1;
        const nx = dx / (rx * lowerPinch);
        const ny = dy / ry;
        distSq = nx * nx + ny * ny;
        inside = distSq <= 1.0 && dy < 11.5;
      } else if (variantId === 'chronarch') {
        // Precision circular forged brass astrolabe chassis with 8 notched gear-teeth around perimeter!
        const ang = Math.atan2(dy, dx);
        const gearTooth = Math.cos(ang * 8) > 0.58 ? 1.55 : -0.35;
        const nx = dx / (12.4 + gearTooth);
        const ny = dy / (12.2 + gearTooth);
        distSq = nx * nx + ny * ny;
        inside = distSq <= 1.0;
      } else if (variantId === 'mycelia') {
        // Iconic wide umbrella mushroom-cap dome overhanging a narrower asymmetrical fungal stalk-body!
        if (dy < -1.5) {
          const capNx = dx / 15.2;
          const capNy = (dy + 3.2) / 10.2;
          distSq = capNx * capNx + capNy * capNy;
          inside = distSq <= 1.0 && dy < 0.2;
        } else {
          const asym = Math.sin(dy * 0.65) * 0.85;
          const bodyNx = (dx - asym * 0.4) / 11.4;
          const bodyNy = (dy - 1.5) / 11.2;
          distSq = bodyNx * bodyNx + bodyNy * bodyNy;
          inside = distSq <= 1.0;
        }
      } else if (variantId === 'unblinking') {
        // Biblical Ophanim: floating dark cosmic core framed inside a concentric notched golden-obsidian halo ring!
        const r = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        const ringNotch = Math.cos(ang * 8) > 0.65 ? 1.1 : 0;
        const inCore = r <= 9.2;
        const inHalo = r >= 11.4 && r <= 13.6 + ringNotch;
        inside = inCore || inHalo;
        distSq = (r / 14.2) * (r / 14.2);
      } else {
        const ang = Math.atan2(dy, dx);
        const bump =
          variantId === 'cindermaw'
            ? Math.cos(ang * 5) * 0.72 + (dy > 6 ? Math.sin(dx * 0.9) * 0.75 : 0)
            : variantId === 'oracle'
              ? Math.cos(ang * 4) * 0.35
              : Math.cos(ang * 6) * 0.45 + (dy > 7 ? Math.sin(dx * 0.7) * 0.65 : 0);
        const nx = dx / (rx + bump);
        const ny = dy / (ry + bump);
        distSq = nx * nx + ny * ny;
        inside = distSq <= 1.0;
      }

      if (!inside) continue;

      const nx = dx / rx;
      const ny = dy / ry;
      let lit = -nx * 0.52 - ny * 0.62 + (1 - Math.min(1, distSq)) * 0.45;

      // Prism-Weaver gets crisp geometric crystal plane facets; Chronarch gets brushed metallic brass plates!
      if (variantId === 'prism_weaver') {
        const facetBand = Math.floor((x - y + 34) / 7) % 3;
        lit += facetBand === 0 ? 0.24 : facetBand === 1 ? -0.05 : -0.22;
        if (lit > 0.62) ctx.fillStyle = cRim;
        else if (lit > 0.32) ctx.fillStyle = cLight;
        else if (lit > -0.04) ctx.fillStyle = cMid;
        else if (lit > -0.34) ctx.fillStyle = cDark;
        else ctx.fillStyle = cAbyss;
      } else if (variantId === 'chronarch') {
        const ringBand = Math.abs(Math.hypot(dx, dy) - 10.6) < 0.9;
        if (ringBand) {
          ctx.fillStyle = cAbyss;
        } else {
          const sheen = Math.abs(nx + ny * 0.5) < 0.28 ? 0.28 : 0;
          const mLit = lit + sheen;
          if (mLit > 0.66) ctx.fillStyle = cRim;
          else if (mLit > 0.32) ctx.fillStyle = cLight;
          else if (mLit > -0.04) ctx.fillStyle = cMid;
          else if (mLit > -0.36) ctx.fillStyle = cDark;
          else ctx.fillStyle = cAbyss;
        }
      } else if (variantId === 'mycelia') {
        if (dy < -1.5) {
          // Lush magenta-plum mushroom cap dome shaded cleanly with underside gill rim!
          const capLit = -nx * 0.45 - ((dy + 5) / 10) * 0.65;
          if (dy > -3.2) ctx.fillStyle = '#33173d';
          else if (capLit > 0.48) ctx.fillStyle = '#e868c0';
          else if (capLit > 0.12) ctx.fillStyle = '#b53a8f';
          else if (capLit > -0.22) ctx.fillStyle = '#73215e';
          else ctx.fillStyle = '#401238';
        } else {
          const bt = bayerThreshold(x, y) * 0.18;
          if (lit > 0.55 + bt) ctx.fillStyle = cLight;
          else if (lit > 0.05 + bt) ctx.fillStyle = cMid;
          else if (lit > -0.32 + bt) ctx.fillStyle = cDark;
          else ctx.fillStyle = cAbyss;
        }
      } else if (variantId === 'unblinking') {
        const r = Math.hypot(dx, dy);
        if (r >= 11.4) {
          // Outer golden-brass Ophanim Halo ring with bright celestial specular glint
          ctx.fillStyle = lit > 0.25 ? '#fff6bd' : lit > -0.18 ? '#e8b948' : '#8c621c';
        } else {
          // Deep starry obsidian-violet core sphere
          const starSpark = (x * 17 + y * 31) % 29 === 0;
          if (starSpark) ctx.fillStyle = '#ffe896';
          else if (lit > 0.45) ctx.fillStyle = cLight;
          else if (lit > 0.05) ctx.fillStyle = cMid;
          else if (lit > -0.35) ctx.fillStyle = cDark;
          else ctx.fillStyle = cAbyss;
        }
      } else {
        const bt = bayerThreshold(x, y) * 0.18;
        if (lit > 0.68 + bt) ctx.fillStyle = cRim;
        else if (lit > 0.36 + bt) ctx.fillStyle = cLight;
        else if (lit > -0.02 + bt) ctx.fillStyle = cMid;
        else if (lit > -0.34 + bt) ctx.fillStyle = cDark;
        else ctx.fillStyle = cAbyss;
      }
      ctx.fillRect(x, y, 1, 1);
    }
  }

  // 2. Signature Silhouette Appendages & Texture Details per Lineage!
  if (variantId === 'oculus') {
    // Tarnished gold imperial brow-plate crest & crimson crown gem!
    ctx.fillStyle = '#8c6320';
    ctx.fillRect(11, 3, 12, 3);
    ctx.fillStyle = '#e8b63d';
    ctx.fillRect(12, 2, 10, 3);
    ctx.fillRect(15, 1, 4, 2);
    ctx.fillStyle = '#fff3ad';
    ctx.fillRect(13, 2, 8, 1);
    ctx.fillStyle = '#e02844';
    ctx.fillRect(16, 3, 2, 2);
    // Classic dangling gnarled chin barbels
    ctx.fillStyle = cDark;
    ctx.fillRect(11, 29, 2, 2);
    ctx.fillRect(15, 29, 2, 3);
    ctx.fillRect(18, 29, 2, 2);
    ctx.fillRect(21, 29, 2, 2);
    ctx.fillStyle = cAbyss;
    ctx.fillRect(15, 31, 1, 1);
  } else if (variantId === 'cindermaw') {
    // Heavy curved obsidian demon horns arching boldly from temples with glowing magma roots!
    ctx.fillStyle = '#1f1014';
    // Left horn
    ctx.fillRect(4, 4, 5, 5);
    ctx.fillRect(2, 2, 4, 4);
    ctx.fillRect(1, 1, 3, 2);
    // Right horn
    ctx.fillRect(25, 4, 5, 5);
    ctx.fillRect(28, 2, 4, 4);
    ctx.fillRect(30, 1, 3, 2);
    // Horn ridge highlights & volcanic cracks at base
    ctx.fillStyle = '#8f5038';
    ctx.fillRect(3, 2, 2, 1);
    ctx.fillRect(5, 4, 2, 1);
    ctx.fillRect(29, 2, 2, 1);
    ctx.fillRect(27, 4, 2, 1);
    ctx.fillStyle = '#ff6a1f';
    ctx.fillRect(6, 7, 2, 1);
    ctx.fillRect(26, 7, 2, 1);
    // Glowing molten magma veins across brow & volcanic cheeks!
    ctx.fillStyle = '#e03e14';
    ctx.fillRect(10, 5, 3, 1);
    ctx.fillRect(12, 6, 2, 1);
    ctx.fillRect(21, 5, 3, 1);
    ctx.fillRect(20, 6, 2, 1);
    ctx.fillRect(6, 15, 2, 3);
    ctx.fillRect(7, 18, 2, 2);
    ctx.fillRect(26, 15, 2, 3);
    ctx.fillRect(25, 18, 2, 2);
    ctx.fillStyle = '#ffcf4d';
    ctx.fillRect(11, 5, 1, 1);
    ctx.fillRect(22, 5, 1, 1);
    ctx.fillRect(6, 16, 1, 2);
    ctx.fillRect(27, 16, 1, 2);
    // Jagged volcanic jaw spikes & furnace chin ember
    ctx.fillStyle = cDark;
    ctx.fillRect(10, 29, 2, 3);
    ctx.fillRect(15, 29, 4, 3);
    ctx.fillRect(22, 29, 2, 3);
    ctx.fillStyle = '#ff8529';
    ctx.fillRect(16, 30, 2, 1);
  } else if (variantId === 'oracle') {
    // Gilded crescent prophetic halo arching cleanly atop cranium!
    ctx.fillStyle = '#b58428';
    ctx.fillRect(8, 2, 18, 1);
    ctx.fillRect(6, 3, 3, 2);
    ctx.fillRect(25, 3, 3, 2);
    ctx.fillStyle = '#fff09c';
    ctx.fillRect(10, 1, 14, 1);
    ctx.fillRect(16, 0, 2, 2);
    // Sacred golden forehead diadem & glowing emerald third-eye sigil above the blindfold!
    ctx.fillStyle = '#a87c2c';
    ctx.fillRect(12, 4, 10, 3);
    ctx.fillStyle = '#ffe68a';
    ctx.fillRect(13, 4, 8, 1);
    ctx.fillStyle = '#66ffc2';
    ctx.fillRect(16, 5, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(16, 5, 1, 1);
    // Flowing tattered mystic prophet tassels / ceremonial beard drapery with gold trim
    ctx.fillStyle = '#183b36';
    ctx.fillRect(10, 28, 3, 4);
    ctx.fillRect(15, 29, 4, 4);
    ctx.fillRect(21, 28, 3, 4);
    ctx.fillStyle = '#f2c85b';
    ctx.fillRect(11, 30, 1, 2);
    ctx.fillRect(16, 31, 2, 2);
    ctx.fillRect(22, 30, 1, 2);
  } else if (variantId === 'prism_weaver') {
    // 3 sharp geometric crystal spires crowning the top & faceted crystal cheek fins!
    ctx.fillStyle = cLight;
    ctx.fillRect(15, 2, 4, 3);
    ctx.fillRect(16, 0, 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(16, 0, 1, 4);
    // Side crystal spires
    ctx.fillStyle = cMid;
    ctx.fillRect(6, 3, 4, 3);
    ctx.fillRect(24, 3, 4, 3);
    ctx.fillStyle = cRim;
    ctx.fillRect(7, 1, 2, 4);
    ctx.fillRect(25, 1, 2, 4);
    // Sharp side diamond crystal cheek fins
    ctx.fillStyle = cLight;
    ctx.fillRect(1, 14, 4, 5);
    ctx.fillRect(29, 14, 4, 5);
    ctx.fillStyle = '#e8fcff';
    ctx.fillRect(1, 15, 2, 3);
    ctx.fillRect(31, 15, 2, 3);
    // Pointed crystal keel beneath jaw
    ctx.fillStyle = cMid;
    ctx.fillRect(13, 29, 8, 2);
    ctx.fillStyle = cRim;
    ctx.fillRect(15, 30, 4, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(16, 31, 2, 2);
    // Subtle lavender iridescent facet glint
    ctx.fillStyle = '#d4b3ff';
    ctx.fillRect(9, 8, 2, 2);
    ctx.fillRect(23, 22, 2, 2);
  } else if (variantId === 'specter') {
    // Floating broken jagged spectral bone-crown halo hovering atop skull!
    ctx.fillStyle = '#c9bce0';
    ctx.fillRect(10, 2, 3, 2);
    ctx.fillRect(15, 1, 4, 2);
    ctx.fillRect(21, 2, 3, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(11, 1, 1, 2);
    ctx.fillRect(16, 0, 2, 2);
    ctx.fillRect(22, 1, 1, 2);
    // Haunting ragged ectoplasm tails trailing beneath the gaunt skull cranium!
    ctx.fillStyle = cMid;
    ctx.fillRect(8, 25, 3, 6);
    ctx.fillRect(14, 26, 6, 6);
    ctx.fillRect(23, 25, 3, 6);
    ctx.fillStyle = cDark;
    ctx.fillRect(9, 30, 2, 3);
    ctx.fillRect(16, 31, 2, 2);
    ctx.fillRect(23, 30, 2, 3);
    // Pale sculpted skull cheekbones & hollow temporal recesses
    ctx.fillStyle = cRim;
    ctx.fillRect(8, 16, 3, 3);
    ctx.fillRect(23, 16, 3, 3);
    ctx.fillStyle = cAbyss;
    ctx.fillRect(7, 12, 2, 4);
    ctx.fillRect(25, 12, 2, 4);
    // Crown spectral bone ridges
    ctx.fillStyle = cRim;
    ctx.fillRect(12, 4, 10, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(14, 4, 6, 1);
  } else if (variantId === 'chronarch') {
    // Forged antique-brass astrolabe crest + bolted copper cheek rivets + glowing chronos-teal power vents!
    ctx.fillStyle = '#ffe69e';
    ctx.fillRect(15, 2, 4, 2);
    ctx.fillRect(16, 1, 2, 2);
    // 4 Cardinal brass plate rivets around outer hull
    ctx.fillStyle = '#ffe8a3';
    ctx.fillRect(8, 8, 2, 2);
    ctx.fillRect(24, 8, 2, 2);
    ctx.fillRect(8, 23, 2, 2);
    ctx.fillRect(24, 23, 2, 2);
    // Glowing chronos-teal aether vent slits on temples
    ctx.fillStyle = '#0d2b2e';
    ctx.fillRect(5, 13, 3, 5);
    ctx.fillRect(26, 13, 3, 5);
    ctx.fillStyle = '#5ee6d0';
    ctx.fillRect(6, 14, 1, 3);
    ctx.fillRect(27, 14, 1, 3);
    // Pendulum brass keel beneath mechanical chin
    ctx.fillStyle = '#8c6326';
    ctx.fillRect(14, 28, 6, 3);
    ctx.fillStyle = '#5ee6d0';
    ctx.fillRect(16, 29, 2, 2);
  } else if (variantId === 'mycelia') {
    // Bioluminescent chartreuse toadstool spots scattered asymmetrically across the mushroom cap!
    ctx.fillStyle = '#b8ff57';
    ctx.fillRect(7, 6, 3, 3);
    ctx.fillRect(15, 4, 4, 3);
    ctx.fillRect(24, 7, 3, 3);
    ctx.fillRect(11, 10, 2, 2);
    ctx.fillRect(21, 11, 2, 2);
    ctx.fillStyle = '#f2ffbd';
    ctx.fillRect(8, 6, 1, 1);
    ctx.fillRect(16, 4, 2, 1);
    ctx.fillRect(25, 7, 1, 1);
    // Glowing underside mushroom gills
    ctx.fillStyle = '#e8ffc2';
    for (let gx = 4; gx <= 29; gx += 3) {
      ctx.fillRect(gx, 14, 1, 1);
    }
    // Dangling bioluminescent mycelial root hyphae beneath body
    ctx.fillStyle = '#8abf54';
    ctx.fillRect(10, 28, 2, 3);
    ctx.fillRect(15, 29, 2, 4);
    ctx.fillRect(19, 29, 2, 3);
    ctx.fillRect(23, 28, 1, 3);
    ctx.fillStyle = '#d4ff66';
    ctx.fillRect(10, 30, 1, 1);
    ctx.fillRect(15, 32, 1, 1);
    ctx.fillRect(20, 31, 1, 1);
  } else if (variantId === 'unblinking') {
    // Seraphic golden-ivory Ophanim ring eyes studded around the halo + luminous wing tips!
    const ringNodes: [number, number][] = [
      [17, 3],
      [27, 7],
      [30, 17],
      [27, 26],
      [17, 30],
      [7, 26],
      [4, 17],
      [7, 7],
    ];
    for (const [nx, ny] of ringNodes) {
      ctx.fillStyle = INK;
      ctx.fillRect(nx - 1, ny - 1, 3, 3);
      ctx.fillStyle = '#9ce8ff';
      ctx.fillRect(nx, ny, 1, 1);
    }
    // Delicate seraphic white-gold top & bottom diamond crests
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(16, 0, 2, 2);
    ctx.fillRect(16, 32, 2, 2);
    ctx.fillRect(0, 16, 2, 2);
    ctx.fillRect(32, 16, 2, 2);
  }

  // 3. Sculpted Brow Ridge & Cheek Folds
  if (variantId === 'unblinking') {
    // Minimalist gilded celestial inner iris frame (no fleshy brow/cheeks!)
    ctx.fillStyle = '#ffe896';
    ctx.fillRect(11, 8, 12, 1);
    ctx.fillRect(11, 18, 12, 1);
  } else if (variantId !== 'prism_weaver') {
    ctx.fillStyle = cAbyss;
    ctx.fillRect(9, 7, 16, 2);
    ctx.fillRect(8, 8, 3, 2);
    ctx.fillRect(23, 8, 3, 2);
    ctx.fillStyle = cRim;
    ctx.fillRect(10, 6, 14, 1);
    ctx.fillStyle = cLight;
    ctx.fillRect(9, 7, 15, 1);
    if (variantId !== 'specter') {
      ctx.fillStyle = cDark;
      ctx.fillRect(6, 14, 2, 5);
      ctx.fillRect(26, 14, 2, 5);
      ctx.fillRect(8, 17, 3, 1);
      ctx.fillRect(23, 17, 3, 1);
    }
  } else {
    // Crisp beveled crystal brow frame
    ctx.fillStyle = '#e8fcff';
    ctx.fillRect(10, 7, 14, 1);
    ctx.fillStyle = cAbyss;
    ctx.fillRect(9, 8, 16, 1);
  }

  // 4. Deep Recessed Central Eye Socket Rim (live eye / blindfold / flame drawn on top!)
  ctx.fillStyle = INK;
  ctx.fillRect(10, 9, 14, 9);
  ctx.fillRect(9, 10, 16, 7);
  ctx.fillStyle = cDark;
  ctx.fillRect(10, 18, 14, 1);
  ctx.fillStyle = cLight;
  ctx.fillRect(10, 19, 14, 1);

  // 5. Expressive Gaping Toothy Maw (The Unblinking uses a glowing Paradox Sigil Core instead of a fleshy mouth!)
  if (variantId === 'unblinking') {
    ctx.fillStyle = INK;
    ctx.fillRect(12, 20, 10, 5);
    ctx.fillStyle = mood === 'roar' ? '#ffffff' : mood === 'firing' ? '#ffe896' : '#9ce8ff';
    ctx.fillRect(15, 21, 4, 3);
    ctx.fillStyle = '#e8b948';
    ctx.fillRect(13, 22, 2, 1);
    ctx.fillRect(19, 22, 2, 1);
    if (mood === 'roar' || mood === 'firing') {
      ctx.fillStyle = '#c77dff';
      ctx.fillRect(14, 21, 1, 3);
      ctx.fillRect(19, 21, 1, 3);
    }
  } else if (mood === 'idle') {
    ctx.fillStyle = INK;
    ctx.fillRect(10, 21, 14, 6);
    ctx.fillRect(11, 20, 12, 8);
    ctx.fillStyle = vis.mawInner;
    ctx.fillRect(11, 22, 12, 4);
    ctx.fillStyle = vis.fangBright;
    ctx.fillRect(11, 21, 2, 2);
    ctx.fillRect(15, 21, 2, 2);
    ctx.fillRect(19, 21, 2, 2);
    ctx.fillRect(22, 21, 1, 2);
    ctx.fillStyle = vis.fangShade;
    ctx.fillRect(13, 25, 2, 2);
    ctx.fillRect(17, 25, 2, 2);
    ctx.fillRect(20, 25, 2, 2);
  } else if (mood === 'firing') {
    ctx.fillStyle = INK;
    ctx.fillRect(9, 20, 16, 8);
    ctx.fillRect(10, 19, 14, 10);
    ctx.fillStyle = vis.mawInner;
    ctx.fillRect(10, 21, 14, 6);
    ctx.fillStyle = vis.tongueDark;
    ctx.fillRect(13, 23, 8, 4);
    ctx.fillStyle = vis.tongueBright;
    ctx.fillRect(14, 24, 2, 2);
    ctx.fillRect(18, 24, 2, 2);
    ctx.fillStyle = vis.fangBright;
    for (const tx of [10, 13, 16, 19, 22]) {
      ctx.fillRect(tx, 20, 2, 2);
    }
    ctx.fillStyle = vis.fangShade;
    for (const tx of [11, 15, 18, 21]) {
      ctx.fillRect(tx, 26, 2, 2);
    }
  } else if (mood === 'roar') {
    ctx.fillStyle = INK;
    ctx.fillRect(8, 19, 18, 10);
    ctx.fillRect(10, 18, 14, 12);
    ctx.fillStyle = vis.mawInner;
    ctx.fillRect(9, 20, 16, 8);
    ctx.fillStyle = vis.tongueDark;
    ctx.fillRect(12, 22, 10, 6);
    ctx.fillStyle = vis.tongueBright;
    ctx.fillRect(13, 23, 3, 3);
    ctx.fillRect(18, 23, 3, 3);
    ctx.fillStyle = '#c4cfd9';
    ctx.fillRect(11, 22, 1, 4);
    ctx.fillStyle = vis.fangBright;
    for (const tx of [9, 12, 16, 20, 23]) {
      ctx.fillRect(tx, 19, 2, 3);
    }
    ctx.fillStyle = vis.fangShade;
    for (const tx of [10, 14, 18, 22]) {
      ctx.fillRect(tx, 26, 2, 3);
    }
  } else {
    ctx.fillStyle = INK;
    ctx.fillRect(10, 22, 14, 4);
    ctx.fillStyle = vis.fangBright;
    ctx.fillRect(11, 22, 12, 3);
    ctx.fillStyle = INK;
    ctx.fillRect(13, 22, 1, 3);
    ctx.fillRect(17, 22, 1, 3);
    ctx.fillRect(21, 22, 1, 3);
  }

  // Lower lip rim highlight
  if (variantId !== 'specter' && variantId !== 'unblinking') {
    ctx.fillStyle = cMid;
    ctx.fillRect(11, 28, 12, 1);
  }

  drawOutline(c);
  return c;
}

function buildCompactEyeCups(): {
  eyeCups: Record<EyeId, HTMLCanvasElement>;
  eyeCupClosed: HTMLCanvasElement;
  eyeCupClosedByVariant: Record<BeholderVariantId, HTMLCanvasElement>;
} {
  const makeCup = (
    irisDark: string,
    irisMid: string,
    irisBright: string,
    style:
      | 'round'
      | 'slit'
      | 'frost'
      | 'acid'
      | 'storm'
      | 'void'
      | 'bone'
      | 'gold'
      | 'enthrall'
      | 'leech'
      | 'hive'
      | 'mirror'
      | 'nova'
      | 'gravity'
      | 'thorn'
      | 'mortar'
      | 'chronos'
      | 'wraith'
      | 'hex'
      | 'halo'
      | 'midas'
      | 'spore'
      | 'parasite'
      | 'prism_lance'
      | 'echo_orb'
      | 'quasar'
      | 'cinder_mine'
      | 'vortex_chain'
      | 'seraph'
      | 'abyss_maw',
  ): HTMLCanvasElement => {
    const pal: Record<string, string> = {
      K: INK,
      f: '#33465e',
      l: '#627f9e',
      d: irisDark,
      m: irisMid,
      b: irisBright,
      w: '#ffffff',
      s: '#f2ead8',
    };
    const grids: Record<typeof style, string[]> = {
      round: [
        '..KKKKK..',
        '.KllfffK.',
        'KlssmssfK',
        'KfsmbmmsK',
        'KfmbwbmsK',
        'KfsmbmmsK',
        'KfssmssfK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      slit: [
        '..KKKKK..',
        '.KllfffK.',
        'KldmbmmdK',
        'KfmbbbmfK',
        'KfmbKbmfK',
        'KfmbbbmfK',
        'KfdmbmmdK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      frost: [
        '...bKb...',
        '.KllfffK.',
        'KldbbbdfK',
        'KfbmwmbfK',
        'KfbwwwbfK',
        'KfbmwmbfK',
        'KfdbbbdfK',
        '.KfffffK.',
        '...bKb...',
      ],
      acid: [
        '..KKKKK..',
        '.KllfffK.',
        'KlbmmdmfK',
        'KfbwmdmfK',
        'KfmmbmmfK',
        'KfmdmbbK.',
        'KfmmmmmfK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      storm: [
        'b.KKKKK.b',
        '.KllfffK.',
        'KldbbbdfK',
        'KfbwwwbfK',
        'KfbwwwbfK',
        'KfbwwwbfK',
        'KfdbbbdfK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      void: [
        '..KKKKK..',
        '.KllfffK.',
        'KlddbmdfK',
        'KfdbKbmfK',
        'KfmKKbmfK',
        'KfmbKddfK',
        'KfddmddfK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      bone: [
        '..KKKKK..',
        '.KllfffK.',
        'KlmmbmmfK',
        'KfmbKbmfK',
        'KfmbwbmfK',
        'KfmbKbmfK',
        'KfmmmmmfK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      gold: [
        '..KKKKK..',
        '.KllfffK.',
        'KlbbbbbfK',
        'KfbmmmbfK',
        'KfbmwmbfK',
        'KfbmmmbfK',
        'KfbbbbbfK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      enthrall: [
        '..KKKKK..',
        '.KllfffK.',
        'KlmbmbmfK',
        'KfbmbmbfK',
        'KfmbwbmfK',
        'KfbmbmbfK',
        'KfmbmbmfK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      leech: [
        '..KKKKK..',
        '.KllfffK.',
        'KlwmwmmfK',
        'KfmbbbmsK',
        'KfmbKbmfK',
        'KfmbbbmsK',
        'KfmdmddfK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      hive: [
        '..KKKKK..',
        '.KllfffK.',
        'KlbKbKbfK',
        'KfmKmKmfK',
        'KfKKKKKfK',
        'KfbKwKbfK',
        'KfmKmKmfK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      mirror: [
        '...KKK...',
        '.KllfffK.',
        'KldbbbdfK',
        'KfbbwbbfK',
        'KfbwwwbfK',
        'KfbbwbbfK',
        'KfdbbbdfK',
        '.KfffffK.',
        '...KKK...',
      ],
      nova: [
        '.b.KKK.b.',
        '.KllfffK.',
        'KlbbbbbfK',
        'KfbmwmbfK',
        'KfbwwwbfK',
        'KfbmwmbfK',
        'KfbbbbbfK',
        '.KfffffK.',
        '.b.KKK.b.',
      ],
      gravity: [
        '..KKKKK..',
        '.KllfffK.',
        'KlbbmbbfK',
        'KfbKKKbfK',
        'KfmKKKmfK',
        'KfbKKKbfK',
        'KfbbmbbfK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      thorn: [
        'K.KKKKK.K',
        '.KllfffK.',
        'KlmmmmmfK',
        'KfmbKbmfK',
        'KfmbwbmfK',
        'KfmbKbmfK',
        'KfmmmmmfK',
        '.KfffffK.',
        'K.KKKKK.K',
      ],
      mortar: [
        '..KKKKK..',
        '.KllfffK.',
        'KlddbddfK',
        'KfdmbmdfK',
        'KfbwwwbfK',
        'KfdmbmdfK',
        'KfddbddfK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      chronos: [
        '..KKKKK..',
        '.KllfffK.',
        'KlbbwbbfK',
        'KfmmwmmfK',
        'KfmmwwwfK',
        'KfmmKmmfK',
        'KfbbbbbfK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      wraith: [
        '..KKKKK..',
        '.KllfffK.',
        'KlbbbbbfK',
        'KfbwwwbfK',
        'KfbwKwbfK',
        'KfbwwwbfK',
        'KfbbbbbfK',
        '.KffbffK.',
        '..KKbKK..',
      ],
      hex: [
        'K.KKKKK.K',
        '.KllfffK.',
        'KlmmbmmfK',
        'KfmbKbmfK',
        'KfmbKbmfK',
        'KfmbKbmfK',
        'KfmmbmmfK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      halo: [
        '.KwwwwwK.',
        '.KllfffK.',
        'KlbbbbbfK',
        'KfbmwmbfK',
        'KfbwKwbfK',
        'KfbmwmbfK',
        'KfbbbbbfK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      midas: [
        '..KKKKK..',
        '.KbbbbbK.',
        'KbmmwmmbK',
        'KbmwbwmbK',
        'KbmwwwmbK',
        'KbmwbwmbK',
        'KbmmwmmbK',
        '.KdddddK.',
        '..KKKKK..',
      ],
      spore: [
        '.KKKKKKK.',
        'KmbwmbwmK',
        'KmmmmmmmK',
        '.KdbbbdfK',
        'KfbwKwbfK',
        'KfbwwwbfK',
        'KfdbbbdfK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      parasite: [
        '..KKKKK..',
        '.KllfffK.',
        'KldmKmbfK',
        'KfmwKbmfK',
        'KfbKmKwfK',
        'KfmwKbmfK',
        'KfdbmmbfK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      prism_lance: [
        '...KKK...',
        '..KbwmK..',
        '.KbbwmmK.',
        'KbbwwwmmK',
        'KbwwKwwmK',
        'KbbwwwmmK',
        '.KbbwmmK.',
        '..KbwmK..',
        '...KKK...',
      ],
      echo_orb: [
        '..KKKKK..',
        '.KlbwblK.',
        'KlbbwbbfK',
        'KfbwKwbfK',
        'KfwKwKwfK',
        'KfbwKwbfK',
        'KfbbwbbfK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      quasar: [
        '.b.KKK...',
        '.KllfffK.',
        'KlbmmbbfK',
        'KfbmwmbfK',
        'KfwmwmwfK',
        'KfbmwmbfK',
        'KfbbmmbfK',
        '.KfffffK.',
        '...KKK.b.',
      ],
      cinder_mine: [
        'K..KKK..K',
        '.KdddddK.',
        'KdmmbmmfK',
        'KdmwbwmfK',
        'KdbwKwbfK',
        'KdmwbwmfK',
        'KdmmbmmfK',
        '.KdddddK.',
        'K..KKK..K',
      ],
      vortex_chain: [
        '..KKKKK..',
        '.KllfffK.',
        'KlbwbbbfK',
        'KfwmKbmfK',
        'KfbbwbbwK',
        'KfmbKmwfK',
        'KfbbbwbfK',
        '.KfffffK.',
        '..KKKKK..',
      ],
      seraph: [
        'w.KKKKK.w',
        'wwKbbbwKw',
        '.KbwwwbK.',
        'KbbwKwbbK',
        'KbwwKwwbK',
        'KbbwKwbbK',
        '.KbbbbbK.',
        '..KmmmK..',
        '...KKK...',
      ],
      abyss_maw: [
        '..KKKKK..',
        '.KwwKwwK.',
        'KdmKKKmdK',
        'KfmbbbmsK',
        'KfmbwbmfK',
        'KfmbbbmsK',
        'KdwKwKwdK',
        '.KwwKwwK.',
        '..KKKKK..',
      ],
    };
    return bake(grids[style], pal);
  };

  const makeClosedCup = (l: string, f: string, d: string): HTMLCanvasElement =>
    bake(
      [
        '..KKKKK..',
        '.KllfffK.',
        'KllfffffK',
        'KfffffffK',
        'KfKKKKKfK',
        'KffdddffK',
        'KfdddddfK',
        '.KdddddK.',
        '..KKKKK..',
      ],
      { K: INK, l, f, d },
    );

  const eyeCupClosedByVariant = {} as Record<BeholderVariantId, HTMLCanvasElement>;
  for (const vid of ALL_VARIANTS) {
    const vis = VARIANT_VISUALS[vid];
    eyeCupClosedByVariant[vid] = makeClosedCup(vis.lidLight, vis.lidDark, vis.skin[0]);
  }

  return {
    eyeCups: {
      amber: makeCup('#7a4b19', '#d98c2b', '#ffd86b', 'round'),
      cinder: makeCup('#6e1919', '#e03b28', '#ffbd4d', 'slit'),
      rime: makeCup('#1f5570', '#48c8f0', '#d4faff', 'frost'),
      bile: makeCup('#1b4d24', '#3ec954', '#b8ff6e', 'acid'),
      tempest: makeCup('#1c3875', '#4d94ff', '#dcf5ff', 'storm'),
      void: makeCup('#2e104d', '#8638e0', '#e3a8ff', 'void'),
      ossuary: makeCup('#595249', '#d6cfc0', '#fffaf0', 'bone'),
      sovereign: makeCup('#755920', '#e8c254', '#fff5bd', 'gold'),
      enthrall: makeCup('#66184c', '#e04ca8', '#ffb8e6', 'enthrall'),
      leech: makeCup('#4d0b17', '#cf1f3d', '#ff7a90', 'leech'),
      hive: makeCup('#354a16', '#8ad93b', '#e8ff94', 'hive'),
      mirror: makeCup('#275263', '#70dff2', '#ebfeff', 'mirror'),
      nova: makeCup('#7a3b12', '#f58826', '#ffe678', 'nova'),
      gravity: makeCup('#261d5c', '#7360f0', '#dfd4ff', 'gravity'),
      thorn: makeCup('#1e4a23', '#54c447', '#ff6e84', 'thorn'),
      mortar: makeCup('#3d2522', '#eb5622', '#ffe675', 'mortar'),
      chronos: makeCup('#1d4f52', '#45d4be', '#fff2b0', 'chronos'),
      wraith: makeCup('#1e544c', '#63f0d2', '#dcfff7', 'wraith'),
      hex: makeCup('#52122d', '#de3372', '#ffadcc', 'hex'),
      halo: makeCup('#203e75', '#63a6ff', '#e0f0ff', 'halo'),
      midas: makeCup('#7a5314', '#ebb52d', '#fff4a8', 'midas'),
      spore: makeCup('#2e5214', '#98f03e', '#f580d8', 'spore'),
      parasite: makeCup('#5c1c3e', '#e05ca3', '#ffe073', 'parasite'),
      prism_lance: makeCup('#1f5975', '#ff70e0', '#70f5ff', 'prism_lance'),
      echo_orb: makeCup('#243873', '#7ea8ff', '#e8f2ff', 'echo_orb'),
      quasar: makeCup('#5e1659', '#ff5ce0', '#fff099', 'quasar'),
      cinder_mine: makeCup('#381c18', '#ff6a1f', '#ffe87a', 'cinder_mine'),
      vortex_chain: makeCup('#124a42', '#4ae8b8', '#d6fff2', 'vortex_chain'),
      seraph: makeCup('#876419', '#ffdf6b', '#ffffff', 'seraph'),
      abyss_maw: makeCup('#420c1d', '#d92b5e', '#ffb3c6', 'abyss_maw'),
      mimic_pupil: makeCup('#4c1d6e', '#c46eff', '#ffe89c', 'abyss_maw'),
      blink_iris: makeCup('#311c6b', '#9e70ff', '#9cf5ff', 'void'),
      dice_eye: makeCup('#755414', '#ffe066', '#ffffff', 'midas'),
      symbiote_lash: makeCup('#0f4d42', '#3ee0b8', '#d4fff5', 'vortex_chain'),
      mirror_twin: makeCup('#1b4966', '#78e6ff', '#ffffff', 'mirror'),
      blood_tax: makeCup('#4d0a1a', '#e82e52', '#ffd4de', 'leech'),
      fractal_prism: makeCup('#1c4c6e', '#6cf2ff', '#ff9cf5', 'prism_lance'),
      psionic_inversion: makeCup('#5c1466', '#e85ce0', '#8cf7ff', 'enthrall'),
      clockwork_pendulum: makeCup('#6e4e18', '#f5c75c', '#fff9d6', 'chronos'),
      abyssal_ink: makeCup('#161b4d', '#4c57c4', '#6ef2dc', 'gravity'),
    },
    eyeCupClosed: eyeCupClosedByVariant.oculus,
    eyeCupClosedByVariant,
  };
}

/**
 * Shared variant-specific Central Eye renderer used BOTH in-game and on the Main Menu!
 * Gives each Beholder lineage an iconic face: classic sclera, fiery reptile slit,
 * ceremonial runic blindfold, faceted crystal diamond, or hollow spectral soul-flame.
 */
export function drawVariantCentralEye(
  ctx: CanvasRenderingContext2D,
  variantId: BeholderVariantId,
  eyeCx: number,
  eyeCy: number,
  lookX: number,
  lookY: number,
  lensCol: string,
  centralActive: boolean,
  isBlinking: boolean,
  isFiring: boolean,
  hurting: boolean,
  wounded: boolean,
  time: number,
): void {
  const vis = VARIANT_VISUALS[variantId];
  const clampedLookX = Math.max(-2, Math.min(2, lookX));
  const clampedLookY = Math.max(-1, Math.min(1, lookY));
  const ix = eyeCx + clampedLookX;
  const iy = eyeCy + clampedLookY;

  // --- BLIND ORACLE: Wrapped Ceremonial Gold-Runed Blindfold! ---
  if (variantId === 'oracle') {
    // Linen bandage wrapping across central socket and temples
    ctx.fillStyle = INK;
    ctx.fillRect(eyeCx - 10, eyeCy - 4, 20, 9);
    ctx.fillStyle = centralActive ? '#a8ffd9' : '#d6ccb4';
    ctx.fillRect(eyeCx - 9, eyeCy - 3, 18, 7);
    // Cloth wrap shadow folds
    ctx.fillStyle = centralActive ? '#4ae0a3' : '#a89c82';
    ctx.fillRect(eyeCx - 9, eyeCy + 2, 18, 2);
    ctx.fillRect(eyeCx - 9, eyeCy - 3, 18, 1);
    ctx.fillRect(eyeCx - 5, eyeCy - 2, 1, 5);
    ctx.fillRect(eyeCx + 4, eyeCy - 2, 1, 5);
    // Central tarnished gold seal clasp
    ctx.fillStyle = '#c9942c';
    ctx.fillRect(eyeCx - 2, eyeCy - 2, 4, 5);
    ctx.fillStyle = '#fff0a6';
    ctx.fillRect(eyeCx - 1, eyeCy - 1, 2, 3);
    // Glowing jade psychic sight-runes shimmering toward cursor!
    const runePulse = hurting ? '#ff7878' : centralActive ? '#ffffff' : '#57ffba';
    const rShift = Math.round(lookX * 0.5);
    ctx.fillStyle = runePulse;
    ctx.fillRect(eyeCx - 7 + rShift, eyeCy, 2, 1);
    ctx.fillRect(eyeCx + 5 + rShift, eyeCy, 2, 1);
    if (isFiring || centralActive || Math.sin(time * 4.5) > 0.2) {
      ctx.fillStyle = centralActive ? lensCol : '#66ffc2';
      ctx.fillRect(eyeCx - 1, eyeCy, 2, 1);
    }
    return;
  }

  // --- PALE SPECTER: Hollow Pitch-Black Skull Cavity + Floating Violet Soul-Flame! ---
  if (variantId === 'specter') {
    ctx.fillStyle = '#0d0617';
    ctx.fillRect(eyeCx - 6, eyeCy - 3, 12, 7);
    ctx.fillStyle = '#24143b';
    ctx.fillRect(eyeCx - 5, eyeCy - 2, 10, 5);

    if (hurting || isBlinking) {
      ctx.fillStyle = '#8c52cc';
      ctx.fillRect(eyeCx - 3, eyeCy, 6, 1);
      ctx.fillStyle = '#f0d9ff';
      ctx.fillRect(eyeCx - 1, eyeCy, 2, 1);
      return;
    }

    const flicker = Math.round(Math.sin(time * 16) * 0.6);
    if (centralActive) {
      ctx.fillStyle = lensCol;
      ctx.fillRect(ix - 3, iy - 3, 7, 7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ix - 2, iy - 2, 5, 5);
    } else {
      ctx.fillStyle = '#a84dff';
      ctx.fillRect(ix - 2, iy - 2, 5, 5);
      ctx.fillStyle = '#e5b8ff';
      ctx.fillRect(ix - 1, iy - 2 + flicker, 3, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ix, iy - 1, 1, 2);
      // Rising tiny flame wisp inside socket
      ctx.fillStyle = '#d28aff';
      ctx.fillRect(ix, Math.max(eyeCy - 3, iy - 3 + flicker), 1, 1);
    }
    return;
  }

  // --- CHRONARCH: Glowing Brass-Framed Chronos Clockface & Ticking Golden Hands! ---
  if (variantId === 'chronarch') {
    // Deep recessed clock-dial crystal housing
    ctx.fillStyle = '#092429';
    ctx.fillRect(eyeCx - 6, eyeCy - 3, 12, 7);
    ctx.fillStyle = centralActive ? '#a8fff2' : '#1b5e63';
    ctx.fillRect(eyeCx - 5, eyeCy - 2, 10, 5);
    // Brass bevel ring framing the dial
    ctx.fillStyle = '#e8b948';
    ctx.fillRect(eyeCx - 6, eyeCy - 3, 12, 1);
    ctx.fillRect(eyeCx - 6, eyeCy + 3, 12, 1);
    ctx.fillRect(eyeCx - 6, eyeCy - 2, 1, 5);
    ctx.fillRect(eyeCx + 5, eyeCy - 2, 1, 5);

    if (hurting || isBlinking) {
      // Brass mechanical iris shutter slams shut!
      ctx.fillStyle = '#8c6526';
      ctx.fillRect(eyeCx - 5, eyeCy - 2, 10, 5);
      ctx.fillStyle = INK;
      ctx.fillRect(eyeCx - 5, eyeCy, 10, 1);
      ctx.fillStyle = '#5ee6d0';
      ctx.fillRect(eyeCx - 1, eyeCy, 2, 1);
      return;
    }

    // Luminous chronos-teal core & ticking golden clock hands!
    ctx.fillStyle = centralActive ? '#ffffff' : '#5ee6d0';
    ctx.fillRect(ix - 2, iy - 2, 5, 5);
    ctx.fillStyle = '#e6fffb';
    ctx.fillRect(ix - 1, iy - 1, 3, 3);
    // Animated ticking clock hand snapping around cardinal ticks
    const tickStep = Math.floor(time * (centralActive ? 12 : 3.2)) % 4;
    ctx.fillStyle = '#120b05';
    ctx.fillRect(ix, iy, 1, 1);
    ctx.fillStyle = '#ffe073';
    if (tickStep === 0) ctx.fillRect(ix, iy - 2, 1, 2);
    else if (tickStep === 1) ctx.fillRect(ix + 1, iy, 2, 1);
    else if (tickStep === 2) ctx.fillRect(ix, iy + 1, 1, 2);
    else ctx.fillRect(ix - 2, iy, 2, 1);
    // 4 tiny cardinal clock-pip highlights
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(eyeCx, eyeCy - 2, 1, 1);
    ctx.fillRect(eyeCx, eyeCy + 2, 1, 1);
    ctx.fillRect(eyeCx - 4, eyeCy, 1, 1);
    ctx.fillRect(eyeCx + 3, eyeCy, 1, 1);
    return;
  }

  // --- MIMIC-MAW: HUGE Predatory Beholder Eye Peering Out of the Open Gilded Treasure Chest! ---
  if (variantId === 'mimic_maw') {
    // Deep recessed dark-gold fleshy socket framing a BIG 14x9 eyeball!
    ctx.fillStyle = INK;
    ctx.fillRect(eyeCx - 7, eyeCy - 4, 14, 9);
    ctx.fillRect(eyeCx - 8, eyeCy - 3, 16, 7);

    if (hurting || isBlinking) {
      // Heavy gilded-crimson mimic eyelid slams shut across the giant eye!
      ctx.fillStyle = '#73381d';
      ctx.fillRect(eyeCx - 7, eyeCy - 4, 14, 9);
      ctx.fillStyle = '#cfa030';
      ctx.fillRect(eyeCx - 7, eyeCy - 4, 14, 2);
      ctx.fillStyle = INK;
      ctx.fillRect(eyeCx - 7, eyeCy, 14, 1);
      ctx.fillStyle = '#ffe885';
      ctx.fillRect(eyeCx - 2, eyeCy - 1, 4, 1);
      return;
    }

    // Large glowing warm ivory-amber sclera (14x9 rounded!)
    ctx.fillStyle = '#fff4d4';
    ctx.fillRect(eyeCx - 6, eyeCy - 4, 12, 9);
    ctx.fillRect(eyeCx - 7, eyeCy - 3, 14, 7);
    // Warm golden-amber shading under upper chest lid rim
    ctx.fillStyle = '#e0b86e';
    ctx.fillRect(eyeCx - 6, eyeCy - 4, 12, 2);
    ctx.fillRect(eyeCx - 7, eyeCy - 3, 14, 1);
    ctx.fillStyle = '#cfa052';
    ctx.fillRect(eyeCx - 6, eyeCy + 4, 12, 1);

    // Subtle bloodshot gold-crimson veins when wounded
    if (wounded) {
      ctx.fillStyle = '#d92638';
      ctx.fillRect(eyeCx - 7, eyeCy - 1, 2, 1);
      ctx.fillRect(eyeCx - 6, eyeCy + 1, 2, 1);
      ctx.fillRect(eyeCx + 5, eyeCy - 1, 2, 1);
      ctx.fillRect(eyeCx + 5, eyeCy + 1, 2, 1);
    }

    // HUGE luminous 7x7 molten-gold & ruby-rimmed predator iris!
    const mIx = eyeCx + Math.max(-2, Math.min(2, lookX));
    const mIy = eyeCy + Math.max(-1, Math.min(1, lookY));
    if (centralActive) {
      ctx.fillStyle = lensCol;
      ctx.fillRect(mIx - 3, mIy - 3, 7, 7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(mIx - 2, mIy - 2, 5, 5);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(mIx - 1, mIy - 1, 3, 3);
    } else {
      // Ruby outer iris ring
      ctx.fillStyle = '#b81d38';
      ctx.fillRect(mIx - 3, mIy - 3, 7, 7);
      // Radiant molten-gold inner iris disc
      ctx.fillStyle = '#ff9c24';
      ctx.fillRect(mIx - 3, mIy - 2, 7, 5);
      ctx.fillRect(mIx - 2, mIy - 3, 5, 7);
      ctx.fillStyle = '#ffe366';
      ctx.fillRect(mIx - 2, mIy - 2, 5, 5);
      // Piercing dark vertical mimic/dragon slit pupil!
      ctx.fillStyle = INK;
      ctx.fillRect(mIx, mIy - 3, 1, 7);
      ctx.fillRect(mIx - 1, mIy - 1, 2, 3);
      // Crisp twin white specular gleams
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(mIx - 2, mIy - 2, 2, 2);
      ctx.fillRect(mIx + 2, mIy + 1, 1, 1);
    }

    // Fierce narrow squinting lid shadow while firing
    if (isFiring && !centralActive) {
      ctx.fillStyle = '#5c2d16';
      ctx.fillRect(eyeCx - 7, eyeCy - 4, 14, 2);
      ctx.fillStyle = INK;
      ctx.fillRect(eyeCx - 7, eyeCy - 2, 14, 1);
    }
    return;
  }

  // --- MYCELIA: Bioluminescent Clustered Fungal Spore-Eye! ---
  if (variantId === 'mycelia') {
    ctx.fillStyle = '#240f2e';
    ctx.fillRect(eyeCx - 6, eyeCy - 3, 12, 7);
    ctx.fillStyle = '#401b52';
    ctx.fillRect(eyeCx - 5, eyeCy - 2, 10, 5);

    if (hurting || isBlinking) {
      ctx.fillStyle = '#6e2d5e';
      ctx.fillRect(eyeCx - 5, eyeCy - 2, 10, 5);
      ctx.fillStyle = '#b8ff57';
      ctx.fillRect(eyeCx - 4, eyeCy, 8, 1);
      return;
    }

    // Central luminous chartreuse spore-pupil flanked by twin tiny magenta symbiotic eye-buds!
    ctx.fillStyle = centralActive ? '#ffffff' : '#b8ff57';
    ctx.fillRect(ix - 2, iy - 2, 5, 5);
    ctx.fillStyle = '#e8ffc2';
    ctx.fillRect(ix - 1, iy - 1, 3, 3);
    ctx.fillStyle = '#1f0b26';
    ctx.fillRect(ix, iy, 1, 1);
    // Flanking mini symbiotic spore-eyes pulsing softly
    const pulseCol = Math.sin(time * 7) > 0 ? '#ff80df' : '#d44cb0';
    ctx.fillStyle = pulseCol;
    ctx.fillRect(eyeCx - 5, eyeCy - 1, 2, 2);
    ctx.fillRect(eyeCx + 3, eyeCy, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(eyeCx - 5, eyeCy - 1, 1, 1);
    ctx.fillRect(eyeCx + 3, eyeCy, 1, 1);
    return;
  }

  // --- THE UNBLINKING: Surreal Fractured Cosmic Paradox Iris (NEVER BLINKS!) ---
  if (variantId === 'unblinking') {
    ctx.fillStyle = '#070512';
    ctx.fillRect(eyeCx - 6, eyeCy - 3, 12, 7);
    // Faint violet-gold cosmic nebula sheen inside the endless socket
    ctx.fillStyle = centralActive ? lensCol : '#3b2473';
    ctx.fillRect(eyeCx - 5, eyeCy - 2, 10, 5);

    if (hurting) {
      // Even when struck, it never blinks — it flashes stark geometric diamond starlight!
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(eyeCx - 5, eyeCy, 10, 1);
      ctx.fillRect(eyeCx, eyeCy - 3, 1, 7);
      return;
    }

    // Dazzling fractured vertical cosmic slit iris + prismatic flare!
    ctx.fillStyle = '#9d66ff';
    ctx.fillRect(ix - 3, iy - 2, 7, 5);
    ctx.fillStyle = centralActive ? '#ffffff' : '#ffe382';
    ctx.fillRect(ix - 2, iy - 2, 5, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ix - 1, iy - 2, 3, 5);
    ctx.fillStyle = '#090517';
    ctx.fillRect(ix, iy - 2, 1, 5);
    // Twin radiant horizontal paradox cross-sparks
    ctx.fillStyle = Math.sin(time * 9) > 0 ? '#9ce8ff' : '#ffe382';
    ctx.fillRect(ix - 4, iy, 1, 1);
    ctx.fillRect(ix + 4, iy, 1, 1);
    return;
  }

  // --- SCELRA BASE FOR OCULUS, CINDERMAW & PRISM-WEAVER ---
  if (variantId === 'cindermaw') {
    // Smoky volcanic amber sclera
    ctx.fillStyle = '#f2cc8f';
    ctx.fillRect(eyeCx - 6, eyeCy - 3, 12, 7);
    ctx.fillStyle = '#c95624';
    ctx.fillRect(eyeCx - 6, eyeCy - 3, 12, 1);
    ctx.fillRect(eyeCx - 6, eyeCy + 3, 12, 1);
  } else if (variantId === 'prism_weaver') {
    // Faceted icy diamond sclera
    ctx.fillStyle = '#dff8ff';
    ctx.fillRect(eyeCx - 6, eyeCy - 3, 12, 7);
    ctx.fillStyle = '#8fd8ff';
    ctx.fillRect(eyeCx - 6, eyeCy - 3, 12, 1);
    ctx.fillRect(eyeCx - 6, eyeCy - 2, 2, 5);
    ctx.fillRect(eyeCx + 4, eyeCy - 2, 2, 5);
  } else {
    // Classic warm parchment-ivory sclera
    ctx.fillStyle = '#f5eedc';
    ctx.fillRect(eyeCx - 6, eyeCy - 3, 12, 7);
    ctx.fillStyle = '#cfc3ab';
    ctx.fillRect(eyeCx - 6, eyeCy - 3, 12, 1);
  }

  // Bloodshot arterial veins when wounded
  if (wounded) {
    ctx.fillStyle = '#d92638';
    ctx.fillRect(eyeCx - 6, eyeCy - 1, 2, 1);
    ctx.fillRect(eyeCx - 5, eyeCy, 1, 1);
    ctx.fillRect(eyeCx + 4, eyeCy - 1, 2, 1);
    ctx.fillRect(eyeCx + 4, eyeCy + 1, 2, 1);
  }

  // --- IRIS & PUPIL ---
  if (centralActive) {
    ctx.fillStyle = lensCol;
    ctx.fillRect(ix - 3, iy - 3, 7, 7);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ix - 2, iy - 2, 5, 5);
    ctx.fillStyle = lensCol;
    ctx.fillRect(ix - 1, iy - 1, 3, 3);
  } else if (variantId === 'cindermaw') {
    // Scorching magma iris + razor reptile slit pupil!
    ctx.fillStyle = '#b82514';
    ctx.fillRect(ix - 3, iy - 2, 7, 5);
    ctx.fillStyle = '#ff6b1f';
    ctx.fillRect(ix - 2, iy - 2, 5, 5);
    ctx.fillStyle = '#ffe366';
    ctx.fillRect(ix - 1, iy - 2, 3, 5);
    ctx.fillStyle = '#120708';
    ctx.fillRect(ix, iy - 2, 1, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ix - 2, iy - 1, 1, 1);
  } else if (variantId === 'prism_weaver') {
    // Faceted diamond crystal iris with bright cross glint!
    ctx.fillStyle = '#2b70c9';
    ctx.fillRect(ix - 3, iy - 1, 7, 3);
    ctx.fillRect(ix - 1, iy - 3, 3, 7);
    ctx.fillStyle = '#6be8ff';
    ctx.fillRect(ix - 2, iy - 1, 5, 3);
    ctx.fillRect(ix - 1, iy - 2, 3, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ix - 1, iy - 1, 3, 3);
    ctx.fillStyle = '#182452';
    ctx.fillRect(ix, iy, 1, 1);
  } else {
    // Classic shaded Beholder iris
    ctx.fillStyle = '#5c3416';
    ctx.fillRect(ix - 3, iy - 2, 6, 5);
    ctx.fillStyle = lensCol;
    ctx.fillRect(ix - 2, iy - 2, 5, 5);
    ctx.fillStyle = '#140a08';
    ctx.fillRect(ix - 1, iy - 1, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ix - 1, iy - 1, 1, 1);
  }

  // --- EXPRESSIVE VARIANT-COLORED EYELIDS ---
  if (hurting || isBlinking) {
    ctx.fillStyle = vis.lidDark;
    ctx.fillRect(eyeCx - 6, eyeCy - 3, 12, 7);
    ctx.fillStyle = vis.lidLight;
    ctx.fillRect(eyeCx - 6, eyeCy - 3, 12, 2);
    ctx.fillStyle = INK;
    ctx.fillRect(eyeCx - 6, eyeCy, 12, 1);
  } else if (isFiring && !centralActive) {
    ctx.fillStyle = vis.lidDark;
    ctx.fillRect(eyeCx - 6, eyeCy - 3, 12, 2);
    ctx.fillRect(eyeCx - 6, eyeCy + 3, 12, 1);
    ctx.fillStyle = INK;
    ctx.fillRect(eyeCx - 6, eyeCy - 1, 12, 1);
  } else if (!centralActive) {
    ctx.fillStyle = vis.lidDark;
    ctx.fillRect(eyeCx - 6, eyeCy - 3, 2, 1);
    ctx.fillRect(eyeCx + 4, eyeCy - 3, 2, 1);
  }
}

/** Draws the live animated Central Eye (variant-specific), blinking/squinting eyelids, and visible Relic Mutations! */
export function drawBeholderFaceAndMutations(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  bodyX: number,
  bodyY: number,
  time: number,
  isFiring: boolean,
): void {
  const eyeCx = bodyX + 17;
  const eyeCy = bodyY + 13;
  const centralActive = player.centralActiveTimer > 0;
  const hurting = player.hitFlash > 0.08;
  const wounded =
    (player.maxRedHp > 0 && player.redHp <= player.maxRedHp * 0.5) ||
    (player.stats.bloodshotFury && player.redHp < player.maxRedHp);

  const lookX = Math.round(Math.cos(player.aimAngle) * 3.0);
  const lookY = Math.round(Math.sin(player.aimAngle) * 1.4);
  const lensCol = CENTRAL_LENSES[player.centralLens].color;

  const blinkCycle = time % 4.1;
  const isBlinking = !centralActive && blinkCycle > 3.94 && blinkCycle < 4.07;

  drawVariantCentralEye(
    ctx,
    player.variantId,
    eyeCx,
    eyeCy,
    lookX,
    lookY,
    lensCol,
    centralActive,
    isBlinking,
    isFiring,
    hurting,
    wounded,
    time,
  );

  // --- VISIBLE ON-BEHOLDER RELIC MUTATIONS (Classic Isaac Style!) ---

  // Ossified Hide / Bone Armor -> Pale ivory bone cheek plates flanking the Beholder
  if (player.boneArmor > 0 || player.relicIds.includes('bone_carapace_plate')) {
    ctx.fillStyle = INK;
    ctx.fillRect(bodyX + 3, bodyY + 13, 4, 8);
    ctx.fillRect(bodyX + 27, bodyY + 13, 4, 8);
    ctx.fillStyle = '#e8dec8';
    ctx.fillRect(bodyX + 4, bodyY + 14, 2, 6);
    ctx.fillRect(bodyX + 28, bodyY + 14, 2, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bodyX + 4, bodyY + 14, 1, 4);
  }

  // Glass Lens -> Glinting crystal specular ring framing the central eye
  if (player.stats.glassLens) {
    ctx.strokeStyle = '#99f0ff';
    ctx.lineWidth = 1;
    ctx.strokeRect(eyeCx - 6.5, eyeCy - 3.5, 13, 8);
  }

  // Cursed Monocle -> Tarnished gold monocle rim over central eye + dangling brass chain!
  if (player.stats.cursedMonocle) {
    ctx.fillStyle = '#e8b63d';
    ctx.fillRect(eyeCx - 6, eyeCy - 4, 12, 1);
    ctx.fillRect(eyeCx - 6, eyeCy + 4, 12, 1);
    ctx.fillRect(eyeCx - 7, eyeCy - 3, 1, 7);
    ctx.fillRect(eyeCx + 6, eyeCy - 3, 1, 7);
    ctx.fillStyle = '#cfa03c';
    ctx.fillRect(eyeCx + 7, eyeCy + 3, 1, 2);
    ctx.fillRect(eyeCx + 8, eyeCy + 5, 1, 2);
    ctx.fillRect(eyeCx + 7, eyeCy + 7, 1, 2);
    ctx.fillRect(eyeCx + 8, eyeCy + 9, 1, 2);
  }

  // Vampiric Fangs -> Extended crimson-tipped vampire fangs jutting from the maw!
  if (player.stats.vampiricFangs) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bodyX + 11, bodyY + 20, 2, 4);
    ctx.fillRect(bodyX + 21, bodyY + 20, 2, 4);
    ctx.fillStyle = '#e0283c';
    ctx.fillRect(bodyX + 11, bodyY + 24, 2, 2);
    ctx.fillRect(bodyX + 21, bodyY + 24, 2, 2);
  }

  // Third-Eye Crown -> Ornate floating golden circlet perched above the Beholder's brow!
  if (player.stats.thirdEyeCrown || player.stats.crownOfXanathos) {
    const isXanathos = player.stats.crownOfXanathos;
    const crY = bodyY - 2 + Math.round(Math.sin(time * 5) * 1);
    ctx.fillStyle = INK;
    ctx.fillRect(bodyX + 10, crY + 2, 14, 5);
    ctx.fillRect(bodyX + 15, crY, 4, 3);
    ctx.fillStyle = isXanathos ? '#ffe382' : '#e8b63d';
    ctx.fillRect(bodyX + 11, crY + 3, 12, 3);
    ctx.fillRect(bodyX + 11, crY + 1, 2, 3);
    ctx.fillRect(bodyX + 16, crY + 1, 2, 4);
    ctx.fillRect(bodyX + 21, crY + 1, 2, 3);
    ctx.fillStyle = isXanathos ? '#c77dff' : '#5ce1ff';
    ctx.fillRect(bodyX + 16, crY + 3, 2, 2);
  }

  // Polyp Stalk -> Twitching mini 9th phantom eye-bud sprouting from the crest!
  if (player.stats.polypStalk) {
    const vis = VARIANT_VISUALS[player.variantId];
    const sway = Math.round(Math.sin(time * 7) * 1.5);
    const px = bodyX + 17 + sway;
    const py = bodyY - 5;
    ctx.fillStyle = INK;
    ctx.fillRect(px - 2, py, 5, 6);
    ctx.fillStyle = vis.stalkMid;
    ctx.fillRect(px - 1, py + 3, 3, 3);
    ctx.fillStyle = '#ff70a6';
    ctx.fillRect(px - 1, py + 1, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px, py + 2, 1, 1);
  }
}

let cachedBeholderArt: BeholderArtBank | null = null;

export function getBeholderArt(): BeholderArtBank {
  if (!cachedBeholderArt) {
    const { eyeCups, eyeCupClosed, eyeCupClosedByVariant } = buildCompactEyeCups();
    const bodiesByVariant = {} as Record<BeholderVariantId, BeholderMoodSet>;
    for (const vid of ALL_VARIANTS) {
      bodiesByVariant[vid] = {
        idle: buildBeholderBody(vid, 'idle'),
        firing: buildBeholderBody(vid, 'firing'),
        roar: buildBeholderBody(vid, 'roar'),
        wince: buildBeholderBody(vid, 'wince'),
      };
    }
    cachedBeholderArt = {
      bodies: bodiesByVariant.oculus,
      bodiesByVariant,
      eyeCups,
      eyeCupClosed,
      eyeCupClosedByVariant,
    };
  }
  return cachedBeholderArt;
}

const variantPortraitCache = new Map<string, string>();

/** Returns a cached crisp 34x34 pixel-art Beholder bust data URL (body + variant central eye) for UI cards! */
export function getVariantPortraitDataUrl(variantId: BeholderVariantId, lensId: CentralLensId): string {
  const key = `${variantId}:${lensId}`;
  const cached = variantPortraitCache.get(key);
  if (cached) return cached;

  const art = getBeholderArt();
  const c = makeCanvas(34, 34);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const body = art.bodiesByVariant[variantId]?.idle ?? art.bodies.idle;
  ctx.drawImage(body, 0, 0);
  drawVariantCentralEye(
    ctx,
    variantId,
    17,
    13,
    0,
    0,
    CENTRAL_LENSES[lensId].color,
    false,
    false,
    false,
    false,
    false,
    0.5,
  );

  const url = c.toDataURL();
  variantPortraitCache.set(key, url);
  return url;
}
