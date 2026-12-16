/**
 * Schedule Page — no text selection where drags start or land, play-function tests.
 *
 * A press on a card's text that moves before the drag begins selects the text instead, and a selection left
 * on the page is what the next drag carries. So the court grid, the Now strip and the card lists select
 * nothing, while the rest of the page (the inspector an operator may copy from) and every field still do.
 *
 * A real double-click is the probe: it selects the word under the pointer wherever selection is allowed.
 * The inspector is the control that shows the probe can see a selection at all.
 *
 * Run as tests: `pnpm test:stories src/stories/schedule-page/NoTextSelectionTests.stories.ts`
 */
import { createSchedulePage, type SchedulePageControl } from '../../components/schedule-page';
import { buildVenueBoard } from '../../components/scheduling-profile/ui/venueBoard';
import type { Meta, StoryObj } from '@storybook/html-vite';
import { MATCHUP_CATALOG, MALE_NAMES } from './data';
import { expect, fn, within } from 'storybook/test';
import { user } from '../helpers/trustedUser';

let control: SchedulePageControl | undefined;

const meta: Meta = {
  title: 'Scheduling/Schedule Page/Tests/No Text Selection',
  tags: ['!dev'],
  parameters: { layout: 'fullscreen' },
  beforeEach: () => () => {
    control?.destroy();
    control = undefined;
    globalThis.getSelection()?.removeAllRanges();
  }
};
export default meta;

const GRID_TEXT = 'Centre Court';
const selected = () => globalThis.getSelection()?.toString().trim() ?? '';

/** Double-click the element, then report what the page selected, clearing it for the next probe. */
async function selectionAfterDoubleClick(target: Element): Promise<string> {
  globalThis.getSelection()?.removeAllRanges();
  await user.dblClick(target);
  const text = selected();
  globalThis.getSelection()?.removeAllRanges();
  return text;
}

export const DragSurfacesSelectNothing: StoryObj = {
  render: () => {
    const root = document.createElement('div');
    root.style.cssText = 'height: 100vh; display: flex; flex-direction: column; background: var(--sp-bg);';
    const host = document.createElement('div');
    host.style.cssText = 'flex: 1; min-height: 0;';
    root.appendChild(host);

    const grid = document.createElement('div');
    grid.dataset.testGrid = 'true';
    grid.style.cssText = 'padding: 24px; font-size: 18px;';
    grid.textContent = GRID_TEXT;

    control = createSchedulePage(
      {
        hideLeft: true,
        catalogSide: 'left',
        matchUpCatalog: MATCHUP_CATALOG,
        schedulingMode: 'bulk',
        scheduleDates: [],
        courtGridElement: grid
      },
      host
    );
    return root;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // the control: the inspector is not a drag surface, and a double-click there selects a word
    const inspectorTitle = canvasElement.querySelector('[data-panel="inspector"] .sp-panel-title');
    await expect(inspectorTitle, 'the inspector title is on screen').toBeTruthy();
    await expect(await selectionAfterDoubleClick(inspectorTitle!), 'the inspector keeps selection').not.toBe('');

    // a participant's name on a catalog card
    const name = canvas.getAllByText(MALE_NAMES[0], { exact: false })[0];
    await expect(name.closest('.sp-catalog'), 'the name sits in the catalog card list').toBeTruthy();
    await expect(await selectionAfterDoubleClick(name), 'a catalog card selects nothing').toBe('');

    // text on the court grid
    const grid = canvasElement.querySelector<HTMLElement>('[data-test-grid="true"]')!;
    await expect(grid.closest('.spl-center'), 'the grid sits in the centre column').toBeTruthy();
    await expect(await selectionAfterDoubleClick(grid), 'the court grid selects nothing').toBe('');

    // a field inside a drag surface still selects its own text
    const search = canvasElement.querySelector<HTMLInputElement>('[data-panel="catalog"] input[type="text"]')!;
    await user.fill(search, 'Smith');
    await user.dblClick(search);
    await expect(search.selectionEnd! - search.selectionStart!, 'the search field selects its word').toBe(5);
  }
};

export const VenueBoardSelectsNothing: StoryObj = {
  render: () => {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'padding: 16px; background: var(--sp-bg);';
    wrap.appendChild(buildVenueBoard({ onDrop: fn(), onCardClick: fn() }).element);
    return wrap;
  },
  play: async ({ canvasElement }) => {
    const board = canvasElement.querySelector<HTMLElement>('.sp-board')!;
    await expect(board).toBeTruthy();
    await expect(getComputedStyle(board).userSelect).toBe('none');
  }
};
