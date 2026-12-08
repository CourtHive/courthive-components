import { DRAG_PAYLOAD_MIME, parseDragPayload } from '../../components/schedule-page/domain/dragPayload';
import { buildMatchUpCard, groupMatchUpCatalog, matchUpLabel } from '../../components/schedule-page';
import type { CatalogMatchUpItem } from '../../components/schedule-page';
import type { Meta, StoryObj } from '@storybook/html-vite';
import { user } from '../helpers/trustedUser';
import { MATCHUP_CATALOG } from './data';
import { expect } from 'storybook/test';

import './scheduledCatalogStory.css';

export default {
  title: 'Scheduling/Schedule Page/Scheduled Catalog',
  parameters: { layout: 'padded' }
} satisfies Meta;

const ACTIVATE = '.spl-matchup-card__activate';
const QUEUE = '.scs-queue';
const CARD = '.spl-matchup-card';
const COURT = '.scs-court';
const SEND = '.scs-send';
const RESET = 'header button';
const RETURN = '.scs-return';
const ITEMS = MATCHUP_CATALOG.filter((item) => !item.isScheduled)
  .slice(0, 6)
  .map((item, index) => ({ ...item, scheduledTime: index < 3 ? '09:00' : '10:30' }));

function sendMenu(item: CatalogMatchUpItem, courts: HTMLElement[], queue: HTMLElement, getCard: () => HTMLElement) {
  const control = document.createElement('div');
  const send = document.createElement('button');
  send.type = 'button';
  send.className = 'scs-send sp-btn sp-btn--sm';
  send.textContent = 'Send';
  send.setAttribute('aria-label', `Send ${matchUpLabel(item)}`);
  send.setAttribute('aria-haspopup', 'menu');

  const menu = document.createElement('div');
  menu.popover = 'auto';
  menu.className = 'scs-menu';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', 'Send matchUp to');
  send.popoverTargetElement = menu;
  control.append(send, menu);

  function chooseDestination(label: string, destination: HTMLElement, disabled = false) {
    const choice = document.createElement('button');
    choice.type = 'button';
    choice.setAttribute('role', 'menuitem');
    choice.textContent = label;
    choice.disabled = disabled;
    choice.onclick = () => {
      menu.hidePopover();
      destination.append(getCard());
      send.focus();
    };
    menu.append(choice);
  }

  menu.addEventListener('beforetoggle', (event) => {
    if (event.newState !== 'open') return;
    menu.replaceChildren();
    for (const court of courts) {
      const occupant = court.querySelector(CARD);
      const label = court.dataset.court!;
      chooseDestination(
        occupant ? `${label} · ${occupant === getCard() ? 'current' : 'occupied'}` : label,
        court,
        !!occupant
      );
    }
    if (!queue.contains(getCard())) chooseDestination('Back to queue', queue);
    const firstChoice = menu.querySelector<HTMLButtonElement>('button:enabled');
    if (firstChoice) firstChoice.autofocus = true;
  });
  menu.addEventListener('keydown', (event) => {
    const choices = Array.from(menu.querySelectorAll<HTMLButtonElement>('button:enabled'));
    if (!choices.length || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const index = choices.indexOf(document.activeElement as HTMLButtonElement);
    const step = event.key === 'ArrowUp' ? -1 : 1;
    const next = (index + step + choices.length) % choices.length;
    choices[event.key === 'Home' ? 0 : event.key === 'End' ? choices.length - 1 : next].focus();
  });
  return control;
}

function buildTimeGroup(
  time: string,
  items: CatalogMatchUpItem[],
  courtCount: number,
  select: (card: HTMLElement) => void
) {
  const group = document.createElement('section');
  group.innerHTML = '<h3></h3><div class="scs-queue"></div><div class="scs-return">Drop at end of queue</div>';
  group.querySelector('h3')!.textContent = time;
  const queue = group.querySelector<HTMLElement>(QUEUE)!;
  const courts = Array.from({ length: courtCount }, (_, index) => {
    const name = `Court ${index + 1}`;
    const court = document.createElement('div');
    court.className = 'scs-court';
    court.dataset.court = name;
    court.innerHTML = '<strong></strong><span>Drop a matchUp here</span>';
    court.querySelector('strong')!.textContent = name;
    group.append(court);
    return court;
  });

  let source: HTMLElement | undefined;
  let indicator: HTMLElement | undefined;
  function clearIndicator() {
    if (indicator) delete indicator.dataset.insert;
    indicator = undefined;
  }

  for (const item of items) {
    const card: HTMLElement = buildMatchUpCard(
      item,
      { onClick: () => select(card) },
      {
        prominentTime: true,
        renderExtra: () => sendMenu(item, courts, queue, () => card)
      }
    );
    // The body supplies the existing catalog drag payload. Send and its choices are sibling controls.
    card.draggable = false;
    card.querySelector<HTMLElement>(ACTIVATE)!.draggable = true;
    card.addEventListener('dragstart', () => {
      source = card;
    });
    card.addEventListener('dragend', () => {
      source = undefined;
      clearIndicator();
    });
    queue.append(card);
  }

  function dropTarget(event: DragEvent) {
    if (!source || !(event.target instanceof Element)) return undefined;
    const court = event.target.closest<HTMLElement>(COURT);
    if (court) return court.querySelector(CARD) ? undefined : { element: court, edge: 'inside' };
    const card = event.target.closest<HTMLElement>(CARD);
    if (card) {
      if (card === source) return undefined;
      const bounds = card.getBoundingClientRect();
      return { element: card, edge: event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after' };
    }
    const tail = event.target.closest<HTMLElement>(RETURN);
    return tail ? { element: tail, edge: 'end' } : undefined;
  }

  group.addEventListener('dragover', (event) => {
    clearIndicator();
    const target = dropTarget(event);
    if (!target) return;
    event.preventDefault();
    indicator = target.element;
    indicator.dataset.insert = target.edge;
  });
  group.addEventListener('dragleave', (event) => {
    if (!indicator?.contains(event.relatedTarget as Node | null)) clearIndicator();
  });
  group.addEventListener('drop', (event) => {
    const target = dropTarget(event);
    clearIndicator();
    if (!source || !target) return;
    const payload = parseDragPayload(event.dataTransfer?.getData(DRAG_PAYLOAD_MIME));
    if (payload?.type !== 'CATALOG_MATCHUP' || payload.matchUp?.matchUpId !== source.dataset.matchupId) return;
    event.preventDefault();
    if (target.edge === 'inside') target.element.append(source);
    else if (target.edge === 'end') queue.append(source);
    else queue.insertBefore(source, target.edge === 'before' ? target.element : target.element.nextSibling);
    source = undefined;
  });
  return group;
}

function renderCatalog(courtCount: number) {
  const root = document.createElement('div');
  root.className = 'scheduled-catalog-story';
  root.innerHTML = `<header><h2>Scheduled matchUps</h2><button type="button" class="sp-btn">Reset</button></header>
      <p>Drag cards within their time group to reorder them. Choose Send or drop a card on a court to assign it. Drag it back into the queue to release the court.</p>
      <div class="scs-groups"></div>`;
  const groups = root.querySelector<HTMLElement>('.scs-groups')!;
  function select(card: HTMLElement) {
    groups.querySelector('.selected')?.classList.remove('selected');
    card.classList.add('selected');
  }
  function reset() {
    groups.replaceChildren(
      ...Array.from(groupMatchUpCatalog(ITEMS, 'time'), ([time, items]) =>
        buildTimeGroup(time, items, courtCount, select)
      )
    );
  }
  root.querySelector(RESET)!.addEventListener('click', reset);
  reset();
  return root;
}

export const ReorderWithinTime: StoryObj = {
  render: () => renderCatalog(2),
  play: async ({ canvasElement }) => {
    // Leave the interactive canvas at its starting position. Exercise native gestures in Chromium.
    if (!(await user.isTrusted())) return;
    const [early, late] = canvasElement.querySelectorAll<HTMLElement>(QUEUE);
    const [first, second, third] = early.querySelectorAll<HTMLElement>(':scope > .spl-matchup-card');
    const [court1, court2] = early.parentElement!.querySelectorAll<HTMLElement>(COURT);
    const tail = early.parentElement!.querySelector<HTMLElement>(RETURN)!;
    const send = first.querySelector<HTMLButtonElement>(SEND)!;
    const body = (card: Element) => card.querySelector<HTMLElement>(ACTIVATE)!;
    const choices = (card: Element) => Array.from(card.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));

    await user.dragAndDrop(send, court1);
    await expect(court1.querySelector(CARD)).toBeNull();
    await user.click(send);
    const shortMenu = first.querySelector<HTMLElement>('.scs-menu')!;
    await expect(shortMenu.scrollHeight).toBe(shortMenu.clientHeight);
    await expect(choices(first).map((choice) => choice.textContent)).toEqual(['Court 1', 'Court 2']);
    await expect(first).not.toHaveClass('selected');
    await user.keyboard('{Escape}');
    await expect(send).toHaveFocus();
    await user.click(body(first));
    await expect(first).toHaveClass('selected');
    await user.dragAndDrop(body(third), body(first));
    await expect(Array.from(early.children)).toEqual([third, first, second]);
    await user.dragAndDrop(body(third), second.querySelector(SEND)!);
    await expect(Array.from(early.children)).toEqual([first, second, third]);
    await user.dragAndDrop(body(first), late.querySelector(ACTIVATE)!);
    await expect(Array.from(early.children)).toEqual([first, second, third]);

    await user.click(send);
    await user.click(choices(first)[1]);
    await expect(court2.querySelector(CARD)).toBe(first);
    await expect(send).toHaveFocus();
    await user.dragAndDrop(body(second), court1);
    await expect(court1.querySelector(CARD)).toBe(second);
    await user.click(third.querySelector(SEND)!);
    for (const choice of choices(third)) await expect(choice).toBeDisabled();
    await user.keyboard('{Escape}');
    await user.dragAndDrop(body(third), court2);
    await expect(court2.querySelector(CARD)).toBe(first);
    await user.dragAndDrop(body(second), late.querySelector(ACTIVATE)!);
    await expect(court1.querySelector(CARD)).toBe(second);
    await user.dragAndDrop(body(second), body(third));
    await expect(Array.from(early.children)).toEqual([second, third]);
    await expect(court1.querySelector(CARD)).toBeNull();

    await user.dragAndDrop(body(first), court1);
    await expect(court1.querySelector(CARD)).toBe(first);
    await expect(court2.querySelector(CARD)).toBeNull();
    await user.dragAndDrop(body(first), tail);
    await expect(Array.from(early.children)).toEqual([second, third, first]);
    await user.click(send);
    await user.keyboard('{ArrowDown}{Enter}');
    await expect(court2.querySelector(CARD)).toBe(first);
    await user.click(send);
    await user.click(choices(first).at(-1)!);
    await expect(early.lastElementChild).toBe(first);
    await user.click(canvasElement.querySelector(RESET)!);
    await expect(canvasElement.querySelector(QUEUE)!.children).toHaveLength(3);
  }
};

export const TwentyCourts: StoryObj = {
  render: () => renderCatalog(20),
  play: async ({ canvasElement }) => {
    if (!(await user.isTrusted())) return;
    const card = canvasElement.querySelector<HTMLElement>(CARD)!;
    const group = card.closest('section')!;
    await user.click(card.querySelector(SEND)!);
    const menu = card.querySelector<HTMLElement>('.scs-menu')!;
    const choices = menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
    await expect(choices).toHaveLength(20);
    await expect(menu.scrollHeight).toBeGreaterThan(menu.clientHeight);
    await expect(menu.scrollTop).toBe(0);
    await user.keyboard('{End}');
    const last = choices[19];
    await expect(last).toHaveFocus();
    await expect(menu.scrollTop).toBeGreaterThan(0);
    await expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(menu.getBoundingClientRect().bottom);
    await user.keyboard('{Home}');
    await expect(choices[0]).toHaveFocus();
    await expect(menu.scrollTop).toBe(0);
    await user.keyboard('{End}{Enter}');
    await expect(group.querySelector('[data-court="Court 20"]')!.querySelector(CARD)).toBe(card);
    await user.click(canvasElement.querySelector(RESET)!);
  }
};
