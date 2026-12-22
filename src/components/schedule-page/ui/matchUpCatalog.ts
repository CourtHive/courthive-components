/**
 * MatchUp Catalog — Right panel: searchable/groupable matchUp list with drag.
 *
 * Stateless factory pattern: { element, update }.
 * Follows the roundCatalog pattern from scheduling-profile.
 *
 * Dropping any matchUp (from grid or catalog) onto this panel returns it
 * to the catalog (unschedules it).
 */

import { wrapSearchWithClear, syncClearVisibility } from '../../../helpers/searchClearButton';
import { DRAG_PAYLOAD_MIME, parseDragPayload } from '../domain/dragPayload';
import { clearRelatedHighlight } from './matchUpHighlight';
import { attachCatalogReorder } from './catalogReorder';
import { buildMatchUpCard } from './matchUpCard';
import type {
  CatalogReorderChange,
  SchedulePageState,
  UIPanel,
  MatchUpCatalogGroupBy,
  CatalogMatchUpItem,
  CatalogFilters
} from '../types';
import {
  catalogCardInputs,
  catalogRenderGroups,
  computeBaseRoundByEvent,
  isCompletedStatus,
  sameCatalogCardInputs
} from '../domain/matchUpCatalogProjections';
import {
  spPanelStyle,
  spPanelHeaderStyle,
  spPanelTitleStyle,
  spPanelMetaStyle,
  spCatalogToolbarStyle,
  spInputStyle,
  spSelectStyle,
  spCatalogStyle,
  spGroupStyle,
  spGroupHeaderStyle,
  spGroupBodyStyle,
  spGroupChevronStyle
} from './styles';

import tippy, { Instance } from 'tippy.js';

const ARIA_LABEL = 'aria-label';

export interface MatchUpCatalogCallbacks {
  onSearchChange: (query: string) => void;
  onGroupByChange: (mode: MatchUpCatalogGroupBy) => void;
  onFilterChange: (filters: CatalogFilters) => void;
  onShowCompletedChange: (show: boolean) => void;
  onShowScheduledChange?: (show: boolean) => void;
  onMatchUpSelected?: (matchUp: CatalogMatchUpItem) => void;
  onDropRemove?: (matchUpId: string) => void;
  /** Forwarded to every card as `MatchUpCardOptions.renderExtra`. See that contract. */
  renderCardExtra?: (matchUp: CatalogMatchUpItem) => HTMLElement | null;
  /** Forwarded to every card as `MatchUpCardOptions.relatedMatchUpIds`. See that contract. */
  relatedMatchUpIds?: (matchUp: CatalogMatchUpItem) => string[];
  /** A group header was clicked. The collapsed set is store state (`catalogCollapsedGroups`). */
  onToggleGroupCollapsed?: (groupKey: string) => void;
  /** Opt in to reordering within a time group while grouped by time. See `SchedulePageConfig.onCatalogReorder`. */
  onReorder?: (change: CatalogReorderChange) => void;
}

/** Extract unique sorted values for a field from the catalog. */
function uniqueValues(catalog: CatalogMatchUpItem[], fn: (m: CatalogMatchUpItem) => string | undefined): string[] {
  const set = new Set<string>();
  for (const m of catalog) {
    const v = fn(m);
    if (v) set.add(v);
  }
  return [...set].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

export function buildMatchUpCatalog(callbacks: MatchUpCatalogCallbacks): UIPanel<SchedulePageState> {
  const root = document.createElement('div');
  root.className = spPanelStyle();
  // Stable identity for consumers that reach into a mounted layout — the
  // catalog and the inspector share `spPanelStyle()` and cannot otherwise be
  // told apart without relying on sibling order.
  root.dataset.panel = 'catalog';

  const CATALOG_DROP_OVER = 'spl-catalog-drop-over';
  const FILTERING_CLASS = 'is-filtering';
  let lastState: SchedulePageState | null = null;
  // What the cards were last built from (see `catalogCardInputs`); null forces the next build.
  let builtFrom: unknown[] | null = null;
  let filterTip: Instance | undefined;
  let currentFilters: CatalogFilters = {};

  // ── Entire panel is a drop target for returning matchUps ──

  root.addEventListener('dragover', (e) => {
    // A reorder drag is not a return: dropped outside its own group, it is refused.
    if (reorder?.dragging()) return;
    e.preventDefault();
    root.classList.add(CATALOG_DROP_OVER);
    e.dataTransfer.dropEffect = 'move';
  });
  root.addEventListener('dragleave', (e) => {
    // Only remove highlight when leaving the panel itself, not child elements
    if (!root.contains(e.relatedTarget as Node)) {
      root.classList.remove(CATALOG_DROP_OVER);
    }
  });
  root.addEventListener('drop', (e) => {
    root.classList.remove(CATALOG_DROP_OVER);
    if (reorder?.dragging()) return;
    e.preventDefault();
    if (!callbacks.onDropRemove) return;

    const payload = parseDragPayload(e.dataTransfer?.getData(DRAG_PAYLOAD_MIME));
    if (payload) callbacks.onDropRemove(payload.matchUp.matchUpId);
  });

  // Header
  const header = document.createElement('div');
  header.className = spPanelHeaderStyle();
  const titleRow = document.createElement('div');
  titleRow.className = 'spl-catalog-title-row';
  const title = document.createElement('div');
  title.className = spPanelTitleStyle();
  title.textContent = 'MatchUp Catalog';

  const filterBtn = document.createElement('button');
  filterBtn.className = 'spl-catalog-filter-btn';
  filterBtn.type = 'button';
  filterBtn.title = 'Filter matchUps';
  filterBtn.setAttribute('aria-label', 'Filter matchUps');
  filterBtn.innerHTML =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>';

  titleRow.appendChild(title);
  titleRow.appendChild(filterBtn);

  const meta = document.createElement('div');
  meta.className = spPanelMetaStyle();
  header.appendChild(titleRow);
  header.appendChild(meta);
  root.appendChild(header);

  // Toolbar (search + group-by) — always visible
  const toolbar = document.createElement('div');
  toolbar.className = spCatalogToolbarStyle();

  const searchInput = document.createElement('input');
  searchInput.type = 'text';
  searchInput.placeholder = 'Search matchUps...';
  searchInput.className = spInputStyle();
  searchInput.addEventListener('input', () => callbacks.onSearchChange(searchInput.value));

  const searchWrap = wrapSearchWithClear(searchInput, () => {
    searchInput.value = '';
    callbacks.onSearchChange('');
    searchInput.focus();
  });

  const groupSelect = document.createElement('select');
  groupSelect.className = spSelectStyle();
  for (const [val, label] of [
    ['event', 'By Event'],
    ['draw', 'By Draw'],
    ['round', 'By Round'],
    ['structure', 'By Structure'],
    ['time', 'By Time'],
    ['status', 'By Status']
  ] as const) {
    const opt = document.createElement('option');
    opt.value = val;
    opt.textContent = label;
    groupSelect.appendChild(opt);
  }
  groupSelect.addEventListener('change', () => callbacks.onGroupByChange(groupSelect.value as MatchUpCatalogGroupBy));

  toolbar.appendChild(searchWrap);
  toolbar.appendChild(groupSelect);
  searchInput.setAttribute(ARIA_LABEL, 'Search matchUps');
  groupSelect.setAttribute(ARIA_LABEL, 'Group matchUps');
  for (const [label, direction] of [
    ['Previous cards', -1],
    ['Next cards', 1]
  ] as const) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'spl-catalog-scroll';
    button.textContent = direction < 0 ? '◀' : '▶';
    button.setAttribute(ARIA_LABEL, label);
    button.addEventListener('click', () =>
      body.scrollBy({ left: direction * Math.max(280, body.clientWidth * 0.8), behavior: 'smooth' })
    );
    toolbar.appendChild(button);
  }
  root.appendChild(toolbar);

  // ── Filter Popover ──

  function destroyFilterTip(): void {
    if (filterTip) {
      filterTip.destroy();
      filterTip = undefined;
    }
  }

  function isAnyFilterActive(): boolean {
    return !!(
      currentFilters.eventType ||
      currentFilters.eventName ||
      currentFilters.drawName ||
      currentFilters.gender ||
      currentFilters.roundName
    );
  }

  function updateFilterBadge(): void {
    filterBtn.classList.toggle('active', isAnyFilterActive());
  }

  function buildFilterPopoverContent(): HTMLElement {
    const catalog = lastState?.matchUpCatalog ?? [];
    const container = document.createElement('div');
    container.className = 'spl-filter-popover';

    // Header: Clear All + Close
    const popoverHeader = document.createElement('div');
    popoverHeader.className = 'spl-filter-header';

    const clearAll = document.createElement('button');
    clearAll.className = 'spl-filter-clear-btn';
    clearAll.textContent = 'Clear All';
    clearAll.addEventListener('click', (ev) => {
      ev.stopPropagation();
      currentFilters = {};
      callbacks.onFilterChange(currentFilters);
      updateFilterBadge();
      // Reset all selects in the popover + clear the active-filter highlight
      // on both the select and its preceding label so the user gets a single
      // unambiguous "everything is cleared" snapshot.
      for (const sel of container.querySelectorAll<HTMLSelectElement>('select')) {
        sel.value = '';
        sel.classList.remove(FILTERING_CLASS);
        const lbl = sel.previousElementSibling;
        if (lbl?.classList.contains('spl-filter-label')) lbl.classList.remove(FILTERING_CLASS);
      }
    });
    popoverHeader.appendChild(clearAll);

    const closeBtn = document.createElement('button');
    closeBtn.className = 'spl-filter-close-btn';
    closeBtn.textContent = '\u00D7';
    closeBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      destroyFilterTip();
    });
    popoverHeader.appendChild(closeBtn);

    container.appendChild(popoverHeader);

    // Build filter sections
    const sections: Array<{ label: string; key: keyof CatalogFilters; values: string[] }> = [
      { label: 'All Event Types', key: 'eventType', values: uniqueValues(catalog, (m) => m.matchUpType) },
      { label: 'All Events', key: 'eventName', values: uniqueValues(catalog, (m) => m.eventName) },
      { label: 'All Flights', key: 'drawName', values: uniqueValues(catalog, (m) => m.drawName) },
      { label: 'All Genders', key: 'gender', values: uniqueValues(catalog, (m) => m.gender) },
      { label: 'All Rounds', key: 'roundName', values: uniqueValues(catalog, (m) => m.roundName) }
    ];

    for (const section of sections) {
      if (section.values.length < 2) continue;

      const label = document.createElement('label');
      label.className = 'spl-filter-label';
      label.textContent = section.label;
      container.appendChild(label);

      const select = document.createElement('select');
      select.className = 'spl-filter-select';

      // "All" option (empty value = no filter)
      const allOpt = document.createElement('option');
      allOpt.value = '';
      allOpt.textContent = section.label;
      select.appendChild(allOpt);

      for (const val of section.values) {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = val;
        select.appendChild(opt);
      }

      // Set current filter value
      select.value = currentFilters[section.key] ?? '';

      // Highlight the select + its label when an actual value (not "All") is
      // chosen. Without this it's hard to spot which dropdown is causing the
      // filter button to pulse, especially when 4+ dropdowns are visible.
      const syncFilteringHighlight = () => {
        const filtering = select.value !== '';
        select.classList.toggle(FILTERING_CLASS, filtering);
        label.classList.toggle(FILTERING_CLASS, filtering);
      };
      syncFilteringHighlight();

      select.addEventListener('change', () => {
        currentFilters = { ...currentFilters, [section.key]: select.value || undefined };
        callbacks.onFilterChange(currentFilters);
        updateFilterBadge();
        syncFilteringHighlight();
      });

      container.appendChild(select);
    }

    // "Show scheduled" toggle
    const scheduledToggleRow = document.createElement('label');
    scheduledToggleRow.className = 'spl-filter-toggle';

    const scheduledCheckbox = document.createElement('input');
    scheduledCheckbox.type = 'checkbox';
    scheduledCheckbox.checked = lastState?.showScheduled ?? false;
    scheduledCheckbox.addEventListener('change', () => {
      callbacks.onShowScheduledChange?.(scheduledCheckbox.checked);
    });
    scheduledToggleRow.appendChild(scheduledCheckbox);
    scheduledToggleRow.appendChild(document.createTextNode(' Show assigned'));
    container.appendChild(scheduledToggleRow);

    // "Show completed" toggle
    const toggleRow = document.createElement('label');
    toggleRow.className = 'spl-filter-toggle';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = lastState?.showCompleted ?? false;
    checkbox.addEventListener('change', () => {
      callbacks.onShowCompletedChange(checkbox.checked);
    });
    toggleRow.appendChild(checkbox);
    toggleRow.appendChild(document.createTextNode(' Show completed'));
    container.appendChild(toggleRow);

    return container;
  }

  // A second click on the filter button closes the popover. tippy hides an open popover on the press that
  // begins a click (its document mousedown listener, in the capture phase), so by the time `click` runs the
  // popover is already closing and cannot be asked whether it was open. `pointerdown` is dispatched before
  // any `mousedown`, so it records the answer first. A keyboard click (Enter or Space, `detail === 0`) has
  // no press and tippy hides nothing before it, so it reads the popover's state at the click.
  let openAtPress = false;
  filterBtn.addEventListener('pointerdown', () => {
    openAtPress = !!filterTip?.state.isVisible;
  });

  filterBtn.addEventListener('click', (event: MouseEvent) => {
    const reclick = event.detail === 0 ? !!filterTip?.state.isVisible : openAtPress;
    openAtPress = false;
    destroyFilterTip();
    if (reclick) return;

    filterTip = tippy(filterBtn, {
      content: buildFilterPopoverContent(),
      placement: root.closest('[data-catalog-placement="bottom"]') ? 'top-start' : 'bottom-start',
      interactive: true,
      trigger: 'manual',
      appendTo: () => document.body,
      onClickOutside: () => destroyFilterTip(),
      theme: ''
    });
    filterTip.show();
  });

  // Body (scrollable catalog content)
  const body = document.createElement('div');
  body.className = spCatalogStyle();
  root.appendChild(body);

  const onReorder = callbacks.onReorder;
  const reorder = onReorder
    ? attachCatalogReorder(body, { catalog: () => lastState?.matchUpCatalog ?? [], onReorder })
    : undefined;

  function markSelection(selectedId: string | undefined): void {
    for (const card of body.querySelectorAll<HTMLElement>('[data-match-up-id]')) {
      card.classList.toggle('selected', card.dataset.matchUpId === selectedId);
    }
  }

  function update(state: SchedulePageState): void {
    lastState = state;
    currentFilters = state.catalogFilters ?? {};
    updateFilterBadge();

    const inputs = catalogCardInputs(state);
    if (sameCatalogCardInputs(builtFrom, inputs)) {
      markSelection(state.selectedMatchUp?.matchUpId);
      return;
    }
    builtFrom = inputs;

    // Compute baseRoundByEvent off the FULL catalog (not the filtered set) so
    // the round-emphasis on each card answers "which round of this event
    // should be scheduled next overall," not "which round shows up first
    // under the current search / filter view." A search for one player can
    // dramatically reduce the visible set, but the operator's underlying
    // scheduling priority hasn't changed.
    const baseRoundByEvent = computeBaseRoundByEvent(state.matchUpCatalog);

    // The same derivation the store collapses from, so "collapse all" collapses exactly these groups.
    const groups = catalogRenderGroups(state);

    const unscheduledCount = groups.flatMap((group) => group.items).filter((m) => !m.isScheduled).length;
    meta.textContent = `${unscheduledCount} unscheduled`;

    // Sync controls
    if (searchInput.value !== state.catalogSearchQuery) {
      searchInput.value = state.catalogSearchQuery;
      syncClearVisibility(searchWrap);
    }
    if (groupSelect.value !== state.catalogGroupBy) {
      groupSelect.value = state.catalogGroupBy;
    }

    // Any card the pointer was over is about to be destroyed without firing a
    // `mouseleave`, which would strand its highlight on the grid.
    clearRelatedHighlight();
    reorder?.reset();
    body.innerHTML = '';
    // Reordering is within a time block, so it exists only while the catalog is grouped by time.
    const reorderable = state.catalogGroupBy === 'time' ? reorder : undefined;

    for (const { groupKey: gk, items, collapsed: isCollapsed, cards, gender } of groups) {
      const group = document.createElement('div');
      group.className = spGroupStyle();

      // Group header with chevron
      const gh = document.createElement('button');
      gh.type = 'button';
      gh.setAttribute('aria-expanded', String(!isCollapsed));
      gh.className = spGroupHeaderStyle();

      const chevron = document.createElement('span');
      chevron.className = spGroupChevronStyle();
      chevron.textContent = isCollapsed ? '\u25B6' : '\u25BC';

      const ghLabel = document.createElement('span');
      ghLabel.className = 'sp-group-label';
      if (gender) gh.dataset.gender = gender;
      ghLabel.textContent = `${gk} (${items.length})`;

      gh.appendChild(chevron);
      gh.appendChild(ghLabel);

      gh.addEventListener('click', () => callbacks.onToggleGroupCollapsed?.(gk));

      const gb = document.createElement('div');
      gb.className = spGroupBodyStyle();
      if (isCollapsed) gb.style.display = 'none';

      // A collapsed group's cards are not built; expanding it rebuilds.
      for (const item of cards) {
        // Round-offset only attached when this event has an eligible base
        // round (i.e. at least one unscheduled, non-completed item exists).
        // Skip for scheduled / completed items — their card class already
        // marks them visually distinct and a round-priority tier on top of
        // that would compete with the scheduled-state styling.
        const base = baseRoundByEvent.get(item.eventId);
        const roundOffset =
          base !== undefined && !item.isScheduled && !isCompletedStatus(item.matchUpStatus)
            ? Math.max(0, item.roundNumber - base)
            : undefined;
        const card = buildMatchUpCard(
          item,
          { onClick: (m) => callbacks.onMatchUpSelected?.(m) },
          { roundOffset, renderExtra: callbacks.renderCardExtra, relatedMatchUpIds: callbacks.relatedMatchUpIds }
        );

        card.dataset.matchUpId = item.matchUpId;
        // A real time group only: "Unscheduled" has no block to order.
        if (item.scheduledTime) reorderable?.enable(card, item);
        if (state.selectedMatchUp?.matchUpId === item.matchUpId) {
          card.classList.add('selected');
        }

        gb.appendChild(card);
      }

      group.appendChild(gh);
      group.appendChild(gb);
      body.appendChild(group);
    }
    reorder?.restoreFocus();
  }

  function destroy(): void {
    destroyFilterTip();
    reorder?.destroy();
  }

  return { element: root, update, destroy };
}
