import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderQualityFor } from '../src/scene/render-quality.js';

const desktop = { isCoarsePointer: false, devicePixelRatio: 2, hardwareConcurrency: 16, saveData: false };

test('desktop keeps the full-quality profile, with the pixel ratio capped at two', () => {
  assert.deepEqual(renderQualityFor(desktop), { pixelRatio: 2, msaaSamples: 4, antialias: true });
  assert.equal(renderQualityFor({ ...desktop, devicePixelRatio: 3 }).pixelRatio, 2);
  assert.equal(renderQualityFor({ ...desktop, devicePixelRatio: 1 }).pixelRatio, 1);
});

test('a phone caps the pixel ratio at two and trims antialiasing it does not need', () => {
  const phone = renderQualityFor({ ...desktop, isCoarsePointer: true, devicePixelRatio: 3, hardwareConcurrency: 6 });
  assert.deepEqual(phone, { pixelRatio: 2, msaaSamples: 2, antialias: false });
});

test('a low-power phone renders fewer pixels', () => {
  const few = renderQualityFor({ ...desktop, isCoarsePointer: true, devicePixelRatio: 3, hardwareConcurrency: 4 });
  const saver = renderQualityFor({ ...desktop, isCoarsePointer: true, devicePixelRatio: 3, saveData: true });
  assert.equal(few.pixelRatio, 1.5);
  assert.equal(saver.pixelRatio, 1.5);
});
