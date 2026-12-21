// Gives one book its tags. Sources are tried from most to least trusted; each
// tag records the most trusted source that asserted it.
//
// Source order: hand-checked rules (work, series, author), the books.csv tags
// column, Wikidata genres, Open Library subjects, then title keywords.
// - A genre family is only added by the first source that supplies one.
// - Title keywords only fill groups that no other source touched.
// - A tag's parent is implied when the child is present.
// - A catalog or keyword tag that a present tag suppresses (time travel under
//   time loop) is dropped. Rules and the log tags column are never overridden.

import { FAMILY_GROUP } from './vocabulary.js';
import { ruleHits } from './rules.js';
import { keywordHits } from './keywords.js';
import { catalogHits } from './subject-map.js';

export const SOURCE_ORDER = Object.freeze([
  'rule-work', 'rule-series', 'rule-author', 'books-csv', 'wikidata', 'openlibrary', 'keyword',
]);
export const IMPLIED_SOURCE = 'implied';
export const LOW_CONFIDENCE = 'low';
const TRUSTED_SOURCES = new Set(['rule-work', 'rule-series', 'rule-author', 'books-csv']);

export function assignTags(book, { vocabulary, rules, keywords, subjectMap, evidence }) {
  const hits = [
    ...(rules ? ruleHits(book, rules) : []),
    ...bookLogHits(book, vocabulary),
    ...(evidence?.wikidata ? catalogHits('wikidata', evidence.wikidata.genres, subjectMap) : []),
    ...(evidence?.openlibrary ? catalogHits('openlibrary', evidence.openlibrary.subjects, subjectMap) : []),
    ...(keywords ? keywordHits(book, keywords) : []),
  ];
  const accepted = acceptBySourceOrder(hits, vocabulary);
  dropSuppressed(accepted, vocabulary);
  addImpliedParents(accepted, vocabulary);
  return { tags: [...accepted.values()], catalogIds: catalogIdsOf(evidence) };
}

function bookLogHits(book, vocabulary) {
  return book.tags
    .map((raw) => vocabulary.resolveAlias(raw))
    .filter(Boolean)
    .map((slug) => ({ slug, source: 'books-csv', confidence: 'high' }));
}

function acceptBySourceOrder(hits, vocabulary) {
  const accepted = new Map();
  const claimedGroups = new Set();
  for (const source of SOURCE_ORDER) {
    const groupsAtThisSource = new Set();
    for (const hit of hits.filter((candidate) => candidate.source === source)) {
      const group = vocabulary.groupOf(hit.slug);
      if (accepted.has(hit.slug) || isBlocked(source, group, claimedGroups)) continue;
      accepted.set(hit.slug, hit);
      groupsAtThisSource.add(group);
    }
    groupsAtThisSource.forEach((group) => claimedGroups.add(group));
  }
  return accepted;
}

function isBlocked(source, group, claimedGroups) {
  return claimedGroups.has(group) && (group === FAMILY_GROUP || source === 'keyword');
}

function dropSuppressed(accepted, vocabulary) {
  for (const slug of [...accepted.keys()]) {
    for (const suppressed of vocabulary.suppressedBy(slug)) {
      if (accepted.has(suppressed) && !TRUSTED_SOURCES.has(accepted.get(suppressed).source)) accepted.delete(suppressed);
    }
  }
}

function addImpliedParents(accepted, vocabulary) {
  for (const child of [...accepted.values()]) {
    const parent = vocabulary.parentOf(child.slug);
    if (parent && !accepted.has(parent)) {
      accepted.set(parent, { slug: parent, source: IMPLIED_SOURCE, confidence: child.confidence, via: child.slug });
    }
  }
}

function catalogIdsOf(evidence) {
  const ids = {};
  if (evidence?.openlibrary?.id) ids.openlibrary = evidence.openlibrary.id;
  if (evidence?.wikidata?.id) ids.wikidata = evidence.wikidata.id;
  return ids;
}
