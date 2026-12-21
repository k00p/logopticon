// Title keywords from data/tag-keywords.csv, the last and weakest source. A
// candidate from the pool also offers its `why`, the only text it has beyond the title.

import { readTable, splitSlugs } from './csv-table.js';
import { requireTag } from './vocabulary.js';
import { CANDIDATE_STATUS } from '../library/candidate-pool.js';

export function parseKeywords(csvText, vocabulary) {
  const rows = readTable(csvText, ['pattern', 'tags'], 'tag-keywords.csv');
  return rows.map((row, index) => {
    const where = `tag-keywords.csv row ${index + 2}`;
    return {
      pattern: new RegExp(row.pattern, 'i'),
      slugs: splitSlugs(row.tags).map((slug) => requireTag(vocabulary, slug, where)),
      confidence: row.confidence?.trim() || 'low',
    };
  });
}

export function keywordHits(book, keywords) {
  const reason = book.status === CANDIDATE_STATUS ? book.recommendation.why : '';
  const text = `${book.title} ${book.series} ${reason}`;
  return keywords
    .filter(({ pattern }) => pattern.test(text))
    .flatMap(({ slugs, confidence }) => slugs.map((slug) => ({ slug, source: 'keyword', confidence })));
}
