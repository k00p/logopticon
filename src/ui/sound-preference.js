// Sound on or off for this browser (LOG-UI-008). A first visit starts off.
// The panel Sound control writes the choice, and a later visit reads it back.

export const SOUND_STORAGE_KEY = 'logopticon.sound';
export const SOUND_ON = 'on';
export const SOUND_OFF = 'off';
export const SOUND_CONTROL_LABEL = 'Sound';

export function soundControlLabel() {
  return SOUND_CONTROL_LABEL;
}

export function createSoundPreference({
  storage = globalThis.localStorage,
} = {}) {
  const listeners = new Set();

  const readStored = () => {
    try {
      const value = storage?.getItem(SOUND_STORAGE_KEY);
      if (value === SOUND_ON || value === SOUND_OFF) return value;
    } catch {
      // Private mode can block storage. Sound stays off until this visit turns it on.
    }
    return SOUND_OFF;
  };

  let choice = readStored();

  const writeChoice = (value) => {
    choice = value;
    try {
      storage?.setItem(SOUND_STORAGE_KEY, value);
    } catch {
      // The in-memory choice still applies for this visit.
    }
  };

  const isEnabled = () => choice === SOUND_ON;

  const notify = () => {
    const enabled = isEnabled();
    for (const listener of listeners) listener(enabled);
  };

  return {
    isEnabled,
    label: () => soundControlLabel(),
    setEnabled(nextEnabled) {
      writeChoice(nextEnabled ? SOUND_ON : SOUND_OFF);
      notify();
    },
    toggle() {
      this.setEnabled(!isEnabled());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose() {
      listeners.clear();
    },
  };
}
