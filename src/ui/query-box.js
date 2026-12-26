// The query box in the booth panel (LOG-UI-006). Typing updates the draft.
// Enter commits. Esc clears. Camera keys stay with the plane because the
// input is a typing target.

import { queryKeyAction } from '../query/query-session.js';

export function createQueryBox(root, { onDraft, onCommit, onClear }) {
  const input = root.querySelector('.lcars-query-input');
  const readout = root.querySelector('[data-query-readout]');
  if (!input || !readout) throw new Error('The query box needs an input and a readout');

  input.addEventListener('input', () => onDraft(input.value));
  input.addEventListener('keydown', (event) => {
    const action = queryKeyAction(event.code);
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    if (action === 'commit') onCommit(input.value);
    if (action === 'clear') {
      input.value = '';
      onClear();
    }
  });

  return {
    showDraft(text) {
      if (input.value !== text) input.value = text;
    },
    showReadout(text) {
      readout.textContent = text;
    },
    focus() {
      input.focus();
    },
  };
}
