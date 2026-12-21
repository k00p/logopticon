import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPoliteClient } from '../../../src/tags/catalog/polite-client.js';

const response = (status, body = {}, headers = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: (name) => headers[name.toLowerCase()] ?? null },
  json: async () => body,
});

function makeClient(replies, options = {}) {
  const calls = [];
  const sleeps = [];
  let clock = 0;
  const fetchFn = async (url, init) => {
    calls.push({ url, init, at: clock });
    const next = replies.shift();
    if (next instanceof Error) throw next;
    return next;
  };
  const sleep = async (ms) => { sleeps.push(ms); clock += ms; };
  const client = createPoliteClient({
    fetch: fetchFn, sleep, now: () => clock, userAgent: 'test-agent/1.0', minIntervalMs: 400, ...options,
  });
  return { client, calls, sleeps };
}

test('requests carry the user agent and return parsed JSON', async () => {
  const { client, calls } = makeClient([response(200, { hello: 'world' })]);
  assert.deepEqual(await client.getJson('https://example.test/a'), { outcome: 'ok', json: { hello: 'world' } });
  assert.equal(calls[0].init.headers['User-Agent'], 'test-agent/1.0');
});

test('every request has a timeout, so a hung server cannot hang the bake', async () => {
  const { client, calls } = makeClient([response(200)]);
  await client.getJson('https://example.test/a');
  assert.ok(calls[0].init.signal instanceof AbortSignal);
});

test('requests are spaced by the minimum interval', async () => {
  const { client, calls } = makeClient([response(200), response(200), response(200)]);
  for (const path of ['a', 'b', 'c']) await client.getJson(`https://example.test/${path}`);
  assert.deepEqual(calls.map((call) => call.at), [0, 400, 800]);
});

test('a 429 waits for Retry-After and tries again', async () => {
  const { client, calls, sleeps } = makeClient([response(429, {}, { 'retry-after': '3' }), response(200, { ok: 1 })]);
  assert.deepEqual(await client.getJson('https://example.test/a'), { outcome: 'ok', json: { ok: 1 } });
  assert.equal(calls.length, 2);
  assert.ok(sleeps.includes(3000));
});

test('server errors back off exponentially, then give up with a failed outcome', async () => {
  const { client, calls, sleeps } = makeClient([response(503), response(503), response(503)], { maxAttempts: 3, backoffMs: 1000 });
  assert.deepEqual(await client.getJson('https://example.test/a'), { outcome: 'failed' });
  assert.equal(calls.length, 3);
  assert.ok(sleeps.includes(1000) && sleeps.includes(2000));
});

test('a network error counts as a failure and never throws', async () => {
  const { client } = makeClient([new Error('offline'), new Error('offline')], { maxAttempts: 2, backoffMs: 1 });
  assert.deepEqual(await client.getJson('https://example.test/a'), { outcome: 'failed' });
});

test('a 404 is a final answer with no retry', async () => {
  const { client, calls } = makeClient([response(404)]);
  assert.deepEqual(await client.getJson('https://example.test/a'), { outcome: 'missing' });
  assert.equal(calls.length, 1);
});

test('after enough failed requests in a row the circuit opens and stops all requests', async () => {
  const replies = Array.from({ length: 20 }, () => response(500));
  const { client, calls } = makeClient(replies, { maxAttempts: 1, breakerThreshold: 3 });
  for (let i = 0; i < 6; i += 1) await client.getJson(`https://example.test/${i}`);
  assert.equal(calls.length, 3);
  assert.equal(client.isOpen(), true);
});

test('a success resets the failure count', async () => {
  const { client } = makeClient([response(500), response(500), response(200), response(500), response(500)], { maxAttempts: 1, breakerThreshold: 3 });
  for (let i = 0; i < 5; i += 1) await client.getJson(`https://example.test/${i}`);
  assert.equal(client.isOpen(), false);
});
