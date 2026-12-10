/**
 * Topology to Draw Options — Converts TopologyState to factory drawOptions.
 * Groups qualifying edges by targetRoundNumber -> qualifyingProfiles.
 *
 * Derives the factory drawType from the link topology rather than
 * from individual node structureTypes, which only describe the
 * structure shape (SE, FEED_IN, ROUND_ROBIN, AD_HOC).
 */
import { carriesQualifiers, traversesByFinishingPosition } from './edgeTraversal';
import type { ScaleAttributes, flightConstants } from 'competition-factory';
import type { TopologyState, TopologyNode, TopologyEdge } from '../types';
import { drawDefinitionConstants } from 'competition-factory';
import { defaultQualifiers } from './qualifierCounts';
import { customLuckyProfile, feedRoundsProfileOf } from './feedRounds';
import { qualifyingChains } from './qualifyingPaths';

const {
  MAIN,
  CONSOLATION,
  QUALIFYING,
  PLAY_OFF,
  SINGLE_ELIMINATION,
  FEED_IN,
  FIRST_MATCH_LOSER_CONSOLATION,
  FEED_IN_CHAMPIONSHIP,
  COMPASS,
  LOSER,
  ROUND_ROBIN,
  AD_HOC,
  LUCKY_DRAW
} = drawDefinitionConstants;

export interface DrawOptionsResult {
  drawOptions: any;
  postGenerationMethods: any[];
}

/**
 * Infer the factory drawType from the topology's structure types + link topology.
 */
function inferFactoryDrawType(state: TopologyState, mainNode: TopologyNode): string {
  const consolationNodes = state.nodes.filter((n) => n.stage === CONSOLATION);
  const qualifyingNodes = state.nodes.filter((n) => n.stage === QUALIFYING);
  const playoffNodes = state.nodes.filter((n) => n.stage === PLAY_OFF);

  // RR with finishing-position links (POSITION, or WINNER naming finishingPositions) to playoff nodes → ROUND_ROBIN_WITH_PLAYOFF
  if (mainNode.structureType === ROUND_ROBIN) {
    const hasPlayoffs = state.edges.some(
      (e) =>
        e.sourceNodeId === mainNode.id &&
        traversesByFinishingPosition(e, state.nodes) &&
        state.nodes.some((n) => n.id === e.targetNodeId && n.stage === PLAY_OFF)
    );
    return hasPlayoffs ? 'ROUND_ROBIN_WITH_PLAYOFF' : ROUND_ROBIN;
  }
  if (mainNode.structureType === AD_HOC) return AD_HOC;
  if (mainNode.structureType === FEED_IN) return FEED_IN;
  if (mainNode.structureType === LUCKY_DRAW) return LUCKY_DRAW;

  // From here, main is SINGLE_ELIMINATION
  // Check for compass: 7 consolation structures with loser links from main at R1/R2/R3
  if (consolationNodes.length === 7 && qualifyingNodes.length === 0 && playoffNodes.length === 0) {
    const mainLoserEdges = state.edges.filter((e) => e.linkType === LOSER && e.sourceNodeId === mainNode.id);
    const mainLoserRounds = new Set(mainLoserEdges.map((e) => e.sourceRoundNumber));
    if (mainLoserRounds.has(1) && mainLoserRounds.has(2) && mainLoserRounds.has(3)) {
      return COMPASS;
    }
  }

  // Check for consolation-based composite types
  if (consolationNodes.length === 1 && qualifyingNodes.length === 0 && playoffNodes.length === 0) {
    const consNode = consolationNodes[0];
    const mainLoserEdges = state.edges.filter(
      (e) => e.linkType === LOSER && e.sourceNodeId === mainNode.id && e.targetNodeId === consNode.id
    );

    // FIC: consolation is FEED_IN, or multiple loser round links
    if (consNode.structureType === FEED_IN || mainLoserEdges.length > 1) {
      return FEED_IN_CHAMPIONSHIP;
    }

    // FMLC: single loser link from R1
    if (mainLoserEdges.length === 1 && mainLoserEdges[0].sourceRoundNumber === 1) {
      return FIRST_MATCH_LOSER_CONSOLATION;
    }
  }

  // Default: SINGLE_ELIMINATION (coerced to FEED_IN for non-power-of-2 later)
  return SINGLE_ELIMINATION;
}

type DrawDefinitionConstants = typeof drawDefinitionConstants;

/**
 * How parallel qualifying structures (several into one MAIN round) share their pool of entries: the host's choice,
 * forwarded to the factory's `generateDrawDefinition` as given. The builder offers no control for it and sets none of
 * it: left out, the factory's defaults apply (SEEDED when `scaleAttributes` are given, otherwise RANDOM).
 */
export interface QualifyingDistribution {
  /** SEEDED: split by scale value; RANDOM: shuffled, seeds kept apart; OPERATOR: nobody positioned. */
  qualifyingGroupMethod?:
    | DrawDefinitionConstants['QUALIFYING_GROUP_SEEDED']
    | DrawDefinitionConstants['QUALIFYING_GROUP_RANDOM']
    | DrawDefinitionConstants['QUALIFYING_GROUP_OPERATOR'];
  /** SEEDED: how the ordered pool is dealt, as flights are split. */
  splitMethod?: (typeof flightConstants)['SPLIT_SHUTTLE' | 'SPLIT_WATERFALL' | 'SPLIT_LEVEL_BASED'];
  /** The scale the pool is ordered by (SEEDED), or whose top entries are kept apart (RANDOM). */
  scaleAttributes?: ScaleAttributes;
}

export function topologyToDrawOptions(state: TopologyState, distribution?: QualifyingDistribution): DrawOptionsResult {
  const mainNode = state.nodes.find((n) => n.stage === MAIN);
  if (!mainNode) {
    throw new Error('No main structure node found');
  }

  const qualifyingNodes = state.nodes.filter((n) => n.stage === QUALIFYING);
  const playoffNodes = state.nodes.filter((n) => n.stage === PLAY_OFF);

  // Derive factory drawType from link topology
  let drawType = inferFactoryDrawType(state, mainNode);

  // Coerce SINGLE_ELIMINATION to FEED_IN for non-power-of-2 draw sizes.
  // FEED_IN uses feedInMatchUps() which properly handles staggered entry.
  if (drawType === SINGLE_ELIMINATION && !isPowerOf2(mainNode.drawSize)) {
    drawType = FEED_IN;
  }

  // A lucky draw's explicit round profile is the factory's top-level `roundProfile` (customLuckyDraw), not a
  // structure option; it is sent only when valid, so an invalid one plays the default cascade, as the canvas shows.
  const {
    roundProfile: _roundProfile,
    feedRoundsProfile: _feedRoundsProfile,
    ...structureOptions
  } = mainNode.structureOptions ?? {};
  // a FEED_IN's stacked feed rounds, sent only when they describe this draw: the factory refuses any other profile
  const feedRoundsProfile =
    drawType === FEED_IN ? feedRoundsProfileOf(mainNode.drawSize, mainNode.structureOptions) : undefined;
  if (feedRoundsProfile) structureOptions.feedRoundsProfile = [...feedRoundsProfile];
  const roundProfile =
    drawType === LUCKY_DRAW ? customLuckyProfile(mainNode.drawSize, mainNode.structureOptions) : undefined;

  const drawOptions: any = {
    ...(state.constraintOverrides &&
      Object.keys(state.constraintOverrides).length && { constraintOverrides: { ...state.constraintOverrides } }),
    drawName: state.drawName,
    drawType,
    drawSize: mainNode.drawSize,
    matchUpFormat: mainNode.matchUpFormat || undefined,
    structureOptions: Object.keys(structureOptions).length ? structureOptions : undefined,
    ...(roundProfile && { roundProfile: [...roundProfile] }),
    automated: true
  };

  if (qualifyingNodes.length > 0) {
    applyQualifyingProfiles(drawOptions, qualifyingNodes, state);
  }

  const { qualifyingGroupMethod, splitMethod, scaleAttributes } = distribution ?? {};
  if (qualifyingGroupMethod !== undefined) drawOptions.qualifyingGroupMethod = qualifyingGroupMethod;
  if (splitMethod !== undefined) drawOptions.splitMethod = splitMethod;
  if (scaleAttributes !== undefined) drawOptions.scaleAttributes = scaleAttributes;

  const postGenerationMethods: any[] = [];

  buildConsolationMethods(state, mainNode, drawType, postGenerationMethods);
  buildPlayoffOptions(state, mainNode, playoffNodes, drawOptions);

  return { drawOptions, postGenerationMethods };
}

/**
 * One attach method per consolation node, from the LOSER edges that feed it.
 *
 * A consolation hung off the MAIN node is the factory's own business when the inferred drawType is
 * composite (FMLC, FIC, COMPASS generate it); those edges are dropped. Every other LOSER edge into a
 * consolation — from a QUALIFYING node (a consolation for the losers of qualifying round 1), or from
 * MAIN under a plain drawType — becomes a method. The method names its SOURCE node by stage and
 * structureName so the consumer can resolve the generated structure's id after generation; the
 * consumers used to pin every link to the main structure, which silently lost a qualifying source.
 */
function buildConsolationMethods(
  state: TopologyState,
  mainNode: TopologyNode,
  drawType: string,
  postGenerationMethods: any[]
): void {
  const consolationNodes = state.nodes.filter((n) => n.stage === CONSOLATION);
  const compositeTypes: string[] = [FIRST_MATCH_LOSER_CONSOLATION, FEED_IN_CHAMPIONSHIP, COMPASS];
  const mainCoveredByDrawType = compositeTypes.includes(drawType);
  const consolationLoserEdges = state.edges.filter(
    (e) =>
      e.linkType === LOSER &&
      consolationNodes.some((n) => n.id === e.targetNodeId) &&
      !(mainCoveredByDrawType && e.sourceNodeId === mainNode.id)
  );
  if (consolationLoserEdges.length === 0) return;

  // one method per (source node, consolation node): a consolation fed by two sources is two attaches
  const byTarget = new Map<string, TopologyEdge[]>();
  for (const edge of consolationLoserEdges) {
    const key = `${edge.sourceNodeId}→${edge.targetNodeId}`;
    if (!byTarget.has(key)) byTarget.set(key, []);
    byTarget.get(key)!.push(edge);
  }

  for (const edges of byTarget.values()) {
    const consNode = consolationNodes.find((n) => n.id === edges[0].targetNodeId);
    const sourceNode = state.nodes.find((n) => n.id === edges[0].sourceNodeId);
    if (!consNode || !sourceNode) continue;

    const links = edges.map((edge) => ({
      sourceRoundNumber: edge.sourceRoundNumber || 1,
      targetRoundNumber: edge.targetRoundNumber || 1
    }));

    postGenerationMethods.push({
      method: 'attachConsolationStructures',
      params: {
        structureName: consNode.structureName,
        structureType: consNode.structureType,
        drawSize: consNode.drawSize,
        matchUpFormat: consNode.matchUpFormat || undefined,
        structureOptions: consNode.structureOptions || undefined,
        sourceStructureName: sourceNode.structureName,
        sourceStage: sourceNode.stage,
        links
      }
    });
  }
}

function buildPlayoffOptions(
  state: TopologyState,
  mainNode: TopologyNode,
  playoffNodes: TopologyNode[],
  drawOptions: any
): void {
  const isMainRR = mainNode.structureType === ROUND_ROBIN;

  const rrPositionEdges = isMainRR
    ? state.edges.filter(
        (e) =>
          e.sourceNodeId === mainNode.id &&
          traversesByFinishingPosition(e, state.nodes) &&
          playoffNodes.some((p) => p.id === e.targetNodeId)
      )
    : [];

  if (isMainRR && rrPositionEdges.length > 0) {
    const byTarget = new Map<string, TopologyEdge[]>();
    for (const edge of rrPositionEdges) {
      if (!byTarget.has(edge.targetNodeId)) byTarget.set(edge.targetNodeId, []);
      byTarget.get(edge.targetNodeId)!.push(edge);
    }

    const playoffGroups: any[] = [];
    for (const [targetId, edges] of byTarget) {
      const playoffNode = playoffNodes.find((n) => n.id === targetId);
      if (!playoffNode) continue;

      const finishingPositions = Array.from(new Set(edges.flatMap((e) => e.finishingPositions || []))).sort(
        (a, b) => a - b
      );
      const playoffDrawType = playoffNode.structureOptions?.playoffDrawType || SINGLE_ELIMINATION;

      const group: any = {
        finishingPositions,
        structureName: playoffNode.structureName,
        drawType: playoffDrawType
      };

      if (playoffDrawType === ROUND_ROBIN && playoffNode.structureOptions?.groupSize) {
        group.structureOptions = { groupSize: playoffNode.structureOptions.groupSize };
      }

      playoffGroups.push(group);
    }

    if (playoffGroups.length > 0) {
      drawOptions.structureOptions = {
        ...drawOptions.structureOptions,
        playoffGroups
      };
    }
  } else if (playoffNodes.length > 0) {
    const tree = buildPlayoffTree(mainNode.id, playoffNodes, state.edges);
    if (tree) {
      drawOptions.withPlayoffs = tree;
    }
  }
}

/**
 * One qualifying profile per chain into MAIN, its cards deepest first: the factory generates a profile's structures as
 * a chain, each feeding the next (pre-qualifying, then qualifying). Cards were grouped by the round their own edge
 * targets, so a pre-qualifying card joined MAIN's R1 group wherever its chain led, and two parallel cards into one
 * round were generated as a chain. Chains into the same MAIN round are profiles with the same `roundTarget`: the
 * factory generates them as parallel qualifying structures sharing that round's pool of entries.
 */
function applyQualifyingProfiles(drawOptions: any, qualifyingNodes: TopologyNode[], state: TopologyState): void {
  const chains = qualifyingChains(state);
  const chained = new Set(chains.flatMap(({ nodes }) => nodes.map((n) => n.id)));
  // a card not yet linked to MAIN is generated as its own chain into round 1, as it was before it had a path
  const unlinked = qualifyingNodes.filter((n) => !chained.has(n.id)).map((n) => ({ roundTarget: 1, nodes: [n] }));

  let totalQualifiers = 0;
  const profiles = [...chains, ...unlinked].map(({ roundTarget, nodes }) => {
    const structureProfiles = nodes.map((node) => {
      const edge = state.edges.find((e) => e.sourceNodeId === node.id && carriesQualifiers(e, state.nodes));
      const qualifyingPositions = node.qualifyingPositions || edge?.qualifyingPositions || defaultQualifiers(node);
      return {
        structureName: node.structureName,
        drawType: node.structureType,
        drawSize: node.drawSize,
        qualifyingPositions,
        seedsCount: node.seedsCount ?? 0,
        // a qualifying card's own format was dropped here, so its structure played the draw's (CA, 2026-11-17)
        ...(node.matchUpFormat && { matchUpFormat: node.matchUpFormat })
      };
    });
    // MAIN takes the qualifiers of the chain's last structure
    totalQualifiers += structureProfiles.at(-1)!.qualifyingPositions;
    return { roundTarget, structureProfiles };
  });

  drawOptions.qualifyingProfiles = profiles;
  drawOptions.qualifiersCount = totalQualifiers;
  drawOptions.qualifyingPlaceholder = true;
}

function buildPlayoffTree(sourceNodeId: string, playoffNodes: TopologyNode[], edges: TopologyEdge[]): any | undefined {
  // Find LOSER edges FROM this source node TO playoff nodes
  const outEdges = edges.filter(
    (e) => e.sourceNodeId === sourceNodeId && e.linkType === LOSER && playoffNodes.some((n) => n.id === e.targetNodeId)
  );
  if (!outEdges.length) return undefined;

  const roundProfiles: { [key: number]: number }[] = [];
  const playoffAttributes: Record<string, { name: string; abbreviation: string }> = {};
  const roundPlayoffs: Record<number, any> = {};

  for (const edge of outEdges) {
    if (!edge.sourceRoundNumber) continue;
    const targetNode = playoffNodes.find((n) => n.id === edge.targetNodeId);
    if (!targetNode) continue;

    roundProfiles.push({ [edge.sourceRoundNumber]: 1 });
    const attrKey = `0-${roundProfiles.length}`;
    playoffAttributes[attrKey] = {
      name: targetNode.structureName,
      abbreviation: targetNode.structureName.substring(0, 3)
    };

    // Recurse: does this playoff node itself feed other playoff nodes?
    const childTree = buildPlayoffTree(targetNode.id, playoffNodes, edges);
    if (childTree) {
      roundPlayoffs[edge.sourceRoundNumber] = childTree;
    }
  }

  if (!roundProfiles.length) return undefined;

  return {
    roundProfiles,
    ...(Object.keys(playoffAttributes).length > 0 && { playoffAttributes }),
    ...(Object.keys(roundPlayoffs).length > 0 && { roundPlayoffs })
  };
}

function isPowerOf2(n: number): boolean {
  return n > 0 && (n & (n - 1)) === 0;
}
