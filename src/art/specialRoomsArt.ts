import { ARCADE_CABINETS, ALL_ARCADE_GAMES } from '../content/treasury';
import { ArcadeGameId, SlotSymbol } from '../game/types';

export interface SpecialRoomsArtAtlas {
  slotMachine: [HTMLCanvasElement, HTMLCanvasElement];
  shellTable: [HTMLCanvasElement, HTMLCanvasElement];
  fortuneWheel: [HTMLCanvasElement, HTMLCanvasElement];
  arcadeCabinets: Record<ArcadeGameId, [HTMLCanvasElement, HTMLCanvasElement]>;
  prizeCounter: HTMLCanvasElement;
  donationCoffer: { active: HTMLCanvasElement; jammed: HTMLCanvasElement };
  restockLever: HTMLCanvasElement;
  psionicShrine: [HTMLCanvasElement, HTMLCanvasElement];
  slotSymbols: Record<SlotSymbol, HTMLCanvasElement>;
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

/** 1. OCULAR SLOT MACHINE (26x28) — Crimson & gold Underdark one-armed bandit with marquee lights! */
function drawSlotMachine(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(26, 28);
  const bulbA = frame === 0 ? '#fff29e' : '#ff4d6d';
  const bulbB = frame === 0 ? '#ff4d6d' : '#fff29e';

  // Cabinet silhouette
  px(ctx, 2, 2, 19, 25, INK);
  px(ctx, 4, 1, 15, 2, INK);
  // Crimson lacquered chassis + brass frame
  px(ctx, 3, 3, 17, 23, '#73162a');
  px(ctx, 4, 4, 15, 21, '#a3213c');
  px(ctx, 3, 3, 17, 2, '#e8b948');
  px(ctx, 3, 24, 17, 2, '#b88328');

  // Top marquee arch with alternating carnival bulbs
  px(ctx, 5, 2, 13, 4, '#240f24');
  px(ctx, 6, 3, 2, 2, bulbA);
  px(ctx, 10, 3, 3, 2, '#ffe066');
  px(ctx, 15, 3, 2, 2, bulbB);

  // Recessed 3-reel glass viewport
  px(ctx, 5, 8, 13, 8, INK);
  px(ctx, 6, 9, 3, 6, '#f4ebd4');
  px(ctx, 10, 9, 3, 6, '#f4ebd4');
  px(ctx, 14, 9, 3, 6, '#f4ebd4');
  // Mini pixel reel pips inside glass
  px(ctx, 7, 11, 1, 2, frame === 0 ? '#ffd54f' : '#ff4d6d');
  px(ctx, 11, 11, 1, 2, '#5ce1ff');
  px(ctx, 15, 11, 1, 2, frame === 0 ? '#ff4d6d' : '#ffd54f');

  // Brass payout chute tray
  px(ctx, 5, 18, 13, 5, INK);
  px(ctx, 6, 19, 11, 3, '#30253b');
  px(ctx, 7, 20, 9, 2, '#e8b948');
  px(ctx, 8, 20, 3, 1, '#fff5b8');

  // Side crank arm + red knob!
  const knobY = frame === 1 ? 10 : 8;
  px(ctx, 21, 13, 3, 5, INK);
  px(ctx, 22, 10, 2, 6, '#d4a64a');
  px(ctx, 21, knobY, 4, 4, INK);
  px(ctx, 22, knobY + 1, 2, 2, '#ff4d6d');
  px(ctx, 22, knobY + 1, 1, 1, '#ffffff');
  return c;
}

/** 2. THREE-SKULL SHELL TABLE (30x22) — Emerald felt casino table with 3 grinning ivory skulls */
function drawShellTable(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(30, 22);
  // Table legs & shadow
  px(ctx, 3, 15, 4, 6, INK);
  px(ctx, 23, 15, 4, 6, INK);
  px(ctx, 4, 15, 2, 5, '#593622');
  px(ctx, 24, 15, 2, 5, '#593622');

  // Mahogany rim & lush emerald gambling felt
  px(ctx, 1, 7, 28, 10, INK);
  px(ctx, 2, 8, 26, 8, '#734429');
  px(ctx, 3, 9, 24, 6, '#145c3c');
  px(ctx, 4, 9, 22, 5, '#1d8254');
  px(ctx, 4, 9, 22, 1, '#34b578');
  // Brass corner studs
  px(ctx, 2, 8, 1, 1, '#ffe066');
  px(ctx, 27, 8, 1, 1, '#ffe066');
  px(ctx, 2, 15, 1, 1, '#ffe066');
  px(ctx, 27, 15, 1, 1, '#ffe066');

  // Three ivory skulls resting on felt (middle skull lifts slightly on frame 1 revealing pearl eye!)
  const xs = [6, 13, 20];
  for (let i = 0; i < 3; i++) {
    const sx = xs[i];
    const lift = i === 1 && frame === 1 ? -2 : 0;
    if (i === 1 && frame === 1) {
      // Tiny glowing Pearl Eye peeking under lifted center skull!
      px(ctx, sx + 1, 10, 3, 3, '#5ce1ff');
      px(ctx, sx + 2, 11, 1, 1, '#ffffff');
    }
    px(ctx, sx - 1, 3 + lift, 7, 8, INK);
    px(ctx, sx, 4 + lift, 5, 5, '#efe6d0');
    px(ctx, sx + 1, 4 + lift, 3, 2, '#ffffff');
    px(ctx, sx + 1, 9 + lift, 3, 1, '#bfb49c');
    // Hollow skull eyes
    px(ctx, sx + 1, 6 + lift, 1, 2, INK);
    px(ctx, sx + 3, 6 + lift, 1, 2, INK);
  }
  return c;
}

/** 3. WHEEL OF BLACK LOCH (26x28) — Gilded 8-wedge fortune wheel mounted on iron stand */
function drawFortuneWheel(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(26, 28);
  // Iron base stand
  px(ctx, 7, 22, 12, 5, INK);
  px(ctx, 8, 23, 10, 3, '#594c6b');
  px(ctx, 11, 17, 4, 6, '#3a304a');
  px(ctx, 9, 23, 8, 1, '#d4a64a');

  // Wheel outer gold rim (centered at 13, 12, r=10)
  const cx = 13;
  const cy = 12;
  const wedges = ['#d92b4b', '#f2b830', '#40b8a8', '#9b4de0', '#ff7033', '#3875e0', '#54cc64', '#f2d06b'];
  for (let dy = -10; dy <= 10; dy++) {
    for (let dx = -10; dx <= 10; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > 10.2) continue;
      if (d > 9.0) {
        px(ctx, cx + dx, cy + dy, 1, 1, INK);
      } else if (d > 7.8) {
        px(ctx, cx + dx, cy + dy, 1, 1, (dx + dy + frame) % 2 === 0 ? '#ffe880' : '#b88328');
      } else if (d < 2.2) {
        px(ctx, cx + dx, cy + dy, 1, 1, d < 1.1 ? '#ffffff' : '#ffe066');
      } else {
        const ang = (Math.atan2(dy, dx) + Math.PI * 2 + (frame === 1 ? Math.PI / 8 : 0)) % (Math.PI * 2);
        const idx = Math.floor((ang / (Math.PI * 2)) * 8) % 8;
        px(ctx, cx + dx, cy + dy, 1, 1, wedges[idx]);
      }
    }
  }
  // Top crimson pointer needle
  px(ctx, 11, 0, 4, 4, INK);
  px(ctx, 12, 1, 2, 2, '#ff4d6d');
  px(ctx, 12, 3, 2, 1, '#ffffff');
  return c;
}

/** 4. SVIRFNEBLIN ARCADE CABINET (24x28) — Upright retro CRT cabinet themed to each of the 6 games! */
function drawArcadeCabinet(accent: string, frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(24, 28);
  // Dark wood/steel cabinet outline
  px(ctx, 3, 1, 18, 26, INK);
  px(ctx, 4, 2, 16, 24, '#241e36');
  px(ctx, 5, 2, 14, 23, '#332b4c');

  // Glowing top marquee header
  px(ctx, 5, 3, 14, 4, INK);
  px(ctx, 6, 4, 12, 2, accent);
  px(ctx, frame === 0 ? 7 : 11, 4, 4, 1, '#ffffff');

  // CRT Screen Glass with animated mini-game pixel action!
  px(ctx, 5, 8, 14, 9, INK);
  px(ctx, 6, 9, 12, 7, '#0d1824');
  // Animated phosphor pixels on CRT screen
  px(ctx, 7, 10, 10, 5, '#132436');
  const sx = frame === 0 ? 8 : 12;
  px(ctx, sx, 11, 3, 3, accent);
  px(ctx, sx + 1, 12, 1, 1, '#ffffff');
  px(ctx, frame === 0 ? 14 : 8, 13, 2, 1, '#ffe066');

  // Angled control deck with mini joystick & 2 arcade buttons!
  px(ctx, 4, 17, 16, 4, '#1b162b');
  px(ctx, 5, 18, 14, 2, '#473d66');
  px(ctx, 7, 16, 2, 2, '#ff4d6d'); // joystick ball!
  px(ctx, 13, 18, 2, 1, '#ffe066'); // button A
  px(ctx, 16, 18, 2, 1, accent); // button B

  // Lower coin-door plate with glowing 8T coin-slot!
  px(ctx, 6, 21, 12, 4, '#151021');
  px(ctx, 8, 22, 2, 2, '#ff596c'); // glowing red coin return!
  px(ctx, 13, 22, 3, 2, '#d4a64a');
  return c;
}

/** 5. TINK'S PRIZE COUNTER (30x24) — Gnome ticket redemption booth with scrolls, ribbons & prize jars */
function drawPrizeCounter(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(30, 24);
  // Stripped booth awning canopy
  px(ctx, 1, 1, 28, 7, INK);
  for (let i = 0; i < 6; i++) {
    px(ctx, 2 + i * 4, 2, 4, 5, i % 2 === 0 ? '#2b8a82' : '#f2c249');
  }
  px(ctx, 26, 2, 2, 5, '#2b8a82');

  // Booth pillars & back display shelf
  px(ctx, 2, 8, 3, 8, INK);
  px(ctx, 25, 8, 3, 8, INK);
  px(ctx, 3, 8, 1, 7, '#a87d38');
  px(ctx, 26, 8, 1, 7, '#a87d38');

  // Prizes displayed on shelf (potion, gold seal, glowing relic!)
  px(ctx, 7, 10, 4, 4, '#c77dff');
  px(ctx, 8, 11, 2, 2, '#ffffff');
  px(ctx, 13, 9, 4, 5, '#ffd54f');
  px(ctx, 14, 10, 2, 2, '#fff8cc');
  px(ctx, 19, 10, 4, 4, '#5ce1ff');
  px(ctx, 20, 11, 2, 2, '#ffffff');

  // Front wooden counter & ticket sign
  px(ctx, 1, 14, 28, 9, INK);
  px(ctx, 2, 15, 26, 7, '#5c3c24');
  px(ctx, 2, 15, 26, 2, '#8c5f3c');
  px(ctx, 8, 18, 14, 3, '#1e162e');
  px(ctx, 9, 19, 12, 1, '#6ef0d4');
  return c;
}

/** 6. SPIRE DONATION COFFER (24x24) — Heavy iron-and-gold persistent bank vault chest */
function drawDonationCoffer(jammed: boolean): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(24, 24);
  // Heavy iron vault body
  px(ctx, 2, 4, 20, 18, INK);
  px(ctx, 3, 5, 18, 16, jammed ? '#3b2e3b' : '#4a3525');
  px(ctx, 4, 6, 16, 14, jammed ? '#524052' : '#735032');

  // Gilded brass reinforcement bands & lid arch
  const gold = jammed ? '#8c7e73' : '#e8b948';
  const goldHi = jammed ? '#b8aba0' : '#fff2a6';
  px(ctx, 3, 5, 18, 3, gold);
  px(ctx, 4, 5, 16, 1, goldHi);
  px(ctx, 3, 18, 18, 3, gold);
  px(ctx, 3, 5, 2, 16, gold);
  px(ctx, 19, 5, 2, 16, gold);

  // Coin deposit slot on lid
  px(ctx, 8, 8, 8, 2, INK);
  if (!jammed) {
    px(ctx, 10, 7, 4, 1, '#ffe880');
  }

  // Front glowing 3-digit counter plate
  px(ctx, 6, 12, 12, 5, INK);
  px(ctx, 7, 13, 10, 3, jammed ? '#3d151d' : '#182438');
  px(ctx, 8, 14, 2, 1, jammed ? '#ff596c' : '#ffe066');
  px(ctx, 11, 14, 2, 1, jammed ? '#ff596c' : '#ffe066');
  px(ctx, 14, 14, 2, 1, jammed ? '#ff596c' : '#ffe066');
  return c;
}

/** 7. MORGATH'S RESTOCK LEVER (18x22) — Brass mechanical shop reroll box */
function drawRestockLever(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(18, 22);
  px(ctx, 3, 7, 12, 14, INK);
  px(ctx, 4, 8, 10, 12, '#3a4659');
  px(ctx, 5, 9, 8, 10, '#546680');
  px(ctx, 5, 9, 8, 2, '#d4a64a');
  // Glowing cyan reroll rune in box center
  px(ctx, 7, 13, 4, 4, '#5ce1ff');
  px(ctx, 8, 14, 2, 2, '#ffffff');
  // Pull lever handle rising above top
  px(ctx, 8, 2, 2, 7, '#d4a64a');
  px(ctx, 6, 1, 6, 4, INK);
  px(ctx, 7, 2, 4, 2, '#6ef0d4');
  return c;
}

/** 7b. PSIONIC BRAIN-JAR SHRINE (24x28) — Illuminated turquoise-and-magenta Illithid Specimen Altar */
function drawPsionicShrine(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(24, 28);
  const pulse = frame === 0;
  // Stone-and-obsidian carved pedestal base
  px(ctx, 4, 21, 16, 6, INK);
  px(ctx, 5, 22, 14, 4, '#2b2447');
  px(ctx, 6, 22, 12, 2, '#4f4678');
  px(ctx, 8, 24, 8, 1, pulse ? '#5cf2de' : '#e85ce0');
  // Ornate brass-violet jar base & lid cap
  px(ctx, 5, 18, 14, 4, INK);
  px(ctx, 6, 19, 12, 2, '#b88328');
  px(ctx, 5, 3, 14, 4, INK);
  px(ctx, 6, 4, 12, 2, '#b88328');
  px(ctx, 9, 1, 6, 3, INK);
  px(ctx, 10, 2, 4, 2, '#ffe066');
  // Glass brine cylinder
  px(ctx, 5, 6, 14, 13, INK);
  px(ctx, 6, 7, 12, 11, '#0f3d42');
  px(ctx, 7, 8, 10, 9, '#19696b');
  px(ctx, 7, 8, 2, 9, '#39b8b0'); // Glass highlight reflection
  // Floating ridged glowing violet Elder-Brain specimen!
  const by = pulse ? 9 : 10;
  px(ctx, 8, by, 8, 6, '#9e2a96');
  px(ctx, 9, by, 6, 5, '#e85ce0');
  px(ctx, 10, by + 1, 2, 2, '#ffabf7');
  px(ctx, 13, by + 1, 2, 2, '#ffabf7');
  px(ctx, 11, by + 3, 2, 1, '#5cf2de'); // glowing synapse core
  // Rising brine bubbles
  px(ctx, 15, pulse ? 8 : 11, 1, 1, '#a8fff3');
  px(ctx, 8, pulse ? 14 : 12, 1, 1, '#a8fff3');
  return c;
}

/** 8. MINI 10x10 SLOT MACHINE REEL SYMBOLS */
function drawSlotSymbol(sym: SlotSymbol): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(10, 10);
  px(ctx, 0, 0, 10, 10, '#140e24');
  if (sym === 'tooth') {
    px(ctx, 3, 2, 4, 5, '#ffd54f');
    px(ctx, 4, 2, 2, 2, '#ffffff');
    px(ctx, 3, 7, 1, 2, '#e89d28');
    px(ctx, 6, 7, 1, 2, '#e89d28');
  } else if (sym === 'heart') {
    px(ctx, 2, 2, 2, 2, '#ff4d6d');
    px(ctx, 6, 2, 2, 2, '#ff4d6d');
    px(ctx, 2, 4, 6, 2, '#ff4d6d');
    px(ctx, 3, 6, 4, 1, '#d92140');
    px(ctx, 4, 7, 2, 1, '#d92140');
    px(ctx, 3, 3, 1, 1, '#ffffff');
  } else if (sym === 'key') {
    px(ctx, 3, 2, 4, 3, '#ffe98c');
    px(ctx, 4, 3, 2, 1, '#140e24');
    px(ctx, 4, 5, 2, 4, '#e8b948');
    px(ctx, 6, 6, 2, 1, '#ffe98c');
    px(ctx, 6, 8, 2, 1, '#ffe98c');
  } else if (sym === 'skull') {
    px(ctx, 2, 2, 6, 5, '#e8dec8');
    px(ctx, 3, 7, 4, 2, '#bfb49c');
    px(ctx, 3, 4, 1, 2, '#140e24');
    px(ctx, 6, 4, 1, 2, '#140e24');
  } else if (sym === 'eye') {
    px(ctx, 1, 4, 8, 3, '#c77dff');
    px(ctx, 2, 3, 6, 5, '#e0b8ff');
    px(ctx, 4, 4, 2, 3, '#5ce1ff');
    px(ctx, 5, 5, 1, 1, '#ffffff');
  } else {
    // Crown jackpot!
    px(ctx, 1, 3, 2, 5, '#ffd54f');
    px(ctx, 4, 2, 2, 6, '#ffe880');
    px(ctx, 7, 3, 2, 5, '#ffd54f');
    px(ctx, 1, 6, 8, 2, '#e8a82e');
    px(ctx, 4, 4, 2, 1, '#ff4d6d');
  }
  return c;
}

let cachedSpecialArt: SpecialRoomsArtAtlas | null = null;

export function getSpecialRoomsArt(): SpecialRoomsArtAtlas {
  if (cachedSpecialArt) return cachedSpecialArt;
  const arcadeCabinets = {} as Record<ArcadeGameId, [HTMLCanvasElement, HTMLCanvasElement]>;
  for (const id of ALL_ARCADE_GAMES) {
    const col = ARCADE_CABINETS[id].accentColor;
    arcadeCabinets[id] = [drawArcadeCabinet(col, 0), drawArcadeCabinet(col, 1)];
  }
  cachedSpecialArt = {
    slotMachine: [drawSlotMachine(0), drawSlotMachine(1)],
    shellTable: [drawShellTable(0), drawShellTable(1)],
    fortuneWheel: [drawFortuneWheel(0), drawFortuneWheel(1)],
    arcadeCabinets,
    prizeCounter: drawPrizeCounter(),
    donationCoffer: {
      active: drawDonationCoffer(false),
      jammed: drawDonationCoffer(true),
    },
    restockLever: drawRestockLever(),
    psionicShrine: [drawPsionicShrine(0), drawPsionicShrine(1)],
    slotSymbols: {
      tooth: drawSlotSymbol('tooth'),
      heart: drawSlotSymbol('heart'),
      key: drawSlotSymbol('key'),
      skull: drawSlotSymbol('skull'),
      eye: drawSlotSymbol('eye'),
      crown: drawSlotSymbol('crown'),
    },
  };
  return cachedSpecialArt;
}
