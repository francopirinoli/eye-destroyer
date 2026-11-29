import { CentralLensId, EyeId, ScrollId } from '../game/types';

const INK = '#0b0812';

function createCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function bake(rows: string[], palette: Record<string, string>): HTMLCanvasElement {
  const h = rows.length;
  const w = rows[0].length;
  const c = createCanvas(w, h);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const col = palette[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

export interface ItemSpriteAtlas {
  // 16 bespoke 16x16 Relic pixel sprites keyed by relicId
  relics: Record<string, HTMLCanvasElement>;
  // 8 bespoke 16x16 floating Pedestal Eye Orbs
  eyeOrbs: Record<EyeId, HTMLCanvasElement>;
  // 3 bespoke 16x16 Central Eye Lens artifacts
  lenses: Record<CentralLensId, HTMLCanvasElement>;
  // 3 room-themed 30x22 pedestals
  pedestals: {
    reliquary: HTMLCanvasElement;
    shop: HTMLCanvasElement;
    pact: HTMLCanvasElement;
  };
  // 6 bespoke 14x14 Scroll & Rune sprites
  scrolls: Record<ScrollId, HTMLCanvasElement>;
  // Interactive Altar of Grafting machines & Gaze Arena Challenge Idol (28x32)
  machines: {
    reroll: HTMLCanvasElement;
    fusion: HTMLCanvasElement;
    blood_bowl: HTMLCanvasElement;
    arena_idol: HTMLCanvasElement;
    arena_idol_spent: HTMLCanvasElement;
  };
  // Locked Dungeon Treasure Chests (28x24 — Iron & Gilded, closed & opened)
  chests: {
    ironClosed: HTMLCanvasElement;
    ironOpen: HTMLCanvasElement;
    gildedClosed: HTMLCanvasElement;
    gildedOpen: HTMLCanvasElement;
  };
  // Animated pickups & HUD icons (multi-frame where animated)
  pickups: {
    heart_full: HTMLCanvasElement[];
    heart_half: HTMLCanvasElement[];
    heart_empty: HTMLCanvasElement;
    heart_astral: HTMLCanvasElement[];
    bone_armor: HTMLCanvasElement[];
    tooth: HTMLCanvasElement[];
    key: HTMLCanvasElement[];
    key_world: HTMLCanvasElement[];
    bomb: HTMLCanvasElement[];
    bomb_world: HTMLCanvasElement[];
    bomb_live: HTMLCanvasElement[];
    charge_mote: HTMLCanvasElement[];
  };
}

function buildRelicSprites(): Record<string, HTMLCanvasElement> {
  const relics: Record<string, HTMLCanvasElement> = {};

  // 1. Split Cornea — Twin conjoined golden irises in one wide sclera
  relics.split_cornea = bake(
    [
      '................',
      '....KKKKKKKK....',
      '..KKwwwwwwwwKK..',
      '.KwwswwwwwwswwK.',
      'KwwKggKwwKggKwwK',
      'KwKgygKwwKgygKwK',
      'KwKgKgKwwKgKgKwK',
      'KwKggwKwwKggwKwK',
      'KwwKKKwwwwKKKwwK',
      '.KwwsswwwwsswwK.',
      '..KKssssssssKK..',
      '....KKKKKKKK....',
      '.....KddddK.....',
      '......KKKK......',
      '................',
      '................',
    ],
    { K: INK, w: '#f0e6d2', s: '#bfb3a0', g: '#e8a832', y: '#fff3a8', d: '#694124' },
  );

  // 2. Homing Iris — Occult violet brass compass-eye
  relics.homing_iris = bake(
    [
      '.......KK.......',
      '......KggK......',
      '....KKgKKgKK....',
      '...KgpppppggK...',
      '..KgppvvvppgK...',
      '.KgpvvlllvvpgK..',
      'KgppvlKwlvlppgK.',
      'KggpvlKKlvlpggK.',
      'KgppvvlllvvppgK.',
      '.KgppvvvvvppgK..',
      '..KgpppppppgK...',
      '...KKggggggKK...',
      '.....KKggKK.....',
      '......KggK......',
      '.......KK.......',
      '................',
    ],
    { K: INK, g: '#cfa042', p: '#5c2685', v: '#9e47e6', l: '#e1a8ff', w: '#ffffff' },
  );

  // 3. Bouncing Vitreous — Faceted cyan prism orb
  relics.bouncing_vitreous = bake(
    [
      '.......KK.......',
      '......KwwK......',
      '.....KwlccK.....',
      '....KwlcccdK....',
      '...KwlccccddK...',
      '..KwlccwwccddK..',
      '.KwlccwllcccddK.',
      'KwlcccwllccccddK',
      'KdlccccccccddddK',
      '.KdlccccccddddK.',
      '..KdlccccddddK..',
      '...KddccddddK...',
      '....KddddddK....',
      '.....KddddK.....',
      '......KKKK......',
      '................',
    ],
    { K: INK, w: '#ffffff', l: '#b8f7ff', c: '#48cae4', d: '#1c6d8c' },
  );

  // 4. Aether Float — Glowing levitation wing-feather with rune ring
  relics.aether_float = bake(
    [
      '..........KKKK..',
      '.........KwwwwK.',
      '........KwllllK.',
      '.......KwllcccK.',
      '......KwllcccdK.',
      '.....KwllcccddK.',
      '....KwllcccdKK..',
      '...KwlKccddK....',
      '..KwlKccddK.....',
      '..KwKccddK......',
      '.KwKccKK........',
      '.KggKK...cccc...',
      '.KggK..ccwwwwcc.',
      '..KK....cccccc..',
      '................',
      '................',
    ],
    { K: INK, w: '#ecfff8', l: '#99f5d5', c: '#45cfa5', d: '#1e7863', g: '#d9b152' },
  );

  // 5. Glass Lens — Tarnished brass magnifying monocle-lens
  relics.glass_lens = bake(
    [
      '....KKKKKKKK....',
      '..KKggggggggKK..',
      '.KgbbwwwwccbbgK.',
      '.KgbwwlcccccbgK.',
      'KgbwwlcccccccbgK',
      'KgbwlccccccccbgK',
      'KgbccccccccddbgK',
      'KgbcccccccdddbgK',
      '.KgbcccccdddbgK.',
      '.KgbbcccdddbbgK.',
      '..KKggggggggKK..',
      '....KKKKKggK....',
      '.........KgbK...',
      '..........KgbK..',
      '...........KggK.',
      '............KK..',
    ],
    { K: INK, g: '#e0ad42', b: '#875b20', w: '#ffffff', l: '#d6f8ff', c: '#70c4db', d: '#346982' },
  );

  // 6. Caffeinated Nerves (quick_blink) — Crackling electric alchemy vial
  relics.quick_blink = bake(
    [
      '.....KKKKKK.....',
      '.....KbbbbK.....',
      '......KggK......',
      '.....KggggK.....',
      '....KgwwwwgK....',
      '...KgwccccwgK...',
      '..KgwccwwccwgK..',
      '..KgwcwywccwgK..',
      '..KgwccwyccwgK..',
      '..KgwcwywccwgK..',
      '..KgwccwwccwgK..',
      '...KgccccccgK...',
      '...KgddddddgK...',
      '....KggggggK....',
      '.....KKKKKK.....',
      '................',
    ],
    { K: INK, b: '#8c5838', g: '#9ca8b8', w: '#ffffff', c: '#54e8d4', y: '#ffe66d', d: '#1d7874' },
  );

  // 7. Bloodshot Fury — Veined blazing arterial crimson eyeball
  relics.bloodshot_fury = bake(
    [
      '....KKKKKKKK....',
      '..KKrrrrrrrrKK..',
      '.KrrwwrwwrwwrrK.',
      '.KrwrrwrrwrrwrK.',
      'KrwwrKKKKKKrwwrK',
      'KrwrKrrrrrrKrwrK',
      'KrwKrrryyrrrKwrK',
      'KrwKrrryKrryKwrK',
      'KrwKrrryyrrrKwrK',
      'KrwrKrrrrrrKrwrK',
      '.KrwrrKKKKrrwrK.',
      '.KrrwrrrrrrwrrK.',
      '..KKrrrrrrrrKK..',
      '....KKKKKKKK....',
      '................',
      '................',
    ],
    { K: INK, r: '#d92638', w: '#f0dfd8', y: '#ffbd4a' },
  );

  // 8. Paranoid Reflex — Spiky starburst panic eye
  relics.paranoid_reflex = bake(
    [
      '.......KK.......',
      '..K...KooK...K..',
      '.KoK..KooK..KoK.',
      '..KoKKKwwKKKoK..',
      '...KwwrwwrwwK...',
      '..KwwKrrrrKwwK..',
      'KKowKrrwwrrKwoKK',
      'KoooKrKwKrrKoooK',
      'KKowKrrwwrrKwoKK',
      '..KwwKrrrrKwwK..',
      '...KwwrwwrwwK...',
      '..KoKKKwwKKKoK..',
      '.KoK..KooK..KoK.',
      '..K...KooK...K..',
      '.......KK.......',
      '................',
    ],
    { K: INK, o: '#ff7a4d', r: '#e03647', w: '#fff2e6' },
  );

  // 9. Vampiric Fangs — Ivory fangs dripping ruby blood
  relics.vampiric_fangs = bake(
    [
      '................',
      '..KKKKKKKKKKKK..',
      '.KggggggggggggK.',
      'KggrrrrrrrrrrggK',
      'KggKKKrrrrKKKggK',
      '.KKwwwKrrKwwwKK.',
      '..KwwwKrrKwwwK..',
      '..KwwsK..KwwsK..',
      '...KwsK..KwsK...',
      '...KwK....KwK...',
      '...KrK....KrK...',
      '....K......K....',
      '...KrK..........',
      '...KrrK....KrK..',
      '....KK.....KK...',
      '................',
    ],
    { K: INK, g: '#7a2232', r: '#e0283c', w: '#f5eedc', s: '#b5aa95' },
  );

  // 10. Inkwell Gland — Occult inkbottle with dripping black-violet ichor & bone quill
  relics.inkwell_gland = bake(
    [
      '..........KKKK..',
      '.........KwwwwK.',
      '........KwwssK..',
      '....KKKKKwsKK...',
      '....KppppwK.....',
      '....KvvvpwK.....',
      '...KKppppKK.....',
      '..KggvvvvggK....',
      '.KgvvllvvvvgK...',
      '.KgvvlvvvvvgK...',
      '.KgvvvvvvvvgK...',
      '.KgvvddddddgK...',
      '.KgddddddddgK...',
      '..KggggggggK....',
      '...KKKKKKKK.....',
      '................',
    ],
    { K: INK, w: '#f2e8d5', s: '#a89c88', g: '#5a536b', p: '#9d4edd', v: '#3c1461', l: '#d699ff', d: '#1d0930' },
  );

  // 11. Third-Eye Crown — Gilded antique crown cradling a luminous central eye
  relics.third_eye_crown = bake(
    [
      '................',
      '..K....KK....K..',
      '.KgK..KyyK..KgK.',
      '.KgyK.KgyK.KygK.',
      'KgbyKKgyygKKybgK',
      'KgbyygKwwKgyybgK',
      'KgbbggwccwggbbgK',
      'KgbbggwcKwggbbgK',
      'KgbbggwccwggbbgK',
      'KgbbbbKwwKbbbbgK',
      '.KggggggggggggK.',
      '.KbbbbbbbbbbbbK.',
      '..KKKKKKKKKKKK..',
      '................',
      '................',
      '................',
    ],
    { K: INK, y: '#fff3a8', g: '#e8b33c', b: '#8f5d1a', w: '#ffffff', c: '#66e3ff' },
  );

  // 12. Twin-Linked Nerve — Intertwined glowing gold & cyan synaptic helix
  relics.twin_nerve = bake(
    [
      '....KK....KK....',
      '...KccK..KggK...',
      '..KcwccKKgyggK..',
      '...KccKggKccK...',
      '....KKgyggKK....',
      '.....KggccK.....',
      '....KccKggK.....',
      '...KcwccKggK....',
      '...KccKgyggK....',
      '....KKgKKcKK....',
      '...KgyggKccK....',
      '..KggKcwccK.....',
      '...KK..KK.......',
      '................',
      '................',
      '................',
    ],
    { K: INK, c: '#4cd8ff', w: '#ffffff', g: '#e8b33c', y: '#fff5b8' },
  );

  // 13. Polyp Stalk — Wriggling slate-blue extra eye tentacle bud
  relics.polyp_stalk = bake(
    [
      '.....KKKKKK.....',
      '...KKppppppKK...',
      '..KppwwwwwpppK..',
      '..KpwyyKyywppK..',
      '..KpwyKKKywppK..',
      '..KppwwwwwpppK..',
      '...KKssllssKK...',
      '.....KslmsK.....',
      '....KslmmsK.....',
      '...KslmmsK......',
      '...KsmmsK.......',
      '....KsmmsK......',
      '.....KsmmsK.....',
      '......KddsK.....',
      '.......KKK......',
      '................',
    ],
    { K: INK, p: '#c74c7c', w: '#fff0e6', y: '#ffd257', l: '#6e8ead', m: '#445a75', s: '#2c3d52', d: '#1d2736' },
  );

  // 14. Ossified Hide (bone_carapace_plate) — Ribbed pale ivory carapace shield
  relics.bone_carapace_plate = bake(
    [
      '...KKKKKKKKKK...',
      '..KbbbbbbbbbbK..',
      '.KblbbbbbbbbsbK.',
      '.KbllbbbbbbssbK.',
      'KbblKbbbbbbKssbK',
      'KbblbbbbbbbbssbK',
      'KbbbKbbbbbbKssbK',
      'KbbbbbbbbbbbssbK',
      '.KbbKbbbbbbKsbK.',
      '.KbbbbbbbbbbssK.',
      '..KbbbssssssbK..',
      '...KbbsssssbK...',
      '....KbbsssbK....',
      '.....KbbbsK.....',
      '......KKKK......',
      '................',
    ],
    { K: INK, l: '#ffffff', b: '#e8dec8', s: '#9e927c' },
  );

  // 15. Cursed Monocle — Cracked brass-and-violet monocle with dangling chain
  relics.cursed_monocle = bake(
    [
      '...KKKKKKKK.....',
      '..KggggggggK....',
      '.KgvvvllvvvgK...',
      'KgvvllKlvvvvgK..',
      'KgvvlKvvKvvvgK..',
      'KgvvvKvvvKvvgK..',
      'KgvvvvvvddvvgK..',
      '.KgvvvvddddgK...',
      '..KggggggggKK...',
      '...KKKKKKKK.KgK.',
      '.............KgK',
      '............KgK.',
      '.............KgK',
      '............KgK.',
      '.............KK.',
      '................',
    ],
    { K: INK, g: '#e0ad42', v: '#9e38d9', l: '#f0b8ff', d: '#471569' },
  );

  // 16. Cataract Veil — Misty ghostly veil draped over pale glowing eye
  relics.cataract_veil = bake(
    [
      '....KKKKKKKK....',
      '...KllllllllK...',
      '..KlwwwwwwwwlK..',
      '.KlwwccwwccwwlK.',
      '.KlwccwwwwccwlK.',
      'KlwwcwwKKwwcwwlK',
      'KlwwcwwKKwwcwwlK',
      'KlwwccwwwwccwwlK',
      '.KlwccclllccwlK.',
      '.KlcccllllccclK.',
      '.KlcclKllKlccK..',
      '..KlcK.KlK.KcK..',
      '..KccK..K..KcK..',
      '...KK......KK...',
      '................',
      '................',
    ],
    { K: INK, w: '#ffffff', l: '#cfeef2', c: '#7fa8b8' },
  );

  return relics;
}

function buildEyeOrbs(): Record<EyeId, HTMLCanvasElement> {
  const makeOrb = (
    rim: string,
    mid: string,
    bright: string,
    pupil: string,
    style:
      | 'amber'
      | 'cinder'
      | 'rime'
      | 'bile'
      | 'tempest'
      | 'void'
      | 'ossuary'
      | 'sovereign'
      | 'enthrall'
      | 'leech'
      | 'hive'
      | 'mirror'
      | 'nova'
      | 'gravity'
      | 'thorn'
      | 'mortar'
      | 'chronos'
      | 'wraith'
      | 'hex'
      | 'halo',
  ): HTMLCanvasElement => {
    const pal = { K: INK, r: rim, m: mid, b: bright, p: pupil, w: '#ffffff', s: '#ebe2cf' };
    const grids: Record<typeof style, string[]> = {
      amber: [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrssssssssrrK.',
        '.KrsKmmmmmmKsrK.',
        'KrsKmmbbbbmmKsrK',
        'KrsKmbbppbbmKsrK',
        'KrsKmbpwppbmKsrK',
        'KrsKmbbppbbmKsrK',
        'KrsKmmbbbbmmKsrK',
        '.KrsKmmmmmmKsrK.',
        '.KrrssssssssrrK.',
        '..KKrrrrrrrrKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
      ],
      cinder: [
        '.....b....b.....',
        '...bKKKKKKKKb...',
        '..KKrrrrrrrrKK..',
        '.KrrmmbbbbmmrrK.',
        'KrmmbbbppbbbmmrK',
        'KrmbbbppppbbbmrK',
        'KrmbbbpwppbbbmrK',
        'KrmbbbppppbbbmrK',
        'KrmmbbbppbbbmmrK',
        '.KrrmmbbbbmmrrK.',
        '..KKrrrrrrrrKK..',
        '....KKKKKKKK....',
        '.....b....b.....',
        '................',
        '................',
        '................',
      ],
      rime: [
        '.......bK.......',
        '....bKKrrKKb....',
        '..bKrrbbbbbrKb..',
        '.KrrbbmmmmbbrrK.',
        'KrrbmbbppbbmbrrK',
        'KrrmbbpwwpbbmrrK',
        'KrrmbbppppbbmrrK',
        'KrrbmbbppbbmbrrK',
        '.KrrbbmmmmbbrrK.',
        '..bKrrbbbbbrKb..',
        '....bKKrrKKb....',
        '.......bK.......',
        '................',
        '................',
        '................',
        '................',
      ],
      bile: [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrbbmmmmmmrrK.',
        '.KrbbwmmmmbmmrK.',
        'KrmmbbmppmbbmmrK',
        'KrmmmmppppmmmmrK',
        'KrmmmmpwppmmmmrK',
        'KrmmmmppppbbmmrK',
        'KrmmbmmppmmbmmrK',
        '.KrrbbbbmmmmrrK.',
        '..KKrrrrrrrrKK..',
        '....KKKbbKKK....',
        '.......bb.......',
        '.......mm.......',
        '................',
        '................',
      ],
      tempest: [
        '..b...KKKK...b..',
        '...bKKrrrrKKb...',
        '..KrrbbbbbbbrK..',
        '.KrrbbwwwwbbrrK.',
        'KrrbbwbbbbwbbrrK',
        'KrrbwbbwwbbwbrrK',
        'KrrbwbbwwbbwbrrK',
        'KrrbbwbbbbwbbrrK',
        '.KrrbbwwwwbbrrK.',
        '..KrrbbbbbbbrK..',
        '...bKKrrrrKKb...',
        '..b...KKKK...b..',
        '................',
        '................',
        '................',
        '................',
      ],
      void: [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrppbbbbpprrK.',
        '.KrppbbppbbpprK.',
        'KrppbbpwwpbbpprK',
        'KrpbbppwwppbbprK',
        'KrppbbpwwpbbpprK',
        'KrpbbppbbppbbprK',
        'KrppbbppppbbpprK',
        '.KrrpbbbbbbprrK.',
        '..KKrrrrrrrrKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
        '................',
      ],
      ossuary: [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrmmmmmmmmrrK.',
        '.KrmmrmmmrmmmrK.',
        'KrmmmmppppmmmmrK',
        'KrmmmppwwppmmmrK',
        'KrmmmppwwppmmmrK',
        'KrmmmmppppmmmmrK',
        'KrmmmrmmmrmmmmrK',
        '.KrrmmmmmmmmrrK.',
        '..KKrrrrrrrrKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
        '................',
      ],
      sovereign: [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrbbbbbbbbrrK.',
        '.KrbmmmmmmmmbrK.',
        'KrbmmbbbbbbmmbrK',
        'KrbmmbwwwwbmmbrK',
        'KrbmmbwppwbmmbrK',
        'KrbmmbwwwwbmmbrK',
        'KrbmmbbbbbbmmbrK',
        '.KrbmmmmmmmmbrK.',
        '.KrrbbbbbbbbrrK.',
        '..KKrrrrrrrrKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
      ],
      enthrall: [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrbbmmmmbbrrK.',
        '.KrbmmbbbbmmbrK.',
        'KrbmbbmmmmbbmbrK',
        'KrbmbmwwwwmbmbrK',
        'KrbmbmwppwmbmbrK',
        'KrbmbmwwwwmbmbrK',
        'KrbmbbmmmmbbmbrK',
        '.KrbmmbbbbmmbrK.',
        '.KrrbbmmmmbbrrK.',
        '..KKrrrrrrrrKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
      ],
      leech: [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrwwrrrrwwrrK.',
        '.KrrmmmmmmmmrrK.',
        'KrmmbbmmmmbbmmrK',
        'KrmmbmppppmbmmrK',
        'KrmmbmpwwpmbmmrK',
        'KrmmbmppppmbmmrK',
        'KrmmmmmmmmmmmmrK',
        '.KrrmmwrrwmmrrK.',
        '..KKrrrrrrrrKK..',
        '....KKKmmKKK....',
        '.......mm.......',
        '................',
        '................',
        '................',
      ],
      hive: [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrbbKbbKbbbrK.',
        '.KrbbmKmmKbmbrK.',
        'KrKKKKmbbmKKKKrK',
        'KrbmmKbwwbKmmbrK',
        'KrbmmKbppbkmmbrK',
        'KrKKKKmbbmKKKKrK',
        'KrrbbmKmmKbmbrK.',
        '.KrrbbKbbKbbbrK.',
        '..KKrrrrrrrrKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
        '................',
      ],
      mirror: [
        '.......KK.......',
        '.....KKrrKK.....',
        '...KKrrbbbrKK...',
        '..KrrbbwwbbrrK..',
        '.KrrbbwmmwbbrrK.',
        'KrrbbwmwwmwbbrrK',
        'KrrbbwmwwmwbbrrK',
        '.KrrbbwmmwbbrrK.',
        '..KrrbbwwbbrrK..',
        '...KKrrbbbrKK...',
        '.....KKrrKK.....',
        '.......KK.......',
        '................',
        '................',
        '................',
        '................',
      ],
      nova: [
        '.......bb.......',
        '..b..KKKKKK..b..',
        '...KKrrrrrrKK...',
        '..KrrbbbbbbbrK..',
        '.KrrbbwwwwbbrrK.',
        'bKrbwwmwwmwwbrKb',
        'bKrbwmwwwwmwbrKb',
        'bKrbwwmwwmwwbrKb',
        '.KrrbbwwwwbbrrK.',
        '..KrrbbbbbbbrK..',
        '...KKrrrrrrKK...',
        '..b..KKKKKK..b..',
        '.......bb.......',
        '................',
        '................',
        '................',
      ],
      gravity: [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrbbmmmmbbrrK.',
        '.KrbmKKKKKKmbrK.',
        'KrbmKKppppKKmbrK',
        'KrmwKppppppKwmrK',
        'KrmmKppppppKmmrK',
        'KrmwKppppppKwmrK',
        'KrbmKKppppKKmbrK',
        '.KrbmKKKKKKmbrK.',
        '.KrrbbmmmmbbrrK.',
        '..KKrrrrrrrrKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
      ],
      thorn: [
        '..K....KK....K..',
        '..KmKKKKKKKKmK..',
        '..KKrrrrrrrrKK..',
        '.KrrmmmmmmmmrrK.',
        'KmmrmbbbbbbmrmmK',
        'K.KrmbppppbmrK.K',
        'KmmrmbpwwpbmrmmK',
        'K.KrmbppppbmrK.K',
        'KmmrmbbbbbbmrmmK',
        '.KrrmmmmmmmmrrK.',
        '..KKrrrrrrrrKK..',
        '..KmKKKKKKKKmK..',
        '..K....KK....K..',
        '................',
        '................',
        '................',
      ],
      mortar: [
        '....KKKKKKKK....',
        '..KKrrrbbKKrKK..',
        '.KrrrrrbbmrrrrK.',
        '.KrrrmmbbmmrrrK.',
        'KrrrmbwwwwbmrrrK',
        'KrbbbwmppmwbbbrK',
        'KrbbmmpwwpmmbbrK',
        'KrrrmbwwwwbmrrrK',
        '.KrrrmmbbmmrrrK.',
        '.KrrrrrbbmrrrrK.',
        '..KKrrrrrrrrKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
        '................',
      ],
      chronos: [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrbbbwwbbbrrK.',
        '.KrbmmmmmmmmbrK.',
        'KrbmmmbwwbmmmbrK',
        'KrbmmmbwwbmmmbrK',
        'KrwbmmbwwwwwbwrK',
        'KrbmmmbppbbbbbrK',
        'KrbmmmmmmmmmmbrK',
        '.KrbmmmmmmmmbrK.',
        '.KrrbbbwwbbbrrK.',
        '..KKrrrrrrrrKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
      ],
      wraith: [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrbbbbbbbbrrK.',
        '.KrbbwwwwwwbbrK.',
        'KrbbwwmmmmwwbbrK',
        'KrbwwmmppmmwwbrK',
        'KrbwwmppppmwwbrK',
        'KrbwwmmppmmwwbrK',
        'KrbbwwmmmmwwbbrK',
        '.KrrbbbbbbbbrrK.',
        '..KKrrmmmmrKKK..',
        '...KmK.KmmK.K...',
        '...KK..KbbK.....',
        '.......KKK......',
        '................',
        '................',
      ],
      hex: [
        '.KK..........KK.',
        '.KrrKKKKKKKKrrK.',
        '..KKrrrrrrrrKK..',
        '.KrrmmbbbbmmrrK.',
        'KrmmbbmppmbbmmrK',
        'KrmbbbmppmbbbmrK',
        'KrmbbbmpwmbbbmrK',
        'KrmbbbmppmbbbmrK',
        'KrmmbbmppmbbmmrK',
        '.KrrmmbbbbmmrrK.',
        '..KKrrrrrrrrKK..',
        '....KKKmmKKK....',
        '......KKKK......',
        '................',
        '................',
        '................',
      ],
      halo: [
        '...KKKKKKKKKK...',
        '..KsswwwwwwssK..',
        '...KKKKKKKKKK...',
        '..KKrrrrrrrrKK..',
        '.KrrbbbbbbbbrrK.',
        'KrrbbmmmmmmbbrrK',
        'KrbmmbbwwbbmmbrK',
        'KrbmmbwppwbmmbrK',
        'KrbmmbbwwbbmmbrK',
        'KrrbbmmmmmmbbrrK',
        '.KrrbbbbbbbbrrK.',
        '..KKrrrrrrrrKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
      ],
    };
    return bake(grids[style], { ...pal, k: INK });
  };

  return {
    amber: makeOrb('#5e3b1b', '#d98c2b', '#ffd56b', '#1b0e08', 'amber'),
    cinder: makeOrb('#5e1919', '#de3d2a', '#ffb84d', '#1c0505', 'cinder'),
    rime: makeOrb('#1f536e', '#4bc7f0', '#ccf7ff', '#0a2338', 'rime'),
    bile: makeOrb('#1a4a24', '#3ec954', '#b4ff6e', '#0a210e', 'bile'),
    tempest: makeOrb('#1c3670', '#4d94ff', '#d4f1ff', '#0b1838', 'tempest'),
    void: makeOrb('#361554', '#8638e0', '#e0a8ff', '#0c0318', 'void'),
    ossuary: makeOrb('#544e45', '#d6cfc2', '#fff8eb', '#26211c', 'ossuary'),
    sovereign: makeOrb('#6e5520', '#e8c45f', '#fff3bd', '#3d2a09', 'sovereign'),
    enthrall: makeOrb('#691c4e', '#e04ca8', '#ffb8e6', '#26061b', 'enthrall'),
    leech: makeOrb('#4d0d1a', '#c91e3b', '#ff758c', '#1a0308', 'leech'),
    hive: makeOrb('#384d18', '#8ad93b', '#e6ff8a', '#141f07', 'hive'),
    mirror: makeOrb('#2e5969', '#6fd9eb', '#e8fdff', '#0d2630', 'mirror'),
    nova: makeOrb('#7a3b12', '#f28224', '#ffe270', '#331204', 'nova'),
    gravity: makeOrb('#261d5c', '#6957e6', '#d8ccff', '#090614', 'gravity'),
    thorn: makeOrb('#1e4a23', '#52bf47', '#ff6e84', '#260810', 'thorn'),
    mortar: makeOrb('#3d2522', '#e85220', '#ffe36e', '#1f0b08', 'mortar'),
    chronos: makeOrb('#1d4f52', '#42c9b4', '#fff0a8', '#0a2124', 'chronos'),
    wraith: makeOrb('#1e544c', '#5ce6c8', '#d4fff5', '#0a2420', 'wraith'),
    hex: makeOrb('#52122d', '#d9306e', '#ffa6c9', '#1c0410', 'hex'),
    halo: makeOrb('#203e75', '#5a9eff', '#d4eaff', '#102042', 'halo'),
  };
}

function buildLenses(): Record<CentralLensId, HTMLCanvasElement> {
  return {
    antimagic: bake(
      [
        '....KKKKKKKK....',
        '..KKggggggggKK..',
        '.KgwwwwwwwwwwgK.',
        'KgwwyyggggyywwgK',
        'KgwygwwwwwwgywgK',
        'KgwgwwgKKgwwgwgK',
        'KgwgwwgKKgwwgwgK',
        'KgwygwwwwwwgywgK',
        'KgwwyyggggyywwgK',
        '.KgwwwwwwwwwwgK.',
        '..KKggggggggKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
        '................',
      ],
      { K: INK, g: '#e8b33c', y: '#fff3a8', w: '#fffdf2' },
    ),
    gorgon: bake(
      [
        '..KK........KK..',
        '.KggKKKKKKKKggK.',
        '.KgssssssssssgK.',
        'KgsbbbbbbbbbbsgK',
        'KgsbbgKKKKgbbsgK',
        'KgsbbKwwwwKbbsgK',
        'KgsbbKwKKwKbbsgK',
        'KgsbbKwwwwKbbsgK',
        'KgsbbgKKKKgbbsgK',
        'KgsbbbbbbbbbbsgK',
        '.KgssssssssssgK.',
        '.KggKKKKKKKKggK.',
        '..KK........KK..',
        '................',
        '................',
        '................',
      ],
      { K: INK, g: '#57e39c', s: '#7d8a80', b: '#d9f2e2', w: '#ffffff' },
    ),
    prism: bake(
      [
        '.......KK.......',
        '.....KKwwKK.....',
        '...KKrrwwccKK...',
        '..KrrrrwwccccK..',
        '.KrrrwwwwwwcccK.',
        'KrrwwyywwvvwwccK',
        'KrrwwywwwwvwwccK',
        'KrrwwyywwvvwwccK',
        '.KrrrwwwwwwcccK.',
        '..KggggwwvvvvK..',
        '...KKggwwvvKK...',
        '.....KKwwKK.....',
        '.......KK.......',
        '................',
        '................',
        '................',
      ],
      { K: INK, w: '#ffffff', r: '#ff5964', y: '#ffca3a', g: '#57e36c', c: '#4cd8ff', v: '#b565ff' },
    ),
    cataclysm: bake(
      [
        '.......KK.......',
        '..KK..KooK..KK..',
        '..KooKKyyKKooK..',
        '...KoyyyyyyoK...',
        '..KoyywwwwyyoK..',
        '.KoyywKyyKwyooK.',
        'KoyywwKwwKwwyyoK',
        'KoyywwKwwKwwyyoK',
        '.KoyywKyyKwyooK.',
        '..KoyywwwwyyoK..',
        '...KoyyyyyyoK...',
        '..KooKKyyKKooK..',
        '..KK..KooK..KK..',
        '.......KK.......',
        '................',
        '................',
      ],
      { K: INK, o: '#d93814', y: '#ff9c29', w: '#fff5b8' },
    ),
    phase_rift: bake(
      [
        '.....KKKKKK.....',
        '...KKvvvvvvKK...',
        '..KvvppppppvvK..',
        '.KvppwwKKwwppvK.',
        'KvppwKKccKKwppvK',
        'KvpwwKccccKwwpvK',
        'KvpwKcwwwwcKwpvK',
        'KvpwwKccccKwwpvK',
        'KvppwKKccKKwppvK',
        '.KvppwwKKwwppvK.',
        '..KvvppppppvvK..',
        '...KKvvKKvvKK...',
        '.....KK..KK.....',
        '................',
        '................',
        '................',
      ],
      { K: INK, v: '#5e1f9e', p: '#c77dff', c: '#78f5e0', w: '#ffffff' },
    ),
    chronostasis: bake(
      [
        '......KKKK......',
        '...KKKggggKKK...',
        '..KggccccccggK..',
        '.KgccccccccwwgK.',
        'KgcccccggccwccgK',
        'KgcccggwwggcccgK',
        'KgccgwKwwKwgcccK',
        'KgcccggwwggcccgK',
        'KgccccwccggcccgK',
        '.KgcwwccccccccgK',
        '..KggccccccggK..',
        '...KKKggggKKK...',
        '......KKKK......',
        '................',
        '................',
        '................',
      ],
      { K: INK, g: '#e8b948', c: '#2aa69c', w: '#e6fffb' },
    ),
  };
}

function buildPedestals(): ItemSpriteAtlas['pedestals'] {
  const makeAltar = (
    topRim: string,
    stoneLight: string,
    stoneMid: string,
    stoneDark: string,
    inlay: string,
    cloth?: string,
  ): HTMLCanvasElement => {
    const c = createCanvas(30, 22);
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    // Ground shadow
    ctx.fillStyle = INK;
    ctx.fillRect(2, 18, 26, 4);

    // Wide stepped base
    ctx.fillStyle = INK;
    ctx.fillRect(2, 14, 26, 6);
    ctx.fillStyle = stoneDark;
    ctx.fillRect(3, 15, 24, 4);
    ctx.fillStyle = stoneMid;
    ctx.fillRect(3, 15, 24, 2);
    ctx.fillStyle = stoneLight;
    ctx.fillRect(3, 15, 22, 1);

    // Carved pillar neck
    ctx.fillStyle = INK;
    ctx.fillRect(6, 7, 18, 9);
    ctx.fillStyle = stoneMid;
    ctx.fillRect(7, 8, 16, 7);
    ctx.fillStyle = stoneLight;
    ctx.fillRect(7, 8, 4, 7);
    ctx.fillStyle = stoneDark;
    ctx.fillRect(19, 8, 4, 7);

    // Center inlay emblem (carved eye / velvet cloth runner / bleeding sigil)
    if (cloth) {
      ctx.fillStyle = INK;
      ctx.fillRect(10, 6, 10, 12);
      ctx.fillStyle = cloth;
      ctx.fillRect(11, 6, 8, 10);
      ctx.fillStyle = inlay;
      ctx.fillRect(12, 14, 6, 1);
      ctx.fillRect(11, 6, 1, 10);
      ctx.fillRect(18, 6, 1, 10);
    } else {
      ctx.fillStyle = inlay;
      ctx.fillRect(12, 10, 6, 3);
      ctx.fillStyle = INK;
      ctx.fillRect(14, 10, 2, 3);
    }

    // Top altar slab
    ctx.fillStyle = INK;
    ctx.fillRect(3, 1, 24, 8);
    ctx.fillStyle = stoneMid;
    ctx.fillRect(4, 2, 22, 6);
    ctx.fillStyle = topRim;
    ctx.fillRect(4, 2, 22, 2);
    ctx.fillStyle = inlay;
    ctx.fillRect(6, 5, 18, 2);

    return c;
  };

  return {
    reliquary: makeAltar('#9e95ad', '#756d85', '#4c4559', '#2b2636', '#e3b342'),
    shop: makeAltar('#a87e54', '#805c3c', '#573c26', '#332116', '#e8c45f', '#8c2330'),
    pact: makeAltar('#733352', '#4a1d36', '#2e1024', '#180714', '#e04258'),
  };
}

function buildAnimatedPickups(): ItemSpriteAtlas['pickups'] {
  const heartFullA = bake(
    [
      '..KKK..KKK..',
      '.KrrlKKrrrK.',
      'KrlrrrrrrrrK',
      'KrrrrrrrrrrK',
      'KrrrrrrrrddK',
      '.KrrrrrrddK.',
      '..KrrrrddK..',
      '...KrrddK...',
      '....KddK....',
      '.....KK.....',
    ],
    { K: INK, r: '#e03647', l: '#ff9ea6', d: '#8a1727' },
  );
  const heartFullB = bake(
    [
      '............',
      '..KKK..KKK..',
      '.KrrlKKrrrK.',
      '.KrlrrrrrrK.',
      '.KrrrrrrrdK.',
      '..KrrrrrdK..',
      '...KrrrdK...',
      '....KrdK....',
      '.....KK.....',
      '............',
    ],
    { K: INK, r: '#f24957', l: '#ffd1d6', d: '#9c1c2d' },
  );

  const heartHalf = bake(
    [
      '..KKK..KKK..',
      '.KrrlKKeeeK.',
      'KrlrrrKeeeeK',
      'KrrrrrKeeeeK',
      'KrrrrrKeeeeK',
      '.KrrrrKeeeK.',
      '..KrrrKeeK..',
      '...KrrKeK...',
      '....KrKK....',
      '.....KK.....',
    ],
    { K: INK, r: '#e03647', l: '#ff9ea6', e: '#2b2333' },
  );

  const heartEmpty = bake(
    [
      '..KKK..KKK..',
      '.KeeeKKeeeK.',
      'KeeeeeeeeeeK',
      'KeeeeeeeeeeK',
      'KeeeeeeeeeeK',
      '.KeeeeeeeeK.',
      '..KeeeeeeK..',
      '...KeeeeK...',
      '....KeeK....',
      '.....KK.....',
    ],
    { K: INK, e: '#282130' },
  );

  const astralA = bake(
    [
      '..KKK..KKK..',
      '.KcclKKcccK.',
      'KclccccccccK',
      'KccccccccccK',
      'KccccccccddK',
      '.KccccccddK.',
      '..KccccddK..',
      '...KccddK...',
      '....KddK....',
      '.....KK.....',
    ],
    { K: INK, c: '#48c8f0', l: '#dcfaff', d: '#1c6d99' },
  );
  const astralB = bake(
    [
      '..KKK..KKK..',
      '.KlllKKcccK.',
      'KllclccccccK',
      'KccccclccccK',
      'KccccccccddK',
      '.KccccccddK.',
      '..KccccddK..',
      '...KccddK...',
      '....KddK....',
      '.....KK.....',
    ],
    { K: INK, c: '#66dcff', l: '#ffffff', d: '#2382b0' },
  );

  const boneA = bake(
    [
      '.KKKKKKKKKK.',
      'KbbbbbbbbbbK',
      'KblbbbbbbbsK',
      'KbbbbbbbbbsK',
      'KbbbbbbbbssK',
      '.KbbbbbbssK.',
      '..KbbbbssK..',
      '...KbbssK...',
      '....KssK....',
      '.....KK.....',
    ],
    { K: INK, l: '#ffffff', b: '#e8dec8', s: '#968b76' },
  );
  const boneB = bake(
    [
      '.KKKKKKKKKK.',
      'KlllbbbbbbbK',
      'KllbbbbbbbsK',
      'KbbbbbbbbbsK',
      'KbbbbbbbbssK',
      '.KbbbbbbssK.',
      '..KbbbbssK..',
      '...KbbssK...',
      '....KssK....',
      '.....KK.....',
    ],
    { K: INK, l: '#ffffff', b: '#f0e6d2', s: '#a69a83' },
  );

  const toothA = bake(
    [
      '..KKKKKK..',
      '.KllllggK.',
      'KllggggggK',
      'KggggggddK',
      'KggggggddK',
      '.KggKKddK.',
      '.KggKKddK.',
      '..KK..KK..',
    ],
    { K: INK, l: '#fff5b8', g: '#ebb338', d: '#996214' },
  );
  const toothB = bake(
    [
      '..KKKKKK..',
      '.KwwllggK.',
      'KwllgggggK',
      'KggggllggK',
      'KggggggddK',
      '.KggKKddK.',
      '.KggKKddK.',
      '..KK..KK..',
    ],
    { K: INK, w: '#ffffff', l: '#fff5b8', g: '#f5c247', d: '#a66b17' },
  );

  const keyA = bake(
    [
      '..KKKKKK..',
      '.KllggggK.',
      '.KlKggKgK.',
      '.KllggggK.',
      '..KKggKK..',
      '....KgK...',
      '....KgggK.',
      '....KgK...',
      '....KgggK.',
      '....KKK...',
    ],
    { K: INK, l: '#fff2b0', g: '#d99e32' },
  );
  const keyB = bake(
    [
      '..KKKKKK..',
      '.KwwlgggK.',
      '.KwKggKgK.',
      '.KllggggK.',
      '..KKggKK..',
      '....KgK...',
      '....KglgK.',
      '....KgK...',
      '....KgggK.',
      '....KKK...',
    ],
    { K: INK, w: '#ffffff', l: '#fff2b0', g: '#e8b33c' },
  );

  const keyWorldA = bake(
    [
      '....KKKKKKKK....',
      '..KKllllggggKK..',
      '.KllggKKKKggddK.',
      '.KlgKK....KKgdK.',
      '.KlgKK....KKgdK.',
      '.KllggKKKKggddK.',
      '..KKllggggddKK..',
      '....KKlggdKK....',
      '.....KlgddK.....',
      '.....KlgddKKKK..',
      '.....KlgddllggK.',
      '.....KlgddggddK.',
      '.....KlgddKKKK..',
      '.....KlgddllgK..',
      '.....KlgdddddK..',
      '.....KKKKKKKKK..',
    ],
    { K: INK, l: '#fff4b8', g: '#ebb038', d: '#9c6416' },
  );
  const keyWorldB = bake(
    [
      '....KKKKKKKK....',
      '..KKwwllggggKK..',
      '.KwwlgKKKKggddK.',
      '.KwgKK....KKgdK.',
      '.KlgKK....KKgdK.',
      '.KllggKKKKggddK.',
      '..KKllggggddKK..',
      '....KKlggdKK....',
      '.....KlgddK.....',
      '.....KlgddKKKK..',
      '.....KlgddwwggK.',
      '.....KlgddllgdK.',
      '.....KlgddKKKK..',
      '.....KlgddllgK..',
      '.....KlgdddddK..',
      '.....KKKKKKKKK..',
    ],
    { K: INK, w: '#ffffff', l: '#fff4b8', g: '#f2be44', d: '#a66b17' },
  );

  const bombA = bake(
    [
      '.......yw.',
      '......Kyo.',
      '...KKKK...',
      '..KllmmK..',
      '.KllmmmmK.',
      '.KlmmmmddK',
      '.KmmmmdddK',
      '.KmmmddddK',
      '..KdddddK.',
      '...KKKKK..',
    ],
    { K: INK, l: '#828da6', m: '#444b5e', d: '#212430', w: '#ffffff', y: '#ffe36e', o: '#ff6f26' },
  );
  const bombB = bake(
    [
      '........o.',
      '......Kwy.',
      '...KKKK...',
      '..KllmmK..',
      '.KllmmmmK.',
      '.KlmmmmddK',
      '.KmmmmdddK',
      '.KmmmddddK',
      '..KdddddK.',
      '...KKKKK..',
    ],
    { K: INK, l: '#828da6', m: '#444b5e', d: '#212430', w: '#ffffff', y: '#ffe36e', o: '#ff6f26' },
  );

  const bombWorldA = bake(
    [
      '.............sy.',
      '............Kyo.',
      '..........KKfK..',
      '.....KKKKKfKK...',
      '....KKbbbbKK....',
      '..KKllmmmmddKK..',
      '.KwwllmmmmmmddK.',
      '.KwlllmmmmmmddK.',
      '.KllmmmmmmmmddK.',
      '.KllmmmmmmmdddK.',
      '.KmmmmmmmmmdddK.',
      '.KmmmmmmmmddddK.',
      '.KmmmmmmmdddddK.',
      '..KmmmmmdddddK..',
      '...KKddddddKK...',
      '.....KKKKKK.....',
    ],
    {
      K: INK,
      s: '#ffffff',
      w: '#cad6f0',
      l: '#8c97b3',
      m: '#4b5369',
      d: '#252938',
      b: '#d99e32',
      f: '#c9a46c',
      y: '#ffe670',
      o: '#ff6e26',
    },
  );
  const bombWorldB = bake(
    [
      '............o.y.',
      '............Ksy.',
      '..........KKfKo.',
      '.....KKKKKfKK...',
      '....KKbbbbKK....',
      '..KKllmmmmddKK..',
      '.KwwllmmmmmmddK.',
      '.KwlllmmmmmmddK.',
      '.KllmmmmmmmmddK.',
      '.KllmmmmmmmdddK.',
      '.KmmmmmmmmmdddK.',
      '.KmmmmmmmmddddK.',
      '.KmmmmmmmdddddK.',
      '..KmmmmmdddddK..',
      '...KKddddddKK...',
      '.....KKKKKK.....',
    ],
    {
      K: INK,
      s: '#ffffff',
      w: '#cad6f0',
      l: '#8c97b3',
      m: '#4b5369',
      d: '#252938',
      b: '#e8b33c',
      f: '#c9a46c',
      y: '#ffe670',
      o: '#ff6e26',
    },
  );

  const bombLiveA = bake(
    [
      '.............o.y..',
      '............ysoy..',
      '...........Kfsy...',
      '.........KKffK....',
      '.....KKKKKfKK.....',
      '....KKbbbbbbKK....',
      '..KKllmmmmmmddKK..',
      '.KwwllmmmmmmmmddK.',
      '.KwlllmmmmmmmmddK.',
      '.KllmmmmmmmmmmddK.',
      '.KbBbbBbbbbBbbBbK.',
      '.KmmmmmmmmmmmdddK.',
      '.KmmmmmmmmmmddddK.',
      '.KmmmmmmmmmdddddK.',
      '..KmmmmmmmdddddK..',
      '...KKmmmmddddKK...',
      '.....KKddddKK.....',
      '.......KKKK.......',
    ],
    {
      K: INK,
      s: '#ffffff',
      w: '#d3dff7',
      l: '#8e9ab8',
      m: '#4a5268',
      d: '#232736',
      b: '#cc8f29',
      B: '#ffe68a',
      f: '#d1ac73',
      y: '#ffe86e',
      o: '#ff5e1f',
    },
  );
  const bombLiveB = bake(
    [
      '............y.s.o.',
      '...........oysyo..',
      '...........Kfyo...',
      '.........KKffKy...',
      '.....KKKKKfKK.....',
      '....KKbbbbbbKK....',
      '..KKllmmmmmmddKK..',
      '.KwwllmmmmmmmmddK.',
      '.KwlllmmmmmmmmddK.',
      '.KllmmmmmmmmmmddK.',
      '.KbBbbBbbbbBbbBbK.',
      '.KmmmmmmmmmmmdddK.',
      '.KmmmmmmmmmmddddK.',
      '.KmmmmmmmmmdddddK.',
      '..KmmmmmmmdddddK..',
      '...KKmmmmddddKK...',
      '.....KKddddKK.....',
      '.......KKKK.......',
    ],
    {
      K: INK,
      s: '#ffffff',
      w: '#d3dff7',
      l: '#8e9ab8',
      m: '#4a5268',
      d: '#232736',
      b: '#db9f32',
      B: '#fff0a8',
      f: '#d1ac73',
      y: '#ffe86e',
      o: '#ff5e1f',
    },
  );

  const moteA = bake(
    [
      '...KK...',
      '..KyyK..',
      '.KywwyK.',
      'KywWWwyK',
      '.KywwyK.',
      '..KyyK..',
      '...KK...',
    ],
    { K: INK, y: '#f5b642', w: '#fff0a8', W: '#ffffff' },
  );
  const moteB = bake(
    [
      '........',
      '...KK...',
      '..KwwK..',
      '.KwWWwK.',
      '..KwwK..',
      '...KK...',
      '........',
    ],
    { K: INK, w: '#ffe37a', W: '#ffffff' },
  );

  return {
    heart_full: [heartFullA, heartFullB],
    heart_half: [heartHalf],
    heart_empty: heartEmpty,
    heart_astral: [astralA, astralB],
    bone_armor: [boneA, boneB],
    tooth: [toothA, toothB],
    key: [keyA, keyB],
    key_world: [keyWorldA, keyWorldB],
    bomb: [bombA, bombB],
    bomb_world: [bombWorldA, bombWorldB],
    bomb_live: [bombLiveA, bombLiveB],
    charge_mote: [moteA, moteB],
  };
}

function buildScrollSprites(): Record<ScrollId, HTMLCanvasElement> {
  const makeScroll = (paper: string, shade: string, seal: string, glow: string): HTMLCanvasElement =>
    bake(
      [
        '....KKKKKK....',
        '...KpppppKK...',
        '..KpppppKssK..',
        '..KpspppKKK...',
        '..KppggppK....',
        '..KppggppK....',
        '..KppqqppK....',
        '..KppqqppK....',
        '..KpppsppK....',
        '..KpppsppK....',
        '.KKppppppK....',
        'KssKpppppK....',
        '.KKKKKKKK.....',
        '..............',
      ],
      { K: INK, p: paper, s: shade, q: seal, g: glow },
    );

  const makeRune = (stoneDark: string, stoneMid: string, stoneLight: string, runeGlow: string): HTMLCanvasElement =>
    bake(
      [
        '.....KKKK.....',
        '...KKllllKK...',
        '..KllmmmmddK..',
        '.KlmggmmggmdK.',
        '.KlmmgmmgmmdK.',
        '.KlmmmggmmmdK.',
        '.KlmmgmmgmmdK.',
        '.KlmggmmggmdK.',
        '.KlmmmmmmmddK.',
        '..KmmmmmmddK..',
        '..KdddddddkK..',
        '...KKKKKKKK...',
        '..............',
        '..............',
      ],
      { K: INK, l: stoneLight, m: stoneMid, d: stoneDark, k: stoneDark, g: runeGlow },
    );

  return {
    scroll_all_seeing: makeScroll('#f2e6c9', '#b5a482', '#d99a2b', '#fff08a'),
    scroll_metamorphosis: makeScroll('#e3d4f0', '#967eb0', '#9d4edd', '#f0b8ff'),
    scroll_stone: makeRune('#4a453f', '#8a8278', '#cfc7ba', '#ffffff'),
    scroll_blink: makeScroll('#d4eff5', '#7eaab5', '#2a9dc7', '#8cf0ff'),
    scroll_pack: makeRune('#451c27', '#803449', '#b85c72', '#ff9eb0'),
    scroll_transmute: makeScroll('#f5e5b8', '#b89b56', '#e8a825', '#fff6a6'),
  };
}

function buildMachineSprites(): ItemSpriteAtlas['machines'] {
  // 1. Reroll Crucible (28x32) — Violet bubbling arcane cauldron on carved brass tripod
  const reroll = createCanvas(28, 32);
  {
    const ctx = reroll.getContext('2d')!;
    ctx.fillStyle = INK;
    ctx.fillRect(3, 25, 22, 5);
    // Stone dais
    ctx.fillRect(4, 21, 20, 7);
    ctx.fillStyle = '#473e59';
    ctx.fillRect(5, 22, 18, 5);
    ctx.fillStyle = '#7c7194';
    ctx.fillRect(5, 22, 18, 2);
    // Cauldron bowl
    ctx.fillStyle = INK;
    ctx.fillRect(4, 9, 20, 14);
    ctx.fillStyle = '#2d243b';
    ctx.fillRect(5, 10, 18, 12);
    ctx.fillStyle = '#524469';
    ctx.fillRect(6, 11, 7, 10);
    // Brass hoop & runes
    ctx.fillStyle = '#d4a244';
    ctx.fillRect(5, 15, 18, 2);
    // Swirling glowing violet reroll fluid at rim!
    ctx.fillStyle = '#9e47e6';
    ctx.fillRect(6, 8, 16, 4);
    ctx.fillStyle = '#ebbdff';
    ctx.fillRect(9, 8, 10, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(12, 6, 2, 2);
    ctx.fillRect(16, 4, 2, 2);
  }

  // 2. Anvil of Fusion (28x32) — Heavy forged dark-iron anvil inlaid with glowing gold eye-forge!
  const fusion = createCanvas(28, 32);
  {
    const ctx = fusion.getContext('2d')!;
    ctx.fillStyle = INK;
    ctx.fillRect(3, 25, 22, 5);
    // Pedestal block
    ctx.fillRect(6, 17, 16, 11);
    ctx.fillStyle = '#332d40';
    ctx.fillRect(7, 18, 14, 9);
    ctx.fillStyle = '#574e69';
    ctx.fillRect(7, 18, 5, 9);
    // Wide horned iron anvil top
    ctx.fillStyle = INK;
    ctx.fillRect(2, 9, 24, 9);
    ctx.fillStyle = '#4f586b';
    ctx.fillRect(3, 10, 22, 7);
    ctx.fillStyle = '#9aa8bf';
    ctx.fillRect(3, 10, 22, 2);
    // Glowing golden fusion sigil hovering above anvil!
    ctx.fillStyle = INK;
    ctx.fillRect(9, 3, 10, 7);
    ctx.fillStyle = '#f2b838';
    ctx.fillRect(10, 4, 8, 5);
    ctx.fillStyle = '#fff8c4';
    ctx.fillRect(12, 5, 4, 3);
    ctx.fillStyle = '#ff6b35';
    ctx.fillRect(13, 6, 2, 1);
  }

  // 3. Blood Offering Bowl (28x32) — Ornate gothic basin brimming with crimson ichor
  const blood_bowl = createCanvas(28, 32);
  {
    const ctx = blood_bowl.getContext('2d')!;
    ctx.fillStyle = INK;
    ctx.fillRect(4, 25, 20, 5);
    ctx.fillRect(8, 16, 12, 11);
    ctx.fillStyle = '#4a3d47';
    ctx.fillRect(9, 17, 10, 9);
    ctx.fillStyle = '#7d6b75';
    ctx.fillRect(9, 17, 4, 9);
    // Wide stone chalice bowl
    ctx.fillStyle = INK;
    ctx.fillRect(3, 8, 22, 10);
    ctx.fillStyle = '#5c4d57';
    ctx.fillRect(4, 9, 20, 8);
    ctx.fillStyle = '#94828c';
    ctx.fillRect(4, 9, 20, 2);
    // Brimming arterial crimson blood pool & drip!
    ctx.fillStyle = '#a81c2e';
    ctx.fillRect(6, 9, 16, 4);
    ctx.fillStyle = '#eb3b4f';
    ctx.fillRect(7, 9, 12, 2);
    ctx.fillStyle = '#ff9ea6';
    ctx.fillRect(9, 9, 4, 1);
    ctx.fillStyle = '#cf2738';
    ctx.fillRect(14, 13, 2, 5);
    ctx.fillRect(14, 19, 1, 2);
  }

  // 4. Gaze Arena Challenge Idol (28x32) — Gilded spiked chest / challenge plinth
  const makeIdol = (active: boolean): HTMLCanvasElement => {
    const c = createCanvas(28, 32);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = INK;
    ctx.fillRect(2, 24, 24, 6);
    ctx.fillRect(3, 10, 22, 17);
    ctx.fillStyle = active ? '#5c2b29' : '#2e2938';
    ctx.fillRect(4, 11, 20, 15);
    // Brass bands & corner spikes
    ctx.fillStyle = active ? '#e3b342' : '#6b6478';
    ctx.fillRect(4, 11, 20, 2);
    ctx.fillRect(4, 17, 20, 2);
    ctx.fillRect(4, 24, 20, 2);
    ctx.fillRect(4, 11, 2, 15);
    ctx.fillRect(22, 11, 2, 15);
    // Crossed blade emblem / glowing challenge eye
    ctx.fillStyle = INK;
    ctx.fillRect(10, 14, 8, 8);
    ctx.fillStyle = active ? '#ff4f33' : '#4a4357';
    ctx.fillRect(11, 15, 6, 6);
    if (active) {
      ctx.fillStyle = '#fff099';
      ctx.fillRect(13, 17, 2, 2);
      // Floating crimson sword crest above
      ctx.fillStyle = INK;
      ctx.fillRect(12, 2, 4, 8);
      ctx.fillStyle = '#e8dec8';
      ctx.fillRect(13, 3, 2, 6);
      ctx.fillStyle = '#e3b342';
      ctx.fillRect(10, 7, 8, 2);
    }
    return c;
  };

  return {
    reroll,
    fusion,
    blood_bowl,
    arena_idol: makeIdol(true),
    arena_idol_spent: makeIdol(false),
  };
}

function buildChestSprites(): ItemSpriteAtlas['chests'] {
  const makeChest = (gilded: boolean, opened: boolean): HTMLCanvasElement => {
    const c = createCanvas(28, 24);
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    const woodDark = gilded ? '#421622' : '#362118';
    const woodMid = gilded ? '#732535' : '#5e3927';
    const woodLight = gilded ? '#a33b4d' : '#8a573b';
    const strapDark = gilded ? '#785018' : '#363b4a';
    const strapMid = gilded ? '#cfa03c' : '#6b758c';
    const strapHi = gilded ? '#fff0a8' : '#b8c4db';

    // Contact shadow
    ctx.fillStyle = INK;
    ctx.fillRect(3, 20, 22, 3);

    if (!opened) {
      // Closed Domed Locked Treasure Chest!
      ctx.fillStyle = INK;
      ctx.fillRect(3, 5, 22, 16);
      ctx.fillRect(4, 4, 20, 1);

      // Domed top lid (y = 5..11)
      ctx.fillStyle = woodLight;
      ctx.fillRect(4, 5, 20, 3);
      ctx.fillStyle = woodMid;
      ctx.fillRect(4, 8, 20, 4);
      // Lower wooden chest box (y = 12..19)
      ctx.fillStyle = woodDark;
      ctx.fillRect(4, 12, 20, 8);
      ctx.fillStyle = woodMid;
      ctx.fillRect(5, 13, 18, 5);

      // Heavy metal corner/vertical reinforcement bands
      for (const bx of [5, 20]) {
        ctx.fillStyle = strapDark;
        ctx.fillRect(bx, 5, 3, 15);
        ctx.fillStyle = strapMid;
        ctx.fillRect(bx, 5, 2, 14);
        ctx.fillStyle = strapHi;
        ctx.fillRect(bx, 5, 1, 5);
      }
      // Horizontal lip seam + gilded trim
      ctx.fillStyle = INK;
      ctx.fillRect(4, 11, 20, 2);
      ctx.fillStyle = strapMid;
      ctx.fillRect(4, 10, 20, 1);
      ctx.fillStyle = strapHi;
      ctx.fillRect(5, 6, 18, 1);

      // Prominent Brass Padlock & Keyhole Plate dead center!
      ctx.fillStyle = INK;
      ctx.fillRect(11, 10, 6, 7);
      ctx.fillStyle = '#e8b941';
      ctx.fillRect(12, 11, 4, 5);
      ctx.fillStyle = '#fff5bd';
      ctx.fillRect(12, 11, 3, 1);
      // Dark keyhole slot
      ctx.fillStyle = INK;
      ctx.fillRect(13, 12, 2, 3);
    } else {
      // Opened Empty Chest with tilted lid resting back!
      ctx.fillStyle = INK;
      ctx.fillRect(3, 3, 22, 18);
      // Tilted back lid
      ctx.fillStyle = woodMid;
      ctx.fillRect(4, 4, 20, 5);
      ctx.fillStyle = strapMid;
      ctx.fillRect(5, 4, 2, 5);
      ctx.fillRect(21, 4, 2, 5);
      // Dark hollow chest interior
      ctx.fillStyle = '#120a17';
      ctx.fillRect(5, 9, 18, 5);
      // Front lower lip
      ctx.fillStyle = woodDark;
      ctx.fillRect(4, 13, 20, 7);
      ctx.fillStyle = woodMid;
      ctx.fillRect(5, 14, 18, 4);
      ctx.fillStyle = strapMid;
      ctx.fillRect(5, 13, 2, 7);
      ctx.fillRect(21, 13, 2, 7);
      // Unlocked latch hanging open
      ctx.fillStyle = '#cfa03c';
      ctx.fillRect(12, 14, 4, 3);
    }

    return c;
  };

  return {
    ironClosed: makeChest(false, false),
    ironOpen: makeChest(false, true),
    gildedClosed: makeChest(true, false),
    gildedOpen: makeChest(true, true),
  };
}

let cachedAtlas: ItemSpriteAtlas | null = null;
const dataUrlCache = new Map<string, string>();

export function getItemAtlas(): ItemSpriteAtlas {
  if (!cachedAtlas) {
    cachedAtlas = {
      relics: buildRelicSprites(),
      eyeOrbs: buildEyeOrbs(),
      lenses: buildLenses(),
      pedestals: buildPedestals(),
      scrolls: buildScrollSprites(),
      machines: buildMachineSprites(),
      chests: buildChestSprites(),
      pickups: buildAnimatedPickups(),
    };
  }
  return cachedAtlas;
}

export function getRelicDataUrl(relicId: string): string {
  const key = `relic_${relicId}`;
  const cached = dataUrlCache.get(key);
  if (cached) return cached;
  const atlas = getItemAtlas();
  const canvas = atlas.relics[relicId];
  const url = canvas ? canvas.toDataURL() : '';
  dataUrlCache.set(key, url);
  return url;
}

export function getEyeOrbDataUrl(eyeId: EyeId): string {
  const key = `eye_${eyeId}`;
  const cached = dataUrlCache.get(key);
  if (cached) return cached;
  const atlas = getItemAtlas();
  const url = atlas.eyeOrbs[eyeId].toDataURL();
  dataUrlCache.set(key, url);
  return url;
}

export function getLensDataUrl(lensId: CentralLensId): string {
  const key = `lens_${lensId}`;
  const cached = dataUrlCache.get(key);
  if (cached) return cached;
  const atlas = getItemAtlas();
  const url = atlas.lenses[lensId].toDataURL();
  dataUrlCache.set(key, url);
  return url;
}

export function getScrollDataUrl(scrollId: ScrollId): string {
  const key = `scroll_${scrollId}`;
  const cached = dataUrlCache.get(key);
  if (cached) return cached;
  const atlas = getItemAtlas();
  const url = atlas.scrolls[scrollId].toDataURL();
  dataUrlCache.set(key, url);
  return url;
}
