// Series and author anchors (LOG-DISC-005). A series or an author is a set of
// books. Nearness uses one profile built from the strongest copy of each tag
// those books carry, so the slider still scores one number per other book.
// Membership uses the stored series name, and each comma-separated author.

import { seriesOrderOf } from '../library/book.js';
import { compareForShelving } from '../layout/shelf-groups.js';

export const ANCHOR_KINDS = Object.freeze({
  book: 'book', series: 'series', author: 'author',
});

const CONFIDENCE_RANK = Object.freeze({ high: 3, medium: 2, low: 1 });

export function authorsOf(book) {
  return String(book.author ?? '').split(',').map((name) => name.trim()).filter(Boolean);
}

export function membersOfSeries(books, seriesName) {
  const name = String(seriesName ?? '').trim();
  if (!name) return [];
  return books
    .filter((book) => book.series === name)
    .sort((a, b) => seriesOrderOf(a) - seriesOrderOf(b) || a.title.localeCompare(b.title) || a.id - b.id);
}

export function membersOfAuthor(books, authorName) {
  const name = String(authorName ?? '').trim();
  if (!name) return [];
  return books.filter((book) => authorsOf(book).includes(name)).sort(compareForShelving);
}

export function anchorCatalogOf(books) {
  const series = uniqueSorted(books.map((book) => book.series).filter(Boolean));
  const authors = uniqueSorted(books.flatMap(authorsOf));
  return { series, authors };
}

export function matchingAnchors(catalog, query) {
  const needle = String(query ?? '').trim().toLowerCase();
  const matches = (name) => !needle || name.toLowerCase().includes(needle);
  return {
    series: catalog.series.filter(matches),
    authors: catalog.authors.filter(matches),
  };
}

// A stand-in book whose tags are the strongest copy of each slug in the set.
export function profileOf(members) {
  const strongest = new Map();
  for (const book of members) {
    for (const tag of book.tagging?.tags ?? []) {
      const previous = strongest.get(tag.slug);
      if (!previous || rankOf(tag) > rankOf(previous)) strongest.set(tag.slug, tag);
    }
  }
  return { id: -1, tagging: { tags: [...strongest.values()] } };
}

export function districtNameOf(anchor) {
  if (anchor.kind === ANCHOR_KINDS.series) return `Near series ${anchor.name}`;
  if (anchor.kind === ANCHOR_KINDS.author) return `Near author ${anchor.name}`;
  return `Near ${anchor.name}`;
}

export function panelLabelOf(anchor) {
  if (anchor.kind === ANCHOR_KINDS.series) return `Series: ${anchor.name}`;
  if (anchor.kind === ANCHOR_KINDS.author) return `Author: ${anchor.name}`;
  return anchor.name;
}

function uniqueSorted(names) {
  return [...new Set(names.map((name) => String(name).trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

function rankOf(tag) {
  return CONFIDENCE_RANK[tag.confidence] ?? CONFIDENCE_RANK.low;
}
