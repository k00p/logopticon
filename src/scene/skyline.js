// A synthwave neon cityscape on the horizon opposite the sun, as a landmark for
// navigation. It reads very differently from the mountains: hard rectangular
// towers, rows of lit windows, neon edges and a few standout towers with
// crowns and spires. Cheap by design: one instanced mesh with a procedural
// window shader, plus merged line segments. No textures or models.

import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { LineBuilder } from './line-builder.js';

const CITY = Object.freeze({
  distance: 1100,
  arcDegrees: 64,
  blockCount: 150,
  minWidth: 22,
  maxWidth: 58,
  minHeight: 28,
  maxHeight: 120,
  haze: 0.3, // share of horizon-violet mixed into the far city
});

// Hand-placed landmarks, as an angle on the arc (degrees from straight behind
// the booth), footprint and height. `crown` and `spire` set the neon accents.
const STANDOUT_TOWERS = Object.freeze([
  { angle: -4, width: 44, height: 215, crown: PALETTE.horizonMagenta, spire: 55, tiers: [1, 0.78, 0.5] },
  { angle: 13, width: 54, height: 165, crown: PALETTE.gridCyan, spire: 0, tiers: [1, 0.7] },
  { angle: -19, width: 78, height: 135, crown: PALETTE.lcarsGold, spire: 28, tiers: [1] },
]);

const WINDOW_COLORS = Object.freeze([PALETTE.lcarsGold, PALETTE.gridCyan, PALETTE.horizonMagenta, PALETTE.sunMid]);
const EDGE_COLORS = Object.freeze([PALETTE.gridCyan, PALETTE.gridMagenta, PALETTE.shelfViolet]);
const CROWN_THICKNESS = 3;
const SPIRE_BEACON = 5;

export function createSkyline() {
  const towers = [...skylineBlocks(), ...STANDOUT_TOWERS.flatMap(towerTiers)];
  const group = new THREE.Group();
  group.add(createBodies(towers), createNeonEdges(towers), ...createAccents());
  return group;
}

// Deterministic, so every bake of the world shows the same skyline.
function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function skylineBlocks() {
  const random = seededRandom(7);
  const blocks = [];
  for (let i = 0; i < CITY.blockCount; i += 1) {
    const angle = (i / (CITY.blockCount - 1) - 0.5) * CITY.arcDegrees + (random() - 0.5) * 0.5;
    // Taller toward the middle of the arc, like a downtown.
    const downtown = 1 - Math.abs(angle) / (CITY.arcDegrees / 2);
    const height = CITY.minHeight + (CITY.maxHeight - CITY.minHeight) * random() * (0.35 + 0.65 * downtown);
    const width = CITY.minWidth + (CITY.maxWidth - CITY.minWidth) * random();
    blocks.push({ angle, width, height, depth: width * (0.8 + 0.5 * random()) });
    if (random() < 0.3) blocks.push({ angle: angle + 0.15, width: width * 0.6, height: height * (0.5 + 0.4 * random()), depth: width * 0.6 });
  }
  return blocks;
}

function towerTiers(tower) {
  return tower.tiers.map((share, index) => ({
    angle: tower.angle,
    width: tower.width * (index === 0 ? 1 : share),
    depth: tower.width * (index === 0 ? 1 : share),
    height: tower.height * tierHeightShare(tower.tiers.length, index),
  }));
}

// Tiers stack from a stout base (62% of the height) up to the full height.
const BASE_TIER_HEIGHT_SHARE = 0.62;

function tierHeightShare(tierCount, index) {
  if (tierCount === 1) return 1;
  return BASE_TIER_HEIGHT_SHARE + ((1 - BASE_TIER_HEIGHT_SHARE) * index) / (tierCount - 1);
}

// Places a tower on the arc behind the booth (+Z), facing the center.
function placement(tower, height = tower.height) {
  const angle = THREE.MathUtils.degToRad(tower.angle);
  return {
    position: new THREE.Vector3(Math.sin(angle) * CITY.distance, height / 2, Math.cos(angle) * CITY.distance),
    rotationY: angle + Math.PI,
  };
}

function matrixOf(tower) {
  const { position, rotationY } = placement(tower);
  return new THREE.Matrix4().compose(
    position,
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotationY),
    new THREE.Vector3(tower.width, tower.height, tower.depth ?? tower.width),
  );
}

function createBodies(towers) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), windowMaterial(), towers.length);
  towers.forEach((tower, index) => mesh.setMatrixAt(index, matrixOf(tower)));
  mesh.frustumCulled = false;
  return mesh;
}

function windowMaterial() {
  const color = (hex) => new THREE.Color(hex);
  return new THREE.ShaderMaterial({
    uniforms: {
      wall: { value: color(PALETTE.lcarsBlack) },
      glow: { value: color(PALETTE.horizonViolet) },
      haze: { value: color(PALETTE.horizonViolet) },
      hazeShare: { value: CITY.haze },
      windowColors: { value: WINDOW_COLORS.map(color) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vMeters;
      varying vec3 vNormalLocal;
      varying float vSeed;
      varying float vHeightShare;
      void main() {
        vec3 scale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vMeters = position * scale;
        vNormalLocal = normal;
        vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
        vHeightShare = position.y + 0.5;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 wall, glow, haze;
      uniform float hazeShare;
      uniform vec3 windowColors[${WINDOW_COLORS.length}];
      varying vec3 vMeters;
      varying vec3 vNormalLocal;
      varying float vSeed;
      varying float vHeightShare;
      const vec2 WINDOW_CELL = vec2(3.4, 4.2);
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      void main() {
        bool isRoof = abs(vNormalLocal.y) > 0.5;
        float across = abs(vNormalLocal.x) > 0.5 ? vMeters.z : vMeters.x;
        vec2 cell = vec2(across, vMeters.y) / WINDOW_CELL;
        vec2 id = floor(cell) + vSeed * 97.0;
        vec2 inCell = fract(cell);
        float pane = step(0.2, inCell.x) * step(inCell.x, 0.8) * step(0.22, inCell.y) * step(inCell.y, 0.72);
        float isLit = step(0.42, hash(id)) * (isRoof ? 0.0 : 1.0);
        int pick = int(floor(hash(id + 3.7) * ${WINDOW_COLORS.length}.0));
        vec3 windowColor = windowColors[0];
        for (int i = 1; i < ${WINDOW_COLORS.length}; i++) if (i == pick) windowColor = windowColors[i];
        vec3 body = mix(wall, glow * 0.5, pow(1.0 - vHeightShare, 3.0));
        vec3 color = body + windowColor * pane * isLit * 1.1;
        gl_FragColor = vec4(mix(color, haze, hazeShare), 1.0);
      }`,
  });
}

function createNeonEdges(towers) {
  const lines = new LineBuilder();
  const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)).attributes.position;
  towers.forEach((tower, index) => {
    const color = new THREE.Color(EDGE_COLORS[index % EDGE_COLORS.length]);
    const matrix = matrixOf(tower);
    for (let v = 0; v < edges.count; v += 2) {
      const from = new THREE.Vector3().fromBufferAttribute(edges, v).applyMatrix4(matrix);
      const to = new THREE.Vector3().fromBufferAttribute(edges, v + 1).applyMatrix4(matrix);
      lines.addSegment(from.toArray(), to.toArray(), color);
    }
  });
  const neon = lines.build({ fog: false });
  neon.frustumCulled = false;
  return neon;
}

// Crowns and spires: bright emissive accents that mark the standout towers.
function createAccents() {
  return STANDOUT_TOWERS.flatMap((tower) => {
    const { position, rotationY } = placement(tower);
    const topWidth = tower.width * (tower.tiers.length === 1 ? 1 : tower.tiers.at(-1)) * 1.04;
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(topWidth, CROWN_THICKNESS, topWidth),
      new THREE.MeshBasicMaterial({ color: tower.crown, fog: false }),
    );
    crown.position.set(position.x, tower.height - CROWN_THICKNESS / 2, position.z);
    crown.rotation.y = rotationY;
    const accents = [crown];
    if (tower.spire > 0) accents.push(...spireOf(tower, crown.position));
    return accents;
  });
}

function spireOf(tower, crownPosition) {
  const base = crownPosition.clone().setY(tower.height);
  const mast = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([base, base.clone().setY(tower.height + tower.spire)]),
    new THREE.LineBasicMaterial({ color: tower.crown, fog: false }),
  );
  const beacon = new THREE.Mesh(
    new THREE.BoxGeometry(SPIRE_BEACON, SPIRE_BEACON, SPIRE_BEACON),
    new THREE.MeshBasicMaterial({ color: PALETTE.sunCore, fog: false }),
  );
  beacon.position.copy(base).setY(tower.height + tower.spire);
  return [mast, beacon];
}
