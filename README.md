# EYE DESTROYER v3.0

A dark-fantasy twin-stick roguelike where **you** are the usurped Beholder sovereign fighting back up through **8 procedural Depths** to reclaim your throne from **Xanathos, the First Eye**.

## What's New in v3.0
- **Tactical Dash System (`Shift` / `C`)**: Charge-based directional Dash with HUD charge pips, normal hurtbox discipline (rewarding clean bullet-hell timing), unique built-in Dash traits for every single Beholder lineage, **10 Dash Relics**, and **2 new Scrolls** (`Rune of Quicksilver` & `Scroll of the Ossuary`).
- **Pale Specter Necromancer Rework**: Spectral Phase is now Pale Specter's passive invulnerable Blink-Dash (`Phase Slice`), paired with a new active Central Eye — **Gravecaller's Gaze** — summoning friendly **Skeleton Warriors**, **Bone Archers**, and **Revenant Knights** that intercept enemy fire and fight alongside you.
- **Threat-Budget Encounter Director & 16 New Enemies**: Curated room archetypes (`mixed_garrison`, `heavy_escorts`, `twin_anchors`, `swarm_rush`, `tactical_crossfire`, `champion_guard`) and **16 brand-new pixel-art monsters** across Depths I–VIII (a mix of agile small foes and towering Heavy/Weird Anchors like the Bone Reliquary Hulk, Tesla Pylon, Glacier Mammoth, Gravity Obelisk, and Dread Eye-Colossus).
- **Interactive Full-Wheel Eye Socket Swap (`[E]`)**: When all 8 sockets are filled and a pedestal Eye won't auto-fuse, press `[E]` to pick exactly which socket to replace with live synergy impact previews while preserving the dropped Eye's Tier on the pedestal.
- **Run Autosave & Seamless Continue**: Active runs automatically save across room transitions, clears, pickups, wheel swaps, and tab close — resume cleanly from the Main Menu's **CONTINUE RUN** button.
- **Per-Beholder Hard Mode (NG+)**: Defeating Xanathos unlocks **Hard Mode (NG+)** for that specific Beholder (plus the 8th **Ascended Crown** Completion Mark), ramping enemy/boss vitality, encounter threat budgets, pack caps, and attack cadence.
- **9 Unique Game-Clear Ending Cinematics**: Every Beholder lineage earns its own handcrafted animated pixel-art victory cinematic upon defeating Xanathos — replayable anytime from the Victory Screen or Beholder Select.
- **Full-Viewport Menu Overhaul & Grimoire Bestiary**: Expanded, high-legibility full-screen layouts across Main Menu, Beholder Select, Pause, Ocular Wheel, Options, Victory/Defeat, and the Arcane Grimoire — now featuring an illustrated **BESTIARY** tab showcasing all regular foes, Hero Parties, and 8 Floor Bosses.

## Core Features
- **9 Playable Beholder Lineages**: 6 starter sovereigns (**Oculus**, **Cindermaw**, **Blind Oracle**, **Prism-Weaver**, **Pale Specter**, **Chronarch**) plus **3 quirky unlockable Beholders** (**Mimic-Maw**, **Mycelia**, and **The Unblinking**) — each with bespoke pixel art, unique Dash & Passive traits, Depth VIII Throne themes, and unique Ending Cinematics.
- **Modular 8-Slot Ocular Wheel**: Graft, fuse (Tiers I–III), rearrange, swap, and cross-link **30 Eye Stalks** and **40 Synergies**, alongside **12 swappable `[E]` Central Eye Lenses**, **18 Scrolls & Runes**, and **46 Relics**.
- **Isaac-Style Meta-Progression**: **58 Unlockable Secrets**, **8 Completion Marks per Beholder** (including Hard Mode Ascended Crown), live unlock celebration toasts, a Grimoire `SECRETS` tracker, and an optional `Sandbox: Unlock All` toggle in Options.
- **8 Procedural Depths & Bosses**: Inked Catacombs, Sunken Cisterns, Alchemist's Crucible, The Ashen Forge, Hoarfrost Sanctum, Mycelial Abyss, Astral Observatory, and Throne of the First Eye — featuring biome hazards, Pact Shrines, Gaze Challenge Arenas, 4-Hero Adventuring Parties, and 8 multi-phase Bosses.
- **12-Track Procedural Web Audio Soundtrack**: Custom multi-section dungeon-synth compositions synthesized live in the browser — audition all 12 tracks from the Main Menu's Music Studio.
- **Automated Combat & Balance Audit**: Open `/?test=audit` to run the deterministic **188-check** verification suite covering every Beholder, Dash mechanic, Minion, Encounter Director, Eye Stalk, Synergy, Lens, Scroll, Relic, Unlock, Eye Swap, Autosave, Hard Mode, and all 9 Ending Cinematics.

## Controls
- **Float / Move**: `WASD`
- **Aim & Fire**: Mouse + Left Click (or Hold) / Arrow Keys
- **Dash / Spectral Blink**: `Shift` or `C`
- **Central Eye Power**: `Space` or Right Click
- **Plant Bomb**: `Q` or `B`
- **Cast Scroll / Rune**: `F`
- **Interact / Swap Central Eye or Full-Wheel Eye / Chests / Altars**: `E`
- **Ocular Wheel (Arrange & Synergize)**: `Tab` or `I`
- **Pause / Options / Grimoire**: `Esc`

## Local Development
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
npm run preview
```
