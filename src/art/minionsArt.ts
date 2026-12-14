import { FriendlyMinionKind } from '../game/types';

// v6.0 Phase 5 (Art Batch A): Overhauled 4-Frame Necromantic & Illusion Friendly Minion Sprites!

const INK = '#0b0812';

export interface MinionSpriteBank {
  skeleton_warrior: HTMLCanvasElement[];
  bone_archer: HTMLCanvasElement[];
  revenant_knight: HTMLCanvasElement[];
  mirage_decoy: HTMLCanvasElement[];
}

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

// 1. RISEN SKELETON WARRIOR (20x22, 4 frames): Cracked ivory skull w/ amethyst eyes, iron buckler & notched sword
function makeSkeletonFrame(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(20, 22);
  const bob = frame === 1 || frame === 3 ? 1 : 0;
  const stride = frame === 1 ? -1 : frame === 3 ? 1 : 0;

  // Skull cranium + blazing necromantic amethyst eyes + grinning bone teeth
  px(ctx, 6, 2 + bob, 8, 6, '#dfd4bc');
  px(ctx, 7, 2 + bob, 5, 3, '#fff9eb');
  px(ctx, 7, 4 + bob, 2, 2, '#d28aff');
  px(ctx, 11, 4 + bob, 2, 2, '#d28aff');
  px(ctx, 8, 4 + bob, 1, 1, '#ffffff');
  px(ctx, 12, 4 + bob, 1, 1, '#ffffff');
  px(ctx, 7, 7 + bob, 6, 2, '#a69882');
  px(ctx, 8, 7 + bob, 1, 2, '#fff9eb');
  px(ctx, 10, 7 + bob, 1, 2, '#fff9eb');
  px(ctx, 12, 7 + bob, 1, 2, '#fff9eb');

  // Tattered violet necromancer tabard & glowing ribcage
  px(ctx, 6, 9 + bob, 8, 6, '#572882');
  px(ctx, 7, 10 + bob, 6, 1, '#dfd4bc');
  px(ctx, 7, 12 + bob, 6, 1, '#dfd4bc');
  px(ctx, 9, 10 + bob, 2, 4, '#78f5d6'); // soul spine core!

  // Articulated leg bones striding
  px(ctx, 7 + stride, 15, 2, 5, '#dfd4bc');
  px(ctx, 11 - stride, 15, 2, 5, '#a69882');
  px(ctx, 6 + stride, 19, 3, 2, '#a69882');
  px(ctx, 11 - stride, 19, 3, 2, '#857865');

  // Studded iron buckler on left arm
  px(ctx, 2, 10 + bob, 4, 6, '#4f596e');
  px(ctx, 3, 11 + bob, 2, 4, '#8f9bb0');
  px(ctx, 3, 12 + bob, 1, 2, '#78f5d6');

  // Notched dark-steel blade raised on right
  const swY = frame === 2 ? 4 : 6 + bob;
  px(ctx, 15, swY, 2, 7, '#a8b8d0');
  px(ctx, 15, swY, 1, 6, '#ffffff');
  px(ctx, 14, swY + 7, 4, 1, '#e8b948');
  px(ctx, 15, swY + 8, 2, 2, '#5c3a24');

  drawOutline(c);
  return c;
}

// 2. SPECTRAL BONE ARCHER (20x22, 4 frames): Cowled violet skeletal marksman drawing curved spectral bone bow
function makeArcherFrame(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(20, 22);
  const bob = frame === 1 || frame === 3 ? 1 : 0;
  const draw = frame === 2 || frame === 3;

  // Pointed tattered amethyst hood
  px(ctx, 5, 2 + bob, 9, 7, '#421c66');
  px(ctx, 6, 1 + bob, 7, 3, '#6b32a3');
  px(ctx, 6, 4 + bob, 7, 5, '#dfd4bc');
  px(ctx, 7, 5 + bob, 2, 2, '#d28aff');
  px(ctx, 10, 5 + bob, 2, 2, '#d28aff');

  // Violet cowl cloak & cyan-ribbed core
  px(ctx, 5, 9 + bob, 9, 7, '#572882');
  px(ctx, 6, 9 + bob, 4, 6, '#7a3ab5');
  px(ctx, 8, 10 + bob, 3, 4, '#78f5d6');
  px(ctx, 7, 16, 2, 4, '#dfd4bc');
  px(ctx, 11, 16, 2, 4, '#a69882');

  // Curved spectral bone bow + glowing phantom arrow!
  px(ctx, 14, 6 + bob, 2, 2, '#78f5d6');
  px(ctx, 15, 8 + bob, 2, 6, '#78f5d6');
  px(ctx, 14, 14 + bob, 2, 2, '#78f5d6');
  px(ctx, 13, 7 + bob, 1, 8, '#d9fff5');
  if (draw) {
    px(ctx, 12, 10 + bob, 6, 2, '#ffffff');
    px(ctx, 17, 9 + bob, 2, 4, '#d28aff');
  }

  drawOutline(c);
  return c;
}

// 3. ARMORED REVENANT KNIGHT (24x24, 4 frames): Towering horned black-iron helm, violet cloak, tower shield & spectral greatsword!
function makeRevenantFrame(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(24, 24);
  const bob = frame === 1 || frame === 3 ? 1 : 0;
  const glow = frame % 2 === 0 ? '#78f5d6' : '#d28aff';

  // Tattered royal violet death-knight cape
  px(ctx, 5, 10 + bob, 13, 11, '#3b155e');
  px(ctx, 6, 11 + bob, 10, 9, '#572882');

  // Curved ivory-iron horns + horned dark-iron greathelm
  px(ctx, 4, 2 + bob, 3, 4, '#e8dec8');
  px(ctx, 16, 2 + bob, 3, 4, '#e8dec8');
  px(ctx, 7, 4 + bob, 9, 7, '#3e475c');
  px(ctx, 8, 4 + bob, 5, 5, '#7c8ca8');
  px(ctx, 8, 7 + bob, 7, 2, '#0b0812');
  px(ctx, 9, 7 + bob, 2, 2, glow);
  px(ctx, 12, 7 + bob, 2, 2, glow);

  // Heavy plate cuirass with glowing soul runes & brass trim
  px(ctx, 6, 11 + bob, 11, 7, '#434d63');
  px(ctx, 7, 11 + bob, 5, 5, '#8697b5');
  px(ctx, 9, 12 + bob, 5, 5, '#572882');
  px(ctx, 10, 13 + bob, 3, 3, '#78f5d6');
  px(ctx, 7, 16 + bob, 9, 2, '#e8b948');
  // Greaves
  px(ctx, 7, 18, 3, 4 + (frame === 1 ? 1 : 0), '#434d63');
  px(ctx, 13, 18, 3, 4 + (frame === 3 ? 1 : 0), '#434d63');

  // Rune-etched dark-iron kite shield on left
  px(ctx, 2, 11 + bob, 5, 8, '#3a4254');
  px(ctx, 3, 12 + bob, 3, 6, '#7c8ca8');
  px(ctx, 4, 13 + bob, 1, 4, '#78f5d6');

  // Blazing spectral cyan-violet greatsword on right!
  const swY = frame === 2 ? 2 : 4 + bob;
  px(ctx, 18, swY, 3, 11, '#78f5d6');
  px(ctx, 19, swY, 1, 10, '#ffffff');
  px(ctx, 17, swY + 11, 5, 2, '#e8b948');
  px(ctx, 18, swY + 13, 2, 3, '#572882');

  drawOutline(c);
  return c;
}

// 4. MIRAGE DECOY (22x22, 4 frames): Translucent holographic lavender-cyan mini-Beholder with swaying stalks!
function makeDecoyFrame(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(22, 22);
  const bob = frame === 1 ? -1 : frame === 3 ? 1 : 0;
  const sway = frame === 1 ? 1 : frame === 3 ? -1 : 0;

  // 4 swaying holographic eye-stalks
  px(ctx, 4 + sway, 3 + bob, 3, 3, '#78f5ff');
  px(ctx, 6, 5 + bob, 2, 3, '#d28aff');
  px(ctx, 15 - sway, 3 + bob, 3, 3, '#78f5ff');
  px(ctx, 14, 5 + bob, 2, 3, '#d28aff');
  px(ctx, 10, 2 + bob, 2, 4, '#e6b8ff');
  px(ctx, 9, 1 + bob, 4, 2, '#ffffff');

  // Floating holographic Beholder sphere
  px(ctx, 5, 7 + bob, 12, 11, '#7b38bf');
  px(ctx, 6, 6 + bob, 10, 12, '#c87eff');
  px(ctx, 7, 7 + bob, 6, 5, '#f0ccff');
  // Bright shimmering central eye
  px(ctx, 7, 9 + bob, 8, 6, '#ffffff');
  px(ctx, 9, 10 + bob, 4, 4, '#78f5ff');
  px(ctx, 10, 11 + bob, 2, 2, '#1a1030');
  // Ghostly smile
  px(ctx, 8, 16 + bob, 6, 2, '#ffffff');

  drawOutline(c, '#21123d');
  return c;
}

let cachedBank: MinionSpriteBank | null = null;

export function getMinionSpriteBank(): MinionSpriteBank {
  if (cachedBank) return cachedBank;

  cachedBank = {
    skeleton_warrior: [makeSkeletonFrame(0), makeSkeletonFrame(1), makeSkeletonFrame(2), makeSkeletonFrame(3)],
    bone_archer: [makeArcherFrame(0), makeArcherFrame(1), makeArcherFrame(2), makeArcherFrame(3)],
    revenant_knight: [makeRevenantFrame(0), makeRevenantFrame(1), makeRevenantFrame(2), makeRevenantFrame(3)],
    mirage_decoy: [makeDecoyFrame(0), makeDecoyFrame(1), makeDecoyFrame(2), makeDecoyFrame(3)],
  };
  return cachedBank;
}

export function getMinionFrame(kind: FriendlyMinionKind, animTimer: number): HTMLCanvasElement {
  const bank = getMinionSpriteBank();
  const frames = bank[kind];
  return frames[Math.floor(animTimer * 6) % frames.length];
}
