import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEditQueue } from '../src/edits/edit-queue.js';
import { statusEventRow, manualAdditionRow, tagOverrideRow, toCsv, STATUS_EVENT_FIELDS } from '../src/edits/edit-export.js';

const storage = () => {
  const map = new Map();
  return { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: (key) => map.delete(key) };
};

test('a status change becomes a status_events row with work_id, source logopticon and the day it was made', () => {
  const edit = createEditQueue(storage()).recordStatus({ workId: 'dusk|fern ito|', title: 'Dusk', status: 'reading', note: 'rereading', today: '2026-12-13' });
  assert.deepEqual(statusEventRow(edit), { work_id: 'dusk|fern ito|', status: 'reading', date: '2026-12-13', source: 'logopticon', note: 'rereading' });
});

test('a later status change for the same work replaces the earlier one in the queue', () => {
  const queue = createEditQueue(storage());
  queue.recordStatus({ workId: 'dusk|fern ito|', title: 'Dusk', status: 'reading', today: '2026-12-12' });
  queue.recordStatus({ workId: 'dusk|fern ito|', title: 'Dusk', status: 'dnf', today: '2026-12-13' });
  assert.deepEqual(queue.list().map((edit) => edit.status), ['dnf']);
});

test('a physical book becomes a manual_additions row with format print and source manual', () => {
  const edit = createEditQueue(storage()).recordPhysical({ title: 'The Paper Orchard', author: 'Nia Calder', status: 'owned-unread', note: 'paperback', today: '2026-12-13' });
  assert.deepEqual(manualAdditionRow(edit), {
    title: 'The Paper Orchard', author: 'Nia Calder', series: '', series_no: '', format: 'print', source: 'manual',
    status: 'owned-unread', rating: '', date_started: '', date_finished: '', narrator: '', tags: '', notes: 'paperback',
  });
});

test('a tag edit becomes a tag_overrides row, and a second edit of the same tag replaces the first', () => {
  const queue = createEditQueue(storage());
  queue.recordTag({ workId: 'dusk|fern ito|', title: 'Dusk', tag: 'cozy', action: 'add', today: '2026-12-12' });
  queue.recordTag({ workId: 'dusk|fern ito|', title: 'Dusk', tag: 'cozy', action: 'remove', today: '2026-12-13' });
  assert.deepEqual(queue.list().map(tagOverrideRow), [{ work_id: 'dusk|fern ito|', tag: 'cozy', action: 'remove', date: '2026-12-13', source: 'logopticon', note: '' }]);
});

test('the export is one CSV per edit file, quoting cells that need it, and clearing empties the queue', () => {
  const queue = createEditQueue(storage());
  queue.recordStatus({ workId: 'dusk|fern ito|', title: 'Dusk', status: 'reading', note: 'again, slowly', today: '2026-12-13' });
  queue.recordPhysical({ title: 'The Paper Orchard', author: 'Nia Calder', status: 'owned-unread', today: '2026-12-13' });
  queue.recordTag({ workId: 'dusk|fern ito|', title: 'Dusk', tag: 'cozy', action: 'add', today: '2026-12-13' });
  const files = queue.exportFiles();
  assert.deepEqual(Object.keys(files).sort(), ['manual_additions.csv', 'status_events.csv', 'tag_overrides.csv']);
  assert.equal(files['status_events.csv'], 'work_id,status,date,source,note\ndusk|fern ito|,reading,2026-12-13,logopticon,"again, slowly"\n');
  assert.match(files['manual_additions.csv'], /\nThe Paper Orchard,Nia Calder,,,print,manual,owned-unread,/);
  assert.match(files['tag_overrides.csv'], /\ndusk\|fern ito\|,cozy,add,2026-12-13,logopticon,\n$/);
  queue.clear();
  assert.deepEqual(queue.list(), []);
  assert.equal(queue.exportFiles()['status_events.csv'], toCsv(STATUS_EVENT_FIELDS, []));
});

test('the queue survives a reload from the same storage', () => {
  const store = storage();
  createEditQueue(store).recordStatus({ workId: 'dusk|fern ito|', title: 'Dusk', status: 'reading', today: '2026-12-13' });
  assert.equal(createEditQueue(store).count(), 1);
});

test('the queue reports the status queued for a work, so the sheet can keep showing that choice', () => {
  const queue = createEditQueue(storage());
  assert.equal(queue.queuedStatusOf('dusk|fern ito|'), undefined);
  queue.recordStatus({ workId: 'dusk|fern ito|', title: 'Dusk', status: 'reading', today: '2026-12-12' });
  queue.recordStatus({ workId: 'dusk|fern ito|', title: 'Dusk', status: 'want', today: '2026-12-13' });
  queue.recordTag({ workId: 'dusk|fern ito|', title: 'Dusk', tag: 'cozy', action: 'add', today: '2026-12-13' });
  assert.equal(queue.queuedStatusOf('dusk|fern ito|'), 'want');
  assert.equal(queue.queuedStatusOf('other|someone|'), undefined);
});
