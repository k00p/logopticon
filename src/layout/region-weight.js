// The value that sets a region's angular share of the floor.

import { isFilled } from '../library/book-appearance.js';

const MIN_REGION_WEIGHT = 8; // small regions must stay findable
const HOLLOW_WEIGHT = 0.5; // hollow-heavy regions still need floor for shelves

// Follows the count of read works (the §2.6 default), with a floor so a region
// of mostly hollow books still has room for its shelf bays.
export function regionWeightOf(books) {
  const readCount = books.filter(isFilled).length;
  const hollowCount = books.length - readCount;
  return Math.max(readCount, hollowCount * HOLLOW_WEIGHT, MIN_REGION_WEIGHT);
}
