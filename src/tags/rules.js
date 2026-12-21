// Hand-checked rules from data/tag-overrides.csv: match a work, a series or an author.

import { readTable, splitSlugs } from './csv-table.js';
import { authorsOf, normalizeName, workKey } from './normalize.js';
import { requireTag } from './vocabulary.js';

export const RULE_TYPES = Object.freeze(['work', 'series', 'author']);
const DEFAULT_CONFIDENCE = Object.freeze({ work: 'high', series: 'high', author: 'medium' });
const CONFIDENCES = Object.freeze(['high', 'medium', 'low']);

export function parseRules(csvText, vocabulary) {
  const rows = readTable(csvText, ['match_type', 'match', 'tags'], 'tag-overrides.csv');
  const byType = Object.fromEntries(RULE_TYPES.map((type) => [type, new Map()]));
  rows.forEach((row, index) => {
    const where = `tag-overrides.csv row ${index + 2}`;
    const type = row.match_type.trim();
    if (!RULE_TYPES.includes(type)) throw new Error(`${where}: unknown match_type "${type}"`);
    const confidence = row.confidence?.trim() || DEFAULT_CONFIDENCE[type];
    if (!CONFIDENCES.includes(confidence)) throw new Error(`${where}: unknown confidence "${confidence}"`);
    const slugs = splitSlugs(row.tags).map((slug) => requireTag(vocabulary, slug, where));
    const key = type === 'work' ? workRuleKey(row.match, where) : normalizeName(row.match);
    const existing = byType[type].get(key) ?? [];
    byType[type].set(key, [...existing, ...slugs.map((slug) => ({ slug, confidence }))]);
  });
  return byType;
}

// Rule hits for one book, most specific first. Each hit is { slug, source, confidence }.
export function ruleHits(book, rules) {
  const hit = (type, entries = []) => entries.map(({ slug, confidence }) => ({ slug, source: `rule-${type}`, confidence }));
  return [
    ...hit('work', rules.work.get(workKey(book.title, book.author))),
    ...hit('series', book.series ? rules.series.get(normalizeName(book.series)) : []),
    ...authorsOf(book).flatMap((author) => hit('author', rules.author.get(author))),
  ];
}

// A work rule's match column reads "Title|Author".
function workRuleKey(match, where) {
  const [title, author, ...extra] = match.split('|');
  if (!title || !author || extra.length > 0) throw new Error(`${where}: a work rule needs "Title|Author", got "${match}"`);
  return workKey(title, author);
}
