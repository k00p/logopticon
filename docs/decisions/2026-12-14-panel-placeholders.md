# Decision: no roadmap readouts in the panel before their features ship

Date: 14 Dec 2026 (America/Los_Angeles). Decided by analysis, as the review brief asks. John did not need to choose.

## Question

The booth panel showed three readouts for features that are not built: Lens ("None"), Query ("Arrives in v1") and Librarian ("Absent"). Should they show before v1 ships?

## Choice

No. The panel shows a readout only when its feature works. Each readout returns in the merge request that builds its feature:

- Lens returns with the five lenses (LOG-LAYOUT-010).
- Query returns with the query box and its plain-language readout (LOG-UI-006).
- Librarian returns with the librarian orb and its status line (LOG-DISC-007, v2).

## Reasons

- **Match the real world (Nielsen heuristic 2).** "Arrives in v1" is a roadmap note for the builder, not something John can act on. The independent grade for the panel (LOG-UI-001 visual, grade 3) names it as a defect.
- **Minimal design (heuristic 8).** On a 390 px phone the Info drawer gave three of its eight cells to dead readouts. On a 1280 px desktop they pushed the readouts onto a second line.
- **No dead controls.** "Lens: None" reads as a setting, but no control can change it.
- **The spec still holds.** Section 4.5 of LOGOPTICON_VISION.md lists the parsed query and the orb status among the booth readouts. That rule applies once those features exist, so each feature's merge request must add its readout back.

## Options considered

| Option | Result |
| --- | --- |
| Keep the placeholders | Fails heuristics 2 and 8 and keeps the grade at 3. |
| Grey them out with "Coming soon" | Same problem in softer words. |
| Remove them until each feature ships (chosen) | The panel shows only true, working readouts. |

## Ledger slots

LOG-UI-001 visual (the grader's finding) and LOG-UI-004 visual (the Pool readout shares the panel code). Both need a fresh grade after this change.
