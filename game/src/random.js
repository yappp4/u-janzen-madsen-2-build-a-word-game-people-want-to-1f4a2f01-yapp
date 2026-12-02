// SPDX-License-Identifier: MIT
// CHAINFALL — seeded randomness: one small generator so a fixed seed
// always deals the same letters, which is what makes the screenshot
// scenes reproducible.
export function createRandom(seed) {
  let state = seed >>> 0;
  if (state === 0) state = 0x9e3779b9;
  return {
    /** A float in [0, 1). */
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let value = state;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    },
    /** An integer in [0, max). */
    int(max) {
      return Math.floor(this.next() * max);
    },
    /** One element of `items`, uniformly. */
    pick(items) {
      return items[this.int(items.length)];
    },
  };
}
