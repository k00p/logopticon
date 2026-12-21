// Shared fixtures for the tag tests. Every title and author here is made up.
import { readFileSync } from 'node:fs';
import { toBook } from '../../src/library/book.js';
import { createVocabulary } from '../../src/tags/vocabulary.js';
import { parseRules } from '../../src/tags/rules.js';
import { parseKeywords } from '../../src/tags/keywords.js';
import { parseSubjectMap } from '../../src/tags/subject-map.js';

const read = (relative) => readFileSync(new URL(relative, import.meta.url), 'utf8');

export const vocabulary = createVocabulary(JSON.parse(read('../../data/tag-vocabulary.json')));
export const rules = parseRules(read('../fixtures/tags/rules.csv'), vocabulary);
export const keywords = parseKeywords(read('../fixtures/tags/keywords.csv'), vocabulary);
export const subjectMap = parseSubjectMap(read('../fixtures/tags/subject-map.csv'), vocabulary);

export function makeBook(fields = {}, id = 0) {
  return toBook({ title: 'Plain Title', author: 'Nobody Known', status: 'read', ...fields }, id);
}

export const slugsOf = (tagging) => tagging.tags.map((tag) => tag.slug).sort();
export const tagOf = (tagging, slug) => tagging.tags.find((tag) => tag.slug === slug);
