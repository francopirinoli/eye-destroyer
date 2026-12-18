import { drawPixelText } from '../art/pixelFont';
import { ARCADE_CABINETS, ARCADE_EXCLUSIVE_RELIC_IDS, MAX_TREASURY_DONATION, TREASURY_MILESTONES } from '../content/treasury';
import { SoundEngine } from '../engine/audio';
import {
  clearArcadeTouchBridge,
  setArcadeTouchAction,
  setArcadeTouchMove,
  triggerArcadeTouchRune,
} from '../engine/gamepadNav';
import { clamp } from '../engine/math';
import { SeededRNG } from '../engine/rng';
import { ArcadeGameResult, startArcadeMinigame } from './arcadeMinigames';
import { ARCADE_PRIZES, ArcadePrizeId, FORTUNE_WHEEL_WEDGES, getArcadePrizeStock, getShellGameRoundConfig } from './casino';
import { progression } from './progression';
import { AltarMachine, ArcadeGameId, PlayerState } from './types';

const INK = '#0b0812';

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string): void {
  ctx.fillStyle = col;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Mini 10x10 pixel icon drawn directly onto all 8 Wheel of Black Loch wedges! */
function drawWheelWedgePixelIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, wedgeId: string): void {
  const x = Math.round(cx);
  const y = Math.round(cy);
  px(ctx, x - 5, y - 5, 10, 10, INK);
  px(ctx, x - 4, y - 4, 8, 8, '#171026');
  if (wedgeId === 'teeth_jackpot') {
    // Gleaming Gold Tooth Stack
    px(ctx, x - 2, y - 3, 4, 4, '#ffd54f');
    px(ctx, x - 1, y - 3, 2, 2, '#ffffff');
    px(ctx, x - 2, y + 1, 1, 2, '#d99322');
    px(ctx, x + 1, y + 1, 1, 2, '#d99322');
  } else if (wedgeId === 'ascend_eye') {
    // Ascending Eye + Golden Up-Arrow
    px(ctx, x - 3, y - 1, 6, 4, '#ffaa33');
    px(ctx, x - 2, y, 4, 2, '#ffffff');
    px(ctx, x - 1, y, 2, 2, '#ff4d6d');
    px(ctx, x - 1, y - 4, 2, 2, '#ffe066');
    px(ctx, x - 2, y - 3, 4, 1, '#ffe066');
  } else if (wedgeId === 'bone_bastion') {
    // Ivory Bone Shield + Cyan Astral Pip
    px(ctx, x - 3, y - 3, 6, 5, '#e8dec8');
    px(ctx, x - 2, y + 2, 4, 1, '#cfc2a7');
    px(ctx, x - 1, y + 3, 2, 1, '#a89c84');
    px(ctx, x - 1, y - 2, 2, 3, '#7cd9eb');
    px(ctx, x - 1, y - 2, 1, 1, '#ffffff');
  } else if (wedgeId === 'guild_seal') {
    // Royal Azure & Gold Guild Star Seal
    px(ctx, x - 3, y - 3, 6, 6, '#4a90e2');
    px(ctx, x - 2, y - 2, 4, 4, '#ffe066');
    px(ctx, x - 1, y - 1, 2, 2, '#ffffff');
  } else if (wedgeId === 'mystery_relic') {
    // Glowing Amethyst Relic Orb
    px(ctx, x - 3, y - 2, 6, 4, '#c77dff');
    px(ctx, x - 2, y - 3, 4, 6, '#e2b8ff');
    px(ctx, x - 1, y - 1, 2, 2, '#5ce1ff');
    px(ctx, x, y - 1, 1, 1, '#ffffff');
  } else if (wedgeId === 'scroll_bundle') {
    // Rolled Mint-Gold Parchment Scroll
    px(ctx, x - 3, y - 3, 6, 6, '#e8dec8');
    px(ctx, x - 3, y - 3, 6, 1, '#6ef0d4');
    px(ctx, x - 3, y + 2, 6, 1, '#6ef0d4');
    px(ctx, x - 2, y - 1, 4, 1, '#8c7a62');
    px(ctx, x - 2, y + 1, 3, 1, '#8c7a62');
  } else if (wedgeId === 'feast_platter') {
    // Steaming Underdark Roast Platter (+1 Max Blood Heart Feast!)
    px(ctx, x - 4, y + 1, 8, 2, '#d4a64a');
    px(ctx, x - 3, y - 2, 6, 3, '#c75a2c');
    px(ctx, x - 2, y - 3, 4, 2, '#ffae5c');
    px(ctx, x - 1, y - 2, 2, 1, '#fff2c2');
    px(ctx, x - 3, y - 1, 1, 2, '#f5ebd6');
    px(ctx, x + 2, y - 1, 1, 2, '#f5ebd6');
  } else if (wedgeId === 'house_cut') {
    // Dim clipped coin — House Vig
    px(ctx, x - 2, y - 2, 4, 4, '#8d80a8');
    px(ctx, x - 1, y - 1, 2, 2, '#c8bedb');
    px(ctx, x - 3, y + 2, 6, 1, '#ff7878');
  } else if (wedgeId === 'abyssal_trap') {
    // Red Mimic Skull + Bomb Spark
    px(ctx, x - 3, y - 1, 6, 5, '#c43b52');
    px(ctx, x - 2, y - 2, 4, 6, '#e0526b');
    px(ctx, x - 2, y, 1, 1, '#ffe066');
    px(ctx, x + 1, y, 1, 1, '#ffe066');
    px(ctx, x + 1, y - 3, 2, 2, '#ff7b29');
    px(ctx, x + 2, y - 4, 1, 1, '#ffe066');
  } else {
    // Tax of the Loch (Sticky Teeth Curse)
    px(ctx, x - 2, y - 3, 4, 4, '#c47c3e');
    px(ctx, x - 1, y - 2, 2, 2, '#ffae5c');
    px(ctx, x - 3, y + 1, 6, 2, '#73421e');
    px(ctx, x - 1, y + 2, 2, 1, '#ff4d6d');
  }
}

/** 1. THREE-SKULL SHELL GAME MODAL (Retro 240x160 Pixel-Art Velvet Casino Table with 3-Round Escalation!) */
export function mountShellGameModal(
  dlg: HTMLDialogElement,
  costTeeth: number,
  onClickSfx: () => void,
  onResolve: (won: boolean) => { headline: string; detail: string; color: string },
  onClose: () => void,
  roundNumber = 1,
): () => void {
  const playClick = () => {
    if (typeof onClickSfx === 'function') onClickSfx();
  };
  const CW = 240;
  const CH = 160;
  let destroyed = false;
  let rafId = 0;

  const cfg = getShellGameRoundConfig(roundNumber);
  const slotXs = [54, 120, 186];
  const baseY = 96;
  const pearlSkull = Math.floor(Math.random() * 3);
  const skullSlot = [0, 1, 2];

  type ShellMove =
    | { kind: 'swap'; a: number; b: number }
    | { kind: 'orbit'; dir: 1 | -1 }
    | { kind: 'feint'; a: number; b: number };

  const moves: ShellMove[] = [];
  for (let i = 0; i < cfg.swaps; i++) {
    const r = Math.random();
    if (cfg.allowFeint && i > 1 && i < cfg.swaps - 1 && r < 0.22) {
      const a = Math.floor(Math.random() * 3);
      let b = Math.floor(Math.random() * 3);
      while (b === a) b = Math.floor(Math.random() * 3);
      moves.push({ kind: 'feint', a, b });
    } else if (cfg.allowTripleOrbit && r < 0.45) {
      moves.push({ kind: 'orbit', dir: Math.random() < 0.5 ? 1 : -1 });
    } else {
      const a = Math.floor(Math.random() * 3);
      let b = Math.floor(Math.random() * 3);
      while (b === a) b = Math.floor(Math.random() * 3);
      moves.push({ kind: 'swap', a, b });
    }
  }

  let phase: 'peek' | 'shuffle' | 'pick' | 'reveal' = 'peek';
  let timer = cfg.round === 3 ? 0.92 : cfg.round === 2 ? 1.02 : 1.15;
  let swapIdx = 0;
  let swapProg = 0;
  let hoverSlot = -1;
  let pickedSkull = -1;
  let revealTime = 0;
  let animTime = 0;
  let resultInfo: { headline: string; detail: string; color: string } | null = null;
  let wonGame = false;
  let lastTs = performance.now();
  const dusts: { x: number; y: number; vx: number; vy: number; life: number; col: string }[] = [];

  dlg.innerHTML = `
    <div class="special-modal-shell" style="--sp-col:#6ef0d4">
      <div class="tome-rivet tl"></div><div class="tome-rivet tr"></div>
      <div class="tome-rivet bl"></div><div class="tome-rivet br"></div>
      <header class="sp-head">
        <div>
          <span class="sp-kicker">${cfg.difficultyLabel} · WAGER PAID (${costTeeth}T)</span>
          <h2 id="special-dialog-title">THREE-SKULL SHELL GAME</h2>
        </div>
        <button type="button" class="rpg-close-btn" id="sp-close-x" aria-label="Close">&times;</button>
      </header>
      <div class="sp-canvas-frame">
        <canvas id="shell-canvas" width="${CW}" height="${CH}" class="sp-pixel-canvas"></canvas>
      </div>
      <div id="shell-status" class="sp-status-bar">WATCH THE GLOWING PEARL EYE...</div>
      <div class="sp-pick-row" id="shell-pick-row">
        <button type="button" class="rpg-btn" data-shell-slot="0" disabled>LEFT SKULL [1]</button>
        <button type="button" class="rpg-btn" data-shell-slot="1" disabled>CENTER SKULL [2]</button>
        <button type="button" class="rpg-btn" data-shell-slot="2" disabled>RIGHT SKULL [3]</button>
      </div>
      <footer class="sp-footer">
        <button type="button" class="rpg-btn primary" id="sp-done-btn" style="display:none">COLLECT &amp; LEAVE [ENTER]</button>
      </footer>
    </div>
  `;

  const canvas = dlg.querySelector<HTMLCanvasElement>('#shell-canvas')!;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const statusEl = dlg.querySelector<HTMLElement>('#shell-status')!;
  const pickBtns = Array.from(dlg.querySelectorAll<HTMLButtonElement>('[data-shell-slot]'));
  const doneBtn = dlg.querySelector<HTMLButtonElement>('#sp-done-btn')!;
  const closeX = dlg.querySelector<HTMLButtonElement>('#sp-close-x')!;

  const spawnDust = (x: number, y: number, count: number, col = '#6ef0d4') => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 14 + Math.random() * 44;
      dusts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 8, life: 0.35 + Math.random() * 0.25, col });
    }
  };

  const chooseSlot = (slotIdx: number) => {
    if (phase !== 'pick') return;
    playClick();
    pickedSkull = skullSlot.findIndex((s) => s === slotIdx);
    wonGame = pickedSkull === pearlSkull;
    phase = 'reveal';
    revealTime = 0;
    resultInfo = onResolve(wonGame);
    spawnDust(slotXs[slotIdx], baseY, 16, wonGame ? '#ffe066' : '#ff596c');
    statusEl.innerHTML = `<strong style="color:${resultInfo.color}">${resultInfo.headline}</strong> — ${resultInfo.detail}`;
    pickBtns.forEach((b) => (b.disabled = true));
    doneBtn.style.display = 'inline-flex';
    doneBtn.focus();
  };

  pickBtns.forEach((btn) => {
    btn.addEventListener('click', () => chooseSlot(Number(btn.dataset.shellSlot)));
    btn.addEventListener('mouseenter', () => {
      hoverSlot = Number(btn.dataset.shellSlot);
    });
    btn.addEventListener('mouseleave', () => {
      hoverSlot = -1;
    });
  });

  const onCanvasMove = (e: PointerEvent) => {
    if (phase !== 'pick') {
      hoverSlot = -1;
      return;
    }
    const r = canvas.getBoundingClientRect();
    const cx = ((e.clientX - r.left) / r.width) * CW;
    hoverSlot = cx < 86 ? 0 : cx < 154 ? 1 : 2;
  };
  const onCanvasClick = (e: PointerEvent) => {
    if (phase === 'reveal' && revealTime > 0.45) {
      playClick();
      onClose();
      return;
    }
    if (phase !== 'pick') return;
    const r = canvas.getBoundingClientRect();
    const cx = ((e.clientX - r.left) / r.width) * CW;
    const slotIdx = cx < 86 ? 0 : cx < 154 ? 1 : 2;
    chooseSlot(slotIdx);
  };
  canvas.addEventListener('pointermove', onCanvasMove);
  canvas.addEventListener('pointerdown', onCanvasClick);

  const onKey = (e: KeyboardEvent) => {
    if (!dlg.open || e.repeat) return;
    if (phase === 'pick') {
      if (e.key === '1') chooseSlot(0);
      else if (e.key === '2') chooseSlot(1);
      else if (e.key === '3') chooseSlot(2);
    } else if (phase === 'reveal' && revealTime > 0.4 && (e.code === 'Space' || e.code === 'Enter')) {
      e.preventDefault();
      onClose();
    }
  };
  window.addEventListener('keydown', onKey);
  doneBtn.addEventListener('click', () => {
    playClick();
    onClose();
  });
  closeX.addEventListener('click', () => {
    playClick();
    onClose();
  });

  const drawPixelCandle = (cx: number, cy: number, phaseOff: number) => {
    const fl = Math.floor(animTime * 9 + phaseOff) % 2;
    // Soft warm glow square
    ctx.fillStyle = 'rgba(255, 196, 77, 0.14)';
    ctx.fillRect(cx - 10, cy - 14, 20, 18);
    // Brass candlestick + ivory wax
    px(ctx, cx - 4, cy + 2, 8, 3, INK);
    px(ctx, cx - 3, cy + 2, 6, 2, '#e8b948');
    px(ctx, cx - 2, cy - 5, 4, 7, INK);
    px(ctx, cx - 1, cy - 4, 2, 6, '#f2e8cf');
    // Flickering pixel flame
    px(ctx, cx - 2, cy - 9 - fl, 4, 4, '#ff7b29');
    px(ctx, cx - 1, cy - 8 - fl, 2, 3, '#ffe066');
    px(ctx, cx, cy - 7 - fl, 1, 1, '#ffffff');
  };

  const drawPixelSkull = (x: number, y: number, lift: number, hovered: boolean, isWinner: boolean) => {
    const sx = Math.round(x);
    const sy = Math.round(y - lift);
    // Grounded shadow on velvet felt
    const shW = Math.max(18, Math.round(28 - lift * 0.25));
    px(ctx, sx - Math.floor(shW / 2), y + 12, shW, 4, 'rgba(6, 18, 12, 0.55)');
    px(ctx, sx - Math.floor(shW / 2) + 2, y + 11, shW - 4, 6, 'rgba(6, 18, 12, 0.4)');

    // Hover / selection golden outline glow
    if (hovered) {
      px(ctx, sx - 15, sy - 17, 30, 30, '#ffe066');
    }

    // Sculpted pixel-art catacomb skull (28x28)
    px(ctx, sx - 14, sy - 15, 28, 25, INK);
    px(ctx, sx - 12, sy - 17, 24, 29, INK);
    px(ctx, sx - 10, sy + 9, 20, 4, INK);

    const boneMain = isWinner ? '#fff7d6' : hovered ? '#f7efda' : '#e6dcc5';
    const boneHi = '#ffffff';
    const boneShade = '#b8aa91';

    // Cranium dome + shading
    px(ctx, sx - 13, sy - 14, 26, 19, boneMain);
    px(ctx, sx - 11, sy - 16, 22, 22, boneMain);
    px(ctx, sx - 10, sy - 15, 16, 3, boneHi);
    px(ctx, sx - 12, sy - 12, 3, 12, boneHi);
    px(ctx, sx + 9, sy - 12, 4, 15, boneShade);
    // Forehead crack detail
    px(ctx, sx + 3, sy - 14, 1, 3, boneShade);
    px(ctx, sx + 4, sy - 11, 2, 1, boneShade);
    // Jawbone
    px(ctx, sx - 9, sy + 5, 18, 7, boneMain);
    px(ctx, sx - 9, sy + 10, 18, 2, boneShade);
    // Deep hollow eye sockets + tiny glint
    px(ctx, sx - 9, sy - 6, 6, 7, INK);
    px(ctx, sx + 3, sy - 6, 6, 7, INK);
    if (hovered || isWinner) {
      px(ctx, sx - 7, sy - 4, 2, 2, isWinner ? '#5ce1ff' : '#ffe066');
      px(ctx, sx + 5, sy - 4, 2, 2, isWinner ? '#5ce1ff' : '#ffe066');
    }
    // Nasal cavity
    px(ctx, sx - 2, sy + 1, 4, 4, INK);
    px(ctx, sx - 1, sy, 2, 2, INK);
    // Grinning tooth gaps
    for (let tx = -7; tx <= 5; tx += 4) {
      px(ctx, sx + tx, sy + 7, 2, 5, INK);
    }
    // Gilded forehead band
    px(ctx, sx - 11, sy - 11, 22, 2, '#d4a64a');
    px(ctx, sx - 2, sy - 12, 4, 4, '#ffe066');
    px(ctx, sx - 1, sy - 11, 2, 2, '#ff4d6d');
  };

  const renderLoop = (ts: number) => {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    animTime += dt;

    if (phase === 'peek') {
      timer -= dt;
      if (timer <= 0) {
        phase = 'shuffle';
        swapIdx = 0;
        swapProg = 0;
        statusEl.textContent = 'SHUFFLING SKULLS... KEEP YOUR EYES PEELED!';
      }
    } else if (phase === 'shuffle') {
      swapProg += dt * cfg.swapSpeed;
      if (swapProg >= 1) {
        const mv = moves[swapIdx];
        if (mv.kind === 'swap') {
          const skA = skullSlot.findIndex((s) => s === mv.a);
          const skB = skullSlot.findIndex((s) => s === mv.b);
          skullSlot[skA] = mv.b;
          skullSlot[skB] = mv.a;
          spawnDust(slotXs[mv.a], baseY + 10, 4, '#4fd69c');
          spawnDust(slotXs[mv.b], baseY + 10, 4, '#4fd69c');
        } else if (mv.kind === 'orbit') {
          for (let sk = 0; sk < 3; sk++) {
            skullSlot[sk] = (skullSlot[sk] + mv.dir + 3) % 3;
          }
          for (const sx of slotXs) spawnDust(sx, baseY + 10, 3, '#ffe066');
        } else {
          // Feint: skulls dart toward each other and snap back without swapping!
          spawnDust(slotXs[mv.a], baseY + 10, 3, '#ff8ad8');
          spawnDust(slotXs[mv.b], baseY + 10, 3, '#ff8ad8');
        }
        playClick();
        swapIdx++;
        swapProg = 0;
        if (swapIdx >= moves.length) {
          phase = 'pick';
          statusEl.textContent = 'WHERE IS THE PEARL EYE? CLICK A SKULL OR PRESS [1-3]!';
          pickBtns.forEach((b) => (b.disabled = false));
          pickBtns[1]?.focus();
        }
      }
    } else if (phase === 'reveal') {
      revealTime += dt;
    }

    // 1. Mahogany & Royal Emerald Felt Pixel Casino Table
    px(ctx, 0, 0, CW, CH, '#261414');
    px(ctx, 4, 4, CW - 8, CH - 8, '#542a22');
    px(ctx, 6, 6, CW - 12, CH - 12, '#733b2e');
    // Lush emerald gambling felt
    px(ctx, 11, 11, CW - 22, CH - 22, '#0f4d32');
    px(ctx, 13, 13, CW - 26, CH - 26, '#156b45');
    // Subtle pixel diamond weave across felt
    ctx.fillStyle = '#1b7d52';
    for (let gy = 18; gy < CH - 18; gy += 12) {
      for (let gx = 18 + ((gy / 12) % 2) * 6; gx < CW - 18; gx += 12) {
        ctx.fillRect(gx, gy, 2, 2);
      }
    }
    // Gilded inner table border & brass corner studs
    ctx.strokeStyle = '#e8b948';
    ctx.lineWidth = 1;
    ctx.strokeRect(13.5, 13.5, CW - 27, CH - 27);
    px(ctx, 8, 8, 3, 3, '#ffe066');
    px(ctx, CW - 11, 8, 3, 3, '#ffe066');
    px(ctx, 8, CH - 11, 3, 3, '#ffe066');
    px(ctx, CW - 11, CH - 11, 3, 3, '#ffe066');

    // Decorative flanking brass candles & stacked casino chips!
    drawPixelCandle(24, 28, 0);
    drawPixelCandle(CW - 24, 28, 2.4);
    // Gold chip stacks in bottom corners
    for (const [cx, cy] of [
      [24, 134],
      [33, 137],
      [CW - 26, 135],
    ]) {
      px(ctx, cx - 5, cy - 3, 10, 7, INK);
      px(ctx, cx - 4, cy, 8, 3, '#d99322');
      px(ctx, cx - 4, cy - 2, 8, 3, '#ffd54f');
      px(ctx, cx - 2, cy - 2, 4, 1, '#ffffff');
    }

    // Top banner text inside table
    const headerMsg =
      phase === 'peek'
        ? `ROUND ${cfg.round}/3: TRACK THE PEARL!`
        : phase === 'shuffle'
          ? `SHUFFLING (${Math.min(moves.length, swapIdx + 1)}/${moves.length})...`
          : phase === 'pick'
            ? 'PICK A SKULL [1-3]'
            : wonGame
              ? 'PEARL FOUND!'
              : 'EMPTY SKULL!';
    drawPixelText(
      ctx,
      headerMsg,
      CW / 2,
      20,
      phase === 'reveal' ? (wonGame ? '#ffe066' : '#ff6b78') : '#ffe89c',
      1,
      'center',
    );

    // 2. Compute smooth pixel-snapped skull coordinates (2-way swap, 3-way orbit, or feint!)
    const coords = [0, 1, 2].map((sk) => {
      const curSlot = skullSlot[sk];
      let x = slotXs[curSlot];
      let y = baseY;
      if (phase === 'shuffle' && swapIdx < moves.length) {
        const mv = moves[swapIdx];
        if (mv.kind === 'swap') {
          if (curSlot === mv.a) {
            const t = 0.5 - 0.5 * Math.cos(swapProg * Math.PI);
            x = slotXs[mv.a] + (slotXs[mv.b] - slotXs[mv.a]) * t;
            y = baseY - Math.sin(swapProg * Math.PI) * 24;
          } else if (curSlot === mv.b) {
            const t = 0.5 - 0.5 * Math.cos(swapProg * Math.PI);
            x = slotXs[mv.b] + (slotXs[mv.a] - slotXs[mv.b]) * t;
            y = baseY + Math.sin(swapProg * Math.PI) * 18;
          }
        } else if (mv.kind === 'orbit') {
          const nextSlot = (curSlot + mv.dir + 3) % 3;
          const t = 0.5 - 0.5 * Math.cos(swapProg * Math.PI);
          x = slotXs[curSlot] + (slotXs[nextSlot] - slotXs[curSlot]) * t;
          const arcSign = nextSlot > curSlot ? -1 : 1;
          y = baseY + Math.sin(swapProg * Math.PI) * 20 * arcSign;
        } else if (mv.kind === 'feint') {
          // Dart 42% toward partner then snap straight back!
          const feintT = Math.sin(swapProg * Math.PI) * 0.42;
          if (curSlot === mv.a) {
            x = slotXs[mv.a] + (slotXs[mv.b] - slotXs[mv.a]) * feintT;
            y = baseY - Math.sin(swapProg * Math.PI) * 14;
          } else if (curSlot === mv.b) {
            x = slotXs[mv.b] + (slotXs[mv.a] - slotXs[mv.b]) * feintT;
            y = baseY + Math.sin(swapProg * Math.PI) * 12;
          }
        }
      }
      return { sk, slot: curSlot, x, y };
    });

    // 3. Bioluminescent Pearl Eye resting on velvet beneath pearlSkull!
    if (phase === 'peek' || phase === 'reveal') {
      const pc = coords[pearlSkull];
      const px0 = Math.round(pc.x);
      const py0 = Math.round(pc.y + 6);
      px(ctx, px0 - 8, py0 - 7, 16, 14, 'rgba(92, 225, 255, 0.28)');
      px(ctx, px0 - 6, py0 - 5, 12, 10, INK);
      px(ctx, px0 - 5, py0 - 4, 10, 8, '#38c7f2');
      px(ctx, px0 - 3, py0 - 3, 6, 6, '#9cf5ff');
      px(ctx, px0 - 1, py0 - 2, 2, 4, INK);
      px(ctx, px0 - 3, py0 - 3, 2, 2, '#ffffff');
      const spA = animTime * 5;
      px(ctx, px0 + Math.cos(spA) * 9, py0 + Math.sin(spA) * 5, 2, 2, '#ffe066');
    }

    // 4. Draw the 3 Pixel Skulls sorted back-to-front by Y
    const sorted = [...coords].sort((a, b) => a.y - b.y);
    for (const c of sorted) {
      let lift = 0;
      if (phase === 'peek' && c.sk === pearlSkull) {
        const peekFrac = clamp(timer / 0.35, 0, 1);
        lift = Math.round(24 * Math.min(1, peekFrac));
      } else if (phase === 'reveal' && (c.sk === pearlSkull || c.sk === pickedSkull)) {
        lift = Math.round(26 * clamp(revealTime / 0.25, 0, 1));
      }
      const isHov = phase === 'pick' && hoverSlot === c.slot;
      drawPixelSkull(c.x, c.y, lift, isHov, phase === 'reveal' && c.sk === pearlSkull);

      if (phase === 'pick') {
        const bob = Math.round(Math.sin(animTime * 7 + c.slot) * 1.5);
        drawPixelText(ctx, `[${c.slot + 1}]`, Math.round(c.x), Math.round(c.y + 22), isHov ? '#ffe066' : '#a8e6c8', 1, 'center');
        if (isHov) {
          px(ctx, Math.round(c.x) - 3, Math.round(c.y - 26 + bob), 6, 2, '#ffe066');
          px(ctx, Math.round(c.x) - 2, Math.round(c.y - 24 + bob), 4, 2, '#ffe066');
          px(ctx, Math.round(c.x) - 1, Math.round(c.y - 22 + bob), 2, 2, '#ffffff');
        }
      }
    }

    // 5. Dust & Confetti particles
    for (let i = dusts.length - 1; i >= 0; i--) {
      const d = dusts[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt;
      if (d.life <= 0) {
        dusts.splice(i, 1);
        continue;
      }
      px(ctx, d.x, d.y, 2, 2, d.col);
    }

    // 6. Crisp In-Canvas Result Banner on Reveal!
    if (phase === 'reveal' && resultInfo && revealTime > 0.22) {
      px(ctx, 26, 122, CW - 52, 22, INK);
      px(ctx, 27, 123, CW - 54, 20, '#181029');
      ctx.strokeStyle = wonGame ? '#ffe066' : '#ff596c';
      ctx.strokeRect(27.5, 123.5, CW - 55, 19);
      const cleanHead = resultInfo.headline.toUpperCase().slice(0, 28);
      drawPixelText(ctx, cleanHead, CW / 2, 129, resultInfo.color, 1, 'center');
    }

    rafId = requestAnimationFrame(renderLoop);
  };
  rafId = requestAnimationFrame(renderLoop);

  return () => {
    destroyed = true;
    if (rafId) cancelAnimationFrame(rafId);
    canvas.removeEventListener('pointermove', onCanvasMove);
    canvas.removeEventListener('pointerdown', onCanvasClick);
    window.removeEventListener('keydown', onKey);
  };
}

/** 2. WHEEL OF BLACK LOCH MODAL (Retro 240x180 Pixel-Art Gilded 8-Wedge Casino Wheel!) */
export function mountFortuneWheelModal(
  dlg: HTMLDialogElement,
  costTeeth: number,
  rng: SeededRNG,
  onClickSfx: () => void,
  onResolve: (wedgeIndex: number) => { resultText: string; color: string; label: string },
  onClose: () => void,
): () => void {
  const CW = 240;
  const CH = 180;
  let destroyed = false;
  let rafId = 0;
  let angle = 0;
  let spinVel = 0;
  let state: 'ready' | 'spinning' | 'done' = 'ready';
  let targetWedge = rng.int(0, FORTUNE_WHEEL_WEDGES.length - 1);
  let lastPegBucket = -1;
  let flapperKick = 0;
  let doneTime = 0;
  let animTime = 0;
  let landedRes: { resultText: string; color: string; label: string } | null = null;
  let lastTs = performance.now();

  dlg.innerHTML = `
    <div class="special-modal-shell" style="--sp-col:#ffd54f">
      <div class="tome-rivet tl"></div><div class="tome-rivet tr"></div>
      <div class="tome-rivet bl"></div><div class="tome-rivet br"></div>
      <header class="sp-head">
        <div>
          <span class="sp-kicker">THE GILDED GULLET · HIGH STAKES (${costTeeth}T PAID)</span>
          <h2 id="special-dialog-title">WHEEL OF BLACK LOCH</h2>
        </div>
        <button type="button" class="rpg-close-btn" id="sp-close-x" aria-label="Close">&times;</button>
      </header>
      <div class="sp-wheel-layout">
        <div class="sp-canvas-frame">
          <canvas id="wheel-fortune-canvas" width="${CW}" height="${CH}" class="sp-pixel-canvas"></canvas>
        </div>
        <div class="sp-wheel-legend">
          ${FORTUNE_WHEEL_WEDGES.map(
            (w, idx) => `
            <div class="sp-wedge-row" data-wedge-idx="${idx}" style="border-left-color:${w.color}">
              <strong style="color:${w.color}">${w.label}</strong>
              <span>${w.desc}</span>
            </div>`,
          ).join('')}
        </div>
      </div>
      <div id="wheel-status" class="sp-status-bar">PRESS [SPIN WHEEL] OR [SPACE] TO TEST YOUR FATE!</div>
      <footer class="sp-footer">
        <button type="button" class="rpg-btn primary" id="wheel-spin-btn" autofocus>SPIN WHEEL [SPACE]</button>
        <button type="button" class="rpg-btn primary" id="sp-done-btn" style="display:none">CLAIM &amp; LEAVE [ENTER]</button>
      </footer>
    </div>
  `;

  const canvas = dlg.querySelector<HTMLCanvasElement>('#wheel-fortune-canvas')!;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const statusEl = dlg.querySelector<HTMLElement>('#wheel-status')!;
  const spinBtn = dlg.querySelector<HTMLButtonElement>('#wheel-spin-btn')!;
  const doneBtn = dlg.querySelector<HTMLButtonElement>('#sp-done-btn')!;
  const closeX = dlg.querySelector<HTMLButtonElement>('#sp-close-x')!;
  const legendRows = Array.from(dlg.querySelectorAll<HTMLElement>('[data-wedge-idx]'));

  const startSpin = () => {
    if (state !== 'ready') return;
    onClickSfx();
    state = 'spinning';
    spinBtn.disabled = true;
    closeX.disabled = true;
    targetWedge = rng.int(0, FORTUNE_WHEEL_WEDGES.length - 1);
    spinVel = 15.8 + rng.range(0, 3.6);
    statusEl.textContent = 'THE WHEEL OF BLACK LOCH SPINS...';
  };

  spinBtn.addEventListener('click', startSpin);
  canvas.addEventListener('pointerdown', () => {
    if (state === 'ready') startSpin();
    else if (state === 'done' && doneTime > 0.45) {
      onClickSfx();
      onClose();
    }
  });
  doneBtn.addEventListener('click', () => {
    onClickSfx();
    onClose();
  });
  closeX.addEventListener('click', () => {
    onClickSfx();
    onClose();
  });

  const onKey = (e: KeyboardEvent) => {
    if (!dlg.open || e.repeat) return;
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (state === 'ready') startSpin();
      else if (state === 'done' && doneTime > 0.45) onClose();
    }
  };
  window.addEventListener('keydown', onKey);

  const sliceAngle = (Math.PI * 2) / FORTUNE_WHEEL_WEDGES.length;

  const drawFrame = (ts: number) => {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    animTime += dt;
    flapperKick = Math.max(0, flapperKick - dt * 6);

    const getPointerWedge = () => {
      const pointerRel = ((-Math.PI / 2 - angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      return Math.floor(pointerRel / sliceAngle) % FORTUNE_WHEEL_WEDGES.length;
    };

    if (state === 'spinning') {
      angle = (angle + spinVel * dt) % (Math.PI * 2);
      spinVel *= Math.pow(0.28, dt);

      // Tick brass rim pegs & physically kick the top flapper!
      const pegBucket = Math.floor((angle / (Math.PI * 2)) * 16);
      if (pegBucket !== lastPegBucket) {
        lastPegBucket = pegBucket;
        flapperKick = 1.0;
        onClickSfx();
      }

      if (spinVel < 0.24) {
        state = 'done';
        doneTime = 0;
        closeX.disabled = false;
        targetWedge = getPointerWedge();
        landedRes = onResolve(targetWedge);
        statusEl.innerHTML = `<strong style="color:${landedRes.color}">${landedRes.label}</strong> — ${landedRes.resultText}`;
        spinBtn.style.display = 'none';
        doneBtn.style.display = 'inline-flex';
        doneBtn.focus();
      }
    } else if (state === 'done') {
      doneTime += dt;
    }

    const activeIdx = getPointerWedge();
    legendRows.forEach((row, i) => {
      row.style.background = i === activeIdx ? 'rgba(255, 224, 102, 0.16)' : 'rgba(12, 9, 22, 0.85)';
      row.style.borderColor = i === activeIdx ? '#ffe066' : '#332a4a';
    });

    // 1. Royal Crimson Velvet Stage Backdrop + Marquee Bulbs
    px(ctx, 0, 0, CW, CH, '#1a0a16');
    px(ctx, 4, 4, CW - 8, CH - 8, '#301024');
    // Subtle vertical velvet curtain stripes
    for (let sx = 8; sx < CW - 8; sx += 14) {
      px(ctx, sx, 6, 6, CH - 12, '#3d152e');
    }
    ctx.strokeStyle = '#d4a64a';
    ctx.lineWidth = 1;
    ctx.strokeRect(4.5, 4.5, CW - 9, CH - 9);

    // Animated stage border carnival bulbs
    for (let b = 0; b < 12; b++) {
      const lit = (Math.floor(animTime * 6) + b) % 2 === 0;
      const bx = 12 + b * 20;
      px(ctx, bx, 7, 3, 3, lit ? '#ffe880' : '#734d22');
    }

    // Carved Walnut & Brass Wheel Stand Base
    const cx = CW / 2;
    const cy = 94;
    const r = 68;
    px(ctx, cx - 38, CH - 18, 76, 12, INK);
    px(ctx, cx - 36, CH - 16, 72, 8, '#5e3524');
    px(ctx, cx - 36, CH - 16, 72, 2, '#d4a64a');
    px(ctx, cx - 10, cy + 44, 20, 26, INK);
    px(ctx, cx - 8, cy + 44, 16, 26, '#3b2e4d');

    // 2. Crisp Pixel-Stepped 8-Wedge Fortune Wheel!
    px(ctx, cx - r - 5, cy - r - 5, 0, 0, INK);
    for (let i = 0; i < FORTUNE_WHEEL_WEDGES.length; i++) {
      const w = FORTUNE_WHEEL_WEDGES[i];
      const a0 = angle + i * sliceAngle;
      const a1 = a0 + sliceAngle;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = i === activeIdx && state === 'done' && Math.floor(doneTime * 10) % 2 === 0 ? '#fff5c4' : w.color;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Dark pixel ink outer ring + gilded brass rim
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#e8b948';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
    ctx.stroke();

    // Hand-drawn mini pixel icon inside every wedge!
    for (let i = 0; i < FORTUNE_WHEEL_WEDGES.length; i++) {
      const w = FORTUNE_WHEEL_WEDGES[i];
      const midA = angle + (i + 0.5) * sliceAngle;
      const ix = cx + Math.cos(midA) * (r * 0.65);
      const iy = cy + Math.sin(midA) * (r * 0.65);
      drawWheelWedgePixelIcon(ctx, ix, iy, w.id);
    }

    // 16 gleaming brass perimeter pegs around the wheel rim!
    for (let p = 0; p < 16; p++) {
      const pa = angle + (p / 16) * Math.PI * 2;
      const px0 = Math.round(cx + Math.cos(pa) * (r + 1));
      const py0 = Math.round(cy + Math.sin(pa) * (r + 1));
      px(ctx, px0 - 2, py0 - 2, 4, 4, INK);
      px(ctx, px0 - 1, py0 - 1, 2, 2, '#fff5b8');
    }

    // Ornate Beholder-Eye Center Hub!
    px(ctx, cx - 14, cy - 14, 28, 28, INK);
    px(ctx, cx - 12, cy - 12, 24, 24, '#e8b948');
    px(ctx, cx - 10, cy - 10, 20, 20, '#2a1c42');
    px(ctx, cx - 6, cy - 5, 12, 10, '#f5f0e6');
    px(ctx, cx - 3, cy - 3, 6, 6, '#ff4d6d');
    px(ctx, cx - 1, cy - 2, 2, 4, INK);
    px(ctx, cx - 4, cy - 4, 2, 2, '#ffffff');

    // Physically kicking Top Brass & Crimson Flapper Pointer!
    const kickX = Math.round(flapperKick * 5);
    px(ctx, cx - 6, 13, 12, 7, INK);
    px(ctx, cx - 5, 14, 10, 5, '#e8b948');
    px(ctx, cx - 4 + kickX, 19, 8, 5, INK);
    px(ctx, cx - 3 + kickX, 20, 6, 4, '#ff4d6d');
    px(ctx, cx - 2 + kickX, 24, 4, 5, INK);
    px(ctx, cx - 1 + kickX, 24, 2, 4, '#ffffff');

    // Celebratory In-Canvas Result Plaque when landed!
    if (state === 'done' && landedRes) {
      const shortPay = (FORTUNE_WHEEL_WEDGES[targetWedge]?.shortLabel ?? landedRes.label).toUpperCase();
      px(ctx, 18, CH - 34, CW - 36, 24, INK);
      px(ctx, 19, CH - 33, CW - 38, 22, '#160f26');
      ctx.strokeStyle = landedRes.color;
      ctx.strokeRect(19.5, CH - 32.5, CW - 39, 21);
      drawPixelText(ctx, landedRes.label.toUpperCase(), CW / 2, CH - 29, landedRes.color, 1, 'center');
      drawPixelText(ctx, `REWARD: ${shortPay}`, CW / 2, CH - 19, '#f2e8cf', 1, 'center');
    }

    rafId = requestAnimationFrame(drawFrame);
  };
  rafId = requestAnimationFrame(drawFrame);

  return () => {
    destroyed = true;
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKey);
  };
}

/** 3. SUNKEN ARCADE CRT CABINET MODAL (Hosts any of the 6 retro 240x160 pixel-art minigames!) */
export function mountArcadeCabinetModal(
  dlg: HTMLDialogElement,
  gameId: ArcadeGameId,
  sound: SoundEngine,
  onComplete: (result: ArcadeGameResult) => { ticketsAwarded: number; rank: string; chuteBonusText: string | null } | void,
  onClose: () => void,
  replayOptions?: {
    costTeeth: number;
    playsLeft?: () => number;
    canAffordReplay: () => boolean;
    onPayReplay: () => boolean;
    showTouchControls?: boolean;
  },
): () => void {
  const info = ARCADE_CABINETS[gameId];
  let session: { destroy: () => void } | null = null;
  let finishedAt = 0;
  let lastResult: ArcadeGameResult | null = null;
  clearArcadeTouchBridge();

  const showTouchDeck =
    Boolean(replayOptions?.showTouchControls) ||
    (typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches);

  const touchDeckHtml = showTouchDeck
    ? gameId === 'drow_runes'
      ? `
        <div class="arc-touch-deck rune-pads" aria-label="Touch Rune Pads">
          <button type="button" class="arc-touch-btn rune-0" data-arc-rune="0">RUNE I</button>
          <button type="button" class="arc-touch-btn rune-1" data-arc-rune="1">RUNE II</button>
          <button type="button" class="arc-touch-btn rune-2" data-arc-rune="2">RUNE III</button>
          <button type="button" class="arc-touch-btn rune-3" data-arc-rune="3">RUNE IV</button>
        </div>`
      : `
        <div class="arc-touch-deck" aria-label="Touch Arcade Controls">
          <div class="arc-dpad">
            <button type="button" class="arc-touch-btn d-up" data-arc-dir="up" aria-label="Up">&#9650;</button>
            <button type="button" class="arc-touch-btn d-left" data-arc-dir="left" aria-label="Left">&#9664;</button>
            <button type="button" class="arc-touch-btn d-right" data-arc-dir="right" aria-label="Right">&#9654;</button>
            <button type="button" class="arc-touch-btn d-down" data-arc-dir="down" aria-label="Down">&#9660;</button>
          </div>
          <button type="button" class="arc-touch-btn arc-action-btn" id="arc-touch-action">ACTION / FIRE</button>
        </div>`
    : '';

  dlg.innerHTML = `
    <div class="special-modal-shell arcade-crt-shell" style="--sp-col:${info.accentColor}">
      <div class="tome-rivet tl"></div><div class="tome-rivet tr"></div>
      <div class="tome-rivet bl"></div><div class="tome-rivet br"></div>
      <header class="sp-head">
        <div>
          <span class="sp-kicker">THE SUNKEN ARCADE · ${info.genre} · ${info.maxTicketsHint}</span>
          <h2 id="special-dialog-title">${info.title}</h2>
        </div>
        <button type="button" class="rpg-close-btn" id="sp-close-x" aria-label="Quit Cabinet">&times;</button>
      </header>
      <div class="arcade-led-strip">
        <span id="arc-timer">TIME: --</span>
        <span id="arc-score">SCORE: 0</span>
        <span id="arc-tickets" class="arc-tix-pill">TICKETS: 0</span>
      </div>
      <div class="arcade-crt-bezel">
        <canvas id="arcade-crt-canvas" width="240" height="160" class="arcade-crt-canvas"></canvas>
      </div>
      ${touchDeckHtml}
      <div id="arc-status" class="sp-status-bar">${info.howToPlay}</div>
      <footer class="sp-footer">
        <span class="arc-controls-hint">CONTROLS: <strong>${info.controlsHint}</strong></span>
        <div style="display:flex;gap:8px;align-items:center;">
          <button type="button" class="rpg-btn" id="arc-replay-btn" style="display:none">PLAY AGAIN (${replayOptions?.costTeeth ?? 8}T)</button>
          <button type="button" class="rpg-btn primary" id="arc-collect-btn" style="display:none">COLLECT TICKETS [ENTER]</button>
        </div>
      </footer>
    </div>
  `;

  const canvas = dlg.querySelector<HTMLCanvasElement>('#arcade-crt-canvas')!;
  const timerEl = dlg.querySelector<HTMLElement>('#arc-timer')!;
  const scoreEl = dlg.querySelector<HTMLElement>('#arc-score')!;
  const tixEl = dlg.querySelector<HTMLElement>('#arc-tickets')!;
  const statusEl = dlg.querySelector<HTMLElement>('#arc-status')!;
  const collectBtn = dlg.querySelector<HTMLButtonElement>('#arc-collect-btn')!;
  const replayBtn = dlg.querySelector<HTMLButtonElement>('#arc-replay-btn')!;
  const closeX = dlg.querySelector<HTMLButtonElement>('#sp-close-x')!;

  const launchRound = () => {
    if (session) {
      session.destroy();
      session = null;
    }
    lastResult = null;
    finishedAt = 0;
    collectBtn.style.display = 'none';
    replayBtn.style.display = 'none';
    tixEl.textContent = 'TICKETS: 0';
    statusEl.textContent = info.howToPlay;

    let resultAwarded = false;
    session = startArcadeMinigame(gameId, canvas, sound, {
      onHudUpdate: (hud) => {
        timerEl.textContent = hud.timerText;
        scoreEl.textContent = hud.scoreText;
        tixEl.textContent = `TICKETS: ${hud.tickets}`;
        statusEl.textContent = hud.statusText;
      },
      onFinish: (res) => {
        lastResult = res;
        finishedAt = performance.now();
        let awardInfo: { ticketsAwarded: number; rank: string; chuteBonusText: string | null } | undefined = undefined;
        if (!resultAwarded) {
          resultAwarded = true;
          awardInfo = onComplete(res) ?? undefined;
        }
        const tix = awardInfo ? awardInfo.ticketsAwarded : res.ticketsEarned;
        const rankPrefix = awardInfo ? `[${awardInfo.rank}] ` : '';
        const chuteNote = awardInfo?.chuteBonusText ? ` · ${awardInfo.chuteBonusText}` : '';
        tixEl.textContent = `EARNED: +${tix} TIX${awardInfo ? ` (${awardInfo.rank})` : ''}!`;
        statusEl.innerHTML = `<strong style="color:${res.won ? '#ffe066' : info.accentColor}">${rankPrefix}${res.summary}${chuteNote}</strong>`;
        collectBtn.textContent = `COLLECT +${tix} TIX [ENTER]`;
        collectBtn.style.display = 'inline-flex';
        const remPlays = replayOptions?.playsLeft ? replayOptions.playsLeft() : 1;
        if (replayOptions && remPlays > 0 && replayOptions.canAffordReplay()) {
          replayBtn.textContent = `PLAY AGAIN (${replayOptions.costTeeth}T · ${remPlays} LEFT)`;
          replayBtn.style.display = 'inline-flex';
        }
      },
    });
  };

  launchRound();

  const canDismissResult = () => Boolean(lastResult) && performance.now() - finishedAt >= 620;

  const onKey = (e: KeyboardEvent) => {
    if (!dlg.open || e.repeat) return;
    if (canDismissResult() && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault();
      sound.playUiClick();
      onClose();
    }
  };
  window.addEventListener('keydown', onKey);

  canvas.addEventListener('pointerdown', () => {
    if (canDismissResult()) {
      sound.playUiClick();
      onClose();
    }
  });
  collectBtn.addEventListener('click', () => {
    sound.playUiClick();
    onClose();
  });
  replayBtn.addEventListener('click', () => {
    if (!replayOptions || !replayOptions.onPayReplay()) return;
    sound.playUiClick();
    launchRound();
  });
  closeX.addEventListener('click', () => {
    sound.playUiClick();
    onClose();
  });

  // Wire Touch Arcade Deck controls (4-way D-Pad / Rune Pads / Action button -> GamepadArcadeReader bridge!)
  if (showTouchDeck) {
    const heldDirs = new Set<string>();
    const syncDir = () => {
      const mx = (heldDirs.has('right') ? 1 : 0) - (heldDirs.has('left') ? 1 : 0);
      const my = (heldDirs.has('down') ? 1 : 0) - (heldDirs.has('up') ? 1 : 0);
      setArcadeTouchMove(mx, my);
    };
    dlg.querySelectorAll<HTMLButtonElement>('[data-arc-dir]').forEach((btn) => {
      const dir = btn.dataset.arcDir ?? '';
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        heldDirs.add(dir);
        btn.classList.add('is-pressed');
        syncDir();
      });
      const release = () => {
        heldDirs.delete(dir);
        btn.classList.remove('is-pressed');
        syncDir();
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
    });

    const actBtn = dlg.querySelector<HTMLButtonElement>('#arc-touch-action');
    if (actBtn) {
      actBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        actBtn.classList.add('is-pressed');
        setArcadeTouchAction(true);
      });
      const releaseAct = () => {
        actBtn.classList.remove('is-pressed');
        setArcadeTouchAction(false);
      };
      actBtn.addEventListener('pointerup', releaseAct);
      actBtn.addEventListener('pointercancel', releaseAct);
      actBtn.addEventListener('pointerleave', releaseAct);
    }

    dlg.querySelectorAll<HTMLButtonElement>('[data-arc-rune]').forEach((btn) => {
      const idx = Number(btn.dataset.arcRune);
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.classList.add('is-pressed');
        if (Number.isInteger(idx)) triggerArcadeTouchRune(idx);
      });
      const rel = () => btn.classList.remove('is-pressed');
      btn.addEventListener('pointerup', rel);
      btn.addEventListener('pointercancel', rel);
      btn.addEventListener('pointerleave', rel);
    });
  }

  return () => {
    clearArcadeTouchBridge();
    if (session) session.destroy();
    window.removeEventListener('keydown', onKey);
  };
}

/** 4. TINK'S ARCADE PRIZE COUNTER MODAL */
export function mountPrizeCounterModal(
  dlg: HTMLDialogElement,
  player: PlayerState,
  onClickSfx: () => void,
  onRedeem: (prizeId: ArcadePrizeId) => { ok: boolean; message: string; color: string },
  onClose: () => void,
  machine?: AltarMachine,
): () => void {
  let feedback = 'Trade Sunken Arcade Tickets for supplies, Forged Guild Seals, or Exclusive Arcade Relics!';
  let feedbackCol = '#cfe8e3';

  const render = () => {
    const tix = player.arcadeTickets ?? 0;
    const allArcadeRelicsOwned = ARCADE_EXCLUSIVE_RELIC_IDS.every((id) => player.relicIds.includes(id));
    dlg.innerHTML = `
      <div class="special-modal-shell" style="--sp-col:#ffe066">
        <div class="tome-rivet tl"></div><div class="tome-rivet tr"></div>
        <div class="tome-rivet bl"></div><div class="tome-rivet br"></div>
        <header class="sp-head">
          <div>
            <span class="sp-kicker">OLD TINK-SPINDLE'S PRIZE BOOTH</span>
            <h2 id="special-dialog-title">SUNKEN ARCADE PRIZE COUNTER</h2>
          </div>
          <div class="sp-balance-pill">YOUR TICKETS: <strong>${tix}</strong></div>
        </header>
        <div class="sp-prize-grid">
          ${ARCADE_PRIZES.map((pr) => {
            const stock = getArcadePrizeStock(machine, pr.id);
            const relicsExhausted = pr.id === 'arcade_relic' && allArcadeRelicsOwned;
            const soldOut = stock <= 0 || relicsExhausted;
            const canBuy = !soldOut && tix >= pr.costTickets;
            const badgeText = relicsExhausted
              ? 'ALL 4 OWNED'
              : stock <= 0
                ? 'SOLD OUT'
                : `${pr.costTickets} TIX · ${stock} LEFT`;
            return `
              <button
                type="button"
                class="sp-prize-card ${canBuy ? '' : 'disabled'}"
                data-prize-id="${pr.id}"
                style="--card-col:${pr.color}"
                ${canBuy ? '' : 'disabled'}
              >
                <div class="sp-prize-top">
                  <strong style="color:${pr.color}">${pr.name}</strong>
                  <span class="sp-cost-pill">${badgeText}</span>
                </div>
                <p>${pr.desc}</p>
              </button>`;
          }).join('')}
        </div>
        <div class="sp-status-bar" style="color:${feedbackCol}">${feedback}</div>
        <footer class="sp-footer">
          <button type="button" class="rpg-btn" id="sp-leave-btn" autofocus>BACK TO ARCADE [ESC]</button>
        </footer>
      </div>
    `;

    dlg.querySelectorAll<HTMLButtonElement>('[data-prize-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onClickSfx();
        const res = onRedeem(btn.dataset.prizeId as ArcadePrizeId);
        feedback = res.message;
        feedbackCol = res.color;
        render();
      });
    });

    dlg.querySelector<HTMLButtonElement>('#sp-leave-btn')?.addEventListener('click', () => {
      onClickSfx();
      onClose();
    });
  };

  render();
  return () => {};
}

/** 5. SPIRE TREASURY DONATION COFFER MODAL (Persistent Cross-Run 0..999T Vault!) */
export function mountDonationCofferModal(
  dlg: HTMLDialogElement,
  player: PlayerState,
  machine: AltarMachine,
  onClickSfx: () => void,
  onDeposit: (amount: number) => { ok: boolean; message: string; jammedNow: boolean },
  onClose: () => void,
): () => void {
  let feedback = 'Bank spare Gold Teeth across runs to permanently upgrade Black Loch Shops & unlock Spire relics!';

  const render = () => {
    const banked = progression.getTreasuryDonated();
    const pct = Math.min(100, (banked / MAX_TREASURY_DONATION) * 100);
    const isFull = banked >= MAX_TREASURY_DONATION;
    const isJammed = Boolean(machine.jammed);

    dlg.innerHTML = `
      <div class="special-modal-shell" style="--sp-col:#ffe066">
        <div class="tome-rivet tl"></div><div class="tome-rivet tr"></div>
        <div class="tome-rivet bl"></div><div class="tome-rivet br"></div>
        <header class="sp-head">
          <div>
            <span class="sp-kicker">THE HANGING SPIRE PERMANENT VAULT</span>
            <h2 id="special-dialog-title">SPIRE TREASURY COFFER</h2>
          </div>
          <div class="sp-balance-pill">CARRIED: <strong>${player.teeth}T</strong></div>
        </header>

        <div class="treasury-meter-box">
          <div class="treasury-meter-head">
            <span>PERSISTENT VAULT LEDGER</span>
            <strong>${banked} / ${MAX_TREASURY_DONATION} TEETH</strong>
          </div>
          <div class="treasury-progress-track">
            <div class="treasury-progress-fill" style="width:${pct.toFixed(1)}%"></div>
          </div>
        </div>

        <div class="treasury-milestone-grid">
          ${TREASURY_MILESTONES.map((m) => {
            const done = banked >= m.threshold;
            return `
              <div class="treasury-m-card ${done ? 'unlocked' : ''}" style="--m-col:${m.color}">
                <div class="treasury-m-top">
                  <strong style="color:${done ? m.color : '#8b80a3'}">${m.threshold}T · ${m.name}</strong>
                  <span class="treasury-m-badge">${done ? 'UNLOCKED' : 'LOCKED'}</span>
                </div>
                <p>${m.shortDesc}</p>
              </div>`;
          }).join('')}
        </div>

        <div class="sp-status-bar">${feedback}</div>

        <footer class="sp-footer">
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${
              isFull
                ? `<button type="button" class="rpg-btn primary" id="dep-5" ${!isJammed ? '' : 'disabled'}>${isJammed ? 'BLESSING CLAIMED THIS TIER' : 'CLAIM FREE ASTRAL HEART'}</button>`
                : `
                  <button type="button" class="rpg-btn primary" id="dep-1" ${!isJammed && player.teeth >= 1 ? '' : 'disabled'}>DEPOSIT 1T</button>
                  <button type="button" class="rpg-btn primary" id="dep-5" ${!isJammed && player.teeth >= 5 ? '' : 'disabled'}>DEPOSIT 5T</button>
                  <button type="button" class="rpg-btn primary" id="dep-15" ${!isJammed && player.teeth >= 15 ? '' : 'disabled'}>DEPOSIT 15T</button>
                `
            }
          </div>
          <button type="button" class="rpg-btn" id="sp-leave-btn" autofocus>CLOSE VAULT [ESC]</button>
        </footer>
      </div>
    `;

    for (const [id, amt] of [
      ['#dep-1', 1],
      ['#dep-5', 5],
      ['#dep-15', 15],
    ] as const) {
      dlg.querySelector<HTMLButtonElement>(id)?.addEventListener('click', () => {
        onClickSfx();
        const res = onDeposit(amt);
        feedback = res.message;
        render();
      });
    }

    dlg.querySelector<HTMLButtonElement>('#sp-leave-btn')?.addEventListener('click', () => {
      onClickSfx();
      onClose();
    });
  };

  render();
  return () => {};
}
