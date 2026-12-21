// Tags a whole library: authored tags per book, derived format tags, then the summary.

import { assignTags } from './assign-tags.js';
import { deriveFormatTags } from './derive-format-tags.js';
import { summarizeTags } from './summarize-tags.js';

// context: { vocabulary, rules?, keywords?, subjectMap?, evidenceFor(book), tagOverrides? }
// tagOverrides (tags/tag-overrides.js) applies John's edits last, so they win over every source.
export function tagBooks(books, context) {
  const formatTags = deriveFormatTags(books);
  return books.map((book, index) => {
    const { tags, catalogIds } = assignTags(book, { ...context, evidence: context.evidenceFor(book) });
    const edited = context.tagOverrides ? context.tagOverrides.apply(book.workId, tags) : tags;
    const allTags = [...edited, ...formatTags[index]];
    return { tags: allTags, catalogIds, ...summarizeTags(allTags, context.vocabulary) };
  });
}
