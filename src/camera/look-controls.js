// Drag to look around (yaw and pitch), used in booth and walk views. A mouse
// drag is handled here; touch drags arrive through dragBy from the gesture
// recognizer so a pinch never turns the view.

import * as THREE from 'three';

const MOUSE_RADIANS_PER_PIXEL = 0.0032;
const TOUCH_RADIANS_PER_PIXEL = 0.0042;
const PITCH_LIMIT = THREE.MathUtils.degToRad(85);

export class LookControls {
  enabled = false;
  #camera;
  #euler = new THREE.Euler(0, 0, 0, 'YXZ');
  #dragFrom;

  constructor(camera, element) {
    this.#camera = camera;
    element.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'touch') this.#dragFrom = { x: event.clientX, y: event.clientY };
    });
    window.addEventListener('pointerup', () => { this.#dragFrom = undefined; });
    window.addEventListener('pointermove', (event) => this.#onMouseDrag(event));
  }

  get yaw() {
    return this.#euler.y;
  }

  rotateYaw(radians) {
    this.#euler.y += radians;
    this.#camera.quaternion.setFromEuler(this.#euler);
  }

  syncFromCamera() {
    this.#euler.setFromQuaternion(this.#camera.quaternion, 'YXZ');
  }

  // A finger drag, in pixels moved since the last event.
  dragBy({ dx, dy }) {
    this.#turn(dx, dy, TOUCH_RADIANS_PER_PIXEL);
  }

  #onMouseDrag(event) {
    if (!this.#dragFrom) return;
    this.#turn(event.clientX - this.#dragFrom.x, event.clientY - this.#dragFrom.y, MOUSE_RADIANS_PER_PIXEL);
    this.#dragFrom = { x: event.clientX, y: event.clientY };
  }

  #turn(dx, dy, radiansPerPixel) {
    if (!this.enabled) return;
    this.#euler.y -= dx * radiansPerPixel;
    this.#euler.x = THREE.MathUtils.clamp(this.#euler.x - dy * radiansPerPixel, -PITCH_LIMIT, PITCH_LIMIT);
    this.#euler.z = 0;
    this.#camera.quaternion.setFromEuler(this.#euler);
  }
}
