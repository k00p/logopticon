// LOG-SCENE-005: S scans in booth and orbit, and walks backward in walk mode.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scanKeyStartsScan, SCAN_KEY } from '../src/scene/scan-sweep.js';
import { CAMERA_MODES } from '../src/camera/camera-rig.js';

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');

test('S starts a scan in booth and orbit, and does not scan in walk', () => {
  assert.equal(SCAN_KEY, 'KeyS');
  assert.equal(scanKeyStartsScan({ code: 'KeyS', cameraMode: CAMERA_MODES.booth }), true);
  assert.equal(scanKeyStartsScan({ code: 'KeyS', cameraMode: CAMERA_MODES.orbit }), true);
  assert.equal(scanKeyStartsScan({ code: 'KeyS', cameraMode: CAMERA_MODES.walk }), false);
  assert.equal(scanKeyStartsScan({ code: 'KeyW', cameraMode: CAMERA_MODES.booth }), false);
});

test('the composition root asks scanKeyStartsScan before starting a sweep', () => {
  assert.match(main, /scanKeyStartsScan\(\{ code: event\.code, cameraMode: rig\.mode \}\)/);
  assert.doesNotMatch(main, /event\.code === SCAN_KEY/);
});

test('README keeps WASD for walking and limits S scan to booth and orbit', () => {
  assert.match(readme, /`W A S D` \/ arrows, `Shift` to run \(walk\)/);
  assert.match(readme, /`S` in booth or orbit, or the Scan button/);
  assert.match(readme, /In walk, `S` walks backward/);
});
