# Decision: the Near district floor wash is thick and its name is dark

Date: 14 Dec 2026 (America/Los_Angeles). Ledger slot LOG-DISC-002 (visual). Decided by analysis; John did not need to choose.

## Problem

The Near district already had an ice tint, but its floor wash used the same faint opacity (0.16) as every tag district. On the floor it read as a pale ring among other pale rings, so the grader could not tell it from the rest (graded 3).

## Decision

- In `src/scene/district-scenery.js`, `fillOpacityOf(district)` gives the Near district a floor wash of 0.62. Tag and off-topic districts keep 0.16. The paint builds one fill mesh per distinct opacity.
- The Near district's painted name uses a deep violet ink (`NEAR_NAME_INK`) because a pale name on the near-white wash could not be read.
- The tint colour itself is unchanged.

## Checked

`test/near-tint.test.js` pins three things: the ice tint is the brightest tint, the Near wash is at least twice as thick as a tag wash, and the ice tint is far from the cyan tag tint.

## Not changed

District placement, size, the nearness slider, and the cylinder and ring geometry.
