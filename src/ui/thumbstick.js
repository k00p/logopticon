// An on-screen thumbstick for walking on touch screens. It reports a movement
// vector (see stick-vector.js) while a thumb is held on it, and zero on release.

import { knobOffsetFrom, stickVectorFrom } from './stick-vector.js';

export function createThumbstick(root, { onMove }) {
  const knob = root.querySelector('.stick-knob');
  let activePointer;
  let center;

  const release = () => {
    activePointer = undefined;
    knob.style.translate = '';
    root.classList.remove('is-held');
    onMove({ x: 0, y: 0 });
  };
  const track = (event) => {
    const dx = event.clientX - center.x;
    const dy = event.clientY - center.y;
    const { x, y } = knobOffsetFrom(dx, dy);
    knob.style.translate = `${x}px ${y}px`;
    onMove(stickVectorFrom(dx, dy));
  };

  root.addEventListener('pointerdown', (event) => {
    if (activePointer !== undefined) return;
    activePointer = event.pointerId;
    root.setPointerCapture(event.pointerId);
    const bounds = root.getBoundingClientRect();
    center = { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
    root.classList.add('is-held');
    track(event);
  });
  root.addEventListener('pointermove', (event) => {
    if (event.pointerId === activePointer) track(event);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    root.addEventListener(type, (event) => {
      if (event.pointerId === activePointer) release();
    });
  }
  return { release };
}
