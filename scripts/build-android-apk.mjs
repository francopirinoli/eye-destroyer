/**
 * Builds the Eye Destroyer v6.0 Android APK via Gradle and copies it to:
 *   release/eye-destroyer-v6.0-android.apk
 *
 * Automatically detects:
 * - JDK 17+ (including Android Studio's bundled `jbr` / `jre`, Eclipse Adoptium, Microsoft, Oracle JDKs)
 * - Android SDK (%LOCALAPPDATA%\Android\Sdk, ANDROID_HOME, ANDROID_SDK_ROOT)
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = process.cwd();
const ANDROID_DIR = path.join(ROOT, 'android');
const RELEASE_DIR = path.join(ROOT, 'release');

if (!fs.existsSync(ANDROID_DIR)) {
  console.error('ERROR: android/ folder not found. Run "npm run android:init" first.');
  process.exit(1);
}

const env = { ...process.env };
const isWin = process.platform === 'win32';
const javaExe = isWin ? 'java.exe' : 'java';

function findJavaHome() {
  if (env.JAVA_HOME && fs.existsSync(path.join(env.JAVA_HOME, 'bin', javaExe))) {
    return env.JAVA_HOME;
  }

  const fixedCandidates = [
    'C:\\Program Files\\Android\\Android Studio\\jbr',
    'C:\\Program Files\\Android\\Android Studio\\jre',
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Android Studio', 'jbr'),
    '/Applications/Android Studio.app/Contents/jbr/Contents/Home',
    '/opt/android-studio/jbr',
  ].filter(Boolean);

  for (const dir of fixedCandidates) {
    if (fs.existsSync(path.join(dir, 'bin', javaExe))) return dir;
  }

  // Scan standard JDK vendor directories on Windows
  const scanRoots = [
    'C:\\Program Files\\Eclipse Adoptium',
    'C:\\Program Files\\Java',
    'C:\\Program Files\\Microsoft',
    'C:\\Program Files\\Zulu',
    'C:\\Program Files\\BellSoft',
  ];
  for (const parent of scanRoots) {
    if (!fs.existsSync(parent)) continue;
    try {
      const subdirs = fs
        .readdirSync(parent)
        .map((n) => path.join(parent, n))
        .filter((p) => fs.existsSync(path.join(p, 'bin', javaExe)))
        .sort()
        .reverse();
      if (subdirs.length > 0) return subdirs[0];
    } catch {
      // ignore permission errors
    }
  }
  return null;
}

// 1. Auto-detect JDK (PATH or Android Studio bundled JBR / standard install folders)
let javaOk = spawnSync('java', ['-version'], { encoding: 'utf8', shell: true }).status === 0;
if (!javaOk) {
  const detectedJava = findJavaHome();
  if (detectedJava) {
    env.JAVA_HOME = detectedJava;
    const binDir = path.join(detectedJava, 'bin');
    env.PATH = `${binDir}${path.delimiter}${env.PATH || ''}`;
    console.log(`[OK] Auto-detected JDK at: ${detectedJava}`);
    javaOk = true;
  }
}

if (!javaOk) {
  console.error('\n[MISSING JDK] Java (JDK 17+) was not found on this machine.');
  console.error('To build an Android APK locally on Windows:');
  console.error('  1. Install Android Studio (includes BOTH JDK 21 and the Android SDK):');
  console.error('     https://developer.android.com/studio');
  console.error('  2. Open Android Studio once and finish the Setup Wizard so it downloads the Android SDK.');
  console.error('  3. Re-run: npm run android:apk\n');
  process.exit(1);
}

// 2. Auto-detect Android SDK if ANDROID_HOME is not set
if (!env.ANDROID_HOME && !env.ANDROID_SDK_ROOT) {
  const candidates = [
    path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk'),
    path.join(os.homedir(), 'AppData', 'Local', 'Android', 'Sdk'),
    path.join(os.homedir(), 'Library', 'Android', 'sdk'),
    path.join(os.homedir(), 'Android', 'Sdk'),
  ].filter(Boolean);
  const found = candidates.find((p) => fs.existsSync(p));
  if (found) {
    env.ANDROID_HOME = found;
    env.ANDROID_SDK_ROOT = found;
    console.log(`[OK] Auto-detected Android SDK at: ${found}`);
  } else {
    console.error('\n[MISSING ANDROID SDK] Could not locate Android SDK.');
    console.error('Install Android Studio (https://developer.android.com/studio), open it once to install the Android SDK,');
    console.error('and then re-run: npm run android:apk\n');
    process.exit(1);
  }
}

// Write android/local.properties with sdk.dir so Gradle finds the SDK cleanly
const sdkDir = env.ANDROID_HOME || env.ANDROID_SDK_ROOT;
if (sdkDir) {
  const escaped = sdkDir.replace(/\\/g, '\\\\').replace(/:/g, '\\:');
  fs.writeFileSync(path.join(ANDROID_DIR, 'local.properties'), `sdk.dir=${escaped}\n`, 'utf8');
}

// 3. Build APK (assembleRelease if --release passed, else assembleDebug for instant installable APK)
const useRelease = process.argv.includes('--release');
const task = useRelease ? 'assembleRelease' : 'assembleDebug';
const gradlew = isWin ? 'gradlew.bat' : './gradlew';

console.log(`\nBuilding Android APK (${task})...`);
const res = spawnSync(gradlew, [task], {
  cwd: ANDROID_DIR,
  env,
  stdio: 'inherit',
  shell: true,
});

if (res.status !== 0) {
  console.error(`\nGradle ${task} failed (exit code ${res.status}).`);
  console.error('Tip: You can also open Android Studio via "npm run android:open" -> Build -> Build APK(s).');
  process.exit(res.status ?? 1);
}

const builtApk = useRelease
  ? path.join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', 'release', 'app-release-unsigned.apk')
  : path.join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');

const altReleaseSigned = path.join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
const sourceApk = fs.existsSync(altReleaseSigned) ? altReleaseSigned : builtApk;

if (!fs.existsSync(sourceApk)) {
  console.error(`Build succeeded, but APK was not found at expected path: ${sourceApk}`);
  process.exit(1);
}

fs.mkdirSync(RELEASE_DIR, { recursive: true });
const outApk = path.join(RELEASE_DIR, 'eye-destroyer-v6.1-android.apk');
fs.copyFileSync(sourceApk, outApk);
const mb = (fs.statSync(outApk).size / (1024 * 1024)).toFixed(2);
console.log(`\n[SUCCESS] Built ${path.relative(ROOT, outApk)} (${mb} MB)!`);
console.log('Now run "npm run stage:itch" to stage it for upload to itch.io!');
