/**
 * Schedule Page — Now strip progress bar play-function tests.
 *
 * A live cell draws how far its match has gone towards its end as a 3px bar along its bottom: filled in the inline
 * direction, striped when the estimate comes from the clock or an average, absent on every cell that is not live, and
 * never adding to the cell's height. The strip rebuilds its cells on every refresh, so a changed value eases from the
 * one shown last.
 */
import { buildActiveStripPanel, type ActiveStripPanelData } from '../../components/schedule-page/ui/activeStrip';
// The strip's own stylesheet: the geometry assertions below need the bar's real size.
import '../../components/schedule-page/ui/styles';
import { expect, waitFor } from 'storybook/test';

// constants and types
import type { ProgressValue } from '../../components/schedule-page/ui/progressBar';
import type { Meta, StoryObj } from '@storybook/html-vite';

const meta: Meta = {
  title: 'Scheduling/Schedule Page/Tests/Strip Progress',
  // A play-function test: hidden from the sidebar, still run by `pnpm test:stories`.
  tags: ['!dev']
};
export default meta;

const CELL = '.spl-active-strip-cell';
const BAR = '.spl-progress';
const FILL = '.spl-progress-fill';
const CALLED = '2026-12-26T12:00:00.000Z';
const ABOUT_15 = 'about 15 minutes left';
const VALUE_NOW = 'aria-valuenow';

const matchUp = (matchUpId: string, over: Record<string, unknown> = {}) => ({ matchUpId, participantIds: [], ...over });

// C1 and C2 live, C3 suspended, C4 called (NEXT): only C1 and C2 may draw a bar.
const grid = {
  columns: [
    { courtId: 'C1', cells: [matchUp('M1', { matchUpStatus: 'IN_PROGRESS' })] },
    { courtId: 'C2', cells: [matchUp('M2', { matchUpStatus: 'IN_PROGRESS' })] },
    { courtId: 'C3', cells: [matchUp('M3', { matchUpStatus: 'SUSPENDED' })] },
    { courtId: 'C4', cells: [matchUp('M4', { matchUpStatus: 'TO_BE_PLAYED', calledAt: CALLED })] }
  ]
};

const points = (fraction: number, label?: string): ProgressValue => ({ fraction, basis: 'points', label });

function dataWith(matchUpProgress?: ActiveStripPanelData['matchUpProgress']): ActiveStripPanelData {
  return { grid, gridTemplateColumns: '48px repeat(4, 160px)', matchUpProgress };
}

function mount(data: ActiveStripPanelData, dir?: 'rtl') {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'padding: 16px;';
  if (dir) wrap.dir = dir;
  const strip = buildActiveStripPanel({}, { cellHeight: '56px' });
  strip.setData(data);
  wrap.appendChild(strip.element);
  return { wrap, strip };
}

const cellFor = (root: HTMLElement, courtId: string) =>
  root.querySelector<HTMLElement>(`${CELL}[data-court-id="${courtId}"]`);
const barFor = (root: HTMLElement, courtId: string) => cellFor(root, courtId)?.querySelector<HTMLElement>(BAR);

/** The fill's share of its bar, by rendered width. */
function shown(root: HTMLElement, courtId: string): number {
  const bar = barFor(root, courtId);
  const fill = bar?.querySelector<HTMLElement>(FILL);
  if (!bar || !fill) return Number.NaN;
  return fill.getBoundingClientRect().width / bar.getBoundingClientRect().width;
}

export const FillsByFraction: StoryObj = {
  name: 'A live cell fills its bar by its fraction: 0, 0.5 and 1',
  render: () => mount(dataWith({ M1: points(0), M2: points(0.5) })).wrap,
  play: async ({ canvasElement }) => {
    expect(shown(canvasElement, 'C1')).toBeCloseTo(0, 2);
    expect(shown(canvasElement, 'C2')).toBeCloseTo(0.5, 2);
    expect(barFor(canvasElement, 'C2')?.getBoundingClientRect().height).toBe(3);

    const full = mount(dataWith({ M1: points(1) })).wrap;
    canvasElement.appendChild(full);
    expect(shown(full, 'C1')).toBeCloseTo(1, 2);
  }
};

export const ClampedAndNamed: StoryObj = {
  name: 'Out-of-range fractions clamp, and the bar is a named progressbar',
  render: () => mount(dataWith({ M1: points(1.7, ABOUT_15), M2: points(-0.3) })).wrap,
  play: async ({ canvasElement }) => {
    const bar = barFor(canvasElement, 'C1');
    expect(bar?.getAttribute('role')).toBe('progressbar');
    expect(bar?.getAttribute(VALUE_NOW)).toBe('100');
    expect(bar?.getAttribute('aria-valuemin')).toBe('0');
    expect(bar?.getAttribute('aria-valuemax')).toBe('100');
    expect(bar?.getAttribute('aria-valuetext')).toBe(ABOUT_15);
    expect(bar?.title).toBe(ABOUT_15);
    expect(shown(canvasElement, 'C1')).toBeCloseTo(1, 2);
    expect(barFor(canvasElement, 'C2')?.getAttribute(VALUE_NOW)).toBe('0');
  }
};

export const OnlyLiveCellsDrawIt: StoryObj = {
  name: 'No bar without progress, and none on a suspended or called cell',
  render: () => mount(dataWith({ M2: points(0.4), M3: points(0.6), M4: points(0.2) })).wrap,
  play: async ({ canvasElement }) => {
    expect(barFor(canvasElement, 'C1')).toBeNull(); // live, no progress supplied
    expect(barFor(canvasElement, 'C2')).not.toBeNull();
    expect(barFor(canvasElement, 'C3')).toBeNull(); // suspended
    expect(barFor(canvasElement, 'C4')).toBeNull(); // called, NEXT
    const none = mount(dataWith()).wrap;
    canvasElement.appendChild(none);
    expect(none.querySelectorAll(BAR).length).toBe(0);
  }
};

export const HeightUnchanged: StoryObj = {
  name: 'The bar adds nothing to the cell height',
  render: () => {
    const host = document.createElement('div');
    host.appendChild(mount(dataWith()).wrap);
    host.appendChild(mount(dataWith({ M1: points(0.5), M2: points(0.9) })).wrap);
    return host;
  },
  play: async ({ canvasElement }) => {
    const [without, withBar] = Array.from(canvasElement.querySelectorAll<HTMLElement>('.spl-active-strip'));
    const height = (strip: HTMLElement, courtId: string) =>
      strip.querySelector<HTMLElement>(`${CELL}[data-court-id="${courtId}"]`)?.getBoundingClientRect().height;
    expect(height(withBar, 'C1')).toBe(height(without, 'C1'));
    expect(height(withBar, 'C2')).toBe(height(without, 'C2'));
    // and it sits inside the cell, on its bottom edge
    const cell = cellFor(withBar, 'C1')!.getBoundingClientRect();
    const bar = barFor(withBar, 'C1')!.getBoundingClientRect();
    expect(bar.bottom).toBeLessThanOrEqual(cell.bottom);
    expect(cell.bottom - bar.bottom).toBeLessThanOrEqual(3);
  }
};

export const ShrinksAndEases: StoryObj = {
  name: 'A refresh that lowers progress shrinks the bar, easing from the value shown last',
  render: () => {
    const { wrap, strip } = mount(dataWith({ M1: points(0.8) }));
    wrap.dataset.testStrip = 'true';
    (wrap as any).strip = strip;
    return wrap;
  },
  play: async ({ canvasElement }) => {
    const wrap = canvasElement.querySelector<HTMLElement>('[data-test-strip]') as any;
    expect(barFor(wrap, 'C1')?.dataset.easing).toBeUndefined(); // first render: nothing to ease from
    wrap.strip.setData(dataWith({ M1: points(0.4) }));
    const bar = barFor(wrap, 'C1');
    expect(bar?.dataset.easing).toBe('true');
    expect(bar?.style.getPropertyValue('--spl-progress-from')).toBe('0.8');
    expect(bar?.getAttribute(VALUE_NOW)).toBe('40');
    await waitFor(() => expect(shown(wrap, 'C1')).toBeCloseTo(0.4, 2), { timeout: 2000 });
    // the same value again: no easing
    wrap.strip.setData(dataWith({ M1: points(0.4) }));
    expect(barFor(wrap, 'C1')?.dataset.easing).toBeUndefined();
  }
};

export const StripedWhenEstimated: StoryObj = {
  name: 'An estimate from the clock or an average is striped; one from the score is solid',
  render: () =>
    mount(
      dataWith({
        M1: { fraction: 0.5, basis: 'clock' },
        M2: { fraction: 0.5, basis: 'games' }
      })
    ).wrap,
  play: async ({ canvasElement }) => {
    const fillImage = (courtId: string) =>
      getComputedStyle(barFor(canvasElement, courtId)!.querySelector(FILL)!).backgroundImage;
    expect(barFor(canvasElement, 'C1')?.dataset.estimate).toBe('true');
    expect(fillImage('C1')).toContain('repeating-linear-gradient');
    expect(barFor(canvasElement, 'C2')?.dataset.estimate).toBeUndefined();
    expect(fillImage('C2')).toBe('none');
    expect(barFor(canvasElement, 'C2')?.dataset.progressBasis).toBe('games');
  }
};

export const RightToLeft: StoryObj = {
  name: 'In a right-to-left layout the bar fills from the right',
  render: () => mount(dataWith({ M1: points(0.3) }), 'rtl').wrap,
  play: async ({ canvasElement }) => {
    const bar = barFor(canvasElement, 'C1')!.getBoundingClientRect();
    const fill = barFor(canvasElement, 'C1')!.querySelector(FILL)!.getBoundingClientRect();
    expect(Math.abs(fill.right - bar.right)).toBeLessThanOrEqual(1);
    expect(fill.left).toBeGreaterThan(bar.left + bar.width / 2);
  }
};
