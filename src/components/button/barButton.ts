/**
 * Create a control bar button with configuration.
 *
 * Creates a styled button element for use in control bars with support for intents,
 * tooltips, positioning, visibility, and disabled states.
 *
 * An icon-only button (a label with no text, e.g. `<i class="fa-solid fa-filter"></i>`) needs a name a screen reader
 * can announce; a tippy tooltip is not one. `ariaLabel` sets it; without it, an icon-only button takes its tooltip's
 * text. A button with a text label keeps that text as its name.
 */
import tippy from 'tippy.js';

const NONE = 'none';

export function barButton(itemConfig: any): HTMLButtonElement {
  const elem = document.createElement('button');
  elem.className = 'button font-medium';
  if (itemConfig.disabled) elem.disabled = true;
  if (itemConfig.class) elem.classList.add(itemConfig.class);
  if (itemConfig.id) elem.id = itemConfig.id;

  // Spacing between buttons is handled by the container's gap property.
  // No individual margins needed.

  if (itemConfig.intent) elem.classList.add(itemConfig.intent);
  if (itemConfig.toolTip?.content) tippy(elem, itemConfig.toolTip);
  elem.innerHTML = itemConfig.label;
  const name = accessibleName(elem, itemConfig);
  if (name) elem.setAttribute('aria-label', name);

  if (itemConfig.visible === false) {
    elem.style.display = NONE;
  }

  return elem;
}

// Tooltip content is often built from record data (a structure or participant name). Parse it in an inert document:
// markup assigned to an element of the live document runs its handlers (an `<img onerror>` fires) even when the
// element is never attached.
function textOf(html: string): string {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  return (parsed.body.textContent || '').replace(/\s+/g, ' ').trim();
}

function accessibleName(elem: HTMLElement, itemConfig: any): string | undefined {
  if (typeof itemConfig.ariaLabel === 'string' && itemConfig.ariaLabel.trim()) return itemConfig.ariaLabel.trim();
  if ((elem.textContent || '').trim()) return undefined;
  const content = itemConfig.toolTip?.content;
  if (typeof content === 'string') return textOf(content) || undefined;
  if (content instanceof Element) return (content.textContent || '').replace(/\s+/g, ' ').trim() || undefined;
  return undefined;
}
