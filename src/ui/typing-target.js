// True when a key event is someone typing into a form field (phase E1 edit
// sheet), so walking, mode keys and the inspector leave the key alone.
const FIELD_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA']);

export function isTypingTarget(event) {
  const target = event.target;
  return Boolean(target && (target.isContentEditable || FIELD_TAGS.has(target.tagName)));
}
