// SPDX-License-Identifier: MIT
// CHAINFALL — rules: one round of the game. What counts as a word, what
// it scores, and the three hooks that stack: the CHAIN (every word after
// the first must start with the last letter of the word before it),
// the CASCADE (tiles that drop into cleared gaps pay), and FEVER (a
// chain of 5 doubles every point for 12 seconds). Plus the two tools:
// HINT lights up a word, SHUFFLE re-deals the tray.
import {
  CASCADE_PER_TILE, CHAIN_BONUS, DROP_END_MS, DROP_MIN_MS, DROP_START_MS,
  FEVER_AT_CHAIN, FEVER_MS, HINT_COST, LETTER_VALUES, LEVEL_BONUS,
  LEVEL_TITLES, MAX_WORD, MIN_WORD, ROUND_SECONDS, SHUFFLE_COST,
  WORDS_PER_LEVEL,
} from './tuning.js';
import { findBestWord, rejectReason, resolveSpelling } from './lexicon.js';
import { clearSelection, rainLetter, selectionSpelling, shuffleTray, trayTiles } from './tray.js';

export const EVENT_NONE = 0;
export const EVENT_WORD = 1;
export const EVENT_OVER = 2;
export const EVENT_LEVEL = 4;
export const EVENT_FEVER = 8;

/** A fresh round state. */
export function createRound() {
  return {
    score: 0,
    level: 1,
    words: 0,
    chain: 0,
    bestChain: 0,
    longestWord: '',
    lastWord: '',
    lastPoints: 0,
    lastCascade: 0,
    chainLetter: '',
    history: [],
    message: '',
    messageKind: 'info',
    timeLeftMs: ROUND_SECONDS * 1000,
    dropTimerMs: DROP_START_MS,
    feverMs: 0,
    over: false,
    overReason: '',
    levelFlashMs: 0,
    hintTiles: [],
    hintMs: 0,
  };
}

/** Is FEVER on right now? */
export function feverOn(round) {
  return round.feverMs > 0;
}

/** The drop interval right now: it shrinks as the round runs out. */
export function dropIntervalMs(round) {
  const spent = 1 - round.timeLeftMs / (ROUND_SECONDS * 1000);
  const interval = DROP_START_MS + (DROP_END_MS - DROP_START_MS) * spent;
  return Math.max(DROP_MIN_MS, interval);
}

/** The level's title: WARM-UP, ROLLING, ON FIRE, WORDSMITH, CHAIN MASTER. */
export function levelTitle(round) {
  return LEVEL_TITLES[Math.min(round.level, LEVEL_TITLES.length) - 1];
}

/** The end-screen verdict for a finished round. */
export function verdictFor(round) {
  if (round.bestChain >= 8 || round.score >= 600) return 'CHAIN MASTER!';
  if (round.bestChain >= 5 || round.score >= 350) return 'WORDSMITH!';
  if (round.words >= 8 || round.score >= 200) return 'ON FIRE!';
  if (round.words >= 4) return 'ROLLING!';
  if (round.words >= 1) return 'WARM-UP!';
  return 'FIRST LETTERS!';
}

/**
 * Letter + length points for a word spelled with `tileIds`: rare
 * letters pay more, gold tiles pay double, longer words pay a bonus.
 * The chain, cascade and FEVER multipliers are added by submitSpelling.
 */
export function letterPoints(word, tileIds, tray) {
  let points = 0;
  for (const id of tileIds) {
    const found = trayTiles(tray).find((entry) => entry.tile.id === id);
    const letter = found?.tile.letter ?? word[0];
    let value = letter === '★' ? 1 : LETTER_VALUES[letter] ?? 1;
    if (found?.tile.gold) value *= 2;
    points += value;
  }
  points += 5 * Math.max(0, word.length - MIN_WORD);
  return points;
}

/**
 * Submit the current selection. On success the tiles clear, the tiles
 * above them cascade down and pay, the score rises and the chain letter
 * becomes the word's last letter; a chain of 5 lights FEVER. On failure
 * the selection stays so the player can fix it, and the message says
 * why. Returns an event mask.
 */
export function submitSpelling(round, tray) {
  const spelled = selectionSpelling(tray);
  const reason = rejectReason(spelled, round.chainLetter);
  if (reason !== null) {
    round.message = reason;
    round.messageKind = 'bad';
    return EVENT_NONE;
  }
  const word = resolveSpelling(spelled, round.chainLetter);
  const tileIds = [...tray.selected];
  const cascaded = clearSelection(tray);
  let points = letterPoints(word, tileIds, tray) + CHAIN_BONUS * round.chain + CASCADE_PER_TILE * cascaded;
  if (feverOn(round)) points *= 2;
  round.score += points;
  round.words += 1;
  round.chain += 1;
  round.bestChain = Math.max(round.bestChain, round.chain);
  if (word.length > round.longestWord.length) round.longestWord = word;
  round.lastWord = word;
  round.lastPoints = points;
  round.lastCascade = cascaded;
  round.chainLetter = word[word.length - 1];
  round.history.push(word);
  if (round.history.length > 6) round.history.shift();
  round.hintTiles = [];
  round.hintMs = 0;
  let event = EVENT_WORD;
  if (round.chain % FEVER_AT_CHAIN === 0) {
    round.feverMs = FEVER_MS;
    event |= EVENT_FEVER;
  }
  const cascadeText = cascaded > 0 ? ` · cascade +${CASCADE_PER_TILE * cascaded}` : '';
  const feverText = feverOn(round) ? ' · FEVER ×2' : '';
  round.message = `${word}  +${points}${round.chain > 1 ? `  ·  chain ×${round.chain}` : ''}${cascadeText}${feverText}`;
  round.messageKind = 'good';
  const level = 1 + Math.floor(round.words / WORDS_PER_LEVEL);
  if (level > round.level) {
    round.level = level;
    round.score += LEVEL_BONUS;
    round.levelFlashMs = 1500;
    round.message = `LEVEL ${level} — ${levelTitle(round)}!  +${LEVEL_BONUS} bonus, letters fall faster`;
    return event | EVENT_LEVEL;
  }
  return event;
}

/**
 * Buy a HINT: the best word the tray can spell lights up, for 15
 * points. Returns false when the tray spells nothing or points are short.
 */
export function buyHint(round, tray) {
  if (round.score < HINT_COST) {
    round.message = `HINT costs ${HINT_COST} points — keep spelling!`;
    round.messageKind = 'bad';
    return false;
  }
  const found = findBestWord(trayTiles(tray), round.chainLetter, (word, ids) => letterPoints(word, ids, tray));
  if (found === null) {
    round.message = 'No word on the tray — wait for more letters!';
    round.messageKind = 'bad';
    return false;
  }
  round.score -= HINT_COST;
  round.hintTiles = found.tiles;
  round.hintMs = 6000;
  round.message = `HINT: try ${found.word}  (−${HINT_COST})`;
  round.messageKind = 'info';
  return true;
}

/**
 * Buy a SHUFFLE: every tile on the tray is re-dealt, for 10 points.
 * Returns false when points are short.
 */
export function buyShuffle(round, tray, random) {
  if (round.score < SHUFFLE_COST) {
    round.message = `SHUFFLE costs ${SHUFFLE_COST} points — keep spelling!`;
    round.messageKind = 'bad';
    return false;
  }
  round.score -= SHUFFLE_COST;
  shuffleTray(tray, random);
  round.hintTiles = [];
  round.hintMs = 0;
  round.message = `Shuffled!  (−${SHUFFLE_COST})`;
  round.messageKind = 'info';
  return true;
}

/** Advance the round by `dtMs`: the clock, FEVER, the drops, the flashes. */
export function tickRound(round, tray, random, dtMs) {
  if (round.over) return EVENT_NONE;
  round.timeLeftMs -= dtMs;
  if (round.feverMs > 0) round.feverMs -= dtMs;
  if (round.hintMs > 0) {
    round.hintMs -= dtMs;
    if (round.hintMs <= 0) round.hintTiles = [];
  }
  if (round.levelFlashMs > 0) round.levelFlashMs -= dtMs;
  if (round.timeLeftMs <= 0) {
    round.timeLeftMs = 0;
    round.over = true;
    round.overReason = 'Time up!';
    round.message = 'Time up!';
    return EVENT_OVER;
  }
  round.dropTimerMs -= dtMs;
  if (round.dropTimerMs <= 0) {
    round.dropTimerMs += dropIntervalMs(round);
    if (rainLetter(tray, random) === 'full') {
      round.over = true;
      round.overReason = 'Stack overflow — a column filled up!';
      round.message = 'Stack overflow!';
      return EVENT_OVER;
    }
  }
  return EVENT_NONE;
}

export { MAX_WORD };
