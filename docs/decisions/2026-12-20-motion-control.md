# Decision: Motion control override and persistence

Date: 20 Dec 2026 (America/Los_Angeles). Ledger slots LOG-UI-011 and LOG-LAYOUT-009. Decided by analysis. John did not need to choose.

## Problem

The OS reduced-motion setting already turns swarms, dollies, pulls and glow cycling into one-step changes. The spec also asks for a visible Motion control in the panel. The two inputs need one rule, or a later module could read the OS and ignore the panel.

## Decision

- **One module.** `src/ui/motion-preference.js` is the only place that reads `prefers-reduced-motion` or the saved override. Other modules ask `isReduced()`. CSS follows `html[data-motion]`, which that module sets.
- **OS default.** When this browser has no saved override, the OS setting is used. A live OS change updates the plane at once.
- **Panel override.** The Motion control saves `reduce` or `full` in `localStorage` under `logopticon.motion`. After that, the saved choice wins, even if the OS setting later changes. If storage throws, the choice still applies in memory for this visit.
- **Immediate effect.** Turning motion off finishes a swarm, dolly or pull in one step, holds the glow at steady gold `#ffcc66`, and stops CSS layout transitions.
- **Labels.** The button keeps the fixed label "Reduce motion". `aria-pressed` and `.is-active` are true when reduced motion is on, and false when it is off.

## Reasons

- A saved override is what a person asked for on this device. Following the OS again after that would undo the choice.
- One reader of the OS setting keeps the Clean Code rule: no scattered `matchMedia` calls.
- Native button semantics give keyboard activation and the shared focus ring from LOG-UI-009.
- A fixed name plus `aria-pressed` is the toggle-button pattern. Changing the visible text and the pressed state together would make a screen reader announce two conflicting changes.
