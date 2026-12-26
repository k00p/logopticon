// LOG-UI-008: the panel Sound control, its pressed state and touch size.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createLcarsPanel } from '../src/ui/lcars-panel.js';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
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
        if (name.startsWith('data-')) el.dataset[name.slice(5)] = String(value);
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

  const document = {
    documentElement,
    createElement,
  };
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
  globalThis.window = {
    innerHeight: 720,
    addEventListener() {},
  };
  globalThis.ResizeObserver = class {
    observe() {}
  };
  try {
    return run(document);
  } finally {
    globalThis.document = previous.document;
    globalThis.window = previous.window;
    globalThis.ResizeObserver = previous.ResizeObserver;
  }
}

function mountPanel(handlers = {}) {
  return withDom(() => {
    const root = document.createElement('nav');
    const calls = { sound: 0 };
    const panel = createLcarsPanel(root, {
      counts: COUNTS,
      onModeRequest() {},
      onLayoutRequest() {},
      onTagsRequest() {},
      onEditsRequest() {},
      onMotionRequest() {},
      onSoundRequest() {
        calls.sound += 1;
        handlers.onSoundRequest?.();
      },
    });
    return { root, panel, calls, button: root.querySelector('.lcars-sound-toggle') };
  });
}

test('the Sound button is a native control with a fixed label and starts off', () => {
  const { button } = mountPanel();
  assert.equal(button.tagName, 'BUTTON');
  assert.equal(button.getAttribute('type'), 'button');
  assert.equal(button.textContent, 'Sound');
  assert.equal(button.getAttribute('aria-pressed'), 'false');
});

test('showSound keeps the label fixed and matches aria-pressed with is-active', () => {
  const { panel, button } = mountPanel();
  panel.showSound(true);
  assert.equal(button.textContent, 'Sound');
  assert.equal(button.getAttribute('aria-pressed'), 'true');
  assert.equal(button.classList.contains('is-active'), true);
  panel.showSound(false);
  assert.equal(button.textContent, 'Sound');
  assert.equal(button.getAttribute('aria-pressed'), 'false');
  assert.equal(button.classList.contains('is-active'), false);
});

test('clicking the Sound button calls onSoundRequest', () => {
  const { button, calls } = mountPanel();
  button.click();
  assert.equal(calls.sound, 1);
});

test('the composition root wires the Sound control to the shared sound module', () => {
  assert.match(main, /createSound/);
  assert.match(main, /onSoundRequest: \(\) => sound\.toggle\(\)/);
  assert.match(main, /panel\.showSound\(sound\.isEnabled\(\)\)/);
  assert.match(main, /sound\.subscribe\(\(isEnabled\) => panel\.showSound\(isEnabled\)\)/);
});

test('on a phone the Sound control is at least 44 px and stays in the control row', () => {
  const coarse = [...css.matchAll(/@media \(pointer: coarse\) \{([^@]*?)\n\}/g)].map((match) => match[1]).join('\n');
  const rule = coarse.match(/\.lcars-sound-toggle[^{]*\{([^}]*)\}/)?.[1]
    ?? '';
  const block = Number(rule.match(/min-block-size: (\d+)px/)?.[1]);
  const inline = Number(rule.match(/min-inline-size: (\d+)px/)?.[1]);
  assert.ok(block >= TOUCH_TARGET_PX, rule || 'no coarse-pointer rule for the Sound control');
  assert.ok(inline >= TOUCH_TARGET_PX, rule || 'no coarse-pointer inline size for the Sound control');
  const narrow = [...css.matchAll(/@media \(max-width: 760px\), \(max-height: 520px\) and \(pointer: coarse\) \{([\s\S]*?)\n\}/g)]
    .map((match) => match[1])
    .join('\n');
  assert.doesNotMatch(narrow, /\.lcars-sound-toggle \{[^}]*display:\s*none/);
});
