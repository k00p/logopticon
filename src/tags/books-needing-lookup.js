// Catalog lookups are slow and polite, so they only run for books the rules
// and the log's own tags (and any evidence already cached) left without a confident genre family. A family that
// only a title keyword suggested (directly or by implication) does not count.

import { assignTags, LOW_CONFIDENCE } from './assign-tags.js';
import { FAMILY_GROUP } from './vocabulary.js';

export function booksNeedingLookup(books, { vocabulary, rules, keywords, subjectMap, evidenceFor }) {
  return books.filter((book) => {
    const { tags } = assignTags(book, { vocabulary, rules, keywords, subjectMap, evidence: evidenceFor?.(book) });
    return !tags.some((tag) => vocabulary.groupOf(tag.slug) === FAMILY_GROUP && tag.confidence !== LOW_CONFIDENCE);
  });
}
