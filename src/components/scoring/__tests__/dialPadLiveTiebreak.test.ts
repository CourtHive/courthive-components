/**
 * The Dial Pad records a tiebreak IN PLAY (CA 2026-12-14, Battle of Boca): play stopped at 6-6, 3-2 in the tiebreak.
 *
 * At 6-6 nobody has lost, so nothing is derived. The Tiebreak key is offered, and each digit extends the NAMED row's
 * points: the lower row plainly, the upper with `Shift`, as games are entered. The score-entry state writes the pair
 * as the game in play's points, which the engine accepts as IN_PROGRESS, INCOMPLETE or SUSPENDED. That the keys reach
 * these rules, the readout raises both sides' points and the card submits the score is `DialPadEntryTests.stories.ts`.
 */
import { dialPadBackspace, dialPadDigit, tiebreakKeyOffered } from '../logic/dialPadEntry';
import { frozen } from '../logic/__tests__/scoreEntryModelTestHelpers';
import { error } from '../logic/scoreEntrySelectors';
import { describe, expect, it } from 'vitest';

import type { ScoreEntryModel } from '../logic/scoreEntryModel';

const FORMAT = 'SET3-S:6/TB7';

const pad = (matchUpFormat = FORMAT) => frozen({ matchUpFormat, approach: 'dialPad' });
const tap = (model: ScoreEntryModel, ...digits: number[]) =>
  digits.reduce((next, digit) => dialPadDigit(next, { digit }), model);
/** Tiebreak mode; a negative number is that digit with `Shift` held (the upper row, side 1). */
const tapTiebreak = (model: ScoreEntryModel, ...digits: number[]) =>
  digits.reduce(
    (next, digit) =>
      dialPadDigit(next, { digit: Math.abs(digit), shifted: Object.is(digit, -0) || digit < 0, tiebreakMode: true }),
    model
  );

/** 6-4, then 6-6: the second set stands level at the tiebreak. */
const levelAtSix = () => tap(pad(), 4, 6, 6, 6);

describe('the Dial Pad at a tiebreak in play', () => {
  it('offers the Tiebreak key at 6-6, and not at 4-4', () => {
    expect(tiebreakKeyOffered(levelAtSix())).toBe(true);
    expect(tiebreakKeyOffered(tap(pad(), 4, 6, 4, 4))).toBe(false);
  });

  it('records each row as typed: Shift+3 then 2 is 3-2, with nothing derived', () => {
    const live = tapTiebreak(levelAtSix(), -3, 2);
    expect(live.sets[1]).toMatchObject({ side1: 6, side2: 6, tiebreak1: 3, tiebreak2: 2 });
    expect(error(live)).toBeUndefined();
  });

  it('extends a row to two digits: 10-11 in a long tiebreak', () => {
    const live = tapTiebreak(levelAtSix(), -1, -0, 1, 1);
    expect(live.sets[1]).toMatchObject({ tiebreak1: 10, tiebreak2: 11 });
  });

  it('takes Backspace off one row, the upper first, leaving the other', () => {
    const live = tapTiebreak(levelAtSix(), 2, -3);
    const once = dialPadBackspace(live);
    expect([once.sets[1].tiebreak1, once.sets[1].tiebreak2]).toEqual([undefined, 2]);
    const twice = dialPadBackspace(once);
    expect([twice.sets[1].tiebreak1, twice.sets[1].tiebreak2]).toEqual([undefined, undefined]);
    expect([twice.sets[1].side1, twice.sets[1].side2]).toEqual([6, 6]);
  });

  it('still derives the winner from the loser once the games say who won the set', () => {
    const won = tapTiebreak(tap(pad(), 4, 6, 6, 7), 3);
    expect(won.sets[1]).toMatchObject({ side1: 7, side2: 6, tiebreak1: 7, tiebreak2: 3 });
  });
});
