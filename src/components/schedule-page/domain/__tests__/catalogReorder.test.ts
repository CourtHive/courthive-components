import { catalogTimeBlock, reorderCatalogTimeBlock } from '../catalogReorder';
import { describe, expect, it } from 'vitest';

// constants and types
import type { CatalogMatchUpItem } from '../../types';

const NINE = '09:00';

function item(matchUpId: string, timeOrder?: number, overrides: Partial<CatalogMatchUpItem> = {}): CatalogMatchUpItem {
  return {
    matchUpId,
    eventId: 'e',
    eventName: 'Event',
    drawId: 'd',
    structureId: 's',
    roundNumber: 1,
    isScheduled: true,
    scheduledTime: NINE,
    sides: [{ participantId: `${matchUpId}-1` }, { participantId: `${matchUpId}-2` }],
    timeOrder,
    ...overrides
  };
}

describe('catalogTimeBlock', () => {
  it('collects one time block from the full catalog, in the order the time grouping shows it', () => {
    const catalog = [
      item('b', 1),
      item('other', 0, { scheduledTime: '10:00' }),
      item('loose'),
      item('a', 0),
      item('unscheduled', undefined, { scheduledTime: undefined, isScheduled: false })
    ];
    expect(catalogTimeBlock(catalog, NINE).map((i) => i.matchUpId)).toEqual(['a', 'b', 'loose']);
  });

  it('is empty for no time', () => {
    expect(catalogTimeBlock([item('a', 0)], '')).toEqual([]);
  });
});

describe('reorderCatalogTimeBlock', () => {
  const numbered = [item('a', 0), item('b', 1), item('c', 2), item('d', 3)];

  it('moves before an anchor and reports only the timeOrders that change', () => {
    const change = reorderCatalogTimeBlock(numbered, { matchUpId: 'c', anchorMatchUpId: 'a', edge: 'before' });
    expect(change).toEqual({
      scheduledTime: NINE,
      order: ['c', 'a', 'b', 'd'],
      timeOrders: [
        { matchUpId: 'c', timeOrder: 0 },
        { matchUpId: 'a', timeOrder: 1 },
        { matchUpId: 'b', timeOrder: 2 }
      ]
    });
  });

  it('moves after an anchor, including to the end of the block', () => {
    const change = reorderCatalogTimeBlock(numbered, { matchUpId: 'b', anchorMatchUpId: 'd', edge: 'after' });
    expect(change?.order).toEqual(['a', 'c', 'd', 'b']);
    expect(change?.timeOrders).toEqual([
      { matchUpId: 'c', timeOrder: 1 },
      { matchUpId: 'd', timeOrder: 2 },
      { matchUpId: 'b', timeOrder: 3 }
    ]);
  });

  it('numbers a block that was never ordered in full on its first move', () => {
    const block = [item('x'), item('y'), item('z')];
    const change = reorderCatalogTimeBlock(block, { matchUpId: 'z', anchorMatchUpId: 'y', edge: 'before' });
    expect(change?.order).toEqual(['x', 'z', 'y']);
    expect(change?.timeOrders).toEqual([
      { matchUpId: 'x', timeOrder: 0 },
      { matchUpId: 'z', timeOrder: 1 },
      { matchUpId: 'y', timeOrder: 2 }
    ]);
  });

  it('renumbers away gaps and duplicates in the values it is given', () => {
    const block = [item('a', 5), item('b', 5), item('c', 9)];
    const change = reorderCatalogTimeBlock(block, { matchUpId: 'a', anchorMatchUpId: 'b', edge: 'after' });
    expect(change?.order).toEqual(['b', 'a', 'c']);
    expect(change?.timeOrders).toEqual([
      { matchUpId: 'b', timeOrder: 0 },
      { matchUpId: 'a', timeOrder: 1 },
      { matchUpId: 'c', timeOrder: 2 }
    ]);
  });

  it('reports nothing for a move that leaves the order as it was', () => {
    // Even in a block with no timeOrders, which a write would otherwise freeze.
    const block = [item('x'), item('y')];
    expect(reorderCatalogTimeBlock(block, { matchUpId: 'y', anchorMatchUpId: 'x', edge: 'after' })).toBeUndefined();
    expect(reorderCatalogTimeBlock(numbered, { matchUpId: 'b', anchorMatchUpId: 'c', edge: 'before' })).toBeUndefined();
    expect(reorderCatalogTimeBlock(numbered, { matchUpId: 'b', anchorMatchUpId: 'b', edge: 'after' })).toBeUndefined();
  });

  it('refuses a matchUp or anchor outside the block, and a block that spans two times', () => {
    expect(
      reorderCatalogTimeBlock(numbered, { matchUpId: 'zz', anchorMatchUpId: 'a', edge: 'before' })
    ).toBeUndefined();
    expect(
      reorderCatalogTimeBlock(numbered, { matchUpId: 'a', anchorMatchUpId: 'zz', edge: 'before' })
    ).toBeUndefined();
    const mixed = [item('a', 0), item('b', 1, { scheduledTime: '10:00' })];
    expect(reorderCatalogTimeBlock(mixed, { matchUpId: 'b', anchorMatchUpId: 'a', edge: 'before' })).toBeUndefined();
    const untimed = [
      item('a', undefined, { scheduledTime: undefined }),
      item('b', undefined, { scheduledTime: undefined })
    ];
    expect(reorderCatalogTimeBlock(untimed, { matchUpId: 'b', anchorMatchUpId: 'a', edge: 'before' })).toBeUndefined();
    expect(reorderCatalogTimeBlock([], { matchUpId: 'b', anchorMatchUpId: 'a', edge: 'before' })).toBeUndefined();
  });

  it('keeps matchUps the catalog hides in place relative to each other', () => {
    // The operator sees a, c (b is filtered out) and drags c before a; b keeps its place after a.
    const block = catalogTimeBlock([item('a', 0), item('b', 1), item('c', 2)], NINE);
    const change = reorderCatalogTimeBlock(block, { matchUpId: 'c', anchorMatchUpId: 'a', edge: 'before' });
    expect(change?.order).toEqual(['c', 'a', 'b']);
  });

  it('does not mutate the block it is given', () => {
    const block = [item('a', 0), item('b', 1)];
    const before = structuredClone(block);
    reorderCatalogTimeBlock(block, { matchUpId: 'b', anchorMatchUpId: 'a', edge: 'before' });
    expect(block).toEqual(before);
  });
});
