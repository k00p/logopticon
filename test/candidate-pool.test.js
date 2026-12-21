import { test } from 'node:test';
import assert from 'node:assert/strict';
import { joinPool, CANDIDATE_STATUS } from '../src/library/candidate-pool.js';

const HEADER = 'recommended_on,title,author,series,series_no,format,plus_included,url,why,verdict,verdict_on,notes';
const row = (on, title, author, plus, asin, why, verdict, notes = '') =>
  `${on},${title},${author},${title},1,audible,${plus},https://www.audible.com/pd/${title.replaceAll(' ', '-')}-Audiobook/${asin},"${why}",${verdict},,${notes}`;
const csv = [
  HEADER,
  row('2026-11-01', 'Old Loop', 'Ann Ames', 'yes', 'B000000001', 'A loop.', 'pretty-good'),
  row('2026-11-01', 'Grim Road', 'Bo Brook', 'yes', 'B000000002', 'Revenge cultivation.', 'dnf'),
  row('2026-11-01', 'Iron Start', 'Cy Cole', 'sale', 'B000000003', 'Slow academy.', 'in-progress'),
  row('2026-11-01', 'New Pick', 'Di Dale', 'yes', 'B000000004', 'First pitch.', 'offered'),
  row('2026-12-01', 'New Pick', 'Di Dale', 'no', 'B000000004', 'Second pitch wins.', 'offered'),
  row('2026-12-01', 'Fresh One', 'Ed Eng', 'sale', 'B000000005', 'A time loop.', 'offered'),
  row('2026-12-01', 'Known Title', 'Fay Fox', 'yes', 'B000000006', 'Already logged.', 'offered'),
  row('2026-12-01', 'Odd Verdict', 'Gus Gray', 'yes', 'B000000007', 'Hmm.', 'maybe later'),
  row('2026-12-01', 'Unlogged Read', 'Hal Hart', 'yes', 'B000000008', 'Started.', 'in-progress'),
  row('2026-12-01', 'Same Name', 'Other Author', 'yes', 'B000000009', 'Near miss.', 'offered'),
].join('\n');
const work = (id, title, author, status = 'read') => ({
  id, title, author, series: '', seriesNumber: '', formats: ['audible'], sources: ['audible'], status, rating: 0,
  dateStarted: '', dateFinished: '', narrator: '', tags: [], notes: '', audibleStatus: '', kindleStatus: '',
});
const books = [
  work(0, 'Old Loop', 'Ann Ames'),
  work(1, 'Grim Road', 'Bo Brook', 'dnf'),
  work(2, 'Iron Start', 'Cy Cole', 'reading'),
  work(3, 'Known Title', 'Fay Fox', 'want'),
  work(4, 'Odd Verdict', 'Gus Gray'),
  work(5, 'Same Name', 'Real Author'),
];
const { books: all, report } = joinPool(books, csv);
const byTitle = (title) => all.filter((book) => book.title === title);

test('his own books all stay, in order and unchanged in status', () => {
  books.forEach((book, index) => {
    assert.equal(all[index].id, book.id);
    assert.equal(all[index].status, book.status);
  });
});

test('only offered rows with no matching work become candidates, after his books', () => {
  const candidates = all.filter((book) => book.status === CANDIDATE_STATUS);
  assert.deepEqual(candidates.map((book) => book.title), ['New Pick', 'Fresh One', 'Same Name']);
  candidates.forEach((book, index) => assert.equal(book.id, books.length + index));
  assert.equal(report.live, 3);
});

test('rows dedupe on url and the newest recommended_on wins', () => {
  const [pick] = byTitle('New Pick');
  assert.equal(byTitle('New Pick').length, 1);
  assert.equal(pick.recommendation.why, 'Second pitch wins.');
  assert.equal(pick.recommendation.plusIncluded, 'no');
  assert.equal(pick.recommendation.round, '2026-12-01');
  assert.equal(report.duplicates, 1);
});

test('a candidate carries the reason, the Plus snapshot, the Audible link, its ASIN and the pool round label', () => {
  const [fresh] = byTitle('Fresh One');
  assert.deepEqual(
    { why: fresh.recommendation.why, plus: fresh.recommendation.plusIncluded, asin: fresh.recommendation.asin, source: fresh.recommendation.source },
    { why: 'A time loop.', plus: 'sale', asin: 'B000000005', source: 'Pool, round 2026-12-01' },
  );
  assert.match(fresh.recommendation.url, /^https:\/\/www\.audible\.com\/pd\//);
  assert.deepEqual(fresh.sources, ['pool']);
});

test('resolved rows that match a work attach to it as history, and in-progress ones stay current reads', () => {
  assert.equal(byTitle('Grim Road')[0].recommendation.verdict, 'dnf');
  assert.equal(byTitle('Old Loop')[0].recommendation.verdict, 'pretty-good');
  assert.equal(byTitle('Iron Start')[0].status, 'reading');
  assert.equal(byTitle('Odd Verdict')[0].recommendation.verdict, 'maybe later', 'free-text verdicts count as resolved');
  assert.equal(byTitle('Known Title')[0].status, 'want', 'an offered row already in the log is not a candidate');
});

test('an in-progress row with no matching work joins his books as a current read, not the pool', () => {
  const [read] = byTitle('Unlogged Read');
  assert.equal(read.status, 'reading');
  assert.deepEqual(report.currentReadsAdded, ['Unlogged Read']);
});

test('the report names rows that did not match cleanly', () => {
  assert.deepEqual(report.alreadyInLog, ['Known Title']);
  assert.deepEqual(report.titleOnlyMatches, ['Same Name']);
});

test('no recommendations file leaves his books as they are', () => {
  const { books: same, report: empty } = joinPool(books, undefined);
  assert.deepEqual(same, books);
  assert.equal(empty.live, 0);
});
