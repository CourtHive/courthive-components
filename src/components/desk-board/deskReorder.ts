/**
 * Desk board — move up and move down (pure, DOM-free).
 *
 * The same change the catalog's drag and Alt+Arrow make (`attachCatalogReorder`): a move within one time block,
 * reported as a `CatalogReorderChange` for the app to write as `timeOrder`. The block is resolved from the full Queue
 * (`catalogTimeBlock`), so matchUps a filter hides keep their places, and the move is read against the order the
 * cards are shown in.
 */
import { catalogTimeBlock, reorderCatalogTimeBlock } from '../schedule-page/domain/catalogReorder';

// constants and types
import type { CatalogMatchUpItem, CatalogReorderChange } from '../schedule-page/types';

export type DeskMoveDirection = 'up' | 'down';

/**
 * The change moving `matchUpId` one place up or down within its time block makes, or undefined when there is none:
 * no time, not in the Queue, already at that edge of its block.
 *
 * `shown` is the block's cards as the board shows them, in order; it defaults to the catalog's own order.
 */
export function deskMoveChange(params: {
  queue: CatalogMatchUpItem[];
  matchUpId: string;
  direction: DeskMoveDirection;
  shown?: string[];
}): CatalogReorderChange | undefined {
  const { queue, matchUpId, direction } = params;
  const item = queue.find((candidate) => candidate.matchUpId === matchUpId);
  if (!item?.scheduledTime) return undefined;

  const block = catalogTimeBlock(queue, item.scheduledTime);
  const inBlock = new Set(block.map((candidate) => candidate.matchUpId));
  const order = (params.shown ?? block.map((candidate) => candidate.matchUpId)).filter((id) => inBlock.has(id));
  const index = order.indexOf(matchUpId);
  if (index < 0) return undefined;

  const anchorMatchUpId = order[direction === 'up' ? index - 1 : index + 1];
  if (!anchorMatchUpId) return undefined;
  const edge = direction === 'up' ? 'before' : 'after';
  return reorderCatalogTimeBlock(block, { matchUpId, anchorMatchUpId, edge }, order);
}
