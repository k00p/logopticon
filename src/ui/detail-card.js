// LCARS detail card for a pulled book (§2.7). Built with textContent only, so
// titles and notes from the CSV are never parsed as HTML.

import { DOUBLE_TAP_MILLISECONDS } from '../input/touch-gestures.js';
import { UNRATED } from '../library/book.js';

const STATUS_LABELS = Object.freeze({
  read: 'Read',
  reading: 'Started',
  dnf: 'Did not finish',
  want: 'Want to read',
  'owned-unread': 'Owned, unread',
  candidate: 'Candidate, not in your log yet',
});
// plus_included is a snapshot from the day the book was recommended, never a live price.
const PLUS_LABELS = Object.freeze({
  yes: (on) => `Included with Plus on ${on}`,
  sale: (on) => `Time-limited sale on ${on}, may have ended`,
  no: (on) => `Cost a credit on ${on}`,
});
const AUDIBLE_LINK = /^https:\/\/www\.audible\.com\//;

// describeTags(book) returns { tags, mix, catalogIds, nearness? } text lines for the book's baked tags.
// onFindNear(book) makes the book the anchor for discovery (phase D1); onEdit(book) opens its edits (phase E1).
export function createDetailCard(root, { onClose, onFindNear, onEdit, describeTags }) {
  root.hidden = true;
  let armTimer;
  // On small screens the card can cover the book just tapped. Until a double tap
  // could no longer happen, taps pass through to the plane (see `data-arming`).
  const armAfterDoubleTapWindow = () => {
    root.dataset.arming = '';
    clearTimeout(armTimer);
    armTimer = setTimeout(() => delete root.dataset.arming, DOUBLE_TAP_MILLISECONDS);
  };
  return {
    // Tints the card title with the selection glow; no color restores it.
    glowTitle(cssColor) {
      const title = root.querySelector('.card-title');
      if (!title) return;
      title.style.color = cssColor ?? '';
      title.style.textShadow = cssColor ? `0 0 10px ${cssColor}` : '';
    },
    show(book) {
      root.replaceChildren(header(book, { onClose, onFindNear, onEdit }), fields(book, describeTags(book)));
      armAfterDoubleTapWindow();
      root.hidden = false;
    },
    hide() {
      root.hidden = true;
    },
  };
}

function header(book, { onClose, onFindNear, onEdit }) {
  const bar = element('div', 'card-bar');
  const title = element('h2', 'card-title', book.title);
  const findNear = button('card-find-near', 'Find near', () => onFindNear(book));
  const edit = button('card-find-near card-edit', 'Edit', () => onEdit(book));
  bar.append(title, findNear, edit, button('card-close', 'Put back', onClose));
  return bar;
}

function button(className, text, onClick) {
  const node = element('button', className, text);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

function fields(book, described) {
  const pick = book.recommendation;
  const isCandidate = book.status === 'candidate';
  const rows = [
    ['Why', isCandidate ? pick.why : ''],
    ['Plus', isCandidate ? PLUS_LABELS[pick.plusIncluded]?.(pick.round) ?? '' : ''],
    ['Audible', isCandidate && AUDIBLE_LINK.test(pick.url) ? { href: pick.url, text: pick.asin ? `ASIN ${pick.asin}` : 'Open on Audible' } : ''],
    ['Picked by', pick?.source ?? ''],
    ['Recommendation', pick && !isCandidate ? `${pick.verdict}${pick.verdictOn ? ` on ${pick.verdictOn}` : ''}: ${pick.why}` : ''],
    ['Author', book.author],
    ['Series', book.series && `${book.series}${book.seriesNumber ? ` #${book.seriesNumber}` : ''}`],
    ['Status', STATUS_LABELS[book.status]],
    ['Rating', book.rating === UNRATED ? '' : '★'.repeat(book.rating) + '☆'.repeat(5 - book.rating)],
    ['Narrator', book.narrator],
    ['Format', book.formats.join(', ')],
    ['Finished', book.dateFinished],
    ['Status history', (book.statusHistory ?? []).map((event) => `${STATUS_LABELS[event.status] ?? event.status} on ${event.date}${event.note ? ` (${event.note})` : ''}`).join('; ')],
    ['Started', book.dateStarted],
    ['Audible', book.audibleStatus],
    ['Kindle', book.kindleStatus],
    ['Nearness', described.nearness],
    ['Tags', described.tags],
    ['Genre mix', described.mix],
    ['Catalog IDs', described.catalogIds],
    ['Log tags', book.tags.join(', ')],
    ['Notes', book.notes],
    ['Sources', book.sources.join(', ')],
  ].filter(([, value]) => value);
  const list = element('dl', 'card-fields');
  for (const [label, value] of rows) list.append(element('dt', '', label), valueElement(value));
  return list;
}

// A value is text, or { href, text } for a link that opens in a new tab.
function valueElement(value) {
  if (typeof value === 'string') return element('dd', '', value);
  const link = element('a', 'card-link', value.text);
  link.href = value.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const cell = element('dd');
  cell.append(link);
  return cell;
}

function element(tag, className, text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = text;
  return node;
}
