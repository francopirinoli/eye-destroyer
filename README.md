# EYE DESTROYER v5.0 — *Release Edition (Performance, Boss Mastery, Floating UI & Mobile)*

A dark-fantasy twin-stick roguelike where **you** are the usurped Beholder sovereign of **Black Loch**, fighting upward from the drowned stalactite tip through **8 procedural Tiers of the Hanging Spire** (plus **2 Secret Branch Floors**) to reclaim your summit crown from **Xanathos, the First Eye**.

## What's New in v5.0
- **Skip-Free Audio Engine & 60 FPS Low-End Optimization**:
  - **Web Worker Audio Scheduler** (`0.30s` lookahead), **5 shared stereo pan lanes**, **3 pre-baked octave Karplus-Strong pluck buffers** (zero mid-song synthesis stutters), SFX voice polyphony caps, and selectable **`AUDIO ENGINE QUALITY`** (`AUTO / HIGH / BALANCED / LOW-POWER`) replacing heavy FFT convolution with a featherweight Stereo Stone Chamber reverb bus on modest hardware.
  - **Offscreen Static Room Backdrop Cache (`640×360`)** (cutting per-frame draw calls by ~65–70%), `O(1)` swap-pop particle recycling, and selectable **`GRAPHICS & PARTICLES`** (`AUTO / HIGH / PERFORMANCE`) for rock-solid 60 FPS on laptops, Chromebooks, and phones.
- **Tier III–VIII Rebalance & Boss Phase-Gate Invulnerability**:
  - Steepened Floor III–VIII regular enemy (`3.75× → 22×`) and Adventurer Hero (`4.5× → 25.5×`) HP scaling, plus Tier IV+ **Stone-Skin** anti-oneshot protection on Armored/Heavy elites.
  - Rebalanced Floor Boss HP pools (`740` → `8,600`) with **Universal Phase-Gate Invulnerability Stoppers** (`55%` on T1–T2; `65%` & `30%` on T3–T8 + Secret Bosses), golden hexagonal **Aegis Barrier** visuals, **`28% maxHp` Vulnerability Punish Caps**, and proportional **Boss Burst Armor** so boss fights stay tense, tactical, and exhilarating from Tier I to Tier VIII.
- **Unified Floating Pixel Tooltips & Compact Zero-Scroll Menus**:
  - Top-layer viewport-clamped **Floating Pixel Tooltips** supporting **Mouse Hover**, **Gamepad Focus** (`Y / △` toggle), and **Touch Tap-to-Inspect** with inline actions (`⚡ FUSE`).
  - Redesigned **Arcane Grimoire** into a **Dense Pixel Icon-Tile Grid** (all 30 Eyes on a single screen with instant search), removed cramped scrolling panes from the **8-Stalk Ocular Wheel**, moved **Options** subtitles into `[?]` floating tooltips (zero-scroll at `1280×720`), and tuned all menus and Casino/Arcade modals down to **`640×360`** and **`844×390`** phone landscape.
- **Full Mobile, Tablet & Handheld Support**:
  - **Floating Twin-Stick Virtual Touch Controls** (Left Move stick, Right Aim & Auto-Fire stick, thumb-arc `DASH / EYE / BOMB / SCRL`, contextual `TAP <ACTION>` interact pill, top-left `PAUSE / WHEEL`) with **Handheld Auto-Hide** when any physical Gamepad or Keyboard is used, safe-area inset handling, landscape orientation helper, one-tap **Fullscreen** toggle, and a **Sunken Arcade CRT Touch Deck** (4-way D-Pad / Rune Pads + Action).
- **itch.io Multi-Platform Release Packaging (Web, PC Desktop & Android APK)**:
  - Relative `vite.config.ts` (`base: './'`) for instant **itch.io HTML5 Web** builds, unified native **Storage Adapter** (`src/game/storageAdapter.ts`), standalone **Electron PC Desktop** wrapper (`desktop/`) with atomic file-backed saves & native `QUIT TO DESKTOP`, and **Capacitor Android APK** scaffold (`capacitor.config.json` + `android-template/`). See [RELEASE_ITCH.md](RELEASE_ITCH.md) for complete build & upload instructions.

## Core Features
- **9 Playable Beholder Lineages**: 6 starter sovereigns (**Oculus**, **Cindermaw**, **Blind Oracle**, **Prism-Weaver**, **Pale Specter**, **Chronarch**) plus **3 quirky unlockable Beholders** (**Mimic-Maw**, **Mycelia**, **The Unblinking**) — each with bespoke pixel art, unique Dash & Passive traits, and unique Ending Cinematics.
- **Modular 8-Slot Ocular Wheel**: Graft, fuse duplicates directly inside the `[TAB]` wheel (Tiers I–III), rearrange, `[E]` swap, and link **30 Eye Stalks** and **40 Synergies**, alongside **12 Central Eye Lenses**, **18 Scrolls & Runes**, and **59 Relics** (including 6 Underdark Feast HP-Up relics).
- **Black Loch Special Rooms & Secret Floors**: **The Gilded Gullet Casino** (synced 3-reel Slots, escalating 3-play Skull Shell Game, Wheel of Black Loch), **The Sunken Arcade** (6 playable retro CRT minigames + 7-item Prize Counter), **The Spire Treasury Vault** (`0–999T`), **Dual Secret Rooms per Floor** (6-Archetype Vault + 4-Encounter Hidden Combat Den), **5 Interactive Underdark NPCs**, and **2 Secret Branch Floors** (*Adventurers' Guildhall* & *Mind-Flayer Deep*).
- **12-Track Procedural Web Audio Soundtrack**: Multi-section dungeon-synth compositions synthesized live — audition all 12 tracks from the Main Menu's Soundtrack Studio.
- **Automated v5.0 Combat, Audio, UI, Touch & Packaging Audit**: Open `/?test=audit` to run the deterministic **249-check** verification suite + **Simulated 8-Tier Economy & Boss TTK Telemetry**.

## Controls *(All Fully Remappable in Options)*
- **Float / Move**: `WASD` · Gamepad `Left Stick` / `D-Pad` · Touch `Left Virtual Stick`
- **Aim & Fire**: Mouse + Left Click / Arrow Keys · Gamepad `Right Stick` *(Auto-Fire default)* · Touch `Right Virtual Stick`
- **Dash / Spectral Blink**: `Shift` or `C` · Gamepad `LT` / `L2` · Touch `DASH`
- **Central Eye Power**: `Space` or Right Click · Gamepad `LB` / `L1` · Touch `EYE`
- **Plant Bomb**: `Q` or `B` · Gamepad `RB` / `R1` · Touch `BOMB`
- **Cast Scroll / Rune**: `F` · Gamepad `X` / `□` · Touch `SCRL`
- **Interact (NPCs, Arcade/Casino/Treasury, Chests, Altars, Swaps)**: `E` · Gamepad `A` / `✕` · Touch `TAP` Pill
- **Ocular Wheel**: `Tab` or `I` · Gamepad `View` / `Share` · Touch `WHEEL`
- **Pause / Options / Grimoire**: `Esc` · Gamepad `Menu` / `Options` · Touch `PAUSE`

## Local Development & Packaging
```bash
npm install
npm run dev          # Local Vite dev server
npm run build        # Strict TypeScript check + production dist/ (itch.io HTML5 Web)
npm run desktop:win  # Build Windows PC Electron package (see RELEASE_ITCH.md)
```
