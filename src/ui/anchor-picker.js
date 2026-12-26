// The series and author anchor picker (LOG-DISC-005). The list is built from
// the library. Typing filters it. Names are set with textContent, so CSV
// strings are never parsed as HTML.

import { matchingAnchors } from '../discovery/anchors.js';

const HINT = 'Pick a series or an author. Its books stand in Near, and the slider finds books like them.';

export function createAnchorPicker(root, { catalog, onPickSeries, onPickAuthor, onOpenChange }) {
  root.innerHTML = `
    <header class="tag-picker-head">
      <h2 id="anchor-picker-title">Anchor</h2>
      <button type="button" class="tag-picker-close" aria-label="Close anchor picker">×</button>
    </header>
    <p class="tag-picker-hint"></p>
    <label class="anchor-picker-filter">
      <span>Find</span>
      <input type="search" autocomplete="off" spellcheck="false" aria-label="Find a series or author">
    </label>
    <section class="anchor-picker-group">
      <h3>Series</h3>
      <div class="anchor-picker-list" data-anchor-series></div>
    </section>
    <section class="anchor-picker-group">
      <h3>Authors</h3>
      <div class="anchor-picker-list" data-anchor-authors></div>
    </section>`;
  root.setAttribute('aria-labelledby', 'anchor-picker-title');
  root.querySelector('.tag-picker-hint').textContent = HINT;
  const filter = root.querySelector('input');
  const seriesList = root.querySelector('[data-anchor-series]');
  const authorList = root.querySelector('[data-anchor-authors]');
  const setOpen = (isOpen) => {
    root.hidden = !isOpen;
    if (typeof document !== 'undefined') document.body.dataset.anchorPicker = isOpen ? 'open' : 'closed';
    onOpenChange();
    if (isOpen) filter.focus();
  };
  const fill = () => {
    const shown = matchingAnchors(catalog, filter.value);
    seriesList.replaceChildren(...shown.series.map((name) => pickButton(name, () => {
      onPickSeries(name);
      setOpen(false);
    })));
    authorList.replaceChildren(...shown.authors.map((name) => pickButton(name, () => {
      onPickAuthor(name);
      setOpen(false);
    })));
  };
  filter.addEventListener('input', fill);
  root.querySelector('.tag-picker-close').addEventListener('click', () => setOpen(false));
  root.hidden = true;
  if (typeof document !== 'undefined') document.body.dataset.anchorPicker = 'closed';
  fill();
  return {
    get isOpen() {
      return !root.hidden;
    },
    setOpen,
  };
}

function pickButton(name, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'anchor-pick';
  button.textContent = name;
  button.addEventListener('click', onClick);
  return button;
}
