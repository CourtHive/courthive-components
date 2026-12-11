/**
 * Schedule Page — `attachCatalogReorder` on a card list the consumer builds itself.
 *
 * The list is built the way a host's own "Scheduled" panel builds one: `buildMatchUpCard` cards, one
 * `.sp-group-body` per time group from `groupMatchUpCatalog`, each card already carrying the grid's
 * dragstart. The handle is attached once to the list's container and kept; every rebuild calls
 * `reset()`, `enable(card, item)` per card and `restoreFocus()`. Moves renumber the FULL catalog,
 * which here holds a matchUp the list does not show (placed on a court).
 *
 * Run as tests: `pnpm test:stories src/stories/schedule-page/AttachCatalogReorder.stories.ts`
 */
import { attachCatalogReorder, buildMatchUpCard, groupMatchUpCatalog } from '../../components/schedule-page';
import { DRAG_PAYLOAD_MIME, parseDragPayload } from '../../components/schedule-page/domain/dragPayload';
import type { Meta, StoryObj } from '@storybook/html-vite';
import { expect, waitFor } from 'storybook/test';
import { user } from '../helpers/trustedUser';

import type { CatalogMatchUpItem, CatalogReorderChange, CatalogReorderHandle } from '../../components/schedule-page';

export default {
  title: 'Scheduling/Schedule Page/Attach Catalog Reorder',
  parameters: { layout: 'padded' }
} satisfies Meta;

const ACTIVATE = '.spl-matchup-card__activate';
const REORDERABLE = '[data-reorderable]';
const NINE = '09:00';
const TEN = '10:30';

const item = (matchUpId: string, scheduledTime: string, extra: Partial<CatalogMatchUpItem> = {}) =>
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

// The date's full catalog. P is on a court: in the 09:00 block, not in the list.
const FULL: CatalogMatchUpItem[] = [
  item('S1', NINE),
  item('P', NINE, { isScheduled: true, scheduledCourtName: 'Court 1' }),
  item('S2', NINE),
  item('S3', NINE),
  item('S4', TEN),
  item('S5', TEN)
];

interface Harness {
  catalog: CatalogMatchUpItem[];
  reported: CatalogReorderChange[];
  /** matchUpIds dropped on the stand-in grid cell, read from the grid payload. */
  placed: string[];
  /** matchUpIds dropped on the panel's "return" target around the list. */
  returned: string[];
  builds: number;
  handle: CatalogReorderHandle;
  rebuild: () => void;
}
let harness: Harness;

function render(): HTMLElement {
  const root = document.createElement('div');
  root.style.cssText = 'display: flex; gap: 16px; align-items: flex-start; font-family: var(--sp-font-family);';
  const panel = document.createElement('div');
  panel.className = 'acr-panel';
  panel.style.cssText = 'width: 340px; padding: 8px; border: 1px solid var(--sp-border); background: var(--sp-bg);';
  const list = document.createElement('div');
  list.className = 'acr-list';
  panel.append(list);
  const grid = document.createElement('div');
  grid.className = 'acr-grid';
  grid.textContent = 'Grid cell: drop to place';
  grid.style.cssText = 'width: 180px; padding: 24px 8px; border: 1px dashed var(--sp-border); color: var(--sp-text);';
  root.append(panel, grid);

  const state: Harness = {
    catalog: FULL.map((m) => ({ ...m })),
    reported: [],
    placed: [],
    returned: [],
    builds: 0,
    handle: undefined as unknown as CatalogReorderHandle,
    rebuild
  };
  harness = state;

  // The consumer's half: write the timeOrders into its catalog, then rebuild its own list.
  state.handle = attachCatalogReorder(list, {
    catalog: () => state.catalog,
    onReorder: (change) => {
      state.reported.push(change);
      const next = new Map(change.timeOrders.map(({ matchUpId, timeOrder }) => [matchUpId, timeOrder]));
      state.catalog = state.catalog.map((m) =>
        next.has(m.matchUpId) ? { ...m, timeOrder: next.get(m.matchUpId) } : m
      );
      rebuild();
    }
  });

  function rebuild(): void {
    state.builds += 1;
    state.handle.reset();
    list.replaceChildren();
    const shown = state.catalog.filter((m) => !m.isScheduled);
    for (const [key, items] of groupMatchUpCatalog(shown, 'time')) {
      const group = document.createElement('div');
      group.className = 'sp-group';
      const header = document.createElement('div');
      header.className = 'sp-group-header';
      header.textContent = `${key} (${items.length})`;
      const body = document.createElement('div');
      body.className = 'sp-group-body';
      for (const groupItem of items) {
        // `isScheduled: false`, so the card brings its own grid dragstart, as a host's panel card does.
        const card = buildMatchUpCard(groupItem, { onClick: () => undefined }, { prominentTime: true });
        card.dataset.matchUpId = groupItem.matchUpId;
        if (groupItem.scheduledTime) state.handle.enable(card, groupItem);
        body.append(card);
      }
      group.append(header, body);
      list.append(group);
    }
    state.handle.restoreFocus();
  }

  // A "drop here to return" target around the list ignores reorder drags, as the handle asks.
  panel.addEventListener('dragover', (event) => {
    if (!state.handle.dragging()) event.preventDefault();
  });
  panel.addEventListener('drop', (event) => {
    if (state.handle.dragging()) return;
    event.preventDefault();
    const payload = parseDragPayload(event.dataTransfer?.getData(DRAG_PAYLOAD_MIME));
    if (payload) state.returned.push(payload.matchUp.matchUpId);
  });
  grid.addEventListener('dragover', (event) => event.preventDefault());
  grid.addEventListener('drop', (event) => {
    event.preventDefault();
    const payload = parseDragPayload(event.dataTransfer?.getData(DRAG_PAYLOAD_MIME));
    if (payload) state.placed.push(payload.matchUp.matchUpId);
  });

  rebuild();
  return root;
}

const ids = (root: HTMLElement, key: string) => {
  const group = [...root.querySelectorAll<HTMLElement>('.sp-group')].find((el) =>
    el.querySelector('.sp-group-header')?.textContent?.startsWith(`${key} (`)
  )!;
  return [...group.querySelectorAll<HTMLElement>('.sp-group-body > .spl-matchup-card')].map(
    (el) => el.dataset.matchUpId
  );
};
const card = (root: HTMLElement, matchUpId: string) =>
  root.querySelector<HTMLElement>(`.spl-matchup-card[data-match-up-id="${matchUpId}"]`)!;
const body = (root: HTMLElement, matchUpId: string) => card(root, matchUpId).querySelector<HTMLElement>(ACTIVATE)!;

export const ConsumerBuiltList: StoryObj = {
  render,
  play: async ({ canvasElement }) => {
    const list = canvasElement.querySelector<HTMLElement>('.acr-list')!;
    await expect(list.dataset.catalogReorder).toBe('true');
    await expect(ids(canvasElement, NINE)).toEqual(['S1', 'S2', 'S3']);
    await expect(canvasElement.querySelectorAll(REORDERABLE)).toHaveLength(5);

    // The insertion marker is styled in any container that opted in, not only the schedule page's catalog.
    const marked = card(canvasElement, 'S2');
    await expect(getComputedStyle(marked).boxShadow).toBe('none');
    marked.dataset.reorderInsert = 'before';
    await expect(getComputedStyle(marked).boxShadow).not.toBe('none');
    delete marked.dataset.reorderInsert;

    // Keyboard, across a rebuild: the old card is gone, focus lands on the new one.
    const before = card(canvasElement, 'S1');
    await user.click(body(canvasElement, 'S1'));
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await expect(harness.reported).toHaveLength(1);
    // Renumbered from the FULL catalog: P (on a court, not listed) keeps its slot between S1 and S2.
    await expect(harness.reported[0]).toEqual({
      scheduledTime: NINE,
      order: ['P', 'S2', 'S1', 'S3'],
      timeOrders: [
        { matchUpId: 'P', timeOrder: 0 },
        { matchUpId: 'S2', timeOrder: 1 },
        { matchUpId: 'S1', timeOrder: 2 },
        { matchUpId: 'S3', timeOrder: 3 }
      ]
    });
    await expect(ids(canvasElement, NINE)).toEqual(['S2', 'S1', 'S3']);
    await expect(before.isConnected).toBe(false);
    await expect(body(canvasElement, 'S1')).toHaveFocus();

    // An unrelated rebuild (a toggle, a filter) neither reports nor moves focus anywhere new.
    harness.rebuild();
    await expect(harness.reported).toHaveLength(1);
    await expect(ids(canvasElement, NINE)).toEqual(['S2', 'S1', 'S3']);

    if (!(await user.isTrusted())) return;

    // Drag within the group, on a card that already carries the grid's dragstart.
    await user.dragAndDrop(body(canvasElement, 'S3'), body(canvasElement, 'S2'));
    await waitFor(() => expect(harness.reported).toHaveLength(2));
    await expect(ids(canvasElement, NINE)[0]).toBe('S3');
    await expect(ids(canvasElement, NINE)).toEqual(harness.reported[1].order.filter((matchUpId) => matchUpId !== 'P'));

    // Refused across groups, and never "returned" by the panel around the list.
    const nine = ids(canvasElement, NINE);
    await user.dragAndDrop(body(canvasElement, 'S1'), body(canvasElement, 'S4'));
    await expect(harness.reported).toHaveLength(2);
    await expect(harness.returned).toEqual([]);
    await expect(ids(canvasElement, NINE)).toEqual(nine);
    await expect(ids(canvasElement, TEN)).toEqual(['S4', 'S5']);
    await expect(canvasElement.querySelector('[data-reorder-insert]')).toBeNull();

    // The grid still takes the card's own payload.
    await user.dragAndDrop(body(canvasElement, 'S5'), canvasElement.querySelector('.acr-grid')!);
    await expect(harness.placed).toEqual(['S5']);
    await expect(harness.reported).toHaveLength(2);
  }
};

export const DestroyDetaches: StoryObj = {
  render,
  play: async ({ canvasElement }) => {
    const list = canvasElement.querySelector<HTMLElement>('.acr-list')!;
    harness.handle.destroy();
    // The cards still in the list are the cards they were built as.
    await expect(list.dataset.catalogReorder).toBeUndefined();
    await expect(canvasElement.querySelector(REORDERABLE)).toBeNull();
    await expect(body(canvasElement, 'S1').getAttribute('aria-keyshortcuts')).toBeNull();
    await expect(card(canvasElement, 'S1').draggable).toBe(true);
    // Enabling through a destroyed handle does nothing.
    harness.handle.enable(card(canvasElement, 'S2'), FULL[2]);
    await expect(card(canvasElement, 'S2').dataset.reorderable).toBeUndefined();

    // Its listeners are gone: keys and drags no longer report.
    await user.click(body(canvasElement, 'S1'));
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await expect(harness.reported).toEqual([]);
    await expect(harness.builds).toBe(1);
    if (!(await user.isTrusted())) return;
    await user.dragAndDrop(body(canvasElement, 'S3'), body(canvasElement, 'S1'));
    await expect(harness.reported).toEqual([]);
    await expect(harness.handle.dragging()).toBe(false);
    // With the handle gone, the panel around the list takes the drop as a return, as it would any drag.
    await expect(harness.returned).toEqual(['S3']);
  }
};
