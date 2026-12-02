// SPDX-License-Identifier: MIT
// CHAINFALL — the rules: what counts as a word, what it scores, and the
// twist that makes the game: every word after the first must start with
// the last letter of the word before it, chaining one word into the next.
import {
  CHAIN_BONUS, DROP_END_MS, DROP_MIN_MS, DROP_START_MS, LEVEL_BONUS,
  LETTER_VALUES, MAX_WORD, MIN_WORD, ROUND_SECONDS, WORDS_PER_LEVEL,
  WILD_LETTER,
} from './config.js';
import { WORDS } from './words.js';
import { clearSelection, dropLetter, selectionWord } from './board.js';

export const EVENT_NONE = 0;
export const EVENT_WORD = 1;
export const EVENT_OVER = 2;
export const EVENT_LEVEL = 4;

/** A fresh game state for one round. */
export function createGame() {
  return {
    score: 0,
    level: 1,
    words: 0,
    streak: 0,
    bestStreak: 0,
    longestWord: '',
    lastWord: '',
    lastPoints: 0,
    chainLetter: '',
    message: '',
    messageKind: 'info',
    timeLeftMs: ROUND_SECONDS * 1000,
    dropTimerMs: DROP_START_MS,
    over: false,
    overReason: '',
    levelFlashMs: 0,
  };
}

/** The drop interval right now: it shrinks as the round runs out. */
export function dropIntervalMs(state) {
  const spent = 1 - state.timeLeftMs / (ROUND_SECONDS * 1000);
  const interval = DROP_START_MS + (DROP_END_MS - DROP_START_MS) * spent;
  return Math.max(DROP_MIN_MS, interval);
}

/**
 * Check a spelled word against the dictionary, allowing each wild tile
 * to stand for any letter. Returns the dictionary word it matches, or
 * null when no substitution makes a real word. A wild in first position
 * tries the chain letter first, so a word spelled to continue the chain
 * resolves to the word the player meant, not the alphabet's first fit.
 */
export function matchWord(spelled, chainLetter = '') {
  if (!spelled.includes(WILD_LETTER)) return WORDS.has(spelled) ? spelled : null;
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const positions = [];
  for (let index = 0; index < spelled.length; index += 1) {
    if (spelled[index] === WILD_LETTER) positions.push(index);
  }
  const chars = spelled.split('');
  const tryAt = (at) => {
    if (at === positions.length) {
      const word = chars.join('');
      return WORDS.has(word) ? word : null;
    }
    const position = positions[at];
    const order = position === 0 && chainLetter !== '' ? [chainLetter, ...letters.split('').filter((letter) => letter !== chainLetter)] : letters.split('');
    for (const letter of order) {
      chars[position] = letter;
      const found = tryAt(at + 1);
      if (found !== null) return found;
    }
    return null;
  };
  return tryAt(0);
}

/**
 * Why a spelled word is rejected, in words the player can act on, or
 * null when it is accepted. `chainLetter` is '' before the first word.
 */
export function rejectReason(spelled, chainLetter) {
  if (spelled.length < MIN_WORD) return `Too short — words need ${MIN_WORD}+ letters`;
  if (spelled.length > MAX_WORD) return `Too long — at most ${MAX_WORD} letters`;
  if (chainLetter !== '' && spelled[0] !== WILD_LETTER && spelled[0] !== chainLetter) {
    return `Chain rule: start with ${chainLetter}`;
  }
  if (matchWord(spelled, chainLetter) === null) return `${spelled} is not a word`;
  return null;
}

/** Points for a word: letter values, a length bonus and the chain bonus. */
export function scoreWord(word, streak) {
  let points = 0;
  for (const letter of word) points += LETTER_VALUES[letter] ?? 1;
  points += 5 * Math.max(0, word.length - MIN_WORD);
  points += CHAIN_BONUS * streak;
  return points;
}

/**
 * Submit the current selection. On success the tiles clear, the score
 * rises and the chain letter becomes the word's last letter; on failure
 * the selection stays so the player can fix it, and the message says why.
 * Returns EVENT_WORD, EVENT_LEVEL or EVENT_NONE.
 */
export function submitWord(state, board) {
  const spelled = selectionWord(board);
  const reason = rejectReason(spelled, state.chainLetter);
  if (reason !== null) {
    state.message = reason;
    state.messageKind = 'bad';
    return EVENT_NONE;
  }
  const word = matchWord(spelled, state.chainLetter);
  const points = scoreWord(word, state.streak);
  state.score += points;
  state.words += 1;
  state.streak += 1;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  if (word.length > state.longestWord.length) state.longestWord = word;
  state.lastWord = word;
  state.lastPoints = points;
  state.chainLetter = word[word.length - 1];
  state.message = `${word}  +${points}${state.streak > 1 ? `  ·  chain ×${state.streak}` : ''}`;
  state.messageKind = 'good';
  clearSelection(board);
  const level = 1 + Math.floor(state.words / WORDS_PER_LEVEL);
  if (level > state.level) {
    state.level = level;
    state.score += LEVEL_BONUS;
    state.levelFlashMs = 1500;
    state.message = `LEVEL ${level}!  +${LEVEL_BONUS} bonus — letters fall faster`;
    return EVENT_LEVEL;
  }
  return EVENT_WORD;
}

/** Advance the round by `dtMs`: the clock, the drops, the level flash. */
export function stepGame(state, board, random, dtMs) {
  if (state.over) return EVENT_NONE;
  state.timeLeftMs -= dtMs;
  if (state.levelFlashMs > 0) state.levelFlashMs -= dtMs;
  if (state.timeLeftMs <= 0) {
    state.timeLeftMs = 0;
    state.over = true;
    state.overReason = 'Time up!';
    state.message = 'Time up!';
    return EVENT_OVER;
  }
  state.dropTimerMs -= dtMs;
  if (state.dropTimerMs <= 0) {
    state.dropTimerMs += dropIntervalMs(state);
    if (dropLetter(board, random) === 'full') {
      state.over = true;
      state.overReason = 'Stack overflow — a column filled up!';
      state.message = 'Stack overflow!';
      return EVENT_OVER;
    }
  }
  return EVENT_NONE;
}
