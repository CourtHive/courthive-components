/**
 * Schedule Grid Cell — the fixed layouts, on one invented day of six courts.
 *
 * The classic cell is built for twenty or more courts. Cards, Tiles and Draw spend the room a small
 * grid has: larger type, set scores in columns, and a state that can be read at a distance. Classic
 * is drawn last, at the same width, for comparison.
 *
 * The same day is asserted in `ScheduleGridCellLayoutTests.stories.ts`.
 */
import type { Meta, StoryObj } from '@storybook/html-vite';
import { buildLayoutDay, buildLayoutHighlights } from './layoutDay';

const meta: Meta = {
  title: 'Scheduling/Schedule Page/Grid Cell/Layouts',
  parameters: { layout: 'fullscreen' }
};
export default meta;

export const Tiles: StoryObj = { render: () => buildLayoutDay('tiles') };
export const Cards: StoryObj = { render: () => buildLayoutDay('cards') };
export const Draw: StoryObj = { render: () => buildLayoutDay('draw') };
export const Classic: StoryObj = { render: () => buildLayoutDay('classic') };

/** Search match, schedule issues, hover highlights and host marks, in each fixed layout and the classic cell. */
export const Highlights: StoryObj = {
  render: () => {
    const wrap = document.createElement('div');
    for (const layout of ['tiles', 'cards', 'draw', 'classic'] as const) wrap.append(buildLayoutHighlights(layout));
    return wrap;
  }
};

/** The compact form of each layout, as the Now strip above the grid draws it: no bottom line. */
export const Compact: StoryObj = {
  render: () => {
    const wrap = document.createElement('div');
    for (const layout of ['tiles', 'cards', 'draw'] as const) wrap.append(buildLayoutDay(layout, 6, true));
    return wrap;
  }
};
