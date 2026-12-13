// The lake's catalogue: every species, spot, rod, lure, quest and rank in
// Tidebell Anglers. Pure data — the simulation and the renderer read it,
// nothing here runs.

export const RARITIES = [
  { id: 'common',    label: 'Common',    color: '#b8c4c9', weight: 100, xp: 6 },
  { id: 'uncommon',  label: 'Uncommon',  color: '#7fd08c', weight: 42,  xp: 14 },
  { id: 'rare',      label: 'Rare',      color: '#5fb6e8', weight: 15,  xp: 34 },
  { id: 'epic',      label: 'Epic',      color: '#c792ea', weight: 4.5, xp: 85 },
  { id: 'legendary', label: 'Legendary', color: '#ffb454', weight: 1.1, xp: 220 },
];
export const rarityById = Object.fromEntries(RARITIES.map((r) => [r.id, r]));

// body/belly/fin drive the procedural fish drawing; shape picks the silhouette.
// hours: [from, to] in game-clock hours when the species feeds hardest.
// bait: lure ids it cannot resist. weather: conditions that wake it up.
export const SPECIES = [
  { id: 'sunminnow',   name: 'Sun Minnow',       rarity: 'common',    minCm: 6,   maxCm: 14,  price: 4,   shape: 'dart',  body: '#e8c96a', belly: '#f7ecd0', fin: '#d9a83e', spots: ['pond', 'marsh'],            hours: [6, 18],  bait: ['worm'],            weather: ['clear'] },
  { id: 'reedperch',   name: 'Reed Perch',       rarity: 'common',    minCm: 14,  maxCm: 32,  price: 9,   shape: 'perch', body: '#7fae5a', belly: '#e6efc8', fin: '#c96f3b', spots: ['pond', 'marsh', 'quarry'],  hours: [5, 20],  bait: ['worm', 'cricket'], weather: ['clear', 'cloudy'] },
  { id: 'mudcat',      name: 'Mudwhisker Catfish', rarity: 'common',  minCm: 25,  maxCm: 58,  price: 14,  shape: 'cat',   body: '#6b6f7a', belly: '#c9ccd4', fin: '#4c505c', spots: ['marsh', 'mangrove'],        hours: [18, 5],  bait: ['worm', 'dough'],   weather: ['rain', 'cloudy'] },
  { id: 'pondcarp',    name: 'Pond Carp',        rarity: 'common',    minCm: 30,  maxCm: 72,  price: 16,  shape: 'carp',  body: '#b08a4f', belly: '#ecd9ae', fin: '#8a683a', spots: ['pond', 'quarry'],           hours: [6, 21],  bait: ['dough', 'worm'],   weather: ['clear', 'cloudy'] },
  { id: 'glassgoby',   name: 'Glass Goby',       rarity: 'common',    minCm: 5,   maxCm: 11,  price: 6,   shape: 'dart',  body: '#a8d8dc', belly: '#eefafa', fin: '#7fb8c4', spots: ['coral', 'mangrove'],        hours: [7, 17],  bait: ['shrimp'],          weather: ['clear'] },
  { id: 'duskbream',   name: 'Dusk Bream',       rarity: 'common',    minCm: 18,  maxCm: 40,  price: 12,  shape: 'deep',  body: '#8d7fb8', belly: '#ddd6f2', fin: '#6a5a96', spots: ['pond', 'mangrove'],         hours: [16, 22], bait: ['cricket', 'worm'], weather: ['cloudy', 'fog'] },
  { id: 'embertetra',  name: 'Ember Tetra',      rarity: 'common',    minCm: 4,   maxCm: 9,   price: 7,   shape: 'dart',  body: '#e87a4a', belly: '#fbe3c8', fin: '#c24e2a', spots: ['caldera', 'mangrove'],      hours: [8, 18],  bait: ['shrimp', 'cricket'], weather: ['clear'] },
  { id: 'stonebass',   name: 'Stone Bass',       rarity: 'uncommon',  minCm: 28,  maxCm: 64,  price: 34,  shape: 'bass',  body: '#5d7d6a', belly: '#d8e6d2', fin: '#3f5a4a', spots: ['quarry', 'pond'],           hours: [5, 11],  bait: ['spinner', 'cricket'], weather: ['cloudy', 'rain'] },
  { id: 'silverpike',  name: 'Silver Pike',      rarity: 'uncommon',  minCm: 45,  maxCm: 105, price: 48,  shape: 'pike',  body: '#9fb6bd', belly: '#eef4f2', fin: '#6d8a94', spots: ['marsh', 'quarry'],          hours: [6, 10],  bait: ['spinner', 'minnow'], weather: ['fog', 'cloudy'] },
  { id: 'coralgrouper', name: 'Coral Grouper',   rarity: 'uncommon',  minCm: 32,  maxCm: 78,  price: 55,  shape: 'deep',  body: '#c46a5a', belly: '#f2d3c4', fin: '#9a4a3e', spots: ['coral'],                    hours: [8, 18],  bait: ['shrimp', 'minnow'], weather: ['clear'] },
  { id: 'lanternfish', name: 'Lanternfish',      rarity: 'uncommon',  minCm: 12,  maxCm: 26,  price: 42,  shape: 'deep',  body: '#3d4a7a', belly: '#a8c4e8', fin: '#2a3460', spots: ['mangrove', 'coral'],        hours: [20, 4],  bait: ['glow'],            weather: ['clear', 'fog'] },
  { id: 'ashenchar',   name: 'Ashen Char',       rarity: 'uncommon',  minCm: 26,  maxCm: 58,  price: 44,  shape: 'trout', body: '#7a7f8c', belly: '#e8e2d8', fin: '#b85a3e', spots: ['caldera', 'quarry'],        hours: [5, 12],  bait: ['spinner', 'shrimp'], weather: ['rain', 'cloudy'] },
  { id: 'willowtrout', name: 'Willow Trout',     rarity: 'rare',      minCm: 30,  maxCm: 68,  price: 110, shape: 'trout', body: '#6a9a7d', belly: '#f0e6c8', fin: '#c98a4a', spots: ['pond', 'quarry'],           hours: [5, 9],   bait: ['cricket', 'spinner'], weather: ['fog', 'clear'] },
  { id: 'marshsturgeon', name: 'Marsh Sturgeon', rarity: 'rare',      minCm: 80,  maxCm: 180, price: 165, shape: 'sturgeon', body: '#5a6258', belly: '#cfd4c2', fin: '#424a40', spots: ['marsh'],                    hours: [19, 3],  bait: ['dough', 'minnow'], weather: ['rain'] },
  { id: 'tidejack',    name: 'Tidejack',         rarity: 'rare',      minCm: 40,  maxCm: 92,  price: 140, shape: 'bass',  body: '#4a7fa8', belly: '#dceef5', fin: '#e8c95a', spots: ['coral'],                    hours: [6, 12],  bait: ['minnow', 'spinner'], weather: ['clear', 'cloudy'] },
  { id: 'mooneel',     name: 'Moon Eel',         rarity: 'rare',      minCm: 55,  maxCm: 130, price: 150, shape: 'eel',   body: '#8d94c9', belly: '#e6e9fa', fin: '#5f68a8', spots: ['mangrove', 'coral'],        hours: [21, 3],  bait: ['glow', 'shrimp'],  weather: ['clear'] },
  { id: 'obsidiankoi', name: 'Obsidian Koi',     rarity: 'rare',      minCm: 35,  maxCm: 80,  price: 190, shape: 'carp',  body: '#2e2a38', belly: '#8d8496', fin: '#c94a5a', spots: ['caldera', 'pond'],          hours: [17, 23], bait: ['dough', 'glow'],   weather: ['cloudy', 'fog'] },
  { id: 'gildedperch', name: 'Gilded Perch',     rarity: 'epic',      minCm: 38,  maxCm: 84,  price: 420, shape: 'perch', body: '#e0aa3e', belly: '#fbeec4', fin: '#b87a24', spots: ['quarry', 'pond'],           hours: [6, 8],   bait: ['spinner', 'glow'], weather: ['clear'] },
  { id: 'stormmarlin', name: 'Storm Marlin',     rarity: 'epic',      minCm: 150, maxCm: 320, price: 640, shape: 'pike',  body: '#3e5f8a', belly: '#cfe2f2', fin: '#274a73', spots: ['coral'],                    hours: [10, 16], bait: ['minnow'],          weather: ['storm', 'rain'] },
  { id: 'velvetray',   name: 'Velvet Ray',       rarity: 'epic',      minCm: 70,  maxCm: 160, price: 520, shape: 'ray',   body: '#6a4a7a', belly: '#d8c8e4', fin: '#4e3460', spots: ['mangrove', 'coral'],        hours: [20, 2],  bait: ['shrimp', 'glow'],  weather: ['fog', 'clear'] },
  { id: 'magmasalmon', name: 'Magma Salmon',     rarity: 'epic',      minCm: 60,  maxCm: 125, price: 580, shape: 'trout', body: '#c94e32', belly: '#f5c98a', fin: '#8a2f1e', spots: ['caldera'],                  hours: [5, 10],  bait: ['spinner', 'shrimp'], weather: ['rain', 'storm'] },
  { id: 'oldbellcarp', name: 'Old Bell Carp',    rarity: 'legendary', minCm: 95,  maxCm: 170, price: 1600, shape: 'carp', body: '#a8792e', belly: '#f2dfae', fin: '#7a551e', spots: ['pond'],                     hours: [4, 7],   bait: ['dough'],           weather: ['fog'] },
  { id: 'leviathangar', name: 'Leviathan Gar',   rarity: 'legendary', minCm: 180, maxCm: 380, price: 2400, shape: 'pike', body: '#44503e', belly: '#c2cbb2', fin: '#2f382c', spots: ['marsh', 'mangrove'],        hours: [22, 3],  bait: ['minnow'],          weather: ['storm', 'rain'] },
  { id: 'phoenixkoi',  name: 'Phoenix Koi',      rarity: 'legendary', minCm: 70,  maxCm: 145, price: 3200, shape: 'carp',  body: '#e86a2e', belly: '#fdeec9', fin: '#c93e1e', spots: ['caldera'],                  hours: [18, 21], bait: ['glow', 'dough'],   weather: ['clear'] },
];
export const speciesById = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

// Six fishing spots. palette tints sky/water/land per biome; the renderer
// blends it with the time of day. boat: minimum boat tier to reach it.
export const LOCATIONS = [
  { id: 'pond',     name: 'Willowmere Pond',   blurb: 'Still water, old willows, patient carp.',        unlockCoins: 0,    unlockLevel: 1, boat: 0, depth: 4,  waterY: 452,
    palette: { skyTop: '#7ec8e8', skyBot: '#dff3e4', hillFar: '#8fbf8a', hillNear: '#5d9455', waterTop: '#4a9a8c', waterBot: '#1e5a52', land: '#6a9a58', accent: '#f2d98c' } },
  { id: 'marsh',    name: 'Reedmarsh Flats',   blurb: 'Fog, reeds and things with whiskers.',          unlockCoins: 250,  unlockLevel: 2, boat: 0, depth: 3,  waterY: 468,
    palette: { skyTop: '#9ab8b0', skyBot: '#e8ecd8', hillFar: '#7d9a7a', hillNear: '#55704e', waterTop: '#5d8a72', waterBot: '#2a4a3a', land: '#5d7a4e', accent: '#d8c98a' } },
  { id: 'quarry',   name: 'Sunken Quarry',     blurb: 'Deep blue cuts in pale stone. Bass country.',   unlockCoins: 700,  unlockLevel: 4, boat: 0, depth: 14, waterY: 438,
    palette: { skyTop: '#6ab0e0', skyBot: '#e2eef2', hillFar: '#a8b4ba', hillNear: '#7d8d94', waterTop: '#2e7fa8', waterBot: '#123f63', land: '#94a29a', accent: '#e8e0c8' } },
  { id: 'coral',    name: 'Coral Shelf',       blurb: 'Warm shallows over a living reef. Boat needed.', unlockCoins: 1600, unlockLevel: 6, boat: 1, depth: 9,  waterY: 462,
    palette: { skyTop: '#5ec2e8', skyBot: '#e8f7ee', hillFar: '#7fc9b8', hillNear: '#4a9a86', waterTop: '#2eb8b0', waterBot: '#146a7d', land: '#e8d9ae', accent: '#ff9a7a' } },
  { id: 'mangrove', name: 'Moonlit Mangrove',  blurb: 'Fireflies, roots, and fish that glow back.',    unlockCoins: 3200, unlockLevel: 8, boat: 1, depth: 6,  waterY: 458,
    palette: { skyTop: '#3d5a8a', skyBot: '#b8c9d8', hillFar: '#4a6a5e', hillNear: '#2f4a3e', waterTop: '#2e6a72', waterBot: '#122f3d', land: '#3a5a44', accent: '#ffe89a' } },
  { id: 'caldera',  name: 'Emberfall Caldera', blurb: 'A warm lake inside a sleeping volcano.',        unlockCoins: 6500, unlockLevel: 11, boat: 2, depth: 18, waterY: 446,
    palette: { skyTop: '#8a6a8e', skyBot: '#f2cfae', hillFar: '#7a5a52', hillNear: '#54403e', waterTop: '#3d7d8c', waterBot: '#17384a', land: '#5d4a44', accent: '#ff8a4a' } },
];
export const locationById = Object.fromEntries(LOCATIONS.map((l) => [l.id, l]));

export const RODS = [
  { id: 'twig',     name: 'Willow Twig Rod',   price: 0,    cast: 26, control: 1.0,  blurb: 'Bent by hand. Honest.' },
  { id: 'bamboo',   name: 'Bamboo Cane',       price: 180,  cast: 34, control: 1.15, blurb: 'Longer casts, softer hands.' },
  { id: 'fiberglass', name: 'Fiberglass Pro',  price: 520,  cast: 43, control: 1.32, blurb: 'Reads every head-shake.' },
  { id: 'carbon',   name: 'Carbon Viper',      price: 1450, cast: 54, control: 1.55, blurb: 'Feather light, whip fast.' },
  { id: 'tidebell', name: 'Tidebell Master Rod', price: 3800, cast: 68, control: 1.9, blurb: 'It hums when legends stir.' },
];
export const LINES = [
  { id: 'twine',    name: 'Hemp Twine',     price: 0,    strength: 1.0,  blurb: 'Snaps if you bully it.' },
  { id: 'mono',     name: 'Monofilament',   price: 140,  strength: 1.35, blurb: 'Stretches, forgives.' },
  { id: 'braid',    name: 'Braided Silk',   price: 460,  strength: 1.8,  blurb: 'Thin as thread, strong as rope.' },
  { id: 'titan',    name: 'Titanweave',     price: 1300, strength: 2.5,  blurb: 'For fish that tow boats.' },
];
export const LURES = [
  { id: 'worm',    name: 'Earthworm',    price: 2,  consumable: true,  luck: 0,    bite: 1.0,  blurb: 'The classic. Everything nibbles.' },
  { id: 'cricket', name: 'Cricket',      price: 4,  consumable: true,  luck: 0.04, bite: 1.1,  blurb: 'Trout and perch go mad for it.' },
  { id: 'dough',   name: 'Honey Dough',  price: 5,  consumable: true,  luck: 0.03, bite: 0.95, blurb: 'Carp perfume, basically.' },
  { id: 'shrimp',  name: 'Brine Shrimp', price: 8,  consumable: true,  luck: 0.08, bite: 1.05, blurb: 'Saltwater candy.' },
  { id: 'spinner', name: 'Copper Spinner', price: 260, consumable: false, luck: 0.12, bite: 1.15, blurb: 'Flash that predators chase. Reusable.' },
  { id: 'minnow',  name: 'Silver Minnow',  price: 620, consumable: false, luck: 0.18, bite: 1.1,  blurb: 'Big fish eat little fish. Reusable.' },
  { id: 'glow',    name: 'Glow Grub',      price: 900, consumable: false, luck: 0.22, bite: 1.2,  blurb: 'Shines in the dark. Reusable.' },
];
export const lureById = Object.fromEntries(LURES.map((l) => [l.id, l]));
export const BOATS = [
  { id: 'none',  name: 'Shore Boots',   price: 0,    tier: 0, blurb: 'Dry land only.' },
  { id: 'skiff', name: 'Pine Skiff',    price: 900,  tier: 1, blurb: 'Reaches the Coral Shelf and Mangrove.' },
  { id: 'sloop', name: 'Ember Sloop',   price: 3400, tier: 2, blurb: 'Heat-proof hull for the Caldera.' },
];
export const COOLERS = [
  { id: 'basket', name: 'Wicker Basket', price: 0,    capacity: 8,  blurb: 'Holds 8 fish.' },
  { id: 'box',    name: 'Cedar Fish Box', price: 320, capacity: 16, blurb: 'Holds 16 fish.' },
  { id: 'vault',  name: 'Frost Vault',   price: 1100, capacity: 30, blurb: 'Holds 30 fish, icy fresh.' },
];

export const WEATHERS = [
  { id: 'clear',  label: 'Clear',  bite: 1.0,  luck: 0 },
  { id: 'cloudy', label: 'Cloudy', bite: 1.12, luck: 0.03 },
  { id: 'rain',   label: 'Rain',   bite: 1.3,  luck: 0.07 },
  { id: 'fog',    label: 'Fog',    bite: 1.18, luck: 0.1 },
  { id: 'storm',  label: 'Storm',  bite: 1.45, luck: 0.16 },
];
export const weatherById = Object.fromEntries(WEATHERS.map((w) => [w.id, w]));

export const RANKS = [
  [1, 'Minnow'], [2, 'Pond Hopper'], [3, 'Reed Walker'], [4, 'Bobber Watcher'],
  [5, 'Line Reader'], [6, 'Tide Turner'], [8, 'Reef Runner'], [10, 'Storm Fisher'],
  [12, 'Bell Keeper'], [14, 'Tidebell Legend'],
];
export function rankForLevel(level) {
  let rank = RANKS[0][1];
  for (const [need, name] of RANKS) if (level >= need) rank = name;
  return rank;
}

// Story quests, in order. kind/target drive the tracker in state.js.
export const STORY_QUESTS = [
  { id: 'q1',  title: 'First Splash',      text: 'Catch 3 fish at Willowmere Pond.',            kind: 'catchAt',    spot: 'pond',     target: 3,   reward: 40 },
  { id: 'q2',  title: 'Market Day',        text: 'Earn 120 coins selling fish.',                kind: 'earn',       target: 120, reward: 60 },
  { id: 'q3',  title: 'Quick Hands',       text: 'Land 2 perfect hooks (strike the instant it bites).', kind: 'perfect', target: 2, reward: 90 },
  { id: 'q4',  title: 'Reed Walker',       text: 'Catch 5 fish in the Reedmarsh Flats.',        kind: 'catchAt',    spot: 'marsh',    target: 5,   reward: 140 },
  { id: 'q5',  title: 'The Deep End',      text: 'Catch a fish over 60 cm in the Sunken Quarry.', kind: 'bigAt',   spot: 'quarry',   target: 60,  reward: 220 },
  { id: 'q6',  title: 'Collector',         text: 'Record 10 species in your journal.',          kind: 'species',    target: 10,  reward: 300 },
  { id: 'q7',  title: 'Salt Air',          text: 'Catch 6 fish on the Coral Shelf.',            kind: 'catchAt',    spot: 'coral',    target: 6,   reward: 450 },
  { id: 'q8',  title: 'Night Shift',       text: 'Catch 4 fish after dark (21:00-04:00).',     kind: 'night',      target: 4,   reward: 600 },
  { id: 'q9',  title: 'Rare Air',          text: 'Catch 3 rare-or-better fish.',                kind: 'rarePlus',   target: 3,   reward: 900 },
  { id: 'q10', title: 'Ring the Tidebell', text: 'Catch a legendary fish, anywhere.',           kind: 'legendary',  target: 1,   reward: 2500 },
];

export const ACHIEVEMENTS = [
  { id: 'first',     name: 'First Catch',     text: 'Catch your first fish.' },
  { id: 'ten',       name: 'Getting Warm',    text: 'Catch 10 fish.' },
  { id: 'hundred',   name: 'Centurion',       text: 'Catch 100 fish.' },
  { id: 'perfect5',  name: 'Lightning Wrists', text: 'Land 5 perfect hooks.' },
  { id: 'trophy',    name: 'Trophy Hunter',   text: 'Catch a trophy-sized fish.' },
  { id: 'rich',      name: 'Full Purse',      text: 'Hold 2,000 coins at once.' },
  { id: 'explorer',  name: 'Spot Hopper',     text: 'Fish at 4 different spots.' },
  { id: 'journal12', name: 'Half the Lake',   text: 'Record 12 species.' },
  { id: 'journal24', name: 'Complete Angler', text: 'Record all 24 species.' },
  { id: 'epic',      name: 'Epic Tale',       text: 'Catch an epic fish.' },
  { id: 'legend',    name: 'Legend Touched',  text: 'Catch a legendary fish.' },
  { id: 'storm',     name: 'Storm Chaser',    text: 'Catch a fish in a storm.' },
];

export const DAY_LENGTH_SECONDS = 480; // one full game day in real time
