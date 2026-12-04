// SPDX-License-Identifier: MIT
// CHAINFALL — tuning: every number that balances the game lives here,
// so the whole feel can be rebalanced by editing this file alone.
// Three hooks stack on the chain rule: CASCADE (cleared tiles drop and
// pay), FEVER (a chain of 5 doubles every point for 12 seconds), and
// gold tiles (a dropped tile worth double its letter).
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

// A round lasts 90 seconds; letters fall faster as the round runs out.
export const ROUND_SECONDS = 90;
export const DROP_START_MS = 1500;
export const DROP_END_MS = 500;
export const DROP_MIN_MS = 400;

// Words: at least 3 letters, at most 8.
export const MIN_WORD = 3;
export const MAX_WORD = 8;
// Every 5 spelled words the level rises: faster drops, +50 points.
export const WORDS_PER_LEVEL = 5;
export const LEVEL_BONUS = 50;
// Chain bonus: each chained word in a row adds 10 × chain points.
export const CHAIN_BONUS = 10;
// CASCADE: every tile that drops down to fill a cleared gap pays 2 points.
export const CASCADE_PER_TILE = 2;

// FEVER: reaching a chain of 5 (then 10, 15, ...) doubles every point
// for 12 seconds and turns the board gold.
export const FEVER_AT_CHAIN = 5;
export const FEVER_MS = 12000;

// Tools the player can buy with points: HINT lights up a word the tray
// can spell; SHUFFLE re-deals every tile on the tray.
export const HINT_COST = 15;
export const SHUFFLE_COST = 10;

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
// A wild tile (★) drops about 1 time in 25 and stands for any letter;
// a gold tile drops about 1 time in 17 and doubles its letter's value.
export const WILD_CHANCE = 0.04;
export const GOLD_CHANCE = 0.06;
export const WILD_LETTER = '★';

// Level titles, shown beside the level and on the end screen.
export const LEVEL_TITLES = ['WARM-UP', 'ROLLING', 'ON FIRE', 'WORDSMITH', 'CHAIN MASTER'];

// Screens the game moves between.
export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

// Local storage key for the best score.
export const BEST_KEY = 'chainfall-best';
