// SPDX-License-Identifier: MIT
// CHAINFALL — seeded randomness: one small generator (mulberry32) so a
// fixed seed always deals the same letters, which is what makes the
// screenshot scenes reproducible from one run to the next.
export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }
  return {
    /** A float in [0, 1). */
    next,
    /** An integer in [0, max). */
    int(max) {
      return Math.floor(next() * max);
    },
    /** One element of `items`, uniformly. */
    pick(items) {
      return items[this.int(items.length)];
    },
    /** Shuffle `items` in place, Fisher-Yates. */
    shuffle(items) {
      for (let index = items.length - 1; index > 0; index -= 1) {
        const other = this.int(index + 1);
        [items[index], items[other]] = [items[other], items[index]];
      }
      return items;
    },
  };
}
