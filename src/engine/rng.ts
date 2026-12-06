export class SeededRNG {
  private state: number;
  public readonly seedString: string;

  constructor(seedInput?: string | number) {
    if (typeof seedInput === 'number') {
      this.state = seedInput >>> 0;
      this.seedString = SeededRNG.numberToCode(this.state);
    } else if (typeof seedInput === 'string' && seedInput.trim().length > 0) {
      this.seedString = seedInput.trim().toUpperCase();
      this.state = SeededRNG.hashString(this.seedString);
    } else {
      const randomVal = (Math.random() * 0xffffffff) >>> 0;
      this.seedString = SeededRNG.numberToCode(randomVal || 0x1337beef);
      // Always derive initial state from seedString so sharing or retrying the seed is 100% deterministic
      this.state = SeededRNG.hashString(this.seedString);
    }
  }

  static hashString(str: string): number {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) || 0x9e3779b9;
  }

  static numberToCode(n: number): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let v = n >>> 0;
    let out = 'EYE-';
    for (let i = 0; i < 4; i++) {
      out += chars[v % chars.length];
      v = Math.floor(v / chars.length) ^ ((n >>> (i * 5)) & 0x1f);
    }
    return out;
  }

  /** Mulberry32 deterministic float in [0, 1) */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  int(min: number, maxInclusive: number): number {
    return Math.floor(this.range(min, maxInclusive + 1));
  }

  chance(probability: number): boolean {
    return this.next() < probability;
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }

  shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }

  fork(salt: number): SeededRNG {
    return new SeededRNG((this.state ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0);
  }

  /** Returns the internal 32-bit PRNG state for deterministic autosave/restore. */
  getState(): number {
    return this.state >>> 0;
  }

  /** Reconstructs an exact SeededRNG stream from a saved seed code + internal state. */
  static fromState(seedString: string, state: number): SeededRNG {
    const rng = new SeededRNG(seedString);
    rng.state = state >>> 0;
    return rng;
  }
}
