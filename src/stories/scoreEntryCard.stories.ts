/**
 * The redesigned score-entry card.
 *
 * The scoring dialogs had NO Storybook play functions at all before this — their coverage lived
 * entirely in vitest/happy-dom, so nothing exercised them in a real browser. These stories are the
 * first, and they deliberately drive the two things a headless DOM is least trustworthy about: that a
 * click on a control actually reaches its handler through real event dispatch, and that the panel and
 * menu appear where they are expected relative to the rows.
 *
 * The artboards that settled this design are the "Score Entry Revamp" canvas. The stories mirror its
 * cases — played out, walkover, Other… open — so the code and the design can be compared side by
 * side rather than from memory.
 */
import { matchUpStatusConstants, policyConstants } from 'competition-factory';
import { TEMPLATE_SCORING_USTA } from '@courthive/competition-catalogue';
import { codesForStatus, statusCodeDisplay } from '../components/scoring/logic/statusCodes';
import { scoreEntryCardHost, storyLog } from './helpers/scoreEntryStoryHost';
import { user } from './helpers/trustedUser';
import { expect } from 'storybook/test';

import type { StatusCodeGroups } from '../components/scoring/logic/statusCodes';
import type { StoryApproach } from './helpers/scoreEntryStoryHost';

const { WALKOVER, CANCELLED, SUSPENDED } = matchUpStatusConstants;
const { POLICY_TYPE_SCORING } = policyConstants;

/** The real shipped vocabulary, never a hand-mirror of it. */
const REAL_GROUPS = TEMPLATE_SCORING_USTA[POLICY_TYPE_SCORING].matchUpStatusCodes as StatusCodeGroups;

export default {
  title: 'Scoring/Score Entry/Card'
};

const FORMAT = 'SET3-S:6/TB7';
const CONTEXT = 'R16 · Court 3';
const SUBMIT = 'button[data-action="submit"]';
const SWITCH = 'button[data-action="switchApproach"]';
const BAND = '.chc-sec-band';
const OTHER = 'button[data-action="other"]';
const ROW_ENDING = '[data-row-ending]';
const ROW_HEAD = '.chc-sec-row-head';
const ENDED_EARLY_2 = 'button[data-action="endedEarly"][data-side="2"]';
const LEM_ADVANCES = 'Rosalind Lem advances';
const LEM_DEFEATS_ELLUL = 'Rosalind Lem def. Derrick Ellul';
const MATCH_TIEBREAK_FORMAT = 'SET1-S:TB10';
/** "Wo [inj]" — a real entry in the shipped vocabulary, not a hand-mirror of one. */
const WALKOVER_INJURY = 'W1';

/** How the card will render that code, taken FROM the vocabulary rather than guessed at. */
const walkoverInjuryDisplay = () => {
  const entry = codesForStatus(REAL_GROUPS, WALKOVER).find((code) => code.matchUpStatusCode === WALKOVER_INJURY);
  return entry ? statusCodeDisplay(entry) : WALKOVER_INJURY;
};

const SIDES: [{ participantName: string; seed?: string }, { participantName: string; seed?: string }] = [
  { participantName: 'Rosalind Lem', seed: '(4)' },
  { participantName: 'Derrick Ellul', seed: '(1)' }
];

/**
 * The REAL region and the REAL card, through the shared story host.
 *
 * These stories used a hand-rolled region that returned a fixed `scoreString` of '6-4 6-3' whatever
 * was typed. That made them pictures rather than the thing, and a picture cannot show the two
 * properties that matter — that the band follows the score live, and that typing does not destroy the
 * caret.
 *
 * The host adds the two things CA asked every story to have (2026-09-28): a LIVE format chip that
 * opens the real picker and rebuilds the region under what comes back, and a Submit that REOPENS the
 * card on the outcome it just produced. Both are behaviours of the host a consumer would write, so
 * they live in `helpers/scoreEntryStoryHost.ts` rather than being copied into nine stories.
 */
function cardWithSets(sets: any[] | undefined, over: Record<string, any> = {}): HTMLElement {
  const log = storyLog('scoreEntryCardLog');
  const host = scoreEntryCardHost({
    sides: SIDES,
    matchUpFormat: over.matchUpFormat ?? FORMAT,
    context: over.context ?? CONTEXT,
    statusCodeGroups: REAL_GROUPS,
    approach: (over.approach as StoryApproach) ?? 'dynamicSets',
    sets,
    log: log.append,
    cardOver: over.cardOver,
    openFormatPicker: over.openFormatPicker
  });

  const stack = document.createElement('div');
  stack.style.cssText = 'display:flex; flex-direction:column; gap:12px;';
  stack.append(host, log.element);
  return stack;
}

const PLAYED_OUT_SETS = [
  { setNumber: 1, side1Score: 6, side2Score: 4, winningSide: 1 },
  { setNumber: 2, side1Score: 6, side2Score: 3, winningSide: 1 }
];

const PART_SCORE_SETS = [
  { setNumber: 1, side1Score: 6, side2Score: 4, winningSide: 1 },
  { setNumber: 2, side1Score: 2, side2Score: 1 }
];

/** Click the one element a selector names, or fail loudly — a silent miss would pass the assertions after it. */
async function clickIn(canvasElement: HTMLElement, selector: string): Promise<void> {
  const target = canvasElement.querySelector<HTMLElement>(selector);
  if (!target) throw new Error(`nothing matched ${selector}`);
  await user.click(target);
}

function frame(element: HTMLElement, width = 720): HTMLElement {
  const outer = document.createElement('div');
  outer.style.cssText = `padding:30px;background:var(--chc-bg-secondary);display:flex;justify-content:center`;
  const holder = document.createElement('div');
  holder.style.cssText = `width:100%;max-width:${width}px`;
  holder.append(element);
  outer.append(holder);
  return outer;
}

export const PlayedOut = {
  name: 'Played out — the 95% case',
  render: () => frame(cardWithSets(PLAYED_OUT_SETS)),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    // Submit must be LIVE with no ending chosen at all. This is the case a gate on the ending alone
    // would kill, and it is what the dialog is used for nearly every time it opens.
    const submit = canvasElement.querySelector<HTMLButtonElement>(SUBMIT);
    await expect(submit).toBeTruthy();
    await expect(submit!.disabled).toBe(false);

    const band = canvasElement.querySelector<HTMLElement>(BAND);
    await expect(band!.dataset.tone).toBe('good');
    await expect(band!.textContent).toContain(LEM_DEFEATS_ELLUL);

    // No ENDING is pre-selected. A pre-selected ending would be a fail-open default on the most
    // consequential field in the dialog.
    //
    // Scoped to the endings group and the rows: a bare `[aria-pressed="true"]` sweep also catches the
    // Smart Complements toggle, which is pressed by design and is not an ending. That is what this
    // assertion caught the first time it was ever executed.
    await expect(canvasElement.querySelectorAll('.chc-sec-endings [aria-pressed="true"]')).toHaveLength(0);
    await expect(canvasElement.querySelector(ROW_ENDING)).toBeNull();

    // The format chip is a BUTTON here, not inert text — CA, 2026-09-28: *"the 'format chip' should be
    // active for all Score Entry Card stories."* It is live in all of them because the shared host
    // always offers an editor, so asserting it once is asserting it everywhere. What a change then DOES
    // — rebuild the region and keep what the new format allows — is pinned in
    // `ScoreEntryDialogTests.stories.ts` (`FormatChangeRebuildsTheRegion`), where the picker is injected
    // rather than opened as a second modal, and its rule in `logic/__tests__/scoreEntryDialogRules.test.ts`.
    const chip = canvasElement.querySelector<HTMLButtonElement>('button[data-action="editFormat"]');
    await expect(chip).toBeTruthy();
    await expect(chip!.dataset.format).toBe(FORMAT);
    await expect(chip!.textContent).toBe('Best of 3 Sets to 6, TB to 7');
  }
};

export const SwitchApproach = {
  name: 'Approach switcher — the same score in all three',
  render: () => frame(cardWithSets(PLAYED_OUT_SETS)),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const click = (selector: string) => clickIn(canvasElement, selector);
    const switcher = () => canvasElement.querySelector<HTMLButtonElement>(SWITCH)!;

    // CA, 2026-11-07: *"why do all of the stories under the Score Entry => Card section not have a working
    // [Dynamic Sets] button"* — the host passed a label and nothing to choose from. The menu is the
    // dialog's: all three, the active one checked rather than omitted.
    await expect(switcher().textContent).toBe('Dynamic Sets');
    await click(SWITCH);
    const offered = [...canvasElement.querySelectorAll<HTMLElement>('[data-approach]')];
    await expect(offered.map((item) => item.dataset.approach)).toEqual(['dynamicSets', 'freeScore', 'dialPad']);
    await expect(canvasElement.querySelector('[data-approach="dynamicSets"]')!.getAttribute('aria-pressed')).toBe(
      'true'
    );

    // One store under every region, so the score comes across and the band does not move.
    await click('[data-approach="freeScore"]');
    await expect(switcher().textContent).toBe('Free Score');
    await expect(canvasElement.querySelector<HTMLInputElement>('input[data-free-score]')!.value).toContain('6-4 6-3');
    await expect(canvasElement.querySelector('input[data-set="1"]')).toBeNull();
    await expect(canvasElement.querySelector<HTMLElement>(BAND)!.textContent).toContain(LEM_DEFEATS_ELLUL);

    await click(SWITCH);
    await click('[data-approach="dialPad"]');
    await expect(switcher().textContent).toBe('Dial Pad');
    await expect(canvasElement.querySelector('button[data-digit="6"]')).toBeTruthy();
    await expect([...canvasElement.querySelectorAll('.chc-sec-readout-set')].map((cell) => cell.textContent)).toEqual([
      '6',
      '6',
      '4',
      '3'
    ]);
    await expect(canvasElement.querySelector<HTMLButtonElement>(SUBMIT)!.disabled).toBe(false);
  }
};

export const Walkover = {
  name: 'Walkover — chosen on the row it happened to',
  render: () => frame(cardWithSets(undefined)),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const click = (selector: string) => clickIn(canvasElement, selector);

    // ── Closed: the participant's NAME is the control ──
    //
    // CA, 2026-09-27: the warning-triangle column is gone. The row still owns the ending — that is what
    // deletes the separate winner question — but the 56px track went back to the name, so the row no
    // longer ends in something shaped like an overflow menu.
    const opener = (side: number) =>
      canvasElement.querySelector<HTMLButtonElement>(`button[data-action="endedEarly"][data-side="${side}"]`);

    await expect(opener(1)!.textContent).toContain('Rosalind Lem');
    await expect(opener(1)!.closest('.chc-sec-participant')).toBeTruthy();
    await expect(opener(1)!.getAttribute('aria-label')).toBe('Rosalind Lem (4) — ended early');
    // No trailing track: `1fr` for the participant plus the score columns, and nothing after.
    await expect(canvasElement.querySelector<HTMLElement>(ROW_HEAD)!.style.gridTemplateColumns.endsWith('56px')).toBe(
      false
    );

    // Drive the design's actual flow: open the row's panel, choose the ending there.
    await click(ENDED_EARLY_2);
    await expect(canvasElement.querySelector('[data-panel-side="2"]')?.textContent).toContain(
      'What happened to Derrick Ellul?'
    );

    await click(`[data-panel-side="2"] button[data-ending="${WALKOVER}"]`);

    // THE assertion: the ending was recorded on side 2, so side 1 advances. Getting this backwards
    // advances the wrong participant in every walkover, and the card looks correct while doing it.
    const row = (side: number) => canvasElement.querySelector<HTMLElement>(`.chc-sec-row[data-side="${side}"]`);
    await expect(row(2)!.dataset.ended).toBe('true');
    await expect(row(1)!.dataset.winner).toBe('true');
    await expect(row(2)!.dataset.winner).toBe('false');

    const band = canvasElement.querySelector<HTMLElement>(BAND);
    await expect(band!.textContent).toContain(LEM_ADVANCES);

    // The chosen ending is NAMED on the row. A strike-through says something ended; it never says which,
    // and that is the fact an operator scanning the card actually needs.
    const pill = canvasElement.querySelector<HTMLElement>(ROW_ENDING);
    await expect(pill!.textContent).toBe('Walkover');
    await expect(pill!.dataset.rowEnding).toBe(WALKOVER);
    await expect(pill!.closest<HTMLElement>('.chc-sec-row')!.dataset.side).toBe('2');

    // Submit is live with no score at all — no separate winner question was ever asked.
    await expect(canvasElement.querySelector<HTMLButtonElement>(SUBMIT)!.disabled).toBe(false);

    // The reason chips are the WALKOVER group's own. None of the parallel WITHDRAWN codes appear:
    // both groups carry Injury, Illness, Personal circumstance and Admin Error, so merging them would
    // show four pairs of identically-labelled chips.
    const codes = [...canvasElement.querySelectorAll<HTMLElement>('button[data-reason]')].map(
      (c) => c.dataset.reason ?? ''
    );
    await expect(codes.length).toBeGreaterThan(0);
    await expect(codes.filter((code) => code.startsWith('WD.'))).toHaveLength(0);
  }
};

export const ClearedPartScore = {
  name: 'Other… → Cancelled — and the score it clears',
  render: () => frame(cardWithSets(PART_SCORE_SETS)),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    // `clickIn` fails loudly on a miss; the guard that was here skipped a missing control and let the
    // assertions after it run against a card nothing had been done to.
    const click = (selector: string) => clickIn(canvasElement, selector);

    // The three privileged endings are buttons; the rest are behind Other…
    for (const status of [SUSPENDED]) {
      await expect(canvasElement.querySelector(`.chc-sec-endings > button[data-ending="${status}"]`)).toBeTruthy();
    }
    await expect(canvasElement.querySelector(`.chc-sec-endings > button[data-ending="${CANCELLED}"]`)).toBeNull();

    await click(OTHER);
    await expect(canvasElement.querySelectorAll('.chc-sec-other-menu button[data-ending]')).toHaveLength(4);

    await click(`.chc-sec-other-menu button[data-ending="${CANCELLED}"]`);

    // The sentence this band exists for: WHICH score is being discarded, by value, before Submit.
    const band = canvasElement.querySelector<HTMLElement>(BAND);
    await expect(band!.dataset.tone).toBe('warn');
    await expect(band!.textContent).toContain('6-4 2-1');
    await expect(band!.textContent).toMatch(/cleared/i);

    // Other… carries the selection made inside it, so the row still shows exactly one.
    await expect(canvasElement.querySelector<HTMLElement>(OTHER)!.getAttribute('aria-pressed')).toBe('true');
    await expect(canvasElement.querySelectorAll('.chc-sec-endings > button[aria-pressed="true"]')).toHaveLength(1);
  }
};

export const Tiebreak = {
  name: 'A tiebreak — the column appears, then folds into 6³',
  render: () => frame(cardWithSets([{ setNumber: 1, side1Score: 7, side2Score: 6 }])),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    // Opens on a 7-6 with the column present. The points are offered, not owed (CA, 2026-11-07): a bare 7-6 is
    // a finished set, so the second set is open beside the column. Submit is dead because one set is not a match.
    const tb = (side: number) =>
      canvasElement.querySelector<HTMLInputElement>(`input[data-tiebreak-side="${side}"][data-tiebreak-set="1"]`);

    await expect(tb(1)).toBeTruthy();
    await expect(tb(2)).toBeTruthy();
    await expect(canvasElement.querySelector('input[data-side="1"][data-set="2"]')).toBeTruthy();
    await expect(canvasElement.querySelector<HTMLButtonElement>(SUBMIT)!.disabled).toBe(true);

    // Entering the loser's points completes it and the other side autocompletes to the format's target,
    // but the column stays open: a `3` (or a `1`) can still be the first digit of a longer tiebreak.
    const field = tb(2)!;
    await user.fill(field, '3');

    await expect(tb(1), 'the column stays open while the points may still be typed').toBeTruthy();

    // Enter confirms: the column folds, and the raised digit takes its place.
    await user.keyboard('{Enter}');

    await expect(tb(1), 'the column should have folded away').toBeNull();

    // The raised digit sits on the cell of the side that LOST the tiebreak, and nothing at all on the
    // winner's — `7-6³` means the loser took three points. A bare `querySelector('sup')` takes the
    // FIRST in document order, which is side 1's and is empty by design; that is what this asserted
    // until it was first executed, so it was checking the rule backwards.
    const markOn = (side: number) =>
      canvasElement
        .querySelector<HTMLInputElement>(`input[data-side="${side}"][data-set="1"]`)
        ?.parentElement?.querySelector('sup.chc-sec-tb-mark');

    await expect(markOn(2)?.textContent).toBe('3');
    await expect(markOn(1)?.textContent).toBe('');
    await expect(canvasElement.querySelector<HTMLElement>(BAND)!.textContent).toContain('7-6(3)');
    await expect(canvasElement.querySelector('input[data-side="1"][data-set="2"]')).toBeTruthy();
  }
};

export const BareTiebreak = {
  name: 'A bare 7-6 — the points are offered, not owed',
  render: () =>
    frame(
      cardWithSets([
        { setNumber: 1, side1Score: 7, side2Score: 6 },
        { setNumber: 2, side1Score: 6, side2Score: 4 }
      ])
    ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    // CA, 2026-11-07: *"we need to support entering 7-6 for a set score and not requiring the entry of the
    // tiebreak values."* The engine records this score with TIEBREAK_POINTS_NOT_RECORDED; the card submits
    // it, and the band says what was left out while the column is still there to fill.
    const submit = canvasElement.querySelector<HTMLButtonElement>(SUBMIT);
    await expect(submit!.disabled).toBe(false);
    const band = canvasElement.querySelector<HTMLElement>(BAND)!;
    await expect(band.dataset.tone).toBe('good');
    await expect(band.textContent).toContain(LEM_DEFEATS_ELLUL);
    await expect(band.textContent).toContain('7-6 6-4');
    await expect(band.textContent).toContain('1st set: tiebreak points not recorded');
    await expect(canvasElement.querySelector('input[data-tiebreak-side="2"][data-tiebreak-set="1"]')).toBeTruthy();
  }
};

export const MatchTiebreak = {
  name: 'A match tiebreak — the keypad, on SET1-S:TB10',
  render: () =>
    frame(
      cardWithSets(undefined, {
        approach: 'dialPad',
        matchUpFormat: MATCH_TIEBREAK_FORMAT,
        context: 'Third-set tiebreak · Court 1'
      })
    ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const press = async (digit: number) => {
      const key = canvasElement.querySelector<HTMLButtonElement>(`button[data-digit="${digit}"]`);
      if (key) await user.click(key);
    };

    // This format was UNENTERABLE on the keypad: `getMaxAllowedScore` returns 7 for it, because it reads
    // `setFormat.setTo` and a tiebreak-only format keeps its target on `tiebreakSet.tiebreakTo`. So the
    // 1 could never be extended to a 10 — tapping 1, 0, 8 gave a tiebreak of 1-0 and dropped the 8.
    // ONE number — the low score. The 10 is derived (CA, 2026-09-28).
    await press(8);

    await expect(canvasElement.querySelector<HTMLElement>(BAND)!.textContent).toContain('[10-8]');
    await expect(canvasElement.querySelector<HTMLButtonElement>(SUBMIT)!.disabled).toBe(false);

    // No Tiebreak key here: the cells ARE the tiebreak, so it could only be a second place to type the
    // same number.
    await expect(canvasElement.querySelector<HTMLButtonElement>('button[data-action="tiebreak"]')!.disabled).toBe(true);
  }
};

/**
 * Submit, and reopen on exactly what was submitted.
 *
 * CA, 2026-09-28: *"All of the stories should allow me to Submit and then re-open on the score I just
 * submitted."* Every story can now, because the shared host turns the outcome back into a record and
 * rebuilds the card on it — this one is where that round trip is ASSERTED rather than merely offered.
 *
 * The property worth a story of its own is the inversion: a stored matchUp names the WINNER, the card
 * records the side an ending HAPPENED TO. Feeding the card's own output back to it is the only
 * arrangement in which applying that inversion twice, or not at all, cannot hide.
 */
export const SubmitAndReopen = {
  name: 'Submit, and reopen on what was submitted',
  render: () => frame(cardWithSets(PART_SCORE_SETS)),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const q = <T extends Element>(selector: string) => canvasElement.querySelector<T>(selector);
    const click = async (selector: string) => {
      const target = q<HTMLElement>(selector);
      if (target) await user.click(target);
    };

    // A walkover against the LOWER participant, WITH a reason — the reason is what makes this a real
    // probe. The ending alone survives a card that never rebuilt at all, because it was already on
    // screen; the reason has to go out into a record and come back through a different field.
    await click(ENDED_EARLY_2);
    await click(`[data-panel-side="2"] button[data-ending="${WALKOVER}"]`);
    await click(`[data-panel-side="2"] button[data-reason="${WALKOVER_INJURY}"]`);
    await expect(q<HTMLElement>(BAND)!.textContent).toContain(LEM_ADVANCES);

    // Captured so the rebuild can be shown rather than assumed. Without this the assertions below pass
    // against a card that ignored Submit entirely — measured, by planting exactly that.
    const before = q<HTMLElement>('[data-component="scoreEntryCard"]');

    await click(SUBMIT);

    const after = q<HTMLElement>('[data-component="scoreEntryCard"]');
    await expect(after, 'the card was rebuilt, not left standing').not.toBe(before);
    await expect(document.querySelector('#scoreEntryCardLog')!.textContent).toContain('reopened');

    // THE assertion: the ending is still on side 2. A double inversion puts it on side 1, and every
    // value in between looks plausible.
    const pill = q<HTMLElement>(ROW_ENDING);
    await expect(pill).toBeTruthy();
    await expect(pill!.dataset.rowEnding).toBe(WALKOVER);
    await expect(pill!.closest<HTMLElement>('.chc-sec-row')!.dataset.side).toBe('2');
    await expect(q<HTMLElement>(BAND)!.textContent).toContain(LEM_ADVANCES);

    // And the REASON came back with it. It is stored against the side that did not win, so a record
    // written against the winner instead reads back as nothing and the band loses this line.
    await expect(q<HTMLElement>(BAND)!.textContent).toContain(walkoverInjuryDisplay());

    // Submittable again as it stands, without the operator re-declaring anything.
    await expect(q<HTMLButtonElement>(SUBMIT)!.disabled).toBe(false);
  }
};

/**
 * Nine timed bolts — the case where the names cannot sit beside the scores.
 *
 * CA, 2026-09-28: *"If I have 9 timed Bolts the width will make the entry columns collide with the
 * participant names; in such a case the upper participant name should float to a row above the cells
 * and the lower participant name should float/wrap to a row beneath the cells."*
 *
 * `SET9-S:T10` does not parse — measured; the nine-set form is `SET9X`. Seeded with every bolt already
 * recorded so all nine columns are on screen at once, which is the state the collision happens in.
 */
export const NineTimedBolts = {
  name: 'Nine timed bolts — the names float above and below',
  render: () =>
    frame(
      cardWithSets(
        Array.from({ length: 9 }, (_unused, index) => ({
          setNumber: index + 1,
          side1Score: 22,
          side2Score: 21,
          winningSide: 1
        })),
        { matchUpFormat: 'SET9X-S:T10', context: 'Bolt format · Court 1' }
      ),
      980
    ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const row = (side: number) => canvasElement.querySelector<HTMLElement>(`.chc-sec-row[data-side="${side}"]`)!;
    const nameAt = (side: number) =>
      [...row(side).children].findIndex((child) => child.classList.contains('chc-sec-participant'));

    await expect(row(1).dataset.stacked).toBe('true');

    // The upper name comes FIRST, so its cells flow beneath it; the lower name comes LAST, so its cells
    // flow above it. Both directions, because a card that put both names first would satisfy either one
    // of these assertions on its own.
    await expect(nameAt(1)).toBe(0);
    await expect(nameAt(2)).toBe(row(2).children.length - 1);

    // The name track is gone — the columns have the whole width.
    await expect(row(1).style.gridTemplateColumns.startsWith('1fr')).toBe(false);
    await expect(canvasElement.querySelector(ROW_HEAD)!.textContent).not.toContain('PLAYER');
  }
};

/** Extra time and a shootout (`-O:2X/T15P-F:SO5`): 1-1 after ninety minutes, 0-0 after extra time, 4-3 on penalties. */
const SHOOTOUT_FORMAT = 'HAL2XA-S:T45P-O:2X/T15P-F:SO5';
const SHOOTOUT_SETS = [
  { setNumber: 1, side1Score: 1, side2Score: 0 },
  { setNumber: 2, side1Score: 0, side2Score: 1 },
  { setNumber: 3, side1Score: 0, side2Score: 0 },
  { setNumber: 4, side1Score: 0, side2Score: 0 },
  { setNumber: 5, side1Score: 4, side2Score: 3 }
];

const headings = (canvasElement: HTMLElement) =>
  [...canvasElement.querySelectorAll<HTMLElement>(`${ROW_HEAD} > *`)]
    .map((cell) => cell.textContent?.trim())
    .filter(Boolean);

const extraTimeAndShootout = {
  render: () => frame(cardWithSets(SHOOTOUT_SETS, { matchUpFormat: SHOOTOUT_FORMAT, context: 'Final · Pitch 1' }), 900),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    // The extra-time periods and the shootout are headed by what they are, not as a 3rd, 4th and 5th set
    const heads = headings(canvasElement);
    await expect(heads).toEqual(expect.arrayContaining(['1st', '2nd', 'OT1', 'OT2', 'SO']));
    await expect(heads).not.toContain('3rd');

    // The scoring engine decides the match on the shootout tally, so the result can be submitted
    const submit = canvasElement.querySelector<HTMLButtonElement>(SUBMIT);
    await expect(submit!.disabled).toBe(false);
    await expect(canvasElement.querySelector<HTMLElement>(BAND)!.textContent).toContain(LEM_DEFEATS_ELLUL);
  }
};

export const ExtraTimeAndShootout = { name: 'Overtime — extra time, then a shootout', ...extraTimeAndShootout };

export const ExtraTimeAndShootoutDark = {
  name: 'Overtime — extra time, then a shootout (dark)',
  globals: { theme: 'dark' },
  ...extraTimeAndShootout
};

export const DecidedRegulationOpensNoOvertime = {
  name: 'Overtime — a decided regulation opens no extra period',
  render: () =>
    frame(
      cardWithSets(
        [
          { setNumber: 1, side1Score: 2, side2Score: 0 },
          { setNumber: 2, side1Score: 0, side2Score: 1 }
        ],
        { matchUpFormat: 'HAL2XA-S:T40P-O:1/T10P', context: 'Pool A · Pitch 2' }
      )
    ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    // 2-1 after regulation is the result: no overtime column opens, and Submit is live
    await expect(headings(canvasElement)).not.toContain('OT1');
    await expect(canvasElement.querySelector<HTMLButtonElement>(SUBMIT)!.disabled).toBe(false);
  }
};
