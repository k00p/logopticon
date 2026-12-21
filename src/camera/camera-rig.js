// The three views from §2.7 and the smooth dolly between them. The booth stands
// on the ground at the center of the plane: the booth view looks out over the
// whole circle from standing eye height, orbit circles the booth from above, and walk
// starts at the foot of the booth. Reduced motion turns every dolly into a cut.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LookControls } from './look-controls.js';
import { WalkMover, EYE_HEIGHT } from './walk-mover.js';
import { TurnKeys } from './turn-keys.js';
import { zoomedFieldOfView } from './field-of-view.js';
import { BOOTH_LOOK_DROP } from './view-constants.js';
import { BOOTH } from '../scene/booth.js';
import { BAY, BOOK, BOOTH_RADIUS } from '../layout/dimensions.js';
import { DECK_PITCH } from '../layout/tower-layout.js';

export const CAMERA_MODES = Object.freeze({ booth: 'booth', orbit: 'orbit', walk: 'walk' });

const DOLLY_SECONDS = 2.1;
const MAX_ZOOM = 2.6;
const STAND_OFF_FROM_BAY = 1.7;
const ORBIT_HEIGHT_SHARE = 0.85; // camera height as a share of the camp radius
const ORBIT_DISTANCE_SHARE = 1.45;
const WALK_START_OFFSET = 1.6; // beyond the booth wall
// Eye-level deck, so the walk reticle lands on a spine rather than a gap.
const BOOK_LOOK_HEIGHT = BAY.deckHeights[1] + BOOK.height / 2;
// A tall layout (the tower) tips the booth view up toward it and lifts the orbit.
const TALL_LOOK_LIFT = 9;
const TALL_ORBIT_CENTER_SHARE = 0.4;
const TALL_ORBIT_DISTANCE_SHARE = 0.75;
const TALL_ORBIT_RISE_SHARE = 0.25; // orbit camera height above the tower's middle, per meter of distance
const TOWER_STAND_EYE_OVER_DECK = 0.25;
// With tag districts on the floor, the booth view tips up less so the districts
// stay in view, and the orbit circles the booth to show them all.
const DISTRICT_LOOK_LIFT = 2.5;
const DISTRICT_ORBIT_CENTER_HEIGHT = 2;
const DISTRICT_ORBIT_RISE_SHARE = 1.1; // orbit camera height per meter of distance, looking down on the ring

export class CameraRig {
  mode = CAMERA_MODES.booth;
  onModeChange = () => {};
  #camera;
  #camp;
  #focus;
  #hasDistricts = false;
  #isMotionReduced;
  #orbit;
  #look;
  #walk;
  #turn;
  #dolly;
  #zoom = 1;

  constructor(camera, element, { arrangement, isMotionReduced }) {
    this.#camera = camera;
    this.#camp = arrangement.camp;
    this.#focus = arrangement.focus;
    this.#isMotionReduced = isMotionReduced;
    this.#orbit = new OrbitControls(camera, element);
    Object.assign(this.#orbit, { enabled: false, enableDamping: true, maxPolarAngle: THREE.MathUtils.degToRad(84), minDistance: 3, maxDistance: 260 });
    this.#look = new LookControls(camera, element);
    this.#walk = new WalkMover(camera);
    this.#turn = new TurnKeys();
    this.#applyPose(this.#poseFor(CAMERA_MODES.booth));
    this.#enterMode(CAMERA_MODES.booth);
  }

  get isDollying() {
    return Boolean(this.#dolly);
  }

  // Keeps the lens matched to the window's shape, tall phone screens included.
  resize(width, height) {
    this.#camera.aspect = width / height;
    this.#applyLens();
  }

  // One-finger drag: look around in the booth and walk views.
  dragLook(drag) {
    if (!this.#dolly) this.#look.dragBy(drag);
  }

  // Two-finger pinch (ratio > 1 spreads): zoom the booth lens, or walk along
  // the line of sight. Orbit handles its own pinch.
  pinch(ratio) {
    if (this.#dolly) return;
    if (this.mode === CAMERA_MODES.booth) {
      this.#zoom = Math.min(MAX_ZOOM, Math.max(1, this.#zoom * ratio));
      this.#applyLens();
    } else if (this.mode === CAMERA_MODES.walk) {
      this.#walk.nudgeForward(ratio, this.#look.yaw);
    }
  }

  // The on-screen thumbstick's vector while walking.
  setWalkStick(vector) {
    this.#walk.setStick(vector);
  }

  // The touch lift buttons while walking: 1 flies up, -1 down, 0 stops.
  setWalkLift(direction) {
    this.#walk.setLift(direction);
  }

  setMode(mode) {
    if (!(mode in CAMERA_MODES)) throw new Error(`Unknown camera mode "${mode}"`);
    this.#dollyTo(this.#poseFor(mode), mode);
  }

  // Retargets the views for another layout and glides the booth or orbit view there.
  setArrangement({ camp, focus, districts = [] }) {
    this.#camp = camp;
    this.#focus = focus;
    this.#hasDistricts = districts.length > 0;
    if (this.mode !== CAMERA_MODES.walk) this.setMode(this.mode);
  }

  // A radial bay stands on the ground; a tower bay stands at its floor's height (bay.y).
  standBefore(bay) {
    const front = new THREE.Vector3(Math.sin(bay.rotationY), 0, Math.cos(bay.rotationY));
    const isRaised = bay.y !== undefined;
    const lookY = isRaised ? bay.y + (bay.deckCount * DECK_PITCH) / 2 : BOOK_LOOK_HEIGHT;
    const eyeY = isRaised ? Math.max(EYE_HEIGHT, lookY + TOWER_STAND_EYE_OVER_DECK) : EYE_HEIGHT;
    const position = new THREE.Vector3(bay.x, eyeY, bay.z).addScaledVector(front, STAND_OFF_FROM_BAY);
    this.#dollyTo(poseLookingAt(position, new THREE.Vector3(bay.x, lookY, bay.z)), CAMERA_MODES.walk);
  }

  // Holds a top-down orbit pose for the play harness. Controls stay off so the
  // next frame does not pull the camera back to the last orbit angle.
  holdOrbitAt(position) {
    this.#dolly = undefined;
    this.#exitControls();
    this.mode = CAMERA_MODES.orbit;
    this.#applyPose(poseLookingAt(new THREE.Vector3(...position), this.#orbitCenter()));
    this.onModeChange(this.mode);
  }

  update(seconds) {
    if (this.#dolly) this.#advanceDolly(seconds);
    else if (this.mode === CAMERA_MODES.orbit) {
      if (this.#orbit.enabled) this.#orbit.update();
    } else if (this.mode === CAMERA_MODES.walk) this.#walk.update(seconds, this.#look.yaw);
    else this.#look.rotateYaw(this.#turn.yawChange(seconds));
  }

  #isTall() {
    return this.#focus.height > 0;
  }

  #orbitCenter() {
    const { x, z, height } = this.#focus;
    if (this.#hasDistricts) return new THREE.Vector3(0, DISTRICT_ORBIT_CENTER_HEIGHT, 0);
    return new THREE.Vector3(x, height * TALL_ORBIT_CENTER_SHARE, z);
  }

  #poseFor(mode) {
    const center = this.#orbitCenter();
    const orbitDistance = Math.max(this.#camp.radius * ORBIT_DISTANCE_SHARE, this.#focus.height * TALL_ORBIT_DISTANCE_SHARE);
    const orbitHeight = this.#orbitHeight(center, orbitDistance);
    const boothLookY = this.#boothLookY();
    const poses = {
      [CAMERA_MODES.booth]: () => poseLookingAt(
        new THREE.Vector3(0, BOOTH.eyeHeight, 0),
        new THREE.Vector3(this.#focus.x, boothLookY, -this.#camp.radius),
      ),
      [CAMERA_MODES.orbit]: () => poseLookingAt(
        new THREE.Vector3(center.x, orbitHeight, center.z + orbitDistance),
        center,
      ),
      [CAMERA_MODES.walk]: () => poseLookingAt(
        new THREE.Vector3(0, EYE_HEIGHT, -(BOOTH_RADIUS + WALK_START_OFFSET)),
        new THREE.Vector3(0, 1.2, -this.#camp.radius),
      ),
    };
    return poses[mode]();
  }

  #orbitHeight(center, orbitDistance) {
    if (this.#hasDistricts) return orbitDistance * DISTRICT_ORBIT_RISE_SHARE;
    return this.#isTall() ? center.y + orbitDistance * TALL_ORBIT_RISE_SHARE : this.#camp.radius * ORBIT_HEIGHT_SHARE;
  }

  #boothLookY() {
    if (this.#hasDistricts) return BOOTH.eyeHeight + DISTRICT_LOOK_LIFT;
    return this.#isTall() ? BOOTH.eyeHeight + TALL_LOOK_LIFT : BOOTH.eyeHeight - BOOTH_LOOK_DROP;
  }

  #dollyTo(pose, mode) {
    this.#exitControls();
    if (this.#isMotionReduced()) {
      this.#applyPose(pose);
      this.#enterMode(mode);
      return;
    }
    this.#dolly = {
      from: { position: this.#camera.position.clone(), quaternion: this.#camera.quaternion.clone() },
      to: pose,
      mode,
      elapsed: 0,
    };
  }

  #advanceDolly(seconds) {
    const dolly = this.#dolly;
    if (this.#isMotionReduced()) {
      this.#applyPose(dolly.to);
      this.#dolly = undefined;
      this.#enterMode(dolly.mode);
      return;
    }
    dolly.elapsed += seconds;
    const t = easeInOutCubic(Math.min(dolly.elapsed / DOLLY_SECONDS, 1));
    this.#camera.position.lerpVectors(dolly.from.position, dolly.to.position, t);
    this.#camera.quaternion.slerpQuaternions(dolly.from.quaternion, dolly.to.quaternion, t);
    if (t < 1) return;
    this.#dolly = undefined;
    this.#enterMode(dolly.mode);
  }

  #applyLens() {
    this.#camera.fov = zoomedFieldOfView(this.#camera.aspect, this.#zoom);
    this.#camera.updateProjectionMatrix();
  }

  #applyPose(pose) {
    this.#camera.position.copy(pose.position);
    this.#camera.quaternion.copy(pose.quaternion);
  }

  #exitControls() {
    this.#walk.setStick({ x: 0, y: 0 });
    this.#walk.setLift(0);
    this.#zoom = 1;
    this.#applyLens();
    this.#orbit.enabled = false;
    this.#look.enabled = false;
    this.#walk.enabled = false;
    this.#turn.enabled = false;
  }

  #enterMode(mode) {
    this.mode = mode;
    if (mode === CAMERA_MODES.orbit) {
      this.#orbit.target.copy(this.#orbitCenter());
      this.#orbit.enabled = true;
    } else {
      this.#look.syncFromCamera();
      this.#look.enabled = true;
      this.#walk.enabled = mode === CAMERA_MODES.walk;
      this.#walk.syncAltitude();
      this.#turn.enabled = mode === CAMERA_MODES.booth;
    }
    this.onModeChange(mode);
  }
}

function poseLookingAt(position, target) {
  const matrix = new THREE.Matrix4().lookAt(position, target, new THREE.Vector3(0, 1, 0));
  return { position, quaternion: new THREE.Quaternion().setFromRotationMatrix(matrix) };
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
