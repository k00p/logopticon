// The time slider beside the Year lens (LOG-UI-007). It appears only while
// the Year lens is active. The range is the dated years that exist. The
// readout names the year and the undated count. Native range semantics keep
// keyboard, mouse and touch working.

import { datedYearRangeOf, timeSliderReadout } from '../layout/time-slider.js';

export function createTimeSlider(root, { onYearRequest }) {
  const row = root.querySelector('.lcars-row-time');
  const input = root.querySelector('.lcars-time-input');
  const yearOut = root.querySelector('.lcars-time-year');
  const undatedOut = root.querySelector('[data-undated-count]');
  if (!row || !input || !yearOut || !undatedOut) {
    throw new Error('The time slider needs a row, a range, a year and an undated count');
  }

  const commit = () => onYearRequest?.(Number(input.value));
  input.addEventListener('input', () => {
    yearOut.textContent = input.value;
  });
  input.addEventListener('change', commit);

  return {
    show({ visible, books, year, undatedCount }) {
      row.hidden = !visible;
      if (!visible) return;
      const range = datedYearRangeOf(books);
      if (!range) {
        input.disabled = true;
        input.min = '0';
        input.max = '0';
        input.value = '0';
        yearOut.textContent = 'None';
      } else {
        input.disabled = false;
        input.min = String(range.min);
        input.max = String(range.max);
        input.value = String(year ?? range.max);
        yearOut.textContent = input.value;
      }
      undatedOut.textContent = `Undated ${undatedCount}`;
      row.setAttribute('aria-label', timeSliderReadout({ year: range ? Number(input.value) : undefined, undatedCount }));
    },
  };
}
