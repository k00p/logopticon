// The reading log's work id, worked out from a books.csv row (phase E1).
// A reading log repository may write a work_id column into books.csv,
// but a books.csv from before that change has none. The bake then derives the
// same id here, so status and tag edits can name every work today.
// The golden file test/fixtures/work-ids.csv keeps the derived ids in step.

const WORK_ID_SEPARATOR = '|';
const EN_DASH = '\u2013';
const EM_DASH = '\u2014';
const WORD_NUMBERS = Object.freeze({
  one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', eleven: '11', twelve: '12',
  first: '1', second: '2', third: '3', fourth: '4', fifth: '5', sixth: '6', seventh: '7', eighth: '8', ninth: '9', tenth: '10',
});
const ROMAN_VOLUMES = Object.freeze({ i: '1', ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9', x: '10' });
const NAME_SUFFIXES = new Set(['jr', 'sr', 'ii', 'iii', 'iv']);

const SERIES_HASH = /^(?<title>.*?)\s*\(\s*(?<series>.+?)\s*,?\s*#\s*(?<num>[\d.]+)\s*\)\s*$/;
const SERIES_BOOK_PAREN = /^(?<title>.*?)\s*\(\s*(?<series>.+?)\s+Book\s+#?(?<num>[\d.]+|[A-Za-z]+)\s*\)\s*$/i;
const SERIES_VOLUME = /^(?<title>.*?)\s*\(\s*(?<series>.+?)\)\s*\(\s*(?:Volume|Vol\.?)\s*(?<num>[\d.]+)\s*\)\s*$/i;
const SERIES_COMMA_BOOK = /^(?<series>[^:]+),\s*Book\s*#?\s*(?<num>[\d.]+|[A-Za-z]+)\s*$/i;
const GENERIC_SUBTITLE = new RegExp(
  '^((an?\\s+)?(litrpg|progression|dystopian|sci[-\\s]?fi|science fiction|fantasy|xianxia|cultivation|adventure|epic|harem|'
  + 'slice of life|humorous|urban|op(\\s+mc)?|omnibus|complete series|box set|audio|novel|deck-?\\s*building|cyberpunk|system|'
  + 'apocalypse|regression|cozy\\b.*)\\b.*)$',
  'i',
);
const SERIES_OR_OMNIBUS_TAIL = /^(?:the\s+)?(?:series|omnibus)$/i;
const VOLUME_IN_PARENS = /\((?:book|volume|vol\.?)\s*#?\s*(\d+(?:\s*[-\u2013]\s*\d+)?|[A-Za-z]+)\)\s*$/i;
const BOOK_OR_ARC_TAIL = /(?:,|:)\s*(?:(?:book|arc)\s+(?<word>[A-Za-z]+)|(?:book|arc)\s*#?\s*(?<num>\d+(?:\s*[-\u2013]\s*\d+)?))(?:\s+of\s+(?<of>.+))?$/i;
const SERIES_BOOK_TAIL = /:\s*(?<ser>.+?)\s+book\s*#?\s*(?<num>\d+)\s*$/i;
const BOOK_RANGE = /^books?\s*#?\s*\d+(\s*[-\u2013]\s*\d+)?$/i;

// row: a books.csv row with title, author, series and series_no.
export function workIdOf(row) {
  const { short, number } = parseTitle(row.title ?? '', row.series ?? '', row.series_no ?? '');
  return [idTitle(normKey(short), number), normalizeAuthor(row.author ?? ''), number].join(WORK_ID_SEPARATOR);
}

function idTitle(title, number) {
  const words = title.replace(/^(the|a|an) /, '').split(/\s+/).filter(Boolean);
  const last = words.at(-1);
  if (number && words.length > 1 && (number === last || number === ROMAN_VOLUMES[last])) words.pop();
  return words.join(' ');
}

function parseTitle(title, series, seriesNo) {
  let { short, series: parsedSeries, number: parsedNo } = parseSeries(title);
  short = stripGenericTails(short);
  let match = short.match(VOLUME_IN_PARENS);
  if (match) {
    short = cleanSpaces(short.slice(0, match.index));
    parsedNo ||= wordOrDigit(match[1]);
  }
  match = short.match(BOOK_OR_ARC_TAIL);
  if (match) {
    short = cleanSpaces(short.slice(0, match.index));
    parsedNo ||= wordOrDigit(match.groups.word || match.groups.num);
    if (match.groups.of && !parsedSeries) parsedSeries = cleanSpaces(match.groups.of);
  }
  match = short.match(SERIES_BOOK_TAIL);
  if (match) {
    short = cleanSpaces(short.slice(0, match.index));
    parsedSeries ||= cleanSpaces(match.groups.ser);
    parsedNo ||= match.groups.num;
  }
  short = stripGenericTails(short);
  parsedSeries = cleanSpaces(trimTrailing(series || parsedSeries));
  if (short.includes(':') && parsedSeries) {
    const [head, tail] = splitLast(short);
    if (normKey(tail) === normKey(parsedSeries) || normKey(tail) === normKey(head)) short = cleanSpaces(head);
  }
  const number = normalizeSeriesNo(seriesNo || parsedNo) || embeddedVolume(short);
  return { short, series: parsedSeries, number };
}

function parseSeries(title) {
  const raw = cleanSpaces(title);
  for (const pattern of [SERIES_HASH, SERIES_BOOK_PAREN, SERIES_VOLUME]) {
    const match = raw.match(pattern);
    if (match) {
      const short = cleanSpaces(match.groups.title);
      return { short: short || raw, series: trimTrailing(cleanSpaces(match.groups.series)), number: wordOrDigit(match.groups.num) };
    }
  }
  const match = raw.match(SERIES_COMMA_BOOK);
  if (match) {
    const series = cleanSpaces(match.groups.series);
    return { short: series, series, number: wordOrDigit(match.groups.num) };
  }
  return { short: raw, series: '', number: '' };
}

function stripGenericTails(short) {
  let rest = short;
  while (rest.includes(':')) {
    const [head, tail] = splitLast(rest);
    if (!isGenericSubtitle(tail) && !SERIES_OR_OMNIBUS_TAIL.test(tail)) break;
    rest = cleanSpaces(head);
  }
  return rest;
}

function isGenericSubtitle(text) {
  const compact = cleanSpaces(text);
  return !compact
    || GENERIC_SUBTITLE.test(compact)
    || /^(the\s+)?complete\s+(series|collection|trilogy|set)\b/i.test(compact)
    || BOOK_RANGE.test(compact);
}

function normalizeSeriesNo(value) {
  let text = casefold(cleanSpaces(value)).replaceAll(EN_DASH, '-').replaceAll(EM_DASH, '-');
  text = cleanSpaces(text.replace(/\b(book|arc|volume|vol\.?|#)\b/g, ' '));
  if (Object.hasOwn(WORD_NUMBERS, text)) return WORD_NUMBERS[text];
  const match = text.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
  if (match) return match[2] ? match[1] + '-' + match[2] : match[1];
  return text;
}

function wordOrDigit(value) {
  const text = cleanSpaces(value);
  if (!text) return '';
  return WORD_NUMBERS[casefold(text)] ?? normalizeSeriesNo(text);
}

function embeddedVolume(short) {
  const text = normKey(short);
  const named = text.match(/\b(?:arc|book|volume|vol)\s+(\d+)\b/);
  if (named) return named[1];
  const trailing = text.match(/\s+(\d+)$/);
  if (!trailing) return '';
  const number = trailing[1];
  const isYear = number.length === 4 && (number.startsWith('19') || number.startsWith('20'));
  return isYear ? '' : number;
}

function normalizeAuthor(author) {
  const names = authorNames(author);
  return names.length ? names[0].join(' ') : casefold(cleanSpaces(author));
}

function authorNames(author) {
  const people = foldAccents(author).split(/\baka\b/i).flatMap((chunk) => chunk.split(/\s*(?:,|;|&|\band\b)\s*/i));
  return people
    .map(cleanSpaces)
    .filter(Boolean)
    .map((person) => casefold(person).replace(/[^\p{L}\p{N}_\s]/gu, ' ').split(/\s+/).filter((token) => token && !NAME_SUFFIXES.has(token)))
    .filter((tokens) => tokens.length);
}

function normKey(text) {
  return cleanSpaces(casefold(foldAccents(text)).replace(/[^\p{L}\p{N}_\s]/gu, ' '));
}

function foldAccents(text) {
  return (text ?? '').normalize('NFKD').replace(/\p{M}/gu, '');
}

function casefold(text) {
  return text.toLowerCase().replaceAll('ß', 'ss');
}

function cleanSpaces(value) {
  return (value ?? '').trim().replace(/\s+/g, ' ');
}

function trimTrailing(text) {
  return text.replace(/[ ,;:-]+$/, '');
}

function splitLast(text) {
  const at = text.lastIndexOf(':');
  return [text.slice(0, at), text.slice(at + 1)];
}
