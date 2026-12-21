// Drives the hover and selection glow: the 3D halo on the book, its bay
// caption, the panel readout and the card title all share one cycling color.

import * as THREE from 'three';
import { glowColorAt, GLOW_BOOST } from './glow-palette.js';

export class GlowController {
  #world;
  #inspector;
  #panel;
  #card;
  #isMotionReduced;
  #hovered;
  #selected;
  #tintedBayIds = new Set();
  #color = new THREE.Color();
  #hotColor = new THREE.Color();

  constructor({ world, inspector, panel, card, isMotionReduced }) {
    this.#world = world;
    this.#inspector = inspector;
    this.#panel = panel;
    this.#card = card;
    this.#isMotionReduced = isMotionReduced;
  }

  get currentColor() {
    return this.#color;
  }

  hover(book) {
    this.#hovered = book === this.#selected ? undefined : book;
    this.#syncShownGlows();
  }

  select(book) {
    this.#selected = book;
    this.#hovered = undefined;
    this.#syncShownGlows();
  }

  update(wallSeconds) {
    glowColorAt(wallSeconds, this.#isMotionReduced(), this.#color);
    this.#hotColor.copy(this.#color).multiplyScalar(GLOW_BOOST);
    const { hoverGlow, selectedGlow } = this.#world;
    hoverGlow.setColor(this.#hotColor);
    selectedGlow.setColor(this.#hotColor);
    if (this.#selected && this.#inspector.pulledPosition) selectedGlow.moveTo(this.#inspector.pulledPosition);
    this.#tintCaptions();
    const css = `#${this.#color.getHexString()}`;
    this.#panel.glowCurrentBook(this.#hovered || this.#selected ? css : undefined);
    this.#card.glowTitle(this.#selected ? css : undefined);
  }

  #syncShownGlows() {
    const { hoverGlow, selectedGlow } = this.#world;
    if (this.#hovered) hoverGlow.show(this.#hovered);
    else hoverGlow.hide();
    if (this.#selected) selectedGlow.show(this.#selected);
    else selectedGlow.hide();
  }

  #tintCaptions() {
    const active = new Set([this.#hovered, this.#selected].filter(Boolean).map((book) => book.bayId));
    for (const bayId of this.#tintedBayIds) if (!active.has(bayId)) this.#world.labels.tintCaption(bayId, undefined);
    for (const bayId of active) this.#world.labels.tintCaption(bayId, this.#hotColor);
    this.#tintedBayIds = active;
  }
}
