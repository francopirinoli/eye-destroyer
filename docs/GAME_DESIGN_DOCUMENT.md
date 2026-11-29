# Eye Destroyer — Game Design Document (GDD)

> **Working Title:** Eye Destroyer  
> **Genre:** Top-Down Action Roguelike / Dungeon Crawler (Isaac-like)  
> **Visual Style:** Etched Dark-Fantasy Ink & Crosshatching contrasted with Emissive Arcane Glow  
> **Target Platform:** Desktop & Web (60 FPS, Mouse + Keyboard & Full Gamepad Support)  
> **Document Version:** 1.0 (Pre-Production Concept & Blueprint)

![Gameplay Visual Target Mockup](./assets/gameplay_mockup.jpg)

---

## 1. High Concept & Vision

**Eye Destroyer** is a replayable, room-by-room top-down action roguelike inspired by *The Binding of Isaac*, cast through the lens of classic dark-fantasy dungeon horror. Instead of playing a vulnerable human adventurer, **you are the dungeon's apex monster**: a paranoid, levitating **Beholder** fighting downward through shifting subterranean vaults to devour rival tyrants and reclaim the Throne of the First Eye.

Your body is your build. You begin each run as a scrappy young Beholder with **one basic eye ray** and your iconic **Central Eye** active power. Across procedurally generated floors, you discover, harvest, and graft magical eyes onto **8 living, procedurally animated tentacles**. Every stalk moves with fluid, reactive physics—trailing your momentum, curling defensively, swiveling toward threats, recoiling on fire, and linking with neighboring eyes to forge chaotic elemental synergies.

### Core Design Pillars

1. **The 8-Stalk Living Arsenal:** Rather than mutating a single tear stream, your Beholder grows into an organic multi-weapon platform. Each of your 8 tentacle slots holds a distinct Eye Ray with its own firing behavior, cadence, and silhouette—turning you from a one-eyed hatchling on Floor 1 into a writhing bullet-hell sovereign by Floor 6.
2. **Expressive Procedural Tentacles:** Tentacles are never canned sprite loops. They are driven by real-time multi-segment physics and Inverse Kinematics (IK), giving your character unmistakable personality, weight, and instant visual readability of what is aiming, charging, and firing.
3. **Synergistic Roguelike Depth:** Eye placement on your 8-slot **Ocular Wheel** creates **Adjacent Synaptic Synergies**, duplicate eyes can either stack or **Fuse** into Awakened Tiers, and dozens of passive **Ocular Grafts (Relics)** reshape rays, room hazards, and even your Beholder's anatomy.
4. **Tight Isaac-Style Room Combat:** Fast single-screen chambers (with occasional multi-screen Grand Chambers), lock-on-entry skirmishes, destructible dungeon clutter, hidden secret walls, risky Shrine Pacts, and memorable hand-crafted boss encounters.

---

## 2. Core Gameplay Loop

```mermaid
flowchart LR
    Enter["Enter Dungeon Room"] --> Lock["Doors Seal (Combat Trigger)"]
    Lock --> Fight["Float, Aim 8 Stalks & Trigger Central Eye"]
    Fight --> Clear["Room Cleared (Drops & Charge Pips)"]
    Clear --> Explore["Explore Branches: Reliquary, Shop, Secret Rooms"]
    Explore --> Graft["Socket, Rearrange, or Fuse Eyes & Relics"]
    Graft --> Boss{"Floor Boss Defeated?"}
    Boss -- No --> Enter
    Boss -- Yes --> Pact["Optional Aberration Pact & Boss Drop"]
    Pact --> Descend["Descend Trapdoor to Deeper Biome"]
    Descend --> Enter
```

### Run Pacing & Session Length
- **Target Run Length:** 25–40 minutes for a full 6-floor victory; 5–12 minutes for early failed runs.
- **Instant Restart:** Hold `R` for 1 second to immediately roll a fresh seed (essential *Isaac* feel).
- **Risk/Reward Decisions Every Floor:** Spend your lone key on the Treasure Room or the Shop? Save bombs for cracked rocks or hunt the Secret Room? Protect your Red/Blood Hearts to guarantee a post-boss Aberration Pact? Rearrange your Eye Wheel for a boss counter?

---

## 3. Controls, Movement & Combat Feel

### Movement — The Floating Tyrant
- **Controls:** `WASD` or Left Analog Stick for 360° smooth movement.
- **Hover Physics:** Responsive acceleration with light, silky levitation inertia (subtle vertical bobbing above a grounded drop-shadow). Your collision hitbox sits at the shadow footprint for crisp dodging clarity.
- **Pit & Obstacle Interaction (Design Choice):**
  - *Recommended Default ("Low Hover"):* You glide smoothly over floor cracks, shallow bone debris, and low floor ooze without slowing down, while tall stone pillars/rocks block movement and **Abyssal Pits** emit downward void-drafts that block crossing until you acquire a *True Levitation* relic (preserving classic Isaac room geometry and pit tactics).
  - *Alternative ("Innate Flight"):* Beholders fly over pits from Floor 1, shifting obstacle design primarily to tall pillars, iron ward-grates, and anti-flight obelisks. *(Highlighted in Open Questions for confirmation.)*

### Aiming & The "Ocular Volley" System
- **Dual Aim Support:**
  - **Mouse 360° Twin-Stick Aim (Primary):** Stalks smoothly swivel toward the cursor angle, maximizing the expressive tentacle feel.
  - **4-Way / 8-Way Arrow Keys (Classic Isaac Mode):** Instant directional snapping for players who prefer pure keyboard play.
  - **Gamepad Twin-Stick:** Right stick aims continuously; right trigger fires.
- **How 8 Eyes Fire Without Becoming Visual Chaos:**
  - Holding **Fire** (`Left Click` / Arrow Keys / `RT`) engages all equipped stalks simultaneously, each governed by its **own independent cooldown cadence** and firing rhythm (e.g., fast amber bolts peppering continuously while a heavy void beam charges every 2.2s and an acid lob arcs every 1.4s).
  - **Natural Convergence & Sweep:** Each stalk has an organic turn-rate. Holding your aim steady on one target pulls front and mid stalks into a tight high-DPS focus cone; sweeping your aim quickly fans your stalks across multiple enemies.
  - **Autonomous Flank Stalks:** Certain eye types (like *Hive Lens*, *Dread Ocular*, or *Chronos Dial*) and rear-slot eyes can **auto-track nearby flankers** within their natural hemisphere while your front eyes obey your manual aim—capturing the classic D&D Beholder's 360° paranoid vigilance.

### The Central Eye (Active Power)
- **Trigger:** `Space` / `Right Click` / `LB`.
- **Charge Economy:** Uses a pip-based **Ocular Charge Bar** (2 to 6 pips depending on equipped Central Lens). Each cleared combat room grants `+1 pip`, and dealing sustained damage in long Boss rooms fills partial pips via glowing **Gaze Motes**, ensuring the Central Eye stays usable multiple times during multi-phase boss fights.
- **Starting Active — *Antimagic Cone* (3 Pips):**
  - The Beholder's massive central eye snaps wide open, projecting a shimmering pale-gold cone (`55°` arc, medium-long range) for **3.5 seconds** aligned to your aim.
  - **Effects:** Immediately **vaporizes enemy magical projectiles** inside the cone, strips enemy arcane shields/invulnerability, silences cultist casters, and inflicts *Nullified* (`+25%` damage taken).
  - **Gaze-Blink Finisher:** When the cone ends (or if tapped early to cancel), the central eye blinks shut with a crisp kinetic pulse that pushes nearby foes back. Your own eye stalks bend naturally along the outer edges of the cone so you never feel penalized for activating it.

---

## 4. The 8-Eye System, Wheel Tactics & Synergies

![Beholder 8 Eye Stalks & Central Cone Concept](./assets/beholder_eyes_concept.jpg)

### The 8-Slot Ocular Wheel
Your Beholder has **8 physical tentacle sockets** arranged in a ring around its body (displayed persistently in the bottom-left HUD wheel):
- **Slots 1 & 2 (Front Crown — Left & Right):** Tightest forward convergence; highest accuracy along your aim line. Ideal for precision beams and high-DPS projectiles.
- **Slots 3 & 4 (Upper Flanks):** Wide-angle flanking arcs; ideal for arcing lobs, chain lightning, and ricochet rays.
- **Slots 5 & 6 (Lower Flanks):** Broad sweeping coverage; ideal for crowd-control waves (Fear, Charm, Frost, Telekinesis).
- **Slots 7 & 8 (Rear Guard):** Can swing forward slowly OR automatically lock onto enemies sneaking behind you. Ideal for defensive/utility/summon eyes (*Hive Lens*, *Chronos Dial*, *Leech Cornea*).

Between combat (press `Tab` / `E` to open the quick-graft wheel), you can **drag-and-drop equipped eyes between sockets** to optimize firing angles AND activate **Adjacent Synaptic Synergies**.

### Adjacent Synaptic Synergies (Slot-Adjacency Combos)
Placing two compatible eyes **next to each other** on the 8-slot wheel creates a glowing neural arc between them, unlocking hybrid effects whenever both are active:

| Adjacent Eye Pair | Synergy Name | Combined Gameplay Effect |
| :--- | :--- | :--- |
| **Cinder Slit** + **Rime Iris** | *Thermal Shock* | Hitting a Chilled/Frozen target with Fire triggers a scalding steam detonation dealing heavy AoE burst damage. |
| **Bile Gland** + **Tempest Pupil** | *Electrolytic Melt* | Lightning arcs jump across emerald acid pools on the floor, electrifying every enemy standing in corrosive sludge. |
| **Void Spiral** + **Sovereign Gilt** | *Singularity Beam* | Telekinetic pull draws nearby enemies directly into the Disintegration beam's piercing axis. |
| **Cinder Slit** + **Bile Gland** | *Alchemical Napalm* | Fire rays ignite acid puddles into roaring emerald-orange flame patches that burn for double duration. |
| **Ossuary Eye** + **Sovereign Gilt** | *Sculptor's Shatter* | Shoving a Petrified enemy into a wall instantly shatters them into piercing bone shrapnel projectiles. |
| **Enthrallment Eye** + **Hive Lens** | *Brood Tyranny* | Charmed enemies spawn exploding mini-Gazer eyeballs when they attack or die. |
| **Mirror Facet** + **Amber Optic** | *Prismatic Volley* | Amber bolts gain wall-ricochet and split into twin refracted beams on their first bounce. |
| **Leech Cornea** + **Eclipse Eye** | *Soul Siphon* | Enemies cursed by Eclipse drop bonus Blood Motes, doubling the Leech Eye's healing cadence. |

### Duplicate Eyes & Eye Fusion
Finding a duplicate of an eye you already own presents a tactical choice on pickup:
1. **Socket into an Empty Stalk:** Equip a second copy to double its fire coverage and link it with new neighbors.
2. **Fuse into Existing Stalk (Tier I → Tier II → Tier III Awakened):** Merge the duplicate directly into your existing stalk to evolve its form and power (e.g., *Cinder Slit I* → *Hellfire Slit II* [wider beam + ignites ground] → *Solar Flare III* [leaves exploding cinder orbs]).

### Eye Ray Roster (Launch & Expanded Pool)

| # | Eye Name | Archetype | Visual Stalk Signature | Combat Mechanics & Status |
| :---: | :--- | :--- | :--- | :--- |
| 1 | **Amber Optic** *(Starter)* | Bolt Projectile | Classic golden-amber orb with dark round pupil | Fast, crisp eldritch bolt with solid knockback; universal synergy conductor. |
| 2 | **Cinder Slit** | Continuous Beam | Glowing crimson vertical volcanic slit shedding embers | Sustained mid-range scorch beam; stacks *Ignite* DoT and burns webs/oil. |
| 3 | **Rime Iris** | Shatter Projectile | Pale crystalline cyan eye ringed with tiny frost-icicles | Fires jagged ice spears that splinter on hit; applies *Chill* and freezes low-HP foes. |
| 4 | **Bile Gland** | Arcing Lob / Zone | Bubbling toxic emerald eye dripping slime | Lobs globules over low rocks that burst into corrosive armor-melting pools. |
| 5 | **Tempest Pupil** | Instant Chain Arc | Crackling electric-blue storm orb with arc sparks | Hitscan lightning bolt that jumps to 3 nearby targets; bonus damage on wet/acid foes. |
| 6 | **Void Spiral** | Charged Pierce Beam | Swirling deep-violet vortex with no sclera | Charges 0.7s then fires a piercing violet beam that destroys rocks/urns and disintegrates low-HP enemies to ash. |
| 7 | **Ossuary Eye** | Status Pulse Beam | Cracked bone-white dead eye with hairline veins | Pulses necrotic gray light filling a *Calcify* meter; at 100%, enemy turns into fragile stone. |
| 8 | **Sovereign Gilt** | Telekinetic Wave | Luminous pale-gold concentric iris | Blasts foes backward into walls/spikes for heavy wall-slam damage; can hurl live bombs and loose stones. |
| 9 | **Enthrallment Eye** | Hypnotic Ring | Swirled magenta-gold mesmerizing pupil | Expanding psychic ring that *Charms* enemies into fighting their own allies for 4s. |
| 10 | **Dread Ocular** | Cone Shockwave | Bloodshot terrified wide-open eye | Screaming panic wave forcing enemies to flee while exposing them to +30% crit damage. |
| 11 | **Leech Cornea** | Drain Tether | Wet crimson fleshy eye with tiny fang-lids | Latches onto nearest enemy for steady drain; every 12 kills restores half a Blood Heart. |
| 12 | **Hive Lens** | Auto-Summoner | Compound insectoid amber-green cluster eye | Releases tiny winged *Gazer* eyeballs that seek out foes independently and burst on contact. |
| 13 | **Mirror Facet** | Ricochet Laser | Geometric faceted silver-white prism eye | Rapid laser darts that bounce 4× off room walls, gaining +25% damage per bounce. |
| 14 | **Eclipse Eye** | Gravity Orb | Pitch-black eclipsed pupil with burning halo | Fires slow, huge ink-void orbs that damage nearby foes and shrink incoming enemy bullets. |
| 15 | **Chronos Dial** | Utility / Stasis | Clockwork brass-ringed iris | Fires a zone bubble that slows enemies and enemy projectiles by 70% inside it for 3s. |

### Swappable Central Eye Lenses (Active Powers)
Found in Shrines, Secret Reliquaries, and Boss Altars (replaces your active Central Eye, just like Isaac's Active Items):

| Central Lens | Charge | Active Behavior |
| :--- | :---: | :--- |
| **Antimagic Cone** *(Starter)* | 3 Pips | 3.5s shimmering gold cone; erases enemy bullets, breaks shields, silences casters. |
| **Gorgon's Stare** | 4 Pips | Wide instant flash turning all non-boss enemies in the cone to stone statues. |
| **Prism Overdrive** | 5 Pips | All 8 tentacles lock forward, fusing every equipped Eye Ray into one mega-beam for 2.5s. |
| **Tyrant's Dominion** | 4 Pips | Permanently charms the weakest enemy in the cone as a floor companion; briefly charms elites. |
| **Abyssal Maw** | 2 Pips | Central eye + giant jaw open into a suction cone, inhaling loose pickups, bombs, and weakened enemies to crunch them for temporary Bone Armor. |
| **Astral Blink** | 2 Pips | Instant short-range phase teleport (passing through walls/bullets) leaving a decoy Phantom Eye that taunts and detonates. |

---

## 5. Procedural Tentacle Animation & Rig Architecture

The Beholder's tentacles are the centerpiece of *Eye Destroyer*'s visual identity and tactile feel. Rather than animating fixed sprites, every stalk is simulated in real time at 60 FPS:

```mermaid
flowchart LR
    Body["Beholder Body Position & Velocity"] --> Anchor["8 Socket Anchors (Rim + Bobbing)"]
    Noise["Perlin / Multi-Sine Idle Writhe"] --> Solver["6-to-8 Node Chain Solver (Verlet + IK)"]
    Anchor --> Solver
    Aim["Aim Vector / Auto-Track Target"] --> Solver
    Fire["Fire Event (Telegraph + Recoil Wave)"] --> Solver
    Solver --> Spline["Smooth Tapered Bezier Ribbon"]
    Spline --> Render["Crosshatch Ink Tube + Eye Cup + Directional Pupil + Emissive Glow"]
```

### Technical Feel Details
1. **Living Chains (6–8 Segments per Stalk):** Each stalk maintains segment length constraints while blending three forces:
   - *Organic Sway:* Unique phase-offset sine waves so no two tentacles ever move identically.
   - *Velocity Drag:* Sudden movement whips the stalks behind your body with spring-damped recovery.
   - *Aiming Curvature:* Active stalks curve gracefully outward from the body rim before turning their eye-cup cleanly toward their target (avoiding unnatural stiff straight lines or self-crossing knots).
2. **Directional Eye-Tracking:** Each stalk's terminal eyeball contains an independent iris/pupil layer that physically slides inside the sclera to glare directly at whatever enemy or cursor position it is targeting.
3. **Telegraph & Recoil Wave:** Heavy eyes (*Void Spiral*, *Ossuary Eye*) dilate their pupils and shiver briefly right before firing, then send a visible whip-like recoil wave down the tentacle nodes upon discharge.
4. **Empty Stalk Buds:** Unfilled slots appear as small, twitching vestigial flesh buds around the Beholder's rim. Picking up a new eye plays a juicy 0.4s **Graft Animation** where the bud erupts outward into a full writhing tentacle with ink splatters and an eye-opening blink.

---

## 6. Visual Direction, Audio & UI/HUD

### Art Direction — "Etched Ink & Eldritch Glow"

![Original Beholder Visual Reference](./assets/beholder_reference.jpg)

- **Linework & Palette Philosophy:** Inspired directly by classic hand-inked fantasy woodcuts and pen-and-ink RPG bestiaries. Environments use desaturated, richly crosshatched slate blues, weathered parchment grays, warm ochre torchlight, and deep charcoal ink shadows.
- **Gameplay Readability via Color Contrast:** By keeping stone walls, floors, and props in moody low-saturation ink tones, **high-contrast emissive colors** are strictly reserved for combat-critical elements:
  - Player Eye Rays & Emissive Pupils (vivid amber, crimson, icy cyan, emerald, violet, electric blue)
  - Enemy Attack Telegraphs & Incoming Bullets (bright arterial red / cursed magenta cores with crisp white centers)
  - Pickups & Interactive Altars (warm gold glints and ethereal blue glows)
- **Tactile Polish & Juice:**
  - Subtle **ink-boil outline wobble** (2-frame hand-drawn feel on key entities & UI frames).
  - Persistent **room battle scars**: scorch marks from Cinder beams, cracked stone craters from bombs, dried ink/ichor splatters from slain monsters, and shattered bone dust remain on the floor when you revisit a room.
  - Micro **hit-stop** (20–45ms freeze on heavy kills/petrify shatters), directional screen shake, and woodcut-parchment **Boss Intro Splash Cards** when entering a Boss Chamber.

### Audio Direction
- **Distinct Ocular Soundscape:** Every Eye Ray carries an unmistakable acoustic signature (glassy crystalline chimes for Frost, wet bubbling hiss for Acid, resonant sub-bass hum for Disintegration, whip-crack snap for Lightning) mixed cleanly with dynamic polyphony limiting so 8 firing eyes sound empowering rather than muddy.
- **Organic Foley:** Soft leathery stalk swishes, wet eyelid blinks when triggering the Central Eye, heavy stone door slams on room lock/unlock, and satisfying ceramic crashes when shattering urns.
- **Adaptive Dungeon Music:** Dark chamber-fantasy instrumentation—plucked harpsichord, bowed low cello drones, eerie woodwinds, and tribal frame-drums—with a **Calm Exploration stem** and an **Intense Combat stem** that crossfade seamlessly as room doors seal and reopen.

### HUD & Diegetic Interface
- **Top-Left:** Central Eye icon with radial charge pips + Health Bar (**Blood Hearts** [red], **Astral Hearts** [cyan shields], **Bone Carapace** [ivory armor plates]).
- **Bottom-Left:** **The 8-Slot Ocular Wheel**—live radial diagram matching your physical stalks, showing per-eye cooldown sweeps, Tier stars, and pulsing golden lines connecting active Adjacent Synergies.
- **Top-Right:** Classic Isaac-style **Grid Minimap** (discovered, visited, unvisited adjacent, plus icons for Reliquary, Shop, Boss, Shrine, Secret).
- **Bottom-Right:** Currency & Consumables (Gold Teeth, Skeleton Keys, Alchemical Bombs, Held Scroll/Rune) + optional toggleable **Mini Stat Panel** (Damage, Blink Rate, Speed, Range, Luck).
- **Diegetic Floor Markings:** Just like *The Binding of Isaac*, the Floor 1 Start Room etches crisp chalk/ink control glyphs directly onto the stone floor tiles—no intrusive tutorial popups.

---

## 7. Dungeon Generation, Rooms & Biome Descent

### Isaac-Style Procedural Floor Algorithm
Each floor generates on an `11×11` logical grid centered at `(5,5)` using a constrained breadth-first expansion:
- **Room Count Scaling:** `N = 7 + (Floor × 2) + rand(0, 2)` rooms per floor.
- **Branching Discipline:** Candidate cells with `≥ 2` already-occupied orthogonal neighbors are rejected (preventing dull solid blocks and ensuring distinct dead-end wings for special rooms).
- **Room Sizes:** Standard single-screen `13×7` interior playable tile grid (matching Isaac's iconic tight pacing), plus occasional **2×1 Corridors**, **2×2 Grand Chambers**, and **L-Shaped Vaults** on deeper floors.

```mermaid
graph TD
    Start["Start Room (5,5)"] --- C1["Combat Room"]
    Start --- C2["Combat Room"]
    C1 --- Shop["Blind Peddler (Shop)"]
    C1 --- C3["2x1 Corridor"]
    C2 --- Reliq["Ocular Reliquary (Treasure)"]
    C2 --- C4["Combat Room"]
    C3 --- Secret["Secret Room (Cracked Wall)"]
    C4 --- C5["Elite Chamber"]
    C5 --- Boss["Boss Chamber (Farthest Dead-End)"]
    Boss -. "No Red-Heart Damage" .-> Pact["Shrine of the Eldritch Pact"]
```

### Special Room Types
| Room Type | Entrance Visual | Purpose & Risk/Reward |
| :--- | :--- | :--- |
| **Ocular Reliquary (Treasure)** | Gold-inlaid wide-eye archway (Free on Floor 1; 1 Key on Floors 2+) | Guarantees a new **Eye Ray** or **Passive Ocular Graft** on a stone pedestal. |
| **The Blind Peddler (Shop)** | Wood-and-lantern iron door (1 Key) | Spend **Gold Teeth** on Hearts, Keys, Bombs, Scrolls, Passive Relics, and a Mystery Eye Jar. |
| **Boss Chamber** | Horned skull & crown archway | Floor climax encounter. Drops a **Boss Stat Upgrade**, Eye Essence, and unlocks the descending trapdoor. |
| **Shrine of the Eldritch Pact** | Bleeding violet rift (spawns post-Boss if you avoided Blood Heart damage) | Trade **Max Blood Heart Containers** for ultra-potent **Corrupted Eyes** (*Void Spiral*, *Leech Cornea*, *Eclipse Eye*) or game-breaking Eldritch Relics. |
| **Secret & Super Secret Rooms** | Hidden behind subtly cracked walls (blast with Bomb or *Void Spiral*) | Stashes of Teeth, Reroll Altars, rare Bone Chests, or an extra Eye Pedestal. |
| **Altar of Grafting** | Runic stone archway (chance per floor) | Pay Teeth to **Fuse** an eye early, **Reroll** an unwanted eye, or sacrifice a spare eye for a permanent stat boost. |
| **Gaze Arena (Challenge Room)** | Crossed-halberd spiked gate | Free chest inside triggers a 3-wave ambush; surviving yields high-tier loot and Fusion Crystals. |

### The 6-Floor Subterranean Descent

| Floor | Biome Name | Visual Palette & Hazards | Signature Enemies | Floor Bosses (2–3 Pool per Floor) |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **The Inked Catacombs** | Sepia flagstones, bone piles, cobwebs, urns, shallow pits | Skeletal Crawlers, Hooded Cultists, Acid Slimes, Bat Swarms | **The Ossuary Warden**, **Bloat-Slime Matriarch**, **The Pale Hound** |
| **2** | **The Sunken Cisterns** | Wet slate-blue stone, flooded trenches (conduct lightning!), spore caps | Myconid Brutes, Leech Spitters, Drowned Acolytes, Bone Frogs | **Spore-Crown Myconid**, **The Drowned Bell-Ringer**, **Cistern Hydra** |
| **3** | **The Alchemist's Crucible** | Stitched masonry, copper pipes, glass vats, explosive alchemical barrels | Homunculi, Vivisectors, Mirror-Shield Knights, Stray Gazers | **Grand Vivisector Malakor**, **The Stitched Colossus**, **Prism Sentinel** |
| **4** | **The Obsidian Sanctum** | Deep charcoal basalt, glowing magma cracks, laser obelisks | Cinder Zealots, Void Warlocks, Floating Screaming Skulls, Gargoyles | **Arch-Inquisitor Vael**, **The Cinder Seraph**, **Twin Wardens of Silence** |
| **5** | **The Dreaming Vault** | Warped Escher stonework, floating eyes in walls, astral void pits | Rival Spectators, Mind-Weavers, Mimic Chests, Ink Phantasms | **The Pale Spectator**, **The Dream-Eater**, **Choir of Blinking Stars** |
| **6** | **Throne of the First Eye** | Grand circular ceremonial temple ringed by ancient petrified Beholders | Elite Royal Guard & Aberrant Champions | **Xanathos, The Undying Tyrant** *(3-Phase Elder Death Tyrant who counters and remixes your own Eye Rays)* |

**Post-Victory Endgame Unlock:** Defeating *Xanathos* unlocks **Floor 7: The Blind Void**, a chaotic optional bonus floor featuring corrupted remix bosses and the true secret final boss (*The Unblinking One*), giving veteran players a *Chest / Dark Room* endgame chase.

---

## 8. Enemies, Bosses & Combat Readability

### Enemy Archetypes
To make the 8-stalk arsenal shine, enemies are designed around clear roles that reward positioning, target prioritization, and Central Eye timing:
- **Swarmers (Skeletal Crawlers, Bat Clusters):** Low HP, rush your position; reward frost splinters, acid pools, and flanking stalks.
- **Artillery & Casters (Hooded Cultists, Void Warlocks):** Telegraph glowing rune circles before firing aimed spreads or homing magic bolts—prime targets for your **Antimagic Cone**.
- **Shielded / Armored Foes (Mirror-Shield Knights, Gargoyles):** Block frontal bolts; reward flanking stalks, acid armor-melt, telekinetic wall-slams, or Antimagic shield-stripping.
- **Hazard Creators (Bloat-Slimes, Spore Brutes):** Leave puddles, toxic clouds, or split on death.
- **Rival Beholder-Kin (Gazers, Spectators — Deeper Floors):** Fast, floating mid-bosses that fire their own colored eye beams, creating thrilling laser duels across the chamber.

### Boss Design Philosophy
Every floor boss features:
- **2 to 3 distinct, telegraphed phases** with unmistakable audio + visual windups.
- **Beholder-Specific Counterplay:** Attacks that specifically reward using your Central Eye (e.g., an expanding ring of arcane orbs you can carve a safe tunnel through with your *Antimagic Cone*, or destructible ritual pylons you can slice down with *Void Spiral*).
- **Example Final Boss — *Xanathos, The Undying Tyrant*:**
  - *Phase 1 (The Sovereign):* Rotates 4 massive burning/freezing sweeping beams across the arena while summoning floating Skull Turrets.
  - *Phase 2 (The Mimic):* Reads two random eyes from your own Ocular Wheel and unleashes empowered Tyrant versions back at you.
  - *Phase 3 (The Death Tyrant):* Flesh burns away revealing an ink-etched floating skull ringed by spectral ghost-eyes; rapid bullet-hell waves interspersed with a glowing vulnerable central iris.

---

## 9. Items, Passive Relics, Consumables & Unlockables

### Core Stat System
| Stat | Effect | Visual Feedback on Beholder |
| :--- | :--- | :--- |
| **Vitality** | Blood Hearts (refillable) + Astral Hearts (shield) + Bone Carapace (shatter armor) | Wounded Beholder develops cracked bloodshot veins in the central sclera. |
| **Ocular Power** | Base damage multiplier across all 8 stalks | Rays grow thicker, brighter, and cast stronger recoil sparks. |
| **Blink Rate** | Cooldown reduction / fire cadence across all eyes | Stalks twitch faster and fire in brisker rhythms. |
| **Gaze Reach** | Beam length & projectile lifetime | Beams stretch cleanly across entire rooms. |
| **Drift Speed** | Floating movement speed | Faster stalk trailing drag and subtle wind-ink streaks. |
| **Paranoia (Luck)** | Room-clear drop chance, chest quality, critical *Death Glare* proc rate | Central pupil subtly dilates/tracks hidden cracks near secret walls. |

### Passive Relics ("Ocular Grafts & Mutagens") — Sample Roster
True to *The Binding of Isaac*, passive items visibly transform your Beholder sprite and stack in wild, run-breaking ways:
- **Split Cornea:** All projectile eyes fire 2 angled bolts (`-15%` Blink Rate).
- **Cataract Veil:** Rays leave lingering blinding ink mist that slows enemies passing through.
- **Polyp Stalk:** Grows a **9th Phantom Tentacle** that copies a random equipped eye each room.
- **Bloodshot Fury:** Every missing Blood Heart increases Blink Rate by `+18%` and turns your sclera crimson.
- **Paranoid Reflex:** Taking damage immediately fires a 360° panic burst from all equipped stalks.
- **Vampiric Fangs:** Your gaping central maw snaps forward to chomp enemies who enter melee range, occasionally healing half a Blood Heart.
- **Bouncing Vitreous:** All projectile rays gain `+2` wall bounces.
- **Homing Iris:** Non-beam projectiles curve gently toward enemies.
- **Third-Eye Crown:** Central Eye holds an extra charge pip and widens its cone by `30%`.
- **Glass Lens:** `+50%` ray size and `+35%` Ocular Power, at the cost of `-15%` Blink Rate.
- **Inkwell Gland:** Slain enemies burst into ink splashes that briefly blind and damage adjacent foes.
- **Aether Float:** Grants **True Levitation** over Abyssal Pits and floor spikes + `+15%` Drift Speed.
- **Twin-Linked Nerve:** Adjacent Synergy effects trigger at `+50%` potency.
- **Cursed Monocle:** Massive `+60%` Ocular Power, but incoming hits deal double damage to Blood Hearts.

### Consumables & One-Shot Scrolls (Tarot Equivalents)
- **Gold Teeth** (Shop & Altar currency), **Skeleton Keys** (Locked Doors & Golden Chests), **Alchemical Bombs** (Blast cracked rocks, Secret Walls, and Bosses — can be shoved with Telekinesis).
- **Scrolls & Runes:**
  - *Scroll of the All-Seeing:* Reveals the entire floor map including Secret Rooms.
  - *Scroll of Metamorphosis:* Rerolls all item pedestals and pickups in the current room.
  - *Scroll of Blinking:* Teleports you directly to the Boss or Reliquary room.
  - *Scroll of Stone:* Instantly petrifies all minor enemies in the room for 4 seconds.
  - *Scroll of the Pack:* Spawns 5 friendly swarming Gazer hatchlings for the room.

### Playable Beholder Variants (Unlockable Characters)
| Character | Starting Kit | Unique Twist / Playstyle |
| :--- | :--- | :--- |
| **Oculus** *(Unlocked)* | 3 Blood Hearts, *Amber Optic*, *Antimagic Cone* | Balanced classic tyrant; reliable all-rounder. |
| **Cindermaw** | 2 Blood + 1 Bone, *Cinder Slit*, 3 Bombs | Immune to fire/explosions; faster Drift Speed; high-aggression melee/beam brawler. |
| **The Blind Oracle** | 2 Astral Hearts, *Sovereign Gilt* + *Hive Lens*, *Third-Eye Crown* | Blind central eye cannot use manual aim accurately—relies on autonomous flanking stalks, telekinesis, and rapid Central Eye bursts. |
| **Graft-Fiend** | 3 Blood Hearts, **3 Random Eyes** | Starts overpowered, but equipped eyes are **permanently fused in place** (cannot rearrange or drop); thrives on chaotic builds. |
| **The Pale Specter** | 0 Blood Hearts, 1× per-room *Astral Mantle*, *Void Spiral* | True flight + spectral piercing; dies in 2 hits per room—the ultimate mastery challenge. |

### Replayability & Meta-Progression
- **Milestone Unlocks (Isaac-Style):** Beating bosses with different Beholder variants, discovering synergies, or surviving Pact runs unlocks new rare Eyes, Central Lenses, and Passive Grafts into future run loot pools.
- **Shareable Run Seeds:** Every run displays an 8-character seed (`EYE-7M2Q`) so players can replay or share crazy builds.
- **Floor Curses:** Rare atmospheric modifiers (*Curse of the Blindfolded* hides map; *Curse of Labyrinth* fuses two floors into one XL double-boss dungeon; *Curse of Greed* turns rocks into trapped Gold Teeth).
- **The Grimoire Bestiary:** Persistent in-game illustrated compendium tracking every encountered monster, discovered Eye Synergy, item, and boss win-rate.

---

## 10. Technical Architecture & Implementation Plan

### Recommended Tech Stack
Based on your local environment (Node.js/npm and Python 3.11 installed) and the visual demands of real-time procedural Bezier tentacles + dynamic 2D ink/glow shaders:

| Stack Option | Pros for *Eye Destroyer* | Considerations |
| :--- | :--- | :--- |
| **TypeScript + Vite + HTML5 Canvas 2D / PixiJS (WebGL)** *(Recommended)* | Runs immediately with installed Node/npm; butter-smooth 60 FPS procedural IK tentacles; native WebGL glow/bloom & ink-boil shaders; Web Audio API dynamic stems; instant playtesting in browser; trivially wrappable as a Steam/Desktop app via Electron or Tauri later. | Need to keep our own lightweight ECS/game loop clean and modular (very straightforward in TypeScript). |
| **Godot 4 (GDScript)** | Built-in 2D lighting, `Line2D` procedural tentacles, visual room editor, native Windows `.exe` export. | Requires installing Godot 4 editor locally first. |
| **Python + Pygame-CE** | Runs locally right away with Python 3.11. | Harder to achieve lush real-time additive glow/bloom shaders and easy web/desktop sharing compared to TypeScript + WebGL. |

### Modular Code Architecture (Data-Driven Design)
To ensure adding a 16th Eye Ray, 40th Passive Relic, or 80th Room Layout requires **zero engine rewrites**, the codebase is structured around clean decoupled modules:
- `src/engine/` — Fixed-timestep 60Hz simulation loop, deterministic seeded PRNG, input manager (Mouse+KB / Arrow Keys / Gamepad), camera & screen shake, spatial collision grid, particle & lighting renderer.
- `src/beholder/` — Floating controller, **TentacleChain IK/Verlet solver**, procedural Bezier ink-stalk renderer, 8-slot **OcularWheel** manager, Synergy adjacency evaluator, Central Eye cone & lens state machine.
- `src/content/eyes/` — Declarative definitions & firing behaviors for all Eye Rays (bolt, continuous beam, chain arc, lobbed pool, charge-pierce, summon) + Tier II/III fusion evolutions.
- `src/content/relics/` — Hook-based Passive Modifier pipeline (`onFire`, `onHit`, `onKill`, `onTakeDamage`, `onRoomClear`, `statModifiers`) so relics compose effortlessly without spaghetti conditionals.
- `src/dungeon/` — Seeded BFS Floor Generator, handcrafted JSON room templates (13×7 + multi-room grids), door transitions, obstacle/destructible state, persistent floor decals.
- `src/entities/` — Enemy AI state machines, telegraph renderers, multi-phase Boss controllers, pickups & shop/pedestal interactions.
- `src/ui/` — Hand-inked HUD renderer (Hearts, 8-Slot Wheel, Minimap, Drag-and-Drop Graft Overlay, Boss Splash Cards, Grimoire).
- `src/audio/` — Procedural + layered Web Audio synthesizer and adaptive music stem switcher.

### Phased Development Roadmap

| Milestone | Scope & Playable Deliverable |
| :--- | :--- |
| **M1 — The Living Beholder Sandbox** | Single inked dungeon room, floating movement, 8-node procedural IK/Verlet tentacles with eye-tracking & recoil, Starter *Amber Optic*, *Antimagic Cone* active, test dummies, hit-stop & ink particles. |
| **M2 — Procedural Dungeon & Room Loop** | Seeded Isaac-style floor generator, smooth room transitions, sealing doors, rocks/pits/urns, bombs & keys, minimap, persistent floor battle scars, start-room floor glyphs. |
| **M3 — The 8-Eye Arsenal & Synergy Wheel** | First **8 distinct Eye Rays** (*Amber, Cinder, Rime, Bile, Tempest, Void, Ossuary, Sovereign*), pickup pedestals, interactive 8-slot Ocular Wheel HUD with drag-to-swap, Adjacent Synergy links, Eye Fusion, and 3 Central Eye Lenses. |
| **M4 — Enemies, Relics & First Full Biome** | 10+ enemy types, 15+ Passive Ocular Grafts, Blind Peddler Shop, Secret Rooms, Shrine of the Eldritch Pact, and 2 Floor 1–2 Bosses with woodcut intro banners. |
| **M5 — Multi-Floor Descent & Replayability** | Floors 3–6 biomes & palettes, expanded Eye/Relic pool, Final Boss (*Xanathos, The Undying Tyrant*), Unlockable Beholder Variants, Seeded Runs, Grimoire Codex, and adaptive audio. |
| **M6 — Visual Polish, Shaders & Balance** | Ink-boil outline pass, dynamic torchlight & additive ray bloom, full gamepad polish, balance tuning, and desktop packaging. |

---

## 11. Locked-In Production Decisions

- **Tech Stack:** TypeScript + Vite + HTML5 Canvas (crisp `640×360` pixel-art buffer with procedural pixel-snapped tentacles, additive particle/beam effects, and Web Audio procedural SFX).
- **Pit & Hover Behavior:** **Low Hover** — smooth gliding hover that ignores minor floor clutter, while rocks/pillars and Abyssal Pits block crossing until *Aether Float* (True Levitation) is obtained.
- **Aiming Feel:** **Mouse 360° Twin-Stick Aim** as primary control scheme (with Arrow-Key 8-way fallback).
- **Art Style:** **Rich Dark-Fantasy Pixel Art** — crisp multi-frame pixel sprites for the Beholder, enemies, bosses, tiles, props, and animated pixel VFX/particles for agile iteration and snappy animation readability.
