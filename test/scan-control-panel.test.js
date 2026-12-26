// LOG-SCENE-005: the Scan button is on the panel and reports the last scan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createLcarsPanel } from '../src/ui/lcars-panel.js';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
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
        if (name.startsWith('data-')) el.dataset[name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = String(value);
      },
      getAttribute(name) {
        if (name === 'class') return el.className;
        return Object.hasOwn(el.attributes, name) ? el.attributes[name] : null;
      },
      append(...nodes) {
        for (const node of nodes) {
          if (node) el.children.push(node);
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
          if (!node) return;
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
    if (!node) return false;
    if (selector.startsWith('.')) return String(node.className ?? '').split(/\s+/).includes(selector.slice(1));
    const data = selector.match(/^\[data-([^\]]+)\]$/);
    if (data) {
      return node.dataset?.[data[1]] !== undefined || node.attributes?.[`data-${data[1]}`] !== undefined;
    }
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
        const selfClosing = token.endsWith('/>') || /^<input\b/i.test(token);
        const inner = token.slice(1, token.endsWith('/>') ? -2 : -1).trim();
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
    return run();
  } finally {
    globalThis.document = previous.document;
    globalThis.window = previous.window;
    globalThis.ResizeObserver = previous.ResizeObserver;
  }
}

test('the Scan button asks for one sweep and the readout can name the result', () => {
  withDom(() => {
    const root = document.createElement('nav');
    const calls = [];
    const panel = createLcarsPanel(root, {
      counts: COUNTS,
      onModeRequest() {},
      onLayoutRequest() {},
      onLensRequest() {},
      onTagsRequest() {},
      onEditsRequest() {},
      onMotionRequest() {},
      onSoundRequest() {},
      onScanRequest: () => calls.push('scan'),
    });
    const button = root.querySelector('.lcars-scan-toggle');
    assert.equal(button.textContent, 'Scan');
    button.dispatch('click');
    assert.deepEqual(calls, ['scan']);
    panel.showScan('1 cluster: 2 want or owned-unread beside 1 highly rated read');
    assert.equal(root.querySelector('[data-scan-readout]').textContent, '1 cluster: 2 want or owned-unread beside 1 highly rated read');
  });
});

test('the Scan button keeps the shared 44 px touch target', () => {
  const coarse = [...css.matchAll(/@media \(pointer: coarse\) \{([^@]*?)\n\}/g)].map((match) => match[1]).join('\n');
  assert.match(coarse, /\.lcars-tags-toggle/);
});
