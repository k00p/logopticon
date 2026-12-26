// Five v1 lenses (LOG-LAYOUT-010): rating, year, narrator, format and status.
// A lens is a grouping of the library into honest districts. Missing data
// gets its own district. A work with more than one format stands in Multi.
// This module is pure: it names buckets and never places shelves.

import { CANDIDATE_STATUS } from '../library/candidate-pool.js';

export const LENSES = Object.freeze({
  tags: 'tags',
  rating: 'rating',
  year: 'year',
  narrator: 'narrator',
  format: 'format',
  status: 'status',
});

export const STARTING_LENS = LENSES.tags;

export const LENS_LABELS = Object.freeze({
  [LENSES.tags]: 'Tags',
  [LENSES.rating]: 'Rating',
  [LENSES.year]: 'Year',
  [LENSES.narrator]: 'Narrator',
  [LENSES.format]: 'Format',
  [LENSES.status]: 'Status',
});

export const LAYOUT_LENSES = Object.freeze([
  LENSES.rating, LENSES.year, LENSES.narrator, LENSES.format, LENSES.status,
]);

export const UNRATED_DISTRICT = 'unrated';
export const UNDATED_DISTRICT = 'undated';
export const NO_NARRATOR_DISTRICT = 'no-narrator';
export const OTHER_NARRATORS_DISTRICT = 'other-narrators';
export const MULTI_FORMAT_DISTRICT = 'multi';
export const NO_FORMAT_DISTRICT = 'no-format';

// Named narrators beyond this count share one Other narrators district.
export const TOP_NARRATOR_COUNT = 8;

const STATUS_LABELS = Object.freeze({
  read: 'Read',
  reading: 'Reading',
  want: 'Want',
  'owned-unread': 'Owned unread',
  dnf: 'Did not finish',
  [CANDIDATE_STATUS]: 'Candidate',
});

const FORMAT_ORDER = Object.freeze(['audiobook', 'kindle', 'print']);
const FORMAT_LABELS = Object.freeze({
  audiobook: 'Audiobook',
  kindle: 'Kindle',
  print: 'Print',
});

const STATUS_ORDER = Object.freeze(['read', 'reading', 'want', 'owned-unread', 'dnf', CANDIDATE_STATUS]);

export function isLens(value) {
  return Object.values(LENSES).includes(value);
}

export function isLayoutLens(lens) {
  return LAYOUT_LENSES.includes(lens);
}

export function lensLabel(lens) {
  const label = LENS_LABELS[lens];
  if (!label) throw new Error(`Unknown lens "${lens}"`);
  return label;
}

// Districts for one lens, in paint order. Empty buckets stay out, except that
// a missing-data district appears whenever the library has such a work.
export function districtsOf(lens, books) {
  if (lens === LENSES.tags) return [];
  return lensCatalog(lens, books).districts;
}

export function districtIdOf(lens, book, books) {
  if (lens === LENSES.tags) throw new Error('The Tags lens does not bucket by a field');
  return lensCatalog(lens, books).idOf(book);
}

// One catalog per lens and library, so a layout can bucket every book without
// rebuilding the district list.
export function lensCatalog(lens, books) {
  if (!isLayoutLens(lens)) throw new Error(`Unknown lens "${lens}"`);
  return catalogOf(lens, books);
}

function catalogOf(lens, books) {
  switch (lens) {
    case LENSES.rating:
      return ratingCatalog(books);
    case LENSES.year:
      return yearCatalog(books);
    case LENSES.narrator:
      return narratorCatalog(books);
    case LENSES.format:
      return formatCatalog(books);
    case LENSES.status:
      return statusCatalog(books);
    default:
      throw new Error(`Unknown lens "${lens}"`);
  }
}

function ratingCatalog(books) {
  const present = new Set(books.map((book) => ratingKey(book)));
  const districts = [];
  for (let stars = 5; stars >= 1; stars -= 1) {
    const id = `rating-${stars}`;
    if (present.has(id)) districts.push({ id, name: stars === 1 ? '1 star' : `${stars} stars` });
  }
  if (present.has(UNRATED_DISTRICT)) districts.push({ id: UNRATED_DISTRICT, name: 'Unrated' });
  return { districts, idOf: (book) => ratingKey(book) };
}

function ratingKey(book) {
  const rating = Number(book.rating);
  return Number.isInteger(rating) && rating >= 1 && rating <= 5 ? `rating-${rating}` : UNRATED_DISTRICT;
}

function yearCatalog(books) {
  const years = [...new Set(books.map(finishYearOf).filter((year) => year !== undefined))].sort((a, b) => b - a);
  const districts = years.map((year) => ({ id: `year-${year}`, name: String(year) }));
  if (books.some((book) => finishYearOf(book) === undefined)) {
    districts.push({ id: UNDATED_DISTRICT, name: 'Undated' });
  }
  return {
    districts,
    idOf: (book) => {
      const year = finishYearOf(book);
      return year === undefined ? UNDATED_DISTRICT : `year-${year}`;
    },
  };
}

export function finishYearOf(book) {
  const match = String(book.dateFinished ?? '').trim().match(/^(\d{4})/);
  return match ? Number(match[1]) : undefined;
}

function narratorCatalog(books) {
  const counts = new Map();
  for (const book of books) {
    const name = narratorNameOf(book);
    if (!name) continue;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const top = ranked.slice(0, TOP_NARRATOR_COUNT);
  const topNames = new Set(top.map(([name]) => name));
  const ids = narratorIdsFor([...topNames]);
  const districts = top.map(([name]) => ({ id: ids.get(name), name }));
  if (ranked.length > TOP_NARRATOR_COUNT) {
    districts.push({ id: OTHER_NARRATORS_DISTRICT, name: 'Other narrators' });
  }
  if (books.some((book) => !narratorNameOf(book))) {
    districts.push({ id: NO_NARRATOR_DISTRICT, name: 'No narrator' });
  }
  return {
    districts,
    idOf: (book) => {
      const name = narratorNameOf(book);
      if (!name) return NO_NARRATOR_DISTRICT;
      return topNames.has(name) ? ids.get(name) : OTHER_NARRATORS_DISTRICT;
    },
  };
}

function narratorNameOf(book) {
  return String(book.narrator ?? '').trim();
}

function narratorSlug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unnamed';
}

// Distinct narrator names can normalize to the same slug. Keep each name on
// its own district by adding a short hash when that happens.
function narratorIdsFor(names) {
  const slugCounts = new Map();
  for (const name of names) {
    const slug = narratorSlug(name);
    slugCounts.set(slug, (slugCounts.get(slug) ?? 0) + 1);
  }
  const ids = new Map();
  for (const name of names) {
    const slug = narratorSlug(name);
    ids.set(name, slugCounts.get(slug) > 1 ? `narrator-${slug}-${shortHash(name)}` : `narrator-${slug}`);
  }
  return ids;
}

function shortHash(value) {
  let hash = 2166136261;
  for (const char of value) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function formatCatalog(books) {
  const keys = new Set(books.map(formatKeyOf));
  const named = [...keys].filter((key) => key !== MULTI_FORMAT_DISTRICT && key !== NO_FORMAT_DISTRICT);
  const ordered = [
    ...FORMAT_ORDER.filter((key) => named.includes(key)),
    ...named.filter((key) => !FORMAT_ORDER.includes(key)).sort((a, b) => a.localeCompare(b)),
  ];
  const districts = ordered.map((key) => ({ id: formatDistrictId(key), name: FORMAT_LABELS[key] ?? titleCase(key) }));
  if (keys.has(MULTI_FORMAT_DISTRICT)) districts.push({ id: MULTI_FORMAT_DISTRICT, name: 'Multi' });
  if (keys.has(NO_FORMAT_DISTRICT)) districts.push({ id: NO_FORMAT_DISTRICT, name: 'No format' });
  return { districts, idOf: (book) => formatDistrictId(formatKeyOf(book)) };
}

function formatDistrictId(key) {
  if (key === MULTI_FORMAT_DISTRICT || key === NO_FORMAT_DISTRICT) return key;
  return `format-${key}`;
}

function formatKeyOf(book) {
  const formats = [...new Set((book.formats ?? []).map(normalizeFormat).filter(Boolean))];
  if (formats.length === 0) return NO_FORMAT_DISTRICT;
  if (formats.length > 1) return MULTI_FORMAT_DISTRICT;
  return formats[0];
}

function normalizeFormat(format) {
  const lower = String(format).trim().toLowerCase();
  if (!lower) return '';
  if (lower.includes('audible') || lower.includes('audio')) return 'audiobook';
  if (lower.includes('kindle')) return 'kindle';
  if (lower.includes('print')) return 'print';
  return lower.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function statusCatalog(books) {
  const present = new Set(books.map((book) => book.status));
  const districts = STATUS_ORDER.filter((status) => present.has(status)).map((status) => ({
    id: `status-${status}`,
    name: STATUS_LABELS[status] ?? titleCase(status),
  }));
  for (const status of present) {
    if (!STATUS_ORDER.includes(status)) {
      districts.push({ id: `status-${status}`, name: titleCase(status) });
    }
  }
  return {
    districts,
    idOf: (book) => `status-${book.status}`,
  };
}

function titleCase(value) {
  return String(value).replace(/[-_]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}
