import { describe, expect, it } from 'vitest';
import { deskMoveChange } from '../deskReorder';

// constants and types
import type { CatalogMatchUpItem } from '../../schedule-page/types';

const item = (matchUpId: string, scheduledTime?: string, timeOrder?: number): CatalogMatchUpItem =>
  ({
    matchUpId,
    eventId: 'e1',
    eventName: 'Open',
    drawId: 'd1',
    structureId: 's1',
    roundNumber: 1,
    sides: [],
    isScheduled: false,
    scheduledTime,
    timeOrder
  }) as CatalogMatchUpItem;

const queue = [item('a', '10:00', 0), item('b', '10:00', 1), item('c', '10:00', 2), item('x', '12:00'), item('u')];

describe('deskMoveChange', () => {
  it('moves a card up one place within its block and renumbers only what changes', () => {
    expect(deskMoveChange({ queue, matchUpId: 'b', direction: 'up' })).toEqual({
      scheduledTime: '10:00',
      order: ['b', 'a', 'c'],
      timeOrders: [
        { matchUpId: 'b', timeOrder: 0 },
        { matchUpId: 'a', timeOrder: 1 }
      ]
    });
  });

  it('moves a card down one place within its block', () => {
    expect(deskMoveChange({ queue, matchUpId: 'b', direction: 'down' })?.order).toEqual(['a', 'c', 'b']);
  });

  it('reports nothing at a block’s edges, for a block of one, or for an untimed card', () => {
    expect(deskMoveChange({ queue, matchUpId: 'a', direction: 'up' })).toBeUndefined();
    expect(deskMoveChange({ queue, matchUpId: 'c', direction: 'down' })).toBeUndefined();
    expect(deskMoveChange({ queue, matchUpId: 'x', direction: 'up' })).toBeUndefined();
    expect(deskMoveChange({ queue, matchUpId: 'u', direction: 'down' })).toBeUndefined();
    expect(deskMoveChange({ queue, matchUpId: 'gone', direction: 'down' })).toBeUndefined();
  });

  it('reads the move against the order the board shows', () => {
    // Shown c, a, b: moving a up puts it before c.
    const change = deskMoveChange({ queue, matchUpId: 'a', direction: 'up', shown: ['c', 'a', 'b'] });
    expect(change?.order).toEqual(['a', 'c', 'b']);
  });

  it('numbers a block that was never ordered in full on its first move', () => {
    const fresh = [item('p', '09:00'), item('q', '09:00')];
    expect(deskMoveChange({ queue: fresh, matchUpId: 'q', direction: 'up' })?.timeOrders).toEqual([
      { matchUpId: 'q', timeOrder: 0 },
      { matchUpId: 'p', timeOrder: 1 }
    ]);
  });
});
