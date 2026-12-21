// Looks up the books the cache has not seen yet, one source at a time, and
// remembers each answer. Network trouble never throws: failed lookups are
// skipped (and retried on the next run), and an open circuit ends that source.

const DEFAULT_CHECKPOINT_EVERY = 50;

// sources: [{ name, client, urlFor(book), parse(json, book) }]
export async function fillEvidenceCache(books, { cache, sources, onCheckpoint, checkpointEvery = DEFAULT_CHECKPOINT_EVERY, onProgress }) {
  const stats = { lookedUp: 0, matched: 0, failed: 0, stoppedEarly: false };
  let sinceCheckpoint = 0;

  for (const source of sources) {
    for (const book of books) {
      if (cache.hasLookedUp(source.name, book)) continue;
      if (source.client.isOpen()) {
        stats.stoppedEarly = true;
        break;
      }
      const reply = await source.client.getJson(source.urlFor(book));
      stats.lookedUp += 1;
      if (reply.outcome === 'failed') {
        stats.failed += 1;
        continue;
      }
      const result = reply.outcome === 'ok' ? source.parse(reply.json, book) : null;
      cache.remember(source.name, book, result);
      if (result) stats.matched += 1;
      sinceCheckpoint += 1;
      onProgress?.(source.name, stats);
      if (sinceCheckpoint >= checkpointEvery) {
        sinceCheckpoint = 0;
        await onCheckpoint?.();
      }
    }
  }
  return stats;
}
