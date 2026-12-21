// Captions drawn to canvas textures (§2.4). Genre and section names are painted
// flat on the floor of their ring or wedge, reading outward from the booth.
// Band and bay captions stay upright, staggered so they do not cover each other
// or the floor names. Text is drawn white and tinted through the material, so a
// bay caption can be re-tinted for the hover glow.

import * as THREE from 'three';
import { fadedOpacities, LABEL_FONT_FAMILY, LABEL_KINDS, LEADER_RESTING_OPACITY, planLabels } from '../layout/label-plan.js';
import { PALETTE } from '../palette.js';

export { LABEL_FONT_FAMILY };

const FONT_PIXELS = 64;
const PADDING_PIXELS = 18;
const LEADER_COLOR = new THREE.Color(PALETTE.lcarsAmber);

export function createLabels({ regions, bays }) {
  const group = new THREE.Group();
  const plan = planLabels({ regions, bays });
  const signs = [];
  const captions = new Map();

  for (const label of plan) {
    if (label.placement === 'floor') {
      const mesh = createFloorLabel(label);
      signs.push({ object: mesh, fadeFrom: mesh.userData.fadeFrom, label });
      group.add(mesh);
      continue;
    }
    const sprite = createTextSprite(label.text, { worldHeight: label.height, color: label.color });
    sprite.position.set(label.x, label.y, label.z);
    if (label.kind === LABEL_KINDS.bay) captions.set(Number(label.id.replace('bay-', '')), sprite);
    const leader = label.anchor && createLeader(
      [label.x, label.y - label.height / 2, label.z],
      [label.anchor.x, label.anchor.y, label.anchor.z],
    );
    signs.push({ object: sprite, leader, fadeFrom: sprite.position, label });
    group.add(sprite);
    if (leader) group.add(leader);
  }

  return {
    object: group,
    fadeNearSigns(camera) {
      for (const { object, leader, fadeFrom, label } of signs) {
        const origin = fadeFrom ?? object.userData.fadeFrom ?? object.position;
        const faded = fadedOpacities(label, origin.distanceTo(camera.position));
        setOpacity(object, faded.label);
        object.visible = faded.label > 0;
        if (leader) {
          setOpacity(leader, faded.leader);
          leader.visible = faded.label > 0;
        }
      }
    },
    // Tints one bay's caption (a THREE.Color, may exceed 1 to glow); no color restores it.
    tintCaption(bayId, color) {
      const caption = captions.get(bayId);
      if (!caption) return; // a bay of another layout
      caption.material.color.copy(color ?? caption.userData.restingColor);
    },
  };
}

function setOpacity(object, opacity) {
  if (object.material) object.material.opacity = opacity;
}

function createLeader(from, to) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([...from, ...to], 3));
  return new THREE.Line(geometry, new THREE.LineBasicMaterial({
    color: LEADER_COLOR,
    transparent: true,
    opacity: LEADER_RESTING_OPACITY,
    depthWrite: false,
  }));
}

function createFloorLabel(label) {
  const texture = textTexture(label.text);
  const geometry = annularStrip(label.radius0, label.radius1, label.angle0, label.angle1);
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    color: label.color,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geometry, material);
  const midAngle = (label.angle0 + label.angle1) / 2;
  const midRadius = (label.radius0 + label.radius1) / 2;
  mesh.position.y = label.y;
  // Geometry is in world XZ; the mesh origin stays at 0 so we store the
  // readable mid-point for the walk-up fade.
  mesh.userData.fadeFrom = new THREE.Vector3(
    midRadius * Math.cos(midAngle), label.y, midRadius * Math.sin(midAngle),
  );
  return mesh;
}

function annularStrip(radius0, radius1, angle0, angle1, segments = 24) {
  const positions = [];
  const uvs = [];
  const indexes = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const angle = angle0 + t * (angle1 - angle0);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    positions.push(radius0 * cos, 0, radius0 * sin, radius1 * cos, 0, radius1 * sin);
    uvs.push(t, 0, t, 1);
    if (i === 0) continue;
    const a = (i - 1) * 2;
    indexes.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indexes);
  return geometry;
}

export function createTextSprite(text, { worldHeight, worldWidth, color }) {
  const texture = textTexture(text);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, color, transparent: true, depthWrite: false }));
  sprite.userData.restingColor = sprite.material.color.clone();
  const width = worldWidth ?? worldHeight * (texture.image.width / texture.image.height);
  sprite.scale.set(width, worldHeight, 1);
  return sprite;
}

function textTexture(text) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  const font = `600 ${FONT_PIXELS}px ${LABEL_FONT_FAMILY}, 'Arial Narrow', sans-serif`;
  context.font = font;
  const lines = text.toUpperCase().split('\n');
  canvas.width = Math.ceil(Math.max(...lines.map((line) => context.measureText(line).width))) + PADDING_PIXELS * 2;
  canvas.height = lines.length * FONT_PIXELS + PADDING_PIXELS;
  context.font = font;
  context.textBaseline = 'middle';
  context.textAlign = 'center';
  context.lineJoin = 'round';
  context.lineWidth = 8;
  context.strokeStyle = 'rgba(0, 0, 0, 0.7)';
  context.fillStyle = '#ffffff';
  const x = canvas.width / 2;
  lines.forEach((line, index) => {
    const y = PADDING_PIXELS / 2 + FONT_PIXELS * (index + 0.5);
    context.strokeText(line, x, y);
    context.fillText(line, x, y);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
