type OnlineResource = {
    name?: string;
    identifier?: string;
    resourceType?: string;
    resourceSubType?: string;
};
type Membership = {
    participantId?: string;
    participantName?: string;
    onlineResources?: OnlineResource[];
};
type LogoBearer = {
    participantName?: string;
    onlineResources?: OnlineResource[];
    individualParticipants?: LogoBearer[];
    teams?: Membership[];
};
/**
 * The logo a participant carries: its `onlineResources` entry named `logo` — a URL to an image, the shape team
 * records already use (`resourceType: 'URL'`, `resourceSubType: 'IMAGE'`). Only an http(s) address or an embedded
 * `data:image/` is drawn.
 */
export declare function participantLogoUrl(participant?: LogoBearer | Membership): string | undefined;
/** One team's logo, as a side shows it. */
export type TeamLogo = {
    src?: string;
    teamId?: string;
    teamName?: string;
};
/**
 * What a side shows:
 * - `image`: a participant's own logo (a TEAM), else an individual's FIRST team's logo, else a pair's when both
 *   players' first team is the same one;
 * - `split`: a pair whose players' first teams differ, at least one with a logo — a circle in the two logos'
 *   dominant colours, a half with no logo neutral (CA, 2026-12-16);
 * - nothing otherwise.
 *
 * An individual's `teams` carry each team's logo once the factory hydrates memberships with the team's
 * `onlineResources`.
 */
export type SideLogo = {
    kind: 'image';
    logo: TeamLogo;
} | {
    kind: 'split';
    logos: [TeamLogo, TeamLogo];
};
export declare function sideLogo(participant?: LogoBearer): SideLogo | undefined;
/**
 * The side's logo (see {@link sideLogo}), or nothing.
 *
 * This used to draw one of eight bundled demo images for EVERY side, picked by hashing the participant's id (and at
 * random for an empty slot), so turning team logos on showed logos where no team existed (CA, 2026-12-16).
 */
export declare function renderTeamLogo({ participant }: {
    participant?: LogoBearer;
}): HTMLElement | undefined;
export {};
