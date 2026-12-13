import { ResolvedGraphicsQuality } from '../game/settings';
import { FloorDecal, FloatingText, Particle, Shockwave } from '../game/types';

export class ParticleSystem {
  public particles: Particle[] = [];
  public shockwaves: Shockwave[] = [];
  public texts: FloatingText[] = [];

  private performanceMode: ResolvedGraphicsQuality = 'high';
  private maxParticles = 240;
  private maxShockwaves = 18;
  private maxTexts = 30;
  private maxDecals = 64;

  setPerformanceMode(mode: ResolvedGraphicsQuality): void {
    this.performanceMode = mode;
    if (mode === 'performance') {
      this.maxParticles = 96;
      this.maxShockwaves = 9;
      this.maxTexts = 16;
      this.maxDecals = 28;
    } else {
      this.maxParticles = 240;
      this.maxShockwaves = 18;
      this.maxTexts = 30;
      this.maxDecals = 64;
    }
    if (this.particles.length > this.maxParticles) {
      this.particles.length = this.maxParticles;
    }
    if (this.shockwaves.length > this.maxShockwaves) {
      this.shockwaves.length = this.maxShockwaves;
    }
    if (this.texts.length > this.maxTexts) {
      this.texts.length = this.maxTexts;
    }
  }

  getLimits(): { maxParticles: number; maxShockwaves: number; maxTexts: number; maxDecals: number } {
    return {
      maxParticles: this.maxParticles,
      maxShockwaves: this.maxShockwaves,
      maxTexts: this.maxTexts,
      maxDecals: this.maxDecals,
    };
  }

  clearTransient(): void {
    this.particles.length = 0;
    this.shockwaves.length = 0;
    this.texts.length = 0;
  }

  spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    speedMin: number,
    speedMax: number,
    lifeMin: number,
    lifeMax: number,
    size = 2,
    gravity = 0,
  ): void {
    const scaledCount = this.performanceMode === 'performance' ? Math.max(1, Math.round(count * 0.55)) : count;
    const room = this.maxParticles - this.particles.length;
    if (room <= 0) return;
    const n = Math.min(scaledCount, room);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const life = lifeMin + Math.random() * (lifeMax - lifeMin);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life,
        maxLife: life,
        size: size + (Math.random() < 0.35 ? 1 : 0),
        color,
        gravity,
        glow: false,
      });
    }
  }

  spawnDirected(
    x: number,
    y: number,
    angle: number,
    spread: number,
    count: number,
    color: string,
    speedMin: number,
    speedMax: number,
    lifeMin: number,
    lifeMax: number,
    size = 2,
    glow = true,
  ): void {
    const scaledCount = this.performanceMode === 'performance' ? Math.max(1, Math.round(count * 0.55)) : count;
    const room = this.maxParticles - this.particles.length;
    if (room <= 0) return;
    const n = Math.min(scaledCount, room);
    const allowGlow = glow && this.performanceMode !== 'performance';
    for (let i = 0; i < n; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const life = lifeMin + Math.random() * (lifeMax - lifeMin);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life,
        maxLife: life,
        size,
        color,
        gravity: 0,
        glow: allowGlow,
      });
    }
  }

  spawnShockwave(x: number, y: number, maxRadius: number, color: string, duration = 0.25): void {
    if (this.shockwaves.length >= this.maxShockwaves) {
      // Recycle oldest shockwave slot in-place to keep zero GC pressure
      const oldest = this.shockwaves[0];
      oldest.x = x;
      oldest.y = y;
      oldest.radius = 4;
      oldest.maxRadius = maxRadius;
      oldest.life = duration;
      oldest.maxLife = duration;
      oldest.color = color;
      return;
    }
    this.shockwaves.push({
      x,
      y,
      radius: 4,
      maxRadius,
      life: duration,
      maxLife: duration,
      color,
    });
  }

  spawnText(x: number, y: number, text: string, color: string, life = 0.7): void {
    if (this.texts.length >= this.maxTexts) {
      this.texts.shift();
    }
    this.texts.push({
      x,
      y,
      vy: -22,
      text,
      color,
      life,
      maxLife: life,
    });
  }

  addDecal(decals: FloorDecal[], x: number, y: number, kind: FloorDecal['kind'], color: string, radius: number): void {
    while (decals.length >= this.maxDecals) {
      decals.shift();
    }
    decals.push({
      x: Math.round(x),
      y: Math.round(y),
      kind,
      color,
      radius,
      seed: Math.floor(Math.random() * 9999),
    });
  }

  update(dt: number): void {
    // O(1) swap-pop loop eliminates O(n) Array.splice shifts during chaotic 8-eye bursts!
    let pLen = this.particles.length;
    for (let i = pLen - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        pLen--;
        if (i !== pLen) this.particles[i] = this.particles[pLen];
        this.particles.pop();
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }

    let sLen = this.shockwaves.length;
    for (let i = sLen - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        sLen--;
        if (i !== sLen) this.shockwaves[i] = this.shockwaves[sLen];
        this.shockwaves.pop();
        continue;
      }
      const progress = 1 - s.life / s.maxLife;
      s.radius = 4 + (s.maxRadius - 4) * (1 - Math.pow(1 - progress, 2));
    }

    let tLen = this.texts.length;
    for (let i = tLen - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) {
        tLen--;
        if (i !== tLen) this.texts[i] = this.texts[tLen];
        this.texts.pop();
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= 0.92;
    }
  }
}
