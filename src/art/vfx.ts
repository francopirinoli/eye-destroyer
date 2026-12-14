import { CENTRAL_LENSES, EYE_DEFINITIONS } from '../content/eyes';
import { clamp, lerp } from '../engine/math';
import {
  BeamEffect,
  Enemy,
  PlayerState,
  Projectile,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  TILE_SIZE,
} from '../game/types';

const INK = '#0b0812';

function drawPixelDisc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  const ir = Math.round(r);
  ctx.fillStyle = color;
  if (ir <= 1) {
    ctx.fillRect(ix, iy, 2, 2);
    return;
  }
  for (let dy = -ir; dy <= ir; dy++) {
    const span = Math.floor(Math.sqrt(ir * ir - dy * dy + 0.25));
    ctx.fillRect(ix - span, iy + dy, span * 2 + 1, 1);
  }
}

export function drawStylizedProjectile(
  ctx: CanvasRenderingContext2D,
  pr: Projectile,
  time: number,
  hostileOutlines = true,
): void {
  let drawY = pr.y;
  if (pr.lobArc) {
    const t = clamp(pr.lobArc.elapsed / pr.lobArc.duration, 0, 1);
    const arcH = Math.sin(t * Math.PI) * pr.lobArc.peakHeight;
    // Crisp pulsing crimson ground landing danger ring for enemy parabolic lobs (Volatile Flasks & Acid Belches!)
    if (!pr.fromPlayer) {
      const tx = Math.round(pr.lobArc.targetX);
      const ty = Math.round(pr.lobArc.targetY);
      const blink = Math.floor(time * 18) % 2 === 0;
      ctx.save();
      if (hostileOutlines) {
        ctx.fillStyle = 'rgba(255, 41, 69, 0.14)';
        ctx.beginPath();
        ctx.arc(tx, ty, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = blink ? '#ff2945' : '#ff8fa0';
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.72 + t * 0.25;
        ctx.beginPath();
        ctx.arc(tx, ty, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#fff0f2';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(tx, ty, Math.max(3, Math.round(20 * t)), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.55 + t * 0.35;
        ctx.beginPath();
        ctx.arc(tx, ty, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = pr.coreColor;
        ctx.beginPath();
        ctx.arc(tx, ty, Math.max(3, Math.round(20 * t)), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    // Ground shadow beneath arcing flask/globule
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(Math.round(pr.x - 4), Math.round(pr.y - 1), 8, 3);
    drawY -= arcH;
  }

  const x = Math.round(pr.x);
  const y = Math.round(drawY);
  const ang = Math.atan2(pr.vy, pr.vx);

  // Enemy Magic Bullets & Lobbed Volatile Alchemy Flasks: unmistakable high-contrast hostile threat silhouettes!
  if (!pr.fromPlayer) {
    const pulse = Math.floor(time * 16 + pr.id) % 2 === 0;
    const dangerRim = pulse ? '#ff2945' : '#ff7a8f';
    if (pr.lobArc?.poolKind) {
      // Spinning glowing alchemy glass flask with pulsing crimson danger halo!
      if (hostileOutlines) {
        drawPixelDisc(ctx, x, y, 6, dangerRim);
      }
      ctx.fillStyle = INK;
      ctx.fillRect(x - 2, y - 6, 4, 3);
      drawPixelDisc(ctx, x, y, 5, INK);
      drawPixelDisc(ctx, x, y, 4, pr.color);
      ctx.fillStyle = '#dba06b';
      ctx.fillRect(x - 1, y - 5, 2, 2);
      ctx.fillStyle = pr.coreColor;
      ctx.fillRect(x - 2, y - 1, 3, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 2, y - 1, 1, 1);
      return;
    }
    const r = Math.max(3, Math.round(pr.radius));
    const isHeavy = pr.damage >= 2;
    if (isHeavy) {
      // Full-Heart Heavy Boss Orb: unmistakable pulsing crimson-gold outer warning ring!
      ctx.save();
      ctx.strokeStyle = pulse ? '#ffe066' : '#ff2945';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, r + 3.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (pr.timeFreeze && pr.timeFreeze.phase === 'paused') {
      // Chronomancer paused time-freeze bolt: pulsing golden-crimson clock-ring halo before snapping!
      ctx.save();
      ctx.strokeStyle = Math.floor(time * 22) % 2 === 0 ? '#ffffff' : '#ffe382';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, r + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (hostileOutlines) {
      // Universal Hostile Signature: 1px pulsing crimson rim -> 1px dark ink separator -> biome color -> white-hot core!
      drawPixelDisc(ctx, x, y, r + 1, dangerRim);
      drawPixelDisc(ctx, x, y, r, INK);
      drawPixelDisc(ctx, x, y, Math.max(2, r - 1), pr.color);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 1, y - 1, pulse ? 3 : 2, pulse ? 3 : 2);
    } else {
      drawPixelDisc(ctx, x, y, r + 1, INK);
      drawPixelDisc(ctx, x, y, r, pr.color);
      ctx.fillStyle = pr.coreColor;
      ctx.fillRect(x - 1, y - 1, pulse ? 3 : 2, pulse ? 3 : 2);
      if (pulse) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return;
  }

  // Player Eye Ray Projectiles — distinct pixel silhouettes!
  if (pr.eyeId === 'rime') {
    // Oriented faceted crystalline ice spear!
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const px = -dy;
    const py = dx;
    const tipX = Math.round(x + dx * 6);
    const tipY = Math.round(y + dy * 6);
    const tailX = Math.round(x - dx * 5);
    const tailY = Math.round(y - dy * 5);

    ctx.fillStyle = INK;
    ctx.fillRect(tipX - 2, tipY - 2, 4, 4);
    ctx.fillRect(x - 3, y - 3, 6, 6);
    ctx.fillRect(tailX - 2, tailY - 2, 4, 4);

    ctx.fillStyle = pr.color;
    ctx.fillRect(tipX - 1, tipY - 1, 2, 2);
    ctx.fillRect(x - 2, y - 2, 4, 4);
    ctx.fillRect(Math.round(x + px * 2), Math.round(y + py * 2), 2, 2);
    ctx.fillRect(Math.round(x - px * 2), Math.round(y - py * 2), 2, 2);
    ctx.fillRect(tailX - 1, tailY - 1, 2, 2);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(tipX, tipY, 1, 1);
    ctx.fillRect(x - 1, y - 1, 2, 2);
    return;
  }

  if (pr.eyeId === 'bile') {
    // Bubbling emerald venom globule with trailing droplets
    const wobble = Math.sin(time * 18 + pr.id) > 0 ? 1 : 0;
    drawPixelDisc(ctx, x, y, 5 + wobble * 0.5, INK);
    drawPixelDisc(ctx, x, y, 4, '#2ea846');
    ctx.fillStyle = '#8cff66';
    ctx.fillRect(x - 2, y - 2, 3, 2);
    ctx.fillStyle = '#e8ffd4';
    ctx.fillRect(x - 2, y - 2, 1, 1);
    ctx.fillStyle = '#4de05e';
    ctx.fillRect(x + 3, y + 3, 2, 2);
    return;
  }

  if (pr.eyeId === 'ossuary') {
    // Ghostly pale bone-shard / mini skull wisp!
    drawPixelDisc(ctx, x, y, 4.5, INK);
    ctx.fillStyle = '#d6ccb8';
    ctx.fillRect(x - 3, y - 3, 6, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 2, y - 3, 4, 2);
    // Tiny dark skull eyes
    ctx.fillStyle = INK;
    ctx.fillRect(x - 2, y - 1, 1, 2);
    ctx.fillRect(x + 1, y - 1, 1, 2);
    // Trailing necrotic tail
    const tx = Math.round(x - Math.cos(ang) * 5);
    const ty = Math.round(y - Math.sin(ang) * 5);
    ctx.fillStyle = '#a39987';
    ctx.fillRect(tx - 1, ty - 1, 3, 3);
    return;
  }

  if (pr.eyeId === 'sovereign') {
    // Curved golden telekinetic shock-crescent wave!
    const r = Math.round(pr.radius);
    ctx.save();
    for (let i = -3; i <= 3; i++) {
      const a = ang + i * 0.24;
      const sx = Math.round(x + Math.cos(a) * r);
      const sy = Math.round(y + Math.sin(a) * r);
      ctx.fillStyle = INK;
      ctx.fillRect(sx - 2, sy - 2, 5, 5);
    }
    for (let i = -3; i <= 3; i++) {
      const a = ang + i * 0.24;
      const sx = Math.round(x + Math.cos(a) * r);
      const sy = Math.round(y + Math.sin(a) * r);
      ctx.fillStyle = Math.abs(i) <= 1 ? '#fff6bd' : '#e8b948';
      ctx.fillRect(sx - 1, sy - 1, 3, 3);
    }
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'enthrall') {
    // Pulsing hypnotic rose-magenta ring wave!
    const r = Math.round(pr.radius + Math.sin(time * 22 + pr.id) * 1.2);
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ff6ec7';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(2, r - 2), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'hive' || pr.isGazerSummon) {
    // Fierce fluttering mini pixel Gazer eyeball familiar!
    const flutter = Math.sin(time * 24 + pr.id) > 0 ? 1 : -1;
    // Tiny waving rear eye-tendrils
    ctx.fillStyle = INK;
    ctx.fillRect(x - 6, y - 2 + flutter, 3, 2);
    ctx.fillRect(x - 6, y + 1 - flutter, 3, 2);
    ctx.fillStyle = '#5c9129';
    ctx.fillRect(x - 5, y - 1 + flutter, 2, 1);
    ctx.fillRect(x - 5, y + 1 - flutter, 2, 1);
    // Mini eyeball sphere
    drawPixelDisc(ctx, x, y, 4.5, INK);
    drawPixelDisc(ctx, x, y, 3.5, pr.color);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y - 1, 3, 3);
    ctx.fillStyle = INK;
    ctx.fillRect(x + Math.round(Math.cos(ang)), y + Math.round(Math.sin(ang)), 1, 2);
    return;
  }

  if (pr.eyeId === 'mirror') {
    // Razor-sharp silver-cyan ricochet prism laser dart!
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const x0 = Math.round(x - dx * 8);
    const y0 = Math.round(y - dy * 8);
    const x1 = Math.round(x + dx * 6);
    const y1 = Math.round(y + dy * 6);
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = '#70e8ff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'nova') {
    // Blazing spinning solar saw-chakram boomerang!
    const r = Math.max(5, Math.round(pr.radius));
    const spin = pr.boomerang ? pr.boomerang.spinAngle : time * 18;
    ctx.save();
    // 4 spinning razor corona teeth
    for (let i = 0; i < 4; i++) {
      const a = spin + (i * Math.PI) / 2;
      const sx = Math.round(x + Math.cos(a) * (r + 1));
      const sy = Math.round(y + Math.sin(a) * (r + 1));
      ctx.fillStyle = INK;
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
      ctx.fillStyle = '#ffe570';
      ctx.fillRect(sx - 1, sy - 1, 2, 2);
    }
    // Blazing chakram ring + hollow dark center
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r - 1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = pr.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#fff8cc';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'gravity') {
    // Swirling dark black-hole singularity with orbiting accretion sparks!
    const r = Math.max(5, Math.round(pr.radius));
    const supercharged = Boolean(pr.gravityWell?.supercharged);
    ctx.save();
    // Faint gravitational distortion halo
    ctx.globalAlpha = supercharged ? 0.45 : 0.25;
    ctx.strokeStyle = supercharged ? '#e085ff' : '#8b7dff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r + 6 + Math.sin(time * 12) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Violet accretion rim + pitch-black void core
    drawPixelDisc(ctx, x, y, r + 1, supercharged ? '#e394ff' : '#7a6bff');
    drawPixelDisc(ctx, x, y, Math.max(3, r - 1), '#080412');
    // 3 orbiting luminous accretion motes
    for (let i = 0; i < 3; i++) {
      const a = time * 8 + (i * Math.PI * 2) / 3;
      const ox = Math.round(x + Math.cos(a) * (r + 3));
      const oy = Math.round(y + Math.sin(a) * (r + 2));
      ctx.fillStyle = i === 0 ? '#ffffff' : '#d8c7ff';
      ctx.fillRect(ox, oy, 2, 2);
    }
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'thorn') {
    // Razor crimson-tipped emerald briar needle!
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const tipX = Math.round(x + dx * 5);
    const tipY = Math.round(y + dy * 5);
    const tailX = Math.round(x - dx * 4);
    const tailY = Math.round(y - dy * 4);
    ctx.fillStyle = INK;
    ctx.fillRect(tipX - 2, tipY - 2, 4, 4);
    ctx.fillRect(x - 2, y - 2, 5, 5);
    ctx.fillRect(tailX - 1, tailY - 1, 3, 3);
    ctx.fillStyle = '#4ec746';
    ctx.fillRect(x - 1, y - 1, 3, 3);
    ctx.fillRect(tailX, tailY, 2, 2);
    ctx.fillStyle = '#ff6b84';
    ctx.fillRect(tipX - 1, tipY - 1, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(tipX, tipY, 1, 1);
    return;
  }

  if (pr.eyeId === 'mortar') {
    // Blazing volcanic magma artillery shell with smoke-ember tail!
    const r = Math.max(4, Math.round(pr.radius));
    const tx = Math.round(x - Math.cos(ang) * 6);
    const ty = Math.round(y - Math.sin(ang) * 6);
    drawPixelDisc(ctx, tx, ty, 2.5, '#ff8833');
    drawPixelDisc(ctx, x, y, r + 1, INK);
    drawPixelDisc(ctx, x, y, r, '#47221d');
    drawPixelDisc(ctx, x, y, Math.max(2, r - 2), '#ff5e24');
    ctx.fillStyle = '#fff29e';
    ctx.fillRect(x - 1, y - 1, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, 1, 1);
    return;
  }

  if (pr.eyeId === 'chronos') {
    // Glowing clockwork turquoise-gold stasis dial pulse!
    const r = Math.max(4, Math.round(pr.radius));
    ctx.save();
    drawPixelDisc(ctx, x, y, r + 1, INK);
    drawPixelDisc(ctx, x, y, r, '#2ea89c');
    drawPixelDisc(ctx, x, y, Math.max(2, r - 1), '#70f5e0');
    // Rotating tiny gold clock hand inside pulse
    const ha = time * 12 + pr.id;
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(x, y, 1, 1);
    ctx.fillRect(Math.round(x + Math.cos(ha) * 2), Math.round(y + Math.sin(ha) * 2), 2, 2);
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'wraith') {
    // Translucent curved ghostly seafoam phase-scythe!
    ctx.save();
    ctx.globalAlpha = 0.85;
    for (let i = -2; i <= 2; i++) {
      const a = ang + i * 0.34;
      const sx = Math.round(x + Math.cos(a) * 5);
      const sy = Math.round(y + Math.sin(a) * 5);
      ctx.fillStyle = '#1c4d48';
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
      ctx.fillStyle = Math.abs(i) <= 1 ? '#e3fff9' : '#63f0d2';
      ctx.fillRect(sx - 1, sy - 1, 2, 2);
    }
    const tx = Math.round(x - Math.cos(ang) * 6);
    const ty = Math.round(y - Math.sin(ang) * 6);
    ctx.fillStyle = '#5ee8cc';
    ctx.fillRect(tx - 1, ty - 1, 2, 2);
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'hex') {
    // Sleek crimson-magenta cursed stigma dagger!
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const x0 = Math.round(x - dx * 6);
    const y0 = Math.round(y - dy * 6);
    const x1 = Math.round(x + dx * 6);
    const y1 = Math.round(y + dy * 6);
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = '#e03474';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffd9eb';
    ctx.fillRect(x1 - 1, y1 - 1, 2, 2);
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'halo') {
    // Gleaming sapphire-gold orbital sentinel guardian sphere!
    const r = Math.max(4, Math.round(pr.radius));
    const pulse = Math.sin(time * 14 + pr.id) > 0;
    ctx.save();
    ctx.strokeStyle = pulse ? '#fff5b8' : '#f2c249';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r + 2, 0, Math.PI * 2);
    ctx.stroke();
    drawPixelDisc(ctx, x, y, r, INK);
    drawPixelDisc(ctx, x, y, Math.max(2, r - 1), pr.color);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y - 1, 2, 2);
    ctx.restore();
    return;
  }

  // --- 10 NEW v2.0 EYE STALK STYLIZED PROJECTILES ---
  if (pr.eyeId === 'midas' || pr.isMidasCoin) {
    // Gleaming spinning gilded coin-bolt with bright gold sparkle trail!
    const spinW = Math.sin(time * 22 + pr.id) > 0 ? 4 : 2;
    const tx = Math.round(x - Math.cos(ang) * 5);
    const ty = Math.round(y - Math.sin(ang) * 5);
    ctx.fillStyle = '#d99e26';
    ctx.fillRect(tx - 1, ty - 1, 2, 2);
    ctx.fillStyle = INK;
    ctx.fillRect(x - Math.floor(spinW / 2) - 1, y - 4, spinW + 2, 8);
    ctx.fillStyle = '#ffd54f';
    ctx.fillRect(x - Math.floor(spinW / 2), y - 3, spinW, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - Math.floor(spinW / 2), y - 2, Math.max(1, spinW - 1), 2);
    return;
  }

  if (pr.eyeId === 'spore' && pr.sporeMine) {
    // Drifting bioluminescent mycelial puffball mine with pulsing magenta-lime aura!
    const pulse = Math.sin(time * 11 + pr.id);
    const r = Math.max(4, Math.round(pr.radius + pulse * 0.8));
    ctx.save();
    if (pr.sporeMine.armed) {
      ctx.globalAlpha = 0.28 + 0.15 * pulse;
      ctx.strokeStyle = '#b8ff57';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, r + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    drawPixelDisc(ctx, x, y, r + 1, INK);
    drawPixelDisc(ctx, x, y, r, '#7ad938');
    drawPixelDisc(ctx, x, y - 1, Math.max(2, r - 2), '#b8ff57');
    ctx.fillStyle = '#f580d8';
    ctx.fillRect(x - 2, y - 1, 2, 2);
    ctx.fillRect(x + 1, y + 1, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y - 2, 1, 1);
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'parasite' || pr.isParasiteLarva) {
    // Wriggling magenta-gold ocular grub larva with waving segmented tail!
    const wig = Math.sin(time * 28 + pr.id) * 1.8;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const px = -dy;
    const py = dx;
    const midX = Math.round(x - dx * 4 + px * wig);
    const midY = Math.round(y - dy * 4 + py * wig);
    const tailX = Math.round(x - dx * 8 - px * wig);
    const tailY = Math.round(y - dy * 8 - py * wig);
    drawPixelDisc(ctx, tailX, tailY, 2.5, INK);
    drawPixelDisc(ctx, midX, midY, 3.2, INK);
    drawPixelDisc(ctx, x, y, 4.0, INK);
    drawPixelDisc(ctx, tailX, tailY, 1.5, '#b8427d');
    drawPixelDisc(ctx, midX, midY, 2.2, '#e66ba8');
    drawPixelDisc(ctx, x, y, 3.0, '#ff8fc4');
    ctx.fillStyle = '#ffe073';
    ctx.fillRect(x - 1, y - 1, 2, 2);
    ctx.fillStyle = INK;
    ctx.fillRect(x, y, 1, 1);
    return;
  }

  if (pr.eyeId === 'echo_orb') {
    // Shimmering astral echo orb (translucent ghostly blueprint while waiting to replay!)
    const waiting = Boolean(pr.echoGhost && pr.echoGhost.waitTimer > 0);
    const r = Math.max(4, Math.round(pr.radius));
    ctx.save();
    ctx.globalAlpha = waiting ? 0.55 + 0.25 * Math.sin(time * 22) : 0.95;
    ctx.strokeStyle = waiting ? '#ffffff' : '#6be8ff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r + (waiting ? 3 : 2), 0, Math.PI * 2);
    ctx.stroke();
    drawPixelDisc(ctx, x, y, r, INK);
    drawPixelDisc(ctx, x, y, Math.max(2, r - 1), waiting ? '#b3d4ff' : '#7ea8ff');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y - 1, 2, 2);
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'quasar' || pr.isQuasarWave) {
    // Sweeping neon magenta-gold quasar plasma crescent cleave!
    const r = Math.max(8, Math.round(pr.radius));
    ctx.save();
    for (let i = -4; i <= 4; i++) {
      const a = ang + i * 0.22;
      const sx = Math.round(x + Math.cos(a) * r);
      const sy = Math.round(y + Math.sin(a) * r);
      ctx.fillStyle = INK;
      ctx.fillRect(sx - 2, sy - 2, 5, 5);
    }
    for (let i = -4; i <= 4; i++) {
      const a = ang + i * 0.22;
      const sx = Math.round(x + Math.cos(a) * r);
      const sy = Math.round(y + Math.sin(a) * r);
      ctx.fillStyle = Math.abs(i) <= 1 ? '#fff7bd' : Math.abs(i) <= 2 ? '#ff8cf0' : '#d938c7';
      ctx.fillRect(sx - 1, sy - 1, 3, 3);
    }
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'dice_eye' && pr.diceRoll) {
    // Crisp 9x9 pixel-art 6-sided Astral Die showing live rolled pip dots (1..5)!
    ctx.save();
    ctx.fillStyle = INK;
    ctx.fillRect(x - 5, y - 5, 11, 11);
    ctx.fillStyle = pr.color;
    ctx.fillRect(x - 4, y - 4, 9, 9);
    ctx.fillStyle = '#fff9e6';
    ctx.fillRect(x - 3, y - 3, 7, 7);
    ctx.fillStyle = INK;
    const r = pr.diceRoll;
    if (r === 1 || r === 3 || r === 5) ctx.fillRect(x, y, 1, 1);
    if (r >= 2) {
      ctx.fillRect(x - 2, y - 2, 1, 1);
      ctx.fillRect(x + 2, y + 2, 1, 1);
    }
    if (r >= 4) {
      ctx.fillRect(x + 2, y - 2, 1, 1);
      ctx.fillRect(x - 2, y + 2, 1, 1);
    }
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'fractal_prism') {
    // Rotating sacred-geometry Sierpinski crystal triangle!
    const r = Math.max(4, Math.round(pr.radius));
    const spin = time * 6 + pr.id;
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = spin + (k * Math.PI * 2) / 3;
      const vx = Math.round(x + Math.cos(a) * r);
      const vy = Math.round(y + Math.sin(a) * r);
      if (k === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = pr.color;
    ctx.fill();
    ctx.strokeStyle = pr.coreColor;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y - 1, 2, 2);
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'clockwork_pendulum' && pr.pendulum) {
    // Gleaming swinging brass crescent scythe-pendulum!
    const r = Math.max(6, Math.round(pr.radius));
    ctx.save();
    drawPixelDisc(ctx, x, y, r + 1, INK);
    drawPixelDisc(ctx, x, y, r, '#c78c28');
    drawPixelDisc(ctx, x, y, Math.max(3, r - 2), '#f5c75c');
    ctx.fillStyle = '#fff9d6';
    ctx.fillRect(x - 2, y - 2, 4, 4);
    ctx.fillStyle = INK;
    ctx.fillRect(x - 1, y - 1, 2, 2);
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'blood_tax' || pr.isBloodRing) {
    // Spinning serrated crimson Sanguine Tithe ring!
    const r = Math.max(6, Math.round(pr.radius));
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#e82e52';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 4; k++) {
      const a = time * 14 + (k * Math.PI) / 2;
      ctx.fillStyle = '#ffd4de';
      ctx.fillRect(Math.round(x + Math.cos(a) * r) - 1, Math.round(y + Math.sin(a) * r) - 1, 2, 2);
    }
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'psionic_inversion' || pr.isPsionicBaffle) {
    // Rippling magenta-cyan psionic bullet-flipper wave!
    const r = Math.max(8, Math.round(pr.radius));
    ctx.save();
    ctx.strokeStyle = '#e85ce0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, r, ang - 0.9, ang + 0.9);
    ctx.stroke();
    ctx.strokeStyle = '#8cf7ff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(3, r - 3), ang - 0.8, ang + 0.8);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'blink_iris' || pr.isBlinkTear) {
    // Crackling violet-cyan spatial diamond rift!
    ctx.save();
    ctx.fillStyle = INK;
    ctx.fillRect(x - 5, y - 2, 11, 5);
    ctx.fillRect(x - 2, y - 5, 5, 11);
    ctx.fillStyle = '#9e70ff';
    ctx.fillRect(x - 4, y - 1, 9, 3);
    ctx.fillRect(x - 1, y - 4, 3, 9);
    ctx.fillStyle = '#9cf5ff';
    ctx.fillRect(x - 2, y - 1, 5, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, 1, 1);
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'symbiote_lash' || pr.isSymbioteLash) {
    // Elastic glowing teal abyssal grappling tendril tip!
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const tailX = Math.round(x - dx * 9);
    const tailY = Math.round(y - dy * 9);
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.strokeStyle = '#3ee0b8';
    ctx.lineWidth = 2;
    ctx.stroke();
    drawPixelDisc(ctx, x, y, 4, INK);
    drawPixelDisc(ctx, x, y, 3, '#3ee0b8');
    ctx.fillStyle = '#d4fff5';
    ctx.fillRect(x - 1, y - 1, 2, 2);
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'abyssal_ink' || pr.isInkLob) {
    // Deep-indigo bubbling Kraken Ink globe with teal bioluminescent sheen!
    drawPixelDisc(ctx, x, y, 5.5, INK);
    drawPixelDisc(ctx, x, y, 4.2, '#272c78');
    ctx.fillStyle = '#6ef2dc';
    ctx.fillRect(x - 2, y - 2, 3, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 2, y - 2, 1, 1);
    return;
  }

  if (pr.eyeId === 'cinder_mine' && pr.pyreMine) {
    // Spiked obsidian proximity pyre-mine with glowing magma pupil & armed trigger ring!
    const armed = pr.pyreMine.armed;
    const blink = Math.floor(time * (armed ? 14 : 6) + pr.id) % 2 === 0;
    ctx.save();
    if (armed) {
      ctx.globalAlpha = blink ? 0.42 : 0.2;
      ctx.strokeStyle = '#ff7a29';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // 4 iron spikes
    ctx.fillStyle = INK;
    ctx.fillRect(x - 6, y - 1, 12, 3);
    ctx.fillRect(x - 1, y - 6, 3, 12);
    drawPixelDisc(ctx, x, y, 5, INK);
    drawPixelDisc(ctx, x, y, 4, '#361b17');
    drawPixelDisc(ctx, x, y, 2.5, blink ? '#ffe87a' : '#ff631f');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, 1, 1);
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'vortex_chain' || pr.isTetherHook) {
    // Barbed teal-emerald spectral soul harpoon with trailing chain links!
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const px = -dy;
    const py = dx;
    const tipX = Math.round(x + dx * 6);
    const tipY = Math.round(y + dy * 6);
    const tailX = Math.round(x - dx * 7);
    const tailY = Math.round(y - dy * 7);
    ctx.save();
    ctx.strokeStyle = '#3ad9ab';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillRect(tipX - 2, tipY - 2, 4, 4);
    ctx.fillRect(Math.round(x + px * 3) - 1, Math.round(y + py * 3) - 1, 3, 3);
    ctx.fillRect(Math.round(x - px * 3) - 1, Math.round(y - py * 3) - 1, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(tipX - 1, tipY - 1, 2, 2);
    ctx.fillStyle = '#70ffe0';
    ctx.fillRect(Math.round(x + px * 3), Math.round(y + py * 3), 2, 2);
    ctx.fillRect(Math.round(x - px * 3), Math.round(y - py * 3), 2, 2);
    ctx.restore();
    return;
  }

  if (pr.eyeId === 'abyss_maw' || pr.isAbyssFang) {
    // Snapping crimson-obsidian spectral fangs!
    const chomp = Math.abs(Math.sin(time * 24 + pr.id)) * 3.5;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const px = -dy;
    const py = dx;
    const jawOff = 3 + chomp;
    ctx.save();
    for (const side of [-1, 1]) {
      const jx = Math.round(x + px * side * jawOff);
      const jy = Math.round(y + py * side * jawOff);
      const fx = Math.round(jx + dx * 5);
      const fy = Math.round(jy + dy * 5);
      ctx.fillStyle = INK;
      ctx.fillRect(jx - 3, jy - 3, 6, 6);
      ctx.fillRect(fx - 2, fy - 2, 4, 4);
      ctx.fillStyle = '#d92b5e';
      ctx.fillRect(jx - 2, jy - 2, 4, 4);
      ctx.fillStyle = '#fff0f5';
      ctx.fillRect(fx - 1, fy - 1, 2, 2);
    }
    ctx.restore();
    return;
  }

  // Default / Amber Optic: Glowing tapered comet bolt with trailing ember tail!
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const r = Math.max(3, Math.round(pr.radius));
  const tail1x = Math.round(x - dx * 4);
  const tail1y = Math.round(y - dy * 4);
  const tail2x = Math.round(x - dx * 8);
  const tail2y = Math.round(y - dy * 8);

  // Trailing comet tail
  ctx.fillStyle = INK;
  ctx.fillRect(tail2x - 1, tail2y - 1, 3, 3);
  ctx.fillRect(tail1x - 2, tail1y - 2, 5, 5);
  ctx.fillStyle = pr.color;
  ctx.fillRect(tail2x, tail2y, 1, 1);
  ctx.fillRect(tail1x - 1, tail1y - 1, 3, 3);

  // Main golden bolt head
  drawPixelDisc(ctx, x, y, r + 1, INK);
  drawPixelDisc(ctx, x, y, r, pr.color);
  ctx.fillStyle = pr.coreColor;
  ctx.fillRect(x - 1, y - 1, 3, 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, 1, 1);
}

export function drawStylizedBeam(
  ctx: CanvasRenderingContext2D,
  b: BeamEffect,
  time: number,
  hostileOutlines = true,
  opacityMult = 1,
): void {
  const alpha = clamp(b.life / b.maxLife, 0, 1) * opacityMult;
  const showHostileCasing = Boolean(b.hostile && hostileOutlines);
  const dangerCol = Math.floor(time * 20) % 2 === 0 ? '#ff2945' : '#ff7a8f';
  ctx.save();
  ctx.globalAlpha = alpha;

  if (b.jagged) {
    // Crisp pixel-stepped lightning bolt!
    const distLen = Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
    const segs = Math.max(4, Math.min(10, Math.floor(distLen / 18)));
    const pts: { x: number; y: number }[] = [{ x: b.x1, y: b.y1 }];
    for (let s = 1; s < segs; s++) {
      const t = s / segs;
      pts.push({
        x: Math.round(lerp(b.x1, b.x2, t) + (Math.random() - 0.5) * 11),
        y: Math.round(lerp(b.y1, b.y2, t) + (Math.random() - 0.5) * 11),
      });
    }
    pts.push({ x: b.x2, y: b.y2 });

    // Hostile crimson danger casing (if enemy) -> dark ink backing -> electric glow -> crisp white core
    const strokePts = (col: string, w: number) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    };
    if (showHostileCasing) {
      strokePts(dangerCol, b.width + 6);
    }
    strokePts(INK, b.width + 3);
    strokePts(b.color, b.width + 1);
    strokePts(b.coreColor, Math.max(1, b.width - 1));
    ctx.restore();
    return;
  }

  // Crisp Dark-Fantasy Pixel-Stepped Ray Beam (hostile danger casing -> ink rim -> saturated aura -> racing knots -> white core)
  const dx = b.x2 - b.x1;
  const dy = b.y2 - b.y1;
  const len = Math.hypot(dx, dy) || 1;

  ctx.beginPath();
  ctx.moveTo(b.x1, b.y1);
  ctx.lineTo(b.x2, b.y2);

  if (showHostileCasing) {
    ctx.strokeStyle = dangerCol;
    ctx.lineWidth = b.width + 7;
    ctx.stroke();
  }

  // Outer ink framing line for unmistakable 16-bit clarity
  ctx.strokeStyle = INK;
  ctx.lineWidth = b.width + 4;
  ctx.stroke();

  // Saturated outer beam
  ctx.strokeStyle = b.color;
  ctx.lineWidth = b.width + 2;
  ctx.stroke();

  // Bright core beam
  ctx.strokeStyle = b.coreColor;
  ctx.lineWidth = Math.max(2, b.width * 0.45);
  ctx.stroke();

  // Racing pixel energy pulse knots along beam length!
  const step = 18;
  const scroll = (time * 180) % step;
  for (let d = scroll; d < len - 4; d += step) {
    const t = d / len;
    const kx = Math.round(b.x1 + dx * t);
    const ky = Math.round(b.y1 + dy * t);
    drawPixelDisc(ctx, kx, ky, Math.max(2, b.width * 0.55), b.color);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(kx - 1, ky - 1, 2, 2);
  }

  // Impact flare burst at beam endpoint
  drawPixelDisc(ctx, b.x2, b.y2, b.width * 0.9, b.color);
  drawPixelDisc(ctx, b.x2, b.y2, Math.max(2, b.width * 0.45), '#ffffff');

  ctx.restore();
}

export function drawStylizedCentralCone(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  time: number,
): void {
  const lens = CENTRAL_LENSES[player.centralLens];
  const ox = Math.round(player.x);
  const oy = Math.round(player.y - 11 + Math.sin(player.bobPhase) * 2.0);

  // 1. CINDERMAW — Pyroclasm Nova: Sizzling 360-degree volcanic heat shield aura!
  if (player.centralLens === 'cataclysm') {
    const prog = 1 - clamp(player.centralActiveTimer / Math.max(0.01, player.centralMaxActiveTimer), 0, 1);
    const auraR = 46;
    ctx.save();
    ctx.globalAlpha = (1 - prog * 0.6) * 0.24;
    ctx.fillStyle = '#ff5a1f';
    ctx.beginPath();
    ctx.arc(ox, Math.round(player.y), auraR, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = (1 - prog * 0.5) * 0.85;
    ctx.strokeStyle = Math.floor(time * 20) % 2 === 0 ? '#ffe066' : '#ff6a1f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ox, Math.round(player.y), auraR, 0, Math.PI * 2);
    ctx.stroke();
    // Radiating flame spokes
    for (let i = 0; i < 8; i++) {
      const a = time * 3.5 + (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(ox + Math.cos(a) * 22, Math.round(player.y) + Math.sin(a) * 22);
      ctx.lineTo(ox + Math.cos(a) * auraR, Math.round(player.y) + Math.sin(a) * auraR);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // 2. PALE SPECTER — Gravecaller's Gaze: Rotating violet-cyan Necromantic Summoning Circle!
  if (player.centralLens === 'necrotic_legion') {
    const py = Math.round(player.y + 2);
    const elapsed = Math.max(0, player.centralMaxActiveTimer - player.centralActiveTimer);
    const burstFade = clamp(1 - elapsed / 2.2, 0.25, 1);
    const ringR = elapsed < 1.8 ? 28 + Math.sin(time * 8) * 2 : 18;
    ctx.save();
    ctx.globalAlpha = 0.22 * burstFade;
    ctx.fillStyle = '#8b38d9';
    ctx.beginPath();
    ctx.ellipse(ox, py, ringR, Math.round(ringR * 0.56), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.85 * burstFade;
    ctx.strokeStyle = '#d28aff';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.lineDashOffset = -time * 18;
    ctx.beginPath();
    ctx.ellipse(ox, py, ringR, Math.round(ringR * 0.56), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#78f5d6';
    ctx.lineWidth = 1;
    for (let k = 0; k < 3; k++) {
      const a = time * 2.2 + (k * Math.PI * 2) / 3;
      const rx = Math.round(ox + Math.cos(a) * ringR);
      const ry = Math.round(py + Math.sin(a) * ringR * 0.56);
      ctx.fillStyle = '#78f5d6';
      ctx.fillRect(rx - 1, ry - 1, 2, 2);
    }
    ctx.restore();
    return;
  }

  // 3. CHRONARCH — Chrono Singularity: Room-wide Clockwork Time-Stop Dial & Teal-Gold Astrolabe Overlay!
  if (player.centralLens === 'chronostasis') {
    const cx = Math.round(ROOM_OFFSET_X + ROOM_INNER_W / 2);
    const cy = Math.round(ROOM_OFFSET_Y + ROOM_INNER_H / 2);
    const rem = clamp(player.centralActiveTimer / Math.max(0.01, player.centralMaxActiveTimer), 0, 1);
    const pulse = 0.5 + 0.5 * Math.sin(time * 8);
    ctx.save();
    // Subtle translucent teal temporal filter over room floor
    ctx.globalAlpha = 0.13 + pulse * 0.04;
    ctx.fillStyle = '#186b6e';
    ctx.fillRect(ROOM_OFFSET_X, ROOM_OFFSET_Y, ROOM_INNER_W, ROOM_INNER_H);

    // Giant etched brass & chronos-teal clockface centered on the floor!
    const dialR = 92;
    ctx.globalAlpha = 0.42 + pulse * 0.12;
    ctx.strokeStyle = '#5ee6d0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, dialR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ffe382';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, dialR - 10, 0, Math.PI * 2);
    ctx.stroke();

    // 12 crisp clock hour ticks around outer ring
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (dialR - 10), cy + Math.sin(a) * (dialR - 10));
      ctx.lineTo(cx + Math.cos(a) * dialR, cy + Math.sin(a) * dialR);
      ctx.stroke();
    }

    // Sweeping countdown minute hand showing remaining Time-Stop duration!
    const handAng = -Math.PI / 2 + (1 - rem) * Math.PI * 2;
    ctx.strokeStyle = '#ffe382';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(handAng) * (dialR - 14), cy + Math.sin(handAng) * (dialR - 14));
    ctx.stroke();

    // Slower hour hand
    ctx.strokeStyle = '#5ee6d0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(handAng * 0.25) * 46, cy + Math.sin(handAng * 0.25) * 46);
    ctx.stroke();

    // Golden-teal hyper-speed ring around Chronarch itself
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = '#ffe382';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ox, Math.round(player.y), 19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 4. AVARICE MAW — Devouring Vault: Swirling golden suction vortex rings pulling treasures inward!
  if (player.centralLens === 'avarice_maw') {
    const py = Math.round(player.y);
    ctx.save();
    for (let k = 0; k < 3; k++) {
      const p = 1 - ((time * 2.2 + k * 0.33) % 1);
      const r = 14 + p * 66;
      ctx.globalAlpha = (1 - p) * 0.75;
      ctx.strokeStyle = k % 2 === 0 ? '#ffd54f' : '#fff5b8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ox, py, r, time * 4 + k, time * 4 + k + Math.PI * 1.4);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.arc(ox, py, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // 5. BLOOM RIFT — Fungal Overgrowth: Bioluminescent mycelial spore bloom halo!
  if (player.centralLens === 'bloom_rift') {
    const py = Math.round(player.y);
    const pulse = 0.5 + 0.5 * Math.sin(time * 10);
    ctx.save();
    ctx.globalAlpha = 0.22 + pulse * 0.1;
    ctx.fillStyle = '#54cc3d';
    ctx.beginPath();
    ctx.arc(ox, py, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = pulse > 0.5 ? '#b8ff57' : '#f576d1';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(ox, py, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  // 6. PARADOX COLLAPSE — Ophanim Overdrive: Spinning concentric golden celestial rings!
  if (player.centralLens === 'paradox_collapse') {
    const py = Math.round(player.y - 6);
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ox, py, 28, time * 3.5, time * 3.5 + Math.PI * 1.55);
    ctx.stroke();
    ctx.strokeStyle = '#fff5bd';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ox, py, 21, -time * 5.2, -time * 5.2 + Math.PI * 1.45);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = time * 3.5 + (i * Math.PI) / 3;
      const rx = Math.round(ox + Math.cos(a) * 28);
      const ry = Math.round(py + Math.sin(a) * 28);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rx - 1, ry - 1, 2, 2);
    }
    ctx.restore();
    return;
  }

  // 7. MIRROR CLONE — Astral Doppelganger: Shimmering cyan-violet prism tether to mirror clone!
  if (player.centralLens === 'mirror_clone') {
    const mc = player.mirrorClone;
    if (mc && mc.life > 0) {
      ctx.save();
      ctx.globalAlpha = 0.45 + 0.15 * Math.sin(time * 12);
      ctx.strokeStyle = '#8cf0ff';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = -time * 26;
      ctx.beginPath();
      ctx.moveTo(ox, Math.round(player.y - 6));
      ctx.lineTo(Math.round(mc.x), Math.round(mc.y - 6));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    return;
  }

  // 8. BLOOD ECLIPSE — Sanguine Eclipse: Dark crimson solar corona aura!
  if (player.centralLens === 'blood_eclipse') {
    const py = Math.round(player.y - 4);
    const pulse = 0.5 + 0.5 * Math.sin(time * 12);
    ctx.save();
    ctx.globalAlpha = 0.25 + pulse * 0.1;
    ctx.fillStyle = '#380412';
    ctx.beginPath();
    ctx.arc(ox, py, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#ff3852';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ox, py, 32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ff9e4d';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ox, py, 26, time * 4, time * 4 + Math.PI * 1.4);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 9. TECTONIC GAZE — Tectonic Rupture: Jagged molten lava seismic fissure torn across the floor!
  if (player.centralLens === 'tectonic_gaze') {
    const fis = player.tectonicFissure;
    if (fis && fis.timer > 0) {
      const alpha = clamp(fis.timer / Math.max(0.01, fis.maxTimer), 0, 1);
      const dx = fis.x2 - fis.x1;
      const dy = fis.y2 - fis.y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const segs = 9;
      ctx.save();
      ctx.globalAlpha = alpha;
      const drawJagged = (col: string, width: number) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(fis.x1, fis.y1);
        for (let i = 1; i < segs; i++) {
          const t = i / segs;
          const jag = (i % 2 === 0 ? 1 : -1) * 6;
          ctx.lineTo(fis.x1 + dx * t + nx * jag, fis.y1 + dy * t + ny * jag);
        }
        ctx.lineTo(fis.x2, fis.y2);
        ctx.stroke();
      };
      drawJagged('#12080a', 10);
      drawJagged('#ff5c1f', 6);
      drawJagged('#ffe366', 2.5);
      ctx.restore();
    }
    return;
  }

  // 10. OCULUS (Antimagic Cone) & BLIND ORACLE (Gorgon's Stare): Sweeping directional cone!
  const coneHalf = player.stats.thirdEyeCrown ? 0.62 : 0.46;
  const coneRange = (player.centralLens === 'gorgon' ? 220 : 175) * player.stats.rangeMult;

  ctx.save();
  // Translucent cone body
  ctx.globalAlpha = 0.24 + 0.06 * Math.sin(time * 16);
  ctx.fillStyle = lens.color;
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.arc(ox, oy, coneRange, player.centralAimAngle - coneHalf, player.centralAimAngle + coneHalf);
  ctx.closePath();
  ctx.fill();

  // Sweeping pixel-art concentric rune wave arcs racing outward!
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const progress = ((time * 1.4 + i * 0.25) % 1);
    const r = 18 + progress * (coneRange - 18);
    ctx.globalAlpha = (1 - progress) * 0.65;
    ctx.beginPath();
    ctx.arc(ox, oy, r, player.centralAimAngle - coneHalf * 0.95, player.centralAimAngle + coneHalf * 0.95);
    ctx.stroke();
  }

  // Crisp outer cone border beams
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = lens.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.lineTo(
    ox + Math.cos(player.centralAimAngle - coneHalf) * coneRange,
    oy + Math.sin(player.centralAimAngle - coneHalf) * coneRange,
  );
  ctx.moveTo(ox, oy);
  ctx.lineTo(
    ox + Math.cos(player.centralAimAngle + coneHalf) * coneRange,
    oy + Math.sin(player.centralAimAngle + coneHalf) * coneRange,
  );
  ctx.stroke();
  ctx.restore();
}

/** Draws crisp pixel-art floor telegraphs for overhauled boss attacks (dash lanes, sky-slam target rings, laser sightlines) */
export function drawBossTelegraphs(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  time: number,
  allEnemies?: Enemy[],
): void {
  const bs = e.bossState;
  if (!bs) return;
  const ex = Math.round(e.x);
  const ey = Math.round(e.y);
  const blink = Math.floor(time * 20) % 2 === 0;

  // --- v4.0 PHASE 2: BOSS DEFENSIVE STANCES, POWER TETHERS & VULNERABILITY AURAS ---
  if ((bs.vulnerableTimer ?? 0) > 0) {
    // Exposed / Staggered Golden Shatter Aura underneath Boss!
    ctx.save();
    const pulseR = e.radius + 9 + Math.sin(time * 18) * 2.5;
    ctx.fillStyle = blink ? 'rgba(255, 224, 102, 0.22)' : 'rgba(255, 180, 56, 0.12)';
    ctx.beginPath();
    ctx.arc(ex, ey, pulseR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = blink ? '#ffffff' : '#ffe066';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 3]);
    ctx.lineDashOffset = -time * 26;
    ctx.beginPath();
    ctx.arc(ex, ey, pulseR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  } else if (bs.guardKind === 'frontal') {
    // Directional Frontal Shield Cone/Arc (Xanathos Phase I Antimagic Cone / Ossuary Bone Bulwark)
    const gAng = bs.guardAngle ?? 0;
    const half = bs.guardHalfAngle ?? 1.0;
    const isXanathos = e.kind === 'boss_xanathos';
    const coneR = isXanathos ? 88 : e.radius + 16;
    const col = bs.guardColor ?? '#ffe580';
    ctx.save();
    ctx.globalAlpha = isXanathos ? 0.2 : 0.24;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.arc(ex, ey, coneR, gAng - half, gAng + half);
    ctx.closePath();
    ctx.fill();

    // Bold glowing frontal shield curve showing EXACT blocked arc vs open flank!
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = blink ? '#ffffff' : col;
    ctx.lineWidth = isXanathos ? 2.5 : 3;
    ctx.beginPath();
    ctx.arc(ex, ey, e.radius + 10, gAng - half, gAng + half);
    ctx.stroke();
    if (isXanathos) {
      ctx.globalAlpha = 0.65;
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(Math.round(ex + Math.cos(gAng - half) * coneR), Math.round(ey + Math.sin(gAng - half) * coneR));
      ctx.moveTo(ex, ey);
      ctx.lineTo(Math.round(ex + Math.cos(gAng + half) * coneR), Math.round(ey + Math.sin(gAng + half) * coneR));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  } else if (bs.guardKind === 'all') {
    // Full-Body Armored Ward Barrier + Live Power Tethers from linked Minion Anchors!
    const col = bs.guardColor ?? '#5ce1ff';
    const shieldR = e.radius + 10;
    ctx.save();
    ctx.globalAlpha = 0.16 + 0.06 * Math.sin(time * 12);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(ex, ey - 2, shieldR, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.88;
    ctx.strokeStyle = blink ? '#ffffff' : col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ex, ey - 2, shieldR, time * 2.2, time * 2.2 + Math.PI * 1.45);
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 3]);
    ctx.lineDashOffset = time * 18;
    ctx.beginPath();
    ctx.arc(ex, ey - 2, shieldR + 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw animated shield power-tether beams from active anchor minions -> Boss!
    if (allEnemies) {
      const anchors = allEnemies.filter((a) => {
        if (a.hp <= 0 || a.spawnTimer > 0) return false;
        if (e.kind === 'boss_malakor') return a.kind === 'oculus_drone';
        if (e.kind === 'boss_velora') return a.kind === 'ice_mirror';
        if (e.kind === 'boss_xylos') return a.kind === 'spore_stalk';
        if (e.kind === 'boss_astraeos') return a.kind === 'star_node';
        if (e.kind === 'boss_xanathos') return a.kind === 'imperial_node';
        if (e.kind === 'boss_xyrath') return a.kind === 'synapse_node';
        return false;
      });
      for (const a of anchors) {
        const isActiveStar = e.kind === 'boss_astraeos' && bs.activeStarNodeId === a.id;
        ctx.globalAlpha = isActiveStar ? 0.92 : 0.55;
        ctx.strokeStyle = isActiveStar ? (blink ? '#ffffff' : '#ffe382') : col;
        ctx.lineWidth = isActiveStar ? 2.5 : 1.5;
        ctx.setLineDash([5, 3]);
        ctx.lineDashOffset = -time * 28;
        ctx.beginPath();
        ctx.moveTo(Math.round(a.x), Math.round(a.y));
        ctx.lineTo(ex, ey - 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Blazing Solar Target Reticle around Astraeos's currently ACTIVE Star Node!
        if (isActiveStar) {
          const ax = Math.round(a.x);
          const ay = Math.round(a.y);
          const rRet = 15 + Math.sin(time * 14) * 2;
          ctx.globalAlpha = 0.95;
          ctx.strokeStyle = blink ? '#ffffff' : '#ffe382';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(ax, ay, rRet, 0, Math.PI * 2);
          ctx.stroke();
          // 4 crisp golden crosshair brackets around Active Star Node
          ctx.fillStyle = '#fff5b8';
          ctx.fillRect(ax - Math.round(rRet) - 3, ay - 1, 5, 2);
          ctx.fillRect(ax + Math.round(rRet) - 2, ay - 1, 5, 2);
          ctx.fillRect(ax - 1, ay - Math.round(rRet) - 3, 2, 5);
          ctx.fillRect(ax - 1, ay + Math.round(rRet) - 2, 2, 5);
        }
      }
    }
    ctx.restore();
  }

  // 1. Ossuary Warden & High Commander Aldric: Flashing dash/lance corridor lane!
  if (bs.action === 'dash_telegraph' || bs.action === 'aldric_lance_windup') {
    const isAldric = bs.action === 'aldric_lance_windup';
    const ang = isAldric ? bs.laserAngle : Math.atan2(bs.targetY - ey, bs.targetX - ex);
    const len = isAldric ? 220 : Math.min(240, Math.hypot(bs.targetX - ex, bs.targetY - ey) + 42);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(ang);
    ctx.fillStyle = isAldric
      ? blink
        ? 'rgba(76, 152, 232, 0.28)'
        : 'rgba(255, 224, 102, 0.2)'
      : blink
        ? 'rgba(255, 72, 56, 0.26)'
        : 'rgba(255, 168, 64, 0.18)';
    ctx.fillRect(0, -14, len, 28);
    ctx.strokeStyle = isAldric ? (blink ? '#ffe066' : '#7ac4ff') : blink ? '#ff6352' : '#ffd566';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(0, -14, len, 28);
    // Forward warning chevrons racing down the dash lane
    ctx.setLineDash([]);
    ctx.strokeStyle = '#fff0a8';
    const shift = (time * 90) % 24;
    for (let cx = 14 + shift; cx < len - 10; cx += 24) {
      ctx.beginPath();
      ctx.moveTo(cx - 5, -7);
      ctx.lineTo(cx + 2, 0);
      ctx.lineTo(cx - 5, 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Secret Boss A Aldric: Balcony Volley Arrow Ground Target Rings!
  if (bs.volleyZones && bs.volleyZones.length > 0) {
    ctx.save();
    for (const z of bs.volleyZones) {
      const prog = 1 - clamp(z.timer / Math.max(0.01, z.maxTimer), 0, 1);
      const zx = Math.round(z.x);
      const zy = Math.round(z.y);
      ctx.fillStyle = blink ? 'rgba(255, 90, 72, 0.26)' : 'rgba(255, 224, 102, 0.18)';
      ctx.beginPath();
      ctx.arc(zx, zy, z.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = blink ? '#ff595e' : '#ffe066';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(zx, zy, z.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(zx, zy, Math.max(3, Math.round(z.radius * prog)), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Secret Boss B Xyrath: Psychic Shockwave Expanding Telegraph Ring!
  if (bs.action === 'xyrath_shockwave') {
    const prog = 1 - clamp(bs.actionTimer / Math.max(0.01, bs.maxActionTimer), 0, 1);
    const r = Math.round(24 + prog * 76);
    ctx.save();
    ctx.fillStyle = blink ? 'rgba(232, 92, 224, 0.22)' : 'rgba(92, 242, 222, 0.14)';
    ctx.beginPath();
    ctx.arc(ex, ey, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = blink ? '#ffffff' : '#e85ce0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ex, ey, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (bs.action === 'dash_telegraph' || bs.action === 'aldric_lance_windup') {
    return;
  }

  // 1b. Ossuary Warden: Crypt Slam expanding seismic ring telegraph!
  if (bs.action === 'crypt_slam') {
    const prog = 1 - clamp(bs.actionTimer / Math.max(0.01, bs.maxActionTimer), 0, 1);
    const r = Math.round(18 + prog * 48);
    ctx.save();
    ctx.fillStyle = blink ? 'rgba(255, 110, 56, 0.22)' : 'rgba(235, 222, 198, 0.14)';
    ctx.beginPath();
    ctx.arc(ex, ey, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = blink ? '#ff7043' : '#f2e6cf';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ex, ey, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 2. Bloat-Slime Matriarch: Growing ground landing target ring during Sky Slam!
  if (bs.action === 'jump_rise' || bs.action === 'jump_fall') {
    const tx = Math.round(bs.targetX);
    const ty = Math.round(bs.targetY);
    const prog = bs.action === 'jump_fall' ? 1 - clamp(bs.actionTimer / Math.max(0.01, bs.maxActionTimer), 0, 1) : 0.25;
    const outerR = Math.round(30 - prog * 8);
    ctx.save();
    ctx.fillStyle = 'rgba(12, 34, 18, 0.55)';
    ctx.beginPath();
    ctx.ellipse(tx, ty + 4, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = blink ? '#ff595e' : '#8cff66';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tx, ty, outerR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(tx, ty, Math.max(5, Math.round(outerR * (1 - prog * 0.6))), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 2b. Bloat-Slime Matriarch: Cistern Surge sweeping bouncing-bubble arc telegraph!
  if (bs.action === 'cistern_surge') {
    const prog = 1 - clamp(bs.actionTimer / Math.max(0.01, bs.maxActionTimer), 0, 1);
    const fanR = Math.round(32 + prog * 36);
    ctx.save();
    ctx.fillStyle = blink ? 'rgba(102, 255, 122, 0.24)' : 'rgba(46, 180, 78, 0.16)';
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.arc(ex, ey, fanR, bs.laserAngle - 0.85, bs.laserAngle + 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = blink ? '#d9ff99' : '#66ff7a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ex, ey, fanR, bs.laserAngle - 0.85, bs.laserAngle + 0.85);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 3. Malakor & Xanathos: Blinking Laser Sightline Warning before Sweeping Beam ignites!
  if (bs.action === 'laser_telegraph') {
    const arms = bs.laserArms || 1;
    const col = e.kind === 'boss_malakor' ? '#5ce1ff' : e.phase === 3 ? '#d28aff' : '#ff4d5a';
    ctx.save();
    ctx.strokeStyle = blink ? '#ffffff' : col;
    ctx.lineWidth = blink ? 2 : 1;
    ctx.setLineDash([6, 4]);
    for (let k = 0; k < arms; k++) {
      const a = bs.laserAngle + (k / arms) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex + Math.cos(a) * 290, ey + Math.sin(a) * 290);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // 4. Malakor Aether Blink destination sigil!
  if (bs.action === 'blink_charge') {
    const tx = Math.round(bs.targetX);
    const ty = Math.round(bs.targetY);
    ctx.save();
    ctx.strokeStyle = blink ? '#5ce1ff' : '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(tx, ty, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ex, ey, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 4b. Malakor Conduit Surge: Electrifies the 4 corner pillars with rotating laser fences!
  if (bs.action === 'conduit_telegraph' || bs.action === 'conduit_surge') {
    const pillars: [number, number][] = [
      [2, 1],
      [10, 1],
      [2, 5],
      [10, 5],
    ];
    ctx.save();
    for (let i = 0; i < pillars.length; i++) {
      const [pc, pr] = pillars[i];
      const px = ROOM_OFFSET_X + pc * TILE_SIZE + TILE_SIZE / 2;
      const py = ROOM_OFFSET_Y + pr * TILE_SIZE + TILE_SIZE / 2 - 4;
      // Electrified copper-cyan halo ring around each corner pillar
      ctx.strokeStyle = blink ? '#ffffff' : '#5ce1ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py + 4, 17, 0, Math.PI * 2);
      ctx.stroke();

      if (bs.action === 'conduit_telegraph') {
        const a = bs.laserAngle + (i * Math.PI) / 2;
        ctx.strokeStyle = blink ? '#ffffff' : '#5ce1ff';
        ctx.lineWidth = blink ? 2 : 1;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(a) * 88, py + Math.sin(a) * 88);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
    return;
  }

  // 4c. Ignis-Kar, The Iron Censer: Anvil Leap Slam landing target + fissure axes & Forge Breath cone!
  if (bs.action === 'anvil_leap_rise' || bs.action === 'anvil_leap_fall') {
    const tx = Math.round(bs.targetX);
    const ty = Math.round(bs.targetY);
    const prog = bs.action === 'anvil_leap_fall' ? 1 - clamp(bs.actionTimer / Math.max(0.01, bs.maxActionTimer), 0, 1) : 0.25;
    const outerR = Math.round(32 - prog * 8);
    const diag = bs.patternIndex % 2 === 1;
    ctx.save();
    ctx.fillStyle = 'rgba(40, 12, 8, 0.58)';
    ctx.beginPath();
    ctx.ellipse(tx, ty + 4, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    // Fissure axis preview lines (`+` or `x`)
    ctx.strokeStyle = blink ? '#ffe066' : '#ff5a1f';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 3]);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + (diag ? Math.PI / 4 : 0);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + Math.cos(a) * 95, ty + Math.sin(a) * 95);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.strokeStyle = blink ? '#fff5b8' : '#ff6a1f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tx, ty, outerR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (bs.action === 'forge_breath') {
    ctx.save();
    ctx.fillStyle = blink ? 'rgba(255, 110, 32, 0.24)' : 'rgba(255, 196, 66, 0.16)';
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.arc(ex, ey, 112, bs.laserAngle - 0.52, bs.laserAngle + 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = blink ? '#fff2a6' : '#ff7726';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ex, ey, 112, bs.laserAngle - 0.52, bs.laserAngle + 0.52);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 4d. Velora, The Frosted Mirror: Refracted Frost Laser Web Telegraph bouncing across active Frost Mirrors!
  if (bs.action === 'mirror_beam_telegraph' && allEnemies) {
    const mirrors = allEnemies.filter((m) => m.kind === 'ice_mirror' && m.hp > 0 && m.spawnTimer <= 0);
    if (mirrors.length > 0) {
      ctx.save();
      ctx.strokeStyle = blink ? '#ffffff' : '#80f5ff';
      ctx.lineWidth = blink ? 2 : 1;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      for (const m of mirrors) {
        ctx.lineTo(Math.round(m.x), Math.round(m.y));
      }
      // Final refracted exit ray aimed toward locked target angle
      const last = mirrors[mirrors.length - 1];
      ctx.lineTo(
        Math.round(last.x + Math.cos(bs.laserAngle) * 260),
        Math.round(last.y + Math.sin(bs.laserAngle) * 260),
      );
      ctx.stroke();
      ctx.setLineDash([]);
      for (const m of mirrors) {
        ctx.strokeStyle = blink ? '#ffffff' : '#a8f2ff';
        ctx.beginPath();
        ctx.arc(Math.round(m.x), Math.round(m.y), 14, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    return;
  }

  // 4e. Xylos, The Mycelial Overmind: Pulsing Root-Crack Burrow Emergence Target & Bioluminescent Halo!
  if (bs.action === 'burrow_dive') {
    const prog = 1 - clamp(bs.actionTimer / Math.max(0.01, bs.maxActionTimer), 0, 1);
    const tx = Math.round(bs.targetX);
    const ty = Math.round(bs.targetY);
    const r = 38;
    ctx.save();
    ctx.fillStyle = blink ? 'rgba(230, 92, 184, 0.25)' : 'rgba(163, 255, 87, 0.16)';
    ctx.beginPath();
    ctx.arc(tx, ty, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = blink ? '#d9ff8c' : '#f576d1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tx, ty, r, 0, Math.PI * 2);
    ctx.stroke();
    // Jagged root fissures cracking outward toward the emergence rim!
    ctx.strokeStyle = '#a3ff57';
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + prog * 0.4;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(Math.round(tx + Math.cos(a) * r * prog), Math.round(ty + Math.sin(a) * r * prog));
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(tx, ty, Math.max(4, Math.round(r * prog)), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (bs.action === 'biolum_barrage') {
    ctx.save();
    ctx.strokeStyle = blink ? '#d9ff8c' : '#f576d1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ex, ey, 28 + Math.sin(time * 24) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 4f. Astraeos, The Grand Astrolabe: 4-Way Orbital Beam Sightlines, Constellation Links & Gravity Pulse Rings!
  if (bs.action === 'astral_ring_telegraph') {
    ctx.save();
    ctx.strokeStyle = blink ? '#ffffff' : '#ffe382';
    ctx.lineWidth = blink ? 2 : 1;
    ctx.setLineDash([6, 4]);
    for (let k = 0; k < 4; k++) {
      const a = bs.laserAngle + (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(Math.round(ex + Math.cos(a) * 320), Math.round(ey + Math.sin(a) * 320));
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (bs.action === 'constellation_telegraph' && allEnemies) {
    const nodes = allEnemies.filter((n) => n.kind === 'star_node' && n.hp > 0 && n.spawnTimer <= 0);
    if (nodes.length >= 2) {
      const cx = ROOM_OFFSET_X + 208;
      const cy = ROOM_OFFSET_Y + 112;
      const ordered = [...nodes].sort((a, c) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(c.y - cy, c.x - cx));
      const linkCount = ordered.length >= 3 ? ordered.length : 1;
      ctx.save();
      ctx.strokeStyle = blink ? '#ffffff' : '#9ce8ff';
      ctx.lineWidth = blink ? 2 : 1;
      ctx.setLineDash([5, 4]);
      for (let i = 0; i < linkCount; i++) {
        const a = ordered[i];
        const c = ordered[(i + 1) % ordered.length];
        ctx.beginPath();
        ctx.moveTo(Math.round(a.x), Math.round(a.y));
        ctx.lineTo(Math.round(c.x), Math.round(c.y));
        ctx.stroke();
      }
      ctx.restore();
    }
    return;
  }

  if (bs.action === 'gravity_pulse') {
    const prog = 1 - clamp(bs.actionTimer / Math.max(0.01, bs.maxActionTimer), 0, 1);
    const pulling = prog < 0.5;
    const phaseProg = pulling ? 1 - prog * 2 : (prog - 0.5) * 2;
    ctx.save();
    for (let ring = 0; ring < 2; ring++) {
      const rr = Math.round(28 + ((phaseProg + ring * 0.5) % 1) * 115);
      ctx.strokeStyle = pulling ? '#d996ff' : '#ffe382';
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(ex, ey, rr, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // 5. Xanathos Mimic Eye Charge or Phase 3 Death Tyrant Awakening Aura!
  if (bs.action === 'aboleth_gaze_telegraph') {
    ctx.save();
    ctx.strokeStyle = blink ? '#ffffff' : '#ff4769';
    ctx.lineWidth = blink ? 2 : 1.2;
    ctx.setLineDash([6, 4]);
    const spread = 0.56;
    for (const idx of [-1, 0, 1]) {
      const a = bs.laserAngle + idx * spread;
      ctx.strokeStyle = idx === 0 ? (blink ? '#ffffff' : '#ff4769') : '#4af5d8';
      ctx.beginPath();
      ctx.moveTo(ex, ey - 4 + idx * 5);
      ctx.lineTo(Math.round(ex + Math.cos(a) * 320), Math.round(ey - 4 + idx * 5 + Math.sin(a) * 320));
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (bs.action === 'aboleth_maelstrom') {
    ctx.save();
    for (let ring = 0; ring < 2; ring++) {
      const phase = (time * 1.4 + ring * 0.5) % 1;
      const rr = Math.round(132 * (1 - phase) + 24);
      ctx.strokeStyle = ring === 0 ? '#4af5d8' : '#78ffe0';
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.62 * Math.sin(phase * Math.PI);
      ctx.beginPath();
      ctx.arc(ex, ey, rr, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (bs.action === 'mimic_cast' || bs.action === 'phase_transform') {
    const col =
      bs.action === 'mimic_cast' && bs.mimicEyeId
        ? EYE_DEFINITIONS[bs.mimicEyeId].color
        : '#d28aff';
    ctx.save();
    ctx.strokeStyle = blink ? '#ffffff' : col;
    ctx.lineWidth = 2;
    const r = 26 + Math.sin(time * 28) * 4;
    ctx.beginPath();
    ctx.arc(ex, ey, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/** Draws crisp pixel-art floor telegraphs & teamwork tethers for the 4-Hero Adventuring Party! */
export function drawHeroTelegraphs(
  ctx: CanvasRenderingContext2D,
  enemies: Enemy[],
  time: number,
): void {
  const blink = Math.floor(time * 20) % 2 === 0;

  // 0. Rank 4 Mythril Paragons: Guild Oath Banner Golden Floor Aura & Tether Links to Empowered Heroes!
  const banner = enemies.find((o) => o.kind === 'guild_banner' && o.hp > 0 && o.spawnTimer <= 0);
  if (banner) {
    const bx = Math.round(banner.x);
    const by = Math.round(banner.y);
    const auraR = 20 + Math.sin(time * 5.5) * 2.5;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 224, 102, 0.14)';
    ctx.beginPath();
    ctx.arc(bx, by + 2, auraR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = blink ? '#fff5b8' : '#4a90e2';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bx, by + 2, auraR, 0, Math.PI * 2);
    ctx.stroke();

    // Golden Oath Links connecting the Banner standard to every live empowered Hero!
    for (const hero of enemies) {
      if (!hero.isHero || hero.hp <= 0 || hero.spawnTimer > 0) continue;
      const hx = Math.round(hero.x);
      const hy = Math.round(hero.y);
      ctx.strokeStyle = 'rgba(255, 224, 102, 0.36)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.lineDashOffset = -time * 18;
      ctx.beginPath();
      ctx.moveTo(bx, by - 10);
      ctx.lineTo(hx, hy - 4);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(105, 179, 255, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(hx, hy + 3, hero.radius + 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const h of enemies) {
    if (!h.isHero || h.hp <= 0 || h.spawnTimer > 0 || !h.heroState) continue;
    const hs = h.heroState;
    const hx = Math.round(h.x);
    const hy = Math.round(h.y);

    // 1. Cleric's Radiant Ward Shield Ring around protected heroes!
    if (hs.radiantShieldTimer > 0) {
      ctx.save();
      ctx.strokeStyle = blink ? '#fff5b8' : '#f2c249';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hx, hy, h.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Barbarian's Glowing Crimson Blood Rage Floor Aura!
    if (hs.enraged) {
      ctx.save();
      ctx.strokeStyle = blink ? '#ff7a73' : '#cf2335';
      ctx.lineWidth = 1.5;
      const r = h.radius + 4 + Math.sin(time * 16) * 2;
      ctx.beginPath();
      ctx.arc(hx, hy + 2, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Fighter's Steel-Gold Shield Charge Lane!
    if (hs.action === 'charge_windup') {
      const len = 128;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(hs.aimAngle);
      ctx.fillStyle = blink ? 'rgba(90, 175, 255, 0.25)' : 'rgba(242, 194, 73, 0.18)';
      ctx.fillRect(0, -10, len, 20);
      ctx.strokeStyle = blink ? '#9cd0ff' : '#ffe073';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(0, -10, len, 20);
      ctx.setLineDash([]);
      ctx.strokeStyle = '#ffffff';
      const shift = (time * 85) % 20;
      for (let cx = 10 + shift; cx < len - 8; cx += 20) {
        ctx.beginPath();
        ctx.moveTo(cx - 4, -5);
        ctx.lineTo(cx + 2, 0);
        ctx.lineTo(cx - 4, 5);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Wizard's Pulsing Fiery Fireball Meteor Blast Circle(s)!
    if (hs.action === 'meteor_cast') {
      const prog = 1 - clamp(hs.actionTimer / Math.max(0.01, hs.maxActionTimer), 0, 1);
      const drawMeteorRing = (mx: number, my: number) => {
        const tx = Math.round(mx);
        const ty = Math.round(my);
        const r = 34;
        ctx.save();
        ctx.fillStyle = blink ? 'rgba(255, 86, 48, 0.24)' : 'rgba(255, 160, 52, 0.16)';
        ctx.beginPath();
        ctx.arc(tx, ty, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = blink ? '#ff5938' : '#ffd559';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(tx, ty, r, 0, Math.PI * 2);
        ctx.stroke();
        // Expanding inner ignition ring closing toward blast rim!
        ctx.strokeStyle = '#fff5b8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(tx, ty, Math.max(4, Math.round(r * prog)), 0, Math.PI * 2);
        ctx.stroke();
        // Center fiery crosshair
        ctx.fillStyle = '#fff5b8';
        ctx.fillRect(tx - 3, ty, 7, 1);
        ctx.fillRect(tx, ty - 3, 1, 7);
        ctx.restore();
      };
      drawMeteorRing(hs.targetX, hs.targetY);
      if (hs.targetX2 !== undefined && hs.targetY2 !== undefined) {
        drawMeteorRing(hs.targetX2, hs.targetY2);
      }
    }

    // 5. Cleric's Visible Pulsing Golden Healing Tether onto Wounded Ally!
    if (hs.action === 'heal_channel' && hs.healTargetId !== undefined) {
      const target = enemies.find((o) => o.id === hs.healTargetId && o.hp > 0);
      if (target) {
        ctx.save();
        ctx.strokeStyle = '#f2c249';
        ctx.lineWidth = 4;
        ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 20);
        ctx.beginPath();
        ctx.moveTo(hx, hy - 6);
        ctx.lineTo(Math.round(target.x), Math.round(target.y - 6));
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.moveTo(hx, hy - 6);
        ctx.lineTo(Math.round(target.x), Math.round(target.y - 6));
        ctx.stroke();

        // Marching golden healing beads sliding from Cleric -> Target
        for (let b = 0; b < 4; b++) {
          const t = (time * 1.6 + b * 0.25) % 1;
          const bx = Math.round(lerp(hx, target.x, t));
          const by = Math.round(lerp(hy - 6, target.y - 6, t));
          ctx.fillStyle = '#fff8bd';
          ctx.fillRect(bx - 1, by - 1, 3, 3);
        }
        ctx.restore();
      }
    }

    // 5b. Rank 2+ Fighter Bulwark Taunt: Glowing Royal-Azure Frontal Aegis Arc!
    if (hs.action === 'bulwark_taunt') {
      const a = hs.bulwarkAngle ?? 0;
      const r = h.radius + 9;
      ctx.save();
      ctx.strokeStyle = blink ? '#ffffff' : '#69b3ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(hx, hy - 2, r, a - 1.35, a + 1.35);
      ctx.stroke();
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hx, hy - 2, r + 2, a - 1.25, a + 1.25);
      ctx.stroke();
      ctx.restore();
    }

    // 5c. Rank 2+ Wizard Arcane Haste Tether onto Frontline Ally!
    if (hs.action === 'haste_tether' && hs.hasteTargetId !== undefined) {
      const target = enemies.find((o) => o.id === hs.hasteTargetId && o.hp > 0);
      if (target) {
        ctx.save();
        ctx.strokeStyle = '#c77dff';
        ctx.lineWidth = 3.5;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.moveTo(hx, hy - 6);
        ctx.lineTo(Math.round(target.x), Math.round(target.y - 6));
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.globalAlpha = 0.95;
        ctx.stroke();
        ctx.strokeStyle = '#d8a6ff';
        ctx.beginPath();
        ctx.arc(Math.round(target.x), Math.round(target.y), target.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 5d. Rank 3+ Cleric Revive Channel: Golden Resurrection Pillar & Countdown Ring over Fallen Ally!
    if (hs.action === 'revive_channel' && hs.reviveTargetId !== undefined) {
      const fallen = enemies.find((o) => o.id === hs.reviveTargetId && o.isHero && o.hp <= 0);
      if (fallen) {
        const fx = Math.round(fallen.x);
        const fy = Math.round(fallen.y);
        const prog = 1 - clamp(hs.actionTimer / Math.max(0.01, hs.maxActionTimer), 0, 1);
        ctx.save();
        // Golden beam from Cleric -> Fallen Ally
        ctx.strokeStyle = blink ? '#ffffff' : '#ffe066';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(hx, hy - 6);
        ctx.lineTo(fx, fy - 4);
        ctx.stroke();
        // Rising golden celestial pillar over fallen corpse
        ctx.fillStyle = 'rgba(255, 224, 102, 0.24)';
        ctx.fillRect(fx - 10, fy - 46, 20, 48);
        // Progress arc ring around corpse!
        ctx.strokeStyle = '#3d3018';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(fx, fy, 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#fff29c';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(fx, fy, 16, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 6. Ranger's Crisp White-Gold Aim Sightline before Snipe Arrow!
    if (hs.action === 'snipe_aim') {
      const locked = hs.actionTimer <= hs.maxActionTimer * 0.4;
      ctx.save();
      ctx.strokeStyle = locked ? (blink ? '#ffffff' : '#ff595e') : '#c7ff73';
      ctx.lineWidth = locked && blink ? 2 : 1;
      ctx.setLineDash(locked ? [4, 2] : [6, 5]);
      ctx.beginPath();
      ctx.moveTo(hx, hy - 2);
      ctx.lineTo(hx + Math.cos(hs.aimAngle) * 280, hy - 2 + Math.sin(hs.aimAngle) * 280);
      ctx.stroke();
      ctx.restore();
    }
  }
}

export function drawXanathosTentacles(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  time: number,
  phase: number,
  layer: 'back' | 'front',
  scale = 1,
  chargeGlow = 0,
): void {
  // v6.0 Phase 9: 10 Full-Scale Imperial Arch-Beholder Eyestalks proportioned to Xanathos's colossal 92x92 hull!
  // 6 upper-crown & rear stalks frame his 5-spire Imperial Crown cleanly; 4 flanking stalks sweep from his lower temples!
  const stalkDefs: { ang: number; reach: number; back: boolean; color: string }[] = [
    { ang: -2.72, reach: 61, back: true, color: '#ff4733' }, // Cinder / Disintegration
    { ang: -2.32, reach: 64, back: true, color: '#52dcff' }, // Rime / Freezing Ray
    { ang: -1.94, reach: 58, back: true, color: '#b85cff' }, // Void / Enervation
    { ang: -1.20, reach: 58, back: true, color: '#ffe066' }, // Sovereign / Telekinesis
    { ang: -0.82, reach: 64, back: true, color: '#4de05e' }, // Bile / Petrification
    { ang: -0.42, reach: 61, back: true, color: '#59a6ff' }, // Tempest / Lightning
    { ang: 3.04, reach: 56, back: false, color: '#ff5ca8' }, // Enthrall / Charm
    { ang: 2.66, reach: 54, back: false, color: '#ff9c38' }, // Nova / Fear
    { ang: 0.48, reach: 54, back: false, color: '#6ef5d8' }, // Chronos / Slow
    { ang: 0.10, reach: 56, back: false, color: '#f576d1' }, // Hex / Death Ray
  ];

  // Sphere center inside the 92x92 canvas is slightly below sprite center (+5px)
  const oxCenter = cx;
  const oyCenter = cy + 5 * scale;

  for (let i = 0; i < stalkDefs.length; i++) {
    const def = stalkDefs[i];
    if ((layer === 'back') !== def.back) continue;
    const baseA = def.ang;
    const sway = Math.sin(time * (3.0 + chargeGlow * 3.0) + i * 1.15) * (0.22 + chargeGlow * 0.12);
    const curl = Math.cos(time * (2.6 + chargeGlow * 2.5) + i * 1.45) * 0.18;
    const a = baseA + sway;

    if (phase === 3) {
      // Phase 3 Death Tyrant: 10 Haunting Spectral Ghost-Eyes orbiting with trailing cyan-violet wisps!
      const ring = i % 2;
      const spd = ring === 0 ? 1.35 : -1.1;
      const oa = time * spd + (i / stalkDefs.length) * Math.PI * 2;
      const rx = (ring === 0 ? 56 : 49) * scale;
      const ry = (ring === 0 ? 39 : 44) * scale;
      const ex = Math.round(oxCenter + Math.cos(oa) * rx);
      const ey = Math.round(oyCenter + Math.sin(oa) * ry);
      const col = i % 2 === 0 ? '#b85cff' : '#5ce1ff';
      const trailSign = spd > 0 ? -1 : 1;

      // Trailing ethereal comet wisp tail behind each floating Death Tyrant eye
      for (let t = 3; t >= 1; t--) {
        const ta = oa + trailSign * t * 0.14;
        const tx = Math.round(oxCenter + Math.cos(ta) * rx);
        const ty = Math.round(oyCenter + Math.sin(ta) * ry);
        drawPixelDisc(ctx, tx, ty, (4.2 - t * 0.9) * scale, col);
      }

      // Spectral flaming ghost-eye orb
      drawPixelDisc(ctx, ex, ey, 6.8 * scale, INK);
      drawPixelDisc(ctx, ex, ey, 5.6 * scale, col);
      drawPixelDisc(ctx, ex, ey, 3.6 * scale, '#e6fcff');
      ctx.fillStyle = INK;
      ctx.fillRect(ex - 1, ey - Math.max(1, Math.round(2 * scale)), Math.max(1, Math.round(2 * scale)), Math.max(2, Math.round(4 * scale)));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ex - Math.max(1, Math.round(2 * scale)), ey - Math.max(1, Math.round(2 * scale)), Math.max(1, Math.round(2 * scale)), Math.max(1, Math.round(2 * scale)));
    } else {
      // Phase 1-2 Arch-Beholder: 10 Towering Segmented Crimson-Armored Boss Eyestalks!
      const r0 = 26 * scale;
      const r1 = def.reach * 0.72 * scale;
      const r2 = def.reach * scale;
      const x0 = oxCenter + Math.cos(baseA) * r0;
      const y0 = oyCenter + Math.sin(baseA) * r0;
      const x1 = oxCenter + Math.cos(a + 0.24 + curl) * r1;
      const y1 = oyCenter + Math.sin(a + 0.24 + curl) * r1;
      const x2 = oxCenter + Math.cos(a - 0.14 - curl * 0.6) * r2;
      const y2 = oyCenter + Math.sin(a - 0.14 - curl * 0.6) * r2;

      const segs = 11;
      // 1. Crisp dark ink outline pass
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const inv = 1 - t;
        const sx = inv * inv * x0 + 2 * inv * t * x1 + t * t * x2;
        const sy = inv * inv * y0 + 2 * inv * t * y1 + t * t * y2;
        drawPixelDisc(ctx, sx, sy, lerp(6.6, 3.6, t) * scale + 1.2, INK);
      }
      // 2. Muscular armored crimson-obsidian segmented stalk body pass
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const inv = 1 - t;
        const sx = inv * inv * x0 + 2 * inv * t * x1 + t * t * x2;
        const sy = inv * inv * y0 + 2 * inv * t * y1 + t * t * y2;
        const r = lerp(6.2, 3.3, t) * scale;
        drawPixelDisc(ctx, sx, sy, r, s % 2 === 0 ? '#571525' : '#8c283d');
        // Upper scaled ridge specular highlight
        if (s % 2 === 1) {
          drawPixelDisc(ctx, sx - 1 * scale, sy - 1 * scale, Math.max(1, r * 0.45), '#cf5265');
        }
      }
      // 3. Sculpted Hooded Beholder Eye-Cup & Glowing Elemental Eye at Tip!
      const tipX = Math.round(x2);
      const tipY = Math.round(y2);
      const tipColor =
        chargeGlow > 0.35 && Math.floor(time * 22 + i) % 2 === 0 ? '#fff5c4' : def.color;
      drawPixelDisc(ctx, tipX, tipY, 7.2 * scale, INK);
      drawPixelDisc(ctx, tipX, tipY, 6.0 * scale, '#7d2236');
      drawPixelDisc(ctx, tipX, tipY, 4.6 * scale, '#f5eedc');
      drawPixelDisc(ctx, tipX, tipY, 3.4 * scale, tipColor);
      // Dark vertical slit pupil + crisp specular glint!
      ctx.fillStyle = INK;
      ctx.fillRect(tipX - 1, tipY - Math.max(1, Math.round(2 * scale)), Math.max(1, Math.round(2 * scale)), Math.max(2, Math.round(4 * scale)));
      ctx.fillStyle = '#ffffff';
      const gleam = Math.max(1, Math.round(2 * scale));
      ctx.fillRect(tipX - Math.max(1, Math.round(2 * scale)), tipY - Math.max(1, Math.round(2 * scale)), gleam, gleam);
    }
  }
}

export function drawBossDynamicExtras(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  time: number,
  layer: 'back' | 'front',
): void {
  const ex = Math.round(e.x);
  const ey = Math.round(e.y);

  // v4.0 Phase 2: Front-layer Staggered / Exposed Orbiting Golden Stars (+ Ignis-Kar Vent Steam!)
  if (layer === 'front' && e.bossState && (e.bossState.vulnerableTimer ?? 0) > 0) {
    const crownY = ey - e.radius - 16;
    for (let s = 0; s < 3; s++) {
      const a = time * 5.2 + (s * Math.PI * 2) / 3;
      const sx = Math.round(ex + Math.cos(a) * 18);
      const sy = Math.round(crownY + Math.sin(a) * 5);
      ctx.fillStyle = INK;
      ctx.fillRect(sx - 2, sy - 2, 5, 5);
      ctx.fillStyle = s % 2 === 0 ? '#ffe866' : '#ffffff';
      ctx.fillRect(sx - 1, sy, 3, 1);
      ctx.fillRect(sx, sy - 1, 1, 3);
    }
    if (e.kind === 'boss_ignis') {
      // Billowing white-gold overheat exhaust steam jets!
      for (const side of [-1, 1]) {
        const rise = Math.floor((time * 28 + (side > 0 ? 5 : 0)) % 14);
        const vx = ex + side * 20;
        const vy = ey - 32 - rise;
        ctx.fillStyle = '#fff5cc';
        ctx.fillRect(vx - 3, vy, 6, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(vx - 1, vy, 2, 2);
      }
    }
  }

  // BOSS 1: Ossuary Warden (78x78) — 4 orbiting floating bone-rib shield plates!
  if (e.kind === 'boss_ossuary') {
    const guarding = e.shieldActive;
    const speed = guarding ? 5.6 : 1.8;
    const radX = guarding ? 36 : 41;
    const radY = guarding ? 20 : 21;
    for (let i = 0; i < 4; i++) {
      const a = time * speed + (i * Math.PI) / 2;
      const isFront = Math.sin(a) >= 0;
      if ((layer === 'front') !== isFront) continue;
      const rx = Math.round(ex + Math.cos(a) * radX);
      const ry = Math.round(ey + 2 + Math.sin(a) * radY);
      ctx.fillStyle = guarding ? '#ffe580' : INK;
      ctx.fillRect(rx - 5, ry - 6, 10, 12);
      ctx.fillStyle = guarding ? '#fff4d4' : '#dbd0ba';
      ctx.fillRect(rx - 4, ry - 5, 8, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rx - 4, ry - 5, 2, 8);
      ctx.fillStyle = guarding ? '#e0a84a' : '#8c7e6a';
      ctx.fillRect(rx + 1, ry - 3, 3, 7);
    }
    return;
  }

  // BOSS 4: Ignis-Kar, The Iron Censer (82x82) — Twin Swinging Flaming Iron Censers on Chains!
  if (e.kind === 'boss_ignis') {
    const bs = e.bossState;
    const orbiting = bs?.action === 'censer_orbit';
    const jumpY = bs ? Math.round(bs.jumpHeight) : 0;
    const prog = orbiting && bs ? 1 - clamp(bs.actionTimer / Math.max(0.01, bs.maxActionTimer), 0, 1) : 0;
    const orbitR = orbiting ? 46 + Math.sin(prog * Math.PI) * 66 : 42;
    const baseAng = orbiting && bs ? bs.laserAngle : time * 1.9;

    for (let i = 0; i < 2; i++) {
      const a = baseAng + i * Math.PI;
      const isFront = Math.sin(a) >= 0;
      if ((layer === 'front') !== isFront) continue;
      const anchorX = ex + (i === 0 ? -27 : 27);
      const anchorY = ey - 2 - jumpY;
      const cx = Math.round(ex + Math.cos(a) * orbitR);
      const cy = Math.round(ey - jumpY + Math.sin(a) * (orbiting ? orbitR * 0.82 : 20));

      // Forged iron chain links connecting pauldron to blazing censer ball
      const steps = orbiting ? 8 : 5;
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const lx = Math.round(lerp(anchorX, cx, t));
        const ly = Math.round(lerp(anchorY, cy, t));
        ctx.fillStyle = INK;
        ctx.fillRect(lx - 2, ly - 2, 4, 4);
        ctx.fillStyle = s % 2 === 0 ? '#8c6e62' : '#d46b28';
        ctx.fillRect(lx - 1, ly - 1, 2, 2);
      }

      // Blazing spiked iron censer orb!
      drawPixelDisc(ctx, cx, cy, 10, INK);
      drawPixelDisc(ctx, cx, cy, 8.5, '#592018');
      drawPixelDisc(ctx, cx, cy, 6, '#ff5a1f');
      drawPixelDisc(ctx, cx, cy, 3.5, '#ffe066');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 1, cy - 1, 2, 2);
    }
    return;
  }

  // BOSS 5: Velora, The Frosted Mirror (80x82) — 6 Orbiting Faceted Crystal Ice Shards!
  if (e.kind === 'boss_velora') {
    const floatBob = Math.round(Math.sin(time * 5 + e.id) * 2.5) - 4;
    for (let i = 0; i < 6; i++) {
      const a = time * (e.phase === 2 ? 2.6 : 1.7) + (i / 6) * Math.PI * 2;
      const isFront = Math.sin(a) >= 0;
      if ((layer === 'front') !== isFront) continue;
      const sx = Math.round(ex + Math.cos(a) * 44);
      const sy = Math.round(ey + floatBob + Math.sin(a) * 24);
      ctx.fillStyle = INK;
      ctx.fillRect(sx - 3, sy - 5, 6, 10);
      ctx.fillStyle = i % 2 === 0 ? '#7ae8ff' : '#b8f7ff';
      ctx.fillRect(sx - 2, sy - 4, 4, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 1, sy - 3, 2, 4);
    }
    return;
  }

  // BOSS 6: Xylos, The Mycelial Overmind (86x84) — 6 Orbiting Bioluminescent Spore Globes!
  if (e.kind === 'boss_xylos') {
    for (let i = 0; i < 6; i++) {
      const a = time * (e.phase === 2 ? 2.4 : 1.5) + (i / 6) * Math.PI * 2;
      const isFront = Math.sin(a) >= 0;
      if ((layer === 'front') !== isFront) continue;
      const sx = Math.round(ex + Math.cos(a) * 46);
      const sy = Math.round(ey - 4 + Math.sin(a) * 26);
      drawPixelDisc(ctx, sx, sy, 5, INK);
      drawPixelDisc(ctx, sx, sy, 3.8, i % 2 === 0 ? '#a3ff57' : '#f576d1');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 1, sy - 1, 2, 1);
    }
    return;
  }

  // SECRET BOSS B: Xyrath, Elder Brain (90x90) — 6 Orbiting Bioluminescent Turquoise-Magenta Psi-Sparks!
  if (e.kind === 'boss_xyrath') {
    for (let i = 0; i < 6; i++) {
      const a = -time * (e.phase === 2 ? 2.5 : 1.6) + (i / 6) * Math.PI * 2;
      const isFront = Math.sin(a) >= 0;
      if ((layer === 'front') !== isFront) continue;
      const sx = Math.round(ex + Math.cos(a) * 48);
      const sy = Math.round(ey - 2 + Math.sin(a) * 28);
      drawPixelDisc(ctx, sx, sy, 5, INK);
      drawPixelDisc(ctx, sx, sy, 3.8, i % 2 === 0 ? '#5cf2de' : '#e85ce0');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 1, sy - 1, 2, 1);
    }
    return;
  }

  // BOSS 7: Astraeos, The Grand Astrolabe (86x86) — 3 Interlocking Counter-Rotating Golden Astrolabe Rings!
  if (e.kind === 'boss_astraeos') {
    const floatBob = Math.round(Math.sin(time * 5 + e.id) * 2.5) - 4;
    const cy = ey + floatBob - 2;
    const spdMult = e.phase === 2 ? 1.65 : 1.0;
    const rings: { rx: number; ry: number; tilt: number; speed: number; col: string }[] = [
      { rx: 48, ry: 20, tilt: time * 0.7 * spdMult, speed: 2.1 * spdMult, col: '#f0c451' },
      { rx: 43, ry: 18, tilt: -time * 0.9 * spdMult + 1.05, speed: -2.5 * spdMult, col: '#9ce8ff' },
      { rx: 52, ry: 22, tilt: time * 0.45 * spdMult + 2.1, speed: 1.5 * spdMult, col: '#ffe382' },
    ];
    ctx.save();
    for (let rIdx = 0; rIdx < rings.length; rIdx++) {
      const rg = rings[rIdx];
      const cosT = Math.cos(rg.tilt);
      const sinT = Math.sin(rg.tilt);
      const segs = 32;
      for (let s = 0; s < segs; s++) {
        const a = (s / segs) * Math.PI * 2;
        const isFront = Math.sin(a) >= 0;
        if ((layer === 'front') !== isFront) continue;
        const lx = Math.cos(a) * rg.rx;
        const ly = Math.sin(a) * rg.ry;
        const px = Math.round(ex + lx * cosT - ly * sinT);
        const py = Math.round(cy + lx * sinT + ly * cosT);
        ctx.fillStyle = s % 6 === 0 ? '#ffffff' : rg.col;
        ctx.fillRect(px, py, s % 6 === 0 ? 2 : 1, s % 6 === 0 ? 2 : 1);
      }
      const ba = time * rg.speed + rIdx * 2.1;
      const beadFront = Math.sin(ba) >= 0;
      if ((layer === 'front') === beadFront) {
        const bx0 = Math.cos(ba) * rg.rx;
        const by0 = Math.sin(ba) * rg.ry;
        const bx = Math.round(ex + bx0 * cosT - by0 * sinT);
        const by = Math.round(cy + bx0 * sinT + by0 * cosT);
        drawPixelDisc(ctx, bx, by, 3.5, INK);
        drawPixelDisc(ctx, bx, by, 2.5, rg.col);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx, by, 1, 1);
      }
    }
    ctx.restore();
    return;
  }

  // FINALE BOSS: Xanathos (92x92) — 10 Full-Scale Procedural Eyestalks (Phase 1-2) OR 10 Spectral Ghost Eyes (Phase 3)!
  if (e.kind === 'boss_xanathos') {
    const floatBob = Math.round(Math.sin(time * 6 + e.id) * 2.5) - 4;
    const chargeGlow =
      e.bossState?.action === 'laser_telegraph' || e.bossState?.action === 'laser_sweep' ? 0.85 : 0;
    drawXanathosTentacles(ctx, ex, ey + floatBob - 2, time, e.phase, layer, 1, chargeGlow);
  }
}
