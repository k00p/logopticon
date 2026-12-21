import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WalkMover, EYE_HEIGHT } from '../src/camera/walk-mover.js';

test('releasing W stops walking', () => {
  const session = startWalk();
  session.press('KeyW');
  session.tick();
  assert.ok(session.camera.position.z < 0, 'should have walked forward');
  const z = session.camera.position.z;
  session.release('KeyW');
  session.tick();
  assert.equal(session.camera.position.z, z);
});

test('Shift does not leave W stuck: keyup uses event.code, not the letter case', () => {
  const session = startWalk();
  session.press('KeyW', { key: 'W', shiftKey: true });
  session.tick();
  const z = session.camera.position.z;
  session.release('KeyW', { key: 'w', shiftKey: false });
  session.tick();
  assert.equal(session.camera.position.z, z);
});

test('a held key is released when the window blurs', () => {
  const session = startWalk();
  session.press('KeyW');
  session.tick();
  const z = session.camera.position.z;
  session.target.dispatchEvent(new Event('blur'));
  session.tick();
  assert.equal(session.camera.position.z, z);
});

test('a held key is released when the tab is hidden', () => {
  const session = startWalk();
  session.press('KeyW');
  session.tick();
  const z = session.camera.position.z;
  session.hideTab();
  session.tick();
  assert.equal(session.camera.position.z, z);
});

test('a held key is released when the context menu opens', () => {
  const session = startWalk();
  session.press('KeyW');
  session.tick();
  const z = session.camera.position.z;
  session.target.dispatchEvent(new Event('contextmenu'));
  session.tick();
  assert.equal(session.camera.position.z, z);
});

test('thumbstick and keys stay separate: releasing a key does not leave you on the stick, and a zeroed stick does not keep a released key moving', () => {
  const session = startWalk();
  session.press('KeyW');
  session.mover.setStick({ x: 0.8, y: 0 });
  session.tick();
  const afterBoth = session.camera.position.z;
  session.release('KeyW');
  session.tick();
  // Stick is still held, so you may keep moving, but along the stick (right), not forward.
  assert.equal(session.camera.position.z, afterBoth);
  assert.ok(session.camera.position.x > 0);
  const x = session.camera.position.x;
  session.mover.setStick({ x: 0, y: 0 });
  session.tick();
  assert.equal(session.camera.position.x, x);
  assert.equal(session.camera.position.z, afterBoth);
});

function startWalk() {
  const target = new EventTarget();
  const documentTarget = new EventTarget();
  documentTarget.visibilityState = 'visible';
  const camera = { position: { x: 0, y: EYE_HEIGHT, z: 0 } };
  const mover = new WalkMover(camera, { target, documentTarget });
  mover.enabled = true;
  return {
    camera,
    mover,
    target,
    press(code, extras = {}) { dispatchKey(target, 'keydown', code, extras); },
    release(code, extras = {}) { dispatchKey(target, 'keyup', code, extras); },
    tick() { mover.update(1, 0); },
    hideTab() {
      documentTarget.visibilityState = 'hidden';
      documentTarget.dispatchEvent(new Event('visibilitychange'));
    },
  };
}

function dispatchKey(target, type, code, { key = code, shiftKey = false } = {}) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  event.code = code;
  event.key = key;
  event.shiftKey = shiftKey;
  target.dispatchEvent(event);
}

test('holding E flies up and releasing it holds the altitude', () => {
  const session = startWalk();
  session.press('KeyE');
  session.tick();
  const up = session.camera.position.y;
  assert.ok(up > EYE_HEIGHT);
  session.release('KeyE');
  session.tick();
  assert.equal(session.camera.position.y, up);
});

test('walking keeps the flying altitude, and Q never sinks below eye height', () => {
  const session = startWalk();
  session.press('KeyE');
  session.tick();
  session.release('KeyE');
  const up = session.camera.position.y;
  session.press('KeyW');
  session.tick();
  session.release('KeyW');
  assert.equal(session.camera.position.y, up);
  session.press('KeyQ');
  for (let i = 0; i < 50; i += 1) session.tick();
  assert.equal(session.camera.position.y, EYE_HEIGHT);
});
