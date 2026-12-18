/**
 * Copies the 8 authentic in-game pixel-art Cover, Banner & Screenshots into
 * `release/itch_media/` (permanent press kit) AND stages all media + build zips
 * into the browser upload sandbox so Antigravity can upload them straight to itch.io!
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const SHOT_SRC = 'C:\\Users\\Franco\\.gemini\\antigravity\\brain\\7d0faa51-49dc-4af3-adf9-e64e401eb521\\browser_sandbox\\screenshots';
const V6_SHOT_SRC = 'C:\\Users\\Franco\\.gemini\\antigravity\\brain\\2b64e56b-2cbe-437a-959c-9c7a189d4b89\\browser_sandbox\\screenshots';
const DOWNLOAD_SRC = 'C:\\Users\\Franco\\.gemini\\antigravity\\brain\\ceb30265-5f02-4d6a-85c6-e0f4c454d8a6\\browser_sandbox\\downloads';
const UPLOAD_DST = 'C:\\Users\\Franco\\.gemini\\antigravity\\brain\\ceb30265-5f02-4d6a-85c6-e0f4c454d8a6\\browser_sandbox\\uploads';
const MEDIA_DST = path.join(ROOT, 'release', 'itch_media');

/**
 * Extracts the first .apk entry from a standard/streaming ZIP archive (e.g. GitHub Actions artifact)
 * using only Node built-in `zlib` (reads Central Directory so data-descriptor ZIPs work cleanly).
 */
function extractApkFromZip(zipPath, outApkPath) {
  const buf = fs.readFileSync(zipPath);
  // Locate End of Central Directory signature (0x06054b50) scanning backwards
  let eocdOffset = -1;
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) throw new Error('Invalid ZIP: EOCD not found');

  const cdEntries = buf.readUInt16LE(eocdOffset + 10);
  let cdOffset = buf.readUInt32LE(eocdOffset + 16);

  for (let n = 0; n < cdEntries; n++) {
    if (buf.readUInt32LE(cdOffset) !== 0x02014b50) {
      throw new Error('Invalid ZIP: Central Directory signature mismatch');
    }
    const method = buf.readUInt16LE(cdOffset + 10);
    const compSize = buf.readUInt32LE(cdOffset + 20);
    const nameLen = buf.readUInt16LE(cdOffset + 28);
    const extraLen = buf.readUInt16LE(cdOffset + 30);
    const commentLen = buf.readUInt16LE(cdOffset + 32);
    const localHeaderOffset = buf.readUInt32LE(cdOffset + 42);
    const entryName = buf.subarray(cdOffset + 46, cdOffset + 46 + nameLen).toString('utf8');

    if (entryName.toLowerCase().endsWith('.apk')) {
      if (buf.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
        throw new Error('Invalid ZIP: Local File Header signature mismatch');
      }
      const lfhNameLen = buf.readUInt16LE(localHeaderOffset + 26);
      const lfhExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
      const compData = buf.subarray(dataStart, dataStart + compSize);
      const raw = method === 0 ? compData : method === 8 ? zlib.inflateRawSync(compData) : null;
      if (!raw) throw new Error(`Unsupported ZIP compression method: ${method}`);
      fs.mkdirSync(path.dirname(outApkPath), { recursive: true });
      fs.writeFileSync(outApkPath, raw);
      return { entryName, bytes: raw.length };
    }

    cdOffset += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error('No .apk file found inside ZIP artifact');
}

// Auto-extract the GitHub Actions Android APK artifact if present
const ghArtifactZip = path.join(DOWNLOAD_SRC, 'eye-destroyer-v6.1-android-apk.zip');
const releaseApk = path.join(ROOT, 'release', 'eye-destroyer-v6.1-android.apk');
if (fs.existsSync(ghArtifactZip)) {
  const zipMtime = fs.statSync(ghArtifactZip).mtimeMs;
  const apkMtime = fs.existsSync(releaseApk) ? fs.statSync(releaseApk).mtimeMs : 0;
  if (!fs.existsSync(releaseApk) || zipMtime > apkMtime) {
    const info = extractApkFromZip(ghArtifactZip, releaseApk);
    console.log(
      `[OK] Extracted ${info.entryName} -> release\\eye-destroyer-v6.1-android.apk (${(info.bytes / (1024 * 1024)).toFixed(2)} MB)`,
    );
  }
}

const mediaMap = [
  [V6_SHOT_SRC, 'step_24_shot_1_eye-destroyer-cover.png', 'eye-destroyer-cover.png'],
  [V6_SHOT_SRC, 'step_26_shot_1_eye-destroyer-banner.png', 'eye-destroyer-banner.png'],
  [SHOT_SRC, 'step_30_shot_1_shot-1-combat.png', 'shot-1-combat.png'],
  [SHOT_SRC, 'step_44_shot_1_shot-2-boss.png', 'shot-2-boss.png'],
  [SHOT_SRC, 'step_12_shot_1_shot-3-casino.png', 'shot-3-casino.png'],
  [SHOT_SRC, 'step_14_shot_1_shot-4-beholders.png', 'shot-4-beholders.png'],
  [SHOT_SRC, 'step_16_shot_1_shot-5-wheel.png', 'shot-5-wheel.png'],
  [SHOT_SRC, 'step_18_shot_1_shot-6-grimoire.png', 'shot-6-grimoire.png'],
  [V6_SHOT_SRC, 'step_12_shot_1_shot-7-black-loch.png', 'shot-7-black-loch.png'],
  [V6_SHOT_SRC, 'step_28_shot_1_shot-8-xanathos.png', 'shot-8-xanathos.png'],
];

const buildMap = [
  [path.join(ROOT, 'release', 'eye-destroyer-v6.1-web.zip'), 'eye-destroyer-v6.1-web.zip'],
  [path.join(ROOT, 'release', 'desktop', 'Eye Destroyer-6.1.0-win.zip'), 'Eye-Destroyer-6.1.0-win.zip'],
  [path.join(ROOT, 'release', 'eye-destroyer-v6.1-android.apk'), 'eye-destroyer-v6.1-android.apk'],
];

fs.mkdirSync(MEDIA_DST, { recursive: true });
fs.mkdirSync(UPLOAD_DST, { recursive: true });

let staged = 0;
for (const [srcDir, srcName, dstName] of mediaMap) {
  const dstMedia = path.join(MEDIA_DST, dstName);
  const srcPath = path.join(srcDir, srcName);
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, dstMedia);
    fs.copyFileSync(srcPath, path.join(UPLOAD_DST, dstName));
    staged++;
    continue;
  }
  if (fs.existsSync(dstMedia)) {
    fs.copyFileSync(dstMedia, path.join(UPLOAD_DST, dstName));
    staged++;
    continue;
  }
  console.warn(`[WARN] Missing screenshot: ${srcPath}`);
}

for (const [srcPath, dstName] of buildMap) {
  if (!fs.existsSync(srcPath)) {
    console.warn(`[WARN] Missing build archive: ${srcPath}`);
    continue;
  }
  fs.copyFileSync(srcPath, path.join(UPLOAD_DST, dstName));
  const mb = (fs.statSync(srcPath).size / (1024 * 1024)).toFixed(2);
  console.log(`[OK] Staged build: ${dstName} (${mb} MB)`);
  staged++;
}

console.log(`\nDone! Saved 8 clean press-kit PNGs to release\\itch_media\\ and staged ${staged} files for itch.io upload.`);
