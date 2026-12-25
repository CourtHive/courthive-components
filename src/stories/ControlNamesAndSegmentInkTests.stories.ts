/**
 * Named controls and segment ink — play tests (design standards: every icon-only button has an accessible name;
 * focus is visible; text on a fill meets 4.5:1).
 *
 * - A control-bar button whose label is only an icon takes its tooltip's text as its `aria-label`; `ariaLabel` sets
 *   it outright; a button with a text label keeps its text as its name.
 * - The search field's clear control is a `<button>` named "Clear search" (or `clearSearchLabel`), reached by Tab.
 * - A clickable segment of the segmented bar is focusable while drawn, operated with Enter, named "label: count" and
 *   `aria-pressed` while active. Its count is drawn in the segment's `ink`, white (`--chc-on-primary`) by default.
 *
 * - Round-header controls (visibility eye, actions) are named buttons the keyboard reaches; Enter on the actions
 *   button reaches the header's click handler.
 *
 * - A multi-select tag's remove control is a button named "Remove <label>" that removes the tag from the keyboard.
 *
 * Run as tests: `pnpm test:stories src/stories/ControlNamesAndSegmentInkTests.stories.ts`
 */

import { renderRoundHeader } from '../components/renderStructure/renderRoundHeader';
import { createMultiSelect } from '../components/forms/createMultiSelect';
import { buildSegmentedBar } from '../components/segmentedBar/buildSegmentedBar';
import { controlBar } from '../components/controlBar/controlBar';
import type { Meta, StoryObj } from '@storybook/html-vite';
import { user } from './helpers/trustedUser';
import { expect } from 'storybook/test';

const meta: Meta = {
  title: 'Policies & Setup/Control Bar/Tests/Names and Segment Ink',
  tags: ['!dev']
};
export default meta;

const ARIA_LABEL = 'aria-label';

function renderBar(): HTMLElement {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'padding: 16px;';
  const target = document.createElement('div');
  wrap.appendChild(target);
  controlBar({
    target,
    items: [
      { search: true, placeholder: 'Search', value: 'abc', clearSearch: () => undefined, location: 'left' },
      { id: 'tooltipOnly', label: '<i class="fa-solid fa-filter"></i>', toolTip: { content: '<b>Filter</b> rows' } },
      {
        id: 'explicit',
        label: '<i class="fa-solid fa-user"></i>',
        ariaLabel: 'Individuals',
        toolTip: { content: 'x' }
      },
      { id: 'texted', label: 'Add player', toolTip: { content: 'Add a player to the event' } },
      { id: 'iconNoTip', label: '<i class="fa-solid fa-trash"></i>' }
    ]
  } as any);
  return wrap;
}

export const IconOnlyButtonsAreNamed: StoryObj = {
  name: 'icon-only bar buttons are named; text buttons keep their text',
  render: renderBar,
  play: async ({ canvasElement }) => {
    const byId = (id: string) => canvasElement.querySelector<HTMLButtonElement>(`#${id}`)!;
    expect(byId('tooltipOnly').getAttribute(ARIA_LABEL)).toBe('Filter rows');
    expect(byId('explicit').getAttribute(ARIA_LABEL)).toBe('Individuals');
    expect(byId('texted').hasAttribute(ARIA_LABEL)).toBe(false);
    // no tooltip and no ariaLabel: nothing to name it with, and nothing invented
    expect(byId('iconNoTip').hasAttribute(ARIA_LABEL)).toBe(false);
  }
};

export const TooltipMarkupIsNotExecuted: StoryObj = {
  name: 'naming a button from its tooltip never runs markup in the tooltip',
  render: () => {
    delete (globalThis as any).__xssBarButton;
    const target = document.createElement('div');
    controlBar({
      target,
      items: [
        {
          id: 'hostileTip',
          label: '<i class="fa-solid fa-filter"></i>',
          toolTip: { content: 'Main <img src=x onerror="globalThis.__xssBarButton=true">draw' }
        }
      ]
    } as any);
    return target;
  },
  play: async ({ canvasElement }) => {
    const button = canvasElement.querySelector<HTMLButtonElement>('#hostileTip')!;
    expect(button.getAttribute(ARIA_LABEL)).toBe('Main draw');
    // an image that fails to load reports onerror asynchronously: give it the time it would need
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect((globalThis as any).__xssBarButton).toBeUndefined();
  }
};

export const SearchClearIsANamedButton: StoryObj = {
  name: 'the search clear control is a named button the keyboard reaches',
  render: renderBar,
  play: async ({ canvasElement }) => {
    const clear = canvasElement.querySelector<HTMLElement>('.chc-search-clear')!;
    expect(clear.tagName).toBe('BUTTON');
    expect(clear.getAttribute(ARIA_LABEL)).toBe('Clear search');

    const input = canvasElement.querySelector<HTMLInputElement>('input')!;
    input.focus();
    await user.tab();
    expect(document.activeElement).toBe(clear);
    await user.keyboard('{Enter}');
    expect(input.value).toBe('');
  }
};

const SEGMENTS = [
  { key: 'A', label: 'Dark fill', color: '#1d4ed8' },
  { key: 'B', label: 'Light fill', color: '#facc15', ink: '#1c1917' },
  { key: 'C', label: 'Empty', color: '#6b7280' }
];

function renderSegments(): HTMLElement {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'padding: 16px; width: 320px;';
  const clicks = document.createElement('div');
  clicks.dataset.test = 'clicks';
  const bar = buildSegmentedBar({
    segments: SEGMENTS,
    onSegmentClick: (key) => {
      clicks.textContent = (clicks.textContent || '') + key;
      bar.setActive(key);
    }
  });
  bar.update({ A: 3, B: 2, C: 0 });
  wrap.append(bar.element, clicks);
  return wrap;
}

export const ClickableSegmentsAreButtons: StoryObj = {
  name: 'clickable segments: focusable while drawn, Enter activates, named, pressed state',
  render: renderSegments,
  play: async ({ canvasElement }) => {
    const seg = (key: string) => canvasElement.querySelector<HTMLElement>(`.chc-sb__seg[data-key="${key}"]`)!;
    expect(seg('A').getAttribute(ARIA_LABEL)).toBe('Dark fill: 3');
    expect(seg('A').tabIndex).toBe(0);
    // an empty segment is not drawn, so it takes no focus and has no name
    expect(seg('C').hasAttribute('tabindex')).toBe(false);
    expect(seg('C').hasAttribute(ARIA_LABEL)).toBe(false);

    seg('A').focus();
    await user.tab();
    expect(document.activeElement).toBe(seg('B'));
    await user.keyboard('{Enter}');
    expect(canvasElement.querySelector('[data-test="clicks"]')!.textContent).toBe('B');
    expect(seg('B').getAttribute('aria-pressed')).toBe('true');
    expect(seg('A').getAttribute('aria-pressed')).toBe('false');
  }
};

export const SegmentInk: StoryObj = {
  name: 'segment counts are drawn in their ink; white on-primary by default',
  render: renderSegments,
  play: async ({ canvasElement }) => {
    const seg = (key: string) => canvasElement.querySelector<HTMLElement>(`.chc-sb__seg[data-key="${key}"]`)!;
    const probe = document.createElement('span');
    probe.style.color = 'var(--chc-on-primary)';
    canvasElement.appendChild(probe);
    expect(getComputedStyle(seg('A')).color).toBe(getComputedStyle(probe).color);
    expect(getComputedStyle(seg('B')).color).toBe('rgb(28, 25, 23)');
  }
};

function renderHeader(): HTMLElement {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'padding: 16px; width: 240px;';
  const calls = document.createElement('div');
  calls.dataset.test = 'calls';
  const header = renderRoundHeader({
    roundNumber: 2,
    roundProfile: { 2: { roundName: 'Quarterfinals' } },
    context: { roundVisibilityState: { 2: { hidden: true } } },
    eventHandlers: {
      roundVisibilityClick: () => (calls.textContent = (calls.textContent || '') + 'V'),
      roundHeaderClick: () => (calls.textContent = (calls.textContent || '') + 'H')
    } as any
  });
  wrap.append(header, calls);
  return wrap;
}

export const RoundHeaderControlsAreButtons: StoryObj = {
  name: 'round-header visibility and actions are named buttons',
  render: renderHeader,
  play: async ({ canvasElement }) => {
    const buttons = [...canvasElement.querySelectorAll<HTMLButtonElement>('.chc-rh-button')];
    expect(buttons.map((b) => b.getAttribute(ARIA_LABEL))).toEqual(['Quarterfinals: hidden', 'Quarterfinals: actions']);
    const calls = canvasElement.querySelector('[data-test="calls"]')!;

    buttons[0].focus();
    await user.keyboard('{Enter}');
    // the eye stops propagation: visibility only, not the header's own action
    expect(calls.textContent).toBe('V');

    await user.tab();
    expect(document.activeElement).toBe(buttons[1]);
    await user.keyboard('{Enter}');
    expect(calls.textContent).toBe('VH');
  }
};

export const MultiSelectTagRemoveIsAButton: StoryObj = {
  name: 'multi-select tag remove is a named button',
  render: () => {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'padding: 16px; width: 280px;';
    const { container } = createMultiSelect({
      options: [
        { label: 'Men&#39;s Singles', value: 'MS', selected: true },
        { label: 'Women&#39;s Singles', value: 'WS', selected: true }
      ]
    });
    wrap.appendChild(container);
    return wrap;
  },
  play: async ({ canvasElement }) => {
    const removes = () => [...canvasElement.querySelectorAll<HTMLButtonElement>('.chc-tag-remove')];
    expect(removes().map((b) => b.getAttribute(ARIA_LABEL))).toEqual([
      "Remove Men's Singles",
      "Remove Women's Singles"
    ]);
    removes()[0].focus();
    await user.keyboard('{Enter}');
    expect(removes().map((b) => b.getAttribute(ARIA_LABEL))).toEqual(["Remove Women's Singles"]);
  }
};
