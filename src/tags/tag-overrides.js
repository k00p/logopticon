// John's tag edits from data/tag_overrides.csv (docs/tags-vocabulary.md,
// decision 7). The newest row per work and tag wins. An `add` puts the tag
// on the book over every other source; a `remove` drops it whatever gave it.

export const OVERRIDE_SOURCE = 'override';

// overrides: [{ workId, tag, action, date }]. Unknown slugs are ignored.
export function createTagOverrides(overrides, vocabulary) {
  const newest = newestPerWorkAndTag(overrides.filter((override) => vocabulary.has(override.tag)));
  return {
    // Returns the book's tags with its overrides applied.
    apply(workId, tags) {
      const forWork = newest.get(workId);
      if (!workId || !forWork) return tags;
      const edited = new Set(forWork.keys());
      const added = [...forWork.values()]
        .filter((override) => override.action === 'add')
        .map((override) => ({ slug: override.tag, source: OVERRIDE_SOURCE, confidence: 'high' }));
      return [...tags.filter((tag) => !edited.has(tag.slug)), ...added];
    },
  };
}

function newestPerWorkAndTag(overrides) {
  const byWork = new Map();
  for (const override of overrides) {
    const forWork = byWork.get(override.workId) ?? new Map();
    const kept = forWork.get(override.tag);
    if (!kept || override.date >= kept.date) forWork.set(override.tag, override);
    byWork.set(override.workId, forWork);
  }
  return byWork;
}
