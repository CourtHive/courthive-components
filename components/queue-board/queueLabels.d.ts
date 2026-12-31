import { QueueActionKind, QueueCardState, QueueColumnKey, QueueSort } from './types';
export interface QueueBoardLabels {
    columns: Record<QueueColumnKey, string>;
    states: Record<QueueCardState, string>;
    sorts: Record<QueueSort, string>;
    actions: Record<QueueActionKind, string>;
    /** Competitive bands by code. An unknown band is shown as its code. */
    bands: Record<string, string>;
    /** The group of matchUps with no court. */
    unassigned: string;
    /** A column with no cards. */
    empty: string;
    /** The sort control's accessible name. */
    sort: string;
    /** The phone column switch's accessible name. */
    columnSwitch: string;
    /** Read after a column's count when it changed while hidden. */
    changed: string;
    /** The live (unofficial) score marker. */
    live: string;
    showPanel: string;
    hidePanel: string;
    /** Coarse time left, from the projection's minutes. */
    minutesLeft: (minutes: number) => string;
    /** A waiting card's target court: the court it goes to once that court is free. */
    forCourt: (courtName: string) => string;
}
export declare const DEFAULT_QUEUE_LABELS: QueueBoardLabels;
/** The defaults with an app's labels over them, one level deep. */
export declare function queueLabels(labels?: Partial<QueueBoardLabels>): QueueBoardLabels;
