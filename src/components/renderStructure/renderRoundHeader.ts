import { roundHeaderStyle } from '../../styles/roundHeaderStyle';
import { isFunction } from '../modal/cmodal';
import { renderSlot } from './renderSlot';
import type { EventHandlers, MatchUp, StructureRenderers } from '../../types';

export function renderRoundHeader({
  eventHandlers,
  roundMatchUps,
  roundProfile,
  roundNumber,
  renderers,
  context
}: {
  eventHandlers?: EventHandlers;
  roundMatchUps?: MatchUp[];
  roundProfile?: any;
  roundNumber: number;
  renderers?: StructureRenderers;
  context?: any;
}): HTMLElement {
  const div = document.createElement('div');
  div.className = roundHeaderStyle();

  div.classList.add('tmx-rh');
  div.setAttribute('roundNumber', String(roundNumber));

  const hasVisibility = isFunction(eventHandlers?.roundVisibilityClick);
  const hasAction = isFunction(eventHandlers?.roundHeaderClick);

  if (hasAction) {
    div.onclick = (pointerEvent) =>
      eventHandlers.roundHeaderClick({ roundNumber, roundProfile, roundMatchUps, context, pointerEvent });
  }

  const slot = renderSlot(renderers, 'roundHeader', { roundNumber, roundProfile, roundMatchUps });
  const roundName = roundProfile?.[roundNumber]?.roundName;
  if (!roundName) {
    if (slot) div.appendChild(slot);
    return div;
  }

  const headerRow = document.createElement('div');
  headerRow.style.cssText = 'display:flex; flex-direction:row; justify-content:space-between;';

  const nameEl = document.createElement('div');
  nameEl.textContent = roundName;
  headerRow.appendChild(nameEl);
  if (slot) headerRow.appendChild(slot);

  const iconsEl = document.createElement('div');
  iconsEl.style.cssText = 'display:flex; align-items:center; gap:4px;';

  if (hasVisibility) {
    const visState = context?.roundVisibilityState?.[roundNumber];
    const isHidden = visState?.hidden === true;
    const isEmbargoed = visState?.embargoed === true;

    const iconClass = isHidden ? 'fa-eye-slash' : isEmbargoed ? 'fa-clock' : 'fa-eye';
    const iconColor = isHidden ? 'var(--chc-status-error)' : isEmbargoed ? 'var(--chc-status-warning)' : 'inherit';
    const baseOpacity = isHidden || isEmbargoed ? '0.85' : '0.7';

    // A button, so the keyboard reaches it and a screen reader names the round and its state.
    const visibility = isHidden ? 'hidden' : isEmbargoed ? 'embargoed' : 'visible';
    const eyeIcon = document.createElement('button');
    eyeIcon.type = 'button';
    eyeIcon.className = 'chc-rh-button tmx-rh-vis';
    eyeIcon.innerHTML = `<i class="fa-solid ${iconClass}" aria-hidden="true"></i>`;
    eyeIcon.setAttribute('aria-label', `${roundName}: ${visibility}`);
    eyeIcon.title = `${roundName}: ${visibility}`;
    eyeIcon.style.cssText = `font-size:0.85rem; color:${iconColor}; opacity:${baseOpacity}; transition:opacity 0.15s;`;
    eyeIcon.onmouseenter = () => (eyeIcon.style.opacity = '1');
    eyeIcon.onmouseleave = () => (eyeIcon.style.opacity = baseOpacity);
    eyeIcon.onclick = (pointerEvent) => {
      pointerEvent.stopPropagation();
      eventHandlers.roundVisibilityClick({ roundNumber, roundProfile, roundMatchUps, context, pointerEvent });
    };
    iconsEl.appendChild(eyeIcon);
  }

  if (hasAction) {
    // The whole header takes the click; this button gives the keyboard the same action (its click bubbles to it).
    const actionIcon = document.createElement('button');
    actionIcon.type = 'button';
    actionIcon.className = 'chc-rh-button';
    actionIcon.style.cssText = 'font-weight:bold;';
    actionIcon.textContent = '⋮';
    actionIcon.setAttribute('aria-label', `${roundName}: actions`);
    actionIcon.setAttribute('aria-haspopup', 'menu');
    iconsEl.appendChild(actionIcon);
  }

  headerRow.appendChild(iconsEl);
  div.appendChild(headerRow);

  return div;
}
