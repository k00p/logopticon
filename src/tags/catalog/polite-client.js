// A small fetch wrapper for public catalog APIs: identified, spaced out, backing
// off on errors, and giving up quietly when the service looks down.
// getJson never throws. It resolves to { outcome: 'ok', json }, { outcome: 'missing' }
// (a definite 4xx answer, safe to remember) or { outcome: 'failed' } (do not remember).

const DEFAULTS = Object.freeze({ minIntervalMs: 500, maxAttempts: 4, backoffMs: 2000, breakerThreshold: 5, timeoutMs: 70_000 });
const RETRYABLE_STATUS = (status) => status === 429 || status >= 500;
const MAX_RETRY_AFTER_MS = 60_000;
const FAILED = Object.freeze({ outcome: 'failed' });

export function createPoliteClient(options) {
  const { fetch: fetchFn, sleep, now, userAgent, minIntervalMs, maxAttempts, backoffMs, breakerThreshold, timeoutMs } = { ...DEFAULTS, ...options };
  let lastRequestAt = -Infinity;
  let failuresInARow = 0;

  async function waitForTurn() {
    const wait = lastRequestAt + minIntervalMs - now();
    if (wait > 0) await sleep(wait);
    lastRequestAt = now();
  }

  async function attempt(url) {
    await waitForTurn();
    try {
      return await fetchFn(url, { headers: { 'User-Agent': userAgent, Accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) });
    } catch {
      return undefined;
    }
  }

  function retryDelay(reply, attemptNumber) {
    const retryAfter = Number(reply?.headers.get('retry-after'));
    if (Number.isFinite(retryAfter) && retryAfter > 0) return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
    return backoffMs * 2 ** (attemptNumber - 1);
  }

  async function getJson(url) {
    if (isOpen()) return FAILED;
    for (let attemptNumber = 1; attemptNumber <= maxAttempts; attemptNumber += 1) {
      const reply = await attempt(url);
      if (reply?.ok) {
        failuresInARow = 0;
        return { outcome: 'ok', json: await reply.json() };
      }
      if (reply && !RETRYABLE_STATUS(reply.status)) return { outcome: 'missing' };
      if (attemptNumber < maxAttempts) await sleep(retryDelay(reply, attemptNumber));
    }
    failuresInARow += 1;
    return FAILED;
  }

  function isOpen() {
    return failuresInARow >= breakerThreshold;
  }

  return { getJson, isOpen };
}
