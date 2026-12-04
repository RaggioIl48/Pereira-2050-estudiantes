/** mulberry32: the whole generator state is one 32-bit integer, so it can be saved with the game. */
export function nextRandom(rngState: number): { value: number; rngState: number } {
  const state = (rngState + 0x6d2b79f5) | 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, rngState: state };
}

/** Integer in [min, max], both included. */
export function randomInt(rngState: number, min: number, max: number): { value: number; rngState: number } {
  const r = nextRandom(rngState);
  return { value: min + Math.floor(r.value * (max - min + 1)), rngState: r.rngState };
}
