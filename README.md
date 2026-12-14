# EYE DESTROYER v6.0 — *Abyss of the Black Loch*

A dark-fantasy twin-stick roguelike where **you** are the usurped Beholder sovereign of **Black Loch**, fighting upward from the drowned stalactite tip through **8 procedural Tiers of the Hanging Spire** (plus **3 Secret Branch Floors**) to reclaim your summit crown from **Xanathos, the First Eye**.

## What's New in v6.0 — *Abyss of the Black Loch*
- **The Black Loch Secret Floor, Aboleth Sovereign & 2 New Procedural Songs**:
  - Discover the hidden **Tidal Sluice** inside Tier II–V Secret Treasure Vaults (`1 Key + 1 Bomb` or `20 Teeth`) to plunge into **The Black Loch** — a sprawling 17-room circular subterranean lake featuring water currents, thermal bubble vents, 5 new aquatic Underdark monsters (*Kuo-Toa Whip*, *Chuul Stalker*, *Skum Servitor*, *Abyssal Jelly*, *Sunken Angler*), 3 Sunken Rune Sluices, and the central Boss Island guarded by **S'gothra, Sovereign of the Black Loch** (a towering `88×88` multi-tentacled Aboleth with a new **9th Completion Mark**).
  - **2 Brand-New Procedural Dungeon-Synth Tracks** (*"DEPTHS OF THE BLACK LOCH"* 6/8 aquatic waltz & *"CHOIR OF THE ELDER BRAIN"* 12/8 alien psionic choir), bringing the soundtrack to **14 live-synthesized compositions**.
- **40 Eye Powers (10 Weird Secret Unlockables) & Universal `>= 3` Synergies**:
  - Added **10 strange, build-defining unlockable Eye Stalks (`#31–#40`)** — *Mimic Pupil*, *Blink Iris*, *Gambler's Die-Eye*, *Symbiote Lash*, *Mirror Twin*, *Blood Tax*, *Fractal Prism*, *Psionic Inversion*, *Clockwork Pendulum*, and *Abyssal Ink* — plus **77 total Synergies** ensuring **every single Eye has at least 3 distinct synergy recipes** (`70` total secrets & unlocks).
- **Complete Underdark Pixel-Art & Animation Overhaul**:
  - Added directional facing, squash-and-stretch impact frames, and a **4-frame animation pipeline** across the entire roster.
  - Overhauled all **5 Underdark NPCs** (`24×28` + bespoke `40×40` RPG dialogue portraits), **6 Adventurer Heroes** (`28×30`), **4 Friendly Minions**, **Chest Mimic & Guild Banner**, all **54 Regular & Construct Enemies** (`22×20`–`38×38`), and all **11 Towering Centerpiece Bosses** (`76×80`–`92×92`, including **Xanathos's full-scale 10-eyestalk rig** and **Phase III Death Tyrant Skull**).
- **Polish, UX & Cross-Platform Icons**:
  - Explicit **`[E]` / Interact Portal Entry** (zero accidental floor jumps!) with a crisp **`0.84s` Ocular Iris transition animation**.
  - **Viewport-Locked Character Selection Screen** that never shifts size when switching Beholders on PC or Android phones.
  - Custom **Pixel-Art Beholder Game Icons** generated across Web/PWA (`favicon.ico`, `icon-512.png`), Windows/Linux Desktop (`.ico`/`.png`), and Android Adaptive Launchers (`mipmap-*`).
- **Automated v6.0 Integrity & Balance Audit**: Open `/?test=audit` to run the deterministic **309-check** verification suite + **Simulated 8-Tier Economy & Boss TTK Telemetry**.

## Core Features
- **9 Playable Beholder Lineages**: 6 starter sovereigns (**Oculus**, **Cindermaw**, **Blind Oracle**, **Prism-Weaver**, **Pale Specter**, **Chronarch**) plus **3 quirky unlockable Beholders** (**Mimic-Maw**, **Mycelia**, **The Unblinking**) — each with bespoke pixel art, unique Dash & Passive traits, and unique Ending Cinematics.
- **Modular 8-Slot Ocular Wheel**: Graft, fuse duplicates directly inside the `[TAB]` wheel (Tiers I–III), rearrange, `[E]` swap, and link **40 Eye Stalks** and **77 Synergies**, alongside **12 Central Eye Lenses**, **18 Scrolls & Runes**, and **59 Relics**.
- **Black Loch Special Rooms & 3 Secret Floors**: **The Gilded Gullet Casino**, **The Sunken Arcade** (6 playable CRT minigames + Prize Counter), **The Spire Treasury Vault**, **Dual Secret Rooms per Floor**, **5 Interactive Underdark NPCs**, and **3 Secret Branch Floors** (*Adventurers' Guildhall*, *Mind-Flayer Deep*, and *The Black Loch*).
- **Skip-Free 14-Track Procedural Web Audio Soundtrack** + **60 FPS Low-End Mode** + **Full Gamepad, Remapping & Mobile Twin-Stick Touch Controls**.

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
