/**
 * The acceptance line's panel (TOPOLOGY_FIT_MODE.md § levers, step 3): the event's MAIN entries in the host's ranking,
 * with a line between rows — above it accepted, below it alternates. The director moves the line by dragging it, by
 * the keyboard (it is a slider), or by choosing the last row to accept. Every move is a preview: the cards' gauges and
 * the ledger read the fit with the changes, and nothing is written until the host applies them.
 */
import { qualifyingBands, type QualifyingBand } from '../domain/qualifyingPaths';
import { ALTERNATE, statusAt } from '../domain/acceptanceLine';

import type { AcceptanceEntry, EntryChange, TopologyState } from '../types';

export interface AcceptanceOptions {
  stage?: string;
  below?: () => string;
  visible?: (state: TopologyState) => boolean;
  pool: () => AcceptanceEntry[];
  held: () => AcceptanceEntry[];
  cut: (state: TopologyState) => number;
  changes: (state: TopologyState) => EntryChange[];
  summary?: (state: TopologyState) => EntryChange[];
  setCut: (cut: number) => void;
  /** QUALIFYING: a dragged band divider resizes the card above it to `entrants` of its own. */
  setSlotEntrants?: (nodeId: string, entrants: number) => void;
  discard: () => void;
}

const STATUS_TEXT: Record<string, string> = { DIRECT_ACCEPTANCE: 'DA', ALTERNATE: 'ALT' };
const ARIA_LABEL = 'aria-label';

export function buildAcceptancePanel(options: AcceptanceOptions): {
  element: HTMLElement;
  update: (state: TopologyState) => void;
} {
  const element = document.createElement('div');
  element.className = 'tb-acceptance';
  element.dataset.stage = options.stage ?? 'MAIN';
  element.setAttribute('role', 'dialog');
  element.setAttribute(ARIA_LABEL, 'Acceptance line');

  const heading = document.createElement('div');
  heading.className = 'tb-acceptance-heading';
  const title = document.createElement('span');
  title.className = 'tb-acceptance-title';
  title.textContent = `Acceptance line · ${options.stage === 'QUALIFYING' ? 'Qualifying' : 'Main'}`;
  const held = document.createElement('span');
  held.className = 'tb-acceptance-held';
  heading.append(title, held);

  const list = document.createElement('div');
  list.className = 'tb-acceptance-list';

  const line = document.createElement('div');
  line.className = 'tb-acceptance-line';
  line.tabIndex = 0;
  line.setAttribute('role', 'slider');
  line.setAttribute(ARIA_LABEL, 'Acceptance line: entries above it are accepted');
  const lineLabel = document.createElement('span');
  lineLabel.className = 'tb-acceptance-line-label';
  line.appendChild(lineLabel);

  element.append(heading, list);

  let rows: HTMLElement[] = [];
  let dividers: HTMLElement[] = [];
  let slotsKey = '';
  let poolKey = '';
  let pool: AcceptanceEntry[] = [];
  let cut = 0;

  const buildRows = () => {
    rows = pool.map((entry, index) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'tb-acceptance-row';
      row.dataset.participantId = entry.participantId;
      row.title = `Accept down to ${entry.name}`;
      const rank = document.createElement('span');
      rank.className = 'tb-acceptance-rank';
      rank.textContent = String(index + 1);
      const name = document.createElement('span');
      name.className = 'tb-acceptance-name';
      name.textContent = entry.name;
      const label = document.createElement('span');
      label.className = 'tb-acceptance-rank-label';
      label.textContent = entry.rankLabel ?? '';
      const status = document.createElement('span');
      status.className = 'tb-acceptance-status';
      row.append(rank, name, label, status);
      // choosing a row accepts everyone down to it
      row.addEventListener('click', () => options.setCut(index + 1));
      return row;
    });
    slotsKey = '';
    list.replaceChildren(...rows, line);
  };

  /**
   * The QUALIFYING list's bands (CA, 2026-11-18): with more than one pool of qualifying entries, a divider before each
   * pool's first row names the card its entrants play and the path they take. The strongest band is first: it earns the
   * latest entry. Parallel cards share a pool: one band as long as their entrants together, named for all of them and
   * marked shared, since no row of it belongs to one card yet.
   */
  // a dragged divider: the card above it, and the row its band starts at. Tracked on the window: every move resizes the
  // card, the panel rebuilds its dividers, and the element under the pointer is replaced mid-drag
  let dragging: { nodeId: string; bandStart: number } | undefined;
  let focusedNodeId: string | undefined;

  const placeDividers = (slots: QualifyingBand[], heldCount: number) => {
    const slotKeys = slots.map((slot) =>
      [slot.slots.map(({ nodeId }) => nodeId).join('+'), slot.entrants, slot.label].join(':')
    );
    const key = [heldCount, ...slotKeys].join('|');
    if (key === slotsKey) return;
    slotsKey = key;
    focusedNodeId = dividers.find((divider) => divider === document.activeElement)?.dataset.aboveNodeId;
    dividers.forEach((divider) => divider.remove());
    dividers = [];
    // one band of one card needs no heading; a lone shared band still says whose entries these are
    if (slots.length < 2 && !slots.some((slot) => slot.slots.length > 1)) return;
    // held entries (wildcards, exemptions) are accepted ahead of every row: they fill the first band first
    let start = -heldCount;
    slots.forEach((slot, i) => {
      const divider = document.createElement('div');
      divider.className = 'tb-acceptance-slot';
      divider.dataset.nodeId = slot.slots[0].nodeId;
      const shared = slot.slots.length > 1;
      if (shared) divider.dataset.shared = 'true';
      divider.textContent = `${slot.structureName} \u00b7 ${slot.label} \u2192 R${slot.roundTarget} \u00b7 ${slot.entrants}${shared ? ' shared' : ''}`;
      const aboveBand = slots[i - 1];
      // a divider after the first moves the band above it: dragging it resizes that card (CA, 2026-11-18). A shared
      // band is several cards' entrants: its end does not say which card to resize, so it is not dragged
      const above = aboveBand?.slots.length === 1 ? aboveBand.slots[0] : undefined;
      if (above && options.setSlotEntrants) {
        const bandStart = start - above.entrants;
        divider.dataset.aboveNodeId = above.nodeId;
        divider.tabIndex = 0;
        divider.setAttribute('role', 'slider');
        divider.setAttribute(ARIA_LABEL, `${above.structureName}: its entrants end here`);
        divider.setAttribute('aria-valuenow', String(above.entrants));
        divider.setAttribute('aria-valuemin', '1');
        divider.addEventListener('pointerdown', (event) => {
          event.preventDefault();
          dragging = { nodeId: above.nodeId, bandStart };
          globalThis.addEventListener('pointermove', onDividerMove);
          globalThis.addEventListener('pointerup', onDividerUp);
          globalThis.addEventListener('pointercancel', onDividerUp);
        });
        divider.addEventListener('keydown', (event) => {
          const steps: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5 };
          if (!(event.key in steps)) return;
          event.preventDefault();
          options.setSlotEntrants!(above.nodeId, Math.max(1, above.entrants + steps[event.key]));
        });
      }
      list.insertBefore(divider, rows[Math.max(0, start)] ?? line);
      dividers.push(divider);
      start += slot.entrants;
    });
    dividers.find((divider) => focusedNodeId && divider.dataset.aboveNodeId === focusedNodeId)?.focus();
  };

  // a dragged divider ends the band above it at the rows whose middle is above the pointer
  const onDividerMove = (event: PointerEvent) => {
    if (!dragging) return;
    const entrants = Math.max(1, cutAt(event.clientY) - dragging.bandStart);
    options.setSlotEntrants?.(dragging.nodeId, entrants);
  };
  const onDividerUp = () => {
    dragging = undefined;
    globalThis.removeEventListener('pointermove', onDividerMove);
    globalThis.removeEventListener('pointerup', onDividerUp);
    globalThis.removeEventListener('pointercancel', onDividerUp);
  };

  // the line sits on the boundary between the last accepted row and the first alternate
  const placeLine = () => {
    const top =
      cut < rows.length ? rows[cut].offsetTop : (rows.at(-1)?.offsetTop ?? 0) + (rows.at(-1)?.offsetHeight ?? 0);
    line.style.top = `${top}px`;
    const waiting = pool.length - cut;
    const below = options.below?.() === 'qualifying' ? 'below main line' : `alternate${waiting === 1 ? '' : 's'}`;
    lineLabel.textContent = `${cut} accepted · ${waiting} ${below}`;
    line.setAttribute('aria-valuenow', String(cut));
    line.setAttribute('aria-valuemax', String(pool.length));
    line.setAttribute('aria-valuemin', '0');
    line.setAttribute('aria-valuetext', lineLabel.textContent);
    // keep the line in view as it moves, unless the director is dragging it (the pointer is already there)
    if (line.dataset.dragging === 'true') return;
    const margin = 32;
    if (top < list.scrollTop + margin) list.scrollTop = Math.max(top - margin, 0);
    else if (top > list.scrollTop + list.clientHeight - margin) list.scrollTop = top - list.clientHeight + margin;
  };

  // dragging: the cut is the number of rows whose middle is above the pointer
  const cutAt = (clientY: number) => {
    const y = clientY - list.getBoundingClientRect().top + list.scrollTop;
    return rows.filter((row) => row.offsetTop + row.offsetHeight / 2 < y).length;
  };
  line.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    line.setPointerCapture?.(event.pointerId);
    line.dataset.dragging = 'true';
  });
  line.addEventListener('pointermove', (event) => {
    if (line.dataset.dragging !== 'true') return;
    const next = cutAt(event.clientY);
    if (next !== cut) options.setCut(next);
  });
  const endDrag = (event: PointerEvent) => {
    line.dataset.dragging = 'false';
    line.releasePointerCapture?.(event.pointerId);
  };
  line.addEventListener('pointerup', endDrag);
  line.addEventListener('pointercancel', endDrag);

  line.addEventListener('keydown', (event) => {
    const steps: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5 };
    let next: number | undefined;
    if (event.key in steps) next = cut + steps[event.key];
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = pool.length;
    if (next === undefined) return;
    event.preventDefault();
    options.setCut(next);
  });

  function update(state: TopologyState): void {
    pool = options.pool();
    const key = pool.map(({ participantId }) => participantId).join(',');
    if (key !== poolKey) {
      poolKey = key;
      buildRows();
    }
    if (options.stage === 'QUALIFYING') placeDividers(qualifyingBands(state), options.held().length);
    cut = options.cut(state);
    const changes = new Map(options.changes(state).map((change) => [change.participantId, change]));
    const changed = new Set(changes.keys());
    rows.forEach((row, index) => {
      const status = statusAt(pool, index, cut);
      const statusText = STATUS_TEXT[status] ?? status;
      row.dataset.status = status === ALTERNATE ? 'alternate' : 'accepted';
      row.dataset.changed = String(changed.has(pool[index].participantId));
      const badge = row.lastElementChild as HTMLElement;
      const change = changes.get(pool[index].participantId);
      const fromStage = change?.fromStage ?? 'MAIN';
      const toStage = change?.toStage ?? fromStage;
      badge.textContent =
        change && fromStage !== toStage
          ? `${fromStage === 'QUALIFYING' ? 'Q' : 'MAIN'} → ${toStage === 'QUALIFYING' ? 'Q' : toStage}`
          : change
            ? `${STATUS_TEXT[change.from] ?? change.from} → ${STATUS_TEXT[change.to] ?? change.to}`
            : statusText;
    });
    const demoted = new Set(
      options
        .changes(state)
        .filter(
          (change) =>
            change.to === ALTERNATE || (change.toStage ?? change.fromStage ?? 'MAIN') !== (options.stage ?? 'MAIN')
        )
        .map((change) => change.participantId)
    );
    const heldCount = options.held().filter((entry) => !demoted.has(entry.participantId)).length;
    held.textContent = heldCount ? `${heldCount} held above the line (wildcards, exemptions)` : '';
    // the line is placed once the rows are laid out
    requestAnimationFrame(placeLine);
    placeLine();
  }

  return { element, update };
}
