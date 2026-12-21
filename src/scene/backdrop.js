// Sky dome, striped sun, mountain ridges and the neon skyline opposite the sun. They sit at "infinity": each frame
// they follow the camera across the plane so you never reach the horizon.

import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { createSkyline } from './skyline.js';

const SKY_RADIUS = 2400;
const SUN = Object.freeze({ distance: 1500, radius: 360, height: 150 });
const MOUNTAINS = Object.freeze({ distance: 1200, arcDegrees: 130, segments: 220, peak: 150, valley: 26 });

const color = (hex) => new THREE.Color(hex);

export function createBackdrop() {
  const group = new THREE.Group();
  group.add(createSky(), createSun(), ...createMountains(), createSkyline());
  return {
    object: group,
    followCamera(camera) {
      group.position.set(camera.position.x, 0, camera.position.z);
    },
  };
}

function createSky() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      zenith: { value: color(PALETTE.voidZenith) },
      mid: { value: color(PALETTE.voidMid) },
      horizonViolet: { value: color(PALETTE.horizonViolet) },
      horizonMagenta: { value: color(PALETTE.horizonMagenta) },
      ground: { value: color(PALETTE.floorBase) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 zenith, mid, horizonViolet, horizonMagenta, ground;
      varying vec3 vDirection;
      void main() {
        float h = vDirection.y;
        vec3 sky = mix(horizonMagenta * 0.55, horizonViolet, smoothstep(0.0, 0.05, h));
        sky = mix(sky, mid, smoothstep(0.05, 0.28, h));
        sky = mix(sky, zenith, smoothstep(0.28, 0.85, h));
        gl_FragColor = vec4(h < 0.0 ? ground : sky, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 48, 24), material);
  sky.renderOrder = -2;
  return sky;
}

function createSun() {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      core: { value: color(PALETTE.sunCore) },
      middle: { value: color(PALETTE.sunMid) },
      outer: { value: color(PALETTE.sunOuter) },
      stripeGap: { value: color(PALETTE.voidMid) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 core, middle, outer, stripeGap;
      varying vec2 vUv;
      const float STRIPE_TOP = 0.56;
      const float STRIPE_COUNT = 15.0;
      void main() {
        vec2 centered = vUv - 0.5;
        float radius = length(centered);
        if (radius > 0.5) discard;
        vec3 body = mix(outer, middle, smoothstep(0.1, 0.55, vUv.y));
        body = mix(body, core, smoothstep(0.55, 0.95, vUv.y));
        float bandDepth = clamp((STRIPE_TOP - vUv.y) / STRIPE_TOP, 0.0, 1.0);
        float gapWidth = mix(0.08, 0.55, bandDepth);
        bool isGap = vUv.y < STRIPE_TOP && fract(vUv.y * STRIPE_COUNT) < gapWidth;
        float edge = smoothstep(0.5, 0.48, radius);
        gl_FragColor = vec4(isGap ? stripeGap : body * 1.15, edge);
      }`,
  });
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(SUN.radius * 2, SUN.radius * 2), material);
  sun.position.set(0, SUN.height, -SUN.distance);
  sun.renderOrder = -1;
  return sun;
}

function createMountains() {
  const ridge = [];
  const fill = [];
  const arc = THREE.MathUtils.degToRad(MOUNTAINS.arcDegrees);
  for (let i = 0; i <= MOUNTAINS.segments; i += 1) {
    const t = i / MOUNTAINS.segments;
    const angle = (t - 0.5) * arc;
    const height = mountainHeightAt(t);
    const x = Math.sin(angle) * MOUNTAINS.distance;
    const z = -Math.cos(angle) * MOUNTAINS.distance;
    ridge.push(x, height, z);
    fill.push(x, height, z, x, -10, z);
  }
  const fillGeometry = new THREE.BufferGeometry();
  fillGeometry.setAttribute('position', new THREE.Float32BufferAttribute(fill, 3));
  fillGeometry.setIndex(stripIndices(MOUNTAINS.segments));
  const mass = new THREE.Mesh(fillGeometry, new THREE.MeshBasicMaterial({ color: PALETTE.mountainFill, side: THREE.DoubleSide }));
  const ridgeGeometry = new THREE.BufferGeometry();
  ridgeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(ridge, 3));
  const ridgeLine = new THREE.Line(ridgeGeometry, new THREE.LineBasicMaterial({ color: PALETTE.mountainRidge }));
  return [mass, ridgeLine];
}

// Jagged peaks left and right, a low saddle under the sun.
function mountainHeightAt(t) {
  const fromCenter = Math.abs(t - 0.5) * 2;
  const envelope = MOUNTAINS.valley + (MOUNTAINS.peak - MOUNTAINS.valley) * Math.sin(Math.min(fromCenter * 1.6, 1) * Math.PI / 2);
  const jag = 0.55 + 0.25 * Math.sin(t * 61) + 0.15 * Math.sin(t * 173 + 1.3) + 0.05 * Math.sin(t * 419);
  return envelope * jag * (1 - Math.pow(fromCenter, 6));
}

function stripIndices(segments) {
  const indices = [];
  for (let i = 0; i < segments; i += 1) {
    const top = i * 2;
    indices.push(top, top + 1, top + 2, top + 1, top + 3, top + 2);
  }
  return indices;
}
