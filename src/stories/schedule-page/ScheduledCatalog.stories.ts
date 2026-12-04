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
const PRESSED = 'aria-pressed';
const FLAG = '.spl-card-extra button';
const ITEMS = MATCHUP_CATALOG.filter((item) => !item.isScheduled)
  .slice(0, 6)
  .map((item, index) => ({ ...item, scheduledTime: index < 3 ? '09:00' : '10:30' }));

function buildTimeGroup(time: string, items: CatalogMatchUpItem[], select: (card: HTMLElement) => void) {
  const group = document.createElement('section');
  group.innerHTML =
    '<h3></h3><div class="scs-queue"></div><div class="scs-court"><strong>Court 1</strong><span>Drop a matchUp here</span></div>';
  group.querySelector('h3')!.textContent = time;
  const queue = group.querySelector<HTMLElement>(QUEUE)!;
  const court = group.querySelector<HTMLElement>('.scs-court')!;
  let source: HTMLElement | undefined;
  let indicator: HTMLElement | undefined;

  function clearIndicator() {
    if (indicator) delete indicator.dataset.insert;
    indicator = undefined;
  }

  for (const item of items) {
    const flag = document.createElement('button');
    flag.type = 'button';
    flag.className = 'sp-btn sp-btn--sm';
    flag.textContent = 'Flag';
    flag.setAttribute('aria-label', `Flag ${matchUpLabel(item)}`);
    flag.setAttribute(PRESSED, 'false');
    flag.onclick = () => {
      const pressed = flag.getAttribute(PRESSED) !== 'true';
      flag.setAttribute(PRESSED, String(pressed));
      flag.textContent = pressed ? 'Flagged' : 'Flag';
    };

    const card = buildMatchUpCard(
      item,
      { onClick: () => select(card) },
      { prominentTime: true, renderExtra: () => flag }
    );
    // The card's existing dragstart handler writes the catalog payload as the body's drag bubbles up.
    // Its sibling action stays outside the draggable subtree, including when the pointer moves while pressed.
    card.draggable = false;
    card.querySelector<HTMLElement>(ACTIVATE)!.draggable = true;
    card.addEventListener('dragstart', () => {
      source = card;
    });
    card.addEventListener('dragend', () => {
      source = undefined;
      clearIndicator();
      court.classList.remove('over');
    });

    function insertionEdge(event: DragEvent) {
      const bounds = card.getBoundingClientRect();
      return event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after';
    }

    card.addEventListener('dragover', (event) => {
      if (!source || source === card) return;
      event.preventDefault();
      clearIndicator();
      indicator = card;
      card.dataset.insert = insertionEdge(event);
    });
    card.addEventListener('dragleave', (event) => {
      if (indicator === card && !card.contains(event.relatedTarget as Node | null)) clearIndicator();
    });
    card.addEventListener('drop', (event) => {
      if (!source || source === card) return;
      event.preventDefault();
      queue.insertBefore(source, insertionEdge(event) === 'before' ? card : card.nextSibling);
      clearIndicator();
      source = undefined;
    });
    queue.append(card);
  }

  court.addEventListener('dragover', (event) => {
    if (!source || court.dataset.matchupId) return;
    event.preventDefault();
    court.classList.add('over');
  });
  court.addEventListener('dragleave', (event) => {
    if (!court.contains(event.relatedTarget as Node | null)) court.classList.remove('over');
  });
  court.addEventListener('drop', (event) => {
    court.classList.remove('over');
    const payload = parseDragPayload(event.dataTransfer?.getData(DRAG_PAYLOAD_MIME));
    if (!source || court.dataset.matchupId || payload?.type !== 'CATALOG_MATCHUP') return;
    if (payload.matchUp.matchUpId !== source.dataset.matchupId) return;
    event.preventDefault();
    court.dataset.matchupId = payload.matchUp.matchUpId;
    court.querySelector('span')!.textContent = matchUpLabel(payload.matchUp);
    source.remove();
    source = undefined;
    clearIndicator();
  });
  return group;
}

export const ReorderWithinTime: StoryObj = {
  render: () => {
    const root = document.createElement('div');
    root.className = 'scheduled-catalog-story';
    root.innerHTML = `<header><h2>Scheduled matchUps</h2><button type="button" class="sp-btn">Reset</button></header>
      <p>Drag a card above or below another at the same time, or onto its court. Click the card to select it or use Flag to mark it.</p>
      <div class="scs-groups"></div>`;
    const groups = root.querySelector<HTMLElement>('.scs-groups')!;
    function select(card: HTMLElement) {
      groups.querySelector('.selected')?.classList.remove('selected');
      card.classList.add('selected');
    }
    function reset() {
      groups.replaceChildren(
        ...Array.from(groupMatchUpCatalog(ITEMS, 'time'), ([time, items]) => buildTimeGroup(time, items, select))
      );
    }
    root.querySelector('header button')!.addEventListener('click', reset);
    reset();
    return root;
  },
  play: async ({ canvasElement }) => {
    // Leave the interactive canvas at its starting position. Exercise native gestures in Chromium.
    if (!(await user.isTrusted())) return;
    const [early, late] = canvasElement.querySelectorAll<HTMLElement>(QUEUE);
    const [first, second, third] = early.querySelectorAll<HTMLElement>(':scope > .spl-matchup-card');
    const action = first.querySelector(FLAG)!;
    const court = canvasElement.querySelector<HTMLElement>('.scs-court')!;
    await user.click(action);
    await expect(action).toHaveAttribute(PRESSED, 'true');
    await user.keyboard('{Enter}');
    await expect(action).toHaveAttribute(PRESSED, 'false');
    await user.dragAndDrop(action, court);
    await expect(court).not.toHaveAttribute('data-matchup-id');
    await expect(first).not.toHaveClass('selected');
    await user.click(first.querySelector(ACTIVATE)!);
    await expect(first).toHaveClass('selected');
    await user.dragAndDrop(third.querySelector(ACTIVATE)!, first.querySelector(ACTIVATE)!);
    await expect(Array.from(early.children)).toEqual([third, first, second]);
    await user.dragAndDrop(third.querySelector(ACTIVATE)!, second.querySelector(FLAG)!);
    await expect(Array.from(early.children)).toEqual([first, second, third]);
    await user.dragAndDrop(first.querySelector(ACTIVATE)!, late.querySelector(ACTIVATE)!);
    await expect(Array.from(early.children)).toEqual([first, second, third]);
    await user.dragAndDrop(first.querySelector(ACTIVATE)!, court);
    await expect(court.dataset.matchupId).toBe(first.dataset.matchupId);
    await expect(Array.from(early.children)).toEqual([second, third]);
    await user.click(canvasElement.querySelector('header button')!);
    await expect(canvasElement.querySelector(QUEUE)!.children).toHaveLength(3);
  }
};
