import { describe, it, expect } from 'vitest';

import { computeActiveStripCell, computeDueMatchUpIds } from '../domain/activeStrip';
import { commitmentOf } from '../domain/timeCommitment';
import { venueClockHHMM } from '../domain/venueClock';
import type { ActiveStripCourtColumn, ActiveStripGridMatchUp } from '../domain/activeStrip';

// The afternoon used throughout: 16:02, with 14:30 behind it and 17:00 ahead.
const AFTERNOON = '16:02';
const PAST = '14:30';
const FUTURE = '17:00';
const COURT = 'c1';

/** A pending matchUp with both sides present. */
const ready = (over: Partial<ActiveStripGridMatchUp> & { matchUpId: string }): ActiveStripGridMatchUp => ({
  drawId: 'd',
  participantIds: ['p1', 'p2'],
  sidesPresent: 2,
  ...over
});

const column = (cells: (ActiveStripGridMatchUp | null)[]): ActiveStripCourtColumn => ({ courtId: COURT, cells });
const due = (cells: (ActiveStripGridMatchUp | null)[], now = AFTERNOON) =>
  computeDueMatchUpIds({ columns: [column(cells)] }, now);

describe('computeDueMatchUpIds', () => {
  it('finds a matchUp whose time has passed on an idle court', () => {
    expect(due([ready({ matchUpId: 'late', scheduledTime: PAST })])).toEqual(['late']);
  });

  it('is due at its scheduled minute, not a minute after', () => {
    expect(due([ready({ matchUpId: 'now', scheduledTime: '16:02' })])).toEqual(['now']);
  });

  it('scans every row: a passed time behind a future one is still due', () => {
    const cells = [
      ready({ matchUpId: 'later', scheduledTime: FUTURE }),
      ready({ matchUpId: 'late', scheduledTime: PAST })
    ];
    expect(due(cells)).toEqual(['late']);
  });

  it('says nothing about a court with a live, suspended or called matchUp', () => {
    const late = ready({ matchUpId: 'late', scheduledTime: PAST });
    expect(due([ready({ matchUpId: 'live', matchUpStatus: 'IN_PROGRESS' }), late])).toEqual([]);
    expect(due([ready({ matchUpId: 'paused', matchUpStatus: 'SUSPENDED' }), late])).toEqual([]);
    expect(due([ready({ matchUpId: 'scored', hasScore: true }), late])).toEqual([]);
    expect(due([ready({ matchUpId: 'called', calledAt: '2026-12-28T15:00:00Z' }), late])).toEqual([]);
  });

  it('a finished matchUp does not occupy the court', () => {
    const cells = [
      ready({ matchUpId: 'done', matchUpStatus: 'COMPLETED', winningSide: 1 }),
      ready({ matchUpId: 'late', scheduledTime: PAST })
    ];
    expect(due(cells)).toEqual(['late']);
  });

  it('is never due before its time, without a time, or without both sides', () => {
    expect(due([ready({ matchUpId: 'future', scheduledTime: FUTURE })])).toEqual([]);
    expect(due([ready({ matchUpId: 'untimed' })])).toEqual([]);
    expect(due([ready({ matchUpId: 'waiting', scheduledTime: PAST, sidesPresent: 1 })])).toEqual([]);
  });

  it('without sidesPresent, two participant ids stand in for both sides', () => {
    const cell: ActiveStripGridMatchUp = { matchUpId: 'singles', participantIds: ['p1', 'p2'], scheduledTime: PAST };
    expect(due([cell])).toEqual(['singles']);
    expect(due([{ ...cell, participantIds: ['p1'] }])).toEqual([]);
  });

  it('a time withdrawn by its annotation is never due; a NOT_BEFORE floor that has passed is', () => {
    for (const modifier of ['FOLLOWED_BY', 'NEXT_AVAILABLE', 'AFTER_REST', 'TO_BE_ANNOUNCED']) {
      expect(due([ready({ matchUpId: 'soft', scheduledTime: PAST, timeModifiers: [modifier] })])).toEqual([]);
    }
    expect(due([ready({ matchUpId: 'floor', scheduledTime: PAST, timeModifiers: ['NOT_BEFORE'] })])).toEqual(['floor']);
  });

  it('with no clock nothing is due', () => {
    expect(due([ready({ matchUpId: 'late', scheduledTime: PAST })], '')).toEqual([]);
  });

  it('feeds the strip: an idle court with a late matchUp reads due, not free', () => {
    const col = column([
      ready({ matchUpId: 'later', scheduledTime: FUTURE }),
      ready({ matchUpId: 'late', scheduledTime: PAST })
    ]);
    const dueMatchUpIds = new Set(computeDueMatchUpIds({ columns: [col] }, AFTERNOON));
    expect(computeActiveStripCell(col, { dueMatchUpIds })).toMatchObject({ state: 'due', rowIndex: 1 });
    expect(computeActiveStripCell(col)).toMatchObject({ state: 'free', hasPending: true });
  });
});

describe('commitmentOf', () => {
  it('reads firm, floor and none', () => {
    expect(commitmentOf({ scheduledTime: PAST })).toEqual('firm');
    expect(commitmentOf({ scheduledTime: PAST, timeModifiers: ['NOT_BEFORE'] })).toEqual('floor');
    expect(commitmentOf({ scheduledTime: PAST, timeModifiers: ['FOLLOWED_BY', 'NOT_BEFORE'] })).toEqual('none');
    expect(commitmentOf({})).toEqual('none');
    expect(commitmentOf(undefined)).toEqual('none');
  });
});

describe('venueClockHHMM', () => {
  const instant = new Date('2026-12-28T15:07:00Z');

  it('reads the clock in the venue zone', () => {
    expect(venueClockHHMM('America/New_York', instant)).toEqual('10:07');
    expect(venueClockHHMM('Asia/Kolkata', instant)).toEqual('20:37');
    expect(venueClockHHMM('UTC', new Date('2026-12-28T00:05:00Z'))).toEqual('00:05');
  });

  it("falls back to the viewer's clock without a zone or with an unknown one", () => {
    const local = `${String(instant.getHours()).padStart(2, '0')}:${String(instant.getMinutes()).padStart(2, '0')}`;
    expect(venueClockHHMM(undefined, instant)).toEqual(local);
    expect(venueClockHHMM('Not/AZone', instant)).toEqual(local);
  });
});
