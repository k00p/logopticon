# Decision: loading, failure and empty-library messages

Date: 15 Dec 2026 (America/Los_Angeles). Ledger slot LOG-UI-010 (visual). Decided by analysis; John did not need to choose.

## Problem

A slow library load showed a blank dark screen. A missing library showed builder wording: 'Could not load ./library.json (HTTP 404). Run "npm run bake" first.' An empty library showed a bare plane with zero counts and no explanation.

## Decision

- **One LCARS card for all three states.** The card uses the detail card's shape and the palette tokens, so the states match the rest of the plane.
- **Loading.** The loading line is in `index.html`, so it shows even before the scripts run. It stays hidden for the first 0.4 s, so a fast load does not flash it. An amber segment sweeps along a bar. With reduced motion, the bar is a still, dim amber line.
- **Failure.** `loadLibrary` throws a `LibraryLoadError` with a reason: missing, unreachable, outdated or unreadable. `src/ui/startup-state.js` turns the reason, or a WebGL error, into plain words. The developer detail stays in the console only.
- **Retry.** Try again reloads the page. It appears only when a retry can help: a missing file, a lost connection, or WebGL that is unavailable. An outdated or damaged file must be built again, so those messages say so and offer no retry.
- **Empty library.** A library whose books list is empty shows "The library is empty" over the plane, in the polite status region.
- **Accessibility.** Loading and the empty library use `#startup-status` with `role="status"`, a polite live region. Failures use `#fatal-error` with `role="alert"`. When a retry button appears, focus moves to it.
- **Empty chrome.** The detail card and the LCARS panel start `hidden` in `index.html`, so no empty boxes show while loading or after a failure. The panel is shown once it is built. On phones the panel's own `display: flex` rule beat the `hidden` attribute, which left a thin strip at the bottom edge, so `#lcars-panel[hidden]` now sets `display: none`.
