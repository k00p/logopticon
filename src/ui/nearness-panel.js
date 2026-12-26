// The anchor and its nearness slider (phase D1). Moving the slider shows at
// once how many books it would keep; letting go moves them, so a drag makes
// one swarm rather than many. The anchor's tags show as chips, with avoid and
// penalty tags dimmed. Built with textContent only, so CSV titles are never
// parsed as HTML.

const HINT = 'Slide right for only the closest books, left to widen the circle. Toggled tags limit who counts as near.';
const SLIDER = Object.freeze({ min: 10, max: 100, step: 5 });

// onChange(minimum) commits a new minimum (0 to 1); onDrop drops the anchor.
export function createNearnessPanel(root, { onChange, onDrop }) {
  root.hidden = true;
  root.innerHTML = `
    <header class="nearness-head">
      <h2 id="nearness-title">Near</h2>
      <button type="button" class="nearness-drop">Drop anchor</button>
    </header>
    <p class="nearness-anchor"></p>
    <label class="nearness-slider">
      <span>Nearness</span>
      <input type="range" min="${SLIDER.min}" max="${SLIDER.max}" step="${SLIDER.step}" aria-describedby="nearness-count" />
      <output id="nearness-count" aria-live="polite"></output>
    </label>
    <div class="tag-chips nearness-tags" aria-label="Anchor tags"></div>
    <p class="nearness-hint"></p>`;
  root.setAttribute('aria-labelledby', 'nearness-title');
  root.querySelector('.nearness-hint').textContent = HINT;
  const slider = root.querySelector('input');
  const output = root.querySelector('output');
  let countAt = () => 0;
  const showCount = () => {
    const percent = Number(slider.value);
    const count = countAt(percent / 100);
    output.textContent = `At least ${percent}% near: ${count} ${count === 1 ? 'book' : 'books'}`;
  };
  slider.addEventListener('input', showCount);
  slider.addEventListener('change', () => onChange(Number(slider.value) / 100));
  root.querySelector('.nearness-drop').addEventListener('click', onDrop);
  return {
    // label: the book title, or Series / Author plus the name; tags: [{ name, isDimmed }];
    // minimum: 0 to 1; countAt(minimum) gives how many books are at least that near.
    show({ label, tags, minimum, countAt: count }) {
      countAt = count;
      root.querySelector('.nearness-anchor').textContent = label;
      root.querySelector('.nearness-tags').replaceChildren(...tags.map(chipOf));
      slider.value = String(Math.round(minimum * 100));
      showCount();
      root.hidden = false;
      document.body.dataset.nearness = 'open';
    },
    hide() {
      root.hidden = true;
      document.body.dataset.nearness = 'closed';
    },
  };
}

function chipOf({ name, isDimmed }) {
  const chip = document.createElement('span');
  chip.className = 'tag-chip is-static';
  chip.classList.toggle('is-dimmed', isDimmed);
  chip.textContent = name;
  return chip;
}
