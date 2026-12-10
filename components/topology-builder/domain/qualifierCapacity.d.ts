import { TopologyNode, TopologyState } from '../types';
/** One round of a structure, the qualifying structures linked into it and the positions it has for their qualifiers. */
export interface QualifierDemand {
    target: TopologyNode;
    roundNumber: number;
    /** The positions that enter the structure in this round. */
    capacity: number;
    /** The qualifiers every linked structure sends, together. */
    qualifiers: number;
    feeders: {
        edgeId: string;
        node: TopologyNode;
        qualifiers: number;
    }[];
}
/**
 * Every round qualifying structures are linked into, with the qualifiers they send it together and its positions.
 * Round 1 is read for MAIN; a later round for any structure, where only a feed round has positions.
 */
export declare function qualifierDemands(state: TopologyState): QualifierDemand[];
/** The rounds sent more qualifiers than they have positions for. */
export declare function overCapacity(state: TopologyState): QualifierDemand[];
/** Whether the round is fed by parallel qualifying structures: more than one linked into it. */
export declare const isShared: ({ feeders }: QualifierDemand) => boolean;
/** `Qualifying 1 and Qualifying 2`; `A, B and C`. */
export declare function feederNames({ feeders }: QualifierDemand): string;
/** `12 qualifiers for 8 positions`. */
export declare function demandText({ qualifiers, capacity }: QualifierDemand): string;
