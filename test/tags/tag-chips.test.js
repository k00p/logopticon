import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chipGroupsOf } from '../../src/tags/tag-chips.js';

const tagGroups = [
  { id: 'family', name: 'Genre families' }, { id: 'tone', name: 'Tone' }, { id: 'format', name: 'Format and length' },
];
const tagVocabulary = [
  { slug: 'fantasy', name: 'Fantasy', group: 'family' },
  { slug: 'science-fiction', name: 'Science Fiction', group: 'family' },
  { slug: 'grimdark', name: 'Grimdark', group: 'tone', signal: 'penalty' },
  { slug: 'humorous', name: 'Humorous', group: 'tone' },
  { slug: 'frenetic', name: 'Frenetic', group: 'tone', signal: 'avoid' },
  { slug: 'cozy', name: 'Cozy', group: 'tone', signal: 'weak-evidence' },
  { slug: 'audiobook', name: 'Audiobook', group: 'format' },
];
const bookWith = (...slugs) => ({ tagging: { tags: slugs.map((slug) => ({ slug })) } });
const books = [bookWith('fantasy', 'grimdark', 'audiobook'), bookWith('science-fiction', 'humorous'), bookWith('science-fiction', 'cozy')];
const groups = chipGroupsOf({ tagGroups, tagVocabulary, books });

test('genre families come first and the derived format tags are not toggles', () => {
  assert.deepEqual(groups.map((group) => group.id), ['family', 'tone']);
  assert.equal(groups[0].isFirst, true);
});

test('each chip counts the books that carry its tag, most-used first', () => {
  assert.deepEqual(groups[0].chips.map((chip) => [chip.slug, chip.count]), [['science-fiction', 2], ['fantasy', 1]]);
});

test('avoid and penalty chips are dimmed and listed after the other chips', () => {
  const tone = groups[1].chips;
  assert.deepEqual(tone.map((chip) => chip.slug), ['cozy', 'humorous', 'grimdark', 'frenetic']);
  assert.deepEqual(tone.map((chip) => chip.isDimmed), [false, false, true, true]);
});

test('a chip with no books is marked empty so it cannot be toggled', () => {
  assert.equal(groups[1].chips.find((chip) => chip.slug === 'frenetic').isEmpty, true);
  assert.equal(groups[1].chips.find((chip) => chip.slug === 'grimdark').isEmpty, false);
});
