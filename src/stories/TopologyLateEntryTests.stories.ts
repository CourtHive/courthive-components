/**
 * Late entry into MAIN and qualifying paths — play tests (CA, 2026-11-18,
 * Mentat/planning/2026-11-17-qualifying-entry-routing.md).
 *
 * A staggered qualifying event (generated): 24 direct entries, a stronger qualifying field of 16 sending 8 to R3 and a
 * weaker of 32 sending 8 to R1. The host's fit is asked with 8 seeds, as TMX asks it with its seeding policy's count.
 *
 * Run as tests: `pnpm test:stories src/stories/TopologyLateEntryTests.stories.ts`
 */
import '../styles/theme.css';
import '../styles/schematic.css';
import '../components/topology-builder/ui/topology-builder.css';

import { topologyToDrawOptions } from '../components/topology-builder/domain/topologyToDrawOptions';
import { TopologyBuilderControl } from '../components/topology-builder';
import { mocksEngine, tournamentEngine } from 'competition-factory';
import { user } from './helpers/trustedUser';
import { expect } from 'storybook/test';

import type { TopologyState } from '../components/topology-builder';
import type { Meta, StoryObj } from '@storybook/html-vite';

const meta: Meta = {
  title: 'Draws/Topology Builder/Tests/Late Entry',
  tags: ['!dev']
};
export default meta;
type Story = StoryObj;

const ROW = '.tb-acceptance-row';
const SLOT = '.tb-acceptance-slot';
const PANEL = '.tb-acceptance';
const QUALIFYING_TOGGLE = '.tb-acceptance-toggle[data-stage="QUALIFYING"]';
const FLAGGED = 'tb-card--warning';
const at = { x: 0, y: 0 };
/**
 * `parallel`: a third structure beside the weaker field, into R1 too: the two share that round's pool of entries.
 * `overCapacity`: the third beside the stronger field instead, into R3, whose 8 positions the stronger field fills.
 */
type Shape = 'parallel' | 'overCapacity';
const staggered = (shape?: Shape): Partial<TopologyState> => ({
  drawName: 'Staggered',
  nodes: [
    { id: 'main', structureName: 'Main', stage: 'MAIN', structureType: 'FEED_IN', drawSize: 40, position: at },
    {
      id: 'strong',
      structureName: 'Stronger',
      stage: 'QUALIFYING',
      structureType: 'SINGLE_ELIMINATION',
      drawSize: 16,
      qualifyingPositions: 8,
      position: at
    },
    {
      id: 'weak',
      structureName: 'Weaker',
      stage: 'QUALIFYING',
      structureType: 'SINGLE_ELIMINATION',
      drawSize: 32,
      qualifyingPositions: 8,
      position: at
    },
    ...(shape
      ? [
          {
            id: 'other',
            structureName: 'Other',
            stage: 'QUALIFYING' as const,
            structureType: 'SINGLE_ELIMINATION',
            drawSize: 8,
            qualifyingPositions: 2,
            position: at
          }
        ]
      : [])
  ],
  edges: [
    { id: 's-m', sourceNodeId: 'strong', targetNodeId: 'main', linkType: 'WINNER', targetRoundNumber: 3 },
    { id: 'w-m', sourceNodeId: 'weak', targetNodeId: 'main', linkType: 'WINNER', targetRoundNumber: 1 },
    ...(shape
      ? [
          {
            id: 'o-m',
            sourceNodeId: 'other',
            targetNodeId: 'main',
            linkType: 'WINNER' as const,
            targetRoundNumber: shape === 'overCapacity' ? 3 : 1
          }
        ]
      : [])
  ],
  selectedNodeId: null,
  selectedEdgeId: null
});

let control: TopologyBuilderControl;
function mount(shape?: Shape): HTMLElement {
  const generated: any = mocksEngine.generateTournamentRecord({
    participantsProfile: { participantsCount: 72 },
    eventProfiles: [{ eventName: 'Staggered' }]
  });
  tournamentEngine.setState(generated.tournamentRecord);
  const eventId: string = generated.eventIds[0];
  const ids = tournamentEngine.getParticipants().participants.map((p: any) => p.participantId);
  tournamentEngine.addEventEntries({ eventId, participantIds: ids.slice(0, 24) });
  // no path is set on any entry: the builder's bands decide them, as they do in TMX
  tournamentEngine.addEventEntries({ eventId, participantIds: ids.slice(24), entryStage: 'QUALIFYING' });

  const element = document.createElement('div');
  element.style.height = '760px';
  element.style.display = 'flex';
  element.style.flexDirection = 'column';
  control = new TopologyBuilderControl({
    initialState: staggered(shape),
    hideTemplates: true,
    // the parallel shapes show Generate: it is what an error disables
    hideGenerate: !shape,
    footer: true,
    mode: 'fit',
    // the fit is asked of the entries with the paths the bands give them, from the first fit on (the host has no
    // handle on the control while it is being built)
    drawFit: (state, trial) => {
      const { drawOptions } = topologyToDrawOptions(state);
      const paths = new Map(
        (trial?.qualifyingPaths ?? []).flatMap(({ participantIds, roundTarget, entryStageSequence }) =>
          participantIds.map((id) => [id, { roundTarget, entryStageSequence }] as const)
        )
      );
      const drawEntries = tournamentEngine
        .getEvent({ eventId })
        .event.entries.map((entry: any) => ({ ...entry, ...paths.get(entry.participantId) }));
      return (tournamentEngine as any).getDrawFit({ ...drawOptions, seedsCount: 8, drawEntries, eventId });
    },
    // each stage's entries in entry order, as a host would rank them for its acceptance line
    acceptance: {
      entries: (stage) =>
        tournamentEngine
          .getEvent({ eventId })
          .event.entries.filter((entry: any) => (entry.entryStage ?? 'MAIN') === stage)
          .map((entry: any, rankOrder: number) => ({
            rankOrder,
            entryStage: stage,
            participantId: entry.participantId,
            name: `Player ${rankOrder + 1}`,
            entryStatus: entry.entryStatus
          }))
    }
  });
  control.render(element);
  control.autoLayout();
  return element;
}

const card = (root: HTMLElement, name: string) =>
  [...root.querySelectorAll<HTMLElement>('.tb-card')].find(
    (c) => c.querySelector('.tb-card-name')?.textContent === name
  )!;
const advance = (root: HTMLElement, name: string) => card(root, name).querySelector('.tb-card-advance')?.textContent;

export const SeedsAndLateQualifiers: Story = {
  render: () => mount(),
  play: async ({ canvasElement }) => {
    // 8 seeds take the 40's 8 R3 positions: the stronger field's 8 qualifiers have none
    const note = card(canvasElement, 'Main').querySelector('.tb-late-entry')!;
    await expect(note.querySelector('.tb-late-entry-text')!.textContent).toBe(
      'R3 needs 16 places, has 8 · 8 seeds, 8 qualifiers'
    );
    const stack = note.querySelector<HTMLButtonElement>('.tb-late-entry-stack')!;
    await expect(stack.textContent).toBe('Seeds enter at R4 → 48');

    // one more feed round after R3: the seeds enter at R4, the stronger qualifiers keep R3
    await user.click(stack);
    await expect(card(canvasElement, 'Main').querySelector('.tb-card-size')!.textContent).toBe('×48');
    await expect(control.getState().nodes.find((n) => n.id === 'main')!.structureOptions).toEqual({
      feedRoundsProfile: [8, 8]
    });
    await expect(card(canvasElement, 'Main').querySelector('.tb-late-entry')).toBeNull();

    // a size step describes another draw: the stacked rounds go with it
    const sizeDown = card(canvasElement, 'Main').querySelector<HTMLButtonElement>(
      '.tb-fit-stepper[data-lever="size"] .tb-fit-step[data-direction="down"]'
    )!;
    await user.click(sizeDown);
    await expect(control.getState().nodes.find((n) => n.id === 'main')!.structureOptions).toBeUndefined();
  }
};

export const QualifyingPaths: Story = {
  render: () => mount(),
  play: async ({ canvasElement }) => {
    // each qualifying card says where it leads, and its sections: one per qualifier
    await expect(advance(canvasElement, 'Stronger')).toBe('Qualifying → R3 · 8 sections of 2');
    await expect(advance(canvasElement, 'Weaker')).toBe('Qualifying → R1 · 8 sections of 4');
  }
};

const generate = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === 'Generate Draw')!;

export const ParallelQualifyingSharesAPool: Story = {
  render: () => mount('parallel'),
  play: async ({ canvasElement }) => {
    // a second structure into R1 is a valid shape: no card is flagged, and Generate is offered
    for (const name of ['Main', 'Stronger', 'Weaker', 'Other'])
      await expect(card(canvasElement, name).classList.contains(FLAGGED)).toBe(false);
    await expect(generate(canvasElement).disabled).toBe(false);

    // the two cards into R1 draw from one pool, as long as their sizes together; the R3 card keeps its own
    await expect(advance(canvasElement, 'Weaker')).toBe('Qualifying → R1 · 8 sections of 4 · shared pool of 40');
    await expect(advance(canvasElement, 'Other')).toBe('Qualifying → R1 · 2 sections of 4 · shared pool of 40');
    await expect(advance(canvasElement, 'Stronger')).toBe('Qualifying → R3 · 8 sections of 2');

    // the qualifying list: one band for the shared pool, named for both cards
    await user.click(canvasElement.querySelector<HTMLButtonElement>(QUALIFYING_TOGGLE)!);
    const panel = [...document.querySelectorAll<HTMLElement>(PANEL)].find((p) => p.dataset.stage === 'QUALIFYING')!;
    const dividers = [...panel.querySelectorAll<HTMLElement>(SLOT)];
    await expect(dividers.map((d) => d.textContent)).toEqual([
      'Stronger · Qualifying → R3 · 16',
      'Weaker + Other · Qualifying → R1 · 40 shared'
    ]);
    await expect(dividers.map((d) => d.dataset.shared)).toEqual([undefined, 'true']);

    // the paths the host writes on Generate: each of the 48 entries once, the shared pool's as one assignment
    const assignments = control.qualifyingPathAssignments();
    await expect(
      assignments.map(({ structureNames, participantIds, roundTarget, entryStageSequence }) => [
        structureNames,
        participantIds.length,
        roundTarget,
        entryStageSequence
      ])
    ).toEqual([
      [['Stronger'], 16, 3, 1],
      [['Weaker', 'Other'], 32, 1, 1]
    ]);
    await expect(new Set(assignments.flatMap(({ participantIds }) => participantIds)).size).toBe(48);
  }
};

export const ParallelQualifyingOverCapacity: Story = {
  render: () => mount('overCapacity'),
  play: async ({ canvasElement }) => {
    // R3 enters 8: the stronger field's 8 qualifiers and the other structure's 2 are counted together
    const reason =
      '"Main" round 3 has insufficient capacity for the Stronger and Other links: 10 qualifiers for 8 positions';
    await expect(generate(canvasElement).disabled).toBe(true);
    await expect(generate(canvasElement).title).toBe(reason);

    // the structure they feed says so on its card; the qualifying cards themselves are not flagged
    const main = card(canvasElement, 'Main');
    await expect(main.classList.contains(FLAGGED)).toBe(true);
    await expect(main.querySelector('.tb-card-warning-detail')!.textContent).toBe(
      'Round 3 has 10 qualifiers for 8 positions (Stronger and Other)'
    );
    for (const name of ['Stronger', 'Weaker', 'Other'])
      await expect(card(canvasElement, name).classList.contains(FLAGGED)).toBe(false);
  }
};

export const QualifyingBands: Story = {
  render: () => mount(),
  play: async ({ canvasElement }) => {
    // the qualifying list in bands, strongest first: the stronger field earns R3
    await user.click(canvasElement.querySelector<HTMLButtonElement>(QUALIFYING_TOGGLE)!);
    const panel = [...document.querySelectorAll<HTMLElement>(PANEL)].find((p) => p.dataset.stage === 'QUALIFYING')!;
    const dividers = [...panel.querySelectorAll(SLOT)].map((d) => d.textContent);
    await expect(dividers).toEqual(['Stronger · Qualifying → R3 · 16', 'Weaker · Qualifying → R1 · 32']);
    // the first band's divider leads the list; the second sits before the 17th row
    const rows = [...panel.querySelectorAll<HTMLElement>(ROW)];
    await expect(rows[16].previousElementSibling?.classList.contains('tb-acceptance-slot')).toBe(true);

    // the paths the host writes on Generate
    const assignments = control.qualifyingPathAssignments();
    await expect(
      assignments.map(({ structureName, participantIds, roundTarget, entryStageSequence }) => [
        structureName,
        participantIds.length,
        roundTarget,
        entryStageSequence
      ])
    ).toEqual([
      ['Stronger', 16, 3, 1],
      ['Weaker', 32, 1, 1]
    ]);
    await expect(assignments[0].participantIds[0]).toBe(rows[0].dataset.participantId);
  }
};

export const DraggingABandResizesItsCard: Story = {
  render: () => mount(),
  play: async ({ canvasElement }) => {
    await user.click(canvasElement.querySelector<HTMLButtonElement>(QUALIFYING_TOGGLE)!);
    const panel = () =>
      [...document.querySelectorAll<HTMLElement>(PANEL)].find((p) => p.dataset.stage === 'QUALIFYING')!;
    const divider = () => panel().querySelector<HTMLElement>('.tb-acceptance-slot[data-above-node-id="strong"]')!;
    const strongSize = () => control.getState().nodes.find((n) => n.id === 'strong')!.drawSize;

    // the keyboard: one more entrant for the stronger field, and the divider keeps the focus as the panel redraws
    divider().focus();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    await expect(strongSize()).toBe(18);
    await expect(document.activeElement).toBe(divider());
    await expect(panel().querySelector(SLOT)!.textContent).toBe('Stronger · Qualifying → R3 · 18');

    // the pointer: dropped on the 21st row's middle, 20 rows lie above it and the stronger card takes 20
    const rows = [...panel().querySelectorAll<HTMLElement>(ROW)];
    await user.dragAndDrop(divider(), rows[20]);
    await expect(strongSize()).toBe(20);
    // the weaker band follows: it starts after the stronger card's 20
    const after = [...panel().querySelectorAll<HTMLElement>(ROW)];
    await expect(after[20].previousElementSibling).toBe(divider());
  }
};
