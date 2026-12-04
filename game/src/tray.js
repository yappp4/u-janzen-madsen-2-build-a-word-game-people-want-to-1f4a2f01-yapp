// SPDX-License-Identifier: MIT
// CHAINFALL — tray: the 7 columns of letter tiles that letters fall
// into. A tile is { letter, wild, gold, id }. Columns stack from the
// bottom (row 0); the top row is ROWS - 1. Selection is an ordered list
// of tile ids. Clearing a word drops the tiles above into the gaps —
// that fall is the CASCADE, and this file counts how many tiles fell.
import { COLUMNS, GOLD_CHANCE, LETTER_BAG, ROWS, WILD_CHANCE, WILD_LETTER } from './tuning.js';

let nextId = 1;

/** A fresh, empty tray. */
export function createTray() {
  return {
    columns: Array.from({ length: COLUMNS }, () => []),
    selected: [],
    dropped: 0,
  };
}

/** Deal one letter: sometimes wild, sometimes gold, usually from the bag. */
export function dealLetter(random) {
  const roll = random.next();
  if (roll < WILD_CHANCE) return { letter: WILD_LETTER, wild: true, gold: false };
  if (roll < WILD_CHANCE + GOLD_CHANCE) return { letter: random.pick(LETTER_BAG), wild: false, gold: true };
  return { letter: random.pick(LETTER_BAG), wild: false, gold: false };
}

/**
 * Drop one letter into a random column. Returns 'ok', or 'full' when the
 * chosen column already holds ROWS tiles (the game ends on 'full').
 */
export function rainLetter(tray, random) {
  const column = random.int(COLUMNS);
  if (tray.columns[column].length >= ROWS) return 'full';
  const dealt = dealLetter(random);
  tray.columns[column].push({ ...dealt, id: nextId });
  nextId += 1;
  tray.dropped += 1;
  return 'ok';
}

/** The tile with this id, wherever it sits, or null. */
export function tileById(tray, id) {
  for (let column = 0; column < COLUMNS; column += 1) {
    const tiles = tray.columns[column];
    for (let row = 0; row < tiles.length; row += 1) {
      if (tiles[row].id === id) return { tile: tiles[row], column, row };
    }
  }
  return null;
}

/** Every tile on the tray, bottom to top, left to right. */
export function trayTiles(tray) {
  const out = [];
  for (let column = 0; column < COLUMNS; column += 1) {
    for (let row = 0; row < tray.columns[column].length; row += 1) {
      out.push({ tile: tray.columns[column][row], column, row });
    }
  }
  return out;
}

/** The word the current selection spells, wild tiles as '★'. */
export function selectionSpelling(tray) {
  return tray.selected.map((id) => tileById(tray, id).tile.letter).join('');
}

/** How many tiles the tray holds. */
export function tileCount(tray) {
  return tray.columns.reduce((sum, column) => sum + column.length, 0);
}

/**
 * Remove the selected tiles; the tiles above them fall down into the
 * gaps. Returns how many tiles fell at least one row — the CASCADE
 * count the rules pay for. The selection is cleared.
 */
export function clearSelection(tray) {
  const chosen = new Set(tray.selected);
  let cascaded = 0;
  for (let column = 0; column < COLUMNS; column += 1) {
    const tiles = tray.columns[column];
    for (let row = 0; row < tiles.length; row += 1) {
      if (chosen.has(tiles[row].id)) continue;
      // A tile falls when any tile below it was cleared away.
      if (tiles.slice(0, row).some((below) => chosen.has(below.id))) cascaded += 1;
    }
    tray.columns[column] = tiles.filter((tile) => !chosen.has(tile.id));
  }
  tray.selected = [];
  return cascaded;
}

/**
 * Re-deal every tile on the tray: the letters, wilds and golds are
 * shuffled among the positions the tray already holds. The tray keeps
 * its shape; only which letter sits where changes.
 */
export function shuffleTray(tray, random) {
  const payloads = trayTiles(tray).map((entry) => ({
    letter: entry.tile.letter, wild: entry.tile.wild, gold: entry.tile.gold,
  }));
  random.shuffle(payloads);
  let index = 0;
  for (let column = 0; column < COLUMNS; column += 1) {
    for (let row = 0; row < tray.columns[column].length; row += 1) {
      Object.assign(tray.columns[column][row], payloads[index]);
      index += 1;
    }
  }
  tray.selected = [];
}
