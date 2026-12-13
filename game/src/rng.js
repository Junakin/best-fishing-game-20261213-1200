// Seeded randomness: one mulberry32 stream per purpose, so a seed always
// replays the same lake. Screenshot scenes pin the seed and the clock, which
// makes every staged frame reproducible byte for byte.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + next() * (hi - lo),
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    // Weighted choice over [value, weight] pairs.
    weighted(pairs) {
      let total = 0;
      for (const p of pairs) total += p[1];
      let roll = next() * total;
      for (const p of pairs) { roll -= p[1]; if (roll <= 0) return p[0]; }
      return pairs[pairs.length - 1][0];
    },
    // Bell-ish 0..1, for fish sizes: most are ordinary, a few are trophies.
    bell: () => (next() + next() + next()) / 3,
  };
}

// Small deterministic hash of a string, for daily market prices and quests.
export function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
