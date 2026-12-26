// Scan beam timing and angles (LOG-SCENE-005). Layout angles match the radial
// floor: 0 is +X, and -pi/2 faces the sun. A full sweep is one turn.

export const SWEEP_SECONDS = 8;
export const PULSE_SECONDS = 0.9;
export const SWEEP_START_ANGLE = -Math.PI / 2;
export const FULL_TURN = 2 * Math.PI;
export const BEAM_HEIGHT = 3.2;
export const BEAM_OPACITY = 0.16;
export const BEAM_MARGIN = 4;
// A shallow wedge shows its floor and outer face from the booth. A single
// vertical plane through the booth axis stays edge-on for the whole turn.
export const BEAM_WEDGE = Math.PI / 18;
export const SCAN_KEY = 'KeyS';

// S walks backward in walk mode, so Scan on S is only for booth and orbit.
export function scanKeyStartsScan({ code, cameraMode }) {
  return code === SCAN_KEY && cameraMode !== 'walk';
}

export function layoutAngleOf(position) {
  return Math.atan2(position[2], position[0]);
}

export function wrapAngle(angle) {
  const wrapped = angle % FULL_TURN;
  return wrapped < 0 ? wrapped + FULL_TURN : wrapped;
}

// True when the beam, moving forward from previousAngle to currentAngle,
// crosses the cluster. Angles are layout angles, not Three.js rotation.y.
export function beamCrosses(previousAngle, currentAngle, clusterAngle) {
  const start = wrapAngle(previousAngle);
  const end = wrapAngle(currentAngle);
  const target = wrapAngle(clusterAngle);
  if (end >= start) return target > start && target <= end;
  return target > start || target <= end;
}

export function sweepAngleAt(elapsedSeconds) {
  const t = Math.min(Math.max(elapsedSeconds, 0) / SWEEP_SECONDS, 1);
  return SWEEP_START_ANGLE + t * FULL_TURN;
}

// One hump from 0 to 1 and back, so a cluster pulses once and then rests.
export function pulseAmountAt(elapsedSeconds) {
  if (elapsedSeconds <= 0 || elapsedSeconds >= PULSE_SECONDS) return 0;
  return Math.sin((elapsedSeconds / PULSE_SECONDS) * Math.PI);
}

export function beamOuterRadius(campRadius) {
  const radius = Number(campRadius);
  return (Number.isFinite(radius) ? radius : 24) + BEAM_MARGIN;
}
