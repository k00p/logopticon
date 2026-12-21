// Turns raw touch pointers on an element into the few gestures the plane
// understands: a one-finger drag, a two-finger pinch, a tap and a double tap.
// Mouse and pen pointers are ignored here; they keep their own click, drag and
// hover paths so desktop behaves exactly as before.

export const TAP_SLOP_PIXELS = 10;
export const TAP_MAX_MILLISECONDS = 400;
export const DOUBLE_TAP_MILLISECONDS = 350;
export const DOUBLE_TAP_SLOP_PIXELS = 32;

export class TouchGestures {
  onDrag = () => {};
  onPinch = () => {};
  onTap = () => {};
  onDoubleTap = () => {};
  #touches = new Map();
  #press;
  #lastTap;
  #pinchSpan = 0;

  // Timing uses each event's own timestamp, so a slow frame between two taps
  // does not make a quick double tap look slow.
  constructor(element) {
    element.addEventListener('pointerdown', (event) => this.#onDown(event));
    element.addEventListener('pointermove', (event) => this.#onMove(event));
    element.addEventListener('pointerup', (event) => this.#onUp(event, true));
    element.addEventListener('pointercancel', (event) => this.#onUp(event, false));
  }

  #onDown(event) {
    if (event.pointerType !== 'touch') return;
    // Keep the drag if the finger crosses the bottom bar or the sheet.
    event.target?.setPointerCapture?.(event.pointerId);
    this.#touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.#touches.size === 1) {
      this.#press = { x: event.clientX, y: event.clientY, time: event.timeStamp, isTap: true };
    } else {
      if (this.#press) this.#press.isTap = false;
      this.#pinchSpan = this.#span();
    }
  }

  #onMove(event) {
    const touch = this.#touches.get(event.pointerId);
    if (event.pointerType !== 'touch' || !touch) return;
    const dx = event.clientX - touch.x;
    const dy = event.clientY - touch.y;
    touch.x = event.clientX;
    touch.y = event.clientY;
    if (this.#touches.size === 1) this.#dragOne(event, dx, dy);
    else if (this.#touches.size === 2) this.#pinchTwo();
  }

  #dragOne(event, dx, dy) {
    if (this.#press.isTap && Math.hypot(event.clientX - this.#press.x, event.clientY - this.#press.y) > TAP_SLOP_PIXELS) {
      this.#press.isTap = false;
    }
    if (!this.#press.isTap) this.onDrag({ dx, dy });
  }

  #pinchTwo() {
    const span = this.#span();
    if (this.#pinchSpan > 0 && span > 0) this.onPinch(span / this.#pinchSpan);
    this.#pinchSpan = span;
  }

  #onUp(event, isRelease) {
    if (event.pointerType !== 'touch' || !this.#touches.delete(event.pointerId)) return;
    if (this.#touches.size > 0) return;
    const press = this.#press;
    this.#press = undefined;
    if (isRelease && press.isTap && event.timeStamp - press.time <= TAP_MAX_MILLISECONDS) this.#finishTap(event);
  }

  #finishTap(event) {
    const tap = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    const last = this.#lastTap;
    const isDouble = last && tap.time - last.time <= DOUBLE_TAP_MILLISECONDS
      && Math.hypot(tap.x - last.x, tap.y - last.y) <= DOUBLE_TAP_SLOP_PIXELS;
    this.#lastTap = isDouble ? undefined : tap;
    if (isDouble) this.onDoubleTap(tap);
    else this.onTap(tap);
  }

  #span() {
    const [a, b] = [...this.#touches.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
}
