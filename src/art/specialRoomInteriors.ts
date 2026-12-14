import {
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  RoomData,
  RoomType,
  SecretFloorId,
  WALL_THICK_Y,
} from '../game/types';
import { ARCADE_CABINETS } from '../content/treasury';
import { drawPixelText } from './pixelFont';

const INK = '#0b0812';

const SPECIAL_INTERIOR_TYPES = new Set<RoomType>([
  'arcade',
  'casino',
  'treasury',
  'shop',
  'altar',
  'reliquary',
  'pact',
  'secret',
  'secret_combat',
]);

export function hasCustomSpecialInterior(type: RoomType): boolean {
  return SPECIAL_INTERIOR_TYPES.has(type);
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string): void {
  ctx.fillStyle = col;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawCandleGlow(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, flameCol = '#ffe066', glowRgb = '255, 196, 82'): void {
  const fl = Math.floor(time * 9 + x) % 2;
  ctx.save();
  ctx.fillStyle = `rgba(${glowRgb}, ${0.14 + fl * 0.04})`;
  ctx.beginPath();
  ctx.arc(x, y - 4, 18 + fl * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  px(ctx, x - 3, y + 2, 6, 3, INK);
  px(ctx, x - 2, y + 2, 4, 2, '#d4a64a');
  px(ctx, x - 2, y - 5, 4, 7, INK);
  px(ctx, x - 1, y - 4, 2, 6, '#f2e8cf');
  px(ctx, x - 2, y - 9 - fl, 4, 4, '#ff7b29');
  px(ctx, x - 1, y - 8 - fl, 2, 3, flameCol);
  px(ctx, x, y - 7 - fl, 1, 1, '#ffffff');
}

function drawGoldMound(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, seed: number): void {
  const glint = Math.floor(time * 5 + seed) % 3 === 0;
  px(ctx, x - 14, y - 2, 28, 9, INK);
  px(ctx, x - 10, y - 6, 20, 6, INK);
  px(ctx, x - 6, y - 9, 12, 4, INK);

  px(ctx, x - 13, y - 1, 26, 7, '#a86e18');
  px(ctx, x - 9, y - 5, 18, 6, '#d99a26');
  px(ctx, x - 5, y - 8, 10, 5, '#ffd54f');
  px(ctx, x - 3, y - 8, 6, 2, '#fff5b8');
  // Scattered jewel flecks in treasure heap
  px(ctx, x - 8, y + 1, 3, 2, '#ff4d6d');
  px(ctx, x + 5, y - 1, 3, 2, '#5ce1ff');
  px(ctx, x - 1, y - 3, 2, 2, '#6ef0d4');
  if (glint) {
    px(ctx, x + (seed % 9) - 4, y - 7, 2, 1, '#ffffff');
    px(ctx, x + (seed % 9) - 3, y - 8, 1, 3, '#ffffff');
  }
}

function drawSupplyCrate(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  px(ctx, x - 9, y - 8, 18, 16, INK);
  px(ctx, x - 8, y - 7, 16, 14, '#593722');
  px(ctx, x - 7, y - 6, 14, 12, '#7a4d30');
  px(ctx, x - 7, y - 6, 14, 2, '#9c6844');
  // Diagonal brace & iron rivets
  px(ctx, x - 7, y - 1, 14, 2, '#472a19');
  px(ctx, x - 6, y - 5, 2, 2, '#b8c0d4');
  px(ctx, x + 4, y - 5, 2, 2, '#b8c0d4');
  px(ctx, x - 6, y + 3, 2, 2, '#b8c0d4');
  px(ctx, x + 4, y + 3, 2, 2, '#b8c0d4');
}

/**
 * Replaces generic dungeon flagstones inside Special Rooms (Arcade, Casino, Treasury, Shop, Altar,
 * Reliquary, Pact Shrine) with bespoke themed palettes, carpets, tilework, glow pools & corner furnishings!
 */
export function drawSpecialRoomFloorInterior(
  ctx: CanvasRenderingContext2D,
  room: RoomData,
  time: number,
): void {
  const ox = ROOM_OFFSET_X;
  const oy = ROOM_OFFSET_Y;
  const iw = ROOM_INNER_W;
  const ih = ROOM_INNER_H;
  const cx = ox + iw / 2;
  const cy = oy + ih / 2;

  // =========================================================================
  // 1. THE SUNKEN ARCADE — Retro 80s Cosmic Indigo Carpet + Neon Glow Pools!
  // =========================================================================
  if (room.type === 'arcade') {
    // Deep indigo-violet retro arcade carpet with checkered woven sub-tiles
    for (let ty = 0; ty < ih; ty += 16) {
      for (let tx = 0; tx < iw; tx += 16) {
        const checker = ((tx / 16 + ty / 16) & 1) === 0;
        px(ctx, ox + tx, oy + ty, Math.min(16, iw - tx), Math.min(16, ih - ty), checker ? '#12132e' : '#181a3d');
      }
    }

    // Classic retro arcade cosmic carpet pattern: tiny woven cyan/magenta/gold pixel stars & diagonals!
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 13; c++) {
        const sx = ox + c * 32 + 12 + ((r * 7 + c * 5) % 9);
        const sy = oy + r * 32 + 10 + ((r * 11 + c * 3) % 9);
        const kind = (r * 3 + c * 5) % 4;
        if (kind === 0) {
          px(ctx, sx, sy, 2, 2, '#3ad9d1');
          px(ctx, sx - 2, sy + 2, 1, 1, '#e848b8');
        } else if (kind === 1) {
          px(ctx, sx, sy, 3, 1, '#e848b8');
          px(ctx, sx + 1, sy - 1, 1, 3, '#e848b8');
        } else if (kind === 2) {
          px(ctx, sx, sy, 2, 1, '#ffd54f');
          px(ctx, sx + 2, sy + 1, 2, 1, '#5ce1ff');
        } else {
          px(ctx, sx, sy, 1, 1, '#7868b8');
          px(ctx, sx + 4, sy - 3, 2, 2, '#2d4785');
        }
      }
    }

    // Glowing neon teal & magenta aisle trim framing the cabinet parlor!
    const pulse = 0.65 + 0.25 * Math.sin(time * 4.5);
    ctx.save();
    ctx.strokeStyle = '#38d9d0';
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 16, oy + 20, iw - 32, ih - 40);
    ctx.strokeStyle = '#e848b8';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox + 20.5, oy + 24.5, iw - 41, ih - 49);
    ctx.restore();

    // Colored neon CRT floor glow pools beneath every Arcade Cabinet & Prize Counter!
    for (const m of room.machines) {
      const col =
        m.kind === 'arcade_cabinet' && m.cabinetGame
          ? ARCADE_CABINETS[m.cabinetGame].accentColor
          : '#ffe066';
      ctx.save();
      ctx.globalAlpha = 0.17 + 0.05 * Math.sin(time * 5 + m.id);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(Math.round(m.x), Math.round(m.y + 8), 32, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Corner furnishings: stacked coin crates, spare glowing CRT monitor & ticket ribbons!
    drawSupplyCrate(ctx, ox + 28, oy + ih - 24);
    // Spare CRT cabinet box on bottom-right
    const crtX = ox + iw - 30;
    const crtY = oy + ih - 24;
    px(ctx, crtX - 10, crtY - 8, 20, 15, INK);
    px(ctx, crtX - 9, crtY - 7, 18, 13, '#2d2647');
    px(ctx, crtX - 7, crtY - 5, 14, 8, '#0c1f2e');
    px(ctx, crtX - 5 + (Math.floor(time * 4) % 5), crtY - 3, 4, 3, '#6ef0d4');
    // Scattered colorful ticket strips on carpet
    for (const [rx, ry, rc] of [
      [cx - 60, cy + 56, '#ffe066'],
      [cx + 38, cy + 62, '#6ef0d4'],
      [cx + 95, cy - 18, '#ff6b8b'],
      [cx - 110, cy + 16, '#ffd54f'],
    ] as const) {
      px(ctx, rx, ry, 5, 2, INK);
      px(ctx, rx + 1, ry, 3, 2, rc);
    }
    return;
  }

  // =========================================================================
  // 2. THE GILDED GULLET CASINO — Walnut Parquet + Royal Burgundy Velvet!
  // =========================================================================
  if (room.type === 'casino') {
    // Warm dark-walnut hardwood perimeter planks
    px(ctx, ox, oy, iw, ih, '#2b1612');
    for (let y = 0; y < ih; y += 8) {
      px(ctx, ox, oy + y, iw, 1, '#1c0d0a');
      for (let x = ((y / 8) % 2) * 18; x < iw; x += 36) {
        px(ctx, ox + x, oy + y, 1, 8, '#1c0d0a');
      }
    }

    // Lush royal crimson-burgundy velvet casino carpet inset
    const pad = 16;
    px(ctx, ox + pad - 2, oy + pad - 2, iw - pad * 2 + 4, ih - pad * 2 + 4, INK);
    px(ctx, ox + pad, oy + pad, iw - pad * 2, ih - pad * 2, '#4d1124');
    px(ctx, ox + pad + 4, oy + pad + 4, iw - pad * 2 - 8, ih - pad * 2 - 8, '#61162e');

    // Subtle royal diamond velvet brocade pattern
    for (let gy = oy + pad + 12; gy < oy + ih - pad - 10; gy += 16) {
      for (let gx = ox + pad + 14; gx < ox + iw - pad - 12; gx += 20) {
        const shift = ((gy / 16) & 1) * 10;
        px(ctx, gx + shift, gy, 4, 2, '#731d39');
        px(ctx, gx + shift + 1, gy - 1, 2, 4, '#731d39');
      }
    }

    // Double ornate golden casino border & corner filigree
    ctx.save();
    ctx.strokeStyle = '#e8b948';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + pad + 3, oy + pad + 3, iw - pad * 2 - 6, ih - pad * 2 - 6);
    ctx.strokeStyle = '#b87d24';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox + pad + 7.5, oy + pad + 7.5, iw - pad * 2 - 15, ih - pad * 2 - 15);
    ctx.restore();

    // Lush emerald-felt inlaid gaming mats under the 3 Casino attractions!
    for (const m of room.machines) {
      const mx = Math.round(m.x);
      const my = Math.round(m.y + 4);
      px(ctx, mx - 30, my - 16, 60, 32, INK);
      px(ctx, mx - 29, my - 15, 58, 30, '#135739');
      ctx.strokeStyle = '#e8b948';
      ctx.lineWidth = 1;
      ctx.strokeRect(mx - 27.5, my - 13.5, 55, 27);
    }

    // Flickering Brass Floor Candelabras in the 4 corners!
    drawCandleGlow(ctx, ox + 28, oy + 32, time);
    drawCandleGlow(ctx, ox + iw - 28, oy + 32, time + 1.1);
    drawCandleGlow(ctx, ox + 28, oy + ih - 24, time + 2.2);
    drawCandleGlow(ctx, ox + iw - 28, oy + ih - 24, time + 3.3);

    // Scattered tiny pixel playing cards & stacked gold chips on the velvet carpet!
    for (const [cx0, cy0] of [
      [cx - 46, cy + 54],
      [cx + 42, cy + 56],
      [cx - 128, cy + 48],
    ]) {
      px(ctx, cx0, cy0, 5, 7, INK);
      px(ctx, cx0 + 1, cy0 + 1, 3, 5, '#f5f0e6');
      px(ctx, cx0 + 2, cy0 + 3, 1, 1, '#d91e43');
    }
    return;
  }

  // =========================================================================
  // 3. THE SPIRE TREASURY VAULT — Obsidian & Gold Marble Checkerboard + Hoards!
  // =========================================================================
  if (room.type === 'treasury') {
    // Polished royal obsidian & gilded slate marble checkerboard!
    for (let ty = 0; ty < ih; ty += 16) {
      for (let tx = 0; tx < iw; tx += 16) {
        const even = ((tx / 16 + ty / 16) & 1) === 0;
        const x = ox + tx;
        const y = oy + ty;
        const w = Math.min(16, iw - tx);
        const h = Math.min(16, ih - ty);
        px(ctx, x, y, w, h, even ? '#1c1729' : '#2a223b');
        // Subtle gleaming gold marble sheen corner
        px(ctx, x, y, w, 1, even ? '#2d2542' : '#403459');
        if (even && ((tx + ty) % 32 === 0)) {
          px(ctx, x + 6, y + 6, 4, 4, '#4f3e24');
          px(ctx, x + 7, y + 7, 2, 2, '#d4a64a');
        }
      }
    }

    // Royal gilded perimeter inlaid border
    ctx.strokeStyle = '#d4a64a';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 10, oy + 10, iw - 20, ih - 20);

    // Plush royal gold-trimmed crimson carpet runner leading up to the central Coffer!
    px(ctx, cx - 28, oy + 24, 56, ih - 48, INK);
    px(ctx, cx - 26, oy + 26, 52, ih - 52, '#5e1a28');
    px(ctx, cx - 23, oy + 26, 2, ih - 52, '#ffe066');
    px(ctx, cx + 21, oy + 26, 2, ih - 52, '#ffe066');

    // Central circular golden vault dais under the Donation Coffer!
    ctx.save();
    ctx.fillStyle = '#3d2e14';
    ctx.beginPath();
    ctx.arc(cx, cy - 6, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#b88328';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy - 6, 37, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Gleaming Gold Tooth Hoards heaped along the left & right flanks of the Vault!
    drawGoldMound(ctx, ox + 46, oy + 58, time, 1);
    drawGoldMound(ctx, ox + 42, oy + ih - 44, time, 2);
    drawGoldMound(ctx, ox + iw - 46, oy + 58, time, 3);
    drawGoldMound(ctx, ox + iw - 42, oy + ih - 44, time, 4);
    drawCandleGlow(ctx, ox + 24, oy + 28, time);
    drawCandleGlow(ctx, ox + iw - 24, oy + 28, time + 1.5);
    return;
  }

  // =========================================================================
  // 4. MORGATH'S BLACK MARKET — Cozy Lantern-Lit Merchant Bazaar Rugs & Crates!
  // =========================================================================
  if (room.type === 'shop') {
    // Deep warm slate-teal merchant cobbles
    for (let ty = 0; ty < ih; ty += 16) {
      for (let tx = 0; tx < iw; tx += 16) {
        const shade = ((tx / 16 + ty / 16) & 1) === 0 ? '#18212b' : '#1d2836';
        px(ctx, ox + tx, oy + ty, Math.min(16, iw - tx), Math.min(16, ih - ty), shade);
        px(ctx, ox + tx, oy + ty, Math.min(16, iw - tx), 1, '#263445');
      }
    }

    // Hand-woven crimson & teal merchant bazaar carpet with golden fringe tassels!
    const rx = cx - 134;
    const ry = cy - 42;
    const rw = 268;
    const rh = 96;
    px(ctx, rx - 2, ry - 2, rw + 4, rh + 4, INK);
    px(ctx, rx, ry, rw, rh, '#203b4a');
    px(ctx, rx + 5, ry + 5, rw - 10, rh - 10, '#4f202c');
    ctx.strokeStyle = '#e8b948';
    ctx.lineWidth = 1;
    ctx.strokeRect(rx + 4.5, ry + 4.5, rw - 9, rh - 9);
    ctx.strokeStyle = '#62c4d9';
    ctx.strokeRect(rx + 8.5, ry + 8.5, rw - 17, rh - 17);
    // Fringed golden rug tassels on left & right edges
    for (let fy = ry + 4; fy < ry + rh - 4; fy += 5) {
      px(ctx, rx - 5, fy, 4, 2, '#d4a64a');
      px(ctx, rx + rw + 1, fy, 4, 2, '#d4a64a');
    }

    // Merchant supply crates & cozy amber corner lanterns!
    drawSupplyCrate(ctx, ox + 26, oy + 34);
    drawSupplyCrate(ctx, ox + iw - 26, oy + 34);
    drawCandleGlow(ctx, ox + 26, oy + ih - 24, time, '#7ce8ff', '92, 225, 255');
    drawCandleGlow(ctx, ox + iw - 26, oy + ih - 24, time + 1.4, '#7ce8ff', '92, 225, 255');
    return;
  }

  // =========================================================================
  // 5. TINK'S GRAFTING ALTAR — Brass Alchemical Lab & Glowing Conduit Rings!
  // =========================================================================
  if (room.type === 'altar') {
    for (let ty = 0; ty < ih; ty += 16) {
      for (let tx = 0; tx < iw; tx += 16) {
        const even = ((tx / 16 + ty / 16) & 1) === 0;
        px(ctx, ox + tx, oy + ty, Math.min(16, iw - tx), Math.min(16, ih - ty), even ? '#112126' : '#162b30');
      }
    }

    // Glowing teal floor energy conduits linking the 3 Grafting Machines!
    const pulse = 0.55 + 0.35 * Math.sin(time * 5);
    ctx.save();
    ctx.strokeStyle = '#38d9c0';
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#d4a64a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 72, 0, Math.PI * 2);
    ctx.stroke();
    for (const m of room.machines) {
      ctx.strokeStyle = '#6ef0d4';
      ctx.beginPath();
      ctx.moveTo(cx, cy + 4);
      ctx.lineTo(Math.round(m.x), Math.round(m.y));
      ctx.stroke();
    }
    ctx.restore();

    drawCandleGlow(ctx, ox + 28, oy + 32, time, '#6ef0d4', '110, 240, 212');
    drawCandleGlow(ctx, ox + iw - 28, oy + 32, time + 1.8, '#6ef0d4', '110, 240, 212');
    return;
  }

  // =========================================================================
  // 6. OCULAR RELIQUARY — Royal Amethyst Cathedral Runner & Gilded Relic Dais!
  // =========================================================================
  if (room.type === 'reliquary') {
    for (let ty = 0; ty < ih; ty += 16) {
      for (let tx = 0; tx < iw; tx += 16) {
        const even = ((tx / 16 + ty / 16) & 1) === 0;
        px(ctx, ox + tx, oy + ty, Math.min(16, iw - tx), Math.min(16, ih - ty), even ? '#191429' : '#211a36');
      }
    }

    // Royal cathedral cross-runner carpet
    px(ctx, ox + 20, cy - 22, iw - 40, 44, '#361a52');
    px(ctx, cx - 26, oy + 16, 52, ih - 32, '#361a52');
    ctx.strokeStyle = '#e8b948';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox + 22.5, cy - 19.5, iw - 45, 39);
    ctx.strokeRect(cx - 23.5, oy + 18.5, 47, ih - 37);

    // Ornate circular gilded relic dais right under the pedestal!
    ctx.save();
    ctx.fillStyle = '#291742';
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 0.22 + 0.1 * Math.sin(time * 4);
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawCandleGlow(ctx, ox + 30, oy + 30, time);
    drawCandleGlow(ctx, ox + iw - 30, oy + 30, time + 1.2);
    drawCandleGlow(ctx, ox + 30, oy + ih - 24, time + 2.4);
    drawCandleGlow(ctx, ox + iw - 30, oy + ih - 24, time + 3.6);
    return;
  }

  // =========================================================================
  // 7. HOUSE XORLARRIN PACT SHRINE — Obsidian Floor + Glowing Crimson Ritual Ring!
  // =========================================================================
  if (room.type === 'pact') {
    for (let ty = 0; ty < ih; ty += 16) {
      for (let tx = 0; tx < iw; tx += 16) {
        const even = ((tx / 16 + ty / 16) & 1) === 0;
        px(ctx, ox + tx, oy + ty, Math.min(16, iw - tx), Math.min(16, ih - ty), even ? '#14091c' : '#1b0d26');
      }
    }

    const pulse = 0.55 + 0.3 * Math.sin(time * 4.2);
    ctx.save();
    ctx.strokeStyle = '#e03c8a';
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#c77dff';
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 58, 0, Math.PI * 2);
    ctx.stroke();

    // Inscribed 8-point eldritch star inside ritual ring
    for (let k = 0; k < 4; k++) {
      const a0 = (k * Math.PI) / 4 + time * 0.08;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a0) * 58, cy + 4 + Math.sin(a0) * 58);
      ctx.lineTo(cx - Math.cos(a0) * 58, cy + 4 - Math.sin(a0) * 58);
      ctx.stroke();
    }
    ctx.restore();

    // Crimson-violet velvet runner carpet leading smoothly from the ritual circle to the South Return Archway!
    const runTop = Math.round(cy + 62);
    const runH = Math.max(12, oy + ih - runTop);
    px(ctx, cx - 18, runTop, 36, runH, INK);
    px(ctx, cx - 16, runTop, 32, runH, '#421032');
    px(ctx, cx - 13, runTop, 26, runH, '#611647');
    px(ctx, cx - 15, runTop, 1, runH, '#d482e8');
    px(ctx, cx + 14, runTop, 1, runH, '#d482e8');
    for (let ry = runTop + 6; ry < oy + ih - 4; ry += 10) {
      px(ctx, cx - 4, ry, 2, 1, '#f0a6ff');
      px(ctx, cx + 2, ry, 2, 1, '#f0a6ff');
      px(ctx, cx - 2, ry + 1, 4, 1, '#ff7be8');
      px(ctx, cx - 1, ry + 2, 2, 1, '#ffd6ff');
    }

    drawCandleGlow(ctx, ox + 32, oy + 30, time, '#ff6be0', '224, 60, 180');
    drawCandleGlow(ctx, ox + iw - 32, oy + 30, time + 1.3, '#ff6be0', '224, 60, 180');
    drawCandleGlow(ctx, ox + 32, oy + ih - 24, time + 2.6, '#ff6be0', '224, 60, 180');
    drawCandleGlow(ctx, ox + iw - 32, oy + ih - 24, time + 3.9, '#ff6be0', '224, 60, 180');
    return;
  }

  // 8. SECRET TREASURE VAULT — Hidden Smuggler Sanctum with Archetype Floor Inlay!
  if (room.type === 'secret') {
    const v = room.secretVaultVariant ?? 'gilded_cache';
    for (let y = 0; y < ih; y += 16) {
      for (let x = 0; x < iw; x += 16) {
        const alt = ((x >> 4) + (y >> 4)) % 2 === 0;
        const base =
          v === 'smuggler_pantry'
            ? alt
              ? '#241a15'
              : '#1d1410'
            : v === 'arcade_alcove'
              ? alt
                ? '#14172b'
                : '#101224'
              : alt
                ? '#1c152b'
                : '#161024';
        px(ctx, ox + x, oy + y, 16, 16, base);
        px(ctx, ox + x, oy + y, 16, 1, 'rgba(210, 175, 255, 0.05)');
      }
    }
    // Recessed brass-rimmed inner border
    ctx.strokeStyle = v === 'arcade_alcove' ? '#2c7d85' : '#6e5294';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox + 10.5, oy + 10.5, iw - 21, ih - 21);

    // Centerpiece rug / inlay per archetype
    if (v === 'gilded_cache') {
      px(ctx, cx - 56, cy - 34, 112, 68, INK);
      px(ctx, cx - 54, cy - 32, 108, 64, '#2a1a42');
      ctx.strokeStyle = '#d4a64a';
      ctx.strokeRect(cx - 52.5, cy - 30.5, 105, 61);
      drawGoldMound(ctx, ox + 54, oy + ih - 26, time, 11);
      drawGoldMound(ctx, ox + iw - 54, oy + ih - 26, time, 27);
    } else if (v === 'arcade_alcove') {
      px(ctx, cx - 58, cy - 34, 116, 68, '#0c0d1f');
      ctx.strokeStyle = '#6ef0d4';
      ctx.strokeRect(cx - 57.5, cy - 33.5, 115, 67);
      ctx.strokeStyle = '#ff6be0';
      ctx.strokeRect(cx - 53.5, cy - 29.5, 107, 59);
    } else if (v === 'slot_parlor') {
      px(ctx, cx - 58, cy - 34, 116, 68, INK);
      px(ctx, cx - 56, cy - 32, 112, 64, '#471227');
      ctx.strokeStyle = '#f2c249';
      ctx.strokeRect(cx - 54.5, cy - 30.5, 109, 61);
    } else if (v === 'smuggler_pantry') {
      // Warm cellar wooden plank mat under the Feast Pedestal
      px(ctx, cx - 54, cy - 34, 108, 68, INK);
      for (let py = -32; py < 32; py += 8) {
        px(ctx, cx - 52, cy + py, 104, 7, py % 16 === 0 ? '#4d3320' : '#402919');
      }
      ctx.strokeStyle = '#b88644';
      ctx.strokeRect(cx - 52.5, cy - 32.5, 105, 65);
    } else if (v === 'alchemist_stash') {
      ctx.save();
      ctx.strokeStyle = 'rgba(130, 235, 255, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(210, 150, 255, 0.35)';
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (v === 'forgotten_forge') {
      // Smoldering ember floor grate beneath the discounted Forge/Crucible
      px(ctx, cx - 44, cy - 32, 88, 64, INK);
      px(ctx, cx - 42, cy - 30, 84, 60, '#291518');
      const glow = 0.45 + 0.25 * Math.sin(time * 4.5);
      ctx.fillStyle = `rgba(255, 118, 42, ${glow})`;
      ctx.fillRect(cx - 38, cy - 26, 76, 52);
      for (let gx = cx - 34; gx <= cx + 34; gx += 8) {
        px(ctx, gx, cy - 28, 3, 56, '#231e2b');
      }
    }

    drawCandleGlow(ctx, ox + 28, oy + 26, time, '#ffe066', '255, 196, 82');
    drawCandleGlow(ctx, ox + iw - 28, oy + 26, time + 1.1, '#ffe066', '255, 196, 82');
    drawCandleGlow(ctx, ox + 28, oy + ih - 22, time + 2.2, '#d896ff', '196, 118, 255');
    drawCandleGlow(ctx, ox + iw - 28, oy + ih - 22, time + 3.3, '#d896ff', '196, 118, 255');
    return;
  }

  // 9. HIDDEN COMBAT MINIBOSS DEN — Blood-Etched Pit-Fighting Arena!
  if (room.type === 'secret_combat') {
    for (let y = 0; y < ih; y += 16) {
      for (let x = 0; x < iw; x += 16) {
        const alt = ((x >> 4) + (y >> 4)) % 2 === 0;
        px(ctx, ox + x, oy + y, 16, 16, alt ? '#1f1218' : '#180d12');
        px(ctx, ox + x, oy + y, 16, 1, 'rgba(255, 92, 114, 0.06)');
      }
    }
    // Scorched dark-iron octagonal pit ring + glowing crimson runes
    ctx.save();
    const pulse = 0.42 + 0.16 * Math.sin(time * 4.2);
    ctx.strokeStyle = `rgba(255, 78, 98, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 210, 102, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.stroke();
    // Crossed arena sightlines
    ctx.strokeStyle = 'rgba(180, 42, 62, 0.28)';
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
      ctx.lineTo(cx + Math.cos(a) * 72, cy + Math.sin(a) * 72);
      ctx.stroke();
    }
    ctx.restore();

    // Central brass skull medallion inlay
    px(ctx, cx - 7, cy - 7, 14, 14, INK);
    px(ctx, cx - 6, cy - 6, 12, 10, '#4f202c');
    px(ctx, cx - 4, cy - 4, 8, 6, '#9e3b4a');
    px(ctx, cx - 3, cy - 2, 2, 2, '#ff6e7c');
    px(ctx, cx + 1, cy - 2, 2, 2, '#ff6e7c');

    drawCandleGlow(ctx, ox + 26, oy + 26, time, '#ff6e7c', '255, 72, 96');
    drawCandleGlow(ctx, ox + iw - 26, oy + 26, time + 0.9, '#ff6e7c', '255, 72, 96');
    drawCandleGlow(ctx, ox + 26, oy + ih - 22, time + 1.8, '#ff6e7c', '255, 72, 96');
    drawCandleGlow(ctx, ox + iw - 26, oy + ih - 22, time + 2.7, '#ff6e7c', '255, 72, 96');
  }
}

/**
 * Renders architectural North-Wall furnishings & neon/velvet/vault signage tailored to each Special Room!
 * Placed cleanly on the left & right wall spans so it NEVER overlaps the North Doorway!
 */
export function drawSpecialRoomWallDecor(
  ctx: CanvasRenderingContext2D,
  room: RoomData,
  time: number,
): void {
  if (!SPECIAL_INTERIOR_TYPES.has(room.type)) return;

  const wy = ROOM_OFFSET_Y - WALL_THICK_Y + 6;
  const leftSpanX = ROOM_OFFSET_X + 20;
  const rightSpanX = ROOM_OFFSET_X + ROOM_INNER_W - 140;

  if (room.type === 'arcade') {
    // Glowing Neon Svirfneblin Tube Signs on both North Wall spans!
    const flash = Math.floor(time * 5) % 2 === 0;
    for (const [sx, label, col] of [
      [leftSpanX + 6, 'ARCADE', '#6ef0d4'],
      [rightSpanX + 18, 'PRIZES!', '#ff6be0'],
    ] as const) {
      px(ctx, sx, wy + 2, 74, 16, INK);
      px(ctx, sx + 1, wy + 3, 72, 14, '#111026');
      ctx.strokeStyle = flash ? col : '#39557a';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 1.5, wy + 3.5, 71, 13);
      // Corner neon bulbs
      px(ctx, sx + 3, wy + 5, 2, 2, flash ? '#ffe066' : col);
      px(ctx, sx + 69, wy + 5, 2, 2, flash ? col : '#ffe066');
      drawPixelText(ctx, label, sx + 37, wy + 6, col, 1, 'center');
    }
    return;
  }

  if (room.type === 'casino') {
    // Plush Draped Royal Crimson Velvet Casino Curtains with Gold Tassels!
    for (const sx of [leftSpanX + 4, rightSpanX + 20]) {
      px(ctx, sx, wy + 1, 80, 20, INK);
      px(ctx, sx + 1, wy + 2, 78, 3, '#e8b948');
      for (let f = 0; f < 8; f++) {
        const fx = sx + 2 + f * 9.5;
        px(ctx, fx, wy + 5, 8, 15, f % 2 === 0 ? '#7a1632' : '#9e2144');
        px(ctx, fx + 2, wy + 18, 4, 2, '#ffe066');
      }
      // Golden emblem plaque centered on drape
      px(ctx, sx + 34, wy + 7, 12, 8, INK);
      px(ctx, sx + 35, wy + 8, 10, 6, '#e8b948');
      px(ctx, sx + 38, wy + 9, 4, 4, '#fff7bd');
    }
    return;
  }

  if (room.type === 'treasury') {
    // Riveted Iron & Gold Safe-Deposit Vault Lockers + Spinning Vault Wheel Medallions!
    for (const sx of [leftSpanX + 8, rightSpanX + 24]) {
      px(ctx, sx, wy + 1, 72, 20, INK);
      px(ctx, sx + 1, wy + 2, 70, 18, '#383047');
      px(ctx, sx + 2, wy + 3, 68, 2, '#e8b948');
      px(ctx, sx + 2, wy + 17, 68, 2, '#b88328');
      // 3 Brass Safe-Deposit Drawers
      for (let d = 0; d < 3; d++) {
        const dx = sx + 6 + d * 21;
        px(ctx, dx, wy + 6, 17, 10, '#1e1929');
        px(ctx, dx + 1, wy + 7, 15, 8, '#544669');
        px(ctx, dx + 6, wy + 10, 5, 2, '#ffe066');
      }
    }
    return;
  }

  if (room.type === 'shop') {
    // Timber Black-Market Apothecary Shelves lined with glowing vials & scrolls!
    const bottleCols = ['#ff596c', '#5ce1ff', '#a3ff57', '#ffd54f', '#c77dff'];
    for (const sx of [leftSpanX + 6, rightSpanX + 22]) {
      px(ctx, sx, wy + 2, 74, 18, INK);
      px(ctx, sx + 1, wy + 3, 72, 16, '#261714');
      // Two timber shelves
      px(ctx, sx + 2, wy + 9, 70, 2, '#8c5a38');
      px(ctx, sx + 2, wy + 17, 70, 2, '#8c5a38');
      for (let b = 0; b < 7; b++) {
        const bx = sx + 5 + b * 9;
        const c1 = bottleCols[(b + sx) % bottleCols.length];
        const c2 = bottleCols[(b + 2) % bottleCols.length];
        px(ctx, bx, wy + 5, 4, 4, c1);
        px(ctx, bx + 1, wy + 4, 2, 1, '#e8dec8');
        px(ctx, bx + 1, wy + 12, 4, 5, c2);
        px(ctx, bx + 2, wy + 11, 2, 1, '#e8dec8');
      }
    }
    return;
  }

  if (room.type === 'altar') {
    // Alchemical Specimen Jars holding tiny blinking pickled eyes!
    const blink = Math.floor(time * 2.5) % 4 === 0;
    for (const sx of [leftSpanX + 10, rightSpanX + 26]) {
      for (let j = 0; j < 4; j++) {
        const jx = sx + j * 16;
        px(ctx, jx, wy + 4, 11, 15, INK);
        px(ctx, jx + 1, wy + 3, 9, 3, '#b88328');
        px(ctx, jx + 1, wy + 6, 9, 12, '#143d3b');
        px(ctx, jx + 2, wy + 7, 7, 10, '#277a74');
        // Floating pickled eyeball inside jar
        px(ctx, jx + 3, wy + 9, 5, 5, '#f5ebd6');
        if (!blink) {
          px(ctx, jx + 5, wy + 10, 2, 3, j % 2 === 0 ? '#ff596c' : '#c77dff');
          px(ctx, jx + 5, wy + 11, 1, 1, INK);
        } else {
          px(ctx, jx + 3, wy + 11, 5, 1, '#277a74');
        }
      }
    }
    return;
  }

  if (room.type === 'reliquary') {
    // Glowing Stained-Glass Ocular Wall Crests!
    for (const sx of [leftSpanX + 24, rightSpanX + 40]) {
      px(ctx, sx, wy + 2, 34, 18, INK);
      px(ctx, sx + 2, wy + 3, 30, 16, '#4b237a');
      px(ctx, sx + 5, wy + 5, 24, 12, '#2d63c4');
      px(ctx, sx + 11, wy + 6, 12, 10, '#ffd54f');
      px(ctx, sx + 15, wy + 8, 4, 6, INK);
      px(ctx, sx + 16, wy + 9, 2, 2, '#ffffff');
      ctx.strokeStyle = '#e8b948';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 1.5, wy + 2.5, 31, 17);
    }
    return;
  }

  if (room.type === 'pact') {
    // Hanging House Xorlarrin Crimson & Violet Spider-Silk Banners!
    for (const sx of [leftSpanX + 12, leftSpanX + 52, rightSpanX + 24, rightSpanX + 64]) {
      px(ctx, sx, wy + 2, 16, 20, INK);
      px(ctx, sx + 1, wy + 2, 14, 2, '#b88328');
      px(ctx, sx + 1, wy + 4, 14, 14, '#591138');
      px(ctx, sx + 3, wy + 18, 10, 2, '#591138');
      px(ctx, sx + 5, wy + 20, 6, 2, '#591138');
      // Glowing violet spider-eye sigil
      px(ctx, sx + 6, wy + 8, 4, 4, '#e07aff');
      px(ctx, sx + 7, wy + 9, 2, 2, '#ffffff');
    }
    return;
  }

  if (room.type === 'secret') {
    const labelMap: Record<NonNullable<RoomData['secretVaultVariant']>, { left: string; right: string; col: string }> = {
      gilded_cache: { left: 'SECRET', right: 'VAULT', col: '#ffd54f' },
      arcade_alcove: { left: 'HIDDEN', right: 'ARCADE', col: '#6ef0d4' },
      slot_parlor: { left: 'SECRET', right: 'SLOTS', col: '#ff8ad8' },
      smuggler_pantry: { left: 'FEAST', right: 'PANTRY', col: '#ffae5c' },
      alchemist_stash: { left: 'ARCANE', right: 'STASH', col: '#8cf0ff' },
      forgotten_forge: { left: 'FORGE', right: 'VAULT', col: '#ff8a5c' },
    };
    const meta = labelMap[room.secretVaultVariant ?? 'gilded_cache'];
    for (const [sx, txt] of [
      [leftSpanX + 10, meta.left],
      [rightSpanX + 22, meta.right],
    ] as const) {
      px(ctx, sx, wy + 3, 66, 15, INK);
      px(ctx, sx + 1, wy + 4, 64, 13, '#1e1630');
      ctx.strokeStyle = meta.col;
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 1.5, wy + 4.5, 63, 12);
      drawPixelText(ctx, txt, sx + 33, wy + 7, meta.col, 1, 'center');
    }
    return;
  }

  if (room.type === 'secret_combat') {
    // Iron-Barred Pit Arena Warning Plaques!
    const blink = Math.floor(time * 4) % 2 === 0;
    for (const [sx, txt] of [
      [leftSpanX + 8, 'HIDDEN'],
      [rightSpanX + 20, 'GAUNTLET'],
    ] as const) {
      px(ctx, sx, wy + 3, 72, 15, INK);
      px(ctx, sx + 1, wy + 4, 70, 13, '#2b0f18');
      ctx.strokeStyle = blink ? '#ff596c' : '#9e283b';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 1.5, wy + 4.5, 69, 12);
      drawPixelText(ctx, txt, sx + 36, wy + 7, '#ff9aa6', 1, 'center');
    }
  }
}

/**
 * Draws atmospheric floor inlays & north-wall props unique to the 2 Secret Branch Floors
 * (Guildhall Wanted Posters & Grand Hall Carpet; Mind-Flayer Deep Brine Vat & Specimen Tanks).
 */
export function drawSecretFloorInteriorDecor(
  ctx: CanvasRenderingContext2D,
  room: RoomData,
  secretFloorId: SecretFloorId,
  time: number,
): void {
  const ox = ROOM_OFFSET_X;
  const oy = ROOM_OFFSET_Y;
  const iw = ROOM_INNER_W;
  const ih = ROOM_INNER_H;
  const cx = ox + iw / 2;
  const cy = oy + ih / 2;
  const wy = oy - WALL_THICK_Y + 12;

  if (secretFloorId === 'guildhall') {
    // North Wall Wanted Posters of YOU (parchment sheets with Beholder silhouette & red "X") + Azure Guild Banners!
    if (room.type === 'start' || room.type === 'boss' || room.isBannerRoom) {
      for (const sx of [ox + 26, ox + iw - 102]) {
        // Heraldic azure-gold hanging guild tapestry
        px(ctx, sx, wy + 1, 18, 20, INK);
        px(ctx, sx + 1, wy + 1, 16, 2, '#e8b948');
        px(ctx, sx + 1, wy + 3, 16, 14, '#1b3a66');
        px(ctx, sx + 3, wy + 17, 12, 2, '#1b3a66');
        px(ctx, sx + 5, wy + 19, 8, 2, '#1b3a66');
        px(ctx, sx + 7, wy + 6, 4, 7, '#ffe066');
        px(ctx, sx + 5, wy + 8, 8, 2, '#ffe066');

        // Pinned Parchment WANTED Poster depicting a Beholder!
        const wx = sx + 26;
        px(ctx, wx, wy + 2, 16, 18, INK);
        px(ctx, wx + 1, wy + 3, 14, 16, '#e8d8b0');
        px(ctx, wx + 2, wy + 4, 12, 2, '#a81e2c'); // Red WANTED header strip
        // Tiny pixel Beholder sketch
        px(ctx, wx + 5, wy + 8, 6, 6, '#362747');
        px(ctx, wx + 7, wy + 10, 2, 2, '#ffd54f');
        px(ctx, wx + 4, wy + 7, 2, 1, '#362747');
        px(ctx, wx + 10, wy + 7, 2, 1, '#362747');
        px(ctx, wx + 3, wy + 16, 10, 1, '#6e583f');
      }
    }

    // Grand Hall Boss Room: Royal Azure & Burnished Gold Carpet Runner!
    if (room.type === 'boss') {
      px(ctx, cx - 54, oy + 14, 108, ih - 28, INK);
      px(ctx, cx - 52, oy + 16, 104, ih - 32, '#1b3a66');
      px(ctx, cx - 48, oy + 16, 3, ih - 32, '#e8b948');
      px(ctx, cx + 45, oy + 16, 3, ih - 32, '#e8b948');
      // Heraldic Guild Crest medallion at center
      ctx.save();
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  // THE BLACK LOCH (v6.0 Phase 4): Animated Underwater Caustics, Swaying Kelp Fronds, Rising Air Bubbles & Central Spire Island!
  if (secretFloorId === 'black_loch') {
    // Swaying bioluminescent kelp fronds & sunken coral clusters along the North wall
    const sway = Math.round(Math.sin(time * 2.6) * 2);
    for (const sx of [ox + 26, ox + 64, ox + iw - 74, ox + iw - 36]) {
      px(ctx, sx, wy + 5, 4, 15, '#0b3838');
      px(ctx, sx + 1 + (sway > 0 ? 1 : 0), wy + 3, 3, 14, '#1b6b66');
      px(ctx, sx + 2 + sway, wy + 2, 2, 6, '#4af5d8');
      px(ctx, sx - 2, wy + 16, 8, 4, '#245263');
    }

    // Subtle animated underwater caustic light ribbons & rising bubbles clipped cleanly inside the room!
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, iw, ih);
    ctx.clip();
    ctx.fillStyle = 'rgba(74, 245, 216, 0.055)';
    for (let i = 0; i < 6; i++) {
      const rx = ox + ((Math.round(time * (14 + i * 3) + i * 73) % (iw + 80)) - 40);
      const ry = oy + 18 + i * 34 + Math.round(Math.sin(time * 2.1 + i * 1.4) * 8);
      ctx.fillRect(rx, ry, 58, 3);
      ctx.fillRect(rx + 12, ry + 3, 34, 2);
    }
    // Gentle rising underwater pixel air bubbles!
    for (let b = 0; b < 10; b++) {
      const seed = (b * 97 + room.roomSeed) >>> 0;
      const bx = ox + 16 + (seed % (iw - 32)) + Math.round(Math.sin(time * 2.4 + b) * 4);
      const by = oy + ih - ((Math.floor(time * (18 + (b % 4) * 5) + seed) % (ih - 8)) + 4);
      ctx.fillStyle = 'rgba(120, 255, 224, 0.42)';
      ctx.fillRect(bx, by, 2, 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.fillRect(bx, by, 1, 1);
    }

    // Central Spire Island (Boss Room): Monumental Submerged Spire Base & Bioluminescent Abyssal Maelstrom Ring!
    if (room.type === 'boss') {
      const pulse = 0.6 + 0.25 * Math.sin(time * 3.0);
      ctx.strokeStyle = `rgba(74, 245, 216, ${0.34 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, 82, 56, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 71, 105, ${0.24 * pulse})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, 54, 36, 0, 0, Math.PI * 2);
      ctx.stroke();
      // 4 Sunken Runic Causeway Channels pointing N/S/E/W toward the center
      ctx.fillStyle = 'rgba(74, 245, 216, 0.12)';
      ctx.fillRect(cx - 10, oy + 4, 20, ih - 8);
      ctx.fillRect(ox + 4, cy - 8, iw - 8, 16);
    }
    ctx.restore();
    return;
  }

  // MIND-FLAYER DEEP: North Wall Illuminated Brine Tanks + Xyrath Central Elder-Brain Brine Vat!
  if (room.type === 'start' || room.type === 'boss') {
    const pulse = Math.floor(time * 4) % 2 === 0;
    for (const sx of [ox + 28, ox + 62, ox + iw - 78, ox + iw - 44]) {
      px(ctx, sx, wy + 2, 16, 19, INK);
      px(ctx, sx + 1, wy + 2, 14, 2, '#49478f');
      px(ctx, sx + 1, wy + 19, 14, 2, '#49478f');
      px(ctx, sx + 2, wy + 4, 12, 15, '#114d52');
      px(ctx, sx + 3, wy + 5, 10, 13, '#1f7a7a');
      // Floating mini brain / tadpole silhouette
      px(ctx, sx + 5, wy + (pulse ? 8 : 9), 6, 5, '#d948cc');
      px(ctx, sx + 7, wy + (pulse ? 9 : 10), 2, 2, '#a8fff3');
    }
  }

  if (room.type === 'boss') {
    const glow = 0.65 + 0.25 * Math.sin(time * 3.4);
    ctx.save();
    // 6 radial psionic neural conduits leading into the Elder Brain Brine Pool
    ctx.strokeStyle = `rgba(92, 242, 222, ${0.28 * glow})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 38, cy + Math.sin(a) * 32);
      ctx.lineTo(cx + Math.cos(a) * 140, cy + Math.sin(a) * 95);
      ctx.stroke();
    }
    // Glowing turquoise Elder Brain Brine Vat Pool at center!
    ctx.fillStyle = '#09383d';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 52, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(42, 214, 196, ${0.32 + 0.1 * glow})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 44, 33, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5cf2de';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 52, 40, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#e85ce0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 42, 31, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
