// Reads the committed tag data files: the vocabulary and the three rule tables.

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { createVocabulary } from './vocabulary.js';
import { parseRules } from './rules.js';
import { parseKeywords } from './keywords.js';
import { parseSubjectMap } from './subject-map.js';

export const TAG_DATA_FILES = Object.freeze({
  vocabulary: 'tag-vocabulary.json',
  rules: 'tag-overrides.csv',
  keywords: 'tag-keywords.csv',
  subjectMap: 'tag-subject-map.csv',
});

export async function loadTagData(directory) {
  const read = (name) => readFile(path.join(directory, TAG_DATA_FILES[name]), 'utf8');
  const vocabulary = createVocabulary(JSON.parse(await read('vocabulary')));
  return {
    vocabulary,
    rules: parseRules(await read('rules'), vocabulary),
    keywords: parseKeywords(await read('keywords'), vocabulary),
    subjectMap: parseSubjectMap(await read('subjectMap'), vocabulary),
  };
}
