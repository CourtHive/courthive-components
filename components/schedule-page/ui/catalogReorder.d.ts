import { CatalogMatchUpItem, CatalogReorderChange } from '../types';
export interface CatalogReorderOptions {
    /** The full catalog: a block is renumbered as a whole, including matchUps the filters hide. */
    catalog: () => CatalogMatchUpItem[];
    onReorder: (change: CatalogReorderChange) => void;
}
export interface CatalogReorder {
    /** Make a card in a time group draggable and keyboard-movable within its group. */
    enable(card: HTMLElement, item: CatalogMatchUpItem): void;
    /** True while a drag that started on a reorderable card is in flight. */
    dragging(): boolean;
    /** The cards are about to be rebuilt: forget the drag and the indicator. */
    reset(): void;
    /** The cards were rebuilt: put focus back on a card moved from the keyboard, if the rebuild took it. */
    restoreFocus(): void;
}
export declare function catalogReorder(body: HTMLElement, options: CatalogReorderOptions): CatalogReorder;
