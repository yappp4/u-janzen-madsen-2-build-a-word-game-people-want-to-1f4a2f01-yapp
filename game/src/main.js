// SPDX-License-Identifier: MIT
// CHAINFALL — boot and the one loop: input is read every frame, the
// game advances in real time, and the renderer paints what is there.
// The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the letter rain. ?shot=start|play|chain|end (with
// &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, GAME_NAME } from './config.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './config.js';
import { createRandom } from './random.js';
import { createBoard, dropLetter, findTile } from './board.js';
import { createGame, EVENT_OVER, stepGame, submitWord } from './game.js';
import { ACTION_BACKSPACE, ACTION_CLEAR, ACTION_CONFIRM, ACTION_PAUSE, ACTION_SUBMIT, createInput, pickTileForLetter, toggleTile } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const board = createBoard();
const state = createGame();
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts one visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, { state, board, random });
  let painted = 0;
  function paint() {
    renderer.draw({ state, board, screen: scene.screen, best: scene.best });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, board);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen
  // changes and each spelled word.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    board.columns.forEach((column) => { column.length = 0; });
    board.selected = [];
    const fresh = createGame();
    Object.assign(state, fresh);
    for (let index = 0; index < 12; index += 1) dropLetter(board, random);
    screen = SCREEN_PLAY;
    announce(`${GAME_NAME}. Spell a word to begin. 90 seconds.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (state.score > best) {
      best = state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${state.score}. Best ${best}.`);
  }

  function handleTyping() {
    const letter = input.takeTypedLetter();
    if (letter === '' || screen !== SCREEN_PLAY) return;
    const tile = pickTileForLetter(board, letter);
    if (tile !== null) toggleTile(board, tile.id);
  }

  function handleClicks() {
    const id = input.takeClickedTile();
    if (id >= 0 && screen === SCREEN_PLAY) {
      if (findTile(board, id) !== null) toggleTile(board, id);
    }
    const button = input.takeClickedButton();
    if (button === 'spell' && screen === SCREEN_PLAY) submitWord(state, board);
    else if (button === 'clear' && screen === SCREEN_PLAY) board.selected = [];
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_SUBMIT) {
      const before = state.words;
      submitWord(state, board);
      if (state.words > before) announce(`${state.lastWord}, plus ${state.lastPoints} points.`);
      else announce(state.message);
    } else if (actions & ACTION_BACKSPACE) {
      board.selected.pop();
    } else if (actions & ACTION_CLEAR) {
      board.selected = [];
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(now - last, 250);
    last = now;
    handleActions();
    handleClicks();
    handleTyping();
    if (screen === SCREEN_PLAY) {
      if (stepGame(state, board, random, dt) & EVENT_OVER) endGame();
    }
    renderer.draw({ state, board, screen, best });
  }

  // Leaving the tab pauses a running game rather than letting letters
  // fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // The opening rain: a few letters are already waiting on the title.
  for (let index = 0; index < 14; index += 1) dropLetter(board, random);
  announce(`${GAME_NAME}. Press Space or click to start.`);
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
