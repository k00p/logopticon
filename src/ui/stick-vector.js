// Maps a thumb offset from the thumbstick's center to a movement vector in
// [-1, 1] on each axis: x to the right, y forward (up the screen).

export const STICK_RADIUS_PIXELS = 48;
const DEAD_ZONE = 0.12;

export function stickVectorFrom(dx, dy, radius = STICK_RADIUS_PIXELS) {
  const length = Math.hypot(dx, dy);
  if (length === 0) return { x: 0, y: 0 };
  const strength = Math.min(1, length / radius);
  if (strength < DEAD_ZONE) return { x: 0, y: 0 };
  const eased = (strength - DEAD_ZONE) / (1 - DEAD_ZONE);
  return { x: (dx / length) * eased, y: (-dy / length) * eased };
}

// Where the knob is drawn: the thumb offset, held inside the ring.
export function knobOffsetFrom(dx, dy, radius = STICK_RADIUS_PIXELS) {
  const length = Math.hypot(dx, dy);
  const scale = length > radius ? radius / length : 1;
  return { x: dx * scale, y: dy * scale };
}
