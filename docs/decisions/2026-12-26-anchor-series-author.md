# Decision: anchor on a whole series or author

Date: 26 Dec 2026 (America/Los_Angeles). Design decision.

## Problem

Discovery already anchors on one book from its card. The vision also asks John to pick a series or an author, then use the same nearness slider. The locked path puts this after v1. The camera glide to the Near district stays later. The design left open how a series or author is chosen, how nearness is scored for a set of books, and which books stand in Near as the anchor.

## Decision

- **Pick.** The panel has an Anchor button that opens a sheet of series and authors from the library. Typing filters the list. A pulled book's card keeps Find near for that book, and adds Series and Author when those fields are filled. Author on the card uses the first listed author.
- **Members.** A series is every book whose stored series name matches. An author is every book whose author field lists that name, including a comma-separated list. Members stand in Near first, in series order or shelving order. They stay even when a tag or query would otherwise move them.
- **Score.** Nearness uses one profile: the strongest copy of each tag the members carry. Other books are ranked against that profile with the same weighted Jaccard score as a book anchor. Members are left out of the ranked list.
- **Slider, tags, query.** The Near panel, the slider, toggled tags and a committed query work as they do for a book. Drop anchor puts everything back.
- **Motion.** Setting a series or author uses the same swarm as a book anchor. Reduced motion, from the system setting or the Motion control, finishes in one step.
- **Cache.** The layout cache key includes the Near district name as well as the anchor book ids and the near book ids. A series and an author can hold the same books, and the floor label must follow the current anchor.
- **Look.** The existing plane is unchanged. The picker uses the same LCARS sheet as Tags. Touch targets are at least 44 px on a coarse pointer. The phone layout keeps the picker as a bottom sheet.
- **Overlap.** On desktop the Near panel and the Anchor sheet share the left edge and the same stack level. While the Anchor sheet is open, Near hides, the same rule the phone layout already uses, so another series or author can be picked without dropping first.
- **Not in this change.** The camera does not glide to the Near district. That remains LOG-CAM-007.

## Reasons

- A sheet of names lets John pick a series he forgot without first finding one of its books.
- Card buttons keep the D1 path: pull a book, then widen to its series or author.
- One strongest-tag profile keeps the slider a single cut, the same as a book.
- Putting every member in Near matches the book rule that the anchor itself stands there.
- The first listed author is the name the shelves already use.
