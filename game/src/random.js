// A tiny seeded random source: screenshot scenes and self-tests must come out
// identical every run, while a live match seeds itself from the clock.

export function makeRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  function next() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  }
  return {
    next,
    range(lo, hi) { return lo + (hi - lo) * next(); },
    int(lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
    pick(list) { return list[Math.floor(next() * list.length)]; },
    // Roughly normal error, for the AI skip's human wobble.
    gauss(sigma) {
      const u = Math.max(1e-9, next()), v = next();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * sigma;
    },
  };
}

export function seedFromQuery() {
  const q = new URLSearchParams(location.search);
  const seed = Number(q.get('seed'));
  return Number.isFinite(seed) && seed > 0 ? seed : (Date.now() % 2147483647);
}
