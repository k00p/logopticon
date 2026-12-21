// WASD / arrow-key movement relative to where you are looking, at eye height
// or higher: E and Q (or Page Up and Page Down, or the touch lift buttons) fly
// up and down, so you can climb the tower.
// Keyboard and thumbstick stay as two inputs; a leftover stick cannot keep a
// released key moving, and a leftover key cannot keep a released stick moving.

import * as THREE from 'three';
import { HeldKeys } from './held-keys.js';

export const EYE_HEIGHT = 1.6;
const WALK_SPEED = 3.5;
const RUN_SPEED = 9;
const LIFT_SPEED = 5;
const RUN_LIFT_SPEED = 14;
export const MAX_ALTITUDE = 140;
const LIFT_KEYS = Object.freeze({ KeyE: 1, PageUp: 1, KeyQ: -1, PageDown: -1 });

const DIRECTION_KEYS = Object.freeze({
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
});

const PINCH_METERS_PER_DOUBLING = 6;

export class WalkMover {
  enabled = false;
  #camera;
  #keys;
  #isRunning = false;
  #stick = new THREE.Vector2();
  #liftKeys;
  #liftButton = 0;
  #altitude = EYE_HEIGHT;

  constructor(camera, options = {}) {
    this.#camera = camera;
    this.#keys = new HeldKeys(DIRECTION_KEYS, {
      ...options,
      shouldPrevent: () => this.enabled,
    });
    this.#liftKeys = new HeldKeys(LIFT_KEYS, { ...options, shouldPrevent: () => this.enabled });
    const target = options.target ?? window;
    const onShift = (event) => { this.#isRunning = event.shiftKey; };
    target.addEventListener('keydown', onShift, true);
    target.addEventListener('keyup', onShift, true);
  }

  // The thumbstick's vector: x to the right, y forward, each in [-1, 1].
  setStick({ x, y }) {
    this.#stick.set(x, -y);
  }

  // A held touch lift button: 1 rises, -1 sinks, 0 stops.
  setLift(direction) {
    this.#liftButton = direction;
  }

  // Takes the camera's current height as the flying altitude (after a dolly).
  syncAltitude() {
    this.#altitude = clampAltitude(this.#camera.position.y);
  }

  // A pinch moves you along where you are looking: spreading walks forward.
  nudgeForward(pinchRatio, yaw) {
    if (!this.enabled) return;
    const meters = Math.log2(pinchRatio) * PINCH_METERS_PER_DOUBLING;
    this.#moveBy(new THREE.Vector2(0, -meters), yaw);
  }

  update(seconds, yaw) {
    if (!this.enabled) return;
    this.#lift(seconds);
    const fromKeys = this.#keyStep();
    const fromStick = this.#stick;
    const step = fromKeys.lengthSq() > 0 ? fromKeys : fromStick.clone();
    if (step.lengthSq() === 0) return;
    const speed = fromKeys.lengthSq() > 0
      ? (this.#isRunning ? RUN_SPEED : WALK_SPEED)
      : WALK_SPEED * fromStick.length();
    this.#moveBy(step.normalize().multiplyScalar(speed * seconds), yaw);
  }

  #lift(seconds) {
    let direction = this.#liftButton;
    for (const code of this.#liftKeys) direction += LIFT_KEYS[code];
    if (direction === 0) return;
    const speed = this.#isRunning ? RUN_LIFT_SPEED : LIFT_SPEED;
    this.#altitude = clampAltitude(this.#altitude + Math.sign(direction) * speed * seconds);
    this.#camera.position.y = this.#altitude;
  }

  #keyStep() {
    const step = new THREE.Vector2();
    for (const code of this.#keys) step.add(new THREE.Vector2(...DIRECTION_KEYS[code]));
    return step;
  }

  #moveBy(step, yaw) {
    step.rotateAround(new THREE.Vector2(), -yaw);
    this.#camera.position.x += step.x;
    this.#camera.position.z += step.y;
    this.#camera.position.y = this.#altitude;
  }
}

function clampAltitude(height) {
  return Math.min(MAX_ALTITUDE, Math.max(EYE_HEIGHT, height));
}
