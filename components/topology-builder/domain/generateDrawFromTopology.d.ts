import { QualifyingDistribution } from './topologyToDrawOptions';
import { TopologyState } from '../types';
export interface StructureInfo {
    structureName: string;
    stage: string;
    stageSequence: number;
    matchUpCount: number;
    positionCount: number;
    /** The participants positioned in the structure. */
    participantIds: string[];
}
export interface GenerationResult {
    success: boolean;
    drawOptions?: any;
    structures?: StructureInfo[];
    linkCount?: number;
    error?: string;
}
/** What the generated event holds beyond its MAIN entries, and the host's choices passed through to the factory. */
export interface GenerationOptions extends QualifyingDistribution {
    /** Entries at the QUALIFYING stage: the pool the qualifying structures are positioned from. None by default. */
    qualifyingParticipantsCount?: number;
}
export declare function generateDrawFromTopology(state: TopologyState, participantsCount?: number, options?: GenerationOptions): GenerationResult;
