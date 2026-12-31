/**
 * The score-entry card IN a modal — what a host actually opens.
 *
 * CA, 2026-09-27: *"we need a story that opens the matchUpFormat picker and we need the score entry
 * card to actually open in a modal so we can see what it looks like when the 'What happened to...'
 * section shows, and we need the [X] to work and we need the [Dynamic Sets] button to be able to select
 * in the modal [Free Score] or [Dial Pad]."*
 *
 * All four are behaviours of `openScoreEntryDialog`, not of these stories. That is deliberate: the
 * wiring used to live in a story, which meant the thing being reviewed in Storybook was not the thing a
 * host would get. These stories now open the shipped dialog and drive it; each behaviour is pinned in
 * `ScoreEntryDialogTests.stories.ts` (focus, keys, menus, the picker, disposal) and its rules in node
 * (`logic/__tests__/scoreEntryDialogRules.test.ts`). The play functions here also run in CI
 * (`pnpm test:stories`, since 2026-10-10).
 *
 * ── Modal hygiene ──
 *
 * `cModal` mounts to `document.body`, outside the story canvas, and the runner visits every story in one
 * page. So every story closes any dialog standing from a previous one before opening its own, and play
 * functions query `document` rather than `canvasElement` — a modal is not in the canvas.
 */
import { matchUpStatusConstants, policyConstants } from 'competition-factory';
import { TEMPLATE_SCORING_USTA } from '@courthive/competition-catalogue';
import { openScoreEntryDialog } from '../components/scoring/scoreEntryDialog';
import { asRecord, gamesPerSet } from './helpers/scoreEntryStoryHost';
import { cModal } from '../components/modal/cmodal';
import { user } from './helpers/trustedUser';
import { expect } from 'storybook/test';

import type { ScoreEntryDialog, ScoreEntryApproach } from '../components/scoring/scoreEntryDialog';
import type { StatusCodeGroups } from '../components/scoring/logic/statusCodes';

const { WALKOVER } = matchUpStatusConstants;
const { POLICY_TYPE_SCORING } = policyConstants;

/** The real shipped vocabulary, never a hand-mirror of it. */
const REAL_GROUPS = TEMPLATE_SCORING_USTA[POLICY_TYPE_SCORING].matchUpStatusCodes as StatusCodeGroups;

export default {
  title: 'Scoring/Score Entry/Dialog'
};

export const ScorelessTimedSet = {
  name: 'Single timed set — 0–0 cannot be completed',
  render: () =>
    harness(
      'A single timed set needs at least one scored point before it can be completed.',
      dialogTrip({
        matchUpFormat: 'SET1-S:T15P',
        approach: 'dynamicSets',
        sets: [{ setNumber: 1, side1Score: 0, side2Score: 0 }]
      })
    ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    closeAll();
    await user.click(canvasElement.querySelector<HTMLButtonElement>(OPEN_BUTTON)!);
    const submit = () => inModal<HTMLButtonElement>('button[data-action="submit"]')!;
    await expect(submit().disabled).toBe(true);
    await expect(inModal(BAND)!.textContent).toContain('Timed set requires at least one side to have scored');
    // A disabled Submit cannot be pressed — a trusted click on it is refused — so nothing reached the log.
    await expect(canvasElement.querySelector('#scoreEntryLog')!.textContent).toBe('');

    await user.fill(inModal<HTMLInputElement>('input[data-side="2"][data-set="1"]')!, '1');
    await expect(submit().disabled).toBe(false);
    await user.click(submit());
    await expect(document.querySelector(MODAL)).toBeNull();
    await expect(canvasElement.querySelector('#scoreEntryLog')!.textContent).toContain('COMPLETED');
  }
};

const FORMAT = 'SET3-S:6/TB7';
const OPEN_BUTTON = '#openScoreEntry';
/** Every `cModal` dialog is a `section` with an id of `cmdl-<n>`. */
const MODAL = 'section[id^="cmdl-"]';
const CARD = '[data-component="scoreEntryCard"]';
/** The way out. The header's [X] was removed (CA, 2026-10-08) — it did exactly what Cancel does. */
const CANCEL = 'button[data-action="cancel"]';
const SWITCH = 'button[data-action="switchApproach"]';
const SET_CELL = 'input[data-set]';
const BAND = '.chc-sec-band';

const SIDES: [{ participantName: string; seed?: string }, { participantName: string; seed?: string }] = [
  { participantName: 'Rosalind Lem', seed: '(4)' },
  { participantName: 'Derrick Ellul', seed: '(1)' }
];

/** The NEWEST dialog, because the format picker opens a second one on top. */
const topModal = () => [...document.querySelectorAll<HTMLElement>(MODAL)].pop();
const inModal = <T extends HTMLElement>(selector: string) => topModal()?.querySelector<T>(selector) ?? undefined;
/** Queried across every open dialog, for a control the picker may have covered. */
const anywhere = <T extends HTMLElement>(selector: string) =>
  document.querySelector<T>(`${MODAL} ${selector}`) ?? undefined;

async function clickIn(selector: string) {
  const target = anywhere<HTMLElement>(selector);
  if (!target) throw new Error(`nothing matched ${selector}`);
  await user.click(target);
}

/** Close anything a previous story left standing. */
function closeAll() {
  while (document.querySelector(MODAL)) cModal.close();
}

/**
 * The harness: a button that opens the dialog, and a log of what the dialog reports.
 *
 * The log is as much the point as the assertions are — a director can open a story, enter a score and
 * watch the outcome the host would receive, including the structured sets.
 */
function harness(note: string, openDialog: (append: (line: string) => void) => ScoreEntryDialog) {
  const container = document.createElement('div');
  container.style.cssText = 'padding:16px; display:flex; flex-direction:column; gap:12px; align-items:flex-start';

  const description = document.createElement('div');
  description.style.cssText = 'font-size:0.85rem; color: var(--chc-text-secondary); max-width:60ch';
  description.textContent = note;

  const launch = document.createElement('button');
  // This library's own button class, themed through --chc-* — hand-rolled inline styles lost the hover,
  // active and focus states it carries.
  launch.className = 'button is-info';
  launch.id = OPEN_BUTTON.slice(1);
  launch.textContent = 'Open score entry';

  const log = document.createElement('pre');
  log.id = 'scoreEntryLog';
  log.style.cssText =
    'margin:0; padding:8px; font-size:0.75rem; min-height:2.5em; white-space:pre-wrap; align-self:stretch;' +
    'background: var(--chc-bg-secondary); color: var(--chc-text-primary);' +
    'border:1px solid var(--chc-border-primary); border-radius:4px;';

  const append = (line: string) => {
    log.textContent = log.textContent ? `${log.textContent}\n${line}` : line;
  };

  launch.onclick = () => {
    closeAll();
    openDialog(append);
  };

  container.append(description, launch, log);
  return container;
}

/**
 * Open the dialog, remember what it submits, and reopen on that when the BUTTON is pressed again.
 *
 * CA, 2026-09-28: *"All of the stories should allow me to Submit and then re-open on the score I just
 * submitted."* So every dialog story is a round trip, not only the ones in
 * `scoreEntryRoundTrip.stories.ts`.
 *
 * It used to reopen ITSELF on a `setTimeout(…, 0)`. CA, 2026-09-29, of the sibling file: *"NONE of
 * the Score Entry Round Trip stories close the modal upon clicking [Submit]!"* — the same was true
 * here. The dialog did close; a replacement opened in the same frame, so nothing on screen ever went
 * away. "Allow me to re-open" is a button, not a timer, and the close is now visible in Storybook as
 * well as assertable in a play function.
 *
 * Returns the click handler rather than opening, so `current` survives between presses.
 *
 * `asRecord` is the mapping a real host performs — the card reports an outcome, a record is what gets
 * stored, and the two differ by the one inversion this whole design turns on.
 */
/** A story's extra dialog options, or a function of the log's `append` when one needs to write to it. */
type StoryOverrides = Record<string, any> | ((append: (line: string) => void) => Record<string, any>);

function dialogTrip(over: StoryOverrides = {}) {
  /** The last submitted record, and whether there is one. `undefined` is a legitimate record. */
  let submitted: any;
  let hasSubmitted = false;

  /** Remembered across presses for the same reason the submitted record is — the chip is live. */
  let chosenFormat: string | undefined;

  return (append: (line: string) => void) => {
    // Resolved per press, because two stories want a callback that WRITES to the log and the log's
    // `append` does not exist until the harness builds one.
    const options = typeof over === 'function' ? over(append) : over;
    const matchUpFormat = chosenFormat ?? options.matchUpFormat ?? FORMAT;

    return openScoreEntryDialog({
      sides: SIDES,
      matchUpFormat,
      context: 'R16 · Court 3',
      statusCodeGroups: REAL_GROUPS,
      // CA, 2026-09-30: *"The format Chip should be active on all stories for the Score Entry
      // modal."* Before `...options`, so `FormatPicker` — the story that is ABOUT the chip — still
      // supplies its own and this default never shadows it.
      onFormatChange: (chosen: string) => {
        chosenFormat = chosen;
        append(`format → ${chosen}`);
      },
      ...options,
      matchUp: hasSubmitted ? submitted : options.matchUp,
      onSubmit: (outcome: any) => {
        append(`submit → ${JSON.stringify({ ...outcome, sets: gamesPerSet(outcome.sets) })}`);
        submitted = asRecord(outcome, outcome.sets ?? [], matchUpFormat);
        hasSubmitted = true;
        append('the modal closed — press the button again to reopen on what was saved');
      },
      onClose: () => append('closed')
    } as any);
  };
}

export const InModal = {
  name: 'In a modal — and "What happened to…" in context',
  render: () =>
    harness(
      'The card in a real cModal at 780px. Click a participant’s name to ask what happened to them.',
      dialogTrip()
    ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    closeAll();
    await user.click(canvasElement.querySelector<HTMLButtonElement>(OPEN_BUTTON)!);

    // The card is in the modal, not in the canvas — which is the whole reason these play functions read
    // `document`.
    await expect(topModal()).toBeTruthy();
    await expect(canvasElement.querySelector(CARD)).toBeNull();
    await expect(inModal(CARD)).toBeTruthy();

    // Wide enough for the card: cModal's 450px default wraps the names and overflows the endings row.
    await expect((topModal()!.firstElementChild as HTMLElement).style.maxWidth).toBe('780px');

    // The panel CA wanted to see in context, opened from the participant's name.
    await clickIn('button[data-action="endedEarly"][data-side="2"]');
    await expect(inModal('[data-panel-side="2"]')!.textContent).toContain('What happened to Derrick Ellul?');

    await clickIn(`[data-panel-side="2"] button[data-ending="${WALKOVER}"]`);
    await expect(inModal('[data-row-ending]')!.textContent).toBe('Walkover');
    await expect(inModal(BAND)!.textContent).toContain('Rosalind Lem advances');

    // ── Submit CLOSES, and the button is what reopens ──
    //
    // This could not be asserted while the story reopened itself on a timer: the modal was replaced in
    // the same frame, so there was no moment at which nothing was on screen. CA, 2026-09-29: *"NONE of
    // the Score Entry Round Trip stories close the modal upon clicking [Submit]!"* — true here too.
    await clickIn('button[data-action="submit"]');
    await expect(document.querySelector(MODAL), 'Submit closes the dialog').toBeNull();

    await user.click(canvasElement.querySelector<HTMLButtonElement>(OPEN_BUTTON)!);
    await expect(inModal('[data-row-ending]')!.textContent, 'and it reopens on what was saved').toBe('Walkover');

    // [X] closes it, which is the other half of "the modal actually works".
    await clickIn(CANCEL);
    await expect(document.querySelector(MODAL)).toBeNull();
  }
};

/**
 * The modal opened DIRECTLY in one flavor, rather than switched into.
 *
 * CA, 2026-09-28: *"Can the new Score Entry modal be opened in all three flavors?"* It can —
 * `openScoreEntryDialog({ approach })` — but nothing in Storybook showed it: every modal story opened on
 * the default and only `ApproachSwitching` reached the other two, by clicking. These open cold, which is
 * how a host will open them, and each carries a recorded score so the hydration is visible per flavor.
 */
const RECORDED = {
  matchUpFormat: FORMAT,
  score: {
    sets: [
      { setNumber: 1, side1Score: 6, side2Score: 4, winningSide: 1 },
      { setNumber: 2, side1Score: 2, side2Score: 1 }
    ]
  }
};

export const InModalFreeScore = {
  name: 'Opened cold in Free Score',
  render: () =>
    harness(
      'Opened directly in Free Score, on a recorded 6-4 2-1 — not switched into.',
      dialogTrip({ approach: 'freeScore', matchUp: RECORDED })
    ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    closeAll();
    await user.click(canvasElement.querySelector<HTMLButtonElement>(OPEN_BUTTON)!);

    // The text field is the entry surface, and it carries the recorded score: this approach is the one
    // that opened EMPTY before the seed was fixed, because its whole input is text.
    await expect(inModal<HTMLInputElement>('input[data-free-score]')!.value).toBe('6-4 2-1');
    await expect(inModal(SET_CELL)).toBeUndefined();
    await expect(inModal('button[data-digit]')).toBeUndefined();

    // Same chrome as every other flavor — the endings, the band, the footer are the card's, not the
    // region's, which is the whole point of the card owning them.
    await expect(inModal(SWITCH)!.textContent).toBe('Free Score');
    await expect(inModal(BAND)!.textContent).toContain('6-4 2-1');
    await expect(inModal(CANCEL)).toBeTruthy();

    await clickIn(CANCEL);
  }
};

export const InModalDialPad = {
  name: 'Opened cold in the Dial Pad',
  render: () =>
    harness(
      'Opened directly in the Dial Pad, on a recorded 6-4 2-1 — not switched into.',
      dialogTrip({ approach: 'dialPad', matchUp: RECORDED })
    ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    closeAll();
    await user.click(canvasElement.querySelector<HTMLButtonElement>(OPEN_BUTTON)!);

    // Ten digit keys, and the rows READ rather than accept input.
    await expect(topModal()!.querySelectorAll('button[data-digit]')).toHaveLength(10);
    await expect(inModal(SET_CELL)).toBeUndefined();
    await expect([...topModal()!.querySelectorAll('.chc-sec-readout')].map((cell) => cell.textContent)).toEqual([
      '6  2',
      '4  1'
    ]);

    await expect(inModal(SWITCH)!.textContent).toBe('Dial Pad');
    await expect(inModal(BAND)!.textContent).toContain('6-4 2-1');

    await clickIn(CANCEL);
  }
};

export const ApproachSwitching = {
  name: 'The switcher — Dynamic Sets, Free Score, Dial Pad',
  render: () =>
    harness(
      'Open, type a set, then switch approach from the header. The score and any ending come with you.',
      dialogTrip((append) => ({
        onApproachChange: (approach: ScoreEntryApproach) => append(`approach → ${approach}`)
      }))
    ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    closeAll();
    await user.click(canvasElement.querySelector<HTMLButtonElement>(OPEN_BUTTON)!);

    await user.fill(inModal<HTMLInputElement>('input[data-side="1"][data-set="1"]')!, '6');
    await user.fill(inModal<HTMLInputElement>('input[data-side="2"][data-set="1"]')!, '4');

    await clickIn(SWITCH);
    const offered = [...topModal()!.querySelectorAll<HTMLElement>('[data-approach]')];
    await expect(offered.map((item) => item.dataset.approach)).toEqual(['dynamicSets', 'freeScore', 'dialPad']);
    // The active approach is listed and CHECKED rather than omitted — a menu missing its current state
    // makes the operator infer it from what is absent.
    await expect(inModal('[data-approach="dynamicSets"]')!.getAttribute('aria-pressed')).toBe('true');

    await clickIn('[data-approach="freeScore"]');

    // The typed score came across, and the switcher says where you are.
    await expect(inModal<HTMLInputElement>('input[data-free-score]')!.value).toContain('6-4');
    await expect(inModal(SWITCH)!.textContent).toBe('Free Score');
    await expect(inModal('input[data-set="1"]')).toBeUndefined();

    await clickIn(SWITCH);
    await clickIn('[data-approach="dialPad"]');

    await expect(inModal('button[data-digit="6"]')).toBeTruthy();
    await expect([...topModal()!.querySelectorAll('.chc-sec-readout')].map((cell) => cell.textContent)).toEqual([
      '6',
      '4'
    ]);

    await clickIn(CANCEL);
  }
};

export const FormatPicker = {
  name: 'The format chip — opens the real picker',
  render: () =>
    harness(
      'The format code in the header is a button. It opens this package’s matchUpFormat picker, on top.',
      dialogTrip((append) => ({
        // Present, so the chip becomes a button: without a host that can accept a change it stays inert
        // text rather than opening a picker whose choice would go nowhere.
        onFormatChange: (matchUpFormat: string) => append(`format → ${matchUpFormat}`)
      }))
    ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    closeAll();
    await user.click(canvasElement.querySelector<HTMLButtonElement>(OPEN_BUTTON)!);

    const chip = inModal<HTMLButtonElement>('button[data-action="editFormat"]')!;
    await expect(chip.dataset.format).toBe(FORMAT);
    await expect(chip.textContent).toBe('Best of 3 Sets to 6, TB to 7');
    await expect(chip.getAttribute('aria-label')).toBe('Scoring format Best of 3 Sets to 6, TB to 7 — edit');

    await user.click(chip);

    // The REAL picker — `getMatchUpFormatModal`, which was barrel-exported and wired to nothing. It opens
    // as a second cModal on top, and the card is still underneath.
    await expect(document.querySelectorAll(MODAL)).toHaveLength(2);
    await expect(document.querySelectorAll(CARD)).toHaveLength(1);

    // Dismiss the picker and the card is still there, with its score intact — the nested-modal teardown
    // that cModal gets wrong when a whole stack is closed at once.
    cModal.close();
    await expect(document.querySelectorAll(MODAL)).toHaveLength(1);
    await expect(inModal(CARD)).toBeTruthy();

    await clickIn(CANCEL);
    await expect(document.querySelector(MODAL)).toBeNull();
  }
};
