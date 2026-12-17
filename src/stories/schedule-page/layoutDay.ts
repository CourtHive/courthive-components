/**
 * One invented day on six courts for the fixed grid cell layouts: every state a cell can be in,
 * side by side. The names are made up; no tournament record is involved.
 */
import { buildScheduleGridCell, DEFAULT_SCHEDULE_CELL_CONFIG } from '../../components/schedule-page';

// constants and types
import type { ScheduleCellData, ScheduleCellLayout, ScheduleCellSet } from '../../components/schedule-page';

const WS = "Women's Singles";
const MS = "Men's Singles";
const XD = 'Mixed Doubles';
const GENDER: Record<string, string> = { [WS]: 'FEMALE', [MS]: 'MALE', [XD]: 'MIXED' };
const NOT_BEFORE = 'NOT_BEFORE';

// As the factory's round naming policy delivers them: a full name and the short one the cells show.
const ROUND_NAMES: Record<string, string> = { R32: 'Round of 32', QF: 'Quarterfinal' };

type Side = [name: string, seed?: number];
const set = (side1Score: number, side2Score: number, tiebreak?: [number, number]): ScheduleCellSet => ({
  side1Score,
  side2Score,
  side1TiebreakScore: tiebreak?.[0],
  side2TiebreakScore: tiebreak?.[1],
  winningSide: side1Score > side2Score ? 1 : 2
});

let count = 0;
function matchUp(
  eventName: string,
  abbreviatedRoundName: string,
  scheduledTime: string | undefined,
  sides: Side[],
  more: Partial<ScheduleCellData> = {}
): ScheduleCellData {
  count += 1;
  const { schedule, ...rest } = more;
  return {
    matchUpId: `day-${count}`,
    drawId: eventName,
    eventName,
    roundName: ROUND_NAMES[abbreviatedRoundName] ?? abbreviatedRoundName,
    abbreviatedRoundName,
    gender: GENDER[eventName],
    matchUpStatus: 'TO_BE_PLAYED',
    sides: sides.map(([participantName, seedNumber], i) => ({ sideNumber: i + 1, participantName, seedNumber })),
    schedule: { scheduledTime, ...schedule },
    ...rest
  };
}

export const DAY = {
  final: matchUp(WS, 'R32', '09:00', [['Sofia Marchetti', 3], ['Harper Lindqvist']], {
    matchUpStatus: 'COMPLETED',
    winningSide: 1,
    score: { scoreStringSide1: '6-3 6-4', sets: [set(6, 3), set(6, 4)] }
  }),
  finalTiebreak: matchUp(MS, 'R32', '09:00', [['Mateo Quintana', 1], ['Julian Aldridge']], {
    matchUpStatus: 'COMPLETED',
    winningSide: 1,
    score: { scoreStringSide1: '7-6(4) 6-2', sets: [set(7, 6, [7, 4]), set(6, 2)] }
  }),
  finalThreeSets: matchUp(WS, 'R32', '09:00', [['Naomi Okafor'], ['Elena Vasquez-Ruiz', 6]], {
    matchUpStatus: 'COMPLETED',
    winningSide: 2,
    score: {
      scoreStringSide1: '4-6 6-3 [8-10]',
      sets: [set(4, 6), set(6, 3), { side1TiebreakScore: 8, side2TiebreakScore: 10, winningSide: 2 }]
    }
  }),
  retired: matchUp(MS, 'R32', '09:00', [['Tomas Novak'], ['Rafael Oduya']], {
    matchUpStatus: 'RETIRED',
    winningSide: 1,
    score: { scoreStringSide1: '6-2 3-0', sets: [set(6, 2), { side1Score: 3, side2Score: 0 }] }
  }),
  live: matchUp(WS, 'R32', '09:30', [['Priya Raman', 8], ['Chloe Beaumont']], {
    matchUpStatus: 'IN_PROGRESS',
    score: { scoreStringSide1: '6-4 3-2', sets: [set(6, 4), { side1Score: 3, side2Score: 2 }] }
  }),
  liveEarly: matchUp(MS, 'R32', '09:30', [['Leo Hartmann'], ['Daniel Yoon', 5]], {
    matchUpStatus: 'IN_PROGRESS',
    score: { scoreStringSide1: '2-4', sets: [{ side1Score: 2, side2Score: 4 }] }
  }),
  liveDoubles: matchUp(XD, 'QF', '10:30', [['Tanabe / Reyes'], ['Whitlock / Dunne']], {
    matchUpStatus: 'IN_PROGRESS',
    score: { scoreStringSide1: '1-0', sets: [{ side1Score: 1, side2Score: 0 }] }
  }),
  called: matchUp(MS, 'R32', '10:30', [['Marcus Bell', 4], ['Andre Kovac']], {
    schedule: { calledAt: '2026-01-10T15:25:00Z' }
  }),
  waiting: matchUp(WS, 'R32', '10:30', [['Ingrid Solberg'], ['Maya Castellanos', 2]], {
    timeLate: { label: '+25m', title: 'Scheduled 10:30, 25m ago.' }
  }),
  notBefore: matchUp(WS, 'R32', '11:00', [['Tess Whitlock'], ['Aiko Tanabe']], {
    schedule: { timeModifiers: [NOT_BEFORE] },
    scheduleState: 'WARNING'
  }),
  followedBy: matchUp(MS, 'R16', undefined, [['Mateo Quintana', 1]], {
    schedule: { timeModifiers: ['FOLLOWED_BY'] },
    potentialParticipants: [[{ participantName: 'Leo Hartmann' }, { participantName: 'Daniel Yoon' }]]
  }),
  practice: { matchUpId: '', isBlocked: true, booking: { bookingType: 'PRACTICE', notes: '10:30 – 11:30' } },
  scheduled: matchUp(WS, 'R16', '12:00', [
    ['Sofia Marchetti', 3],
    ['Elena Vasquez-Ruiz', 6]
  ]),
  oneOpen: matchUp(MS, 'R16', '12:00', [['Tomas Novak']], {
    potentialParticipants: [[{ participantName: 'Marcus Bell' }, { participantName: 'Andre Kovac' }]]
  }),
  empty: { matchUpId: '' },
  doubles: matchUp(XD, 'QF', '12:30', [['Okafor / Aldridge'], ['Beaumont / Oduya']], {
    schedule: { timeModifiers: [NOT_BEFORE] }
  }),
  undecided: matchUp(WS, 'R16', '13:00', [], {
    potentialParticipants: [
      [{ participantName: 'Priya Raman' }, { participantName: 'Chloe Beaumont' }],
      [{ participantName: 'Ingrid Solberg' }, { participantName: 'Maya Castellanos' }]
    ]
  })
} satisfies Record<string, ScheduleCellData>;

/** Rows of the grid, six courts each. */
export const DAY_ROWS: ScheduleCellData[][] = [
  [DAY.final, DAY.finalTiebreak, DAY.finalThreeSets, DAY.retired, DAY.live, DAY.liveEarly],
  [DAY.liveDoubles, DAY.called, DAY.waiting, DAY.notBefore, DAY.followedBy, DAY.practice],
  [DAY.scheduled, DAY.oneOpen, DAY.empty, DAY.doubles, DAY.empty, DAY.undecided]
];

/** The day as a grid with no ruled lines: the gaps between cells are the grid. */
export function buildLayoutDay(layout: ScheduleCellLayout, courts = 6, compact = false): HTMLElement {
  const host = document.createElement('div');
  host.dataset.layoutDay = layout;
  host.style.cssText = `display: grid; grid-template-columns: 2rem repeat(${courts}, minmax(0, 1fr)); gap: 10px; padding: 24px; background: var(--sp-bg); color: var(--sp-text); min-width: ${courts * 13}rem;`;
  const label = (text: string, extra = '') => {
    const node = document.createElement('div');
    node.textContent = text;
    node.style.cssText = `font-size: 0.75rem; font-weight: 600; color: var(--sp-muted); ${extra}`;
    return node;
  };
  host.append(label(''));
  for (let court = 1; court <= courts; court++)
    host.append(label(`Court ${court}`, 'letter-spacing: 0.06em; text-transform: uppercase; padding: 0 4px;'));
  const config = { ...DEFAULT_SCHEDULE_CELL_CONFIG, layout, compact };
  if (compact) host.dataset.compact = 'true';
  DAY_ROWS.forEach((cells, index) => {
    host.append(label(String(index + 1), 'text-align: center; padding-top: 14px;'));
    for (const data of cells.slice(0, courts)) {
      const cell = buildScheduleGridCell(data, config);
      cell.dataset.testCell = Object.entries(DAY).find(([, value]) => value === data)?.[0] ?? '';
      host.append(cell);
    }
  });
  return host;
}

/**
 * Every highlight a grid cell can carry, on a still-to-play cell and on a filled live one: the search
 * match, the five schedule issue states, the two hover highlights, and the kind of inset mark a host
 * adds itself (TMX marks a planned and a locked matchUp that way).
 */
const SEARCH_MATCH = 'spl-cell--search-match';
export const HIGHLIGHTS: { name: string; data: ScheduleCellData; className?: string; style?: string }[] = [
  { name: 'plain', data: DAY.scheduled },
  { name: 'search', data: DAY.scheduled, className: SEARCH_MATCH },
  { name: 'searchLive', data: DAY.live, className: SEARCH_MATCH },
  { name: 'searchFinal', data: DAY.final, className: SEARCH_MATCH },
  { name: 'error', data: { ...DAY.scheduled, scheduleState: 'ERROR' } },
  { name: 'conflict', data: { ...DAY.scheduled, scheduleState: 'CONFLICT' } },
  { name: 'warning', data: { ...DAY.scheduled, scheduleState: 'WARNING' } },
  { name: 'issue', data: { ...DAY.scheduled, scheduleState: 'ISSUE' } },
  { name: 'doubleBooking', data: { ...DAY.scheduled, issueType: 'DOUBLE_BOOKING' } },
  { name: 'errorLive', data: { ...DAY.live, scheduleState: 'ERROR' } },
  { name: 'errorCalled', data: { ...DAY.called, scheduleState: 'ERROR' } },
  { name: 'conflictHover', data: DAY.scheduled, className: 'spl-cell--conflict-highlight' },
  { name: 'relatedHover', data: DAY.scheduled, className: 'spl-related-highlight' },
  { name: 'hostEdge', data: DAY.scheduled, style: 'box-shadow: inset 3px 0 0 var(--sp-accent);' },
  { name: 'hostRing', data: DAY.called, style: 'box-shadow: inset 0 0 0 2px var(--sp-warn);' }
];

export function buildLayoutHighlights(layout: ScheduleCellLayout): HTMLElement {
  const host = document.createElement('div');
  host.dataset.layoutHighlights = layout;
  host.style.cssText =
    'display: grid; grid-template-columns: repeat(5, 16rem); gap: 10px 10px; padding: 24px; background: var(--sp-bg); color: var(--sp-text);';
  const config = { ...DEFAULT_SCHEDULE_CELL_CONFIG, layout };
  for (const { name, data, className, style } of HIGHLIGHTS) {
    const slot = document.createElement('div');
    slot.style.cssText = 'display: flex; flex-direction: column; gap: 4px;';
    const label = document.createElement('div');
    label.textContent = name;
    label.style.cssText = 'font-size: 0.6875rem; font-weight: 600; color: var(--sp-muted);';
    const cell = buildScheduleGridCell(data, config);
    cell.dataset.testCell = name;
    if (className) cell.classList.add(className);
    if (style) cell.style.cssText += style;
    slot.append(label, cell);
    host.append(slot);
  }
  return host;
}
