// Checks a physical book before it is queued (phase E1). The sheet shows its
// own message instead of the browser's validation bubble, so the wording and
// look match the rest of the panel.

export const REQUIRED_PHYSICAL_FIELDS = Object.freeze([
  ['title', 'title'],
  ['author', 'author'],
]);

// values: { title, author, ... } as typed. Returns the keys of required fields left blank, in form order.
export function missingPhysicalFields(values) {
  return REQUIRED_PHYSICAL_FIELDS.filter(([key]) => !(values[key] ?? '').trim()).map(([key]) => key);
}

// keys: from missingPhysicalFields. Returns one plain sentence, or '' when nothing is missing.
export function describeMissingFields(keys) {
  const names = REQUIRED_PHYSICAL_FIELDS.filter(([key]) => keys.includes(key)).map(([, name]) => name);
  if (!names.length) return '';
  return `Fill in the ${names.join(' and ')} to queue this book.`;
}
