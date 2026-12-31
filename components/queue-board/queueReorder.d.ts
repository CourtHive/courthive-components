import { CatalogMatchUpItem, CatalogReorderChange } from '../schedule-page/types';
export type QueueMoveDirection = 'up' | 'down';
/**
 * The change moving `matchUpId` one place up or down within its time block makes, or undefined when there is none:
 * no time, not in Waiting, already at that edge of its block.
 *
 * `shown` is the block's cards as the board shows them, in order; it defaults to the catalog's own order.
 */
export declare function queueMoveChange(params: {
    waiting: CatalogMatchUpItem[];
    matchUpId: string;
    direction: QueueMoveDirection;
    shown?: string[];
}): CatalogReorderChange | undefined;
