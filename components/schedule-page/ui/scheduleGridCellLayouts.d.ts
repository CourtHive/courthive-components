import { ScheduleCellConfig, ScheduleCellData, ScheduleCellLayout, ScheduleCellLayoutLabels, ScheduleCellSet } from '../types';
/** Above this many courts the fixed layouts run out of width and the classic cell is the better default. */
export declare const LAYOUT_COURT_LIMIT = 10;
/** The layout a grid of `courtCount` courts starts in, until the operator chooses one. */
export declare function defaultScheduleCellLayout(courtCount: number): ScheduleCellLayout;
/** What a layout says about where a matchUp is in its day. Drives the fill, not only the label. */
export type ScheduleCellState = 'done' | 'live' | 'incomplete' | 'called' | 'waiting' | 'bye' | 'off' | 'scheduled';
export declare const DEFAULT_LAYOUT_LABELS: ScheduleCellLayoutLabels;
/** The state, and the key of the word that names it (none while a matchUp is simply scheduled). */
export declare function scheduleCellState(data: ScheduleCellData): {
    state: ScheduleCellState;
    label?: keyof ScheduleCellLayoutLabels;
};
/** One side's scores, set by set. `lost` carries the tiebreak points the side lost the set with. */
export type SideSetScore = {
    text: string;
    tiebreak?: string;
    won: boolean;
};
/**
 * A side's set scores from the structured sets. A set tiebreak shows the loser's tiebreak points
 * beside the loser's games (`7  6⁴`), the way a draw does; a match tiebreak has no games, so its
 * points are the score.
 */
export declare function sideSetScores(sets: readonly ScheduleCellSet[] | undefined, sideNumber: 1 | 2): SideSetScore[];
type Helpers = {
    formatName: (name: string | undefined, format?: string) => string;
};
/** Fill a matchUp cell in one of the fixed layouts. The caller has built and classed the cell. */
export declare function fillLayoutCell(cell: HTMLElement, data: ScheduleCellData, cfg: ScheduleCellConfig, helpers: Helpers): void;
export {};
