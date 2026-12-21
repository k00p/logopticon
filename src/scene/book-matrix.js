// Where a book stands on the plane, as a transform.

import * as THREE from 'three';

export function bookMatrixOf(book) {
  const [x, y, z] = book.position;
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), book.rotationY),
    new THREE.Vector3(1, 1, 1),
  );
}
