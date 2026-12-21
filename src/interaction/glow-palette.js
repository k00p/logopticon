// The hover and selection glow: a color that cycles smoothly through the neon
// palette. With reduced motion it holds one static bright color instead (§9.4).

import * as THREE from 'three';
import { PALETTE } from '../palette.js';

export const GLOW_COLORS = Object.freeze([
  PALETTE.gridMagenta, PALETTE.gridCyan, PALETTE.neonGreen,
  PALETTE.lcarsGold, PALETTE.sunMid, PALETTE.shelfViolet,
].map((hex) => new THREE.Color(hex)));

export const SECONDS_PER_COLOR = 1;
export const STATIC_GLOW_COLOR = new THREE.Color(PALETTE.lcarsGold);
// 3D glows go above 1 so bloom picks them up; CSS text uses the plain color.
export const GLOW_BOOST = 1.35;

export function glowColorAt(seconds, isMotionReduced, target = new THREE.Color()) {
  if (isMotionReduced) return target.copy(STATIC_GLOW_COLOR);
  const position = (seconds / SECONDS_PER_COLOR) % GLOW_COLORS.length;
  const index = Math.floor(position);
  const blend = THREE.MathUtils.smoothstep(position - index, 0, 1);
  return target.lerpColors(GLOW_COLORS[index], GLOW_COLORS[(index + 1) % GLOW_COLORS.length], blend);
}
