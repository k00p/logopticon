// Format and length tags, computed from books.csv columns. Nothing is authored.

const LONG_SERIES_MIN_ENTRIES = 8;
const RANGE_PATTERN = /\bbooks?\s+\d+\s*[-–]\s*\d+|^\s*\d+\s*[-–]\s*\d+\s*$/i;

const derived = (slug) => ({ slug, source: 'derived', confidence: 'high' });

export function deriveFormatTags(books) {
  const entriesBySeries = new Map();
  for (const book of books) {
    if (book.series) entriesBySeries.set(book.series, (entriesBySeries.get(book.series) ?? 0) + 1);
  }
  return books.map((book) => {
    const slugs = [];
    const hasFormat = (word) => book.formats.some((format) => format.toLowerCase().includes(word));
    if (hasFormat('audible')) slugs.push('audiobook');
    if (hasFormat('kindle')) slugs.push('kindle');
    if (hasFormat('print')) slugs.push('print');
    if (RANGE_PATTERN.test(book.title) || RANGE_PATTERN.test(book.seriesNumber)) slugs.push('omnibus');
    if (!book.series) slugs.push('standalone');
    if ((entriesBySeries.get(book.series) ?? 0) >= LONG_SERIES_MIN_ENTRIES) slugs.push('long-series');
    return slugs.map(derived);
  });
}
