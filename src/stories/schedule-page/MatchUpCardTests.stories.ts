/**
 * Schedule Page — MatchUp Card play-function tests.
 *
 * Covers the two priority-hint signals on the catalog cards that landed
 * in commit `60ef41d` ("feat(catalog): round-emphasis tiers + non-MAIN
 * stage chip on cards"), the `prominentTime` option used by the
 * Scheduled-tab panel in the TMX schedule grid sidebar, and the
 * `renderExtra` hook consumers use to hang their own badge off a card.
 *
 * `renderExtra` has to be a render hook rather than something the consumer
 * appends from outside, for the same reason the Inspector's does: the catalog
 * rebuilds its cards from scratch on every state change, so an externally
 * appended node would be wiped rather than reused. It is also the only seam
 * available to a consumer, since `MatchUpCardOptions` is otherwise internal.
 *
 * The pure data path (`computeBaseRoundByEvent` → `roundOffset`
 * computation) is covered by 7 unit cases in
 * `matchUpCatalogProjections.test.ts`. These play functions are the
 * rendering-side counterpart: given a `roundOffset` (or a `stage`, or
 * the `prominentTime` flag), does `buildMatchUpCard` paint the right
 * classes / nodes onto the DOM tree?
 *
 * Run interactively: `pnpm storybook`
 * Run as tests:      `pnpm test:stories` (Storybook's Vitest integration, headless Chromium)
 */

import { buildMatchUpCard, setCardTimeLate } from '../../components/schedule-page/ui/matchUpCard';
import type { CatalogMatchUpItem } from '../../components/schedule-page';
import type { Meta, StoryObj } from '@storybook/html-vite';
import { user } from '../helpers/trustedUser';
import { expect } from 'storybook/test';

const meta: Meta = {
  title: 'Scheduling/Schedule Page/Tests/MatchUp Card',
  // A play-function test: hidden from the sidebar, still run by `pnpm test:stories`.
  tags: ['!dev']
};
export default meta;

// ── Selectors / class names referenced across the suite ──

const TITLE_SELECTOR = '[class^="spl-card-title"], [class*=" spl-card-title"]';
const STAGE_CHIP_SELECTOR = '.spl-card-chip.stage';
const TIME_HEADER_SELECTOR = '.spl-card-time-header';
const RELATED_HIGHLIGHT = 'spl-related-highlight';
const CLASS_ROUND_CURRENT = 'spl-card-title--round-current';
const CLASS_ROUND_NEXT = 'spl-card-title--round-next';
const CLASS_ROUND_LATER = 'spl-card-title--round-later';
const EXTRA_HOLDER_SELECTOR = '.spl-card-extra';
const EXTRA_MARKER_SELECTOR = '[data-test="card-extra"]';
const CARD_SELECTOR = '.spl-matchup-card';
const ACTIVATIONS_LABEL = 'Card activations';
const ARIA_LABEL = 'aria-label';

// ── Test fixtures ──

function baseItem(overrides: Partial<CatalogMatchUpItem> = {}): CatalogMatchUpItem {
  return {
    matchUpId: 'mu-test',
    eventId: 'evt-1',
    eventName: 'Test Event',
    drawId: 'draw-1',
    structureId: 'struct-1',
    roundNumber: 1,
    roundName: 'Round 1',
    isScheduled: false,
    ...overrides
  };
}

function renderCard(
  overrides: Partial<CatalogMatchUpItem>,
  options: Parameters<typeof buildMatchUpCard>[2] = {}
): HTMLElement {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'padding: 16px; background: var(--sp-bg, #1a1a1a); max-width: 320px;';
  const card = buildMatchUpCard(baseItem(overrides), {}, options);
  wrap.appendChild(card);
  return wrap;
}

// ── Gender colour ──

const sidesColor = (root: HTMLElement) => getComputedStyle(root.querySelector('.spl-card-sides')!).color;
/** What a CSS colour value computes to here, so the assertion follows the active theme. */
function computedColor(root: HTMLElement, value: string): string {
  const probe = document.createElement('span');
  probe.style.color = value;
  root.appendChild(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}

export const GenderColoursSides: StoryObj = {
  name: 'gender → sides line takes the gender colour, title keeps its round tier',
  render: () => {
    const wrap = document.createElement('div');
    wrap.append(
      renderCard({ matchUpId: 'f', gender: 'FEMALE' }, { roundOffset: 0 }),
      renderCard({ matchUpId: 'm', gender: 'MALE' }),
      renderCard({ matchUpId: 'x', gender: 'MIXED' }),
      renderCard({ matchUpId: 'none' }),
      renderCard({ matchUpId: 'done', gender: 'FEMALE', matchUpStatus: 'COMPLETED' })
    );
    return wrap;
  },
  play: async ({ canvasElement }) => {
    const card = (id: string) => canvasElement.querySelector<HTMLElement>(`[data-matchup-id="${id}"]`)!;
    const female = computedColor(canvasElement, 'var(--chc-gender-female)');
    const male = computedColor(canvasElement, 'var(--chc-gender-male)');
    const mixed = computedColor(canvasElement, 'var(--chc-gender-mixed)');
    await expect(new Set([female, male, mixed, sidesColor(card('none'))]).size).toBe(4);

    await expect(card('f').dataset.gender).toBe('FEMALE');
    await expect(sidesColor(card('f'))).toBe(female);
    await expect(sidesColor(card('m'))).toBe(male);
    await expect(sidesColor(card('x'))).toBe(mixed);
    await expect(card('none').dataset.gender).toBeUndefined();
    // The title colour stays the round tier's, not the gender's.
    await expect(card('f').querySelector(TITLE_SELECTOR)?.classList.contains(CLASS_ROUND_CURRENT)).toBe(true);
    await expect(getComputedStyle(card('f').querySelector(TITLE_SELECTOR)!).color).not.toBe(female);
    // A completed card keeps its muted sides.
    await expect(sidesColor(card('done'))).not.toBe(female);
  }
};

// ── Round-emphasis class tier ──

export const RoundOffsetCurrent: StoryObj = {
  name: 'roundOffset 0 → round-current',
  render: () => renderCard({ roundNumber: 1 }, { roundOffset: 0 }),
  play: async ({ canvasElement }) => {
    const title = canvasElement.querySelector(TITLE_SELECTOR);
    expect(title?.classList.contains(CLASS_ROUND_CURRENT)).toBe(true);
    expect(title?.classList.contains(CLASS_ROUND_NEXT)).toBe(false);
    expect(title?.classList.contains(CLASS_ROUND_LATER)).toBe(false);
  }
};

export const RoundOffsetNext: StoryObj = {
  name: 'roundOffset 1 → round-next',
  render: () => renderCard({ roundNumber: 2, roundName: 'Round 2' }, { roundOffset: 1 }),
  play: async ({ canvasElement }) => {
    const title = canvasElement.querySelector(TITLE_SELECTOR);
    expect(title?.classList.contains(CLASS_ROUND_NEXT)).toBe(true);
    expect(title?.classList.contains(CLASS_ROUND_CURRENT)).toBe(false);
    expect(title?.classList.contains(CLASS_ROUND_LATER)).toBe(false);
  }
};

export const RoundOffsetLater: StoryObj = {
  name: 'roundOffset 2 → round-later',
  render: () => renderCard({ roundNumber: 3, roundName: 'Round 3' }, { roundOffset: 2 }),
  play: async ({ canvasElement }) => {
    const title = canvasElement.querySelector(TITLE_SELECTOR);
    expect(title?.classList.contains(CLASS_ROUND_LATER)).toBe(true);
    expect(title?.classList.contains(CLASS_ROUND_CURRENT)).toBe(false);
    expect(title?.classList.contains(CLASS_ROUND_NEXT)).toBe(false);
  }
};

export const RoundOffsetFarLater: StoryObj = {
  name: 'roundOffset 5 → round-later (anything >= 2 collapses to the muted tier)',
  render: () => renderCard({ roundNumber: 6, roundName: 'Round 6' }, { roundOffset: 5 }),
  play: async ({ canvasElement }) => {
    const title = canvasElement.querySelector(TITLE_SELECTOR);
    expect(title?.classList.contains(CLASS_ROUND_LATER)).toBe(true);
  }
};

export const RoundOffsetOmitted: StoryObj = {
  name: 'roundOffset omitted → no round tier class',
  render: () => renderCard({}, {}),
  play: async ({ canvasElement }) => {
    const title = canvasElement.querySelector(TITLE_SELECTOR);
    expect(title?.classList.contains(CLASS_ROUND_CURRENT)).toBe(false);
    expect(title?.classList.contains(CLASS_ROUND_NEXT)).toBe(false);
    expect(title?.classList.contains(CLASS_ROUND_LATER)).toBe(false);
  }
};

// ── Stage chip ──

export const StageNonMainRendersChip: StoryObj = {
  name: 'stage CONSOLATION → stage chip rendered with label',
  render: () => renderCard({ stage: 'CONSOLATION' }, {}),
  play: async ({ canvasElement }) => {
    const stageChip = canvasElement.querySelector(STAGE_CHIP_SELECTOR);
    expect(stageChip).not.toBeNull();
    expect(stageChip?.textContent).toBe('CONSOLATION');
  }
};

export const StageUnderscoresBecomeSpaces: StoryObj = {
  name: 'stage ROUND_ROBIN → chip text strips underscores',
  render: () => renderCard({ stage: 'ROUND_ROBIN' }, {}),
  play: async ({ canvasElement }) => {
    const stageChip = canvasElement.querySelector(STAGE_CHIP_SELECTOR);
    expect(stageChip).not.toBeNull();
    expect(stageChip?.textContent).toBe('ROUND ROBIN');
  }
};

export const StageMainOmitsChip: StoryObj = {
  name: 'stage MAIN → no stage chip (MAIN is the silent default)',
  render: () => renderCard({ stage: 'MAIN' }, {}),
  play: async ({ canvasElement }) => {
    const stageChip = canvasElement.querySelector(STAGE_CHIP_SELECTOR);
    expect(stageChip).toBeNull();
  }
};

export const StageUndefinedOmitsChip: StoryObj = {
  name: 'stage undefined → no stage chip',
  render: () => renderCard({}, {}),
  play: async ({ canvasElement }) => {
    const stageChip = canvasElement.querySelector(STAGE_CHIP_SELECTOR);
    expect(stageChip).toBeNull();
  }
};

// ── prominentTime ──

export const ProminentTimeRendersTimeHeader: StoryObj = {
  name: 'prominentTime + scheduledTime → with-time class + time-header span',
  render: () => renderCard({ scheduledTime: '10:30', isScheduled: true }, { prominentTime: true }),
  play: async ({ canvasElement }) => {
    const title = canvasElement.querySelector(TITLE_SELECTOR);
    expect(title?.classList.contains('with-time')).toBe(true);
    const timeHeader = canvasElement.querySelector(TIME_HEADER_SELECTOR);
    expect(timeHeader).not.toBeNull();
    expect(timeHeader?.textContent).toBe('10:30');
  }
};

export const ProminentTimeSuppressesTimeChip: StoryObj = {
  name: 'prominentTime → standard time chip is NOT rendered',
  render: () => renderCard({ scheduledTime: '10:30', isScheduled: true }, { prominentTime: true }),
  play: async ({ canvasElement }) => {
    // The non-prominent path puts the time in a `.spl-card-chip.time` chip.
    // With prominentTime: true the chip path is skipped — only the header
    // shows the time.
    const timeChip = canvasElement.querySelector('.spl-card-chip.time');
    expect(timeChip).toBeNull();
  }
};

export const ProminentTimeWithoutScheduledTimeNoHeader: StoryObj = {
  name: 'prominentTime true but no scheduledTime → no time-header (falls back to plain title)',
  render: () => renderCard({}, { prominentTime: true }),
  play: async ({ canvasElement }) => {
    const timeHeader = canvasElement.querySelector(TIME_HEADER_SELECTOR);
    expect(timeHeader).toBeNull();
    const title = canvasElement.querySelector(TITLE_SELECTOR);
    expect(title?.classList.contains('with-time')).toBe(false);
  }
};

// ── timeLate ──

const ON_COURT = 'Player on court';
const LATE_TITLE = 'Scheduled 14:30, 25 minutes ago.';
const CLASS_TIME_ALERT = 'spl-card-time-header--alert';

export const TimeLateBoxesTheTime: StoryObj = {
  name: 'timeLate → boxed time with the elapsed label, colour still the status tier',
  render: () => {
    const wrap = document.createElement('div');
    const late = { label: '+25m', title: LATE_TITLE };
    wrap.append(
      renderCard(
        { matchUpId: 'late', scheduledTime: '14:30', isScheduled: true },
        { prominentTime: true, timeStatus: 'alert', timeTitle: ON_COURT, timeLate: late }
      ),
      renderCard({ matchUpId: 'due', scheduledTime: '14:30', isScheduled: true }, { prominentTime: true }),
      renderCard({ matchUpId: 'chip', scheduledTime: '14:30', isScheduled: true }, { timeLate: late })
    );
    return wrap;
  },
  play: async ({ canvasElement }) => {
    const card = (id: string) => canvasElement.querySelector<HTMLElement>(`[data-matchup-id="${id}"]`)!;
    const header = (id: string) => card(id).querySelector<HTMLElement>(TIME_HEADER_SELECTOR)!;
    const boxed = (id: string) => getComputedStyle(header(id)).borderTopStyle === 'solid';

    await expect(header('late').textContent).toBe('14:30+25m');
    await expect(boxed('late')).toBe(true);
    // Lateness is a shape, not a colour: the border and the text both keep the alert tier's colour.
    await expect(header('late').classList.contains(CLASS_TIME_ALERT)).toBe(true);
    await expect(getComputedStyle(header('late')).borderTopColor).toBe(getComputedStyle(header('late')).color);
    await expect(header('late').title).toBe(`${LATE_TITLE}\n${ON_COURT}`);
    await expect(header('late').getAttribute(ARIA_LABEL)).toBe(`14:30 +25m · ${LATE_TITLE} · ${ON_COURT}`);
    await expect(boxed('due')).toBe(false);
    // Lateness is not a status tier, so it adds no `--` modifier class of its own.
    await expect(header('late').className).toBe(`spl-card-time-header ${CLASS_TIME_ALERT}`);
    await expect(header('late').dataset.timeLate).toBe('+25m');
    // Without the prominent time there is no header to box.
    await expect(card('chip').querySelector(TIME_HEADER_SELECTOR)).toBeNull();

    // A host ages a card in place on its clock tick.
    setCardTimeLate(card('due'), { label: '+10m' });
    await expect(header('due').textContent).toBe('14:30+10m');
    await expect(boxed('due')).toBe(true);
    setCardTimeLate(card('due'), { label: '+11m' });
    await expect(header('due').textContent).toBe('14:30+11m');
    setCardTimeLate(card('due'));
    await expect(header('due').textContent).toBe('14:30');
    await expect(boxed('due')).toBe(false);
    await expect(header('due').hasAttribute('title')).toBe(false);
    // Clearing restores the host's own grading text.
    setCardTimeLate(card('late'));
    await expect(header('late').title).toBe(ON_COURT);
    await expect(header('late').getAttribute(ARIA_LABEL)).toBe(`14:30 · ${ON_COURT}`);
    setCardTimeLate(card('chip'), { label: '+10m' });
  }
};

export const LongTitleWrapsBesideTheTime: StoryObj = {
  name: 'long title beside a late time → wraps to two lines, time stays whole, extras stay inside the card',
  render: () => {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display: flex; align-items: stretch; gap: 8px;';
    const options = (label?: string) => ({
      prominentTime: true,
      timeLate: label ? { label } : undefined,
      renderExtra: () => {
        const badge = document.createElement('span');
        badge.dataset.test = 'card-extra';
        badge.textContent = '6h 56m';
        return badge;
      }
    });
    const long = renderCard(
      {
        matchUpId: 'long',
        eventName: "Women's Open Singles Championship Flight",
        roundName: 'R64',
        scheduledTime: '10:00',
        sides: [
          { participantName: 'Alexandria Montgomery-Fitzgerald [24]' },
          { participantName: 'Juan Pablo Aldea Montalbetti' }
        ]
      },
      options('+1h 15m')
    );
    const short = renderCard({ matchUpId: 'short', eventName: 'Singles', scheduledTime: '10:00' }, options());
    for (const host of [long, short]) host.style.cssText += 'width: 280px; box-sizing: border-box;';
    wrap.append(long, short);
    return wrap;
  },
  play: async ({ canvasElement }) => {
    const card = (id: string) => canvasElement.querySelector<HTMLElement>(`[data-matchup-id="${id}"]`)!;
    const text = (id: string) => card(id).querySelector<HTMLElement>('.spl-card-title-text')!;
    const header = (id: string) => card(id).querySelector<HTMLElement>(TIME_HEADER_SELECTOR)!;
    const oneLine = text('short').getBoundingClientRect().height;

    // Two lines, and no more than two.
    await expect(text('long').getBoundingClientRect().height).toBeGreaterThan(oneLine * 1.5);
    await expect(text('long').getBoundingClientRect().height).toBeLessThan(oneLine * 2.5);
    // The time is whole, on one line, and to the right of the title.
    await expect(header('long').scrollWidth).toBeLessThanOrEqual(header('long').clientWidth + 1);
    await expect(header('long').getBoundingClientRect().height).toBeLessThan(oneLine * 2);
    await expect(header('long').getBoundingClientRect().left).toBeGreaterThanOrEqual(
      text('long').getBoundingClientRect().right
    );
    // Nothing spills: the card grows to hold its wrapped title, wrapped sides and the extra.
    const extra = card('long').querySelector<HTMLElement>(EXTRA_MARKER_SELECTOR)!;
    await expect(extra.getBoundingClientRect().bottom).toBeLessThanOrEqual(card('long').getBoundingClientRect().bottom);
    await expect(card('long').scrollHeight).toBeLessThanOrEqual(card('long').clientHeight + 1);
    await expect(card('long').scrollWidth).toBeLessThanOrEqual(card('long').clientWidth + 1);
  }
};

// ── timeStatus ──

export const TimeStatusAlertPaintsModifier: StoryObj = {
  name: 'timeStatus alert → modifier class + data attribute + title',
  render: () =>
    renderCard(
      { scheduledTime: '14:30', isScheduled: true },
      { prominentTime: true, timeStatus: 'alert', timeTitle: 'Waiting on Quarterfinal — not before 15:30' }
    ),
  play: async ({ canvasElement }) => {
    const timeHeader = canvasElement.querySelector<HTMLElement>(TIME_HEADER_SELECTOR);
    expect(timeHeader?.classList.contains(CLASS_TIME_ALERT)).toBe(true);
    expect(timeHeader?.dataset.timeStatus).toBe('alert');
    expect(timeHeader?.title).toBe('Waiting on Quarterfinal — not before 15:30');
  }
};

export const TimeStatusWarnPaintsModifier: StoryObj = {
  name: 'timeStatus warn → warn modifier, not alert',
  render: () => renderCard({ scheduledTime: '14:30', isScheduled: true }, { prominentTime: true, timeStatus: 'warn' }),
  play: async ({ canvasElement }) => {
    const timeHeader = canvasElement.querySelector<HTMLElement>(TIME_HEADER_SELECTOR);
    expect(timeHeader?.classList.contains('spl-card-time-header--warn')).toBe(true);
    expect(timeHeader?.classList.contains(CLASS_TIME_ALERT)).toBe(false);
  }
};

export const TimeStatusOkCarriesNoModifier: StoryObj = {
  name: 'timeStatus ok → data attribute only, default (green) paint retained',
  render: () => renderCard({ scheduledTime: '14:30', isScheduled: true }, { prominentTime: true, timeStatus: 'ok' }),
  play: async ({ canvasElement }) => {
    const timeHeader = canvasElement.querySelector<HTMLElement>(TIME_HEADER_SELECTOR);
    expect(timeHeader?.dataset.timeStatus).toBe('ok');
    expect(timeHeader?.className).toBe('spl-card-time-header');
  }
};

export const TimeStatusOmittedIsUngraded: StoryObj = {
  name: 'timeStatus omitted → no data attribute at all (never graded)',
  render: () => renderCard({ scheduledTime: '14:30', isScheduled: true }, { prominentTime: true }),
  play: async ({ canvasElement }) => {
    const timeHeader = canvasElement.querySelector<HTMLElement>(TIME_HEADER_SELECTOR);
    expect(timeHeader?.dataset.timeStatus).toBeUndefined();
  }
};

// ── relatedMatchUpIds ──

export const RelatedHighlightOnHover: StoryObj = {
  name: 'hovering a card highlights its related matchUps, and leaving clears them',
  render: () => {
    // A stand-in for whatever surface draws the related matchUp — a court-grid
    // cell, another card, a strip cell. The highlight finds it by data attribute.
    const wrap = document.createElement('div');
    const related = document.createElement('div');
    related.setAttribute('data-matchup-id', 'related-1');
    related.textContent = 'a grid cell somewhere else on the page';
    wrap.appendChild(renderCard({ matchUpId: 'card-1' }, { relatedMatchUpIds: () => ['related-1'] }));
    wrap.appendChild(related);
    return wrap;
  },
  play: async ({ canvasElement }) => {
    const card = canvasElement.querySelector<HTMLElement>('[data-matchup-id="card-1"]');
    const related = canvasElement.querySelector<HTMLElement>('[data-matchup-id="related-1"]');

    await user.hover(card!);
    expect(related?.classList.contains(RELATED_HIGHLIGHT)).toBe(true);
    // The card joins its own relation, so the set reads as a set.
    expect(card?.classList.contains(RELATED_HIGHLIGHT)).toBe(true);

    await user.unhover(card!);
    expect(related?.classList.contains(RELATED_HIGHLIGHT)).toBe(false);
  }
};

export const RelatedHighlightClearedOnDragStart: StoryObj = {
  name: 'starting a drag clears the highlight rather than stranding it',
  render: () => {
    const wrap = document.createElement('div');
    const related = document.createElement('div');
    related.setAttribute('data-matchup-id', 'related-2');
    // Visible text gives the drop target a box a real pointer can reach.
    related.textContent = 'a drop target somewhere else on the page';
    wrap.appendChild(renderCard({ matchUpId: 'card-2' }, { relatedMatchUpIds: () => ['related-2'] }));
    wrap.appendChild(related);
    return wrap;
  },
  play: async ({ canvasElement }) => {
    const card = canvasElement.querySelector<HTMLElement>('[data-matchup-id="card-2"]');
    const related = canvasElement.querySelector<HTMLElement>('[data-matchup-id="related-2"]');

    await user.hover(card!);
    expect(related?.classList.contains(RELATED_HIGHLIGHT)).toBe(true);

    // A real drag. The pointer leaving the card would clear the highlight too, so read it
    // at dragstart itself: a listener added after the component's runs after them on the
    // same target, where the card's own stopPropagation cannot reach it.
    let highlightedAtDragStart: boolean | undefined;
    card!.addEventListener('dragstart', () => {
      highlightedAtDragStart = related!.classList.contains(RELATED_HIGHLIGHT);
    });
    await user.dragAndDrop(card!, related!);
    expect(highlightedAtDragStart).toBe(false);
    expect(related?.classList.contains(RELATED_HIGHLIGHT)).toBe(false);
  }
};

export const NoRelationNoHighlight: StoryObj = {
  name: 'a card whose relation is empty lights nothing up',
  render: () => renderCard({ matchUpId: 'card-3' }, { relatedMatchUpIds: () => [] }),
  play: async ({ canvasElement }) => {
    const card = canvasElement.querySelector<HTMLElement>('[data-matchup-id="card-3"]');
    await user.hover(card!);
    expect(card?.classList.contains(RELATED_HIGHLIGHT)).toBe(false);
  }
};

// ── renderExtra ──

/** A consumer badge, freshly created per call as the hook contract requires. */
function badge(text: string): HTMLElement {
  const el = document.createElement('span');
  el.dataset.test = 'card-extra';
  el.textContent = text;
  el.style.cssText = 'font-size: 0.6875rem; padding: 1px 6px; border-radius: 10px; background: rgba(128,128,128,0.2);';
  return el;
}

export const RenderExtraAbsentRendersNoHolder: StoryObj = {
  name: 'no renderExtra → no .spl-card-extra holder',
  render: () => renderCard({}),
  play: async ({ canvasElement }) => {
    expect(canvasElement.querySelector(EXTRA_HOLDER_SELECTOR)).toBeNull();
  }
};

export const RenderExtraAppendsConsumerElement: StoryObj = {
  name: 'renderExtra → consumer element inside a .spl-card-extra holder',
  render: () => renderCard({}, { renderExtra: () => badge('2h 14m') }),
  play: async ({ canvasElement }) => {
    const holder = canvasElement.querySelector(EXTRA_HOLDER_SELECTOR);
    expect(holder).not.toBeNull();
    expect(holder?.querySelector(EXTRA_MARKER_SELECTOR)?.textContent).toBe('2h 14m');
  }
};

export const RenderExtraReceivesTheMatchUp: StoryObj = {
  name: 'renderExtra is handed the matchUp it is rendering for',
  render: () => renderCard({ matchUpId: 'mu-handed-through' }, { renderExtra: (m) => badge(m.matchUpId) }),
  play: async ({ canvasElement }) => {
    expect(canvasElement.querySelector(EXTRA_MARKER_SELECTOR)?.textContent).toBe('mu-handed-through');
  }
};

export const RenderExtraNullRendersNoHolder: StoryObj = {
  name: 'renderExtra returning null → no holder (not an empty one)',
  render: () => renderCard({}, { renderExtra: () => null }),
  play: async ({ canvasElement }) => {
    expect(canvasElement.querySelector(EXTRA_HOLDER_SELECTOR)).toBeNull();
  }
};

export const RenderExtraThrowingLeavesTheCardIntact: StoryObj = {
  name: 'renderExtra throwing → card still complete and draggable',
  render: () =>
    renderCard(
      {},
      {
        renderExtra: () => {
          throw new Error('boom');
        }
      }
    ),
  play: async ({ canvasElement }) => {
    // A badge failure must not cost the operator the card's title, sides or
    // drag affordance — the whole point of the try/catch in appendCardExtra.
    expect(canvasElement.querySelector(TITLE_SELECTOR)).not.toBeNull();
    expect(canvasElement.querySelector(EXTRA_HOLDER_SELECTOR)).toBeNull();
    const card = canvasElement.querySelector(CARD_SELECTOR) as HTMLElement;
    expect(card.draggable).toBe(true);
  }
};

export const RenderExtraSitsAfterChipsBeforeCheck: StoryObj = {
  name: 'extra is placed after the chips row and before the scheduled checkmark',
  render: () => renderCard({ isScheduled: true, scheduledTime: '09:00' }, { renderExtra: () => badge('rested') }),
  play: async ({ canvasElement }) => {
    const card = canvasElement.querySelector(CARD_SELECTOR) as HTMLElement;
    const classes = [...card.children].map((c) => c.className);
    expect(classes.indexOf('spl-card-extra')).toBeGreaterThan(classes.indexOf('spl-card-chips'));
    expect(classes.indexOf('spl-card-extra')).toBeLessThan(classes.indexOf('spl-matchup-check'));
  }
};

export const NativeKeyboardActivation: StoryObj = {
  name: 'shared card activates through native Enter and Space',
  render: () => {
    const host = document.createElement('div');
    const log = document.createElement('output');
    log.setAttribute(ARIA_LABEL, ACTIVATIONS_LABEL);
    let calls = 0;
    host.append(
      buildMatchUpCard(baseItem(), {
        onClick: () => {
          log.textContent = String(++calls);
        }
      }),
      log
    );
    return host;
  },
  play: async ({ canvasElement }) => {
    // The card stays a draggable container; the button inside it carries activation.
    const card = canvasElement.querySelector<HTMLElement>(CARD_SELECTOR)!;
    const button = card.querySelector<HTMLButtonElement>(':scope > button.spl-matchup-card__activate')!;
    expect(card.tagName).toBe('DIV');
    expect(card.draggable).toBe(true);
    expect(button.type).toBe('button');
    expect(button).toHaveAccessibleName(/Test Event/);
    await user.click(button);
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(canvasElement.querySelector('output')).toHaveTextContent('3');
  }
};

// ── renderExtra beside, not inside, the activating button ──

/** A card with a click counter and an extra holding an interactive control. */
function renderActivatableWithExtra(extra: () => HTMLElement): HTMLElement {
  const host = document.createElement('div');
  const log = document.createElement('output');
  log.setAttribute(ARIA_LABEL, ACTIVATIONS_LABEL);
  log.textContent = '0';
  let calls = 0;
  host.append(
    buildMatchUpCard(
      baseItem(),
      { onClick: () => (log.textContent = String(++calls)) },
      { renderExtra: () => extra() }
    ),
    log
  );
  return host;
}

export const RenderExtraSitsOutsideTheButton: StoryObj = {
  name: 'renderExtra is a sibling of the activating button, never inside it',
  render: () => renderActivatableWithExtra(() => badge('2h 14m')),
  play: async ({ canvasElement }) => {
    const button = canvasElement.querySelector('button.spl-matchup-card__activate')!;
    const holder = canvasElement.querySelector(EXTRA_HOLDER_SELECTOR)!;
    expect(button.contains(holder)).toBe(false);
    expect(holder.parentElement?.classList.contains('spl-matchup-card')).toBe(true);
    expect(canvasElement.querySelector('button button')).toBeNull();
  }
};

export const InteractiveExtraKeepsItsOwnClick: StoryObj = {
  name: 'a control in the extra takes its own click; the badge text and card padding still select the card',
  render: () =>
    renderActivatableWithExtra(() => {
      const wrap = document.createElement('span');
      const info = badge('rested');
      const control = document.createElement('button');
      control.type = 'button';
      control.textContent = 'Why?';
      control.dataset.test = 'extra-control';
      control.addEventListener('click', () => (control.dataset.clicked = 'true'));
      wrap.append(info, control);
      return wrap;
    }),
  play: async ({ canvasElement }) => {
    const output = canvasElement.querySelector('output')!;
    const control = canvasElement.querySelector<HTMLButtonElement>('[data-test="extra-control"]')!;
    await user.click(control);
    expect(control.dataset.clicked).toBe('true');
    expect(output).toHaveTextContent('0');
    await user.click(canvasElement.querySelector<HTMLElement>(EXTRA_MARKER_SELECTOR)!);
    expect(output).toHaveTextContent('1');
    // The card's own padding, outside the button: pointer users could always click there.
    await user.clickAt(canvasElement.querySelector<HTMLElement>(CARD_SELECTOR)!, { x: 3, y: 3 });
    expect(output).toHaveTextContent('2');
  }
};

export const DraggableCardShowsGrabCursor: StoryObj = {
  name: 'a draggable catalog card shows the grab cursor; a scheduled one does not',
  render: () => {
    const host = document.createElement('div');
    host.append(
      buildMatchUpCard(baseItem({ matchUpId: 'free' }), { onClick: () => undefined }),
      buildMatchUpCard(baseItem({ matchUpId: 'placed', isScheduled: true, scheduledTime: '09:00' }), {
        onClick: () => undefined
      })
    );
    return host;
  },
  play: async ({ canvasElement }) => {
    const free = canvasElement.querySelector<HTMLElement>('[data-matchup-id="free"]')!;
    const placed = canvasElement.querySelector<HTMLElement>('[data-matchup-id="placed"]')!;
    expect(getComputedStyle(free).cursor).toBe('grab');
    expect(getComputedStyle(free.querySelector('.spl-matchup-card__activate')!).cursor).toBe('grab');
    expect(getComputedStyle(placed).cursor).toBe('default');
  }
};
