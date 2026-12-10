/**
 * What each round of a structure can take from the qualifying structures linked into it, and what they send.
 *
 * Several qualifying structures may feed one round (parallel qualifying): their qualifiers share that round's
 * positions, so the demand on a round is the sum of every structure linked into it, never one link's alone. The
 * factory refuses a draw whose structures send a round more qualifiers than enter it.
 */
import { drawDefinitionConstants } from 'competition-factory';
import { getFeedRoundCapacities } from './feedRounds';
import { carriesQualifiers } from './edgeTraversal';
import { qualifiersOf } from './qualifierCounts';
import type { TopologyNode, TopologyState } from '../types';

const { MAIN, QUALIFYING, SINGLE_ELIMINATION, FEED_IN, AD_HOC } = drawDefinitionConstants;

/** One round of a structure, the qualifying structures linked into it and the positions it has for their qualifiers. */
export interface QualifierDemand {
  target: TopologyNode;
  roundNumber: number;
  /** The positions that enter the structure in this round. */
  capacity: number;
  /** The qualifiers every linked structure sends, together. */
  qualifiers: number;
  feeders: { edgeId: string; node: TopologyNode; qualifiers: number }[];
}

/**
 * The positions entering round 1: an elimination draw's are its size less the positions fed in later (36: 32, and 4
 * in round 4); any other structure seats everyone in round 1. An ad hoc structure has no fixed positions.
 */
function roundOneCapacity(target: TopologyNode): number {
  if (target.structureType === AD_HOC) return Infinity;
  if (target.structureType !== SINGLE_ELIMINATION && target.structureType !== FEED_IN) return target.drawSize;
  const fed = [...getFeedRoundCapacities(target.drawSize, target.structureOptions).values()];
  return target.drawSize - fed.reduce((sum, count) => sum + count, 0);
}

/**
 * Every round qualifying structures are linked into, with the qualifiers they send it together and its positions.
 * Round 1 is read for MAIN; a later round for any structure, where only a feed round has positions.
 */
export function qualifierDemands(state: TopologyState): QualifierDemand[] {
  const demands = new Map<string, QualifierDemand>();
  for (const edge of state.edges) {
    if (!carriesQualifiers(edge, state.nodes)) continue;
    const node = state.nodes.find((n) => n.id === edge.sourceNodeId);
    const target = state.nodes.find((n) => n.id === edge.targetNodeId);
    if (node?.stage !== QUALIFYING || !target) continue;
    const roundNumber = edge.targetRoundNumber || 1;
    if (roundNumber <= 1 && target.stage !== MAIN) continue;
    const key = `${target.id}:${roundNumber}`;
    const demand = demands.get(key) ?? {
      target,
      roundNumber,
      capacity:
        roundNumber <= 1
          ? roundOneCapacity(target)
          : getFeedRoundCapacities(target.drawSize, target.structureOptions).get(roundNumber) || 0,
      qualifiers: 0,
      feeders: []
    };
    const qualifiers = qualifiersOf(node);
    demand.qualifiers += qualifiers;
    demand.feeders.push({ edgeId: edge.id, node, qualifiers });
    demands.set(key, demand);
  }
  return [...demands.values()];
}

/** The rounds sent more qualifiers than they have positions for. */
export function overCapacity(state: TopologyState): QualifierDemand[] {
  return qualifierDemands(state).filter(({ qualifiers, capacity }) => qualifiers > capacity);
}

/** Whether the round is fed by parallel qualifying structures: more than one linked into it. */
export const isShared = ({ feeders }: QualifierDemand) => feeders.length > 1;

/** `Qualifying 1 and Qualifying 2`; `A, B and C`. */
export function feederNames({ feeders }: QualifierDemand): string {
  const names = feeders.map(({ node }) => node.structureName);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? '');
}

/** `12 qualifiers for 8 positions`. */
export function demandText({ qualifiers, capacity }: QualifierDemand): string {
  return `${qualifiers} qualifiers for ${capacity} position${capacity === 1 ? '' : 's'}`;
}
