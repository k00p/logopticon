// Startup states (LOG-UI-010): the loading line, the failure message and the
// empty-library message. Pure decisions live here; startup-screen.js draws them.

import { LIBRARY_FAILURE, LibraryLoadError } from '../library/load-library.js';

export const STARTUP_STATE = Object.freeze({
  loading: 'loading',
  empty: 'empty',
  failed: 'failed',
});


const RETRY_LABEL = 'Try again';
const WEBGL_WORDS = /webgl/i;

const FAILURE_NOTICES = Object.freeze({
  [LIBRARY_FAILURE.missing]: {
    title: 'The library is not there yet',
    detail: 'The library file has not been built, or it was moved. Try again once it is back.',
    canRetry: true,
  },
  [LIBRARY_FAILURE.unreachable]: {
    title: 'The library could not be reached',
    detail: 'The connection to the library file failed. Check the connection, then try again.',
    canRetry: true,
  },
  [LIBRARY_FAILURE.outdated]: {
    title: 'The library file is out of date',
    detail: 'It was built for a different version of Logopticon and must be built again. Trying again will not change it.',
    canRetry: false,
  },
  [LIBRARY_FAILURE.unreadable]: {
    title: 'The library file could not be read',
    detail: 'The file is damaged or incomplete and must be built again. Trying again will not change it.',
    canRetry: false,
  },
});

const WEBGL_NOTICE = Object.freeze({
  title: 'This browser cannot draw the 3D plane',
  detail: 'Logopticon needs WebGL, a browser feature for 3D graphics. It may be turned off, or blocked by the graphics driver.',
  canRetry: true,
});

const UNKNOWN_NOTICE = Object.freeze({
  title: 'Logopticon could not start',
  detail: 'Something went wrong while the plane was being built. Try again, and reload the page if it keeps happening.',
  canRetry: true,
});

const EMPTY_NOTICE = Object.freeze({
  title: 'The library is empty',
  detail: 'There are no books in it yet, so the plane has nothing to show.',
});


export function emptyNotice() {
  return { state: STARTUP_STATE.empty, ...EMPTY_NOTICE };
}

export function failureNotice(error) {
  return { state: STARTUP_STATE.failed, ...failureWords(error), retryLabel: RETRY_LABEL };
}

function failureWords(error) {
  if (error instanceof LibraryLoadError && FAILURE_NOTICES[error.reason]) return FAILURE_NOTICES[error.reason];
  if (WEBGL_WORDS.test(error?.message ?? '')) return WEBGL_NOTICE;
  return UNKNOWN_NOTICE;
}

