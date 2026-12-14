/**
 * Applies Eye Destroyer's immersive landscape AndroidManifest.xml, MainActivity.java,
 * and dark obsidian launch colors onto the generated Capacitor `android/` project.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ANDROID_DIR = path.join(ROOT, 'android');
const TEMPLATE_DIR = path.join(ROOT, 'android-template');

if (!fs.existsSync(ANDROID_DIR)) {
  console.error('ERROR: android/ folder does not exist yet.');
  console.error('Run: npm run android:init');
  process.exit(1);
}

const manifestDst = path.join(ANDROID_DIR, 'app', 'src', 'main', 'AndroidManifest.xml');
const activityDst = path.join(
  ANDROID_DIR,
  'app',
  'src',
  'main',
  'java',
  'com',
  'beholdr',
  'eyedestroyer',
  'MainActivity.java',
);

fs.copyFileSync(path.join(TEMPLATE_DIR, 'AndroidManifest.xml'), manifestDst);
fs.mkdirSync(path.dirname(activityDst), { recursive: true });
fs.copyFileSync(path.join(TEMPLATE_DIR, 'MainActivity.java'), activityDst);

// Copy custom pixel-art Android launcher & adaptive icons (android-template/res -> android/app/src/main/res)
function copyDirRecursive(srcDir, dstDir) {
  if (!fs.existsSync(srcDir)) return 0;
  let copied = 0;
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);
    if (entry.isDirectory()) {
      fs.mkdirSync(dstPath, { recursive: true });
      copied += copyDirRecursive(srcPath, dstPath);
    } else {
      fs.mkdirSync(path.dirname(dstPath), { recursive: true });
      fs.copyFileSync(srcPath, dstPath);
      copied++;
    }
  }
  return copied;
}
const resCopied = copyDirRecursive(
  path.join(TEMPLATE_DIR, 'res'),
  path.join(ANDROID_DIR, 'app', 'src', 'main', 'res'),
);
if (resCopied > 0) {
  console.log(`[OK] Applied ${resCopied} custom Eye Destroyer Android launcher/adaptive icon assets.`);
}

// Ensure dark obsidian window background in styles.xml so there is zero white launch flash
const stylesPath = path.join(ANDROID_DIR, 'app', 'src', 'main', 'res', 'values', 'styles.xml');
if (fs.existsSync(stylesPath)) {
  let styles = fs.readFileSync(stylesPath, 'utf8');
  if (!styles.includes('#08050f')) {
    styles = styles.replace(
      '</style>',
      '        <item name="android:windowBackground">#08050f</item>\n    </style>',
    );
    fs.writeFileSync(stylesPath, styles, 'utf8');
  }
}

// Stamp package.json version into android/app/build.gradle
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const versionName = pkg.version || '5.0.0';
const parts = versionName.split('.').map((n) => parseInt(n, 10) || 0);
const versionCode = (parts[0] || 5) * 10000 + (parts[1] || 0) * 100 + (parts[2] || 0);
const gradlePath = path.join(ANDROID_DIR, 'app', 'build.gradle');
if (fs.existsSync(gradlePath)) {
  let gradle = fs.readFileSync(gradlePath, 'utf8');
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
  gradle = gradle.replace(/versionName\s+"[^"]*"/, `versionName "${versionName}"`);
  fs.writeFileSync(gradlePath, gradle, 'utf8');
}

console.log(
  `[OK] Applied Eye Destroyer AndroidManifest.xml, MainActivity.java, dark obsidian theme & v${versionName} (${versionCode}).`,
);
