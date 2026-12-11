/**
 * Schedule Page — reading a matchUp drag payload off a drop.
 *
 * A card's `dragstart` writes `{ type, matchUp }` as JSON under `application/json`. A drop target
 * reads it back with `parseDragPayload(event.dataTransfer.getData('application/json'))`. Anything
 * else that lands on the target — a text selection, a file, a payload from another component — is
 * not a matchUp move and is ignored.
 */
import type { SchedulePageDragPayload } from '../types';

export const DRAG_PAYLOAD_MIME = 'application/json';

/**
 * Where a catalog card carries its payload for a reorder within its time group, as well as (for a card
 * that can be placed) under `DRAG_PAYLOAD_MIME`. Its own type because a card that is already on a court
 * can be reordered but must not become droppable on the grid, which reads only `DRAG_PAYLOAD_MIME`.
 */
export const CATALOG_REORDER_MIME = 'application/x-courthive-catalog-reorder';

/** The matchUp payload `raw` carries, or `undefined` when it is not one. Never throws. */
export function parseDragPayload(raw: string | undefined | null): SchedulePageDragPayload | undefined {
  if (!raw) return undefined;
  let payload: any;
  try {
    payload = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (payload?.type !== 'CATALOG_MATCHUP' && payload?.type !== 'GRID_MATCHUP') return undefined;
  return payload as SchedulePageDragPayload;
}
