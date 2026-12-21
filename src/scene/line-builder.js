// Collects colored line segments and turns them into one LineSegments draw call.

import * as THREE from 'three';

export class LineBuilder {
  #positions = [];
  #colors = [];

  addSegment(from, to, color) {
    this.#positions.push(...from, ...to);
    this.#colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
  }

  addLoop(points, color) {
    points.forEach((point, index) => this.addSegment(point, points[(index + 1) % points.length], color));
  }

  build(materialOptions = {}) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.#positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.#colors, 3));
    return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ vertexColors: true, ...materialOptions }));
  }
}
