// Groups books into the floor hierarchy:
//   library > genre > section > shelf group > books.
//
// The vision asks for genre > subgenre > series, but only 14 of the works carry
// any tag, so v0 cannot name genres honestly. Every book sits in one visible
// "Unclassified" genre. Inside it, prolific authors get their own shelf group
// and everyone else is shelved alphabetically by surname, like a real library.
// Shelf groups run A to Z and are cut into sections of roughly equal weight;
// each section becomes one wedge of the radial floor.

import { seriesOrderOf, shelvingSurnameOf } from '../library/book.js';
import { regionWeightOf } from './region-weight.js';

export const LIBRARY_ROOT = 'Library';
export const UNCLASSIFIED_GENRE = 'Unclassified';
export const PROLIFIC_AUTHOR_MIN_WORKS = 6;
export const SECTION_COUNT = 12;
export const GROUP_KINDS = Object.freeze({ author: 'author', surnameLetter: 'surname-letter' });

const NON_LETTER_SHELF = '#';

export function buildShelfTree(books) {
  const worksByAuthor = countBy(books, (book) => book.author);
  const groups = new Map();
  for (const book of books) {
    const key = groupKeyOf(book, worksByAuthor);
    if (!groups.has(key.id)) groups.set(key.id, { ...key, books: [] });
    groups.get(key.id).books.push(book);
  }
  const orderedGroups = [...groups.values()]
    .map((group) => ({ ...group, books: [...group.books].sort(compareForShelving) }))
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  const sections = cutIntoSections(orderedGroups);
  return { name: LIBRARY_ROOT, children: [{ name: UNCLASSIFIED_GENRE, children: sections }] };
}

function groupKeyOf(book, worksByAuthor) {
  if (worksByAuthor.get(book.author) >= PROLIFIC_AUTHOR_MIN_WORKS) {
    return {
      id: `author:${book.author}`, kind: GROUP_KINDS.author, name: book.author,
      sortKey: shelvingSurnameOf(book), shelfLetter: surnameLetterOf(book),
    };
  }
  const letter = surnameLetterOf(book);
  return { id: `letter:${letter}`, kind: GROUP_KINDS.surnameLetter, name: `Authors ${letter}`, sortKey: letter, shelfLetter: letter };
}

function surnameLetterOf(book) {
  const first = shelvingSurnameOf(book).charAt(0).toUpperCase();
  return /[A-Z]/.test(first) ? first : NON_LETTER_SHELF;
}

// Contiguous runs of groups, each carrying about an equal share of the total weight.
function cutIntoSections(orderedGroups) {
  const weights = orderedGroups.map((group) => regionWeightOf(group.books));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const sectionCount = Math.min(SECTION_COUNT, orderedGroups.length);
  const runs = [[]];
  let cumulative = 0;
  orderedGroups.forEach((group, index) => {
    runs.at(-1).push(group);
    cumulative += weights[index];
    const isLastGroup = index === orderedGroups.length - 1;
    if (!isLastGroup && runs.length < sectionCount && cumulative >= (total * runs.length) / sectionCount) runs.push([]);
  });
  return runs.map((children) => ({ name: sectionNameOf(children), children }));
}

function sectionNameOf(groups) {
  const first = groups[0].shelfLetter;
  const last = groups.at(-1).shelfLetter;
  return first === last ? first : `${first}–${last}`;
}

export function compareForShelving(a, b) {
  return (
    shelvingSurnameOf(a).localeCompare(shelvingSurnameOf(b)) ||
    a.author.localeCompare(b.author) ||
    a.series.localeCompare(b.series) ||
    seriesOrderOf(a) - seriesOrderOf(b) ||
    a.title.localeCompare(b.title)
  );
}

function countBy(items, keyOf) {
  const counts = new Map();
  for (const item of items) counts.set(keyOf(item), (counts.get(keyOf(item)) ?? 0) + 1);
  return counts;
}
