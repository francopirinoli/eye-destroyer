# EYE DESTROYER v6.0 — itch.io Release & Packaging Guide (Web, PC & Android)

This guide covers building and shipping **Eye Destroyer v6.0 (*Abyss of the Black Loch*)** from this single TypeScript + Vite codebase to **itch.io** across all three target platforms:
1. **HTML5 Browser Play** (zero install, playable directly on your itch.io page)
2. **PC Desktop** (Windows `.exe`/`.zip` & Linux `AppImage`/`.tar.gz` via Electron)
3. **Android APK** (phones, tablets & Android gaming handhelds via Capacitor)

---

## Pre-Release Verification Gate

Before packaging any platform:
1. Run `npm run build` and confirm **0 TypeScript errors** (`tsc --noEmit && vite build`).
2. Run `npm run preview`, open `http://localhost:4173/?test=audit`, and verify:
   - **`PASSED: 309 | FAILED: 0 | BALANCE FLAGS: 0`**
   - **0 console errors**
3. Spot-check `?showcase=touch` at `844×390`, `?showcase=wheel`, `?showcase=codex`, and `?showcase=options_audio`.

---

## Target 1: itch.io HTML5 Web Build (Fastest — \$0)

`vite.config.ts` is already configured with `base: './'`, so every asset path resolves cleanly inside itch.io's embedded iframe.

1. Build the production bundle:
   ```bash
   npm run build
   ```
2. Zip the **contents** of `dist/` (so `index.html` sits at the root of the `.zip`, NOT inside a nested `dist/` folder):
   - **Windows PowerShell**:
     ```powershell
     Compress-Archive -Path dist\* -DestinationPath release\eye-destroyer-v6.0-web.zip -Force
     ```
   - **macOS / Linux**:
     ```bash
     mkdir -p release && (cd dist && zip -r ../release/eye-destroyer-v6.0-web.zip .)
     ```
3. On your **itch.io Project Dashboard → Edit Game**:
   - **Kind of project**: `HTML`
   - Upload `eye-destroyer-v6.0-web.zip` and check **"This file will be played in the browser"**.
   - **Embed options**:
     - Viewport dimensions: **`1280` × `720`** (native 16:9 scale of `640×360`)
     - Check **Fullscreen button**
     - Check **Mobile friendly**
     - Check **Automatically start on page load** *(optional)*
     - **SharedArrayBuffer** is **NOT** needed!

---

## Target 2: itch.io PC Desktop Build (Windows & Linux via Electron)

The standalone desktop shell lives in `desktop/` (`desktop/main.cjs`, `desktop/preload.cjs`, `desktop/package.json`) and automatically enables:
- Native **`QUIT TO DESKTOP`** button on the Main Menu
- **`Alt+Enter` / `F11`** & in-menu native borderless fullscreen
- Atomic file-backed save persistence at `%APPDATA%/Eye Destroyer/eye-destroyer-save.json` (Windows) or `~/.config/Eye Destroyer/eye-destroyer-save.json` (Linux), with automatic migration from `localStorage`

### Build Commands
1. Install desktop wrapper dependencies once:
   ```bash
   cd desktop
   npm install
   cd ..
   ```
2. Test locally inside Electron:
   ```bash
   npm run desktop:start
   ```
3. Package distributable builds (outputs into `release/desktop/`):
   ```bash
   npm run desktop:win     # Windows portable .exe & .zip
   npm run desktop:linux   # Linux AppImage & .tar.gz
   ```
4. Upload to itch.io (or push delta updates via itch.io's `butler` CLI):
   ```bash
   butler push release/desktop/win-unpacked <your-user>/eye-destroyer:windows --userversion 5.0.0
   butler push release/desktop/linux-unpacked <your-user>/eye-destroyer:linux --userversion 5.0.0
   ```

---

## Target 3: itch.io Android APK Build (via Capacitor)

`capacitor.config.json` and ready-to-drop templates in `android-template/` configure:
- Locked **`sensorLandscape`** orientation & hardware acceleration
- **Immersive Sticky Fullscreen** (hides Android navigation/status bars & supports notch cutouts)
- Screen wake-lock (`FLAG_KEEP_SCREEN_ON`)
- Seamless support for BOTH **Virtual Twin-Stick Touch Controls** AND **Hardware Handheld Controllers** (Retroid Pocket, AYN Odin, Backbone, Razer Kishi, Xbox/PS Bluetooth — touch controls auto-hide on first controller button press!)

### Setup & Build Steps
1. Install Capacitor CLI & Android runtime (one-time setup; requires Android Studio / JDK 17+):
   ```bash
   npm install @capacitor/core @capacitor/android
   npm install -D @capacitor/cli
   ```
2. Build the web bundle and generate the Android project:
   ```bash
   npm run build
   npx cap add android
   ```
3. Apply the immersive landscape templates:
   - Copy `android-template/AndroidManifest.xml` → `android/app/src/main/AndroidManifest.xml`
   - Copy `android-template/MainActivity.java` → `android/app/src/main/java/com/beholdr/eyedestroyer/MainActivity.java`
4. Sync web assets whenever you update the game:
   ```bash
   npm run build
   npx cap sync android
   ```
5. Build a signed release APK in Android Studio (`npx cap open android` → **Build → Generate Signed Bundle / APK → APK**), or via Gradle CLI:
   ```bash
   cd android
   ./gradlew assembleRelease
   ```
6. Upload the signed `.apk` to your itch.io project and tag it for **Android**!

---

## itch.io Storefront Asset Checklist
- **Cover Image**: `630×500` px PNG (crisp pixel-art Beholder + logo)
- **Page Banner**: `1200×300` px PNG
- **Screenshots (5–6 at `1280×720`)**:
  1. Intense combat chamber with 8-Stalk synergy beams
  2. Boss Phase-Gate Aegis barrier battle (e.g., Malakor / Velora / Xanathos)
  3. 8-Stalk Ocular Wheel + Floating Pixel Tooltip
  4. Arcane Grimoire dense icon-tile grid + Floating Tooltip
  5. Black Loch Casino / Sunken Arcade CRT cabinet
  6. Mobile Landscape Virtual Twin-Stick view (`?showcase=touch` at `844×390`)
- **Tags**: `roguelike`, `twin-stick`, `bullet-hell`, `pixel-art`, `dark-fantasy`, `beholder`, `gamepad-support`, `mobile-friendly`
