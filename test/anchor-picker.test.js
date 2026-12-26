// LOG-DISC-005: the Anchor sheet lists series and authors, filters as you type,
// and keeps 44 px targets on a coarse pointer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createAnchorPicker } from '../src/ui/anchor-picker.js';
import { createDetailCard } from '../src/ui/detail-card.js';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const TOUCH_TARGET_PX = 44;

function parseAttrs(source) {
  const attrs = {};
  for (const match of source.matchAll(/([^\s=]+)(?:="([^"]*)")?/g)) {
    attrs[match[1]] = match[2] ?? '';
  }
  return attrs;
}

function createDom() {
  const body = { dataset: {} };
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
      },
      setAttribute(name, value) {
        el.attributes[name] = String(value);
        if (name === 'class') el.className = String(value);
        if (name.startsWith('data-')) el.dataset[name.slice(5)] = String(value);
      },
      getAttribute(name) {
        return Object.hasOwn(el.attributes, name) ? el.attributes[name] : null;
      },
      append(...nodes) {
        for (const node of nodes) el.children.push(node);
      },
      replaceChildren(...nodes) {
        el.children = [...nodes];
      },
      addEventListener(type, listener) {
        (el.listeners[type] ??= []).push(listener);
      },
      dispatch(type, event) {
        for (const listener of el.listeners[type] ?? []) listener(event);
      },
      click() {
        for (const listener of el.listeners.click ?? []) listener({ type: 'click', target: el });
      },
      focus() {},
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
      set innerHTML(htmlText) {
        el.children = [];
        el._text = '';
        parseInto(el, htmlText);
      },
    };
    return el;
  }

  function matches(node, selector) {
    if (!node) return false;
    if (selector.startsWith('.')) return String(node.className ?? '').split(/\s+/).includes(selector.slice(1));
    if (/^[a-z]+$/i.test(selector)) return node.tagName === selector.toUpperCase();
    const data = selector.match(/^\[data-([^\]]+)\]$/);
    if (data) return node.dataset?.[data[1]] !== undefined || node.attributes?.[`data-${data[1]}`] !== undefined;
    return false;
  }

  function parseInto(parent, htmlText) {
    const tokens = htmlText.match(/<\/?[^>]+>|[^<]+/g) ?? [];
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

  return { document: { body, createElement }, body };
}

function withDom(run) {
  const previous = globalThis.document;
  const { document } = createDom();
  globalThis.document = document;
  try {
    return run(document);
  } finally {
    globalThis.document = previous;
  }
}

test('the page has an anchor picker sheet', () => {
  assert.match(html, /id="anchor-picker"/);
});

test('the picker lists series and authors, filters them, and reports a pick', () => {
  withDom((document) => {
    const picks = [];
    const root = document.createElement('aside');
    const picker = createAnchorPicker(root, {
      catalog: { series: ['Lantern Cycle', 'Harbor Tales'], authors: ['Ada Abbot', 'Cleo Castell'] },
      onPickSeries: (name) => picks.push(['series', name]),
      onPickAuthor: (name) => picks.push(['author', name]),
      onOpenChange() {},
    });
    picker.setOpen(true);
    const seriesButtons = () => root.querySelector('[data-anchor-series]').children;
    assert.equal(seriesButtons().length, 2);
    const filter = root.querySelector('input');
    filter.value = 'lant';
    filter.dispatch('input', { target: filter });
    assert.equal(seriesButtons().length, 1);
    assert.equal(seriesButtons()[0].textContent, 'Lantern Cycle');
    seriesButtons()[0].click();
    assert.deepEqual(picks, [['series', 'Lantern Cycle']]);
    assert.equal(picker.isOpen, false);
  });
});

test('a book card offers Series and Author when those fields are filled', () => {
  withDom((document) => {
    const calls = [];
    const root = document.createElement('aside');
    const card = createDetailCard(root, {
      onClose() {},
      onFindNear: () => calls.push('book'),
      onFindNearSeries: () => calls.push('series'),
      onFindNearAuthor: () => calls.push('author'),
      onEdit() {},
      describeTags: () => ({}),
    });
    card.show({
      title: 'Work 1', author: 'Ada Abbot', series: 'Lantern Cycle', seriesNumber: '1',
      formats: [], sources: [], status: 'read', rating: 0, tags: [], notes: '',
    });
    const labels = root.querySelector('.card-actions').children.map((button) => button.textContent);
    assert.deepEqual(labels, ['Find near', 'Series', 'Author', 'Edit', 'Put back']);
    root.querySelector('.card-actions').children[1].click();
    root.querySelector('.card-actions').children[2].click();
    assert.deepEqual(calls, ['series', 'author']);
  });
});

test('while the Anchor sheet is open, the Near panel is hidden on desktop as well as phone', () => {
  const withoutPhone = css.replace(/@media \(max-width: 760px\), \(max-height: 520px\) and \(pointer: coarse\) \{[\s\S]*?\n\}/g, '');
  assert.match(withoutPhone, /body\[data-anchor-picker='open'\] #nearness \{[^}]*display:\s*none/);
});

test('on a coarse pointer the anchor picker targets are at least 44 px', () => {
  const coarse = [...css.matchAll(/@media \(pointer: coarse\) \{([^@]*?)\n\}/g)].map((match) => match[1]).join('\n');
  assert.match(coarse, /\.anchor-pick/);
  assert.match(coarse, /\.lcars-anchor-toggle/);
  const pick = coarse.match(/\.anchor-pick[^{]*\{[^}]*min-block-size: (\d+)px/)
    ?? css.match(/\.anchor-pick, \.anchor-picker-filter input \{[^}]*min-block-size: (\d+)px/);
  const height = Number(
    (css.match(/\.anchor-pick, \.anchor-picker-filter input \{ min-block-size: (\d+)px/) ?? [])[1]
    ?? (coarse.match(/min-block-size: (\d+)px/) ?? [])[1],
  );
  assert.ok(height >= TOUCH_TARGET_PX, `touch target ${height}`);
  assert.ok(pick || height >= TOUCH_TARGET_PX);
});
