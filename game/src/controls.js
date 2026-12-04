// SPDX-License-Identifier: MIT
// CHAINFALL — controls: mouse and keyboard, both ways to play. Click
// tiles to spell, or type the letters and the game picks matching
// tiles. Enter spells the word, Backspace takes the last letter back,
// H buys a hint, S shuffles the tray, P pauses.
import { BOARD_X, BOARD_Y, COLUMNS, MAX_WORD, ROWS, TILE, TILE_GAP, VIEW_HEIGHT } from './tuning.js';
import { tileById, trayTiles } from './tray.js';

// The two buttons under the tray and the two tool buttons under the panel,
// shared with the painter so clicks and paint always agree.
export const SPELL_BUTTON = { x: BOARD_X, y: BOARD_Y + ROWS * (TILE + TILE_GAP) + 18, w: 300, h: 56 };
export const CLEAR_BUTTON = { x: BOARD_X + 316, y: SPELL_BUTTON.y, w: 300, h: 56 };
export const HINT_BUTTON = { x: 680, y: 656, w: 264, h: 48 };
export const SHUFFLE_BUTTON = { x: 960, y: 656, w: 264, h: 48 };

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SUBMIT = 4;
export const ACTION_BACKSPACE = 8;
export const ACTION_CLEAR = 16;
export const ACTION_HINT = 32;
export const ACTION_SHUFFLE = 64;
export const ACTION_MUTE = 128;

function inside(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

/** The tile under a point in canvas pixels, or null. */
export function tileAt(tray, x, y) {
  const column = Math.floor((x - BOARD_X) / (TILE + TILE_GAP));
  const rowFromTop = Math.floor((y - BOARD_Y) / (TILE + TILE_GAP));
  if (column < 0 || column >= COLUMNS) return null;
  if (rowFromTop < 0 || rowFromTop >= ROWS) return null;
  const row = ROWS - 1 - rowFromTop;
  const tiles = tray.columns[column];
  if (row >= tiles.length) return null;
  const localX = x - (BOARD_X + column * (TILE + TILE_GAP));
  const localY = y - (BOARD_Y + rowFromTop * (TILE + TILE_GAP));
  if (localX > TILE || localY > TILE) return null;
  return { tile: tiles[row], column, row };
}

/** The y of a row's top edge on the canvas (rows stack from the bottom). */
export function rowTop(row) {
  return BOARD_Y + (ROWS - 1 - row) * (TILE + TILE_GAP);
}

/** The centre of a tile on the canvas, for the chain connector line. */
export function tileCentre(column, row) {
  return {
    x: BOARD_X + column * (TILE + TILE_GAP) + TILE / 2,
    y: rowTop(row) + TILE / 2,
  };
}

export function createControls(canvas, tray) {
  let actions = 0;
  let typedLetter = '';
  let clickedTileId = -1;
  let clickedButton = '';

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    const point = canvasPoint(event);
    const hit = tileAt(tray, point.x, point.y);
    if (hit !== null) {
      clickedTileId = hit.tile.id;
      return;
    }
    if (inside(SPELL_BUTTON, point.x, point.y)) clickedButton = 'spell';
    else if (inside(CLEAR_BUTTON, point.x, point.y)) clickedButton = 'clear';
    else if (inside(HINT_BUTTON, point.x, point.y)) clickedButton = 'hint';
    else if (inside(SHUFFLE_BUTTON, point.x, point.y)) clickedButton = 'shuffle';
    else actions |= ACTION_CONFIRM;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    if (key === ' ' || key === 'Enter') {
      if (key === ' ') actions |= ACTION_CONFIRM;
      else actions |= ACTION_SUBMIT;
      event.preventDefault();
    } else if (key === 'Escape' || key === 'p' || key === 'P') {
      actions |= ACTION_PAUSE;
    } else if (key === 'Backspace') {
      actions |= ACTION_BACKSPACE;
      event.preventDefault();
    } else if (key === '1') {
      // Digits drive the tools so every letter stays typeable.
      actions |= ACTION_HINT;
    } else if (key === '2') {
      actions |= ACTION_SHUFFLE;
    } else if (key === '0') {
      actions |= ACTION_MUTE;
    } else if (/^[a-zA-Z]$/.test(key)) {
      typedLetter = key.toUpperCase();
    }
  });

  return {
    /** Actions queued since the last call, as a bit mask. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A letter typed since the last call, or ''. */
    takeTypedLetter() {
      const letter = typedLetter;
      typedLetter = '';
      return letter;
    },
    /** A tile id clicked since the last call, or -1. */
    takeClickedTile() {
      const id = clickedTileId;
      clickedTileId = -1;
      return id;
    },
    /** A button name clicked since the last call, or ''. */
    takeClickedButton() {
      const name = clickedButton;
      clickedButton = '';
      return name;
    },
  };
}

/**
 * Pick the best unselected tile for a typed letter: the lowest matching
 * tile, leftmost first; a wild tile stands in when no letter matches.
 */
export function pickTileForLetter(tray, letter) {
  const tiles = trayTiles(tray).filter((entry) => !tray.selected.includes(entry.tile.id));
  const exact = tiles.filter((entry) => entry.tile.letter === letter);
  const pool = exact.length > 0 ? exact : tiles.filter((entry) => entry.tile.wild);
  if (pool.length === 0) return null;
  pool.sort((a, b) => a.row - b.row || a.column - b.column);
  return pool[0].tile;
}

/** Toggle a tile in the selection; returns true when it changed. */
export function toggleTile(tray, id) {
  const index = tray.selected.indexOf(id);
  if (index >= 0) {
    tray.selected.splice(index, 1);
    return true;
  }
  if (tray.selected.length >= MAX_WORD) return false;
  tray.selected.push(id);
  return true;
}

export { tileById, VIEW_HEIGHT };
