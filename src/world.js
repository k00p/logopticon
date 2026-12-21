// Assembles the Akashic plane: backdrop, grid, booth and books, plus the
// scenery of the current arrangement (the radial floor's regions, shelves and
// captions, or the tower's frame and signs with the districts of the toggled
// tags or the active lens). Each new arrangement builds fresh scenery; the
// previous scenery is freed when it is replaced.

import * as THREE from 'three';
import { PALETTE } from './palette.js';
import { createBackdrop } from './scene/backdrop.js';
import { createGridFloor } from './scene/grid-floor.js';
import { createBooth } from './scene/booth.js';
import { createRadialFloor } from './scene/radial-floor.js';
import { createShelfWireframes } from './scene/shelf-wireframes.js';
import { createBookMeshes } from './scene/book-meshes.js';
import { createLabels } from './scene/labels.js';
import { createBookGlow } from './scene/book-glow.js';
import { createTowerScenery } from './scene/tower-scenery.js';
import { createDistrictScenery, tintOfDistrict } from './scene/district-scenery.js';
import { LAYOUTS } from './layout/layouts.js';

const HAZE_DENSITY = 0.0065;
const HAZE_MAGENTA_SHARE = 0.18;
const GLYPH_GLOW = 1.6;

// nameOf(slug) gives a tag's display name for the district signs.
export function createWorld(books, { nameOf }) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(
    new THREE.Color(PALETTE.voidMid).lerp(new THREE.Color(PALETTE.horizonMagenta), HAZE_MAGENTA_SHARE),
    HAZE_DENSITY,
  );
  const backdrop = createBackdrop();
  const grid = createGridFloor();
  const bookMeshes = createBookMeshes(books);
  const hoverGlow = createBookGlow();
  const selectedGlow = createBookGlow();
  scene.add(backdrop.object, grid.object, createBooth(), bookMeshes.object, hoverGlow.object, selectedGlow.object);
  const builders = {
    [LAYOUTS.radial]: createRadialScenery,
    [LAYOUTS.tower]: (arrangement) => createLivingScenery(arrangement, { nameOf }),
  };
  let active;
  let activeArrangement;
  // Always builds fresh scenery. LayoutSwitcher may hand back a cached
  // arrangement object after Tower, and a disposed Radial mesh must not return.
  const prepareScenery = (arrangement) => builders[arrangement.layout](arrangement);
  return {
    scene,
    bookMeshes,
    hoverGlow,
    selectedGlow,
    // Replaces the shown scenery with the arrangement's, fully risen.
    showScenery(arrangement) {
      if (arrangement === activeArrangement) {
        active.rise(1);
        return;
      }
      activeArrangement = arrangement;
      const next = prepareScenery(arrangement);
      if (active && active !== next) {
        scene.remove(active.object);
        disposeObject(active.object);
      }
      active = next;
      active.rise(1);
      scene.add(active.object);
    },
    riseScenery(progress) {
      active.rise(progress);
    },
    // Marks each book that carries two or more toggled tags with the tint of the
    // next district it also belongs to. A missing district is skipped.
    showGlyphs({ glyphs, districts }) {
      const districtById = new Map((districts ?? []).map((district) => [district.id, district]));
      const colors = new Map();
      for (const [bookId, tags] of glyphs ?? []) {
        const district = districtById.get(tags?.[1]);
        if (!district) continue;
        colors.set(bookId, new THREE.Color(tintOfDistrict(district)).multiplyScalar(GLYPH_GLOW));
      }
      bookMeshes.showGlyphs(colors);
    },
    labels: { tintCaption: (bayId, color) => active.tintCaption(bayId, color) },
    updateForCamera(camera) {
      backdrop.followCamera(camera);
      grid.followCamera(camera);
      active.fadeNearSigns(camera);
    },
  };
}

function createRadialScenery({ regions, bays }) {
  const object = new THREE.Group();
  const labels = createLabels({ regions, bays });
  object.add(createRadialFloor(regions), createShelfWireframes(bays), labels.object);
  return { object, fadeNearSigns: labels.fadeNearSigns, tintCaption: labels.tintCaption, rise: () => {} };
}

function createLivingScenery(arrangement, { nameOf }) {
  const tower = createTowerScenery(arrangement);
  const districts = createDistrictScenery(arrangement, { nameOf });
  const object = new THREE.Group();
  object.add(tower.object, districts.object);
  return {
    object,
    rise: districts.rise,
    fadeNearSigns(camera) {
      tower.fadeNearSigns(camera);
      districts.fadeNearSigns(camera);
    },
    tintCaption(bayId, color) {
      tower.tintCaption(bayId, color);
      districts.tintCaption(bayId, color);
    },
  };
}

function disposeObject(object) {
  object.traverse((node) => {
    node.geometry?.dispose();
    node.material?.map?.dispose();
    node.material?.dispose();
  });
}
