/**
 * Zero-dependency ZIP archiver for dist/ -> release/eye-destroyer-v6.0-web.zip
 * Works identically in Windows cmd.exe, PowerShell, macOS, and Linux!
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');
const RELEASE_DIR = path.join(ROOT, 'release');
const OUT_ZIP = path.join(RELEASE_DIR, 'eye-destroyer-v6.1-web.zip');

if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  console.error('ERROR: dist/index.html not found. Run "npm run build" first.');
  process.exit(1);
}

// Standard IEEE 802.3 CRC-32 table
const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function collectFiles(dir, base = '') {
  const entries = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = base ? `${base}/${name}` : name;
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      entries.push(...collectFiles(full, rel));
    } else if (stat.isFile()) {
      entries.push({ full, rel });
    }
  }
  return entries;
}

const files = collectFiles(DIST_DIR);
const localParts = [];
const centralParts = [];
let offset = 0;

for (const file of files) {
  const raw = fs.readFileSync(file.full);
  const compressed = zlib.deflateRawSync(raw, { level: 9 });
  const nameBuf = Buffer.from(file.rel, 'utf8');
  const crc = crc32(raw);

  // Local file header (30 bytes + filename)
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0); // signature
  local.writeUInt16LE(20, 4); // version needed
  local.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
  local.writeUInt16LE(8, 8); // method: deflate
  local.writeUInt16LE(0, 10); // mod time
  local.writeUInt16LE(0, 12); // mod date
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(compressed.length, 18);
  local.writeUInt32LE(raw.length, 22);
  local.writeUInt16LE(nameBuf.length, 26);
  local.writeUInt16LE(0, 28);

  localParts.push(local, nameBuf, compressed);

  // Central directory header (46 bytes + filename)
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4); // version made by
  central.writeUInt16LE(20, 6); // version needed
  central.writeUInt16LE(0x0800, 8); // UTF-8 flag
  central.writeUInt16LE(8, 10); // method: deflate
  central.writeUInt16LE(0, 12);
  central.writeUInt16LE(0, 14);
  central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(compressed.length, 20);
  central.writeUInt32LE(raw.length, 24);
  central.writeUInt16LE(nameBuf.length, 28);
  central.writeUInt16LE(0, 30);
  central.writeUInt16LE(0, 32);
  central.writeUInt16LE(0, 34);
  central.writeUInt16LE(0, 36);
  central.writeUInt32LE(0, 38);
  central.writeUInt32LE(offset, 42);

  centralParts.push(central, nameBuf);
  offset += local.length + nameBuf.length + compressed.length;
}

const centralBuf = Buffer.concat(centralParts);
const eocd = Buffer.alloc(22);
eocd.writeUInt32LE(0x06054b50, 0);
eocd.writeUInt16LE(0, 4);
eocd.writeUInt16LE(0, 6);
eocd.writeUInt16LE(files.length, 8);
eocd.writeUInt16LE(files.length, 10);
eocd.writeUInt32LE(centralBuf.length, 12);
eocd.writeUInt32LE(offset, 16);
eocd.writeUInt16LE(0, 20);

fs.mkdirSync(RELEASE_DIR, { recursive: true });
const finalZip = Buffer.concat([...localParts, centralBuf, eocd]);
fs.writeFileSync(OUT_ZIP, finalZip);

const kb = (finalZip.length / 1024).toFixed(1);
console.log(`Created ${path.relative(ROOT, OUT_ZIP)} (${kb} kB, ${files.length} files, index.html at root)`);
