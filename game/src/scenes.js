// SPDX-License-Identifier: MIT
// CHAINFALL — scenes: the screenshot scenes behind
// ?shot=start|play|chain|end. Each one plays the real rules forward
// from a fresh tray for a fixed number of moves, steered by a simple
// autopilot (the best word the tray can spell), so every frame is what
// a real game looks like and the same seed always gives the same frame.
// The clocks are set mid-round, so the shots read as a game in progress
// rather than a game that just started.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './tuning.js';
import { findBestWord } from './lexicon.js';
import { letterPoints, submitSpelling } from './rules.js';
import { rainLetter, trayTiles } from './tray.js';

/** The best word the tray can spell right now, scored by letter value. */
function bestPlayable(world) {
  return findBestWord(
    trayTiles(world.tray),
    world.round.chainLetter,
    (word, ids) => letterPoints(word, ids, world.tray),
  );
}

/** Spell one word through the real submit path, if the tray has one. */
function playOneWord(world) {
  const found = bestPlayable(world);
  if (found === null) return false;
  world.tray.selected = found.tiles;
  submitSpelling(world.round, world.tray);
  return true;
}

/** Drop `count` letters, ignoring a full column. */
function rain(world, count) {
  for (let index = 0; index < count; index += 1) rainLetter(world.tray, world.random);
}

/** Play words until `count` are spelled, raining between attempts. */
function playWords(world, count, attempts) {
  let played = 0;
  for (let index = 0; index < attempts && played < count; index += 1) {
    if (playOneWord(world)) {
      played += 1;
      rain(world, 7);
    } else {
      rain(world, 6);
    }
  }
  return played;
}

/** A staged shot never shows the level-up flash: it would sit mid-screen. */
function calm(world) {
  world.round.levelFlashMs = 0;
}

/**
 * Set `world` to the named scene and return the screen to draw over it,
 * the best score to show, and any floating popups. Any other name is the
 * title scene.
 */
export function stageScene(name, world) {
  world.tray.columns.forEach((column) => { column.length = 0; });
  world.tray.selected = [];
  if (name === 'start' || name === undefined) {
    rain(world, 20);
    return { screen: SCREEN_TITLE, best: 0, popups: [] };
  }
  if (name === 'play') {
    rain(world, 26);
    playWords(world, 3, 14);
    world.round.timeLeftMs = 52000;
    calm(world);
    // Find the next word while the tray still has room, select its first
    // three tiles, and only then top the tray up for the photo: rain
    // never moves a selected tile, so the half-spelled word survives.
    let next = bestPlayable(world);
    for (let attempt = 0; attempt < 5 && next === null; attempt += 1) {
      rain(world, 6);
      next = bestPlayable(world);
    }
    if (next !== null) world.tray.selected = next.tiles.slice(0, Math.min(3, next.tiles.length));
    rain(world, 10);
    return { screen: SCREEN_PLAY, best: world.round.score, popups: [] };
  }
  if (name === 'chain') {
    rain(world, 26);
    // Play until FEVER lights for real (chain ×5), then one more word
    // inside it. The tray keeps headroom so the rain can always deal.
    for (let index = 0; index < 48 && world.round.chain < 5; index += 1) {
      if (playOneWord(world)) rain(world, 5);
      else rain(world, 6);
    }
    if (world.round.chain >= 5) playWords(world, 1, 8);
    world.round.feverMs = world.round.chain >= 5 ? 9000 : 0;
    world.round.timeLeftMs = 38000;
    calm(world);
    if (world.round.chain >= 5) {
      world.round.message = 'FEVER ×2 — every point doubled!';
      world.round.messageKind = 'good';
    }
    // Leave the next chained word fully selected: the chain line shows.
    let next = bestPlayable(world);
    for (let attempt = 0; attempt < 4 && next === null; attempt += 1) {
      rain(world, 6);
      next = bestPlayable(world);
    }
    if (next !== null) world.tray.selected = next.tiles;
    rain(world, 8);
    const popups = world.round.chain >= 5 ? [{
      x: 360, y: 300, text: `+${world.round.lastPoints} · FEVER ×2`, color: '#ffd34d',
      size: 34, ageMs: 300, lifeMs: 1400,
    }] : [];
    return { screen: SCREEN_PLAY, best: world.round.score, popups };
  }
  // end: play a little, then run the clock out for a real game over.
  rain(world, 28);
  playWords(world, 5, 14);
  world.round.timeLeftMs = 1;
  world.round.feverMs = 0;
  calm(world);
  world.round.over = true;
  world.round.overReason = 'Time up!';
  world.round.message = 'Time up!';
  return { screen: SCREEN_OVER, best: world.round.score, popups: [] };
}
