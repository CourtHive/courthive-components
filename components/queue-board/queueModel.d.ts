import { CatalogMatchUpItem } from '../schedule-page/types';
import { CompletedSort, QueueAction, QueueBoard, QueueCard, QueueCardState, QueueGroup, QueueProjection, QueueSorts, FinishingOrderMemory, OnCourtSort, WaitingSort } from './types';
/** The catalog's own order (the scheduled catalog's grouping select). */
export declare const WAITING_SORTS: WaitingSort[];
export declare const ON_COURT_SORTS: OnCourtSort[];
export declare const COMPLETED_SORTS: CompletedSort[];
/** The group of matchUps with no court: listed after every court. */
export declare const UNASSIGNED_GROUP = "unassigned";
/** An ungrouped list's one group. */
export declare const ALL_GROUP = "all";
export interface QueueModelInputs {
    /** The calendar date the board shows. */
    date: string;
    /** The day's matchUps as a schedule returns them (inContext, with `schedule`). Duplicates are dropped. */
    matchUps: any[];
    sorts: QueueSorts;
    /** Courts in their natural order (the grid's column order). */
    courtIds?: string[];
    /** The catalog card a Waiting matchUp becomes (the catalog's own mapping). */
    toCatalogItem: (matchUp: any) => CatalogMatchUpItem;
    /**
     * The matchUp's day state. Pass the app's own classifier so the Queue and its other day views count alike; the
     * default applies the same rules (`queueStateOf`).
     */
    stateOf?: (matchUp: any) => QueueCardState;
    /** The calendar day an ISO instant falls on, on the venue's clock. Used by the default `stateOf`. */
    dayOf?: (iso: string) => string | undefined;
    /** Waiting matchUps in readiness order; identity when omitted. */
    orderWaiting?: (matchUps: any[]) => any[];
    /** A live score to show in place of the official one. */
    liveScoreFor?: (matchUpId: string) => string | undefined;
    /** Completed sets of a matchUp, including a live score's; defaults to the official score's decided sets. */
    setsPlayedFor?: (matchUp: any) => number;
    /** The competitive band of a decided matchUp, or undefined when it has none. */
    competitivenessOf?: (matchUp: any) => {
        band: string;
        pctSpread?: number;
    } | undefined;
    /** Finish projections by matchUpId, for Finishing next and the progress slot. */
    projections?: Record<string, QueueProjection | undefined>;
    /** The Finishing next order the previous build settled (`board.finishingOrder`). */
    finishingOrder?: FinishingOrderMemory;
    /** Whether a card offers score entry; refusals are the app's. Default: yes. */
    canScore?: (matchUp: any) => boolean;
    /**
     * Whether a waiting matchUp can be called. Default: when it is ready and its court, if it has one, has no live
     * matchUp. A ready matchUp without a court is offered Call too; the app asks which court.
     */
    canCall?: (matchUp: any) => boolean;
    /** Whether a waiting matchUp offers a target court. Default: when it is not ready or ready. */
    canPickCourt?: (matchUp: any) => boolean;
    /** Whether a called matchUp with no score offers Uncall. Default: yes. */
    canUncall?: (matchUp: any) => boolean;
}
export interface QueueModelResult extends QueueBoard {
    /** Hold this and pass it back as `finishingOrder` on the next build. */
    finishingOrder?: FinishingOrderMemory;
}
/**
 * The day state of a schedule matchUp. Precedence: complete, incomplete, suspended, live, called, ready, not ready.
 * A call belongs to today only when it was made on the day the matchUp is scheduled, read on `dayOf`'s clock: a call
 * survives a reschedule as a record, and a call from an earlier day does not put a match on court today.
 */
export declare function queueStateOf(matchUp: any, dayOf?: (iso: string) => string | undefined): QueueCardState;
/** The day's matchUps for the board: on `date`, no byes, each once. */
export declare function queueMatchUps(matchUps: any[], date: string): any[];
/** Completed sets of a matchUp's official score. */
export declare function decidedSets(matchUp: any): number;
/**
 * Move up and move down, where the catalog's reorder works: within a time block, in the time grouping. A card at the
 * top of its block cannot move up, one at the bottom cannot move down; both are shown, disabled. A block of one, or
 * a card with no time, offers no move.
 */
export declare function moveActions(groupBy: WaitingSort, index: number, blockSize: number, timed: boolean): QueueAction[];
/** Cards grouped by court, courts in natural order, no court last; each court's cards sorted by `within`. */
export declare function groupByCourt(cards: QueueCard[], courtIds: string[] | undefined, within: (a: QueueCard, b: QueueCard) => number): QueueGroup[];
/**
 * The projected order: the least time left first. A card with no projection follows those with one (live first),
 * and a called match with no score comes last, in the order it was called. Ties fall to the court, then the id.
 */
export declare function projectedOrder(cards: QueueCard[], inputs: Pick<QueueModelInputs, 'projections' | 'courtIds'>): QueueCard[];
/**
 * Finishing next, steady between set ends. With no memory, or when any card still on court has completed a set since
 * the order was settled, the order is the projected one. Otherwise each card keeps its place; a card that has just
 * come on court joins after the last kept card that precedes it in the projected order, and a card that has left is
 * dropped.
 */
export declare function settleFinishingOrder(cards: QueueCard[], setsPlayed: Record<string, number>, projected: QueueCard[], memory?: FinishingOrderMemory): FinishingOrderMemory;
/** Closest first (higher spread); matchUps with no band (walkovers, defaults) last, in either direction. */
export declare function compareCompetitiveness(a: QueueCard, b: QueueCard, reversed?: boolean): number;
export declare function sortCompleted(cards: QueueCard[], sorts: QueueSorts, courtIds?: string[]): QueueGroup[];
/** The whole board for `inputs.date`. */
export declare function buildQueueModel(inputs: QueueModelInputs): QueueModelResult;
