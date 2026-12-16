import { participantLogoUrl } from '../renderTeamLogo';
import { describe, it, expect } from 'vitest';

/**
 * A side shows a logo only when its participant carries one (CA, 2026-12-16): the `logo` entry of its
 * `onlineResources`, as team records hold it. Before, every side drew a bundled demo image picked by hashing its
 * participantId, so logos appeared where no team existed.
 */
const LOGO = 'https://example.org/teams/touch-and-go.png';
const team = (onlineResources: any[]) => ({ participantName: 'Touch and Go', onlineResources });

describe('participantLogoUrl', () => {
  it("is the team's logo resource", () => {
    expect(
      participantLogoUrl(team([{ name: 'logo', identifier: LOGO, resourceType: 'URL', resourceSubType: 'IMAGE' }]))
    ).toBe(LOGO);
  });

  it('is nothing for a participant without one, or no participant', () => {
    expect(participantLogoUrl({ participantName: 'Rosalind Lem' })).toBeUndefined();
    expect(participantLogoUrl(team([]))).toBeUndefined();
    expect(participantLogoUrl(undefined)).toBeUndefined();
  });

  it('ignores another resource, an empty address, and an address that is not an image location', () => {
    expect(participantLogoUrl(team([{ name: 'website', identifier: LOGO, resourceType: 'URL' }]))).toBeUndefined();
    expect(participantLogoUrl(team([{ name: 'logo', identifier: '  ' }]))).toBeUndefined();
    expect(participantLogoUrl(team([{ name: 'logo', identifier: 'javascript:alert(1)' }]))).toBeUndefined();
  });

  it('takes an embedded image', () => {
    const embedded = 'data:image/png;base64,iVBORw0KGgo=';
    expect(participantLogoUrl(team([{ name: 'Logo', identifier: embedded }]))).toBe(embedded);
  });
});
