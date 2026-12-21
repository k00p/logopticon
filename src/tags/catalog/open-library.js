// Open Library search: one request per book gives its work ID and subjects.
// Public API, identified by User-Agent; see LICENSES.md for the terms we checked.

import { authorsOf, normalizeName } from '../normalize.js';
import { firstAuthor, lookupTitle } from './lookup-title.js';

const SEARCH_URL = 'https://openlibrary.org/search.json';
const FIELDS = 'key,title,author_name,subject';
const RESULT_LIMIT = 5;
const MAX_SUBJECTS = 100;

export function openLibrarySearchUrl(book) {
  const url = new URL(SEARCH_URL);
  url.searchParams.set('title', lookupTitle(book.title));
  url.searchParams.set('author', firstAuthor(book.author));
  url.searchParams.set('fields', FIELDS);
  url.searchParams.set('limit', String(RESULT_LIMIT));
  return url.toString();
}

// Returns { id, subjects } for the first result that matches title and author, else null.
export function parseOpenLibrarySearch(json, book) {
  const wantedTitle = normalizeName(lookupTitle(book.title));
  const wantedAuthors = new Set(authorsOf(book));
  const match = (json?.docs ?? []).find((doc) =>
    normalizeName(lookupTitle(doc.title ?? '')) === wantedTitle
    && (doc.author_name ?? []).some((name) => wantedAuthors.has(normalizeName(name))));
  if (!match) return null;
  const subjects = [...new Set((match.subject ?? []).map((subject) => subject.toLowerCase()))].slice(0, MAX_SUBJECTS);
  return { id: match.key, subjects };
}
