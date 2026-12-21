// Counts-only summary of how well the bake tagged the library. It never prints titles.

import { SOURCE_ORDER, IMPLIED_SOURCE } from './assign-tags.js';
import { CATALOG_SOURCES } from './subject-map.js';
import { FORMAT_GROUP } from './vocabulary.js';
import { PLACEMENT } from './summarize-tags.js';

const TOP_TAG_COUNT = 15;

export function coverageOf(library) {
  const groupOf = new Map(library.tagVocabulary.map((tag) => [tag.slug, tag.group]));
  const authoredTags = (book) => book.tagging.tags.filter((tag) => groupOf.get(tag.slug) !== FORMAT_GROUP);
  const byBestSource = {};
  const tagCounts = new Map();
  const scoreCounts = {};
  const catalogMatches = Object.fromEntries(CATALOG_SOURCES.map((source) => [source, 0]));
  let withCatalogTag = 0;

  for (const book of library.books) {
    const authored = authoredTags(book);
    const best = SOURCE_ORDER.find((source) => authored.some((tag) => tag.source === source))
      ?? (authored.length > 0 ? IMPLIED_SOURCE : undefined);
    if (best) byBestSource[best] = (byBestSource[best] ?? 0) + 1;
    authored.forEach((tag) => tagCounts.set(tag.slug, (tagCounts.get(tag.slug) ?? 0) + 1));
    scoreCounts[book.tagging.score] = (scoreCounts[book.tagging.score] ?? 0) + 1;
    for (const source of CATALOG_SOURCES) if (book.tagging.catalogIds?.[source]) catalogMatches[source] += 1;
    if (authored.some((tag) => CATALOG_SOURCES.includes(tag.source))) withCatalogTag += 1;
  }
  const topTags = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, TOP_TAG_COUNT)
    .map(([slug, count]) => ({ slug, count }));
  return {
    total: library.books.length,
    byBestSource,
    offTopic: library.books.filter((book) => book.tagging.placement === PLACEMENT.offTopic).length,
    topTags,
    scoreCounts,
    catalogMatches,
    withCatalogTag,
  };
}

export function reportTagCoverage(library) {
  const { total, byBestSource, offTopic, topTags, scoreCounts, catalogMatches, withCatalogTag } = coverageOf(library);
  const percent = (count) => `${((100 * count) / total).toFixed(1)}%`;
  const sourceLines = Object.entries(byBestSource).map(([source, count]) => `  ${source}: ${count} (${percent(count)})`);
  return [
    `Tag coverage over ${total} works (each counted under its most trusted source):`,
    ...sourceLines,
    `Catalog matches with IDs recorded: ${CATALOG_SOURCES.map((source) => `${source} ${catalogMatches[source]}`).join(', ')}`,
    `Works with at least one catalog-sourced tag: ${withCatalogTag} (${percent(withCatalogTag)})`,
    `Off topic: ${offTopic} (${percent(offTopic)})`,
    `Score counts (0 to 4): ${JSON.stringify(scoreCounts)}`,
    `Top tags: ${topTags.map(({ slug, count }) => `${slug} ${count}`).join(', ')}`,
  ].join('\n');
}
