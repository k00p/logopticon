// LOG-UI-007: the time slider sits with the Year lens, shows the undated count,
// and keeps a 44 px touch target on a coarse pointer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createLcarsPanel } from '../src/ui/lcars-panel.js';
import { createTimeSlider } from '../src/ui/time-slider.js';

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
      value: '',
      min: '',
      max: '',
      disabled: false,
      hidden: false,
      _text: '',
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
        if (name === 'hidden') el.hidden = true;
        if (name.startsWith('data-')) el.dataset[name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = String(value);
      },
      getAttribute(name) {
        if (name === 'class') return el.className;
        return Object.hasOwn(el.attributes, name) ? el.attributes[name] : null;
      },
      append(...nodes) {
        for (const node of nodes) {
          if (typeof node === 'string') {
            const text = createElement('#text');
            text._text = node;
            el.children.push(text);
          } else if (node) {
            el.children.push(node);
          }
        }
      },
      addEventListener(type, listener) {
        (el.listeners[type] ??= []).push(listener);
      },
      dispatch(type) {
        for (const listener of el.listeners[type] ?? []) listener({ type, target: el });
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
          for (const child of node.children ?? []) visit(child);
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
    return el;
  }

  function matches(node, selector) {
    if (selector.startsWith('.')) return (node.className ?? '').split(/\s+/).includes(selector.slice(1));
    const data = selector.match(/^\[data-([^\]]+)\]$/);
    if (data) {
      const key = data[1].replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
      return node.dataset[key] !== undefined || node.attributes[`data-${data[1]}`] !== undefined;
    }
    const attr = selector.match(/^\[([^=]+)="([^"]+)"\]$/);
    if (attr) return node.attributes[attr[1]] === attr[2];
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
          for (const [name, value] of Object.entries(attrs)) {
            node.setAttribute(name, value);
            if (name === 'min' || name === 'max' || name === 'value' || name === 'step') node[name] = value;
            if (name === 'type') node.type = value;
          }
        }
        stack.at(-1).append(node);
        if (!selfClosing) stack.push(node);
        continue;
      }
      const text = token.replace(/\s+/g, ' ').trim();
      if (text) stack.at(-1)._text += text;
    }
  }

  return { document: { documentElement, createElement }, documentElement };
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

const books = [
  { id: 0, dateFinished: '2023-01-01' },
  { id: 1, dateFinished: '2025-06-01' },
  { id: 2, dateFinished: '' },
];

test('the panel holds a native time range and an undated count, hidden until Year is active', () => {
  withDom(() => {
    const root = document.createElement('nav');
    createLcarsPanel(root, {
      counts: COUNTS,
      onModeRequest() {},
      onLayoutRequest() {},
      onLensRequest() {},
      onTagsRequest() {},
      onEditsRequest() {},
      onMotionRequest() {},
    });
    const row = root.querySelector('.lcars-row-time');
    const input = root.querySelector('.lcars-time-input');
    assert.equal(row.hidden, true);
    assert.equal(row.getAttribute('role'), 'group');
    assert.equal(input.tagName, 'INPUT');
    assert.equal(input.getAttribute('type'), 'range');
    assert.equal(input.getAttribute('aria-label'), 'Time year');
    assert.equal(root.querySelector('[data-undated-count]').textContent, 'Undated 0');
  });
});

test('showing the slider sets the dated range, the year, and the undated count', () => {
  withDom(() => {
    const root = document.createElement('nav');
    createLcarsPanel(root, {
      counts: COUNTS,
      onModeRequest() {},
      onLayoutRequest() {},
      onTagsRequest() {},
      onEditsRequest() {},
      onMotionRequest() {},
    });
    const years = [];
    const slider = createTimeSlider(root, { onYearRequest: (year) => years.push(year) });
    slider.show({ visible: true, books, year: 2025, undatedCount: 1 });
    const row = root.querySelector('.lcars-row-time');
    const input = root.querySelector('.lcars-time-input');
    assert.equal(row.hidden, false);
    assert.equal(input.min, '2023');
    assert.equal(input.max, '2025');
    assert.equal(input.value, '2025');
    assert.equal(root.querySelector('.lcars-time-year').textContent, '2025');
    assert.equal(root.querySelector('[data-undated-count]').textContent, 'Undated 1');
    input.value = '2023';
    input.dispatch('change');
    assert.deepEqual(years, [2023]);
    slider.show({ visible: false, books, year: 2023, undatedCount: 1 });
    assert.equal(row.hidden, true);
  });
});

test('the time range is at least 44 px on a coarse pointer, and the phone row stays full width', () => {
  const coarse = [...css.matchAll(/@media \(pointer: coarse\) \{([^@]*?)\n\}/g)].map((match) => match[1]).join('\n');
  assert.match(coarse, /\.lcars-time-input/);
  const rule = coarse.match(/\.lcars-time-input[^{]*\{([^}]*)\}/)?.[1]
    ?? coarse.match(/\.lcars-modes button[^{]*\{([^}]*)\}/)?.[1]
    ?? '';
  const block = Number(rule.match(/min-block-size: (\d+)px/)?.[1]);
  assert.ok(block >= TOUCH_TARGET_PX, rule || 'no coarse-pointer rule for the time slider');
  const narrow = [...css.matchAll(/@media \(max-width: 760px\), \(max-height: 520px\) and \(pointer: coarse\) \{([\s\S]*?)\n\}/g)]
    .map((match) => match[1])
    .join('\n');
  assert.match(narrow, /\.lcars-row-time/);
});

test('on a phone the Time row sits under the Layout buttons', () => {
  const narrow = [...css.matchAll(/@media \(max-width: 760px\), \(max-height: 520px\) and \(pointer: coarse\) \{([\s\S]*?)\n\}/g)]
    .map((match) => match[1])
    .join('\n');
  assert.match(narrow, /\.lcars-body \{[^}]*flex-direction:\s*column-reverse/);
  assert.match(narrow, /\.lcars-row-time \{[^}]*order:\s*-1/);
});
