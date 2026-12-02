// SPDX-License-Identifier: MIT
// CHAINFALL — config: the numbers that tune the game. One place, so the
// whole game can be rebalanced by editing this file alone.
export const GAME_NAME = 'CHAINFALL';
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// The tray: 7 columns, 6 rows high. A drop into a full column ends the game.
export const COLUMNS = 7;
export const ROWS = 6;
export const TILE = 76;
export const TILE_GAP = 8;
export const BOARD_X = 56;
export const BOARD_Y = 118;

// A round lasts 90 seconds; letters fall faster as the round goes on.
export const ROUND_SECONDS = 90;
export const DROP_START_MS = 1600;
export const DROP_END_MS = 550;
export const DROP_MIN_MS = 420;

// Words: at least 3 letters, at most 7 (the tray is only so wide).
export const MIN_WORD = 3;
export const MAX_WORD = 7;
// Every 5 spelled words the level rises: faster drops, +50 points.
export const WORDS_PER_LEVEL = 5;
export const LEVEL_BONUS = 50;
// Chain bonus: each chained word in a row adds 10 × streak points.
export const CHAIN_BONUS = 10;

// Scrabble-style letter values: common letters are cheap, rare ones pay.
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5,
  L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4,
  W: 4, X: 8, Y: 4, Z: 10,
};

// How often each letter drops, by rough English frequency. The bag is
// drawn with replacement, so the tray never runs dry of any letter.
export const LETTER_BAG =
  'EEEEEEEEEEEE' + 'AAAAAAA' + 'IIIIIII' + 'OOOOOOO' + 'NNNNN' + 'RRRRR' +
  'TTTTTT' + 'LLLL' + 'SSSS' + 'UUUU' + 'DDDD' + 'GGG' + 'BBB' + 'CCC' +
  'MMM' + 'PPP' + 'FFF' + 'HHH' + 'WWW' + 'YYY' + 'VV' + 'KK' + 'J' +
  'X' + 'Q' + 'Z';
// A wild tile (★) drops about 1 time in 25 and stands for any letter.
export const WILD_CHANCE = 0.04;
export const WILD_LETTER = '★';

// Screens the game moves between.
export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

// Local storage key for the best score.
export const BEST_KEY = 'chainfall-best';
