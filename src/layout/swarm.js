// The swarm (vision §2, phase L3): books school to their new shelves like
// fish. Books bound for the same shelf form one school. Each school swims one
// shared curved path that lifts off the floor and bends to one side, so its
// books share a heading (alignment, the strongest fish rule). On the way the
// school draws together (cohesion) while every book keeps its own place in
// it (separation). Each book beats a small tail wiggle, schools set off at
// different moments, and every book lands exactly on its slot.
//
// The path is planned once per move, so a frame costs one short sum per book,
// no neighbour search and no allocation.

export const SWARM_SECONDS = 3.2;
const SCHOOL_DELAY_SHARE = 0.22; // the latest school leaves this share of the move late
const BOOK_DELAY_SHARE = 0.06; // stragglers inside a school
const LIFT_PER_METER = 0.22;
const MAX_LIFT = 7;
const BEND_PER_METER = 0.18;
const TIGHTEN = 0.6; // share the school shrinks by at the middle of its swim
const WIGGLE_METERS = 0.09;
const WIGGLE_RADIANS = 0.3;
const TAIL_BEATS = 3;
const STILL_METERS = 1e-6;

// from and to: arrays of { position: [x, y, z], rotationY }, index by book;
// each to slot also carries the bayId that names its school.
export function planSwarm(from, to) {
  const members = Map.groupBy(to.map((_, index) => index), (index) => to[index].bayId);
  const schools = [...members.entries()].map(([bayId, indexes]) => planSchool(bayId, indexes, from, to));
  const schoolOf = new Array(to.length);
  schools.forEach((school) => school.indexes.forEach((index) => { schoolOf[index] = school; }));
  const books = to.map((slot, index) => planBook(index, from[index], slot, schoolOf[index]));
  return { seconds: SWARM_SECONDS, books };
}

// Where book `index` is `elapsed` seconds into the move, as a new placement.
export function swarmPlacementAt(plan, index, elapsed) {
  const placement = { position: [0, 0, 0], rotationY: 0 };
  placeSwarmBook(plan, index, elapsed, placement);
  return placement;
}

// Writes the same placement into target.position (an [x, y, z] array the target
// owns) and target.rotationY. It allocates nothing, so a frame of 1,126 books
// makes no garbage.
export function placeSwarmBook(plan, index, elapsed, target) {
  const book = plan.books[index];
  const s = smootherstep((elapsed / plan.seconds - book.delay) / book.span);
  if (book.isStill || s <= 0 || s >= 1) {
    const end = s >= 1 && !book.isStill ? book.to : book.from;
    copyInto(target.position, end.position);
    target.rotationY = end.rotationY;
    return;
  }
  const [p0, p1, p2] = book.school.path;
  const a = (1 - s) ** 2;
  const b = 2 * (1 - s) * s;
  const c = s ** 2;
  const dx = 2 * (1 - s) * (p1[0] - p0[0]) + 2 * s * (p2[0] - p1[0]);
  const dz = 2 * (1 - s) * (p1[2] - p0[2]) + 2 * s * (p2[2] - p1[2]);
  const flatLength = Math.hypot(dx, dz) || 1;
  const swimming = Math.sin(Math.PI * s);
  const tighten = 1 - TIGHTEN * swimming;
  const tail = Math.sin(2 * Math.PI * TAIL_BEATS * s + book.phase) * swimming;
  const sideX = dz / flatLength;
  const sideZ = -dx / flatLength;
  for (let axis = 0; axis < 3; axis += 1) {
    const lead = a * p0[axis] + b * p1[axis] + c * p2[axis];
    const offset = book.fromOffset[axis] + (book.toOffset[axis] - book.fromOffset[axis]) * s;
    const side = axis === 0 ? sideX : axis === 2 ? sideZ : 0;
    target.position[axis] = lead + offset * tighten + side * tail * WIGGLE_METERS;
  }
  const settled = turnToward(book.from.rotationY, book.to.rotationY, s);
  const heading = Math.atan2(dx, dz) + tail * WIGGLE_RADIANS;
  target.rotationY = turnToward(settled, heading, swimming);
}

function copyInto(target, source) {
  target[0] = source[0];
  target[1] = source[1];
  target[2] = source[2];
}

function planSchool(bayId, indexes, from, to) {
  const start = centroid(indexes.map((index) => from[index].position));
  const end = centroid(indexes.map((index) => to[index].position));
  const travel = Math.hypot(end[0] - start[0], end[2] - start[2]);
  const luck = hashFraction(bayId);
  const bend = (luck < 0.5 ? -1 : 1) * travel * BEND_PER_METER;
  const flat = travel > 0 ? [(end[2] - start[2]) / travel, 0, -(end[0] - start[0]) / travel] : [0, 0, 0];
  const control = [0, 1, 2].map((axis) => (start[axis] + end[axis]) / 2 + flat[axis] * bend);
  control[1] = Math.max(start[1], end[1]) + Math.min(MAX_LIFT, travel * LIFT_PER_METER) * 2;
  return { indexes, start, end, path: [start, control, end], delay: luck * SCHOOL_DELAY_SHARE };
}

function planBook(index, from, to, school) {
  const isStill = Math.hypot(...to.position.map((value, axis) => value - from.position[axis])) < STILL_METERS;
  const delay = school.delay + hashFraction(index + 0.5) * BOOK_DELAY_SHARE;
  return {
    from, to, school, isStill, delay,
    span: 1 - SCHOOL_DELAY_SHARE - BOOK_DELAY_SHARE,
    phase: hashFraction(index + 0.25) * 2 * Math.PI,
    fromOffset: from.position.map((value, axis) => value - school.start[axis]),
    toOffset: to.position.map((value, axis) => value - school.end[axis]),
  };
}

// Turns from angle a toward angle b by share t, the short way round.
function turnToward(a, b, t) {
  return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
}

function centroid(points) {
  return [0, 1, 2].map((axis) => points.reduce((sum, point) => sum + point[axis], 0) / points.length);
}

function smootherstep(x) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * t * (t * (6 * t - 15) + 10);
}

// A repeatable fraction in [0, 1) from a number, so a move plays the same way twice.
function hashFraction(value) {
  const x = Math.sin(value * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}
