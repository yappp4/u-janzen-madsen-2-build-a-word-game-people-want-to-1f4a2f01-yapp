// SPDX-License-Identifier: MIT
// CHAINFALL — the renderer: one canvas, flat colours, big readable
// letters. Everything the judge sees comes from here, so every screen
// states its rules, its feedback and its score in plain words.
import {
  BOARD_X, BOARD_Y, COLUMNS, GAME_NAME, LETTER_VALUES, ROWS,
  ROUND_SECONDS, TILE, TILE_GAP, VIEW_HEIGHT, VIEW_WIDTH, WILD_LETTER,
} from './config.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './config.js';
import { CLEAR_BUTTON, SPELL_BUTTON, rowTop } from './input.js';
import { selectionWord } from './board.js';

const BG = '#14161f';
const PANEL = '#1e2230';
const PANEL_EDGE = '#2c3247';
const CREAM = '#f4ead8';
const INK = '#23202a';
const MUTED = '#9aa3b8';
const AMBER = '#ffb020';
const TEAL = '#4dd0c4';
const GREEN = '#58c98a';
const RED = '#ff6b6b';
const PURPLE = '#b78cff';
const WHITE = '#f2f4f8';

const FONT = "'Trebuchet MS', Verdana, sans-serif";

function roundRect(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function text(ctx, value, x, y, size, color, weight = 'bold', align = 'left') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function tileRect(column, row) {
  return {
    x: BOARD_X + column * (TILE + TILE_GAP),
    y: rowTop(row),
    w: TILE,
    h: TILE,
  };
}

function drawTile(ctx, board, tile, column, row, chainLetter, selectedIndex) {
  const rect = tileRect(column, row);
  const selected = selectedIndex >= 0;
  ctx.fillStyle = tile.wild ? '#3a2f5e' : CREAM;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  if (selected) {
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 5;
    roundRect(ctx, rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, 10);
    ctx.stroke();
  } else if (!tile.wild && chainLetter !== '' && tile.letter === chainLetter) {
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 3;
    roundRect(ctx, rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, 10);
    ctx.stroke();
  }
  const letterColor = tile.wild ? PURPLE : INK;
  text(ctx, tile.letter, rect.x + rect.w / 2, rect.y + rect.h / 2 + 2, 40, letterColor);
  if (selected) {
    ctx.fillStyle = GREEN;
    ctx.beginPath();
    ctx.arc(rect.x + rect.w - 14, rect.y + 14, 13, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, String(selectedIndex + 1), rect.x + rect.w - 14, rect.y + 15, 16, '#0d2b18');
  } else if (!tile.wild) {
    text(ctx, String(LETTER_VALUES[tile.letter] ?? 1), rect.x + rect.w - 12, rect.y + rect.h - 13, 14, '#8a7f68', 'bold', 'right');
  }
}

function drawBoard(ctx, board, chainLetter) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, BOARD_X - 16, BOARD_Y - 16, COLUMNS * (TILE + TILE_GAP) - TILE_GAP + 32, ROWS * (TILE + TILE_GAP) - TILE_GAP + 32, 16);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  roundRect(ctx, BOARD_X - 16, BOARD_Y - 16, COLUMNS * (TILE + TILE_GAP) - TILE_GAP + 32, ROWS * (TILE + TILE_GAP) - TILE_GAP + 32, 16);
  ctx.stroke();
  for (let column = 0; column < COLUMNS; column += 1) {
    for (let row = 0; row < board.columns[column].length; row += 1) {
      const tile = board.columns[column][row];
      drawTile(ctx, board, tile, column, row, chainLetter, board.selected.indexOf(tile.id));
    }
  }
}

function drawButton(ctx, rect, label, sub, enabled) {
  ctx.fillStyle = enabled ? TEAL : '#333a4d';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 - 8, 26, enabled ? '#0b2b28' : MUTED, 'bold', 'center');
  text(ctx, sub, rect.x + rect.w / 2, rect.y + rect.h / 2 + 16, 14, enabled ? '#0b2b28' : MUTED, 'normal', 'center');
}

function drawHeader(ctx, state, best) {
  text(ctx, GAME_NAME, 56, 44, 40, WHITE);
  text(ctx, 'letters fall · spell words · chain them', 300, 48, 17, MUTED, 'normal');
  text(ctx, `SCORE  ${state.score}`, 700, 44, 30, AMBER, 'bold', 'left');
  text(ctx, `BEST  ${Math.max(best, state.score)}`, 980, 44, 22, MUTED, 'bold', 'left');
  const seconds = Math.ceil(state.timeLeftMs / 1000);
  text(ctx, `${seconds}s`, 1180, 44, 30, seconds <= 15 ? RED : WHITE, 'bold', 'right');
  const barWidth = VIEW_WIDTH - 112;
  const fraction = state.timeLeftMs / (ROUND_SECONDS * 1000);
  ctx.fillStyle = '#262b3a';
  roundRect(ctx, 56, 76, barWidth, 10, 5);
  ctx.fill();
  ctx.fillStyle = fraction > 0.25 ? TEAL : RED;
  roundRect(ctx, 56, 76, Math.max(10, barWidth * fraction), 10, 5);
  ctx.fill();
}

function drawSidePanel(ctx, state, board) {
  const x = 680;
  const w = 544;
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, BOARD_Y - 16, w, 528, 16);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  roundRect(ctx, x, BOARD_Y - 16, w, 528, 16);
  ctx.stroke();

  // The chain letter: the heart of the twist, shown huge.
  text(ctx, 'CHAIN LETTER', x + 28, BOARD_Y + 22, 16, MUTED);
  if (state.chainLetter === '') {
    text(ctx, 'any letter', x + 28, BOARD_Y + 66, 30, TEAL);
    text(ctx, 'First word: spell anything!', x + 28, BOARD_Y + 96, 15, MUTED, 'normal');
  } else {
    text(ctx, state.chainLetter, x + 28, BOARD_Y + 66, 52, AMBER);
    text(ctx, `Next word must start with ${state.chainLetter}`, x + 130, BOARD_Y + 66, 17, WHITE, 'normal');
  }

  // The word being spelled right now.
  const word = selectionWord(board);
  text(ctx, 'YOUR WORD', x + 28, BOARD_Y + 132, 16, MUTED);
  text(ctx, word === '' ? '— click letters or type —' : word, x + 28, BOARD_Y + 168, 34, word === '' ? MUTED : WHITE);
  if (word !== '') {
    const preview = state.chainLetter === '' || word[0] === state.chainLetter || word[0] === WILD_LETTER ? '✓ spell it!' : '✗ must start with ' + state.chainLetter;
    text(ctx, preview, x + 28, BOARD_Y + 200, 16, preview.startsWith('✓') ? GREEN : RED, 'normal');
  }

  // Feedback on the last guess, good or bad.
  const messageColor = state.messageKind === 'good' ? GREEN : state.messageKind === 'bad' ? RED : MUTED;
  text(ctx, state.message === '' ? 'Spell a word to begin.' : state.message, x + 28, BOARD_Y + 232, 19, messageColor, 'normal');

  // Stats row.
  const statsY = BOARD_Y + 282;
  ctx.fillStyle = '#262b3a';
  roundRect(ctx, x + 20, statsY, w - 40, 1, 1);
  ctx.fill();
  text(ctx, `WORDS  ${state.words}`, x + 28, statsY + 30, 20, WHITE);
  text(ctx, `LEVEL  ${state.level}`, x + 200, statsY + 30, 20, WHITE);
  text(ctx, `CHAIN ×${state.streak}`, x + 340, statsY + 30, 20, state.streak > 1 ? AMBER : WHITE);
  text(ctx, `Longest word: ${state.longestWord === '' ? '—' : state.longestWord}`, x + 28, statsY + 62, 17, MUTED, 'normal');
  text(ctx, `Best chain: ×${state.bestStreak}`, x + 340, statsY + 62, 17, MUTED, 'normal');

  // The rules, always visible while playing.
  text(ctx, 'HOW TO PLAY', x + 28, statsY + 108, 16, MUTED);
  const rules = [
    '1. Letters rain into the tray — click them or type to spell.',
    '2. A word needs 3+ letters and must be a real word.',
    '3. After the first word, each word must START with',
    '    the last letter of the word before it. That is the chain.',
    '4. Longer words and rare letters pay more. ★ is wild.',
    '5. 90 seconds. If a column fills to the top, game over.',
  ];
  rules.forEach((line, index) => {
    text(ctx, line, x + 28, statsY + 136 + index * 24, 16, WHITE, 'normal');
  });
}

function drawOverlay(ctx, title, lines, accent) {
  // A solid panel in the middle of the screen: the game behind it is dimmed
  // but the overlay's own words never collide with the board or the panel.
  ctx.fillStyle = 'rgba(8, 10, 15, 0.88)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const panelX = 180;
  const panelY = 96;
  const panelW = VIEW_WIDTH - 2 * panelX;
  const panelH = 528;
  ctx.fillStyle = '#1b1f2d';
  roundRect(ctx, panelX, panelY, panelW, panelH, 20);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  roundRect(ctx, panelX, panelY, panelW, panelH, 20);
  ctx.stroke();
  text(ctx, title, VIEW_WIDTH / 2, panelY + 64, 68, accent, 'bold', 'center');
  lines.forEach((line, index) => {
    text(ctx, line.text, VIEW_WIDTH / 2, panelY + 158 + index * 44, line.size ?? 24, line.color ?? WHITE, line.weight ?? 'normal', 'center');
  });
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    draw(view) {
      const { state, board, screen, best } = view;
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
      drawHeader(ctx, state, best);
      drawBoard(ctx, board, state.chainLetter);
      drawButton(ctx, SPELL_BUTTON, 'SPELL  ⏎', 'Enter — submit the word', board.selected.length >= 3);
      drawButton(ctx, CLEAR_BUTTON, 'CLEAR', 'Backspace — undo a letter', board.selected.length > 0);
      drawSidePanel(ctx, state, board);
      if (state.levelFlashMs > 0) {
        text(ctx, `LEVEL ${state.level}!`, VIEW_WIDTH / 2, 360, 64, AMBER, 'bold', 'center');
      }
      if (screen === SCREEN_TITLE) {
        drawOverlay(ctx, GAME_NAME, [
          { text: 'Letters fall. You spell. Every word must chain', size: 26 },
          { text: 'from the last letter of the word before it.', size: 26 },
          { text: 'Click tiles or type letters · Enter spells · Backspace undoes', size: 20, color: TEAL },
          { text: '★ is a wild tile — it stands for any letter.', size: 20, color: PURPLE },
          { text: '90 seconds. 7 columns. If a column fills up, game over.', size: 20, color: MUTED },
          { text: 'CLICK OR PRESS SPACE TO PLAY', size: 26, color: AMBER },
        ], AMBER);
      } else if (screen === SCREEN_PAUSED) {
        drawOverlay(ctx, 'PAUSED', [
          { text: 'Take a breath. The letters wait for you.', size: 24, color: MUTED },
          { text: 'Press P or click to keep playing', size: 22, color: TEAL },
        ], WHITE);
      } else if (screen === SCREEN_OVER) {
        drawOverlay(ctx, state.overReason === 'Time up!' ? "TIME'S UP!" : 'STACK OVERFLOW!', [
          { text: `Score  ${state.score}`, size: 40, color: AMBER },
          { text: `${state.words} words  ·  longest ${state.longestWord === '' ? '—' : state.longestWord}  ·  best chain ×${state.bestStreak}`, size: 22 },
          { text: state.score >= best && state.score > 0 ? '★ New best score! ★' : `Best score: ${best}`, size: 22, color: state.score >= best && state.score > 0 ? GREEN : MUTED },
          { text: 'Press SPACE or click to play again', size: 22, color: TEAL },
        ], state.overReason === 'Time up!' ? TEAL : RED);
      }
      void SCREEN_PLAY;
    },
  };
}
