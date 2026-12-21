# Play fixture

`books.csv` is an invented library of 108 works for playing Logopticon without a personal reading log. No title or author in it is real. Most rows carry a `work_id`, so the edit sheet's status and tag controls can be reached. Two rows (the fifth and sixth) leave it blank, as a books.csv from before a work_id column does; the bake works their ids out (docs/decisions/2026-12-14-work-id.md).

Bake and serve it:

~~~bash
npm run bake -- --books test/fixtures/play/books.csv
npm run build && npm run preview
~~~

The bake writes `public/library.json`, which git ignores. Point `BOOKS_CSV` at your own reading log when you want to bake a personal library.
