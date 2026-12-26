// Draft and committed query text (LOG-UI-006). Enter commits the draft.
// Esc clears both the draft and the committed query.

export function createQuerySession() {
  let draft = '';
  let committed = '';
  return {
    get draft() {
      return draft;
    },
    get committed() {
      return committed;
    },
    type(text) {
      draft = String(text ?? '');
    },
    commit() {
      committed = draft;
      return committed;
    },
    clear() {
      draft = '';
      committed = '';
    },
  };
}

export function queryKeyAction(code) {
  if (code === 'Enter') return 'commit';
  if (code === 'Escape') return 'clear';
  return undefined;
}
