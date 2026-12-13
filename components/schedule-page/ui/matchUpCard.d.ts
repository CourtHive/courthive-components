import { CardTimeLate, CardTimeStatus } from '../../match-up-card/matchUpCard';
import { CatalogMatchUpItem } from '../types';
export type { CardTimeLate, CardTimeStatus } from '../../match-up-card/matchUpCard';
export { setCardTimeLate } from '../../match-up-card/matchUpCard';
export interface MatchUpCardCallbacks {
    onClick?: (matchUp: CatalogMatchUpItem) => void;
}
export interface MatchUpCardOptions {
    prominentTime?: boolean;
    renderExtra?: (matchUp: CatalogMatchUpItem) => HTMLElement | null;
    roundOffset?: number;
    timeStatus?: CardTimeStatus;
    timeTitle?: string;
    /** The time has passed and the matchUp is still waiting. Needs `prominentTime`. See `CardTimeLate`. */
    timeLate?: CardTimeLate;
    relatedMatchUpIds?: (item: CatalogMatchUpItem) => string[];
}
export declare function buildMatchUpCard(item: CatalogMatchUpItem, callbacks: MatchUpCardCallbacks, options?: MatchUpCardOptions): HTMLElement;
