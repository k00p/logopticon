// LOG-UI-008: sound starts off, the panel choice persists, and storage errors stay safe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SOUND_OFF,
  SOUND_ON,
  SOUND_STORAGE_KEY,
  createSoundPreference,
  soundControlLabel,
} from '../src/ui/sound-preference.js';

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

function throwingStorage() {
  return {
    getItem() {
      throw new Error('storage blocked');
    },
    setItem() {
      throw new Error('storage blocked');
    },
  };
}

test('a first visit starts with sound off', () => {
  const preference = createSoundPreference({ storage: fakeStorage() });
  assert.equal(preference.isEnabled(), false);
  assert.equal(preference.label(), 'Sound');
  assert.equal(soundControlLabel(), 'Sound');
});

test('the panel toggle writes the choice to localStorage', () => {
  const storage = fakeStorage();
  const preference = createSoundPreference({ storage });
  preference.toggle();
  assert.equal(preference.isEnabled(), true);
  assert.equal(storage.data[SOUND_STORAGE_KEY], SOUND_ON);
  preference.toggle();
  assert.equal(preference.isEnabled(), false);
  assert.equal(storage.data[SOUND_STORAGE_KEY], SOUND_OFF);
});

test('a later visit reads the saved choice', () => {
  const storage = fakeStorage();
  createSoundPreference({ storage }).setEnabled(true);
  const again = createSoundPreference({ storage });
  assert.equal(again.isEnabled(), true);
});

test('an unknown stored value is ignored and sound stays off', () => {
  const preference = createSoundPreference({
    storage: fakeStorage({ [SOUND_STORAGE_KEY]: 'maybe' }),
  });
  assert.equal(preference.isEnabled(), false);
});

test('when storage throws, toggle still applies in memory', () => {
  const preference = createSoundPreference({ storage: throwingStorage() });
  assert.equal(preference.isEnabled(), false);
  preference.toggle();
  assert.equal(preference.isEnabled(), true);
  preference.setEnabled(false);
  assert.equal(preference.isEnabled(), false);
});

test('subscribers hear a panel toggle at once', () => {
  const preference = createSoundPreference({ storage: fakeStorage() });
  const seen = [];
  preference.subscribe((isEnabled) => seen.push(isEnabled));
  preference.toggle();
  preference.toggle();
  assert.deepEqual(seen, [true, false]);
});
