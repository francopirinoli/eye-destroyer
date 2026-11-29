# Eye Destroyer — Pixel-Art & Visual Direction Polish Plan

> **Visual North Star:** Old-School Dark-Fantasy RPG × Dungeon Synth (evoking 1990s Amiga/DOS/SNES dungeon crawlers like *Eye of the Beholder*, *Castlevania*, *Loop Hero*, and *Skald: Against the Black Priory*)  
> **Workflow:** 4 sequential art passes—built, verified in-browser, and reviewed one phase at a time before moving on to dungeon design, balance, bosses, and audio.

---

## 0. Master Aesthetic & Pixel-Art Rules (Applied Across All 4 Phases)

1. **Unified 1:1 Pixel Density (Zero "Mixels"):**
   - Every single tile, door, prop, item, enemy, boss, tentacle, particle, and HUD frame is authored at true **1:1 native resolution** on our `640×360` pixel canvas. Bosses become true `48×48`–`64×64` hand-detailed pixel centerpieces rather than doubled `16×16` blocks.
2. **Limited, Hue-Shifted Dungeon-Synth Color Palette:**
   - Anchored by a shared deep plum-indigo ink shadow (`#0b0812`) and warm aged-parchment highlights (`#e8dcc4`).
   - Shadows shift cooler toward twilight indigo/plum; highlights shift warmer toward candle-ochre/bone.
   - Each biome's architecture lives inside a tight **6-to-8 color stone/earth ramp** so glowing Beholder eye rays, arcane enemy telegraphs, blood, gold, and pickups pop effortlessly.
3. **Ordered Bayer Dithering Over Blurry Gradients:**
   - Replace smooth translucent gradients with **stepped pixel-art Bayer 2×2 / 4×4 dithering masks** for torchlight halos, wall edge vignettes, pit depth fades, and Central Eye cones.
4. **Consistent Top-Left Candlelight & Selective Outlines:**
   - Strong `#0b0812` silhouettes on entities, pickups, and destructibles; softer mortar tones on floor cracks and non-blocking clutter.
5. **Subtle Living Atmosphere:**
   - Floating pixel dust motes, dripping cistern water, 4-frame animated sconces, and non-blocking decorative floor clutter (skulls, cobwebs, pebbles, runes) that Low Hover glides over.

### Master Biome Color Ramps

| Biome (Floor) | Architectural Ramp (Abyss → Shadow → Mid → Stone → Rim → Accent) | Torch / Magic Light |
| :--- | :--- | :--- |
| **I. The Inked Catacombs** | `#0b0812` → `#1b1724` → `#2e2938` → `#4a4352` → `#6e6473` → `#9c8f91` | Warm Tallow Amber (`#f5b642`) |
| **II. The Sunken Cisterns** | `#080c14` → `#12202e` → `#1e3747` → `#315566` → `#517a85` → `#7fa89e` | Will-o'-Wisp Green (`#5be09b`) |
| **III. Alchemist's Crucible** | `#0d0814` → `#21152b` → `#382447` → `#573963` → `#80587d` → `#b88563` | Aether Vial Cyan (`#5ce1ff`) |
| **IV. Throne of the First Eye** | `#0d060a` → `#240f17` → `#421b25` → `#692c34` → `#994945` → `#d9a44a` | Blood Brazier Crimson (`#ff4f45`) |

---

## Phase 1 — Dungeon Elements, Doors, Biomes & Environmental Details
- Pre-baked 1:1 Biome Tileset Generator (`src/art/tileset.ts`) with 6 hand-crafted `32×32` floor variants per biome, dithered wall AO, perspective ashlar masonry, wall niches/grates/pipes/carved stone eyes, and 4-frame flickering torches with Bayer-dithered light halos.
- 8 bespoke ornate archway door designs (Standard + animated iron portcullis, Gold Eye Reliquary, Lantern Shop, Horned Skull Boss Gate, subtle Secret Wall crack seam, Locked Door padlock, ornate Trapdoor, swirling Eldritch Pact Rift).
- True 1:1 rocks (3 biome-tinted variants), glinting Cracked Stash Rocks, biome-themed urns/vessels, fluted pillars with cast shadows, auto-tiled Abyssal Pits with depth masonry, recessed floor spikes, and non-blocking floor clutter + drifting dust motes.

## Phase 2 — Items, Pickups, Power-Ups & Nostalgic RPG HUD
- 16 unique `16×16` pixel-art Relic sprites (replacing the placeholder gem).
- Ornate biome/room-specific pedestals (Reliquary plinth, Shop velvet rug, Pact bleeding obsidian altar) with floating arcane spark particles.
- Animated pickups (throbbing hearts, glinting bone armor, gold teeth, gothic keys, sparkling bombs).
- Tarnished-brass / riveted-iron old-school RPG HUD borders around Central Eye, 8-Slot Ocular Wheel, Minimap, and Boss Bar, plus fixed top banner spacing.

## Phase 3 — Enemies, Bosses & Stylized Pixel Combat VFX
- 8 redesigned 1:1 multi-frame enemies (3–4 frame move/hover/attack/telegraph cycles).
- 4 towering true 1:1 pixel bosses (`48×48` to `64×64`), including Xanathos with 6 procedural boss tentacles & Phase 3 skeletal burning transformation.
- Stylized pixel projectiles, dithered beam halos, and gothic Boss Intro Splash Cards.

## Phase 4 — Beholder Hero Rework, Tentacle Proportions & Expressive Animations
- Upgrade Beholder body from `24×24` → **`32×32` sculpted 1:1 sphere** with scale plating, brow ridges, periodic eyelid blinking, firing squint, Central Eye dilation, and 4-state expressive maw.
- Tighten tentacles from `27px / 9px` down to sleeker **`16–20px` length / `5px→3px` tapered thickness** with dark scale-rings and **`8×8` recessed eye-cups**.
- Visible on-Beholder cosmetic transformations for iconic Relics (*Third-Eye Crown*, *Cursed Monocle*, *Vampiric Fangs*, *Aether Float*, *Ossified Hide*, *Bloodshot Fury*).
