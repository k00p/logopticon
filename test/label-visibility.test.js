import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layOutWorld } from '../src/layout/world-layout.js';
import { fadeOpacity, planLabels, LABEL_KINDS } from '../src/layout/label-plan.js';
import { boothCamera, overlappingPairs, screenBoxOf, PLAY_VIEWPORT } from '../src/layout/label-visibility.js';

const HEADINGS = [0, Math.PI / 2, Math.PI, -Math.PI / 2]; // sun, +X, city, -X

test('genre and section names are painted on the floor, inside their ring or wedge', () => {
  const world = layOutWorld(crowdedBooks());
  const labels = planLabels(world);
  const genres = labels.filter((label) => label.kind === LABEL_KINDS.genre);
  const sections = labels.filter((label) => label.kind === LABEL_KINDS.section);
  assert.equal(genres.length, 4);
  for (const label of [...genres, ...sections]) {
    assert.equal(label.placement, 'floor');
    assert.ok(label.y < 0.1);
    assert.ok(label.radius1 > label.radius0);
    assert.ok(label.angle1 > label.angle0);
  }
  const [genre] = world.regions.filter((region) => region.kind === 'genre');
  for (const label of genres) {
    assert.ok(label.radius0 >= genre.radius0 && label.radius1 <= genre.radius1);
  }
  for (const section of world.regions.filter((region) => region.kind === 'section')) {
    const label = sections.find((item) => item.id === section.id);
    assert.ok(label, section.name);
    assert.ok(label.angle0 >= section.angle0 && label.angle1 <= section.angle1);
    assert.ok(label.radius0 >= section.radius0);
    const firstShelf = Math.min(
      ...world.bays
        .filter((bay) => bay.regionId.startsWith(`group-${section.id.slice('section-'.length)}-`))
        .map((bay) => Math.hypot(bay.x, bay.z) - 0.15),
    );
    assert.ok(label.radius1 <= firstShelf + 1e-6, `${section.name} sits under a shelf`);
  }
});

test('band captions in a wedge do not share one heading', () => {
  const world = layOutWorld(crowdedBooks());
  const labels = planLabels(world).filter((label) => label.kind === LABEL_KINDS.band);
  const sections = world.regions.filter((region) => region.kind === 'section');
  for (const section of sections) {
    const mid = (section.angle0 + section.angle1) / 2;
    const bands = labels.filter((label) => inWedge(label, section, mid));
    if (bands.length < 2) continue;
    const headings = bands.map((label) => Math.atan2(label.z, label.x));
    const unique = new Set(headings.map((angle) => angle.toFixed(3)));
    assert.ok(unique.size === bands.length, `${section.name} band captions line up`);
  }
});

test('no two labels overlap on screen from the booth at the cardinal headings', () => {
  const world = layOutWorld(crowdedBooks());
  const labels = planLabels(world);
  const overlaps = [];
  for (const heading of HEADINGS) {
    const camera = boothCamera({ heading, campRadius: world.camp.radius });
    const boxes = labels
      .filter((label) => fadeOpacity(label, distanceOf(label, camera)) >= 0.2)
      .map((label) => screenBoxOf(label, camera, PLAY_VIEWPORT))
      .filter(Boolean);
    for (const [a, b] of overlappingPairs(boxes)) {
      overlaps.push(`${headingName(heading)}: ${a.id} × ${b.id}`);
    }
  }
  assert.deepEqual(overlaps, []);
});

function distanceOf(label, camera) {
  const x = label.placement === 'floor' ? ((label.radius0 + label.radius1) / 2) * Math.cos((label.angle0 + label.angle1) / 2) : label.x;
  const y = label.y;
  const z = label.placement === 'floor' ? ((label.radius0 + label.radius1) / 2) * Math.sin((label.angle0 + label.angle1) / 2) : label.z;
  return Math.hypot(x - camera.position.x, y - camera.position.y, z - camera.position.z);
}

function inWedge(label, section, mid) {
  const angle = unwrap(Math.atan2(label.z, label.x), mid);
  return angle >= section.angle0 && angle <= section.angle1;
}

function unwrap(angle, reference) {
  let unwrapped = angle;
  while (unwrapped - reference > Math.PI) unwrapped -= 2 * Math.PI;
  while (reference - unwrapped > Math.PI) unwrapped += 2 * Math.PI;
  return unwrapped;
}

function headingName(heading) {
  if (heading === 0) return 'sun';
  if (heading === Math.PI) return 'city';
  return heading > 0 ? '+X' : '-X';
}

function crowdedBooks() {
  const books = [];
  let id = 0;
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    for (let author = 0; author < 3; author += 1) {
      const name = `${letter}hero${author} ${letter}surname${author}`;
      for (let n = 0; n < 8; n += 1) {
        books.push({
          id, title: `${name} ${n}`, author: name, series: '', seriesNumber: '', status: 'read',
        });
        id += 1;
      }
    }
  }
  return books;
}
