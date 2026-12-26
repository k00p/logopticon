# Decision: v1 time slider, Year lens, and the undated district

Date: 24 Dec 2026 (America/Los_Angeles). Design decision.

## Problem

v1 asks for a time slider beside the Year lens. The slider covers only the years that have dated finishes. As it advances, dated finished books rise from the grid into their shelves in finish order. Undated reads stay aside with a visible count. Future years are empty. Reduced motion turns the rise into one step. The Year lens already groups by finish year and keeps an Undated district. The slider needs one range rule, one rise rule, and one place in the panel.

## Decision

- **Place.** The slider sits in its own panel row under the Layout group, next to the Year control. It appears only while the Year lens is active. Leaving Year hides it. Returning to Year restores the last year of this visit.
- **Range.** The range runs from the earliest dated finish year to the latest. A year with no dated finish inside that span is a stop with no new shelves. Years after the latest dated finish are not on the slider. A library with no dated finishes disables the range.
- **Start.** Choosing Year sets the slider to the latest dated year, so the Year lens still shows the whole dated history. Moving the slider back then forward plays the rise.
- **Each step.** Districts appear only for finish years up to the slider year. Dated books whose year is later wait under the grid, including books a tag or query filter would otherwise place in Off topic. They are hidden and cannot be hovered, selected, or pulled. Advancing a year raises that year's shelves and books in finish-date order. Future years stay empty. During a move, drawing and picking follow the destination slot: a rising book is drawn while it swims up, a book headed for parking hides at once, and a book that stays parked stays hidden.
- **Undated.** A book with no finish year stays in Undated. The slider never invents a year. The Undated floor sign already shows the district count. The slider row shows the same Undated count, after tag and query filters. Unfinished works with no finish date stay in Undated, the same honest rule the Year lens already uses.
- **Finish order.** Year shelves pack by finish date, then title. Other lenses keep the author shelving order.
- **Filters.** Toggled tags and a committed query still apply. A book that misses them goes to Off topic, unless its finish year is after the slider, in which case it waits under the grid. The Near district still takes its books first. A later-year Near book stays on the plane in Near, because Near is a discovery overlay and hiding those books would empty the district the person just asked to see.
- **Motion.** A slider step uses the same swarm as a lens change, so waiting books rise from under the grid. Reduced motion, from the system setting or the Motion control, finishes the step in one move.
- **Input.** The control is a native range. Arrow keys, Home, End, mouse and touch all work. On a coarse pointer the range is at least 44 px tall. On a phone the row stays full width under the Layout buttons, outside the Info drawer.

## Reasons

- Starting at the latest year keeps the Year lens useful as a grouping, and still lets the slider play history.
- Parking later books under the grid matches the spec: they rise from the grid when their year arrives. That rule applies after the tag and query filters, so Off topic cannot show a future year.
- Near keeps its books even when their year is later, because the Near district is the current discovery set. The slider still parks later-year books that are not in Near.
- Keeping Undated on the plane with a count is the plan's honest rule. A hide toggle would make the slider look like a complete history.
- A native range gives keyboard, mouse and touch without a second control set.
