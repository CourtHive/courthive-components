import { defaultScheduleCellLayout, scheduleCellState, sideSetScores } from '../ui/scheduleGridCellLayouts';
import { mapMatchUpToCellData } from '../ui/scheduleGridCell';
import { describe, expect, it } from 'vitest';

// constants and types
import type { ScheduleCellData } from '../types';

const cell = (more: Partial<ScheduleCellData> = {}): ScheduleCellData => ({ matchUpId: 'm1', ...more });

describe('scheduleCellState — where a matchUp is in its day', () => {
  it('is scheduled, with no label, until something has happened', () => {
    expect(scheduleCellState(cell())).toEqual({ state: 'scheduled' });
    expect(scheduleCellState(cell({ matchUpStatus: 'TO_BE_PLAYED' }))).toEqual({ state: 'scheduled' });
  });

  it('names every way a matchUp ends', () => {
    const label = (matchUpStatus: string) => scheduleCellState(cell({ matchUpStatus }));
    expect(label('COMPLETED')).toEqual({ state: 'done', label: 'final' });
    expect(label('RETIRED')).toEqual({ state: 'done', label: 'retired' });
    expect(label('DEFAULTED')).toEqual({ state: 'done', label: 'defaulted' });
    expect(label('WALKOVER')).toEqual({ state: 'done', label: 'walkover' });
    expect(label('DOUBLE_WALKOVER')).toEqual({ state: 'done', label: 'doubleWalkover' });
    expect(label('ABANDONED')).toEqual({ state: 'off', label: 'abandoned' });
    expect(label('CANCELLED')).toEqual({ state: 'off', label: 'cancelled' });
  });

  it('identifies a BYE by status or side and only announces a reservation with a court', () => {
    const late = { timeLate: { label: '+1h 24m' } };
    const held = { ...late, schedule: { courtId: 'court-1', calledAt: '2026-01-10T15:25:00Z' } };
    const reserved = { state: 'bye', label: 'byeReserved' };
    expect(scheduleCellState(cell({ ...held, matchUpStatus: 'BYE' }))).toEqual(reserved);
    expect(scheduleCellState(cell({ ...held, sides: [{ sideNumber: 1, bye: true }] }))).toEqual(reserved);
    expect(scheduleCellState(cell({ ...late, matchUpStatus: 'BYE', schedule: { courtId: '' } }))).toEqual({
      state: 'bye',
      label: 'bye'
    });
  });

  it('puts the status ahead of a call, and a call ahead of lateness', () => {
    const called = { schedule: { calledAt: '2026-01-10T15:25:00Z' } };
    const late = { timeLate: { label: '+25m' } };
    expect(scheduleCellState(cell(late))).toEqual({ state: 'waiting', label: 'waiting' });
    expect(scheduleCellState(cell({ ...called, ...late }))).toEqual({ state: 'called', label: 'called' });
    expect(scheduleCellState(cell({ ...called, matchUpStatus: 'IN_PROGRESS' }))).toEqual({
      state: 'live',
      label: 'live'
    });
    expect(scheduleCellState(cell({ ...called, ...late, matchUpStatus: 'COMPLETED' })).state).toBe('done');
  });
});

describe('sideSetScores — one side, set by set', () => {
  it('gives each side its games and whether it won the set', () => {
    const sets = [
      { side1Score: 6, side2Score: 3, winningSide: 1 },
      { side1Score: 4, side2Score: 6, winningSide: 2 }
    ];
    expect(sideSetScores(sets, 1)).toEqual([
      { text: '6', tiebreak: undefined, won: true },
      { text: '4', tiebreak: undefined, won: false }
    ]);
    expect(sideSetScores(sets, 2).map((set) => set.text)).toEqual(['3', '6']);
  });

  it('shows the tiebreak points on the side that lost the tiebreak only', () => {
    const sets = [{ side1Score: 7, side2Score: 6, side1TiebreakScore: 7, side2TiebreakScore: 4, winningSide: 1 }];
    expect(sideSetScores(sets, 1)).toEqual([{ text: '7', tiebreak: undefined, won: true }]);
    expect(sideSetScores(sets, 2)).toEqual([{ text: '6', tiebreak: '4', won: false }]);
  });

  it('scores a match tiebreak, which has no games, by its points', () => {
    const sets = [{ side1TiebreakScore: 8, side2TiebreakScore: 10, winningSide: 2 }];
    expect(sideSetScores(sets, 1)).toEqual([{ text: '8', won: false }]);
    expect(sideSetScores(sets, 2)).toEqual([{ text: '10', won: true }]);
  });

  it('keeps a set in progress and drops one not yet started', () => {
    const sets = [{ side1Score: 3, side2Score: 2 }, { side1Score: 0, side2Score: 0 }, {}];
    expect(sideSetScores(sets, 1)).toEqual([{ text: '3', tiebreak: undefined, won: false }]);
    expect(sideSetScores(undefined, 1)).toEqual([]);
  });
});

describe('defaultScheduleCellLayout — by court count', () => {
  it('starts a small grid in tiles and a large one in classic', () => {
    expect(defaultScheduleCellLayout(1)).toBe('tiles');
    expect(defaultScheduleCellLayout(10)).toBe('tiles');
    expect(defaultScheduleCellLayout(11)).toBe('classic');
    expect(defaultScheduleCellLayout(24)).toBe('classic');
    // No courts yet is not a small grid; it is an unknown one.
    expect(defaultScheduleCellLayout(0)).toBe('classic');
  });
});

describe('mapMatchUpToCellData — the round names', () => {
  it("carries the round naming policy's short name beside the full one", () => {
    const data = mapMatchUpToCellData({ matchUpId: 'm1', roundName: 'Quarterfinal', abbreviatedRoundName: 'QF' });
    expect(data.roundName).toBe('Quarterfinal');
    expect(data.abbreviatedRoundName).toBe('QF');
  });
});
