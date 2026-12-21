import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LIBRARY_FAILURE, LibraryLoadError, isLibraryEmpty, loadLibrary } from '../src/library/load-library.js';
import { STARTUP_STATE, emptyNotice, failureNotice } from '../src/ui/startup-state.js';
import { LIBRARY_FILE_VERSION } from '../src/library/library-format.js';

// LOG-UI-010: loading, failure and empty-library messages, tested at the public seam.

const respond = (status, body) => async () => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => {
    if (body === undefined) throw new SyntaxError('Unexpected end of JSON input');
    return body;
  },
});

async function failureOf(fetchLibrary) {
  try {
    await loadLibrary(fetchLibrary);
  } catch (error) {
    return error;
  }
  assert.fail('loadLibrary did not fail');
}

test('a missing library file fails with the missing reason', async () => {
  const error = await failureOf(respond(404));
  assert.ok(error instanceof LibraryLoadError);
  assert.equal(error.reason, LIBRARY_FAILURE.missing);
});

test('a server error or a dropped connection fails with the unreachable reason', async () => {
  assert.equal((await failureOf(respond(503))).reason, LIBRARY_FAILURE.unreachable);
  const dropped = await failureOf(async () => { throw new TypeError('Failed to fetch'); });
  assert.equal(dropped.reason, LIBRARY_FAILURE.unreachable);
});

test('a library from another version fails with the outdated reason', async () => {
  const error = await failureOf(respond(200, { version: LIBRARY_FILE_VERSION - 1, books: [] }));
  assert.equal(error.reason, LIBRARY_FAILURE.outdated);
});

test('a library that is not JSON, or has no books list, fails with the unreadable reason', async () => {
  assert.equal((await failureOf(respond(200, undefined))).reason, LIBRARY_FAILURE.unreadable);
  assert.equal((await failureOf(respond(200, { version: LIBRARY_FILE_VERSION }))).reason, LIBRARY_FAILURE.unreadable);
});

test('a current library loads, and an empty books list counts as an empty library', async () => {
  const library = await loadLibrary(respond(200, { version: LIBRARY_FILE_VERSION, books: [] }));
  assert.ok(isLibraryEmpty(library));
  assert.ok(!isLibraryEmpty({ books: [{ id: 'fixture' }] }));
});

const DEVELOPER_WORDS = /npm|library\.json|HTTP|work_id|merge request|undefined/i;

test('every failure message is plain: a title, a short reason and no developer commands', () => {
  const errors = [
    new LibraryLoadError(LIBRARY_FAILURE.missing, 'x'),
    new LibraryLoadError(LIBRARY_FAILURE.unreachable, 'x'),
    new LibraryLoadError(LIBRARY_FAILURE.outdated, 'x'),
    new LibraryLoadError(LIBRARY_FAILURE.unreadable, 'x'),
    new Error('THREE.WebGLRenderer: Error creating WebGL context.'),
    new Error('boom'),
  ];
  for (const error of errors) {
    const notice = failureNotice(error);
    assert.equal(notice.state, STARTUP_STATE.failed);
    assert.ok(notice.title.length > 0 && notice.detail.length > 0);
    assert.doesNotMatch(`${notice.title} ${notice.detail}`, DEVELOPER_WORDS);
  }
});

test('retry is offered when trying again can help, and not when the file must be rebuilt', () => {
  assert.equal(failureNotice(new LibraryLoadError(LIBRARY_FAILURE.missing, 'x')).canRetry, true);
  assert.equal(failureNotice(new LibraryLoadError(LIBRARY_FAILURE.unreachable, 'x')).canRetry, true);
  assert.equal(failureNotice(new Error('Error creating WebGL context.')).canRetry, true);
  assert.equal(failureNotice(new LibraryLoadError(LIBRARY_FAILURE.outdated, 'x')).canRetry, false);
  assert.equal(failureNotice(new LibraryLoadError(LIBRARY_FAILURE.unreadable, 'x')).canRetry, false);
});

test('a WebGL failure says the browser cannot draw the 3D plane', () => {
  assert.match(failureNotice(new Error('THREE.WebGLRenderer: Error creating WebGL context.')).title, /cannot draw the 3D plane/);
});

test('the empty-library message explains why the plane is bare', () => {
  const notice = emptyNotice();
  assert.equal(notice.state, STARTUP_STATE.empty);
  assert.match(notice.title, /empty/);
  assert.doesNotMatch(notice.detail, DEVELOPER_WORDS);
});

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');

test('the page starts with a polite loading line, and failures use an alert', () => {
  assert.match(html, /<div id="startup-status" role="status">[\s\S]*Loading your library/);
  assert.match(html, /<div id="fatal-error" role="alert" hidden>/);
});

test('the loading bar moves only when motion is allowed, and reduced motion shows it still', () => {
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\) \{\s*html:not\(\[data-motion\]\) \.startup-bar::after \{ animation/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*html:not\(\[data-motion\]\) \.startup-bar::after \{ inline-size: 100%/);
  assert.match(css, /html\[data-motion='reduce'\] \.startup-bar::after \{ inline-size: 100%/);
  assert.doesNotMatch(css.match(/^\.startup-bar::after \{([^}]*)\}/m)[1], /animation/);
});
