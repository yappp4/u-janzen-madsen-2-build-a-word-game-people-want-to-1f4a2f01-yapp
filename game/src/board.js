// SPDX-License-Identifier: MIT
// CHAINFALL — the tray: 7 columns of letter tiles that letters fall into.
// A tile is { letter, wild, id }. Columns stack from the bottom (row 0);
// the top row is ROWS - 1. Selection is an ordered list of tile ids.
import { COLUMNS, LETTER_BAG, ROWS, WILD_CHANCE, WILD_LETTER } from './config.js';

let nextId = 1;

/** A fresh, empty tray. */
export function createBoard() {
  return {
    columns: Array.from({ length: COLUMNS }, () => []),
    selected: [],
    dropped: 0,
  };
}

/** Draw one letter from the bag, sometimes a wild tile. */
export function drawLetter(random) {
  if (random.next() < WILD_CHANCE) return { letter: WILD_LETTER, wild: true };
  return { letter: random.pick(LETTER_BAG), wild: false };
}

/**
 * Drop one letter into a random column. Returns 'ok', or 'full' when the
 * chosen column already holds ROWS tiles (the game ends on 'full').
 */
export function dropLetter(board, random) {
  const column = random.int(COLUMNS);
  if (board.columns[column].length >= ROWS) return 'full';
  const drawn = drawLetter(random);
  board.columns[column].push({ ...drawn, id: nextId });
  nextId += 1;
  board.dropped += 1;
  return 'ok';
}

/** The tile with this id, wherever it sits, or null. */
export function findTile(board, id) {
  for (let column = 0; column < COLUMNS; column += 1) {
    const tiles = board.columns[column];
    for (let row = 0; row < tiles.length; row += 1) {
      if (tiles[row].id === id) return { tile: tiles[row], column, row };
    }
  }
  return null;
}

/** Every tile on the tray, bottom to top, left to right. */
export function allTiles(board) {
  const out = [];
  for (let column = 0; column < COLUMNS; column += 1) {
    for (let row = 0; row < board.columns[column].length; row += 1) {
      out.push({ tile: board.columns[column][row], column, row });
    }
  }
  return out;
}

/** The word the current selection spells, wild tiles as '★'. */
export function selectionWord(board) {
  return board.selected.map((id) => findTile(board, id).tile.letter).join('');
}

/** How many tiles the tray holds. */
export function tileCount(board) {
  return board.columns.reduce((sum, column) => sum + column.length, 0);
}

/** Remove the selected tiles; the tiles above them fall down. */
export function clearSelection(board) {
  const chosen = new Set(board.selected);
  for (let column = 0; column < COLUMNS; column += 1) {
    board.columns[column] = board.columns[column].filter((tile) => !chosen.has(tile.id));
  }
  board.selected = [];
}
