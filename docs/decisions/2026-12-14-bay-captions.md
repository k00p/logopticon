# Decision: shelf captions wrap to a bay's width

Date: 14 Dec 2026 (America/Los_Angeles). Ledger slot LOG-FLOOR-003 (visual). Decided by analysis; John did not need to choose.

## Problem

The grader stood in front of a shelf on a phone and the caption above it ran off both screen edges. A caption is the series or author names of the books on that bay, up to two names joined with "·" or "…". One line of a long name is wider than the phone's view at stand-before range.

## Decision

- `wrapCaption` in `src/layout/label-plan.js` breaks a caption at spaces into lines of at most 16 characters, with at most two lines. A word that is too long, or text past the second line, ends in an ellipsis. The full names stay on the book card.
- A 16-character line is about 1 m wide, the width of a bay. At stand-before range (1.7 m) a phone in portrait sees about 1.4 m across, so a line fits.
- Two lines grow down toward the shelf. The top of the caption stays where a one-line caption's top sat, so a phone frame that showed the one-line caption still shows the two-line one.

## Not changed

- Caption text size, fade range (6 to 11 m) and the stagger between neighbouring bays.
- Band and sector signs. They fade out as you walk up, so they cannot run off the screen at stand-before range.
