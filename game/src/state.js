// The angler's persistent life: coins, gear, journal, quests, achievements
// and the daily market. Everything saves to localStorage; a fresh save starts
// with a twig rod, a basket and a pocket of worms.

import { ACHIEVEMENTS, BOATS, COOLERS, LINES, LOCATIONS, LURES, RODS, SPECIES, STORY_QUESTS, locationById, lureById, rankForLevel, speciesById } from './data.js';
import { hashString, makeRng } from './rng.js';

const SAVE_KEY = 'tidebell-anglers-save-v1';

export function freshSave() {
  return {
    coins: 120,
    xp: 0,
    level: 1,
    locationId: 'pond',
    unlockedSpots: ['pond'],
    rodId: 'twig',
    lineId: 'twine',
    boatId: 'none',
    coolerId: 'basket',
    ownedGear: ['twig', 'twine', 'none', 'basket'],
    bait: { worm: 12, cricket: 0, dough: 0, shrimp: 0 },
    ownedLures: [],
    lureId: 'worm',
    inventory: [],           // { speciesId, cm, kg, value, trophy }
    journal: {},             // speciesId -> { count, bestCm }
    stats: { caught: 0, perfect: 0, earned: 0, escaped: 0, casts: 0, biggestCm: 0, spotsFished: [], stormCatch: 0, nightCatch: 0, rarePlus: 0, legendary: 0, trophy: 0, epic: 0 },
    storyIndex: 0,
    storyProgress: 0,
    dailyDay: -1,
    daily: [],
    achievements: [],
    day: 1,
    clock: 7.2,              // game hour, 0..24
    weatherId: 'clear',
    forecast: ['clear', 'cloudy'],
    settings: { sound: true, music: true, volume: 0.8, shake: true, quality: 'high' },
    seenHelp: false,
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return freshSave();
    const parsed = JSON.parse(raw);
    const base = freshSave();
    return { ...base, ...parsed, stats: { ...base.stats, ...(parsed.stats || {}) }, settings: { ...base.settings, ...(parsed.settings || {}) } };
  } catch {
    return freshSave();
  }
}

export function storeSave(save) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode: play on unsaved */ }
}

export function wipeSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
}

export const rodOf = (save) => RODS.find((r) => r.id === save.rodId) || RODS[0];
export const lineOf = (save) => LINES.find((l) => l.id === save.lineId) || LINES[0];
export const boatOf = (save) => BOATS.find((b) => b.id === save.boatId) || BOATS[0];
export const coolerOf = (save) => COOLERS.find((c) => c.id === save.coolerId) || COOLERS[0];
export const locationOf = (save) => locationById[save.locationId] || LOCATIONS[0];
export const lureOf = (save) => lureById[save.lureId] || LURES[0];
export const rankOf = (save) => rankForLevel(save.level);

export function xpForLevel(level) { return Math.round(90 * Math.pow(level, 1.45)); }

// Adds XP; returns how many levels were gained.
export function gainXp(save, amount) {
  save.xp += amount;
  let gained = 0;
  while (save.xp >= xpForLevel(save.level)) {
    save.xp -= xpForLevel(save.level);
    save.level += 1;
    gained += 1;
  }
  return gained;
}

// The market re-prices every species each morning: 0.75x..1.5x of base.
export function marketMultiplier(day, speciesId) {
  const rng = makeRng(hashString(`market-${day}-${speciesId}`));
  return 0.75 + rng.next() * 0.75;
}

export function fishValue(species, cm, day) {
  const sizeFrac = (cm - species.minCm) / Math.max(1, species.maxCm - species.minCm);
  const sizeBonus = 0.55 + sizeFrac * 1.5;
  return Math.max(1, Math.round(species.price * sizeBonus * marketMultiplier(day, species.id)));
}

export function inventoryValue(save) {
  return save.inventory.reduce((sum, f) => sum + f.value, 0);
}

// Records a caught fish everywhere it matters. Returns unlock events the UI
// turns into toasts: { isNewSpecies, achievements: [ids], questDone, levels }.
export function recordCatch(save, fish, context) {
  const species = speciesById[fish.speciesId];
  const events = { isNewSpecies: false, achievements: [], questDone: null, levels: 0 };
  save.inventory.push(fish);
  const entry = save.journal[fish.speciesId] || { count: 0, bestCm: 0 };
  events.isNewSpecies = entry.count === 0;
  entry.count += 1;
  entry.bestCm = Math.max(entry.bestCm, fish.cm);
  save.journal[fish.speciesId] = entry;

  const st = save.stats;
  st.caught += 1;
  st.biggestCm = Math.max(st.biggestCm, fish.cm);
  if (context.perfect) st.perfect += 1;
  if (fish.trophy) st.trophy += 1;
  if (species.rarity === 'epic') st.epic += 1;
  if (species.rarity === 'legendary') st.legendary += 1;
  if (['rare', 'epic', 'legendary'].includes(species.rarity)) st.rarePlus += 1;
  if (context.weatherId === 'storm') st.stormCatch += 1;
  if (context.night) st.nightCatch += 1;
  if (!st.spotsFished.includes(save.locationId)) st.spotsFished.push(save.locationId);

  const xp = { common: 6, uncommon: 14, rare: 34, epic: 85, legendary: 220 }[species.rarity]
    + (fish.trophy ? 20 : 0) + (context.perfect ? 8 : 0) + (events.isNewSpecies ? 25 : 0);
  events.levels = gainXp(save, xp);
  events.xp = xp;

  events.questDone = advanceQuests(save, { type: 'catch', fish, context });
  events.achievements = checkAchievements(save);
  return events;
}

function storyQuest(save) { return STORY_QUESTS[save.storyIndex] || null; }
export function currentStoryQuest(save) { return storyQuest(save); }

// Progress is recomputed from stats where possible, so a quest can never
// disagree with the journal.
export function storyProgressOf(save) {
  const q = storyQuest(save);
  if (!q) return { quest: null, progress: 0, target: 0 };
  const st = save.stats;
  let progress = save.storyProgress;
  if (q.kind === 'earn') progress = Math.min(q.target, st.earned);
  if (q.kind === 'perfect') progress = Math.min(q.target, st.perfect);
  if (q.kind === 'species') progress = Math.min(q.target, Object.keys(save.journal).length);
  if (q.kind === 'night') progress = Math.min(q.target, st.nightCatch);
  if (q.kind === 'rarePlus') progress = Math.min(q.target, st.rarePlus);
  if (q.kind === 'legendary') progress = Math.min(q.target, st.legendary);
  return { quest: q, progress, target: q.target };
}

// Advances story + daily quests after an event. Returns a finished story
// quest (reward already paid) or null.
export function advanceQuests(save, event) {
  let finished = null;
  const { quest, progress, target } = storyProgressOf(save);
  if (quest) {
    if (event.type === 'catch') {
      if (quest.kind === 'catchAt' && save.locationId === quest.spot) save.storyProgress += 1;
      if (quest.kind === 'bigAt' && save.locationId === quest.spot && event.fish.cm >= quest.target) save.storyProgress = 1;
    }
    const now = storyProgressOf(save);
    if (now.progress >= target || save.storyProgress >= (quest.kind === 'bigAt' ? 1 : target)) {
      save.coins += quest.reward;
      save.storyIndex += 1;
      save.storyProgress = 0;
      finished = quest;
    }
  }
  for (const d of save.daily) {
    if (d.done) continue;
    if (event.type === 'catch') {
      if (d.kind === 'catchAny') d.progress += 1;
      if (d.kind === 'catchAt' && save.locationId === d.spot) d.progress += 1;
      if (d.kind === 'perfect' && event.context.perfect) d.progress += 1;
      if (d.kind === 'rarePlus' && ['rare', 'epic', 'legendary'].includes(speciesById[event.fish.speciesId].rarity)) d.progress += 1;
    }
    if (event.type === 'earn') d.progress += event.amount;
    if (d.progress >= d.target) {
      d.done = true;
      save.coins += d.reward;
      d.justDone = true;
    }
  }
  return finished;
}

const DAILY_TEMPLATES = [
  { kind: 'catchAny', text: (n) => `Catch ${n} fish anywhere`, target: () => 6, reward: 70 },
  { kind: 'perfect', text: (n) => `Land ${n} perfect hooks`, target: () => 2, reward: 90 },
  { kind: 'earn', text: (n) => `Earn ${n} coins at market`, target: () => 200, reward: 80 },
  { kind: 'rarePlus', text: (n) => `Catch ${n} rare-or-better fish`, target: () => 2, reward: 160 },
];

export function rollDailyQuests(save) {
  if (save.dailyDay === save.day) return;
  save.dailyDay = save.day;
  const rng = makeRng(hashString(`daily-${save.day}`));
  const spots = save.unlockedSpots;
  const picks = [];
  const used = new Set();
  while (picks.length < 3) {
    const t = DAILY_TEMPLATES[rng.int(0, DAILY_TEMPLATES.length - 1)];
    if (used.has(t.kind)) continue;
    used.add(t.kind);
    const target = t.target();
    picks.push({ kind: t.kind, text: t.text(target), target, progress: 0, reward: t.reward, done: false });
  }
  if (spots.length > 1) {
    const spot = rng.pick(spots);
    picks[2] = { kind: 'catchAt', spot, text: `Catch 4 fish at ${locationById[spot].name}`, target: 4, progress: 0, reward: 110, done: false };
  }
  save.daily = picks;
}

const ACHIEVEMENT_TESTS = {
  first: (s) => s.stats.caught >= 1,
  ten: (s) => s.stats.caught >= 10,
  hundred: (s) => s.stats.caught >= 100,
  perfect5: (s) => s.stats.perfect >= 5,
  trophy: (s) => s.stats.trophy >= 1,
  rich: (s) => s.coins >= 2000,
  explorer: (s) => s.stats.spotsFished.length >= 4,
  journal12: (s) => Object.keys(s.journal).length >= 12,
  journal24: (s) => Object.keys(s.journal).length >= SPECIES.length,
  epic: (s) => s.stats.epic >= 1,
  legend: (s) => s.stats.legendary >= 1,
  storm: (s) => s.stats.stormCatch >= 1,
};

export function checkAchievements(save) {
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (save.achievements.includes(a.id)) continue;
    if (ACHIEVEMENT_TESTS[a.id] && ACHIEVEMENT_TESTS[a.id](save)) {
      save.achievements.push(a.id);
      fresh.push(a.id);
    }
  }
  return fresh;
}

export function canTravel(save, location) {
  if (save.unlockedSpots.includes(location.id)) {
    return boatOf(save).tier >= location.boat ? { ok: true } : { ok: false, reason: `Needs a better boat` };
  }
  if (save.level < location.unlockLevel) return { ok: false, reason: `Reach level ${location.unlockLevel}` };
  if (boatOf(save).tier < location.boat) return { ok: false, reason: 'Needs a boat upgrade' };
  if (save.coins < location.unlockCoins) return { ok: false, reason: `${location.unlockCoins} coins to unlock` };
  return { ok: true, unlockCost: location.unlockCoins };
}
