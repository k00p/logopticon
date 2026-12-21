// Builds the derived library file the browser loads: each book with its
// baked tags, plus the tag vocabulary. Live candidates
// (library/candidate-pool.js) join after his own books and are tagged the
// same way. John's tag overrides win over every tag source, and his status
// events give each book its status history. The browser lays out every layout
// itself. Derived fields live here and in the visualizer repo, never as edits
// to books.csv (§7.5).

import { csvParse } from 'd3-dsv';
import { toBook, STATUSES } from './book.js';
import { joinPool } from './candidate-pool.js';
import { LIBRARY_FILE_VERSION } from './library-format.js';
import { tagBooks } from '../tags/tag-books.js';
import { PLACEMENT } from '../tags/summarize-tags.js';
import { createTagOverrides } from '../tags/tag-overrides.js';
import { parseStatusEvents, parseTagOverrides, parseWorkIdAliases, statusHistoryByWork } from './log-edits.js';

// logFiles: the reading log's other data files as text, each optional:
// { recommendationsCsv, statusEventsCsv, tagOverridesCsv, workIdAliasesCsv }. A missing file means none.
export function buildLibraryFile(booksCsvText, source, tagContext, logFiles = {}) {
  const own = csvParse(booksCsvText).map(toBook);
  const { books, report } = joinPool(own, logFiles.recommendationsCsv);
  const resolveWorkId = parseWorkIdAliases(logFiles.workIdAliasesCsv);
  const tagOverrides = createTagOverrides(parseTagOverrides(logFiles.tagOverridesCsv, resolveWorkId), tagContext.vocabulary);
  const taggings = tagBooks(books, { ...tagContext, tagOverrides });
  const history = statusHistoryByWork(parseStatusEvents(logFiles.statusEventsCsv, resolveWorkId));
  return {
    version: LIBRARY_FILE_VERSION,
    source,
    statusCounts: Object.fromEntries(STATUSES.map((status) => [status, books.filter((b) => b.status === status).length])),
    candidateCount: report.live,
    tagVocabulary: tagContext.vocabulary.publicTags(),
    tagGroups: tagContext.vocabulary.publicGroups(),
    tagCounts: countPlacements(taggings),
    books: books.map((book) => withHistory({ ...book, tagging: taggings[book.id] }, history)),
  };
}

function withHistory(book, history) {
  const events = book.workId && history.get(book.workId);
  return events ? { ...book, statusHistory: events.map(({ workId, ...event }) => event) } : book;
}

function countPlacements(taggings) {
  const count = (placement) => taggings.filter((tagging) => tagging.placement === placement).length;
  return { tagged: count(PLACEMENT.tagged), offTopic: count(PLACEMENT.offTopic) };
}
