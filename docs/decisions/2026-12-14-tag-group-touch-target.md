# Decision: tag group headers are 44 px tall on a touch screen

Date: 14 Dec 2026 (America/Los_Angeles). Ledger slot LOG-UI-002 (interactive). Decided by analysis; John did not need to choose.

## Problem

In the tag picker, every group except the first opens from a `<summary>` header. On a phone those headers were 17 px tall, far under a thumb-sized target. Taps still worked, but the grader marked the slot 3 for it.

## Decision

Under `@media (pointer: coarse)` in `src/style.css`, `.tag-group summary` is a flex row with `min-block-size: 44px`, the same minimum as the chips and the Clear and close buttons beside it. Desktop (mouse) layout is unchanged.

## Not changed

Group order, names and the disclosure behaviour (tap, click or Enter on the focused header opens the group).
