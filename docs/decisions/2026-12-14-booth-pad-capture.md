# Decision: the booth pad needs no code change; capture it looking down

Date: 14 Dec 2026 (America/Los_Angeles). Ledger slot LOG-SCENE-003 (visual). Decided by analysis; John did not need to choose.

## Problem

The visual slot was graded 3 because the desktop booth frame "did not catch the cyan deck ring". The phone booth frame and the orbit frame showed the pad ring and canopy.

## Finding

The booth camera stands at ground level. At the start pose it looks level, so the pad ring lies below the bottom of a 16:9 frame. Looking down by about 7 degrees or more brings it in. On a desktop that is a drag of about 300 px downward in booth view. The phone frame is taller, so the ring is already in view there.

## Decision

Change nothing in `src/scene/booth.js`. The booth stays at ground level, and a start pose that points down would lose the level horizon the booth is for.

## How to capture it

1. Open the booth view at 1280x720.
2. Wait for the camera move to finish.
3. Drag the mouse down by about 300 px, then take the frame. The cyan deck ring and the canopy edge are both in view.
4. On a phone (390x844), the start pose already shows the ring.

## Not changed

Booth geometry, camera height and the start pose.
