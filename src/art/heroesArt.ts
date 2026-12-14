import { HeroEnemyKind } from '../game/types';

// v6.0 Phase 5 (Art Batch A): Overhauled 28x30 4-Frame D&D Adventuring Party Hero Sprites!
// [0 = idleA, 1 = idleB (stride/breathe), 2 = windup/telegraph, 3 = strike/action]
// Crisp #0b0812 ink outlines, 6-tone shaded pixel clusters, flowing plumes/capes & readable weapons!

const INK = '#0b0812';

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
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

export interface HeroSpriteBank {
  heroes: Record<HeroEnemyKind, HTMLCanvasElement[]>; // [idle1, idle2, windup, strike]
  fighterUnshielded: HTMLCanvasElement[];
  barbarianEnraged: HTMLCanvasElement[];
}

// 1. VANGUARD FIGHTER (28x30): Fluted mythril plate, crimson horsehair plume, azure cape, Severed-Eye kite shield & broadsword!
function makeFighterFrame(frame: number, hasShield: boolean): HTMLCanvasElement {
  const c = makeCanvas(28, 30);
  const ctx = c.getContext('2d')!;
  const bob = frame === 1 ? 1 : 0;
  const windup = frame === 2;
  const strike = frame === 3;
  const cx = 14;

  // Flowing royal-azure cape fluttering behind armor
  ctx.fillStyle = '#183366';
  ctx.fillRect(cx - 6, 12 + bob, 12, 13);
  ctx.fillStyle = '#25529e';
  ctx.fillRect(cx - 5, 13 + bob, 9, 11);

  // Flowing crimson horsehair crest plume
  ctx.fillStyle = '#8c1424';
  ctx.fillRect(cx - 3, 1 + bob, 7, 4);
  ctx.fillRect(cx + 1, 2 + bob, 5, 4);
  ctx.fillStyle = '#e02d42';
  ctx.fillRect(cx - 2, 1 + bob, 5, 2);
  ctx.fillStyle = '#ff707d';
  ctx.fillRect(cx - 1, 1 + bob, 3, 1);

  // Fluted steel greathelm + golden crown trim + T-visor
  ctx.fillStyle = '#3f4c63';
  ctx.fillRect(cx - 5, 5 + bob, 10, 8);
  ctx.fillStyle = '#7e96ba';
  ctx.fillRect(cx - 4, 5 + bob, 6, 7);
  ctx.fillStyle = '#c4dcfa';
  ctx.fillRect(cx - 4, 5 + bob, 3, 4);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 3, 5 + bob, 2, 2);
  ctx.fillStyle = '#e8b948';
  ctx.fillRect(cx - 4, 5 + bob, 8, 1);
  // T-visor + fierce eyes on windup/strike
  ctx.fillStyle = '#0e131f';
  ctx.fillRect(cx - 4, 8 + bob, 8, 2);
  ctx.fillRect(cx - 1, 8 + bob, 2, 4);
  if (windup || strike) {
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(cx - 3, 8 + bob, 2, 1);
    ctx.fillRect(cx + 1, 8 + bob, 2, 1);
  }

  // Sculpted steel pauldrons + chestplate + azure tabard + gold belt
  ctx.fillStyle = '#3c495e';
  ctx.fillRect(cx - 7, 13 + bob, 14, 9);
  ctx.fillStyle = '#7e96ba';
  ctx.fillRect(cx - 7, 13 + bob, 4, 5);
  ctx.fillRect(cx + 3, 13 + bob, 4, 5);
  ctx.fillStyle = '#d4e8ff';
  ctx.fillRect(cx - 7, 13 + bob, 2, 3);
  ctx.fillRect(cx + 3, 13 + bob, 2, 2);
  ctx.fillStyle = '#1f4994';
  ctx.fillRect(cx - 3, 14 + bob, 6, 8);
  ctx.fillStyle = '#3b78db';
  ctx.fillRect(cx - 2, 14 + bob, 3, 7);
  ctx.fillStyle = '#e8b948';
  ctx.fillRect(cx - 5, 19 + bob, 10, 2);
  ctx.fillStyle = '#fff5b8';
  ctx.fillRect(cx - 1, 19 + bob, 2, 2);

  // Armored greaves (marching stride)
  const lLeg = frame === 1 ? 1 : strike ? -1 : 0;
  const rLeg = frame === 0 ? 1 : strike ? 1 : 0;
  ctx.fillStyle = '#3c495e';
  ctx.fillRect(cx - 4, 22 + bob, 3, 5 + lLeg);
  ctx.fillRect(cx + 1, 22 + bob, 3, 5 + rLeg);
  ctx.fillStyle = '#9db4d4';
  ctx.fillRect(cx - 4, 22 + bob, 1, 4);
  ctx.fillRect(cx + 1, 22 + bob, 1, 4);

  // Broadsword (raised high in windup, thrust forward with bright gleam on strike!)
  if (strike) {
    ctx.fillStyle = '#e8b948';
    ctx.fillRect(cx + 6, 15, 2, 5);
    ctx.fillStyle = '#a8c8f0';
    ctx.fillRect(cx + 8, 16, 6, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx + 8, 16, 6, 1);
  } else {
    const swY = windup ? 3 : 10 + bob;
    const swX = cx + 7 + (windup ? 1 : 0);
    ctx.fillStyle = '#a8c8f0';
    ctx.fillRect(swX, swY, 3, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(swX, swY, 1, 9);
    ctx.fillStyle = '#e8b948';
    ctx.fillRect(swX - 2, swY + 10, 6, 2);
    ctx.fillStyle = '#5c3a24';
    ctx.fillRect(swX, swY + 12, 2, 3);
  }

  // Heraldic Azure-Gold Kite Shield on left arm
  if (hasShield) {
    const shX = cx - 11 - (windup ? 1 : 0) + (strike ? 2 : 0);
    const shY = 12 + bob;
    ctx.fillStyle = '#c4902b';
    ctx.fillRect(shX, shY, 8, 10);
    ctx.fillRect(shX + 1, shY + 10, 6, 2);
    ctx.fillRect(shX + 2, shY + 12, 4, 2);
    ctx.fillStyle = '#1b4796';
    ctx.fillRect(shX + 1, shY + 1, 6, 8);
    ctx.fillRect(shX + 2, shY + 9, 4, 3);
    ctx.fillStyle = '#5498f5';
    ctx.fillRect(shX + 1, shY + 1, 2, 6);
    ctx.fillStyle = '#ffe89c';
    ctx.fillRect(shX + 3, shY + 2, 2, 8);
    ctx.fillRect(shX + 1, shY + 5, 6, 2);
  }

  drawOutline(c);
  return c;
}

// 2. BLOOD BERSERKER BARBARIAN (28x30): Towering horned iron helm, wolf-pelt mantle, warpaint, colossal double-bitted greataxe!
function makeBarbarianFrame(frame: number, enraged: boolean): HTMLCanvasElement {
  const c = makeCanvas(28, 30);
  const ctx = c.getContext('2d')!;
  const bob = frame === 1 ? 1 : 0;
  const windup = frame === 2;
  const strike = frame === 3;
  const cx = 13;

  // Curved ivory battle horns jutting from battered iron helm
  ctx.fillStyle = '#cfc3aa';
  ctx.fillRect(cx - 8, 3 + bob, 3, 5);
  ctx.fillRect(cx - 6, 6 + bob, 3, 2);
  ctx.fillRect(cx + 5, 3 + bob, 3, 5);
  ctx.fillRect(cx + 3, 6 + bob, 3, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 8, 3 + bob, 1, 3);
  ctx.fillRect(cx + 6, 3 + bob, 1, 3);

  // Iron skullcap, scarred brow & blazing berserker eyes
  ctx.fillStyle = '#4f4859';
  ctx.fillRect(cx - 5, 5 + bob, 10, 5);
  ctx.fillStyle = '#8b8399';
  ctx.fillRect(cx - 4, 5 + bob, 5, 3);
  ctx.fillStyle = '#d99a73';
  ctx.fillRect(cx - 4, 9 + bob, 8, 4);
  ctx.fillStyle = enraged || windup || strike ? '#ff3347' : '#1a121f';
  ctx.fillRect(cx - 3, 10 + bob, 2, 1);
  ctx.fillRect(cx + 1, 10 + bob, 2, 1);
  // Wild braided copper-red beard!
  ctx.fillStyle = '#6e2817';
  ctx.fillRect(cx - 5, 12 + bob, 10, 4);
  ctx.fillStyle = '#b54928';
  ctx.fillRect(cx - 4, 12 + bob, 7, 3);
  ctx.fillStyle = '#e07a42';
  ctx.fillRect(cx - 3, 12 + bob, 4, 1);

  // Shaggy grey-brown wolf-fur mantle across broad shoulders
  ctx.fillStyle = '#574842';
  ctx.fillRect(cx - 8, 13 + bob, 16, 5);
  ctx.fillStyle = '#9c8a7e';
  ctx.fillRect(cx - 8, 13 + bob, 6, 3);
  ctx.fillRect(cx + 2, 13 + bob, 6, 3);
  ctx.fillStyle = '#cfc2b6';
  ctx.fillRect(cx - 7, 13 + bob, 3, 2);

  // Muscular war-painted torso + leather bandolier + fur kilt
  ctx.fillStyle = '#b87652';
  ctx.fillRect(cx - 6, 17 + bob, 12, 6);
  ctx.fillStyle = '#e6aa82';
  ctx.fillRect(cx - 5, 17 + bob, 5, 4);
  ctx.fillStyle = enraged ? '#ff384b' : '#4a2c1d';
  ctx.fillRect(cx - 5, 18 + bob, 10, 2);
  ctx.fillStyle = '#e8b948';
  ctx.fillRect(cx - 1, 18 + bob, 3, 2);
  ctx.fillStyle = '#473024';
  ctx.fillRect(cx - 6, 22 + bob, 12, 3);
  ctx.fillStyle = '#2e1e18';
  ctx.fillRect(cx - 5, 24 + bob, 4, 4 + (frame === 1 ? 1 : 0));
  ctx.fillRect(cx + 1, 24 + bob, 4, 4 + (frame === 0 ? 1 : 0));

  // Colossal Double-Bitted Iron Greataxe!
  const axeX = strike ? cx + 9 : windup ? cx + 5 : cx + 8;
  const axeY = windup ? 1 : strike ? 11 : 6 + bob;
  ctx.fillStyle = '#6b4226';
  ctx.fillRect(axeX, axeY + 3, 2, 16);
  ctx.fillStyle = enraged ? '#ff4d42' : '#7b8ea8';
  ctx.fillRect(axeX - 4, axeY + 1, 10, 7);
  ctx.fillRect(axeX - 5, axeY + 2, 12, 5);
  ctx.fillStyle = enraged ? '#ffe89c' : '#e6f3ff';
  ctx.fillRect(axeX - 5, axeY + 2, 2, 5);
  ctx.fillRect(axeX + 5, axeY + 2, 2, 5);

  drawOutline(c, enraged ? '#3d0814' : INK);
  return c;
}

// 3. ARCANE WIZARD (28x30): Crooked starry sapphire hat, long silver beard, floating spellbook & blazing crystal staff!
function makeWizardFrame(frame: number): HTMLCanvasElement {
  const c = makeCanvas(28, 30);
  const ctx = c.getContext('2d')!;
  const bob = frame === 1 ? 1 : 0;
  const windup = frame === 2;
  const strike = frame === 3;
  const cx = 13;

  // Starry crooked pointed wizard hat!
  ctx.fillStyle = '#18245e';
  ctx.fillRect(cx - 8, 9 + bob, 16, 3);
  ctx.fillRect(cx - 5, 5 + bob, 10, 4);
  ctx.fillRect(cx - 3, 2 + bob, 6, 3);
  ctx.fillRect(cx + 1, 1 + bob, 5, 2);
  ctx.fillStyle = '#3658c2';
  ctx.fillRect(cx - 6, 9 + bob, 8, 2);
  ctx.fillRect(cx - 4, 5 + bob, 5, 4);
  ctx.fillRect(cx - 2, 2 + bob, 3, 3);
  ctx.fillStyle = '#ffd54f';
  ctx.fillRect(cx - 5, 8 + bob, 10, 1);
  ctx.fillRect(cx - 2, 4 + bob, 1, 1);
  ctx.fillRect(cx + 2, 2 + bob, 1, 1);

  // Shadowed face with glowing arcane eyes + cascading silver wizard beard
  ctx.fillStyle = '#141026';
  ctx.fillRect(cx - 4, 12 + bob, 8, 4);
  ctx.fillStyle = windup || strike ? '#ff8838' : '#78f5ff';
  ctx.fillRect(cx - 3, 13 + bob, 2, 1);
  ctx.fillRect(cx + 1, 13 + bob, 2, 1);
  ctx.fillStyle = '#e8e6f2';
  ctx.fillRect(cx - 4, 15 + bob, 8, 4);
  ctx.fillRect(cx - 3, 19 + bob, 6, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 3, 15 + bob, 4, 2);

  // Layered midnight-sapphire & gilded arcane robes
  ctx.fillStyle = '#1a2969';
  ctx.fillRect(cx - 6, 15 + bob, 12, 12);
  ctx.fillStyle = '#3454bd';
  ctx.fillRect(cx - 6, 15 + bob, 5, 11);
  ctx.fillStyle = '#5c82eb';
  ctx.fillRect(cx - 5, 16 + bob, 2, 8);
  ctx.fillStyle = '#ffd54f';
  ctx.fillRect(cx - 1, 20 + bob, 2, 7);
  ctx.fillRect(cx - 6, 26 + bob, 12, 1);

  // Hovering open arcane grimoire beside left hand!
  const bkY = 14 + (frame % 2 === 0 ? -1 : 1);
  ctx.fillStyle = '#6b283b';
  ctx.fillRect(cx - 11, bkY, 5, 5);
  ctx.fillStyle = '#fff3d4';
  ctx.fillRect(cx - 10, bkY + 1, 3, 3);
  if (windup || strike) {
    ctx.fillStyle = '#ff9947';
    ctx.fillRect(cx - 10, bkY - 1, 3, 1);
  }

  // Gnarled Oak Arcane Staff + blazing crystal orb!
  const stX = cx + 8;
  const stY = windup ? 4 : strike ? 2 : 7 + bob;
  ctx.fillStyle = '#6b4226';
  ctx.fillRect(stX, stY + 5, 2, 15);
  ctx.fillStyle = '#a87042';
  ctx.fillRect(stX, stY + 5, 1, 14);
  ctx.fillStyle = strike ? '#ff3d24' : windup ? '#ff9438' : '#a85cff';
  ctx.fillRect(stX - 2, stY, 6, 5);
  ctx.fillStyle = strike || windup ? '#fff6b8' : '#edd6ff';
  ctx.fillRect(stX - 1, stY + 1, 4, 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(stX, stY + 2, 2, 1);

  drawOutline(c);
  return c;
}

// 4. SUN CLERIC (28x30): Towering ivory-gold sunburst miter, radiant mantle, crimson stole & blazing flanged sun-mace!
function makeClericFrame(frame: number): HTMLCanvasElement {
  const c = makeCanvas(28, 30);
  const ctx = c.getContext('2d')!;
  const bob = frame === 1 ? 1 : 0;
  const windup = frame === 2;
  const strike = frame === 3;
  const cx = 13;

  // Radiant golden halo shimmer during healing/casting!
  if (windup || strike) {
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(cx - 6, 4 + bob, 12, 2);
    ctx.fillRect(cx - 7, 6 + bob, 2, 4);
    ctx.fillRect(cx + 5, 6 + bob, 2, 4);
  }

  // Tall ivory-and-gold ceremonial miter crown
  ctx.fillStyle = '#d9d0bd';
  ctx.fillRect(cx - 4, 5 + bob, 8, 5);
  ctx.fillRect(cx - 3, 3 + bob, 6, 2);
  ctx.fillRect(cx - 2, 1 + bob, 4, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 3, 4 + bob, 3, 4);
  ctx.fillStyle = '#e8b948';
  ctx.fillRect(cx - 4, 9 + bob, 8, 1);
  ctx.fillRect(cx - 1, 2 + bob, 2, 7);

  // Serene face + golden gaze
  ctx.fillStyle = '#e0ac89';
  ctx.fillRect(cx - 3, 10 + bob, 6, 4);
  ctx.fillStyle = windup || strike ? '#ffe066' : '#241b2e';
  ctx.fillRect(cx - 2, 11 + bob, 1, 1);
  ctx.fillRect(cx + 1, 11 + bob, 1, 1);

  // Ivory vestments, gilded sunburst shoulder mantle & crimson stole
  ctx.fillStyle = '#bdb3a0';
  ctx.fillRect(cx - 6, 14 + bob, 12, 12);
  ctx.fillStyle = '#f7f2e6';
  ctx.fillRect(cx - 6, 14 + bob, 7, 11);
  ctx.fillStyle = '#e8b948';
  ctx.fillRect(cx - 6, 14 + bob, 12, 3);
  ctx.fillStyle = '#c42b3b';
  ctx.fillRect(cx - 2, 17 + bob, 4, 9);
  ctx.fillStyle = '#ffe89c';
  ctx.fillRect(cx - 1, 18 + bob, 2, 6);
  // Boots
  ctx.fillStyle = '#634832';
  ctx.fillRect(cx - 4, 25 + bob, 3, 3);
  ctx.fillRect(cx + 1, 25 + bob, 3, 3);

  // Heavy Flanged Golden Sun-Mace (blazing bright white-gold during heal channel!)
  const mX = cx + 8;
  const mY = windup ? 3 : strike ? 1 : 9 + bob;
  ctx.fillStyle = '#7c5331';
  ctx.fillRect(mX, mY + 6, 2, 12);
  ctx.fillStyle = windup || strike ? '#fff4a8' : '#e8b948';
  ctx.fillRect(mX - 2, mY + 1, 6, 5);
  ctx.fillRect(mX - 1, mY, 4, 7);
  ctx.fillRect(mX - 3, mY + 2, 8, 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(mX, mY + 2, 2, 3);

  drawOutline(c);
  return c;
}

// 5. SHADOW ROGUE (28x30): Pointed emerald-obsidian assassin cowl, crimson scarf, bandolier & gleaming poisoned twin daggers!
function makeRogueFrame(frame: number): HTMLCanvasElement {
  const c = makeCanvas(28, 30);
  const ctx = c.getContext('2d')!;
  const bob = frame === 1 ? 1 : 0;
  const windup = frame === 2;
  const strike = frame === 3;
  const cx = 14;

  // Pointed forest-emerald assassin cowl + trailing scarf tail
  ctx.fillStyle = '#153b2e';
  ctx.fillRect(cx - 5, 6 + bob, 10, 7);
  ctx.fillRect(cx - 4, 4 + bob, 8, 2);
  ctx.fillRect(cx - 2, 2 + bob, 4, 2);
  ctx.fillStyle = '#2d7a5b';
  ctx.fillRect(cx - 5, 6 + bob, 4, 6);
  ctx.fillRect(cx - 3, 4 + bob, 4, 2);
  // Flowing assassin scarf tail
  ctx.fillStyle = '#2d7a5b';
  ctx.fillRect(cx - 9, 13 + bob, 4, 4);
  ctx.fillStyle = '#5ee6a8';
  ctx.fillRect(cx - 8, 13 + bob, 2, 2);

  // Shadowed masked face with sharp toxic-emerald assassin eyes
  ctx.fillStyle = '#161321';
  ctx.fillRect(cx - 4, 9 + bob, 8, 4);
  ctx.fillStyle = '#e8c499';
  ctx.fillRect(cx - 3, 8 + bob, 6, 2);
  ctx.fillStyle = '#7dffb3';
  ctx.fillRect(cx - 2, 9 + bob, 2, 1);
  ctx.fillRect(cx + 1, 9 + bob, 2, 1);

  // Sleek obsidian leather tunic + emerald shoulder wrap + throwing-knife bandolier!
  ctx.fillStyle = '#1f1c2b';
  ctx.fillRect(cx - 5, 13 + bob, 10, 10);
  ctx.fillStyle = '#388f6a';
  ctx.fillRect(cx - 6, 12 + bob, 12, 3);
  ctx.fillStyle = '#78edb5';
  ctx.fillRect(cx - 5, 12 + bob, 5, 1);
  ctx.fillStyle = '#6b472b';
  ctx.fillRect(cx - 5, 19 + bob, 10, 2);
  ctx.fillStyle = '#d4e8ff';
  ctx.fillRect(cx - 2, 16 + bob, 2, 1);
  ctx.fillRect(cx + 1, 17 + bob, 2, 1);
  // Agile striding legs
  ctx.fillStyle = '#171421';
  ctx.fillRect(cx - 4, 22 + bob, 3, 5 + (frame === 1 ? 1 : 0));
  ctx.fillRect(cx + 1, 22 + bob, 3, 5 + (frame === 0 ? 1 : 0));

  // Curved Twin Poisoned Silver Daggers (drawn back in windup, wide X-slash on strike!)
  const reach = strike ? 3 : windup ? -1 : 0;
  const dy = strike ? -3 : windup ? 2 : 0;
  ctx.fillStyle = '#c8e0ff';
  ctx.fillRect(cx - 10 - reach, 16 + bob + dy, 5, 2);
  ctx.fillRect(cx + 5 + reach, 16 + bob + dy, 5, 2);
  ctx.fillStyle = '#7dffb3'; // venomous green edge!
  ctx.fillRect(cx - 10 - reach, 16 + bob + dy, 2, 1);
  ctx.fillRect(cx + 8 + reach, 16 + bob + dy, 2, 1);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 8 - reach, 16 + bob + dy, 3, 1);
  ctx.fillRect(cx + 5 + reach, 16 + bob + dy, 3, 1);

  drawOutline(c);
  return c;
}

// 6. WILDWOOD RANGER (28x30): Feathered woodland hood, tawny leather cloak, arrow quiver & taut yew longbow!
function makeRangerFrame(frame: number): HTMLCanvasElement {
  const c = makeCanvas(28, 30);
  const ctx = c.getContext('2d')!;
  const bob = frame === 1 ? 1 : 0;
  const windup = frame === 2;
  const strike = frame === 3;
  const cx = 13;

  // Tall crimson-gold pheasant feather jutting from woodland cap
  ctx.fillStyle = '#d9483b';
  ctx.fillRect(cx - 6, 1 + bob, 3, 5);
  ctx.fillStyle = '#ffe066';
  ctx.fillRect(cx - 6, 1 + bob, 1, 3);

  // Woodland green ranger cap & keen face
  ctx.fillStyle = '#254d21';
  ctx.fillRect(cx - 5, 5 + bob, 10, 5);
  ctx.fillStyle = '#529938';
  ctx.fillRect(cx - 5, 5 + bob, 6, 3);
  ctx.fillStyle = '#e0ac89';
  ctx.fillRect(cx - 4, 9 + bob, 8, 4);
  ctx.fillStyle = '#1c1824';
  ctx.fillRect(cx - 2, 10 + bob, 1, 1);
  ctx.fillRect(cx + 1, 10 + bob, 1, 1);

  // Quiver full of feathered arrows peeking behind left shoulder
  ctx.fillStyle = '#6e3f22';
  ctx.fillRect(cx - 8, 11 + bob, 3, 8);
  ctx.fillStyle = '#fff5e0';
  ctx.fillRect(cx - 8, 9 + bob, 3, 2);
  ctx.fillStyle = '#ff6b57';
  ctx.fillRect(cx - 7, 9 + bob, 1, 2);

  // Forest-green mantle & stitched tawny leather ranger jerkin
  ctx.fillStyle = '#254d21';
  ctx.fillRect(cx - 6, 13 + bob, 12, 10);
  ctx.fillStyle = '#478732';
  ctx.fillRect(cx - 6, 13 + bob, 4, 8);
  ctx.fillStyle = '#7c4f2b';
  ctx.fillRect(cx - 3, 14 + bob, 7, 8);
  ctx.fillStyle = '#b57b45';
  ctx.fillRect(cx - 2, 14 + bob, 4, 6);
  ctx.fillStyle = '#e8b948';
  ctx.fillRect(cx - 4, 19 + bob, 8, 2);
  // Boots
  ctx.fillStyle = '#3b271c';
  ctx.fillRect(cx - 4, 23 + bob, 3, 4 + (frame === 1 ? 1 : 0));
  ctx.fillRect(cx + 1, 23 + bob, 3, 4 + (frame === 0 ? 1 : 0));

  // Taut Recurve Yew Longbow + glowing silver snipe arrow drawn in windup/strike!
  const bx = cx + 7;
  const by = 8 + bob;
  ctx.fillStyle = '#8c5528';
  ctx.fillRect(bx, by, 2, 3);
  ctx.fillRect(bx + 1, by + 3, 2, 9);
  ctx.fillRect(bx, by + 12, 2, 3);
  ctx.fillStyle = '#d99e5b';
  ctx.fillRect(bx + 1, by + 3, 1, 9);
  ctx.fillStyle = '#ebe3d3';
  ctx.fillRect(bx - (windup ? 2 : 1), by + 1, 1, 13);
  if (windup || strike) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx - 2, by + 7, 7 + (strike ? 2 : 0), 2);
    ctx.fillStyle = strike ? '#78ffe0' : '#ffe873';
    ctx.fillRect(bx + 4 + (strike ? 2 : 0), by + 6, 2, 4);
  }

  drawOutline(c);
  return c;
}

let cachedHeroBank: HeroSpriteBank | null = null;

export function getHeroSpriteBank(): HeroSpriteBank {
  if (cachedHeroBank) return cachedHeroBank;
  cachedHeroBank = {
    heroes: {
      hero_fighter: [makeFighterFrame(0, true), makeFighterFrame(1, true), makeFighterFrame(2, true), makeFighterFrame(3, true)],
      hero_barbarian: [makeBarbarianFrame(0, false), makeBarbarianFrame(1, false), makeBarbarianFrame(2, false), makeBarbarianFrame(3, false)],
      hero_wizard: [makeWizardFrame(0), makeWizardFrame(1), makeWizardFrame(2), makeWizardFrame(3)],
      hero_cleric: [makeClericFrame(0), makeClericFrame(1), makeClericFrame(2), makeClericFrame(3)],
      hero_rogue: [makeRogueFrame(0), makeRogueFrame(1), makeRogueFrame(2), makeRogueFrame(3)],
      hero_ranger: [makeRangerFrame(0), makeRangerFrame(1), makeRangerFrame(2), makeRangerFrame(3)],
    },
    fighterUnshielded: [makeFighterFrame(0, false), makeFighterFrame(1, false), makeFighterFrame(2, false), makeFighterFrame(3, false)],
    barbarianEnraged: [makeBarbarianFrame(0, true), makeBarbarianFrame(1, true), makeBarbarianFrame(2, true), makeBarbarianFrame(3, true)],
  };
  return cachedHeroBank;
}
