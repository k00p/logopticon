// The edit sheet (phase E1). It queues edits to your reading log and
// exports them as CSV rows; it never writes to a remote host and holds no token.
// "This book" edits the pulled book's status and tags; "Add a physical book"
// queues a manual addition; "Queued" lists every edit with Copy, Download
// and Clear. Built with textContent and form controls only, so titles from
// the CSV are never parsed as HTML. Each queue change re-renders the sheet;
// open sections and keyboard focus are carried across the re-render.

import { CANDIDATE_STATUS } from '../library/candidate-pool.js';
import { describeMissingFields, missingPhysicalFields } from '../edits/physical-entry.js';

const STATUS_OPTIONS = Object.freeze([
  ['read', 'Read'], ['reading', 'Reading'], ['dnf', 'Did not finish'], ['want', 'Want to read'], ['owned-unread', 'Owned, unread'],
]);
const CANDIDATE_HINT = 'This is a candidate from the recommendation pool, not a book in your log, so it has no status or tags to edit. To log a print copy, add it as a physical book below.';
const EXPORT_HINT = 'Edits stay in this browser until they are committed. Copy or download the rows and append each block to its file in your reading log repository, then run python scripts/log_edits.py.';
const PHYSICAL_TITLE_FOCUS = 'physical-title';

// queue: edits/edit-queue.js. tagOptions: [{ slug, name }]. nameOf(slug) names a tag.
// today() gives YYYY-MM-DD. onChange(count) runs after every queue change; onOpenChange after open or close.
export function createEditSheet(root, { queue, tagOptions, nameOf, today, onChange, onOpenChange }) {
  root.hidden = true;
  root.setAttribute('aria-labelledby', 'edit-sheet-title');
  let book;
  let focusAfterRender;
  const view = { isPhysicalOpen: false, physicalNotice: '' };
  const render = () => {
    const focusKey = focusAfterRender ?? focusKeyWithin(root);
    focusAfterRender = undefined;
    root.replaceChildren(
      head(() => setOpen(false)),
      ...(book ? [bookSection(book, { queue, tagOptions, nameOf, today, changed })] : []),
      physicalSection({ queue, today, changed, view }),
      queueSection({ queue, changed }),
    );
    if (focusKey) root.querySelector(`[data-focus-key="${focusKey}"]`)?.focus();
  };
  // nextFocus: the focus key to land on after the re-render; by default focus stays on the same control.
  const changed = (nextFocus) => {
    focusAfterRender = nextFocus;
    onChange(queue.count());
    render();
  };
  const setOpen = (isOpen) => {
    root.hidden = !isOpen;
    document.body.dataset.editSheet = isOpen ? 'open' : 'closed';
    onOpenChange();
  };
  document.body.dataset.editSheet = 'closed';
  return {
    get isOpen() {
      return !root.hidden;
    },
    // Opens on a book's edits, or with no book on the queue alone.
    open(forBook) {
      book = forBook;
      view.isPhysicalOpen = false;
      view.physicalNotice = '';
      render();
      setOpen(true);
    },
    setOpen,
  };
}

function focusKeyWithin(root) {
  const active = document.activeElement;
  return root.contains(active) ? active.dataset.focusKey : undefined;
}

function head(onClose) {
  const header = element('header', 'tag-picker-head');
  const title = element('h2', '', 'Edits');
  title.id = 'edit-sheet-title';
  const close = button('tag-picker-close', '×', onClose);
  close.setAttribute('aria-label', 'Close edits');
  header.append(title, close);
  return header;
}

function bookSection(book, context) {
  const section = group(book.title);
  if (book.status === CANDIDATE_STATUS) {
    section.append(element('p', 'tag-picker-hint', CANDIDATE_HINT));
    return section;
  }
  section.append(...statusControls(book, context), ...tagControls(book, context));
  return section;
}

// The select shows the status already queued for this book, so a queued choice is kept.
function statusControls(book, { queue, today, changed }) {
  const status = select('Status', STATUS_OPTIONS, queue.queuedStatusOf(book.workId) ?? book.status);
  status.control.dataset.focusKey = 'status';
  const note = input('Note (optional)', 'text');
  note.control.dataset.focusKey = 'status-note';
  const queueStatus = button('edit-action', 'Queue status change', () => {
    queue.recordStatus({ workId: book.workId, title: book.title, status: status.control.value, note: note.control.value.trim(), today: today() });
    changed();
  });
  queueStatus.dataset.focusKey = 'queue-status';
  return [status.label, note.label, queueStatus];
}

function tagControls(book, { queue, tagOptions, nameOf, today, changed }) {
  const chips = element('div', 'tag-chips');
  const authored = book.tagging.tags.filter((tag) => tagOptions.some((option) => option.slug === tag.slug));
  for (const tag of authored) {
    const chip = button('tag-chip', `${nameOf(tag.slug)} ×`, () => {
      queue.recordTag({ workId: book.workId, title: book.title, tag: tag.slug, action: 'remove', today: today() });
      changed();
    });
    chip.setAttribute('aria-label', `Queue removing ${nameOf(tag.slug)}`);
    chip.dataset.focusKey = `remove-tag-${tag.slug}`;
    chips.append(chip);
  }
  const carried = new Set(authored.map((tag) => tag.slug));
  const addTag = select('Add a tag', tagOptions.filter((option) => !carried.has(option.slug)).map((option) => [option.slug, option.name]));
  addTag.control.dataset.focusKey = 'add-tag';
  const queueTag = button('edit-action', 'Queue tag', () => {
    queue.recordTag({ workId: book.workId, title: book.title, tag: addTag.control.value, action: 'add', today: today() });
    changed();
  });
  queueTag.dataset.focusKey = 'queue-tag';
  return [element('h3', '', 'Tags'), chips, addTag.label, queueTag];
}

// Stays open after a book is queued and puts focus back on Title, so several books go in a row.
function physicalSection({ queue, today, changed, view }) {
  const section = document.createElement('details');
  section.className = 'tag-group edit-physical';
  section.open = view.isPhysicalOpen;
  section.addEventListener('toggle', () => {
    view.isPhysicalOpen = section.open;
  });
  section.append(element('summary', '', 'Add a physical book'));
  const fields = {
    title: input('Title', 'text', true), author: input('Author', 'text', true),
    series: input('Series (optional)', 'text'), seriesNumber: input('Number in series (optional)', 'text'),
  };
  for (const [key, field] of Object.entries(fields)) field.control.dataset.focusKey = `physical-${key}`;
  fields.title.control.dataset.focusKey = PHYSICAL_TITLE_FOCUS;
  const status = select('Status', STATUS_OPTIONS, 'owned-unread');
  const note = input('Note (optional)', 'text');
  const error = element('p', 'edit-error');
  error.setAttribute('role', 'alert');
  error.hidden = true;
  const notice = element('p', 'tag-picker-hint', view.physicalNotice);
  notice.setAttribute('role', 'status');
  const submit = element('button', 'edit-action', 'Queue physical book');
  submit.type = 'submit';
  const form = document.createElement('form');
  form.noValidate = true;
  form.append(notice, error, ...Object.values(fields).map((field) => field.label), status.label, note.label, submit);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = (key) => fields[key].control.value.trim();
    const missing = missingPhysicalFields(Object.fromEntries(Object.keys(fields).map((key) => [key, value(key)])));
    for (const [key, field] of Object.entries(fields)) field.control.setAttribute('aria-invalid', String(missing.includes(key)));
    if (missing.length) {
      error.textContent = describeMissingFields(missing);
      error.hidden = false;
      fields[missing[0]].control.focus();
      return;
    }
    queue.recordPhysical({
      title: value('title'), author: value('author'), series: value('series'), seriesNumber: value('seriesNumber'),
      status: status.control.value, note: note.control.value.trim(), today: today(),
    });
    view.isPhysicalOpen = true;
    view.physicalNotice = `Queued ${value('title')}. Add another book, or close the sheet.`;
    changed(PHYSICAL_TITLE_FOCUS);
  });
  section.append(form);
  return section;
}

function queueSection({ queue, changed }) {
  const section = group(`Queued (${queue.count()})`);
  const list = element('ol', 'edit-queue');
  queue.list().forEach((edit, index) => {
    const item = element('li', '', describeEdit(edit));
    const remove = button('edit-remove', '×', () => {
      queue.remove(index);
      changed();
    });
    remove.setAttribute('aria-label', `Remove queued edit: ${describeEdit(edit)}`);
    remove.dataset.focusKey = `remove-edit-${index}`;
    item.append(remove);
    list.append(item);
  });
  const status = element('p', 'tag-picker-hint');
  status.setAttribute('role', 'status');
  const files = () => queue.exportFiles();
  const actions = element('div', 'edit-actions');
  actions.append(
    button('edit-action', 'Copy rows', async () => {
      try {
        await navigator.clipboard.writeText(exportText(files()));
        status.textContent = 'Copied.';
      } catch {
        status.textContent = 'This browser would not copy. Use Download instead.';
      }
    }),
    button('edit-action', 'Download', () => download(exportText(files()))),
    button('tag-picker-clear', 'Clear', () => {
      queue.clear();
      changed();
    }),
  );
  for (const control of actions.querySelectorAll('button')) control.disabled = queue.count() === 0;
  section.append(list, actions, status, element('p', 'tag-picker-hint', EXPORT_HINT));
  return section;
}

const DESCRIBERS = Object.freeze({
  status: (edit) => `${edit.title}: status ${edit.status}${edit.note ? ` (${edit.note})` : ''}`,
  tag: (edit) => `${edit.title}: ${edit.action} tag ${edit.tag}`,
  physical: (edit) => `New physical book: ${edit.title} by ${edit.author} (${edit.status})`,
});

function describeEdit(edit) {
  return DESCRIBERS[edit.kind](edit);
}

// One text file: a block per reading log file, each starting with that file's header row.
function exportText(files) {
  return Object.entries(files)
    .filter(([, csv]) => csv.trim().includes('\n'))
    .map(([name, csv]) => `# data/${name} (append the rows below the header)\n${csv}`)
    .join('\n');
}

function download(text) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  link.download = 'logopticon-edits.txt';
  link.click();
  URL.revokeObjectURL(link.href);
}

function group(title) {
  const section = element('section', 'tag-group');
  section.append(element('h3', '', title));
  return section;
}

function select(labelText, options, value) {
  const label = element('label', 'edit-field', labelText);
  const control = document.createElement('select');
  for (const [optionValue, text] of options) control.append(new Option(text, optionValue, false, optionValue === value));
  label.append(control);
  return { label, control };
}

function input(labelText, type, isRequired = false) {
  const label = element('label', 'edit-field', labelText);
  const control = document.createElement('input');
  control.type = type;
  control.required = isRequired;
  control.autocomplete = 'off';
  label.append(control);
  return { label, control };
}

function button(className, text, onClick) {
  const node = element('button', className, text);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

function element(tag, className, text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = text;
  return node;
}
