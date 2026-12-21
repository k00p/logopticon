// Hold-to-fly buttons for touch screens while walking: up and down.

export function createLiftButtons(root, { onLift }) {
  for (const button of root.querySelectorAll('[data-lift]')) {
    const direction = Number(button.dataset.lift);
    const stop = () => { onLift(0); button.classList.remove('is-held'); };
    button.addEventListener('pointerdown', (event) => {
      onLift(direction);
      button.classList.add('is-held');
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener('pointerup', stop);
    button.addEventListener('pointercancel', stop);
    button.addEventListener('lostpointercapture', stop);
    button.addEventListener('contextmenu', (event) => event.preventDefault());
  }
}
