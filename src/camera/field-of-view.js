// The vertical field of view that suits a viewport's shape. Landscape and
// desktop keep the design lens; a tall phone screen widens it so the booth
// still shows a useful slice of the circle instead of a keyhole.

import { FIELD_OF_VIEW } from './view-constants.js';

export const PORTRAIT_FIELD_OF_VIEW = 78;
export const MIN_FIELD_OF_VIEW = 28;
export const MAX_FIELD_OF_VIEW = 90;
const FULLY_PORTRAIT_ASPECT = 0.5;

export function baseFieldOfViewFor(aspect) {
  const portraitShare = Math.min(1, Math.max(0, (1 - aspect) / (1 - FULLY_PORTRAIT_ASPECT)));
  return FIELD_OF_VIEW + (PORTRAIT_FIELD_OF_VIEW - FIELD_OF_VIEW) * portraitShare;
}

// Pinch zoom narrows the lens (zoom > 1 magnifies) within sensible limits.
export function zoomedFieldOfView(aspect, zoom) {
  return Math.min(MAX_FIELD_OF_VIEW, Math.max(MIN_FIELD_OF_VIEW, baseFieldOfViewFor(aspect) / zoom));
}
