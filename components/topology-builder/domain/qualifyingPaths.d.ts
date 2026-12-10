import { TopologyEdge, TopologyNode, TopologyState } from '../types';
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
export declare function depthLabel(depth: number): string;
/**
 * Each chain of qualifying cards into MAIN. A card fed by more than one pre-qualifying card is read through its first;
 * the validator names the others.
 */
export declare function qualifyingChains(state: TopologyState): QualifyingChain[];
/** Each qualifying card's path, by node id. A card in no chain to MAIN has none. */
export declare function qualifyingPaths(state: TopologyState): Map<string, QualifyingPath>;
/** The pool a path's entries belong to: cards with the same key draw from one pool. */
export declare function pathKey({ roundTarget, entryStageSequence }: Pick<QualifyingPath, 'roundTarget' | 'entryStageSequence'>): string;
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
export declare function qualifyingSlots(state: TopologyState): QualifyingSlot[];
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
export declare function qualifyingBands(state: TopologyState): QualifyingBand[];
/** The pool each qualifying card draws from, by node id: its size, and the other cards that share it. */
export declare function qualifyingPools(state: TopologyState): Map<string, {
    entrants: number;
    sharedWith: QualifyingSlot[];
}>;
/**
 * The accepted QUALIFYING entries, in acceptance order, cut into the bands: the path each participant's entry takes.
 * Each entry is in one band; a shared band's entries are its pool, not yet any one card's. Entries past the last band
 * have no path (the draws have no room for them).
 */
export declare function assignQualifyingBands(participantIds: string[], bands: QualifyingBand[]): {
    band: QualifyingBand;
    participantIds: string[];
}[];
/**
 * Whether the bands route their entries: more than one band, or one into a MAIN round after the first. A lone pool
 * into round 1 (one qualifying structure, or parallel ones sharing it) needs no path, and its entries are left as they
 * are.
 */
export declare function routesQualifying(assignments: {
    roundTarget: number;
}[]): boolean;
