// One sound controller for the panel and the chirps (LOG-UI-008, LOG-UI-012).
// While sound is off, play requests return at once and never start audio.

import { CHIRP_COMMIT, CHIRP_SETTLE, createChirpPlayer } from './chirp.js';
import { createSoundPreference } from './sound-preference.js';

export function createSound({
  preference = createSoundPreference(),
  player = createChirpPlayer(),
} = {}) {
  const playIfOn = (kind) => {
    if (!preference.isEnabled()) return false;
    return player.play(kind);
  };

  return {
    preference,
    player,
    isEnabled: () => preference.isEnabled(),
    label: () => preference.label(),
    contextStarted: () => player.contextStarted(),
    setEnabled(nextEnabled) {
      preference.setEnabled(nextEnabled);
      if (nextEnabled) player.unlock();
    },
    toggle() {
      this.setEnabled(!preference.isEnabled());
    },
    subscribe(listener) {
      return preference.subscribe(listener);
    },
    unlockIfOn() {
      if (!preference.isEnabled()) return false;
      return player.unlock();
    },
    playCommit() {
      return playIfOn(CHIRP_COMMIT);
    },
    playSettle() {
      return playIfOn(CHIRP_SETTLE);
    },
  };
}
