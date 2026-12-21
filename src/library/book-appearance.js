// How each status reads on the plane (§3). Filled means read; everything else
// is hollow. This table is the single source of that rule. Pool
// candidates (phase D2) are hollow too, in their own tint with a crown mark.

export const FORMS = Object.freeze({ filled: 'filled', hollow: 'hollow' });
export const MARKS = Object.freeze({ none: 'none', ownedPip: 'owned-pip', startedCap: 'started-cap', candidateCrown: 'candidate-crown' });

const STATUS_APPEARANCE = Object.freeze({
  read: { form: FORMS.filled, brightness: 1, mark: MARKS.none, isDusty: false },
  'owned-unread': { form: FORMS.hollow, brightness: 0.9, mark: MARKS.ownedPip, isDusty: false },
  want: { form: FORMS.hollow, brightness: 0.6, mark: MARKS.none, isDusty: false },
  reading: { form: FORMS.hollow, brightness: 0.9, mark: MARKS.startedCap, isDusty: false },
  dnf: { form: FORMS.hollow, brightness: 0.25, mark: MARKS.none, isDusty: true },
  candidate: { form: FORMS.hollow, brightness: 1, mark: MARKS.candidateCrown, isDusty: false, isCandidate: true },
});

// A rating of 3 or lower dims a filled book without making it hollow (§3.1).
const RATING_BRIGHTNESS = Object.freeze({ 1: 0.35, 2: 0.35, 3: 0.6 });

export function appearanceOf(book) {
  const base = STATUS_APPEARANCE[book.status];
  if (!base) throw new Error(`No appearance for status "${book.status}" on "${book.title}"`);
  const ratingBrightness = base.form === FORMS.filled ? RATING_BRIGHTNESS[book.rating] ?? 1 : 1;
  return { ...base, brightness: base.brightness * ratingBrightness };
}

export function isFilled(book) {
  return appearanceOf(book).form === FORMS.filled;
}
