/**
 * - `firm`: a stated start.
 * - `floor`: `NOT_BEFORE`; nothing may start earlier, later is not a broken promise.
 * - `none`: the schedule states no time (no `scheduledTime`, or an annotation that withdraws it).
 */
export type TimeCommitment = 'firm' | 'floor' | 'none';
/** What the schedule commits to. Pure; takes only the fields it reads. */
export declare function commitmentOf(schedule?: {
    scheduledTime?: string;
    timeModifiers?: string[];
} | null): TimeCommitment;
