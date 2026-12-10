import { ScaleAttributes, flightConstants, drawDefinitionConstants } from 'competition-factory';
import { TopologyState } from '../types';
export interface DrawOptionsResult {
    drawOptions: any;
    postGenerationMethods: any[];
}
type DrawDefinitionConstants = typeof drawDefinitionConstants;
/**
 * How parallel qualifying structures (several into one MAIN round) share their pool of entries: the host's choice,
 * forwarded to the factory's `generateDrawDefinition` as given. The builder offers no control for it and sets none of
 * it: left out, the factory's defaults apply (SEEDED when `scaleAttributes` are given, otherwise RANDOM).
 */
export interface QualifyingDistribution {
    /** SEEDED: split by scale value; RANDOM: shuffled, seeds kept apart; OPERATOR: nobody positioned. */
    qualifyingGroupMethod?: DrawDefinitionConstants['QUALIFYING_GROUP_SEEDED'] | DrawDefinitionConstants['QUALIFYING_GROUP_RANDOM'] | DrawDefinitionConstants['QUALIFYING_GROUP_OPERATOR'];
    /** SEEDED: how the ordered pool is dealt, as flights are split. */
    splitMethod?: (typeof flightConstants)['SPLIT_SHUTTLE' | 'SPLIT_WATERFALL' | 'SPLIT_LEVEL_BASED'];
    /** The scale the pool is ordered by (SEEDED), or whose top entries are kept apart (RANDOM). */
    scaleAttributes?: ScaleAttributes;
}
export declare function topologyToDrawOptions(state: TopologyState, distribution?: QualifyingDistribution): DrawOptionsResult;
export {};
