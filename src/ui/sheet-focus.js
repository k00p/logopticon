// Keyboard and focus for the sheets: Tags, Edits and the book card (LOG-UI-009).
// Esc closes the sheet that opened last, opening a sheet moves focus into it, and
// closing it returns focus to the control that opened it.

const ESCAPE_CODE = 'Escape';
// While focus sits on a sheet itself, the keys that move or turn the camera
// would scroll the sheet instead, so they are stopped.
const SCROLL_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End']);

// sheets: [{ root, isOpen, close }]. Esc closes the sheet that opened last.
export function createSheetFocus(sheets, { target = window, documentTarget = document } = {}) {
  const openers = new Map(sheets.map((sheet) => [sheet, undefined]));
  const wasOpen = new Map(sheets.map((sheet) => [sheet, sheet.isOpen()]));
  const openOrder = sheets.filter((sheet) => sheet.isOpen());

  const canTakeFocus = (element) =>
    element && element !== documentTarget.body && element.isConnected && !element.closest('[hidden]');

  const entered = (sheet) => {
    openers.set(sheet, documentTarget.activeElement);
    sheet.root.tabIndex = -1;
    sheet.root.focus({ preventScroll: true });
    // A tap fires compatibility mouse events after the tap is recognized, and
    // their mousedown moves focus to the page. Focusing again on the next task
    // lands after them, unless the person has already moved focus meanwhile.
    setTimeout(() => {
      const active = documentTarget.activeElement;
      const stillWaiting = active === sheet.root || active === documentTarget.body;
      if (sheet.isOpen() && stillWaiting) sheet.root.focus({ preventScroll: true });
    });
  };

  const left = (sheet) => {
    const opener = openers.get(sheet);
    openers.set(sheet, undefined);
    const active = documentTarget.activeElement;
    const focusWentElsewhere = canTakeFocus(active) && !sheet.root.contains(active);
    if (focusWentElsewhere) return;
    if (canTakeFocus(opener)) opener.focus({ preventScroll: true });
    else if (active && sheet.root.contains(active)) active.blur();
  };

  // sync() runs after any sheet opens or closes, however it happened.
  // Sheets that closed in this sync give focus back before newly opened ones take it.
  const sync = () => {
    const changed = sheets.filter((sheet) => sheet.isOpen() !== wasOpen.get(sheet));
    for (const sheet of changed.filter((sheet) => !sheet.isOpen())) {
      wasOpen.set(sheet, false);
      openOrder.splice(openOrder.indexOf(sheet), 1);
      left(sheet);
    }
    for (const sheet of changed.filter((sheet) => sheet.isOpen())) {
      wasOpen.set(sheet, true);
      openOrder.push(sheet);
      entered(sheet);
    }
  };

  const closeTopSheet = () => {
    const top = openOrder.at(-1);
    if (!top) return false;
    top.close();
    sync();
    return true;
  };

  target.addEventListener('keydown', (event) => {
    if (event.code === ESCAPE_CODE) {
      if (closeTopSheet()) event.stopPropagation();
      return;
    }
    const onSheetItself = sheets.some((sheet) => sheet.isOpen() && documentTarget.activeElement === sheet.root);
    if (onSheetItself && SCROLL_KEYS.has(event.code)) event.preventDefault();
  }, true);

  return { sync };
}
