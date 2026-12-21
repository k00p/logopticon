// Keeps the browser from scrolling, pull-to-refreshing or zooming the page
// while a finger works the plane. CSS (touch-action, overscroll-behavior) does
// most of it; older iOS Safari still needs its gesture events cancelled.

export function lockPageGestures() {
  for (const type of ['gesturestart', 'gesturechange']) {
    document.addEventListener(type, (event) => event.preventDefault());
  }
}
