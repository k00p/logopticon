// Color of a book on the plane. Filled books use the neutral magenta-violet
// until genres exist (§3.1); hollow books are neon green so outlines stand out,
// and pool candidates take the orb's cyan core so they read as not yet logged.
// Brightness and dust come from the status table in book-appearance.js.

import * as THREE from 'three';
import { CANDIDATE_TINT, PALETTE, UNKNOWN_GENRE_TINT } from '../palette.js';
import { appearanceOf, FORMS } from '../library/book-appearance.js';

const DUST_MIX = 0.6;
const SPINE_VARIATION = 0.18;

export function bookColorOf(book) {
  const appearance = appearanceOf(book);
  const isFilled = appearance.form === FORMS.filled;
  const hollowTint = appearance.isCandidate ? CANDIDATE_TINT : PALETTE.neonGreen;
  const color = new THREE.Color(isFilled ? UNKNOWN_GENRE_TINT : hollowTint);
  if (appearance.isDusty) color.lerp(new THREE.Color(PALETTE.dnfDust), DUST_MIX);
  const variation = isFilled ? 1 - SPINE_VARIATION * hashUnit(book.id) : 1;
  return color.multiplyScalar(appearance.brightness * variation);
}

// Stable 0..1 value per book so adjacent filled spines are not one flat slab.
function hashUnit(id) {
  const x = Math.sin(id * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}
