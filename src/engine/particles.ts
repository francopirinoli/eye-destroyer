import { FloorDecal, FloatingText, Particle, Shockwave } from '../game/types';

export class ParticleSystem {
  public particles: Particle[] = [];
  public shockwaves: Shockwave[] = [];
  public texts: FloatingText[] = [];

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
    for (let i = 0; i < count; i++) {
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
    for (let i = 0; i < count; i++) {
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
        glow,
      });
    }
  }

  spawnShockwave(x: number, y: number, maxRadius: number, color: string, duration = 0.25): void {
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
    if (decals.length >= 64) {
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
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const progress = 1 - s.life / s.maxLife;
      s.radius = 4 + (s.maxRadius - 4) * (1 - Math.pow(1 - progress, 2));
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.texts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= 0.92;
    }
  }
}
