import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layOutWorld } from '../src/layout/world-layout.js';
import {
  FLOOR_SIGN_FADE, FLOOR_SIGN_FIT_DISTANCE_PER_WIDTH, LABEL_KINDS, fadeOpacity, floorSignFade, planLabels,
} from '../src/layout/label-plan.js';

const PHONE_VIEW_WIDTH_PER_METRE = 2 * Math.tan((41 / 2) * (Math.PI / 180)); // 390x844 portrait

test('a small sign keeps the standard fade, a wide one hides until the phone can see all of it', () => {
  assert.deepEqual(floorSignFade(1), FLOOR_SIGN_FADE);
  const wide = floorSignFade(6);
  assert.equal(wide.near, 6 * FLOOR_SIGN_FIT_DISTANCE_PER_WIDTH);
  assert.ok(Math.abs(wide.far - wide.near - (FLOOR_SIGN_FADE.far - FLOOR_SIGN_FADE.near)) < 1e-9);
  assert.equal(wide.hideWhenClose, true);
});

test('every painted sign is fully faded in only where a phone in portrait sees its whole width', () => {
  const labels = planLabels(layOutWorld(manyBooks())).filter((label) => label.placement === 'floor');
  assert.ok(labels.length > 4);
  for (const label of labels) {
    const fullyVisibleFrom = label.fade.far;
    assert.ok(fullyVisibleFrom * PHONE_VIEW_WIDTH_PER_METRE >= label.width, label.id);
    assert.equal(fadeOpacity(label, fullyVisibleFrom), 1);
    assert.equal(fadeOpacity(label, label.width * 0.5), 0, label.id);
  }
});

test('section and genre names are still readable from the booth', () => {
  const labels = planLabels(layOutWorld(manyBooks()));
  const named = labels.filter((label) => label.kind === LABEL_KINDS.genre || label.kind === LABEL_KINDS.section);
  const readable = named.filter((label) => {
    const angle = (label.angle0 + label.angle1) / 2;
    const radius = (label.radius0 + label.radius1) / 2;
    return fadeOpacity(label, Math.hypot(radius * Math.cos(angle), radius * Math.sin(angle))) >= 0.5;
  });
  assert.equal(readable.length, named.length);
});

function manyBooks() {
  const books = [];
  let id = 0;
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    for (let author = 0; author < 3; author += 1) {
      const name = `${letter}hero${author} ${letter}surname${author}`;
      for (let n = 0; n < 8; n += 1) {
        books.push({ id, title: `${name} ${n}`, author: name, series: '', seriesNumber: '', status: 'read' });
        id += 1;
      }
    }
  }
  return books;
}
