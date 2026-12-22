/**
 * Control bar component for tables.
 * Dynamically generates search fields, buttons, and dropdown menus based on configuration.
 */
import { removeAllChildNodes } from '../modal/cmodal';
import { dropDownButton } from '../button/dropDownButton';
import { selectItem } from '../modal/selectItem';
import { barButton } from '../button/barButton';
import { isFunction, isObject } from '../../helpers/typeOf';
import { validator } from '../forms/renderValidator';
import { toggleOverlay } from './toggleOverlay';

// constants
const CENTER = 'center';
const HEADER = 'header';
const EMPTY_STRING = '';
const LEFT = 'left';
const NONE = 'none';
const OVERLAY = 'overlay';
const RIGHT = 'right';
const BUTTON_BAR = 'buttonBar';
const TOP = 'top';

export function controlBar(params: {
  table?: any;
  targetClassName?: string;
  items?: any[];
  onSelection?: (rows: any[]) => void;
  target?: HTMLElement;
  selectItemFn?: (params: any) => void;
}): { elements: Record<string, HTMLElement>; inputs: Record<string, HTMLInputElement> } {
  const { table, targetClassName, items = [], onSelection, selectItemFn } = params;
  let { target } = params;
  const buildElement = !!target;
  if (!target && targetClassName) {
    target = document.getElementsByClassName(targetClassName)?.[0] as HTMLElement;
  }
  if (!target) return { elements: {}, inputs: {} };

  let overlayCount = 0;
  let headerCount = 0;

  const elements: Record<string, HTMLElement> = {};
  const inputs: Record<string, HTMLInputElement> = {};
  let focus: HTMLInputElement | undefined;

  if (buildElement) {
    removeAllChildNodes(target);
    const result = createControlElement();
    Object.assign(elements, result.elements);
    target.appendChild(result.anchor);
  }

  const locations: Record<string, HTMLElement | undefined> = Object.assign(
    {},
    ...[OVERLAY, LEFT, CENTER, RIGHT, HEADER]
      .map((location) => {
        const elem = target.getElementsByClassName(`options_${location}`)?.[0] as HTMLElement;
        removeAllChildNodes(elem);
        return { [location]: elem };
      })
      .filter(Boolean)
  );

  const stateChange = toggleOverlay({ table, target: target } as any);

  const onClick = (e: any, itemConfig: any) => {
    if (!isFunction(itemConfig.onClick)) return;
    e.stopPropagation();
    if (!itemConfig.disabled) itemConfig.onClick(e, table);
    if (itemConfig.stateChange) stateChange();
  };

  const defaultItem = { onClick: () => {}, location: RIGHT };
  for (const item of items) {
    const itemConfig: any = { ...defaultItem };
    if (isObject(item)) Object.assign(itemConfig, item);

    const location = locations[itemConfig.location];
    if (!location) {
      console.log(itemConfig.location, locations);
      continue;
    }

    if (itemConfig.location === OVERLAY) overlayCount += 1;
    if (itemConfig.location === HEADER) {
      handleHeaderItem(itemConfig, target);
      headerCount += 1;
    }

    const result = processItem(item, itemConfig, location, stateChange, onClick, selectItemFn, elements, inputs);
    if (result?.focus) focus = result.focus;
  }

  const panelHeader = target.getElementsByClassName('panelHeader')[0] as HTMLElement;
  if (panelHeader) panelHeader.style.display = headerCount ? EMPTY_STRING : NONE;

  // Remove any previous controlBar listener to prevent accumulation across rebuilds
  if (table?._controlBarSelectionHandler) {
    table.off('rowSelectionChanged', table._controlBarSelectionHandler);
  }
  const selectionHandler = (_data: any, rows: any[]) => {
    if (isFunction(onSelection)) onSelection(rows);
    if (overlayCount) stateChange(rows);
  };
  if (table) table._controlBarSelectionHandler = selectionHandler;
  table?.on('rowSelectionChanged', selectionHandler);

  // Initialize overlay visibility from the table's current selection state
  // (handles the case where the controlBar is rebuilt while rows are already selected).
  //
  // ⚠️ Only once Tabulator has finished building. A control bar is normally
  // constructed in the same tick as its table, and Tabulator builds
  // asynchronously — so reading selection here logs
  //   "Table Not Initialized - Calling the getSelectedRows function before the
  //    table is initialized may result in inconsistent behavior"
  // on every page that pairs the two, TMX's matchUps page among them. A
  // not-yet-built table also has no selection to read, so the eager call could
  // only ever return [].
  //
  // `initialized` is Tabulator's own flag (the one its initGuard checks).
  // Subscribing to `tableBuilt` after the fact would never fire, hence the
  // branch rather than an unconditional `on`.
  const applySelectionState = () => stateChange(table?.getSelectedRows?.() ?? []);
  if (!table || table.initialized) {
    applySelectionState();
  } else {
    // `tableBuilt` fires once per table instance, and this branch is only
    // reachable for a table that has not built yet — so a plain `on` cannot
    // accumulate across control-bar rebuilds (a rebuild against an
    // already-built table takes the branch above).
    table.on('tableBuilt', applySelectionState);
  }
  if (focus) setTimeout(() => focus.focus(), 200);

  return { elements, inputs };
}

function handleHeaderItem(itemConfig: any, target: HTMLElement): void {
  if (isFunction(itemConfig.headerClick)) {
    const headerElement = target.getElementsByClassName('panelHeader')[0] as HTMLElement;
    if (headerElement) headerElement.onclick = itemConfig.headerClick;
  }
}

function processItem(
  item: any,
  itemConfig: any,
  location: HTMLElement,
  stateChange: any,
  onClick: (e: any, itemConfig: any) => void,
  selectItemFn: any,
  elements: Record<string, HTMLElement>,
  inputs: Record<string, HTMLInputElement>
): { focus?: HTMLInputElement } | undefined {
  if (!itemConfig.hide && (itemConfig.input || itemConfig.placeholder || itemConfig.search)) {
    const inputResult = buildInputItem(item, itemConfig);
    if (itemConfig.id) inputs[itemConfig.id] = inputResult.input;
    if (itemConfig.id) {
      elements[itemConfig.id] = inputResult.elem;
      inputResult.elem.id = itemConfig.id;
    }
    location?.appendChild(inputResult.elem);
    return itemConfig.focus ? { focus: inputResult.input } : undefined;
  }

  if (!itemConfig.hide && itemConfig.text) {
    const elem = document.createElement('div');
    elem.className = 'font-medium';
    if (itemConfig.id) {
      elements[itemConfig.id] = elem;
      elem.id = itemConfig.id;
    }
    elem.innerHTML = itemConfig.text;
    elem.onclick = (e) => onClick(e, itemConfig);
    location?.appendChild(elem);
    return undefined;
  }

  if (!itemConfig.id && (!itemConfig?.label || itemConfig.hide)) {
    return undefined;
  }

  renderButtonItem(itemConfig, location, stateChange, onClick, selectItemFn, elements);

  if ((!(itemConfig?.label || itemConfig.tabs) || itemConfig.hide) && elements[itemConfig.id]) {
    elements[itemConfig.id].style.display = NONE;
  }

  return undefined;
}

function buildInputItem(item: any, itemConfig: any): { elem: HTMLElement; input: HTMLInputElement } {
  const elem = document.createElement('p');
  // Spacing handled by container gap — no individual margin needed.
  elem.className = `control ${itemConfig.search ? 'has-icons-left has-icons-right' : ''}`;
  const input = document.createElement('input');
  input.className = 'input font-medium';
  input.setAttribute('type', 'text');
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('placeholder', item.placeholder || EMPTY_STRING);
  if (itemConfig.id) input.setAttribute('id', itemConfig.id);
  if (itemConfig.onKeyDown) input.addEventListener('keydown', (e) => itemConfig.onKeyDown(e, itemConfig));
  if (itemConfig.onChange) input.addEventListener('change', (e) => itemConfig.onChange(e, itemConfig));
  if (itemConfig.onKeyUp)
    input.addEventListener('keyup', (e) => {
      if (itemConfig.clearSearch && e.key === 'Escape') {
        e.stopPropagation();
        input.value = '';
        itemConfig.clearSearch();
      }
      itemConfig.onKeyUp(e, itemConfig);
    });
  if (itemConfig.class) input.classList.add(itemConfig.class);
  if (itemConfig.visible === false) elem.style.display = NONE;
  if (itemConfig.value) input.value = itemConfig.value;
  elem.appendChild(input);

  if (itemConfig.search) {
    appendSearchIcons(elem, input, itemConfig);
  }

  if (item.validator) {
    const help = document.createElement('p');
    help.className = 'help font-medium';
    elem.appendChild(help);
    input.addEventListener('input', (e) => validator(item, e, input, help, item.validator));
  }

  return { elem, input };
}

function appendSearchIcons(elem: HTMLElement, input: HTMLInputElement, itemConfig: any): void {
  const span = document.createElement('span');
  span.className = 'icon is-small is-left font-medium';
  span.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="16" height="16" fill="currentColor"><path d="M416 208c0 45.9-14.9 88.3-40 122.7L502.6 457.4c12.5 12.5 12.5 32.8 0 45.3s-32.8 12.5-45.3 0L330.7 376c-34.4 25.2-76.8 40-122.7 40C93.1 416 0 322.9 0 208S93.1 0 208 0S416 93.1 416 208zM208 352a144 144 0 1 0 0-288 144 144 0 1 0 0 288z"/></svg>`;
  elem.appendChild(span);

  if (isFunction(itemConfig.clearSearch)) {
    // A button, so the keyboard reaches it and a screen reader names it; `clearSearchLabel` localises the name.
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'icon is-small is-right font-medium chc-search-clear';
    clear.setAttribute('aria-label', itemConfig.clearSearchLabel ?? 'Clear search');
    clear.title = itemConfig.clearSearchLabel ?? 'Clear search';
    clear.style.pointerEvents = 'all';
    clear.style.cursor = 'pointer';
    clear.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="16" height="16" style="fill: var(--chc-text-muted)"><path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512zM175 175c9.4-9.4 24.6-9.4 33.9 0l47 47 47-47c9.4-9.4 24.6-9.4 33.9 0s9.4 24.6 0 33.9l-47 47 47 47c9.4 9.4 9.4 24.6 0 33.9s-24.6 9.4-33.9 0l-47-47-47 47c-9.4 9.4-24.6 9.4-33.9 0s-9.4-24.6 0-33.9l47-47-47-47c-9.4-9.4-9.4-24.6 0-33.9z"/></svg>`;
    clear.onclick = (e) => {
      e.stopPropagation();
      input.value = '';
      itemConfig.clearSearch();
      syncVisibility();
    };
    // Only show the clear icon when there's something to clear — matches
    // the schedule-page / matchUp-catalog / rounds-catalog behaviour and
    // keeps the field uncluttered when empty. Initial render is honored
    // via `itemConfig.value` on the input (line ~198), so syncing once
    // here covers the "restored filter on remount" case too.
    const syncVisibility = () => {
      clear.style.display = input.value ? '' : 'none';
    };
    input.addEventListener('input', syncVisibility);
    syncVisibility();
    elem.appendChild(clear);
  }
}

function renderButtonItem(
  itemConfig: any,
  location: HTMLElement,
  stateChange: any,
  onClick: (e: any, itemConfig: any) => void,
  selectItemFn: any,
  elements: Record<string, HTMLElement>
): void {
  if (itemConfig.options) {
    const elem = dropDownButton({ target: location, button: itemConfig, stateChange });
    if (itemConfig.visible === false) elem.style.display = NONE;
    if (itemConfig.id) elements[itemConfig.id] = elem;
  } else if (isObject(itemConfig.selection)) {
    renderSelectionItem(itemConfig, location, stateChange, selectItemFn, elements);
  } else if (itemConfig.tabs) {
    renderTabsItem(itemConfig, location, elements);
  } else {
    const elem = barButton(itemConfig);
    elem.onclick = (e) => onClick(e, itemConfig);
    if (itemConfig.id) elements[itemConfig.id] = elem;
    location?.appendChild(elem);
  }
}

function renderSelectionItem(
  itemConfig: any,
  location: HTMLElement,
  stateChange: any,
  selectItemFn: any,
  elements: Record<string, HTMLElement>
): void {
  const {
    selection: { options, actions },
    actionPlacement,
    threshold = 8,
    ...rest
  } = itemConfig;
  if (options?.length < threshold) {
    if (options.length) {
      if (actionPlacement === TOP) {
        options.unshift({ divider: true });
      } else {
        options.push({ divider: true });
      }
    }
    actions.forEach((action: any) => {
      const { label: text, ...attribs } = action;
      const option = { ...attribs, label: `<p style="font-weight: bold">${text}</p>` };
      if (actionPlacement === TOP) {
        options.unshift(option);
      } else {
        options.push(option);
      }
    });
    const buttonConfig = { ...rest, options };
    const elem = dropDownButton({ target: location, button: buttonConfig, stateChange });
    if (buttonConfig.visible === false) elem.style.display = NONE;
    if (buttonConfig.id) elements[itemConfig.id] = elem;
  } else {
    const elem = barButton(itemConfig);
    const selectFn = selectItemFn || selectItem;
    elem.onclick = (e) => {
      e.stopPropagation();
      selectFn({ title: itemConfig.selectionTitle || 'Select', options });
    };
    if (itemConfig.id) elements[itemConfig.id] = elem;
    location?.appendChild(elem);
  }
}

function renderTabsItem(itemConfig: any, location: HTMLElement, elements: Record<string, HTMLElement>): void {
  const elem = document.createElement('div');
  elem.className = 'tabs is-toggle is-toggle-rounded';
  const ul = document.createElement('ul');
  elem.appendChild(ul);
  itemConfig.tabs.forEach((tab: any) => {
    const li = document.createElement('li');
    if (tab.active) li.classList.add('is-active');
    const a = document.createElement('a');
    li.appendChild(a);
    a.onclick = (e) => {
      ul.querySelectorAll('li').forEach((li) => li.classList.remove('is-active'));
      li.classList.add('is-active');
      if (isFunction(tab.onClick)) tab.onClick(e, itemConfig);
    };
    const span = document.createElement('span');
    span.innerHTML = tab.label;
    a.appendChild(span);
    ul.appendChild(li);
  });
  if (itemConfig.id) elements[itemConfig.id] = elem;
  location.appendChild(elem);
}

function createControlElement(): { elements: Record<string, HTMLElement>; anchor: HTMLElement; header: HTMLElement } {
  const anchor = document.createElement('div');
  anchor.className = 'panel_container flexcol flexcenter';
  const header = document.createElement('div');
  header.className = 'panelHeader options_header';
  header.style.display = NONE;

  anchor.appendChild(header);

  const control = document.createElement('div');
  control.className = BUTTON_BAR;

  const elements: Record<string, HTMLElement> = {
    optionsOverlay: document.createElement('div'),
    optionsLeft: document.createElement('div'),
    optionsCenter: document.createElement('div'),
    optionsRight: document.createElement('div')
  };
  elements.optionsOverlay.className = 'options_overlay';
  elements.optionsCenter.className = 'options_center';
  elements.optionsRight.className = 'options_right';
  elements.optionsLeft.className = 'options_left';

  for (const element of Object.values(elements)) {
    control.appendChild(element);
  }
  anchor.appendChild(control);

  return { elements, anchor, header };
}
