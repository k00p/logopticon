// A / D and the left / right arrows turn the view in place, so the booth can
// look all the way around the circle without touching the mouse.

import { HeldKeys } from './held-keys.js';

const TURN_KEYS = Object.freeze({ KeyA: 1, ArrowLeft: 1, KeyD: -1, ArrowRight: -1 });
const RADIANS_PER_SECOND = 1.1;

export class TurnKeys {
  enabled = false;
  #held;

  constructor(options = {}) {
    this.#held = new HeldKeys(TURN_KEYS, {
      ...options,
      shouldPrevent: () => this.enabled,
    });
  }

  // Returns the yaw change for this frame, in radians (positive turns left).
  yawChange(seconds) {
    if (!this.enabled) return 0;
    let direction = 0;
    for (const code of this.#held) direction += TURN_KEYS[code];
    return direction * RADIANS_PER_SECOND * seconds;
  }
}
