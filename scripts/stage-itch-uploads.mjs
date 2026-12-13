/**
 * Copies the 8 authentic in-game pixel-art Cover, Banner & Screenshots into
 * `release/itch_media/` (permanent press kit) AND stages all media + build zips
 * into the browser upload sandbox so Antigravity can upload them straight to itch.io!
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SHOT_SRC = 'C:\\Users\\Franco\\.gemini\\antigravity\\brain\\7d0faa51-49dc-4af3-adf9-e64e401eb521\\browser_sandbox\\screenshots';
const UPLOAD_DST = 'C:\\Users\\Franco\\.gemini\\antigravity\\brain\\ceb30265-5f02-4d6a-85c6-e0f4c454d8a6\\browser_sandbox\\uploads';
const MEDIA_DST = path.join(ROOT, 'release', 'itch_media');

const mediaMap = [
  ['step_2_shot_1_eye-destroyer-cover.png', 'eye-destroyer-cover.png'],
  ['step_4_shot_1_eye-destroyer-banner.png', 'eye-destroyer-banner.png'],
  ['step_30_shot_1_shot-1-combat.png', 'shot-1-combat.png'],
  ['step_44_shot_1_shot-2-boss.png', 'shot-2-boss.png'],
  ['step_12_shot_1_shot-3-casino.png', 'shot-3-casino.png'],
  ['step_14_shot_1_shot-4-beholders.png', 'shot-4-beholders.png'],
  ['step_16_shot_1_shot-5-wheel.png', 'shot-5-wheel.png'],
  ['step_18_shot_1_shot-6-grimoire.png', 'shot-6-grimoire.png'],
];

const buildMap = [
  [path.join(ROOT, 'release', 'eye-destroyer-v5.0-web.zip'), 'eye-destroyer-v5.0-web.zip'],
  [path.join(ROOT, 'release', 'desktop', 'Eye Destroyer-5.0.0-win.zip'), 'Eye-Destroyer-5.0.0-win.zip'],
  [path.join(ROOT, 'release', 'eye-destroyer-v5.0-android.apk'), 'eye-destroyer-v5.0-android.apk'],
];

fs.mkdirSync(MEDIA_DST, { recursive: true });
fs.mkdirSync(UPLOAD_DST, { recursive: true });

let staged = 0;
for (const [srcName, dstName] of mediaMap) {
  const srcPath = path.join(SHOT_SRC, srcName);
  if (!fs.existsSync(srcPath)) {
    console.warn(`[WARN] Missing screenshot: ${srcPath}`);
    continue;
  }
  fs.copyFileSync(srcPath, path.join(MEDIA_DST, dstName));
  fs.copyFileSync(srcPath, path.join(UPLOAD_DST, dstName));
  staged++;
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
