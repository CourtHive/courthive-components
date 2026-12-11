import { SchedulePageDragPayload } from '../types';
export declare const DRAG_PAYLOAD_MIME = "application/json";
/**
 * Where a catalog card carries its payload for a reorder within its time group, as well as (for a card
 * that can be placed) under `DRAG_PAYLOAD_MIME`. Its own type because a card that is already on a court
 * can be reordered but must not become droppable on the grid, which reads only `DRAG_PAYLOAD_MIME`.
 */
export declare const CATALOG_REORDER_MIME = "application/x-courthive-catalog-reorder";
/** The matchUp payload `raw` carries, or `undefined` when it is not one. Never throws. */
export declare function parseDragPayload(raw: string | undefined | null): SchedulePageDragPayload | undefined;
