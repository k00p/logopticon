import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HeldKeys } from '../src/camera/held-keys.js';
import { isTypingTarget } from '../src/ui/typing-target.js';

function fakeTarget() {
  const listeners = {};
  return {
    listeners,
    addEventListener: (type, listener) => { (listeners[type] ??= []).push(listener); },
    fire(type, event) { for (const listener of listeners[type] ?? []) listener(event); },
  };
}

const keyEvent = (code, tagName) => ({ code, target: { tagName }, preventDefault() { this.prevented = true; } });

test('form fields are typing targets, the page is not', () => {
  for (const tagName of ['INPUT', 'SELECT', 'TEXTAREA']) assert.equal(isTypingTarget({ target: { tagName } }), true);
  assert.equal(isTypingTarget({ target: { tagName: 'CANVAS' } }), false);
  assert.equal(isTypingTarget({ target: { tagName: 'DIV', isContentEditable: true } }), true);
  assert.equal(isTypingTarget({}), false);
});

test('a key typed into a field does not walk and is not swallowed', () => {
  const target = fakeTarget();
  const keys = new HeldKeys({ KeyW: 'forward' }, { target, documentTarget: fakeTarget(), shouldPrevent: () => true });
  const typed = keyEvent('KeyW', 'INPUT');
  target.fire('keydown', typed);
  assert.deepEqual([...keys], []);
  assert.equal(typed.prevented, undefined);
  target.fire('keydown', keyEvent('KeyW', 'CANVAS'));
  assert.deepEqual([...keys], ['KeyW']);
  target.fire('keyup', keyEvent('KeyW', 'INPUT'));
  assert.deepEqual([...keys], []);
});
