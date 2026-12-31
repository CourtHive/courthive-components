/**
 * A format code as one line of words: what the picker's controls read for it, in the host's translation of
 * the picker (`config.labels`), leaving out each control that reads its default.
 *
 * `SET3-S:6/TB7` reads "Best of 3 Sets to 6, TB to 7"; `SET3-S:6NOAD/TB7-F:TB10` reads "Best of 3 No-Ad Sets
 * to 6, TB to 7, Final set: TB to 10"; `SET7XA-S:T10P` reads "Exactly 7 Timed sets, 10 Minutes, Points,
 * Aggregate". It is for showing a format where its code would otherwise be shown, such as the score
 * entry card's format chip, so the words are the ones the picker shows when that chip opens it.
 *
 * Nothing is returned for a code that does not parse, or one the picker cannot hold exactly (it opens such a
 * code read-only): the caller then shows the code, since words that leave part of a format out misdescribe it.
 */
import { codec, resolvePickerConfig } from './pickerConfig';
import { controlText, deriveView } from './view';
import { effectiveFormat } from './pointsTotal';
import { fromCode } from './codec';

// constants and types
import type { MatchUpFormatConfig } from './pickerConfig';
import type { ControlView, SegmentView } from './view';
import type { SegmentDraft } from './types';

/** The margin every win-by control starts from, so the one a summary need not say. */
const USUAL_WIN_BY = 2;
const CLAUSE_SEPARATOR = ', ';

const words = (parts: string[]) => parts.filter(Boolean).join(' ');

/**
 * One segment's clauses. The first is what the picker's set row opens with (`lead`, No-Ad, the set type and,
 * for a standard set, the games it is played to); each one after it is a control whose value is not its default.
 *
 * The final set has no count for its type to follow (`lead` is absent), so a tiebreak played as the final set is
 * named by its own clause alone: "Final set: TB to 10", not "Final set: Tiebreak, TB to 10".
 */
function segmentClauses(view: SegmentView, segment: SegmentDraft, lead?: string[]): string[] {
  const said = (control: ControlView) => (control.visible ? controlText(control) : '');
  const noAd = segment.type === 'SET' && segment.noAd;
  const tiebreakElsewhere = view.tiebreakAt.visible && segment.tiebreakAt !== segment.setTo;
  const winBy = view.winBy.field ? segment[view.winBy.field] : USUAL_WIN_BY;
  const typeNamed = !!lead || segment.type !== 'TIEBREAK';

  return [
    words([...(lead ?? []), noAd ? said(view.advantage) : '', typeNamed ? said(view.what) : '', said(view.setTo)]),
    said(view.minutes),
    segment.based && segment.based !== 'G' ? said(view.based) : '',
    words([said(view.tiebreakTo), tiebreakElsewhere ? said(view.tiebreakAt) : '']),
    winBy === USUAL_WIN_BY ? '' : said(view.winBy),
    segment.modifier ? said(view.modifier) : '',
    said(view.outs),
    said(view.pointsTotal),
    segment.tieMargin ? said(view.tieRule) : ''
  ].filter(Boolean);
}

export function formatSummary(matchUpFormat: string | undefined, config?: MatchUpFormatConfig): string | undefined {
  // `fromCode` opens the default format for a code that does not parse; that is not this code's description
  if (!matchUpFormat || !codec.parse(matchUpFormat)) return undefined;

  const { viewConfig, labels } = resolvePickerConfig(config);
  // Every capability on: this describes the code, whatever a host's picker lets an operator choose.
  const state = fromCode(matchUpFormat, codec);
  const format = effectiveFormat(state.format);
  // Match modifiers have no control, so no words either.
  if (state.readOnlyReasons.length || format.matchMods.length) return undefined;

  const view = deriveView(state, { ...viewConfig, capabilities: undefined });
  const clauses = segmentClauses(view.set, format.set, [controlText(view.descriptor), controlText(view.count)]);
  if (format.matchRoot !== 'SET') clauses.push(controlText(view.matchRoot));
  if (format.aggregate) clauses.push(labels?.aggregate || 'Aggregate');
  if (format.gameFormat) clauses.push(controlText(view.gameFormat));
  if (format.maxMinutes) clauses.push(controlText(view.maxTime));
  if (format.finalSetEnabled) {
    const [opening, ...rest] = segmentClauses(view.finalSet, format.finalSet);
    clauses.push(`${labels?.finalSetLabel || 'Final set'}: ${opening}`, ...rest);
  }
  return clauses.join(CLAUSE_SEPARATOR);
}
