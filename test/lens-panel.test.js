// LOG-LAYOUT-010: lens buttons in the Layout group and the Lens readout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createLcarsPanel } from '../src/ui/lcars-panel.js';
import { LENSES } from '../src/layout/lenses.js';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const TOUCH_TARGET_PX = 44;
const COUNTS = { total: 8, filled: 4, hollow: 4, candidates: 0 };

function parseAttrs(source) {
  const attrs = {};
  for (const match of source.matchAll(/([^\s=]+)(?:="([^"]*)")?/g)) {
    attrs[match[1]] = match[2] ?? '';
  }
  return attrs;
}

function createDom() {
  const documentElement = { style: { setProperty() {} } };

  function createElement(tag) {
    const el = {
      tagName: tag.toUpperCase(),
      children: [],
      attributes: {},
      dataset: {},
      style: {},
      listeners: {},
      className: '',
      _text: '',
      set type(value) {
        el._type = String(value);
        el.attributes.type = String(value);
      },
      get type() {
        return el._type ?? '';
      },
      ownerDocument: null,
      classList: {
        toggle(name, force) {
          const names = new Set(el.className.split(/\s+/).filter(Boolean));
          const on = force === undefined ? !names.has(name) : Boolean(force);
          if (on) names.add(name);
          else names.delete(name);
          el.className = [...names].join(' ');
          return on;
        },
        contains(name) {
          return el.className.split(/\s+/).includes(name);
        },
      },
      setAttribute(name, value) {
        el.attributes[name] = String(value);
        if (name === 'class') el.className = String(value);
        if (name === 'type') el.type = String(value);
        if (name.startsWith('data-')) el.dataset[name.slice(5)] = String(value);
      },
      getAttribute(name) {
        if (name === 'class') return el.className;
        if (name === 'type' && el.type) return el.type;
        return Object.hasOwn(el.attributes, name) ? el.attributes[name] : null;
      },
      append(...nodes) {
        for (const node of nodes) {
          if (typeof node === 'string') {
            const text = createElement('#text');
            text._text = node;
            el.children.push(text);
          } else {
            el.children.push(node);
          }
        }
      },
      addEventListener(type, listener) {
        (el.listeners[type] ??= []).push(listener);
      },
      click() {
        for (const listener of el.listeners.click ?? []) listener({ type: 'click', target: el });
      },
      getBoundingClientRect() {
        return { top: 640, width: 120, height: 44 };
      },
      querySelector(selector) {
        return el.querySelectorAll(selector)[0];
      },
      querySelectorAll(selector) {
        const found = [];
        const visit = (node) => {
          if (matches(node, selector)) found.push(node);
          for (const child of node.children) visit(child);
        };
        for (const child of el.children) visit(child);
        return found;
      },
      set textContent(value) {
        el._text = String(value);
        el.children = [];
      },
      get textContent() {
        if (el.children.length === 0) return el._text;
        return el._text + el.children.map((child) => child.textContent).join('');
      },
      set innerHTML(html) {
        el.children = [];
        el._text = '';
        parseInto(el, html);
      },
    };
    el.ownerDocument = document;
    return el;
  }

  function matches(node, selector) {
    if (selector === 'button') return node.tagName === 'BUTTON';
    if (selector.startsWith('.')) return node.className.split(/\s+/).includes(selector.slice(1));
    const data = selector.match(/^\[data-readout="([^"]+)"\]$/);
    if (data) return node.dataset.readout === data[1] || node.attributes['data-readout'] === data[1];
    return false;
  }

  function parseInto(parent, html) {
    const tokens = html.match(/<\/?[^>]+>|[^<]+/g) ?? [];
    const stack = [parent];
    for (const token of tokens) {
      if (token.startsWith('</')) {
        stack.pop();
        continue;
      }
      if (token.startsWith('<')) {
        const selfClosing = token.endsWith('/>');
        const inner = token.slice(1, selfClosing ? -2 : -1).trim();
        const space = inner.search(/\s/);
        const tag = space === -1 ? inner : inner.slice(0, space);
        const node = createElement(tag);
        if (space !== -1) {
          const attrs = parseAttrs(inner.slice(space));
          for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
        }
        stack.at(-1).append(node);
        if (!selfClosing) stack.push(node);
        continue;
      }
      const text = token.replace(/\s+/g, ' ').trim();
      if (text) stack.at(-1)._text += text;
    }
  }

  const document = { documentElement, createElement };
  return { document, documentElement };
}

function withDom(run) {
  const previous = {
    document: globalThis.document,
    window: globalThis.window,
    ResizeObserver: globalThis.ResizeObserver,
  };
  const { document } = createDom();
  globalThis.document = document;
  globalThis.window = { innerHeight: 720, addEventListener() {} };
  globalThis.ResizeObserver = class { observe() {} };
  try {
    return run(document);
  } finally {
    globalThis.document = previous.document;
    globalThis.window = previous.window;
    globalThis.ResizeObserver = previous.ResizeObserver;
  }
}

function mountPanel() {
  return withDom(() => {
    const root = document.createElement('nav');
    const calls = { lens: [] };
    const panel = createLcarsPanel(root, {
      counts: COUNTS,
      onModeRequest() {},
      onLayoutRequest() {},
      onLensRequest(lens) {
        calls.lens.push(lens);
      },
      onTagsRequest() {},
      onEditsRequest() {},
      onMotionRequest() {},
    });
    const layout = root.querySelector('.lcars-layouts');
    const buttons = layout.querySelectorAll('button');
    return { root, panel, calls, layout, buttons };
  });
}

test('the Layout group holds Tower, Radial and the lens buttons as native controls', () => {
  const { buttons } = mountPanel();
  assert.deepEqual(buttons.map((button) => button.textContent), [
    'Tower', 'Radial', 'Tags', 'Rating', 'Year', 'Narrator', 'Format', 'Status',
  ]);
  for (const button of buttons) {
    assert.equal(button.tagName, 'BUTTON');
    assert.equal(button.getAttribute('type'), 'button');
  }
});

test('the Lens readout starts on Tags and follows the active lens', () => {
  const { root, panel } = mountPanel();
  const readout = root.querySelector('[data-readout="lens"]');
  assert.equal(readout.textContent, 'Tags');
  panel.showLens(LENSES.rating);
  assert.equal(readout.textContent, 'Rating');
  panel.showLens(LENSES.status);
  assert.equal(readout.textContent, 'Status');
});

test('lens buttons set aria-pressed and is-active for the active lens', () => {
  const { panel, buttons } = mountPanel();
  const rating = buttons.find((button) => button.textContent === 'Rating');
  const tags = buttons.find((button) => button.textContent === 'Tags');
  panel.showLens(LENSES.tags);
  assert.equal(tags.getAttribute('aria-pressed'), 'true');
  assert.equal(tags.classList.contains('is-active'), true);
  assert.equal(rating.getAttribute('aria-pressed'), 'false');
  panel.showLens(LENSES.rating);
  assert.equal(rating.getAttribute('aria-pressed'), 'true');
  assert.equal(rating.classList.contains('is-active'), true);
  assert.equal(tags.getAttribute('aria-pressed'), 'false');
});

test('clicking a lens button asks for that lens', () => {
  const { buttons, calls } = mountPanel();
  buttons.find((button) => button.textContent === 'Year').click();
  buttons.find((button) => button.textContent === 'Narrator').click();
  assert.deepEqual(calls.lens, [LENSES.year, LENSES.narrator]);
});

test('the Layout group wraps, uses pill buttons, and phone lens buttons are at least 44 px', () => {
  assert.match(css, /\.lcars-layouts \{[^}]*flex-wrap:\s*wrap/);
  assert.match(css, /\.lcars-modes\.lcars-layouts button[\s\S]*border-radius:\s*10px/);
  const coarse = [...css.matchAll(/@media \(pointer: coarse\) \{([^@]*?)\n\}/g)].map((match) => match[1]).join('\n');
  const rule = coarse.match(/\.lcars-modes button[^{]*\{([^}]*)\}/)?.[1] ?? '';
  const block = Number(rule.match(/min-block-size: (\d+)px/)?.[1]);
  const inline = Number(rule.match(/min-inline-size: (\d+)px/)?.[1]);
  assert.ok(block >= TOUCH_TARGET_PX, rule || 'no coarse-pointer rule for layout buttons');
  assert.ok(inline >= TOUCH_TARGET_PX, rule || 'no coarse-pointer inline size for layout buttons');
});

test('on a narrow screen the Layout group uses four equal columns so labels stay whole', () => {
  const narrow = [...css.matchAll(/@media \(max-width: 760px\), \(max-height: 520px\) and \(pointer: coarse\) \{([\s\S]*?)\n\}/g)]
    .map((match) => match[1])
    .join('\n');
  assert.match(narrow, /\.lcars-layouts \{[^}]*display:\s*grid/);
  assert.match(narrow, /grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(narrow, /\.lcars-layouts button \{[^}]*white-space:\s*nowrap/);
});
