import { drawPixelText } from '../art/pixelFont';
import { SoundEngine } from '../engine/audio';
import { GamepadArcadeReader } from '../engine/gamepadNav';
import { clamp } from '../engine/math';
import { ArcadeGameId } from './types';

export interface ArcadeGameResult {
  gameId: ArcadeGameId;
  ticketsEarned: number;
  score: number;
  summary: string;
  won: boolean;
}

export interface ArcadeSessionHandle {
  destroy: () => void;
}

export interface ArcadeLiveCallbacks {
  onHudUpdate: (hud: { timerText: string; scoreText: string; tickets: number; statusText: string }) => void;
  onFinish: (result: ArcadeGameResult) => void;
}

const W = 240;
const H = 160;
const INK = '#0b0812';

interface MiniParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  col: string;
  size: number;
}

interface MiniPopup {
  x: number;
  y: number;
  text: string;
  col: string;
  life: number;
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string): void {
  ctx.fillStyle = col;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function safeSound(fn: () => void): void {
  try {
    fn();
  } catch {
    // Ignore audio context edge errors during rapid cabinet inputs
  }
}

/** Crisp 14x14 pixel-art Mini Beholder with waving eyestalks & tracking pupil! */
function drawMiniBeholder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  bodyCol: string,
  hiCol: string,
  eyeCol: string,
  lookX = 1,
  lookY = 0,
): void {
  const bx = Math.round(x);
  const by = Math.round(y);
  const wave = Math.round(Math.sin(time * 10) * 1.3);

  // 3 tiny waving eyestalks above crown
  const stalks = [
    [-5, -7 + wave, '#ff6b8b'],
    [0, -8 - wave, '#ffe066'],
    [5, -7 + wave, '#6ef0d4'],
  ] as const;
  for (const [ox, oy, tipCol] of stalks) {
    px(ctx, bx + ox - 1, by + oy, 2, 4, INK);
    px(ctx, bx + ox, by + oy + 1, 1, 3, bodyCol);
    px(ctx, bx + ox - 1, by + oy - 1, 3, 2, tipCol);
    px(ctx, bx + ox, by + oy - 1, 1, 1, '#ffffff');
  }

  // Spherical body outline + shaded chitin flesh
  px(ctx, bx - 6, by - 5, 12, 10, INK);
  px(ctx, bx - 5, by - 6, 10, 12, INK);
  px(ctx, bx - 5, by - 4, 10, 8, bodyCol);
  px(ctx, bx - 4, by - 5, 8, 10, bodyCol);
  px(ctx, bx - 4, by - 5, 6, 2, hiCol);

  // Central sclera, iris & tracking pupil
  px(ctx, bx - 3, by - 3, 6, 5, '#f5f0e6');
  const pxOff = clamp(Math.round(lookX), -1, 1);
  const pyOff = clamp(Math.round(lookY), -1, 1);
  px(ctx, bx - 1 + pxOff, by - 2 + pyOff, 3, 3, eyeCol);
  px(ctx, bx + pxOff, by - 1 + pyOff, 1, 2, INK);
  px(ctx, bx - 2, by - 3, 1, 1, '#ffffff');

  // Tiny fanged grin
  px(ctx, bx - 3, by + 3, 6, 2, INK);
  px(ctx, bx - 2, by + 3, 1, 1, '#fff5d6');
  px(ctx, bx + 1, by + 3, 1, 1, '#fff5d6');
}

/** Spinning gleaming Gold Tooth collectible (10x10) */
function drawGoldTooth(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  const gx = Math.round(x);
  const gy = Math.round(y + Math.sin(time * 7) * 1.4);
  const spinW = Math.sin(time * 9) > -0.35 ? 6 : 4;
  const half = Math.floor(spinW / 2);

  // Sparkle halo
  if (Math.floor(time * 8) % 2 === 0) {
    px(ctx, gx - 5, gy, 1, 1, '#fff5b8');
    px(ctx, gx + 5, gy - 1, 1, 1, '#fff5b8');
    px(ctx, gx, gy - 6, 1, 1, '#ffe066');
  }

  px(ctx, gx - half - 1, gy - 4, spinW + 2, 8, INK);
  px(ctx, gx - half, gy - 3, spinW, 5, '#ffd54f');
  px(ctx, gx - half, gy - 3, Math.max(1, spinW - 2), 2, '#fff9d6');
  px(ctx, gx - half, gy + 2, 2, 2, '#d98f22');
  px(ctx, gx + half - 2, gy + 2, 2, 2, '#d98f22');
}

/** Sculpted pixel-art Chest Mimic (28x20) — normal or royal gilded! */
function drawPixelMimic(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  gilded: boolean,
  chompPhase: number,
): void {
  const mx = Math.round(x);
  const my = Math.round(y);
  const mouthOpen = Math.sin(chompPhase * 12) > -0.15 ? 4 : 2;
  const woodDark = gilded ? '#9c6816' : '#5e2329';
  const woodMain = gilded ? '#e8b338' : '#9c3442';
  const woodHi = gilded ? '#fff099' : '#c9515e';
  const bandCol = gilded ? '#fff7c2' : '#4a4e69';
  const eyeCol = gilded ? '#5ce1ff' : '#ffe066';

  // Drop shadow
  px(ctx, mx - 13, my + 8, 26, 3, 'rgba(0,0,0,0.48)');

  // Outer silhouette
  px(ctx, mx - 14, my - 10, 28, 19, INK);

  // Upper lid
  px(ctx, mx - 13, my - 9, 26, 7, woodMain);
  px(ctx, mx - 12, my - 9, 24, 2, woodHi);
  px(ctx, mx - 9, my - 9, 2, 7, bandCol);
  px(ctx, mx + 7, my - 9, 2, 7, bandCol);

  // Tiny gilded crown on Royal Mimics!
  if (gilded) {
    px(ctx, mx - 5, my - 13, 10, 4, INK);
    px(ctx, mx - 4, my - 12, 2, 3, '#ffe066');
    px(ctx, mx - 1, my - 13, 2, 4, '#fff7bd');
    px(ctx, mx + 2, my - 12, 2, 3, '#ffe066');
  }

  // Glaring glowing mimic eyes
  px(ctx, mx - 7, my - 6, 4, 3, INK);
  px(ctx, mx + 3, my - 6, 4, 3, INK);
  px(ctx, mx - 6, my - 5, 2, 2, eyeCol);
  px(ctx, mx + 4, my - 5, 2, 2, eyeCol);
  px(ctx, mx - 6, my - 5, 1, 1, '#ffffff');
  px(ctx, mx + 4, my - 5, 1, 1, '#ffffff');

  // Snapping toothy maw + lolling crimson/pink tongue
  px(ctx, mx - 12, my - 2, 24, mouthOpen + 2, '#170812');
  for (let tx = -10; tx <= 8; tx += 4) {
    px(ctx, mx + tx, my - 2, 2, 2, '#ffffff');
    px(ctx, mx + tx + 1, my + mouthOpen - 1, 2, 2, '#f0e6d2');
  }
  px(ctx, mx - 3, my, 6, Math.max(2, mouthOpen - 1), '#ff5983');
  px(ctx, mx - 1, my, 2, 1, '#ffb3c9');

  // Lower chest jaw
  px(ctx, mx - 13, my + mouthOpen + 1, 26, 6 - Math.min(3, mouthOpen - 2), woodDark);
  px(ctx, mx - 9, my + mouthOpen + 1, 2, 4, bandCol);
  px(ctx, mx + 7, my + mouthOpen + 1, 2, 4, bandCol);
}

/** Cute Deep Gnome (Tink!) peeking up from a trapdoor — SPARE HIM! */
function drawPixelGnome(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  const gx = Math.round(x);
  const gy = Math.round(y);
  const wave = Math.floor(time * 8) % 2;

  px(ctx, gx - 10, gy + 8, 20, 3, 'rgba(0,0,0,0.45)');
  // Pointed teal Svirfneblin cap
  px(ctx, gx - 4, gy - 13, 8, 5, INK);
  px(ctx, gx - 2, gy - 15, 4, 3, INK);
  px(ctx, gx - 3, gy - 12, 6, 4, '#2bb8a8');
  px(ctx, gx - 1, gy - 14, 2, 3, '#6ef0d4');

  // Head & round slate face
  px(ctx, gx - 8, gy - 8, 16, 15, INK);
  px(ctx, gx - 7, gy - 7, 14, 8, '#a8b0bd');
  // Brass inventor goggles
  px(ctx, gx - 6, gy - 6, 5, 4, '#d4a64a');
  px(ctx, gx + 1, gy - 6, 5, 4, '#d4a64a');
  px(ctx, gx - 5, gy - 5, 3, 2, '#7ce8ff');
  px(ctx, gx + 2, gy - 5, 3, 2, '#7ce8ff');
  px(ctx, gx - 5, gy - 5, 1, 1, '#ffffff');
  px(ctx, gx + 2, gy - 5, 1, 1, '#ffffff');

  // Fluffy white beard & apron
  px(ctx, gx - 7, gy - 1, 14, 7, '#f2ede4');
  px(ctx, gx - 5, gy + 5, 10, 2, '#cfc8bd');

  // Tiny waving hand!
  px(ctx, gx + 8, gy - 4 - wave * 2, 3, 4, '#a8b0bd');
  px(ctx, gx - 11, gy - 3 + wave * 2, 3, 4, '#a8b0bd');
}

/** 6 Hand-Crafted Pixel-Art Claw Machine Treasures (16x14) */
function drawPixelClawItem(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: 'ruby' | 'gem' | 'gold' | 'boot' | 'relic' | 'crown',
  time: number,
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  const glint = Math.floor(time * 6 + ix) % 2 === 0;

  if (kind === 'ruby') {
    px(ctx, ix - 6, iy - 5, 12, 10, INK);
    px(ctx, ix - 4, iy - 6, 8, 12, INK);
    px(ctx, ix - 5, iy - 4, 10, 8, '#d91e43');
    px(ctx, ix - 3, iy - 5, 6, 10, '#ff4769');
    px(ctx, ix - 3, iy - 4, 3, 3, '#ff9eb0');
    if (glint) px(ctx, ix - 2, iy - 4, 2, 1, '#ffffff');
  } else if (kind === 'gem') {
    // Glowing Sapphire Eye Orb
    px(ctx, ix - 6, iy - 5, 12, 10, INK);
    px(ctx, ix - 5, iy - 4, 10, 8, '#2898d9');
    px(ctx, ix - 3, iy - 3, 6, 6, '#7ce8ff');
    px(ctx, ix - 1, iy - 2, 2, 4, INK);
    px(ctx, ix - 3, iy - 3, 2, 2, '#ffffff');
  } else if (kind === 'gold') {
    // Stacked gleaming gold bullion bars
    px(ctx, ix - 8, iy - 4, 16, 9, INK);
    px(ctx, ix - 7, iy, 14, 4, '#d99322');
    px(ctx, ix - 6, iy, 12, 2, '#ffd54f');
    px(ctx, ix - 5, iy - 3, 10, 4, '#ffd54f');
    px(ctx, ix - 4, iy - 3, 8, 2, '#fff7bd');
  } else if (kind === 'boot') {
    // Soggy old Underdark leather boot
    px(ctx, ix - 6, iy - 5, 7, 10, INK);
    px(ctx, ix - 6, iy + 1, 13, 5, INK);
    px(ctx, ix - 5, iy - 4, 5, 8, '#734b32');
    px(ctx, ix - 5, iy + 2, 11, 3, '#8c5d3f');
    px(ctx, ix - 4, iy - 4, 3, 2, '#a87654');
  } else if (kind === 'relic') {
    // Pulsing Amethyst Arcane Relic Chalice
    px(ctx, ix - 6, iy - 6, 12, 12, INK);
    px(ctx, ix - 5, iy - 5, 10, 6, '#9b4de0');
    px(ctx, ix - 3, iy - 4, 6, 4, glint ? '#f0c4ff' : '#d28aff');
    px(ctx, ix - 2, iy + 1, 4, 3, '#e8b948');
    px(ctx, ix - 4, iy + 3, 8, 2, '#ffd54f');
    px(ctx, ix - 1, iy - 4, 2, 2, '#ffffff');
  } else {
    // Jeweled Sovereign Crown!
    px(ctx, ix - 8, iy - 5, 16, 10, INK);
    px(ctx, ix - 7, iy - 3, 3, 7, '#ffd54f');
    px(ctx, ix - 2, iy - 4, 4, 8, '#ffe880');
    px(ctx, ix + 4, iy - 3, 3, 7, '#ffd54f');
    px(ctx, ix - 7, iy + 1, 14, 3, '#d99322');
    px(ctx, ix - 1, iy + 1, 2, 2, '#ff4769');
    px(ctx, ix - 5, iy + 1, 2, 2, '#5ce1ff');
    px(ctx, ix + 3, iy + 1, 2, 2, '#6ef0d4');
  }
}

/** Carved House Xorlarrin Pixel Rune Sigil Icons (for Drow Runes) */
function drawPixelRuneGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  idx: number,
  col: string,
): void {
  const x = Math.round(cx);
  const y = Math.round(cy);
  if (idx === 0) {
    // LOCH: Stylized twin underground waves + eye droplet
    px(ctx, x - 9, y + 3, 18, 2, col);
    px(ctx, x - 7, y, 5, 2, col);
    px(ctx, x + 2, y, 5, 2, col);
    px(ctx, x - 3, y - 3, 6, 2, col);
    px(ctx, x - 1, y - 6, 2, 3, col);
  } else if (idx === 1) {
    // SPIRE: Hanging inverted stalactite spire
    px(ctx, x - 8, y - 7, 16, 2, col);
    px(ctx, x - 6, y - 5, 12, 3, col);
    px(ctx, x - 4, y - 2, 8, 3, col);
    px(ctx, x - 2, y + 1, 4, 3, col);
    px(ctx, x - 1, y + 4, 2, 3, col);
  } else if (idx === 2) {
    // CROWN: Three-pronged Sovereign Beholder Crown
    px(ctx, x - 8, y + 3, 16, 3, col);
    px(ctx, x - 8, y - 3, 3, 6, col);
    px(ctx, x - 2, y - 6, 4, 9, col);
    px(ctx, x + 5, y - 3, 3, 6, col);
  } else {
    // BLOOD: Crimson pact drop & twin fangs
    px(ctx, x - 1, y - 7, 2, 3, col);
    px(ctx, x - 3, y - 4, 6, 3, col);
    px(ctx, x - 5, y - 1, 10, 4, col);
    px(ctx, x - 3, y + 3, 6, 3, col);
    px(ctx, x - 1, y - 2, 2, 2, INK);
  }
}

/** Rugged pixel-art stalactite & stalagmite cavern pillars for Spire Flap! */
function drawPixelStalactite(
  ctx: CanvasRenderingContext2D,
  x: number,
  topH: number,
  botY: number,
): void {
  const sx = Math.round(x);
  const th = Math.round(topH);
  const by = Math.round(botY);

  // Top stalactite column
  if (th > 0) {
    px(ctx, sx - 11, 0, 22, th, INK);
    px(ctx, sx - 10, 0, 20, Math.max(0, th - 2), '#374259');
    px(ctx, sx - 8, 0, 5, Math.max(0, th - 3), '#536485');
    px(ctx, sx + 5, 0, 4, Math.max(0, th - 2), '#232a3b');
    // Glowing bioluminescent moss rim & stalactite fangs
    if (th >= 6) {
      px(ctx, sx - 12, th - 5, 24, 5, INK);
      px(ctx, sx - 11, th - 4, 22, 3, '#63cc41');
      px(ctx, sx - 10, th - 4, 14, 1, '#b8ff57');
      px(ctx, sx - 7, th, 4, 2, '#63cc41');
      px(ctx, sx + 2, th, 4, 3, '#4da832');
    }
  }

  // Bottom stalagmite column
  const botH = H - by;
  if (botH > 0) {
    px(ctx, sx - 11, by, 22, botH, INK);
    px(ctx, sx - 10, by + 2, 20, Math.max(0, botH - 2), '#374259');
    px(ctx, sx - 8, by + 3, 5, Math.max(0, botH - 3), '#536485');
    px(ctx, sx + 5, by + 2, 4, Math.max(0, botH - 2), '#232a3b');
    px(ctx, sx - 12, by, 24, 5, INK);
    px(ctx, sx - 11, by + 1, 22, 3, '#63cc41');
    px(ctx, sx - 10, by + 1, 14, 1, '#b8ff57');
  }
}

/** Renders the celebratory Pixel-Art Victory / Game Over Screen inside the 240x160 CRT! */
function drawCrtResultScreen(
  ctx: CanvasRenderingContext2D,
  result: ArcadeGameResult,
  resultElapsed: number,
  accent: string,
): void {
  // Translucent dark arcade scrim
  ctx.fillStyle = 'rgba(7, 5, 14, 0.84)';
  ctx.fillRect(0, 0, W, H);

  // Animated rising confetti (Victory) or falling embers (Game Over)
  const confettiCols = result.won
    ? ['#ffe066', '#6ef0d4', '#ff6b8b', '#c77dff', '#ffffff']
    : ['#ff596c', '#b83244', '#7a6c8f'];
  for (let i = 0; i < 18; i++) {
    const cx = Math.round(((i * 37 + 13) % (W - 12)) + 6);
    const speed = result.won ? 22 + (i % 4) * 8 : 14 + (i % 3) * 6;
    const rawY = result.won ? H - ((resultElapsed * speed + i * 19) % (H + 10)) : (resultElapsed * speed + i * 17) % (H + 10);
    const sway = Math.round(Math.sin(resultElapsed * 4 + i) * 3);
    px(ctx, cx + sway, rawY, i % 3 === 0 ? 3 : 2, 2, confettiCols[i % confettiCols.length]);
  }

  // Ornate Double-Bordered Arcade Trophy Card
  const bx = 22;
  const by = 18;
  const bw = W - 44;
  const bh = H - 36;
  const borderCol = result.won ? '#ffe066' : '#ff596c';
  px(ctx, bx - 2, by - 2, bw + 4, bh + 4, INK);
  px(ctx, bx, by, bw, bh, '#140f24');
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 2;
  ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.strokeRect(bx + 4.5, by + 4.5, bw - 9, bh - 9);

  // Corner brass studs
  px(ctx, bx + 3, by + 3, 2, 2, '#fff5b8');
  px(ctx, bx + bw - 5, by + 3, 2, 2, '#fff5b8');
  px(ctx, bx + 3, by + bh - 5, 2, 2, '#fff5b8');
  px(ctx, bx + bw - 5, by + bh - 5, 2, 2, '#fff5b8');

  // Headline banner
  const headline = result.won ? 'VICTORY!' : result.ticketsEarned > 0 ? 'RUN COMPLETE!' : 'GAME OVER';
  drawPixelText(ctx, headline, W / 2, by + 11, borderCol, 2, 'center');

  // Rank Medal Badge (S / A / B / C)
  const rank =
    result.ticketsEarned >= 22 ? 'S' : result.ticketsEarned >= 14 ? 'A' : result.ticketsEarned >= 7 ? 'B' : 'C';
  const rankCol = rank === 'S' ? '#ffe066' : rank === 'A' ? '#6ef0d4' : rank === 'B' ? '#9cd0ff' : '#c9b8d9';
  const mx = bx + 28;
  const my = by + 56;
  px(ctx, mx - 14, my - 15, 28, 30, INK);
  px(ctx, mx - 13, my - 14, 26, 28, '#241b3d');
  ctx.strokeStyle = rankCol;
  ctx.lineWidth = 2;
  ctx.strokeRect(mx - 12, my - 13, 24, 26);
  drawPixelText(ctx, 'RANK', mx, my - 11, '#bfb3d6', 1, 'center');
  drawPixelText(ctx, rank, mx, my - 2, rankCol, 2, 'center');

  // Animated Rolling Ticket Counter + Pixel Ticket Stub Icon!
  const rollT = clamp(resultElapsed / 0.55, 0, 1);
  const shownTix = Math.round(result.ticketsEarned * rollT);
  const shownScore = Math.round(result.score * rollT);

  // Mini pixel golden ticket icon
  const tx = bx + 54;
  const ty = by + 44;
  px(ctx, tx, ty, 16, 10, INK);
  px(ctx, tx + 1, ty + 1, 14, 8, '#ffd54f');
  px(ctx, tx + 2, ty + 2, 12, 2, '#fff7bd');
  px(ctx, tx, ty + 4, 2, 2, '#140f24');
  px(ctx, tx + 14, ty + 4, 2, 2, '#140f24');
  px(ctx, tx + 5, ty + 4, 6, 3, '#b87018');

  drawPixelText(ctx, `+${shownTix} TICKETS`, tx + 21, ty + 1, '#ffe066', 1);
  drawPixelText(ctx, `SCORE ${shownScore}`, tx + 21, ty + 14, '#8cf0ff', 1);

  // Crisp summary text (sanitized for 5x7 bitmap font)
  const cleanSum = result.summary.toUpperCase().replace(/·/g, '-').slice(0, 34);
  drawPixelText(ctx, cleanSum, W / 2, by + 81, '#efe4cc', 1, 'center');

  // Blinking action footer once 0.55s anti-mash lock finishes
  if (resultElapsed >= 0.55) {
    const blink = Math.floor(resultElapsed * 4.5) % 2 === 0;
    drawPixelText(
      ctx,
      'PRESS [ENTER] OR CLICK COLLECT',
      W / 2,
      by + bh - 17,
      blink ? '#ffffff' : accent,
      1,
      'center',
    );
  }
}

/**
 * Runs one of the 6 Sunken Arcade retro 240x160 CRT pixel-art minigames inside a modal canvas!
 * Features custom pixel sprites, particle bursts, Ready/Go countdown, and an animated CRT Result Screen.
 */
export function startArcadeMinigame(
  gameId: ArcadeGameId,
  canvas: HTMLCanvasElement,
  sound: SoundEngine,
  callbacks: ArcadeLiveCallbacks,
): ArcadeSessionHandle {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { destroy: () => undefined };
  }
  ctx.imageSmoothingEnabled = false;

  // Blur any focused modal button so Spacebar never triggers an accidental button click!
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }

  const keys = new Set<string>();
  const gpReader = new GamepadArcadeReader();
  const gpSyntheticKeys = new Set<string>();
  let gpCursorActive = false;
  let mouseX = W / 2;
  let mouseY = H / 2;
  let mouseActive = false;
  let destroyed = false;
  let finishedResult: ArcadeGameResult | null = null;
  let resultElapsed = 0;
  let elapsedAnim = 0;
  let rafId = 0;
  let lastTs = performance.now();

  const particles: MiniParticle[] = [];
  const popups: MiniPopup[] = [];

  const addBurst = (x: number, y: number, count: number, col: string, spd = 55) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = spd * (0.35 + Math.random() * 0.75);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.28 + Math.random() * 0.22,
        maxLife: 0.5,
        col,
        size: Math.random() < 0.45 ? 2 : 1,
      });
    }
  };

  const addPopup = (x: number, y: number, text: string, col: string) => {
    popups.push({ x, y, text, col, life: 0.72 });
  };

  const updateAndDrawFx = (dt: number) => {
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      px(ctx, pt.x, pt.y, pt.size, pt.size, pt.col);
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.y -= 18 * dt;
      pop.life -= dt;
      if (pop.life <= 0) {
        popups.splice(i, 1);
        continue;
      }
      drawPixelText(ctx, pop.text, Math.round(pop.x), Math.round(pop.y), pop.col, 1, 'center');
    }
  };

  let onActionPress: ((mx: number, my: number, fromClick: boolean) => void) | null = null;
  let onKeyDigit: ((digit: number) => void) | null = null;

  const getCanvasPoint = (e: PointerEvent): [number, number] => {
    const r = canvas.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return [W / 2, H / 2];
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (
      e.code === 'Space' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      e.preventDefault();
    }
    keys.add(e.code);
    if (e.code === 'Space' && !e.repeat) {
      onActionPress?.(mouseX, mouseY, false);
    }
    if (!e.repeat && e.key >= '1' && e.key <= '9') {
      onKeyDigit?.(Number(e.key));
    }
  };
  const handleKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };
  const handlePointerMove = (e: PointerEvent) => {
    const [cx, cy] = getCanvasPoint(e);
    mouseX = clamp(cx, 0, W);
    mouseY = clamp(cy, 0, H);
    mouseActive = true;
    gpCursorActive = false;
  };
  const handlePointerDown = (e: PointerEvent) => {
    const [cx, cy] = getCanvasPoint(e);
    mouseX = clamp(cx, 0, W);
    mouseY = clamp(cy, 0, H);
    mouseActive = true;
    onActionPress?.(mouseX, mouseY, true);
  };

  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerdown', handlePointerDown);

  const ACCENTS: Record<ArcadeGameId, string> = {
    beholder_dodge: '#5ce1ff',
    mimic_smash: '#ff6b6b',
    abyssal_claw: '#ffd54f',
    loch_breaker: '#6ef0d4',
    drow_runes: '#c77dff',
    spire_flap: '#a3ff57',
  };

  const finishGame = (result: ArcadeGameResult) => {
    if (finishedResult || destroyed) return;
    finishedResult = result;
    resultElapsed = 0;
    if (result.ticketsEarned > 0) safeSound(() => sound.playPickup(result.won));
    else safeSound(() => sound.playHit(false));
    callbacks.onFinish(result);
  };

  const destroy = () => {
    destroyed = true;
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('keyup', handleKeyUp);
    canvas.removeEventListener('pointermove', handlePointerMove);
    canvas.removeEventListener('pointerdown', handlePointerDown);
  };

  const startLoop = (stepAndRender: (dt: number) => void, renderLastFrame: () => void) => {
    const loop = (ts: number) => {
      if (destroyed) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      elapsedAnim += dt;

      // Poll connected Gamepad for all 6 Sunken Arcade CRT minigames!
      const gp = gpReader.sample();
      for (const prevCode of gpSyntheticKeys) keys.delete(prevCode);
      gpSyntheticKeys.clear();
      if (gp.connected) {
        if (finishedResult) {
          if (resultElapsed > 0.65 && gp.confirmJustPressed) {
            document.getElementById('arc-collect-btn')?.click();
          }
        } else {
          if (gp.moveX < -0.25) {
            keys.add('ArrowLeft');
            gpSyntheticKeys.add('ArrowLeft');
            mouseActive = false;
          } else if (gp.moveX > 0.25) {
            keys.add('ArrowRight');
            gpSyntheticKeys.add('ArrowRight');
            mouseActive = false;
          }
          if (gp.moveY < -0.25) {
            keys.add('ArrowUp');
            gpSyntheticKeys.add('ArrowUp');
            mouseActive = false;
          } else if (gp.moveY > 0.25) {
            keys.add('ArrowDown');
            gpSyntheticKeys.add('ArrowDown');
            mouseActive = false;
          }
          if (gameId === 'mimic_smash') {
            if (Math.abs(gp.moveX) > 0.1 || Math.abs(gp.moveY) > 0.1) {
              mouseX = clamp(mouseX + gp.moveX * 195 * dt, 16, W - 16);
              mouseY = clamp(mouseY + gp.moveY * 165 * dt, 18, H - 16);
              gpCursorActive = true;
            }
            if (gp.actionJustPressed) {
              gpCursorActive = true;
              onActionPress?.(mouseX, mouseY, true);
            }
          } else if (gameId === 'drow_runes') {
            if (gp.runeJustPressed !== null) {
              onKeyDigit?.(gp.runeJustPressed + 1);
            }
          } else if (gp.actionJustPressed) {
            onActionPress?.(mouseX, mouseY, false);
          }
        }
      }

      if (finishedResult) {
        resultElapsed += dt;
        renderLastFrame();
        drawCrtResultScreen(ctx, finishedResult, resultElapsed, ACCENTS[gameId]);
      } else {
        stepAndRender(dt);
        if (gpCursorActive && gameId === 'mimic_smash') {
          const rx = Math.round(mouseX);
          const ry = Math.round(mouseY);
          px(ctx, rx - 7, ry - 1, 5, 2, '#ffe066');
          px(ctx, rx + 2, ry - 1, 5, 2, '#ffe066');
          px(ctx, rx - 1, ry - 7, 2, 5, '#ffe066');
          px(ctx, rx - 1, ry + 2, 2, 5, '#ffe066');
          px(ctx, rx - 1, ry - 1, 2, 2, '#ffffff');
        }
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
  };

  // =========================================================================
  // GAME 1: EYE OF THE STORM (12s Pixel Bullet-Hell + Gold Tooth Collector)
  // =========================================================================
  if (gameId === 'beholder_dodge') {
    let readyTimer = 0.65;
    let timeLeft = 12.0;
    let pxPos = W / 2;
    let pyPos = H / 2;
    let hp = 3;
    let invuln = 0;
    let pipsCollected = 0;
    let spawnTimer = 0.28;
    let spiralAngle = 0;
    const bullets: { x: number; y: number; vx: number; vy: number; col: string }[] = [];
    let pip = { x: 54, y: 44 };
    const stars = Array.from({ length: 24 }, (_, i) => ({
      x: (i * 53 + 17) % W,
      y: (i * 37 + 9) % H,
      spd: 6 + (i % 3) * 5,
      col: i % 3 === 0 ? '#3a5480' : '#23314f',
    }));

    const respawnPip = () => {
      pip = { x: 24 + Math.random() * (W - 48), y: 24 + Math.random() * (H - 48) };
    };

    const renderScene = () => {
      px(ctx, 0, 0, W, H, '#090d1a');
      // Parallax subterranean starlight / spores
      for (const st of stars) {
        const sy = (st.y + elapsedAnim * st.spd) % H;
        px(ctx, st.x, sy, 2, 2, st.col);
      }
      // Runic arena perimeter
      ctx.strokeStyle = '#293e66';
      ctx.lineWidth = 1;
      ctx.strokeRect(4.5, 4.5, W - 9, H - 9);
      px(ctx, 3, 3, 4, 4, '#5ce1ff');
      px(ctx, W - 7, 3, 4, 4, '#5ce1ff');
      px(ctx, 3, H - 7, 4, 4, '#5ce1ff');
      px(ctx, W - 7, H - 7, 4, 4, '#5ce1ff');

      // Top-left pixel heart pips
      for (let h = 0; h < 3; h++) {
        const hx = 10 + h * 11;
        px(ctx, hx, 9, 7, 6, h < hp ? '#ff4d6d' : '#2a223b');
        if (h < hp) px(ctx, hx + 1, 10, 2, 2, '#ffb3c1');
      }

      // Spinning Gold Tooth collectible
      drawGoldTooth(ctx, pip.x, pip.y, elapsedAnim);

      // Stylized pixel plasma bolts
      for (const b of bullets) {
        const bx = Math.round(b.x);
        const by = Math.round(b.y);
        px(ctx, bx - 3, by - 3, 6, 6, INK);
        px(ctx, bx - 2, by - 2, 4, 4, b.col);
        px(ctx, bx - 1, by - 1, 2, 2, '#ffffff');
      }

      // Sculpted Pixel Beholder!
      if (invuln <= 0 || Math.floor(invuln * 20) % 2 === 0) {
        drawMiniBeholder(ctx, pxPos, pyPos, elapsedAnim, '#3b7dd8', '#78c6ff', '#ffe066', pip.x - pxPos, pip.y - pyPos);
      }
    };

    startLoop((dt) => {
      if (readyTimer > 0) {
        readyTimer -= dt;
        renderScene();
        drawPixelText(ctx, 'READY!', W / 2, H / 2 - 22, '#ffe066', 2, 'center');
        drawPixelText(ctx, 'WEAVE BOLTS & GRAB TEETH!', W / 2, H / 2 + 2, '#8cf0ff', 1, 'center');
        callbacks.onHudUpdate({
          timerText: '12.0s',
          scoreText: 'HP 3/3 | PIPS 0',
          tickets: 0,
          statusText: 'GET READY TO DODGE!',
        });
        return;
      }

      timeLeft = Math.max(0, timeLeft - dt);
      if (invuln > 0) invuln = Math.max(0, invuln - dt);

      let mx = 0;
      let my = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        pxPos += (mx / len) * 112 * dt;
        pyPos += (my / len) * 112 * dt;
        mouseActive = false;
      } else if (mouseActive) {
        pxPos += (mouseX - pxPos) * Math.min(1, dt * 11);
        pyPos += (mouseY - pyPos) * Math.min(1, dt * 11);
      }
      pxPos = clamp(pxPos, 12, W - 12);
      pyPos = clamp(pyPos, 14, H - 12);

      const elapsed = 12 - timeLeft;
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnTimer = Math.max(0.24, 0.48 - elapsed * 0.02);
        spiralAngle += 0.58;
        const side = Math.floor(Math.random() * 4);
        let sx = side === 0 ? 4 : side === 1 ? W - 4 : Math.random() * W;
        let sy = side === 2 ? 4 : side === 3 ? H - 4 : Math.random() * H;
        // Guarantee rim volleys never materialize right on top of a corner-hugging player!
        if (Math.hypot(sx - pxPos, sy - pyPos) < 62) {
          sx = W - sx;
          sy = H - sy;
        }
        const aimed = Math.atan2(pyPos - sy, pxPos - sx);
        const spd = 62 + elapsed * 4.4;
        bullets.push({ x: sx, y: sy, vx: Math.cos(aimed) * spd, vy: Math.sin(aimed) * spd, col: '#ff4d6d' });
        bullets.push({ x: sx, y: sy, vx: Math.cos(aimed + 0.34) * (spd * 0.9), vy: Math.sin(aimed + 0.34) * (spd * 0.9), col: '#d480ff' });
        bullets.push({ x: sx, y: sy, vx: Math.cos(aimed - 0.34) * (spd * 0.9), vy: Math.sin(aimed - 0.34) * (spd * 0.9), col: '#d480ff' });
        bullets.push({ x: W / 2, y: 6, vx: Math.cos(spiralAngle) * (spd * 0.72), vy: Math.abs(Math.sin(spiralAngle)) * (spd * 0.72) + 28, col: '#ff9c4d' });
      }

      if (Math.hypot(pxPos - pip.x, pyPos - pip.y) <= 12) {
        pipsCollected++;
        safeSound(() => sound.playPickup(false));
        addBurst(pip.x, pip.y, 8, '#ffe066', 60);
        addPopup(pip.x, pip.y - 8, '+2 TIX', '#ffe066');
        respawnPip();
      }

      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.x < -10 || b.x > W + 10 || b.y < -10 || b.y > H + 10) {
          bullets.splice(i, 1);
          continue;
        }
        if (invuln <= 0 && Math.hypot(b.x - pxPos, b.y - pyPos) <= 7.5) {
          hp--;
          invuln = 0.85;
          safeSound(() => sound.playHit(false));
          addBurst(pxPos, pyPos, 10, '#ff4d6d', 75);
          addPopup(pxPos, pyPos - 10, 'HIT!', '#ff596c');
          bullets.splice(i, 1);
        }
      }

      const survivedTickets = Math.floor(elapsed * 0.85);
      const curTickets = Math.min(20, survivedTickets + Math.floor(pipsCollected * 1.5) + (timeLeft <= 0 && hp > 0 ? 3 : 0));
      callbacks.onHudUpdate({
        timerText: `${timeLeft.toFixed(1)}s`,
        scoreText: `HP ${hp}/3 | PIPS ${pipsCollected}`,
        tickets: curTickets,
        statusText: hp > 0 ? 'WEAVE THROUGH BOLTS & GRAB GOLD TEETH!' : 'SHATTERED!',
      });

      renderScene();
      updateAndDrawFx(dt);

      if (hp <= 0 || timeLeft <= 0) {
        finishGame({
          gameId,
          ticketsEarned: curTickets,
          score: Math.round(elapsed * 100 + pipsCollected * 200),
          won: hp > 0,
          summary: hp > 0 ? `SURVIVED ALL 12S (${pipsCollected} TEETH!)` : `LASTED ${elapsed.toFixed(1)}S (${pipsCollected} TEETH)`,
        });
      }
    }, renderScene);

    return { destroy };
  }

  // =========================================================================
  // GAME 2: MIMIC SMASH (12s 3x3 Reflex Gallery — Spare Deep Gnome Tink!)
  // =========================================================================
  if (gameId === 'mimic_smash') {
    let readyTimer = 0.55;
    let timeLeft = 12.0;
    let score = 0;
    let tickets = 0;
    let spawnTimer = 0.22;
    type MoleKind = 'none' | 'mimic' | 'gilded' | 'gnome';
    const holes: { kind: MoleKind; timer: number; flash: number; flashCol: string; chomp: number }[] = Array.from(
      { length: 9 },
      () => ({ kind: 'none', timer: 0, flash: 0, flashCol: '#fff', chomp: 0 }),
    );

    const holeRect = (idx: number) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      return { x: 24 + col * 68, y: 15 + row * 46, w: 56, h: 38 };
    };

    const whackIndex = (idx: number) => {
      if (finishedResult || readyTimer > 0 || idx < 0 || idx >= 9) return;
      const h = holes[idx];
      const r = holeRect(idx);
      const cx = r.x + r.w / 2;
      const cy = r.y + r.h / 2;
      if (h.kind === 'mimic') {
        score += 100;
        tickets = Math.min(20, tickets + 1);
        h.kind = 'none';
        h.flash = 0.22;
        h.flashCol = '#ffe066';
        safeSound(() => sound.playPickup(false));
        addBurst(cx, cy, 8, '#ffe066', 65);
        addPopup(cx, cy - 8, '+1 TIX!', '#ffe066');
      } else if (h.kind === 'gilded') {
        score += 250;
        tickets = Math.min(20, tickets + 3);
        h.kind = 'none';
        h.flash = 0.26;
        h.flashCol = '#6ef0d4';
        safeSound(() => sound.playPickup(true));
        addBurst(cx, cy, 12, '#6ef0d4', 80);
        addPopup(cx, cy - 8, '+3 ROYAL!', '#6ef0d4');
      } else if (h.kind === 'gnome') {
        score = Math.max(0, score - 120);
        tickets = Math.max(0, tickets - 2);
        h.kind = 'none';
        h.flash = 0.3;
        h.flashCol = '#ff4d6d';
        safeSound(() => sound.playHit(false));
        addBurst(cx, cy, 8, '#ff4d6d', 60);
        addPopup(cx, cy - 8, 'OUCH -2T!', '#ff596c');
      }
    };

    onKeyDigit = (digit) => whackIndex(digit - 1);
    onActionPress = (mx, my, fromClick) => {
      if (!fromClick) return;
      for (let i = 0; i < 9; i++) {
        const r = holeRect(i);
        if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
          whackIndex(i);
          break;
        }
      }
    };

    const renderScene = () => {
      // Carnival dark-walnut dungeon board
      px(ctx, 0, 0, W, H, '#1b1224');
      px(ctx, 6, 5, W - 12, H - 10, '#2a1c36');
      ctx.strokeStyle = '#d4a64a';
      ctx.lineWidth = 1;
      ctx.strokeRect(6.5, 5.5, W - 13, H - 11);

      for (let i = 0; i < 9; i++) {
        const r = holeRect(i);
        const h = holes[i];
        // Iron-rimmed cellar trapdoor pit
        px(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, INK);
        px(ctx, r.x, r.y, r.w, r.h, h.flash > 0 ? h.flashCol : '#130e1e');
        px(ctx, r.x + 1, r.y + 1, r.w - 2, 3, '#2d2342');
        ctx.strokeStyle = '#5c4d7a';
        ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);

        // Key pip badge
        drawPixelText(ctx, String(i + 1), r.x + 4, r.y + 4, '#8b7da8', 1);

        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2 + 4;
        if (h.kind === 'mimic' || h.kind === 'gilded') {
          drawPixelMimic(ctx, cx, cy, h.kind === 'gilded', h.chomp);
        } else if (h.kind === 'gnome') {
          drawPixelGnome(ctx, cx, cy, elapsedAnim);
        }
      }
    };

    startLoop((dt) => {
      if (readyTimer > 0) {
        readyTimer -= dt;
        renderScene();
        drawPixelText(ctx, 'READY!', W / 2, H / 2 - 14, '#ffe066', 2, 'center');
        drawPixelText(ctx, 'SMASH MIMICS - SPARE TINK!', W / 2, H / 2 + 8, '#ff949e', 1, 'center');
        return;
      }

      timeLeft = Math.max(0, timeLeft - dt);
      const elapsed = 12 - timeLeft;
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnTimer = Math.max(0.32, 0.6 - elapsed * 0.024);
        const empties = holes.map((h, i) => (h.kind === 'none' ? i : -1)).filter((i) => i !== -1);
        if (empties.length > 0) {
          const pick = empties[Math.floor(Math.random() * empties.length)];
          const roll = Math.random();
          holes[pick].kind = roll < 0.2 ? 'gnome' : roll < 0.38 ? 'gilded' : 'mimic';
          holes[pick].timer = Math.max(0.78, 1.28 - elapsed * 0.04);
          holes[pick].chomp = 0;
        }
      }

      for (const h of holes) {
        if (h.flash > 0) h.flash = Math.max(0, h.flash - dt);
        if (h.kind !== 'none') {
          h.chomp += dt;
          h.timer -= dt;
          if (h.timer <= 0) h.kind = 'none';
        }
      }

      callbacks.onHudUpdate({
        timerText: `${timeLeft.toFixed(1)}s`,
        scoreText: `SCORE ${score}`,
        tickets,
        statusText: 'SMASH MIMICS [CLICK / 1-9] - SPARE DEEP GNOMES!',
      });

      renderScene();
      updateAndDrawFx(dt);

      if (timeLeft <= 0) {
        finishGame({
          gameId,
          ticketsEarned: tickets,
          score,
          won: tickets >= 10,
          summary: `SMASHED ${score} PTS - ${tickets} TICKETS`,
        });
      }
    }, renderScene);

    return { destroy };
  }

  // =========================================================================
  // GAME 3: ABYSSAL CLAW (3 Precision Underwater Crane Drops!)
  // =========================================================================
  if (gameId === 'abyssal_claw') {
    let dropsLeft = 3;
    let launchGuard = 0.28;
    let tickets = 0;
    let score = 0;
    let craneX = W / 2;
    let craneDir = 1;
    let clawState: 'swing' | 'drop' | 'reel' = 'swing';
    let clawY = 26;
    let caughtIdx = -1;

    interface LootNode {
      x: number;
      y: number;
      vx: number;
      r: number;
      tickets: number;
      kind: 'ruby' | 'gem' | 'gold' | 'boot' | 'relic' | 'crown';
      label: string;
      taken: boolean;
    }

    const loot: LootNode[] = [
      { x: 42, y: 74, vx: 42, r: 9, tickets: 4, kind: 'ruby', label: '4T', taken: false },
      { x: 168, y: 78, vx: -46, r: 9, tickets: 4, kind: 'gem', label: '4T', taken: false },
      { x: 96, y: 106, vx: 56, r: 10, tickets: 6, kind: 'gold', label: '6T', taken: false },
      { x: 198, y: 110, vx: -34, r: 9, tickets: 1, kind: 'boot', label: '1T', taken: false },
      { x: 64, y: 136, vx: 66, r: 11, tickets: 8, kind: 'relic', label: '8T', taken: false },
      { x: 174, y: 138, vx: -60, r: 10, tickets: 7, kind: 'crown', label: '7T', taken: false },
    ];

    onActionPress = () => {
      if (finishedResult || launchGuard > 0 || clawState !== 'swing' || dropsLeft <= 0) return;
      clawState = 'drop';
      safeSound(() => sound.playUiClick());
    };

    const renderScene = () => {
      // Subterranean glass tank backdrop
      px(ctx, 0, 0, W, 52, '#0d1526');
      px(ctx, 0, 52, W, H - 52, '#0f2842');
      px(ctx, 0, 108, W, H - 108, '#0a1c30');

      // Animated shimmering turquoise Black Loch water line!
      for (let wx = 0; wx < W; wx += 8) {
        const wy = 51 + Math.round(Math.sin(elapsedAnim * 4 + wx * 0.14) * 1.5);
        px(ctx, wx, wy, 8, 2, '#4ad9cc');
        px(ctx, wx + 2, wy + 2, 4, 1, '#267885');
      }

      // Rising underwater air bubbles
      for (let b = 0; b < 8; b++) {
        const bx = (b * 31 + 15) % (W - 20) + 10;
        const by = 152 - ((elapsedAnim * (14 + (b % 3) * 6) + b * 23) % 96);
        px(ctx, bx, by, 2, 2, '#5ce1ff');
        px(ctx, bx, by, 1, 1, '#ffffff');
      }

      // Rocky lakebed silhouette
      px(ctx, 0, H - 7, W, 7, '#1a1b2b');
      for (let rx = 8; rx < W; rx += 26) {
        px(ctx, rx, H - 10, 12, 4, '#272b42');
      }

      // Riveted brass overhead gantry rail
      px(ctx, 6, 11, W - 12, 7, INK);
      px(ctx, 7, 12, W - 14, 5, '#b88328');
      px(ctx, 7, 12, W - 14, 2, '#ffe066');
      for (let rv = 14; rv < W - 14; rv += 24) {
        px(ctx, rv, 14, 2, 2, '#5e4012');
      }

      // Sliding gantry carriage
      const cx = Math.round(craneX);
      const cy = Math.round(clawY);
      px(ctx, cx - 9, 9, 18, 10, INK);
      px(ctx, cx - 8, 10, 16, 8, '#4e5978');
      px(ctx, cx - 2, 12, 4, 3, clawState === 'swing' ? '#6ef0d4' : '#ff6b6b');

      // Iron chain cable
      for (let ly = 19; ly < cy - 2; ly += 4) {
        px(ctx, cx - 1, ly, 2, 3, ly % 8 === 0 ? '#e8dec8' : '#8a94ad');
      }

      // Articulated twin iron pincer claw (opens on drop, closes on grab!)
      const spread = clawState === 'reel' && caughtIdx !== -1 ? 4 : 8;
      px(ctx, cx - 6, cy - 3, 12, 5, INK);
      px(ctx, cx - 5, cy - 2, 10, 3, '#ffd54f');
      // Left & right claws
      px(ctx, cx - spread - 2, cy + 1, 4, 7, INK);
      px(ctx, cx + spread - 2, cy + 1, 4, 7, INK);
      px(ctx, cx - spread - 1, cy + 2, 2, 5, '#cfd8e6');
      px(ctx, cx + spread - 1, cy + 2, 2, 5, '#cfd8e6');
      px(ctx, cx - spread + 1, cy + 6, 3, 2, '#ffe066');
      px(ctx, cx + spread - 4, cy + 6, 3, 2, '#ffe066');

      // Hand-crafted pixel-art underwater treasures!
      for (let i = 0; i < loot.length; i++) {
        const it = loot[i];
        if (it.taken && i !== caughtIdx) continue;
        drawPixelClawItem(ctx, it.x, it.y, it.kind, elapsedAnim);
        if (i !== caughtIdx) {
          drawPixelText(ctx, it.label, Math.round(it.x), Math.round(it.y + 8), '#e8dcc4', 1, 'center');
        }
      }
    };

    startLoop((dt) => {
      if (launchGuard > 0) launchGuard = Math.max(0, launchGuard - dt);
      for (const item of loot) {
        if (item.taken) continue;
        item.x += item.vx * dt;
        if (item.x < 18) {
          item.x = 18;
          item.vx = Math.abs(item.vx);
        } else if (item.x > W - 18) {
          item.x = W - 18;
          item.vx = -Math.abs(item.vx);
        }
      }

      if (clawState === 'swing') {
        craneX += craneDir * 105 * dt;
        if (craneX < 24) {
          craneX = 24;
          craneDir = 1;
        } else if (craneX > W - 24) {
          craneX = W - 24;
          craneDir = -1;
        }
      } else if (clawState === 'drop') {
        clawY += 168 * dt;
        for (let i = 0; i < loot.length; i++) {
          const item = loot[i];
          if (item.taken) continue;
          if (Math.hypot(craneX - item.x, clawY - item.y) <= item.r + 7) {
            item.taken = true;
            caughtIdx = i;
            clawState = 'reel';
            safeSound(() => sound.playPickup(item.tickets >= 9));
            addBurst(item.x, item.y, 10, '#ffe066', 65);
            addPopup(item.x, item.y - 10, `CAUGHT +${item.tickets}T!`, '#ffe066');
            break;
          }
        }
        if (clawY >= H - 14) {
          clawState = 'reel';
          safeSound(() => sound.playHit(false));
          addBurst(craneX, clawY, 6, '#5ce1ff', 40);
          addPopup(craneX, clawY - 12, 'MISS!', '#ff8594');
        }
      } else if (clawState === 'reel') {
        clawY -= 178 * dt;
        if (caughtIdx !== -1) {
          loot[caughtIdx].x = craneX;
          loot[caughtIdx].y = clawY + 8;
        }
        if (clawY <= 26) {
          clawY = 26;
          if (caughtIdx !== -1) {
            const prize = loot[caughtIdx];
            tickets = Math.min(32, tickets + prize.tickets);
            score += prize.tickets * 100;
            caughtIdx = -1;
          }
          dropsLeft--;
          clawState = 'swing';
          if (dropsLeft <= 0) {
            finishGame({
              gameId,
              ticketsEarned: tickets,
              score,
              won: tickets >= 12,
              summary: `HAULED ${tickets} TICKETS FROM BLACK LOCH!`,
            });
          }
        }
      }

      callbacks.onHudUpdate({
        timerText: `DROPS ${dropsLeft}/3`,
        scoreText: `HAUL ${score}`,
        tickets,
        statusText: clawState === 'swing' ? 'PRESS [SPACE] OR CLICK TO DROP CLAW!' : 'REELING TREASURE...',
      });

      renderScene();
      updateAndDrawFx(dt);
    }, renderScene);

    return { destroy };
  }

  // =========================================================================
  // GAME 4: LOCH BREAKER (14s Pixel Ocular Arkanoid Brick-Breaker)
  // =========================================================================
  if (gameId === 'loch_breaker') {
    let readyTimer = 0.55;
    let timeLeft = 14.0;
    let padX = W / 2;
    const padW = 48;
    let bx = W / 2;
    let by = H - 30;
    let bvx = 105;
    let bvy = -128;
    let tickets = 0;
    let score = 0;
    const trail: { x: number; y: number }[] = [];
    const bricks: { x: number; y: number; w: number; h: number; gold: boolean; alive: boolean; col: string; hi: string }[] = [];
    const palette = [
      ['#39a8d6', '#8cf0ff'],
      ['#8f4bd6', '#d8a6ff'],
      ['#2db896', '#85ffe0'],
    ];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 8; c++) {
        const gold = r === 0 && (c === 1 || c === 3 || c === 4 || c === 6);
        bricks.push({
          x: 12 + c * 27,
          y: 16 + r * 15,
          w: 24,
          h: 11,
          gold,
          alive: true,
          col: gold ? '#e8aa2c' : palette[r][0],
          hi: gold ? '#fff4a6' : palette[r][1],
        });
      }
    }

    const renderScene = () => {
      px(ctx, 0, 0, W, H, '#0c1321');
      // Subtle stalactite cavern backdrop silhouettes
      for (let sx = 10; sx < W; sx += 38) {
        px(ctx, sx, 0, 14, 10, '#141e33');
        px(ctx, sx + 4, 10, 6, 6, '#141e33');
      }
      ctx.strokeStyle = '#2c4166';
      ctx.strokeRect(3.5, 3.5, W - 7, H - 7);

      // Chiseled beveled crystal & gold bricks
      for (const br of bricks) {
        if (!br.alive) continue;
        px(ctx, br.x - 1, br.y - 1, br.w + 2, br.h + 2, INK);
        px(ctx, br.x, br.y, br.w, br.h, br.col);
        px(ctx, br.x, br.y, br.w, 2, br.hi);
        px(ctx, br.x, br.y, 2, br.h, br.hi);
        if (br.gold) {
          px(ctx, br.x + 10, br.y + 4, 4, 3, '#fff9d6');
        }
      }

      // Sculpted Beholder Ocular Paddle (central eye tracks ball!)
      const pxL = Math.round(padX - padW / 2);
      px(ctx, pxL - 1, H - 18, padW + 2, 9, INK);
      px(ctx, pxL, H - 17, padW, 7, '#4f2c7a');
      px(ctx, pxL + 1, H - 17, padW - 2, 2, '#9a68d9');
      px(ctx, pxL, H - 17, 4, 7, '#6ef0d4');
      px(ctx, pxL + padW - 4, H - 17, 4, 7, '#6ef0d4');
      // Watching central paddle eye
      const look = clamp(Math.round((bx - padX) / 28), -1, 1);
      px(ctx, Math.round(padX) - 4, H - 16, 8, 5, '#f5f0e6');
      px(ctx, Math.round(padX) - 1 + look, H - 15, 2, 3, '#ff4d6d');

      // Plasma Eye-Orb trail & orb
      for (let i = 0; i < trail.length; i++) {
        const t = trail[i];
        px(ctx, t.x - 1, t.y - 1, 3, 3, i % 2 === 0 ? '#ffd54f' : '#ff8c42');
      }
      const obx = Math.round(bx);
      const oby = Math.round(by);
      px(ctx, obx - 4, oby - 4, 8, 8, INK);
      px(ctx, obx - 3, oby - 3, 6, 6, '#ffe066');
      px(ctx, obx - 1, oby - 1, 3, 3, '#ffffff');
    };

    startLoop((dt) => {
      if (readyTimer > 0) {
        readyTimer -= dt;
        renderScene();
        drawPixelText(ctx, 'READY!', W / 2, H / 2, '#ffe066', 2, 'center');
        return;
      }

      timeLeft = Math.max(0, timeLeft - dt);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) {
        padX -= 190 * dt;
        mouseActive = false;
      } else if (keys.has('KeyD') || keys.has('ArrowRight')) {
        padX += 190 * dt;
        mouseActive = false;
      } else if (mouseActive) {
        padX += (mouseX - padX) * Math.min(1, dt * 15);
      }
      padX = clamp(padX, padW / 2 + 5, W - padW / 2 - 5);

      bx += bvx * dt;
      by += bvy * dt;
      trail.push({ x: bx, y: by });
      if (trail.length > 5) trail.shift();

      if (bx < 7) {
        bx = 7;
        bvx = Math.abs(bvx);
      } else if (bx > W - 7) {
        bx = W - 7;
        bvx = -Math.abs(bvx);
      }
      if (by < 7) {
        by = 7;
        bvy = Math.abs(bvy);
      }
      if (bvy > 0 && by >= H - 21 && by <= H - 10 && Math.abs(bx - padX) <= padW / 2 + 5) {
        const rel = (bx - padX) / (padW / 2);
        by = H - 21;
        bvx = clamp(rel * 158, -168, 168);
        bvy = -Math.min(188, Math.abs(bvy) * 1.04);
        safeSound(() => sound.playUiClick());
        addBurst(bx, H - 18, 4, '#6ef0d4', 45);
      }
      if (by > H + 6) {
        bx = padX;
        by = H - 28;
        bvy = -126;
        bvx = (Math.random() > 0.5 ? 1 : -1) * 95;
        timeLeft = Math.max(0, timeLeft - 1.2);
        safeSound(() => sound.playHit(false));
        addPopup(padX, H - 30, '-1.2S!', '#ff596c');
      }

      for (const br of bricks) {
        if (!br.alive) continue;
        if (bx + 4 >= br.x && bx - 4 <= br.x + br.w && by + 4 >= br.y && by - 4 <= br.y + br.h) {
          br.alive = false;
          const overlapX = Math.min(bx + 4 - br.x, br.x + br.w - (bx - 4));
          const overlapY = Math.min(by + 4 - br.y, br.y + br.h - (by - 4));
          if (overlapX < overlapY) {
            bvx = -bvx;
          } else {
            bvy = -bvy;
          }
          tickets = Math.min(30, tickets + (br.gold ? 3 : 1));
          score += br.gold ? 250 : 100;
          safeSound(() => sound.playPickup(br.gold));
          addBurst(br.x + br.w / 2, br.y + br.h / 2, br.gold ? 10 : 6, br.hi, 65);
          if (br.gold) addPopup(br.x + br.w / 2, br.y, '+3 GOLD!', '#ffe066');
          break;
        }
      }

      // Count remaining alive bricks AFTER collision so breaking the first brick never triggers an early clear!
      const aliveCount = bricks.reduce((acc, br) => acc + (br.alive ? 1 : 0), 0);

      callbacks.onHudUpdate({
        timerText: `${timeLeft.toFixed(1)}s`,
        scoreText: `BRICKS ${24 - aliveCount}/24`,
        tickets,
        statusText: 'BOUNCE THE EYE-ORB TO SHATTER STALACTITES!',
      });

      renderScene();
      updateAndDrawFx(dt);

      if (aliveCount === 0) {
        tickets = Math.min(20, Math.round(tickets * 0.72) + 4);
        score += 1000;
        finishGame({
          gameId,
          ticketsEarned: tickets,
          score,
          won: true,
          summary: `ALL 24 BRICKS SHATTERED! +${tickets} TIX`,
        });
      } else if (timeLeft <= 0) {
        const finalTix = Math.min(20, Math.round(tickets * 0.72));
        finishGame({
          gameId,
          ticketsEarned: finalTix,
          score,
          won: finalTix >= 10,
          summary: `SHATTERED ${24 - aliveCount}/24 BRICKS - ${finalTix} TIX`,
        });
      }
    }, renderScene);

    return { destroy };
  }

  // =========================================================================
  // GAME 5: DROW RUNES (Escalating 5-Round House Xorlarrin Memory Monoliths)
  // =========================================================================
  if (gameId === 'drow_runes') {
    const pads = [
      { x: 24, y: 24, w: 90, h: 54, col: '#c77dff', lit: '#f5dcff', label: '1 LOCH' },
      { x: 126, y: 24, w: 90, h: 54, col: '#5ce1ff', lit: '#d9fbff', label: '2 SPIRE' },
      { x: 24, y: 88, w: 90, h: 54, col: '#ffd54f', lit: '#fff8cc', label: '3 CROWN' },
      { x: 126, y: 88, w: 90, h: 54, col: '#ff596c', lit: '#ffd4dc', label: '4 BLOOD' },
    ];
    const roundRewards = [2, 3, 4, 5, 6];
    let round = 0;
    let seq: number[] = [];
    let phase: 'show' | 'input' | 'pause' = 'show';
    let showPos = 0;
    let showTimer = 0.55;
    let litPad = -1;
    let inputPos = 0;
    let inputTimer = 6.8;
    let tickets = 0;
    let score = 0;

    const startRound = () => {
      const len = round + 2;
      seq = Array.from({ length: len }, () => Math.floor(Math.random() * 4));
      phase = 'show';
      showPos = 0;
      showTimer = 0.48;
      litPad = -1;
      inputPos = 0;
      inputTimer = 5.5 + len * 1.1;
    };
    startRound();

    const pressPad = (idx: number) => {
      if (finishedResult || phase !== 'input' || idx < 0 || idx > 3) return;
      litPad = idx;
      showTimer = 0.22;
      const pd = pads[idx];
      if (seq[inputPos] === idx) {
        safeSound(() => sound.playPickup(false));
        addBurst(pd.x + pd.w / 2, pd.y + pd.h / 2, 8, pd.lit, 65);
        inputPos++;
        score += 100;
        if (inputPos >= seq.length) {
          tickets += roundRewards[round];
          score += 300;
          addPopup(W / 2, 16, `ROUND ${round + 1} CLEAR! +${roundRewards[round]}T`, '#ffe066');
          round++;
          if (round >= 5) {
            finishGame({
              gameId,
              ticketsEarned: tickets,
              score,
              won: true,
              summary: `ALL 5 RUNE ROUNDS MASTERED! +${tickets} TIX`,
            });
          } else {
            phase = 'pause';
            showTimer = 0.68;
          }
        }
      } else {
        safeSound(() => sound.playHit(false));
        addBurst(pd.x + pd.w / 2, pd.y + pd.h / 2, 10, '#ff4d6d', 75);
        finishGame({
          gameId,
          ticketsEarned: tickets,
          score,
          won: round >= 2,
          summary: `CLEARED ${round}/5 RUNE ROUNDS - ${tickets} TIX`,
        });
      }
    };

    onKeyDigit = (digit) => {
      if (digit >= 1 && digit <= 4) pressPad(digit - 1);
    };
    onActionPress = (mx, my, fromClick) => {
      if (!fromClick) return;
      for (let i = 0; i < 4; i++) {
        const pd = pads[i];
        if (mx >= pd.x && mx <= pd.x + pd.w && my >= pd.y && my <= pd.y + pd.h) {
          pressPad(i);
          break;
        }
      }
    };

    const renderScene = () => {
      // Obsidian Drow altar slab
      px(ctx, 0, 0, W, H, '#10091c');
      ctx.strokeStyle = '#3c285e';
      ctx.strokeRect(5.5, 5.5, W - 11, H - 11);

      // Top 5 round mastery pips
      drawPixelText(
        ctx,
        phase === 'show' ? 'WATCH RUNES...' : phase === 'input' ? 'YOUR TURN!' : 'NICE!',
        14,
        10,
        phase === 'input' ? '#6ef0d4' : '#ffe066',
        1,
      );
      for (let r = 0; r < 5; r++) {
        const rx = W - 66 + r * 11;
        px(ctx, rx, 10, 7, 7, INK);
        px(ctx, rx + 1, 11, 5, 5, r < round ? '#ffe066' : r === round ? '#c77dff' : '#2a2040');
      }

      for (let i = 0; i < 4; i++) {
        const pd = pads[i];
        const isLit = litPad === i;
        px(ctx, pd.x - 1, pd.y - 1, pd.w + 2, pd.h + 2, INK);
        px(ctx, pd.x, pd.y, pd.w, pd.h, isLit ? pd.lit : '#1d1430');
        px(ctx, pd.x + 2, pd.y + 2, pd.w - 4, 2, isLit ? '#ffffff' : '#312352');
        ctx.strokeStyle = isLit ? '#ffffff' : pd.col;
        ctx.lineWidth = isLit ? 2 : 1;
        ctx.strokeRect(pd.x + 1, pd.y + 1, pd.w - 2, pd.h - 2);

        // Carved glowing Drow Pixel Sigil!
        drawPixelRuneGlyph(ctx, pd.x + pd.w / 2, pd.y + 22, i, isLit ? INK : pd.col);
        drawPixelText(ctx, pd.label, pd.x + pd.w / 2, pd.y + 40, isLit ? INK : pd.col, 1, 'center');
      }
    };

    startLoop((dt) => {
      if (phase === 'show') {
        showTimer -= dt;
        if (showTimer <= 0) {
          if (litPad !== -1) {
            litPad = -1;
            showTimer = 0.18;
          } else if (showPos < seq.length) {
            litPad = seq[showPos++];
            safeSound(() => sound.playUiClick());
            const pd = pads[litPad];
            addBurst(pd.x + pd.w / 2, pd.y + 22, 6, pd.col, 45);
            showTimer = 0.46;
          } else {
            phase = 'input';
            litPad = -1;
          }
        }
      } else if (phase === 'pause') {
        showTimer -= dt;
        if (showTimer <= 0) startRound();
      } else if (phase === 'input') {
        if (showTimer > 0) {
          showTimer -= dt;
          if (showTimer <= 0) litPad = -1;
        }
        inputTimer -= dt;
        if (inputTimer <= 0) {
          finishGame({
            gameId,
            ticketsEarned: tickets,
            score,
            won: round >= 2,
            summary: `TIME UP ROUND ${round + 1} - ${tickets} TIX`,
          });
        }
      }

      callbacks.onHudUpdate({
        timerText: phase === 'input' ? `${inputTimer.toFixed(1)}s` : `ROUND ${round + 1}/5`,
        scoreText: `SEQ ${inputPos}/${seq.length}`,
        tickets,
        statusText:
          phase === 'show'
            ? 'WATCH THE HOUSE XORLARRIN RUNES...'
            : phase === 'input'
              ? 'REPEAT THE SEQUENCE [1-4 / CLICK]!'
              : 'NICE! NEXT ROUND...',
      });

      renderScene();
      updateAndDrawFx(dt);
    }, renderScene);

    return { destroy };
  }

  // =========================================================================
  // GAME 6: SPIRE FLAP (14s Black Loch Cave-Tunnel Stalactite Flyer)
  // =========================================================================
  let waitingTap = true;
  let waitTimeout = 1.25;
  let timeLeft = 14.0;
  let pyPos = H / 2;
  let pvy = -45;
  let gapsCleared = 0;
  let spawnTimer = 0.45;
  const pipes: { x: number; gapY: number; gapH: number; passed: boolean }[] = [];

  onActionPress = () => {
    if (finishedResult) return;
    waitingTap = false;
    pvy = -126;
    safeSound(() => sound.playUiClick());
    addBurst(50, pyPos + 4, 5, '#a3ff57', 45);
  };

  const renderFlapScene = () => {
    // Parallax Black Loch Cavern Sky + distant purple stalactites + lake water
    px(ctx, 0, 0, W, H, '#0c1220');
    const bgShift = Math.floor(elapsedAnim * 18) % 48;
    for (let sx = -bgShift; sx < W + 48; sx += 48) {
      px(ctx, sx, 0, 18, 22, '#171d33');
      px(ctx, sx + 5, 22, 8, 12, '#171d33');
      px(ctx, sx + 22, H - 24, 16, 16, '#141a2e');
    }
    // Glowing spore motes drifting across cavern
    for (let m = 0; m < 10; m++) {
      const mx = (W - ((elapsedAnim * (22 + m * 3) + m * 37) % (W + 12))) | 0;
      const my = 18 + ((m * 29) % (H - 36));
      px(ctx, mx, my, 2, 2, m % 2 === 0 ? '#5ce1ff' : '#c77dff');
    }
    // Rippling subterranean Black Loch water at floor
    px(ctx, 0, H - 9, W, 9, '#0f2840');
    for (let wx = 0; wx < W; wx += 12) {
      const shift = Math.floor(elapsedAnim * 30) % 12;
      px(ctx, wx - shift, H - 9, 6, 2, '#3db8c4');
    }

    // Rugged Stalactite / Stalagmite Columns!
    for (const pp of pipes) {
      const topH = Math.max(0, pp.gapY - pp.gapH / 2);
      const botY = pp.gapY + pp.gapH / 2;
      drawPixelStalactite(ctx, pp.x, topH, botY);
    }

    // Sculpted Pixel Beholder flyer!
    drawMiniBeholder(ctx, 56, pyPos, elapsedAnim, '#5ca832', '#a3ff57', '#ff4d6d', 1, pvy > 20 ? 1 : -1);

    if (waitingTap) {
      const blink = Math.floor(elapsedAnim * 5) % 2 === 0;
      drawPixelText(ctx, 'TAP [SPACE] OR CLICK!', W / 2, 34, blink ? '#ffe066' : '#a3ff57', 1, 'center');
    }
  };

  startLoop((dt) => {
    if (waitingTap) {
      waitTimeout -= dt;
      pyPos = H / 2 + Math.sin(elapsedAnim * 5.5) * 4;
      if (waitTimeout <= 0) waitingTap = false;
      callbacks.onHudUpdate({
        timerText: '14.0s',
        scoreText: 'GAPS 0',
        tickets: 0,
        statusText: 'PRESS [SPACE] OR CLICK TO LAUNCH!',
      });
      renderFlapScene();
      return;
    }

    timeLeft = Math.max(0, timeLeft - dt);
    pvy += 305 * dt;
    pyPos += pvy * dt;

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnTimer = 1.48;
      pipes.push({
        x: W + 16,
        gapY: 44 + Math.random() * (H - 88),
        gapH: 54,
        passed: false,
      });
    }

    let crashed = pyPos < 7 || pyPos > H - 10;
    for (let i = pipes.length - 1; i >= 0; i--) {
      const pp = pipes[i];
      pp.x -= 82 * dt;
      if (!pp.passed && pp.x < 56) {
        pp.passed = true;
        gapsCleared++;
        safeSound(() => sound.playPickup(false));
        addBurst(56, pyPos, 7, '#ffe066', 55);
        addPopup(56, pyPos - 12, '+2 TIX!', '#ffe066');
      }
      if (Math.abs(pp.x - 56) < 12 && Math.abs(pyPos - pp.gapY) > pp.gapH / 2 - 5) {
        crashed = true;
      }
      if (pp.x < -24) pipes.splice(i, 1);
    }

    const tickets = Math.min(20, gapsCleared * 2 + (timeLeft <= 0 && !crashed ? 4 : 0));
    callbacks.onHudUpdate({
      timerText: `${timeLeft.toFixed(1)}s`,
      scoreText: `GAPS ${gapsCleared}`,
      tickets,
      statusText: 'TAP [SPACE] OR CLICK TO FLOAT THROUGH STALACTITES!',
    });

    renderFlapScene();
    updateAndDrawFx(dt);

    if (crashed || timeLeft <= 0) {
      if (crashed) addBurst(56, pyPos, 14, '#ff596c', 85);
      finishGame({
        gameId,
        ticketsEarned: tickets,
        score: gapsCleared * 250 + Math.round((14 - timeLeft) * 20),
        won: !crashed || gapsCleared >= 4,
        summary: crashed
          ? `BONKED STALACTITE (${gapsCleared} GAPS)`
          : `CLEARED THE CAVERN! (${gapsCleared} GAPS)`,
      });
    }
  }, renderFlapScene);

  return { destroy };
}
