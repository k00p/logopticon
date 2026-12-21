import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStatusEvents, parseTagOverrides, parseWorkIdAliases } from '../src/library/log-edits.js';

const ALIASES = 'old_work_id,new_work_id\nDusk|Fern Ito|,dusk|fern ito|1\nfirst|a|,second|a|\nsecond|a|,third|a|\n';

test('aliases are lowercase and chains resolve to the current id', () => {
  const resolve = parseWorkIdAliases(ALIASES);
  assert.equal(resolve('dusk|fern ito|'), 'dusk|fern ito|1');
  assert.equal(resolve('First|A|'), 'third|a|');
  assert.equal(resolve('  Emma|Jane Austen| '), 'emma|jane austen|');
  assert.equal(parseWorkIdAliases(undefined)('Emma|Jane Austen|'), 'emma|jane austen|');
});

test('status events and tag overrides name works by their current id', () => {
  const resolve = parseWorkIdAliases(ALIASES);
  const [event] = parseStatusEvents('work_id,status,date,source,note\nDUSK|Fern Ito|,reading,2026-12-13,logopticon,\n', resolve);
  const [override] = parseTagOverrides('work_id,tag,action,date,source,note\ndusk|fern ito|,time-loop,add,2026-12-13,logopticon,\n', resolve);
  assert.equal(event.workId, 'dusk|fern ito|1');
  assert.equal(override.workId, 'dusk|fern ito|1');
});
