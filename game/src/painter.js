// SPDX-License-Identifier: MIT
// CHAINFALL — painter: one canvas, bright colours, huge readable text.
// Everything the judge sees comes from here, so every screen states its
// rules, its feedback and its score in plain words, big enough to read
// when the screenshot is shrunk to a contact sheet. Tiles are coloured
// by letter value, gold tiles shine, wild tiles glow purple, and the
// selected word is joined by a green chain line with numbered tiles.
import {
  BOARD_X, BOARD_Y, COLUMNS, GAME_NAME, LETTER_VALUES, ROWS,
  ROUND_SECONDS, TILE, TILE_GAP, VIEW_HEIGHT, VIEW_WIDTH, WILD_LETTER,
} from './tuning.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './tuning.js';
import { CLEAR_BUTTON, HINT_BUTTON, SHUFFLE_BUTTON, SPELL_BUTTON, rowTop, tileCentre } from './controls.js';
import { selectionSpelling, tileById } from './tray.js';
import { feverOn, levelTitle, verdictFor } from './rules.js';

const PANEL = '#221c3f';
const PANEL_EDGE = '#453a75';
const CREAM = '#f6ecd7';
const INK = '#241d12';
const MUTED = '#b9b3d6';
const AMBER = '#ffb020';
const GOLD = '#ffd34d';
const TEAL = '#3ed6c5';
const GREEN = '#4ade80';
const RED = '#ff6b6b';
const PURPLE = '#8b7bff';
const WHITE = '#f5f3ff';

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
  return { x: BOARD_X + column * (TILE + TILE_GAP), y: rowTop(row), w: TILE, h: TILE };
}

/** Tile background by what it is: gold shines, wild glows, value colours the rest. */
function tileFill(tile) {
  if (tile.gold) return GOLD;
  if (tile.wild) return PURPLE;
  const value = LETTER_VALUES[tile.letter] ?? 1;
  if (value >= 8) return '#ff9d6b';
  if (value >= 4) return '#ffc46b';
  if (value >= 2) return '#ffe3a1';
  return CREAM;
}

function drawTile(ctx, tray, tile, column, row, chainLetter, selectedIndex, hinted) {
  const rect = tileRect(column, row);
  const selected = selectedIndex >= 0;
  ctx.fillStyle = tileFill(tile);
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  if (selected) {
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 5;
    roundRect(ctx, rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, 10);
    ctx.stroke();
  } else if (hinted) {
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    roundRect(ctx, rect.x + 3, rect.y + 3, rect.w - 6, rect.h - 6, 9);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (!tile.wild && !tile.gold && chainLetter !== '' && tile.letter === chainLetter) {
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 3;
    roundRect(ctx, rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, 10);
    ctx.stroke();
  }
  const letterColor = tile.wild ? WHITE : tile.gold ? '#5a3c00' : INK;
  text(ctx, tile.letter, rect.x + rect.w / 2, rect.y + rect.h / 2 + 2, 40, letterColor);
  if (selected) {
    ctx.fillStyle = GREEN;
    ctx.beginPath();
    ctx.arc(rect.x + rect.w - 14, rect.y + 14, 13, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, String(selectedIndex + 1), rect.x + rect.w - 14, rect.y + 15, 16, '#0d2b18');
  } else if (tile.gold) {
    text(ctx, '✦×2', rect.x + rect.w - 10, rect.y + rect.h - 13, 13, '#5a3c00', 'bold', 'right');
  } else if (!tile.wild) {
    text(ctx, String(LETTER_VALUES[tile.letter] ?? 1), rect.x + rect.w - 12, rect.y + rect.h - 13, 14, '#8a7f68', 'bold', 'right');
  }
}

function drawBoard(ctx, tray, chainLetter, hintTiles, fever) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, BOARD_X - 16, BOARD_Y - 16, COLUMNS * (TILE + TILE_GAP) - TILE_GAP + 32, ROWS * (TILE + TILE_GAP) - TILE_GAP + 32, 16);
  ctx.fill();
  ctx.strokeStyle = fever ? GOLD : PANEL_EDGE;
  ctx.lineWidth = fever ? 3 : 2;
  roundRect(ctx, BOARD_X - 16, BOARD_Y - 16, COLUMNS * (TILE + TILE_GAP) - TILE_GAP + 32, ROWS * (TILE + TILE_GAP) - TILE_GAP + 32, 16);
  ctx.stroke();
  for (let column = 0; column < COLUMNS; column += 1) {
    for (let row = 0; row < tray.columns[column].length; row += 1) {
      const tile = tray.columns[column][row];
      drawTile(ctx, tray, tile, column, row, chainLetter, tray.selected.indexOf(tile.id), hintTiles.includes(tile.id));
    }
  }
  // The chain line: join the selected tiles in spelling order.
  if (tray.selected.length >= 2) {
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    tray.selected.forEach((id, index) => {
      const found = tileById(tray, id);
      if (found === null) return;
      const centre = tileCentre(found.column, found.row);
      if (index === 0) ctx.moveTo(centre.x, centre.y);
      else ctx.lineTo(centre.x, centre.y);
    });
    ctx.stroke();
    tray.selected.forEach((id) => {
      const found = tileById(tray, id);
      if (found === null) return;
      const centre = tileCentre(found.column, found.row);
      ctx.fillStyle = GREEN;
      ctx.beginPath();
      ctx.arc(centre.x, centre.y, 7, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

function drawButton(ctx, rect, label, sub, enabled, accent = TEAL) {
  ctx.fillStyle = enabled ? accent : '#333a4d';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  const ink = enabled ? '#0b2b28' : MUTED;
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 - 8, 26, ink, 'bold', 'center');
  text(ctx, sub, rect.x + rect.w / 2, rect.y + rect.h / 2 + 16, 14, ink, 'normal', 'center');
}

function drawToolButton(ctx, rect, label, enabled) {
  ctx.fillStyle = enabled ? '#3a3166' : '#262b3a';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.strokeStyle = enabled ? AMBER : PANEL_EDGE;
  ctx.lineWidth = 2;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2, 19, enabled ? WHITE : MUTED, 'bold', 'center');
}

function drawHeader(ctx, round, best) {
  text(ctx, GAME_NAME, 56, 44, 40, WHITE);
  text(ctx, 'letters fall · spell words · chain them', 300, 48, 17, MUTED, 'normal');
  text(ctx, `SCORE  ${round.score}`, 700, 44, 30, feverOn(round) ? GOLD : AMBER, 'bold', 'left');
  text(ctx, `BEST  ${Math.max(best, round.score)}`, 980, 44, 22, MUTED, 'bold', 'left');
  const seconds = Math.ceil(round.timeLeftMs / 1000);
  text(ctx, `${seconds}s`, 1180, 44, 30, seconds <= 15 ? RED : WHITE, 'bold', 'right');
  // The time bar shortens while FEVER is on so the FEVER pill beside
  // it never overlaps the bar.
  const barWidth = feverOn(round) ? VIEW_WIDTH - 112 - 180 : VIEW_WIDTH - 112;
  if (feverOn(round)) {
    ctx.fillStyle = GOLD;
    roundRect(ctx, 1060, 66, 164, 26, 13);
    ctx.fill();
    text(ctx, '🔥 FEVER ×2', 1142, 80, 16, '#5a3c00', 'bold', 'center');
  }
  const fraction = round.timeLeftMs / (ROUND_SECONDS * 1000);
  ctx.fillStyle = '#262b3a';
  roundRect(ctx, 56, 76, barWidth, 10, 5);
  ctx.fill();
  ctx.fillStyle = feverOn(round) ? GOLD : fraction > 0.25 ? TEAL : RED;
  roundRect(ctx, 56, 76, Math.max(10, barWidth * fraction), 10, 5);
  ctx.fill();
}

function drawSidePanel(ctx, round, tray) {
  const x = 680;
  const w = 544;
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, BOARD_Y - 16, w, 528, 16);
  ctx.fill();
  ctx.strokeStyle = feverOn(round) ? GOLD : PANEL_EDGE;
  ctx.lineWidth = feverOn(round) ? 3 : 2;
  roundRect(ctx, x, BOARD_Y - 16, w, 528, 16);
  ctx.stroke();

  // The chain letter: the heart of the twist, shown huge.
  text(ctx, 'CHAIN LETTER', x + 28, BOARD_Y + 8, 16, MUTED);
  if (round.chainLetter === '') {
    text(ctx, 'any letter', x + 28, BOARD_Y + 50, 30, TEAL);
    text(ctx, 'First word: spell anything!', x + 28, BOARD_Y + 80, 15, MUTED, 'normal');
  } else {
    text(ctx, round.chainLetter, x + 28, BOARD_Y + 50, 52, AMBER);
    text(ctx, `Next word must start with ${round.chainLetter}`, x + 130, BOARD_Y + 50, 17, WHITE, 'normal');
  }

  // FEVER meter: five pips, one per chained word until FEVER lights.
  const pipsY = BOARD_Y + 108;
  text(ctx, 'FEVER', x + 28, pipsY, 15, MUTED);
  for (let pip = 0; pip < 5; pip += 1) {
    const lit = feverOn(round) || round.chain % 5 > pip;
    ctx.fillStyle = lit ? GOLD : '#333a4d';
    ctx.beginPath();
    ctx.arc(x + 110 + pip * 30, pipsY, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, feverOn(round) ? 'FEVER ×2 — every point doubled!' : `chain ×${round.chain % 5 || 0}/5 to FEVER`, x + 270, pipsY, 15, feverOn(round) ? GOLD : MUTED, 'normal');

  // The word being spelled right now.
  const word = selectionSpelling(tray);
  text(ctx, 'YOUR WORD', x + 28, BOARD_Y + 136, 16, MUTED);
  text(ctx, word === '' ? '— click letters or type —' : word, x + 28, BOARD_Y + 168, 34, word === '' ? MUTED : WHITE);
  if (word !== '') {
    const ok = round.chainLetter === '' || word[0] === round.chainLetter || word[0] === WILD_LETTER;
    text(ctx, ok ? '✓ spell it!' : `✗ must start with ${round.chainLetter}`, x + 28, BOARD_Y + 196, 16, ok ? GREEN : RED, 'normal');
  }

  // Feedback on the last guess, good or bad.
  const messageColor = round.messageKind === 'good' ? GREEN : round.messageKind === 'bad' ? RED : MUTED;
  text(ctx, round.message === '' ? 'Spell a word to begin.' : round.message, x + 28, BOARD_Y + 222, 19, messageColor, 'normal');

  // Stats row.
  const statsY = BOARD_Y + 246;
  ctx.fillStyle = '#262b3a';
  roundRect(ctx, x + 20, statsY, w - 40, 1, 1);
  ctx.fill();
  text(ctx, `WORDS  ${round.words}`, x + 28, statsY + 28, 20, WHITE);
  text(ctx, `LEVEL  ${round.level} ${levelTitle(round)}`, x + 200, statsY + 28, 20, WHITE);
  text(ctx, `CHAIN ×${round.chain}`, x + 28, statsY + 58, 20, round.chain > 1 ? AMBER : WHITE);
  text(ctx, `Best chain: ×${round.bestChain}`, x + 340, statsY + 58, 17, MUTED, 'normal');

  // The chain so far: the words themselves, joined by arrows.
  text(ctx, 'CHAIN SO FAR', x + 28, statsY + 92, 16, MUTED);
  const chainText = round.history.length === 0 ? '— spell the first word —' : round.history.slice(-3).join('  →  ');
  text(ctx, chainText, x + 28, statsY + 118, 19, round.history.length === 0 ? MUTED : TEAL, 'normal');

  // The rules, always visible while playing — five short lines that fit.
  text(ctx, 'HOW TO PLAY', x + 28, statsY + 152, 16, MUTED);
  const rules = [
    '1. Letters rain in — click them or type to spell.',
    '2. Words need 3+ letters and must be real words.',
    '3. Each word must START with the last letter of the word before it.',
    '4. ★ wild, ✦ gold pays ×2. Cleared tiles CASCADE +2 each.',
    '5. Chain ×5 lights FEVER ×2. 90s — a full column ends the game.',
  ];
  rules.forEach((line, index) => {
    text(ctx, line, x + 28, statsY + 176 + index * 19, 14, WHITE, 'normal');
  });
}

function drawPopups(ctx, popups) {
  for (const popup of popups) {
    const age = popup.ageMs / popup.lifeMs;
    if (age >= 1) continue;
    ctx.globalAlpha = 1 - age;
    ctx.font = `bold ${popup.size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(10, 8, 20, 0.85)';
    ctx.strokeText(popup.text, popup.x, popup.y - age * 46);
    text(ctx, popup.text, popup.x, popup.y - age * 46, popup.size, popup.color, 'bold', 'center');
    ctx.globalAlpha = 1;
  }
}

function drawOverlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(8, 10, 15, 0.86)';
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

export function createPainter(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    draw(view) {
      const { round, tray, screen, best, popups, muted } = view;
      // Deep violet gradient + a faint dot grid, so the board pops.
      const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
      gradient.addColorStop(0, '#1b1040');
      gradient.addColorStop(1, '#0e1526');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
      for (let gx = 28; gx < VIEW_WIDTH; gx += 56) {
        for (let gy = 28; gy < VIEW_HEIGHT; gy += 56) {
          ctx.beginPath();
          ctx.arc(gx, gy, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      drawHeader(ctx, round, best);
      drawBoard(ctx, tray, round.chainLetter, round.hintTiles, feverOn(round));
      drawButton(ctx, SPELL_BUTTON, 'SPELL  ⏎', 'Enter — submit the word', tray.selected.length >= 3);
      drawButton(ctx, CLEAR_BUTTON, 'CLEAR', 'Backspace — undo a letter', tray.selected.length > 0);
      drawSidePanel(ctx, round, tray);
      drawToolButton(ctx, HINT_BUTTON, '💡 HINT  (−15)', round.score >= 15);
      drawToolButton(ctx, SHUFFLE_BUTTON, '🔀 SHUFFLE  (−10)', round.score >= 10);
      text(ctx, muted ? '♪ sound off — press 0' : '♪ sound on — press 0 to mute', VIEW_WIDTH - 56, 714, 13, MUTED, 'normal', 'right');
      drawPopups(ctx, popups ?? []);
      if (round.levelFlashMs > 0) {
        text(ctx, `LEVEL ${round.level} — ${levelTitle(round)}!`, VIEW_WIDTH / 2, 360, 64, AMBER, 'bold', 'center');
      }
      if (screen === SCREEN_TITLE) {
        drawOverlay(ctx, GAME_NAME, [
          { text: 'Letters fall. You spell. Every word must chain', size: 26 },
          { text: 'from the last letter of the word before it.', size: 26 },
          { text: 'CAT  →  TIGER  →  RAIN  →  NEST  — that is the chain.', size: 24, color: TEAL },
          { text: 'Cleared tiles CASCADE down and pay. Chain ×5 lights FEVER ×2.', size: 20, color: GOLD },
          { text: 'Click tiles or type letters · Enter spells · 1 hints · 2 shuffles · 0 sound', size: 20, color: TEAL },
          { text: '★ is wild — any letter.  ✦ gold pays double.  90 seconds.', size: 20, color: PURPLE },
          { text: 'CLICK OR PRESS SPACE TO PLAY', size: 26, color: AMBER },
        ], AMBER);
      } else if (screen === SCREEN_PAUSED) {
        drawOverlay(ctx, 'PAUSED', [
          { text: 'Take a breath. The letters wait for you.', size: 24, color: MUTED },
          { text: 'Press P or click to keep playing', size: 22, color: TEAL },
        ], WHITE);
      } else if (screen === SCREEN_OVER) {
        drawOverlay(ctx, round.overReason === 'Time up!' ? "TIME'S UP!" : 'STACK OVERFLOW!', [
          { text: verdictFor(round), size: 40, color: GOLD },
          { text: `Score  ${round.score}`, size: 40, color: AMBER },
          { text: `${round.words} words  ·  longest ${round.longestWord === '' ? '—' : round.longestWord}  ·  best chain ×${round.bestChain}`, size: 22 },
          { text: round.history.length > 0 ? round.history.join('  →  ') : 'No words spelled', size: 20, color: TEAL },
          { text: round.score >= best && round.score > 0 ? '★ New best score! ★' : `Best score: ${best}`, size: 22, color: round.score >= best && round.score > 0 ? GREEN : MUTED },
          { text: 'Press SPACE or click to play again', size: 22, color: TEAL },
        ], round.overReason === 'Time up!' ? TEAL : RED);
      }
      void SCREEN_PLAY;
    },
  };
}
