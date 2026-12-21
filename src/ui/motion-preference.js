// One source of truth for motion (LOG-LAYOUT-009, LOG-UI-011).
// The OS prefers-reduced-motion setting is the default. An explicit panel
// choice is saved in this browser and wins until the person changes it.
// CSS reads the same choice from html[data-motion].

export const MOTION_STORAGE_KEY = 'logopticon.motion';
export const MOTION_REDUCE = 'reduce';
export const MOTION_FULL = 'full';
export const MOTION_QUERY = '(prefers-reduced-motion: reduce)';
export const MOTION_CONTROL_LABEL = 'Reduce motion';

export function motionControlLabel() {
  return MOTION_CONTROL_LABEL;
}

export function createMotionPreference({
  storage = globalThis.localStorage,
  media = globalThis.matchMedia?.(MOTION_QUERY),
  root = globalThis.document?.documentElement,
} = {}) {
  const listeners = new Set();

  const readOverride = () => {
    try {
      const value = storage?.getItem(MOTION_STORAGE_KEY);
      if (value === MOTION_REDUCE || value === MOTION_FULL) return value;
    } catch {
      // Private mode can block storage. The OS setting still applies.
    }
    return undefined;
  };

  let override = readOverride();

  const writeOverride = (value) => {
    override = value;
    try {
      storage?.setItem(MOTION_STORAGE_KEY, value);
    } catch {
      // The in-memory choice still applies for this visit.
    }
  };

  const osPrefersReduced = () => Boolean(media?.matches);

  const isReduced = () => {
    if (override === MOTION_REDUCE) return true;
    if (override === MOTION_FULL) return false;
    return osPrefersReduced();
  };

  const applyToDocument = () => {
    if (root) root.dataset.motion = isReduced() ? MOTION_REDUCE : MOTION_FULL;
  };

  const notify = () => {
    applyToDocument();
    const reduced = isReduced();
    for (const listener of listeners) listener(reduced);
  };

  const onMediaChange = () => {
    if (override === undefined) notify();
  };

  media?.addEventListener?.('change', onMediaChange);
  applyToDocument();

  return {
    isReduced,
    label: () => motionControlLabel(),
    setReduced(nextReduced) {
      writeOverride(nextReduced ? MOTION_REDUCE : MOTION_FULL);
      notify();
    },
    toggle() {
      this.setReduced(!isReduced());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose() {
      media?.removeEventListener?.('change', onMediaChange);
      listeners.clear();
    },
  };
}
