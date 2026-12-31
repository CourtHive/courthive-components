import { QueueActionHandler, QueueProgressRenderer } from './queueCard';
import { QueueBoardLabels } from './queueLabels';
import { QueueBoard, QueueColumnKey, QueueSort } from './types';
import { Composition } from '../../types';
export type QueuePanelSide = 'left' | 'right';
export interface QueueBoardOptions {
    labels?: Partial<QueueBoardLabels>;
    onAction: QueueActionHandler;
    onSortChange?: (column: QueueColumnKey, sort: QueueSort) => void;
    /** Draws an On court card's progress; without it the slot shows only the time left. */
    renderProgress?: QueueProgressRenderer;
    /** Panels the app fills, shown above 1440px. */
    panels?: Partial<Record<QueuePanelSide, HTMLElement>>;
    /** Remembers the phone column and the panels' collapse in localStorage under this key. */
    storageKey?: string;
    /** How each card draws its matchUp. Default: the Scoreboard composition, without connectors. */
    composition?: Composition;
}
export interface QueueBoardHandle {
    element: HTMLElement;
    update: (board: QueueBoard) => void;
    /** The column the phone switch shows. */
    setActiveColumn: (column: QueueColumnKey) => void;
    activeColumn: () => QueueColumnKey;
    destroy: () => void;
}
export declare function createQueueBoard(options: QueueBoardOptions): QueueBoardHandle;
