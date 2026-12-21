// The part of a title worth sending to a catalog: no subtitle, no brackets.

export function lookupTitle(title) {
  return title
    .replace(/\s*[([].*$/, '')
    .replace(/\s*:.*$/, '')
    .trim();
}

export function firstAuthor(author) {
  return author.split(',')[0].trim();
}
