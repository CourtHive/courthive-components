/**
 * Schedule Page — reordering the real MatchUp Catalog within a time group.
 *
 * Grouped by time, with `onReorder` supplied, a card in a time group can be dragged before or after
 * another card in its group, or moved one place with Alt+ArrowUp / Alt+ArrowDown from its body. The
 * catalog only reports the move; this story plays the consumer, writing each reported `timeOrder` into
 * a new catalog and pushing it, which is what reorders the cards.
 *
 * Run as tests: `pnpm test:stories src/stories/schedule-page/CatalogReorder.stories.ts`
 */
import { buildMatchUpCatalog } from '../../components/schedule-page/ui/matchUpCatalog';
import { SchedulePageStore } from '../../components/schedule-page';
import type { Meta, StoryObj } from '@storybook/html-vite';
import { expect, waitFor } from 'storybook/test';
import { user } from '../helpers/trustedUser';

import type { CatalogMatchUpItem, CatalogReorderChange } from '../../components/schedule-page';

export default {
  title: 'Scheduling/Schedule Page/Catalog Reorder',
  parameters: { layout: 'padded' }
} satisfies Meta;

const ACTIVATE = '.spl-matchup-card__activate';
const NINE = '09:00';
const KEYSHORTCUTS = 'aria-keyshortcuts';
const REORDERABLE = '[data-reorderable]';

const item = (matchUpId: string, scheduledTime?: string, extra: Partial<CatalogMatchUpItem> = {}) =>
  ({
    matchUpId,
    eventId: 'E',
    eventName: 'Open Singles',
    drawId: 'D',
    structureId: 'S',
    roundNumber: 1,
    roundName: 'R16',
    isScheduled: false,
    scheduledTime,
    sides: [{ participantName: `${matchUpId} Ames` }, { participantName: `${matchUpId} Bell` }],
    ...extra
  }) satisfies CatalogMatchUpItem;

// One block already on a court (placed, so it cannot be dragged to the grid, but can be reordered).
const CATALOG: CatalogMatchUpItem[] = [
  item('M1', NINE),
  item('M2', NINE),
  item('M3', NINE, { isScheduled: true, scheduledCourtName: 'Court 1' }),
  item('M4', '10:30'),
  item('M5', '10:30'),
  item('M6')
];

let store: SchedulePageStore;
let reported: CatalogReorderChange[] = [];
let returned: string[] = [];

/** The consumer's half: write the reported timeOrders into a NEW catalog and push it. */
function applyReorder(change: CatalogReorderChange): void {
  reported.push(change);
  const next = new Map(change.timeOrders.map(({ matchUpId, timeOrder }) => [matchUpId, timeOrder]));
  store.setMatchUpCatalog(
    store.getState().matchUpCatalog.map((m) => (next.has(m.matchUpId) ? { ...m, timeOrder: next.get(m.matchUpId) } : m))
  );
}

function render(reorderable = true): HTMLElement {
  reported = [];
  returned = [];
  store = new SchedulePageStore({
    matchUpCatalog: CATALOG,
    scheduleDates: [],
    initialCatalogState: { catalogGroupBy: 'time', showScheduled: true }
  });
  const panel = buildMatchUpCatalog({
    onSearchChange: (query) => store.setCatalogSearch(query),
    onGroupByChange: (mode) => store.setCatalogGroupBy(mode),
    onFilterChange: (filters) => store.setCatalogFilters(filters),
    onShowCompletedChange: (show) => store.setShowCompleted(show),
    onShowScheduledChange: (show) => store.setShowScheduled(show),
    onMatchUpSelected: (matchUp) => store.selectMatchUp(matchUp),
    onToggleGroupCollapsed: (groupKey) => store.toggleCatalogGroupCollapsed(groupKey),
    onDropRemove: (matchUpId) => returned.push(matchUpId),
    onReorder: reorderable ? applyReorder : undefined
  });
  panel.element.style.cssText = 'flex: 1; min-height: 0;';
  store.subscribe((state) => panel.update(state));
  panel.update(store.getState());
  const host = document.createElement('div');
  host.style.cssText = 'height: 760px; width: 380px; display: flex; flex-direction: column; background: var(--sp-bg);';
  host.appendChild(panel.element);
  return host;
}

const group = (root: HTMLElement, key: string) =>
  [...root.querySelectorAll<HTMLElement>('.sp-group')].find((el) =>
    el.querySelector('.sp-group-header')?.textContent?.includes(`${key} (`)
  )!;
const cards = (root: HTMLElement, key: string) => [
  ...group(root, key).querySelectorAll<HTMLElement>('.sp-group-body > .spl-matchup-card')
];
const ids = (root: HTMLElement, key: string) => cards(root, key).map((card) => card.dataset.matchUpId);
const card = (root: HTMLElement, matchUpId: string) =>
  root.querySelector<HTMLElement>(`.spl-matchup-card[data-match-up-id="${matchUpId}"]`)!;
const body = (root: HTMLElement, matchUpId: string) => card(root, matchUpId).querySelector<HTMLElement>(ACTIVATE)!;

export const ReorderWithinTime: StoryObj = {
  render: () => render(),
  play: async ({ canvasElement }) => {
    await expect(ids(canvasElement, NINE)).toEqual(['M1', 'M2', 'M3']);
    // Only cards in a real time group take part; "Unscheduled" has no block to order.
    await expect(card(canvasElement, 'M1').dataset.reorderable).toBe('true');
    await expect(card(canvasElement, 'M6').dataset.reorderable).toBeUndefined();

    // Keyboard: Alt+ArrowDown from a card's body moves it one place, and focus follows it.
    await user.click(body(canvasElement, 'M1'));
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await waitFor(() => expect(ids(canvasElement, NINE)).toEqual(['M2', 'M1', 'M3']));
    await expect(reported.at(-1)).toEqual({
      scheduledTime: NINE,
      order: ['M2', 'M1', 'M3'],
      timeOrders: [
        { matchUpId: 'M2', timeOrder: 0 },
        { matchUpId: 'M1', timeOrder: 1 },
        { matchUpId: 'M3', timeOrder: 2 }
      ]
    });
    await expect(body(canvasElement, 'M1')).toHaveFocus();
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    await waitFor(() => expect(ids(canvasElement, NINE)).toEqual(['M1', 'M2', 'M3']));
    // Only the two that swapped are rewritten.
    await expect(reported.at(-1)?.timeOrders).toEqual([
      { matchUpId: 'M1', timeOrder: 0 },
      { matchUpId: 'M2', timeOrder: 1 }
    ]);
    await expect(body(canvasElement, 'M1')).toHaveFocus();
    // The first card has nowhere further up to go.
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    await expect(reported).toHaveLength(2);

    // Native drag needs the test runner's real pointer; in the Storybook UI the canvas is left to play with.
    if (!(await user.isTrusted())) return;

    // A card already on a court is reordered like any other.
    await user.dragAndDrop(body(canvasElement, 'M3'), body(canvasElement, 'M1'));
    await waitFor(() => expect(reported).toHaveLength(3));
    await expect(reported.at(-1)?.order[0]).toBe('M3');
    await waitFor(() => expect(ids(canvasElement, NINE)).toEqual(reported.at(-1)?.order));

    // Across groups is refused: nothing reported, nothing returned to the catalog, nothing moved.
    const before = ids(canvasElement, NINE);
    await user.dragAndDrop(body(canvasElement, 'M1'), body(canvasElement, 'M4'));
    await user.dragAndDrop(body(canvasElement, 'M1'), body(canvasElement, 'M6'));
    await user.dragAndDrop(body(canvasElement, 'M1'), canvasElement.querySelector('.sp-panel-header')!);
    await expect(reported).toHaveLength(3);
    await expect(returned).toEqual([]);
    await expect(ids(canvasElement, NINE)).toEqual(before);
    await expect(ids(canvasElement, '10:30')).toEqual(['M4', 'M5']);
    await expect(canvasElement.querySelector('[data-reorder-insert]')).toBeNull();

    // The other group reorders on its own.
    await user.dragAndDrop(body(canvasElement, 'M5'), body(canvasElement, 'M4'));
    await waitFor(() => expect(ids(canvasElement, '10:30')).toEqual(['M5', 'M4']));
    await expect(reported.at(-1)?.scheduledTime).toBe('10:30');
  }
};

export const ReorderNeedsTimeGrouping: StoryObj = {
  render: () => render(),
  play: async ({ canvasElement }) => {
    await user.selectOptions(canvasElement.querySelector<HTMLSelectElement>('select')!, 'event');
    await waitFor(() => expect(store.getState().catalogGroupBy).toBe('event'));
    await expect(canvasElement.querySelector(REORDERABLE)).toBeNull();
    await user.click(body(canvasElement, 'M2'));
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await expect(reported).toEqual([]);

    await user.selectOptions(canvasElement.querySelector<HTMLSelectElement>('select')!, 'time');
    await waitFor(() => expect(canvasElement.querySelectorAll(REORDERABLE)).toHaveLength(5));
  }
};

export const ReorderIsOptIn: StoryObj = {
  tags: ['!dev'],
  render: () => render(false),
  play: async ({ canvasElement }) => {
    // Without `onReorder` the time groups are exactly what they were: no reorder handles, no keys.
    await expect(canvasElement.querySelector(REORDERABLE)).toBeNull();
    await expect(card(canvasElement, 'M3').draggable).toBe(false);
    await expect(body(canvasElement, 'M1').getAttribute(KEYSHORTCUTS)).toBeNull();
  }
};
