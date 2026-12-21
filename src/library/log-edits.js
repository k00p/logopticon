// Reads the reading log's edit files:
// data/status_events.csv, data/tag_overrides.csv and data/work_id_aliases.csv.
// Edits name a work by work_id, read case-insensitively; an old id resolves
// through the alias file to the id books.csv carries now. books.csv already
// carries the applied status; the events here give each book its status
// history for the card. The reading log build validates every file.

import { csvParse } from 'd3-dsv';

// Returns resolve(workId): the current, lowercase id. Alias chains are
// followed; a loop (which the reading log build rejects) stops where it repeats.
export function parseWorkIdAliases(csvText) {
  const direct = new Map(rowsOf(csvText).map((row) => [normalizeWorkId(row.old_work_id), normalizeWorkId(row.new_work_id)]));
  return (workId) => {
    const seen = new Set();
    let current = normalizeWorkId(workId);
    while (direct.has(current) && !seen.has(current)) {
      seen.add(current);
      current = direct.get(current);
    }
    return current;
  };
}

const unaliased = parseWorkIdAliases(undefined);

export function parseStatusEvents(csvText, resolve = unaliased) {
  return rowsOf(csvText).map((row) => ({
    workId: resolve(row.work_id), status: clean(row.status), date: clean(row.date), source: clean(row.source), note: clean(row.note),
  }));
}

export function parseTagOverrides(csvText, resolve = unaliased) {
  return rowsOf(csvText).map((row) => ({
    workId: resolve(row.work_id), tag: clean(row.tag), action: clean(row.action), date: clean(row.date), source: clean(row.source),
  }));
}

// Map of work_id to its events, oldest first.
export function statusHistoryByWork(events) {
  const byWork = Map.groupBy(events, (event) => event.workId);
  for (const list of byWork.values()) list.sort((a, b) => a.date.localeCompare(b.date));
  return byWork;
}

function normalizeWorkId(value) {
  return clean(value).replace(/\s+/g, ' ').toLowerCase();
}

function rowsOf(csvText) {
  return csvText ? csvParse(csvText) : [];
}

function clean(value) {
  return (value ?? '').trim();
}
