// Starter palette from LOGOPTICON_VISION.md §2.2. The one place colors live.
export const PALETTE = Object.freeze({
  voidZenith: 0x050014,
  voidMid: 0x1a0538,
  horizonViolet: 0x4a0b5c,
  horizonMagenta: 0xff3b8b,
  sunCore: 0xffd166,
  sunMid: 0xff7a18,
  sunOuter: 0xff2e7e,
  gridMagenta: 0xff3ae0,
  gridCyan: 0x00e5ff,
  floorBase: 0x070012,
  mountainFill: 0x0b0018,
  mountainRidge: 0xff4fa3,
  shelfCyan: 0x7af6ff,
  shelfViolet: 0xc77dff,
  textWarm: 0xfff4d6,
  lcarsAmber: 0xff9b3d,
  lcarsGold: 0xffcc66,
  lcarsAmberDeep: 0xe87d2e,
  lcarsLavender: 0xc9a0dc,
  lcarsLilac: 0x9b8cff,
  lcarsPlum: 0x7b6bc9,
  lcarsBlack: 0x0a0a12,
  alertRed: 0xff5a5a,
  orbShell: 0xd9f6ff,
  orbCore: 0x5ce1ff,
  ratingGold: 0xffd166,
  dnfDust: 0x5a4a6a,
  // Hollow (unread) books, so outlines stand out against the filled magenta-violet solids.
  neonGreen: 0x39ff6a,
});

// Pool candidates (phase D2): hollow like unread books, in the orb's cyan core.
export const CANDIDATE_TINT = PALETTE.orbCore;

// Books whose genre is unknown use this neutral magenta-violet (§3.1).
export const UNKNOWN_GENRE_TINT = 0xd04cff;

// Floor region shades. Every v0 region is unclassified, so shades step through
// violets and magentas only; genre hues arrive with enrichment (§2.2).
export const UNCLASSIFIED_REGION_SHADES = Object.freeze([
  0xc77dff, 0xff3ae0, 0x9b8cff, 0xff4fa3, 0xb04cff, 0xe07dff,
]);

// District tints for toggled tags, in toggle order (phase L2). The vocabulary
// has no per-tag tint yet, so a tag takes the next tint when it is toggled.
export const DISTRICT_TINTS = Object.freeze([0x00e5ff, 0xff7a18, 0xff3ae0, 0xffcc66, 0x9b8cff, 0xff4fa3]);
export const OFF_TOPIC_TINT = 0x7b6bc9;
// The Near district (phase D1) takes the librarian orb's pale shell, apart from every tag tint.
export const NEAR_TINT = PALETTE.orbShell;

export function districtTintAt(order) {
  return DISTRICT_TINTS[order % DISTRICT_TINTS.length];
}

export function toCssHex(color) {
  return `#${color.toString(16).padStart(6, '0')}`;
}
