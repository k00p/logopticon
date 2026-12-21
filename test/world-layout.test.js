import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { csvParse } from 'd3-dsv';
import { buildLibraryFile } from '../src/library/library-file.js';
import { toBook } from '../src/library/book.js';
import { buildShelfTree, PROLIFIC_AUTHOR_MIN_WORKS, UNCLASSIFIED_GENRE } from '../src/layout/shelf-groups.js';
import { BAY, SECTIONS_INNER_RADIUS, WALK_RING_OUTER_RADIUS } from '../src/layout/dimensions.js';
import { FULL_TURN, layOutWorld } from '../src/layout/world-layout.js';
import { vocabulary } from './tags/helpers.js';

const csv = readFileSync(new URL('./fixtures/books-sample.csv', import.meta.url), 'utf8');
const books = csvParse(csv).map(toBook);
const world = layOutWorld(books);
const slotOf = new Map(world.slots.map((slot) => [slot.bookId, slot]));
const library = { ...world, books: books.map((book) => ({ ...book, ...slotOf.get(book.id) })) };
const libraryFile = buildLibraryFile(csv, { booksCsv: 'fixture' }, { vocabulary, evidenceFor: () => undefined });
const regionsOfKind = (kind) => library.regions.filter((region) => region.kind === kind);
const radiusOf = ({ x, z }) => Math.hypot(x, z);

test('every book gets exactly one shelf slot', () => {
  assert.equal(library.books.length, 8);
  for (const book of library.books) assert.ok(library.bays[book.bayId], book.title);
});

test('status counts come from the csv', () => {
  assert.deepEqual(libraryFile.statusCounts, { read: 4, reading: 1, dnf: 1, want: 1, 'owned-unread': 1 });
});

test('all books sit in one honest unclassified genre ring around the walking ring', () => {
  const [genre, ...extra] = regionsOfKind('genre');
  assert.equal(extra.length, 0);
  assert.equal(genre.name, UNCLASSIFIED_GENRE);
  assert.equal(genre.radius0, WALK_RING_OUTER_RADIUS);
  assert.equal(genre.radius1, SECTIONS_INNER_RADIUS);
  assert.ok(Math.abs(genre.angle1 - genre.angle0 - FULL_TURN) < 1e-9);
});

test('prolific authors get their own region; others shelve by surname letter', () => {
  const [genre] = buildShelfTree(library.books).children;
  const names = genre.children.flatMap((section) => section.children.map((group) => group.name));
  assert.equal(PROLIFIC_AUTHOR_MIN_WORKS, 6);
  assert.deepEqual([...names].sort(), ['Ada Prolific', 'Authors Q', 'Authors T']);
});

test('sections tile the full 360 degrees with no overlap', () => {
  const sections = regionsOfKind('section').sort((a, b) => a.angle0 - b.angle0);
  assert.ok(sections.length >= 1);
  assert.ok(Math.abs(sections.reduce((sum, s) => sum + (s.angle1 - s.angle0), 0) - FULL_TURN) < 1e-9);
  sections.slice(1).forEach((section, i) => assert.ok(Math.abs(section.angle0 - sections[i].angle1) < 1e-9));
});

test('shelf bands sit inside their section wedge, stacked outward', () => {
  const sections = new Map(regionsOfKind('section').map((s) => [s.id.replace('section-', ''), s]));
  for (const band of library.regions.filter((r) => r.id.startsWith('group-'))) {
    const section = sections.get(band.id.split('-')[1]);
    assert.equal(band.angle0, section.angle0);
    assert.equal(band.angle1, section.angle1);
    assert.ok(band.radius0 >= SECTIONS_INNER_RADIUS && band.radius1 <= section.radius1 + 1e-9);
    assert.ok(band.radius1 > band.radius0);
  }
});

test('a series stands in reading order', () => {
  const looping = library.books.filter((b) => b.series === 'Looping');
  const bay = library.bays[looping[0].bayId];
  const clockwise = [-bay.z, bay.x];
  const along = (book) => book.position[0] * clockwise[0] + book.position[2] * clockwise[1];
  const ordered = [...looping].sort((a, b) => along(a) - along(b));
  assert.deepEqual(ordered.map((b) => b.seriesNumber), ['1', '2', '3', '10']);
});

test('books keep the walking ring clear and stand on a deck inside the camp', () => {
  for (const { position: [x, y, z], title } of library.books) {
    const radius = radiusOf({ x, z });
    assert.ok(radius > SECTIONS_INNER_RADIUS && radius < library.camp.radius, title);
    assert.ok(y > 0 && y < BAY.height, title);
  }
});
