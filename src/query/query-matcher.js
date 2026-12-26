// Simple, explainable query matcher (LOG-UI-006).
// A query is a list of terms. "not" or "nothing" negates the next term.
// Each term is matched against tags, tone words, author, series, narrator
// and title text. The readout lists every term and never drops one silently.

export const QUERY_KINDS = Object.freeze({
  tag: 'tag',
  tone: 'tone',
  author: 'author',
  series: 'series',
  narrator: 'narrator',
  title: 'title',
  unknown: 'unknown',
});

const NEGATORS = new Set(['not', 'nothing']);
const KIND_LABELS = Object.freeze({
  [QUERY_KINDS.tag]: 'tag',
  [QUERY_KINDS.tone]: 'tone word',
  [QUERY_KINDS.author]: 'author',
  [QUERY_KINDS.series]: 'series',
  [QUERY_KINDS.narrator]: 'narrator',
  [QUERY_KINDS.title]: 'title',
});
const TONE_GROUP = 'tone';

function normalizeQueryText(value) {
  return String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

// catalog: { tags: [{ slug, name, group }], books }
export function createQueryCatalog(books, tagVocabulary = []) {
  return {
    books,
    tags: tagVocabulary.map(({ slug, name, group }) => ({ slug, name, group })),
  };
}

export function parseQuery(text) {
  const tokens = tokenize(text);
  const terms = [];
  let pendingNegator;
  for (const token of tokens) {
    const lower = token.text.toLowerCase();
    if (!token.quoted && NEGATORS.has(lower)) {
      if (pendingNegator) terms.push(danglingNegator(pendingNegator));
      pendingNegator = token.text;
      continue;
    }
    terms.push({
      raw: token.text,
      text: token.text,
      quoted: token.quoted,
      negated: Boolean(pendingNegator),
      danglingNegator: false,
    });
    pendingNegator = undefined;
  }
  if (pendingNegator) terms.push(danglingNegator(pendingNegator));
  return { text: String(text ?? ''), terms };
}

export function understandQuery(text, catalog) {
  const parsed = parseQuery(text);
  const terms = parsed.terms.map((term) => classifyTerm(term, catalog));
  return {
    text: parsed.text,
    terms,
    readout: readoutOf(terms),
    matchingIds: matchingIdsOf(catalog.books, terms, catalog),
  };
}

function bookMatchesTerms(book, terms, catalog) {
  return terms.every((term) => termMatchesBook(book, term, catalog));
}

export function readoutOf(terms) {
  if (terms.length === 0) return 'None';
  return `${terms.map(describeTerm).join('. ')}.`;
}

function danglingNegator(raw) {
  return {
    raw,
    text: raw,
    quoted: false,
    negated: false,
    danglingNegator: true,
  };
}

function classifyTerm(term, catalog) {
  if (term.danglingNegator) {
    return { ...term, kind: QUERY_KINDS.unknown, understood: false, label: term.raw };
  }
  const hit = firstHit(term.text, catalog);
  if (!hit) {
    return { ...term, kind: QUERY_KINDS.unknown, understood: false, label: term.raw };
  }
  return { ...term, kind: hit.kind, understood: true, label: hit.label };
}

function firstHit(text, catalog) {
  const needle = normalizeQueryText(text);
  if (!needle) return undefined;
  const tag = matchingTag(needle, catalog.tags, false);
  if (tag) return { kind: QUERY_KINDS.tag, label: tag.name || tag.slug };
  const tone = matchingTag(needle, catalog.tags, true);
  if (tone) return { kind: QUERY_KINDS.tone, label: tone.name || tone.slug };
  if (anyBookField(catalog.books, needle, (book) => book.author)) {
    return { kind: QUERY_KINDS.author, label: text };
  }
  if (anyBookField(catalog.books, needle, (book) => book.series)) {
    return { kind: QUERY_KINDS.series, label: text };
  }
  if (anyBookField(catalog.books, needle, (book) => book.narrator)) {
    return { kind: QUERY_KINDS.narrator, label: text };
  }
  if (anyBookField(catalog.books, needle, (book) => book.title)) {
    return { kind: QUERY_KINDS.title, label: text };
  }
  return undefined;
}

function matchingTag(needle, tags, toneOnly) {
  return tags.find((tag) => {
    const isTone = tag.group === TONE_GROUP;
    if (toneOnly !== isTone) return false;
    return fieldContains(tag.slug, needle) || fieldContains(tag.name, needle);
  });
}

function anyBookField(books, needle, fieldOf) {
  return books.some((book) => fieldContains(fieldOf(book), needle));
}

function termMatchesBook(book, term, catalog) {
  if (term.danglingNegator || !term.understood) return term.negated;
  const hit = bookHitsTerm(book, term.text, catalog);
  return term.negated ? !hit : hit;
}

function bookHitsTerm(book, text, catalog) {
  const needle = normalizeQueryText(text);
  if (!needle) return false;
  if (bookHasTag(book, needle, catalog.tags)) return true;
  return fieldContains(book.author, needle)
    || fieldContains(book.series, needle)
    || fieldContains(book.narrator, needle)
    || fieldContains(book.title, needle);
}

function bookHasTag(book, needle, tags) {
  const bySlug = new Map(tags.map((tag) => [tag.slug, tag]));
  return (book.tagging?.tags ?? []).some((entry) => {
    const tag = bySlug.get(entry.slug);
    return fieldContains(entry.slug, needle)
      || fieldContains(tag?.name, needle);
  });
}

function matchingIdsOf(books, terms, catalog) {
  if (terms.length === 0) return undefined;
  return new Set(books.filter((book) => bookMatchesTerms(book, terms, catalog)).map((book) => book.id));
}

function describeTerm(term) {
  if (!term.understood) return `Did not understand "${term.raw}"`;
  const kind = KIND_LABELS[term.kind] ?? term.kind;
  const phrase = `"${term.raw}" as ${kind} ${term.label}`;
  return term.negated ? `Understood not ${phrase}` : `Understood ${phrase}`;
}

function fieldContains(value, needle) {
  const haystack = normalizeQueryText(value);
  return Boolean(haystack) && haystack.includes(needle);
}

function tokenize(text) {
  const source = String(text ?? '');
  const tokens = [];
  const pattern = /"([^"]*)"|(\S+)/g;
  for (const match of source.matchAll(pattern)) {
    if (match[1] !== undefined) tokens.push({ text: match[1], quoted: true });
    else tokens.push({ text: match[2], quoted: false });
  }
  return tokens;
}
