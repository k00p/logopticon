// Turns queued edits into the CSV rows that the reading log's edit files
// accept. Pure: no DOM, no storage.

export const STATUS_EVENT_FIELDS = Object.freeze(['work_id', 'status', 'date', 'source', 'note']);
export const MANUAL_FIELDS = Object.freeze([
  'title', 'author', 'series', 'series_no', 'format', 'source', 'status', 'rating',
  'date_started', 'date_finished', 'narrator', 'tags', 'notes',
]);
export const TAG_OVERRIDE_FIELDS = Object.freeze(['work_id', 'tag', 'action', 'date', 'source', 'note']);

export function statusEventRow(edit) {
  return { work_id: edit.workId, status: edit.status, date: edit.date, source: edit.source, note: edit.note ?? '' };
}

export function manualAdditionRow(edit) {
  return {
    title: edit.title, author: edit.author, series: edit.series ?? '', series_no: edit.seriesNumber ?? '',
    format: 'print', source: 'manual', status: edit.status, rating: '', date_started: '', date_finished: '',
    narrator: '', tags: '', notes: edit.note ?? '',
  };
}

export function tagOverrideRow(edit) {
  return { work_id: edit.workId, tag: edit.tag, action: edit.action, date: edit.date, source: edit.source, note: edit.note ?? '' };
}

export function toCsv(fields, rows) {
  return [fields.join(','), ...rows.map((row) => fields.map((field) => csvCell(row[field] ?? '')).join(','))].join('\n') + '\n';
}

function csvCell(value) {
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
