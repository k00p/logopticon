# Decision: painted floor signs fade out until a phone can see all of them

Date: 14 Dec 2026 (America/Los_Angeles). Ledger slot LOG-FLOOR-004 (visual). Decided by analysis; John did not need to choose.

## Problem

Genre and section names are painted flat on the floor. They faded out inside a fixed 2.2 to 5.5 m range, whatever their size. A wide name seen from 5 m on a phone in portrait runs past both screen edges, and the grader saw words cut off and signs lying over the shelf fronts.

## Decision

- `floorSignFade(width)` in `src/layout/label-plan.js` keeps the standard fade for small signs and moves the fade outward for wide ones: the sign is fully faded out inside `1.35 x width` metres. A portrait phone sees about 0.75 m across per metre of distance, so from `1.35 x width` out the whole sign fits.
- The fade gap (3.3 m from invisible to fully visible) stays the same.
- Signs stay readable from the booth: the test checks every genre and section name is at least half visible from the booth.

## Not changed

- Where signs are painted, their size and their colour. Band signs and bay captions have their own fades.
- Tower floor signs (LOG-FLOOR-005) have their own change.

## Limit of the play-test

The invented play library has small painted names, so frames from it look the same before and after. The width rule is covered by `test/floor-sign-fit.test.js`.
