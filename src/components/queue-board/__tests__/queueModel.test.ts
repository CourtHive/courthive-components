import { mocksEngine, tournamentEngine } from 'competition-factory';
import { describe, expect, it } from 'vitest';
import {
  ALL_GROUP,
  UNASSIGNED_GROUP,
  buildQueueModel,
  compareCompetitiveness,
  queueMatchUps,
  queueStateOf,
  moveActions,
  projectedOrder,
  settleFinishingOrder,
  sortCompleted
} from '../queueModel';

// constants and types
import type { CatalogMatchUpItem } from '../../schedule-page/types';
import type { QueueCard, QueueSorts } from '../types';

const DATE = '2026-12-26';
const SORTS: QueueSorts = { waiting: 'time', onCourt: 'court', completed: 'finish' };

function matchUp(id: string, overrides: any = {}): any {
  const { schedule, ...rest } = overrides;
  return {
    matchUpId: id,
    drawId: 'd1',
    eventId: 'e1',
    eventName: 'Open',
    roundName: 'R1',
    roundNumber: 1,
    readyToScore: true,
    sides: [
      { sideNumber: 1, participant: { participantId: `${id}-a`, participantName: `${id} A` } },
      { sideNumber: 2, participant: { participantId: `${id}-b`, participantName: `${id} B` } }
    ],
    schedule: { scheduledDate: DATE, ...schedule },
    ...rest
  };
}

const toCatalogItem = (m: any): CatalogMatchUpItem =>
  ({
    matchUpId: m.matchUpId,
    eventId: m.eventId,
    eventName: m.eventName,
    drawId: m.drawId,
    structureId: 's1',
    roundNumber: m.roundNumber,
    roundName: m.roundName,
    matchUpStatus: m.matchUpStatus,
    sides: [],
    isScheduled: false,
    scheduledTime: m.schedule?.scheduledTime,
    timeOrder: m.schedule?.timeOrder
  }) as CatalogMatchUpItem;

const board = (matchUps: any[], sorts: Partial<QueueSorts> = {}, extra: any = {}) =>
  buildQueueModel({ date: DATE, matchUps, sorts: { ...SORTS, ...sorts }, toCatalogItem, ...extra });

const ids = (cards: QueueCard[]) => cards.map((card) => card.matchUpId);
const live = { matchUpStatus: 'IN_PROGRESS', score: { scoreStringSide1: '6-3 2-1' } };
const done = (endTime: string, extra: any = {}) => ({
  matchUpStatus: 'COMPLETED',
  winningSide: 1,
  score: { scoreStringSide1: '6-3 6-2' },
  ...extra,
  schedule: { endTime, ...extra.schedule }
});

describe('queueMatchUps', () => {
  it('keeps the date’s matchUps once each and leaves out byes and other days', () => {
    const list = [
      matchUp('a'),
      matchUp('a'),
      matchUp('bye', { matchUpStatus: 'BYE' }),
      matchUp('other', { schedule: { scheduledDate: '2026-12-27' } }),
      matchUp('undated', { schedule: { scheduledDate: undefined } })
    ];
    expect(queueMatchUps(list, DATE).map((m) => m.matchUpId)).toEqual(['a']);
  });
});

describe('buildQueueModel columns', () => {
  it('puts every matchUp in exactly one column, by the Today buckets', () => {
    const list = [
      matchUp('ready', { schedule: { scheduledTime: '10:00' } }),
      matchUp('notReady', { readyToScore: false }),
      matchUp('suspended', { matchUpStatus: 'SUSPENDED', score: { scoreStringSide1: '3-2' } }),
      matchUp('incomplete', { matchUpStatus: 'INCOMPLETE', score: { scoreStringSide1: '4-6 2-4' } }),
      matchUp('called', { schedule: { calledAt: `${DATE}T15:00:00.000Z`, courtId: 'c1' } }),
      matchUp('live', { ...live, schedule: { courtId: 'c2' } }),
      matchUp('done', done(`${DATE}T16:00:00.000Z`))
    ];
    const [waiting, onCourt, completed] = board(list).columns;

    expect([waiting.count, onCourt.count, completed.count]).toEqual([4, 2, 1]);
    expect(waiting.count + onCourt.count + completed.count).toBe(list.length);
    const states = Object.fromEntries(
      board(list)
        .columns.flatMap((column) => column.groups.flatMap((group) => group.cards))
        .map((card) => [card.matchUpId, card.state])
    );
    expect(states).toEqual({
      ready: 'readyToScore',
      notReady: 'notReady',
      suspended: 'suspended',
      incomplete: 'incomplete',
      called: 'called',
      live: 'live',
      done: 'complete'
    });
  });

  it('treats a call from an earlier day as not called today', () => {
    const list = [matchUp('stale', { schedule: { calledAt: '2026-12-25T15:00:00.000Z' } })];
    const [waiting, onCourt] = board(list).columns;
    expect(waiting.count).toBe(1);
    expect(onCourt.count).toBe(0);
  });

  it('keeps a suspended match’s score in Waiting', () => {
    const list = [matchUp('s', { matchUpStatus: 'SUSPENDED', score: { scoreStringSide1: '6-4 2-3' } })];
    expect(board(list).columns[0].groups[0].cards[0].score).toBe('6-4 2-3');
  });

  it('shows a live score in place of the official one, and says so', () => {
    const list = [matchUp('m', { ...live, schedule: { courtId: 'c1' } })];
    const card = board(list, {}, { liveScoreFor: () => '6-3 4-2' }).columns[1].groups[0].cards[0];
    expect(card.score).toBe('6-3 4-2');
    expect(card.liveScore).toBe(true);
  });

  it('offers score entry unless the caller says a card cannot be scored', () => {
    const list = [matchUp('a', { schedule: { scheduledTime: '10:00' } })];
    expect(board(list).columns[0].groups[0].cards[0].actions).toContainEqual({ kind: 'score' });
    const refused = board(list, {}, { canScore: () => false }).columns[0].groups[0].cards[0].actions;
    expect(refused.find((action) => action.kind === 'score')).toBeUndefined();
  });

  it('marks the winning side of a completed match', () => {
    const list = [matchUp('d', done(`${DATE}T16:00:00.000Z`, { winningSide: 2 }))];
    const card = board(list).columns[2].groups[0].cards[0];
    expect(card.sides.map((side) => side.winner)).toEqual([false, true]);
  });
});

describe('Waiting', () => {
  const day = [
    matchUp('t10a', { schedule: { scheduledTime: '10:00' } }),
    matchUp('t10b', { schedule: { scheduledTime: '10:00' } }),
    matchUp('t10c', { schedule: { scheduledTime: '10:00' } }),
    matchUp('t12', { schedule: { scheduledTime: '12:00' } }),
    matchUp('untimed')
  ];

  it('offers each of the catalog’s six groupings', () => {
    expect(board(day).columns[0].sorts).toEqual(['time', 'event', 'draw', 'round', 'structure', 'status']);
  });

  it('groups by time with the catalog’s grouping: blocks by clock, untimed last', () => {
    const groups = board(day).columns[0].groups;
    expect(groups.map((group) => group.key)).toEqual(['10:00', '12:00', groups[2].key]);
    expect(ids(groups[2].cards)).toEqual(['untimed']);
  });

  it('keeps the readiness order the caller supplies within a block', () => {
    const orderWaiting = (list: any[]) => [...list].reverse();
    expect(ids(board(day, {}, { orderWaiting }).columns[0].groups[0].cards)).toEqual(['t10c', 't10b', 't10a']);
  });

  it('puts an operator’s timeOrder first within a block', () => {
    const ordered = day.map((m) => (m.matchUpId === 't10c' ? { ...m, schedule: { ...m.schedule, timeOrder: 0 } } : m));
    expect(ids(board(ordered).columns[0].groups[0].cards)[0]).toBe('t10c');
  });

  it('offers move up and down within a time block, disabled at its edges', () => {
    const [block, single, untimed] = board(day).columns[0].groups;
    const moves = (card: QueueCard) => card.actions.filter((action) => action.kind.startsWith('move'));
    expect(moves(block.cards[0])).toEqual([
      { kind: 'moveUp', disabled: true },
      { kind: 'moveDown', disabled: false }
    ]);
    expect(moves(block.cards[1])).toEqual([
      { kind: 'moveUp', disabled: false },
      { kind: 'moveDown', disabled: false }
    ]);
    expect(moves(block.cards[2])).toEqual([
      { kind: 'moveUp', disabled: false },
      { kind: 'moveDown', disabled: true }
    ]);
    expect(moves(single.cards[0])).toEqual([]);
    expect(moves(untimed.cards[0])).toEqual([]);
  });

  it('offers no moves outside the time grouping', () => {
    const cards = board(day, { waiting: 'event' }).columns[0].groups.flatMap((group) => group.cards);
    expect(cards.some((card) => card.actions.some((action) => action.kind.startsWith('move')))).toBe(false);
  });

  it('moveActions: a block of one, or an untimed card, has none', () => {
    expect(moveActions('time', 0, 1, true)).toEqual([]);
    expect(moveActions('time', 0, 3, false)).toEqual([]);
    expect(moveActions('round', 0, 3, true)).toEqual([]);
  });
});

describe('On court', () => {
  const day = [
    matchUp('c3live', { ...live, schedule: { courtId: 'c3', courtName: 'Court 3', courtOrder: 2 } }),
    matchUp('c1called', {
      schedule: { courtId: 'c1', courtName: 'Court 1', courtOrder: 3, calledAt: `${DATE}T15:00:00.000Z` }
    }),
    matchUp('c1live', { ...live, schedule: { courtId: 'c1', courtName: 'Court 1', courtOrder: 2 } }),
    matchUp('nocourt', { schedule: { calledAt: `${DATE}T15:00:00.000Z` } })
  ];

  it('groups by court in natural order, with live before called on a court and no court last', () => {
    const groups = board(day, {}, { courtIds: ['c1', 'c2', 'c3'] }).columns[1].groups;
    expect(groups.map((group) => group.key)).toEqual(['c1', 'c3', UNASSIGNED_GROUP]);
    expect(groups.map((group) => group.label)).toEqual(['Court 1', 'Court 3', '']);
    expect(ids(groups[0].cards)).toEqual(['c1live', 'c1called']);
    expect(groups[0].cards.map((card) => card.state)).toEqual(['live', 'called']);
  });
});

describe('Completed', () => {
  const card = (id: string, endTime?: string, pctSpread?: number, courtId?: string, courtOrder?: number): QueueCard =>
    ({
      matchUpId: id,
      drawId: 'd1',
      state: 'complete',
      sides: [],
      endTime,
      courtId,
      courtName: courtId,
      courtOrder,
      competitiveness: pctSpread === undefined ? undefined : { band: 'X', pctSpread },
      actions: []
    }) as QueueCard;

  it('orders by finish, latest first, with missing end times last', () => {
    const cards = [card('early', '2026-12-26T14:00Z'), card('none'), card('late', '2026-12-26T18:00Z')];
    const [group] = sortCompleted(cards, { ...SORTS, completed: 'finish' });
    expect(group.key).toBe(ALL_GROUP);
    expect(ids(group.cards)).toEqual(['late', 'early', 'none']);
  });

  it('orders by competitiveness, closest first, unbanded last in either direction', () => {
    const cards = [card('routine', undefined, 40), card('walkover'), card('close', undefined, 80)];
    expect(ids(sortCompleted(cards, { ...SORTS, completed: 'competitiveness' })[0].cards)).toEqual([
      'close',
      'routine',
      'walkover'
    ]);
    expect(
      ids(sortCompleted(cards, { ...SORTS, completed: 'competitiveness', completedReversed: true })[0].cards)
    ).toEqual(['routine', 'close', 'walkover']);
    expect(compareCompetitiveness(card('a'), card('b'))).toBeLessThan(0);
  });

  it('groups by court, each court’s matches in the order they were played', () => {
    const cards = [
      card('c2-late', '2026-12-26T18:00Z', 50, 'c2', 2),
      card('c1-late', '2026-12-26T17:00Z', 50, 'c1', 2),
      card('c1-early', '2026-12-26T13:00Z', 50, 'c1', 1)
    ];
    const groups = sortCompleted(cards, { ...SORTS, completed: 'court' }, ['c1', 'c2']);
    expect(groups.map((group) => group.key)).toEqual(['c1', 'c2']);
    expect(ids(groups[0].cards)).toEqual(['c1-early', 'c1-late']);
  });

  it('carries the competitive band a caller resolves for a decided matchUp', () => {
    const list = [matchUp('d', done(`${DATE}T16:00:00.000Z`))];
    const competitivenessOf = () => ({ band: 'ROUTINE', pctSpread: 33 });
    const completed = board(list, {}, { competitivenessOf }).columns[2];
    expect(completed.groups[0].cards[0].competitiveness).toEqual({ band: 'ROUTINE', pctSpread: 33 });
  });
});

describe('against a generated tournament', () => {
  it('places every scheduled matchUp of the day in one column, and decided ones in Completed', () => {
    const startDate = DATE;
    const { tournamentRecord } = mocksEngine.generateTournamentRecord({
      drawProfiles: [{ drawSize: 16, idPrefix: 'm' }],
      venueProfiles: [{ courtsCount: 4 }],
      startDate,
      endDate: startDate
    });
    tournamentEngine.setState(tournamentRecord);
    const courts: any[] = tournamentEngine.getVenuesAndCourts().courts ?? [];
    const firstRound: any[] =
      tournamentEngine.allTournamentMatchUps({ matchUpFilters: { roundNumbers: [1] } }).matchUps ?? [];
    firstRound.forEach((m: any, index: number) => {
      const schedule = {
        scheduledDate: DATE,
        courtId: courts[index % 4].courtId,
        courtOrder: Math.floor(index / 4) + 1
      };
      const scheduled: any = tournamentEngine.addMatchUpScheduleItems({
        matchUpId: m.matchUpId,
        drawId: m.drawId,
        schedule
      });
      expect(scheduled.success).toBe(true);
    });
    const decided = firstRound[0];
    let result: any = tournamentEngine.setMatchUpStatus({
      matchUpId: decided.matchUpId,
      drawId: decided.drawId,
      outcome: { score: { scoreStringSide1: '6-1 6-1' }, winningSide: 1 } as any
    });
    expect(result.success).toBe(true);

    result = tournamentEngine.competitionScheduleMatchUps({ courtCompletedMatchUps: true });
    const day = [...(result.dateMatchUps ?? []), ...(result.completedMatchUps ?? [])];
    const scheduled = queueMatchUps(day, DATE);
    expect(scheduled.length).toBe(firstRound.length);

    const queue = buildQueueModel({ date: DATE, matchUps: day, sorts: SORTS, toCatalogItem });
    const counts = queue.columns.map((column) => column.count);
    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(scheduled.length);
    expect(ids(queue.columns[2].groups.flatMap((group) => group.cards))).toContain(decided.matchUpId);
    const all = queue.columns.flatMap((column) => column.groups.flatMap((group) => ids(group.cards)));
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('day state', () => {
  it('uses the caller’s classifier when one is given', () => {
    const list = [matchUp('a', { schedule: { scheduledTime: '10:00' } })];
    const queue = board(list, {}, { stateOf: () => 'live' });
    expect(queue.columns[1].count).toBe(1);
  });

  it('reads a call on the caller’s clock', () => {
    // 01:30 UTC on the 27th is still the 26th five hours west.
    const list = [matchUp('late', { schedule: { calledAt: '2026-12-27T01:30:00.000Z' } })];
    expect(board(list).columns[1].count).toBe(0);
    const west = (iso: string) => new Date(new Date(iso).getTime() - 5 * 3600_000).toISOString().slice(0, 10);
    expect(board(list, {}, { dayOf: west }).columns[1].count).toBe(1);
  });

  it('treats a double walkover, a cancellation and an abandonment as decided', () => {
    for (const matchUpStatus of ['DOUBLE_WALKOVER', 'CANCELLED', 'ABANDONED']) {
      expect(queueStateOf({ matchUpStatus })).toBe('complete');
    }
  });
});

describe('call, target court and uncall (CA, 27 December 2026)', () => {
  const waitingCards = (list: any[], extra: any = {}) =>
    board(list, {}, extra).columns[0].groups.flatMap((group) => group.cards);
  const has = (cards: QueueCard[], id: string, kind: string) =>
    !!cards.find((card) => card.matchUpId === id)?.actions.some((action) => action.kind === kind);

  it('offers Call on a ready matchUp, with or without a court; never on one not ready; and lets the app refuse', () => {
    const list = [
      matchUp('court', { schedule: { scheduledTime: '10:00', courtId: 'c1', courtOrder: 1 } }),
      matchUp('nocourt', { schedule: { scheduledTime: '10:00' } }),
      matchUp('notready', { readyToScore: false, schedule: { scheduledTime: '10:00', courtId: 'c2' } })
    ];
    const cards = waitingCards(list);
    expect(['court', 'nocourt', 'notready'].map((id) => has(cards, id, 'call'))).toEqual([true, true, false]);
    const refused = waitingCards(list, { canCall: () => false });
    expect(refused.some((card) => card.actions.some((action) => action.kind === 'call'))).toBe(false);
  });

  it('withholds Call while the card’s court holds a match, called, live or suspended (one call at a time)', () => {
    const next = matchUp('next', { schedule: { scheduledTime: '10:00', courtId: 'c1' } });
    const playing = matchUp('playing', { ...live, schedule: { courtId: 'c1', courtOrder: 1 } });
    const calledOnly = matchUp('calledOnly', {
      schedule: { courtId: 'c1', courtOrder: 1, calledAt: `${DATE}T15:00:00.000Z` }
    });
    const suspended = matchUp('suspended', {
      matchUpStatus: 'SUSPENDED',
      score: { scoreStringSide1: '3-2' },
      schedule: { courtId: 'c1', courtOrder: 1 }
    });
    const elsewhere = matchUp('elsewhere', {
      schedule: { courtId: 'c2', courtOrder: 1, calledAt: `${DATE}T15:00:00.000Z` }
    });
    expect(has(waitingCards([next, playing]), 'next', 'call')).toBe(false);
    // CA, 27 December 2026: a court with a match already called to it takes no second call.
    expect(has(waitingCards([next, calledOnly]), 'next', 'call')).toBe(false);
    expect(has(waitingCards([next, suspended]), 'next', 'call')).toBe(false);
    // Another court's call does not hold this one; a free court offers Call again.
    expect(has(waitingCards([next, elsewhere]), 'next', 'call')).toBe(true);
    expect(has(waitingCards([next]), 'next', 'call')).toBe(true);
  });

  it('offers a target court on a waiting matchUp not yet begun, busy court or not', () => {
    const list = [
      matchUp('ready', { schedule: { scheduledTime: '10:00' } }),
      matchUp('notready', { readyToScore: false, schedule: { scheduledTime: '10:00' } }),
      matchUp('busy', { schedule: { scheduledTime: '10:00', courtId: 'c1' } }),
      matchUp('playing', { ...live, schedule: { courtId: 'c1', courtOrder: 1 } })
    ];
    const cards = waitingCards(list);
    expect(['ready', 'notready', 'busy'].map((id) => has(cards, id, 'court'))).toEqual([true, true, true]);
    expect(waitingCards(list, { canPickCourt: () => false }).some((card) => has([card], card.matchUpId, 'court'))).toBe(
      false
    );
  });

  it('marks a waiting matchUp with a court and no row as having a target court, not a placement', () => {
    const list = [
      matchUp('target', { schedule: { scheduledTime: '10:00', courtId: 'c1', courtName: 'Court 1' } }),
      matchUp('placed', { schedule: { scheduledTime: '10:00', courtId: 'c2', courtName: 'Court 2', courtOrder: 2 } })
    ];
    const cards = waitingCards(list);
    const flag = (id: string) => cards.find((card) => card.matchUpId === id)?.targetCourt;
    expect([flag('target'), flag('placed')]).toEqual([true, undefined]);
  });

  it('offers Uncall on a called matchUp with no score, official or live, and lets the app refuse', () => {
    const called = (id: string, extra: any = {}) =>
      matchUp(id, { ...extra, schedule: { courtId: 'c1', courtOrder: 1, calledAt: `${DATE}T15:00:00.000Z` } });
    const list = [called('bare'), called('scored', { score: { scoreStringSide1: '1-0' } }), called('livescored')];
    const onCourt = (extra: any = {}) => board(list, {}, extra).columns[1].groups.flatMap((group) => group.cards);
    const liveScoreFor = (id: string) => (id === 'livescored' ? '2-1' : undefined);
    const cards = onCourt({ liveScoreFor });
    expect(['bare', 'scored', 'livescored'].map((id) => has(cards, id, 'uncall'))).toEqual([true, false, false]);
    expect(has(onCourt({ canUncall: () => false }), 'bare', 'uncall')).toBe(false);
  });
});

describe('Finishing next', () => {
  it('is offered only with a projection; asked for without one, the court order is used', () => {
    const list = [matchUp('a', { ...live, schedule: { courtId: 'c1', courtName: 'Court 1' } })];
    const without = board(list, { onCourt: 'finishingNext' }).columns[1];
    expect([without.sorts, without.sort, without.groups[0].key]).toEqual([['court'], 'court', 'c1']);
    const withProjection = board(list, { onCourt: 'finishingNext' }, { projections: {} }).columns[1];
    expect([withProjection.sorts, withProjection.sort]).toEqual([['court', 'finishingNext'], 'finishingNext']);
  });

  const onCourt = (id: string, sets: number, extra: any = {}) =>
    matchUp(id, {
      ...live,
      score: { scoreStringSide1: '6-3 2-1', sets: Array.from({ length: sets }, () => ({ winningSide: 1 })) },
      ...extra,
      schedule: { courtId: `c-${id}`, courtName: id, ...extra.schedule }
    });
  const order = (queue: any) => ids(queue.columns[1].groups[0].cards);

  it('orders by the least time left, unprojected live next, called without a score last', () => {
    const list = [
      onCourt('slow', 1),
      onCourt('fast', 1),
      onCourt('unprojected', 1),
      matchUp('called', { schedule: { courtId: 'c9', calledAt: `${DATE}T15:00:00.000Z` } })
    ];
    const projections = { slow: { expectedMinutesLeft: 40 }, fast: { expectedMinutesLeft: 9 } };
    const queue = board(list, { onCourt: 'finishingNext' }, { projections });
    expect(order(queue)).toEqual(['fast', 'slow', 'unprojected', 'called']);
    expect(queue.columns[1].sorts).toEqual(['court', 'finishingNext']);
  });

  it('keeps its order between set ends, and re-sorts when a set ends', () => {
    const first = board(
      [onCourt('a', 1), onCourt('b', 1)],
      { onCourt: 'finishingNext' },
      {
        projections: { a: { expectedMinutesLeft: 10 }, b: { expectedMinutesLeft: 30 } }
      }
    );
    expect(order(first)).toEqual(['a', 'b']);

    // b's estimate drops below a's mid-set: nothing moves.
    const midSet = board(
      [onCourt('a', 1), onCourt('b', 1)],
      { onCourt: 'finishingNext' },
      {
        projections: { a: { expectedMinutesLeft: 12 }, b: { expectedMinutesLeft: 5 } },
        finishingOrder: first.finishingOrder
      }
    );
    expect(order(midSet)).toEqual(['a', 'b']);

    // a goes to a third set (a set ends): the column re-sorts.
    const setEnd = board(
      [onCourt('a', 2), onCourt('b', 1)],
      { onCourt: 'finishingNext' },
      {
        projections: { a: { expectedMinutesLeft: 40 }, b: { expectedMinutesLeft: 5 } },
        finishingOrder: midSet.finishingOrder
      }
    );
    expect(order(setEnd)).toEqual(['b', 'a']);
  });

  it('places a match that comes on court at its projected place, and drops one that leaves', () => {
    const memory = { order: ['a', 'gone', 'b'], setsPlayed: { a: 1, gone: 1, b: 1 } };
    const cards = ['a', 'b', 'new'].map((id) => ({ matchUpId: id, state: 'live' }) as QueueCard);
    const projected = projectedOrder(cards, {
      projections: { a: { expectedMinutesLeft: 10 }, new: { expectedMinutesLeft: 20 }, b: { expectedMinutesLeft: 30 } }
    });
    const next = settleFinishingOrder(cards, { a: 1, b: 1, new: 0 }, projected, memory);
    expect(next.order).toEqual(['a', 'new', 'b']);
  });

  it('carries progress onto On court cards with a projection, clamped', () => {
    const projections = { a: { fractionComplete: 1.2, basis: 'games', expectedMinutesLeft: 0 } };
    const card = board([onCourt('a', 1)], {}, { projections }).columns[1].groups[0].cards[0];
    expect(card.progress).toEqual({ fraction: 1, basis: 'games', expectedMinutesLeft: 0 });
    expect(board([onCourt('a', 1)]).columns[1].groups[0].cards[0].progress).toBeUndefined();
  });
});
