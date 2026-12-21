# Decision: bay captions sit just under the top rail

Date: 15 Dec 2026 (America/Los_Angeles). Ledger slot LOG-FLOOR-003 (visual). Decided by analysis; John did not need to choose.

## Problem

A visual check of LOG-FLOOR-003 found a grade of 3. On desktop, at stand-before range (1.7 m in front of a bay), the bay caption sat above the top edge of the frame. It only came into view after looking up about 80 px. On the phone the caption was fully visible.

The cause is the stand-before pose. It looks slightly down, at the eye-level deck. A desktop frame is wide, so its vertical field of view is the design 52 degrees. At 1.7 m that view ends about 2.25 m above the floor, just over the bay's top rail at 2.2 m. The caption used to hang above the rail: its centre was at 2.42 m, and 2.60 m on the higher staggered lane. A phone in portrait uses a wider vertical field of view, up to 78 degrees, so it still showed the caption.

## Decision

- The caption centre on the lower lane moves from 0.22 m above the top rail to 0.15 m below it (2.05 m). The caption now sits in the empty band at the top of the bay, above the books on the top deck.
- The stagger between neighbouring bays shrinks from 0.18 m to 0.08 m. With the old stagger, the higher lane would still reach above a desktop frame. The smaller stagger still separates neighbours when seen from the booth, and the booth overlap test still passes.
- A two-line caption still grows down toward the shelf, so its top stays level with a one-line caption.

## Test

`test/caption-stand-before.test.js` rebuilds the stand-before camera and projects the planned caption. It checks that one-line and two-line captions on both lanes stay inside the 1280x720 and 390x844 frames, with an 8 px margin. Four of its eight cases fail on the old heights.

## Not changed

- Caption text, wrapping, size and fade range (6 to 11 m).
- The stand-before camera pose.
