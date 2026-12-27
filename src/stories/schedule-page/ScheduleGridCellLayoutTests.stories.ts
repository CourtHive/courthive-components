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
import { buildScheduleGridCell, DEFAULT_SCHEDULE_CELL_CONFIG } from '../../components/schedule-page';
import { buildLayoutDay, buildLayoutHighlights, DAY } from './layoutDay';
import type { Meta, StoryObj } from '@storybook/html-vite';
import { applyThemePalette, THEME_PALETTES } from '../../theme/palettes';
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
const EVENT = '.spl-gc-event';
const TIME = '.spl-gc-time';
const LATE = '.spl-gc-late';
const COMPACT = 'spl-grid-cell--compact';
const NAME = '.spl-gc-name';
const TEXT_PARTS = `${NAME}, ${TIME}, ${EVENT}, ${STATUS}, .spl-gc-seed, .spl-gc-mod, .spl-gc-set, .spl-gc-round`;
const ERR = 'var(--sp-err)';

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
const names = (cell: HTMLElement) => [...cell.querySelectorAll(NAME)].map(text);
const sets = (cell: HTMLElement, side: number) =>
  [...cell.querySelectorAll(`.spl-gc-side[data-side="${side}"] .spl-gc-set`)].map(text);
/**
 * Run `check` in a colour mode and put the document back. Both attributes are set: the mode is keyed
 * on `data-theme`, and `applyThemePalette` alone sets only `data-palette`, which leaves the mode as
 * it was.
 */
async function inTheme(mode: 'light' | 'dark', check: () => Promise<void>, paletteId?: string): Promise<void> {
  const root = document.documentElement;
  const previous = { theme: root.dataset.theme, palette: root.dataset.palette };
  root.dataset.theme = mode;
  applyThemePalette(mode, paletteId);
  await new Promise((resolve) => requestAnimationFrame(resolve));
  try {
    await check();
  } finally {
    if (previous.theme === undefined) delete root.dataset.theme;
    else root.dataset.theme = previous.theme;
    if (previous.palette === undefined) delete root.dataset.palette;
    else root.dataset.palette = previous.palette;
  }
}

const OPAQUE_RGB = /^rgb\((\d+), (\d+), (\d+)\)$/;
// A `color-mix()` fill computes to `color(srgb r g b)`, channels 0–1; with an alpha it is not opaque.
const OPAQUE_SRGB = /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)\)$/;

/** An opaque colour as 0–255 channels. Throws on anything else, so a check cannot pass by not parsing. */
function channels(colour: string): number[] {
  const rgb = OPAQUE_RGB.exec(colour);
  if (rgb) return rgb.slice(1).map(Number);
  const srgb = OPAQUE_SRGB.exec(colour);
  if (srgb) return srgb.slice(1).map((value) => Math.round(Number(value) * 255));
  throw new Error(`not an opaque colour: ${colour}`);
}

/**
 * The fill a piece of text actually sits on: its own or the nearest ancestor's opaque background,
 * up to the cell. A status pill and Draw's live panel have fills of their own.
 */
function backdrop(part: HTMLElement, cell: HTMLElement): string {
  for (let node: HTMLElement | null = part; node; node = node === cell ? null : node.parentElement) {
    const background = getComputedStyle(node).backgroundColor;
    if (OPAQUE_RGB.test(background) || OPAQUE_SRGB.test(background)) return background;
  }
  throw new Error(`no opaque background behind ${part.className}`);
}

/** WCAG relative luminance contrast ratio between two opaque colours. */
function contrast(foreground: string, background: string): number {
  const luminance = (colour: string) => {
    const [r, g, b] = channels(colour).map((value) => {
      const c = value / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

/** What a CSS colour value computes to here, so an assertion follows the active theme. */
function computed(root: HTMLElement, property: 'color' | 'backgroundColor', value: string): string {
  const probe = document.createElement('span');
  probe.style[property] = value;
  root.appendChild(probe);
  const result = getComputedStyle(probe)[property];
  probe.remove();
  return result;
}

/** Any CSS colour as 0–255 channels and an alpha, read back from a canvas so translucent mixes parse too. */
function paint(colour: string): [number, number, number, number] {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.fillStyle = colour;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
  return [r, g, b, a / 255];
}

const over = (top: number[], under: number[]) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]));
const rgb = (channels: number[]) => `rgb(${channels.map(Math.round).join(', ')})`;

/** What is painted behind `node`: every ancestor's fill laid over the next, from the page down. */
function layered(node: HTMLElement): number[] {
  const chain: HTMLElement[] = [];
  for (let n: HTMLElement | null = node; n; n = n.parentElement) chain.unshift(n);
  let painted = [255, 255, 255];
  for (const n of chain) {
    const fill = paint(getComputedStyle(n).backgroundColor);
    if (fill[3] > 0) painted = over(fill, painted);
  }
  return painted;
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
      // The winner mark is visually hidden by absolute positioning, so the cell must be its containing
      // block: positioned against anything outside, it escapes the clip of a scroller the cell sits in,
      // and on a phone it widened courthive-public's page until the browser zoomed it out (2026-12-26).
      for (const mark of Array.from(cell('final').querySelectorAll<HTMLElement>('.spl-gc-win'))) {
        await expect(cell('final').contains(mark.offsetParent)).toBe(true);
      }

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
    await expect(getComputedStyle(live.querySelector(EVENT)!).color).toBe(onPrimary);
    await expect(getComputedStyle(scheduled).backgroundColor).not.toBe(primary);
  }
  // Draw fills the panel, not the cell.
  const drawLive = cellOf(canvasElement, 'draw', 'live');
  await expect(getComputedStyle(drawLive.querySelector('.spl-gc-panel')!).backgroundColor).toBe(primary);
  await expect(getComputedStyle(drawLive).backgroundColor).not.toBe(primary);

  // Tiles and Cards keep the grid's gender colours on names still to be played, and drop them once
  // played; the event line keeps its colour, and a matchUp still to be played is tinted. The colour is
  // the gender ink: the gender colour moved a little toward the text colour, so it reaches AA on the
  // layouts' tints in every palette (LegibleInEveryPalette).
  const female = computed(canvasElement, 'color', 'color-mix(in srgb, var(--chc-gender-female) 82%, var(--sp-text))');
  const surface = computed(canvasElement, 'backgroundColor', 'var(--sp-panel-bg)');
  for (const layout of ['tiles', 'cards']) {
    const part = (name: string, selector: string) =>
      getComputedStyle(cellOf(canvasElement, layout, name).querySelector(selector)!).color;
    await expect(part('scheduled', NAME)).toBe(female);
    await expect(part('final', NAME)).not.toBe(female);
    await expect(part('live', NAME)).toBe(onPrimary);
    await expect(part('scheduled', EVENT)).toBe(female);
    await expect(part('final', EVENT)).toBe(female);
    await expect(part('live', EVENT)).toBe(onPrimary);
    await expect(getComputedStyle(cellOf(canvasElement, layout, 'scheduled')).backgroundColor).not.toBe(surface);
  }
}

export const LiveIsFilledInLight: StoryObj = {
  render: allLayouts,
  play: async ({ canvasElement }) => inTheme('light', () => assertPaint(canvasElement))
};

export const LiveIsFilledInDark: StoryObj = {
  render: allLayouts,
  play: async ({ canvasElement }) => inTheme('dark', () => assertPaint(canvasElement))
};

/**
 * The two "in dark" plays above compare a cell against the token it should paint with, so they would
 * pass in light as readily as in dark. This one proves the mode really changes what is painted, and
 * that the text can be read on it: every layout, on the three opaque fills (still to play, live, and a
 * search match), at the WCAG AA ratio for body text.
 */
export const BothModesPaintDifferentlyAndLegibly: StoryObj = {
  render: () => {
    const wrap = allLayouts();
    wrap.append(allHighlights());
    return wrap;
  },
  play: async ({ canvasElement }) => {
    const surfaces: Record<string, string> = {};
    const faint: string[] = [];
    for (const mode of ['light', 'dark'] as const) {
      await inTheme(mode, async () => {
        surfaces[mode] = getComputedStyle(cellOf(canvasElement, 'tiles', 'scheduled')).backgroundColor;
        for (const layout of LAYOUTS) {
          const highlighted = (name: string) =>
            canvasElement.querySelector<HTMLElement>(
              `[data-layout-highlights="${layout}"] [data-test-cell="${name}"]`
            )!;
          const cells = [
            cellOf(canvasElement, layout, 'scheduled'),
            highlighted('search'),
            highlighted('searchLive'),
            highlighted('searchFinal')
          ];
          // Draw fills its panel, not the cell, when live: its participant rows stay on the surface.
          if (layout !== 'draw') cells.push(cellOf(canvasElement, layout, 'live'));
          for (const cell of cells) {
            for (const part of cell.querySelectorAll<HTMLElement>(TEXT_PARTS)) {
              const ratio = contrast(getComputedStyle(part).color, backdrop(part, cell));
              // Named, so a low ratio says which text on which cell.
              if (ratio < 4.5)
                faint.push(`${mode} ${layout} ${cell.dataset.testCell} ${part.className} ${ratio.toFixed(2)}`);
            }
          }
        }
      });
    }
    await expect(faint).toEqual([]);
    await expect(surfaces.light).not.toBe(surfaces.dark);
  }
};

export const LateTimeIsBoxed: StoryObj = {
  render: allLayouts,
  play: async ({ canvasElement }) => {
    for (const layout of LAYOUTS) {
      const time = (name: string) => cellOf(canvasElement, layout, name).querySelector<HTMLElement>(TIME)!;
      await expect(getComputedStyle(time('waiting')).borderTopStyle).toBe('solid');
      await expect(getComputedStyle(time('scheduled')).borderTopStyle).toBe('none');
      await expect(time('waiting').title).toContain('Scheduled 10:30, 25m ago.');
      // The elapsed time is printed once: with the clock, or in Tiles beside the status word.
      const late = cellOf(canvasElement, layout, 'waiting').querySelectorAll(LATE);
      await expect([...late].map(text)).toEqual(['+25m']);
      await expect(late[0].closest('.spl-gc-foot') !== null).toBe(layout === 'tiles');
    }
  }
};

export const ByeKeepsItsCourtWithoutWaiting: StoryObj = {
  render: () => {
    const host = document.createElement('div');
    host.style.cssText = 'display: grid; grid-template-columns: repeat(3, 12.5rem); gap: 10px;';
    const bye = {
      matchUpId: 'held-bye',
      eventName: "Men's Singles",
      roundName: 'R64',
      matchUpStatus: 'BYE',
      scheduleState: 'WARNING',
      schedule: { scheduledTime: '08:30', courtId: 'court-1', courtOrder: 2 },
      sides: [
        { sideNumber: 1, bye: true },
        { sideNumber: 2, participantName: 'Alex Rivera' }
      ],
      timeLate: { label: '+1h 24m', title: 'Scheduled 08:30, 1h 24m ago.' }
    };
    for (const compact of [false, true]) {
      for (const layout of LAYOUTS) {
        host.append(buildScheduleGridCell(bye, { ...DEFAULT_SCHEDULE_CELL_CONFIG, layout, compact }));
      }
    }
    host.append(
      buildScheduleGridCell(
        { ...DAY.waiting, schedule: bye.schedule, timeLate: bye.timeLate },
        { ...DEFAULT_SCHEDULE_CELL_CONFIG, layout: 'cards' }
      )
    );
    return host;
  },
  play: async ({ canvasElement }) => {
    const cells = canvasElement.querySelectorAll<HTMLElement>('[data-state="bye"]');
    await expect(cells).toHaveLength(6);
    for (const cell of cells) {
      await expect(cell.classList.contains('spl-cell--warning')).toBe(true);
      await expect(names(cell)).toEqual(['BYE', 'Alex Rivera']);
      await expect(text(cell.querySelector(TIME))).toBe('08:30');
      await expect(cell.querySelector<HTMLElement>(TIME)?.title).not.toContain('ago');
      await expect(cell.querySelector('[data-late], .spl-gc-late')).toBeNull();
      if (cell.classList.contains(COMPACT)) continue;
      const status = cell.querySelector<HTMLElement>(STATUS)!;
      await expect(text(status)).toBe('BYE — Court reserved');
      await expect(status.getBoundingClientRect().right).toBeLessThanOrEqual(cell.getBoundingClientRect().right);
      await expect(status.scrollWidth).toBeLessThanOrEqual(status.clientWidth);
      // Draw shares its footer between the reservation and the event.
      if (cell.classList.contains('spl-grid-cell--draw')) {
        const event = cell.querySelector<HTMLElement>(EVENT)!;
        await expect(event.scrollWidth).toBeLessThanOrEqual(event.clientWidth);
      }
    }
    const waiting = canvasElement.querySelector<HTMLElement>('[data-state="waiting"]')!;
    const status = waiting.querySelector<HTMLElement>(STATUS)!;
    await expect(text(status)).toBe('Waiting');
    await expect(text(waiting.querySelector(LATE))).toBe('+1h 24m');
    await expect(status.getBoundingClientRect().right).toBeLessThanOrEqual(waiting.getBoundingClientRect().right);
  }
};

/** Draw's narrow panel holds a late box of any length: hours late as well as minutes, on all four sides. */
export const DrawLateBoxFitsItsPanel: StoryObj = {
  render: () => {
    const host = document.createElement('div');
    // One court column at the six-court width of `buildLayoutDay`.
    host.style.cssText = 'display: grid; grid-template-columns: 13rem; padding: 24px; background: var(--sp-bg);';
    const config = { ...DEFAULT_SCHEDULE_CELL_CONFIG, layout: 'draw' as const };
    for (const label of ['+25m', '+11h 32m', '+2d 11h 32m'])
      host.append(buildScheduleGridCell({ ...DAY.waiting, timeLate: { label, title: label } }, config));
    return host;
  },
  play: async ({ canvasElement }) => {
    const cells = canvasElement.querySelectorAll<HTMLElement>('.spl-grid-cell--draw');
    await expect(cells).toHaveLength(3);
    for (const cell of cells) {
      const panel = cell.querySelector<HTMLElement>('.spl-gc-panel')!.getBoundingClientRect();
      const box = cell.querySelector<HTMLElement>(TIME)!;
      const rect = box.getBoundingClientRect();
      await expect(getComputedStyle(box).borderLeftStyle).toBe('solid');
      await expect(getComputedStyle(box).borderRightStyle).toBe('solid');
      await expect(rect.left).toBeGreaterThanOrEqual(panel.left);
      await expect(rect.right).toBeLessThanOrEqual(panel.right);
      // Every character of the elapsed time is inside the box.
      const late = box.querySelector<HTMLElement>(LATE)!;
      await expect(late.scrollWidth).toBeLessThanOrEqual(late.clientWidth);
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

function allHighlights(): HTMLElement {
  const wrap = document.createElement('div');
  for (const layout of LAYOUTS) wrap.append(buildLayoutHighlights(layout));
  return wrap;
}

async function assertHighlights(canvasElement: HTMLElement): Promise<void> {
  const highlight = computed(canvasElement, 'backgroundColor', 'var(--chc-bg-highlight)');
  const textColor = computed(canvasElement, 'color', 'var(--sp-text)');
  const border = (value: string) => computed(canvasElement, 'color', value);
  for (const layout of LAYOUTS) {
    const cell = (name: string) =>
      canvasElement.querySelector<HTMLElement>(`[data-layout-highlights="${layout}"] [data-test-cell="${name}"]`)!;
    const style = (name: string) => getComputedStyle(cell(name));

    // A search match is filled with the highlight whatever the cell's state, and its text stays readable:
    // a live cell gives up its fill and its on-colour.
    for (const name of ['search', 'searchLive', 'searchFinal']) {
      await expect(style(name).backgroundColor).toBe(highlight);
      await expect(style(name).color).toBe(textColor);
      await expect(getComputedStyle(cell(name).querySelector(NAME)!).color).not.toBe(
        computed(canvasElement, 'color', 'var(--chc-on-primary)')
      );
      await expect(style(name).outlineStyle).toBe('solid');
    }
    await expect(style('plain').backgroundColor).not.toBe(highlight);

    // Each issue state rings the cell in its own colour, and wins over the state's own ring.
    await expect(style('plain').borderTopColor).not.toBe(border(ERR));
    await expect(style('error').borderTopColor).toBe(border(ERR));
    await expect(style('doubleBooking').borderTopColor).toBe(border(ERR));
    // A conflict is told from an error by the dashes, in the full red: the pale red it had read 1.5:1.
    await expect(style('conflict').borderTopColor).toBe(border(ERR));
    await expect(style('conflict').borderTopStyle).toBe('dashed');
    await expect(style('error').borderTopStyle).toBe('solid');
    await expect(style('warning').borderTopColor).toBe(border('var(--sp-warn)'));
    await expect(style('issue').borderTopColor).toBe(border('var(--sp-accent)'));
    await expect(style('errorLive').borderTopColor).toBe(border(ERR));
    await expect(style('errorCalled').borderTopColor).toBe(border(ERR));

    // The hover highlights keep their outline and glow.
    for (const name of ['conflictHover', 'relatedHover']) {
      await expect(style(name).outlineStyle).toBe('solid');
      await expect(style(name).boxShadow).not.toBe('none');
    }
    // A layout cell draws no box-shadow of its own, so a host's inset mark is the one that shows.
    await expect(style('plain').boxShadow).toBe('none');
    await expect(style('errorCalled').boxShadow).toBe('none');
    await expect(style('hostEdge').boxShadow).toContain('inset');
    await expect(style('hostRing').boxShadow).toContain('inset');
  }
  // Draw's side panel is translucent, so an inset mark on the cell's leading edge is not painted over.
  const panel = canvasElement.querySelector<HTMLElement>(
    '[data-layout-highlights="draw"] [data-test-cell="hostEdge"] .spl-gc-panel'
  )!;
  await expect(getComputedStyle(panel).backgroundColor).toMatch(/rgba\(|\/ 0\.|color\(srgb .* \/ /);
}

export const HighlightsInLight: StoryObj = {
  render: allHighlights,
  play: async ({ canvasElement }) => inTheme('light', () => assertHighlights(canvasElement))
};

export const HighlightsInDark: StoryObj = {
  render: allHighlights,
  play: async ({ canvasElement }) => inTheme('dark', () => assertHighlights(canvasElement))
};

/**
 * The compact form, which the Now strip uses: no bottom line, and what only that line carried has
 * moved up. The strip states a matchUp's status itself, so the status word is not repeated.
 */
export const RoundsUseThePolicyShortName: StoryObj = {
  render: allLayouts,
  play: async ({ canvasElement }) => {
    for (const layout of LAYOUTS) {
      const cell = cellOf(canvasElement, layout, 'doubles');
      if (layout === 'draw') {
        const round = cell.querySelector<HTMLElement>('.spl-gc-round')!;
        await expect(text(round)).toBe('QF');
        await expect(round.title).toBe('Quarterfinal');
      } else {
        const event = cell.querySelector<HTMLElement>(EVENT)!;
        await expect(text(event)).toBe('Mixed Doubles · QF');
        await expect(event.title).toBe('Mixed Doubles · Quarterfinal');
      }
      await expect(text(cell)).not.toContain('Quarterfinal');
    }
  }
};

export const CompactDropsTheBottomLine: StoryObj = {
  render: () => {
    const wrap = document.createElement('div');
    wrap.style.cssText = WIDTH;
    for (const layout of LAYOUTS) wrap.append(buildLayoutDay(layout, 6, true), buildLayoutDay(layout));
    return wrap;
  },
  play: async ({ canvasElement }) => {
    for (const layout of LAYOUTS) {
      const days = canvasElement.querySelectorAll<HTMLElement>(`[data-layout-day="${layout}"]`);
      const [compact, full] = [days[0], days[1]];
      await expect(compact.dataset.compact).toBe('true');
      const cell = (day: HTMLElement, name: string) => day.querySelector<HTMLElement>(`[data-test-cell="${name}"]`)!;

      await expect(compact.querySelectorAll('.spl-gc-foot')).toHaveLength(0);
      await expect(compact.querySelectorAll(STATUS)).toHaveLength(0);
      await expect(cell(compact, 'live').classList.contains(COMPACT)).toBe(true);
      await expect(cell(full, 'live').classList.contains(COMPACT)).toBe(false);
      // Still the same state, names and scores.
      await expect(cell(compact, 'live').dataset.state).toBe('live');
      await expect(names(cell(compact, 'final'))).toEqual(names(cell(full, 'final')));
      await expect(sets(cell(compact, 'final'), 1)).toEqual(['6', '6']);
      // The elapsed time is still printed once, now always with the clock.
      const late = cell(compact, 'waiting').querySelectorAll(LATE);
      await expect([...late].map(text)).toEqual(['+25m']);
      await expect(late[0].closest(TIME) !== null).toBe(true);
      // Cards keeps its event name by moving it to the top line.
      if (layout !== 'draw') await expect(text(cell(compact, 'final').querySelector(EVENT))).toContain('R32');
      // And it is shorter. Measured on the first row, which holds only matchUps: a row with an open
      // slot is held to that slot's minimum height in both forms.
      await expect(cell(compact, 'final').getBoundingClientRect().height).toBeLessThan(
        cell(full, 'final').getBoundingClientRect().height
      );
    }
  }
};

/**
 * Every palette, light and dark: every piece of text in every cell of every layout reaches the WCAG AA
 * ratio on what is really behind it, translucent tints included (a played tile, the Draw panel, a
 * called tile, a status pill), and every ring that marks a state reaches 3:1 against the page.
 *
 * `BothModesPaintDifferentlyAndLegibly` checks the opaque fills in the default palettes. The near
 * misses were on the tints and in the other palettes, where it does not look. The quiet ring of a
 * played cell and an open slot is decoration (the state is in words, the slot in the grid) and is not
 * held to 3:1.
 */
export const LegibleInEveryPalette: StoryObj = {
  render: () => {
    const wrap = allLayouts();
    wrap.append(allHighlights());
    for (const layout of LAYOUTS) wrap.append(buildLayoutDay(layout, 6, true));
    return wrap;
  },
  play: async ({ canvasElement }) => {
    const faint: string[] = [];
    let checked = 0;
    for (const palette of THEME_PALETTES) {
      await inTheme(
        palette.mode,
        async () => {
          for (const cell of canvasElement.querySelectorAll<HTMLElement>('.spl-grid-cell--layout[data-state]')) {
            const where = `${palette.id} ${cell.className.match(/spl-grid-cell--(tiles|cards|draw)/)?.[1]} ${cell.dataset.state}`;
            for (const part of cell.querySelectorAll<HTMLElement>(TEXT_PARTS)) {
              const box = part.getBoundingClientRect();
              if (box.width <= 1 || !part.textContent?.trim()) continue;
              const style = getComputedStyle(part);
              const behind = layered(part);
              const ink = over(paint(style.color), behind);
              const large = parseFloat(style.fontSize) >= 24;
              const ratio = contrast(rgb(ink), rgb(behind));
              checked += 1;
              if (ratio < (large ? 3 : 4.5)) faint.push(`${where} ${part.className} ${ratio.toFixed(2)}`);
            }
            const quiet =
              ['done', 'off'].includes(cell.dataset.state ?? '') &&
              !/spl-cell--(error|double-booking|conflict|warning|issue)/.test(cell.className);
            const ring = paint(getComputedStyle(cell).borderTopColor);
            if (!quiet && ring[3] > 0) {
              const page = layered(cell.parentElement!);
              const ratio = contrast(rgb(over(ring, page)), rgb(page));
              checked += 1;
              if (ratio < 3) faint.push(`${where} ring ${ratio.toFixed(2)}`);
            }
          }
        },
        palette.id
      );
    }
    // The premise: there was text to measure in every palette, or an empty list proves nothing.
    await expect(checked).toBeGreaterThan(THEME_PALETTES.length * 300);
    await expect(faint).toEqual([]);
  }
};
