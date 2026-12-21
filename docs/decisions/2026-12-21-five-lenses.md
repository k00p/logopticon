# Decision: five lenses, honest districts, and tag filters

Date: 21 Dec 2026 (America/Los_Angeles). Ledger slot LOG-LAYOUT-010. Decided by analysis. John did not need to choose.

## Problem

v1 asks for five lenses: rating, year, narrator, format and status. A lens is a layout. The plane already has a Tags living layout, Tower and Radial geometry, Off topic for books that miss a tag filter, and a swarm for layout changes. The lenses need one grouping rule, honest homes for missing data, and a clear join with tag toggles.

## Decision

- **Default lens.** The plane starts on the Tags lens. That keeps the current tower, tag districts and A to Z radial floor.
- **Picker.** Tower, Radial, Tags, Rating, Year, Narrator, Format and Status sit in the Layout group. Tower and Radial stay geometry. The lens buttons choose the grouping. The Lens readout names the active lens in plain English.
- **Rating.** Districts run from 5 stars down to 1 star. Works with no rating stand in Unrated.
- **Year.** Districts are finish years, newest first. Works with no finish date stand in Undated. No year is invented.
- **Narrator.** The eight narrators with the most works each get a district, ties broken by name. Any remaining named narrators share Other narrators. Works with no narrator stand in No narrator.
- **Format.** One format uses that format's district (Audiobook, Kindle, Print, or the name in the log). A work with more than one format stands in Multi. A work with no format stands in No format.
- **Status.** Districts use plain English: Read, Reading, Want, Owned unread, Did not finish, and Candidate when the pool is present.
- **Tag filters.** On a v1 lens, toggled tags limit who stands in a lens district. Every other book goes to Off topic. On the Tags lens, the existing rule stays: unmatched tagged books stay on the tower.
- **Geometry.** Tower and Radial both work with every lens. On Radial, the Tags lens keeps the A to Z floor. A v1 lens paints one wedge per district, with the name flat on the floor.
- **Motion.** A lens change uses the same swarm as a tag toggle. Reduced motion, from `src/ui/motion-preference.js`, finishes the move in one step.

## Reasons

- Honest missing-data districts keep every book on the plane and do not guess a rating, year, narrator or format.
- One Multi district keeps the rule that every book has one slot.
- Reusing Off topic for tag filters gives one mental model with the Near district.
- Keeping Tower and Radial as geometry lets a lens regroup either floor without dropping a layout John already uses.
