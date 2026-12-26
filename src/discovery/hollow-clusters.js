// Hollow clusters the scan beam looks for (LOG-SCENE-005). Only his own want
// and owned-unread books count. A cluster is two or more of those books on
// one bay. The score rises when highly rated reads share that bay.

import { isParkedBook } from '../layout/time-slider.js';
import { layoutAngleOf } from '../scene/scan-sweep.js';

export const SCAN_STATUSES = Object.freeze(['want', 'owned-unread']);
export const MIN_HOLLOW_IN_CLUSTER = 2;
export const HIGH_RATING = 4;
export const STRONGEST_CLUSTER_COUNT = 3;
export const NO_SCAN = 'None';
export const NO_CLUSTER = 'No hollow cluster';

const SCAN_STATUS_SET = new Set(SCAN_STATUSES);

export function isScanSetBook(book) {
  return SCAN_STATUS_SET.has(book?.status);
}

export function findHollowClusters(books, { queryIds } = {}) {
  const byBay = new Map();
  for (const book of books) {
    if (!book?.position || isParkedBook(book) || book.bayId === undefined) continue;
    const members = byBay.get(book.bayId) ?? [];
    members.push(book);
    byBay.set(book.bayId, members);
  }

  const clusters = [];
  for (const [bayId, members] of byBay) {
    const hollow = members.filter((book) => isScanSetBook(book) && matchesQuery(book, queryIds));
    if (hollow.length < MIN_HOLLOW_IN_CLUSTER) continue;
    const highRated = members.filter((book) => book.status === 'read' && book.rating >= HIGH_RATING);
    const centroid = centroidOf(hollow);
    clusters.push({
      bayId,
      bookIds: hollow.map((book) => book.id),
      hollowCount: hollow.length,
      highRatedCount: highRated.length,
      score: hollow.length + highRated.length,
      angle: layoutAngleOf(centroid),
      centroid,
    });
  }

  clusters.sort((left, right) => (
    right.score - left.score
    || right.hollowCount - left.hollowCount
    || left.bayId - right.bayId
  ));
  return clusters.slice(0, STRONGEST_CLUSTER_COUNT);
}

export function scanReadoutOf(clusters) {
  if (!clusters?.length) return NO_CLUSTER;
  const hollow = clusters.reduce((sum, cluster) => sum + cluster.hollowCount, 0);
  const rated = clusters.reduce((sum, cluster) => sum + cluster.highRatedCount, 0);
  const noun = clusters.length === 1 ? 'cluster' : 'clusters';
  if (rated > 0) {
    const ratedNoun = rated === 1 ? 'read' : 'reads';
    return `${clusters.length} ${noun}: ${hollow} want or owned-unread beside ${rated} highly rated ${ratedNoun}`;
  }
  return `${clusters.length} ${noun}: ${hollow} want or owned-unread packed on a shelf`;
}

function matchesQuery(book, queryIds) {
  return !queryIds || queryIds.has(book.id);
}

function centroidOf(books) {
  const sum = books.reduce((total, book) => [
    total[0] + book.position[0],
    total[1] + book.position[1],
    total[2] + book.position[2],
  ], [0, 0, 0]);
  return sum.map((value) => value / books.length);
}
