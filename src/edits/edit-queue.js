// Queues Logopticon edits in the browser (phase E1). Nothing here talks to
// GitLab or holds a token. The queue lives in localStorage and exports CSV
// rows to append to the reading log's data/status_events.csv,
// data/manual_additions.csv and data/tag_overrides.csv.

import {
  STATUS_EVENT_FIELDS, MANUAL_FIELDS, TAG_OVERRIDE_FIELDS, toCsv, statusEventRow, manualAdditionRow, tagOverrideRow,
} from './edit-export.js';

const STORAGE_KEY = 'logopticon.edit-queue.v1';
const SOURCE = 'logopticon';
const KINDS = Object.freeze({ status: 'status', physical: 'physical', tag: 'tag' });

// storage: window.localStorage, or any { getItem, setItem, removeItem }.
export function createEditQueue(storage) {
  let edits = load(storage);
  const keep = (next) => {
    edits = next;
    storage.setItem(STORAGE_KEY, JSON.stringify(edits));
  };
  const ofKind = (kind) => edits.filter((edit) => edit.kind === kind);
  return {
    list: () => [...edits],
    count: () => edits.length,
    // The status queued for a work, or undefined when none is queued.
    queuedStatusOf(workId) {
      return edits.find((edit) => edit.kind === KINDS.status && edit.workId === workId)?.status;
    },
    // A newer status for the same work replaces the queued one.
    recordStatus({ workId, title, status, note = '', today }) {
      const edit = { kind: KINDS.status, workId, title, status, note, date: today, source: SOURCE };
      keep([...edits.filter((kept) => !(kept.kind === KINDS.status && kept.workId === workId)), edit]);
      return edit;
    },
    recordPhysical({ title, author, series = '', seriesNumber = '', status, note = '', today }) {
      const edit = { kind: KINDS.physical, title, author, series, seriesNumber, status, note, date: today };
      keep([...edits, edit]);
      return edit;
    },
    // A newer edit of the same tag on the same work replaces the queued one.
    recordTag({ workId, title, tag, action, note = '', today }) {
      const edit = { kind: KINDS.tag, workId, title, tag, action, note, date: today, source: SOURCE };
      keep([...edits.filter((kept) => !(kept.kind === KINDS.tag && kept.workId === workId && kept.tag === tag)), edit]);
      return edit;
    },
    remove(index) {
      keep(edits.filter((_, at) => at !== index));
    },
    exportFiles() {
      return {
        'status_events.csv': toCsv(STATUS_EVENT_FIELDS, ofKind(KINDS.status).map(statusEventRow)),
        'manual_additions.csv': toCsv(MANUAL_FIELDS, ofKind(KINDS.physical).map(manualAdditionRow)),
        'tag_overrides.csv': toCsv(TAG_OVERRIDE_FIELDS, ofKind(KINDS.tag).map(tagOverrideRow)),
      };
    },
    clear() {
      edits = [];
      storage.removeItem(STORAGE_KEY);
    },
  };
}

// A queue that cannot be read (private mode, a bad value) starts empty.
function load(storage) {
  try {
    return JSON.parse(storage.getItem(STORAGE_KEY) ?? '[]');
  } catch {
    return [];
  }
}
