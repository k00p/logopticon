# Licenses in use

Checked 2026-12-04 (America/Los_Angeles) against each package's published `package.json` and license file.

| Component | Version | License | Use |
| --- | --- | --- | --- |
| three.js | 0.187.0 | MIT | 3D rendering, bloom, orbit controls |
| d3-hierarchy | 3.1.3 | ISC | Squarified treemap |
| d3-dsv | 3.0.2 | ISC | CSV parsing at bake time |
| Antonio (via @fontsource/antonio) | 5.3.0 | SIL Open Font License 1.1 | Condensed LCARS-style labels, bundled locally (no CDN) |
| Vite | 8.4.1 | MIT | Dev server and static build (dev only) |

The tag bake (phase T1) reads two outside catalogs, checked 2026-12-12 (America/Los_Angeles). Your own `books.csv` stays the only book list.
LCARS and the librarian orb are homages. No Star Trek or Halo fonts, sounds, models or names are used (vision §12.4).

| Source | Terms | How we use it |
| --- | --- | --- |
| Open Library search API | [Licensing page](https://openlibrary.org/developers/licensing): the Internet Archive asserts no new rights over the database. The [API page](https://openlibrary.org/developers/api) asks for an identifying User-Agent, caching, and no hundreds of single-book requests (use `search.json`). Identified clients get about 3 requests a second. | One `search.json` request per work that has no confident genre family, 2 requests a second at most, cached by Open Library work ID. Only subject labels are kept. |
| Wikidata SPARQL | [Licensing](https://www.wikidata.org/wiki/Wikidata:Licensing): structured data is CC0. The [query service manual](https://www.mediawiki.org/wiki/Wikidata_Query_Service/User_Manual) limits a client to 60 seconds of processing per 60 seconds and wants a good User-Agent. | One small exact-label query per work, 1 request per 1.5 seconds, cached by Wikidata item ID. Only genre labels are kept. |

Lookups send `Logopticon/0.1 (reading history visualizer; contact: <URL>)`. The contact defaults to this project's GitHub page, and `LOGOPTICON_CONTACT` overrides it. The lookup cache lives outside the repo (`../logopticon-cache`) and is never committed.

When enrichment grows to more sources (Library of Congress and others), record each source's terms and the date checked here before ingesting.
