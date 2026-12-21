import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appearanceOf, FORMS, MARKS } from '../src/library/book-appearance.js';

const book = (status, rating = 0) => ({ title: 'T', status, rating });

test('only read books are filled', () => {
  assert.equal(appearanceOf(book('read')).form, FORMS.filled);
  for (const status of ['reading', 'dnf', 'want', 'owned-unread']) {
    assert.equal(appearanceOf(book(status)).form, FORMS.hollow, status);
  }
});

test('a low rating dims a filled book but keeps it filled', () => {
  const low = appearanceOf(book('read', 2));
  assert.equal(low.form, FORMS.filled);
  assert.ok(low.brightness < appearanceOf(book('read', 5)).brightness);
});

test('owned-unread carries a pip and dnf is dusty and dimmest', () => {
  assert.equal(appearanceOf(book('owned-unread')).mark, MARKS.ownedPip);
  const dnf = appearanceOf(book('dnf'));
  assert.ok(dnf.isDusty);
  assert.ok(dnf.brightness < appearanceOf(book('want')).brightness);
});
