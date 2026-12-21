// Loads the baked library file produced by `npm run bake`.
// Every failure is a LibraryLoadError with a reason, so the startup screen
// can choose plain words for it (src/ui/startup-state.js). The message itself
// keeps the developer detail for the console.

import { LIBRARY_FILE_VERSION } from './library-format.js';

const LIBRARY_URL = './library.json';

export const LIBRARY_FAILURE = Object.freeze({
  unreachable: 'unreachable',
  missing: 'missing',
  outdated: 'outdated',
  unreadable: 'unreadable',
});

const NOT_FOUND_STATUSES = new Set([404, 410]);

export class LibraryLoadError extends Error {
  constructor(reason, message, options) {
    super(message, options);
    this.name = 'LibraryLoadError';
    this.reason = reason;
  }
}

export async function loadLibrary(fetchLibrary = fetch) {
  const response = await fetchOrFail(fetchLibrary);
  if (!response.ok) throw httpFailure(response.status);
  const library = await readJsonOrFail(response);
  if (library?.version !== LIBRARY_FILE_VERSION) {
    throw new LibraryLoadError(
      LIBRARY_FAILURE.outdated,
      `${LIBRARY_URL} is version ${library?.version}; expected ${LIBRARY_FILE_VERSION}. Run "npm run bake" again.`,
    );
  }
  if (!Array.isArray(library.books)) {
    throw new LibraryLoadError(LIBRARY_FAILURE.unreadable, `${LIBRARY_URL} has no books list. Run "npm run bake" again.`);
  }
  return library;
}

export function isLibraryEmpty(library) {
  return library.books.length === 0;
}

async function fetchOrFail(fetchLibrary) {
  try {
    return await fetchLibrary(LIBRARY_URL);
  } catch (cause) {
    throw new LibraryLoadError(LIBRARY_FAILURE.unreachable, `Could not reach ${LIBRARY_URL}.`, { cause });
  }
}

function httpFailure(status) {
  const reason = NOT_FOUND_STATUSES.has(status) ? LIBRARY_FAILURE.missing : LIBRARY_FAILURE.unreachable;
  return new LibraryLoadError(reason, `Could not load ${LIBRARY_URL} (HTTP ${status}). Run "npm run bake" first.`);
}

async function readJsonOrFail(response) {
  try {
    return await response.json();
  } catch (cause) {
    throw new LibraryLoadError(LIBRARY_FAILURE.unreadable, `${LIBRARY_URL} is not valid JSON.`, { cause });
  }
}
