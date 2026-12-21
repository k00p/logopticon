// Wikidata SPARQL: exact English title and author labels, returning genre (P136) labels.
// The query avoids the label service and type paths, which timed out on the public endpoint.
// Public service, identified by User-Agent; see LICENSES.md for the terms we checked.

import { firstAuthor, lookupTitle } from './lookup-title.js';

const ENDPOINT = 'https://query.wikidata.org/sparql';
const ENTITY_PREFIX = 'http://www.wikidata.org/entity/';

const literal = (text) => JSON.stringify(text);

export function wikidataQueryUrl(book) {
  const query = `SELECT ?item ?genreLabel WHERE {
  ?item rdfs:label ${literal(lookupTitle(book.title))}@en ;
        wdt:P50 ?author ;
        wdt:P136 ?genre .
  ?author rdfs:label ${literal(firstAuthor(book.author))}@en .
  ?genre rdfs:label ?genreLabel .
  FILTER(LANG(?genreLabel) = "en")
} LIMIT 20`;
  const url = new URL(ENDPOINT);
  url.searchParams.set('format', 'json');
  url.searchParams.set('query', query);
  return url.toString();
}

// Returns { id, genres } for the first item in the answer, else null.
export function parseWikidataGenres(json) {
  const rows = json?.results?.bindings ?? [];
  if (rows.length === 0) return null;
  const id = rows[0].item.value.replace(ENTITY_PREFIX, '');
  const genres = rows
    .filter((row) => row.item.value.replace(ENTITY_PREFIX, '') === id)
    .map((row) => row.genreLabel.value.toLowerCase());
  return { id, genres: [...new Set(genres)] };
}
