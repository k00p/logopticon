// LOG-SCENE-005: a scan waits for the stacks, sweeps, and honors reduced motion.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ScanController } from '../src/interaction/scan-controller.js';
import { NO_CLUSTER, NO_SCAN } from '../src/discovery/hollow-clusters.js';
import { SWEEP_SECONDS } from '../src/scene/scan-sweep.js';

function makeBooks() {
  return [
    { id: 1, status: 'want', rating: 0, bayId: 1, position: [8, 1, 0] },
    { id: 2, status: 'owned-unread', rating: 0, bayId: 1, position: [8.1, 1, 0] },
    { id: 3, status: 'read', rating: 5, bayId: 1, position: [8.2, 1, 0] },
  ];
}

function makeBeam() {
  const calls = [];
  return {
    calls,
    setCampRadius(radius) { calls.push(['camp', radius]); },
    showSweep(angle) { calls.push(['sweep', angle]); },
    hideSweep() { calls.push(['hideSweep']); },
    showPulses(ids, amount, options) { calls.push(['pulse', [...ids], amount, options ?? {}]); },
    hidePulses() { calls.push(['hidePulses']); },
    hide() { calls.push(['hide']); },
  };
}

test('a request waits while the stacks are moving, then sweeps', () => {
  const beam = makeBeam();
  const readouts = [];
  const scan = new ScanController({
    books: makeBooks(),
    beam,
    isMotionReduced: () => false,
    getQueryIds: () => undefined,
    getCampRadius: () => 20,
    onReadout: (text) => readouts.push(text),
  });
  scan.request({ waitingForSettle: true });
  assert.equal(scan.isScanning, false);
  scan.startIfReady({ isMoving: true });
  assert.equal(scan.isScanning, false);
  scan.startIfReady({ isMoving: false });
  assert.equal(scan.isScanning, true);
  assert.match(readouts.at(-1), /1 cluster/);
  scan.update(SWEEP_SECONDS + 1);
  assert.equal(scan.isScanning, false);
});

test('the beam pulses a cluster when it crosses that shelf', () => {
  const beam = makeBeam();
  const scan = new ScanController({
    books: makeBooks(),
    beam,
    isMotionReduced: () => false,
    getQueryIds: () => undefined,
    getCampRadius: () => 20,
    onReadout() {},
  });
  scan.request();
  for (let step = 0; step < 40; step += 1) scan.update(0.25);
  assert.equal(beam.calls.some((call) => call[0] === 'pulse' && call[1].includes(1) && call[1].includes(2)), true);
});

test('reduced motion skips the sweep and marks the clusters in one step', () => {
  const beam = makeBeam();
  const scan = new ScanController({
    books: makeBooks(),
    beam,
    isMotionReduced: () => true,
    getQueryIds: () => undefined,
    getCampRadius: () => 20,
    onReadout() {},
  });
  scan.request();
  assert.equal(beam.calls.some((call) => call[0] === 'sweep'), false);
  const pulse = beam.calls.find((call) => call[0] === 'pulse');
  assert.deepEqual(pulse[1], [1, 2]);
  assert.equal(pulse[3].reducedMotion, true);
});

test('no cluster still reports the empty result', () => {
  const beam = makeBeam();
  const readouts = [];
  const scan = new ScanController({
    books: [{ id: 1, status: 'read', rating: 5, bayId: 1, position: [4, 1, 0] }],
    beam,
    isMotionReduced: () => true,
    getQueryIds: () => undefined,
    getCampRadius: () => 12,
    onReadout: (text) => readouts.push(text),
  });
  assert.equal(readouts[0], NO_SCAN);
  scan.request();
  assert.equal(readouts.at(-1), NO_CLUSTER);
});
