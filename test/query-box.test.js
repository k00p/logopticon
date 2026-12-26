// LOG-UI-006: the query box commits on Enter, clears on Esc, and stays a typing target.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createQueryBox } from '../src/ui/query-box.js';
import { isTypingTarget } from '../src/ui/typing-target.js';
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
        if (name.startsWith('data-')) el.dataset[name.slice(5)] = String(value);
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
      dispatch(type, event) {
        for (const listener of el.listeners[type] ?? []) listener(event);
      },
      focus() {},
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
    const readout = selector.match(/^\[data-readout="([^"]+)"\]$/);
    if (readout) return node.dataset?.readout === readout[1] || node.attributes?.['data-readout'] === readout[1];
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

test('the panel query box commits on Enter and clears on Esc', () => {
  withDom(() => {
    const root = document.createElement('nav');
    const panel = createLcarsPanel(root, {
      counts: COUNTS,
      onModeRequest() {},
      onLayoutRequest() {},
      onLensRequest() {},
      onTagsRequest() {},
      onEditsRequest() {},
      onMotionRequest() {},
    });
    const calls = [];
    const box = createQueryBox(panel.queryRoot, {
      onDraft: (text) => calls.push(['draft', text]),
      onCommit: (text) => calls.push(['commit', text]),
      onClear: () => calls.push(['clear']),
    });
    const input = root.querySelector('.lcars-query-input');
    input.value = 'fantasy';
    input.dispatch('input', { target: input });
    input.dispatch('keydown', { code: 'Enter', preventDefault() {}, stopPropagation() {} });
    input.dispatch('keydown', { code: 'Escape', preventDefault() {}, stopPropagation() {} });
    assert.deepEqual(calls, [['draft', 'fantasy'], ['commit', 'fantasy'], ['clear']]);
    assert.equal(input.value, '');
    box.showReadout('Understood "fantasy" as tag Fantasy.');
    assert.equal(root.querySelector('[data-query-readout]').textContent, 'Understood "fantasy" as tag Fantasy.');
    panel.showQuery('Understood "fantasy" as tag Fantasy.');
    assert.equal(root.querySelector('[data-readout="query"]').textContent, 'Understood "fantasy" as tag Fantasy.');
  });
});

test('typing in the query box is a typing target, so camera keys stay quiet', () => {
  assert.equal(isTypingTarget({ target: { tagName: 'INPUT' } }), true);
});

test('phone query box and readout can wrap and keep a 44 px field', () => {
  assert.match(css, /\.lcars-query-readout \{[^}]*overflow-wrap:\s*anywhere/);
  const coarse = [...css.matchAll(/@media \(pointer: coarse\) \{([^@]*?)\n\}/g)].map((match) => match[1]).join('\n');
  assert.match(coarse, /\.lcars-query-input/);
  const narrow = [...css.matchAll(/@media \(max-width: 760px\), \(max-height: 520px\) and \(pointer: coarse\) \{([\s\S]*?)\n\}/g)]
    .map((match) => match[1])
    .join('\n');
  assert.match(narrow, /\.lcars-row-query \{[^}]*flex-basis:\s*100%/);
});
