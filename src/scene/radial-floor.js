// Shaded regions on the ground, laid out as a radial treemap around the booth:
// the genre ring, section wedges, and shelf-group bands. Each region has a soft
// translucent fill and a brighter neon outline (§2.6).

import * as THREE from 'three';
import { PALETTE, UNCLASSIFIED_REGION_SHADES } from '../palette.js';
import { LineBuilder } from './line-builder.js';
import { arcPoints, sectorFillMesh, sectorOutline } from './floor-sectors.js';

const FILL_OPACITY = 0.13;
const GENRE_FILL_OPACITY = 0.22;
const GENRE_COLOR = new THREE.Color(PALETTE.lcarsGold);
const SECTION_COLOR = new THREE.Color(PALETTE.lcarsLilac);

export function createRadialFloor(regions) {
  const bands = regions.filter((region) => region.kind !== 'genre' && region.kind !== 'section');
  const group = new THREE.Group();
  group.add(createFills(regions, bands), createOutlines(regions, bands));
  return group;
}

function shadeAt(index) {
  return new THREE.Color(UNCLASSIFIED_REGION_SHADES[index % UNCLASSIFIED_REGION_SHADES.length]);
}

function createFills(regions, bands) {
  const genre = regions.find((region) => region.kind === 'genre');
  const group = new THREE.Group();
  group.add(
    sectorFillMesh([{ region: genre, color: GENRE_COLOR }], GENRE_FILL_OPACITY),
    sectorFillMesh(bands.map((region, index) => ({ region, color: shadeAt(index) })), FILL_OPACITY),
  );
  return group;
}

function createOutlines(regions, bands) {
  const lines = new LineBuilder();
  bands.forEach((region, index) => lines.addLoop(sectorOutline(region), shadeAt(index)));
  for (const region of regions.filter((r) => r.kind === 'section')) lines.addLoop(sectorOutline(region), SECTION_COLOR);
  const genre = regions.find((region) => region.kind === 'genre');
  lines.addLoop(arcPoints(genre.radius0, genre.angle0, genre.angle1), GENRE_COLOR);
  lines.addLoop(arcPoints(genre.radius1, genre.angle0, genre.angle1), GENRE_COLOR);
  return lines.build({ transparent: true, opacity: 0.9 });
}
