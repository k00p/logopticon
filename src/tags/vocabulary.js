// The tag vocabulary from data/tag-vocabulary.json (decided in docs/tags-vocabulary.md).

export const FAMILY_GROUP = 'family';
export const FORMAT_GROUP = 'format';

export function createVocabulary(json) {
  const groups = new Map(json.groups.map((group) => [group.id, group]));
  const tags = new Map(json.tags.map((tag) => [tag.slug, tag]));
  const slugByAlias = new Map();
  for (const tag of json.tags) {
    if (!groups.has(tag.group)) throw new Error(`Tag "${tag.slug}" is in unknown group "${tag.group}"`);
    slugByAlias.set(tag.slug, tag.slug);
    for (const alias of tag.aliases ?? []) slugByAlias.set(alias, tag.slug);
  }
  for (const tag of json.tags) {
    for (const reference of [tag.parent, ...(tag.suppresses ?? [])].filter(Boolean)) {
      if (!tags.has(reference)) throw new Error(`Tag "${tag.slug}" refers to unknown tag "${reference}"`);
    }
  }
  return {
    groups,
    tags,
    has: (slug) => tags.has(slug),
    get: (slug) => tags.get(slug),
    groupOf: (slug) => tags.get(slug).group,
    parentOf: (slug) => tags.get(slug).parent,
    suppressedBy: (slug) => tags.get(slug).suppresses ?? [],
    // Maps a raw tag such as "progression" or "sci-fi" to its slug, or undefined.
    resolveAlias: (raw) => slugByAlias.get(raw.trim().toLowerCase()),
    countsTowardScore: (group) => groups.get(group).countsTowardScore,
    // What the browser needs to name a tag; no per-book data.
    publicTags: () => json.tags.map(({ slug, name, group, signal }) => ({ slug, name, group, ...(signal && { signal }) })),
    publicGroups: () => json.groups.map(({ id, name }) => ({ id, name })),
  };
}

export function requireTag(vocabulary, slug, where) {
  if (!vocabulary.has(slug)) throw new Error(`${where}: unknown tag "${slug}"`);
  return slug;
}
