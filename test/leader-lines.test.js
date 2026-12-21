import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BAY } from '../src/layout/dimensions.js';
import { layOutWorld } from '../src/layout/world-layout.js';
import {
  BAND_SIGN_FADE, fadeOpacity, fadedOpacities, LABEL_KINDS, LEADER_RESTING_OPACITY, planLabels,
} from '../src/layout/label-plan.js';

test('each band leader ends inside the footprint of a bay in that band', () => {
  const world = layOutWorld(crowdedBooks());
  const labels = planLabels(world);
  const baysByRegion = Map.groupBy(world.bays, (bay) => bay.regionId);
  const misses = [];
  for (const label of labels.filter((item) => item.kind === LABEL_KINDS.band)) {
    assert.ok(label.anchor, `${label.id} has no leader`);
    const bays = baysByRegion.get(label.id.replace(/^band-/, ''));
    assert.ok(bays?.length, `${label.id} has no bays`);
    const hit = bays.some((bay) => pointInBayFootprint(label.anchor, bay));
    if (!hit) {
      misses.push(
        `${label.text} -> (${label.anchor.x.toFixed(2)}, ${label.anchor.z.toFixed(2)})`,
      );
    }
  }
  assert.deepEqual(misses, []);
});

test('a leader uses the same fade as its label and is gone when the label is hidden', () => {
  const label = { fade: BAND_SIGN_FADE, anchor: { x: 1, y: 0.05, z: 1 } };
  for (const distance of [0, 4, 6.5, 9, 20]) {
    const faded = fadedOpacities(label, distance);
    assert.equal(faded.label, fadeOpacity(label, distance));
    if (faded.label === 0) assert.equal(faded.leader, 0);
    else assert.equal(faded.leader, faded.label * LEADER_RESTING_OPACITY);
  }
});

function pointInBayFootprint({ x, z }, bay, slop = 1e-6) {
  const dx = x - bay.x;
  const dz = z - bay.z;
  const cos = Math.cos(bay.rotationY);
  const sin = Math.sin(bay.rotationY);
  const localX = dx * cos - dz * sin;
  const localZ = dx * sin + dz * cos;
  return Math.abs(localX) <= BAY.width / 2 + slop && Math.abs(localZ) <= BAY.depth / 2 + slop;
}

function crowdedBooks() {
  const books = [];
  let id = 0;
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    for (let author = 0; author < 3; author += 1) {
      const name = `${letter}hero${author} ${letter}surname${author}`;
      for (let n = 0; n < 8; n += 1) {
        books.push({
          id, title: `${name} ${n}`, author: name, series: '', seriesNumber: '', status: 'read',
        });
        id += 1;
      }
    }
  }
  return books;
}
