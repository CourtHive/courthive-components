/**
 * A thin progress bar: how far a live match has gone towards its end.
 *
 * The bar fills in the inline direction (left to right, right to left in a right-to-left layout): its fill is
 * sized with `inline-size` from the inline start, so a `dir="rtl"` ancestor reverses it with no rule of its own.
 *
 * Progress can go DOWN (a match that looked like ending in two sets goes to a third), so the bar is allowed to
 * shrink. A consumer that rebuilds its DOM on each refresh passes the value it showed last as `from`, and the fill
 * eases from it with a one-shot keyframe — a transition cannot run on an element that was just created.
 *
 * `basis` says what the estimate came from. A projection from the score (`points`, `games`) draws a solid fill; one
 * from the clock or the format's average draws it striped, so a guess does not read as a measurement.
 */

export type ProgressBasis = 'points' | 'games' | 'clock' | 'average';

export interface ProgressValue {
  /** 0–1; clamped. */
  fraction: number;
  basis: ProgressBasis;
  /** Read out and shown on hover, e.g. "about 15 minutes left". */
  label?: string;
}

const ESTIMATED: ReadonlySet<ProgressBasis> = new Set(['clock', 'average']);

/** A fraction in 0–1, or 0 for anything that is not a finite number. */
export function clampProgress(fraction: unknown): number {
  const value = typeof fraction === 'number' && Number.isFinite(fraction) ? fraction : 0;
  return Math.min(1, Math.max(0, value));
}

/**
 * The bar element. `from` is the fraction shown last for the same match, when the consumer rebuilt the element:
 * the fill eases from it to the new value.
 */
export function createProgressBar(progress: ProgressValue, from?: number): HTMLElement {
  const fraction = clampProgress(progress.fraction);
  const bar = document.createElement('div');
  bar.className = 'spl-progress';
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', '100');
  bar.setAttribute('aria-valuenow', String(Math.round(fraction * 100)));
  if (progress.label) {
    bar.setAttribute('aria-valuetext', progress.label);
    bar.title = progress.label;
  }
  bar.dataset.progressBasis = progress.basis;
  if (ESTIMATED.has(progress.basis)) bar.dataset.estimate = 'true';
  bar.style.setProperty('--spl-progress', String(fraction));

  const previous = from === undefined ? undefined : clampProgress(from);
  if (previous !== undefined && previous !== fraction) {
    bar.dataset.easing = 'true';
    bar.style.setProperty('--spl-progress-from', String(previous));
  }

  const fill = document.createElement('span');
  fill.className = 'spl-progress-fill';
  bar.appendChild(fill);
  return bar;
}
