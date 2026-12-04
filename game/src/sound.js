// SPDX-License-Identifier: MIT
// CHAINFALL — sound: a tiny synthesizer with no audio files and no
// network. Every sound is an oscillator built live in the browser, so
// the game stays a handful of static files. The engine starts only on
// the player's first gesture (browsers block sound before one), every
// call is a no-op until then, and everything is wrapped so a browser
// without audio never breaks the game. Mute lives in local storage.
const MUTE_KEY = 'chainfall-muted';

// Notes as semitone offsets from A4 (440 Hz).
const NOTE = {
  C4: -9, D4: -7, E4: -5, F4: -4, G4: -2, A4: 0, B4: 2,
  C5: 3, D5: 5, E5: 7, F5: 8, G5: 10, A5: 12, B5: 14, C6: 15,
};

function frequency(note) {
  return 440 * Math.pow(2, NOTE[note] / 12);
}

/** A tiny synth: bleeps, chimes and fanfares from raw oscillators. */
export function createSoundEngine() {
  let context = null;
  let master = null;
  let muted = false;
  try {
    muted = window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    muted = false;
  }

  /** Build the audio graph on the first gesture that asks for sound. */
  function ensure() {
    if (context !== null) return context !== null;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (AudioContext === undefined) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context !== null;
  }

  /** One note: an oscillator that swells in and fades out. */
  function tone(note, startAt, lasts, kind = 'sine', loud = 1) {
    if (context === null || master === null || muted) return;
    const when = context.currentTime + startAt;
    const voice = context.createOscillator();
    const envelope = context.createGain();
    voice.type = kind;
    voice.frequency.value = frequency(note);
    envelope.gain.setValueAtTime(0, when);
    envelope.gain.linearRampToValueAtTime(loud, when + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.001, when + lasts);
    voice.connect(envelope);
    envelope.connect(master);
    voice.start(when);
    voice.stop(when + lasts + 0.05);
  }

  /** A note that slides from one pitch to another: the shuffle swish. */
  function slide(fromNote, toNote, lasts) {
    if (context === null || master === null || muted) return;
    const when = context.currentTime;
    const voice = context.createOscillator();
    const envelope = context.createGain();
    voice.type = 'triangle';
    voice.frequency.setValueAtTime(frequency(fromNote), when);
    voice.frequency.exponentialRampToValueAtTime(frequency(toNote), when + lasts);
    envelope.gain.setValueAtTime(0.5, when);
    envelope.gain.exponentialRampToValueAtTime(0.001, when + lasts);
    voice.connect(envelope);
    envelope.connect(master);
    voice.start(when);
    voice.stop(when + lasts + 0.05);
  }

  return {
    /** True when the player muted the game. */
    isMuted() {
      return muted;
    },
    /** Flip mute and remember it; returns the new state. */
    toggleMute() {
      muted = !muted;
      try {
        window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
      } catch {
        // Storage can be off: mute then lasts one visit.
      }
      return muted;
    },
    /** A tile picked: the pitch climbs with the word's length. */
    select(length) {
      if (!ensure()) return;
      const ladder = ['C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6'];
      tone(ladder[Math.min(length - 1, ladder.length - 1)], 0, 0.09, 'triangle', 0.7);
    },
    /** A word spelled: a bright three-note chime. */
    spell() {
      if (!ensure()) return;
      tone('C5', 0, 0.16);
      tone('E5', 0.07, 0.16);
      tone('G5', 0.14, 0.24);
    },
    /** Tiles cascading down: quick falling blips, one per tile. */
    cascade(count) {
      if (!ensure()) return;
      const steps = Math.min(count, 6);
      for (let index = 0; index < steps; index += 1) {
        tone('G5', 0.03 + index * 0.035, 0.07, 'sine', 0.4);
      }
    },
    /** FEVER lights: a four-note rising fanfare. */
    fever() {
      if (!ensure()) return;
      tone('C5', 0, 0.14, 'square', 0.5);
      tone('E5', 0.09, 0.14, 'square', 0.5);
      tone('G5', 0.18, 0.14, 'square', 0.5);
      tone('C6', 0.27, 0.3, 'square', 0.6);
    },
    /** A level gained: two proud notes. */
    level() {
      if (!ensure()) return;
      tone('A4', 0, 0.14, 'triangle', 0.8);
      tone('A5', 0.1, 0.22, 'triangle', 0.8);
    },
    /** A rejected word: a low dull buzz. */
    denied() {
      if (!ensure()) return;
      tone('F4', 0, 0.16, 'sawtooth', 0.35);
    },
    /** A hint bought: a soft two-note sparkle. */
    hint() {
      if (!ensure()) return;
      tone('E5', 0, 0.1, 'sine', 0.6);
      tone('B5', 0.08, 0.14, 'sine', 0.6);
    },
    /** A shuffle: a rising swish across the tray. */
    shuffle() {
      if (!ensure()) return;
      slide('C4', 'C6', 0.22);
    },
    /** Game over: a short closing phrase, major when it is a best. */
    over(isBest) {
      if (!ensure()) return;
      if (isBest) {
        tone('C5', 0, 0.18);
        tone('E5', 0.14, 0.18);
        tone('G5', 0.28, 0.18);
        tone('C6', 0.42, 0.4);
      } else {
        tone('E5', 0, 0.18);
        tone('C4', 0.16, 0.3);
      }
    },
  };
}
