// LOG-LAYOUT-009 and LOG-UI-011: one motion preference, OS default, panel override, persistence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MOTION_FULL,
  MOTION_QUERY,
  MOTION_REDUCE,
  MOTION_STORAGE_KEY,
  createMotionPreference,
  motionControlLabel,
} from '../src/ui/motion-preference.js';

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

function fakeMedia(matches) {
  const listeners = [];
  return {
    matches,
    addEventListener(type, listener) {
      if (type === 'change') listeners.push(listener);
    },
    removeEventListener(type, listener) {
      if (type !== 'change') return;
      const index = listeners.indexOf(listener);
      if (index >= 0) listeners.splice(index, 1);
    },
    setMatches(next) {
      this.matches = next;
      for (const listener of [...listeners]) listener({ matches: next });
    },
    listenerCount() {
      return listeners.length;
    },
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

function fakeRoot() {
  return { dataset: {} };
}

test('with no saved override the OS reduced-motion setting is the default', () => {
  const reduced = createMotionPreference({ storage: fakeStorage(), media: fakeMedia(true), root: fakeRoot() });
  const full = createMotionPreference({ storage: fakeStorage(), media: fakeMedia(false), root: fakeRoot() });
  assert.equal(reduced.isReduced(), true);
  assert.equal(full.isReduced(), false);
  assert.equal(reduced.label(), 'Reduce motion');
  assert.equal(full.label(), 'Reduce motion');
});

test('a saved override wins over the OS setting', () => {
  const storage = fakeStorage({ [MOTION_STORAGE_KEY]: MOTION_FULL });
  const preference = createMotionPreference({ storage, media: fakeMedia(true), root: fakeRoot() });
  assert.equal(preference.isReduced(), false);
  preference.setReduced(true);
  assert.equal(preference.isReduced(), true);
  assert.equal(storage.data[MOTION_STORAGE_KEY], MOTION_REDUCE);
});

test('the panel toggle writes the override to localStorage', () => {
  const storage = fakeStorage();
  const preference = createMotionPreference({ storage, media: fakeMedia(false), root: fakeRoot() });
  preference.toggle();
  assert.equal(preference.isReduced(), true);
  assert.equal(storage.data[MOTION_STORAGE_KEY], MOTION_REDUCE);
  preference.toggle();
  assert.equal(preference.isReduced(), false);
  assert.equal(storage.data[MOTION_STORAGE_KEY], MOTION_FULL);
});

test('a later visit reads the saved override', () => {
  const storage = fakeStorage();
  createMotionPreference({ storage, media: fakeMedia(false), root: fakeRoot() }).setReduced(true);
  const again = createMotionPreference({ storage, media: fakeMedia(false), root: fakeRoot() });
  assert.equal(again.isReduced(), true);
});

test('live OS changes apply only when no override is saved', () => {
  const media = fakeMedia(false);
  const root = fakeRoot();
  const preference = createMotionPreference({ storage: fakeStorage(), media, root });
  const seen = [];
  preference.subscribe((isReduced) => seen.push(isReduced));
  media.setMatches(true);
  assert.equal(preference.isReduced(), true);
  assert.equal(root.dataset.motion, MOTION_REDUCE);
  assert.deepEqual(seen, [true]);

  preference.setReduced(false);
  media.setMatches(false);
  media.setMatches(true);
  assert.equal(preference.isReduced(), false);
  assert.equal(root.dataset.motion, MOTION_FULL);
});

test('subscribers hear a panel toggle at once', () => {
  const preference = createMotionPreference({ storage: fakeStorage(), media: fakeMedia(false), root: fakeRoot() });
  const seen = [];
  preference.subscribe((isReduced) => seen.push(isReduced));
  preference.toggle();
  assert.deepEqual(seen, [true]);
});

test('the document attribute follows the preference so CSS can obey it', () => {
  const root = fakeRoot();
  const preference = createMotionPreference({ storage: fakeStorage(), media: fakeMedia(true), root });
  assert.equal(root.dataset.motion, MOTION_REDUCE);
  preference.setReduced(false);
  assert.equal(root.dataset.motion, MOTION_FULL);
});

test('an unknown stored value is ignored and the OS setting is used', () => {
  const preference = createMotionPreference({
    storage: fakeStorage({ [MOTION_STORAGE_KEY]: 'maybe' }),
    media: fakeMedia(true),
    root: fakeRoot(),
  });
  assert.equal(preference.isReduced(), true);
});

test('the control label is the fixed plain-English name', () => {
  assert.equal(motionControlLabel(), 'Reduce motion');
});

test('when storage throws, toggle and setReduced still apply in memory', () => {
  const media = fakeMedia(false);
  const root = fakeRoot();
  const preference = createMotionPreference({ storage: throwingStorage(), media, root });
  assert.equal(preference.isReduced(), false);
  preference.toggle();
  assert.equal(preference.isReduced(), true);
  assert.equal(root.dataset.motion, MOTION_REDUCE);
  preference.setReduced(false);
  assert.equal(preference.isReduced(), false);
  assert.equal(root.dataset.motion, MOTION_FULL);
  media.setMatches(true);
  assert.equal(preference.isReduced(), false);
});

test('dispose removes the media-query listener', () => {
  const media = fakeMedia(false);
  const preference = createMotionPreference({ storage: fakeStorage(), media, root: fakeRoot() });
  const seen = [];
  preference.subscribe((isReduced) => seen.push(isReduced));
  assert.equal(media.listenerCount(), 1);
  preference.dispose();
  assert.equal(media.listenerCount(), 0);
  media.setMatches(true);
  assert.deepEqual(seen, []);
  assert.equal(preference.isReduced(), true);
});

test('only the motion-preference module asks the OS about reduced motion', () => {
  const files = [
    'src/main.js',
    'src/ui/lcars-panel.js',
    'src/interaction/layout-switcher.js',
    'src/interaction/glow-controller.js',
    'src/camera/camera-rig.js',
    'src/interaction/book-inspector.js',
    'src/scene/render-quality.js',
  ];
  for (const file of files) {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /prefers-reduced-motion/, file);
    if (file !== 'src/scene/render-quality.js') assert.doesNotMatch(source, /matchMedia/, file);
  }
  const preference = readFileSync(new URL('../src/ui/motion-preference.js', import.meta.url), 'utf8');
  assert.match(preference, /prefers-reduced-motion: reduce/);
  assert.equal(MOTION_QUERY, '(prefers-reduced-motion: reduce)');
});
