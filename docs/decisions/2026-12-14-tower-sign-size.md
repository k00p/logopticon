# Decision: tower signs stop growing on screen when you stand close

Date: 14 Dec 2026 (America/Los_Angeles). Ledger slot LOG-FLOOR-005 (visual). Decided by analysis; John did not need to choose.

## Problem

Tower floor signs and section signs are sized in world units and fade in from far away. At stand-before range the camera is about 1 to 2 m from the sign on its face of the tower. The grader saw a floor sign as wide as 95 percent of a phone's width, and covering the top of the shelf on desktop. Section signs (0.9 m tall) did the same.

## Decision

- Each frame, a tower sign is scaled by `closeScale(distance, fullSizeFrom)` (`src/layout/label-plan.js`): full size from `fullSizeFrom` metres out, and inside that distance its size in world units shrinks in step with the distance. Its size on screen then stays what it is at `fullSizeFrom`.
- Floor signs use 6 m, section signs 14 m. The scale never goes below 0.15.
- Signs keep fading and tinting as before, so the glow when you hover a book still reaches the floor sign.

## Measured on the play library

The widest sign in frame at stand-before range went from 95 to 31 percent of a phone's width and from 41 to 13 percent of a desktop frame's width. The tallest went from 10 to 3 percent of a phone's height. Signs seen from the booth are unchanged.

## Not changed

Sign text, colour, position and fade distances.
