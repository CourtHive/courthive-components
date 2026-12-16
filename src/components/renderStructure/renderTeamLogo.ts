import { teamLogoStyle } from '../../styles/teamLogoStyle';
import { logoDominantColor } from './logoDominantColor';

type OnlineResource = { name?: string; identifier?: string; resourceType?: string; resourceSubType?: string };
type Membership = { participantId?: string; participantName?: string; onlineResources?: OnlineResource[] };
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
export function participantLogoUrl(participant?: LogoBearer | Membership): string | undefined {
  const resource = participant?.onlineResources?.find(
    (entry) => entry?.name?.toLowerCase() === 'logo' && (!entry.resourceType || entry.resourceType === 'URL')
  );
  const url = resource?.identifier?.trim();
  return url && /^(https?:\/\/|data:image\/)/i.test(url) ? url : undefined;
}

/** One team's logo, as a side shows it. */
export type TeamLogo = { src?: string; teamId?: string; teamName?: string };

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
export type SideLogo = { kind: 'image'; logo: TeamLogo } | { kind: 'split'; logos: [TeamLogo, TeamLogo] };

function firstTeamLogo(individual?: LogoBearer): TeamLogo | undefined {
  const team = individual?.teams?.[0];
  if (!team) return undefined;
  return { src: participantLogoUrl(team), teamId: team.participantId, teamName: team.participantName };
}

export function sideLogo(participant?: LogoBearer): SideLogo | undefined {
  const own = participantLogoUrl(participant);
  if (own) return { kind: 'image', logo: { src: own, teamName: participant?.participantName } };

  const individuals = participant?.individualParticipants;
  if (!individuals?.length) {
    const logo = firstTeamLogo(participant);
    return logo?.src ? { kind: 'image', logo } : undefined;
  }

  const [first, second] = [firstTeamLogo(individuals[0]), firstTeamLogo(individuals[1])];
  if (!first?.src && !second?.src) return undefined;
  const sameTeam = first?.teamId !== undefined && first.teamId === second?.teamId;
  if (sameTeam) return { kind: 'image', logo: first };
  return { kind: 'split', logos: [first ?? {}, second ?? {}] };
}

function renderImage(logo: TeamLogo): HTMLElement {
  const img = document.createElement('img');
  img.src = logo.src ?? '';
  img.alt = logo.teamName ? `${logo.teamName} logo` : '';
  img.style.cssText = 'height: 100%; width: auto; object-fit: contain;';
  return img;
}

function renderSplit(logos: [TeamLogo, TeamLogo]): HTMLElement {
  const circle = document.createElement('span');
  circle.className = 'chc-team-logo-split';
  const names = logos.map((logo) => logo.teamName).filter(Boolean);
  circle.setAttribute('role', 'img');
  circle.setAttribute('aria-label', names.join(' / '));
  if (names.length) circle.title = names.join(' / ');

  logos.forEach((logo, index) => {
    if (!logo.src) return; // that half stays the neutral token
    const half = index === 0 ? '--chc-team-split-start' : '--chc-team-split-end';
    void logoDominantColor(logo.src).then((color) => {
      if (color) circle.style.setProperty(half, color);
    });
  });
  return circle;
}

/**
 * The side's logo (see {@link sideLogo}), or nothing.
 *
 * This used to draw one of eight bundled demo images for EVERY side, picked by hashing the participant's id (and at
 * random for an empty slot), so turning team logos on showed logos where no team existed (CA, 2026-12-16).
 */
export function renderTeamLogo({ participant }: { participant?: LogoBearer }): HTMLElement | undefined {
  const logo = sideLogo(participant);
  if (!logo) return undefined;

  const div = document.createElement('div');
  div.className = teamLogoStyle();
  div.appendChild(logo.kind === 'image' ? renderImage(logo.logo) : renderSplit(logo.logos));
  return div;
}
