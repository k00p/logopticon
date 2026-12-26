// LOG-UI-012: chirps stay silent while sound is off, and never start audio then.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CHIRP_COMMIT,
  CHIRP_PEAK_GAIN,
  CHIRP_SECONDS,
  CHIRP_SETTLE,
  chirpTone,
  createChirpPlayer,
} from '../src/ui/chirp.js';
import { createSound } from '../src/ui/sound.js';
import { createSoundPreference } from '../src/ui/sound-preference.js';

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value);
    },
    data,
  };
}

function fakeAudio() {
  const started = [];
  const oscillators = [];
  const context = {
    state: 'running',
    currentTime: 0,
    destination: { name: 'destination' },
    resume() {
      this.state = 'running';
    },
    createOscillator() {
      const oscillator = {
        type: '',
        frequency: {
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect() {},
        start(when) {
          started.push(when);
        },
        stop() {},
      };
      oscillators.push(oscillator);
      return oscillator;
    },
    createGain() {
      return {
        gain: {
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect() {},
      };
    },
  };
  return { context, started, oscillators };
}

function setupSound({ stored } = {}) {
  const audio = fakeAudio();
  let created = 0;
  const preference = createSoundPreference({
    storage: fakeStorage(stored ? { 'logopticon.sound': stored } : {}),
  });
  const player = createChirpPlayer({
    createContext: () => {
      created += 1;
      return audio.context;
    },
  });
  const sound = createSound({ preference, player });
  return { sound, audio, created: () => created };
}

test('commit and settle chirps use short quiet tones', () => {
  assert.equal(chirpTone(CHIRP_COMMIT).fromHz < chirpTone(CHIRP_COMMIT).toHz, true);
  assert.equal(chirpTone(CHIRP_SETTLE).fromHz > chirpTone(CHIRP_SETTLE).toHz, true);
  assert.ok(CHIRP_SECONDS <= 0.12);
  assert.ok(CHIRP_PEAK_GAIN <= 0.08);
});

test('a first visit does not start an AudioContext', () => {
  const { sound, created } = setupSound();
  assert.equal(sound.isEnabled(), false);
  assert.equal(sound.contextStarted(), false);
  assert.equal(created(), 0);
  assert.equal(sound.playCommit(), false);
  assert.equal(sound.playSettle(), false);
  assert.equal(sound.unlockIfOn(), false);
  assert.equal(created(), 0);
  assert.equal(sound.contextStarted(), false);
});

test('with sound off nothing plays and audio stays unstarted', () => {
  const { sound, created, audio } = setupSound({ stored: 'off' });
  sound.setEnabled(false);
  assert.equal(sound.playCommit(), false);
  assert.equal(sound.playSettle(), false);
  assert.equal(created(), 0);
  assert.equal(audio.started.length, 0);
});

test('turning sound on starts audio from that gesture and later chirps play', () => {
  const { sound, created, audio } = setupSound();
  sound.setEnabled(true);
  assert.equal(sound.isEnabled(), true);
  assert.equal(created(), 1);
  assert.equal(sound.playCommit(), true);
  assert.equal(sound.playSettle(), true);
  assert.equal(audio.started.length, 2);
});

test('a saved on choice still waits for a play or unlock before starting audio', () => {
  const { sound, created } = setupSound({ stored: 'on' });
  assert.equal(sound.isEnabled(), true);
  assert.equal(created(), 0);
  assert.equal(sound.contextStarted(), false);
  assert.equal(sound.unlockIfOn(), true);
  assert.equal(created(), 1);
});

test('when a commit and a settle land together the settle chirp waits until the commit ends', () => {
  const { sound, audio } = setupSound();
  sound.setEnabled(true);
  audio.context.currentTime = 1;
  sound.playCommit();
  sound.playSettle();
  assert.equal(audio.started[0], 1);
  assert.equal(audio.started[1], 1 + CHIRP_SECONDS);
});

test('a settle 5 ms after commit still starts when the commit ends', () => {
  const { sound, audio } = setupSound();
  sound.setEnabled(true);
  audio.context.currentTime = 2;
  sound.playCommit();
  audio.context.currentTime = 2.005;
  sound.playSettle();
  assert.equal(audio.started[0], 2);
  assert.equal(audio.started[1], 2 + CHIRP_SECONDS);
  assert.ok(audio.started[1] >= audio.started[0] + CHIRP_SECONDS);
});

test('a settle 40 ms after commit still starts when the commit ends', () => {
  const { sound, audio } = setupSound();
  sound.setEnabled(true);
  audio.context.currentTime = 3;
  sound.playCommit();
  audio.context.currentTime = 3.04;
  sound.playSettle();
  assert.equal(audio.started[0], 3);
  assert.equal(audio.started[1], 3 + CHIRP_SECONDS);
  assert.ok(audio.started[1] >= audio.started[0] + CHIRP_SECONDS);
});

test('a settle well after the commit ends starts immediately', () => {
  const { sound, audio } = setupSound();
  sound.setEnabled(true);
  audio.context.currentTime = 4;
  sound.playCommit();
  audio.context.currentTime = 4.2;
  sound.playSettle();
  assert.equal(audio.started[0], 4);
  assert.equal(audio.started[1], 4.2);
});

test('the composition root chirps on query commit and when the shelves settle', () => {
  assert.match(main, /createSound/);
  assert.match(main, /sound\.playCommit\(\)/);
  assert.match(main, /sound\.playSettle\(\)/);
  assert.match(main, /onSoundRequest: \(\) => sound\.toggle\(\)/);
  assert.match(main, /sound\.unlockIfOn\(\)/);
});
