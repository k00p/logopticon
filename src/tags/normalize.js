// One way to compare names across books.csv, the rules file and catalog records.

// Lowercase, accent-free, letters and digits only, single spaces.
export function normalizeName(text) {
  return (text ?? '')
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const AUTHOR_SEPARATOR = /[,;]/;

export function authorsOf(book) {
  return book.author.split(AUTHOR_SEPARATOR).map(normalizeName).filter(Boolean);
}

export function workKey(title, author) {
  return `${normalizeName(title)}|${normalizeName(author)}`;
}
