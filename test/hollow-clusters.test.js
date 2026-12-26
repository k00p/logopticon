// LOG-SCENE-005: clusters come from want and owned-unread books on one bay.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  findHollowClusters, isScanSetBook, NO_CLUSTER, scanReadoutOf,
} from '../src/discovery/hollow-clusters.js';
import { PARKED_BAY_ID } from '../src/layout/time-slider.js';

function book(fields) {
  return {
    id: fields.id,
    title: 'Fixture Title',
    status: fields.status,
    rating: fields.rating ?? 0,
    bayId: fields.bayId,
    position: fields.position ?? [fields.x ?? 10, 1, fields.z ?? 0],
  };
}

test('only want and owned-unread books belong to the scan set', () => {
  assert.equal(isScanSetBook({ status: 'want' }), true);
  assert.equal(isScanSetBook({ status: 'owned-unread' }), true);
  assert.equal(isScanSetBook({ status: 'reading' }), false);
  assert.equal(isScanSetBook({ status: 'dnf' }), false);
  assert.equal(isScanSetBook({ status: readStatus() }), false);
  assert.equal(isScanSetBook({ status: 'candidate' }), false);
});

test('a cluster needs two scan-set books on the same bay', () => {
  const books = [
    book({ id: 1, status: 'want', bayId: 3, x: 8, z: 1 }),
    book({ id: 2, status: 'owned-unread', bayId: 3, x: 8.2, z: 1 }),
    book({ id: 3, status: 'want', bayId: 4, x: 9, z: 2 }),
  ];
  const clusters = findHollowClusters(books);
  assert.equal(clusters.length, 1);
  assert.deepEqual(clusters[0].bookIds, [1, 2]);
  assert.equal(clusters[0].hollowCount, 2);
});

test('reading, dnf, candidates and parked books do not form a cluster', () => {
  const books = [
    book({ id: 1, status: 'reading', bayId: 1 }),
    book({ id: 2, status: 'dnf', bayId: 1 }),
    book({ id: 3, status: 'candidate', bayId: 1 }),
    book({ id: 4, status: 'want', bayId: PARKED_BAY_ID }),
    book({ id: 5, status: 'owned-unread', bayId: PARKED_BAY_ID }),
  ];
  assert.deepEqual(findHollowClusters(books), []);
});

test('highly rated reads on the same bay raise the cluster score', () => {
  const books = [
    book({ id: 1, status: 'want', bayId: 1, x: 6, z: 0 }),
    book({ id: 2, status: 'want', bayId: 1, x: 6.1, z: 0 }),
    book({ id: 3, status: 'read', rating: 5, bayId: 1, x: 6.2, z: 0 }),
    book({ id: 4, status: 'want', bayId: 2, x: 0, z: 6 }),
    book({ id: 5, status: 'owned-unread', bayId: 2, x: 0, z: 6.1 }),
    book({ id: 6, status: 'owned-unread', bayId: 2, x: 0, z: 6.2 }),
  ];
  const clusters = findHollowClusters(books);
  assert.equal(clusters[0].bayId, 2);
  assert.equal(clusters[0].score, 3);
  assert.equal(clusters[1].bayId, 1);
  assert.equal(clusters[1].score, 3);
  assert.equal(clusters[1].highRatedCount, 1);
});

test('a committed query keeps only matching scan-set books', () => {
  const books = [
    book({ id: 1, status: 'want', bayId: 1 }),
    book({ id: 2, status: 'want', bayId: 1 }),
    book({ id: 3, status: 'owned-unread', bayId: 2, x: 0, z: 8 }),
    book({ id: 4, status: 'owned-unread', bayId: 2, x: 0, z: 8.1 }),
  ];
  const clusters = findHollowClusters(books, { queryIds: new Set([3, 4]) });
  assert.equal(clusters.length, 1);
  assert.deepEqual(clusters[0].bookIds, [3, 4]);
});

test('the readout names the cluster count and the reason', () => {
  assert.equal(scanReadoutOf([]), NO_CLUSTER);
  assert.equal(
    scanReadoutOf([{ hollowCount: 2, highRatedCount: 3 }]),
    '1 cluster: 2 want or owned-unread beside 3 highly rated reads',
  );
  assert.equal(
    scanReadoutOf([{ hollowCount: 2, highRatedCount: 1 }]),
    '1 cluster: 2 want or owned-unread beside 1 highly rated read',
  );
  assert.equal(
    scanReadoutOf([{ hollowCount: 2, highRatedCount: 0 }, { hollowCount: 3, highRatedCount: 0 }]),
    '2 clusters: 5 want or owned-unread packed on a shelf',
  );
});

function readStatus() {
  return 'read';
}
