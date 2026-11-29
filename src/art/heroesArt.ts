import { HeroEnemyKind } from '../game/types';

// Bespoke 1:1 Native Pixel-Art Sprites (22x26) for the 6 D&D Adventuring Party Hero Classes:
// Fighter, Barbarian, Wizard, Cleric, Rogue, Ranger — crisp #0b0812 ink outlines, top-left candlelight!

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
  heroes: Record<HeroEnemyKind, HTMLCanvasElement[]>; // [idle1, idle2, action]
  fighterUnshielded: HTMLCanvasElement[];
  barbarianEnraged: HTMLCanvasElement[];
}

// 1. VANGUARD FIGHTER: Crimson-plumed steel helm, plate armor, broadsword, azure-gold kite shield
function makeFighterFrame(frame: number, hasShield: boolean): HTMLCanvasElement {
  const c = makeCanvas(24, 26);
  const ctx = c.getContext('2d')!;
  const bob = frame === 1 ? 1 : 0;
  const lunge = frame === 2 ? 1 : 0;
  const cx = 12;

  // Crimson helm plume waving up top
  ctx.fillStyle = '#a81d2c';
  ctx.fillRect(cx - 2, 1 + bob, 5, 3);
  ctx.fillRect(cx + 1, 2 + bob, 4, 3);
  ctx.fillStyle = '#ff4d5a';
  ctx.fillRect(cx - 1, 1 + bob, 3, 2);

  // Steel greathelm + visor slit
  ctx.fillStyle = '#53627a';
  ctx.fillRect(cx - 4, 4 + bob, 8, 7);
  ctx.fillStyle = '#9db4d4';
  ctx.fillRect(cx - 4, 4 + bob, 4, 6);
  ctx.fillStyle = '#e3f0ff';
  ctx.fillRect(cx - 3, 4 + bob, 2, 2);
  // Dark T-visor
  ctx.fillStyle = '#141926';
  ctx.fillRect(cx - 3, 7 + bob, 6, 1);
  ctx.fillRect(cx - 1, 7 + bob, 2, 3);

  // Broad steel pauldrons & royal blue surcoat chest
  ctx.fillStyle = '#47556b';
  ctx.fillRect(cx - 6, 11 + bob, 12, 8);
  ctx.fillStyle = '#8aa2c4';
  ctx.fillRect(cx - 6, 11 + bob, 3, 4);
  ctx.fillRect(cx + 3, 11 + bob, 3, 4);
  ctx.fillStyle = '#dceaff';
  ctx.fillRect(cx - 6, 11 + bob, 2, 2);
  // Royal tabard stripe + brass belt
  ctx.fillStyle = '#244b8f';
  ctx.fillRect(cx - 3, 12 + bob, 6, 7);
  ctx.fillStyle = '#e8b948';
  ctx.fillRect(cx - 4, 16 + bob, 8, 2);
  ctx.fillStyle = '#fff0a8';
  ctx.fillRect(cx - 1, 16 + bob, 2, 2);

  // Armored greaves & boots (marching stride)
  const lLeg = frame === 1 ? 1 : 0;
  const rLeg = frame === 0 ? 1 : 0;
  ctx.fillStyle = '#47556b';
  ctx.fillRect(cx - 4, 19 + bob, 3, 4 + lLeg);
  ctx.fillRect(cx + 1, 19 + bob, 3, 4 + rLeg);
  ctx.fillStyle = '#9db4d4';
  ctx.fillRect(cx - 4, 19 + bob, 1, 3);
  ctx.fillRect(cx + 1, 19 + bob, 1, 3);

  // Broadsword on right side (raised high on action frame!)
  const swY = frame === 2 ? 4 : 9 + bob;
  ctx.fillStyle = '#c8dbf2';
  ctx.fillRect(cx + 6 + lunge, swY, 2, 8);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx + 6 + lunge, swY, 1, 7);
  ctx.fillStyle = '#e8b948';
  ctx.fillRect(cx + 5 + lunge, swY + 8, 4, 2);
  ctx.fillStyle = '#5c3a24';
  ctx.fillRect(cx + 6 + lunge, swY + 10, 2, 2);

  // Heraldic Azure-and-Gold Kite Shield on left side!
  if (hasShield) {
    const shX = cx - 9 - lunge;
    const shY = 10 + bob;
    ctx.fillStyle = '#d4a64a';
    ctx.fillRect(shX, shY, 7, 9);
    ctx.fillRect(shX + 1, shY + 9, 5, 2);
    ctx.fillRect(shX + 2, shY + 11, 3, 1);
    ctx.fillStyle = '#1e4fa3';
    ctx.fillRect(shX + 1, shY + 1, 5, 7);
    ctx.fillRect(shX + 2, shY + 8, 3, 2);
    // Gold cross emblem + gleam
    ctx.fillStyle = '#ffe89c';
    ctx.fillRect(shX + 3, shY + 2, 1, 7);
    ctx.fillRect(shX + 1, shY + 4, 5, 1);
  }

  drawOutline(c);
  return c;
}

// 2. BLOOD BERSERKER BARBARIAN: Horned helm, wolf-fur mantle, massive two-handed greataxe
function makeBarbarianFrame(frame: number, enraged: boolean): HTMLCanvasElement {
  const c = makeCanvas(26, 26);
  const ctx = c.getContext('2d')!;
  const bob = frame === 1 ? 1 : 0;
  const cx = 13;

  // Curved ivory horns on iron skullcap
  ctx.fillStyle = '#e6dcc5';
  ctx.fillRect(cx - 7, 3 + bob, 2, 4);
  ctx.fillRect(cx - 5, 5 + bob, 2, 2);
  ctx.fillRect(cx + 5, 3 + bob, 2, 4);
  ctx.fillRect(cx + 3, 5 + bob, 2, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 7, 3 + bob, 1, 2);
  ctx.fillRect(cx + 5, 3 + bob, 1, 2);

  // Iron helm & fierce bearded face
  ctx.fillStyle = '#5c5566';
  ctx.fillRect(cx - 4, 4 + bob, 8, 4);
  ctx.fillStyle = '#d99e77';
  ctx.fillRect(cx - 3, 8 + bob, 6, 3);
  // Fierce eyes (blazing crimson when Blood Raging!)
  ctx.fillStyle = enraged ? '#ff3848' : '#1a121f';
  ctx.fillRect(cx - 2, 8 + bob, 1, 1);
  ctx.fillRect(cx + 1, 8 + bob, 1, 1);
  // Thick red-brown wild beard
  ctx.fillStyle = '#7a311e';
  ctx.fillRect(cx - 4, 10 + bob, 8, 3);
  ctx.fillStyle = '#b54f2f';
  ctx.fillRect(cx - 3, 10 + bob, 5, 2);

  // Thick wolf-fur mantle shoulders
  ctx.fillStyle = '#6b5a52';
  ctx.fillRect(cx - 7, 11 + bob, 14, 4);
  ctx.fillStyle = '#a69386';
  ctx.fillRect(cx - 7, 11 + bob, 5, 2);
  ctx.fillRect(cx + 2, 11 + bob, 5, 2);

  // Muscular torso with leather cross-strap & crimson war paint
  ctx.fillStyle = '#c4835c';
  ctx.fillRect(cx - 5, 14 + bob, 10, 6);
  ctx.fillStyle = '#e6ac83';
  ctx.fillRect(cx - 4, 14 + bob, 4, 4);
  ctx.fillStyle = enraged ? '#ff4252' : '#4a2e20';
  ctx.fillRect(cx - 4, 15 + bob, 8, 2);
  // Fur kilt & heavy boots
  ctx.fillStyle = '#4a3529';
  ctx.fillRect(cx - 5, 19 + bob, 10, 2);
  ctx.fillStyle = '#33221b';
  ctx.fillRect(cx - 5, 21 + bob, 4, 3 + (frame === 1 ? 1 : 0));
  ctx.fillRect(cx + 1, 21 + bob, 4, 3 + (frame === 0 ? 1 : 0));

  // Massive Double-Bitted Iron Greataxe (swings high overhead on action frame!)
  const axeX = frame === 2 ? cx + 5 : cx + 7;
  const axeY = frame === 2 ? 2 : 6 + bob;
  // Haft
  ctx.fillStyle = '#6b4226';
  ctx.fillRect(axeX, axeY + 2, 2, 14);
  // Twin steel axe blades
  ctx.fillStyle = enraged ? '#ff594d' : '#8c9eb5';
  ctx.fillRect(axeX - 3, axeY + 1, 8, 5);
  ctx.fillRect(axeX - 4, axeY + 2, 10, 3);
  ctx.fillStyle = enraged ? '#ffe89c' : '#e8f3ff';
  ctx.fillRect(axeX - 4, axeY + 2, 1, 3);
  ctx.fillRect(axeX + 5, axeY + 2, 1, 3);

  drawOutline(c, enraged ? '#3d0814' : INK);
  return c;
}

// 3. ARCANE WIZARD: Bent starry sapphire pointed hat, cobalt robe, white beard, glowing oak staff
function makeWizardFrame(frame: number): HTMLCanvasElement {
  const c = makeCanvas(24, 26);
  const ctx = c.getContext('2d')!;
  const bob = frame === 1 ? 1 : 0;
  const casting = frame === 2;
  const cx = 11;

  // Pointed starry sapphire wizard hat!
  ctx.fillStyle = '#1f2c6e';
  ctx.fillRect(cx - 6, 8 + bob, 12, 2);
  ctx.fillRect(cx - 4, 5 + bob, 8, 3);
  ctx.fillRect(cx - 2, 2 + bob, 5, 3);
  ctx.fillRect(cx + 1, 1 + bob, 4, 2);
  ctx.fillStyle = '#4060c4';
  ctx.fillRect(cx - 5, 8 + bob, 6, 1);
  ctx.fillRect(cx - 3, 5 + bob, 4, 3);
  ctx.fillRect(cx - 1, 2 + bob, 2, 3);
  // Gold hatband & tiny pixel stars
  ctx.fillStyle = '#ffd54f';
  ctx.fillRect(cx - 4, 7 + bob, 8, 1);
  ctx.fillRect(cx - 1, 4 + bob, 1, 1);
  ctx.fillRect(cx + 2, 2 + bob, 1, 1);

  // Shadowed face with glowing eyes & long white wizard beard
  ctx.fillStyle = '#18142b';
  ctx.fillRect(cx - 3, 10 + bob, 6, 3);
  ctx.fillStyle = casting ? '#ff9947' : '#7cf0ff';
  ctx.fillRect(cx - 2, 11 + bob, 1, 1);
  ctx.fillRect(cx + 1, 11 + bob, 1, 1);
  ctx.fillStyle = '#e8e6f0';
  ctx.fillRect(cx - 3, 13 + bob, 6, 3);
  ctx.fillRect(cx - 2, 16 + bob, 4, 2);

  // Flowing sapphire & gold-trimmed arcane robe
  ctx.fillStyle = '#22337d';
  ctx.fillRect(cx - 5, 13 + bob, 10, 10);
  ctx.fillStyle = '#3e5ec4';
  ctx.fillRect(cx - 5, 13 + bob, 3, 9);
  ctx.fillStyle = '#ffd54f';
  ctx.fillRect(cx - 1, 17 + bob, 2, 6);
  ctx.fillRect(cx - 5, 22 + bob, 10, 1);

  // Oak Arcane Staff + blazing crystal orb (bright fiery orange when casting Meteor!)
  const stX = cx + 6;
  const stY = casting ? 4 : 7 + bob;
  ctx.fillStyle = '#6e4526';
  ctx.fillRect(stX, stY + 4, 2, 13);
  ctx.fillStyle = '#a87042';
  ctx.fillRect(stX, stY + 4, 1, 12);
  // Orb socket
  ctx.fillStyle = casting ? '#ff5938' : '#a85cff';
  ctx.fillRect(stX - 1, stY, 4, 4);
  ctx.fillStyle = casting ? '#fff5a8' : '#e6c7ff';
  ctx.fillRect(stX, stY + 1, 2, 2);

  drawOutline(c);
  return c;
}

// 4. SUN CLERIC: Ivory-and-gold ceremonial miter, sun-crested tabard, radiant flanged mace
function makeClericFrame(frame: number): HTMLCanvasElement {
  const c = makeCanvas(24, 26);
  const ctx = c.getContext('2d')!;
  const bob = frame === 1 ? 1 : 0;
  const healing = frame === 2;
  const cx = 11;

  // Tall ivory-and-gold ceremonial miter hat!
  ctx.fillStyle = '#e8e0cf';
  ctx.fillRect(cx - 3, 4 + bob, 6, 4);
  ctx.fillRect(cx - 2, 2 + bob, 4, 2);
  ctx.fillRect(cx - 1, 1 + bob, 2, 1);
  ctx.fillStyle = '#e8b948';
  ctx.fillRect(cx - 3, 7 + bob, 6, 1);
  ctx.fillRect(cx - 1, 3 + bob, 2, 4);
  ctx.fillStyle = '#fff4b8';
  ctx.fillRect(cx - 1, 2 + bob, 1, 4);

  // Serene face
  ctx.fillStyle = '#e0ac89';
  ctx.fillRect(cx - 3, 8 + bob, 6, 4);
  ctx.fillStyle = '#241b2e';
  ctx.fillRect(cx - 2, 9 + bob, 1, 1);
  ctx.fillRect(cx + 1, 9 + bob, 1, 1);

  // Ivory-and-gold sunburst vestment & shoulder mantle
  ctx.fillStyle = '#c4baa8';
  ctx.fillRect(cx - 5, 12 + bob, 10, 11);
  ctx.fillStyle = '#f5efe2';
  ctx.fillRect(cx - 5, 12 + bob, 6, 10);
  // Gold sun tabard & sash
  ctx.fillStyle = '#e8b948';
  ctx.fillRect(cx - 4, 12 + bob, 8, 2);
  ctx.fillRect(cx - 2, 15 + bob, 4, 5);
  ctx.fillStyle = '#fff5bd';
  ctx.fillRect(cx - 1, 16 + bob, 2, 3);
  // Boots
  ctx.fillStyle = '#634832';
  ctx.fillRect(cx - 4, 22 + bob, 3, 2);
  ctx.fillRect(cx + 1, 22 + bob, 3, 2);

  // Radiant Flanged Sun Mace (lifts & blazes gold during heal channel!)
  const mX = cx + 6;
  const mY = healing ? 3 : 8 + bob;
  ctx.fillStyle = '#7c5331';
  ctx.fillRect(mX, mY + 5, 2, 10);
  // Flanged golden head
  ctx.fillStyle = healing ? '#fff3a1' : '#e8b948';
  ctx.fillRect(mX - 1, mY + 1, 4, 4);
  ctx.fillRect(mX, mY, 2, 6);
  ctx.fillRect(mX - 2, mY + 2, 6, 2);
  if (healing) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mX, mY + 2, 2, 2);
  }

  drawOutline(c);
  return c;
}

// 5. SHADOW ROGUE: Hooded emerald-charcoal assassin cloak, bandanna mask, gleaming twin daggers
function makeRogueFrame(frame: number): HTMLCanvasElement {
  const c = makeCanvas(24, 26);
  const ctx = c.getContext('2d')!;
  const bob = frame === 1 ? 1 : 0;
  const strike = frame === 2;
  const cx = 12;

  // Pointed forest-emerald assassin hood
  ctx.fillStyle = '#1b4738';
  ctx.fillRect(cx - 4, 5 + bob, 8, 6);
  ctx.fillRect(cx - 3, 3 + bob, 6, 2);
  ctx.fillRect(cx - 1, 2 + bob, 3, 1);
  ctx.fillStyle = '#338061';
  ctx.fillRect(cx - 4, 5 + bob, 3, 5);
  ctx.fillRect(cx - 2, 3 + bob, 3, 2);

  // Masked face with sharp gleaming eyes
  ctx.fillStyle = '#1c1926';
  ctx.fillRect(cx - 3, 8 + bob, 6, 3);
  ctx.fillStyle = '#e8c499';
  ctx.fillRect(cx - 3, 7 + bob, 6, 2);
  ctx.fillStyle = '#7dffb3';
  ctx.fillRect(cx - 2, 8 + bob, 1, 1);
  ctx.fillRect(cx + 1, 8 + bob, 1, 1);

  // Sleek charcoal tunic & emerald cape scarf
  ctx.fillStyle = '#252130';
  ctx.fillRect(cx - 4, 12 + bob, 8, 8);
  ctx.fillStyle = '#3e9972';
  ctx.fillRect(cx - 5, 11 + bob, 10, 3);
  ctx.fillStyle = '#73dbab';
  ctx.fillRect(cx - 4, 11 + bob, 4, 1);
  // Leather belt & agile striding legs
  ctx.fillStyle = '#6b472b';
  ctx.fillRect(cx - 4, 17 + bob, 8, 2);
  ctx.fillStyle = '#1d1a26';
  ctx.fillRect(cx - 4, 19 + bob, 3, 4 + (frame === 1 ? 1 : 0));
  ctx.fillRect(cx + 1, 19 + bob, 3, 4 + (frame === 0 ? 1 : 0));

  // Twin curved silver daggers (flared outward on strike frame!)
  const dOff = strike ? 2 : 0;
  // Left dagger
  ctx.fillStyle = '#d4e8ff';
  ctx.fillRect(cx - 8 - dOff, 14 + bob - dOff, 4, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 8 - dOff, 14 + bob - dOff, 3, 1);
  // Right dagger
  ctx.fillStyle = '#d4e8ff';
  ctx.fillRect(cx + 4 + dOff, 14 + bob - dOff, 4, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx + 5 + dOff, 14 + bob - dOff, 3, 1);

  drawOutline(c);
  return c;
}

// 6. WILDWOOD RANGER: Feathered forest cap, tawny leather cloak, quiver, taut recurve longbow
function makeRangerFrame(frame: number): HTMLCanvasElement {
  const c = makeCanvas(24, 26);
  const ctx = c.getContext('2d')!;
  const bob = frame === 1 ? 1 : 0;
  const aiming = frame === 2;
  const cx = 11;

  // Tall crimson-gold feather jutting from woodland cap
  ctx.fillStyle = '#d9483b';
  ctx.fillRect(cx - 5, 1 + bob, 2, 4);
  ctx.fillStyle = '#ffe066';
  ctx.fillRect(cx - 5, 1 + bob, 1, 2);

  // Woodland green cap & face
  ctx.fillStyle = '#2d5928';
  ctx.fillRect(cx - 4, 4 + bob, 8, 4);
  ctx.fillStyle = '#5ca341';
  ctx.fillRect(cx - 4, 4 + bob, 5, 2);
  ctx.fillStyle = '#e0ac89';
  ctx.fillRect(cx - 3, 8 + bob, 6, 4);
  ctx.fillStyle = '#1c1824';
  ctx.fillRect(cx - 2, 9 + bob, 1, 1);
  ctx.fillRect(cx + 1, 9 + bob, 1, 1);

  // Quiver peeking over left shoulder
  ctx.fillStyle = '#734427';
  ctx.fillRect(cx - 6, 10 + bob, 2, 6);
  ctx.fillStyle = '#f5eedc';
  ctx.fillRect(cx - 6, 8 + bob, 2, 2);

  // Forest-green cloak & tawny leather ranger jerkin
  ctx.fillStyle = '#2d5928';
  ctx.fillRect(cx - 5, 12 + bob, 10, 9);
  ctx.fillStyle = '#7c4f2b';
  ctx.fillRect(cx - 3, 13 + bob, 6, 7);
  ctx.fillStyle = '#b57b45';
  ctx.fillRect(cx - 2, 13 + bob, 3, 5);
  ctx.fillStyle = '#3b271c';
  ctx.fillRect(cx - 4, 20 + bob, 3, 4 + (frame === 1 ? 1 : 0));
  ctx.fillRect(cx + 1, 20 + bob, 3, 4 + (frame === 0 ? 1 : 0));

  // Taut Recurve Longbow on right side + glowing nocked arrow when aiming!
  const bx = cx + 6;
  const by = 8 + bob;
  ctx.fillStyle = '#996032';
  ctx.fillRect(bx, by, 2, 2);
  ctx.fillRect(bx + 1, by + 2, 2, 8);
  ctx.fillRect(bx, by + 10, 2, 2);
  ctx.fillStyle = '#d99e5b';
  ctx.fillRect(bx + 1, by + 2, 1, 8);
  // Bowstring
  ctx.fillStyle = '#e8e0cf';
  ctx.fillRect(bx - 1, by + 1, 1, 10);
  if (aiming) {
    // Nocked glowing silver-tip snipe arrow!
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx - 1, by + 5, 6, 2);
    ctx.fillStyle = '#ffe873';
    ctx.fillRect(bx + 4, by + 4, 2, 4);
  }

  drawOutline(c);
  return c;
}

let cachedHeroBank: HeroSpriteBank | null = null;

export function getHeroSpriteBank(): HeroSpriteBank {
  if (cachedHeroBank) return cachedHeroBank;
  cachedHeroBank = {
    heroes: {
      hero_fighter: [makeFighterFrame(0, true), makeFighterFrame(1, true), makeFighterFrame(2, true)],
      hero_barbarian: [makeBarbarianFrame(0, false), makeBarbarianFrame(1, false), makeBarbarianFrame(2, false)],
      hero_wizard: [makeWizardFrame(0), makeWizardFrame(1), makeWizardFrame(2)],
      hero_cleric: [makeClericFrame(0), makeClericFrame(1), makeClericFrame(2)],
      hero_rogue: [makeRogueFrame(0), makeRogueFrame(1), makeRogueFrame(2)],
      hero_ranger: [makeRangerFrame(0), makeRangerFrame(1), makeRangerFrame(2)],
    },
    fighterUnshielded: [makeFighterFrame(0, false), makeFighterFrame(1, false), makeFighterFrame(2, false)],
    barbarianEnraged: [makeBarbarianFrame(0, true), makeBarbarianFrame(1, true), makeBarbarianFrame(2, true)],
  };
  return cachedHeroBank;
}
