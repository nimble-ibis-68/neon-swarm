// A tiny seeded random generator (mulberry32) so a screenshot can be
// reproduced exactly: `?seed=N` always stages the same starfield, the same
// enemies in the same places. Gameplay uses a time-based seed instead.

/** Make a generator from any integer seed. Returns floats in [0, 1). */
export function makeRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random float between min (inclusive) and max (exclusive). */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one entry of an array. */
export function pick(random, array) {
  return array[Math.floor(random() * array.length)];
}

/** Pick a weighted key from { key: weight } — used for the enemy mix. */
export function pickWeighted(random, weights) {
  let total = 0;
  for (const key of Object.keys(weights)) total += weights[key];
  let roll = random() * total;
  for (const key of Object.keys(weights)) {
    roll -= weights[key];
    if (roll <= 0) return key;
  }
  return Object.keys(weights)[0];
}
