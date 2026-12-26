// Nearness in the log (vision phase D1): how close each book is to an anchor
// book, from the authored tags they share. A tag counts by its kind (a shared
// trope says more than a shared genre family), by how sure the tagger was, and
// a little less when it was only implied by a child tag. Format tags never
// count. The score is a weighted Jaccard index, so a book with the same tags
// as the anchor scores 1 and a book with none in common scores 0. A book that
// carries an avoid or penalty tag the anchor does not carry ranks lower
// (data/tag-vocabulary.json). Only the library's own tags are used. Among
// equally near books, ones not yet finished come first, so the rest of a
// series he left off resurfaces next to the anchor.
//
// Pool candidates (phase D2) take one more signal: a candidate very near
// (DNF_ECHO_FLOOR or more) a previously offered book that was not finished ranks
// lower by how near it is, and its entry names that book (dnfEcho). Below the
// floor a shared genre alone would echo every candidate.

const KIND_WEIGHTS = Object.freeze({
  family: 0.5, subgenre: 2, trope: 2.5, setting: 1.5, tone: 1.5, topic: 1.5, format: 0,
});
const CONFIDENCE_WEIGHTS = Object.freeze({ high: 1, medium: 0.75, low: 0.4 });
const IMPLIED_SOURCE = 'implied';
const IMPLIED_WEIGHT = 0.6;
const DISLIKED_SIGNALS = new Set(['avoid', 'penalty']);
const DISLIKED_FACTOR = 0.6;
const FINISHED_STATUSES = new Set(['read', 'dnf']);
const CANDIDATE_STATUS = 'candidate';
const DNF_VERDICT = 'dnf';
const DNF_ECHO_WEIGHT = 0.5;
const DNF_ECHO_FLOOR = 0.6;

// Returns [{ bookId, score, dnfEcho? }] for every other book with a score above 0, nearest first.
// dnfEcho, on candidates only: { bookId, score } of the nearest offered book that was not finished, when very near.
// excludeIds: books that belong to a series or author anchor, left out of the ranked list.
export function rankByNearness(anchor, books, tagVocabulary, excludeIds = new Set()) {
  const vocabulary = new Map(tagVocabulary.map((tag) => [tag.slug, tag]));
  const fromAnchor = scorerFrom(anchor, vocabulary);
  const statusById = new Map(books.map((book) => [book.id, book.status]));
  const isUnfinished = (entry) => Number(!FINISHED_STATUSES.has(statusById.get(entry.bookId)));
  const fromDropped = books.filter((book) => book.recommendation?.verdict === DNF_VERDICT).map((book) => ({ book, score: scorerFrom(book, vocabulary) }));
  return books
    .filter((book) => book.id !== anchor.id && !excludeIds.has(book.id))
    .map((book) => withDnfEcho({ bookId: book.id, score: fromAnchor(book) }, book, fromDropped))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || isUnfinished(b) - isUnfinished(a) || a.bookId - b.bookId);
}

function withDnfEcho(entry, book, fromDropped) {
  if (book.status !== CANDIDATE_STATUS || entry.score === 0) return entry;
  const echoes = fromDropped.map(({ book: dropped, score }) => ({ bookId: dropped.id, score: score(book) })).filter((echo) => echo.score >= DNF_ECHO_FLOOR);
  if (echoes.length === 0) return entry;
  const dnfEcho = echoes.reduce((nearest, echo) => (echo.score > nearest.score ? echo : nearest));
  return { ...entry, score: entry.score * (1 - DNF_ECHO_WEIGHT * dnfEcho.score), dnfEcho };
}

function scorerFrom(anchor, vocabulary) {
  const anchorWeights = weightsOf(anchor, vocabulary);
  const anchorDislikes = dislikedSlugsOf(anchor, vocabulary);
  return (book) => nearness(anchorWeights, anchorDislikes, book, vocabulary);
}

// The book ids at least minimum near, nearest first: what the slider keeps.
export function nearAtLeast(ranked, minimum) {
  return ranked.filter((entry) => entry.score >= minimum).map((entry) => entry.bookId);
}

function nearness(anchorWeights, anchorDislikes, book, vocabulary) {
  const weights = weightsOf(book, vocabulary);
  let shared = 0;
  let either = 0;
  for (const slug of new Set([...anchorWeights.keys(), ...weights.keys()])) {
    const a = anchorWeights.get(slug) ?? 0;
    const b = weights.get(slug) ?? 0;
    shared += Math.min(a, b);
    either += Math.max(a, b);
  }
  if (either === 0) return 0;
  const isDisliked = [...dislikedSlugsOf(book, vocabulary)].some((slug) => !anchorDislikes.has(slug));
  return (shared / either) * (isDisliked ? DISLIKED_FACTOR : 1);
}

function weightsOf(book, vocabulary) {
  const weights = new Map();
  for (const tag of book.tagging.tags) {
    const weight = (KIND_WEIGHTS[vocabulary.get(tag.slug)?.group] ?? 0)
      * (CONFIDENCE_WEIGHTS[tag.confidence] ?? CONFIDENCE_WEIGHTS.low)
      * (tag.source === IMPLIED_SOURCE ? IMPLIED_WEIGHT : 1);
    if (weight > 0) weights.set(tag.slug, Math.max(weight, weights.get(tag.slug) ?? 0));
  }
  return weights;
}

function dislikedSlugsOf(book, vocabulary) {
  return new Set(book.tagging.tags.map((tag) => tag.slug).filter((slug) => DISLIKED_SIGNALS.has(vocabulary.get(slug)?.signal)));
}
