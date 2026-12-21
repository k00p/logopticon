// Maps Open Library subjects and Wikidata genre labels onto vocabulary tags,
// using the keyword table in data/tag-subject-map.csv.

import { readTable, splitSlugs } from './csv-table.js';
import { requireTag } from './vocabulary.js';

export const CATALOG_SOURCES = Object.freeze(['wikidata', 'openlibrary']);
const CATALOG_CONFIDENCE = 'medium';

export function parseSubjectMap(csvText, vocabulary) {
  const rows = readTable(csvText, ['source', 'contains', 'tags'], 'tag-subject-map.csv');
  const bySource = Object.fromEntries(CATALOG_SOURCES.map((source) => [source, []]));
  rows.forEach((row, index) => {
    const where = `tag-subject-map.csv row ${index + 2}`;
    const source = row.source.trim();
    if (!CATALOG_SOURCES.includes(source)) throw new Error(`${where}: unknown source "${source}"`);
    bySource[source].push({
      contains: row.contains.trim().toLowerCase(),
      slugs: splitSlugs(row.tags).map((slug) => requireTag(vocabulary, slug, where)),
    });
  });
  return bySource;
}

// Tag hits from one catalog record's labels (Open Library subjects or Wikidata genres).
export function catalogHits(source, labels, subjectMap) {
  const lowered = labels.map((label) => label.toLowerCase());
  const slugs = new Set();
  for (const { contains, slugs: mapped } of subjectMap[source]) {
    if (lowered.some((label) => label.includes(contains))) mapped.forEach((slug) => slugs.add(slug));
  }
  return [...slugs].map((slug) => ({ slug, source, confidence: CATALOG_CONFIDENCE }));
}
