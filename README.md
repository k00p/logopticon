# Logopticon

Logopticon is a synthwave 3D Akashic plane for reading history. Fly through a library of books rendered with Three.js and D3. The plane has Tower and Radial layouts, five lenses (Rating, Year, Narrator, Format, and Status) plus Tags, a query box, a Year-lens time slider, a scan beam over unread books, series and author anchors, optional Web Audio chirps with a mute control, an inspect panel, and reduced-motion support.

Live fixture demo: [https://k00p.github.io/logopticon/](https://k00p.github.io/logopticon/)

## Features

The clips below use the invented 108-work fixture library, not a personal collection.

**Tower layout.** Books stand in shelves on a tall tower, grouped by author, with letter bands marking each shelf.

![Tower layout flythrough](docs/media/tower-flythrough.gif)

**Radial layout.** The tower unfolds into a ring on the floor, so every district is visible at once.

![Radial layout](docs/media/radial-layout.gif)

**Tags.** Pick a tag in the Tags panel and the floor paints a district for it. Matching shelves rise and their books swim over.

![Tag lenses](docs/media/tag-lenses.gif)

**Query box, time slider, scan beam, and anchors.** Type into the Query field to filter by title, author, series, or tag with a plain-language readout. Switch to the Year lens to scrub through your reading history with the time slider. Press `S` in booth or orbit, or the Scan button, to sweep a beam across unread `want` and `owned-unread` books. Open a book card (or the Anchor picker) to anchor a book, series, or author and pull matching works and near books into the Near district.

## Quick Start

You need Node 20 or newer. The default bake uses the invented 108-work fixture at `test/fixtures/play/books.csv`, so a first run works without a personal library.

```bash
git clone https://github.com/k00p/logopticon.git && cd logopticon && npm install && npm run dev
```

Open the printed local URL (usually `http://localhost:5173/`). `npm install && npm run dev` bakes the fixture first, then starts Vite.

To build a static site:

```bash
npm run build
```

`npm run build` also bakes the fixture first. Serve `dist/` or run `npm run preview`.

## Bring Your Own Library

Bake a custom CSV, then start the dev server:

```bash
BOOKS_CSV=/path/to/books.csv npm run bake && npm run dev
```

You can also pass the path on the bake command:

```bash
npm run bake -- --books /path/to/books.csv && npm run dev
```

The CSV must use this header, matching `scripts/bake-library.mjs` and `test/fixtures/play/books.csv`:

```
title,author,series,series_no,format,sources,status,rating,date_started,date_finished,narrator,tags,notes,audible_status,kindle_status,work_id
```

| Column | Meaning |
| --- | --- |
| `title` | Work title |
| `author` | Author name, or several names separated as in the fixture |
| `series` | Series name, or empty |
| `series_no` | Series number, or empty |
| `format` | One or more formats, separated by `;` (for example `kindle` or `audible;kindle`) |
| `sources` | Where the row came from, separated by `;` |
| `status` | `read`, `reading`, `dnf`, `want`, or `owned-unread` |
| `rating` | 1 to 5, or empty if unrated |
| `date_started` | `YYYY-MM-DD`, or empty |
| `date_finished` | `YYYY-MM-DD`, or empty |
| `narrator` | Narrator name, or empty |
| `tags` | Semicolon-separated tag slugs, or empty |
| `notes` | Free text, or empty |
| `audible_status` | Optional source status |
| `kindle_status` | Optional source status |
| `work_id` | Stable work id, or empty so the bake can derive one |

Optional files beside `books.csv` are read when present: `recommendations.csv`, `status_events.csv`, `tag_overrides.csv`, and `work_id_aliases.csv`.

Hand-checked series, author, and work tag rules can go in `data/tag-overrides.csv`. The public starter file contains only the header row.

The bake writes `public/library.json`. That file is generated and gitignored.

## Controls

| Input | Does |
| --- | --- |
| `1` / `2` / `3`, or the panel buttons | Booth, orbit, walk |
| Drag | Look around (booth, walk) or orbit the booth (orbit) |
| `A` `D` / left, right (booth) | Turn on the spot |
| `W A S D` / arrows, `Shift` to run (walk) | Walk |
| Hover a book | Title in the panel; the book and its shelf caption glow |
| Click a book | Pull it off the shelf and open its card |
| Double-click a book | Dolly down and stand in front of its shelf |
| `Enter` (walk) | Pull the book under the center reticle |
| `Esc`, click again, or **Put back** | Put the book back |
| `S` in booth or orbit, or the Scan button | Sweep the scan beam across unread `want` and `owned-unread` books. In walk, `S` walks backward |

Tower and Radial change the floor geometry. Tags, Rating, Year, Narrator, Format, and Status regroup the plane. Tag toggles and the Query box filter who stands in a district. The Year lens adds a time slider, and the Anchor picker (or the book card's **Find near**, **Series**, and **Author** buttons) gathers related works into the Near district. The inspect panel shows the current book, counts, and layout. `prefers-reduced-motion` and the panel Motion control turn dollies and pulls into cuts, and the Sound control mutes or unmutes audio chirps.

## Tests

```bash
npm test
```

## License

MIT. See [LICENSE](LICENSE). Third-party notices are in [LICENSES.md](LICENSES.md).
