/**
 * Schedule Page — how strongly a schedule commits to a matchUp's written time.
 *
 * A time modifier is a statement about what the time means, not a note beside it. `FOLLOWED_BY`,
 * `NEXT_AVAILABLE`, `AFTER_REST` and `TO_BE_ANNOUNCED` clear `scheduledTime` when the factory writes them,
 * so one beside a time is legacy data or a record written past the engine; the annotation wins. The only
 * annotation that can stand beside a live time is `NOT_BEFORE`, and it makes the time a floor.
 */
import { factoryConstants } from 'competition-factory';

const { AFTER_REST, FOLLOWED_BY, NEXT_AVAILABLE, NOT_BEFORE, TO_BE_ANNOUNCED } = factoryConstants.timeItemConstants;

/**
 * - `firm`: a stated start.
 * - `floor`: `NOT_BEFORE`; nothing may start earlier, later is not a broken promise.
 * - `none`: the schedule states no time (no `scheduledTime`, or an annotation that withdraws it).
 */
export type TimeCommitment = 'firm' | 'floor' | 'none';

const WITHDRAWS_TIME = new Set<string>([FOLLOWED_BY, NEXT_AVAILABLE, AFTER_REST, TO_BE_ANNOUNCED]);

/** What the schedule commits to. Pure; takes only the fields it reads. */
export function commitmentOf(schedule?: { scheduledTime?: string; timeModifiers?: string[] } | null): TimeCommitment {
  if (!schedule?.scheduledTime) return 'none';
  const modifiers = schedule.timeModifiers ?? [];
  if (modifiers.some((modifier) => WITHDRAWS_TIME.has(modifier))) return 'none';
  if (modifiers.includes(NOT_BEFORE)) return 'floor';
  return 'firm';
}
