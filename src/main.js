// Composition root: load the baked library, build the world, wire the views,
// the inspector, the LCARS panel, the tag toggles and the anchor's nearness
// slider, then run the frame loop.

import '@fontsource/antonio/400.css';
import '@fontsource/antonio/600.css';
import './style.css';
import * as THREE from 'three';
import { isLibraryEmpty, loadLibrary } from './library/load-library.js';
import { createStartupScreen } from './ui/startup-screen.js';
import { emptyNotice, failureNotice } from './ui/startup-state.js';
import { isFilled } from './library/book-appearance.js';
import { CANDIDATE_STATUS } from './library/candidate-pool.js';
import { createWorld } from './world.js';
import { arrange, LAYOUTS, STARTING_LAYOUT } from './layout/layouts.js';
import { LayoutSwitcher, standBooksAt } from './interaction/layout-switcher.js';
import { createLiftButtons } from './ui/lift-buttons.js';
import { createComposer } from './scene/post-processing.js';
import { LABEL_FONT_FAMILY } from './scene/labels.js';
import { CameraRig, CAMERA_MODES } from './camera/camera-rig.js';
import { FAR_PLANE, FIELD_OF_VIEW, NEAR_PLANE } from './camera/view-constants.js';
import { TouchGestures } from './input/touch-gestures.js';
import { renderQualityOfThisDevice } from './scene/render-quality.js';
import { BookInspector } from './interaction/book-inspector.js';
import { GlowController } from './interaction/glow-controller.js';
import { createLcarsPanel } from './ui/lcars-panel.js';
import { createDetailCard } from './ui/detail-card.js';
import { describeTagging, vocabularyLookup } from './tags/describe-tagging.js';
import { chipGroupsOf } from './tags/tag-chips.js';
import { createTagPicker } from './ui/tag-picker.js';
import { createNearnessPanel } from './ui/nearness-panel.js';
import { createAnchorPicker } from './ui/anchor-picker.js';
import { createEditSheet } from './ui/edit-sheet.js';
import { isTypingTarget } from './ui/typing-target.js';
import { createEditQueue } from './edits/edit-queue.js';
import { nearAtLeast, rankByNearness } from './discovery/nearness.js';
import {
  ANCHOR_KINDS, anchorCatalogOf, authorsOf, districtNameOf, membersOfAuthor, membersOfSeries, panelLabelOf, profileOf,
} from './discovery/anchors.js';
import { FORMAT_GROUP } from './tags/vocabulary.js';
import { createThumbstick } from './ui/thumbstick.js';
import { lockPageGestures } from './ui/page-lock.js';
import { createSheetFocus } from './ui/sheet-focus.js';
import { createMotionPreference } from './ui/motion-preference.js';
import { createSound } from './ui/sound.js';
import { createQueryCatalog, understandQuery } from './query/query-matcher.js';
import { createQuerySession } from './query/query-session.js';
import { createQueryBox } from './ui/query-box.js';
import { NO_QUERY } from './ui/panel-readouts.js';
import { createTimeSlider } from './ui/time-slider.js';
import { LENSES, UNDATED_DISTRICT } from './layout/lenses.js';
import { createScanBeam } from './scene/scan-beam.js';
import { scanKeyStartsScan } from './scene/scan-sweep.js';
import { ScanController } from './interaction/scan-controller.js';

const MAX_FRAME_SECONDS = 0.1;
const MODE_KEYS = Object.freeze({ Digit1: CAMERA_MODES.booth, Digit2: CAMERA_MODES.orbit, Digit3: CAMERA_MODES.walk });
const LAYOUT_TOGGLE_KEY = 'KeyL';
const TAG_PICKER_KEY = 'KeyT';
const STARTING_NEAR_MINIMUM = 0.3;
const DIMMED_SIGNALS = new Set(['avoid', 'penalty']);
const OTHER_LAYOUT = Object.freeze({ [LAYOUTS.tower]: LAYOUTS.radial, [LAYOUTS.radial]: LAYOUTS.tower });
const motionPreference = createMotionPreference();
const sound = createSound();

const startupScreen = createStartupScreen(document);
start(startupScreen).catch((error) => {
  console.error(error);
  startupScreen.showFailure(failureNotice(error));
});

async function start(startupScreen) {
  const [library] = await Promise.all([loadLibrary(), document.fonts.load(`600 32px ${LABEL_FONT_FAMILY}`)]);
  const quality = renderQualityOfThisDevice();
  const renderer = createRenderer(quality);
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, window.innerWidth / window.innerHeight, NEAR_PLANE, FAR_PLANE);
  const { books } = library;
  const tagNames = vocabularyLookup(library.tagVocabulary);
  // Meshes are built from each book's slot, so books stand on the starting layout first.
  standBooksAt(books, arrange(STARTING_LAYOUT, { books, activeTags: [] }));
  const world = createWorld(books, { nameOf: tagNames.nameOf });
  const composer = createComposer(renderer, world.scene, camera, quality);
  const isMotionReduced = () => motionPreference.isReduced();
  const layouts = new LayoutSwitcher({
    books, world, arrange, startingView: { layout: STARTING_LAYOUT, activeTags: [] }, isMotionReduced,
  });
  world.showScenery(layouts.arrangement);

  const rig = new CameraRig(camera, renderer.domElement, { arrangement: layouts.arrangement, isMotionReduced });
  rig.resize(window.innerWidth, window.innerHeight);
  const inspector = new BookInspector({
    camera, element: renderer.domElement, scene: world.scene, bookMeshes: world.bookMeshes, isMotionReduced,
    onStandBefore: (book) => {
      const bay = layouts.arrangement.bays[book.bayId];
      if (bay) rig.standBefore(bay);
    },
  });
  const scanBeam = createScanBeam(books);
  world.scene.add(scanBeam.object);
  let scan;
  const panel = createLcarsPanel(document.getElementById('lcars-panel'), {
    counts: countsOf(library.books),
    onModeRequest: (mode) => rig.setMode(mode),
    onLayoutRequest: (layout) => layouts.switchTo(layout),
    onLensRequest: (lens) => layouts.switchLens(lens),
    onTagsRequest: () => setTagPickerOpen(!tagPicker.isOpen),
    onAnchorRequest: () => setAnchorPickerOpen(!anchorPicker.isOpen),
    onEditsRequest: () => (editSheet.isOpen ? editSheet.setOpen(false) : openEdits(undefined)),
    onMotionRequest: () => motionPreference.toggle(),
    onSoundRequest: () => sound.toggle(),
    onScanRequest: () => scan.request({ waitingForSettle: layouts.isMoving }),
  });
  scan = new ScanController({
    books,
    beam: scanBeam,
    isMotionReduced,
    getQueryIds: () => layouts.view.queryIds,
    getCampRadius: () => layouts.arrangement.camp?.radius,
    onReadout: (text) => panel.showScan(text),
  });
  document.getElementById('lcars-panel').hidden = false;
  panel.showLayout(layouts.layout);
  panel.showLens(layouts.lens);
  const timeSlider = createTimeSlider(document.getElementById('lcars-panel'), {
    onYearRequest: (year) => layouts.setTimeYear(year),
  });
  const showTimeSlider = () => {
    timeSlider.show({
      visible: layouts.lens === LENSES.year,
      books,
      year: layouts.view.timeYear,
      undatedCount: layouts.arrangement.districts.find((district) => district.id === UNDATED_DISTRICT)?.workCount ?? 0,
    });
  };
  showTimeSlider();
  panel.showMotion(motionPreference.isReduced());
  motionPreference.subscribe((isReduced) => panel.showMotion(isReduced));
  panel.showSound(sound.isEnabled());
  sound.subscribe((isEnabled) => panel.showSound(isEnabled));
  const tagPicker = createTagPicker(document.getElementById('tag-picker'), {
    groups: chipGroupsOf({ tagGroups: library.tagGroups, tagVocabulary: library.tagVocabulary, books }),
    onToggle: (slug) => layouts.toggleTag(slug),
    onClear: () => layouts.clearTags(),
    onOpenChange: () => {
      showActiveTags();
      sheetFocus.sync();
    },
  });
  function showActiveTags() {
    panel.showActiveTags(layouts.view.activeTags.map(tagNames.nameOf), tagPicker.isOpen);
  }
  const discovery = createDiscovery({ books, tagVocabulary: library.tagVocabulary, layouts });
  const anchorPicker = createAnchorPicker(document.getElementById('anchor-picker'), {
    catalog: anchorCatalogOf(books),
    onPickSeries: (name) => discovery.anchorOnSeries(name),
    onPickAuthor: (name) => discovery.anchorOnAuthor(name),
    onOpenChange: () => {
      panel.showAnchorPicker(anchorPicker.isOpen);
      sheetFocus.sync();
    },
  });
  const setTagPickerOpen = (isOpen) => {
    if (isOpen) {
      editSheet.setOpen(false);
      anchorPicker.setOpen(false);
    }
    tagPicker.setOpen(isOpen);
  };
  const setAnchorPickerOpen = (isOpen) => {
    if (isOpen) {
      tagPicker.setOpen(false);
      editSheet.setOpen(false);
    }
    anchorPicker.setOpen(isOpen);
  };
  const editQueue = createEditQueue(window.localStorage);
  const showEdits = () => panel.showEdits(editQueue.count(), editSheet.isOpen);
  const editSheet = createEditSheet(document.getElementById('edits'), {
    queue: editQueue,
    tagOptions: library.tagVocabulary.filter((tag) => tag.group !== FORMAT_GROUP).map(({ slug, name }) => ({ slug, name })),
    nameOf: tagNames.nameOf,
    today: () => new Date().toLocaleDateString('en-CA'),
    onChange: () => showEdits(),
    onOpenChange: () => {
      showEdits();
      sheetFocus.sync();
    },
  });
  const openEdits = (book) => {
    tagPicker.setOpen(false);
    anchorPicker.setOpen(false);
    editSheet.open(book);
  };
  showEdits();
  showActiveTags();
  const queryCatalog = createQueryCatalog(books, library.tagVocabulary);
  const querySession = createQuerySession();
  const queryBox = createQueryBox(panel.queryRoot, {
    onDraft: (text) => {
      querySession.type(text);
      queryBox.showReadout(understandQuery(text, queryCatalog).readout);
    },
    onCommit: (text) => {
      querySession.type(text);
      const committed = querySession.commit();
      const understood = understandQuery(committed, queryCatalog);
      queryBox.showReadout(understood.readout);
      sound.playCommit();
      if (!committed.trim()) {
        layouts.clearQuery();
        panel.showQuery(NO_QUERY);
        return;
      }
      layouts.commitQuery(understood.matchingIds ?? new Set());
      panel.showQuery(understood.readout);
      scan.request({ waitingForSettle: layouts.isMoving });
    },
    onClear: () => {
      querySession.clear();
      queryBox.showDraft('');
      queryBox.showReadout(NO_QUERY);
      panel.showQuery(NO_QUERY);
      layouts.clearQuery();
    },
  });
  queryBox.showReadout(NO_QUERY);
  panel.showQuery(NO_QUERY);
  const nearnessPanel = createNearnessPanel(document.getElementById('nearness'), {
    onChange: (minimum) => discovery.setMinimum(minimum),
    onDrop: () => discovery.drop(),
  });
  const showNearness = () => {
    if (discovery.anchor) nearnessPanel.show(discovery.panelState());
    else nearnessPanel.hide();
  };
  nearnessPanel.hide();
  const card = createDetailCard(document.getElementById('detail-card'), {
    onClose: () => inspector.putBack(),
    onFindNear: (book) => discovery.anchorOn(book),
    onFindNearSeries: (book) => discovery.anchorOnSeries(book.series),
    onFindNearAuthor: (book) => discovery.anchorOnAuthor(authorsOf(book)[0]),
    onEdit: (book) => openEdits(book),
    describeTags: (book) => ({ ...describeTagging(book.tagging, tagNames), nearness: discovery.describe(book) }),
  });

  const gestures = new TouchGestures(renderer.domElement);
  gestures.onDrag = (drag) => rig.dragLook(drag);
  gestures.onPinch = (ratio) => rig.pinch(ratio);
  gestures.onTap = (point) => inspector.tap(point);
  gestures.onDoubleTap = (point) => inspector.doubleTap(point);
  createThumbstick(document.getElementById('thumbstick'), { onMove: (vector) => rig.setWalkStick(vector) });
  createLiftButtons(document.getElementById('lift'), { onLift: (direction) => rig.setWalkLift(direction) });
  lockPageGestures();

  rig.onModeChange = (mode) => {
    panel.showMode(mode);
    document.body.dataset.cameraMode = mode;
  };
  rig.onModeChange(rig.mode);
  const glow = new GlowController({ world, inspector, panel, card, isMotionReduced });
  inspector.onHover = (book) => { glow.hover(book); panel.showCurrentBook(book ?? inspector.pulledBook); };
  // The callbacks below run only after start-up, so sheetFocus is ready by then.
  const cardRoot = document.getElementById('detail-card');
  const sheetFocus = createSheetFocus([
    { root: cardRoot, isOpen: () => !cardRoot.hidden, close: () => inspector.putBack() },
    { root: document.getElementById('tag-picker'), isOpen: () => tagPicker.isOpen, close: () => tagPicker.setOpen(false) },
    { root: document.getElementById('anchor-picker'), isOpen: () => anchorPicker.isOpen, close: () => anchorPicker.setOpen(false) },
    { root: document.getElementById('edits'), isOpen: () => editSheet.isOpen, close: () => editSheet.setOpen(false) },
  ]);
  inspector.onPull = (book) => { card.show(book); panel.showCurrentBook(book); glow.select(book); sheetFocus.sync(); };
  inspector.onPutBack = () => { card.hide(); panel.showCurrentBook(undefined); glow.select(undefined); sheetFocus.sync(); };
  layouts.onViewChange = (view) => {
    panel.showLayout(view.layout);
    panel.showLens(view.lens);
    showTimeSlider();
    tagPicker.showActive(view.activeTags);
    showActiveTags();
    showNearness();
    document.body.dataset.layout = view.layout;
    document.body.dataset.lens = view.lens;
  };
  layouts.onArrangementChange = (arrangement) => {
    inspector.putBack();
    glow.hover(undefined);
    rig.setArrangement(arrangement);
    showTimeSlider();
    scan.cancel();
  };
  layouts.onSettled = () => {
    sound.playSettle();
    scan.startIfReady({ isMoving: false });
  };
  document.body.dataset.layout = layouts.layout;
  document.body.dataset.lens = layouts.lens;
  const unlockSound = () => sound.unlockIfOn();
  window.addEventListener('pointerdown', unlockSound);
  window.addEventListener('keydown', unlockSound);
  window.addEventListener('keydown', (event) => {
    if (isTypingTarget(event)) return;
    if (event.code in MODE_KEYS) rig.setMode(MODE_KEYS[event.code]);
    if (event.code === LAYOUT_TOGGLE_KEY) layouts.switchTo(OTHER_LAYOUT[layouts.layout]);
    if (event.code === TAG_PICKER_KEY) setTagPickerOpen(!tagPicker.isOpen);
    if (scanKeyStartsScan({ code: event.code, cameraMode: rig.mode })) {
      scan.request({ waitingForSettle: layouts.isMoving });
    }
  });
  window.addEventListener('resize', () => resize(renderer, composer, rig));

  // Exposed for debugging and the headless play harness.
  window.logopticon = { library, world, rig, inspector, camera, glow, layouts, tagPicker, anchorPicker, discovery, editQueue, editSheet, motionPreference, querySession, sound, timeSlider, scan };

  const timer = new THREE.Timer();
  renderer.setAnimationLoop((timestamp) => {
    timer.update(timestamp);
    const seconds = Math.min(timer.getDelta(), MAX_FRAME_SECONDS);
    rig.update(seconds);
    layouts.update(seconds);
    inspector.update(seconds);
    glow.update(timestamp / 1000);
    scan.update(seconds);
    world.updateForCamera(camera);
    panel.showPosition(camera.position);
    composer.render();
  });
  if (isLibraryEmpty(library)) startupScreen.showEmpty(emptyNotice());
  else startupScreen.showReady();
}

// The anchor and how near a book must be to it (phase D1, LOG-DISC-005).
// A book, a series or an author can be the anchor. Ranks the library once
// per anchor; the slider then only cuts the ranked list. Toggled tags limit
// who counts as near, as the Near district does.
function createDiscovery({ books, tagVocabulary, layouts }) {
  const vocabulary = new Map(tagVocabulary.map((tag) => [tag.slug, tag]));
  const byId = new Map(books.map((book) => [book.id, book]));
  let anchor;
  let ranked = [];
  let entries = new Map();
  let minimum = STARTING_NEAR_MINIMUM;
  const memberIds = () => new Set(anchor?.members.map((book) => book.id) ?? []);
  const carriesActiveTag = (id) => {
    const { activeTags, queryIds } = layouts.view;
    const book = byId.get(id);
    const tagOk = activeTags.length === 0 || book.tagging.tags.some((tag) => activeTags.includes(tag.slug));
    const queryOk = !queryIds || queryIds.has(id);
    return tagOk && queryOk;
  };
  const show = () => layouts.setAnchor({
    anchorId: anchor.members[0].id,
    anchorIds: anchor.members.map((book) => book.id),
    bookIds: nearAtLeast(ranked, minimum),
    minimum,
    name: districtNameOf(anchor),
  });
  const setAnchor = (next) => {
    if (next.members.length === 0) return;
    anchor = next;
    const profile = next.kind === ANCHOR_KINDS.book ? next.members[0] : profileOf(next.members);
    ranked = rankByNearness(profile, books, tagVocabulary, memberIds());
    entries = new Map(ranked.map((entry) => [entry.bookId, entry]));
    show();
  };
  return {
    get anchor() {
      return anchor;
    },
    anchorOn(book) {
      setAnchor({ kind: ANCHOR_KINDS.book, name: book.title, members: [book] });
    },
    anchorOnSeries(seriesName) {
      setAnchor({ kind: ANCHOR_KINDS.series, name: seriesName, members: membersOfSeries(books, seriesName) });
    },
    anchorOnAuthor(authorName) {
      setAnchor({ kind: ANCHOR_KINDS.author, name: authorName, members: membersOfAuthor(books, authorName) });
    },
    setMinimum(next) {
      minimum = next;
      if (anchor) show();
    },
    drop() {
      anchor = undefined;
      layouts.dropAnchor();
    },
    describe(book) {
      if (!anchor) return '';
      if (memberIds().has(book.id)) {
        if (anchor.kind === ANCHOR_KINDS.series) return 'Part of the series anchor';
        if (anchor.kind === ANCHOR_KINDS.author) return 'Part of the author anchor';
        return 'The anchor';
      }
      const entry = entries.get(book.id);
      const near = `${Math.round((entry?.score ?? 0) * 100)}% near ${panelLabelOf(anchor)}`;
      const echo = entry?.dnfEcho && byId.get(entry.dnfEcho.bookId);
      return echo ? `${near}, ranked lower: close to ${echo.title}, which you didn't finish` : near;
    },
    panelState() {
      const tags = profileOf(anchor.members).tagging.tags
        .map((tag) => vocabulary.get(tag.slug))
        .filter((tag) => tag && tag.group !== FORMAT_GROUP)
        .map((tag) => ({ name: tag.name, isDimmed: DIMMED_SIGNALS.has(tag.signal) }))
        .sort((a, b) => Number(a.isDimmed) - Number(b.isDimmed));
      const countAt = (cut) => nearAtLeast(ranked, cut).filter(carriesActiveTag).length;
      return { label: panelLabelOf(anchor), tags, minimum, countAt };
    },
  };
}

function createRenderer({ antialias, pixelRatio }) {
  const renderer = new THREE.WebGLRenderer({ antialias });
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.getElementById('plane').append(renderer.domElement);
  return renderer;
}

function resize(renderer, composer, rig) {
  rig.resize(window.innerWidth, window.innerHeight);
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
}

// Works, filled and hollow count logged books; the pool counts live candidates.
function countsOf(books) {
  const own = books.filter((book) => book.status !== CANDIDATE_STATUS);
  const filled = own.filter(isFilled).length;
  return { total: own.length, filled, hollow: own.length - filled, candidates: books.length - own.length };
}

