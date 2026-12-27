/**
 * Queue board — the day's matchUps in three columns (Waiting, On court, Completed), built from plain data with
 * `buildQueueModel` and drawn with `createQueueBoard`. The board writes nothing: actions and sort changes are logged.
 *
 * Widths are the board's own, so the stories set the host's width: under 720px it is the phone's one column, above
 * 1440px the side panels show.
 *
 * Run the play tests: `pnpm test:stories src/stories/QueueBoard.stories.ts`
 */
import { createQueueBoard, type QueueBoardHandle } from '../components/queue-board/createQueueBoard';
import { buildQueueModel, type QueueModelInputs } from '../components/queue-board/queueModel';
import type { CatalogMatchUpItem } from '../components/schedule-page/types';
import type { QueueSorts } from '../components/queue-board/types';
import type { Meta, StoryObj } from '@storybook/html-vite';
import { user } from './helpers/trustedUser';
import { expect } from 'storybook/test';

const meta: Meta = { title: 'Schedule/Queue Board' };
export default meta;

const DATE = '2026-12-26';
const COURTS = ['c1', 'c2', 'c3', 'c4'];
const BOARD = '.chc-queue';
const ARIA_LABEL = 'aria-label';

const side = (name: string, sideNumber: number) => ({
  sideNumber,
  participant: { participantId: name, participantName: name }
});

function matchUp(id: string, extra: any = {}): any {
  return {
    matchUpId: id,
    drawId: 'd1',
    eventName: 'Open Singles',
    roundName: 'R16',
    readyToScore: true,
    sides: [side(`${id} One`, 1), side(`${id} Two`, 2)],
    ...extra,
    schedule: { scheduledDate: DATE, ...extra.schedule }
  };
}

const court = (n: number) => ({ courtId: `c${n}`, courtName: `Court ${n}` });

function dayMatchUps(): any[] {
  return [
    matchUp('q1', { schedule: { scheduledTime: '14:00', timeOrder: 1, ...court(1) } }),
    matchUp('q2', { schedule: { scheduledTime: '14:00', timeOrder: 2, ...court(2) } }),
    matchUp('q3', { readyToScore: false, schedule: { scheduledTime: '15:30' } }),
    matchUp('live1', {
      matchUpStatus: 'IN_PROGRESS',
      score: { scoreStringSide1: '6-4 3-2', sets: [{ winningSide: 1 }] },
      schedule: { ...court(1), courtOrder: 1 }
    }),
    matchUp('called1', { schedule: { ...court(3), courtOrder: 1, calledAt: `${DATE}T13:40:00.000Z` } }),
    matchUp('done1', {
      winningSide: 1,
      matchUpStatus: 'COMPLETED',
      score: { scoreStringSide1: '7-6 6-7 7-5' },
      schedule: { ...court(2), courtOrder: 1, endTime: `${DATE}T12:30:00.000Z` }
    }),
    matchUp('done2', {
      winningSide: 2,
      matchUpStatus: 'COMPLETED',
      score: { scoreStringSide1: '0-6 1-6' },
      schedule: { ...court(4), courtOrder: 1, endTime: `${DATE}T12:10:00.000Z` }
    })
  ];
}

const toCatalogItem = (m: any): CatalogMatchUpItem => ({
  matchUpId: m.matchUpId,
  eventId: 'e1',
  eventName: m.eventName,
  drawId: m.drawId,
  drawName: 'Main',
  structureId: 's1',
  roundName: m.roundName,
  roundNumber: 1,
  matchUpType: 'SINGLES',
  sides: [],
  isScheduled: true,
  scheduledTime: m.schedule?.scheduledTime,
  timeOrder: m.schedule?.timeOrder,
  matchUpStatus: m.matchUpStatus
});

const BANDS: Record<string, { band: string; pctSpread: number }> = {
  done1: { band: 'COMPETITIVE', pctSpread: 92 },
  done2: { band: 'DECISIVE', pctSpread: 8 }
};

function inputs(
  matchUps: any[],
  sorts: Partial<QueueSorts> = {},
  extra: Partial<QueueModelInputs> = {}
): QueueModelInputs {
  return {
    date: DATE,
    matchUps,
    courtIds: COURTS,
    sorts: { waiting: 'time', onCourt: 'court', completed: 'finish', ...sorts },
    toCatalogItem,
    competitivenessOf: (m) => BANDS[m.matchUpId],
    projections: { live1: { fractionComplete: 0.6, expectedMinutesLeft: 24, basis: 'games' } },
    ...extra
  };
}

interface Host {
  wrap: HTMLElement;
  board: QueueBoardHandle;
  log: { kind: string; matchUpId?: string; column?: string; sort?: string }[];
  progressCalls: string[];
}

function mount(width: number, opts: { storageKey?: string; panels?: boolean; sorts?: Partial<QueueSorts> } = {}): Host {
  const log: Host['log'] = [];
  const progressCalls: string[] = [];
  const wrap = document.createElement('div');
  wrap.style.cssText = `box-sizing: border-box; width: ${width}px; padding: 8px; background: var(--chc-bg-primary);`;
  const panel = (text: string) => {
    const node = document.createElement('div');
    node.textContent = text;
    return node;
  };
  const board = createQueueBoard({
    storageKey: opts.storageKey,
    onAction: (action, card) => log.push({ kind: action.kind, matchUpId: card.matchUpId }),
    onSortChange: (column, sort) => log.push({ kind: 'sort', column, sort }),
    renderProgress: (progress, card) => {
      progressCalls.push(card.matchUpId);
      const bar = document.createElement('div');
      bar.className = 'story-progress';
      bar.style.cssText = `height: 3px; width: ${progress.fraction * 100}%; background: var(--chc-status-success);`;
      return bar;
    },
    panels: opts.panels ? { left: panel('Queue behaviour'), right: panel('Day stats') } : undefined
  });
  board.update(buildQueueModel(inputs(dayMatchUps(), opts.sorts)));
  wrap.appendChild(board.element);
  return { wrap, board, log, progressCalls };
}

const visible = (node: Element | null) => !!node && getComputedStyle(node).display !== 'none';
const column = (root: HTMLElement, key: string) =>
  root.querySelector<HTMLElement>(`.chc-queue__column[data-column="${key}"]`);
const tab = (root: HTMLElement, key: string) =>
  root.querySelector<HTMLButtonElement>(`.chc-queue__tab[data-column="${key}"]`);
const action = (root: HTMLElement, matchUpId: string, kind: string) =>
  root.querySelector<HTMLButtonElement>(
    `.chc-queue-card__action[data-match-up-id="${matchUpId}"][data-action="${kind}"]`
  );
// Each run remembers its column under its own key, so no earlier run or story decides where this one opens.
let phoneKey = '';
const PANEL_KEY = 'story-queue-panels:panel:left';
const settle = () => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

/** The board as a laptop shows it, with logged actions. */
export const Laptop: StoryObj = {
  render: () => mount(1100).wrap
};

/** Wide enough for the side panels. */
export const WithPanels: StoryObj = {
  render: () => mount(1560, { panels: true }).wrap
};

/** The phone's one column at a time. */
export const Phone: StoryObj = {
  render: () => mount(390).wrap
};

let host: Host;

/** Three columns, counts, and actions reported (a disabled move reports nothing). */
export const ColumnsAndActionsTest: StoryObj = {
  tags: ['!dev'],
  render: () => (host = mount(1100)).wrap,
  play: async ({ canvasElement }) => {
    const root = canvasElement.querySelector<HTMLElement>(BOARD) as HTMLElement;
    for (const key of ['waiting', 'onCourt', 'completed']) await expect(visible(column(root, key))).toBe(true);
    await expect(visible(root.querySelector('.chc-queue__switch'))).toBe(false);
    const counts = [...root.querySelectorAll('.chc-queue__count')].map((node) => node.textContent);
    await expect(counts).toEqual(['3', '2', '2']);

    // Moves are arrows in the card's header, the other actions icons in its footer, each named and with hover text.
    const moveUp = action(root, 'q2', 'moveUp') as HTMLElement;
    await expect(moveUp.closest('.chc-queue-card__header')).not.toBeNull();
    const MOVE_UP = 'Move up';
    await expect(moveUp.title).toBe(MOVE_UP);
    await expect(moveUp.getAttribute(ARIA_LABEL)).toBe(MOVE_UP);
    await expect(action(root, 'q2', 'score')?.closest('.chc-queue-card__footer')).not.toBeNull();
    // The matchUp itself is drawn as the structures draw it.
    await expect(
      root.querySelector('.chc-queue-card[data-match-up-id="q2"] .chc-queue-card__body .matchup')
    ).not.toBeNull();

    // Court 1 has a live match, so q1 cannot be called onto it (CA, 27 December 2026); q2's court is free.
    await expect(action(root, 'q1', 'call')).toBeNull();
    await user.click(action(root, 'q2', 'score') as HTMLElement);
    await user.click(action(root, 'q2', 'moveUp') as HTMLElement);
    await user.click(action(root, 'q2', 'call') as HTMLElement);
    // q3 has no court: it can be given a target court. called1 has no score: it can be sent back.
    await user.click(action(root, 'q3', 'court') as HTMLElement);
    await user.click(action(root, 'called1', 'uncall') as HTMLElement);
    await expect(action(root, 'q1', 'moveUp')?.disabled).toBe(true);
    await expect(host.log).toEqual([
      { kind: 'score', matchUpId: 'q2' },
      { kind: 'moveUp', matchUpId: 'q2' },
      { kind: 'call', matchUpId: 'q2' },
      { kind: 'court', matchUpId: 'q3' },
      { kind: 'uncall', matchUpId: 'called1' }
    ]);

    // Completed by competitiveness: the sort is reported, not applied, until the app rebuilds.
    const sort = column(root, 'completed')?.querySelector('select') as HTMLSelectElement;
    await user.selectOptions(sort, 'competitiveness');
    await expect(host.log.at(-1)).toEqual({ kind: 'sort', column: 'completed', sort: 'competitiveness' });
    host.board.update(buildQueueModel(inputs(dayMatchUps(), { completed: 'competitiveness' })));
    const completed = [...(column(root, 'completed') as HTMLElement).querySelectorAll<HTMLElement>('.chc-queue-card')];
    await expect(completed.map((card) => card.dataset.matchUpId)).toEqual(['done1', 'done2']);
    await expect(completed[0].querySelector('.chc-queue-card__band')?.textContent).toBe('Competitive');
  }
};

/** On court: the progress slot is the app's renderer's, only on On court cards with a projection. */
export const ProgressSlotTest: StoryObj = {
  tags: ['!dev'],
  render: () => (host = mount(1100)).wrap,
  play: async ({ canvasElement }) => {
    await expect(host.progressCalls).toEqual(['live1']);
    const live = canvasElement.querySelector<HTMLElement>('.chc-queue-card[data-match-up-id="live1"]') as HTMLElement;
    const slot = live.querySelector<HTMLElement>('.chc-queue-card__progress') as HTMLElement;
    await expect(slot.dataset.fraction).toBe('0.6');
    await expect(slot.querySelector('.story-progress')).not.toBeNull();
    await expect(slot.textContent).toContain('About 25 min');
    const called = canvasElement.querySelector('.chc-queue-card[data-match-up-id="called1"] .chc-queue-card__progress');
    await expect(visible(called)).toBe(false);
    await expect(
      canvasElement.querySelector('.chc-queue-card[data-match-up-id="q1"] .chc-queue-card__progress')
    ).toBeNull();
  }
};

/** Phone: opens on On court, switches by tab, arrow key and swipe, remembers the choice, dots a hidden change. */
export const PhoneSwitchTest: StoryObj = {
  tags: ['!dev'],
  render: () => {
    phoneKey = `story-queue-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    return (host = mount(390, { storageKey: phoneKey })).wrap;
  },
  play: async ({ canvasElement }) => {
    const root = canvasElement.querySelector<HTMLElement>(BOARD) as HTMLElement;
    await expect(visible(root.querySelector('.chc-queue__switch'))).toBe(true);
    await expect(visible(column(root, 'onCourt'))).toBe(true);
    await expect(visible(column(root, 'waiting'))).toBe(false);
    await expect(tab(root, 'waiting')?.getAttribute(ARIA_LABEL)).toBe('Waiting: 3');

    await user.click(tab(root, 'completed') as HTMLElement);
    await expect(visible(column(root, 'completed'))).toBe(true);
    await expect(visible(column(root, 'onCourt'))).toBe(false);
    await expect(localStorage.getItem(phoneKey)).toBe('completed');

    await user.keyboard('{ArrowRight}');
    await expect(host.board.activeColumn()).toBe('waiting');
    await expect(document.activeElement).toBe(tab(root, 'waiting'));

    // A swipe left moves one column on; a short drag does nothing. Real pointer input, between two marks on the column.
    const columns = root.querySelector('.chc-queue__columns') as HTMLElement;
    columns.style.position = 'relative';
    const mark = (left: number) => {
      const node = document.createElement('div');
      // Distinct, so each drag's end resolves to this mark and no other.
      node.dataset.testid = `swipe-mark-${left}`;
      node.style.cssText = `position: absolute; top: 40px; left: ${left}px; width: 8px; height: 8px;`;
      columns.appendChild(node);
      return node;
    };
    const [right, left, near] = [mark(300), mark(40), mark(280)];
    const swipe = async (from: HTMLElement, to: HTMLElement) => {
      globalThis.getSelection()?.removeAllRanges();
      await user.dragAndDrop(from, to);
    };
    await swipe(right, left);
    await expect(host.board.activeColumn()).toBe('onCourt');
    await swipe(right, near);
    await expect(host.board.activeColumn()).toBe('onCourt');
    await swipe(left, right);
    // The swipe surface never selects text: a second swipe is not a drag of the first one's selection.
    await expect(globalThis.getSelection()?.toString() ?? '').toBe('');
    await expect(host.board.activeColumn()).toBe('waiting');
    await user.click(tab(root, 'onCourt') as HTMLElement);

    // A match finishes while On court is shown: Completed's tab gets a dot; the view stays.
    const finished = dayMatchUps().map((m) =>
      m.matchUpId === 'live1'
        ? {
            ...m,
            winningSide: 1,
            matchUpStatus: 'COMPLETED',
            schedule: { ...m.schedule, endTime: `${DATE}T14:20:00.000Z` }
          }
        : m
    );
    host.board.update(buildQueueModel(inputs(finished)));
    await expect(host.board.activeColumn()).toBe('onCourt');
    await expect(tab(root, 'completed')?.dataset.changed).toBe('true');
    await expect(tab(root, 'completed')?.getAttribute(ARIA_LABEL)).toBe('Completed: 3, changed');
    await user.click(tab(root, 'completed') as HTMLElement);
    await expect(tab(root, 'completed')?.dataset.changed).toBeUndefined();

    // A fresh board opens on the remembered column.
    const again = createQueueBoard({ storageKey: phoneKey, onAction: () => undefined });
    await expect(again.activeColumn()).toBe('completed');
    again.destroy();
    localStorage.removeItem(phoneKey);
  }
};

/** Above 1440px the panels show and collapse; below, they are hidden. */
export const PanelsTest: StoryObj = {
  tags: ['!dev'],
  render: () => {
    localStorage.removeItem(PANEL_KEY);
    return (host = mount(1560, { panels: true, storageKey: 'story-queue-panels' })).wrap;
  },
  play: async ({ canvasElement }) => {
    const root = canvasElement.querySelector<HTMLElement>(BOARD) as HTMLElement;
    const left = root.querySelector<HTMLElement>('.chc-queue__panel[data-side="left"]') as HTMLElement;
    await expect(visible(left)).toBe(true);
    await expect(left.textContent).toContain('Queue behaviour');
    const toggle = left.querySelector('.chc-queue__panel-toggle') as HTMLButtonElement;
    await expect(toggle.getAttribute('aria-expanded')).toBe('true');
    await user.click(toggle);
    await expect(toggle.getAttribute('aria-expanded')).toBe('false');
    await expect(visible(left.querySelector('.chc-queue__panel-body'))).toBe(false);
    await expect(localStorage.getItem(PANEL_KEY)).toBe('false');

    host.wrap.style.width = '1100px';
    await settle();
    await expect(visible(left)).toBe(false);
    localStorage.removeItem(PANEL_KEY);
  }
};

/** A card that changes place slides there; one that stays put does not. */
export const MovesAnimateTest: StoryObj = {
  tags: ['!dev'],
  render: () => (host = mount(1100)).wrap,
  play: async ({ canvasElement }) => {
    // Completed by order of finish: a match that ends now goes to the top and pushes the others down.
    const finished = dayMatchUps().map((m) =>
      m.matchUpId === 'live1'
        ? {
            ...m,
            winningSide: 1,
            matchUpStatus: 'COMPLETED',
            schedule: { ...m.schedule, endTime: `${DATE}T14:20:00.000Z` }
          }
        : m
    );
    host.board.update(buildQueueModel(inputs(finished)));
    const card = (id: string) => canvasElement.querySelector<HTMLElement>(`.chc-queue-card[data-match-up-id="${id}"]`);
    await expect(card('done1')?.dataset.moved).toBe('true');
    await expect(card('live1')?.dataset.moved).toBeUndefined();
    await expect(card('q1')?.dataset.moved).toBeUndefined();
  }
};

/** An update keeps the focused control and each column's scroll. */
export const UpdateKeepsFocusTest: StoryObj = {
  tags: ['!dev'],
  render: () => (host = mount(1100)).wrap,
  play: async ({ canvasElement }) => {
    const score = action(canvasElement as HTMLElement, 'q3', 'score') as HTMLButtonElement;
    score.focus();
    host.board.update(buildQueueModel(inputs(dayMatchUps())));
    const rebuilt = action(canvasElement as HTMLElement, 'q3', 'score');
    await expect(rebuilt).not.toBe(score);
    await expect(document.activeElement).toBe(rebuilt);
  }
};
