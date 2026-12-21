// Derived facts about one book's tags: the genre-bending score, the family
// list, multi-tag info and where the book is placed.

import { FAMILY_GROUP, FORMAT_GROUP } from './vocabulary.js';

export const PLACEMENT = Object.freeze({ tagged: 'tagged', offTopic: 'off-topic' });

export function summarizeTags(tags, vocabulary) {
  const groupOf = (tag) => vocabulary.groupOf(tag.slug);
  const authored = tags.filter((tag) => groupOf(tag) !== FORMAT_GROUP);
  const scoredGroups = new Set(authored.map(groupOf).filter((group) => vocabulary.countsTowardScore(group)));
  const kinds = [...vocabulary.groups.keys()].filter((group) => scoredGroups.has(group));
  return {
    score: kinds.length,
    kinds,
    families: authored.filter((tag) => groupOf(tag) === FAMILY_GROUP).map((tag) => tag.slug),
    authoredCount: authored.length,
    multiTag: authored.length > 1,
    placement: authored.length > 0 ? PLACEMENT.tagged : PLACEMENT.offTopic,
  };
}
