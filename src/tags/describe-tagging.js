// Plain-text lines for the detail card. No DOM here, so it is easy to test.

import { PLACEMENT } from './summarize-tags.js';
import { IMPLIED_SOURCE, LOW_CONFIDENCE } from './assign-tags.js';
import { FORMAT_GROUP } from './vocabulary.js';
import { OVERRIDE_SOURCE } from './tag-overrides.js';

const SCORE_KIND_COUNT = 4;
const KIND_LABELS = Object.freeze({ family: 'genre', subgenre: 'subgenre', trope: 'trope', tone: 'tone' });
const OFF_TOPIC_LABEL = 'Off topic';
const CATALOG_LABELS = Object.freeze({ openlibrary: 'Open Library', wikidata: 'Wikidata' });
const SOURCE_LABELS = Object.freeze({
  'rule-work': 'hand-checked rule',
  'rule-series': 'series rule',
  'rule-author': 'author rule',
  'books-csv': 'reading log tags',
  wikidata: 'Wikidata',
  openlibrary: 'Open Library',
  keyword: 'title keyword',
  [IMPLIED_SOURCE]: 'implied by a narrower tag',
  [OVERRIDE_SOURCE]: 'your edit',
});

// vocabulary: { nameOf(slug), groupOf(slug) }
// Each tag carries its source, so the card never shows a tag without saying where it came from.
export function describeTagging(tagging, vocabulary) {
  const catalogIds = describeCatalogIds(tagging.catalogIds);
  if (tagging.placement === PLACEMENT.offTopic) return { tags: OFF_TOPIC_LABEL, mix: '', catalogIds };
  const authored = tagging.tags.filter((tag) => vocabulary.groupOf(tag.slug) !== FORMAT_GROUP);
  const tags = authored.map((tag) => describeTag(tag, vocabulary)).join(', ');
  const kinds = tagging.kinds.map((kind) => KIND_LABELS[kind]).join(', ');
  return { tags, mix: `${tagging.score} of ${SCORE_KIND_COUNT}${kinds ? `: ${kinds}` : ''}`, catalogIds };
}

function describeTag(tag, vocabulary) {
  const notes = [SOURCE_LABELS[tag.source], ...(tag.confidence === LOW_CONFIDENCE ? ['unsure'] : [])];
  return `${vocabulary.nameOf(tag.slug)} (${notes.join(', ')})`;
}

// Open Library keys look like "/works/OL123W"; the card shows the bare ID.
function describeCatalogIds(catalogIds = {}) {
  return Object.entries(catalogIds)
    .map(([catalog, id]) => `${CATALOG_LABELS[catalog]} ${id.split('/').pop()}`)
    .join(', ');
}

// Builds the { nameOf, groupOf } lookup from the baked library's tagVocabulary.
export function vocabularyLookup(tagVocabulary) {
  const bySlug = new Map(tagVocabulary.map((tag) => [tag.slug, tag]));
  return { nameOf: (slug) => bySlug.get(slug)?.name ?? slug, groupOf: (slug) => bySlug.get(slug)?.group };
}
