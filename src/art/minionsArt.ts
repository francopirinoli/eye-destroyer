import { FriendlyMinionKind } from '../game/types';

const INK = '#0b0812';

export interface MinionSpriteBank {
  skeleton_warrior: [HTMLCanvasElement, HTMLCanvasElement];
  bone_archer: [HTMLCanvasElement, HTMLCanvasElement];
  revenant_knight: [HTMLCanvasElement, HTMLCanvasElement];
  mirage_decoy: [HTMLCanvasElement, HTMLCanvasElement];
}

function bake(rows: string[], pal: Record<string, string>): HTMLCanvasElement {
  const h = rows.length;
  const w = rows[0].length;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const col = pal[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

let cachedBank: MinionSpriteBank | null = null;

export function getMinionSpriteBank(): MinionSpriteBank {
  if (cachedBank) return cachedBank;

  const bonePal = {
    K: INK,
    w: '#fff9eb', // Ivory highlight
    b: '#dfd4bc', // Bone mid
    s: '#a69882', // Bone shadow
    p: '#d28aff', // Necromantic amethyst eye glow
    c: '#78f5d6', // Spectral cyan trim / soul core
    v: '#572882', // Dark violet cloak/tabard
    i: '#8f9bb0', // Steel sword / blade light
    d: '#4f596e', // Dark iron shield / helm
    g: '#e8b948', // Tarnished brass rivet / hilt
  };

  // 1. RISEN SKELETON WARRIOR (16x18): Ivory skull w/ violet eyes, rusty buckler & notched sword
  const skelA = bake(
    [
      '.....KKKKKK.....',
      '....KwwwwwwK....',
      '...KwwbbbbwwK...',
      '...KbpKbbKpbK...',
      '...KbbKssKbbK...',
      '....KbsKKsbK..K.',
      '..KKKvvccvvKKKiK',
      '.KddKbsbbsbK.KiK',
      '.KdiKbKbbKbKKigK',
      '.KdcKbsbbsbK.KK.',
      '.KddKvvccvvK....',
      '..KK.KssssK.....',
      '.....KbbKbbK....',
      '....KbbK.KbbK...',
      '....KssK.KssK...',
      '....KKK...KKK...',
    ],
    bonePal,
  );
  const skelB = bake(
    [
      '................',
      '.....KKKKKK.....',
      '....KwwwwwwK....',
      '...KwwbbbbwwK...',
      '...KbpKbbKpbK...',
      '...KbbKssKbbK.K.',
      '..KKKbsKKsbKKKiK',
      '.KddKvvccvvK.KiK',
      '.KdcKbsbbsbKKigK',
      '.KdiKbKbbKbK.KK.',
      '.KddKvvccvvK....',
      '..KK.KssssK.....',
      '....KbbK.KbbK...',
      '...KbbK...KbbK..',
      '...KssK...KssK..',
      '...KKK.....KKK..',
    ],
    bonePal,
  );

  // 2. SPECTRAL BONE ARCHER (16x18): Violet cowled skeletal marksman with curved spectral bone bow
  const archA = bake(
    [
      '....KKKKKKKK....',
      '...KvvvvvvvvK...',
      '..KvvwbbbbwvvK..',
      '..KvvbpKKpbvvK..',
      '..KvvbbssbbvvK..',
      '...KKvccccvKK.K.',
      '....KvvppvvK.KcK',
      '...KvvbbbbvvKKcK',
      '..KvvvbbbbvvcKcK',
      '...KKvccccvKKKcK',
      '....KvvvvvvK.KcK',
      '....KvvKKvvK..K.',
      '....KbbK.KbbK...',
      '....KssK.KssK...',
      '....KKK...KKK...',
      '................',
    ],
    bonePal,
  );
  const archB = bake(
    [
      '................',
      '....KKKKKKKK....',
      '...KvvvvvvvvK...',
      '..KvvwbbbbwvvK..',
      '..KvvbpKKpbvvK..',
      '..KvvbbssbbvvKK.',
      '...KKvccccvKKKcK',
      '....KvvppvvK.KcK',
      '...KvvbbbbvvcKcK',
      '..KvvvbbbbvvKKcK',
      '...KKvccccvK.KcK',
      '....KvvvvvvK..K.',
      '....KvvKKvvK....',
      '...KbbK..KbbK...',
      '...KssK..KssK...',
      '...KKK....KKK...',
    ],
    bonePal,
  );

  // 3. ARMORED REVENANT KNIGHT (20x20): Horned dark-iron helm, glowing cyan-violet visor, kite shield & greatsword!
  const revA = bake(
    [
      '..KK............KK..',
      '.KwwK..KKKKKK..KwwK.',
      '.KssKKKddddddKKKssK.',
      '..KKddiiiiiiiiiddKK.',
      '...KddiKppppKiiddK..',
      '...KddiKccccKiiddK..',
      '....KKddddddddKK..K.',
      '..KKKKvvvvvvvvKK.KpK',
      '.KddddKiggggiKddKKcK',
      '.KdiidKvvccvvKddKpcK',
      '.KdccdKiggggiKddKpgK',
      '.KdiidKvvvvvvKddKKgK',
      '.KddddKddddddKddK.K.',
      '..KddKKiiiiiiKKK....',
      '...KK.KddKKddK......',
      '.....KddK..KddK.....',
      '.....KiiK..KiiK.....',
      '.....KddK..KddK.....',
      '.....KKK....KKK.....',
      '....................',
    ],
    bonePal,
  );
  const revB = bake(
    [
      '....................',
      '..KK............KK..',
      '.KwwK..KKKKKK..KwwK.',
      '.KssKKKddddddKKKssK.',
      '..KKddiiiiiiiiiddKK.',
      '...KddiKccccKiiddKK.',
      '...KddiKppppKiiddKpK',
      '....KKddddddddKK.KcK',
      '..KKKKvvvvvvvvKKKpcK',
      '.KddddKiggggiKddKpgK',
      '.KdccdKvvccvvKddKKgK',
      '.KdiidKiggggiKddK.K.',
      '.KddddKvvvvvvKddK...',
      '..KddKKiiiiiiKKK....',
      '...KK.KddKKddK......',
      '....KddK....KddK....',
      '....KiiK....KiiK....',
      '....KddK....KddK....',
      '....KKK......KKK....',
      '....................',
    ],
    bonePal,
  );

  // 4. MIRAGE DECOY (18x18): Translucent holographic lavender-cyan mini-Beholder phantom!
  const decPal = {
    K: '#1a1030',
    p: '#d28aff',
    l: '#f0ccff',
    c: '#78f5ff',
    w: '#ffffff',
    v: '#6d30a8',
  };
  const decA = bake(
    [
      '....KK......KK....',
      '...KccK....KccK...',
      '....KpK.KK.KpK....',
      '....KKKKKKKKKK....',
      '..KKllllllllllKK..',
      '.KllppppppppppvvK.',
      '.KlppKwwwwwwKppvK.',
      'KlppKwccccccwKppvK',
      'KlppKwcwKKwcwKppvK',
      'KlppKwccccccwKppvK',
      '.KlppKwwwwwwKppvK.',
      '.KllppppppppppvvK.',
      '..KppvKwwwwKvppK..',
      '..KKvvKKKKKKvvKK..',
      '....KKKKKKKKKK....',
      '.....Kpp..ppK.....',
      '......K....K......',
      '..................',
    ],
    decPal,
  );
  const decB = bake(
    [
      '..................',
      '...KK........KK...',
      '..KccK......KccK..',
      '...KpK..KK..KpK...',
      '....KKKKKKKKKK....',
      '..KKllllllllllKK..',
      '.KllppppppppppvvK.',
      '.KlppKwwwwwwKppvK.',
      'KlppKwccccccwKppvK',
      'KlppKwcwKKwcwKppvK',
      'KlppKwccccccwKppvK',
      '.KlppKwwwwwwKppvK.',
      '.KllppppppppppvvK.',
      '..KppvKwwwwKvppK..',
      '..KKvvKKKKKKvvKK..',
      '....KKKKKKKKKK....',
      '....Kcc....ccK....',
      '..................',
    ],
    decPal,
  );

  cachedBank = {
    skeleton_warrior: [skelA, skelB],
    bone_archer: [archA, archB],
    revenant_knight: [revA, revB],
    mirage_decoy: [decA, decB],
  };
  return cachedBank;
}

export function getMinionFrame(kind: FriendlyMinionKind, animTimer: number): HTMLCanvasElement {
  const bank = getMinionSpriteBank();
  const frames = bank[kind];
  return frames[Math.floor(animTimer * 5.5) % frames.length];
}
