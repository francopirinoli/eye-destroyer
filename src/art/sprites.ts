import { EyeId } from '../game/types';

function createCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function bakeMatrix(rows: string[], palette: Record<string, string>, scale = 1): HTMLCanvasElement {
  const h = rows.length;
  const w = rows[0].length;
  const c = createCanvas(w * scale, h * scale);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return c;
}

export interface SpriteBank {
  // Beholder body frames (mouth closed, mouth half-open, mouth wide roaring)
  beholderBody: HTMLCanvasElement[];
  // 8 eye tip orbs (11x11)
  eyeTips: Record<EyeId, HTMLCanvasElement>;
  // Enemy sprites (2 frames each)
  enemies: Record<string, HTMLCanvasElement[]>;
  // Props & obstacles
  rock: HTMLCanvasElement;
  crackedRock: HTMLCanvasElement;
  urn: HTMLCanvasElement;
  pillar: HTMLCanvasElement;
  spikes: HTMLCanvasElement;
  pedestal: HTMLCanvasElement;
  torch: HTMLCanvasElement[];
  // Pickups & HUD icons
  icons: Record<string, HTMLCanvasElement>;
}

const P_OUT = '#0d0b14';

function buildBeholderFrames(): HTMLCanvasElement[] {
  const pal: Record<string, string> = {
    K: P_OUT,
    d: '#283649',
    m: '#445a75',
    l: '#6480a0',
    h: '#8ba8c4',
    w: '#f2ead8',
    s: '#c9bfa8',
    r: '#9e2b36',
    p: '#d95b66',
    t: '#f5eedc',
    v: '#160911',
  };

  const makeBody = (mouthRows: string[]): HTMLCanvasElement => {
    const top = [
      '......KKKKKKKKKKKK......',
      '....KKmmllllllllmmKK....',
      '...KmllhhllllllhhllmK...',
      '..KmlhlllmmmmmmllhlmmK..',
      '.KmllllmmddddddmmllllmK.',
      '.KmlmmdKKwwwwwwKKdmmlmK.',
      'KmllmdKwwwwwwwwwwKdmllmK',
      'KmlmdKwwswwwwwwswwKdmlmK',
      'KmlmdKwwwwwwwwwwwwKdmlmK',
      'KmlmdKwwwwwwwwwwwwKdmlmK',
      'KmllmdKsswwwwwwssKdmllmK',
      '.KmlmmdKKssssssKKdmmlmK.',
      '.KmmddmmmddddddmmmddmmK.',
    ];
    const bottom = [
      '..KKddmmmmmmmmmmmmddKK..',
      '....KKddddddddddddKK....',
      '......KKKKKKKKKKKK......',
    ];
    return bakeMatrix([...top, ...mouthRows, ...bottom], pal, 1);
  };

  const closedMouth = [
    '..KmdKKKKKKKKKKKKKKdmK..',
    '..KmdKttttKvvKttttKdmK..',
    '..KmdKvvtvvvvvvtvvKdmK..',
    '..KmdKvtvvvvvvvvtvKdmK..',
    '..KmdKvvttvvvvttvvKdmK..',
    '..KmdKKKKKKKKKKKKKKdmK..',
    '...KmmddddddddddddmmK...',
    '....KddddddddddddddK....',
  ];

  const openMouth = [
    '..KmdKKKKKKKKKKKKKKdmK..',
    '..KmdKttKvtKtvKtvtKdmK..',
    '..KmdKvvvvrppprvvvKdmK..',
    '..KmdKvvvrrppprvvvKdmK..',
    '..KmdKvvvrrprrrvvvKdmK..',
    '..KmdKtvKvvrrvvKvtKdmK..',
    '...KmKttttKvvKttttKmK...',
    '....KddddKKKKKKddddK....',
  ];

  const roarMouth = [
    '.KmmdKKKKKKKKKKKKKKdmmK.',
    '.KmdKtvKtvKvvKvtKvtKdmK.',
    '.KmdKvvvvrrppprvvvvKdmK.',
    '.KmdKvvvrrppppprvvvKdmK.',
    '.KmdKvvvrrprprrrvvvKdmK.',
    '.KmdKvvvrrrrrrrrvvvKdmK.',
    '..KmKtvKvvtvtvvvKvtKmK..',
    '...KdKKKKKKKKKKKKKKdK...',
  ];

  return [makeBody(closedMouth), makeBody(openMouth), makeBody(roarMouth)];
}

function buildEyeTips(): Record<EyeId, HTMLCanvasElement> {
  const buildOrb = (
    rim: string,
    iris: string,
    bright: string,
    pupil: string,
    pattern: 'round' | 'slit' | 'diamond' | 'bubble' | 'spark' | 'spiral' | 'bone' | 'ring',
  ): HTMLCanvasElement => {
    const pal: Record<string, string> = {
      K: P_OUT,
      r: rim,
      i: iris,
      b: bright,
      p: pupil,
      w: '#ffffff',
    };
    const layouts: Record<typeof pattern, string[]> = {
      round: [
        '...KKKKK...',
        '..KrrrrrK..',
        '.KriiiiirK.',
        'KribiiibirK',
        'KriipppbirK',
        'KriipwppirK',
        'KriipppbirK',
        'KriiiiiirK.',
        '.KriiiiirK.',
        '..KrrrrrK..',
        '...KKKKK...',
      ],
      slit: [
        '..bKKKKKb..',
        '..KrrrrrK..',
        '.KriibiiirK',
        'KriibpbiirK',
        'KribipibirK',
        'KribipwbirK',
        'KribipibirK',
        'KriibpbiirK',
        '.KriibiiirK',
        '..KrrrrrK..',
        '...KKKKK...',
      ],
      diamond: [
        '....bKb....',
        '..bKrrrKb..',
        '.KribbbirK.',
        'KribbpbbirK',
        'KribpppbirK',
        'KribpwbbirK',
        'KribpppbirK',
        'KribbpbbirK',
        '.KribbbirK.',
        '..bKrrrKb..',
        '....bKb....',
      ],
      bubble: [
        '...KKKKK...',
        '..KrrrrrK..',
        '.KribiibirK',
        'KribwiibirK',
        'KriipppbirK',
        'KriippbbirK',
        'KriibppbirK',
        'KriiiibbirK',
        '.KriiiiirK.',
        '..KrrrrrK..',
        '...KKKKK...',
      ],
      spark: [
        'b...KKK...b',
        '..KrrrrrK..',
        '.KribbbirK.',
        'KribbwbbirK',
        'KribwwwbirK',
        'KriwwwwwirK',
        'KribwwwbirK',
        'KribbwbbirK',
        '.KribbbirK.',
        '..KrrrrrK..',
        'b...KKK...b',
      ],
      spiral: [
        '...KKKKK...',
        '..KrrrrrK..',
        '.KrppbbprK.',
        'KrpbbppbirK',
        'KrpbiibpprK',
        'KrbipppbirK',
        'KrppbiipprK',
        'KrippbbpprK',
        '.KrbbppprK.',
        '..KrrrrrK..',
        '...KKKKK...',
      ],
      bone: [
        '...KKKKK...',
        '..KrrrrrK..',
        '.KriiiiirK.',
        'KriiriiiirK',
        'KriippbiirK',
        'KriipwpiirK',
        'KriippbiirK',
        'KriiiiriirK',
        '.KriiiiirK.',
        '..KrrrrrK..',
        '...KKKKK...',
      ],
      ring: [
        '...KKKKK...',
        '..KrrrrrK..',
        '.KribbbirK.',
        'KribiiibirK',
        'KriibbbiirK',
        'KriibwbiirK',
        'KriibbbiirK',
        'KribiiibirK',
        '.KribbbirK.',
        '..KrrrrrK..',
        '...KKKKK...',
      ],
    };
    return bakeMatrix(layouts[pattern], pal, 1);
  };

  return {
    amber: buildOrb('#593b21', '#d98c2b', '#ffd56b', '#1b0e08', 'round'),
    cinder: buildOrb('#5c1d1d', '#de3d2a', '#ffb84d', '#1c0505', 'slit'),
    rime: buildOrb('#235570', '#4bc7f0', '#ccf7ff', '#092338', 'diamond'),
    bile: buildOrb('#1e4f28', '#3ec954', '#b4ff6e', '#0a210e', 'bubble'),
    tempest: buildOrb('#1f3b78', '#4d94ff', '#d4f1ff', '#0b1838', 'spark'),
    void: buildOrb('#361754', '#8638e0', '#e0a8ff', '#0c0318', 'spiral'),
    ossuary: buildOrb('#4f4a43', '#d6cfc2', '#fff8eb', '#2a2621', 'bone'),
    sovereign: buildOrb('#6b5524', '#e8c45f', '#fff3bd', '#402c0a', 'ring'),
    enthrall: buildOrb('#691c4e', '#e04ca8', '#ffb8e6', '#26061b', 'spiral'),
    leech: buildOrb('#4d0d1a', '#c91e3b', '#ff758c', '#1a0308', 'slit'),
    hive: buildOrb('#384d18', '#8ad93b', '#e6ff8a', '#141f07', 'bubble'),
    mirror: buildOrb('#2e5969', '#6fd9eb', '#e8fdff', '#0d2630', 'diamond'),
    nova: buildOrb('#6e3610', '#ff9c38', '#fff5b8', '#291003', 'spark'),
    gravity: buildOrb('#271c59', '#7a6bff', '#eee3ff', '#0b061f', 'spiral'),
    thorn: buildOrb('#1d4f20', '#63c752', '#ff8a9e', '#0a1f0c', 'slit'),
    mortar: buildOrb('#6b220a', '#ff6324', '#fff29e', '#240802', 'bubble'),
    chronos: buildOrb('#1b544d', '#5ee6d0', '#fff7cc', '#07211e', 'ring'),
    wraith: buildOrb('#1e574c', '#78f5d6', '#f0fffb', '#081f1b', 'slit'),
    hex: buildOrb('#5c122e', '#e03a77', '#ffd4e6', '#210510', 'diamond'),
    halo: buildOrb('#23406e', '#78b8ff', '#fff8cc', '#0a1830', 'ring'),
    midas: buildOrb('#785012', '#ffd54f', '#fff9d6', '#382205', 'ring'),
    spore: buildOrb('#2d5214', '#b8ff57', '#f580d8', '#142608', 'bubble'),
    parasite: buildOrb('#591b3c', '#e66ba8', '#ffe073', '#210716', 'bubble'),
    prism_lance: buildOrb('#1f5975', '#6bf0ff', '#ff94e8', '#0c2338', 'diamond'),
    echo_orb: buildOrb('#243873', '#91b8ff', '#ffffff', '#0d1633', 'ring'),
    quasar: buildOrb('#5e1659', '#ff6be6', '#fff2a8', '#240724', 'spark'),
    cinder_mine: buildOrb('#361b17', '#ff7a29', '#ffe87a', '#1c0806', 'spark'),
    vortex_chain: buildOrb('#124a42', '#5ef0c2', '#ffffff', '#06211d', 'spiral'),
    seraph: buildOrb('#876419', '#fff099', '#ffffff', '#402c06', 'spark'),
    abyss_maw: buildOrb('#420c1d', '#d9386b', '#ffccd9', '#1a030a', 'slit'),
    mimic_pupil: buildOrb('#4c1d6e', '#c46eff', '#ffe89c', '#1a0726', 'slit'),
    blink_iris: buildOrb('#311c6b', '#9e70ff', '#9cf5ff', '#0e0726', 'diamond'),
    dice_eye: buildOrb('#755414', '#ffe066', '#ffffff', '#291a04', 'ring'),
    symbiote_lash: buildOrb('#0f4d42', '#3ee0b8', '#d4fff5', '#05211c', 'bubble'),
    mirror_twin: buildOrb('#1b4966', '#78e6ff', '#ffffff', '#081e2e', 'diamond'),
    blood_tax: buildOrb('#4d0a1a', '#e82e52', '#ffd4de', '#1c0208', 'slit'),
    fractal_prism: buildOrb('#1c4c6e', '#6cf2ff', '#ff9cf5', '#0a1c2e', 'diamond'),
    psionic_inversion: buildOrb('#5c1466', '#e85ce0', '#8cf7ff', '#1e0426', 'spiral'),
    clockwork_pendulum: buildOrb('#6e4e18', '#f5c75c', '#fff9d6', '#291c06', 'ring'),
    abyssal_ink: buildOrb('#161b4d', '#4c57c4', '#6ef2dc', '#07091f', 'bubble'),
  };
}

function buildEnemySprites(): Record<string, HTMLCanvasElement[]> {
  const enemies: Record<string, HTMLCanvasElement[]> = {};

  // 1. Skeletal Crawler (16x16)
  const skelPal = { K: P_OUT, b: '#e3dac8', s: '#a89f8f', d: '#696259', e: '#ff5247' };
  enemies.crawler = [
    bakeMatrix(
      [
        '....KKKKKKKK....',
        '...KbbbbbbbbK...',
        '..KbbbbbbbbbbK..',
        '..KbbKeKbKeKbK..',
        '..KbbbbssbbbbK..',
        '...KbbKbbKbbK...',
        '....KKssssKK....',
        '..KKddbbbbddKK..',
        '.KbbKbsbbsbKbbK.',
        'KbbKKbbbbbbKKbbK',
        'KbK..KssssK..KbK',
        '.K..KbbKKbbK..K.',
        '...KbbK..KbbK...',
        '..KssK....KssK..',
        '..KKK......KKK..',
        '................',
      ],
      skelPal,
    ),
    bakeMatrix(
      [
        '................',
        '....KKKKKKKK....',
        '...KbbbbbbbbK...',
        '..KbbbbbbbbbbK..',
        '..KbbKeKbKeKbK..',
        '..KbbbbssbbbbK..',
        '...KbbKbbKbbK...',
        '.KK.KKssssKK.KK.',
        'KbbKddbbbbddKbbK',
        'KbKKKbsbbsbKKKbK',
        '.K..KbbbbbbK..K.',
        '....KssssssK....',
        '..KKbbK..KbbKK..',
        '.KssKK....KKssK.',
        '.KKK........KKK.',
        '................',
      ],
      skelPal,
    ),
  ];

  // 2. Hooded Cultist (18x20)
  const cultPal = { K: P_OUT, c: '#352b47', h: '#52436b', d: '#1e1829', v: '#0d0814', e: '#ff3b3b', g: '#e8b648', m: '#b45cff' };
  enemies.cultist = [
    bakeMatrix(
      [
        '......KKKKKK......',
        '.....KchhhhcK.....',
        '....KchccccchK....',
        '...KccKvvvvKccK...',
        '...KccKevveKccK...',
        '...KccKvvvvKccK...',
        '....KcdKKKKdcK....',
        '...KcchcccchccK..K',
        '..KccchcggchcccKKm',
        '..KcddccggccddcKgK',
        '..KcddccccccddcKgK',
        '..KccddddddddccKgK',
        '..KccchccccchccKgK',
        '..KccchccccchccKgK',
        '.KcccddccccddcccK.',
        '.KccdddccccdddccK.',
        '.KccddddddddddccK.',
        '..KKddddddddddKK..',
        '....KKKKKKKKKK....',
        '..................',
      ],
      cultPal,
    ),
    bakeMatrix(
      [
        '......KKKKKK......',
        '.....KchhhhcK.....',
        '....KchccccchK...K',
        '...KccKvvvvKccK.Km',
        '...KccKevveKccKKmK',
        '...KccKvvvvKccKgK.',
        '....KcdKKKKdcKKgK.',
        '...KcchcccchccKgK.',
        '..KccchcggchcccgK.',
        '..KcddccggccddcK..',
        '..KcddccccccddcK..',
        '..KccddddddddccK..',
        '.KcccchccccchccK..',
        '.KcccchccccchcccK.',
        '.KccdddccccdddccK.',
        '.KccddddddddddccK.',
        '..KKddKddddKddKK..',
        '....KK.KKKK.KK....',
        '..................',
        '..................',
      ],
      cultPal,
    ),
  ];

  // 3. Acid Slime (18x16)
  const slimePal = { K: P_OUT, g: '#3ec954', l: '#8dff73', d: '#1f7a32', s: '#134720', w: '#eaffde', e: '#0a1f0f' };
  enemies.slime = [
    bakeMatrix(
      [
        '......KKKKKK......',
        '....KKllllllKK....',
        '...KlwwgggggglK...',
        '..KlwggggggggglK..',
        '..KggggggggggggK..',
        '.KggggegggggegggK.',
        '.KggggegggggegggK.',
        '.KggggggeeegggggK.',
        'KggdggggeeegggdgK.',
        'KggddggggggggddgK.',
        'KgggdddggggdddggK.',
        'KssddddddddddddsK.',
        '.KssssssssssssssK.',
        '..KKKKKKKKKKKKKK..',
        '..................',
        '..................',
      ],
      slimePal,
    ),
    bakeMatrix(
      [
        '..................',
        '..................',
        '.....KKKKKKKK.....',
        '...KKllllllllKK...',
        '..KlwwgggggggglK..',
        '.KlwggggggggggglK.',
        '.KggggegggggegggK.',
        'KgggggegggggeggggK',
        'KgggggggeeeggggggK',
        'KgdgggggeeeggggdgK',
        'KgdddggggggggdddgK',
        'KssddddddddddddssK',
        'KssssssssssssssssK',
        '.KKKKKKKKKKKKKKKK.',
        '..................',
        '..................',
      ],
      slimePal,
    ),
  ];

  // 4. Cave Bat (18x14)
  const batPal = { K: P_OUT, b: '#433859', d: '#251e33', l: '#685985', e: '#ff5c4d', f: '#f5ead6' };
  enemies.bat = [
    bakeMatrix(
      [
        'KK..............KK',
        'KbbK...K..K...KbbK',
        'KbbbK.KblbbK.KbbbK',
        '.KbbbKKbbbbKKbbbK.',
        '.KdbbbbebbelbbbdK.',
        '..KddbbbfffbbbddK.',
        '..KdddKbbbbKdddK..',
        '...KKK.KbbK.KKK...',
        '.......KddK.......',
        '........KK........',
        '..................',
        '..................',
        '..................',
        '..................',
      ],
      batPal,
    ),
    bakeMatrix(
      [
        '.......K..K.......',
        '......KblbbK......',
        '......KbbbbK......',
        '.....KbebbeK......',
        '....KKbbffbbKK....',
        '..KKbbbbbbbbbbKK..',
        '.KbbbddbbbbddbbbK.',
        'KbbdddKbbbbKdddbbK',
        'KbddKK.KddK.KKddbK',
        'KddK....KK....KddK',
        '.KK............KK.',
        '..................',
        '..................',
        '..................',
      ],
      batPal,
    ),
  ];

  // 5. Spore Myconid (20x20)
  const mycPal = { K: P_OUT, c: '#7d3b66', l: '#b85c94', d: '#4a1f3c', s: '#f0d8a8', p: '#c7b083', e: '#7aff8c' };
  enemies.myconid = [
    bakeMatrix(
      [
        '.....KKKKKKKKKK.....',
        '...KKccclllccccKK...',
        '..KccsclllllccsccK..',
        '.KccsscllllllcscccK.',
        '.KcccccccccsccccccK.',
        'KdddccccccssccccdddK',
        'KddddddddddddddddddK',
        '.KKKKKKppppppKKKKKK.',
        '.....KppesssppK.....',
        '.....KppesssppK.....',
        '....KpppsssspppK....',
        '...KpppsssssspppK...',
        '...KppKssssssKppK...',
        '...KppKssssssKppK...',
        '....KKKssssssKKK....',
        '.....KssKKKKssK.....',
        '.....KppK..KppK.....',
        '.....KppK..KppK.....',
        '.....KKKK..KKKK.....',
        '....................',
      ],
      mycPal,
    ),
    bakeMatrix(
      [
        '....................',
        '.....KKKKKKKKKK.....',
        '...KKccclllccccKK...',
        '..KccsclllllccsccK..',
        '.KccsscllllllcscccK.',
        'KdddccccccssccccdddK',
        'KddddddddddddddddddK',
        '.KKKKKKppppppKKKKKK.',
        '.....KppesssppK.....',
        '....KpppessspppK....',
        '...KpppsssssspppK...',
        '..KpppKssssssKpppK..',
        '..KppKKssssssKKppK..',
        '...KK.KssssssK.KK...',
        '......KssKKssK......',
        '.....KppK..KppK.....',
        '....KppK....KppK....',
        '....KKKK....KKKK....',
        '....................',
        '....................',
      ],
      mycPal,
    ),
  ];

  // 6. Mirror-Shield Knight (20x20)
  const kntPal = { K: P_OUT, a: '#7b8799', l: '#bac8db', d: '#454e5c', c: '#232830', e: '#61dfff', g: '#e8b948' };
  enemies.knight = [
    bakeMatrix(
      [
        '......KKKKKKKK......',
        '.....KallllllaaK....',
        '....KaaalddlaaaK....',
        '....KaaKeeeeKaaK....',
        '....KaaKccccKaaK....',
        '.....KKddddddKK.....',
        '..KKKKaallllaaKKKK..',
        '.KllllKaaaggaKaaaaK.',
        '.KlaalKaaaggaKaddaK.',
        '.KlaalKaaaaaaKaddaK.',
        '.KlaalKaddddaKaddaK.',
        '.KllllKaddddaKaaaK..',
        '.KddddKaaaaaaKddK...',
        '..KdddKaaKKaaKK.....',
        '...KKK.KaKKaK.......',
        '.......KdKKdK.......',
        '.......KdKKdK.......',
        '......KKdKKdKK......',
        '......KKKKKKKK......',
        '....................',
      ],
      kntPal,
    ),
    bakeMatrix(
      [
        '......KKKKKKKK......',
        '.....KallllllaaK....',
        '....KaaalddlaaaK....',
        '....KaaKeeeeKaaK....',
        '....KaaKccccKaaK....',
        '.....KKddddddKK.....',
        '..KKKKaallllaaKKKK..',
        '.KllllKaaaggaKaaaaK.',
        '.KlaalKaaaggaKaddaK.',
        '.KlaalKaaaaaaKaddaK.',
        '.KlaalKaddddaKaddaK.',
        '.KllllKaddddaKaaaK..',
        '.KddddKaaaaaaKddK...',
        '..KdddKaaKKaaKK.....',
        '......KaaKKaaK......',
        '......KddKKddK......',
        '.....KddK..KddK.....',
        '.....KKKK..KKKK.....',
        '....................',
        '....................',
      ],
      kntPal,
    ),
  ];

  // 7. Rival Gazer (Mini Beholder, 18x18)
  const gazPal = { K: P_OUT, b: '#874159', l: '#bf6583', d: '#522234', w: '#f7efd9', e: '#f2b830', p: '#1c0a12', r: '#290d16' };
  enemies.gazer = [
    bakeMatrix(
      [
        '.KK............KK.',
        'KeK..KK....KK..KeK',
        '.KbK.KeK..KeK.KbK.',
        '..KbK.KbKKbK.KbK..',
        '...KbKKllllKKbK...',
        '...KbbllllllbbK...',
        '..KbbKwwwwwwKbbK..',
        '..KbbKwweewWKbbK..',
        '..KbbKweppewKbbK..',
        '..KbbKwwwwwwKbbK..',
        '..KbdKKwwwwKKdbK..',
        '...KbddKKKKddbK...',
        '...KbdKrrrrKdbK...',
        '....KdKrrrrKdK....',
        '.....KKddddKK.....',
        '.......KKKK.......',
        '..................',
        '..................',
      ],
      { ...gazPal, W: '#f7efd9' },
    ),
    bakeMatrix(
      [
        '..KK..........KK..',
        '.KeK.KK....KK.KeK.',
        '..KbKeK....KeKbK..',
        '...KbKKbKKbKKbK...',
        '...KbbllllllbbK...',
        '..KbbllllllllbbK..',
        '..KbbKwwwwwwKbbK..',
        '..KbbKwweewWKbbK..',
        '..KbbKweppewKbbK..',
        '..KbbKwwwwwwKbbK..',
        '..KbdKKwwwwKKdbK..',
        '...KbddKKKKddbK...',
        '...KbdKrrrrKdbK...',
        '....KdKrrrrKdK....',
        '.....KKddddKK.....',
        '.......KKKK.......',
        '..................',
        '..................',
      ],
      { ...gazPal, W: '#f7efd9' },
    ),
  ];

  // 8. Void Warlock (20x20)
  const warPal = { K: P_OUT, p: '#5c2685', l: '#9d4edd', d: '#31114a', g: '#e2a8ff', e: '#ffdf6b', v: '#13051f' };
  enemies.warlock = [
    bakeMatrix(
      [
        '....g..KKKKKK..g....',
        '...g..KpllllpK..g...',
        '.....KplpppplpK.....',
        '....KppKvvvvKppK....',
        '....KppKevveKppK....',
        '....KppKvvvvKppK....',
        '.....KpdKKKKdpK.....',
        '...KKppplgglpppKK...',
        '..KppddppggppddppK..',
        '.KppdddppppppdddppK.',
        '.KppddppppppppddppK.',
        '..KKddpppllpddppKK..',
        '...KdddppggppdddK...',
        '...KdddppppppdddK...',
        '....KddppddppddK....',
        '....KddKddddKddK....',
        '.....KK..KK..KK.....',
        '....................',
        '....................',
        '....................',
      ],
      warPal,
    ),
    bakeMatrix(
      [
        '.......KKKKKK.......',
        '....g.KpllllpK.g....',
        '.....KplpppplpK.....',
        '....KppKvvvvKppK....',
        '....KppKevveKppK....',
        '....KppKvvvvKppK....',
        '.....KpdKKKKdpK.....',
        '..KKpppplgglppppKK..',
        '.KppdddppggppdddppK.',
        'KppdddppppppppdddppK',
        '.KKdddppppppppdddKK.',
        '...KdddppggppdddK...',
        '...KdddppppppdddK...',
        '....KddppddppddK....',
        '....KddKddddKddK....',
        '....KK...KK...KK....',
        '....................',
        '....................',
        '....................',
        '....................',
      ],
      warPal,
    ),
  ];

  // BOSS 1: Ossuary Warden (32x32 scaled from 16x16 x2 for chunky dread presence)
  const bossOssPal = { K: P_OUT, b: '#ebe3d0', s: '#b5aa95', d: '#736a5c', g: '#f2b838', r: '#ff4238', v: '#1c141c' };
  enemies.boss_ossuary = [
    bakeMatrix(
      [
        '..K...KggK...K..',
        '.KbK.KgKKgK.KbK.',
        '.KbbKKggggKKbbK.',
        '..KbbbbbbbbbbK..',
        '..KbbssssssbbK..',
        '.KbbKvrbbvrKbbK.',
        '.KbbKvrbvrKbbbK.',
        '.KbbbbbssbbbbbK.',
        '..KbbKvvvvKbbK..',
        '..KbbKbtbtKbbK..',
        '...KssKKKKssK...',
        '.KKddbbbbbbddKK.',
        'KbbKbsbggbsbKbbK',
        'KbbKbbbbbbbbKbbK',
        '.KK.KssKKssK.KK.',
        '....KKK..KKK....',
      ],
      { ...bossOssPal, t: '#ebe3d0' },
      2,
    ),
    bakeMatrix(
      [
        '.K....KggK....K.',
        'KbK..KgKKgK..KbK',
        '.KbbKKggggKKbbK.',
        '..KbbbbbbbbbbK..',
        '..KbbssssssbbK..',
        '.KbbKrvbbrvKbbK.',
        '.KbbKrvbbrvKbbK.',
        '.KbbbbbssbbbbbK.',
        '..KbbKvvvvKbbK..',
        '..KbbKbtbtKbbK..',
        '..KsssKvvKsssK..',
        'KKddbbbbbbbbddKK',
        'KbbKbsbggbsbKbbK',
        '.KKKbbbbbbbbKKK.',
        '....KssKKssK....',
        '...KKKK..KKKK...',
      ],
      { ...bossOssPal, t: '#ebe3d0' },
      2,
    ),
  ];

  // BOSS 2: Bloat-Slime Matriarch (32x32 from 16x16 x2)
  const bossMatPal = { K: P_OUT, g: '#38bd52', l: '#8cff75', d: '#1c6e2f', s: '#113d1c', b: '#e3dbc8', e: '#ffdf4d', w: '#ffffff' };
  enemies.boss_matriarch = [
    bakeMatrix(
      [
        '....KKKKKKKK....',
        '..KKllllllllKK..',
        '.KlwwgggggggglK.',
        'KlwggbbggggggglK',
        'KgggbbKgggggeggK',
        'KggggggggeeggggK',
        'KgggeggggggggggK',
        'KgdgggeeeegggdgK',
        'KgddggggggggddgK',
        'KggddgbbggdddggK',
        'KgdddgbbggddddgK',
        'KsddddddddddddsK',
        'KssssssssssssssK',
        '.KKKKKKKKKKKKKK.',
        '................',
        '................',
      ],
      bossMatPal,
      2,
    ),
    bakeMatrix(
      [
        '................',
        '...KKKKKKKKKK...',
        '.KKllllllllllKK.',
        'KlwwgggggggggglK',
        'KlwggbbgggggeggK',
        'KgggbbKgggeegggK',
        'KgggeggggggggggK',
        'KgdgggeeeegggdgK',
        'KgdddgggggggddgK',
        'KgdddgbbggddddgK',
        'Ksddddbbddddddsk',
        'KssssssssssssssK',
        'KssssssssssssssK',
        '.KKKKKKKKKKKKKK.',
        '................',
        '................',
      ],
      { ...bossMatPal, k: P_OUT },
      2,
    ),
  ];

  // BOSS 3: Grand Vivisector Malakor (32x32 from 16x16 x2)
  const bossMalPal = { K: P_OUT, c: '#382a45', l: '#5d4770', d: '#1e1526', b: '#e8e0cf', g: '#54e6ff', e: '#ff4242', m: '#cfa346' };
  enemies.boss_malakor = [
    bakeMatrix(
      [
        '.....KKKKKK.....',
        '....KcllllcK....',
        '...KccbbbbccK...',
        '...KcbebbbbcK...',
        '...KcbbbbbccK...',
        '....KKbKKcKK....',
        '..KKcclmmlccKK..',
        '.KcccllmmllcccK.',
        'KcddcccllcccKgKK',
        'KcddccccccccKggK',
        'KccddddddddcKggK',
        '.KccddccccdcKKK.',
        '.KccddddddddcK..',
        '..KdddKddKdddK..',
        '..KKKK....KKKK..',
        '................',
      ],
      bossMalPal,
      2,
    ),
    bakeMatrix(
      [
        '.....KKKKKK.....',
        '....KcllllcK..K.',
        '...KccbbbbccKKgK',
        '...KcbebbbbcKggK',
        '...KcbbbbbccKggK',
        '....KKbKKcKK.KK.',
        '..KKcclmmlccKK..',
        '.KcccllmmllcccK.',
        'KcddcccllcccddcK',
        'KcddccccccccddcK',
        'KccddddddddccccK',
        '.KccddccccddccK.',
        '..KddddddddddK..',
        '..KddK....KddK..',
        '..KKKK....KKKK..',
        '................',
      ],
      bossMalPal,
      2,
    ),
  ];

  // BOSS 4: Xanathos, The Undying Tyrant (40x40 from 20x20 x2)
  const bossXanPal = {
    K: P_OUT,
    r: '#6e2230',
    l: '#a83649',
    d: '#3d111a',
    g: '#f5c542',
    w: '#f7efd9',
    e: '#ff3b30',
    p: '#170408',
    t: '#f5e8cc',
    v: '#1a060b',
  };
  enemies.boss_xanathos = [
    bakeMatrix(
      [
        '....K..KggK..K....',
        '...KgKKgKKgKKgK...',
        '..KggKggggggKggK..',
        '..KrrKKllllKKrrK..',
        '.KrrllllllllllrrK.',
        '.KrllddKKKKddllrK.',
        'KrldKwwwwwwwwKdlrK',
        'KrldKwwweewwwKdlrK',
        'KrldKwwepewwwKdlrK',
        'KrldKwwweewwwKdlrK',
        'KrldKwwwwwwwwKdlrK',
        '.KrddKKwwwwKKddrK.',
        '.KrrdddKKKKdddrrK.',
        '.KrKttttKKttttKrK.',
        '.KrKvvtvvvvtvvKrK.',
        '..KKvvrrrrrrvvKK..',
        '..KdKtvvvvvvtKdK..',
        '...KddKKKKKKddK...',
        '....KKddddddKK....',
        '......KKKKKK......',
      ],
      bossXanPal,
      2,
    ),
    // Phase 3 Spectral Death Tyrant Skull frame
    bakeMatrix(
      [
        '....K..KggK..K....',
        '...KgKKgKKgKKgK...',
        '..KggKggggggKggK..',
        '..KwwKKwwwwKKwwK..',
        '.KwwwwwwwwwwwwwwK.',
        '.KwwwwwKKKKwwwwwK.',
        'KwwwKvvvvvvvvKwwwK',
        'KwwwKvveeevvvKwwwK',
        'KwwwKvepeevvvKwwwK',
        'KwwwKvveeevvvKwwwK',
        'KwwwKvvvvvvvvKwwwK',
        '.KwwwKKvvvvKKwwwK.',
        '.KwwwwwKKKKwwwwwK.',
        '.KwKvvKvvvvKvvKwK.',
        '.KwKvvKvvvvKvvKwK.',
        '..KKwKwKvvKwKwKK..',
        '..KwKwKwKKwKwKwK..',
        '...KwwKKKKKKwwK...',
        '....KKwwwwwwKK....',
        '......KKKKKK......',
      ],
      { ...bossXanPal, e: '#c45cff', g: '#66f2ff' },
      2,
    ),
  ];

  return enemies;
}

function buildPropsAndIcons(): {
  rock: HTMLCanvasElement;
  crackedRock: HTMLCanvasElement;
  urn: HTMLCanvasElement;
  pillar: HTMLCanvasElement;
  spikes: HTMLCanvasElement;
  pedestal: HTMLCanvasElement;
  torch: HTMLCanvasElement[];
  icons: Record<string, HTMLCanvasElement>;
} {
  const rockPal = { K: P_OUT, l: '#7a7585', m: '#565161', d: '#36323e', s: '#23202a', c: '#ffd56b' };
  const rock = bakeMatrix(
    [
      '....KKKKKKKK....',
      '..KKllllllllKK..',
      '.KllmmmmmmmmllK.',
      '.KlmllmmmmmmmdK.',
      'KlmmmmmmmmmmmddK',
      'KlmmmmmddmmmmddK',
      'KmmmmddddmmmmddK',
      'KmmmddmmmmmddsdK',
      'KmmddmmmmmddssdK',
      'KdddddddddddssdK',
      '.KddddddddddssK.',
      '.KssssssssssssK.',
      '..KKKKKKKKKKKK..',
      '................',
    ],
    rockPal,
    2,
  );

  const crackedRock = bakeMatrix(
    [
      '....KKKKKKKK....',
      '..KKllllllllKK..',
      '.KllmmKmmmmmllK.',
      '.KlmllKmmmmmmmdK',
      'KlmmmmKcKmmmmddK',
      'KlmmmmmKcKmmmddK',
      'KmmmmddKKKmmmddK',
      'KmmmddKmKmmddsdK',
      'KmmddKmmKmdssdK.',
      'KddddKddKddssK..',
      '.KddddddddddssK.',
      '.KssssssssssssK.',
      '..KKKKKKKKKKKK..',
      '................',
    ],
    rockPal,
    2,
  );

  const urnPal = { K: P_OUT, l: '#b37a52', m: '#875436', d: '#543220', s: '#2b1810' };
  const urn = bakeMatrix(
    [
      '....KKKKKK....',
      '...KllllllK...',
      '....KddddK....',
      '...KmllllmK...',
      '..KmlmmmmmdK..',
      '.KmlmmmmmmddK.',
      '.KmlmmmmmmddK.',
      '.KmmmmmmmdddK.',
      '.KmmmmmmddddK.',
      '..KddddddddK..',
      '..KssssssssK..',
      '...KKKKKKKK...',
    ],
    urnPal,
    2,
  );

  const pillarPal = { K: P_OUT, l: '#8c8699', m: '#5d576b', d: '#3a3545', g: '#c9a055' };
  const pillar = bakeMatrix(
    [
      '.KKKKKKKKKKKK.',
      'KllllllllllllK',
      'KllggggggggllK',
      '.KKddddddddKK.',
      '..KllmmmmddK..',
      '..KllmmmmddK..',
      '..KlmmmmmddK..',
      '..KlmmmmmddK..',
      '..KlmmmmmddK..',
      '..KlmmmmmddK..',
      '..KlmmmmmddK..',
      '..KlmmmmmddK..',
      '.KKdddddddddK.',
      'KmmmmmmmmmmmmK',
      'KddddddddddddK',
      '.KKKKKKKKKKKK.',
    ],
    pillarPal,
    2,
  );

  const spikePal = { K: P_OUT, l: '#d4dbe6', m: '#8993a6', d: '#454b57' };
  const spikes = bakeMatrix(
    [
      '................',
      '..K....K....K...',
      '.KlK..KlK..KlK..',
      '.KlmK.KlmK.KlmK.',
      'KllmdKllmdKllmdK',
      'KddddKddddKddddK',
      '.KKKK.KKKK.KKKK.',
      '................',
      '..K....K....K...',
      '.KlK..KlK..KlK..',
      '.KlmK.KlmK.KlmK.',
      'KllmdKllmdKllmdK',
      'KddddKddddKddddK',
      '.KKKK.KKKK.KKKK.',
      '................',
      '................',
    ],
    spikePal,
    2,
  );

  const pedPal = { K: P_OUT, l: '#8f879e', m: '#5b5469', d: '#332e3d', g: '#f2c249' };
  const pedestal = bakeMatrix(
    [
      '..KKKKKKKKKK..',
      '.KllllllllllK.',
      '.KlgggggggglK.',
      '..KKmmmmmmKK..',
      '...KllmmddK...',
      '...KllmmddK...',
      '...KllmmddK...',
      '..KmmmmmmmmK..',
      '.KddddddddddK.',
      '.KKKKKKKKKKKK.',
    ],
    pedPal,
    2,
  );

  const torchPal = { K: P_OUT, w: '#fff9cf', y: '#ffd04d', o: '#ff7326', r: '#bf2e1d', m: '#6e523a', d: '#3d2b1d' };
  const torch = [
    bakeMatrix(
      [
        '...y....',
        '..yoy...',
        '.yowy...',
        '.owwwo..',
        '..ror...',
        '..KmK...',
        '..KdK...',
        '..KdK...',
        '...K....',
      ],
      torchPal,
      1,
    ),
    bakeMatrix(
      [
        '....y...',
        '..ywo...',
        '.ywwyo..',
        '.oowro..',
        '..ror...',
        '..KmK...',
        '..KdK...',
        '..KdK...',
        '...K....',
      ],
      torchPal,
      1,
    ),
    bakeMatrix(
      [
        '..o.....',
        '..yyo...',
        '.owwyo..',
        '.rywy...',
        '..oro...',
        '..KmK...',
        '..KdK...',
        '..KdK...',
        '...K....',
      ],
      torchPal,
      1,
    ),
  ];

  const icons: Record<string, HTMLCanvasElement> = {
    heart_full: bakeMatrix(
      [
        '.KKK.KKK.',
        'KrrlKrrrK',
        'KrlrrrrrK',
        'KrrrrrrrK',
        'KrrrrrddK',
        '.KrrrrdK.',
        '..KrrdK..',
        '...KdK...',
        '....K....',
      ],
      { K: P_OUT, r: '#e03c3c', l: '#ff9696', d: '#8f1923' },
      1,
    ),
    heart_half: bakeMatrix(
      [
        '.KKK.KKK.',
        'KrrlKeeeK',
        'KrlrKeeeK',
        'KrrrKeeeK',
        'KrrrKeeeK',
        '.KrrKeeK.',
        '..KrKeK..',
        '...KeK...',
        '....K....',
      ],
      { K: P_OUT, r: '#e03c3c', l: '#ff9696', e: '#2a2230' },
      1,
    ),
    heart_empty: bakeMatrix(
      [
        '.KKK.KKK.',
        'KeeeKeeeK',
        'KeeeeeeeK',
        'KeeeeeeeK',
        'KeeeeeeeK',
        '.KeeeeeK.',
        '..KeeeK..',
        '...KeK...',
        '....K....',
      ],
      { K: P_OUT, e: '#2a2230' },
      1,
    ),
    heart_astral: bakeMatrix(
      [
        '.KKK.KKK.',
        'KcclKcccK',
        'KclcccccK',
        'KcccccccK',
        'KcccccddK',
        '.KccccdK.',
        '..KccdK..',
        '...KdK...',
        '....K....',
      ],
      { K: P_OUT, c: '#4cd8ff', l: '#ccf7ff', d: '#1d7aa6' },
      1,
    ),
    bone_armor: bakeMatrix(
      [
        '.KKKKKKK.',
        'KbbbbbbbK',
        'KblbbbbsK',
        'KbbbbbbsK',
        'KbbbbsssK',
        '.KbbbssK.',
        '..KbssK..',
        '...KsK...',
        '....K....',
      ],
      { K: P_OUT, b: '#e8dec8', l: '#ffffff', s: '#998e7a' },
      1,
    ),
    tooth: bakeMatrix(
      [
        '..KKKKK..',
        '.KllllgK.',
        'KllgggggK',
        'KggggdddK',
        '.KggKddK.',
        '.KggKddK.',
        '..KK.KK..',
      ],
      { K: P_OUT, l: '#fff3a8', g: '#f0b83a', d: '#9c6614' },
      1,
    ),
    key: bakeMatrix(
      [
        '..KKKK...',
        '.KllllK..',
        '.KlKKlK..',
        '..KKKK...',
        '...KgK...',
        '...KggK..',
        '...KgK...',
        '...KggK..',
        '...KKK...',
      ],
      { K: P_OUT, l: '#ffea94', g: '#dba339' },
      1,
    ),
    bomb: bakeMatrix(
      [
        '......yy.',
        '.....Kyo.',
        '...KKK...',
        '..KllmmK.',
        '.KlmmmmK.',
        '.KmmmmddK',
        '.KmmmdddK',
        '..KddddK.',
        '...KKKK..',
      ],
      { K: P_OUT, l: '#6e768c', m: '#3c4252', d: '#1d202b', y: '#ffe36e', o: '#ff6f26' },
      1,
    ),
    relic: bakeMatrix(
      [
        '...KKKK...',
        '..KggggK..',
        '.KgppppgK.',
        'KgppwwppgK',
        'KgppwwppgK',
        '.KgppppgK.',
        '..KggggK..',
        '...KKKK...',
      ],
      { K: P_OUT, g: '#f2c14e', p: '#a95cff', w: '#ffffff' },
      1,
    ),
  };

  return { rock, crackedRock, urn, pillar, spikes, pedestal, torch, icons };
}

let cachedBank: SpriteBank | null = null;

export function getSpriteBank(): SpriteBank {
  if (!cachedBank) {
    const props = buildPropsAndIcons();
    cachedBank = {
      beholderBody: buildBeholderFrames(),
      eyeTips: buildEyeTips(),
      enemies: buildEnemySprites(),
      ...props,
    };
  }
  return cachedBank;
}
