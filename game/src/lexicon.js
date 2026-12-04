// SPDX-License-Identifier: MIT
// CHAINFALL — lexicon: what counts as a word. A spelled word may use
// wild tiles (★) for any letter; a wild in first position tries the
// chain letter first, so a word spelled to continue the chain resolves
// to the word the player meant. Also the best-word finder the HINT
// button and the screenshot autopilot share: the highest-scoring word
// the tray can spell right now.
import { MAX_WORD, MIN_WORD, WILD_LETTER } from './tuning.js';
import { WORDS } from './words.js';

/**
 * The dictionary word a spelling resolves to, or null when no wild
 * substitution makes a real word.
 */
export function resolveSpelling(spelled, chainLetter = '') {
  if (!spelled.includes(WILD_LETTER)) return WORDS.has(spelled) ? spelled : null;
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const wildAt = [];
  for (let index = 0; index < spelled.length; index += 1) {
    if (spelled[index] === WILD_LETTER) wildAt.push(index);
  }
  const chars = spelled.split('');
  const fill = (at) => {
    if (at === wildAt.length) {
      const word = chars.join('');
      return WORDS.has(word) ? word : null;
    }
    const position = wildAt[at];
    const order = position === 0 && chainLetter !== ''
      ? [chainLetter, ...alphabet.split('').filter((letter) => letter !== chainLetter)]
      : alphabet.split('');
    for (const letter of order) {
      chars[position] = letter;
      const found = fill(at + 1);
      if (found !== null) return found;
    }
    return null;
  };
  return fill(0);
}

/** Why a spelled word is rejected, in words the player can act on, or null. */
export function rejectReason(spelled, chainLetter) {
  if (spelled.length < MIN_WORD) return `Too short — words need ${MIN_WORD}+ letters`;
  if (spelled.length > MAX_WORD) return `Too long — at most ${MAX_WORD} letters`;
  if (chainLetter !== '' && spelled[0] !== WILD_LETTER && spelled[0] !== chainLetter) {
    return `Chain rule: start with ${chainLetter}`;
  }
  if (resolveSpelling(spelled, chainLetter) === null) return `${spelled} is not a word`;
  return null;
}

/**
 * The best word the tray can spell right now, by score: longest first,
 * then the highest letter value. Returns { word, tiles, points } with
 * the tile ids in order, or null when the tray spells nothing.
 * `scoreWord` is passed in so this file never imports the rules.
 */
export function findBestWord(tiles, chainLetter, scoreWord) {
  let best = null;
  for (const word of WORDS) {
    if (word.length < MIN_WORD || word.length > MAX_WORD) continue;
    if (chainLetter !== '' && word[0] !== chainLetter) continue;
    const used = new Set();
    const chosen = [];
    let possible = true;
    for (let index = 0; index < word.length; index += 1) {
      const letter = word[index];
      let entry = tiles.find((item) => !used.has(item.tile.id) && item.tile.letter === letter);
      if (entry === undefined) {
        entry = tiles.find((item) => !used.has(item.tile.id) && item.tile.wild);
      }
      if (entry === undefined) {
        possible = false;
        break;
      }
      used.add(entry.tile.id);
      chosen.push(entry.tile.id);
    }
    if (!possible) continue;
    const points = scoreWord(word, chosen, tiles);
    if (best === null || points > best.points) best = { word, tiles: chosen, points };
  }
  return best;
}
