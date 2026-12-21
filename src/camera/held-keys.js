// Tracks which direction keys are down, by event.code, so Shift does not
// change the identity of W. Listens in the capture phase, and clears on blur,
// a hidden tab, or the context menu, because those often swallow the keyup.
// A key pressed while typing in a form field is ignored; its keyup still releases.

import { isTypingTarget } from '../ui/typing-target.js';

export class HeldKeys {
  #held = new Set();
  #allowed;
  #shouldPrevent;

  constructor(allowed, { target = window, documentTarget = document, shouldPrevent = () => false } = {}) {
    this.#allowed = allowed;
    this.#shouldPrevent = shouldPrevent;
    const onDown = (event) => this.#onKey(event, true);
    const onUp = (event) => this.#onKey(event, false);
    target.addEventListener('keydown', onDown, true);
    target.addEventListener('keyup', onUp, true);
    target.addEventListener('blur', () => this.clear());
    target.addEventListener('contextmenu', () => this.clear());
    documentTarget.addEventListener('visibilitychange', () => {
      if (documentTarget.visibilityState !== 'visible') this.clear();
    });
  }

  clear() {
    this.#held.clear();
  }

  *[Symbol.iterator]() {
    yield* this.#held;
  }

  #onKey(event, isDown) {
    if (!(event.code in this.#allowed)) return;
    if (isDown && isTypingTarget(event)) return;
    if (isDown) this.#held.add(event.code);
    else this.#held.delete(event.code);
    if (this.#shouldPrevent(event)) event.preventDefault();
  }
}
