// SPDX-License-Identifier: MIT
// CHAINFALL — boot and the one loop: input is read every frame, the
// round advances in real time, and the painter paints what is there.
// The game moves between four screens: title, play, paused and game over.
// Spelled words burst a floating "+points" popup over the tray.
//
// ?seed=N fixes the letter rain. ?shot=start|play|chain|end (with
// &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, GAME_NAME } from './tuning.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './tuning.js';
import { createRandom } from './random.js';
import { createTray, rainLetter, tileById } from './tray.js';
import { buyHint, buyShuffle, createRound, EVENT_FEVER, EVENT_LEVEL, EVENT_OVER, feverOn, submitSpelling, tickRound } from './rules.js';
import { ACTION_BACKSPACE, ACTION_CLEAR, ACTION_CONFIRM, ACTION_HINT, ACTION_MUTE, ACTION_PAUSE, ACTION_SHUFFLE, ACTION_SUBMIT, createControls, pickTileForLetter, tileCentre, toggleTile } from './controls.js';
import { createPainter } from './painter.js';
import { createSoundEngine } from './sound.js';
import { stageScene } from './scenes.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const tray = createTray();
const round = createRound();
const painter = createPainter(canvas);
const sound = createSoundEngine();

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
  const scene = stageScene(name, { round, tray, random });
  let painted = 0;
  function paint() {
    painter.draw({ round, tray, screen: scene.screen, best: scene.best, popups: scene.popups, muted: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const controls = createControls(canvas, tray);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let popups = [];
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen
  // changes and each spelled word.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    tray.columns.forEach((column) => { column.length = 0; });
    tray.selected = [];
    popups = [];
    const fresh = createRound();
    Object.assign(round, fresh);
    for (let index = 0; index < 12; index += 1) rainLetter(tray, random);
    screen = SCREEN_PLAY;
    announce(`${GAME_NAME}. Spell a word to begin. 90 seconds.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    const isBest = round.score > best && round.score > 0;
    if (round.score > best) {
      best = round.score;
      saveBest(best);
    }
    sound.over(isBest);
    announce(`Game over. Score ${round.score}. Best ${best}.`);
  }

  /** The centre of the current selection, for the points popup. */
  function selectionCentre() {
    let x = 0;
    let y = 0;
    let count = 0;
    for (const id of tray.selected) {
      const found = tileById(tray, id);
      if (found === null) continue;
      const centre = tileCentre(found.column, found.row);
      x += centre.x;
      y += centre.y;
      count += 1;
    }
    return count === 0 ? { x: 340, y: 340 } : { x: x / count, y: y / count };
  }

  function spellNow() {
    const before = round.words;
    const centre = selectionCentre();
    const feverWas = feverOn(round);
    const event = submitSpelling(round, tray);
    if (round.words > before) {
      popups.push({
        x: centre.x, y: centre.y,
        text: `+${round.lastPoints}${feverWas ? ' · FEVER ×2' : ''}`,
        color: feverWas ? '#ffd34d' : '#4ade80',
        size: 34, ageMs: 0, lifeMs: 1400,
      });
      sound.spell();
      if (round.lastCascade > 0) sound.cascade(round.lastCascade);
      if (event & EVENT_FEVER) sound.fever();
      else if (event & EVENT_LEVEL) sound.level();
      announce(`${round.lastWord}, plus ${round.lastPoints} points.`);
    } else {
      sound.denied();
      announce(round.message);
    }
  }

  function handleTyping() {
    const letter = controls.takeTypedLetter();
    if (letter === '' || screen !== SCREEN_PLAY) return;
    const tile = pickTileForLetter(tray, letter);
    if (tile !== null && toggleTile(tray, tile.id)) sound.select(tray.selected.length);
  }

  function handleClicks() {
    const id = controls.takeClickedTile();
    if (id >= 0 && screen === SCREEN_PLAY) {
      if (tileById(tray, id) !== null && toggleTile(tray, id)) sound.select(tray.selected.length);
    }
    const button = controls.takeClickedButton();
    if (button === 'spell' && screen === SCREEN_PLAY) spellNow();
    else if (button === 'clear' && screen === SCREEN_PLAY) tray.selected = [];
    else if (button === 'hint' && screen === SCREEN_PLAY) {
      if (buyHint(round, tray)) sound.hint();
    } else if (button === 'shuffle' && screen === SCREEN_PLAY) {
      if (buyShuffle(round, tray, random)) sound.shuffle();
    }
  }

  function handleActions() {
    const actions = controls.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_MUTE) {
      const nowMuted = sound.toggleMute();
      announce(nowMuted ? 'Sound off.' : 'Sound on.');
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
    if (actions & ACTION_SUBMIT) spellNow();
    else if (actions & ACTION_BACKSPACE) tray.selected.pop();
    else if (actions & ACTION_CLEAR) tray.selected = [];
    else if (actions & ACTION_HINT) {
      if (buyHint(round, tray)) sound.hint();
    } else if (actions & ACTION_SHUFFLE) {
      if (buyShuffle(round, tray, random)) sound.shuffle();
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
      if (tickRound(round, tray, random, dt) & EVENT_OVER) endGame();
    }
    for (const popup of popups) popup.ageMs += dt;
    popups = popups.filter((popup) => popup.ageMs < popup.lifeMs);
    painter.draw({ round, tray, screen, best, popups, muted: sound.isMuted() });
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
  for (let index = 0; index < 14; index += 1) rainLetter(tray, random);
  announce(`${GAME_NAME}. Press Space or click to start.`);
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
