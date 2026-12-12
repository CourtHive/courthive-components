/**
 * Schedule Grid Cell — the fixed layouts, asserted in a real DOM on the day drawn in
 * `ScheduleGridCellLayouts.stories.ts`.
 *
 * The state and the set scores are unit-tested (`__tests__/scheduleGridCellLayouts.test.ts`). These
 * plays pin what only a browser can: that a live cell is actually filled, in both themes; that a late
 * time is actually boxed; that the two score rows line up; and that nothing spills out of a cell at
 * the six-court width.
 *
 * Run as tests: `pnpm test:stories src/stories/schedule-page/ScheduleGridCellLayoutTests.stories.ts`
 */
import type { Meta, StoryObj } from '@storybook/html-vite';
import { applyThemePalette } from '../../theme/palettes';
import { buildLayoutDay } from './layoutDay';
import { expect } from 'storybook/test';

// constants and types
import type { ScheduleCellLayout } from '../../components/schedule-page';

const meta: Meta = {
  title: 'Scheduling/Schedule Page/Grid Cell/Tests/Layouts',
  tags: ['!dev']
};
export default meta;

const LAYOUTS: ScheduleCellLayout[] = ['tiles', 'cards', 'draw'];
const WIDTH = 'width: 1680px;';
const STATUS = '.spl-gc-status';

function allLayouts(): HTMLElement {
  const wrap = document.createElement('div');
  wrap.style.cssText = WIDTH;
  for (const layout of LAYOUTS) wrap.append(buildLayoutDay(layout));
  return wrap;
}

const day = (root: HTMLElement, layout: string) => root.querySelector<HTMLElement>(`[data-layout-day="${layout}"]`)!;
const cellOf = (root: HTMLElement, layout: string, name: string) =>
  day(root, layout).querySelector<HTMLElement>(`[data-test-cell="${name}"]`)!;
const text = (node: Element | null | undefined) => node?.textContent ?? '';
const names = (cell: HTMLElement) => [...cell.querySelectorAll('.spl-gc-name')].map(text);
const sets = (cell: HTMLElement, side: number) =>
  [...cell.querySelectorAll(`.spl-gc-side[data-side="${side}"] .spl-gc-set`)].map(text);
/** What a CSS colour value computes to here, so an assertion follows the active theme. */
function computed(root: HTMLElement, property: 'color' | 'backgroundColor', value: string): string {
  const probe = document.createElement('span');
  probe.style[property] = value;
  root.appendChild(probe);
  const result = getComputedStyle(probe)[property];
  probe.remove();
  return result;
}

export const EveryStateInEveryLayout: StoryObj = {
  render: allLayouts,
  play: async ({ canvasElement }) => {
    for (const layout of LAYOUTS) {
      const cell = (name: string) => cellOf(canvasElement, layout, name);
      await expect(cell('final').classList.contains(`spl-grid-cell--${layout}`)).toBe(true);
      await expect(cell('final').dataset.state).toBe('done');
      await expect(cell('retired').dataset.state).toBe('done');
      await expect(cell('live').dataset.state).toBe('live');
      await expect(cell('called').dataset.state).toBe('called');
      await expect(cell('waiting').dataset.state).toBe('waiting');
      await expect(cell('scheduled').dataset.state).toBe('scheduled');
      await expect(text(cell('final').querySelector(STATUS))).toBe('Final');
      await expect(text(cell('retired').querySelector(STATUS))).toBe('Ret.');
      await expect(cell('scheduled').querySelector(STATUS)).toBeNull();

      // Two participant rows always, whatever is known.
      await expect(names(cell('final'))).toEqual(['Sofia Marchetti', 'Harper Lindqvist']);
      await expect(names(cell('oneOpen'))).toEqual(['Tomas Novak', 'Marcus Bell / Andre Kovac']);
      await expect(names(cell('followedBy'))).toEqual(['Mateo Quintana', 'Leo Hartmann / Daniel Yoon']);
      await expect(names(cell('undecided'))).toEqual([
        'Priya Raman / Chloe Beaumont',
        'Ingrid Solberg / Maya Castellanos'
      ]);
      await expect(text(cell('final').querySelector('.spl-gc-seed'))).toBe('3');

      // Set scores per side; the loser of a tiebreak carries its points; a match tiebreak is its points.
      await expect(sets(cell('final'), 1)).toEqual(['6', '6']);
      await expect(sets(cell('final'), 2)).toEqual(['3', '4']);
      await expect(sets(cell('finalTiebreak'), 2)).toEqual(['64', '2']);
      await expect(sets(cell('finalThreeSets'), 2)).toEqual(['6', '3', '10']);
      await expect(
        cell('finalThreeSets').querySelector<HTMLElement>('.spl-gc-side[data-winner="true"]')?.dataset.side
      ).toBe('2');
      await expect(cell('final').querySelector('.spl-gc-win')?.getAttribute('aria-label')).toBe('winner');

      // A booking and an open slot are drawn to match.
      await expect(cell('practice').classList.contains('spl-grid-cell--layout')).toBe(true);
      await expect(cell('empty').classList.contains('spl-grid-cell--layout')).toBe(true);
      await expect(cell('empty').dataset.state).toBeUndefined();
    }
  }
};

export const ScoreColumnsLineUp: StoryObj = {
  render: allLayouts,
  play: async ({ canvasElement }) => {
    for (const layout of LAYOUTS) {
      // 4 6 8 above 6 3 10: the two-digit match tiebreak must not push its row out of line.
      const cell = cellOf(canvasElement, layout, 'finalThreeSets');
      const lefts = (side: number) =>
        [...cell.querySelectorAll(`.spl-gc-side[data-side="${side}"] .spl-gc-set`)].map((set) =>
          Math.round(set.getBoundingClientRect().left)
        );
      await expect(lefts(1)).toHaveLength(3);
      await expect(lefts(1)).toEqual(lefts(2));
    }
  }
};

async function assertPaint(canvasElement: HTMLElement): Promise<void> {
  const onPrimary = computed(canvasElement, 'color', 'var(--chc-on-primary)');
  const primary = computed(canvasElement, 'backgroundColor', 'var(--chc-container-primary)');
  for (const layout of ['tiles', 'cards']) {
    const live = cellOf(canvasElement, layout, 'live');
    const scheduled = cellOf(canvasElement, layout, 'scheduled');
    await expect(getComputedStyle(live).backgroundColor).toBe(primary);
    await expect(getComputedStyle(live).color).toBe(onPrimary);
    // Everything on a filled cell takes the on-colour, the muted lines included.
    await expect(getComputedStyle(live.querySelector('.spl-gc-event')!).color).toBe(onPrimary);
    await expect(getComputedStyle(scheduled).backgroundColor).not.toBe(primary);
  }
  // Draw fills the panel, not the cell.
  const drawLive = cellOf(canvasElement, 'draw', 'live');
  await expect(getComputedStyle(drawLive.querySelector('.spl-gc-panel')!).backgroundColor).toBe(primary);
  await expect(getComputedStyle(drawLive).backgroundColor).not.toBe(primary);

  // Tiles keeps the grid's gender colours on names still to be played, and drops them once played.
  const female = computed(canvasElement, 'color', 'var(--chc-gender-female)');
  const nameColor = (name: string) =>
    getComputedStyle(cellOf(canvasElement, 'tiles', name).querySelector('.spl-gc-name')!).color;
  await expect(nameColor('scheduled')).toBe(female);
  await expect(nameColor('final')).not.toBe(female);
  await expect(nameColor('live')).toBe(onPrimary);
}

export const LiveIsFilledInLight: StoryObj = {
  render: allLayouts,
  play: async ({ canvasElement }) => {
    applyThemePalette('light');
    await assertPaint(canvasElement);
  }
};

export const LiveIsFilledInDark: StoryObj = {
  render: allLayouts,
  play: async ({ canvasElement }) => {
    applyThemePalette('dark');
    try {
      await assertPaint(canvasElement);
    } finally {
      applyThemePalette('light');
    }
  }
};

export const LateTimeIsBoxed: StoryObj = {
  render: allLayouts,
  play: async ({ canvasElement }) => {
    for (const layout of LAYOUTS) {
      const time = (name: string) => cellOf(canvasElement, layout, name).querySelector<HTMLElement>('.spl-gc-time')!;
      await expect(getComputedStyle(time('waiting')).borderTopStyle).toBe('solid');
      await expect(getComputedStyle(time('scheduled')).borderTopStyle).toBe('none');
      await expect(time('waiting').title).toContain('Scheduled 10:30, 25m ago.');
      // The elapsed time is printed once: with the clock, or in Tiles beside the status word.
      const late = cellOf(canvasElement, layout, 'waiting').querySelectorAll('.spl-gc-late');
      await expect([...late].map(text)).toEqual(['+25m']);
      await expect(late[0].closest('.spl-gc-foot') !== null).toBe(layout === 'tiles');
    }
  }
};

export const NothingSpillsAtSixCourts: StoryObj = {
  render: allLayouts,
  play: async ({ canvasElement }) => {
    for (const layout of LAYOUTS) {
      const cells = [...day(canvasElement, layout).querySelectorAll<HTMLElement>('.spl-grid-cell[data-state]')];
      await expect(cells.length).toBe(15);
      for (const cell of cells) {
        const box = cell.getBoundingClientRect();
        await expect(cell.scrollWidth).toBeLessThanOrEqual(cell.clientWidth + 1);
        await expect(cell.scrollHeight).toBeLessThanOrEqual(cell.clientHeight + 1);
        for (const part of cell.querySelectorAll('.spl-gc-time, .spl-gc-sets, .spl-gc-status')) {
          const inner = part.getBoundingClientRect();
          await expect(inner.left).toBeGreaterThanOrEqual(box.left - 0.5);
          await expect(inner.right).toBeLessThanOrEqual(box.right + 0.5);
        }
      }
    }
  }
};
