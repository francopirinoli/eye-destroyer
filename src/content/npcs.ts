import { BeholderVariantId, NpcId } from '../game/types';

export interface UnderdarkNpcDef {
  id: NpcId;
  name: string;
  shortName: string;
  title: string;
  species: string;
  accentColor: string;
  greetingBubble: string;
  /** Default room banter lines cycled on conversation */
  banterLines: string[];
  /** Personalized 1-line greeting/jab for each of the 9 playable Beholders */
  variantLines: Record<BeholderVariantId, string>;
  /** Tactical hints & Black Loch flavor tied to the current Hanging Spire tier (1..8) */
  tierHints: Record<number, string>;
}

export const UNDERDARK_NPCS: Record<NpcId, UnderdarkNpcDef> = {
  morgath: {
    id: 'morgath',
    name: 'MORGATH IRON-BEARD',
    shortName: 'MORGATH',
    title: 'Duergar Black-Market Smuggler',
    species: 'DUERGAR',
    accentColor: '#7cd9eb',
    greetingBubble: 'TEETH UP FRONT!',
    banterLines: [
      'Everything here fell off a barge in Black Loch. Do not ask whose barge. Gold Teeth only, no IOUs.',
      'Ever since Xanathos seized the Hanging Spire summit, his customs tax doubled. Bastard charges by the eyeball!',
      'Surface heroes keep wandering down from the Guild of the Severed Eye. Terrible tippers. Great boots, though.',
      'My grandfather forged chains for the Stalactite Docks before the deep-slimes ate the winch. Good stone, terrible humidity.',
      'You want an artifact? Pay the Teeth. You want charity? Float down into the loch and ask an aboleth.',
    ],
    variantLines: {
      oculus: 'Ah, the old Crowned Sovereign! Look at you, down to a single stalk. Buy something before I weep.',
      cindermaw: 'Keep that magma drool off my display rug, Cindermaw! My insurance does not cover volcanic saliva.',
      oracle: 'No blinking, no bargaining, eh Oracle? Your broodlings tried to pickpocket my beard-rings last Tuesday.',
      prism_weaver: 'Careful where you bounce those prism rays, weaver—one ricochet and you owe me forty Teeth for that sconce.',
      specter: 'A Pale Specter browsing my stall? Lovely. Tell your skeleton boys not to lean on the merchandise.',
      chronarch: 'Do NOT rewind time after paying me, Chronarch. I count every tooth twice and bite every coin.',
      mimic_maw: 'Hold it right there, Mimic-Maw! Those display pedestals are oak, not snacks. Hands—er, stalks—off!',
      mycelia: 'Your spores are already sprouting on my boots, Mycelia. Buy a scroll and stop composting my floorboards.',
      unblinking: 'Seven blazes, the Ophanim Wheel itself! Put a veil over half those eyes—you are blinding my lantern.',
    },
    tierHints: {
      1: 'Tip on the house: the Ossuary Warden raises a nasty Bone Bulwark. Bait his charge into a wall or sarcophagus to crack him wide open.',
      2: 'The Bloat-Slime Matriarch wraps herself in Ooze Carapace when she splits. Pop BOTH little Oozelings before they merge back!',
      3: 'Malakor hides behind an Aether Ward wired to his Brass Drone. Smash the Drone—or break an Alchemy Flask beside him—to fry his shield.',
      4: 'Ignis-Kar clamps his furnace shut while swinging those censers. Survive the spin and blast his white-hot Exhaust Vents!',
      5: 'Velora reflects bolts while her Frost Mirrors float. Shatter every last Mirror to snap her Refraction Veil in half.',
      6: 'Xylos hides inside Ironbark Shell while his Spore Stalks drink from the floor. Cut the Stalks or scorch his roots with fire!',
      7: 'Astraeos locks his brass rings behind four Star Nodes. Watch for the blazing gold ACTIVE Star—break that one to drop the whole ward.',
      8: 'Xanathos projects a frontal Antimagic Cone at the summit. Dash behind his ugly crown for brutal back-strikes—then smash his Imperial Stalks!',
    },
  },

  vaelora: {
    id: 'vaelora',
    name: 'VAELORA OF HOUSE XORLARRIN',
    shortName: 'VAELORA',
    title: 'Drow Pact Broker',
    species: 'DROW',
    accentColor: '#e07aff',
    greetingBubble: 'SIGN IN BLOOD...',
    banterLines: [
      'Blood is merely a liquid currency, Your Radiance. Why hoard pulse when you could own forbidden sight?',
      'House Xorlarrin watched your fall from the balconies of Black Loch. Delicious drama. Dreadful for trade routes.',
      'Xanathos thinks an usurped crown makes him a god. Every Drow matron knows: crowns are merely targets with nice upholstery.',
      'Two full Blood Hearts buy miracles here. Do not flinch—an eye tyrant without scars looks terribly provincial.',
      'Should you climb high enough, whisper my name to the Mind Flayers of the Deep. They still owe me three nightmares.',
    ],
    variantLines: {
      oculus: 'The fallen Lord of the Spire, seeking illicit contracts. Oh, how delightfully desperate you have become.',
      cindermaw: 'Such delicious volcanic wrath! Trade a sliver of vitality and watch the whole stalactite burn.',
      oracle: 'You already foresee the price of my wares, Blind Oracle—yet here you float, hungry all the same.',
      prism_weaver: 'Pure refracted vanity. Let us stain that crystal sheen with a drop of genuine Underdark malice.',
      specter: 'A fellow connoisseur of the macabre! Your ghostly etiquette puts the living beholders to shame.',
      chronarch: 'Time cannot erase a blood-signed contract, Chronarch. Even your brass gears obey the ledger.',
      mimic_maw: 'Ah, the Gilded Glutton! For you alone, I accept gleaming Teeth in lieu of vitality—how wonderfully vulgar.',
      mycelia: 'Fungal royalty! What lovely rot you trail across my spidersilk carpets. Care to fertilize a dark pact?',
      unblinking: 'Magnificent terror! Even Lolth herself would squint at your spinning halo. Name your price.',
    },
    tierHints: {
      1: 'At the drowned tip of the Spire, old bone wardens guard Xanathos’s refuse. Crack their bulwark against stone.',
      2: 'Black Loch’s bilge drains through the Sunken Cisterns. Pop the Matriarch’s twins before they mend her slime-shell.',
      3: 'Malakor stole Svirfneblin clockwork for his ward drone. Kill the drone and watch his arrogance short-circuit.',
      4: 'Duergar furnace-smiths dread frost on overheated steel. Chill Ignis-Kar’s open Exhaust Vents to prolong his agony.',
      5: 'Vanity is Velora’s ruin. Break her pretty ice mirrors and she shatters like cheap surface crystal.',
      6: 'The Mycelial Overmind feasts on damp dark. Fire—or severing every Spore Stalk—exposes its tender heart.',
      7: 'Illithid stargazers built the Observatory long before Beholders nested here. Strike Astraeos’s brightest Star Node.',
      8: 'One final climb to your stolen Spire Crown. Flank Xanathos’s Antimagic Cone; in Phase III he casts off all restraint.',
    },
  },

  tink: {
    id: 'tink',
    name: 'OLD TINK-SPINDLE',
    shortName: 'TINK',
    title: 'Svirfneblin Artificer & Tinker',
    species: 'DEEP GNOME',
    accentColor: '#6ef0d4',
    greetingBubble: 'MIND THE GEARS!',
    banterLines: [
      'Watch your tendrils! That Fusion Anvil runs on calibrated Black Loch quartz and three prayers to Callarduran!',
      'Every week those loud surface adventurers kick through here shouting about "bounties" and snapping my spring-coils!',
      'You beholders are fascinating chassis—eight independent ocular sockets on one floating dome! Terrible wiring, great torque!',
      'Wait till I finish fixing my Sunken Arcade cabinets down the corridor. Half the Underdark will queue up with Gold Teeth!',
      'Reroll Crucible scrambles an eye socket; Fusion Anvil pushes one up a full Tier; Blood Bowl... well, don’t tell the guild.',
    ],
    variantLines: {
      oculus: 'Classic radial chassis! Balanced, sturdy, zero aftermarket fins. Easy to tune at my anvil!',
      cindermaw: 'WHOA—internal furnace pressure off the charts! Stand back two paces before touching the brass valves!',
      oracle: 'No central iris, all hive-antennae! Fascinating! Mind if I measure your brood-gland resonance?',
      prism_weaver: 'Genuine Black Loch refractive quartz! If you chip a facet, bring it straight to Old Tink!',
      specter: 'Ooh, ectoplasmic suspension! Zero friction! Half my gauges spin backwards whenever you float past!',
      chronarch: 'MY WORD! Genuine brass escapement rings! Who machined your casing?! Can I inspect your mainspring?!',
      mimic_maw: 'Easy there, coin-chewer! My springs are bronze, not gold—you will chip a fang if you chomp my crucible!',
      mycelia: 'Bioluminescent root-anchors! Nature beat my hydraulic clamps by three thousand years. Incredible!',
      unblinking: 'Concentric gyroscopic ocular rings?! That violates four laws of Svirfneblin optics—I LOVE IT!',
    },
    tierHints: {
      1: 'Ossuary Warden’s charge has awful brakes! Let him ram straight into a stone wall and his rib-plates fly right off!',
      2: 'Those green Oozelings act like repair drones for the Matriarch. Pop both fast and her whole carapace pops!',
      3: 'Hey, Malakor stole MY Oculus Drone schematics! Smash the drone—the feedback spike fries his Aether Ward for four seconds!',
      4: 'Ignis-Kar’s thermal vents blow open right after his Twin-Censer spin. Hit ’em with frost for a bonus Thermal Shock!',
      5: 'Velora’s mirrors form a closed optical circuit. Shatter every mirror and her Refraction Veil collapses completely.',
      6: 'Xylos pumps nutrients through those pink Spore Stalks. Cut the supply lines—or toast his mycelium mat!',
      7: 'See the flashing crosshair on Astraeos’s Star Nodes? That’s the master oscillator! Break it to drop all four at once!',
      8: 'Xanathos’s front cone is pure antimagic interference. Dash right behind his crown to catch his blind spot!',
    },
  },

  grisk: {
    id: 'grisk',
    name: 'SLY-TOOTH GRISK',
    shortName: 'GRISK',
    title: 'Underdark Croupier & Pit-Boss',
    species: 'DERRO',
    accentColor: '#ffd54f',
    greetingBubble: 'YOUR MAJESTY!',
    banterLines: [
      'Your Spherical Majesty! Keep those gleaming Gold Teeth jingling—Grisk is scouting prime floor space for The Gilded Gullet!',
      'Secret rooms are the only spots in the Hanging Spire where Xanathos’s tax-gazers forget to peek. Smart eye you’ve got!',
      'Word across Black Loch says the Adventurers’ Guild put a fat bounty on Beholder stalks. Bunch of tin-can tourists!',
      'Never bet against a floating eyeball with eight laser beams—that is Rule One of Underdark high-stakes wagering.',
      'Hold onto your spare Keys and Teeth, boss. Soon as my slot wheels and skull cups arrive, fortune favors the bold!',
    ],
    variantLines: {
      oculus: 'The original Spire Boss! Every goblin on Black Loch still bets two-to-one you reclaim that crown!',
      cindermaw: 'Hot streak walking—er, floating! Don’t melt the dice when my casino opens, Your Blazing Majesty!',
      oracle: 'Careful, Oracle—psychic peeking at the shell game is strictly frowned upon! (Unless you tip Grisk first.)',
      prism_weaver: 'Flashy! Dazzling! You look like a chandelier worth five hundred Gold Teeth, Your Prismatic Majesty!',
      specter: 'Ooh, chilly! Grisk likes a ghost who brings his own bouncers. Fine bony lads you got there!',
      chronarch: 'Wait a tick—no rewinding bad spins, Chronarch! Grisk’s cousins have chronomancy detectors! Sort of!',
      mimic_maw: 'AH! A TRUE HIGH ROLLER! Look at that hoard gleaming in your teeth! Grisk salutes a fellow connoisseur!',
      mycelia: 'Mushrooms that shoot lasers? The Underdark really does produce the finest oddities! Welcome, Spore-Lord!',
      unblinking: 'SWEET ABYSS! How many eyes IS that?! If you ever play cards, everybody folds on sight!',
    },
    tierHints: {
      1: 'Psst! Warden’s big bone shield only blocks the front. Lure his charge into stone and cash in big!',
      2: 'Bet on the Oozelings, boss! Pop both little green globs before they run home to Mama Matriarch.',
      3: 'Malakor’s fancy cyan barrier drops dead the second you swat his floating brass peep-drone!',
      4: 'Wait out Ignis-Kar’s fiery flail spin—his exhaust vents pop open like a jackpot vault right after!',
      5: 'Seven years bad luck? Nah—shatter all of Velora’s frost mirrors and cash out a 1.7x crit window!',
      6: 'Trim Xylos’s Spore Stalks like bad weeds, Majesty. That Ironbark armor splits straight open!',
      7: 'Astraeos plays a shell game with four Star Nodes! Hit the bright gold glowing star to break the whole house!',
      8: 'Xanathos thinks he’s the house at the summit. Dash behind his Antimagic Cone and bankrupt him!',
    },
  },

  barnaby: {
    id: 'barnaby',
    name: 'BARNABY THE POLITE ILLITHID',
    shortName: 'BARNABY',
    title: 'Retired Mind Flayer Scholar',
    species: 'ILLITHID',
    accentColor: '#c799ff',
    greetingBubble: 'TEA & LORE?',
    banterLines: [
      'Good evening! Do forgive the dampness—you are currently beneath the Hanging Spire, jutting downward into Black Loch.',
      'Ages ago, you ruled the summit of this colossal stalactite fortress until Xanathos staged his rather rude coup.',
      'Ascend through the Spire Rifts after each Guardian falls. All eight tiers rise straight back to your stolen throne!',
      'Oh, do not mind my tentacles—I gave up dining on sentient brains decades ago. Chamomile mushroom tea is far gentler on the digestion.',
      'Between us, my old colony still murmurs beneath Black Loch’s deepest trench. The Elder Brain remembers every tyrant who climbs.',
    ],
    variantLines: {
      oculus: 'Ah, Sovereign Oculus! What a pleasure. Your cranial symmetry remains a marvel of Underdark natural history.',
      cindermaw: 'Splendid warmth, Lord Cindermaw! Would you mind lightly toasting my kettle? Just a gentle cinder—not a nova.',
      oracle: 'Delightful! Another psychic intellect! We really must compare notes on hive-mind acoustics over tea sometime.',
      prism_weaver: 'Remarkable crystalline optics! My spectacles are positively envious of your refractive index.',
      specter: 'Good heavens, a Spectral Beholder! How refreshingly quiet your thoughts are—like library dust at midnight.',
      chronarch: 'Fascinating temporal aura, Chronarch! Wait—did we already have this conversation next Tuesday?',
      mimic_maw: 'Ah, the Living Vault! Kindly refrain from inhaling my porcelain teacup; it is genuine Svirfneblin stoneware.',
      mycelia: 'What exquisite bioluminescent hyphae! Do you mind if I sketch your cap for my monograph on Black Loch flora?',
      unblinking: 'Oh my! An authentic Ophanim Beholder! My mind would reel if I had not practiced sixty years of polite meditation.',
    },
    tierHints: {
      1: 'Here in Tier I (Drowned Ossuary), the Ossuary Warden guards his front. Bait his charge into a wall or sarcophagus to stagger him!',
      2: 'Above lies Tier II (Sunken Cisterns). When the Matriarch splits into Oozelings, pop both swiftly to rupture her carapace.',
      3: 'In Tier III (Alchemist’s Crucible), Vivisector Malakor wires his Aether Ward to an Oculus Drone. Destroy the drone first!',
      4: 'Tier IV (The Ashen Forge) houses Ignis-Kar. Let his Sealed Furnace overheat after spinning censers, then strike his glowing vents.',
      5: 'In Tier V (Hoarfrost Sanctum), Velora reflects rays while her Frost Mirrors stand. Break every mirror to shatter her veil.',
      6: 'Tier VI (Mycelial Abyss) belongs to Xylos. Sever his Spore Stalks—or apply flame—to crack his Ironbark Shell.',
      7: 'Tier VII (Astral Observatory) was once an Illithid dome! Shatter Astraeos’s glowing Active Star Node to collapse his orbital rings.',
      8: 'You have reached Tier VIII: Crown of the Hanging Spire! Dash behind Xanathos’s Antimagic Cone, then shatter his Imperial Stalks.',
    },
  },
};

export const ALL_NPC_IDS: NpcId[] = ['morgath', 'vaelora', 'tink', 'grisk', 'barnaby'];

/** Picks a deterministic, non-repeating dialogue page for an NPC interaction! */
export function getNpcDialogueLine(
  npcId: NpcId,
  variantId: BeholderVariantId,
  floorLevel: number,
  spokeIndex: number,
): { text: string; tag: string } {
  const def = UNDERDARK_NPCS[npcId];
  const fl = Math.max(1, Math.min(8, floorLevel));
  // Sequence: 0 = Personalized Beholder Greeting -> 1 = Tier Boss Tactical Hint -> 2+ = Rotating Black Loch Lore & Banter!
  if (spokeIndex === 0) {
    return { text: def.variantLines[variantId], tag: 'GREETING' };
  }
  if (spokeIndex === 1) {
    return { text: def.tierHints[fl] ?? def.tierHints[1], tag: `TIER ${fl} TACTIC` };
  }
  const banterIdx = (spokeIndex - 2) % def.banterLines.length;
  return { text: def.banterLines[banterIdx], tag: 'BLACK LOCH LORE' };
}
