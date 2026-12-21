// Reads the small hand-edited CSV tables in data/ and checks their columns.

import { csvParse } from 'd3-dsv';

export function readTable(csvText, requiredColumns, name) {
  const rows = csvParse(csvText);
  for (const column of requiredColumns) {
    if (!rows.columns.includes(column)) throw new Error(`${name} is missing the "${column}" column`);
  }
  return rows;
}

export function splitSlugs(value) {
  return (value ?? '').split(';').map((slug) => slug.trim()).filter(Boolean);
}
