// The tag toggles (phase L2). Genre families show first; every other group
// opens on demand in a <details> disclosure. A toggled chip takes its
// district's tint and its toggle order. Avoid and penalty chips are dimmed,
// and chips with no books cannot be toggled.

import { districtTintAt, toCssHex } from '../palette.js';

const PICKER_HINT = 'Toggle a tag to raise its shelves. A book that carries two toggled tags goes to the first one and wears a small diamond.';
const DIMMED_TITLE = 'A tone you tend to dislike: ranks lower in discovery';

// groups: chipGroupsOf() from tags/tag-chips.js.
export function createTagPicker(root, { groups, onToggle, onClear, onOpenChange }) {
  root.innerHTML = `
    <header class="tag-picker-head">
      <h2 id="tag-picker-title">Tags</h2>
      <button type="button" class="tag-picker-clear">Clear</button>
      <button type="button" class="tag-picker-close" aria-label="Close tags">×</button>
    </header>
    <p class="tag-picker-hint">${PICKER_HINT}</p>`;
  root.setAttribute('aria-labelledby', 'tag-picker-title');
  const chips = new Map();
  for (const group of groups) root.append(groupElement(group, chips, onToggle));
  const setOpen = (isOpen) => {
    root.hidden = !isOpen;
    document.body.dataset.tagPicker = isOpen ? 'open' : 'closed';
    onOpenChange();
  };
  root.querySelector('.tag-picker-clear').addEventListener('click', onClear);
  root.querySelector('.tag-picker-close').addEventListener('click', () => setOpen(false));
  root.hidden = true;
  document.body.dataset.tagPicker = 'closed';
  return {
    get isOpen() {
      return !root.hidden;
    },
    setOpen,
    showActive(activeTags) {
      for (const [slug, button] of chips) {
        const order = activeTags.indexOf(slug);
        const isActive = order >= 0;
        button.setAttribute('aria-pressed', String(isActive));
        button.style.setProperty('--chip-tint', isActive ? toCssHex(districtTintAt(order)) : '');
        button.querySelector('.chip-order').textContent = isActive ? String(order + 1) : '';
      }
    },
  };
}

function groupElement(group, chips, onToggle) {
  const list = document.createElement('div');
  list.className = 'tag-chips';
  for (const chip of group.chips) {
    const button = chipButton(chip, onToggle);
    chips.set(chip.slug, button);
    list.append(button);
  }
  if (group.isFirst) {
    const section = document.createElement('section');
    section.className = 'tag-group';
    section.innerHTML = `<h3>${group.name}</h3>`;
    section.append(list);
    return section;
  }
  const details = document.createElement('details');
  details.className = 'tag-group';
  details.innerHTML = `<summary>${group.name}</summary>`;
  details.append(list);
  return details;
}

function chipButton(chip, onToggle) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'tag-chip';
  button.classList.toggle('is-dimmed', chip.isDimmed);
  button.disabled = chip.isEmpty;
  button.setAttribute('aria-pressed', 'false');
  if (chip.isDimmed) button.title = DIMMED_TITLE;
  const order = document.createElement('span');
  order.className = 'chip-order';
  const count = document.createElement('span');
  count.className = 'chip-count';
  count.textContent = String(chip.count);
  button.append(order, chip.name, count);
  button.addEventListener('click', () => onToggle(chip.slug));
  return button;
}
