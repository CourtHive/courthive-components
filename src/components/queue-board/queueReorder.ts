/**
 * Queue board — move up and move down (pure, DOM-free).
 *
 * The same change the catalog's drag and Alt+Arrow make (`attachCatalogReorder`): a move within one time block,
 * reported as a `CatalogReorderChange` for the app to write as `timeOrder`. The block is resolved from the full
 * Waiting column (`catalogTimeBlock`), so matchUps a filter hides keep their places, and the move is read against the order the
 * cards are shown in.
 */
import { catalogTimeBlock, reorderCatalogTimeBlock } from '../schedule-page/domain/catalogReorder';

// constants and types
import type { CatalogMatchUpItem, CatalogReorderChange } from '../schedule-page/types';

export type QueueMoveDirection = 'up' | 'down';

/**
 * The change moving `matchUpId` one place up or down within its time block makes, or undefined when there is none:
 * no time, not in Waiting, already at that edge of its block.
 *
 * `shown` is the block's cards as the board shows them, in order; it defaults to the catalog's own order.
 */
export function queueMoveChange(params: {
  waiting: CatalogMatchUpItem[];
  matchUpId: string;
  direction: QueueMoveDirection;
  shown?: string[];
}): CatalogReorderChange | undefined {
  const { waiting, matchUpId, direction } = params;
  const item = waiting.find((candidate) => candidate.matchUpId === matchUpId);
  if (!item?.scheduledTime) return undefined;

  const block = catalogTimeBlock(waiting, item.scheduledTime);
  const inBlock = new Set(block.map((candidate) => candidate.matchUpId));
  const order = (params.shown ?? block.map((candidate) => candidate.matchUpId)).filter((id) => inBlock.has(id));
  const index = order.indexOf(matchUpId);
  if (index < 0) return undefined;

  const anchorMatchUpId = order[direction === 'up' ? index - 1 : index + 1];
  if (!anchorMatchUpId) return undefined;
  const edge = direction === 'up' ? 'before' : 'after';
  return reorderCatalogTimeBlock(block, { matchUpId, anchorMatchUpId, edge }, order);
}
