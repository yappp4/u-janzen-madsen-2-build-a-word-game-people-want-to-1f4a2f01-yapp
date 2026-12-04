# u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01-yapp

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/yappp4/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01-yapp/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/yappp4/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01-yapp/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

CHAINFALL is a fast arcade word game with three hooks stacked on one
twist: letters rain into a 7-column tray and you spell words with them
— and every word after the first must start with the last letter of
the word before it, chaining one word into the next. Cleared tiles
CASCADE down and pay for every tile that falls. A chain of 5 lights
FEVER: every point doubles for 12 seconds and the board turns gold.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

## How to play

- **Letters fall.** A new letter drops into a random column every second or so, faster as the round goes on.
- **Spell words.** Click tiles in order, or just type the letters — the game picks matching tiles. Enter (or the SPELL button) submits. Backspace undoes a letter.
- **The chain is the twist.** The first word can be anything (3+ letters, a real word). Every word after it must **start with the last letter of the word before it** — the big amber chain letter in the side panel. The panel shows the chain so far: `CAT → TIGER → RAIN → NEST`.
- **CASCADE.** When a word clears, the tiles above it drop into the gaps — every tile that falls pays +2 points.
- **FEVER.** Reach a chain of ×5 and FEVER lights for 12 seconds: every point ×2, gold board, gold timer. Chain ×10 lights it again.
- **Gold and wild tiles.** ✦ gold tiles pay double their letter. ★ wild tiles stand for any letter, including the chain letter when you need a bridge.
- **Tools.** HINT (−15 points, 1 key) lights up a word the tray can spell. SHUFFLE (−10 points, 2 key) re-deals every tile on the tray.
- **Sound.** Every pick, spell, cascade and FEVER has a synth blip, built live in the browser with no audio files. 0 toggles mute.
- **Game over.** The 90-second clock runs out, or a column fills to the top (stack overflow).

## Scoring

Letter values (rare letters pay more, gold tiles pay double) + a length
bonus (+5 per letter past 3) + a chain bonus (+10 per link) + the
cascade (+2 per tile that falls) — all doubled while FEVER is on.
Every 5 words the level rises: +50 points and faster drops, with a
title that grows with you: WARM-UP, ROLLING, ON FIRE, WORDSMITH,
CHAIN MASTER. The end screen gives you a verdict, your score, your
longest word, your best chain, and the whole word chain you spelled.

## Layout

- `game/index.html` — the page; `game/src/boot.js` — boot and the game loop
- `game/src/tuning.js` — every number that balances the game
- `game/src/tray.js` — the tray of falling letter tiles, gold and wild
- `game/src/rules.js` — the rules: word checks, chain, cascade, FEVER, scoring, timer
- `game/src/lexicon.js` — what counts as a word, wild tiles, best-word finder
- `game/src/painter.js` — everything drawn on the canvas
- `game/src/sound.js` — a tiny synth: every pick, spell, cascade and FEVER as a live blip, no audio files
- `game/src/controls.js` — mouse and keyboard, HINT and SHUFFLE buttons
- `game/src/scenes.js` — the staged screenshot scenes (`?shot=start|play|chain|end`)
- `game/src/random.js` — the seeded generator behind the letter rain
- `game/src/words.js` — the dictionary of playable words
- `main.ts` — the entry program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `scripts/capture-shots.py` — takes the 4 screenshots with Playwright

## Screenshots

`?shot=start` shows the title and rules, `?shot=play` a round in
progress with a word half-spelled, `?shot=chain` FEVER lit at chain ×6
with the next word fully selected, `?shot=end` the game-over screen
with the verdict and the whole word chain. All four are real renders
of the game, staged by playing its own rules forward from fixed seeds
(see `shots.json`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=sf371471&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
