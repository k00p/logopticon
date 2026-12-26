// The LCARS-inspired booth panel docked along the bottom (§4.2, §4.5). It shows
// real counts, the view, the layout, the lens, the query box, the tag toggles
// button and the current book.

import { CAMERA_MODES } from '../camera/camera-rig.js';
import { LAYOUTS } from '../layout/layouts.js';
import { LENS_LABELS, LENSES, STARTING_LENS } from '../layout/lenses.js';
import { MOTION_CONTROL_LABEL } from './motion-preference.js';
import { SOUND_CONTROL_LABEL } from './sound-preference.js';
import {
  ACTIVE_TAGS_READOUT, LENS_READOUT, NO_ACTIVE_TAGS, NO_QUERY, QUERY_READOUT, panelReadouts,
} from './panel-readouts.js';

const MODE_LABELS = Object.freeze({
  [CAMERA_MODES.booth]: 'Booth',
  [CAMERA_MODES.orbit]: 'Orbit',
  [CAMERA_MODES.walk]: 'Walk',
});

const LAYOUT_LABELS = Object.freeze({ [LAYOUTS.tower]: 'Tower', [LAYOUTS.radial]: 'Radial' });
const LENS_ORDER = Object.freeze([
  LENSES.tags, LENSES.rating, LENSES.year, LENSES.narrator, LENSES.format, LENSES.status,
]);

const KEY_HINT = 'T Tags · L Tower/Radial · S Scan (booth, orbit) · E/Q fly up/down (walk) · 1 Booth · 2 Orbit · 3 Walk · Drag to look · A/D turn (booth) · WASD walk · Click a book to pull it · Double-click to go to its shelf · Esc puts it back';
const TOUCH_HINT = 'Tags raise shelves · Scan finds hollow clusters · Drag to look · Pinch to zoom · Tap a book to pull it · Double-tap to go to its shelf · Tap empty space to put it back · Walk: use the stick, ▲ ▼ to fly';
const READOUTS_ID = 'lcars-readouts';

export function createLcarsPanel(root, {
  counts, onModeRequest, onLayoutRequest, onLensRequest, onTagsRequest, onEditsRequest, onMotionRequest,
  onSoundRequest, onScanRequest, onAnchorRequest,
}) {
  root.innerHTML = `
    <div class="lcars-elbow"><span>Logopticon</span></div>
    <div class="lcars-body">
      <div class="lcars-row lcars-row-controls">
        <div class="lcars-modes" role="group" aria-label="View"></div>
        <div class="lcars-modes lcars-layouts" role="group" aria-label="Layout"></div>
        <button type="button" class="lcars-tags-toggle" aria-expanded="false" aria-controls="tag-picker">Tags</button>
        <button type="button" class="lcars-tags-toggle lcars-anchor-toggle" aria-expanded="false" aria-controls="anchor-picker">Anchor</button>
        <button type="button" class="lcars-tags-toggle lcars-edits-toggle" aria-expanded="false" aria-controls="edits">Edits</button>
        <button type="button" class="lcars-tags-toggle lcars-motion-toggle" aria-pressed="false">${MOTION_CONTROL_LABEL}</button>
        <button type="button" class="lcars-tags-toggle lcars-sound-toggle" aria-pressed="false">${SOUND_CONTROL_LABEL}</button>
        <button type="button" class="lcars-tags-toggle lcars-scan-toggle">Scan</button>
        <button type="button" class="lcars-drawer-toggle" aria-expanded="false" aria-controls="${READOUTS_ID}">Info</button>
        <dl class="lcars-readouts" id="${READOUTS_ID}"></dl>
      </div>
      <div class="lcars-row lcars-row-time" role="group" aria-label="Time slider" hidden>
        <label class="lcars-time-slider">
          <span class="lcars-tag">Time</span>
          <input class="lcars-time-input" type="range" min="0" max="0" step="1" aria-label="Time year">
          <output class="lcars-time-year"></output>
        </label>
        <p class="lcars-undated-count" data-undated-count>Undated 0</p>
      </div>
      <div class="lcars-row lcars-row-query">
        <label class="lcars-query">
          <span class="lcars-tag">Query</span>
          <input class="lcars-query-input" type="text" name="query" autocomplete="off" spellcheck="false" aria-label="Query" placeholder="Tags, tone, author, series, narrator, title">
        </label>
        <p class="lcars-query-readout" data-query-readout>None</p>
        <p class="lcars-query-readout" data-scan-readout>None</p>
      </div>
      <div class="lcars-row lcars-row-status">
        <div class="lcars-current"><span class="lcars-tag">Book</span><span data-current>—</span></div>
        <div class="lcars-hint"><span class="hint-keys">${KEY_HINT}</span><span class="hint-touch">${TOUCH_HINT}</span></div>
        <div class="lcars-position" data-position></div>
      </div>
    </div>`;
  root.querySelector('.lcars-readouts').append(...panelReadouts(counts).map(createReadout));
  const modes = root.querySelector('.lcars-modes');
  const layoutGroup = root.querySelector('.lcars-layouts');
  const layoutButtons = Object.entries(LAYOUT_LABELS).map(([layout, label]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', () => onLayoutRequest(layout));
    layoutGroup.append(button);
    return [layout, button];
  });
  const lensButtons = LENS_ORDER.map((lens) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'lcars-lens';
    button.textContent = LENS_LABELS[lens];
    button.addEventListener('click', () => onLensRequest?.(lens));
    layoutGroup.append(button);
    return [lens, button];
  });
  const buttons = Object.entries(MODE_LABELS).map(([mode, label], index) => {
    const button = document.createElement('button');
    button.type = 'button';
    const key = document.createElement('span');
    key.className = 'mode-key';
    key.textContent = `${index + 1} `;
    button.append(key, label);
    button.addEventListener('click', () => onModeRequest(mode));
    modes.append(button);
    return [mode, button];
  });
  const tagsToggle = root.querySelector('.lcars-tags-toggle');
  tagsToggle.addEventListener('click', onTagsRequest);
  const anchorToggle = root.querySelector('.lcars-anchor-toggle');
  anchorToggle.addEventListener('click', () => onAnchorRequest?.());
  const editsToggle = root.querySelector('.lcars-edits-toggle');
  editsToggle.addEventListener('click', onEditsRequest);
  const motionToggle = root.querySelector('.lcars-motion-toggle');
  motionToggle.addEventListener('click', onMotionRequest);
  const soundToggle = root.querySelector('.lcars-sound-toggle');
  soundToggle.addEventListener('click', () => onSoundRequest?.());
  const scanToggle = root.querySelector('.lcars-scan-toggle');
  scanToggle.addEventListener('click', () => onScanRequest?.());
  const scanReadout = root.querySelector('[data-scan-readout]');
  const activeTagsReadout = root.querySelector(`[data-readout="${ACTIVE_TAGS_READOUT}"]`);
  const lensReadout = root.querySelector(`[data-readout="${LENS_READOUT}"]`);
  const queryReadout = root.querySelector(`[data-readout="${QUERY_READOUT}"]`);
  const toggle = root.querySelector('.lcars-drawer-toggle');
  root.dataset.drawer = 'closed';
  toggle.addEventListener('click', () => {
    const isOpen = root.dataset.drawer === 'open';
    root.dataset.drawer = isOpen ? 'closed' : 'open';
    toggle.setAttribute('aria-expanded', String(!isOpen));
  });
  publishClearance(root);
  const current = root.querySelector('[data-current]');
  const position = root.querySelector('[data-position]');
  const showLensButtons = (lens) => {
    for (const [buttonLens, button] of lensButtons) {
      button.classList.toggle('is-active', buttonLens === lens);
      button.setAttribute('aria-pressed', String(buttonLens === lens));
    }
    if (lensReadout) lensReadout.textContent = LENS_LABELS[lens] ?? LENS_LABELS[STARTING_LENS];
  };
  showLensButtons(STARTING_LENS);
  return {
    showMode(mode) {
      for (const [buttonMode, button] of buttons) button.classList.toggle('is-active', buttonMode === mode);
    },
    showLayout(layout) {
      for (const [buttonLayout, button] of layoutButtons) {
        button.classList.toggle('is-active', buttonLayout === layout);
        button.setAttribute('aria-pressed', String(buttonLayout === layout));
      }
    },
    showLens(lens) {
      showLensButtons(lens);
    },
    showQuery(text) {
      if (queryReadout) queryReadout.textContent = text || NO_QUERY;
    },
    queryRoot: root,
    // names: display names of the toggled tags, in toggle order.
    showActiveTags(names, isPickerOpen) {
      activeTagsReadout.textContent = names.length ? names.join(' · ') : NO_ACTIVE_TAGS;
      tagsToggle.textContent = names.length ? `Tags ${names.length}` : 'Tags';
      tagsToggle.classList.toggle('is-active', isPickerOpen);
      tagsToggle.setAttribute('aria-expanded', String(isPickerOpen));
    },
    showAnchorPicker(isOpen) {
      anchorToggle.classList.toggle('is-active', isOpen);
      anchorToggle.setAttribute('aria-expanded', String(isOpen));
    },
    // count: queued edits not yet committed to the reading log.
    showEdits(count, isOpen) {
      editsToggle.textContent = count ? `Edits ${count}` : 'Edits';
      editsToggle.classList.toggle('is-active', isOpen);
      editsToggle.setAttribute('aria-expanded', String(isOpen));
    },
    // isReduced: true when swarms, glides and glow cycling stay still.
    showMotion(isReduced) {
      motionToggle.textContent = MOTION_CONTROL_LABEL;
      motionToggle.setAttribute('aria-pressed', String(isReduced));
      motionToggle.classList.toggle('is-active', isReduced);
    },
    // isEnabled: true when chirps may play.
    showSound(isEnabled) {
      soundToggle.textContent = SOUND_CONTROL_LABEL;
      soundToggle.setAttribute('aria-pressed', String(isEnabled));
      soundToggle.classList.toggle('is-active', isEnabled);
    },
    showScan(text) {
      if (scanReadout) scanReadout.textContent = text || 'None';
    },
    showCurrentBook(book) {
      current.textContent = book ? `${book.title} — ${book.author}` : '—';
    },
    // Tints the current-book readout with the hover glow; no color restores it.
    glowCurrentBook(cssColor) {
      current.style.color = cssColor ?? '';
      current.style.textShadow = cssColor ? `0 0 8px ${cssColor}` : '';
    },
    showPosition({ x, y, z }) {
      position.textContent = `X ${x.toFixed(1)} · Y ${y.toFixed(1)} · Z ${z.toFixed(1)}`;
    },
  };
}

function createReadout({ label, value, key }) {
  const row = document.createElement('div');
  const term = document.createElement('dt');
  term.textContent = label;
  const detail = document.createElement('dd');
  detail.textContent = value;
  if (key) detail.dataset.readout = key;
  row.append(term, detail);
  return row;
}

// Floating UI (the thumbstick and the bottom-sheet card) sits above the panel;
// this keeps --panel-clearance equal to the panel's height plus its margin.
function publishClearance(panel) {
  const publish = () => {
    const clearance = window.innerHeight - panel.getBoundingClientRect().top;
    document.documentElement.style.setProperty('--panel-clearance', `${Math.ceil(clearance)}px`);
  };
  new ResizeObserver(publish).observe(panel);
  window.addEventListener('resize', publish);
}
