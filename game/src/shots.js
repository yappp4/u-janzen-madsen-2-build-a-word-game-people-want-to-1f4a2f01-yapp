// SPDX-License-Identifier: MIT
// CHAINFALL — the screenshot scenes behind ?shot=start|play|chain|end.
// Each one plays the real rules forward from a fresh board for a fixed
// number of moves, steered by a simple autopilot (the best word the tray
// can spell, by score), so every frame is what a real game looks like
// and the same seed always gives the same frame.
import { MAX_WORD, MIN_WORD, ROWS } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './config.js';
import { WORDS } from './words.js';
import { allTiles, dropLetter } from './board.js';
import { matchWord, scoreWord, submitWord } from './game.js';

/**
 * The best word the tray can spell right now: longest first, then the
 * highest score. Returns { word, tiles } with the tile ids in order, or
 * null when the tray spells nothing.
 */
export function findBestWord(board, chainLetter) {
  const tiles = allTiles(board);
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
    const points = scoreWord(word, 1);
    if (best === null || points > best.points) best = { word, tiles: chosen, points };
  }
  return best;
}

/** Spell one word through the real submit path, if the tray has one. */
function playOneWord(world) {
  const found = findBestWord(world.board, world.state.chainLetter);
  if (found === null) return false;
  world.board.selected = found.tiles;
  submitWord(world.state, world.board);
  return true;
}

/** Drop `count` letters, ignoring a full column. */
function rain(world, count) {
  for (let index = 0; index < count; index += 1) dropLetter(world.board, world.random);
}

/**
 * Set `world` to the named scene and return the screen to draw over it
 * and the best score to show. Any other name is the title scene.
 */
export function stageShot(name, world) {
  world.board.columns.forEach((column) => { column.length = 0; });
  world.board.selected = [];
  if (name === 'start' || name === undefined) {
    rain(world, 16);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    rain(world, 26);
    for (let index = 0; index < 6; index += 1) {
      if (!playOneWord(world)) rain(world, 6);
      else rain(world, 4);
    }
    // Leave a word half-spelled so the panel shows the chain in action.
    const next = findBestWord(world.board, world.state.chainLetter);
    if (next !== null) world.board.selected = next.tiles.slice(0, Math.min(3, next.tiles.length));
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'chain') {
    rain(world, 30);
    let played = 0;
    for (let index = 0; index < 12 && played < 3; index += 1) {
      if (playOneWord(world)) {
        played += 1;
        rain(world, 5);
      } else rain(world, 6);
    }
    // Leave the next chained word selected so the panel shows the chain
    // in action; rain a few more letters first if the tray spells none.
    let next = findBestWord(world.board, world.state.chainLetter);
    for (let attempt = 0; attempt < 4 && next === null; attempt += 1) {
      rain(world, 6);
      next = findBestWord(world.board, world.state.chainLetter);
    }
    if (next !== null) world.board.selected = next.tiles;
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  // end: play a little, then run the clock out for a real game over.
  rain(world, 24);
  for (let index = 0; index < 5; index += 1) {
    if (!playOneWord(world)) rain(world, 6);
    else rain(world, 4);
  }
  world.state.timeLeftMs = 1;
  world.state.over = true;
  world.state.overReason = 'Time up!';
  world.state.message = 'Time up!';
  return { screen: SCREEN_OVER, best: world.state.score };
}

export { matchWord, ROWS };
