import { QueueAction, QueueCard, QueueCardProgress, QueueColumnKey } from './types';
import { QueueBoardLabels } from './queueLabels';
import { Composition } from '../../types';
export type QueueActionHandler = (action: QueueAction, card: QueueCard) => void;
/** Draws a progress bar for an On court card; the board leaves the slot empty when none is given. */
export type QueueProgressRenderer = (progress: QueueCardProgress, card: QueueCard) => HTMLElement | undefined;
export interface QueueCardOptions {
    column: QueueColumnKey;
    labels: QueueBoardLabels;
    onAction: QueueActionHandler;
    renderProgress?: QueueProgressRenderer;
    /** How the matchUp itself is drawn. Default: Scoreboard. */
    composition?: Composition;
}
export declare function buildQueueCard(card: QueueCard, options: QueueCardOptions): HTMLElement;
