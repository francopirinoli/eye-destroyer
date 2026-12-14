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
    heart_astral_half: HTMLCanvasElement[];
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

  // 17. Chromatic Aberration (chromatic_lens) — Split RGB prismatic spectral lens
  relics.chromatic_lens = bake(
    [
      '....KKKKKKKK....',
      '..KKrrwwwwccKK..',
      '.KrrrwggggwcccK.',
      '.KrrwgwwwwgwccK.',
      'KrrwggwKKwggwccK',
      'KrrwgwKKKKwgwccK',
      'KrrwggwKKwggwccK',
      'KrrwggwwwwggwccK',
      '.KrrwggggggwccK.',
      '.KyyywwwwwwvvvK.',
      '..KKyyyyvvvvKK..',
      '....KKKKKKKK....',
      '................',
      '................',
      '................',
      '................',
    ],
    { K: INK, r: '#ff4d6d', c: '#48e5ff', g: '#80ff72', y: '#ffe066', v: '#c77dff', w: '#ffffff' },
  );

  // 18. Optic Capacitor (optic_capacitor) — Copper-and-cyan electric dynamo coil
  relics.optic_capacitor = bake(
    [
      '.....KKKKKK.....',
      '....KbbwwbbK....',
      '...KbbccccbbK...',
      '..KKggggggggKK..',
      '.KbbccwwwwccbbK.',
      '.KbbcwwyywwcbbK.',
      'KgggcwyKKywcgggK',
      'KgggcwwyywwcgggK',
      '.KbbccwwwwccbbK.',
      '..KKggggggggKK..',
      '...KbbccccbbK...',
      '....KbbbbbbK....',
      '.....KKggKK.....',
      '......KyyK......',
      '.......KK.......',
      '................',
    ],
    { K: INK, b: '#8f4f28', g: '#e09a42', c: '#45d4ff', y: '#ffe86e', w: '#ffffff' },
  );

  // 19. Lachrymal Flood (crying_ducts) — Weeping pale eyeball streaming azure teardrops
  relics.crying_ducts = bake(
    [
      '....KKKKKKKK....',
      '..KKwwwwwwwwKK..',
      '.KwwsccccccswwK.',
      'KwwsccllllcscwwK',
      'KwwsclKwwKlcscwK',
      'KwwsclKKKKlcscwK',
      'KwwsccllllcscwwK',
      '.KwwccccccccwwK.',
      '..KKcccllcccKK..',
      '...KcKllllKcK...',
      '..KclK.KK.KlcK..',
      '..KccK....KccK..',
      '...KK.KclK.KK...',
      '......KccK......',
      '.......KK.......',
      '................',
    ],
    { K: INK, w: '#f0f5ff', s: '#aebcd4', c: '#4da6ff', l: '#b8e8ff' },
  );

  // 20. Spectral Cornea (spectral_cornea) — Ethereal seafoam phantom spirit eyeball
  relics.spectral_cornea = bake(
    [
      '....KKKKKKKK....',
      '..KKllllllllKK..',
      '.KllwwwwwwwwllK.',
      'KllwwccccccwwllK',
      'KlwccwwKKwwccwlK',
      'KlwccwKKKKwccwlK',
      'KllwwccccccwwllK',
      '.KllccccccccclK.',
      '.KlccddddddccclK',
      '..KlcKddddKclK..',
      '..KcK.KddK.KcK..',
      '.KcK..KccK..KcK.',
      '..K...KllK...K..',
      '.......KK.......',
      '................',
      '................',
    ],
    { K: INK, w: '#f0fffb', l: '#99ffe8', c: '#45d9b8', d: '#1c7868' },
  );

  // 21. Lead Eyelid (heavy_lid) — Heavy riveted iron-lead brow hood over fierce amber eye
  relics.heavy_lid = bake(
    [
      '....KKKKKKKK....',
      '..KKllllllllKK..',
      '.KllmmmmmmmmllK.',
      'KlmmwmmmmmmwmmlK',
      'KmmmmmmmmmmmmmmK',
      'KddddddddddddddK',
      'KKKKKKKKKKKKKKKK',
      'KddwwggggggwwddK',
      '.KdwwgyKKygwwdK.',
      '..KdwggggggwdK..',
      '...KKddddddKK...',
      '.....KKKKKK.....',
      '................',
      '................',
      '................',
      '................',
    ],
    { K: INK, l: '#c4cdd9', m: '#7b8496', d: '#3f4552', w: '#f2ead8', g: '#e8a832', y: '#fff3a8' },
  );

  // 22. Adrenaline Iris (adrenaline_optic) — Charged crimson lightning-bolted iris
  relics.adrenaline_optic = bake(
    [
      '.......KK.......',
      '......KyyK......',
      '....KKywwyKK....',
      '..KKrrywwyrrKK..',
      '.KrrrrrwwrrrrrK.',
      'KrrwwryyyyyrwwrK',
      'KrrwryyKKyyrywrK',
      'KrrwryKKKKyrywrK',
      'KrrwwryyyyyrwwrK',
      '.KrrrrrwwrrrrrK.',
      '..KKrrryyrrrKK..',
      '....KKyyyyKK....',
      '......KyyK......',
      '.......KK.......',
      '................',
      '................',
    ],
    { K: INK, r: '#d92638', y: '#ffe066', w: '#ffffff' },
  );

  // 23. Miser's Crown (golden_tooth_crown) — Gold crown studded with gleaming gold fang teeth
  relics.golden_tooth_crown = bake(
    [
      '................',
      '..K....KK....K..',
      '.KgK..KyyK..KgK.',
      '.KgyKKgyygKKygK.',
      'KggyggyyyyggyggK',
      'KgddggggggggddgK',
      'KgwKgwwggwwgKwgK',
      'KgwKgwwggwwgKwgK',
      'KgdKggwggwggKdgK',
      '.KggggggggggggK.',
      '.KddddddddddddK.',
      '..KKKKKKKKKKKK..',
      '................',
      '................',
      '................',
      '................',
    ],
    { K: INK, g: '#e8b338', y: '#fff3a8', d: '#8f5914', w: '#fffdf2' },
  );

  // 24. Master Keyhole (skeleton_key_eye) — Ornate golden skeleton key with ocular keyhole bow
  relics.skeleton_key_eye = bake(
    [
      '....KKKKKKKK....',
      '..KKyyyyggggKK..',
      '.KyyggKKKKggddK.',
      '.KygKwwwwwwKgdK.',
      '.KygKwccKKwKgdK.',
      '.KyyKwwwwwwKddK.',
      '..KKyyggggddKK..',
      '....KKyggdKK....',
      '.....KygddK.....',
      '.....KygddKKKK..',
      '.....KygddyyggK.',
      '.....KygddggddK.',
      '.....KygddKKKK..',
      '.....KygddyygK..',
      '.....KKKKKKKKK..',
      '................',
    ],
    { K: INK, y: '#fff4b8', g: '#ebb038', d: '#9c6416', w: '#ffffff', c: '#66e3ff' },
  );

  // 25. Demolitionist Sac (black_powder_sac) — Tied blasting powder satchel with lit fuse spark
  relics.black_powder_sac = bake(
    [
      '..........ywo...',
      '.........Kyo....',
      '......KKKfK.....',
      '.....KggggK.....',
      '......KbbK......',
      '....KKbbbbKK....',
      '...KbbllbbbbK...',
      '..KbblmmmmbbK...',
      '..KbbmmooombK...',
      '..KbbmmyyombK...',
      '..KbbmmooombK...',
      '..KbbddddddbbK..',
      '...KddddddddK...',
      '....KKKKKKKK....',
      '................',
      '................',
    ],
    { K: INK, b: '#78482c', l: '#b07248', d: '#452616', m: '#383d4d', g: '#d9a441', f: '#d4b483', o: '#ff6a1f', y: '#ffe066', w: '#ffffff' },
  );

  // 26. Archivist's Satchel (scroll_satchel) — Violet-stitched leather satchel stuffed with glowing scrolls
  relics.scroll_satchel = bake(
    [
      '....KK....KK....',
      '...KppK..KppK...',
      '..KpggpKKpvvpK..',
      '..KppppKKppppK..',
      '.KKKKKKKKKKKKKK.',
      '.KbbllllllllbbK.',
      'KbbbggggggggbbbK',
      'KbbggggyyggggbbK',
      'KbbbbggyyggbbbbK',
      'KbbbbbbbbbbbbbbK',
      'KbbddddddddddbbK',
      'KbbddddddddddbbK',
      '.KddddddddddddK.',
      '..KKKKKKKKKKKK..',
      '................',
      '................',
    ],
    { K: INK, p: '#f2e6c9', g: '#e8b338', v: '#c77dff', y: '#fff3a8', b: '#6b3b59', l: '#a8658c', d: '#3d1f36' },
  );

  // 27. Graviton Iris (abyssal_magnet) — Occult violet horseshoe graviton-iris pulling specks inward
  relics.abyssal_magnet = bake(
    [
      '..KKKK....KKKK..',
      '.KccccK..KccccK.',
      '.KcllcK..KcllcK.',
      '.KvvvvK..KvvvvK.',
      '.KvvllK..KllvvK.',
      '.KvvvK.ww.KvvvK.',
      '.KvvvKwwwwKvvvK.',
      '.KvvvKwKKwKvvvK.',
      '.KvvvKwwwwKvvvK.',
      '..KvvvKKKKvvvK..',
      '..KvvddddddvvK..',
      '...KvvddddvvK...',
      '....KKvvvvKK....',
      '......KKKK......',
      '................',
      '................',
    ],
    { K: INK, v: '#6d32b8', l: '#c77dff', d: '#361266', c: '#66e3ff', w: '#ffffff' },
  );

  // 28. Mirror-Shard Cloak (mirror_shard_cloak) — Draped azure-silver mirrored mantle with crystal shards
  relics.mirror_shard_cloak = bake(
    [
      '.....KKKKKK.....',
      '....KggwwggK....',
      '...KcccwwcccK...',
      '..KccllwwllccK..',
      '..KcllcccccllK..',
      '.KclccwwwwcclcK.',
      '.KccccwllwccccK.',
      'KcccddccccddcccK',
      'KccdddccccdddccK',
      'KccddKccccKddccK',
      'KcddK.KccK.KddcK',
      '.KddK.KllK.KddK.',
      '..KK..KwwK..KK..',
      '.......KK.......',
      '................',
      '................',
    ],
    { K: INK, w: '#ffffff', l: '#c4f8ff', c: '#5cc4e8', d: '#28648f', g: '#e8b948' },
  );

  // 29. Astral Dynamo (astral_battery) — Brass-bound starlight dynamo core crackling with gold charge
  relics.astral_battery = bake(
    [
      '.....KKKKKK.....',
      '....KggggggK....',
      '...KggyyyyggK...',
      '..KgyywwwwyygK..',
      '.KgywwccccwwygK.',
      '.KgywcwwwwcwygK.',
      'KggywccwwccwyggK',
      'KggywccwwccwyggK',
      '.KgywcwwwwcwygK.',
      '.KgywwccccwwygK.',
      '..KgyywwwwyygK..',
      '...KggyyyyggK...',
      '....KggggggK....',
      '.....KKKKKK.....',
      '................',
      '................',
    ],
    { K: INK, g: '#cfa03c', y: '#ffe873', c: '#66e3ff', w: '#ffffff' },
  );

  // 30. Chitin Carapace (chitin_carapace) — Segmented layered ivory-amber chitin armor plates
  relics.chitin_carapace = bake(
    [
      '....KKKKKKKK....',
      '..KKllllllllKK..',
      '.KllbbbbbbbbllK.',
      '.KbbKKKKKKKKbbK.',
      'KbbllbbbbbbllbbK',
      'KbbbssssssssbbbK',
      'KbbKKKKKKKKKKbbK',
      'Kbllbbbbbbbbllbk',
      '.KbbssssssssbbK.',
      '.KbbKKKKKKKKbbK.',
      '..KbbbbbbbbbbK..',
      '...KssssssssK...',
      '....KKddddKK....',
      '......KKKK......',
      '................',
      '................',
    ],
    { K: INK, k: INK, l: '#fff8e8', b: '#dfd2b8', s: '#a89677', d: '#6b5c47' },
  );

  // 31. Sanguine Chalice (sanguine_chalice) — Gilded gothic chalice brimming with arterial ruby blood
  relics.sanguine_chalice = bake(
    [
      '................',
      '..KKKKKKKKKKKK..',
      '.KgggrrrrrrgggK.',
      '.KggrrpppprrggK.',
      '.KgggrrrrrrgggK.',
      '..KggggggggggK..',
      '...KggddddggK...',
      '....KKddddKK....',
      '......KggK......',
      '......KgdK......',
      '......KgdK......',
      '....KKggggKK....',
      '...KggyyyyggK...',
      '...KKKKKKKKKK...',
      '................',
      '................',
    ],
    { K: INK, g: '#e0ad38', y: '#fff3a8', d: '#8c5a18', r: '#d90429', p: '#ff758f' },
  );

  // 32. Twin Orbiters (parasitic_twins) — Two conjoined chartreuse-green mini-Gazer familiars
  relics.parasitic_twins = bake(
    [
      '................',
      '.KKKKK....KKKKK.',
      'KgggggK..KgggggK',
      'KgwwwgK..KgwwwgK',
      'KgwKwgK..KgwKwgK',
      'KgwwwgKKKKgwwwgK',
      'KgglggKppKgglggK',
      '.KKKKK.KK.KKKKK.',
      '...KgK....KgK...',
      '..KgK......KgK..',
      '...K..KppK..K...',
      '......KppK......',
      '.......KK.......',
      '................',
      '................',
      '................',
    ],
    { K: INK, g: '#70d93b', l: '#c9ff73', w: '#ffffff', p: '#e66ba8' },
  );

  // 33. PACT: Shattered Prism (glass_cannon_pact) — Cracked blazing magenta pact crystal prism
  relics.glass_cannon_pact = bake(
    [
      '.......KK.......',
      '......KwwK......',
      '....KKwppwKK....',
      '...KwppKpppwK...',
      '..KwpKKwwKppvK..',
      '.KwppKwwwwKppvK.',
      'KwpKKwwKKwwKKpvK',
      'KvvppKwwwwKppvvK',
      '.KvvpKKwwKKpvvK.',
      '..KvvppKKppvvK..',
      '...KvvvppvvvK...',
      '....KvvvvvvK....',
      '.....KddddK.....',
      '......KKKK......',
      '................',
      '................',
    ],
    { K: INK, w: '#ffffff', p: '#ff66c4', v: '#b5179e', d: '#4f094d' },
  );

  // 34. PACT: Abyssal Pact-Eye (demon_iris_pact) — Horned abyssal purple-crimson goat-slit eye
  relics.demon_iris_pact = bake(
    [
      '.KK..........KK.',
      'KrrK..KKKK..KrrK',
      '.KrKKvvvvvvKKrK.',
      '..KvvvvvvvvvvK..',
      '.KvvppppppppvvK.',
      'KvvppwwwwwwppvvK',
      'KvvpwwKKKKwwpvvK',
      'KvvpwwKKKKwwpvvK',
      'KvvppwwwwwwppvvK',
      '.KvvppppppppvvK.',
      '..KvvddddddvvK..',
      '...KKddddddKK...',
      '.....KKKKKK.....',
      '................',
      '................',
      '................',
    ],
    { K: INK, r: '#ff3b5c', v: '#5e1478', p: '#c742e0', w: '#ffdf6b', d: '#29073b' },
  );

  // 35. PACT: Soul Ledger (soul_ledger_pact) — Bound crimson-gold occult book with astral heart clasp
  relics.soul_ledger_pact = bake(
    [
      '...KKKKKKKKKK...',
      '..KggggggggggK..',
      '..KgrrrrrrrrgK..',
      '..KgrrrccrrrgK..',
      '..KgrrccccrrgK..',
      '..KgrrcwwcrrgK..',
      '..KgrrrccrrrgK..',
      '..KgrrrrrrrrgK..',
      '..KgrrgggggrgK..',
      '..KgrrrrrrrrgK..',
      '..KddddddddddK..',
      '..KppppppppppK..',
      '..KggggggggggK..',
      '...KKKKKKKKKK...',
      '................',
      '................',
    ],
    { K: INK, g: '#e8b338', r: '#9e1932', d: '#520a18', c: '#48c8f0', w: '#ffffff', p: '#f2e6c9' },
  );

  // 36. Xanathos's Shattered Crown (crown_of_xanathos) — Floating fractured golden-obsidian sovereign crown!
  relics.crown_of_xanathos = bake(
    [
      '.......KK.......',
      '.KK...KyyK...KK.',
      'KyyK.KgyygK.KyyK',
      'KgyK.KgyygK.KygK',
      '.KgK..KggK..KgK.',
      'KggKKKvvvvKKKggK',
      'KgygvKwwwwKvgygK',
      'KgggvKwyywKvgggK',
      'KgddvKwyKwKvddgK',
      'KgggvKwwwwKvgggK',
      '.KggggvvvvggggK.',
      '.KddddggggddddK.',
      '..KKKKKKKKKKKK..',
      '................',
      '................',
      '................',
    ],
    { K: INK, y: '#fff5b8', g: '#e8b338', d: '#8a5514', v: '#6d28b8', w: '#ffffff' },
  );

  // =========================================================================
  // 10 NEW v3.0 DASH-INTERACTING RELIC SPRITES (16x16)
  // =========================================================================

  // 37. Quicksilver Gland — Gleaming winged liquid-mercury teardrop ampoule
  relics.quicksilver_gland = bake(
    [
      '.......KK.......',
      '......KwwK......',
      'K....KwcwwK....K',
      'KwK.KwccccwK.KwK',
      'KccKKwcllcwKKccK',
      '.KclKwcllcwKlcK.',
      '..KKKwcwwcwKKK..',
      '....KwcwwcwK....',
      '...KwcwllwcwK...',
      '...KwcllllcmK...',
      '...KwcclllcmK...',
      '....KccmmmmK....',
      '.....KKmmKK.....',
      '.......KK.......',
      '................',
      '................',
    ],
    { K: INK, w: '#ffffff', l: '#d6fcff', c: '#7cf0ff', m: '#3b8da8' },
  );

  // 38. Chronos Escapement — Brass-and-teal toothed clockwork spur wheel
  relics.chronos_spur = bake(
    [
      '......KKKK......',
      '..KK..KggK..KK..',
      '.KggKKKyyKKKggK.',
      '..KgyyggggyygK..',
      '..KgKccccccKgK..',
      '.KKgcwwcccwcgKK.',
      'KgygcwcKKcwcgygK',
      'KgygcwcKKcwcgygK',
      '.KKgcwcccwwcgKK.',
      '..KgKccccccKgK..',
      '..KgddggggddgK..',
      '.KddKKKggKKKddK.',
      '..KK..KddK..KK..',
      '......KKKK......',
      '................',
      '................',
    ],
    { K: INK, y: '#fff0a8', g: '#e8b338', d: '#8a5d1c', c: '#4ce0c7', w: '#ffffff' },
  );

  // 39. Abyssal Strider Tendon — Glowing emerald-sinew winged ankle tendon
  relics.strider_tendon = bake(
    [
      '.........KKKKK..',
      '.......KKlllllK.',
      '.....KKllgggggK.',
      '....KllggwwggK..',
      '...KlgwwggggK...',
      '..KlgwggdddKK...',
      '.KlgwggdKKKK....',
      'KlgwggdK..KKK...',
      'KlgggdK..KllgK..',
      'KggddK..KlgddK..',
      '.KddK..KggddK...',
      '..KK...KdddK....',
      '....KKKKddK.....',
      '...KllllgK......',
      '....KKKKK.......',
      '................',
    ],
    { K: INK, w: '#ffffff', l: '#b8ffcf', g: '#4de67c', d: '#1d7540' },
  );

  // 40. Phantom Membrane (PACT) — Translucent violet-cyan spectral veil with slit eye
  relics.phantom_membrane = bake(
    [
      '....KKKKKKKK....',
      '..KKvvvvvvvvKK..',
      '.KvvppppppppvvK.',
      'KvppccccccccppvK',
      'KvppcwwKKwwcppvK',
      'KvppcwKwwKwcwpvK',
      'KvppcwKwwKwcwpvK',
      'KvppcwwKKwwcppvK',
      '.KvppccccccppvK.',
      '.KvvppppppppvvK.',
      '..KvvKppppKvvK..',
      '.KvvK.KppK.KvvK.',
      '.KvK..KccK..KvK.',
      '..K....KK....K..',
      '................',
      '................',
    ],
    { K: INK, v: '#5a1e8f', p: '#d28aff', c: '#78f5e0', w: '#ffffff' },
  );

  // 41. Brimstone Wake — Twin iron furnace thrusters belching roaring magma jets
  relics.cinder_thrusters = bake(
    [
      '..KKKK....KKKK..',
      '.KmmmmK..KmmmmK.',
      '.KmddmK..KmddmK.',
      '.KddddKKKKddddK.',
      '..KddmmmmmmddK..',
      '..KddoooooooodK.',
      '.KKooyyyyyyooKK.',
      '.KoyywwKKwwyyoK.',
      '..KoyyKyyKyyoK..',
      '..KoooyyoyoooK..',
      '..KroKyoKyoKrK..',
      '.KrrK.KoK.KrrK..',
      '.KrK..KyK..KrK..',
      '..K....K....K...',
      '................',
      '................',
    ],
    { K: INK, m: '#7c7080', d: '#3d3340', r: '#b52018', o: '#ff6a24', y: '#ffe066', w: '#ffffff' },
  );

  // 42. Hoarfrost Slipstream — Swept crystal frost-wing trailing diamond ice needles
  relics.frost_wake = bake(
    [
      '..........KKKK..',
      '........KKwwwwK.',
      '......KKwwccccK.',
      '....KKwwccbbbbK.',
      '..KKwwccbbbbbK..',
      '.KwwccbbKKKKK...',
      'KwccbbKK.KwwcK..',
      'KcbbKK..KwcbbK..',
      '.KKK...KccbbK...',
      '..KwcK.KbbKK....',
      '.KwcbK..KK......',
      '.KcbK..KwcK.....',
      '..KK...KcbK.....',
      '........KK......',
      '................',
      '................',
    ],
    { K: INK, w: '#ffffff', c: '#9cf5ff', b: '#38a6e8' },
  );

  // 43. Voltaic Dash-Coil — Twin copper-and-cobalt Tesla coils arcing white lightning
  relics.static_capacitor = bake(
    [
      '.KKKK......KKKK.',
      'KccccK....KccccK',
      'KcwwcK.KK.KcwwcK',
      'KccccKKwwKKccccK',
      '.KggK.KwccK.KggK',
      '.KddKKccwK..KddK',
      '.KggK.KwccKKKggK',
      '.KddK..KwwcKKddK',
      '.KggK...KK..KggK',
      '.KddK.......KddK',
      'KddddKKKKKKddddK',
      'KggggggggggggggK',
      '.KKKKKKKKKKKKKK.',
      '................',
      '................',
      '................',
    ],
    { K: INK, g: '#e09a3e', d: '#7a451c', c: '#4da6ff', w: '#ffffff' },
  );

  // 44. Mirage Decoy — Split lavender-cyan prism eye casting a translucent ghost echo
  relics.afterimage_lens = bake(
    [
      '......KKKKKK....',
      '....KKccccccKK..',
      '..KKvvKwwwwKccK.',
      '.KvvppKwccwKccK.',
      'KvvpwwKwcKwKccK.',
      'KvpwwKKwccwKccK.',
      'KvpwKccKwwKcccK.',
      'KvpwwKccccccKK..',
      'KvvpwwKccccKK...',
      '.KvvppKvvKK.....',
      '..KKvvvKK.......',
      '....KKK.........',
      '................',
      '................',
      '................',
      '................',
    ],
    { K: INK, v: '#7a35ba', p: '#e0a8ff', c: '#78f5ff', w: '#ffffff' },
  );

  // 45. Kinetic Reload — Radiant golden coiled-spring ocular chamber with glowing trigger iris
  relics.kinetic_iris = bake(
    [
      '.....KKKKKK.....',
      '...KKyyyyyyKK...',
      '..KyyggggggyyK..',
      '.KygKwwwwwwKgyK.',
      'KygKwyyyyyywKgyK',
      'KygKwyKKKKywKgyK',
      'KygKwyKwwKywKgyK',
      'KygKwyKKKKywKgyK',
      'KygKwyyyyyywKgyK',
      '.KygKwwwwwwKgyK.',
      '..KddggggggddK..',
      '...KKggddggKK...',
      '....KyyyyyyK....',
      '.....KKKKKK.....',
      '................',
      '................',
    ],
    { K: INK, w: '#ffffff', y: '#fff3a8', g: '#e8a82e', d: '#8a5314' },
  );

  // 46. Bulwark Shock (PACT) — Forged gold-and-obsidian spiked bulwark radiating shockwave rings
  relics.vanguard_aegis = bake(
    [
      '.......KK.......',
      '....KKKyyKKK....',
      '..KKgggwwgggKK..',
      '.KggddddddddggK.',
      '.KgdKyyyyyyKdgK.',
      'KggdKywwwwyKdggK',
      'KygdKywccwyKdgyK',
      'KggdKywwwwyKdggK',
      '.KgdKyyyyyyKdgK.',
      '.KggddddddddggK.',
      '..KggddddddggK..',
      '...KggddddggK...',
      '....KKggggKK....',
      '......KyyK......',
      '.......KK.......',
      '................',
    ],
    { K: INK, y: '#fff099', g: '#d99a26', d: '#2a1f36', c: '#78f5ff', w: '#ffffff' },
  );

  // 47. Quarter-Fed Cornea (ARCADE) — Brass arcade coin-slot grafted with a gleaming gold tooth-coin
  relics.quarter_cornea = bake(
    [
      '....KKKKKKKK....',
      '..KKyyyyyyyyKK..',
      '.KyyggwwwwggyyK.',
      '.KygKKddddKKgyK.',
      'KygKddKKKKddKgyK',
      'KygKdKywwyKdKgyK',
      'KygKdKyggyKdKgyK',
      'KygKdKywwyKdKgyK',
      'KygKdKyggyKdKgyK',
      'KygKddKKKKddKgyK',
      '.KygKKddddKKgyK.',
      '.KyyggggggggyyK.',
      '..KKyyyyyyyyKK..',
      '....KKKKKKKK....',
      '................',
      '................',
    ],
    { K: INK, y: '#ffe880', g: '#d99a26', d: '#3d2438', w: '#ffffff' },
  );

  // 48. High-Score Monocle (ARCADE) — Glowing CRT teal phosphor targeting monocle with gold ribbon
  relics.highscore_monocle = bake(
    [
      '....KKKKKKKK....',
      '..KKggggggggKK..',
      '.KgddccccccddgK.',
      '.KgdccwwwwccdgK.',
      'KgdccwKccKwccdgK',
      'KgdcwKccccKwcdgK',
      'KgdcwKcwwcKwcdgK',
      'KgdcwKccccKwcdgK',
      'KgdccwKccKwccdgK',
      '.KgdccccccccdgK.',
      '.KgddccccccddgK.',
      '..KKgggggggyKK..',
      '....KKKKKKKyK...',
      '..........KyyK..',
      '...........KK...',
      '................',
    ],
    { K: INK, g: '#e0ad42', y: '#ffe880', d: '#16383d', c: '#6ef0d4', w: '#ffffff' },
  );

  // 49. Pinball Bumper Iris (ARCADE) — Neon magenta-and-gold spring-loaded ricochet bumper orb
  relics.pinball_iris = bake(
    [
      '....KKKKKKKK....',
      '..KKppppppppKK..',
      '.KppyywwwwyyppK.',
      '.KpyppKKKKppyK..',
      'KpypKKwwwwKKpypK',
      'KppKwwppppwwKppK',
      'KppKwpKyyKpwKppK',
      'KppKwpKwwKpwKppK',
      'KppKwwppppwwKppK',
      'KpypKKwwwwKKpypK',
      '.KpyppKKKKppyK..',
      '.KppyyyyyyyyppK.',
      '..KKppppppppKK..',
      '....KKKKKKKK....',
      '................',
      '................',
    ],
    { K: INK, p: '#ff5eb8', y: '#ffe066', w: '#ffffff' },
  );

  // 50. Pixelated Afterglow (ARCADE) — 8-bit cyan CRT trail-eye with trailing glowing pixel squares
  relics.pixel_afterglow = bake(
    [
      '................',
      '..KK....KKKKKK..',
      '.KccK..KccccccK.',
      '..KK..KcwwwwwwcK',
      '.....KcwccKKccwK',
      '.KK..KcwKKwwKcwK',
      'KbbK.KcwKKwwKcwK',
      '.KK..KcwccKKccwK',
      '.....KcwwwwwwcK.',
      '..KK..KccccccK..',
      '.KccK..KKKKKK...',
      '..KK............',
      '....KK..........',
      '...KbbK.........',
      '....KK..........',
      '................',
    ],
    { K: INK, c: '#5ce1ff', b: '#9c78ff', w: '#ffffff' },
  );

  // 51. Vault-Lord's Signet (TREASURY 500T) — Heavy royal gold seal-ring crowned with a fiery ruby eye
  relics.vault_lord_signet = bake(
    [
      '....KKKKKKKK....',
      '...KyyyyyyyyK...',
      '..KyggKKKKggyK..',
      '.KygKrrrrrrKgyK.',
      '.KygKrwwwwrKgyK.',
      '.KygKrwKKwrKgyK.',
      '.KygKrwwwwrKgyK.',
      '.KygKrrrrrrKgyK.',
      '..KyggKKKKggyK..',
      '..KyyggggggyyK..',
      '...KygK..KgyK...',
      '...KygK..KgyK...',
      '...KggKKKKggK...',
      '....KyyyyyyK....',
      '.....KKKKKK.....',
      '................',
    ],
    { K: INK, y: '#fff099', g: '#d99a26', r: '#ff5938', w: '#ffffff' },
  );

  // 52. Bounty Hunter's Monocle (SECRET BOSS: ALDRIC) — Royal azure-gold guild monocle with crosshair glint & gold chain
  relics.bounty_hunters_monocle = bake(
    [
      '....KKKKKKKK....',
      '..KKyyyyyyyyKK..',
      '.KyyggbbbbggyyK.',
      '.KygbbwbbbwbgyK.',
      'KygbbbwKbbwbbgyK',
      'KygbbbKKKbbwbgyK',
      'KygbKKwKwKKbbgyK',
      'KygbbbKKKbbbbgyK',
      'KygbbbbKbbbbbgyK',
      '.KygbbbbbbbbgyK.',
      '.KyyggbbbbggyyK.',
      '..KKyyyyyyyyyK..',
      '....KKKKKKKKygK.',
      '...........KgyK.',
      '............KyyK',
      '.............KK.',
    ],
    { K: INK, y: '#ffe880', g: '#c98f26', b: '#4c98e8', w: '#ffffff' },
  );

  // 53. Mind-Flayer Tentacle Crown (SECRET BOSS: XYRATH) — Coiling violet-magenta illithid tentacles cradling a glowing brine eye
  relics.illithid_crown = bake(
    [
      '..KK..KKKK..KK..',
      '.KmmKKppppKKmmK.',
      '.KmppKccccKppmK.',
      '..KppKcwwcKppK..',
      '..KppKcwKcKppK..',
      '.KmppKccccKppmK.',
      'KmmpppKKKKpppmmK',
      'Kmppppmmmmppppmk'.replace('k', 'K'),
      'KmmppppppppppmmK',
      '.KKmppmKKmppmKK.',
      '..KmpK.KK.KpmK..',
      '.KmppK....KppmK.',
      '.KmpK......KpmK.',
      '..KK..KmmK..KK..',
      '......KppK......',
      '.......KK.......',
    ],
    { K: INK, m: '#8c2485', p: '#e85ce0', c: '#4ff2dc', w: '#ffffff' },
  );

  // 54. Charred Rothé Steak (FEAST) — Bone-in seared crimson steak with grill char & sizzling steam
  relics.rothe_steak = bake(
    [
      '....s....s......',
      '...s......s.....',
      '.....KKKKKK.....',
      '...KKrrrrrrKK...',
      '..KrrffrrddrrK..',
      '.KrrfwwfdrddrrK.',
      'KrrrfwKfdrddrrrK',
      'KrrrrffrrrddrrrK',
      'KrrrrrrddrrrrrrK',
      'KddrrrrddrrrrddK',
      '.KdddrrrrrrdddK.',
      '..KddddddddddK..',
      '...KKddddddKK...',
      '.....KKKKKK.....',
      '................',
      '................',
    ],
    { K: INK, r: '#d9483b', d: '#7a221d', f: '#ffb59c', w: '#f5eedc', s: '#d9d4e3' },
  );

  // 55. Deep-Mushroom Stew (FEAST) — Carved stone bowl filled with glowing emerald-cyan glowcap stew
  relics.glowcap_stew = bake(
    [
      '.....s....s.....',
      '......s..s......',
      '....KKccccKK....',
      '...KcggwwggcK...',
      '..KggggccggggK..',
      '.KbbbbbbbbbbbbK.',
      'KbbggggccggggbbK',
      'KbbgggwwwwgggbbK',
      'KbbddddddddddbbK',
      '.KbbddddddddbbK.',
      '.KbbbddddddbbbK.',
      '..KbbbbbbbbbbK..',
      '...KKbbbbbbKK...',
      '.....KKKKKK.....',
      '................',
      '................',
    ],
    { K: INK, c: '#78f5c2', g: '#36c98e', w: '#ebfff6', b: '#6e5c78', d: '#3d3147', s: '#b5ffe0' },
  );

  // 56. Black Loch Eel Pie (FEAST) — Flaky golden-brown meat pie in a tin with warm crust vents
  relics.loch_eel_pie = bake(
    [
      '.....m....m.....',
      '....m......m....',
      '....KKKKKKKK....',
      '..KKyyyyyyyyKK..',
      '.KyyggyyyyggyyK.',
      'KyygddgyygddgyyK',
      'KyyggggyyggggyyK',
      'KggggggggggggggK',
      'KddddddddddddddK',
      'KttttttttttttttK',
      '.KttssssssssstK.',
      '.KttssssssssstK.',
      '..KttttttttttK..',
      '...KKKKKKKKKK...',
      '................',
      '................',
    ],
    { K: INK, y: '#ffe08a', g: '#d99138', d: '#8a4c1a', t: '#8f9eb3', s: '#525f73', m: '#f0e8ff' },
  );

  // 57. Cave-Fisher Marrow (FEAST) — Cracked ivory marrow bone steeped in a steaming copper mug
  relics.cave_fisher_broth = bake(
    [
      '........s..s....',
      '....KK.s........',
      '...KwwK.........',
      '..KwbbwKKKKK....',
      '...KwbKccccwK...',
      '...KwwccccccwKK.',
      '..KggggggggggKgK',
      '..KgddccccddgKgK',
      '..KgddddddddgKgK',
      '..KgddddddddgKgK',
      '..KgddddddddKKgK',
      '..KgddddddddgKK.',
      '..KggggggggggK..',
      '...KddddddddK...',
      '....KKKKKKKK....',
      '................',
    ],
    { K: INK, w: '#f5efe1', b: '#c2b69f', c: '#99e6ff', g: '#d48244', d: '#7d3e1e', s: '#d6f4ff' },
  );

  // 58. Pickled Brine-Tadpole (FEAST) — Corked apothecary jar of glowing brine with a curled tadpole
  relics.pickled_tadpole = bake(
    [
      '.....KKKKKK.....',
      '.....KbbbbK.....',
      '.....KddddK.....',
      '....KggggggK....',
      '...KgwwwwwwgK...',
      '..KgwccccccwgK..',
      '..KgwcKppKcwgK..',
      '..KgwcKpwKcwgK..',
      '..KgwccKKpcwgK..',
      '..KgwccccpcwgK..',
      '..KgwcccppcwgK..',
      '..KgwccccccwgK..',
      '...KgccccccgK...',
      '...KggggggggK...',
      '....KKKKKKKK....',
      '................',
    ],
    { K: INK, b: '#b8834d', d: '#734a22', g: '#9cc2d9', w: '#e8fbff', c: '#5ec9f2', p: '#c77dff' },
  );

  // 59. Duergar Iron Ration (FEAST) — Riveted iron ration box with spiced jerky & golden hardtack
  relics.duergar_iron_ration = bake(
    [
      '................',
      '..KKKKKKKKKKKK..',
      '.KssggggggggssK.',
      '.KsKyyyyyrrrsKK.',
      'KssKyybyyrrrrssK',
      'KssKyyyyyrrrrssK',
      'KssKyybyyrdrrssK',
      'KssKyyyyyrrrrssK',
      'KddKKKKKKKKKKddK',
      'KddddssddssddddK',
      'KddddddddddddddK',
      'KddssddddddssddK',
      '.KddddddddddddK.',
      '..KKKKKKKKKKKK..',
      '................',
      '................',
    ],
    { K: INK, s: '#9aa8bd', d: '#4f596b', g: '#c9b385', y: '#f0d592', b: '#b8944f', r: '#b83b32' },
  );

  return relics;
}

function buildEyeOrbs(): Record<EyeId, HTMLCanvasElement> {
  const makeOrb = (
    rim: string,
    mid: string,
    bright: string,
    pupil: string,
    style: EyeId,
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
      midas: [
        '....KKKKKKKK....',
        '..KKbbbbbbbbKK..',
        '.KbbmmmmmmmmbbK.',
        '.KbmbbwwwwbbmbK.',
        'KbmbbwppppwbbmbK',
        'KbmbwppwwppwbmbK',
        'KbmbwppbbppwbmbK',
        'KbmbwppwwppwbmbK',
        'KbmbbwppppwbbmbK',
        '.KbmbbwwwwbbmbK.',
        '.KbbmmmmmmmmbbK.',
        '..KKrrrrrrrrKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
      ],
      spore: [
        '...KKKKKKKKKK...',
        '.KKmmbbmmbbmmKK.',
        'KmmbbmmmmmmbbmmK',
        'KmmmmmmbbmmmmmmK',
        'KrrKKKKKKKKKKrrK',
        '.KrrbbbbbbbbrrK.',
        '.KrbmmwwwwmmbrK.',
        '.KrbmwppppwmbrK.',
        '.KrbmwpwwpwmbrK.',
        '.KrbmwppppwmbrK.',
        '..KrrbbbbbbbrK..',
        '...KKrrrrrrKK...',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
      ],
      parasite: [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrmmKbbKmmrrK.',
        '.KrmbKbbbbKbmrK.',
        'KrmbKbppppbKbmrK',
        'KrmKbpwppwpbKmrK',
        'KrbKbbppppbbKbrK',
        'KrmmmKKKKKKmmmrK',
        'KrmbmmbbbbmmbmrK',
        '.KrmmbbmmbbmmrK.',
        '..KKrrrrrrrrKK..',
        '...KmK.KK.KmK...',
        '...KK......KK...',
        '................',
        '................',
        '................',
      ],
      prism_lance: [
        '.......KK.......',
        '.....KKbbKK.....',
        '...KKbbwwmmKK...',
        '..KbbbwwwwmmmK..',
        '.KbbbwwppwwmmmK.',
        'KbbwwwpwwpwwwmmK',
        'KbbwwwpwwpwwwmmK',
        '.KbbbwwppwwmmmK.',
        '..KbbbwwwwmmmK..',
        '...KKbbwwmmKK...',
        '.....KKrrKK.....',
        '.......KK.......',
        '................',
        '................',
        '................',
        '................',
      ],
      echo_orb: [
        '......KKKKKKKK..',
        '....KKbbbbbbbbK.',
        '..KKrrrrrrrrKbK.',
        '.KrrbbbbbbbbrKbK',
        'KrrbbmmmmmmbrKbK',
        'KrbmmbwwwwbmrKbK',
        'KrbmmbwppwbmrKbK',
        'KrbmmbwwwwbmrKbK',
        'KrrbbmmmmmmbrKK.',
        '.KrrbbbbbbbbrK..',
        '..KKrrrrrrrrKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
        '................',
      ],
      quasar: [
        '..bb............',
        '.bKKKKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrbbmmmmbbrrK.',
        'KrrbbmwwwwmbbrrK',
        'KrbmmwppppwmmbrK',
        'KrbmmwpwwpwmmbrK',
        'KrbmmwppppwmmbrK',
        'KrrbbmwwwwmbbrrK',
        '.KrrbbmmmmbbrrK.',
        '..KKrrrrrrrrKK..',
        '....KKKKKKKKKKb.',
        '............bb..',
        '................',
        '................',
        '................',
      ],
      cinder_mine: [
        '..K....KK....K..',
        '..KrKKKKKKKKrK..',
        '..KKrrrrrrrrKK..',
        '.KrrrmmmmmmmrrK.',
        'KrrrmmbbbbmmrrrK',
        'K.KrmbbwwbbmrK.K',
        'KrrrmbwppwbmrrrK',
        'K.KrmbbwwbbmrK.K',
        'KrrrmmbbbbmmrrrK',
        '.KrrrmmmmmmmrrK.',
        '..KKrrrrrrrrKK..',
        '..KrKKKKKKKKrK..',
        '..K....KK....K..',
        '................',
        '................',
        '................',
      ],
      vortex_chain: [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrbbwwwwbbrrK.',
        '.KrbwmmmmmmwbrK.',
        'KrbwmmbbbbmmwbrK',
        'KrbmmbppppbmmbrK',
        'KrbmmbpwwpbmmbrK',
        'KrbmmbppppbmmbrK',
        'KrbwmmbbbbmmwbrK',
        '.KrbwmmmmmmwbrK.',
        '.KrrbbwwwwbbrrK.',
        '..KKrrrKKrrrKK..',
        '......KwwK......',
        '......KKKK......',
        '................',
        '................',
      ],
      seraph: [
        'K..............K',
        'KwK..KKKKKK..KwK',
        'KwwKKbbbbbbKKwwK',
        '.KwwKbbwwbbKwwK.',
        '.KwbKbwppwbKbwK.',
        '..KbKbpwwpbKbK..',
        '..KbKbwppwbKbK..',
        '...KKbbwwbbKK...',
        '....KmmmmmmK....',
        '....KrrrrrrK....',
        '.....KKKKKK.....',
        '................',
        '................',
        '................',
        '................',
        '................',
      ],
      abyss_maw: [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrwwKrrKwwrrK.',
        '.KrKwwKmmKwwKrK.',
        'KrmmKKbbbbKKmmrK',
        'KrmmbbppppbbmmrK',
        'KrmmbbpwwpbbmmrK',
        'KrmmbbppppbbmmrK',
        'KrmmKKbbbbKKmmrK',
        '.KrKwwKmmKwwKrK.',
        '.KrrwwKrrKwwrrK.',
        '..KKrrrrrrrrKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
      ],
      // v6.0 Phase 3: 10 Weird Secret Eye Orbs
      mimic_pupil: [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrwwKmmKwwrrK.',
        'KrmmwwmbbmwwmmrK',
        'KrmmbbbbbbbbmmrK',
        'KrmbbpwwppbbmmrK',
        'KrmbbpKwwKpbbmrK',
        'KrmbbppwwpbbmmrK',
        'KrmmbbbbbbbbmmrK',
        'KrmmKKwwwwKKmmrK',
        '.KrrKwwKKwwKrrK.',
        '..KKrrrrrrrrKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
      ],
      blink_iris: [
        '.......KK.......',
        '.....KKbbKK.....',
        '...KKrrbbwwKK...',
        '..KrrbbwwbbmrK..',
        '.KrbbwwppwwbbrK.',
        'KrbwwppKKppwwbrK',
        'KrbwppKwwKppwbrK',
        'KrbwwppKKppwwbrK',
        '.KrbbwwppwwbbrK.',
        '..KrrbbwwbbmrK..',
        '...KKrrbbwwKK...',
        '.....KKbbKK.....',
        '.......KK.......',
        '................',
        '................',
        '................',
      ],
      dice_eye: [
        '..KKKKKKKKKKKK..',
        '.KbbbbbbbbbbbbK.',
        '.KbwwbbbbbbwwbK.',
        '.KbwKbbbbbbKwbK.',
        '.KbbbbmmmmbbbbK.',
        '.KbbbmmwwmmbbbK.',
        '.KbbbmmKKmmbbbK.',
        '.KbbbmmwwmmbbbK.',
        '.KbbbbmmmmbbbbK.',
        '.KbwKbbbbbbKwbK.',
        '.KbwwbbbbbbwwbK.',
        '.KrrrrrrrrrrrrK.',
        '..KKKKKKKKKKKK..',
        '................',
        '................',
        '................',
      ],
      symbiote_lash: [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrbbbbbbbbrrK.',
        'KrbwwbbbbbbwwbrK',
        'KrbbmmppppmmbbrK',
        'KrbmmppwwppmmbrK',
        'KrbmmppKKppmmbrK',
        'KrbbmmppppmmbbrK',
        '.KrrbbbbbbbbrrK.',
        '..KKrrKbbKrrKK..',
        '.....KbbwK......',
        '....KbbwK.......',
        '.....KbbK.......',
        '......KK........',
        '................',
        '................',
      ],
      mirror_twin: [
        '....KKKKKKKK....',
        '..KKbbKKKKbbKK..',
        '.KbbwwKrrKwwbbK.',
        'KbwmbbKmmKbbmwbK',
        'KbmbbpKbbKpbbmbK',
        'KbmbpwKwwKwpbmbK',
        'KbmbbpKbbKpbbmbK',
        'KbwmbbKmmKbbmwbK',
        '.KbbwwKrrKwwbbK.',
        '..KKbbKKKKbbKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
        '................',
        '................',
      ],
      blood_tax: [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrbbbbbbbbrrK.',
        'KrbKrrrrrrrrKbrK',
        'KrbKrrmmmmrKrbrK',
        'KrbKrmpwwpmKrbrK',
        'KrbKrmpKKpmKrbrK',
        'KrbKrrmmmmrKrbrK',
        'KrbKrrrrrrrrKbrK',
        '.KrrbbbbbbbbrrK.',
        '..KKrrrbbrmrKK..',
        '....KKKbbKKK....',
        '......KwwK......',
        '.......KK.......',
        '................',
        '................',
      ],
      fractal_prism: [
        '.......KK.......',
        '......KwwK......',
        '.....KwbbwK.....',
        '....KwbmmbwK....',
        '...KwbKwwKbwK...',
        '..KwbmKppKmbwK..',
        '..KwbKppppKbwK..',
        '.KwbmKwwwwKmbwK.',
        '.KwbKmmKKmmKbwK.',
        'KwbmmmrKKrmmmbwK',
        'KbbbbbrKKrbbbbbK',
        'KKKKKKKKKKKKKKKK',
        '................',
        '................',
        '................',
        '................',
      ],
      psionic_inversion: [
        '....KKKKKKKK....',
        '..KKbbwwwwbbKK..',
        '.KbbmmrrrrrmbbK.',
        'KbmmrrbbbbmrmmbK',
        'KbmrbbppppbbrmbK',
        'KbmrbpKwwKpbrmbK',
        'KbmrbpKwwKpbrmbK',
        'KbmrbbppppbbrmbK',
        'KbmmrrbbbbmrmmbK',
        '.KbbmmrrrrrmbbK.',
        '..KKbbwwwwbbKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
        '................',
      ],
      clockwork_pendulum: [
        '......KKKK......',
        '.....KwwwwK.....',
        '....KKbbbbKK....',
        '..KKrrbbbbmrKK..',
        '.KrrmmppppmmrrK.',
        '.KrmppwwwwppmrK.',
        '.KrmppwKKwppmrK.',
        '.KrrmmppppmmrrK.',
        '..KKrrrrrrrrKK..',
        '.....KKbbKK.....',
        '......KbbK......',
        '.....KwwwwK.....',
        '....KbbbbbbK....',
        '.....KKKKKK.....',
        '................',
        '................',
      ],
      abyssal_ink: [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrmmmmmmmmrrK.',
        'KrmmbbppppbbmmrK',
        'KrmbbpwwwwpbbmrK',
        'KrmbbpwKKwpbbmrK',
        'KrmbbpwwwwpbbmrK',
        'KrmmbbppppbbmmrK',
        '.KrrmmbbbbmmrrK.',
        '..KKrrKrrKrrKK..',
        '...KrrK..KrrK...',
        '...KbbK..KbbK...',
        '....KK....KK....',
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
    midas: makeOrb('#785012', '#e8b32c', '#fff299', '#382205', 'midas'),
    spore: makeOrb('#2d5214', '#98f03e', '#f580d8', '#142608', 'spore'),
    parasite: makeOrb('#591b3c', '#e05ca3', '#ffe073', '#210716', 'parasite'),
    prism_lance: makeOrb('#1f5975', '#ff70e0', '#70f5ff', '#0c2338', 'prism_lance'),
    echo_orb: makeOrb('#243873', '#7ea8ff', '#e8f2ff', '#0d1633', 'echo_orb'),
    quasar: makeOrb('#5e1659', '#ff5ce0', '#fff099', '#240724', 'quasar'),
    cinder_mine: makeOrb('#361b17', '#ff6a1f', '#ffe87a', '#1c0806', 'cinder_mine'),
    vortex_chain: makeOrb('#124a42', '#4ae8b8', '#d6fff2', '#06211d', 'vortex_chain'),
    seraph: makeOrb('#876419', '#ffdf6b', '#fffbe0', '#402c06', 'seraph'),
    abyss_maw: makeOrb('#420c1d', '#d92b5e', '#ffb3c6', '#1a030a', 'abyss_maw'),
    mimic_pupil: makeOrb('#4c1d6e', '#c46eff', '#ffe89c', '#1a0726', 'mimic_pupil'),
    blink_iris: makeOrb('#311c6b', '#9e70ff', '#9cf5ff', '#0e0726', 'blink_iris'),
    dice_eye: makeOrb('#755414', '#ffe066', '#ffffff', '#291a04', 'dice_eye'),
    symbiote_lash: makeOrb('#0f4d42', '#3ee0b8', '#d4fff5', '#05211c', 'symbiote_lash'),
    mirror_twin: makeOrb('#1b4966', '#78e6ff', '#ffffff', '#081e2e', 'mirror_twin'),
    blood_tax: makeOrb('#4d0a1a', '#e82e52', '#ffd4de', '#1c0208', 'blood_tax'),
    fractal_prism: makeOrb('#1c4c6e', '#6cf2ff', '#ff9cf5', '#0a1c2e', 'fractal_prism'),
    psionic_inversion: makeOrb('#5c1466', '#e85ce0', '#8cf7ff', '#1e0426', 'psionic_inversion'),
    clockwork_pendulum: makeOrb('#6e4e18', '#f5c75c', '#fff9d6', '#291c06', 'clockwork_pendulum'),
    abyssal_ink: makeOrb('#161b4d', '#4c57c4', '#6ef2dc', '#07091f', 'abyssal_ink'),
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
    necrotic_legion: bake(
      [
        '....KKKKKKKK....',
        '..KKbbbbbbbbKK..',
        '.KbbwwwwwwwwbbK.',
        'KbbwwppppppwwbbK',
        'KbwppKKccKKppwbK',
        'KbwppKccccKppwbK',
        'KbwpKcwwwwcKpwbK',
        'KbwppKccccKppwbK',
        '.KbwwppKKppwwbK.',
        '.KbbssbbbbssbbK.',
        '..KKsbKbKbKbsK..',
        '...KssKbKbKssK..',
        '....KKbKKKbKK...',
        '......KKKKK.....',
        '................',
        '................',
      ],
      { K: INK, w: '#fff8e8', b: '#dfd4bc', s: '#8f8270', p: '#a84dff', c: '#78f5d6' },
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
    avarice_maw: bake(
      [
        '..KKKKKKKKKKKK..',
        '.KggggyyyyggggK.',
        'KgddggggggggddgK',
        'KgdKwwKggKwwKdgK',
        'KgKrrrwwwwrrrKgK',
        'KgKrrrywwyrrrKgK',
        'KgKrryyKKyyrrKgK',
        'KgKrrrywwyrrrKgK',
        'KgKrrrwwwwrrrKgK',
        'KgdKwwKggKwwKdgK',
        'KgddggggggggddgK',
        '.KggggddddggggK.',
        '..KKKKKKKKKKKK..',
        '................',
        '................',
        '................',
      ],
      { K: INK, g: '#d99a26', y: '#fff08a', d: '#78480e', r: '#d92638', w: '#fff8db' },
    ),
    bloom_rift: bake(
      [
        '....KKKKKKKK....',
        '..KKmmppppmmKK..',
        '.KmmppwwppwpmmK.',
        'KmppmmmmmmmmppmK',
        'KmmKggggggggKmmK',
        'KKgllggggggllgKK',
        '.KglggwwwwgglgK.',
        '.KglggwKKwgglgK.',
        '.KglggwwwwgglgK.',
        '..KggggggggggK..',
        '..KddKggggKddK..',
        '...KK.KddK.KK...',
        '......KKKK......',
        '................',
        '................',
        '................',
      ],
      { K: INK, m: '#8c286c', p: '#f576d1', g: '#54cc3d', l: '#b8ff57', d: '#23591a', w: '#ffffff' },
    ),
    paradox_collapse: bake(
      [
        '......KKKK......',
        '....KKyyyyKK....',
        '..KKyKddddKyKK..',
        '.KyKdggggggdKyK.',
        '.KyKgKwwwwKgKyK.',
        'KyKdgwyyyywgdKyK',
        'KyKdgwyKKywgdKyK',
        'KyKdgwyyyywgdKyK',
        '.KyKgKwwwwKgKyK.',
        '.KyKdggggggdKyK.',
        '..KKyKddddKyKK..',
        '....KKyyyyKK....',
        '......KKKK......',
        '................',
        '................',
        '................',
      ],
      { K: INK, y: '#fff099', g: '#e8a82e', d: '#3d2552', w: '#ffffff' },
    ),
    mirror_clone: bake(
      [
        '....KKKKKKKK....',
        '..KKssssssssKK..',
        '.KsccccKKvvvvSK.',
        'KscwwwcKKvvppvSK',
        'KscwKwcKKvpKpvSK',
        'KscwKwcKKvpKpvSK',
        'KscwwwcKKvvppvSK',
        'KscclccKKvvlvvSK',
        '.KsccccKKvvvvSK.',
        '..KKssssssssKK..',
        '....KKssssKK....',
        '......KKKK......',
        '................',
        '................',
        '................',
        '................',
      ],
      { K: INK, s: '#c7d9eb', S: '#9fb4cc', c: '#48c8f0', w: '#e6fcff', v: '#9d4edd', p: '#f0b8ff', l: '#ffffff' },
    ),
    blood_eclipse: bake(
      [
        '....KKKKKKKK....',
        '..KKrrrrrrrrKK..',
        '.KrrbbKKKKbbrrK.',
        'KrrbKKvvvvKKbrrK',
        'KrbKvvvvvvvvKbrK',
        'KrKvvvvvvvvvvKrK',
        'KrKvvvvoovvvvKrK',
        'KrKvvvvvvvvvvKrK',
        'KrbKvvvvvvvvKbrK',
        'KrrbKKvvvvKKbrrK',
        '.KrrbbKKKKbbrrK.',
        '..KKrrrrrrrrKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
      ],
      { K: INK, r: '#b5172c', b: '#ff5266', o: '#ff9e4d', v: '#14050c' },
    ),
    tectonic_gaze: bake(
      [
        '....KKKKKKKK....',
        '..KKddddddddKK..',
        '.KddmmddooodmdK.',
        'KdmmddooyyooodmK',
        'KdmddoyywwyyodmK',
        'KdmmdoywKKwoydmK',
        'KdmmdoywKKwoydmK',
        'KdmmddoywwyoddmK',
        'KddmdddooooodmdK',
        '.KddoooodddmmdK.',
        '..KKddddddddKK..',
        '....KKKKKKKK....',
        '................',
        '................',
        '................',
        '................',
      ],
      { K: INK, d: '#3d3338', m: '#6e5e63', o: '#ff5c1f', y: '#ffb838', w: '#fff5b8' },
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
  const astralHalfA = bake(
    [
      '..KKK..KKK..',
      '.KcclKKeeeK.',
      'KclcccKeeeeK',
      'KcccccKeeeeK',
      'KccccdKeeeeK',
      '.KcccdKeeeK.',
      '..KccdKeeK..',
      '...KcdKeK...',
      '....KdKK....',
      '.....KK.....',
    ],
    { K: INK, c: '#48c8f0', l: '#dcfaff', d: '#1c6d99', e: '#1b2236' },
  );
  const astralHalfB = bake(
    [
      '..KKK..KKK..',
      '.KlllKKeeeK.',
      'KllclcKeeeeK',
      'KcccccKeeeeK',
      'KccccdKeeeeK',
      '.KcccdKeeeK.',
      '..KccdKeeK..',
      '...KcdKeK...',
      '....KdKK....',
      '.....KK.....',
    ],
    { K: INK, c: '#66dcff', l: '#ffffff', d: '#2382b0', e: '#1f2840' },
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
    heart_astral_half: [astralHalfA, astralHalfB],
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

  const makeSpecialRune = (
    stoneDark: string,
    stoneMid: string,
    stoneLight: string,
    runeGlow: string,
    motif: 'twin' | 'purge' | 'feast' | 'third_eye' | 'dice' | 'haste',
  ): HTMLCanvasElement => {
    const patterns: Record<typeof motif, string[]> = {
      twin: [
        '.....KKKK.....',
        '...KKllllKK...',
        '..KllmmmmddK..',
        '.KlmggmmggmdK.',
        '.KlmggmmggmdK.',
        '.KlmmmmmmmmdK.',
        '.KlmggmmggmdK.',
        '.KlmggmmggmdK.',
        '.KlmmmmmmmddK.',
        '..KmmmmmmddK..',
        '..KdddddddkK..',
        '...KKKKKKKK...',
        '..............',
        '..............',
      ],
      purge: [
        '.....KKKK.....',
        '...KKllllKK...',
        '..KllmmmmddK..',
        '.KlmmmggmmmdK.',
        '.KlmmmggmmmdK.',
        '.KlmggggggmdK.',
        '.KlmmmggmmmdK.',
        '.KlmmmggmmmdK.',
        '.KlmmmmmmmddK.',
        '..KmmmmmmddK..',
        '..KdddddddkK..',
        '...KKKKKKKK...',
        '..............',
        '..............',
      ],
      feast: [
        '.....KKKK.....',
        '...KKllllKK...',
        '..KllmmmmddK..',
        '.KlmgmggmgmdK.',
        '.KlmggggggmdK.',
        '.KlmmggggmmdK.',
        '.KlmggggggmdK.',
        '.KlmgmggmgmdK.',
        '.KlmmmmmmmddK.',
        '..KmmmmmmddK..',
        '..KdddddddkK..',
        '...KKKKKKKK...',
        '..............',
        '..............',
      ],
      third_eye: [
        '.....KKKK.....',
        '...KKllllKK...',
        '..KllmmmmddK..',
        '.KlmmggggmmdK.',
        '.KlmgmggmgmdK.',
        '.KlmggKKggmdK.',
        '.KlmgmggmgmdK.',
        '.KlmmggggmmdK.',
        '.KlmmmmmmmddK.',
        '..KmmmmmmddK..',
        '..KdddddddkK..',
        '...KKKKKKKK...',
        '..............',
        '..............',
      ],
      dice: [
        '.....KKKK.....',
        '...KKllllKK...',
        '..KllmmmmddK..',
        '.KlmggmmggmdK.',
        '.KlmmmmmmmmdK.',
        '.KlmmmggmmmdK.',
        '.KlmmmmmmmmdK.',
        '.KlmggmmggmdK.',
        '.KlmmmmmmmddK.',
        '..KmmmmmmddK..',
        '..KdddddddkK..',
        '...KKKKKKKK...',
        '..............',
        '..............',
      ],
      haste: [
        '.....KKKK.....',
        '...KKllllKK...',
        '..KllmmmmddK..',
        '.KlmgmmmgmmdK.',
        '.KlmmgmmmgmdK.',
        '.KlmmmgmmmggK.',
        '.KlmmgmmmgmdK.',
        '.KlmgmmmgmmdK.',
        '.KlmmmmmmmddK.',
        '..KmmmmmmddK..',
        '..KdddddddkK..',
        '...KKKKKKKK...',
        '..............',
        '..............',
      ],
    };
    return bake(patterns[motif], { K: INK, l: stoneLight, m: stoneMid, d: stoneDark, k: stoneDark, g: runeGlow });
  };

  return {
    scroll_all_seeing: makeScroll('#f2e6c9', '#b5a482', '#d99a2b', '#fff08a'),
    scroll_metamorphosis: makeScroll('#e3d4f0', '#967eb0', '#9d4edd', '#f0b8ff'),
    scroll_stone: makeRune('#4a453f', '#8a8278', '#cfc7ba', '#ffffff'),
    scroll_blink: makeScroll('#d4eff5', '#7eaab5', '#2a9dc7', '#8cf0ff'),
    scroll_pack: makeRune('#451c27', '#803449', '#b85c72', '#ff9eb0'),
    scroll_transmute: makeScroll('#f5e5b8', '#b89b56', '#e8a825', '#fff6a6'),
    scroll_forge: makeScroll('#fae8b4', '#bf9849', '#ff7b29', '#fff8ad'),
    scroll_mirror: makeSpecialRune('#1f4259', '#3a789e', '#82c8e8', '#e6fcff', 'twin'),
    scroll_blood_pact: makeScroll('#3b1829', '#240c18', '#e02847', '#ff85c0'),
    scroll_cleanse: makeSpecialRune('#2c4f66', '#69a2bf', '#cceeff', '#ffffff', 'purge'),
    scroll_chaos: makeScroll('#38244d', '#221433', '#b85cff', '#80ffdb'),
    scroll_feast: makeSpecialRune('#542416', '#9c4323', '#db7844', '#ffe066', 'feast'),
    scroll_overcharge: makeSpecialRune('#573d14', '#a87b23', '#f2ca52', '#ffffff', 'third_eye'),
    scroll_judgment: makeScroll('#fff7db', '#c9ba89', '#f2b830', '#ffffff'),
    scroll_gamble: makeSpecialRune('#381e54', '#6c3b9e', '#b77ef0', '#ffe382', 'dice'),
    scroll_shadow: makeScroll('#271c38', '#150d21', '#8847cc', '#e0b8ff'),
    scroll_haste: makeSpecialRune('#19465c', '#3689ad', '#96e8ff', '#ffffff', 'haste'),
    scroll_necromancy: makeScroll('#dcd3c0', '#8f8474', '#9e38d9', '#78f5d6'),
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
