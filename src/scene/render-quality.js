// How much GPU a device is asked to spend. Desktop keeps the full-quality
// profile. Touch devices drop the default-framebuffer antialiasing (the
// composer target already has MSAA) and halve its samples; low-power phones
// also render fewer pixels.

const DESKTOP_PIXEL_RATIO_CAP = 2;
const LOW_POWER_PIXEL_RATIO_CAP = 1.5;
const LOW_POWER_MAX_CORES = 4;
const DESKTOP_MSAA_SAMPLES = 4;
const TOUCH_MSAA_SAMPLES = 2;

export function renderQualityFor({ isCoarsePointer, devicePixelRatio, hardwareConcurrency, saveData }) {
  const isLowPower = isCoarsePointer && (saveData || hardwareConcurrency <= LOW_POWER_MAX_CORES);
  const cap = isLowPower ? LOW_POWER_PIXEL_RATIO_CAP : DESKTOP_PIXEL_RATIO_CAP;
  return {
    pixelRatio: Math.min(devicePixelRatio, cap),
    msaaSamples: isCoarsePointer ? TOUCH_MSAA_SAMPLES : DESKTOP_MSAA_SAMPLES,
    antialias: !isCoarsePointer,
  };
}

export function renderQualityOfThisDevice() {
  return renderQualityFor({
    isCoarsePointer: window.matchMedia('(pointer: coarse)').matches,
    devicePixelRatio: window.devicePixelRatio,
    hardwareConcurrency: navigator.hardwareConcurrency ?? Infinity,
    saveData: Boolean(navigator.connection?.saveData),
  });
}
