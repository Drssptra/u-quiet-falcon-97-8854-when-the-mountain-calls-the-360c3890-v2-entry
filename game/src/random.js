// random.js — the seeded heart of the pass. One integer seed builds the same
// nine regions, the same quest and the same foes on every machine, so a run
// can be shared as a number ("try seed 4176") and the screenshots are honest
// renders of a real, replayable run.

// mulberry32: tiny, fast, good enough for scree and wolves.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngInt(rng, lo, hi) {           // inclusive both ends
  return lo + Math.floor(rng() * (hi - lo + 1));
}

export function rngPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// ?seed=N pins a pass; without it the day's date seeds the climb, so the
// mountain is the same for everyone who opens the game today.
export function seedFromUrl() {
  const raw = new URLSearchParams(location.search).get("seed");
  const n = raw === null ? NaN : Number.parseInt(raw, 10);
  if (Number.isFinite(n) && n > 0) return n;
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

export function shotFromUrl() {
  return new URLSearchParams(location.search).get("shot");
}
