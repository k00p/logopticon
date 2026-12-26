// Short synthesized chirps (LOG-UI-012). The browser builds the tone with
// Web Audio, so there is no sound file. The AudioContext starts only when a
// chirp is asked to play, which happens after the person turns sound on.
// Chirp timing uses the audio clock, in seconds.

export const CHIRP_COMMIT = 'commit';
export const CHIRP_SETTLE = 'settle';
export const CHIRP_SECONDS = 0.09;
export const CHIRP_PEAK_GAIN = 0.055;

const CHIRP_TONES = Object.freeze({
  [CHIRP_COMMIT]: Object.freeze({ fromHz: 740, toHz: 1180 }),
  [CHIRP_SETTLE]: Object.freeze({ fromHz: 620, toHz: 410 }),
});

export function chirpTone(kind) {
  const tone = CHIRP_TONES[kind];
  if (!tone) throw new Error(`Unknown chirp "${kind}"`);
  return tone;
}

export function createChirpPlayer({
  createContext = defaultCreateContext,
} = {}) {
  let context;
  // Audio-clock seconds when the last commit tone ends. Settle waits until then.
  let commitEndsAtSeconds = Number.NEGATIVE_INFINITY;

  const ensureContext = () => {
    if (context) return context;
    context = createContext?.();
    return context;
  };

  const playToneAt = (kind, audio, startSeconds) => {
    if (audio.state === 'suspended') audio.resume?.();
    const tone = chirpTone(kind);
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(tone.fromHz, startSeconds);
    oscillator.frequency.exponentialRampToValueAtTime(tone.toHz, startSeconds + CHIRP_SECONDS);
    gain.gain.setValueAtTime(0.0001, startSeconds);
    gain.gain.exponentialRampToValueAtTime(CHIRP_PEAK_GAIN, startSeconds + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startSeconds + CHIRP_SECONDS);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(startSeconds);
    oscillator.stop(startSeconds + CHIRP_SECONDS + 0.01);
    return true;
  };

  return {
    contextStarted() {
      return Boolean(context);
    },
    unlock() {
      const audio = ensureContext();
      if (audio?.state === 'suspended') audio.resume?.();
      return Boolean(audio);
    },
    play(kind) {
      if (kind !== CHIRP_COMMIT && kind !== CHIRP_SETTLE) {
        throw new Error(`Unknown chirp "${kind}"`);
      }
      const audio = ensureContext();
      if (!audio) return false;
      const nowSeconds = audio.currentTime ?? 0;
      if (kind === CHIRP_COMMIT) {
        commitEndsAtSeconds = nowSeconds + CHIRP_SECONDS;
        return playToneAt(kind, audio, nowSeconds);
      }
      const startSeconds = Math.max(nowSeconds, commitEndsAtSeconds);
      return playToneAt(kind, audio, startSeconds);
    },
  };
}

function defaultCreateContext() {
  const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctor) return undefined;
  return new Ctor();
}
