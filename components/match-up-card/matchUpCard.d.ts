export type CardTimeStatus = 'ok' | 'warn' | 'alert';
/**
 * A scheduled time that has passed. `label` is the elapsed time the host has already formatted
 * (`+25m`); `title` says the same in words for hover and assistive technology. The host decides
 * when a time counts as late; the card only draws it.
 */
export type CardTimeLate = Readonly<{
    label: string;
    title?: string;
}>;
export type MatchUpCardSide = Readonly<{
    name: string;
    seed?: string;
    qualifier?: string;
    winner?: string;
    scores?: readonly Readonly<{
        label: string;
        text: string;
    }>[];
}>;
export type SharedMatchUpCardData = Readonly<{
    id: string;
    accessibleName?: string;
    scoreText?: string;
    title?: string;
    names?: string;
    sides?: readonly MatchUpCardSide[];
    meta?: string;
    chips?: readonly Readonly<{
        text: string;
        kind: string;
        tone?: string;
    }>[];
    time?: string;
    timeStatus?: CardTimeStatus;
    timeTitle?: string;
    timeLate?: CardTimeLate;
    roundOffset?: number;
    /** Event gender (`MALE` | `FEMALE` | `MIXED`). Colours the sides line, as the schedule grid colours names. */
    gender?: string;
}>;
/**
 * Where activation lives. `root`: the card itself is the `<button>` (a self-contained row).
 * `inner`: the card is a container and a `<button>` inside it holds the display content, so a host
 * can append its own content (badges, extras) to the card without putting it inside the button,
 * where it would be invalid, unreachable to assistive technology and unable to take its own clicks.
 */
export type CardActivator = 'root' | 'inner';
/** Shared presentation primitive. No catalog state, drag, highlighting, transport or factory imports. */
export declare function buildSharedMatchUpCard(data: SharedMatchUpCardData, options?: {
    onActivate?: () => void;
    compact?: boolean;
    activator?: CardActivator;
}): HTMLElement;
/**
 * Mark, update or clear the lateness on a built card's time header, in place. A host calls this on
 * its clock tick, so a card ages without being rebuilt (a rebuild would cancel a drag in progress
 * and re-run the host's per-card work). A card with no time header is left alone.
 */
export declare function setCardTimeLate(card: HTMLElement, late?: CardTimeLate): void;
