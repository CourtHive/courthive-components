export declare function generateEventData({ matchUpFormat, completeAllMatchUps, autoSchedule, participantsCount, completionGoal, tieFormat, addQualifying, drawSize, automated, eventType, drawType }?: {
    matchUpFormat?: string;
    completeAllMatchUps?: boolean;
    autoSchedule?: boolean;
    participantsCount?: number;
    completionGoal?: number;
    /** A tieFormat object (e.g. `resolveTieFormat(name)` from `@courthive/competition-catalogue`) for a TEAM draw. */
    tieFormat?: any;
    addQualifying?: boolean;
    drawSize?: number;
    automated?: boolean;
    eventType?: string;
    drawType?: string;
}): {
    eventData?: any;
};
