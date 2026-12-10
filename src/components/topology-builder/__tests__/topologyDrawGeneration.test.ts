import { describe, it, expect } from 'vitest';
import { drawDefinitionConstants, flightConstants } from 'competition-factory';
import { generateDrawFromTopology } from '../domain/generateDrawFromTopology';
import { topologyToDrawOptions } from '../domain/topologyToDrawOptions';
import { validateTopology } from '../domain/topologyValidator';
import type { TopologyState, TopologyNode } from '../types';

const {
  SINGLE_ELIMINATION,
  FEED_IN,
  MAIN,
  QUALIFYING,
  PLAY_OFF,
  WINNER,
  LOSER,
  QUALIFYING_GROUP_SEEDED,
  QUALIFYING_GROUP_RANDOM,
  QUALIFYING_GROUP_OPERATOR
} = drawDefinitionConstants;
const { SPLIT_WATERFALL } = flightConstants;
const QUALIFYING_1 = 'Qualifying 1';

type Stage = TopologyNode['stage'];

function makeState(overrides: Partial<TopologyState> = {}): TopologyState {
  return {
    drawName: 'Test Draw',
    nodes: [],
    edges: [],
    selectedNodeId: null,
    selectedEdgeId: null,
    ...overrides
  };
}

/**
 * A feed-in or elimination MAIN of `main` with parallel qualifying structures into one of its rounds: `qualifying` is
 * each structure's size and qualifiers, in turn ([16, 4, 16, 4]: two 16-draws sending 4 each).
 */
function parallelState({
  main,
  qualifying,
  roundTarget = 1
}: {
  main: number;
  qualifying: number[];
  roundTarget?: number;
}): TopologyState {
  const isPowerOf2 = (main & (main - 1)) === 0;
  const structures = Array.from({ length: qualifying.length / 2 }, (_, i) => ({
    drawSize: qualifying[i * 2],
    qualifyingPositions: qualifying[i * 2 + 1]
  }));
  return makeState({
    drawName: 'Parallel Draw',
    nodes: [
      {
        id: 'main',
        structureName: 'Main Draw',
        stage: MAIN as Stage,
        structureType: isPowerOf2 ? SINGLE_ELIMINATION : FEED_IN,
        drawSize: main,
        position: { x: 320, y: 40 }
      },
      ...structures.map(({ drawSize, qualifyingPositions }, i) => ({
        id: `q${i + 1}`,
        structureName: `Qualifying ${i + 1}`,
        stage: QUALIFYING as Stage,
        structureType: SINGLE_ELIMINATION,
        drawSize,
        qualifyingPositions,
        position: { x: 40, y: 40 + i * 170 }
      }))
    ],
    edges: structures.map(({ qualifyingPositions }, i) => ({
      id: `e${i + 1}`,
      sourceNodeId: `q${i + 1}`,
      targetNodeId: 'main',
      linkType: WINNER,
      targetRoundNumber: roundTarget,
      qualifyingPositions
    }))
  });
}

describe('topologyToDrawOptions — drawType coercion', () => {
  it('keeps SINGLE_ELIMINATION for power-of-2 draw sizes', () => {
    const state = makeState({
      nodes: [
        {
          id: 'main',
          structureName: 'Main Draw',
          stage: MAIN as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 32,
          position: { x: 0, y: 0 }
        }
      ]
    });
    const { drawOptions } = topologyToDrawOptions(state);
    expect(drawOptions.drawType).toBe(SINGLE_ELIMINATION);
  });

  it('coerces SINGLE_ELIMINATION to FEED_IN for non-power-of-2 draw sizes', () => {
    const state = makeState({
      nodes: [
        {
          id: 'main',
          structureName: 'Main Draw',
          stage: MAIN as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 36,
          position: { x: 0, y: 0 }
        }
      ]
    });
    const { drawOptions } = topologyToDrawOptions(state);
    expect(drawOptions.drawType).toBe(FEED_IN);
  });

  it('does not override to CUSTOM when qualifying nodes exist', () => {
    const state = makeState({
      nodes: [
        {
          id: 'main',
          structureName: 'Main Draw',
          stage: MAIN as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 32,
          position: { x: 320, y: 40 }
        },
        {
          id: 'q1',
          structureName: 'Qualifying',
          stage: QUALIFYING as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 16,
          qualifyingPositions: 4,
          position: { x: 40, y: 40 }
        }
      ],
      edges: [
        {
          id: 'e1',
          sourceNodeId: 'q1',
          targetNodeId: 'main',
          linkType: WINNER,
          targetRoundNumber: 1,
          qualifyingPositions: 4
        }
      ]
    });
    const { drawOptions } = topologyToDrawOptions(state);
    // Should remain SINGLE_ELIMINATION (32 is power of 2), NOT CUSTOM
    expect(drawOptions.drawType).toBe(SINGLE_ELIMINATION);
    expect(drawOptions.qualifyingProfiles).toBeDefined();
  });
});

describe('generateDrawFromTopology — factory integration', () => {
  it('generates a simple power-of-2 SINGLE_ELIMINATION draw (32)', () => {
    const state = makeState({
      nodes: [
        {
          id: 'main',
          structureName: 'Main Draw',
          stage: MAIN as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 32,
          position: { x: 0, y: 0 }
        }
      ]
    });

    const result = generateDrawFromTopology(state);
    expect(result.success).toBe(true);
    expect(result.structures).toHaveLength(1);
    expect(result.structures[0].matchUpCount).toBe(31);
    expect(result.drawOptions.drawType).toBe(SINGLE_ELIMINATION);
  });

  it('generates a non-power-of-2 FEED_IN draw (36) with 35 matchUps', () => {
    const state = makeState({
      nodes: [
        {
          id: 'main',
          structureName: 'Main Draw',
          stage: MAIN as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 36,
          position: { x: 0, y: 0 }
        }
      ]
    });

    const result = generateDrawFromTopology(state);
    expect(result.success).toBe(true);
    expect(result.drawOptions.drawType).toBe(FEED_IN);
    expect(result.structures).toHaveLength(1);
    expect(result.structures[0].matchUpCount).toBe(35);
  });

  it('generates power-of-2 draw with 1 qualifying structure', () => {
    const state = makeState({
      nodes: [
        {
          id: 'main',
          structureName: 'Main Draw',
          stage: MAIN as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 32,
          position: { x: 320, y: 40 }
        },
        {
          id: 'q1',
          structureName: 'Qualifying',
          stage: QUALIFYING as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 16,
          qualifyingPositions: 4,
          position: { x: 40, y: 40 }
        }
      ],
      edges: [
        {
          id: 'e1',
          sourceNodeId: 'q1',
          targetNodeId: 'main',
          linkType: WINNER,
          targetRoundNumber: 1,
          qualifyingPositions: 4
        }
      ]
    });

    const result = generateDrawFromTopology(state, 44); // 32 main + 16 qualifying, some overlap
    expect(result.success).toBe(true);
    expect(result.drawOptions.drawType).toBe(SINGLE_ELIMINATION);

    // Should have MAIN + QUALIFYING structures
    expect(result.structures.length).toBeGreaterThanOrEqual(2);

    const mainStructure = result.structures.find((s) => s.stage === MAIN);
    expect(mainStructure).toBeDefined();
    expect(mainStructure.matchUpCount).toBe(31);

    const qualifyingStructures = result.structures.filter((s) => s.stage === QUALIFYING);
    expect(qualifyingStructures.length).toBeGreaterThanOrEqual(1);
  });

  it('"Barry" scenario — 36-draw main + 2 parallel qualifying structures into R1', () => {
    const state = parallelState({ main: 36, qualifying: [16, 4, 16, 4] });

    // parallel chains are a valid shape: nothing is raised for them
    expect(validateTopology(state)).toEqual([]);

    // 28 direct entries, and a pool of 32 qualifying entries for the two structures to share
    const result = generateDrawFromTopology(state, 28, { qualifyingParticipantsCount: 32 });
    expect(result.error).toBeUndefined();
    expect(result.success).toBe(true);
    expect(result.drawOptions.drawType).toBe(FEED_IN);
    expect(result.drawOptions.qualifyingProfiles.map((profile: any) => profile.roundTarget)).toEqual([1, 1]);
    // the distribution is the host's: the builder sets none of it
    expect(result.drawOptions).not.toHaveProperty('qualifyingGroupMethod');
    expect(result.drawOptions).not.toHaveProperty('splitMethod');
    expect(result.drawOptions).not.toHaveProperty('scaleAttributes');

    const mainStructure = result.structures.find((s) => s.stage === MAIN);
    expect(mainStructure.matchUpCount).toBe(35);

    // two structures, told apart by name, each positioned with its own half of the pool
    const qualifyingStructures = result.structures.filter((s) => s.stage === QUALIFYING);
    expect(qualifyingStructures.map((s) => s.structureName)).toEqual([QUALIFYING_1, 'Qualifying 2']);
    expect(qualifyingStructures.map((s) => s.positionCount)).toEqual([16, 16]);
    expect(qualifyingStructures.map((s) => s.participantIds.length)).toEqual([16, 16]);
    expect(new Set(qualifyingStructures.flatMap((s) => s.participantIds)).size).toBe(32);

    // each sends its qualifiers into MAIN round 1
    expect(result.linkCount).toBe(2);
  });

  it('parallel qualifying structures of unequal sizes share the pool by their sizes', () => {
    const state = parallelState({ main: 32, qualifying: [16, 4, 8, 2] });
    expect(validateTopology(state)).toEqual([]);

    const result = generateDrawFromTopology(state, 26, { qualifyingParticipantsCount: 24 });
    expect(result.error).toBeUndefined();
    expect(result.drawOptions.qualifiersCount).toBe(6);

    const qualifyingStructures = result.structures.filter((s) => s.stage === QUALIFYING);
    expect(qualifyingStructures.map((s) => [s.structureName, s.positionCount, s.participantIds.length])).toEqual([
      [QUALIFYING_1, 16, 16],
      ['Qualifying 2', 8, 8]
    ]);
    expect(new Set(qualifyingStructures.flatMap((s) => s.participantIds)).size).toBe(24);
    expect(result.structures.find((s) => s.stage === MAIN).matchUpCount).toBe(31);
    expect(result.linkCount).toBe(2);
  });

  it('parallel structures sending a round more qualifiers than it has positions for are an error', () => {
    // a 40 feed-in enters 8 at round 3: one structure sending 8 fits, two sending 8 and 4 do not
    const state = parallelState({ main: 40, qualifying: [16, 8, 8, 4], roundTarget: 3 });
    const errors = validateTopology(state).filter(({ severity }) => severity === 'error');
    expect(errors).toEqual([
      {
        severity: 'error',
        nodeId: 'main',
        message:
          '"Main Draw" round 3 has insufficient capacity for the Qualifying 1 and Qualifying 2 links: 12 qualifiers for 8 positions'
      }
    ]);
    // the factory refuses the same draw, so the error keeps Generate from failing there
    const refused = generateDrawFromTopology(state, 28, { qualifyingParticipantsCount: 24 });
    expect(refused.success).toBe(false);
    expect(refused.error).toContain('generateDrawDefinition error');

    // 4 and 4 fill the round exactly
    const fits = parallelState({ main: 40, qualifying: [8, 4, 8, 4], roundTarget: 3 });
    expect(validateTopology(fits)).toEqual([]);
    expect(generateDrawFromTopology(fits, 32, { qualifyingParticipantsCount: 16 }).success).toBe(true);

    // round 1 of a 36 feed-in has 32 positions (4 enter at round 4): 16 and 16 fit, 32 and 16 do not
    expect(validateTopology(parallelState({ main: 36, qualifying: [32, 16, 32, 16] }))).toEqual([]);
    const overRoundOne = validateTopology(parallelState({ main: 36, qualifying: [64, 32, 32, 16] }));
    expect(overRoundOne.map(({ severity, message }) => [severity, message])).toEqual([
      [
        'error',
        '"Main Draw" round 1 has insufficient capacity for the Qualifying 1 and Qualifying 2 links: 48 qualifiers for 32 positions'
      ]
    ]);
  });

  it('one structure sending a round more qualifiers than it has positions for is an error too', () => {
    // a 40 feed-in enters 8 at round 3: 16 qualifiers do not fit, and the factory refuses the draw
    const later = parallelState({ main: 40, qualifying: [32, 16], roundTarget: 3 });
    expect(validateTopology(later).map(({ severity, message }) => [severity, message])).toEqual([
      ['error', '"Main Draw" round 3 is not a feed round or has insufficient capacity for Qualifying 1 link']
    ]);
    expect(generateDrawFromTopology(later, 32, { qualifyingParticipantsCount: 32 }).success).toBe(false);

    // round 1 of a 36 feed-in has 32 positions: 64 qualifiers from one structure do not fit
    const first = parallelState({ main: 36, qualifying: [128, 64] });
    expect(validateTopology(first).map(({ severity, message }) => [severity, message])).toEqual([
      ['error', '"Main Draw" round 1 has insufficient capacity for Qualifying 1 link: 64 qualifiers for 32 positions']
    ]);
  });

  it('parallel structures with the same name are an error: the generated structures are told apart by it', () => {
    const state = parallelState({ main: 32, qualifying: [16, 4, 8, 2] });
    state.nodes[2].structureName = QUALIFYING_1;
    expect(validateTopology(state)).toEqual([
      {
        severity: 'error',
        nodeId: 'q2',
        message: 'Two qualifying structures into the same round are named "Qualifying 1": give each its own name'
      }
    ]);
  });

  it("passes the host's distribution of the shared pool through to the factory", () => {
    const state = parallelState({ main: 32, qualifying: [16, 4, 8, 2] });
    const scaleAttributes = { scaleType: 'RATING', scaleName: 'WTN', eventType: 'SINGLES' as const };
    const { drawOptions } = topologyToDrawOptions(state, {
      qualifyingGroupMethod: QUALIFYING_GROUP_SEEDED,
      splitMethod: SPLIT_WATERFALL,
      scaleAttributes
    });
    expect(drawOptions).toEqual(
      expect.objectContaining({ qualifyingGroupMethod: 'SEEDED', splitMethod: SPLIT_WATERFALL, scaleAttributes })
    );

    // absent, nothing is set: the factory's defaults apply
    const defaults = topologyToDrawOptions(state).drawOptions;
    for (const key of ['qualifyingGroupMethod', 'splitMethod', 'scaleAttributes'])
      expect(defaults).not.toHaveProperty(key);
    expect(
      topologyToDrawOptions(state, { qualifyingGroupMethod: QUALIFYING_GROUP_RANDOM }).drawOptions
    ).not.toHaveProperty('splitMethod');

    // through generation, the factory acts on it: OPERATOR generates the structures with nobody positioned
    const operator = generateDrawFromTopology(state, 26, {
      qualifyingParticipantsCount: 24,
      qualifyingGroupMethod: QUALIFYING_GROUP_OPERATOR
    });
    expect(operator.error).toBeUndefined();
    expect(operator.drawOptions.qualifyingGroupMethod).toBe('OPERATOR');
    const positioned = (result: typeof operator) =>
      result.structures.filter((s) => s.stage === QUALIFYING).map((s) => s.participantIds.length);
    expect(positioned(operator)).toEqual([0, 0]);
    expect(positioned(generateDrawFromTopology(state, 26, { qualifyingParticipantsCount: 24 }))).toEqual([16, 8]);
  });

  it('"Barry" as the builder proposes — one 32 qualifying with 8 qualifiers into a 36 main', () => {
    const state = makeState({
      drawName: 'Barry Draw',
      nodes: [
        {
          id: 'main',
          structureName: 'Main Draw',
          stage: MAIN as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 36,
          position: { x: 320, y: 40 }
        },
        {
          id: 'q1',
          structureName: 'Qualifying',
          stage: QUALIFYING as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 32,
          qualifyingPositions: 8,
          position: { x: 40, y: 40 }
        }
      ],
      edges: [
        {
          id: 'e1',
          sourceNodeId: 'q1',
          targetNodeId: 'main',
          linkType: WINNER,
          targetRoundNumber: 1,
          qualifyingPositions: 8
        }
      ]
    });

    const result = generateDrawFromTopology(state, 60);
    expect(result.success).toBe(true);
    expect(result.drawOptions.drawType).toBe(FEED_IN);

    const mainStructure = result.structures.find((s) => s.stage === MAIN);
    expect(mainStructure.matchUpCount).toBe(35);

    const qualifyingStructures = result.structures.filter((s) => s.stage === QUALIFYING);
    expect(qualifyingStructures.length).toBe(1);
    expect(qualifyingStructures[0].positionCount).toBe(32);
    expect(result.linkCount).toBeGreaterThanOrEqual(1);
  });

  it('generates SE draw with playoff structure via withPlayoffs', () => {
    const state = makeState({
      nodes: [
        {
          id: 'main',
          structureName: 'Main Draw',
          stage: MAIN as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 32,
          position: { x: 0, y: 0 }
        },
        {
          id: 'po1',
          structureName: '3-4 Playoff',
          stage: PLAY_OFF as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 2,
          position: { x: 400, y: 200 }
        }
      ],
      edges: [
        {
          id: 'e1',
          sourceNodeId: 'main',
          targetNodeId: 'po1',
          linkType: LOSER,
          sourceRoundNumber: 4
        }
      ]
    });

    // Verify topologyToDrawOptions produces withPlayoffs in drawOptions
    const { drawOptions, postGenerationMethods } = topologyToDrawOptions(state);
    expect(drawOptions.withPlayoffs).toBeDefined();
    expect(drawOptions.withPlayoffs.roundProfiles).toHaveLength(1);
    expect(postGenerationMethods).toHaveLength(0);

    // Verify factory integration produces playoff structure
    const result = generateDrawFromTopology(state);
    expect(result.success).toBe(true);

    const playoffStructures = result.structures.filter((s) => s.stage === PLAY_OFF);
    expect(playoffStructures.length).toBeGreaterThanOrEqual(1);

    // Should have LOSER link connecting main to playoff
    expect(result.linkCount).toBeGreaterThanOrEqual(1);
  });

  it('COMPASS-like topology produces nested withPlayoffs.roundPlayoffs', () => {
    const state = makeState({
      nodes: [
        {
          id: 'main',
          structureName: 'Main Draw',
          stage: MAIN as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 32,
          position: { x: 0, y: 0 }
        },
        {
          id: 'west',
          structureName: 'West',
          stage: PLAY_OFF as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 16,
          position: { x: 400, y: 0 }
        },
        {
          id: 'north',
          structureName: 'North',
          stage: PLAY_OFF as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 8,
          position: { x: 400, y: 200 }
        },
        {
          id: 'northeast',
          structureName: 'Northeast',
          stage: PLAY_OFF as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 4,
          position: { x: 400, y: 400 }
        },
        {
          id: 'south',
          structureName: 'South',
          stage: PLAY_OFF as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 8,
          position: { x: 800, y: 0 }
        },
        {
          id: 'southwest',
          structureName: 'Southwest',
          stage: PLAY_OFF as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 4,
          position: { x: 800, y: 200 }
        },
        {
          id: 'northwest',
          structureName: 'Northwest',
          stage: PLAY_OFF as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 4,
          position: { x: 800, y: 400 }
        },
        {
          id: 'southeast',
          structureName: 'Southeast',
          stage: PLAY_OFF as Stage,
          structureType: SINGLE_ELIMINATION,
          drawSize: 4,
          position: { x: 1200, y: 0 }
        }
      ],
      edges: [
        // Main -> West (R1), North (R2), Northeast (R3)
        { id: 'e1', sourceNodeId: 'main', targetNodeId: 'west', linkType: LOSER, sourceRoundNumber: 1 },
        { id: 'e2', sourceNodeId: 'main', targetNodeId: 'north', linkType: LOSER, sourceRoundNumber: 2 },
        { id: 'e3', sourceNodeId: 'main', targetNodeId: 'northeast', linkType: LOSER, sourceRoundNumber: 3 },
        // West -> South (R1), Southwest (R2)
        { id: 'e4', sourceNodeId: 'west', targetNodeId: 'south', linkType: LOSER, sourceRoundNumber: 1 },
        { id: 'e5', sourceNodeId: 'west', targetNodeId: 'southwest', linkType: LOSER, sourceRoundNumber: 2 },
        // North -> Northwest (R1)
        { id: 'e6', sourceNodeId: 'north', targetNodeId: 'northwest', linkType: LOSER, sourceRoundNumber: 1 },
        // South -> Southeast (R1)
        { id: 'e7', sourceNodeId: 'south', targetNodeId: 'southeast', linkType: LOSER, sourceRoundNumber: 1 }
      ]
    });

    // Verify topologyToDrawOptions produces nested roundPlayoffs
    const { drawOptions } = topologyToDrawOptions(state);
    expect(drawOptions.withPlayoffs).toBeDefined();
    expect(drawOptions.withPlayoffs.roundProfiles).toHaveLength(3);
    expect(drawOptions.withPlayoffs.roundPlayoffs).toBeDefined();
    expect(drawOptions.withPlayoffs.roundPlayoffs[1]).toBeDefined(); // West children
    expect(drawOptions.withPlayoffs.roundPlayoffs[2]).toBeDefined(); // North children
    expect(drawOptions.withPlayoffs.roundPlayoffs[1].roundPlayoffs).toBeDefined(); // South children
    expect(drawOptions.withPlayoffs.roundPlayoffs[1].roundPlayoffs[1]).toBeDefined(); // Southeast

    // Verify factory integration produces all 8 structures
    const result = generateDrawFromTopology(state);
    expect(result.success).toBe(true);
    expect(result.structures).toHaveLength(8);

    const structureNames = result.structures.map((s) => s.structureName).sort();
    expect(structureNames).toEqual([
      'Main',
      'North',
      'Northeast',
      'Northwest',
      'South',
      'Southeast',
      'Southwest',
      'West'
    ]);

    // 7 LOSER links
    expect(result.linkCount).toEqual(7);

    // 72 total matchUps
    const totalMatchUps = result.structures.reduce((sum, s) => sum + s.matchUpCount, 0);
    expect(totalMatchUps).toEqual(72);
  });
});

describe('topologyToDrawOptions — formats (CA, 2026-11-17)', () => {
  const nodes = (qualifyingFormat?: string): TopologyNode[] => [
    {
      id: 'q',
      structureName: 'Qualifying',
      stage: QUALIFYING as Stage,
      structureType: SINGLE_ELIMINATION,
      drawSize: 40,
      qualifyingPositions: 16,
      ...(qualifyingFormat && { matchUpFormat: qualifyingFormat }),
      position: { x: 0, y: 0 }
    },
    {
      id: 'main',
      structureName: 'Main',
      stage: MAIN as Stage,
      structureType: SINGLE_ELIMINATION,
      drawSize: 32,
      matchUpFormat: 'SET3-S:6/TB7',
      position: { x: 300, y: 0 }
    }
  ];
  const edges = [{ id: 'e', sourceNodeId: 'q', targetNodeId: 'main', linkType: WINNER, targetRoundNumber: 1 }] as any;

  it("carries a qualifying structure's own format into its profile: it was dropped", () => {
    const { drawOptions } = topologyToDrawOptions(makeState({ nodes: nodes('SET1-S:6/TB7'), edges }));
    expect(drawOptions.matchUpFormat).toBe('SET3-S:6/TB7');
    expect(drawOptions.qualifyingProfiles[0].structureProfiles[0].matchUpFormat).toBe('SET1-S:6/TB7');
  });

  it("leaves a qualifying structure without a format to the draw's", () => {
    const { drawOptions } = topologyToDrawOptions(makeState({ nodes: nodes(), edges }));
    expect(drawOptions.qualifyingProfiles[0].structureProfiles[0].matchUpFormat).toBeUndefined();
  });
});
