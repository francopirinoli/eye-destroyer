import { NpcId } from '../game/types';

export interface NpcSpriteSet {
  /** 4-frame expressive 24x28 Underdark pixel-art world sprites */
  frames: [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement];
  /** 40x40 bespoke hand-crafted pixel-art RPG dialogue portrait */
  portrait: HTMLCanvasElement;
}

const INK = '#0b0812';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string): void {
  ctx.fillStyle = col;
  ctx.fillRect(x, y, w, h);
}

function drawOutline(c: HTMLCanvasElement, color = INK): void {
  const w = c.width;
  const h = c.height;
  const ctx = c.getContext('2d')!;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = d[i * 4 + 3] > 20 ? 1 : 0;
  ctx.fillStyle = color;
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

function initPortraitCanvas(bgTop: string, bgBot: string, border: string, glowCol: string): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const [c, ctx] = makeCanvas(40, 40);
  px(ctx, 0, 0, 40, 40, INK);
  px(ctx, 1, 1, 38, 19, bgTop);
  px(ctx, 1, 20, 38, 19, bgBot);
  // Subtle recessed arch lighting halo behind character head
  ctx.fillStyle = glowCol;
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.arc(20, 20, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Gilded/themed RPG corner brackets
  px(ctx, 1, 1, 5, 1, border);
  px(ctx, 1, 1, 1, 5, border);
  px(ctx, 34, 1, 5, 1, border);
  px(ctx, 38, 1, 1, 5, border);
  px(ctx, 1, 38, 5, 1, border);
  px(ctx, 1, 34, 1, 5, border);
  px(ctx, 34, 38, 5, 1, border);
  px(ctx, 38, 34, 1, 5, border);
  return [c, ctx];
}

// =========================================================================
// 1. MORGATH IRON-BEARD — Duergar Black-Market Smuggler (24x28, 4 frames)
// =========================================================================
function drawMorgathFrame(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(24, 28);
  const bob = frame === 1 || frame === 3 ? 1 : 0;
  const blink = frame === 2;
  const lanternSwing = frame === 1 ? -1 : frame === 3 ? 1 : 0;

  // Heavy smuggler backpack peeking behind left shoulder stuffed with glowing loot & eye-jar!
  px(ctx, 2, 8 + bob, 6, 11, '#3b2419');
  px(ctx, 3, 9 + bob, 4, 8, '#5c3a26');
  px(ctx, 2, 6 + bob, 4, 3, '#5ce1ff'); // glowing potion jar sticking out!
  px(ctx, 3, 6 + bob, 2, 1, '#ffffff');
  px(ctx, 5, 7 + bob, 2, 2, '#ffd54f'); // gold glint!

  // Heavy iron-shod dwarf boots
  px(ctx, 6, 23, 4, 3, '#33221a');
  px(ctx, 13, 23, 4, 3, '#33221a');
  px(ctx, 6, 23, 2, 1, '#7a5238');
  px(ctx, 13, 23, 2, 1, '#7a5238');

  // Stocky dark-iron trenchcoat & riveted leather apron
  px(ctx, 5, 13 + bob, 13, 10, '#222a38');
  px(ctx, 6, 13 + bob, 11, 9, '#374459');
  px(ctx, 7, 13 + bob, 4, 7, '#4f627d'); // top-left highlight
  px(ctx, 7, 18 + bob, 9, 4, '#593c28'); // heavy smuggler belt pouch
  px(ctx, 10, 19 + bob, 3, 2, '#e8b948'); // brass buckle
  px(ctx, 11, 19 + bob, 1, 1, '#fff5b8');

  // Broad Duergar grey head, steel miner skullcap & lantern brow gem!
  px(ctx, 6, 4 + bob, 11, 5, '#4b5569');
  px(ctx, 7, 3 + bob, 9, 3, '#7b8aa3');
  px(ctx, 8, 3 + bob, 5, 1, '#c4d4eb');
  px(ctx, 10, 5 + bob, 3, 2, '#ffd54f'); // brass miner plate
  px(ctx, 6, 8 + bob, 11, 5, '#6d7785'); // ashen grey Duergar skin
  px(ctx, 7, 8 + bob, 8, 3, '#8b96a6');
  // Fierce squinting amber eyes (blinks on frame 2!)
  px(ctx, 7, 9 + bob, 3, 1, '#26202e');
  px(ctx, 13, 9 + bob, 3, 1, '#26202e');
  if (!blink) {
    px(ctx, 8, 10 + bob, 2, 1, '#ffe066');
    px(ctx, 13, 10 + bob, 2, 1, '#ffe066');
  }

  // Forked soot-white beard braided with gleaming gold rings!
  px(ctx, 6, 12 + bob, 11, 6, '#96938c');
  px(ctx, 7, 12 + bob, 9, 5, '#cfc9be');
  px(ctx, 8, 12 + bob, 6, 2, '#f2ede4');
  px(ctx, 7, 16 + bob, 3, 3, '#b8b2a6');
  px(ctx, 13, 16 + bob, 3, 3, '#b8b2a6');
  px(ctx, 7, 17 + bob, 3, 1, '#e8b948'); // gold braid ring L
  px(ctx, 13, 17 + bob, 3, 1, '#e8b948'); // gold braid ring R

  // Outstretched hand holding bobbing Black-Loch glowing cyan lantern!
  const lx = 18 + lanternSwing;
  const ly = 12 - bob;
  px(ctx, 17, 13 + bob, 2, 2, '#8b96a6');
  px(ctx, lx, ly - 1, 4, 1, '#d4a64a');
  px(ctx, lx, ly, 4, 7, '#1d4a5c');
  px(ctx, lx + 1, ly + 1, 2, 5, '#5ce1ff');
  px(ctx, lx + 1, ly + 2, 1, 3, '#ffffff');
  px(ctx, lx, ly + 6, 4, 1, '#a87d28');

  drawOutline(c);
  return c;
}

function drawMorgathPortrait(): HTMLCanvasElement {
  const [c, ctx] = initPortraitCanvas('#122436', '#0a1421', '#5ce1ff', '#5ce1ff');
  // Broad iron-armored shoulders & smuggler cloak
  px(ctx, 6, 27, 28, 12, '#222a38');
  px(ctx, 8, 28, 24, 11, '#374459');
  px(ctx, 9, 28, 8, 9, '#4f627d');
  px(ctx, 27, 28, 6, 10, '#2a6b7d'); // cyan lantern rim light on right shoulder!
  // Steel skullcap with rivets & brass mining crest
  px(ctx, 10, 6, 20, 9, '#4b5569');
  px(ctx, 12, 5, 16, 6, '#7b8aa3');
  px(ctx, 14, 5, 10, 2, '#cfe0f5');
  px(ctx, 18, 8, 4, 4, '#e8b948');
  px(ctx, 19, 9, 2, 2, '#fff8c4');
  // Broad weathered Duergar face & bulbous nose
  px(ctx, 11, 14, 18, 11, '#6d7785');
  px(ctx, 12, 14, 14, 8, '#8b96a6');
  px(ctx, 18, 17, 4, 4, '#a2adbd'); // nose highlight
  // Bushy furrowed silver eyebrows & shrewd amber eyes
  px(ctx, 12, 15, 6, 2, '#ded9cf');
  px(ctx, 22, 15, 6, 2, '#ded9cf');
  px(ctx, 13, 17, 4, 2, INK);
  px(ctx, 23, 17, 4, 2, INK);
  px(ctx, 14, 17, 2, 2, '#ffe066');
  px(ctx, 24, 17, 2, 2, '#ffe066');
  px(ctx, 14, 17, 1, 1, '#ffffff');
  px(ctx, 24, 17, 1, 1, '#ffffff');
  // Colossal forked braided soot-white beard with golden rings!
  px(ctx, 10, 22, 20, 14, '#8f8b84');
  px(ctx, 12, 22, 16, 12, '#cfc9be');
  px(ctx, 13, 22, 12, 4, '#f5f0e6');
  px(ctx, 18, 23, 4, 2, '#3a2229'); // grumbling mouth
  px(ctx, 12, 30, 5, 2, '#e8b948'); // gold ring L
  px(ctx, 23, 30, 5, 2, '#e8b948'); // gold ring R
  px(ctx, 13, 30, 2, 1, '#fff5b8');
  px(ctx, 24, 30, 2, 1, '#fff5b8');
  // Glowing cyan lantern edge on right margin
  px(ctx, 32, 22, 5, 10, '#1c4d5e');
  px(ctx, 33, 24, 3, 6, '#5ce1ff');
  px(ctx, 34, 25, 1, 4, '#ffffff');
  return c;
}

// =========================================================================
// 2. VAELORA OF HOUSE XORLARRIN — Drow Pact Broker (24x28, 4 frames)
// =========================================================================
function drawVaeloraFrame(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(24, 28);
  const floatOrb = frame === 1 ? -2 : frame === 2 ? -1 : frame === 3 ? 1 : 0;
  const shimmer = frame === 1 || frame === 3;

  // Sweeping gothic velvet-violet spidersilk gown with gilded hem
  px(ctx, 6, 13, 12, 13, '#240c33');
  px(ctx, 7, 13, 10, 12, '#471966');
  px(ctx, 8, 14, 6, 10, '#6e2899');
  px(ctx, 10, 15, 4, 10, '#9e42d4');
  px(ctx, 11, 16, 2, 8, '#e8b948'); // golden spider-sash
  px(ctx, 6, 24, 12, 2, '#d4a64a'); // gilded hem

  // Towering jagged Drow spider-silk collar
  px(ctx, 4, 8, 16, 6, '#2d0f42');
  px(ctx, 5, 8, 3, 4, '#6e2899');
  px(ctx, 16, 8, 3, 4, '#6e2899');
  px(ctx, 5, 8, 2, 2, '#e07aff');
  px(ctx, 17, 8, 2, 2, '#e07aff');
  // Ruby spider brooch at throat
  px(ctx, 11, 13, 2, 2, '#ff3864');
  px(ctx, 11, 13, 1, 1, '#ffb8cc');

  // Flowing platinum-silver Drow hair & sharp pointed ears!
  px(ctx, 5, 3, 14, 9, '#b8c4d9');
  px(ctx, 6, 2, 12, 5, '#e8f0fa');
  px(ctx, 8, 2, 7, 2, '#ffffff');
  px(ctx, 4, 7, 2, 6, '#c8d4e6'); // silver side locks
  px(ctx, 18, 7, 2, 6, '#c8d4e6');
  px(ctx, 5, 7, 2, 2, '#3d3357'); // pointed ears
  px(ctx, 17, 7, 2, 2, '#3d3357');

  // Obsidian-violet regal Drow face & glowing crimson-magenta eyes
  px(ctx, 8, 6, 8, 6, '#282038');
  px(ctx, 9, 6, 6, 5, '#3e3357');
  px(ctx, 9, 8, 2, 1, shimmer ? '#ff85b3' : '#ff386e');
  px(ctx, 13, 8, 2, 1, shimmer ? '#ff85b3' : '#ff386e');

  // Hovering Eldritch Crimson-Violet Pact Rune Orb!
  px(ctx, 18, 12 + floatOrb, 5, 5, '#4d1066');
  px(ctx, 19, 13 + floatOrb, 3, 3, shimmer ? '#ff6be0' : '#d45cff');
  px(ctx, 20, 14 + floatOrb, 1, 1, '#ffffff');

  drawOutline(c);
  return c;
}

function drawVaeloraPortrait(): HTMLCanvasElement {
  const [c, ctx] = initPortraitCanvas('#210a33', '#10051c', '#e07aff', '#d448ff');
  // Towering gothic spider-silk collar & crimson brooch
  px(ctx, 5, 22, 30, 17, '#2d0f42');
  px(ctx, 7, 23, 26, 16, '#4f1e6b');
  px(ctx, 5, 19, 6, 9, '#7b2ca6');
  px(ctx, 29, 19, 6, 9, '#7b2ca6');
  px(ctx, 6, 20, 2, 5, '#e07aff');
  px(ctx, 32, 20, 2, 5, '#e07aff');
  px(ctx, 17, 30, 6, 6, '#d4a64a');
  px(ctx, 18, 31, 4, 4, '#ff2e63');
  px(ctx, 19, 32, 2, 1, '#ffd4e0');
  // Cascading platinum-silver Drow hair framing obsidian face
  px(ctx, 9, 5, 22, 24, '#aebbd1');
  px(ctx, 11, 4, 18, 12, '#e3ecfa');
  px(ctx, 13, 4, 12, 4, '#ffffff');
  // Pointed Drow ears
  px(ctx, 7, 16, 4, 4, '#3e3357');
  px(ctx, 29, 16, 4, 4, '#3e3357');
  px(ctx, 8, 17, 2, 2, '#5c4d7d');
  px(ctx, 30, 17, 2, 2, '#5c4d7d');
  // Sculpted obsidian-violet Drow face
  px(ctx, 12, 12, 16, 15, '#282038');
  px(ctx, 13, 12, 14, 13, '#3e3357');
  px(ctx, 14, 13, 8, 6, '#524470');
  // Sharp arched silver brows + luminous magenta-crimson eyes + knowing smirk
  px(ctx, 13, 15, 5, 1, '#e8f0fa');
  px(ctx, 22, 15, 5, 1, '#e8f0fa');
  px(ctx, 14, 17, 4, 2, '#ff2e73');
  px(ctx, 22, 17, 4, 2, '#ff2e73');
  px(ctx, 15, 17, 2, 1, '#ffffff');
  px(ctx, 23, 17, 2, 1, '#ffffff');
  px(ctx, 18, 23, 5, 1, '#b83d78');
  px(ctx, 22, 22, 2, 1, '#e07aff');
  // Floating glowing pact sigil spark
  px(ctx, 32, 8, 4, 4, '#e07aff');
  px(ctx, 33, 9, 2, 2, '#ffffff');
  return c;
}

// =========================================================================
// 3. OLD TINK-SPINDLE — Svirfneblin Deep-Gnome Artificer (24x28, 4 frames)
// =========================================================================
function drawTinkFrame(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(24, 28);
  const bob = frame === 1 || frame === 3 ? 1 : 0;
  const spark = frame === 2 || frame === 3;

  // Stubby gnome boots
  px(ctx, 7, 23, 4, 3, '#4a3525');
  px(ctx, 13, 23, 4, 3, '#4a3525');

  // Compact teal artificer leather coat + gear-packed toolbelt
  px(ctx, 6, 15 + bob, 12, 8, '#174040');
  px(ctx, 7, 15 + bob, 10, 7, '#286966');
  px(ctx, 8, 15 + bob, 4, 5, '#429c94');
  px(ctx, 6, 19 + bob, 12, 2, '#7d522c'); // leather belt
  px(ctx, 9, 19 + bob, 2, 2, '#ffe066');
  px(ctx, 13, 19 + bob, 2, 2, '#6ef0d4');

  // Bald slate-stone Deep Gnome cranium & oversized pointed ears!
  px(ctx, 7, 6 + bob, 10, 9, '#7d756e');
  px(ctx, 8, 6 + bob, 8, 4, '#aba29a');
  px(ctx, 9, 6 + bob, 4, 2, '#d4cbc3'); // gleaming bald pate
  px(ctx, 4, 10 + bob, 3, 3, '#8f8780'); // big left gnome ear
  px(ctx, 17, 10 + bob, 3, 3, '#8f8780'); // big right gnome ear

  // Giant brass Artificer Magnifying Goggles (cyan + amber lenses!)
  px(ctx, 6, 9 + bob, 5, 5, '#c48d24');
  px(ctx, 13, 9 + bob, 5, 5, '#c48d24');
  px(ctx, 11, 11 + bob, 2, 1, '#ffe066');
  px(ctx, 7, 10 + bob, 3, 3, '#54f0d4');
  px(ctx, 14, 10 + bob, 3, 3, '#ffe066');
  px(ctx, 7, 10 + bob, 1, 1, '#ffffff');
  px(ctx, 14, 10 + bob, 1, 1, '#ffffff');

  // Fluffy snow-white mustache!
  px(ctx, 8, 14 + bob, 8, 2, '#f0ebe1');
  px(ctx, 7, 15 + bob, 3, 1, '#d6cfc2');
  px(ctx, 14, 15 + bob, 3, 1, '#d6cfc2');

  // Sparking enchanted brass wrench held up on right!
  const wy = frame === 1 ? 11 : frame === 3 ? 13 : 12;
  px(ctx, 19, wy, 2, 8, '#c48d24');
  px(ctx, 18, wy - 1, 4, 3, '#ffe066');
  px(ctx, 19, wy - 1, 2, 1, '#174040');
  if (spark) {
    px(ctx, 19, wy - 3, 2, 2, '#6ef0d4');
    px(ctx, 21, wy - 2, 1, 1, '#ffffff');
  }

  drawOutline(c);
  return c;
}

function drawTinkPortrait(): HTMLCanvasElement {
  const [c, ctx] = initPortraitCanvas('#0d2629', '#08171c', '#6ef0d4', '#4af5d8');
  // Teal artificer collar & brass gear clasp
  px(ctx, 8, 29, 24, 10, '#1c4d4c');
  px(ctx, 10, 30, 20, 9, '#2e7a75');
  px(ctx, 17, 31, 6, 5, '#e8b948');
  px(ctx, 19, 32, 2, 3, '#6ef0d4');
  // Big Deep-Gnome pointed ears
  px(ctx, 4, 17, 6, 5, '#8f8780');
  px(ctx, 30, 17, 6, 5, '#8f8780');
  px(ctx, 5, 18, 4, 2, '#b5aca4');
  px(ctx, 31, 18, 4, 2, '#b5aca4');
  // Round shiny bald slate-stone head
  px(ctx, 10, 7, 20, 20, '#7d756e');
  px(ctx, 12, 6, 16, 18, '#9e968e');
  px(ctx, 14, 7, 9, 4, '#cfc6be');
  px(ctx, 15, 7, 4, 2, '#ebe4dc');
  // Oversized Dual-Lens Brass Artificer Goggles!
  px(ctx, 8, 13, 24, 3, '#6e4923'); // leather strap
  px(ctx, 9, 12, 10, 10, '#b8821d');
  px(ctx, 21, 12, 10, 10, '#b8821d');
  px(ctx, 10, 13, 8, 8, '#ffe066');
  px(ctx, 22, 13, 8, 8, '#ffe066');
  px(ctx, 11, 14, 6, 6, '#3ee8c8'); // cyan lens
  px(ctx, 23, 14, 6, 6, '#ffaa38'); // amber lens
  px(ctx, 12, 15, 2, 2, '#ffffff');
  px(ctx, 24, 15, 2, 2, '#ffffff');
  px(ctx, 19, 16, 2, 2, '#ffe066');
  // Big cheerful snow-white walrus mustache
  px(ctx, 11, 23, 18, 5, '#ded8ce');
  px(ctx, 12, 23, 16, 3, '#ffffff');
  px(ctx, 18, 21, 4, 3, '#b5aca4'); // bulbous nose
  return c;
}

// =========================================================================
// 4. SLY-TOOTH GRISK — Goblin Casino Pit-Boss (24x28, 4 frames)
// =========================================================================
function drawGriskFrame(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(24, 28);
  const bob = frame === 1 || frame === 3 ? 1 : 0;
  const dieY = frame === 0 ? 13 : frame === 1 ? 10 : frame === 2 ? 9 : 11;

  // Pointed velvet gambler shoes
  px(ctx, 6, 23, 5, 3, '#24182e');
  px(ctx, 13, 23, 5, 3, '#24182e');

  // Flashy crimson-and-gold croupier tailcoat & gold buttons
  px(ctx, 6, 14 + bob, 12, 9, '#6e1628');
  px(ctx, 7, 14 + bob, 10, 8, '#b5263f');
  px(ctx, 8, 14 + bob, 4, 6, '#e0415c');
  px(ctx, 11, 15 + bob, 2, 7, '#ffd54f');

  // Wide pointed goblin ears + mischievous jade face!
  px(ctx, 2, 9 + bob, 5, 3, '#528c4a');
  px(ctx, 17, 9 + bob, 5, 3, '#528c4a');
  px(ctx, 7, 8 + bob, 10, 7, '#6eb062');
  px(ctx, 8, 8 + bob, 7, 4, '#94d485');
  // Shrewd glowing amber eyes + iconic GOLD-TOOTH GRIN!
  px(ctx, 8, 9 + bob, 2, 2, '#ffe066');
  px(ctx, 14, 9 + bob, 2, 2, '#ffe066');
  px(ctx, 8, 12 + bob, 8, 2, INK);
  px(ctx, 9, 12 + bob, 2, 1, '#ffffff');
  px(ctx, 12, 12 + bob, 2, 1, '#ffd54f'); // gleaming GOLD TOOTH!
  px(ctx, 14, 12 + bob, 1, 1, '#ffffff');

  // Tilted plum gambler hat with gold band & scarlet feather!
  px(ctx, 4, 6 + bob, 16, 2, '#3d1c5e');
  px(ctx, 7, 2 + bob, 10, 4, '#592985');
  px(ctx, 8, 2 + bob, 6, 2, '#8242b8');
  px(ctx, 6, 6 + bob, 12, 1, '#ffd54f');
  px(ctx, 16, 1 + bob, 3, 4, '#ff4757');
  px(ctx, 17, 1 + bob, 1, 2, '#ffe066');

  // Juggled glowing ivory skull-die floating beside hand!
  px(ctx, 19, dieY, 4, 4, '#fff5d6');
  px(ctx, 20, dieY + 1, 1, 1, '#ff3849');
  px(ctx, 22, dieY + 2, 1, 1, '#ff3849');

  drawOutline(c);
  return c;
}

function drawGriskPortrait(): HTMLCanvasElement {
  const [c, ctx] = initPortraitCanvas('#2e131e', '#170810', '#ffd54f', '#ff596c');
  // Flashy crimson-gold croupier shoulders
  px(ctx, 6, 28, 28, 11, '#7d1c2e');
  px(ctx, 8, 29, 24, 10, '#b5283f');
  px(ctx, 18, 29, 4, 10, '#ffd54f');
  // Big pointed jade goblin ears
  px(ctx, 2, 16, 8, 5, '#4b8244');
  px(ctx, 30, 16, 8, 5, '#4b8244');
  px(ctx, 4, 17, 5, 2, '#82c474');
  px(ctx, 31, 17, 5, 2, '#82c474');
  // Shrewd green goblin face
  px(ctx, 10, 12, 20, 16, '#629c59');
  px(ctx, 12, 13, 15, 12, '#84c476');
  // Tilted plum gambler hat + gold band + crimson feather
  px(ctx, 6, 9, 28, 4, '#3a1a59');
  px(ctx, 11, 3, 18, 7, '#5c2b8a');
  px(ctx, 13, 4, 10, 3, '#8847bf');
  px(ctx, 10, 10, 20, 2, '#ffd54f');
  px(ctx, 28, 2, 5, 7, '#ff3d54');
  px(ctx, 30, 3, 2, 3, '#ffe066');
  // Sly amber eyes + HUGE toothy grin with gleaming GOLD TOOTH!
  px(ctx, 12, 16, 5, 3, INK);
  px(ctx, 23, 16, 5, 3, INK);
  px(ctx, 13, 16, 3, 2, '#ffe066');
  px(ctx, 24, 16, 3, 2, '#ffe066');
  px(ctx, 14, 16, 1, 1, '#ffffff');
  px(ctx, 25, 16, 1, 1, '#ffffff');
  px(ctx, 12, 22, 16, 4, INK);
  px(ctx, 13, 23, 3, 2, '#ffffff');
  px(ctx, 17, 23, 3, 2, '#ffffff');
  px(ctx, 21, 23, 3, 2, '#ffd54f'); // SIGNATURE GOLD TOOTH!
  px(ctx, 22, 23, 1, 1, '#ffffff');
  px(ctx, 25, 23, 2, 2, '#ffffff');
  return c;
}

// =========================================================================
// 5. BARNABY THE POLITE ILLITHID — Retired Mind Flayer Scholar (24x28, 4 frames)
// =========================================================================
function drawBarnabyFrame(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(24, 28);
  const sway = frame === 1 ? 1 : frame === 3 ? -1 : 0;
  const steamY = frame % 2 === 0 ? 0 : -1;

  // Scholarly indigo-plum velvet robe & warm tweed waistcoat
  px(ctx, 6, 14, 12, 12, '#241b3d');
  px(ctx, 7, 14, 10, 11, '#3e3066');
  px(ctx, 8, 14, 4, 9, '#58458c');
  px(ctx, 10, 15, 5, 9, '#7a5230'); // tweed waistcoat
  px(ctx, 11, 15, 3, 2, '#ffd54f'); // dapper golden bow-tie!

  // Bulbous mauve-violet Illithid scholar cranium
  px(ctx, 6, 3, 12, 10, '#6e4e8f');
  px(ctx, 7, 2, 10, 6, '#9c78bf');
  px(ctx, 8, 3, 6, 3, '#c8a8eb');
  px(ctx, 9, 3, 3, 1, '#ebd9ff');

  // Tiny brass pince-nez spectacles gleaming on brow!
  px(ctx, 7, 7, 4, 3, '#ffd54f');
  px(ctx, 13, 7, 4, 3, '#ffd54f');
  px(ctx, 11, 8, 2, 1, '#ffd54f');
  px(ctx, 8, 8, 2, 1, '#e8fcff');
  px(ctx, 14, 8, 2, 1, '#e8fcff');

  // 4 polite wriggling scholarly face-tentacles!
  px(ctx, 7, 11, 2, 6, '#624280');
  px(ctx, 10 + sway, 11, 2, 7, '#8e6ab0');
  px(ctx, 13 - sway, 11, 2, 7, '#8e6ab0');
  px(ctx, 15, 11, 2, 5, '#624280');

  // Steaming porcelain teacup held gracefully to the right!
  px(ctx, 18, 16, 4, 4, '#f0e8d8');
  px(ctx, 19, 17, 2, 2, '#b8804a');
  px(ctx, 19, 13 + steamY, 1, 2, '#d9f5ff');
  px(ctx, 21, 12 - steamY, 1, 2, '#ffffff');

  drawOutline(c);
  return c;
}

function drawBarnabyPortrait(): HTMLCanvasElement {
  const [c, ctx] = initPortraitCanvas('#1a1333', '#0e0a1f', '#c799ff', '#a86eff');
  // Scholarly indigo coat, tweed vest & golden bow-tie
  px(ctx, 6, 28, 28, 11, '#2b214a');
  px(ctx, 8, 29, 24, 10, '#443570');
  px(ctx, 15, 30, 10, 9, '#7a5230');
  px(ctx, 16, 29, 8, 4, '#ffd54f');
  px(ctx, 19, 30, 2, 2, '#ff6b78');
  // Bulbous veined mauve-violet Illithid cranium
  px(ctx, 10, 5, 20, 17, '#6e4e8f');
  px(ctx, 12, 4, 16, 12, '#9c78bf');
  px(ctx, 14, 5, 10, 5, '#c8a8eb');
  px(ctx, 15, 6, 5, 2, '#f0e0ff');
  // Brass reading spectacles with bright scholarly lenses!
  px(ctx, 10, 14, 8, 6, '#e8b948');
  px(ctx, 22, 14, 8, 6, '#e8b948');
  px(ctx, 18, 16, 4, 2, '#e8b948');
  px(ctx, 11, 15, 6, 4, '#e6fcff');
  px(ctx, 23, 15, 6, 4, '#e6fcff');
  px(ctx, 13, 16, 2, 2, '#241838');
  px(ctx, 25, 16, 2, 2, '#241838');
  px(ctx, 12, 15, 1, 1, '#ffffff');
  px(ctx, 24, 15, 1, 1, '#ffffff');
  // 4 gently curled mauve face-tentacles draping over bow-tie
  px(ctx, 12, 21, 3, 10, '#624280');
  px(ctx, 16, 21, 3, 12, '#8e6ab0');
  px(ctx, 21, 21, 3, 12, '#8e6ab0');
  px(ctx, 25, 21, 3, 10, '#624280');
  px(ctx, 16, 22, 1, 8, '#c8a8eb');
  px(ctx, 21, 22, 1, 8, '#c8a8eb');
  // Little steaming porcelain teacup corner flourish
  px(ctx, 31, 28, 6, 6, '#f0e8d8');
  px(ctx, 32, 29, 4, 2, '#a36e3b');
  px(ctx, 33, 24, 1, 3, '#d9f5ff');
  return c;
}

let cachedNpcAtlas: Record<NpcId, NpcSpriteSet> | null = null;

export function getNpcAtlas(): Record<NpcId, NpcSpriteSet> {
  if (cachedNpcAtlas) return cachedNpcAtlas;

  cachedNpcAtlas = {
    morgath: {
      frames: [drawMorgathFrame(0), drawMorgathFrame(1), drawMorgathFrame(2), drawMorgathFrame(3)],
      portrait: drawMorgathPortrait(),
    },
    vaelora: {
      frames: [drawVaeloraFrame(0), drawVaeloraFrame(1), drawVaeloraFrame(2), drawVaeloraFrame(3)],
      portrait: drawVaeloraPortrait(),
    },
    tink: {
      frames: [drawTinkFrame(0), drawTinkFrame(1), drawTinkFrame(2), drawTinkFrame(3)],
      portrait: drawTinkPortrait(),
    },
    grisk: {
      frames: [drawGriskFrame(0), drawGriskFrame(1), drawGriskFrame(2), drawGriskFrame(3)],
      portrait: drawGriskPortrait(),
    },
    barnaby: {
      frames: [drawBarnabyFrame(0), drawBarnabyFrame(1), drawBarnabyFrame(2), drawBarnabyFrame(3)],
      portrait: drawBarnabyPortrait(),
    },
  };
  return cachedNpcAtlas;
}
