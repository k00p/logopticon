import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bookColorOf } from '../src/scene/book-color.js';

const book = (status, rating = 0) => ({ id: 1, title: 'T', status, rating });
const isGreenDominant = (color) => color.g > color.r * 1.5 && color.g > color.b * 1.5;

test('hollow books are neon green; filled books are not', () => {
  for (const status of ['want', 'owned-unread', 'reading']) assert.ok(isGreenDominant(bookColorOf(book(status))), status);
  assert.ok(!isGreenDominant(bookColorOf(book('read', 5))));
});

test('want-to-read is fainter than owned or started, and dnf is dimmest', () => {
  const brightness = (status) => bookColorOf(book(status)).g;
  assert.ok(brightness('want') < brightness('owned-unread'));
  assert.ok(brightness('dnf') < brightness('want'));
});
