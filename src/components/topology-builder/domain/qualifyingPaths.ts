/**
 * Qualifying paths: each qualifying card's place on the way to MAIN, read from the topology (CA, 2026-11-18,
 * planning/2026-11-17-qualifying-entry-routing.md). Nothing is typed by the director; a card's path is where it is drawn.
 *
 * A card linked to MAIN heads a chain; a card linked to a qualifying card is that card's pre-qualifying, and so on back.
 * Each card's entries carry the path the builder writes on Generate:
 *   - `roundTarget`: the MAIN round the chain's head feeds (a stronger field can earn R3);
 *   - `entryStageSequence`: the card's place in its chain, 1 the deepest — the factory's stage sequence.
 * A chain is one qualifying profile, deepest first, as the factory generates a pre-qualifying chain.
 *
 * Chains into the same MAIN round are parallel qualifying structures (two sites each playing their own qualifying draw).
 * Their cards' paths coincide, and that is the design: cards with the same path draw from ONE pool of entries, and who
 * plays in which structure is decided when the draw is generated (the host's `qualifyingGroupMethod`), not by the
 * builder. So everything here that counts or routes entries does it per pool, never per card of a shared pool.
 */
import { drawDefinitionConstants } from 'competition-factory';
import { carriesQualifiers } from './edgeTraversal';
import { qualifiersOf } from './qualifierCounts';
import type { TopologyEdge, TopologyNode, TopologyState } from '../types';

const { MAIN, QUALIFYING } = drawDefinitionConstants;

export interface QualifyingChain {
  /** The MAIN round the chain's head feeds. */
  roundTarget: number;
  /** The chain's cards, deepest first: [pre-qualifying, qualifying]. */
  nodes: TopologyNode[];
  /** The head's edge into MAIN. */
  edge: TopologyEdge;
}

export interface QualifyingPath {
  roundTarget: number;
  entryStageSequence: number;
  /** 1 for the card feeding MAIN, 2 for its pre-qualifying, … */
  depth: number;
  label: string;
}

/** Qualifying, Pre-qualifying, Pre-pre-qualifying, … by distance from MAIN. */
export function depthLabel(depth: number): string {
  return depth <= 1 ? 'Qualifying' : `Pre-${'pre-'.repeat(depth - 2)}qualifying`;
}

/** The qualifying cards that send their qualifiers to `target`. */
function feeders(target: TopologyNode, state: TopologyState): TopologyNode[] {
  return state.edges
    .filter((edge) => edge.targetNodeId === target.id && carriesQualifiers(edge, state.nodes))
    .map((edge) => state.nodes.find((n) => n.id === edge.sourceNodeId))
    .filter((n): n is TopologyNode => !!n && n.stage === QUALIFYING);
}

/**
 * Each chain of qualifying cards into MAIN. A card fed by more than one pre-qualifying card is read through its first;
 * the validator names the others.
 */
export function qualifyingChains(state: TopologyState): QualifyingChain[] {
  const main = state.nodes.find((n) => n.stage === MAIN);
  if (!main) return [];
  const heads = state.edges.filter(
    (edge) =>
      edge.targetNodeId === main.id &&
      carriesQualifiers(edge, state.nodes) &&
      state.nodes.some((n) => n.id === edge.sourceNodeId)
  );
  return heads.map((edge) => {
    const chain = [state.nodes.find((n) => n.id === edge.sourceNodeId)!];
    const seen = new Set(chain.map((n) => n.id));
    for (let next = feeders(chain[0], state)[0]; next && !seen.has(next.id); next = feeders(next, state)[0]) {
      seen.add(next.id);
      chain.unshift(next);
    }
    return { roundTarget: edge.targetRoundNumber || 1, nodes: chain, edge };
  });
}

/** Each qualifying card's path, by node id. A card in no chain to MAIN has none. */
export function qualifyingPaths(state: TopologyState): Map<string, QualifyingPath> {
  const paths = new Map<string, QualifyingPath>();
  for (const { roundTarget, nodes } of qualifyingChains(state)) {
    nodes.forEach((node, i) => {
      const depth = nodes.length - i;
      paths.set(node.id, { roundTarget, entryStageSequence: i + 1, depth, label: depthLabel(depth) });
    });
  }
  return paths;
}

/** The pool a path's entries belong to: cards with the same key draw from one pool. */
export function pathKey({
  roundTarget,
  entryStageSequence
}: Pick<QualifyingPath, 'roundTarget' | 'entryStageSequence'>) {
  return `${roundTarget}:${entryStageSequence}`;
}

/** One qualifying card's share of the QUALIFYING acceptance list: how many entries it takes directly. */
export interface QualifyingSlot {
  nodeId: string;
  structureName: string;
  path: QualifyingPath;
  /** The card's own entrants: its size less the qualifiers its pre-qualifying sends it. */
  entrants: number;
}

/**
 * Each qualifying card's slot, strongest first: the stronger field earns the later entry point, so a later MAIN round
 * comes first, and within a round the cards nearest MAIN before their pre-qualifying. Cards with the same path are
 * adjacent: they share a pool (`qualifyingBands`).
 */
export function qualifyingSlots(state: TopologyState): QualifyingSlot[] {
  const paths = qualifyingPaths(state);
  return qualifyingChains(state)
    .flatMap(({ nodes }) => nodes)
    .map((node) => {
      const fed = feeders(node, state).reduce((sum, feeder) => sum + qualifiersOf(feeder), 0);
      return {
        nodeId: node.id,
        structureName: node.structureName,
        path: paths.get(node.id)!,
        entrants: Math.max(0, node.drawSize - fed)
      };
    })
    .toSorted(
      (a, b) => b.path.roundTarget - a.path.roundTarget || b.path.entryStageSequence - a.path.entryStageSequence
    );
}

/**
 * One band of the QUALIFYING acceptance list: a pool of entries, and the card or cards that draw from it. Parallel
 * cards (the same path) are one band as long as their entrants together; the band does not say which of its entries
 * plays which card.
 */
export interface QualifyingBand {
  roundTarget: number;
  entryStageSequence: number;
  /** The cards drawing from the pool; more than one when it is shared. */
  slots: QualifyingSlot[];
  /** The pool's size: the sum of its cards' own entrants. */
  entrants: number;
  /** The cards' names: `Qualifying 1 + Qualifying 2`. */
  structureName: string;
  /** The cards' depth labels: `Qualifying`, or `Pre-qualifying / Qualifying` when a chain's first stage shares. */
  label: string;
}

/** The QUALIFYING acceptance list's bands, strongest first: one per pool, each as long as its cards' entrants. */
export function qualifyingBands(state: TopologyState): QualifyingBand[] {
  const bands = new Map<string, QualifyingSlot[]>();
  for (const slot of qualifyingSlots(state)) {
    const key = pathKey(slot.path);
    bands.set(key, [...(bands.get(key) ?? []), slot]);
  }
  return [...bands.values()].map((slots) => ({
    roundTarget: slots[0].path.roundTarget,
    entryStageSequence: slots[0].path.entryStageSequence,
    slots,
    entrants: slots.reduce((sum, slot) => sum + slot.entrants, 0),
    structureName: slots.map((slot) => slot.structureName).join(' + '),
    label: [...new Set(slots.map((slot) => slot.path.label))].join(' / ')
  }));
}

/** The pool each qualifying card draws from, by node id: its size, and the other cards that share it. */
export function qualifyingPools(state: TopologyState): Map<string, { entrants: number; sharedWith: QualifyingSlot[] }> {
  const pools = new Map<string, { entrants: number; sharedWith: QualifyingSlot[] }>();
  for (const { slots, entrants } of qualifyingBands(state))
    for (const slot of slots)
      pools.set(slot.nodeId, { entrants, sharedWith: slots.filter((other) => other.nodeId !== slot.nodeId) });
  return pools;
}

/**
 * The accepted QUALIFYING entries, in acceptance order, cut into the bands: the path each participant's entry takes.
 * Each entry is in one band; a shared band's entries are its pool, not yet any one card's. Entries past the last band
 * have no path (the draws have no room for them).
 */
export function assignQualifyingBands(
  participantIds: string[],
  bands: QualifyingBand[]
): { band: QualifyingBand; participantIds: string[] }[] {
  let start = 0;
  return bands.map((band) => {
    const ids = participantIds.slice(start, start + band.entrants);
    start += band.entrants;
    return { band, participantIds: ids };
  });
}

/**
 * Whether the bands route their entries: more than one band, or one into a MAIN round after the first. A lone pool
 * into round 1 (one qualifying structure, or parallel ones sharing it) needs no path, and its entries are left as they
 * are.
 */
export function routesQualifying(assignments: { roundTarget: number }[]): boolean {
  return assignments.length > 1 || assignments.some(({ roundTarget }) => roundTarget > 1);
}
