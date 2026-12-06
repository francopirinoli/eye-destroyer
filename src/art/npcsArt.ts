import { NpcId } from '../game/types';

export interface NpcSpriteSet {
  /** 2-frame animated 20x24 pixel-art world sprites */
  frames: [HTMLCanvasElement, HTMLCanvasElement];
  /** 32x32 crisp pixel-art RPG dialogue portrait */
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

/** 1. MORGATH IRON-BEARD — Grumpy Duergar Black-Market Smuggler (grey skin, iron-ringed beard, glowing cyan lantern) */
function drawMorgathFrame(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(20, 24);
  const bob = frame === 1 ? 1 : 0;

  // Heavy leather boots
  px(ctx, 4, 20, 4, 3, INK);
  px(ctx, 11, 20, 4, 3, INK);
  px(ctx, 5, 20, 2, 2, '#5c3c28');
  px(ctx, 12, 20, 2, 2, '#5c3c28');

  // Stocky dark-iron apron & cloak
  px(ctx, 2, 10 + bob, 15, 11, INK);
  px(ctx, 3, 11 + bob, 13, 9, '#2b3342');
  px(ctx, 4, 11 + bob, 11, 8, '#3f4b5e');
  px(ctx, 6, 15 + bob, 7, 5, '#5e402c'); // leather smuggler pouch belt
  px(ctx, 8, 16 + bob, 3, 2, '#e8b948'); // brass buckle

  // Broad Duergar grey head & iron helm rim
  px(ctx, 4, 3 + bob, 11, 9, INK);
  px(ctx, 5, 4 + bob, 9, 4, '#5a6375'); // steel skullcap
  px(ctx, 6, 4 + bob, 7, 1, '#99a8bf');
  px(ctx, 5, 7 + bob, 9, 4, '#7c8591'); // ashen grey Duergar face
  // Fierce squinting amber eyes
  px(ctx, 6, 8 + bob, 2, 1, '#ffe066');
  px(ctx, 11, 8 + bob, 2, 1, '#ffe066');

  // Thick forked soot-white beard braided with iron & gold rings!
  px(ctx, 4, 10 + bob, 11, 7, INK);
  px(ctx, 5, 10 + bob, 9, 5, '#b8b4ad');
  px(ctx, 6, 10 + bob, 7, 3, '#dedad2');
  px(ctx, 6, 14 + bob, 2, 2, '#e8b948'); // gold beard ring
  px(ctx, 11, 14 + bob, 2, 2, '#e8b948');

  // Held glowing cyan Black-Loch smuggling lantern (bobs gently!)
  const ly = 11 - bob;
  px(ctx, 15, ly, 5, 7, INK);
  px(ctx, 16, ly + 1, 3, 5, '#5ce1ff');
  px(ctx, 17, ly + 2, 1, 3, '#ffffff');
  px(ctx, 16, ly, 3, 1, '#d4a64a');
  return c;
}

/** 2. VAELORA OF HOUSE XORLARRIN — Velvet-Tongued Drow Pact Broker (obsidian skin, silver hair, spidersilk & violet orb) */
function drawVaeloraFrame(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(20, 24);
  const bob = frame === 1 ? -1 : 0;

  // Flowing violet-black spidersilk gown
  px(ctx, 4, 10, 12, 13, INK);
  px(ctx, 5, 11, 10, 11, '#2d123d');
  px(ctx, 6, 11, 8, 10, '#4f1e6b');
  px(ctx, 8, 12, 4, 9, '#8234a8'); // silk trim
  px(ctx, 9, 13, 2, 7, '#d4a64a'); // gold spider-brooch Sash

  // High gothic Drow collar
  px(ctx, 3, 7, 14, 5, INK);
  px(ctx, 4, 8, 12, 3, '#3b154d');
  px(ctx, 4, 8, 2, 2, '#e07aff');
  px(ctx, 14, 8, 2, 2, '#e07aff');

  // Cascading silver-white Drow hair & pointed ears
  px(ctx, 4, 2, 12, 8, INK);
  px(ctx, 5, 3, 10, 4, '#d9e0eb');
  px(ctx, 6, 3, 8, 2, '#ffffff');
  px(ctx, 4, 6, 2, 4, '#c2ccd9');
  px(ctx, 14, 6, 2, 4, '#c2ccd9');

  // Obsidian-violet Drow face & glowing crimson-magenta eyes
  px(ctx, 6, 5, 8, 5, '#2b243b');
  px(ctx, 7, 6, 6, 3, '#3f3557');
  px(ctx, 7, 7, 2, 1, '#ff4d88');
  px(ctx, 11, 7, 2, 1, '#ff4d88');

  // Floating purple Pact Contract Orb beside hand!
  px(ctx, 15, 10 + bob, 4, 4, INK);
  px(ctx, 16, 11 + bob, 2, 2, '#e07aff');
  px(ctx, 16, 11 + bob, 1, 1, '#ffffff');
  return c;
}

/** 3. OLD TINK-SPINDLE — Elderly Svirfneblin Artificer (short Deep Gnome, giant brass goggles, glowing teal wrench) */
function drawTinkFrame(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(20, 24);
  const bob = frame === 1 ? 1 : 0;

  // Stubby gnome boots
  px(ctx, 5, 20, 4, 3, INK);
  px(ctx, 11, 20, 4, 3, INK);
  px(ctx, 6, 20, 2, 2, '#4a3525');
  px(ctx, 12, 20, 2, 2, '#4a3525');

  // Compact tinker coat with brass gear-belt
  px(ctx, 4, 13 + bob, 12, 8, INK);
  px(ctx, 5, 14 + bob, 10, 6, '#1f4f4d');
  px(ctx, 6, 14 + bob, 8, 5, '#2f7570');
  px(ctx, 5, 17 + bob, 10, 2, '#8c6239');
  px(ctx, 9, 17 + bob, 2, 2, '#ffe066');

  // Bald slate-stone Deep Gnome dome & big pointed ears!
  px(ctx, 3, 7 + bob, 14, 7, INK);
  px(ctx, 5, 5 + bob, 10, 4, INK);
  px(ctx, 6, 6 + bob, 8, 7, '#8f8780');
  px(ctx, 7, 6 + bob, 6, 2, '#b5aca4'); // shiny pate
  px(ctx, 3, 9 + bob, 2, 2, '#8f8780'); // left ear
  px(ctx, 15, 9 + bob, 2, 2, '#8f8780'); // right ear

  // Oversized brass Artificer Magnifying Goggles (one lens glowing cyan, one amber!)
  px(ctx, 4, 8 + bob, 12, 5, INK);
  px(ctx, 5, 9 + bob, 4, 3, '#e8b948');
  px(ctx, 11, 9 + bob, 4, 3, '#e8b948');
  px(ctx, 6, 10 + bob, 2, 2, '#6ef0d4');
  px(ctx, 12, 10 + bob, 2, 2, '#ffe066');
  px(ctx, 6, 10 + bob, 1, 1, '#ffffff');
  px(ctx, 12, 10 + bob, 1, 1, '#ffffff');

  // Whimsical fluffy white mustache
  px(ctx, 7, 13 + bob, 6, 2, '#ece6dc');

  // Brass wrench held up in right hand
  const wy = frame === 1 ? 11 : 13;
  px(ctx, 16, wy, 3, 7, INK);
  px(ctx, 17, wy + 1, 1, 5, '#d4a64a');
  px(ctx, 16, wy, 3, 2, '#ffe066');
  return c;
}

/** 4. SLY-TOOTH GRISK — Underdark Derro/Goblin Casino Pit-Boss (crooked plum hat, gleaming gold grin, red coat & dice) */
function drawGriskFrame(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(20, 24);
  const bob = frame === 1 ? 1 : 0;

  // Pointed shoes
  px(ctx, 5, 20, 4, 3, INK);
  px(ctx, 11, 20, 4, 3, INK);
  px(ctx, 6, 20, 2, 2, '#24182e');
  px(ctx, 12, 20, 2, 2, '#24182e');

  // Flashy crimson-and-gold croupier vest
  px(ctx, 4, 12 + bob, 12, 9, INK);
  px(ctx, 5, 13 + bob, 10, 7, '#7d1c2e');
  px(ctx, 6, 13 + bob, 8, 6, '#b5283f');
  px(ctx, 9, 14 + bob, 2, 5, '#ffd54f'); // gold buttons

  // Pointed green-pale goblin/derro head & giant ears
  px(ctx, 2, 7 + bob, 16, 6, INK);
  px(ctx, 3, 8 + bob, 3, 2, '#629c59');
  px(ctx, 14, 8 + bob, 3, 2, '#629c59');
  px(ctx, 5, 7 + bob, 10, 6, '#75b569');
  // Shrewd glowing amber eyes & wide golden-toothed grin!
  px(ctx, 7, 8 + bob, 2, 2, '#ffe066');
  px(ctx, 11, 8 + bob, 2, 2, '#ffe066');
  px(ctx, 6, 11 + bob, 8, 2, INK);
  px(ctx, 7, 11 + bob, 2, 1, '#ffffff');
  px(ctx, 10, 11 + bob, 2, 1, '#ffd54f'); // signature GOLD TOOTH!

  // Jaunty tilted gambler's plum hat with gold band
  px(ctx, 3, 4 + bob, 14, 3, INK);
  px(ctx, 5, 1 + bob, 10, 4, INK);
  px(ctx, 6, 2 + bob, 8, 3, '#4f2873');
  px(ctx, 5, 5 + bob, 10, 1, '#ffd54f');
  px(ctx, 13, 2 + bob, 2, 2, '#ff596c'); // feather!

  // Tossed glowing ivory die floating by hand!
  const dy = frame === 1 ? 10 : 12;
  px(ctx, 16, dy, 4, 4, INK);
  px(ctx, 17, dy + 1, 2, 2, '#fff5d6');
  px(ctx, 17, dy + 1, 1, 1, '#ff3849');
  return c;
}

/** 5. BARNABY THE POLITE ILLITHID — Retired Mind Flayer Scholar (purple tentacles, tiny brass spectacles, steaming teacup) */
function drawBarnabyFrame(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(20, 24);
  const bob = frame === 1 ? -1 : 0;

  // Scholarly indigo-plum velvet robe
  px(ctx, 4, 11, 12, 12, INK);
  px(ctx, 5, 12, 10, 10, '#271e42');
  px(ctx, 6, 12, 8, 9, '#3d3066');
  px(ctx, 8, 12, 4, 9, '#7a5230'); // tweed waistcoat
  px(ctx, 9, 13, 2, 1, '#ffd54f'); // tiny bow-tie!

  // Bulbous mauve-violet Illithid cranium
  px(ctx, 4, 2, 12, 9, INK);
  px(ctx, 5, 3, 10, 7, '#7e5c9e');
  px(ctx, 6, 3, 8, 3, '#a884cc');
  px(ctx, 7, 3, 4, 1, '#d3b8f0');

  // Tiny brass reading spectacles perched on brow!
  px(ctx, 5, 6, 4, 3, '#ffe066');
  px(ctx, 11, 6, 4, 3, '#ffe066');
  px(ctx, 9, 7, 2, 1, '#ffe066');
  px(ctx, 6, 7, 2, 1, '#ffffff');
  px(ctx, 12, 7, 2, 1, '#ffffff');

  // 4 polite wriggling face-tentacles!
  const sway = frame === 1 ? 1 : 0;
  px(ctx, 6, 9, 2, 5, '#684785');
  px(ctx, 8 + sway, 10, 2, 5, '#8c66ad');
  px(ctx, 11 - sway, 10, 2, 5, '#8c66ad');
  px(ctx, 13, 9, 2, 4, '#684785');

  // Steaming porcelain teacup held gracefully to the side!
  px(ctx, 15, 13, 5, 4, INK);
  px(ctx, 16, 14, 3, 2, '#f0e8d8');
  px(ctx, 17, 11 + bob, 1, 2, '#d9f5ff'); // tiny steam wisp!
  return c;
}

/** Scales the crisp 20x24 sprite into a framed 32x32 RPG Dialogue Portrait medallion! */
function buildPortrait(sprite: HTMLCanvasElement, bgDark: string, accent: string): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(32, 32);
  px(ctx, 0, 0, 32, 32, INK);
  px(ctx, 1, 1, 30, 30, bgDark);
  // Subtle corner brass accents
  px(ctx, 2, 2, 3, 1, accent);
  px(ctx, 2, 2, 1, 3, accent);
  px(ctx, 27, 2, 3, 1, accent);
  px(ctx, 29, 2, 1, 3, accent);
  px(ctx, 2, 29, 3, 1, accent);
  px(ctx, 2, 27, 1, 3, accent);
  px(ctx, 27, 29, 3, 1, accent);
  px(ctx, 29, 27, 1, 3, accent);
  // Center the upper portrait (head & shoulders zoomed slightly for RPG charm)
  ctx.drawImage(sprite, 0, 0, 20, 20, 4, 5, 24, 24);
  return c;
}

let cachedNpcAtlas: Record<NpcId, NpcSpriteSet> | null = null;

export function getNpcAtlas(): Record<NpcId, NpcSpriteSet> {
  if (cachedNpcAtlas) return cachedNpcAtlas;
  const m0 = drawMorgathFrame(0);
  const v0 = drawVaeloraFrame(0);
  const t0 = drawTinkFrame(0);
  const g0 = drawGriskFrame(0);
  const b0 = drawBarnabyFrame(0);

  cachedNpcAtlas = {
    morgath: {
      frames: [m0, drawMorgathFrame(1)],
      portrait: buildPortrait(m0, '#132433', '#7cd9eb'),
    },
    vaelora: {
      frames: [v0, drawVaeloraFrame(1)],
      portrait: buildPortrait(v0, '#240d33', '#e07aff'),
    },
    tink: {
      frames: [t0, drawTinkFrame(1)],
      portrait: buildPortrait(t0, '#10292b', '#6ef0d4'),
    },
    grisk: {
      frames: [g0, drawGriskFrame(1)],
      portrait: buildPortrait(g0, '#2e161d', '#ffd54f'),
    },
    barnaby: {
      frames: [b0, drawBarnabyFrame(1)],
      portrait: buildPortrait(b0, '#1c1536', '#c799ff'),
    },
  };
  return cachedNpcAtlas;
}
