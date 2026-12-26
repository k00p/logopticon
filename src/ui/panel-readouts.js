// The readouts the booth panel shows (§4.5 of the spec). Only features that are
// built get a readout. The librarian readout joins the panel in the merge
// request that builds LOG-DISC-007, so the panel never shows roadmap text
// (docs/decisions/2026-12-14-panel-placeholders.md).
// The Lens readout returns with the five lenses (LOG-LAYOUT-010).
// The Query readout returns with the query box (LOG-UI-006).

import { lensLabel, STARTING_LENS } from '../layout/lenses.js';

export const ACTIVE_TAGS_READOUT = 'active-tags';
export const LENS_READOUT = 'lens';
export const QUERY_READOUT = 'query';
export const NO_ACTIVE_TAGS = 'None';
export const NO_QUERY = 'None';

// counts: { total, filled, hollow, candidates } from the library.
export function panelReadouts(counts, lens = STARTING_LENS) {
  return [
    { label: 'Works', value: String(counts.total) },
    { label: 'Filled', value: String(counts.filled) },
    { label: 'Hollow', value: String(counts.hollow) },
    { label: 'Pool', value: String(counts.candidates) },
    { label: 'Tags', value: NO_ACTIVE_TAGS, key: ACTIVE_TAGS_READOUT },
    { label: 'Lens', value: lensLabel(lens), key: LENS_READOUT },
    { label: 'Query', value: NO_QUERY, key: QUERY_READOUT },
  ];
}
