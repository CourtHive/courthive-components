/**
 * A format code in the picker's words (`formatSummary`): what the score entry card's chip shows in place of
 * the code.
 *
 * The words are read off the picker's own view (`deriveView`), so these pin three things the view does not: which
 * controls a summary says (the ones that are not at their default), that it never says less than the code (two
 * formats never read the same, and a code the picker cannot hold gets no words at all), and that a host's
 * translation of the picker reaches it.
 */
import { describe, expect, it } from 'vitest';

import { codec, resolvePickerConfig } from '../machine/pickerConfig';
import { formatSummary } from '../machine/summary';
import { fromCode } from '../machine/codec';
import catalog from '../matchUpFormats.json';

const STANDARD = 'SET3-S:6/TB7';
const STANDARD_WORDS = 'Best of 3 Sets to 6, TB to 7';
const TIMED_AGGREGATE = 'SET7XA-S:T10P';
const TIMED_AGGREGATE_WORDS = 'Exactly 7 Timed sets, 10 Minutes, Points, Aggregate';
const CATALOG_CODES = (catalog as { format?: string }[]).map((entry) => entry.format).filter(Boolean) as string[];

describe('formatSummary', () => {
  it.each([
    [STANDARD, STANDARD_WORDS],
    ['SET1-S:6/TB7', 'Best of 1 Set to 6, TB to 7'],
    ['SET3-S:6NOAD/TB7-F:TB10', 'Best of 3 No-Ad Sets to 6, TB to 7, Final set: TB to 10'],
    ['SET5-S:6/TB7-F:6', 'Best of 5 Sets to 6, TB to 7, Final set: Set to 6'],
    ['SET5-S:6/TB7-F:6/TB7@12', 'Best of 5 Sets to 6, TB to 7, Final set: Set to 6, TB to 7 @12'],
    ['SET3-S:4/TB5@3', 'Best of 3 Sets to 4, TB to 5 @3'],
    ['SET1-S:8/TB7', 'Best of 1 Set to 8, TB to 7'],
    ['SET3-S:TB11@RALLY', 'Best of 3 Tiebreaks, TB to 11, @RALLY'],
    ['SET1-S:TB1NOAD', 'Best of 1 Tiebreak, TB to 1, Win by 1'],
    ['SET5-S:5WB1-G:3C', 'Best of 5 Sets to 5, Win by 1, Game: 3 consecutive'],
    ['SET3-S:6/TB7-G:TN3D', 'Best of 3 Sets to 6, TB to 7, Game: Traditional + Star point'],
    // timed
    ['SET1-S:T10', 'Best of 1 Timed set, 10 Minutes'],
    ['SET3X-S:T10', 'Exactly 3 Timed sets, 10 Minutes'],
    [TIMED_AGGREGATE, TIMED_AGGREGATE_WORDS],
    ['SET1-S:T10/TB1', 'Best of 1 Timed set, 10 Minutes, TB to 1'],
    // other roots, outs and a points total
    ['HAL2A-S:T45', 'Best of 2 Timed sets, 45 Minutes, Half, Aggregate'],
    ['INN4XA-S:O3-M:T50', 'Exactly 4 Outs, 3 outs, Inning, Aggregate, Max time: 50 min'],
    ['SET1-S:P32', 'Best of 1 Points total, 32 points'],
    ['SET1-S:P32DP', 'Best of 1 Points total, 32 points, Win by 1']
  ])('%s reads "%s"', (code, words) => {
    expect(formatSummary(code)).toBe(words);
  });

  it('says a control only when it is not at its default', () => {
    // Ad, a tiebreak at the set's own score, win by 2, no modifier, games-based: none of them is said.
    expect(formatSummary(STANDARD)).toBe(STANDARD_WORDS);
    expect(formatSummary('SET3-S:T10')).toBe('Best of 3 Timed sets, 10 Minutes');
    // Each one, changed alone, is.
    expect(formatSummary('SET3-S:6NOAD/TB7')).toBe('Best of 3 No-Ad Sets to 6, TB to 7');
    expect(formatSummary('SET3-S:6/TB7@5')).toBe('Best of 3 Sets to 6, TB to 7 @5');
    expect(formatSummary('SET3-S:6/TB7NOAD')).toBe('Best of 3 Sets to 6, TB to 7, Win by 1');
    expect(formatSummary('SET3-S:TB11')).toBe('Best of 3 Tiebreaks, TB to 11');
    expect(formatSummary('SET3-S:TB11@RALLY')).toBe('Best of 3 Tiebreaks, TB to 11, @RALLY');
    expect(formatSummary('SET3-S:T10P')).toBe('Best of 3 Timed sets, 10 Minutes, Points');
  });

  it('never says less than the code: no two catalog formats read the same', () => {
    expect(CATALOG_CODES.length, 'control: the catalog was read').toBeGreaterThan(30);
    const words = new Map<string, string>();
    for (const code of CATALOG_CODES) {
      const summary = formatSummary(code);
      expect(summary, `${code} has words`).toBeTruthy();
      expect(summary, `${code} is not shown as its code`).not.toBe(code);
      expect(words.get(summary!), `${code} reads as another format does: "${summary}"`).toBeUndefined();
      words.set(summary!, code);
    }
  });

  it('has no words for a code the picker cannot hold exactly, so the caller shows the code', () => {
    // The picker opens each of these read-only; words built from its controls would leave part of them out.
    const { capabilities } = resolvePickerConfig();
    for (const code of ['SET3-S:6/TB7-S2:4/TB7', 'HAL2XA-S:T45P-O:2X/T15P-F:SO5']) {
      expect(codec.parse(code), `control: ${code} is a format`).toBeTruthy();
      const opened = fromCode(code, codec, capabilities);
      expect(opened.readOnlyReasons.length, `control: the picker opens ${code} read-only`).toBeGreaterThan(0);
      expect(formatSummary(code), code).toBeUndefined();
    }
  });

  it('has no words for something that is not a format', () => {
    // `fromCode` opens the default format for these; describing the default would be a lie about the code.
    expect(formatSummary('nonsense')).toBeUndefined();
    expect(formatSummary('')).toBeUndefined();
    expect(formatSummary(undefined)).toBeUndefined();
  });

  it('describes the code even where a host has switched that part of its picker off', () => {
    const noTimed = { capabilities: { setTypes: { timed: false }, aggregate: false, exactly: false } };
    expect(formatSummary(TIMED_AGGREGATE, noTimed)).toBe(TIMED_AGGREGATE_WORDS);
  });

  it('is written in the host’s translation of the picker', () => {
    const labels = {
      finalSetLabel: 'Dernier set',
      aggregate: 'Cumulé',
      descriptors: { bestOf: 'Au meilleur des', exactly: 'Exactement' },
      what: { timedSets: 'Set chronométré' },
      whatPlural: { sets: 'Sets', timedSets: 'Sets chronométrés' },
      advantage: { noAd: 'Sans avantage' },
      points: 'Points',
      setTo: 'à {n}',
      tiebreakTo: 'JD à {n}',
      minutes: '{n} minutes'
    };
    expect(formatSummary('SET3-S:6NOAD/TB7-F:TB10', { labels })).toBe(
      'Au meilleur des 3 Sans avantage Sets à 6, JD à 7, Dernier set: JD à 10'
    );
    expect(formatSummary(TIMED_AGGREGATE, { labels })).toBe(
      'Exactement 7 Sets chronométrés, 10 minutes, Points, Cumulé'
    );
    // A key the host leaves out reads English, as it does in the picker.
    expect(formatSummary(STANDARD, { labels: { setTo: 'à {n}' } })).toBe('Best of 3 Sets à 6, TB to 7');
  });
});
