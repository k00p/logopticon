// The neon perspective grid. A large plane follows the camera; the lines are
// computed from world coordinates so they stay put while the plane moves.

import * as THREE from 'three';
import { PALETTE } from '../palette.js';

const PLANE_SIZE = 6000;
const MAJOR_SPACING = 8;
const MINOR_SPACING = 2;

export function createGridFloor() {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      base: { value: new THREE.Color(PALETTE.floorBase) },
      major: { value: new THREE.Color(PALETTE.gridMagenta) },
      minor: { value: new THREE.Color(PALETTE.gridCyan) },
      haze: { value: new THREE.Color(PALETTE.horizonViolet) },
      cameraPosition2: { value: new THREE.Vector2() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 base, major, minor, haze;
      uniform vec2 cameraPosition2;
      varying vec3 vWorld;
      float gridLine(vec2 coord, float spacing) {
        vec2 cell = coord / spacing;
        vec2 width = fwidth(cell);
        vec2 line = abs(fract(cell - 0.5) - 0.5) / width;
        float strength = 1.0 - min(min(line.x, line.y), 1.0);
        float alias = clamp(1.0 - max(width.x, width.y) * 1.5, 0.0, 1.0);
        return strength * alias;
      }
      void main() {
        float distance = length(vWorld.xz - cameraPosition2);
        float nearGlow = exp(-distance / 140.0);
        vec3 color = base;
        color += minor * gridLine(vWorld.xz, ${MINOR_SPACING.toFixed(1)}) * 0.12 * nearGlow;
        color += major * gridLine(vWorld.xz, ${MAJOR_SPACING.toFixed(1)}) * (0.18 + 0.5 * nearGlow);
        color = mix(color, haze * 0.6, smoothstep(250.0, 1400.0, distance));
        gl_FragColor = vec4(color, 1.0);
      }`,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(PLANE_SIZE, PLANE_SIZE), material);
  plane.rotation.x = -Math.PI / 2;
  return {
    object: plane,
    followCamera(camera) {
      plane.position.set(camera.position.x, 0, camera.position.z);
      material.uniforms.cameraPosition2.value.set(camera.position.x, camera.position.z);
    },
  };
}
