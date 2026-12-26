// The tag toggles shown in the panel (docs/tags-vocabulary.md, decisions 2
// and 4): genre families first, other groups on demand, derived format tags
// left out. Avoid and penalty tags show as dimmed chips after the others.
// No DOM here, so it is easy to test.

import { FAMILY_GROUP, FORMAT_GROUP } from './vocabulary.js';

const DIMMED_SIGNALS = new Set(['avoid', 'penalty']);

export function chipGroupsOf({ tagGroups, tagVocabulary, books }) {
  const counts = countBooksPerTag(books);
  const toggleable = tagGroups.filter((group) => group.id !== FORMAT_GROUP);
  const ordered = [...toggleable.filter((g) => g.id === FAMILY_GROUP), ...toggleable.filter((g) => g.id !== FAMILY_GROUP)];
  return ordered.map((group) => ({
    id: group.id,
    name: group.name,
    isFirst: group.id === FAMILY_GROUP,
    chips: tagVocabulary
      .filter((tag) => tag.group === group.id)
      .map((tag) => ({
        slug: tag.slug,
        name: tag.name,
        count: counts.get(tag.slug) ?? 0,
        isDimmed: DIMMED_SIGNALS.has(tag.signal),
        isEmpty: !counts.has(tag.slug),
      }))
      .sort(compareChips),
  }));
}

function compareChips(a, b) {
  return Number(a.isDimmed) - Number(b.isDimmed) || b.count - a.count || a.name.localeCompare(b.name);
}

function countBooksPerTag(books) {
  const counts = new Map();
  for (const book of books) {
    for (const { slug } of book.tagging.tags) counts.set(slug, (counts.get(slug) ?? 0) + 1);
  }
  return counts;
}
