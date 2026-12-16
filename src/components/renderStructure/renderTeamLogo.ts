import { teamLogoStyle } from '../../styles/teamLogoStyle';

type OnlineResource = { name?: string; identifier?: string; resourceType?: string; resourceSubType?: string };
type LogoBearer = { participantName?: string; onlineResources?: OnlineResource[] };

/**
 * The logo a participant carries: its `onlineResources` entry named `logo` — a URL to an image, the shape team
 * records already use (`resourceType: 'URL'`, `resourceSubType: 'IMAGE'`). Only an http(s) address or an embedded
 * `data:image/` is drawn.
 */
export function participantLogoUrl(participant?: LogoBearer): string | undefined {
  const resource = participant?.onlineResources?.find(
    (entry) => entry?.name?.toLowerCase() === 'logo' && (!entry.resourceType || entry.resourceType === 'URL')
  );
  const url = resource?.identifier?.trim();
  return url && /^(https?:\/\/|data:image\/)/i.test(url) ? url : undefined;
}

/**
 * The participant's own logo, or nothing.
 *
 * This used to draw one of eight bundled demo images for EVERY side, picked by hashing the participant's id (and at
 * random for an empty slot), so turning team logos on showed logos where no team existed (CA, 2026-12-16). A side
 * now shows a logo only when its participant — in practice a TEAM — has one.
 */
export function renderTeamLogo({ participant }: { participant?: LogoBearer }): HTMLElement | undefined {
  const src = participantLogoUrl(participant);
  if (!src) return undefined;

  const div = document.createElement('div');
  div.className = teamLogoStyle();

  const img = document.createElement('img');
  img.src = src;
  img.alt = participant?.participantName ? `${participant.participantName} logo` : '';
  img.style.cssText = 'height: 100%; width: auto; object-fit: contain;';
  div.appendChild(img);

  return div;
}
