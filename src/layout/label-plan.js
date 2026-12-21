// Positions and sizes for every caption on the plane. Genre and section names
// are painted on the floor of their ring or wedge; band and bay captions stay
// upright but sit in staggered lanes so they do not cover one another from the
// booth. Pure data: the scene turns this plan into meshes and sprites.

import { PALETTE } from '../palette.js';
import { AISLE_WIDTH, BAY, SECTIONS_INNER_RADIUS, WEDGE_SIDE_MARGIN } from './dimensions.js';

export const LABEL_FONT_FAMILY = 'Antonio';

export const LABEL_KINDS = Object.freeze({
  genre: 'genre',
  section: 'section',
  band: 'band',
  bay: 'bay',
});

export const FLOOR_LABEL_LIFT = 0.05; // above the region fills (0.02) and outlines (0.03)
export const GENRE_SIGN_COUNT = 4;
const GENRE_RADIAL_PADDING = 0.22;
const SECTION_RADIAL_PADDING = 0.3;
const BAND_SIGN_HEIGHT = 0.18;
const BAND_HEIGHT_MIN = 0.48;
const BAND_HEIGHT_MAX = 2.36;
const BAND_AISLE_INSET = 0.7;
const BAY_CAPTION_HEIGHT = 0.16; // one line, padding included
const BAY_CAPTION_LINE_CHARS = 16; // about a bay's width (1 m), so a phone at stand-before range shows a whole line
const BAY_CAPTION_MAX_LINES = 2; // more would climb out of a phone frame at stand-before range
// Just under the bay's top rail. Above the rail, the caption sat over the top edge of a
// desktop frame at stand-before range, because that view tips down toward the books.
const BAY_CAPTION_LIFT = BAY.height - 0.15;
const BAY_CAPTION_STAGGER = 0.08; // keeps neighbours apart from the booth, small enough that the higher caption stays in a desktop frame
const SECTION_MAX_RADIAL = 0.5;
const FLOOR_FIT = 0.72;
const GOLDEN_FRACTION = 0.6180339887498949;

// Fade ranges shared with the scene and the overlap test. Floor and band signs
// fade out as you walk up; bay captions fade in only when you are close.
export const FLOOR_SIGN_FADE = Object.freeze({ near: 2.2, far: 5.5, hideWhenClose: true });
// A phone in portrait sees about 0.75 m across per metre of distance. A sign
// painted wider than that view would run off the edges, so it fades out until
// the camera is at least this many times its width away.
export const FLOOR_SIGN_FIT_DISTANCE_PER_WIDTH = 1.35;

export function floorSignFade(width) {
  const near = Math.max(FLOOR_SIGN_FADE.near, width * FLOOR_SIGN_FIT_DISTANCE_PER_WIDTH);
  return { ...FLOOR_SIGN_FADE, near, far: near + (FLOOR_SIGN_FADE.far - FLOOR_SIGN_FADE.near) };
}

export const BAND_SIGN_FADE = Object.freeze({ near: 4, far: 9, hideWhenClose: true });
export const BAY_CAPTION_FADE = Object.freeze({ near: 6, far: 11, hideWhenClose: false });

// Matches the canvas metrics in createTextSprite (Antonio 600, 64px, 18px pad).
const FONT_PIXELS = 64;
const PAD_PIXELS = 18;
const CHAR_WIDTH = 0.5; // slightly wide, so overlap checks err on the safe side

export function labelSpan(text, worldHeight) {
  const lines = text.toUpperCase().split('\n');
  const longest = Math.max(...lines.map((line) => [...line].length));
  const canvasWidth = longest * FONT_PIXELS * CHAR_WIDTH + PAD_PIXELS * 2;
  const canvasHeight = lines.length * FONT_PIXELS + PAD_PIXELS;
  return { width: worldHeight * (canvasWidth / canvasHeight), height: worldHeight };
}

// Breaks a caption into short lines at spaces so it stays about one bay wide.
// A word longer than a line, or text past the last line, ends in an ellipsis.
export function wrapCaption(text, maxChars = BAY_CAPTION_LINE_CHARS, maxLines = BAY_CAPTION_MAX_LINES) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? line + ' ' + word : word;
    if ([...candidate].length <= maxChars) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = word;
  }
  if (line) lines.push(line);
  const kept = lines.slice(0, maxLines).map((entry) => clipToChars(entry, maxChars));
  if (lines.length > maxLines) kept[maxLines - 1] = clipToChars(kept[maxLines - 1] + '…', maxChars);
  return kept.join('\n');
}

function clipToChars(text, maxChars) {
  const chars = [...text];
  return chars.length <= maxChars ? text : chars.slice(0, maxChars - 1).join('') + '…';
}

export function planLabels({ regions, bays }) {
  const baysByRegion = Map.groupBy(bays, (bay) => bay.regionId);
  const labels = [];
  const bandsOf = (section) => regions.filter((region) => (
    region.kind !== 'genre' && region.kind !== 'section'
    && region.angle0 === section.angle0 && region.angle1 === section.angle1
  ));
  for (const region of regions) {
    if (region.kind === 'genre') labels.push(...genreLabels(region));
    else if (region.kind === 'section') {
      labels.push(sectionLabel(region, baysByRegion));
      bandsOf(region).forEach((band, index, bands) => {
        labels.push(bandLabel(band, index, bands.length, region, baysByRegion.get(band.id) ?? []));
      });
    }
  }
  for (const bay of bays) labels.push(bayLabel(bay));
  return labels;
}

export const LEADER_RESTING_OPACITY = 0.45;

export function fadeOpacity(label, distance) {
  const fade = label.fade;
  if (!fade) return 1;
  const t = smoothstep(fade.near, fade.far, distance);
  return fade.hideWhenClose ? t : 1 - t;
}

// One fade for a sign and its leader. The leader is a dimmer copy of the same
// curve, and is fully off when the label is hidden.
export function fadedOpacities(label, distance) {
  const opacity = fadeOpacity(label, distance);
  return {
    label: opacity,
    leader: label.anchor ? opacity * LEADER_RESTING_OPACITY : 0,
  };
}

// Scale for a sign that would fill too much of the view up close: full size
// from `fullSizeFrom` metres out, then shrinking with distance so its size on
// screen stops growing. Never below MIN_CLOSE_SCALE.
export const MIN_CLOSE_SCALE = 0.15;

export function closeScale(distance, fullSizeFrom) {
  return Math.min(1, Math.max(MIN_CLOSE_SCALE, distance / fullSizeFrom));
}

function smoothstep(edge0, edge1, value) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function genreLabels(genre) {
  const radius0 = genre.radius0 + GENRE_RADIAL_PADDING;
  const radius1 = genre.radius1 - GENRE_RADIAL_PADDING;
  const midRadius = (radius0 + radius1) / 2;
  const text = `${genre.name}\n${genre.workCount} works`;
  const natural = labelSpan(text, radius1 - radius0);
  const quarter = (genre.angle1 - genre.angle0) / GENRE_SIGN_COUNT;
  return Array.from({ length: GENRE_SIGN_COUNT }, (_, i) => {
    const mid = genre.angle0 + i * quarter;
    const { angle0, angle1, radiusInner, radiusOuter } = fittedArc({
      midAngle: mid, midRadius, maxSpan: Math.min(quarter * 0.45, 0.32), maxRadial: radius1 - radius0, natural,
    });
    return floorLabel({
      id: `genre-${i}`, kind: LABEL_KINDS.genre, text, color: PALETTE.lcarsGold,
      radius0: radiusInner, radius1: radiusOuter, angle0, angle1,
    });
  });
}

function sectionLabel(section, baysByRegion) {
  const firstShelf = firstShelfRadius(section, baysByRegion);
  const radius0 = section.radius0 + SECTION_RADIAL_PADDING;
  const radius1 = Math.max(radius0 + 0.3, firstShelf - SECTION_RADIAL_PADDING);
  const midRadius = (radius0 + radius1) / 2;
  const text = `${section.name} · ${section.workCount}`;
  const natural = labelSpan(text, Math.min(SECTION_MAX_RADIAL, radius1 - radius0));
  const span = section.angle1 - section.angle0;
  const { angle0, angle1, radiusInner, radiusOuter } = fittedArc({
    midAngle: (section.angle0 + section.angle1) / 2,
    midRadius,
    maxSpan: span * FLOOR_FIT,
    maxRadial: Math.min(SECTION_MAX_RADIAL, radius1 - radius0),
    natural,
  });
  return floorLabel({
    id: section.id, kind: LABEL_KINDS.section, text, color: section.tint ?? PALETTE.lcarsGold,
    radius0: radiusInner, radius1: radiusOuter, angle0, angle1,
  });
}

function firstShelfRadius(section, baysByRegion) {
  const prefix = section.id.replace('section-', 'group-');
  let front = SECTIONS_INNER_RADIUS + AISLE_WIDTH;
  for (const [regionId, regionBays] of baysByRegion) {
    if (!regionId.startsWith(`${prefix}-`) && regionId !== prefix) continue;
    for (const bay of regionBays) {
      front = Math.min(front, Math.hypot(bay.x, bay.z) - BAY.depth / 2);
    }
  }
  return front;
}

function bandHeight(index, count) {
  if (count <= 1) return (BAND_HEIGHT_MIN + BAND_HEIGHT_MAX) / 2;
  return BAND_HEIGHT_MIN + (index / (count - 1)) * (BAND_HEIGHT_MAX - BAND_HEIGHT_MIN);
}

function bandLabel(band, bandIndex, bandCount, section, bandBays) {
  // All of a section's band names stand in the clear aisle in front of the
  // first shelf, at unique headings and height tiers, so they read from the
  // booth. A leader runs to the nearest bay of that band, in world space.
  const midAngle = (band.angle0 + band.angle1) / 2;
  const radius = section.radius0 + BAND_AISLE_INSET;
  const text = `${band.name} · ${band.workCount}`;
  const { width, height } = labelSpan(text, BAND_SIGN_HEIGHT);
  const t = (bandIndex * GOLDEN_FRACTION) % 1;
  const maxOffset = Math.max(0, ((band.angle1 - band.angle0) / 2) * radius - WEDGE_SIDE_MARGIN - width / 2);
  const angle = midAngle + (t - 0.5) * 2 * maxOffset / radius;
  const x = radius * Math.cos(angle);
  const y = bandHeight(bandIndex, bandCount);
  const z = radius * Math.sin(angle);
  const target = nearestBay(bandBays, x, z);
  return {
    id: `band-${band.id}`,
    kind: LABEL_KINDS.band,
    text,
    color: PALETTE.lcarsAmber,
    placement: 'upright',
    x, y, z,
    width,
    height,
    fade: BAND_SIGN_FADE,
    anchor: target && { x: target.x, y: 0.05, z: target.z },
  };
}

function nearestBay(bays, x, z) {
  let nearest;
  let nearestDistance = Infinity;
  for (const bay of bays) {
    const distance = (bay.x - x) ** 2 + (bay.z - z) ** 2;
    if (distance < nearestDistance) {
      nearest = bay;
      nearestDistance = distance;
    }
  }
  return nearest;
}

function bayLabel(bay) {
  const text = wrapCaption(bay.caption);
  const lineCount = text.split('\n').length;
  const height = BAY_CAPTION_HEIGHT * ((lineCount * FONT_PIXELS + PAD_PIXELS) / (FONT_PIXELS + PAD_PIXELS));
  const { width } = labelSpan(text, height);
  // The top line stays where a one-line caption sat; extra lines grow down toward the shelf, so a phone frame keeps the whole caption.
  const lift = BAY_CAPTION_LIFT + (bay.id % 2 === 0 ? 0 : BAY_CAPTION_STAGGER) - (height - BAY_CAPTION_HEIGHT) / 2;
  return {
    id: `bay-${bay.id}`,
    kind: LABEL_KINDS.bay,
    text,
    color: PALETTE.lcarsLavender,
    placement: 'upright',
    x: bay.x,
    y: lift,
    z: bay.z,
    width,
    height,
    fade: BAY_CAPTION_FADE,
  };
}

function fittedArc({ midAngle, midRadius, maxSpan, maxRadial, natural }) {
  const scale = Math.min(1, maxRadial / natural.height, (maxSpan * midRadius) / natural.width);
  const radial = natural.height * scale;
  const halfSpan = (natural.width * scale) / (2 * midRadius);
  return {
    angle0: midAngle - halfSpan,
    angle1: midAngle + halfSpan,
    radiusInner: midRadius - radial / 2,
    radiusOuter: midRadius + radial / 2,
  };
}

function floorLabel({ id, kind, text, color, radius0, radius1, angle0, angle1 }) {
  const span = labelSpan(text, radius1 - radius0);
  return {
    id, kind, text, color, placement: 'floor',
    y: FLOOR_LABEL_LIFT, radius0, radius1, angle0, angle1,
    fade: floorSignFade(span.width),
    ...span,
  };
}

