/**
 * Zero-dependency authentic pixel-art Game Icon generator for Eye Destroyer.
 * Renders the iconic Oculus Beholder Crest directly on a 32x32 pixel grid
 * (matching src/art/beholderArt.ts exact palette) and exports crisp nearest-neighbor
 * assets for ALL platforms:
 *   - Web / PWA:      public/favicon.ico, favicon-32x32.png, apple-touch-icon.png,
 *                     icon-192.png, icon-512.png, manifest.webmanifest
 *   - Desktop PC:     desktop/assets/icon.ico (16..256px), desktop/assets/icon.png (512px)
 *   - Android APK:    android-template/res/mipmap-{mdpi..xxxhdpi}/ic_launcher*.png,
 *                     mipmap-anydpi-v26/ic_launcher*.xml, values/ic_launcher_background.xml
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();

// ---------------------------------------------------------------------------
// 1. Minimal RGBA Pixel Buffer + PNG & ICO Binary Encoders (Zero Dependencies)
// ---------------------------------------------------------------------------
function hexToRgba(hex, a = 255) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
}

class PixelGrid {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.data = new Uint8Array(w * h * 4);
  }
  set(x, y, hex, a = 255) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
    const [r, g, b] = Array.isArray(hex) ? hex : hexToRgba(hex, a);
    const idx = (iy * this.w + ix) * 4;
    if (a >= 255 || this.data[idx + 3] === 0) {
      this.data[idx] = r;
      this.data[idx + 1] = g;
      this.data[idx + 2] = b;
      this.data[idx + 3] = a;
    } else {
      const sa = a / 255;
      const da = this.data[idx + 3] / 255;
      const outA = sa + da * (1 - sa);
      this.data[idx] = Math.round((r * sa + this.data[idx] * da * (1 - sa)) / outA);
      this.data[idx + 1] = Math.round((g * sa + this.data[idx + 1] * da * (1 - sa)) / outA);
      this.data[idx + 2] = Math.round((b * sa + this.data[idx + 2] * da * (1 - sa)) / outA);
      this.data[idx + 3] = Math.round(outA * 255);
    }
  }
  getAlpha(x, y) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return 0;
    return this.data[(y * this.w + x) * 4 + 3];
  }
  rect(x, y, w, h, hex, a = 255) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.set(x + dx, y + dy, hex, a);
      }
    }
  }
  ellipse(cx, cy, rx, ry, hex, a = 255) {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const nx = (x + 0.5 - cx) / rx;
        const ny = (y + 0.5 - cy) / ry;
        if (nx * nx + ny * ny <= 1.0) {
          this.set(x, y, hex, a);
        }
      }
    }
  }
  line(x0, y0, x1, y1, hex, thick = 1) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = Math.round(x0 + (x1 - x0) * t);
      const y = Math.round(y0 + (y1 - y0) * t);
      if (thick <= 1) {
        this.set(x, y, hex);
      } else {
        this.rect(x, y, thick, thick, hex);
      }
    }
  }
  outline(inkHex = '#0b0812') {
    const mask = new Uint8Array(this.w * this.h);
    for (let i = 0; i < this.w * this.h; i++) {
      mask[i] = this.data[i * 4 + 3] > 20 ? 1 : 0;
    }
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (mask[y * this.w + x]) continue;
        const adj =
          (x > 0 && mask[y * this.w + (x - 1)]) ||
          (x < this.w - 1 && mask[y * this.w + (x + 1)]) ||
          (y > 0 && mask[(y - 1) * this.w + x]) ||
          (y < this.h - 1 && mask[(y + 1) * this.w + x]);
        if (adj) this.set(x, y, inkHex, 255);
      }
    }
  }
  blit(src, dstX, dstY) {
    for (let y = 0; y < src.h; y++) {
      for (let x = 0; x < src.w; x++) {
        const si = (y * src.w + x) * 4;
        const a = src.data[si + 3];
        if (a === 0) continue;
        this.set(dstX + x, dstY + y, [src.data[si], src.data[si + 1], src.data[si + 2]], a);
      }
    }
  }
}

function scaleNearest(src, targetW, targetH) {
  const dst = new PixelGrid(targetW, targetH);
  for (let y = 0; y < targetH; y++) {
    const sy = Math.min(src.h - 1, Math.floor((y * src.h) / targetH));
    for (let x = 0; x < targetW; x++) {
      const sx = Math.min(src.w - 1, Math.floor((x * src.w) / targetW));
      const si = (sy * src.w + sx) * 4;
      const di = (y * targetW + x) * 4;
      dst.data[di] = src.data[si];
      dst.data[di + 1] = src.data[si + 1];
      dst.data[di + 2] = src.data[si + 2];
      dst.data[di + 3] = src.data[si + 3];
    }
  }
  return dst;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(grid) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(grid.w, 0);
  ihdr.writeUInt32BE(grid.h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = grid.w * 4;
  const raw = Buffer.alloc((stride + 1) * grid.h);
  for (let y = 0; y < grid.h; y++) {
    const rowOff = y * (stride + 1);
    raw[rowOff] = 0; // filter None
    raw.set(grid.data.subarray(y * stride, (y + 1) * stride), rowOff + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function encodeIco(pngEntries) {
  const count = pngEntries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(count, 4);

  const dirBuffers = [];
  let offset = 6 + count * 16;
  for (const { size, png } of pngEntries) {
    const dir = Buffer.alloc(16);
    dir[0] = size >= 256 ? 0 : size;
    dir[1] = size >= 256 ? 0 : size;
    dir[2] = 0; // palette colors
    dir[3] = 0; // reserved
    dir.writeUInt16LE(1, 4); // color planes
    dir.writeUInt16LE(32, 6); // bits per pixel
    dir.writeUInt32LE(png.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirBuffers.push(dir);
    offset += png.length;
  }
  return Buffer.concat([header, ...dirBuffers, ...pngEntries.map((e) => e.png)]);
}

// ---------------------------------------------------------------------------
// 2. Authentic 32x32 Pixel-Art Beholder Crest (Oculus Palette)
// ---------------------------------------------------------------------------
function drawBeholderSprite32() {
  const g = new PixelGrid(32, 32);

  // Palette matching VARIANT_VISUALS.oculus in src/art/beholderArt.ts
  const SKIN = ['#1a2436', '#2b3b54', '#435b78', '#6785a3', '#97b5cc'];
  const STALK_DARK = '#2a3a52';
  const STALK_MID = '#465f7d';
  const STALK_HI = '#7e9eba';
  const GOLD_DARK = '#9c6318';
  const GOLD_MID = '#f3b340';
  const GOLD_HI = '#fff2ba';

  // 6 Splayed Eye Stalks (3 left, 3 right) radiating from upper carapace
  const stalks = [
    // [baseX, baseY, midX, midY, tipX, tipY, irisCol, coreCol]
    [10, 12, 6, 8, 5, 6, '#ff4d2e', '#ffe082'],    // Top-Left: Cinder
    [8, 16, 5, 15, 4, 13, '#6ef0ff', '#ffffff'],   // Mid-Left: Rime
    [9, 20, 6, 22, 5, 24, '#c77dff', '#f5d4ff'],   // Low-Left: Void
    [21, 12, 25, 8, 26, 6, '#ffaa33', '#fff4b8'],  // Top-Right: Amber
    [23, 16, 26, 15, 27, 13, '#6ef582', '#d8ffde'],// Mid-Right: Bile
    [22, 20, 25, 22, 26, 24, '#ff5983', '#ffd6e2'],// Low-Right: Leech
  ];

  for (const [bx, by, mx, my, tx, ty] of stalks) {
    g.line(bx, by, mx, my, STALK_DARK, 2);
    g.line(mx, my, tx, ty, STALK_MID, 1);
    g.set(mx, my - 1, STALK_HI);
  }

  // Main Spherical Carapace with 5-tone top-left directional pixel shading
  const cx = 16;
  const cy = 18;
  const rx = 8.4;
  const ry = 8.2;
  for (let y = 8; y <= 27; y++) {
    for (let x = 6; x <= 25; x++) {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      const d = nx * nx + ny * ny;
      if (d > 1.0) continue;
      // Directional light from upper-left (-0.45, -0.55)
      const lum = Math.max(0, 1 - Math.hypot(nx + 0.38, ny + 0.48) * 0.72);
      const tone = lum > 0.76 ? 4 : lum > 0.56 ? 3 : lum > 0.36 ? 2 : lum > 0.2 ? 1 : 0;
      g.set(x, y, SKIN[tone]);
    }
  }

  // Subtle armored chitin ridge scales along brow & cheeks
  g.rect(10, 11, 12, 1, SKIN[4]);
  g.rect(9, 12, 2, 1, SKIN[3]);
  g.rect(21, 12, 2, 1, SKIN[1]);

  // Imperial Golden Crown perched atop Oculus's brow!
  g.rect(11, 8, 10, 3, GOLD_DARK);
  g.rect(11, 8, 10, 2, GOLD_MID);
  g.rect(11, 6, 2, 3, GOLD_MID);
  g.rect(15, 5, 2, 4, GOLD_MID);
  g.rect(19, 6, 2, 3, GOLD_MID);
  g.set(11, 6, GOLD_HI);
  g.set(15, 5, GOLD_HI);
  g.set(19, 6, GOLD_HI);
  g.rect(12, 8, 8, 1, GOLD_HI);
  // Crimson crown jewel
  g.rect(15, 8, 2, 2, '#ff2e4d');
  g.set(15, 8, '#ff9eb0');

  // Heavy Brow Lid + Piercing Central Beholder Eye
  g.rect(11, 12, 10, 1, '#1a2436');
  g.ellipse(16, 16.5, 4.9, 3.8, '#0b0812');
  g.ellipse(16, 16.5, 4.1, 3.0, '#fff6e0');
  // Subtle sclera bottom shadow
  g.rect(13, 19, 6, 1, '#d6c8b0');
  // Glowing golden-crimson central iris
  g.ellipse(16, 16.5, 2.5, 2.4, '#e04819');
  g.ellipse(16, 16.3, 1.9, 1.8, '#f5b33d');
  g.rect(15, 15, 2, 1, '#fff2ba');
  // Vertical slit pupil
  g.rect(15, 15, 2, 4, '#0b0812');
  g.set(16, 15, '#0b0812');
  // Crisp white specular glint
  g.set(14, 15, '#ffffff');
  g.set(13, 15, '#fff6e0');

  // Snarling Fanged Maw underneath the Central Eye
  g.rect(11, 21, 10, 4, '#0b0812');
  g.rect(12, 22, 8, 2, '#38101c');
  g.rect(13, 23, 6, 1, '#a82c3f');
  g.rect(14, 23, 4, 1, '#eb6779');
  // Upper jagged ivory fangs
  g.rect(12, 21, 1, 2, '#faf3e3');
  g.rect(14, 21, 1, 2, '#faf3e3');
  g.rect(17, 21, 1, 2, '#faf3e3');
  g.rect(19, 21, 1, 2, '#faf3e3');
  // Lower fangs
  g.set(13, 24, '#d4c9b2');
  g.set(16, 24, '#faf3e3');
  g.set(18, 24, '#d4c9b2');

  // Glowing Stalk Eye Orbs (rendered on top with dark socket + bright pupil!)
  for (const [, , , , tx, ty, irisCol, coreCol] of stalks) {
    g.rect(tx - 1, ty - 1, 3, 3, '#0b0812');
    g.rect(tx - 1, ty - 1, 3, 2, irisCol);
    g.set(tx, ty - 1, coreCol);
    g.set(tx, ty, '#0b0812');
    g.set(tx - 1, ty - 1, '#ffffff');
  }

  // Final crisp 1px dark ink pixel-art outline around the whole Beholder!
  g.outline('#0b0812');
  return g;
}

function composeSquareCrest32(beholder) {
  const g = new PixelGrid(32, 32);

  // Deep obsidian-violet dithered radial dungeon crest backdrop
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const d = Math.hypot((x + 0.5 - 16) / 15, (y + 0.5 - 16) / 15);
      const checker = (x + y) & 1;
      let col = '#08050f';
      if (d < 0.45) col = '#2a1b45';
      else if (d < 0.65) col = checker ? '#23163b' : '#18102b';
      else if (d < 0.85) col = checker ? '#140d24' : '#0d081a';
      g.set(x, y, col);
    }
  }

  // Subtle warm golden aura pixels behind the crown & eye
  g.ellipse(16, 16, 10, 9, '#f3b340', 34);

  // Composite the Beholder centered cleanly
  g.blit(beholder, 0, 0);

  // Ornate 16-bit beveled antique gold frame (matches in-game tome panels!)
  // Outer 1px obsidian ink rim
  g.rect(0, 0, 32, 1, '#0b0812');
  g.rect(0, 31, 32, 1, '#0b0812');
  g.rect(0, 0, 1, 32, '#0b0812');
  g.rect(31, 0, 1, 32, '#0b0812');
  // Gold bevel border (top/left bright, bottom/right shaded)
  g.rect(1, 1, 30, 1, '#f3b340');
  g.rect(1, 1, 1, 30, '#f3b340');
  g.rect(1, 30, 30, 1, '#8c5d1d');
  g.rect(30, 1, 1, 30, '#8c5d1d');
  // Corner bright brass rivets
  g.rect(1, 1, 2, 2, '#fff2ba');
  g.rect(29, 1, 2, 2, '#f3b340');
  g.rect(1, 29, 2, 2, '#f3b340');
  g.rect(29, 29, 2, 2, '#b87d28');
  g.set(2, 2, '#0b0812');
  g.set(29, 2, '#0b0812');
  g.set(2, 29, '#0b0812');
  g.set(29, 29, '#0b0812');

  return g;
}

function composeRoundCrest(beholder32, targetSize) {
  const out = new PixelGrid(targetSize, targetSize);
  const c = targetSize / 2;
  const rOuter = c;
  const rGold = c - Math.max(1, Math.round(targetSize * 0.04));
  const rInner = c - Math.max(2, Math.round(targetSize * 0.1));

  // Circular obsidian-violet medallion backdrop + antique gold ring
  for (let y = 0; y < targetSize; y++) {
    for (let x = 0; x < targetSize; x++) {
      const dist = Math.hypot(x + 0.5 - c, y + 0.5 - c);
      if (dist > rOuter) continue;
      if (dist > rGold) {
        out.set(x, y, '#0b0812', 255);
      } else if (dist > rInner) {
        const hi = x + y < targetSize;
        out.set(x, y, hi ? '#f3b340' : '#966420', 255);
      } else {
        const nd = dist / rInner;
        const col = nd < 0.45 ? '#2a1b45' : nd < 0.72 ? '#18102b' : '#08050f';
        out.set(x, y, col, 255);
      }
    }
  }

  // Fit Beholder at 76% inside the gold circle so ALL 6 eye stalks & crown are 100% unclipped!
  const innerPx = Math.round(targetSize * 0.76);
  const scaledBeholder = scaleNearest(beholder32, innerPx, innerPx);
  const off = Math.floor((targetSize - innerPx) / 2);
  out.blit(scaledBeholder, off, off);
  return out;
}

function composeAdaptiveForeground(beholder32, targetSize) {
  // Android 108dp adaptive icon safe zone is the central 66dp (~61% of canvas)
  const out = new PixelGrid(targetSize, targetSize);
  const innerSize = Math.round(targetSize * 0.62);
  const scaled = scaleNearest(beholder32, innerSize, innerSize);
  const off = Math.floor((targetSize - innerSize) / 2);

  // Subtle dark violet radial halo inside safe zone so Beholder pops on obsidian #08050f
  const c = targetSize / 2;
  const rHalo = innerSize * 0.56;
  for (let y = 0; y < targetSize; y++) {
    for (let x = 0; x < targetSize; x++) {
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c) / rHalo;
      if (d < 1) {
        out.set(x, y, '#2c1b4d', Math.round((1 - d) * 140));
      }
    }
  }

  out.blit(scaled, off, off);
  return out;
}

function writeBin(relPath, buf) {
  const abs = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, buf);
  console.log(`[OK] ${relPath} (${(buf.length / 1024).toFixed(1)} kB)`);
}

function writeText(relPath, content) {
  const abs = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  console.log(`[OK] ${relPath}`);
}

// ---------------------------------------------------------------------------
// 3. Export All Platform Icons (Web + Electron Desktop + Android Adaptive)
// ---------------------------------------------------------------------------
const beholder32 = drawBeholderSprite32();
const crest32 = composeSquareCrest32(beholder32);

// --- A. WEB / PWA (`public/`) ---
const webFavPng16 = encodePng(scaleNearest(crest32, 16, 16));
const webFavPng32 = encodePng(scaleNearest(crest32, 32, 32));
const webFavPng48 = encodePng(scaleNearest(crest32, 48, 48));
const webIco = encodeIco([
  { size: 16, png: webFavPng16 },
  { size: 32, png: webFavPng32 },
  { size: 48, png: webFavPng48 },
]);
writeBin('public/favicon.ico', webIco);
writeBin('public/favicon-32x32.png', webFavPng32);
writeBin('public/apple-touch-icon.png', encodePng(scaleNearest(crest32, 180, 180)));
writeBin('public/icon-192.png', encodePng(scaleNearest(crest32, 192, 192)));
writeBin('public/icon-512.png', encodePng(scaleNearest(crest32, 512, 512)));
writeText(
  'public/manifest.webmanifest',
  JSON.stringify(
    {
      name: 'Eye Destroyer',
      short_name: 'Eye Destroyer',
      description: '16-bit dark-fantasy Beholder twin-stick action roguelike.',
      start_url: './',
      display: 'fullscreen',
      orientation: 'landscape',
      background_color: '#08050f',
      theme_color: '#08050f',
      icons: [
        { src: './icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
        { src: './icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
      ],
    },
    null,
    2,
  ) + '\n',
);

// --- B. DESKTOP ELECTRON (`desktop/assets/`) ---
const desktopIco = encodeIco([
  { size: 16, png: webFavPng16 },
  { size: 32, png: webFavPng32 },
  { size: 48, png: webFavPng48 },
  { size: 64, png: encodePng(scaleNearest(crest32, 64, 64)) },
  { size: 128, png: encodePng(scaleNearest(crest32, 128, 128)) },
  { size: 256, png: encodePng(scaleNearest(crest32, 256, 256)) },
]);
writeBin('desktop/assets/icon.ico', desktopIco);
writeBin('desktop/assets/icon.png', encodePng(scaleNearest(crest32, 512, 512)));

// --- C. ANDROID CAPACITOR (`android-template/res/`) ---
const androidDensities = [
  ['mdpi', 48, 108],
  ['hdpi', 72, 162],
  ['xhdpi', 96, 216],
  ['xxhdpi', 144, 324],
  ['xxxhdpi', 192, 432],
];

for (const [density, legacyPx, fgPx] of androidDensities) {
  const dir = `android-template/res/mipmap-${density}`;
  writeBin(`${dir}/ic_launcher.png`, encodePng(scaleNearest(crest32, legacyPx, legacyPx)));
  writeBin(`${dir}/ic_launcher_round.png`, encodePng(composeRoundCrest(beholder32, legacyPx)));
  writeBin(`${dir}/ic_launcher_foreground.png`, encodePng(composeAdaptiveForeground(beholder32, fgPx)));
}

const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`;
writeText('android-template/res/mipmap-anydpi-v26/ic_launcher.xml', adaptiveXml);
writeText('android-template/res/mipmap-anydpi-v26/ic_launcher_round.xml', adaptiveXml);
writeText(
  'android-template/res/values/ic_launcher_background.xml',
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#08050F</color>
</resources>
`,
);

console.log('\nDone! Generated pixel-art Eye Destroyer icons for Web, Windows/Linux Desktop, and Android.');
