/**
 * Queue board — the words it draws. English defaults; an app passes its translations as `labels`, the same way it
 * passes the score-entry dialog's.
 */
import type { QueueActionKind, QueueCardState, QueueColumnKey, QueueSort } from './types';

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

export const DEFAULT_QUEUE_LABELS: QueueBoardLabels = {
  columns: { waiting: 'Waiting', onCourt: 'On court', completed: 'Completed' },
  states: {
    notReady: 'Not ready',
    readyToScore: 'Ready',
    suspended: 'Suspended',
    incomplete: 'Incomplete',
    called: 'Called',
    live: 'Live',
    complete: 'Completed'
  },
  sorts: {
    event: 'Event',
    draw: 'Draw',
    round: 'Round',
    structure: 'Structure',
    time: 'Time',
    status: 'Status',
    court: 'By court',
    finishingNext: 'Finishing next',
    finish: 'Order of finish',
    competitiveness: 'Competitiveness'
  },
  actions: { score: 'Score', call: 'Call', court: 'Court', uncall: 'Uncall', moveUp: 'Move up', moveDown: 'Move down' },
  forCourt: (courtName: string) => `For ${courtName}`,
  bands: { COMPETITIVE: 'Competitive', ROUTINE: 'Routine', DECISIVE: 'Decisive', WALKOVER: 'Walkover' },
  unassigned: 'No court',
  empty: 'Nothing here',
  sort: 'Sort',
  columnSwitch: 'Columns',
  changed: 'changed',
  live: 'Live',
  showPanel: 'Show panel',
  hidePanel: 'Hide panel',
  minutesLeft: (minutes) => (minutes <= 2 ? 'Finishing' : `About ${Math.max(5, Math.round(minutes / 5) * 5)} min`)
};

/** The defaults with an app's labels over them, one level deep. */
export function queueLabels(labels?: Partial<QueueBoardLabels>): QueueBoardLabels {
  const merged: any = { ...DEFAULT_QUEUE_LABELS };
  for (const [key, value] of Object.entries(labels ?? {})) {
    const base = (DEFAULT_QUEUE_LABELS as any)[key];
    merged[key] =
      base && typeof base === 'object' && value && typeof value === 'object' ? { ...base, ...value } : value;
  }
  return merged;
}
