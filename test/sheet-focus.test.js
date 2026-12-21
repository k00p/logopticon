// LOG-UI-009: Esc closes the sheet that opened last, opening a sheet moves
// focus into it, and closing it gives focus back to its opener.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSheetFocus } from '../src/ui/sheet-focus.js';

function fakeEvents() {
  const listeners = [];
  return {
    addEventListener: (type, listener, capture) => listeners.push({ type, listener, capture }),
    fire(type, event) {
      for (const { type: t, listener } of listeners) if (t === type) listener(event);
    },
    listeners,
  };
}

// A tiny stand-in for the page: elements know whether they sit in a hidden sheet.
function fakePage() {
  const body = { name: 'body', isConnected: true, closest: () => null };
  const documentTarget = { body, activeElement: body };
  const element = (name, sheet) => ({
    name,
    isConnected: true,
    closest: (selector) => (selector === '[hidden]' && sheet && !sheet.open ? sheet.root : null),
    contains(other) {
      return other === this || Boolean(sheet && sheet.members.includes(other));
    },
    focus() {
      documentTarget.activeElement = this;
    },
    blur() {
      documentTarget.activeElement = body;
    },
  });
  const makeSheet = (name) => {
    const sheet = { open: false, members: [] };
    sheet.root = element(name);
    sheet.root.closest = (selector) => (selector === '[hidden]' && !sheet.open ? sheet.root : null);
    sheet.control = element(name + ' opener');
    sheet.inside = element(name + ' inside', sheet);
    sheet.members.push(sheet.inside);
    return sheet;
  };
  return { documentTarget, body, makeSheet };
}

function setup() {
  const page = fakePage();
  const sheets = Object.fromEntries(['card', 'tags', 'edits'].map((name) => [name, page.makeSheet(name)]));
  const target = fakeEvents();
  const focus = createSheetFocus(
    Object.values(sheets).map((sheet) => ({
      root: sheet.root,
      isOpen: () => sheet.open,
      close: () => {
        sheet.open = false;
      },
    })),
    { target, documentTarget: page.documentTarget },
  );
  const active = () => page.documentTarget.activeElement.name;
  const press = (code) => {
    const event = {
      code,
      stopped: false,
      defaultPrevented: false,
      stopPropagation() { this.stopped = true; },
      preventDefault() { this.defaultPrevented = true; },
    };
    target.fire('keydown', event);
    return event;
  };
  return { page, sheets, focus, active, press, target };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test('opening a sheet moves focus into it, and Esc closes it and returns focus to its opener', async () => {
  const { sheets, focus, active, press } = setup();
  sheets.tags.control.focus();
  sheets.tags.open = true;
  focus.sync();
  assert.equal(active(), 'tags');
  assert.equal(sheets.tags.root.tabIndex, -1);
  const event = press('Escape');
  await settle();
  assert.equal(sheets.tags.open, false);
  assert.equal(event.stopped, true);
  assert.equal(active(), 'tags opener');
});

test('Esc closes the sheet that opened last, then the one under it', () => {
  const { sheets, focus, press } = setup();
  sheets.card.open = true;
  focus.sync();
  sheets.edits.open = true;
  focus.sync();
  press('Escape');
  assert.equal(sheets.edits.open, false);
  assert.equal(sheets.card.open, true);
  press('Escape');
  assert.equal(sheets.card.open, false);
});

test('Esc with no sheet open is left for the book inspector', () => {
  const { press } = setup();
  assert.equal(press('Escape').stopped, false);
});

test('a sheet that closes because another opens leaves focus to the new sheet', async () => {
  const { sheets, focus, active } = setup();
  sheets.tags.control.focus();
  sheets.tags.open = true;
  focus.sync();
  sheets.edits.control.focus();
  sheets.tags.open = false;
  sheets.edits.open = true;
  focus.sync();
  await settle();
  assert.equal(active(), 'edits');
  sheets.edits.open = false;
  focus.sync();
  assert.equal(active(), 'edits opener');
});

test('closing returns focus to a control inside the card that opened the sheet', () => {
  const { sheets, focus, active } = setup();
  sheets.card.open = true;
  focus.sync();
  sheets.card.inside.name = 'card Edit';
  sheets.card.inside.focus();
  sheets.edits.open = true;
  focus.sync();
  assert.equal(active(), 'edits');
  sheets.edits.open = false;
  focus.sync();
  assert.equal(active(), 'card Edit');
});

test('focus deferred past a tap lands on the sheet, but never steals focus moved elsewhere', async () => {
  const { page, sheets, focus, active } = setup();
  sheets.card.open = true;
  focus.sync();
  page.documentTarget.activeElement = page.body;
  await settle();
  assert.equal(active(), 'card');

  sheets.tags.open = true;
  focus.sync();
  sheets.tags.inside.focus();
  await settle();
  assert.equal(active(), 'tags inside');
});

test('movement keys do not scroll a focused sheet, and other keys pass', () => {
  const { sheets, focus, press } = setup();
  sheets.tags.open = true;
  focus.sync();
  assert.equal(press('Space').defaultPrevented, true);
  assert.equal(press('ArrowUp').defaultPrevented, true);
  assert.equal(press('KeyW').defaultPrevented, false);
  sheets.tags.inside.focus();
  assert.equal(press('Space').defaultPrevented, false);
});

test('Esc listens in the capture phase, before the inspector', () => {
  const { target } = setup();
  assert.equal(target.listeners[0].capture, true);
});
