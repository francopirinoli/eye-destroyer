import { BiomePalette } from './palette';
import { bayerThreshold } from './tileset';
import { Direction, DoorState, ROOM_INNER_H, ROOM_INNER_W, ROOM_OFFSET_X, ROOM_OFFSET_Y, RoomData, SecretFloorId } from '../game/types';

// Bespoke 1:1 Pixel-Art Ornate Gothic Archway Doors, Portcullis Bars, Boss Skull Gates,
// Reliquary Eye Arches, Shop Lantern Doors, Secret Cracks, Trapdoor & Eldritch Pact Rift

function drawNorthArchway(
  ctx: CanvasRenderingContext2D,
  door: DoorState,
  b: BiomePalette,
  time: number,
): void {
  // Drawn centered at (0, 0), spanning x: -24..+24, y: -32..0 (flush onto floor at y = 0!)
  const isBoss = door.targetType === 'boss';
  const isReliq = door.targetType === 'reliquary';
  const isShop = door.targetType === 'shop';
  const isSecret = door.targetType === 'secret';
  const isSecretCombat = door.targetType === 'secret_combat';
  const isAltar = door.targetType === 'altar';
  const isArena = door.targetType === 'arena';
  const isHeroParty = door.targetType === 'hero_party';
  const isCasino = door.targetType === 'casino';
  const isArcade = door.targetType === 'arcade';
  const isTreasury = door.targetType === 'treasury';

  // Hidden Secret Wall Seam: subtle fair hairline fissure in stone brickwork
  // (Hidden Combat Den fissures carry a faint crimson-etched hairline tell!)
  if (door.secretHidden) {
    ctx.fillStyle = b.ink;
    ctx.fillRect(-2, -22, 1, 5);
    ctx.fillRect(-1, -17, 2, 3);
    ctx.fillRect(1, -14, 1, 5);
    ctx.fillRect(0, -9, 2, 4);
    ctx.fillRect(-2, -13, 2, 1);
    ctx.fillStyle = isSecretCombat ? '#782234' : b.wallTrim;
    ctx.fillRect(-1, -21, 1, 3);
    ctx.fillRect(2, -13, 1, 4);
    if (isSecretCombat && Math.floor(time * 2.5) % 2 === 0) {
      ctx.fillStyle = '#cf3e54';
      ctx.fillRect(0, -16, 1, 2);
    }
    // Tiny rubble speck at base
    ctx.fillStyle = b.wallLight;
    ctx.fillRect(-3, -2, 2, 1);
    ctx.fillRect(2, -1, 2, 1);
    return;
  }

  // Open Blasted Secret Passage (Violet mist for Treasure Vault, Crimson ember mist for Hidden Combat Den!)
  if (isSecret || isSecretCombat) {
    ctx.fillStyle = b.ink;
    ctx.fillRect(-18, -24, 36, 24);
    ctx.fillStyle = isSecretCombat ? '#3b1520' : b.wallDark;
    ctx.fillRect(-20, -22, 4, 22);
    ctx.fillRect(16, -22, 4, 22);
    ctx.fillRect(-16, -26, 32, 4);
    if (isSecretCombat) {
      ctx.fillStyle = '#a82a40';
      ctx.fillRect(-19, -20, 1, 16);
      ctx.fillRect(18, -20, 1, 16);
    }
    // Swirling faint mist glow inside passage
    ctx.fillStyle = isSecretCombat ? '#6e1828' : '#47216b';
    for (let y = -20; y < -2; y++) {
      for (let x = -13; x < 13; x++) {
        const d = Math.hypot(x / 13, (y + 11) / 10);
        if (d < 0.9 && bayerThreshold(x + 20, y + 30) < (1 - d) * 0.55) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    if (!door.open) {
      // Barred iron portcullis while fighting inside an uncleared Hidden Combat Den!
      ctx.fillStyle = '#1d1826';
      for (let bx = -12; bx <= 12; bx += 6) {
        ctx.fillRect(bx, -22, 2, 22);
      }
      ctx.fillStyle = '#5e4f6e';
      for (let bx = -12; bx <= 12; bx += 6) {
        ctx.fillRect(bx, -22, 1, 22);
      }
      ctx.fillStyle = '#2d2438';
      ctx.fillRect(-16, -15, 32, 2);
      ctx.fillRect(-16, -7, 32, 2);
    }
    return;
  }

  // Select arch stonework trim colors
  const stoneDark = isBoss
    ? '#2e1017'
    : isHeroParty
      ? '#1a2542'
      : isReliq || isTreasury
        ? '#5e4019'
        : isCasino
          ? '#4a1222'
          : isArcade
            ? '#132a3d'
            : isShop
              ? '#2e211b'
              : isAltar
                ? '#1a3838'
                : isArena
                  ? '#3d2118'
                  : b.wallDark;
  const stoneMid = isBoss
    ? '#591e27'
    : isHeroParty
      ? '#32497a'
      : isReliq || isTreasury
        ? '#a87828'
        : isCasino
          ? '#8a1e38'
          : isArcade
            ? '#1f546e'
            : isShop
              ? '#5c4132'
              : isAltar
                ? '#2e6963'
                : isArena
                  ? '#7a4028'
                  : b.wallMid;
  const stoneLight = isBoss
    ? '#8f343c'
    : isHeroParty
      ? '#5b82c7'
      : isReliq || isTreasury
        ? '#e3b84b'
        : isCasino
          ? '#d9415d'
          : isArcade
            ? '#40c2c9'
            : isShop
              ? '#8c664a'
              : isAltar
                ? '#4cb5a3'
                : isArena
                  ? '#bd6d3e'
                  : b.wallLight;
  const stoneHi = isBoss
    ? '#c75854'
    : isHeroParty
      ? '#f5d26b'
      : isReliq || isTreasury
        ? '#fff0a8'
        : isCasino
          ? '#ffe066'
          : isArcade
            ? '#ff70d6'
            : isShop
              ? '#bd9268'
              : isAltar
                ? '#a8ffeb'
                : isArena
                  ? '#ffd085'
                  : b.wallTrim;

  // Outer carved gothic arch silhouette
  ctx.fillStyle = b.ink;
  ctx.fillRect(-22, -26, 44, 26);
  ctx.fillRect(-19, -29, 38, 4);
  ctx.fillRect(-14, -31, 28, 3);

  // Carved stone jambs & voussoir arch blocks
  ctx.fillStyle = stoneMid;
  ctx.fillRect(-20, -25, 40, 25);
  ctx.fillRect(-17, -28, 34, 4);
  ctx.fillRect(-12, -30, 24, 3);

  // Top-left bevel highlights on voussoir blocks
  ctx.fillStyle = stoneLight;
  ctx.fillRect(-20, -25, 4, 25);
  ctx.fillRect(-17, -28, 34, 2);
  ctx.fillRect(-12, -30, 24, 2);
  ctx.fillStyle = stoneHi;
  ctx.fillRect(-12, -30, 20, 1);
  ctx.fillRect(-20, -25, 1, 24);

  // Stone block mortar notches along arch
  ctx.fillStyle = stoneDark;
  ctx.fillRect(-20, -16, 6, 1);
  ctx.fillRect(-20, -8, 6, 1);
  ctx.fillRect(14, -16, 6, 1);
  ctx.fillRect(14, -8, 6, 1);
  ctx.fillRect(-8, -29, 1, 6);
  ctx.fillRect(8, -29, 1, 6);

  // Inner dark archway opening (x: -13..+13, y: -22..0)
  ctx.fillStyle = b.ink;
  ctx.fillRect(-14, -21, 28, 21);
  ctx.fillRect(-11, -24, 22, 4);

  // Interior doorway state: Open vs Locked vs Barred Portcullis
  if (door.open) {
    // Deep recessed step-down shadow corridor with subtle threshold light
    ctx.fillStyle = '#06040a';
    ctx.fillRect(-12, -20, 24, 20);
    ctx.fillRect(-9, -23, 18, 4);
    // Faint beckoning light glow at inner threshold
    const glowCol = isBoss
      ? '#8f1f2b'
      : isHeroParty
        ? '#3f6fc4'
        : isReliq || isTreasury
          ? '#a87d28'
          : isCasino
            ? '#c93850'
            : isArcade
              ? '#38d9cf'
              : isShop
                ? '#2e7d8f'
                : b.wallLight;
    ctx.fillStyle = glowCol;
    for (let y = -10; y < 0; y++) {
      for (let x = -11; x < 11; x++) {
        if (bayerThreshold(x + 20, y + 20) < (1 + y / 10) * 0.35) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  } else if (door.locked) {
    // Heavy oak plank double-doors + gleaming brass padlock!
    ctx.fillStyle = '#38241d';
    ctx.fillRect(-12, -20, 24, 20);
    ctx.fillRect(-9, -23, 18, 3);
    ctx.fillStyle = '#573a2c';
    for (let px = -10; px <= 8; px += 6) {
      ctx.fillRect(px, -20, 4, 19);
    }
    // Iron cross-straps
    ctx.fillStyle = '#24202b';
    ctx.fillRect(-12, -16, 24, 2);
    ctx.fillRect(-12, -6, 24, 2);
    // Ornate golden padlock centerplate
    ctx.fillStyle = b.ink;
    ctx.fillRect(-5, -15, 10, 10);
    ctx.fillStyle = '#e3b342';
    ctx.fillRect(-4, -14, 8, 8);
    ctx.fillStyle = '#fff0a8';
    ctx.fillRect(-4, -14, 7, 1);
    ctx.fillStyle = b.ink;
    ctx.fillRect(-1, -12, 2, 2);
    ctx.fillRect(-1, -10, 2, 3);
  } else {
    // Combat-sealed Iron Portcullis Gate!
    ctx.fillStyle = '#120e1a';
    ctx.fillRect(-12, -20, 24, 20);
    // Vertical forged iron bars with specular gleam
    for (let bx = -10; bx <= 10; bx += 4) {
      ctx.fillStyle = '#332e40';
      ctx.fillRect(bx, -22, 2, 22);
      ctx.fillStyle = '#7c758f';
      ctx.fillRect(bx, -22, 1, 20);
    }
    // Horizontal cross-bars
    ctx.fillStyle = '#4f485e';
    ctx.fillRect(-12, -15, 24, 2);
    ctx.fillRect(-12, -7, 24, 2);
    ctx.fillStyle = '#9991ad';
    ctx.fillRect(-12, -15, 24, 1);
    ctx.fillRect(-12, -7, 24, 1);
  }

  // Keystone Ornate Crest per Special Room Type!
  if (isBoss) {
    // Horned Bone Skull Keystone + Flickering Crimson Eye Sockets!
    ctx.fillStyle = b.ink;
    ctx.fillRect(-8, -33, 16, 11);
    // Curved ivory horns
    ctx.fillStyle = '#d9cbb4';
    ctx.fillRect(-10, -34, 3, 4);
    ctx.fillRect(7, -34, 3, 4);
    // Skull cranium
    ctx.fillStyle = '#ebe1cc';
    ctx.fillRect(-6, -32, 12, 7);
    ctx.fillStyle = '#aba08e';
    ctx.fillRect(-4, -25, 8, 3);
    // Blazing crimson eye sockets
    const flare = Math.sin(time * 9) > 0 ? '#ff6959' : '#d9262f';
    ctx.fillStyle = flare;
    ctx.fillRect(-4, -29, 3, 2);
    ctx.fillRect(1, -29, 3, 2);
    // Flanking mini blood-braziers
    ctx.fillStyle = '#ff6b4a';
    ctx.fillRect(-20, -28, 3, 3);
    ctx.fillRect(17, -28, 3, 3);
    ctx.fillStyle = '#fff0a8';
    ctx.fillRect(-19, -27, 1, 1);
    ctx.fillRect(18, -27, 1, 1);
  } else if (isReliq) {
    // Golden All-Seeing Eye Crest Keystone!
    ctx.fillStyle = b.ink;
    ctx.fillRect(-7, -32, 14, 9);
    ctx.fillStyle = '#f2c249';
    ctx.fillRect(-6, -31, 12, 7);
    ctx.fillStyle = '#fff5cc';
    ctx.fillRect(-4, -29, 8, 3);
    ctx.fillStyle = door.locked ? '#382a20' : '#ff6a33';
    ctx.fillRect(-1, -29, 2, 3);
  } else if (isShop) {
    // Hanging Warm Lantern Signboard on Right Side of Arch!
    const swing = Math.round(Math.sin(time * 3.5));
    ctx.fillStyle = '#241e2e';
    ctx.fillRect(14, -28, 7, 2);
    ctx.fillStyle = b.ink;
    ctx.fillRect(17 + swing, -26, 6, 8);
    ctx.fillStyle = '#5ce1ff';
    ctx.fillRect(18 + swing, -25, 4, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(19 + swing, -24, 2, 3);
    // Coin plaque at keystone
    ctx.fillStyle = '#e8b948';
    ctx.fillRect(-3, -30, 6, 5);
    ctx.fillStyle = '#fff2b0';
    ctx.fillRect(-2, -29, 2, 3);
  } else if (isAltar) {
    // Altar of Grafting: Glowing Twin-Spiral Teal/Violet Alchemy Keystone!
    ctx.fillStyle = b.ink;
    ctx.fillRect(-7, -33, 14, 10);
    ctx.fillStyle = '#4cb5a3';
    ctx.fillRect(-6, -32, 12, 8);
    ctx.fillStyle = '#a8ffeb';
    ctx.fillRect(-4, -30, 3, 4);
    ctx.fillRect(1, -30, 3, 4);
    ctx.fillStyle = '#c77dff';
    ctx.fillRect(-1, -29, 2, 2);
  } else if (isArena) {
    // Gaze Challenge Arena: Crossed Steel Halberds & Crimson Gem Keystone!
    ctx.fillStyle = b.ink;
    ctx.fillRect(-9, -34, 18, 10);
    ctx.fillStyle = '#dce6f5';
    for (let i = 0; i < 8; i++) {
      ctx.fillRect(-7 + i * 2, -33 + i, 2, 2);
      ctx.fillRect(6 - i * 2, -33 + i, 2, 2);
    }
    ctx.fillStyle = '#ff6338';
    ctx.fillRect(-2, -30, 4, 4);
    ctx.fillStyle = '#ffe680';
    ctx.fillRect(-1, -29, 2, 2);
  } else if (isHeroParty) {
    // Adventurer's Guild Archway: Twin Crimson-Gold Pennant Banners + Heraldic Shield & Crossed Swords Keystone!
    const sway = Math.round(Math.sin(time * 3.8));
    // Left & Right hanging guild banners draping along the jambs
    for (const bx of [-21, 15]) {
      ctx.fillStyle = b.ink;
      ctx.fillRect(bx - 1, -24, 8, 17);
      ctx.fillStyle = '#a81e2c';
      ctx.fillRect(bx, -23, 6, 13);
      ctx.fillStyle = '#d93442';
      ctx.fillRect(bx, -23, 3, 11);
      // Tattered forked tail
      ctx.fillStyle = '#a81e2c';
      ctx.fillRect(bx + (sway > 0 ? 1 : 0), -10, 2, 3);
      ctx.fillRect(bx + 4, -10, 2, 2);
      // Gold horizontal banner trim & bar
      ctx.fillStyle = '#f2c249';
      ctx.fillRect(bx - 1, -24, 8, 2);
      ctx.fillRect(bx + 2, -19, 2, 6);
    }
    // Crossed steel broadswords behind heraldic shield keystone
    ctx.fillStyle = '#dce8ff';
    for (let i = 0; i < 9; i++) {
      ctx.fillRect(-8 + i * 2, -34 + i, 2, 1);
      ctx.fillRect(6 - i * 2, -34 + i, 2, 1);
    }
    // Royal azure & burnished gold kite shield crest!
    ctx.fillStyle = b.ink;
    ctx.fillRect(-6, -34, 12, 11);
    ctx.fillStyle = '#f2c249';
    ctx.fillRect(-5, -33, 10, 8);
    ctx.fillRect(-3, -25, 6, 2);
    ctx.fillStyle = '#2452a6';
    ctx.fillRect(-4, -32, 8, 6);
    ctx.fillRect(-2, -26, 4, 2);
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(-1, -31, 2, 6);
    ctx.fillRect(-3, -29, 6, 1);
  } else if (isCasino) {
    // The Gilded Gullet Casino: Golden Die Keystone + Blinking Marquee Bulbs!
    ctx.fillStyle = b.ink;
    ctx.fillRect(-6, -33, 12, 10);
    ctx.fillStyle = '#ffd54f';
    ctx.fillRect(-5, -32, 10, 8);
    ctx.fillStyle = '#fff5cc';
    ctx.fillRect(-5, -32, 9, 1);
    ctx.fillStyle = '#7d152a';
    ctx.fillRect(-3, -30, 2, 2);
    ctx.fillRect(1, -30, 2, 2);
    ctx.fillRect(-1, -28, 2, 2);
    ctx.fillRect(-3, -26, 2, 1);
    ctx.fillRect(1, -26, 2, 1);
    const blink = Math.floor(time * 6) % 2 === 0;
    ctx.fillStyle = blink ? '#fff08a' : '#ff4d6d';
    ctx.fillRect(-16, -28, 2, 2);
    ctx.fillRect(14, -28, 2, 2);
  } else if (isArcade) {
    // The Sunken Arcade: Glowing Neon Cyan/Magenta Mini-CRT Keystone!
    ctx.fillStyle = b.ink;
    ctx.fillRect(-7, -33, 14, 10);
    ctx.fillStyle = '#40c2c9';
    ctx.fillRect(-6, -32, 12, 8);
    ctx.fillStyle = '#0f1c2e';
    ctx.fillRect(-4, -30, 8, 5);
    const glow = Math.floor(time * 7) % 2 === 0;
    ctx.fillStyle = glow ? '#ff70d6' : '#6ef0d4';
    ctx.fillRect(-3, -29, 2, 2);
    ctx.fillRect(1, -28, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, -29, 1, 1);
  } else if (isTreasury) {
    // The Spire Treasury: Royal Gold Vault Crown Keystone!
    ctx.fillStyle = b.ink;
    ctx.fillRect(-7, -33, 14, 10);
    ctx.fillStyle = '#ffd54f';
    ctx.fillRect(-6, -30, 12, 6);
    ctx.fillRect(-5, -32, 2, 3);
    ctx.fillRect(-1, -33, 2, 4);
    ctx.fillRect(3, -32, 2, 3);
    ctx.fillStyle = '#ff5938';
    ctx.fillRect(-1, -28, 2, 2);
  } else {
    // Standard carved keystone wedge
    ctx.fillStyle = stoneHi;
    ctx.fillRect(-3, -30, 6, 6);
    ctx.fillStyle = stoneDark;
    ctx.fillRect(-3, -24, 6, 1);
  }
}

export function drawOrnateDoor(
  ctx: CanvasRenderingContext2D,
  dir: Direction,
  door: DoorState,
  biome: BiomePalette,
  time: number,
): void {
  const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
  const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;

  ctx.save();
  if (dir === 'N') {
    ctx.translate(Math.round(cx), ROOM_OFFSET_Y);
  } else if (dir === 'S') {
    ctx.translate(Math.round(cx), ROOM_OFFSET_Y + ROOM_INNER_H);
    ctx.scale(1, -1);
  } else if (dir === 'W') {
    ctx.translate(ROOM_OFFSET_X, Math.round(cy));
    ctx.rotate(-Math.PI / 2);
  } else {
    ctx.translate(ROOM_OFFSET_X + ROOM_INNER_W, Math.round(cy));
    ctx.rotate(Math.PI / 2);
  }
  drawNorthArchway(ctx, door, biome, time);
  ctx.restore();
}

export function drawTrapdoorAndPact(
  ctx: CanvasRenderingContext2D,
  trapdoorOpen: boolean,
  pactPortalOpen: boolean,
  biome: BiomePalette,
  time: number,
): void {
  const cx = Math.round(ROOM_OFFSET_X + ROOM_INNER_W / 2);
  const cy = Math.round(ROOM_OFFSET_Y + 48);

  if (trapdoorOpen) {
    // SPIRE ASCENSION RIFT — Carved basalt levitation dais with upward-rising golden-cyan astral wind ribbons!
    ctx.fillStyle = biome.ink;
    ctx.fillRect(cx - 20, cy - 20, 40, 40);
    ctx.fillStyle = biome.wallLight;
    ctx.fillRect(cx - 18, cy - 18, 36, 36);
    ctx.fillStyle = biome.wallTrim;
    ctx.fillRect(cx - 18, cy - 18, 36, 2);
    ctx.fillRect(cx - 18, cy - 18, 2, 36);
    // 4 Corner brass ascension anchors
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(cx - 16, cy - 16, 3, 3);
    ctx.fillRect(cx + 13, cy - 16, 3, 3);
    ctx.fillRect(cx - 16, cy + 13, 3, 3);
    ctx.fillRect(cx + 13, cy + 13, 3, 3);

    // Deep luminous cyan-gold levitation aperture
    ctx.fillStyle = '#091426';
    ctx.fillRect(cx - 13, cy - 13, 26, 26);
    for (let dy = -12; dy <= 12; dy++) {
      for (let dx = -12; dx <= 12; dx++) {
        const d = Math.hypot(dx, dy) / 13;
        if (d < 1 && bayerThreshold(cx + dx, cy + dy) < (1 - d) * 0.95) {
          ctx.fillStyle = d < 0.35 ? '#fff6bd' : d < 0.68 ? '#6ef0ff' : '#266594';
          ctx.fillRect(cx + dx, cy + dy, 1, 1);
        }
      }
    }

    // Animated upward-rising chevron wind motes lifting your Beholder up to the next Spire Tier!
    for (let k = 0; k < 3; k++) {
      const prog = (time * 1.45 + k * 0.33) % 1;
      const ry = Math.round(cy + 10 - prog * 22);
      const col = prog > 0.6 ? '#ffffff' : k % 2 === 0 ? '#ffe066' : '#8cf5ff';
      ctx.fillStyle = col;
      // Crisp 1-pixel upward chevron `^`
      ctx.fillRect(cx - 1, ry - 2, 2, 1);
      ctx.fillRect(cx - 3, ry - 1, 2, 1);
      ctx.fillRect(cx + 1, ry - 1, 2, 1);
      ctx.fillRect(cx - 5, ry, 2, 1);
      ctx.fillRect(cx + 3, ry, 2, 1);
    }
    // Orbiting upward golden lift sparks along dais rim
    for (let s = 0; s < 4; s++) {
      const sp = (time * 1.2 + s * 0.25) % 1;
      const sx = cx + (s % 2 === 0 ? -10 : 10) + (s < 2 ? 0 : s === 2 ? -3 : 3);
      const sy = Math.round(cy + 11 - sp * 24);
      ctx.fillStyle = sp < 0.5 ? '#ffe880' : '#a8f7ff';
      ctx.fillRect(sx, sy, 1, 2);
    }
  }

  if (pactPortalOpen) {
    const px = cx + 78;
    const py = cy;
    // Swirling Bayer-dithered Eldritch Pact Rift framed by floating rune stones!
    ctx.fillStyle = '#12051f';
    for (let dy = -16; dy <= 16; dy++) {
      for (let dx = -16; dx <= 16; dx++) {
        const d = Math.hypot(dx, dy) / 16;
        if (d < 1 && bayerThreshold(px + dx, py + dy) < (1 - d) * 1.15) {
          ctx.fillStyle = d < 0.35 ? '#f5c7ff' : d < 0.65 ? '#a84dff' : '#43156e';
          ctx.fillRect(px + dx, py + dy, 1, 1);
        }
      }
    }
    // 4 orbiting pixel rune stones
    for (let i = 0; i < 4; i++) {
      const a = time * 2.2 + (i * Math.PI) / 2;
      const rx = Math.round(px + Math.cos(a) * 15);
      const ry = Math.round(py + Math.sin(a) * 13);
      ctx.fillStyle = biome.ink;
      ctx.fillRect(rx - 2, ry - 2, 5, 5);
      ctx.fillStyle = '#d896ff';
      ctx.fillRect(rx - 1, ry - 1, 3, 3);
    }
  }
}

export function getSecretPortalPos(room: RoomData): { x: number; y: number } {
  const cx = Math.round(ROOM_OFFSET_X + ROOM_INNER_W / 2);
  if (room.type === 'secret') {
    return { x: cx + 96, y: Math.round(ROOM_OFFSET_Y + ROOM_INNER_H / 2 + 24) };
  }
  return { x: cx - 78, y: Math.round(ROOM_OFFSET_Y + 48) };
}

export function drawSecretPortal(
  ctx: CanvasRenderingContext2D,
  room: RoomData,
  secretPortal: SecretFloorId,
  biome: BiomePalette,
  time: number,
): void {
  const { x: px, y: py } = getSecretPortalPos(room);

  if (secretPortal === 'guildhall') {
    // ROYAL AZURE & GOLD SEALED GUILDHALL GATEWAY
    ctx.fillStyle = biome.ink;
    ctx.fillRect(px - 18, py - 18, 36, 36);
    ctx.fillStyle = '#b88328';
    ctx.fillRect(px - 16, py - 16, 32, 32);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(px - 16, py - 16, 32, 2);
    ctx.fillRect(px - 16, py - 16, 2, 32);
    ctx.fillStyle = '#0d1b38';
    ctx.fillRect(px - 12, py - 12, 24, 24);
    for (let dy = -11; dy <= 11; dy++) {
      for (let dx = -11; dx <= 11; dx++) {
        const d = Math.hypot(dx, dy) / 12;
        if (d < 1 && bayerThreshold(px + dx, py + dy) < (1 - d) * 1.05) {
          ctx.fillStyle = d < 0.35 ? '#fff7bd' : d < 0.7 ? '#4c98e8' : '#1b3e7a';
          ctx.fillRect(px + dx, py + dy, 1, 1);
        }
      }
    }
    // Orbiting gold Guild Seal crests
    for (let i = 0; i < 4; i++) {
      const a = -time * 2.1 + (i * Math.PI) / 2;
      const rx = Math.round(px + Math.cos(a) * 15);
      const ry = Math.round(py + Math.sin(a) * 14);
      ctx.fillStyle = biome.ink;
      ctx.fillRect(rx - 2, ry - 2, 5, 5);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(rx - 1, ry - 1, 3, 3);
    }
    return;
  }

  // SWIRLING ABYSSAL WHIRLPOOL TO THE BLACK LOCH (deep ocean-teal + bioluminescent seafoam!)
  if (secretPortal === 'black_loch') {
    for (let dy = -18; dy <= 18; dy++) {
      for (let dx = -18; dx <= 18; dx++) {
        const d = Math.hypot(dx, dy) / 18;
        if (d < 1) {
          const ang = Math.atan2(dy, dx) + time * 3.4 - d * 4.5;
          const spiral = Math.sin(ang * 3) * 0.5 + 0.5;
          if (bayerThreshold(px + dx, py + dy) < (1 - d * 0.72) * (0.65 + spiral * 0.45)) {
            ctx.fillStyle = d < 0.28 ? '#04121c' : d < 0.58 ? '#4af5d8' : spiral > 0.55 ? '#78ffe0' : '#125c6b';
            ctx.fillRect(px + dx, py + dy, 1, 1);
          }
        }
      }
    }
    for (let i = 0; i < 6; i++) {
      const a = -time * 3.0 + (i * Math.PI * 2) / 6;
      const rx = Math.round(px + Math.cos(a) * 16);
      const ry = Math.round(py + Math.sin(a) * 14);
      ctx.fillStyle = biome.ink;
      ctx.fillRect(rx - 2, ry - 2, 5, 5);
      ctx.fillStyle = i % 2 === 0 ? '#78ffe0' : '#ff4769';
      ctx.fillRect(rx - 1, ry - 1, 3, 3);
    }
    return;
  }

  // SWIRLING PSIONIC MIND-FLAYER DEEP BRINE RIFT (violet-magenta + turquoise)
  ctx.fillStyle = '#0b0824';
  for (let dy = -17; dy <= 17; dy++) {
    for (let dx = -17; dx <= 17; dx++) {
      const d = Math.hypot(dx, dy) / 17;
      if (d < 1 && bayerThreshold(px + dx, py + dy) < (1 - d) * 1.15) {
        ctx.fillStyle = d < 0.32 ? '#a8fff3' : d < 0.62 ? '#e85ce0' : '#19696b';
        ctx.fillRect(px + dx, py + dy, 1, 1);
      }
    }
  }
  for (let i = 0; i < 5; i++) {
    const a = time * 2.6 + (i * Math.PI * 2) / 5;
    const rx = Math.round(px + Math.cos(a) * 16);
    const ry = Math.round(py + Math.sin(a) * 14);
    ctx.fillStyle = biome.ink;
    ctx.fillRect(rx - 2, ry - 2, 5, 5);
    ctx.fillStyle = i % 2 === 0 ? '#5cf2de' : '#f578eb';
    ctx.fillRect(rx - 1, ry - 1, 3, 3);
  }
}

/**
 * Ornate House Xorlarrin South-Wall Return Archway for Vaelora's Pact Shrine!
 * Clearly marks the exit corridor with obsidian-amethyst masonry, swirling magenta-violet portal light,
 * flanking flickering altar braziers, and animated downward beckoning exit chevrons.
 */
export function drawPactExitArchway(
  ctx: CanvasRenderingContext2D,
  biome: BiomePalette,
  time: number,
): void {
  const cx = Math.round(ROOM_OFFSET_X + ROOM_INNER_W / 2);
  const sy = Math.round(ROOM_OFFSET_Y + ROOM_INNER_H);

  ctx.save();
  ctx.translate(cx, sy);

  // Outer carved obsidian-and-amethyst south gateway silhouette (flush at y = 0..29)
  ctx.fillStyle = biome.ink;
  ctx.fillRect(-24, -1, 48, 28);
  ctx.fillRect(-20, 26, 40, 4);
  ctx.fillRect(-15, 29, 30, 3);

  // Sculpted plum-obsidian jambs & bottom lintel
  ctx.fillStyle = '#3b154d';
  ctx.fillRect(-22, 0, 44, 26);
  ctx.fillRect(-18, 25, 36, 4);
  ctx.fillRect(-13, 28, 26, 3);

  // Amethyst & crimson bevel highlights along stonework
  ctx.fillStyle = '#7b2ca6';
  ctx.fillRect(-22, 0, 4, 25);
  ctx.fillRect(18, 0, 4, 25);
  ctx.fillRect(-18, 26, 36, 2);
  ctx.fillStyle = '#d88aff';
  ctx.fillRect(-22, 0, 1, 24);
  ctx.fillRect(-13, 28, 26, 1);

  // Inscribed glowing crimson-magenta side runes on left & right pillars
  const runeGlow = Math.sin(time * 5.2) > -0.2 ? '#ff6be0' : '#c74be0';
  ctx.fillStyle = runeGlow;
  ctx.fillRect(-20, 6, 2, 3);
  ctx.fillRect(-20, 14, 2, 3);
  ctx.fillRect(18, 6, 2, 3);
  ctx.fillRect(18, 14, 2, 3);

  // Recessed portal opening filled with swirling Bayer-dithered crimson-violet return mist!
  ctx.fillStyle = biome.ink;
  ctx.fillRect(-14, 0, 28, 23);
  ctx.fillRect(-11, 22, 22, 3);
  ctx.fillStyle = '#12051f';
  ctx.fillRect(-12, 0, 24, 21);

  const shift = Math.floor(time * 18);
  for (let y = 0; y < 21; y++) {
    for (let x = -12; x < 12; x++) {
      const dx = x / 12;
      const dy = (y - 9) / 11;
      const d = Math.hypot(dx, dy);
      if (d < 1.05 && bayerThreshold(x + 24, y + shift) < (1.05 - d) * 0.92) {
        ctx.fillStyle = d < 0.35 ? '#ffd6ff' : d < 0.68 ? '#e048b8' : '#5e1a8a';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  // Animated downward-pointing exit chevrons (`v`) guiding the Beholder smoothly out!
  for (let k = 0; k < 2; k++) {
    const prog = (time * 1.35 + k * 0.5) % 1;
    const cyOff = Math.round(3 + prog * 13);
    ctx.fillStyle = prog > 0.55 ? '#ffffff' : '#ffb8f4';
    ctx.fillRect(-4, cyOff, 2, 1);
    ctx.fillRect(2, cyOff, 2, 1);
    ctx.fillRect(-2, cyOff + 1, 2, 1);
    ctx.fillRect(0, cyOff + 1, 2, 1);
    ctx.fillRect(-1, cyOff + 2, 2, 1);
  }

  // Twin flanking violet-flame wall beacons at the threshold corners
  const flick = Math.floor(time * 10) % 2;
  for (const bx of [-21, 18]) {
    ctx.fillStyle = biome.ink;
    ctx.fillRect(bx - 1, -4, 5, 5);
    ctx.fillStyle = '#e03c8a';
    ctx.fillRect(bx, -3 - flick, 3, 3 + flick);
    ctx.fillStyle = '#fff0ff';
    ctx.fillRect(bx + 1, -2 - flick, 1, 2);
  }

  // Bottom crescent eye keystone seal
  ctx.fillStyle = biome.ink;
  ctx.fillRect(-6, 24, 12, 8);
  ctx.fillStyle = '#c94be0';
  ctx.fillRect(-5, 25, 10, 6);
  ctx.fillStyle = '#ffe6ff';
  ctx.fillRect(-3, 27, 6, 2);
  ctx.fillStyle = '#4a0d38';
  ctx.fillRect(-1, 26, 2, 4);

  ctx.restore();
}
